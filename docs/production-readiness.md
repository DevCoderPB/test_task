# Taking Rivermark closer to production

## Must-have before real traffic

1. Run the job poller as its **own deployment** (scale independently of HTTP).
2. Managed Postgres: backups, PITR, connection pooling.
3. Replace simulate-payment with a PSP + signed webhooks; make payment attempts idempotent on provider ids.
4. Replace the console mailer with a provider; keep the job + backoff model.
5. Add authentication (and likely staff roles for refunds).

## Should-have

- Metrics: job claim lag, dead-letter count, unpaid orders past `expires_at`
- Alerting when sweep finds a large backlog
- Rate limits on create-order and payment simulate (or remove simulate entirely)
- Secrets via a vault; no `.env` on disk in prod
- CI that applies migrations and runs the Vitest suite on every PR

## Nice-to-have

- Extract email/refund to a proper broker once job volume justifies it
- Read replicas for ledger listing
- Audit log for refunds and manual settle actions
