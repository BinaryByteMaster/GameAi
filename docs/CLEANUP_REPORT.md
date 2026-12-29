# Cleanup report (December 2026)

What changed in the cleanup, why, how it was checked, and what is still open. The website's look and behavior are unchanged.

## How "unused" was verified

- **CSS classes:** a class was removed only if it appears nowhere in any `className` (or `class`-like prop) in `frontend/src`, including classes built from variables (for example `s${strength}`, `support ${level}`, `vs ${status}`), which were checked by hand. Then the same 21 pages were screenshotted before and after the change (desktop and phone, signed in and signed out, plus the open phone menu and the collapsed sidebar: 56 screenshots) and compared pixel by pixel. The only differences were the few pixels that also change between two runs of the *unchanged* site (blinking cursor, focus glow, timing).
- **Code:** every Go function and every exported TypeScript name was searched for across the repository. Go's compiler (`go vet`, `go build`) and TypeScript (`tsc`) confirm nothing refers to what was removed.
- **Dependencies:** `go mod tidy` made no changes (no unused Go modules). Every npm package in `frontend/package.json` is imported somewhere, so none were removed.

## Removed

| What | Where | Why |
|---|---|---|
| About 400 unused style rules (old top bar, old sidebar and search box, old user menu, old Ask AI chat panel, old login page, old home grid, old item grid and rarity colors, old build cards, old skeleton loaders, reveal animations) | `frontend/src/styles/app.css` (57.5 KB → 19.8 KB, 592 → 222 lines) | Left over from the first (Express) site and earlier redesigns. Nothing on any page uses these classes any more. |
| About 35 unused style rules (an earlier chat layout `chat2`/`convo`/`hist2`/`cites`, an earlier sidebar toggle `sb-toggle`/`sb-collapsed`/`nav-scrim`, unused `.bubble`, `.composer`, `.msgs`, `.user-menu`, `.tabs2`, `.sm-inline`) | `frontend/src/styles/next.css` (20.5 KB → 17.6 KB) | Replaced by `chat.css` (the `cx-` classes) when Ask AI was redesigned. |
| `.cx-hist-toggle` | `frontend/src/styles/chat.css` | Not used by the chat sidebar. |
| 5 unused animations (`blink`, `fade`, `bob`, `pop`, and a duplicate `shimmer`) | `app.css` | Nothing used them. The removed `shimmer` was also silently overridden by the one in `next.css`. |
| `--sidebar` and `--topbar` CSS variables | `app.css` | Sizes for the old layout; nothing reads them. Palette colors were kept even where unused, because they are the design contract in `AGENTS.md`. |
| Empty section comments (`Ask AI`, `Game Hub`, …) | `app.css` | Their rules were all removed. |
| `public/img/bg-login.svg` | `frontend/public/img/` | Old sign-in background; no page or style refers to it. The sign-in page uses `brand/hero-bg.jpg`. |
| `contextWithTimeout()` and the file `ctx.go` | `backend/internal/api/` | A one-line wrapper used once; replaced by the standard `context.WithTimeout` at that spot. |
| `indexByte()` | `backend/internal/api/router.go` | Re-implemented Go's built-in `strings.IndexByte`. |

## Consolidated (same behavior, one copy instead of two)

| What | Where | Why |
|---|---|---|
| Sidebar hidden/shown memory | New `useSidebarCollapsed()` in `frontend/src/components/chat/ChatSidebar.tsx`, used by `Shell.tsx` and `(chat)/assistant/page.tsx` | The same 10 lines (read `gak.chatSidebar` from local storage, toggle, save) were copied in both files. Same storage key, so your saved preference still works. |
| Attaching the sign-in token | New `authHeaders()` in `frontend/src/lib/api.ts`, used by `api()` and `streamChat()` | Both built the `Authorization` header separately. |

## Reorganized

| What | Why |
|---|---|
| Profile code (`Profile`, `EnsureProfile`, `GetProfile`, `UpdateProfile`, `ProfilePatch`, `ErrLocked`) moved from `backend/internal/store/builds.go` to a new `backend/internal/store/profile.go`, unchanged | `builds.go` mixed two subjects. Now each `store/` file is one area. |

## Documentation added or updated

- `README.md`: rewritten as a short overview with links, live addresses, setup, settings table, tests. Removed the outdated line saying preview photos are not in git (they are committed now).
- `docs/ARCHITECTURE.md`: new. Diagrams, folder map, API list, sign-in, database, data flow, how chat works, debugging.
- `docs/AI_INTEGRATION_GUIDE.md`: new. Where and how to connect a Python AI service (code tested on a copy of the project, not added to it).
- Comments: `streamChat()` now lists the four chat events; `api()` and `authHeaders()` say what they do; the `Makefile` notes Redis is not used yet.

## Checks run after the cleanup

| Check | Result |
|---|---|
| `go vet ./...`, `go build ./...`, `gofmt` | Pass |
| Go tests (`go test -p 1 ./...` with Postgres 16) | Pass: 12 tests, including the 9 API integration tests (sign-in rejection, cross-user denial, builds, saved builds, chat privacy, profile, notifications, account deletion) |
| `npm run lint` (ESLint) | Pass, no warnings |
| `npm run typecheck` (TypeScript) | Pass |
| `npm run build` (Next.js production build) | Pass, all 24 routes |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| Screenshot comparison, 56 screenshots | No visual change (see above) |
| Mock chat through the real API | Works: `meta` → `delta`… → `done` |

## Not tested here

- **`govulncheck`** (Go vulnerability scan): this environment could not download the tool. GitHub Actions runs it on the pull request.
- **Docker** (`docker compose up`, building the images): Docker isn't available here. CI does not build the images either.
- **Real Supabase sign-in** (email, Google, Discord): this environment can't reach Supabase. The development sign-in was used instead; token checking is covered by the Go tests.
- **The live site** on Vercel and Render was not changed or checked; nothing deploys until the pull request is merged.

## Open issues found (not fixed, because fixing them would change behavior)

**Security and cost**
1. **No per-user limit on chat.** Only a server-wide cap of 32 answers at once exists (`chatSlot` in `router.go`). Before connecting a paid AI, add a per-user limit, or one person could run up the bill. (`AGENTS.md` plans this with Redis.)
2. **Partly fixed (Dec 2026): preview pictures look like official game art with no recorded permission.** League of Legends and Valorant now use permitted Riot files. The sign-in strip uses pictures Kat supplied. Minecraft, Dota 2 and Call of Duty still use the earlier pictures without permission on record. See `tools/preview-art/SOURCES.md`.

**Chat**
3. **Only the newest message reaches the AI**, not the conversation so far. Fine for the mock; a real AI will need history. The AI guide, step 6, shows the change.
4. **The mock provider's pause between words ignores Stop** (`time.Sleep` in `provider.go`), so a stopped mock answer can take up to 25 ms longer to end. Harmless.
5. After an AI error the server still sends a final `done` event. The website already stops at the `error` event, so users see the right message; a future client should do the same.

**Setup and hosting**
6. **`render.yaml` is not connected to the live Render service** (the service was created by hand), so changes to that file do nothing, and the live service has no health check path set. In Render > Settings, set Health Check Path to `/api/v1/health/live`.
7. **Redis runs in Docker Compose but nothing uses it yet.** Kept because the plan (`AGENTS.md`, phase P5) uses it for limits and job queues.
8. **CI doesn't build the Docker images**, so a broken `Dockerfile` would only show up on Render.
9. Unused brand files kept on purpose: `public/img/brand/favicon-32.png`, `favicon-64.png`, `app-icon-192.png`, `apple-touch-icon.png`. The live icons come from `src/app/icon.png` and `apple-icon.png`; these are your source logo sizes (useful for an app manifest later).
10. Database tables for later phases (`jobs`, `optimization_results`, `simulation_results`, `reviews`, `abilities`, `game_rules`, `compatibility_rules`, `sources`, `patch_changes`) exist but nothing writes to them yet. They are part of the planned schema, not leftovers.
11. The Go API connects to Supabase with the database owner's connection string, so Row Level Security does not apply to it. Every private query already filters by the signed-in user's id (the integration tests check cross-user access is denied); keep doing that in new queries.
