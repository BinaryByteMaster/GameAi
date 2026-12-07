import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.ALLOW_GUEST = 'true';
process.env.ACCOUNTS_FILE = `/tmp/gak-accounts-${process.pid}.json`;
for (const k of ['DISCORD_CLIENT_ID', 'STEAM_ENABLED', 'STEAM_API_KEY']) delete process.env[k];
delete process.env.ANTHROPIC_API_KEY;
const { default: app } = await import('../server/index.js');
let server, base, cookie;

before(async () => {
  server = app.listen(0); await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('pages redirect to login when signed out', async () => {
  const r = await fetch(`${base}/items`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /^\/login\?returnTo=%2Fitems/);
  assert.equal((await fetch(`${base}/api/items`)).status, 401);
});

test('OAuth routes explain when providers are not configured', async () => {
  const g = await fetch(`${base}/auth/google`, { redirect: 'manual' });
  assert.equal(g.headers.get('location'), '/login?error=google_not_configured');
  const a = await fetch(`${base}/auth/apple`, { redirect: 'manual' });
  assert.equal(a.headers.get('location'), '/login?error=apple_not_configured');
  const d = await fetch(`${base}/auth/discord`, { redirect: 'manual' });
  assert.equal(d.headers.get('location'), '/login?error=discord_not_configured');
  const s = await fetch(`${base}/auth/steam`, { redirect: 'manual' });
  assert.equal(s.headers.get('location'), '/login?error=steam_not_configured');
});

test('email sign-up, wrong password, and log-in', async () => {
  const form = (b) => ({ method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(b) });
  const weak = await fetch(`${base}/auth/local/signup`, form({ email: 'kat@example.com', password: 'short' }));
  assert.equal(weak.headers.get('location'), '/login?mode=signup&error=weak_password');
  const up = await fetch(`${base}/auth/local/signup`, form({ email: 'Kat@Example.com', password: 'hunter2hunter2', name: 'Kat', returnTo: '/games' }));
  assert.equal(up.headers.get('location'), '/games');
  const dup = await fetch(`${base}/auth/local/signup`, form({ email: 'kat@example.com', password: 'hunter2hunter2' }));
  assert.equal(dup.headers.get('location'), '/login?mode=signup&error=email_taken');
  const bad = await fetch(`${base}/auth/local/login`, form({ email: 'kat@example.com', password: 'wrong-password' }));
  assert.match(bad.headers.get('location'), /^\/login\?error=bad_login/);
  const ok = await fetch(`${base}/auth/local/login`, form({ email: 'kat@example.com', password: 'hunter2hunter2', remember: 'on' }));
  assert.equal(ok.headers.get('location'), '/');
  const c = ok.headers.get('set-cookie').split(';')[0];
  const me = await (await fetch(`${base}/api/me`, { headers: { cookie: c } })).json();
  assert.equal(me.user.provider, 'email'); assert.equal(me.user.name, 'Kat');
});

test('guest sign-in creates a session', async () => {
  const r = await fetch(`${base}/auth/guest`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'returnTo=%2Fask' });
  assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/ask');
  cookie = r.headers.get('set-cookie').split(';')[0];
  const me = await (await fetch(`${base}/api/me`, { headers: { cookie } })).json();
  assert.equal(me.user.provider, 'guest');
});

test('item database paginates 168 items, 12 per page', async () => {
  const d = await (await fetch(`${base}/api/items?page=1`, { headers: { cookie } })).json();
  assert.equal(d.total, 168); assert.equal(d.pages, 14); assert.equal(d.items[0].name, 'Infinity Edge');
  const m = await (await fetch(`${base}/api/items?role=Mage&tier=Legendary`, { headers: { cookie } })).json();
  assert.ok(m.items.every((i) => i.role === 'Mage' && i.tier === 'Legendary'));
});

test('game hub counts match the design', async () => {
  const d = await (await fetch(`${base}/api/games`, { headers: { cookie } })).json();
  assert.equal(d.total, 7);
  assert.deepEqual(d.counts, { MOBA: 2, FPS: 2, Sandbox: 1, Automation: 2 });
});

test('chat streams a demo answer without an API key', async () => {
  const r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Best Ahri build?' }) });
  const body = await r.text();
  assert.match(body, /event: card/); assert.match(body, /event: done/);
});
