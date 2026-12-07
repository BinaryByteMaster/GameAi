import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { authRouter, requireUser, providers } from './auth.js';
import { handleChat, historyFor, aiEnabled } from './chat.js';
import * as data from './data.js';
import { applyImages, refreshVersion } from './images.js';

applyImages(data);
if (process.env.NODE_ENV !== 'test') refreshVersion(data);

const here = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(here, '..', 'public');
const app = express();
const isProd = process.env.NODE_ENV === 'production';

if (isProd) app.set('trust proxy', 1);
if (isProd && !process.env.SESSION_SECRET) console.warn('[warn] SESSION_SECRET is not set. Set it before going live.');

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  name: 'gak.sid',
  secret: process.env.SESSION_SECRET || 'dev-only-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 1000 * 60 * 60 * 24 * 14 },
}));

// Static assets (css, js, img) are public; HTML pages are routed below.
app.use('/css', express.static(path.join(pub, 'css')));
app.use('/js', express.static(path.join(pub, 'js')));
app.use('/img', express.static(path.join(pub, 'img')));

app.use(authRouter());

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.sendFile(path.join(pub, 'login.html'));
});

const pages = { '/': 'index.html', '/ask': 'ask.html', '/games': 'games.html', '/items': 'items.html' };
for (const [route, file] of Object.entries(pages)) {
  app.get(route, requireUser, (req, res) => res.sendFile(path.join(pub, file)));
}

// ---------------- API ----------------
const api = express.Router();
api.use(requireUser);

api.get('/me', (req, res) => res.json({ user: req.session.user, aiEnabled: aiEnabled(), providers: providers() }));

api.get('/home', (req, res) => res.json({
  games: data.games, trending: data.trendingBuilds, patches: data.patches, progress: data.progress,
  saved: data.savedBuilds, recommendations: data.recommendations,
  itemsById: Object.fromEntries(data.items.slice(0, 20).map((i) => [i.id, i])),
}));

api.get('/games', (req, res) => {
  const { category, q, sort } = req.query;
  let list = data.games.filter((g) => !category || category === 'all' || (g.category || g.genre) === category);
  if (q) list = list.filter((g) => g.name.toLowerCase().includes(String(q).toLowerCase()));
  if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  res.json({ games: list, counts: countBy(data.games, (g) => g.category || g.genre), total: data.games.length });
});

api.get('/items', (req, res) => {
  const { game = 'lol', q, role, tier, sort = 'popular' } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(48, Math.max(1, parseInt(req.query.perPage, 10) || 12));
  let list = data.items.filter((i) => i.game === game);
  if (q) list = list.filter((i) => i.name.toLowerCase().includes(String(q).toLowerCase()));
  if (role && role !== 'All') list = list.filter((i) => i.role === role);
  if (tier && tier !== 'All') list = list.filter((i) => i.tier === tier);
  if (req.query.stat && req.query.stat !== 'All') list = list.filter((i) => i.stats.some(([k]) => k === req.query.stat));
  const sorters = { popular: (a, b) => b.popularity - a.popularity, 'cost-high': (a, b) => b.cost - a.cost,
    'cost-low': (a, b) => a.cost - b.cost, name: (a, b) => a.name.localeCompare(b.name) };
  list = [...list].sort(sorters[sort] || sorters.popular);
  const total = list.length;
  res.json({ total, page, pages: Math.max(1, Math.ceil(total / perPage)), patch: '14.23',
    items: list.slice((page - 1) * perPage, page * perPage) });
});

api.get('/items/:id', (req, res) => {
  const item = data.items.find((i) => i.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  res.json(item);
});

api.get('/ask/context', (req, res) => res.json({
  games: data.games.map(({ id, name, glyph, hue }) => ({ id, name, glyph, hue })),
  champions: data.champions, topics: data.topics, ahriBuild: data.ahriBuild,
  itemsById: Object.fromEntries(data.items.slice(0, 20).map((i) => [i.id, i])),
}));

api.get('/chat/history', (req, res) => res.json(historyFor(req.session.user.id).map(({ messages, ...c }) => ({ ...c, count: messages.length }))));
api.get('/chat/history/:id', (req, res) => {
  const c = historyFor(req.session.user.id).find((x) => x.id === req.params.id);
  return c ? res.json(c) : res.status(404).json({ error: 'Not found' });
});
api.post('/chat', handleChat);

api.get('/search', (req, res) => {
  const q = String(req.query.q || '').toLowerCase().trim();
  if (!q) return res.json({ results: [] });
  const results = [
    ...data.games.filter((g) => g.name.toLowerCase().includes(q)).map((g) => ({ type: 'Game', name: g.name, href: `/games?q=${encodeURIComponent(g.name)}` })),
    ...data.items.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 6).map((i) => ({ type: 'Item', name: i.name, href: `/items?item=${i.id}` })),
    ...data.trendingBuilds.filter((b) => b.title.toLowerCase().includes(q)).map((b) => ({ type: 'Build', name: b.title, href: '/' })),
  ].slice(0, 10);
  results.push({ type: 'Ask AI', name: `Ask GameAkashic AI: "${req.query.q}"`, href: `/ask?q=${encodeURIComponent(req.query.q)}` });
  res.json({ results });
});

app.use('/api', api);

app.use((req, res) => res.status(404).send('Not found'));
app.use((err, req, res, _next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });

function countBy(list, fn) {
  return list.reduce((acc, x) => { const k = fn(x); acc[k] = (acc[k] || 0) + 1; return acc; }, {});
}

const port = Number(process.env.PORT) || 3000;
if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    const p = providers();
    console.log(`GameAkashic AI running at http://localhost:${port}`);
    console.log(`  Claude API: ${aiEnabled() ? 'on' : 'off (demo answers)'} | Google: ${p.google ? 'on' : 'off'} | Apple: ${p.apple ? 'on' : 'off'} | Discord: ${p.discord ? 'on' : 'off'} | Steam: ${p.steam ? 'on' : 'off'} | Guest: ${p.guest ? 'on' : 'off'}`);
  });
}

export default app;
