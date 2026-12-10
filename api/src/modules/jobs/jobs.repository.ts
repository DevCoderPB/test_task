import { and, asc, eq, lte, sql } from 'drizzle-orm';
import type { Db, Tx } from '../../db/client.js';
import { backgroundJobs } from '../../db/schema.js';
import { createId } from '../../shared/ids.js';

export type JobType =
  | 'expire_order'
  | 'sweep_expired_orders'
  | 'send_confirmation_email'
  | 'simulate_refund';

export class JobsRepository {
  constructor(private readonly db: Db) {}

  async enqueue(
    tx: Tx | Db,
    input: {
      type: JobType;
      payload?: Record<string, unknown>;
      runAt: Date;
      dedupeKey?: string;
      maxAttempts?: number;
    },
  ) {
    if (input.dedupeKey) {
      const existing = await tx
        .select()
        .from(backgroundJobs)
        .where(eq(backgroundJobs.dedupeKey, input.dedupeKey))
        .limit(1);
      if (existing[0]) return existing[0];
    }

    const rows = await tx
      .insert(backgroundJobs)
      .values({
        id: createId('job'),
        type: input.type,
        payload: input.payload ?? {},
        runAt: input.runAt,
        dedupeKey: input.dedupeKey,
        maxAttempts: input.maxAttempts ?? 5,
        status: 'pending',
      })
      .returning();
    return rows[0];
  }

  async claimDue(limit: number) {
    return this.db.transaction(async (tx) => {
      const due = await tx.execute(sql`
        SELECT id FROM background_jobs
        WHERE status = 'pending' AND run_at <= NOW()
        ORDER BY run_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${limit}
      `);

      const ids = (due.rows as Array<{ id: string }>).map((r) => r.id);
      if (ids.length === 0) return [];

      const claimed = [];
      for (const id of ids) {
        const rows = await tx
          .update(backgroundJobs)
          .set({ status: 'processing', updatedAt: new Date() })
          .where(and(eq(backgroundJobs.id, id), eq(backgroundJobs.status, 'pending')))
          .returning();
        if (rows[0]) claimed.push(rows[0]);
      }
      return claimed;
    });
  }

  async markCompleted(id: string) {
    await this.db
      .update(backgroundJobs)
      .set({ status: 'completed', updatedAt: new Date(), lastError: null })
      .where(eq(backgroundJobs.id, id));
  }

  async markFailure(id: string, error: string, backoffMs: number) {
    const rows = await this.db
      .select()
      .from(backgroundJobs)
      .where(eq(backgroundJobs.id, id))
      .limit(1);
    const job = rows[0];
    if (!job) return;

    const attempts = job.attempts + 1;
    const dead = attempts >= job.maxAttempts;
    await this.db
      .update(backgroundJobs)
      .set({
        attempts,
        lastError: error,
        status: dead ? 'dead' : 'pending',
        runAt: dead ? job.runAt : new Date(Date.now() + backoffMs),
        updatedAt: new Date(),
      })
      .where(eq(backgroundJobs.id, id));
  }

  async ensureSweepJob() {
    await this.enqueue(this.db, {
      type: 'sweep_expired_orders',
      runAt: new Date(),
      dedupeKey: 'sweep_expired_orders',
      maxAttempts: 100000,
    });
  }

  listPendingDue() {
    return this.db
      .select()
      .from(backgroundJobs)
      .where(
        and(
          eq(backgroundJobs.status, 'pending'),
          lte(backgroundJobs.runAt, new Date()),
        ),
      )
      .orderBy(asc(backgroundJobs.runAt));
  }
}

/** Email retry backoff: attempt 1 immediate, then 30s, 2m, 10m, 30m */
export function emailBackoffMs(attemptAfterFailure: number): number {
  const table = [30_000, 120_000, 600_000, 1_800_000];
  return table[Math.min(attemptAfterFailure - 1, table.length - 1)] ?? 1_800_000;
}
