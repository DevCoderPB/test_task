# Rivermark technical decisions

**Express + repositories**  
Keep HTTP, validation, and SQL in separate layers so use-cases stay readable without a full Nest container.

**Drizzle**  
Prefer explicit SQL and migration files over a heavier ORM. Schema lives in TypeScript next to the query code.

**Postgres as the queue**  
`background_jobs` with `SKIP LOCKED` gives restart safety and multi-instance claiming without operating Redis for this assessment.

**Dual expiry strategy**  
1) schedule `expire_order` for `expires_at` when the order is created  
2) run a sweep on an interval **and** on every worker tick  

That covers delayed jobs, clock skew, and accidental job-table wipes after seed.

**Money**  
All amounts are integer minor units; percentage math uses half-up rounding.

**Frontend**  
TanStack Query for server state, Zustand only for the dock basket. Checkout is not a separate route — settle happens in the right-hand dock so the desk feels like one workspace.
