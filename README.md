# Rivermark Orders

Express + Drizzle desk for stock, settle, and refunds. Jobs live in Postgres (`SKIP LOCKED` poller) — no Redis.

## Run

```bash
docker compose up -d
cd api && cp .env.example .env && npm i
npm run db:migrate && npm run db:seed && npm run dev
cd ../web && npm i && npm run dev
```

API `http://localhost:3000` · Web `http://localhost:5173`

UI: three-pane ops desk (stock table + basket/settle dock).  
Shoppers: `nora@rivermark-shop.local`, `declan.keane@email.ie`. Codes: `RM12`, `CABINET25`, `PIXELS`.

HTTP surface (desk vocabulary): `/api/catalog`, `/api/shoppers`, `/api/desk/orders`.

## Docs

[Architecture](./docs/architecture.md) · [Decisions](./docs/technical-decisions.md) · [Assumptions](./docs/assumptions.md) · [Production](./docs/production-readiness.md)
