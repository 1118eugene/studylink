# Database Setup

The current PostgreSQL schema is versioned in the repository-level `supabase/migrations/` directory. The API migrator applies those files in order and records them in `schema_migrations`.

From the repository root, configure `DATABASE_URL` and run:

```bash
npm run migrate
```

For production, also configure `PGSSLMODE` to require SSL. The Render Docker service applies the migrations before starting `apps/api/backend/server.js`.

The synthetic, repeatable catalogue seed is separate from schema migrations:

```bash
node --env-file=.env.local apps/api/scripts/seed.js
```

Legacy migrations and seeds under this directory are retained for reference and local adapter compatibility; do not use them in place of `supabase/migrations/`.
