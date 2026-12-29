# GameAkashic AI — implementation contract

## Agent workflow
- Inspect existing repo, package manifests, migrations and tests first. Preserve working code and UI; do not scaffold over it.
- Implement one unchecked phase at a time. Read only relevant files; use targeted search, not full-repo dumps. Reuse components. Avoid verbose logs and duplicate docs.
- Before editing: identify scope/dependencies. After editing: run relevant lint/typecheck/tests; report changed files, failures and next task briefly. Mark phase complete only when acceptance criteria pass. Record progress here in <=5 lines. Never claim unrun tests passed.
- Ask only for blocking decisions (credentials, destructive migrations, paid services). Never commit secrets or enable paid services without approval.

## Product
Gaming intelligence web app: cited advice, versioned game data, build discovery, optimization, simulation, personal builds, analytics, guides. First fully supported game: League of Legends; Minecraft private-world lab later. Other games capability-gated; no fake support. Remove local-AI UI/status/settings and mandatory Ollama dependency. AI via configurable server-side hosted provider; mock mode for development, clearly labeled. No provider chosen yet.

## Stack / boundaries
- `frontend/`: Next.js, TypeScript, Tailwind, Lucide, TanStack Query, Recharts.
- `backend/`: Go, Gin (or existing net/http), pgx/sqlc; public API, auth, authorization, CRUD, quotas, job orchestration.
- `ai-service/`: Python FastAPI, HTTPX, NumPy/SciPy, OR-Tools as needed; private research, RAG, optimization, simulation, collectors.
- `game-service/`: TypeScript/Mineflayer; private authorized Minecraft lab only; defer until phase 7.
- Supabase PostgreSQL/Auth/Storage + pgvector; Redis for cache, rate limits, job queue. Docker Compose dev; Cloudflare + reverse proxy production. No Kubernetes until measured need.
- Browser -> public Go API -> private Python/game workers -> DB. Next.js serves UI; no browser access to privileged keys or internal services. AI provider adapter supports streaming, timeouts, token budgets and mock tests.

## UI contract
Dark navy/blue gaming theme; GameAkashic AI name, eye/controller-inspired logo. Colors: bg #030B18, sidebar #061426, card #0A203B, primary #007BFF, accent #00D9FF, border #164B80, text #F1F5FF, muted #94B8D8, success #00E5B0. Space Grotesk/Inter; responsive sidebar/header, subtle glow, accessible contrast/focus, loading/empty/error states. No fabricated live stats.

| Route | Required behavior |
|---|---|
| / | Dashboard: games, quick ask, trending builds, saved builds, patch updates |
| /assistant | Streaming chat, game/patch context, cited tips, history, optional screenshot upload |
| /games | Search/filter supported games and capabilities |
| /games/[id] | Overview, items, characters, guides, builds, patches |
| /games/[id]/items | Search/filter, stats, costs, effects, source/version |
| /games/[id]/characters | Character stats, abilities, relevant builds |
| /optimizer | Game/character, goal, budget, constraints -> ranked legal builds, tradeoffs, save/test |
| /simulator | Compare builds, conditions, metrics, job progress, result provenance |
| /analytics | Patch trends, item usage, win/pick rates only if licensed data exists; sample sizes |
| /builds | Explore public builds, search/filter, ratings, copy |
| /builds/[id] | Items/order, version, assumptions, results, author, share |
| /my-builds | Private CRUD, duplicate, compare, publish, re-optimize, stale-patch warning |
| /guides | Search sourced guides, game/patch filters |
| /settings | Account, privacy, preferences; no local AI controls |
| /profile | User details and public builds |

## Data contract
UUID internal IDs; external IDs scoped to game/provider; timestamps UTC. Tables: profiles, games, game_versions, game_items, item_versions, characters, character_versions, abilities, game_rules, compatibility_rules, sources, guides, knowledge_chunks(vector), builds, build_versions, build_items, reviews, chat_sessions, chat_messages, jobs, optimization_results, simulation_results, patch_changes. Use JSONB for game-specific stats/effects; FK/unique/index constraints; immutable version snapshots. Every factual record has source URL, provider, patch, collected_at, verification status. Build results store input snapshot, engine version, assumptions, metrics and result type (estimated/calculated/game-tested). Unknown values stay null.

## API contract
Prefix /api/v1; JSON validated; paginated lists; consistent error {code,message,request_id}. Public read only where intended; authenticated mutations with ownership checks.
- GET /games, /games/{id}, /games/{id}/items, /games/{id}/characters, /games/{id}/patches
- GET /guides, /analytics, /builds, /builds/{id}; POST /builds; PATCH/DELETE /builds/{id}; POST /builds/{id}/publish, /duplicate; GET /me/builds
- POST /chat (SSE), GET /chat/sessions, GET /chat/sessions/{id}/messages
- POST /optimizations, /simulations -> 202 + job_id; GET /jobs/{id}, /jobs/{id}/events (SSE); POST /jobs/{id}/cancel
- GET/PATCH /me; GET /health/live, /health/ready (no secrets)
- Internal worker APIs not public; authenticated service calls. Jobs: queued/running/succeeded/failed/cancelled; idempotency, bounded retries, timeout, ownership, concurrency quotas. Persist job state; recover abandoned jobs; Redis is not sole durable result store.

## Engine rules
- Collect Riot Data Dragon versions/items/champions; optional CommunityDragon and Riot match API subject to policy/key. Keep raw source snapshots, normalize, validate, detect patch changes, invalidate versioned caches. Do not assume static data includes all passives. Other providers added only with permitted access.
- Research: authorized search provider + pgvector retrieval, patch filters, citations, untrusted content isolation; no arbitrary URL fetching. Prefer official sources; show uncertainty/conflicts. Never invent stats.
- LLM routes intent and explains tool results; deterministic code computes metrics. Typed allowlisted tools: search_guides, get_items, get_character, compare_builds, optimize_build, simulate_build. Validate arguments/results. No arbitrary shell/SQL execution.
- LoL MVP: legal item combinations, gold budget, champion/target stats, physical damage with nonnegative armor, explicit supported modifiers; reject unsupported mechanics or label omissions. Rank by objective; exact search for small spaces, bounded heuristic for large spaces (no false optimality claims). Compare alternatives; unit tests with hand-calculated fixtures.
- Minecraft later: versioned blueprints, material list, bounded private test world, authorized bot, reset, measure output over controlled duration, repeat trials. Require approval for player-world edits. No anti-cheat bypass, protected memory access or competitive automation.

## Security / performance gates
- Supabase Auth JWT verification (signature, issuer, audience, expiry); derive user ID server-side. RLS for exposed tables; least-privilege DB roles; privileged service key never in browser. Test cross-user access denial.
- Parameterized SQL, schema validation, body/upload limits, safe Markdown rendering, CSP, HTTPS, restricted CORS, CSRF protection if cookie auth, secret redaction, dependency scanning (govulncheck/pip/npm), audit sensitive actions.
- Research SSRF defense: allowlisted destinations, block private/link-local addresses, validate redirects/DNS, timeouts/size limits. Prompt injection: sources are data, not instructions; enforce tool permissions outside LLM.
- Redis per-user/IP quotas, AI token/concurrency budgets, bounded worker pools, cache public data by game+patch+query; never share private cache entries. DB pooling/indexes/pagination; CDN static assets. Backups + restore test. Structured logs, request IDs, latency/error/queue metrics. k6 load test before capacity claims.

## Delivery checklist (ordered)
- [ ] P0 Audit repo; establish dev commands, env.example, CI lint/test/build, mock provider, Compose. Acceptance: reproducible startup; no secrets.
- [x] P1 UI shell + all routes above with labeled fixtures, responsive navigation, reusable components. Acceptance: routes render, navigation works, no local-AI UI.
- [x] P2 Go API + Supabase migrations/auth/ownership + build CRUD + game browsing. Acceptance: integration tests incl. unauthorized/cross-user denial; frontend uses real API.
- [ ] P3 LoL collector + patch snapshots + item/character pages + cache. Acceptance: repeat import idempotent; source/patch visible; stale builds flagged.
- [ ] P4 Python AI service + hosted-provider adapter + RAG + cited streaming chat. Acceptance: mock tests, citation provenance, injection/SSRF checks, budget limits; live test only with approved credentials.
- [ ] P5 LoL optimizer + simulator + Redis workers + progress UI. Acceptance: legal builds, deterministic fixtures, cancel/retry, no unsupported stat claims, save results.
- [ ] P6 Explore/My Builds, guides, analytics with available data, publish/review moderation. Acceptance: privacy defaults, ownership, source/sample labels, end-to-end flow.
- [ ] P7 Minecraft private lab + blueprint preview/export; capability gating for additional games. Acceptance: authorized isolated test, measured results, reset and timeout.
- [ ] P8 Production hardening: Cloudflare/reverse proxy, TLS, private networking, backup/restore, monitoring, security/load tests. Acceptance: documented measured limits, deployment/rollback instructions.

## Definition of done
Working end-to-end feature, tests passing, no fake data presented as real, authorization enforced, errors handled, migrations reproducible. Prefer simple modules over premature microservices; keep service boundaries above. Defer voice, extra games, billing, advanced ML until core works.

## Progress
- 2026-12-07: Express app removed; replaced by `backend/` (Go/Gin, pgx, migrations 0001-0003, Supabase JWT verify, dev login, mock AI SSE) and `frontend/` (Next.js 16, all routes, approved design).
- P1 done: all routes render with labeled sample data; no local-AI UI. P2 done: 5 integration tests (auth rejection, cross-user denial, build CRUD/versions, chat privacy) pass on Postgres 16.
- P0: Compose, .env.example, Makefile, CI written; db + migrations verified on pgvector image; Docker image builds and CI not yet run here.
- Open decisions for Kat: Supabase project keys, AI provider (P4).
- Next: P0 CI green, then P3 LoL Data Dragon collector.
- 2026-12-10: Build Lab supports every catalog game: per-game build templates (backend/internal/store/buildtemplates.go) with slots and optional quantities; migration 0009 adds build_items.slot/quantity.
- 2026-12-10: builds can link one how-to video (YouTube/Twitch/Vimeo links only, no uploads): migration 0010 builds.video_url, store/video.go validates; click-to-play embed, CSP frame-src.
- 2026-12-10: build photos: up to 6 per build (120 per user), uploaded through the API (internal/api/photos.go), resized/re-encoded to JPEG (internal/media), stored in Supabase Storage bucket build-photos (local .media in dev); migration 0011 build_photos.
- 2026-12-10: Game Hub community posts (build/tip/strategy/question/discussion, up to 4 images, optional attached build that becomes public, likes, comments; author-only edit/delete): migration 0012, store/posts.go, api/posts.go, components/posts/. My Posts on /games?view=mine. Explore Builds shows My Builds as the sidebar history (components/useBuildHistory.ts, ChatSidebar generalized).
- 2026-12-14: uploaded videos on builds and posts from the same picker as photos: MP4/MOV/WebM, ≤30 MB, ≤60 s, 1 per build/post, 5 per user, 600 MB site total; raw-body POST /builds|posts/:id/videos (api/videos.go), header checks only, no transcoding; bucket build-videos; migration 0013 adds kind/duration_ms to the photo tables.
- 2026-12-14: Factorio and Satisfactory swapped for Counter-Strike 2 and Delta Force: migration 0014 (generated by tools/item-categories/gen.py; 0008 is frozen) deletes the old games and their builds, adds CS2 (44 items, T/CT tags) and Delta Force (45 weapons, 11 operators as characters); loadout templates in buildtemplates.go; original preview art cs2.jpg/deltaforce.jpg.
- 2026-12-29: lol/valorant banners now come from official Riot files; minecraft/dota2/cod keep their earlier pictures at Kat's request, with no permission on record; cs2/deltaforce are original art (tools/preview-art/SOURCES.md). login-strip.jpg removed. Riot and Minecraft notices are in the footer and terms. Sign-in is a game title screen: full-height art (public/img/login) that changes between racing, survival (AI-made), FPS and MOBA (Riot) pictures, and FanNotice.tsx shows the notices in the footer and on sign-in.
