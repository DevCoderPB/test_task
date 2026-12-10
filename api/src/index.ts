import { env } from './config/env.js';
import { createApp } from './app.js';
import { startWorkerLoop } from './workers/runner.js';

async function main() {
  const { app, paymentsService, jobsRepo } = createApp();
  await jobsRepo.ensureSweepJob();

  // Run worker in-process for local simplicity; production can use `npm run start:worker`.
  startWorkerLoop({ paymentsService, jobsRepo });

  app.listen(env.PORT, () => {
    console.log(`Rivermark API listening on http://localhost:${env.PORT}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
