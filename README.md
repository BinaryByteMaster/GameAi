# GameAkashic AI

The Ultimate Gaming Intelligence: a dark-blue neon gaming assistant website with four main pages and a Node.js backend.

| Page | URL | What it does |
| --- | --- | --- |
| Login | `/login` | Email + password (log in / sign up), Google (Gmail), Discord, Steam, Apple, or continue as a guest |
| Home | `/` | Welcome banner, quick Ask AI box, featured games, trending builds, progress chart, patch updates, saved builds, AI recommendations |
| Ask AI | `/ask` | Chat that streams answers from the Claude API, with a build card, sources, game context, tools and chat history |
| Game Hub | `/games` | All 7 games with category tabs, search, genre/platform/sort filters |
| Item Database | `/items` | 168 League of Legends items (Patch 14.23), filters, grid/list view, pagination and an item detail panel |

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm start
```

Open http://localhost:3000 and click **Continue as guest** (or sign in once Google/Apple are set up).
`npm run dev` restarts the server when you edit files, and `npm test` runs the API tests.

## Turn on the AI chat (Claude API)

Without a key, Ask AI replies with demo answers. To get real answers:

1. Create an API key at https://platform.claude.com (Settings → API keys).
2. Put it in `.env`: `ANTHROPIC_API_KEY=sk-ant-...`
3. Restart the server.

The chat uses `claude-opus-5-5` by default (change `CLAUDE_MODEL` to use another model). When the **Web Research** switch is on, Claude can search the web for the latest patch notes and guides, and the sources appear under the answer.

## Set up Sign in with Google (Gmail)

1. Go to the [Google Cloud Console](https://console.cloud.google.com/) and create (or pick) a project.
2. Open **APIs & Services → OAuth consent screen**, choose *External*, and fill in the app name, support email and the `email`, `profile`, `openid` scopes.
3. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
4. Under **Authorized redirect URIs** add `http://localhost:3000/auth/google/callback` (and your live URL later, for example `https://yourdomain.com/auth/google/callback`).
5. Copy the client ID and secret into `.env`:
   ```
   GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=xxxx
   ```
6. Restart the server. The Google button on the login page becomes active.

## Set up Sign in with Apple

Apple sign-in needs a paid Apple Developer account, and Apple only redirects to **https** addresses (not `localhost`). For local testing, use a tunnel such as `ngrok http 3000` and set `BASE_URL` to the https address it gives you.

1. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list), create an **App ID** with *Sign in with Apple* enabled.
2. Create a **Services ID** (for example `com.yourname.gameakashic.web`). This is your `APPLE_CLIENT_ID`. Enable *Sign in with Apple*, click **Configure**, pick the App ID, and add:
   - Domain: `yourdomain.com`
   - Return URL: `https://yourdomain.com/auth/apple/callback`
3. Under **Keys**, create a key with *Sign in with Apple* enabled. Download the `AuthKey_XXXXXXXXXX.p8` file (you can only download it once) and note the **Key ID**.
4. Your **Team ID** is shown at the top right of the developer site.
5. Fill in `.env`:
   ```
   BASE_URL=https://yourdomain.com
   APPLE_CLIENT_ID=com.yourname.gameakashic.web
   APPLE_TEAM_ID=ABCDE12345
   APPLE_KEY_ID=XXXXXXXXXX
   APPLE_PRIVATE_KEY_PATH=./AuthKey_XXXXXXXXXX.p8
   ```
6. Restart the server. Apple sends the user's name only the first time they sign in.

## Set up Sign in with Discord

1. Open the [Discord Developer Portal](https://discord.com/developers/applications), create an application, and go to **OAuth2**.
2. Add the redirect `http://localhost:3000/auth/discord/callback` (and your real domain later).
3. Copy the **Client ID** and **Client Secret** into `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `.env`, then restart.

## Set up Sign in with Steam

Steam uses OpenID, so there is nothing to register. Set `STEAM_ENABLED=true` in `.env`. To show the player's Steam name and avatar, also add a [Steam Web API key](https://steamcommunity.com/dev/apikey) as `STEAM_API_KEY`.

## Email + password accounts

The **Log In** and **Sign Up** form works with no setup. Accounts are saved with scrypt password hashes in `data/accounts.json` (gitignored). Use a real database and add password reset by email before going public.

Set `ALLOW_GUEST=false` when you want everyone to sign in.

## Design notes

The redesign follows three design guides: conversational UX, "interfaces that feel" and loading states.

- **Ask AI** opens with a welcome turn and suggestion chips for the selected game, confirms the game, champion and topic under the input ("Answering for…"), shows a thinking indicator with real steps while the answer loads, lets you stop an answer (button or Esc), offers follow-up chips after each answer, and recovers from errors step by step: retry first, then example questions, then links to other pages.
- **Loading:** every page shows a skeleton shaped like its content right away, content fades in with a short stagger, and images fade in when they arrive.
- **Feel:** ease-out motion at 150–300 ms, warm and brief copy for success, empty and error states, and all animation is switched off when the system asks for reduced motion.

## Project layout

```
server/
  index.js   Express app: pages, sessions and the JSON API
  auth.js    Google, Apple, Discord, Steam and email/password sign-in
  chat.js    Ask AI: streams Claude API answers to the browser (server-sent events)
  data.js    Mock data: games, items, builds, patches, progress
public/
  *.html     One page per screen (login, home, ask, games, items)
  css/app.css  The whole neon theme
  js/        layout.js (sidebar + header), icons.js, art.js, and one script per page
  img/       Put your own images here
test/        API tests (npm test)
```

### API

All `/api` routes need a signed-in session.

`GET /api/me`, `GET /api/home`, `GET /api/games?category=&q=&sort=`, `GET /api/items?game=lol&q=&role=&stat=&tier=&sort=&page=&perPage=`, `GET /api/items/:id`, `GET /api/ask/context`, `GET /api/chat/history`, `GET /api/chat/history/:id`, `POST /api/chat` (streams `text`, `card`, `sources`, `done` events), `GET /api/search?q=`.

## Images and artwork

**Real images (Riot Games titles).** Riot's ["Legal Jibber Jabber" policy](https://www.riotgames.com/en/legal) lets free fan projects use Riot's game assets, as long as the site shows Riot's notice. That notice is in the footer of every page and on the login page.

- League of Legends: the Ahri splash art (game card, build thumbnails), Ahri portrait (Ask AI build card) and item icons come from Riot's official [Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) CDN. The server checks for the newest Data Dragon version when it starts.
- Valorant: the Jett portrait on the game card comes from [valorant-api.com](https://valorant-api.com), a community mirror of the game's assets.

The policy does not allow paywalls on content that uses Riot's assets, so keep the "Pro Access" upgrade free (or remove it) if you publish the site with these images.

**Factorio (official screenshot).** Wube's [press kit](https://factorio.com/presskit) says "You are welcome to use any of the assets, screenshots, and artwork, that you can find on our website", so the Factorio card uses an official screenshot, credited in the footer.

**Original art (the rest).** Activision (Call of Duty), Valve (Dota 2) and Coffee Stain (Satisfactory) don't have a policy that clearly covers this kind of site, so those games use original artwork generated in `public/js/art.js`. Mojang's [usage guidelines](https://www.minecraft.net/usage-guidelines) let you use screenshots you take yourself (not their official art), as long as the site says "NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT." If you add your own Minecraft screenshot, add that line to the footer too. To use any image you have the rights to, put it in `public/img/` and add an `image` field in `server/data.js`:

```js
{ id: 'minecraft', name: 'Minecraft', image: '/img/games/minecraft.jpg', imagePos: '50% 30%', ... }
```

If an image fails to load, the original art shows instead. All image settings live in `server/images.js`. Game names are trademarks of their owners and are used only to refer to their games.

## Before going live

- Set `NODE_ENV=production`, a long random `SESSION_SECRET`, and `BASE_URL` to your https address.
- Users, chat history and sessions are kept in memory, so they reset when the server restarts. Swap in a database (and a session store such as `connect-redis` or `connect-pg-simple`) for real use.
- Replace the mock data in `server/data.js` with a live data source when you have one.
