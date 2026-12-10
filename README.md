# GameAkashic AI

The Gaming Intelligence Platform: an AI game assistant, versioned game data, builds and guides.

- Live website: https://gameai-frontend-theta.vercel.app (Vercel)
- Live API: https://gameakashic-api.onrender.com/api/v1/health/live (Render)
- Database and sign-in: Supabase project `fknmvbcnrgznqnxcdhvw`

| Folder | What it is |
|---|---|
| `frontend/` | The website. Next.js 16 + React 19 + TypeScript. Talks only to the Go API (and to Supabase for sign-in). |
| `backend/` | The API. Go + Gin. Checks sign-in tokens, reads and writes Postgres, streams AI chat answers. |
| `backend/migrations/` | The database tables, as SQL files. The API applies them on start. |
| `docs/` | How it all fits together. Start here. |

## Documentation

| Read this | When |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | You want to understand how the parts talk to each other, and what each file does. |
| [docs/AI_INTEGRATION_GUIDE.md](docs/AI_INTEGRATION_GUIDE.md) | You are connecting your own Python AI chat backend. |
| [docs/CLEANUP_REPORT.md](docs/CLEANUP_REPORT.md) | You want to know what the Dec 2026 cleanup changed, and the known open issues. |
| [DEPLOY.md](DEPLOY.md) | You are setting up Vercel, Render or Supabase sign-in from scratch. |
| [AGENTS.md](AGENTS.md) | The original product plan and rules (phases P0 to P8). |

## Run it on your computer

You need **Go** (any version from 1.21 on; it downloads the exact version `backend/go.mod` asks for), **Node 22+** and either **Docker** or your own Postgres 16.

```bash
cp .env.example .env          # then open .env and read the comments
```

**Option A: everything in Docker**

```bash
docker compose up --build
```

**Option B: run each part yourself** (easier for debugging)

```bash
make db                       # Postgres (and Redis, not used yet) in Docker
make api                      # Go API on http://localhost:8080, applies migrations + sample data
cd frontend && npm install    # first time only
make web                      # website on http://localhost:3000
```

Open http://localhost:3000. Check the API with http://localhost:8080/api/v1/health/ready (it should say `"database":"up"`).

Without Supabase values in `.env`, the sign-in page shows a **development sign-in** (any name, no password). It only works when `DEV_LOGIN=true`, and the API refuses to start with it when `APP_ENV=production`.

## Settings (environment variables)

All settings are in `.env` (local) or the Render / Vercel dashboards (live). `.env.example` explains each one. The important ones:

| Variable | Where | What it does |
|---|---|---|
| `DATABASE_URL` | API | Postgres connection. Live: Supabase **Session pooler** string (secret). |
| `SUPABASE_URL` | API | Lets the API check sign-in tokens against Supabase's public keys. |
| `SUPABASE_SECRET_KEY` | API | Optional, secret. Lets "Delete account" also remove the Supabase sign-in record. |
| `CORS_ORIGINS` | API | Website addresses allowed to call the API (comma separated). |
| `DEV_LOGIN` | API | `true` turns on the development sign-in. Never in production. |
| `AI_PROVIDER` | API | Which AI answers chat. Today only `mock`. See the AI integration guide. |
| `NEXT_PUBLIC_API_URL` | Website | Address of the Go API. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Website | Public Supabase values for sign-in. Safe in the browser. |

Never put a secret in a `NEXT_PUBLIC_` variable: everything with that prefix is sent to every visitor's browser.

## Test and check

```bash
make test-api   # Go unit + integration tests (uses a separate gameakashic_test database)
make lint       # go vet, ESLint, TypeScript
cd frontend && npm run build   # production build of the website
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every push, plus `govulncheck` and `npm audit`.

Without Docker, point the tests at any empty Postgres database:

```bash
cd backend
TEST_DATABASE_URL="postgres://user:pass@localhost:5432/gameakashic_test?sslmode=disable" go test -p 1 ./...
```

The API integration tests are **skipped** (not failed) when `TEST_DATABASE_URL` is not set.

## Deploying

Pushing to the branch `claude/project-thread-sr0e68` deploys **both** the website (Vercel) and the API (Render) automatically. Work on another branch and merge through a pull request. First-time setup steps are in [DEPLOY.md](DEPLOY.md).

## Data honesty

- Game data rows carry provider, patch, collection time and verification status. Until real collectors run, the data is **sample data** and the UI says so.
- The AI assistant uses a clearly labeled **mock** provider until a real one is connected.
- Optimizer and simulator screens show labeled example output until their engines exist.
- Win and pick rates are never shown without a licensed data source.
