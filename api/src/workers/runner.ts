import { eq } from 'drizzle-orm';
import { env } from '../config/env.js';
import { createApp } from '../app.js';
import { db } from '../db/client.js';
import { backgroundJobs } from '../db/schema.js';
import {
  emailBackoffMs,
  type JobsRepository,
} from '../modules/jobs/jobs.repository.js';
import { MailerService } from '../modules/notifications/mailer.service.js';
import type { PaymentsService } from '../modules/payments/payments.service.js';

const mailer = new MailerService();

export function startWorkerLoop(deps: {
  paymentsService: PaymentsService;
  jobsRepo: JobsRepository;
}) {
  const tick = async () => {
    try {
      // Durable expiry independent of per-order jobs / seed wiping sweep row
      const expired = await deps.paymentsService.sweepExpired();
      if (expired > 0) console.log(`[worker] expired ${expired} order(s)`);

      const jobs = await deps.jobsRepo.claimDue(10);
      for (const job of jobs) {
        try {
          await processJob(job, deps);
          if (job.type === 'sweep_expired_orders') {
            await db
              .update(backgroundJobs)
              .set({
                status: 'pending',
                runAt: new Date(Date.now() + 30_000),
                updatedAt: new Date(),
                lastError: null,
              })
              .where(eq(backgroundJobs.id, job.id));
          } else {
            await deps.jobsRepo.markCompleted(job.id);
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const backoff =
            job.type === 'send_confirmation_email'
              ? emailBackoffMs(job.attempts + 1)
              : 5_000 * (job.attempts + 1);
          await deps.jobsRepo.markFailure(job.id, message, backoff);
          console.error(`[worker] job ${job.id} failed: ${message}`);
        }
      }
    } catch (error) {
      console.error('[worker] tick failed', error);
    }
  };

  void tick();
  return setInterval(() => void tick(), env.JOB_POLL_INTERVAL_MS);
}

async function processJob(
  job: {
    id: string;
    type: string;
    payload: Record<string, unknown>;
    attempts: number;
  },
  deps: { paymentsService: PaymentsService; jobsRepo: JobsRepository },
) {
  switch (job.type) {
    case 'expire_order': {
      await deps.paymentsService.expireIfDue(String(job.payload.orderId));
      break;
    }
    case 'sweep_expired_orders': {
      const count = await deps.paymentsService.sweepExpired();
      if (count > 0) console.log(`[worker] expired ${count} order(s)`);
      break;
    }
    case 'send_confirmation_email': {
      await mailer.sendOrderConfirmation(
        String(job.payload.orderId),
        job.attempts + 1,
      );
      break;
    }
    case 'simulate_refund': {
      console.log(
        `[worker] simulated refund settlement for ${String(job.payload.orderId)} amount=${String(job.payload.amountMinor)}`,
      );
      break;
    }
    default:
      console.warn(`[worker] unknown job type ${job.type}`);
  }
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isMain || process.argv[1]?.endsWith('runner.ts') || process.argv[1]?.endsWith('runner.js')) {
  const { paymentsService, jobsRepo } = createApp();
  void jobsRepo.ensureSweepJob().then(() => {
    startWorkerLoop({ paymentsService, jobsRepo });
    console.log('Rivermark worker started');
  });
}
