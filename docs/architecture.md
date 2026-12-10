# Rivermark — how the system fits together

Rivermark is a **layered Express service** with a Postgres-backed job table. There is no Redis. Background work is claimed with `FOR UPDATE SKIP LOCKED` so multiple API/worker processes can share the same queue safely.

## Request path

```text
Browser (ops desk UI)
  stock table  |  main pane  |  basket/settle dock
        │
        │  HTTPS JSON
        ▼
Express (:3000)
  /api/catalog · /api/shoppers · /api/desk/orders
  (settle / credit — not /payments/simulate)
  route  →  Zod parse
         →  service (transaction)
         →  Drizzle repository
        ▼
PostgreSQL
  customers · products · orders · order_items
  payment_attempts · refunds · email_delivery_logs
  background_jobs   ← durable queue
```


## Background path (same database)

```text
                    ┌─────────────────────────────┐
   create order ───►│ enqueue expire_order @ T+10m │
   pay success  ───►│ enqueue send_confirmation…   │
   refund       ───►│ enqueue simulate_refund      │
   boot/seed    ───►│ ensure sweep_expired_orders  │
                    └──────────────┬──────────────┘
                                   │
              in-process poller (npm run dev)
                                   │
              claim due rows (SKIP LOCKED)
                                   ▼
         expire · email · refund · sweep (+ reschedule)
```

On every poll tick the worker also runs an **inline stock-restore sweep** over `expires_at`, so unpaid orders still expire even if the recurring sweep row was wiped by a reseed.

## Why this shape

| Choice | Reason |
|---|---|
| Express layers | Obvious call stack for a small team; no Nest DI ceremony |
| Drizzle | SQL-shaped types without hiding the schema |
| Jobs in Postgres | One operational dependency; restart-safe `run_at` |
| Dock UI (not classic cart pages) | Matches an internal order-desk workflow |

## Local vs later

Locally API + poller share one Node process. Before production: split worker deployment, managed Postgres, real PSP/email, auth, and lag alerts on `background_jobs`.
