# GameAkashic AI

The Gaming Intelligence Platform: cited advice, versioned game data, builds, optimization and guides.
The plan and rules for this project are in [AGENTS.md](AGENTS.md).

| Folder | What it is |
|---|---|
| `frontend/` | Next.js (TypeScript, Tailwind, Lucide, TanStack Query, Recharts). The approved GameAkashic design. |
| `backend/` | Go + Gin public API (`/api/v1`), Postgres via pgx, Supabase Auth token checks, SQL migrations. |

## Run it

**Everything in Docker**

```bash
cp .env.example .env
docker compose up --build
```

Web: http://localhost:3000 · API health: http://localhost:8080/api/v1/health/ready

**Or run the parts yourself** (Go 1.24+, Node 22+):

```bash
cp .env.example .env
make db      # Postgres (pgvector) + Redis in Docker
make api     # Go API on :8080; applies migrations and labeled sample data
make web     # Next.js on :3000 (first: cd frontend && npm install)
```

Without a Supabase project, the sign-in page offers a **development sign-in** (`DEV_LOGIN=true`). It is refused when `APP_ENV=production`.

## Sign-in (Supabase)

1. The project **GameAkashic AI** (`fknmvbcnrgznqnxcdhvw`, Singapore, free plan) already has the tables, privacy rules and sample data. In **Authentication > Providers**, turn on Email, Google, Discord and Apple as you need them.
2. Add `http://localhost:3000/login` to the allowed redirect URLs.
3. In `.env`, set `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Set `DEV_LOGIN=false`.
4. To keep data in Supabase Postgres, set `DATABASE_URL` to the project's connection string. Migrations run on start.

The API verifies every token's signature (project JWKS, or the legacy JWT secret), issuer, audience and expiry, and takes the user id only from the token. Steam isn't a built-in Supabase provider, so Steam sign-in comes later.

## Tests

```bash
make test-api   # Go unit + integration tests in a separate gameakashic_test database
make lint       # go vet, ESLint, TypeScript
```

CI (`.github/workflows/ci.yml`) runs the same checks plus `govulncheck` and `npm audit`.

## Data honesty

- Game data rows carry provider, patch, collection time and verification status. Until the LoL collector (phase P3) runs, the data is **sample data** and the UI labels it that way.
- The AI assistant uses a clearly labeled **mock** provider until a hosted provider is approved.
- Optimizer and simulator screens show labeled example output until their engines arrive (phase P5).
- Win and pick rates are never shown without a licensed data source.

Your local preview photos in `frontend/public/img/preview/` are not committed to git.
