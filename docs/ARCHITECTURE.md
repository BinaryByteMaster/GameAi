# Architecture

How GameAkashic AI is put together, in plain terms. File paths are from the repository root.

## 1. The big picture

```
                        ┌──────────────────────────────┐
   Visitor's browser    │  Supabase Auth               │
 ┌───────────────────┐  │  (email, Google, Discord,    │
 │ Next.js website   │──┤   Facebook sign-in)          │
 │ frontend/         │  └──────────────────────────────┘
 │ (Vercel)          │        gives the browser an access token (JWT)
 └─────────┬─────────┘
           │ HTTPS + "Authorization: Bearer <token>"
           ▼
 ┌───────────────────┐   checks the token with Supabase's public keys (JWKS)
 │ Go API            │
 │ backend/          │──► AI provider (today: mock in backend/internal/ai/provider.go)
 │ (Render)          │        └─► later: your Python AI service
 └─────────┬─────────┘
           │ SQL (pgx)
           ▼
 ┌───────────────────┐
 │ Postgres          │  Supabase database in production,
 │ (Supabase)        │  local Docker Postgres in development
 └───────────────────┘
```

Three rules hold everything together:

1. **The browser only talks to the Go API** (plus Supabase for signing in). It never talks to the database or to any AI service directly.
2. **The Go API decides who you are** from the signed token, never from anything the browser sends in the body.
3. **Secrets live only on the server** (Render). The website gets only public values (`NEXT_PUBLIC_*`).

## 2. Folder structure

```
.
├── README.md, DEPLOY.md, AGENTS.md   overview, hosting steps, product plan
├── docs/                             these documents
├── .env.example                      every setting, with comments
├── docker-compose.yml                local db + redis + api + web
├── Makefile                          short commands: make api / web / db / test-api / lint
├── render.yaml                       Render settings for the API (reference copy)
├── .github/workflows/ci.yml          automatic checks on every push
│
├── backend/                          Go API
│   ├── cmd/api/main.go               program start: load config, open DB, migrate, start HTTP server
│   ├── internal/config/config.go     reads environment variables into one Config struct
│   ├── internal/api/router.go        the list of every URL and which function handles it
│   ├── internal/api/handlers.go      the handler functions (games, builds, me, chat, notifications)
│   ├── internal/api/api_test.go      integration tests (real HTTP + real Postgres)
│   ├── internal/auth/auth.go         checks Supabase tokens; Optional() and Required() middleware
│   ├── internal/ai/provider.go       AI provider interface + the Mock provider  ◄── AI plugs in here
│   ├── internal/httpx/httpx.go       shared HTTP bits: request ids, error shape, CORS, paging, limits
│   ├── internal/store/               all SQL, one file per area:
│   │   ├── store.go                  connection pool, migrations runner, shared helpers
│   │   ├── games.go                  games, items, characters, patches, guides
│   │   ├── builds.go                 builds, versions, saved builds
│   │   ├── profile.go                user profiles
│   │   ├── chat.go                   chat sessions and messages
│   │   ├── notifications.go          the bell's notifications
│   │   └── account.go                delete-my-account
│   └── migrations/0001…0007_*.sql    database tables, applied in order on start
│
└── frontend/                         Next.js website
    ├── next.config.ts                security headers (CSP: which servers the page may call)
    ├── public/img/                   logo, backgrounds, game preview pictures
    └── src/
        ├── app/                      one folder per page (Next.js "App Router")
        │   ├── layout.tsx            outer HTML, fonts, <Providers>
        │   ├── (app)/…               normal pages, wrapped in the shared Shell (sidebar + header)
        │   ├── (chat)/assistant/     the Ask AI chat page (own full-height layout)
        │   ├── (auth)/login/         sign in / sign up
        │   └── (legal)/…             privacy, terms, data deletion
        ├── components/
        │   ├── Shell.tsx             sidebar + header + footer used by every (app) page
        │   ├── chat/ChatSidebar.tsx  the sidebar (with chat history on Ask AI)
        │   ├── chat/Markdown.tsx     safe Markdown renderer for AI answers
        │   ├── ui.tsx                small shared pieces: Panel, Empty, ErrorState, Logo…
        │   └── NotificationBell.tsx, BuildCard.tsx, SaveButton.tsx, Providers.tsx
        ├── lib/
        │   ├── api.ts                ◄── every call to the Go API, types, and streamChat()
        │   ├── queries.ts            TanStack Query hooks (useGames, useBuild…) built on api.ts
        │   ├── auth.tsx              sign-in state (Supabase or dev sign-in), useAuth()
        │   ├── fixtures.ts           labeled sample numbers for optimizer/simulator screens
        │   └── legal.tsx             operator/contact details shown on legal pages
        └── styles/                   app.css (base theme), next.css (shared pages),
                                      chat.css (sidebar + Ask AI, classes start with cx-), legal.css
```

The `(app)`, `(chat)`, `(auth)`, `(legal)` folder names in brackets are **route groups**: they do not appear in the URL. `src/app/(app)/games/page.tsx` is the page at `/games`.

## 3. How the website talks to the API

Every request goes through one function, `api()` in `frontend/src/lib/api.ts`:

```ts
// GET https://<api>/api/v1/games?per_page=50, with the sign-in token attached
const games = await api<List<Game>>('/games?per_page=50');

// POST with a JSON body
await api('/builds', { method: 'POST', json: { game: 'league-of-legends', title: 'My build', items: ['Infinity Edge'] } });
```

`api()` adds `Authorization: Bearer <token>` when someone is signed in, and turns any error into an `ApiError` with `status`, `code` and `message`. Pages usually do not call `api()` directly; they use hooks from `lib/queries.ts`, which cache results:

```tsx
const { data, isLoading, error } = useGames();
```

### API conventions

- All URLs start with `/api/v1`. The full list is in `backend/internal/api/router.go`.
- Lists look like `{ "data": [...], "page": 1, "per_page": 20, "total": 57 }`.
- Errors look like `{ "code": "validation_failed", "message": "…", "request_id": "…" }`. The `request_id` also appears in the API logs, so you can find the matching log line.

| Group | Examples | Sign-in |
|---|---|---|
| Health | `GET /health/live`, `GET /health/ready` | no |
| Game data | `GET /games`, `/games/:id/items`, `/games/:id/characters`, `/games/:id/patches`, `/guides` | no |
| Builds (read) | `GET /builds`, `GET /builds/:id` | no (private builds only for the owner) |
| Builds (write) | `POST /builds`, `PATCH/DELETE /builds/:id`, `/publish`, `/duplicate`, `/save` | yes |
| Posts (read) | `GET /posts`, `GET /posts/:id`, `GET /posts/:id/comments` (Game Hub feed) | no |
| Posts (write) | `POST /posts`, `PATCH/DELETE /posts/:id` (author only), `/photos`, `/videos`, `/files` (Minecraft packs), `PUT/DELETE /posts/:id/like`, `POST/DELETE /posts/:id/comments` | yes |
| Me | `GET/PATCH/DELETE /me`, `/me/builds`, `/me/saved-builds`, `/me/posts`, `/me/notifications` | yes |
| Chat | `POST /chat` (streams), `GET /chat/sessions`, `GET /chat/sessions/:id/messages`, rename, delete | yes |
| Not built yet | `/optimizations`, `/simulations`, `/jobs/…` answer `501 not_implemented` | yes |

## 4. Sign-in (authentication)

```
1. Browser ──email+password / Google / Discord──► Supabase Auth
2. Supabase ──access token (JWT, about 1 hour)──► browser (kept by supabase-js)
3. Browser ──Bearer token──► Go API
4. Go API checks: signature (Supabase public keys), issuer, audience "authenticated", expiry
5. Go API takes the user id from the token's "sub" and creates a profiles row on first visit
```

- Frontend: `frontend/src/lib/auth.tsx`. `AuthProvider` keeps `me` (the profile) and gives pages `useAuth()` → `{ ready, signedIn, me, signOut, … }`. The login page is `src/app/(auth)/login/page.tsx`.
- Backend: `backend/internal/auth/auth.go`. `Verifier.Optional()` runs on every `/api/v1` request and attaches the user if a valid token is present (an invalid token gets `401`). `auth.Required()` protects the signed-in routes. Handlers get the user id with `viewerID(c)`.
- **Development sign-in**: with no Supabase values, the login page calls `POST /api/v1/dev/login`, which signs a test token with `SUPABASE_JWT_SECRET`. Only when `DEV_LOGIN=true`; refused in production.
- **Delete account** (`DELETE /me`) needs a sign-in within the last 10 minutes and the typed word `DELETE`.

## 5. The database

- Schema: `backend/migrations/*.sql`, applied in file-name order by `store.Migrate()` when the API starts (`AUTO_MIGRATE=true`). Applied files are recorded in the `schema_migrations` table, so each runs once. **Never edit an applied file; add a new numbered file.**
- `0003_sample_seed.sql` is labeled sample data. It is skipped when `SEED_SAMPLE_DATA=false` (production).
- Main tables: `profiles`, `games`, `game_versions` (patches), `game_items` + `item_versions`, `characters` + `character_versions`, `guides`, `builds` + `build_versions` + `build_items`, `saved_builds`, `posts` + `post_photos` + `post_files` + `post_likes` + `post_comments` (Game Hub community posts), `chat_sessions` + `chat_messages`, `notifications`. Some tables (`jobs`, `optimization_results`, `simulation_results`, `reviews`) exist for later phases and are not used yet.
- Row Level Security is on for every table (`0002_rls.sql`), because Supabase can expose tables to the internet. The Go API connects with the database owner's connection string, so it is not limited by RLS; instead **every query that touches private data filters by the owner id from the token** (for example `WHERE id = $1 AND owner_id = $2`).
- All SQL uses `$1, $2…` parameters (no string building), so user text can't change a query.

## 6. Data flow examples

**Opening the Game Hub (`/games`)**

```
games/page.tsx → useGames() → api('/games') → GET /api/v1/games
  → router.go → handlers.go listGames() → store.ListGames() → SQL on games/game_versions
  ← JSON list ← cached by TanStack Query ← page renders cards
```

**Saving a build**

```
SaveButton.tsx → api('/builds/<id>/save', { method: 'PUT' })
  → auth.Required() → handlers.go saveBuild() → store.SaveBuild(build, viewerID)
  ← 204 No Content → the page refetches the build
```

## 7. How the chat works today

Files: `frontend/src/app/(chat)/assistant/page.tsx` (screen), `frontend/src/lib/api.ts` → `streamChat()` (network), `backend/internal/api/handlers.go` → `chat()` (server), `backend/internal/ai/provider.go` (the AI), `backend/internal/store/chat.go` (saving).

```
You type and press Enter
  │
  ▼ assistant/page.tsx  send()
  │   adds your bubble + an empty AI bubble on screen
  │   streamChat({ message, game, patch, session_id })
  ▼
POST /api/v1/chat  (signed in only)
  │ handlers.go chat():
  │  1. checks the message (1 to 4000 characters), game and patch
  │  2. allows at most 32 answers at once across the server (else 429 "busy")
  │  3. store.OpenSession()  – reuses your chat, or creates one titled with your first message
  │  4. store.AddMessage("user", …)
  │  5. streams back Server-Sent Events:
  │       event: meta   data: {"session_id":"…","provider":"mock","mock":true}
  │       event: delta  data: {"text":"[Mock"}          ← many of these
  │       event: delta  data: {"text":" answer"}
  │       event: done   data: {"citations":[{"title":"…","provider":"…"}]}
  │     (event: error data: {"code":"ai_failed",…} if the AI fails part-way)
  │  6. store.AddMessage("assistant", full text, citations, provider, is_mock)
  ▼
streamChat() reads the events and calls:
  meta  → remembers the session id, puts ?c=<id> in the URL, marks the bubble "Mock answer"
  delta → appends the text to the AI bubble (so it appears word by word)
  done  → shows the source chips under the answer
```

Other chat details:

- The Stop button aborts the request (`AbortController`); the server notices and stops the AI.
- The answer is shown with `components/chat/Markdown.tsx`, which builds React elements only (no raw HTML), so AI output can't inject scripts.
- History in the sidebar comes from `GET /chat/sessions`; opening one loads `GET /chat/sessions/:id/messages`. Rename and delete use `PATCH` / `DELETE /chat/sessions/:id`.
- The server gives the AI up to **60 seconds** and a budget of **600 tokens** per answer.
- **Today only your newest message is sent to the AI**, not the earlier turns of the conversation. The AI integration guide shows how to add history.

## 8. Where things run

| Part | Production | Local |
|---|---|---|
| Website | Vercel, root folder `frontend`, deploys from `claude/project-thread-sr0e68` | `make web` → http://localhost:3000 |
| API | Render free web service (Docker, Singapore), same branch | `make api` → http://localhost:8080 |
| Database + sign-in | Supabase project `fknmvbcnrgznqnxcdhvw` | Docker Postgres (`make db`) + dev sign-in |

Render's free plan sleeps after 15 minutes without visits; the first request after that takes about a minute.

## 9. Debugging tips

- **Is the API up?** Open `<api>/api/v1/health/ready`. `"database":"down"` means `DATABASE_URL` is wrong or the database is unreachable.
- **"Could not reach the GameAkashic API"** in the website: `NEXT_PUBLIC_API_URL` is wrong, the API is asleep/down, or the website's address is missing from the API's `CORS_ORIGINS`.
- **A request failed**: the error shows a `request_id`. Search the API logs (Render > Logs, or your terminal) for that id.
- **Signed in but every call says 401**: the API's `SUPABASE_URL` doesn't match the website's `NEXT_PUBLIC_SUPABASE_URL`.
- **Look at raw requests**: browser DevTools > Network. The chat request is `chat`; its Response tab shows the event stream.
- **Try the chat without the website** (local, dev sign-in):

  ```bash
  TOKEN=$(curl -s -X POST localhost:8080/api/v1/dev/login -H 'Content-Type: application/json' -d '{"name":"Test"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
  curl -N -X POST localhost:8080/api/v1/chat -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d '{"message":"Best items for Jinx?","game":"league-of-legends"}'
  ```
