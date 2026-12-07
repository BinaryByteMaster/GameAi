// Sign in with Google, Apple, Discord (OAuth 2.0), Steam (OpenID 2.0) and email + password.
// No passport dependency: both flows are short, and `jose` verifies the
// ID tokens against each provider's published keys.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { SignJWT, jwtVerify, createRemoteJWKSet, importPKCS8 } from 'jose';

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const APPLE_JWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

export const users = new Map(); // id -> user. Swap for a database in production.

function cfg() {
  const env = process.env;
  const base = (env.BASE_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/$/, '');
  let applePrivateKey = env.APPLE_PRIVATE_KEY ? env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n') : '';
  if (!applePrivateKey && env.APPLE_PRIVATE_KEY_PATH) {
    try { applePrivateKey = fs.readFileSync(env.APPLE_PRIVATE_KEY_PATH, 'utf8'); } catch { /* reported as not configured */ }
  }
  return {
    base,
    secret: new TextEncoder().encode(env.SESSION_SECRET || 'dev-only-secret-change-me'),
    google: { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET, redirect: `${base}/auth/google/callback` },
    apple: { id: env.APPLE_CLIENT_ID, team: env.APPLE_TEAM_ID, key: env.APPLE_KEY_ID, privateKey: applePrivateKey, redirect: `${base}/auth/apple/callback` },
    discord: { id: env.DISCORD_CLIENT_ID, secret: env.DISCORD_CLIENT_SECRET, redirect: `${base}/auth/discord/callback` },
    steam: { enabled: (env.STEAM_ENABLED ?? '') === 'true' || Boolean(env.STEAM_API_KEY), apiKey: env.STEAM_API_KEY, returnUrl: `${base}/auth/steam/callback`, realm: `${base}/` },
    accountsFile: env.ACCOUNTS_FILE || path.resolve('data/accounts.json'),
    allowGuest: (env.ALLOW_GUEST ?? 'true') !== 'false',
  };
}

export function providers() {
  const c = cfg();
  return {
    google: Boolean(c.google.id && c.google.secret),
    apple: Boolean(c.apple.id && c.apple.team && c.apple.key && c.apple.privateKey),
    discord: Boolean(c.discord.id && c.discord.secret),
    steam: c.steam.enabled,
    email: true,
    guest: c.allowGuest,
  };
}

// The OAuth `state` is a short-lived signed token, so it survives Apple's
// cross-site form POST, where the session cookie is not sent.
async function makeState(provider, returnTo) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const state = await new SignJWT({ p: provider, n: nonce, r: returnTo })
    .setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('10m').sign(cfg().secret);
  return { state, nonce };
}

async function readState(state, provider) {
  const { payload } = await jwtVerify(String(state || ''), cfg().secret);
  if (payload.p !== provider) throw new Error('State does not match provider');
  return payload;
}

function safeReturn(r) {
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/';
}

// ---------- Email + password accounts ----------
// Stored in a small JSON file (data/accounts.json, gitignored) with scrypt
// password hashes. Swap for a real database before going public.
let accounts = null;
function loadAccounts() {
  if (accounts) return accounts;
  try { accounts = JSON.parse(fs.readFileSync(cfg().accountsFile, 'utf8')); } catch { accounts = {}; }
  return accounts;
}
function saveAccounts() {
  const f = cfg().accountsFile;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(accounts, null, 2));
}
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k))));
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt:${salt.toString('hex')}:${(await scrypt(pw, salt)).toString('hex')}`;
}
async function checkPassword(pw, stored) {
  const [, salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const k = await scrypt(pw, Buffer.from(salt, 'hex'));
  return crypto.timingSafeEqual(k, Buffer.from(hash, 'hex'));
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function login(req, res, profile, returnTo, remember = true) {
  const id = `${profile.provider}:${profile.sub}`;
  const existing = users.get(id) || {};
  const user = {
    id, provider: profile.provider,
    email: profile.email || existing.email || null,
    name: profile.name || existing.name || (profile.email ? profile.email.split('@')[0] : 'Gamer'),
    picture: profile.picture || existing.picture || null,
    plan: existing.plan || 'Premium',
  };
  users.set(id, user);
  req.session.regenerate((err) => {
    if (err) return res.redirect('/login?error=session');
    req.session.user = user;
    if (!remember) req.session.cookie.expires = false; // ends when the browser closes
    req.session.save(() => res.redirect(safeReturn(returnTo)));
  });
}

async function appleClientSecret(c) {
  const key = await importPKCS8(c.apple.privateKey, 'ES256');
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: c.apple.key })
    .setIssuer(c.apple.team).setSubject(c.apple.id).setAudience('https://appleid.apple.com')
    .setIssuedAt().setExpirationTime('5m').sign(key);
}

export function authRouter() {
  const r = express.Router();

  r.get('/auth/providers', (req, res) => res.json(providers()));

  // ---------- Google ----------
  r.get('/auth/google', async (req, res) => {
    const c = cfg();
    if (!providers().google) return res.redirect('/login?error=google_not_configured');
    const { state, nonce } = await makeState('google', safeReturn(req.query.returnTo));
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: c.google.id, redirect_uri: c.google.redirect, response_type: 'code',
      scope: 'openid email profile', state, nonce, prompt: 'select_account',
    }).toString();
    res.redirect(url.toString());
  });

  r.get('/auth/google/callback', async (req, res) => {
    const c = cfg();
    try {
      if (req.query.error) throw new Error(String(req.query.error));
      const st = await readState(req.query.state, 'google');
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(req.query.code || ''), client_id: c.google.id, client_secret: c.google.secret,
          redirect_uri: c.google.redirect, grant_type: 'authorization_code',
        }),
      });
      const tokens = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(tokens.error_description || 'Token exchange failed');
      const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: c.google.id,
      });
      if (payload.nonce !== st.n) throw new Error('Nonce mismatch');
      login(req, res, { provider: 'google', sub: payload.sub, email: payload.email, name: payload.name, picture: payload.picture }, st.r);
    } catch (e) {
      console.error('[auth] Google sign-in failed:', e.message);
      res.redirect('/login?error=google_failed');
    }
  });

  // ---------- Apple ----------
  r.get('/auth/apple', async (req, res) => {
    const c = cfg();
    if (!providers().apple) return res.redirect('/login?error=apple_not_configured');
    const { state, nonce } = await makeState('apple', safeReturn(req.query.returnTo));
    const url = new URL('https://appleid.apple.com/auth/authorize');
    url.search = new URLSearchParams({
      client_id: c.apple.id, redirect_uri: c.apple.redirect, response_type: 'code id_token',
      response_mode: 'form_post', scope: 'name email', state, nonce,
    }).toString();
    res.redirect(url.toString());
  });

  r.post('/auth/apple/callback', express.urlencoded({ extended: false }), async (req, res) => {
    const c = cfg();
    try {
      if (req.body.error) throw new Error(String(req.body.error));
      const st = await readState(req.body.state, 'apple');
      // Exchange the code too, which proves the request came through our Apple app.
      const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: c.apple.id, client_secret: await appleClientSecret(c), code: String(req.body.code || ''),
          grant_type: 'authorization_code', redirect_uri: c.apple.redirect,
        }),
      });
      const tokens = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(tokens.error || 'Token exchange failed');
      const { payload } = await jwtVerify(tokens.id_token, APPLE_JWKS, { issuer: 'https://appleid.apple.com', audience: c.apple.id });
      if (payload.nonce !== st.n) throw new Error('Nonce mismatch');
      // Apple sends the user's name only on the very first sign-in.
      let name;
      try {
        const u = req.body.user ? JSON.parse(req.body.user) : null;
        if (u?.name) name = [u.name.firstName, u.name.lastName].filter(Boolean).join(' ');
      } catch { /* ignore */ }
      login(req, res, { provider: 'apple', sub: payload.sub, email: payload.email, name }, st.r);
    } catch (e) {
      console.error('[auth] Apple sign-in failed:', e.message);
      res.redirect('/login?error=apple_failed');
    }
  });

  // ---------- Discord (OAuth 2.0) ----------
  r.get('/auth/discord', async (req, res) => {
    const c = cfg();
    if (!providers().discord) return res.redirect('/login?error=discord_not_configured');
    const { state } = await makeState('discord', safeReturn(req.query.returnTo));
    const url = new URL('https://discord.com/oauth2/authorize');
    url.search = new URLSearchParams({
      client_id: c.discord.id, redirect_uri: c.discord.redirect, response_type: 'code',
      scope: 'identify email', state, prompt: 'none',
    }).toString();
    res.redirect(url.toString());
  });

  r.get('/auth/discord/callback', async (req, res) => {
    const c = cfg();
    try {
      if (req.query.error) throw new Error(String(req.query.error));
      const st = await readState(req.query.state, 'discord');
      const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code', code: String(req.query.code || ''), redirect_uri: c.discord.redirect,
          client_id: c.discord.id, client_secret: c.discord.secret,
        }),
      });
      const tokens = await tokenRes.json();
      if (!tokenRes.ok) throw new Error(tokens.error_description || 'Token exchange failed');
      const meRes = await fetch('https://discord.com/api/users/@me', { headers: { authorization: `Bearer ${tokens.access_token}` } });
      const me = await meRes.json();
      if (!meRes.ok || !me.id) throw new Error('Could not read the Discord profile');
      const picture = me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png?size=128` : null;
      login(req, res, { provider: 'discord', sub: me.id, email: me.verified ? me.email : null, name: me.global_name || me.username, picture }, st.r);
    } catch (e) {
      console.error('[auth] Discord sign-in failed:', e.message);
      res.redirect('/login?error=discord_failed');
    }
  });

  // ---------- Steam (OpenID 2.0) ----------
  r.get('/auth/steam', async (req, res) => {
    const c = cfg();
    if (!providers().steam) return res.redirect('/login?error=steam_not_configured');
    const { state } = await makeState('steam', safeReturn(req.query.returnTo));
    const url = new URL('https://steamcommunity.com/openid/login');
    url.search = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0', 'openid.mode': 'checkid_setup',
      'openid.return_to': `${c.steam.returnUrl}?state=${encodeURIComponent(state)}`, 'openid.realm': c.steam.realm,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
    }).toString();
    res.redirect(url.toString());
  });

  r.get('/auth/steam/callback', async (req, res) => {
    const c = cfg();
    try {
      const st = await readState(req.query.state, 'steam');
      const q = req.query;
      if (q['openid.mode'] !== 'id_res') throw new Error('Steam sign-in was cancelled');
      if (!String(q['openid.return_to'] || '').startsWith(c.steam.returnUrl)) throw new Error('return_to mismatch');
      // Ask Steam to confirm the signed response really came from it.
      const check = new URLSearchParams();
      for (const [k, v] of Object.entries(q)) if (k.startsWith('openid.')) check.set(k, String(v));
      check.set('openid.mode', 'check_authentication');
      const vr = await fetch('https://steamcommunity.com/openid/login', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: check,
      });
      if (!/is_valid\s*:\s*true/.test(await vr.text())) throw new Error('Steam did not confirm the sign-in');
      const m = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/.exec(String(q['openid.claimed_id'] || ''));
      if (!m) throw new Error('Bad Steam ID');
      const steamId = m[1];
      let name = `Steam player ${steamId.slice(-4)}`, picture = null;
      if (c.steam.apiKey) {
        try {
          const pr = await fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(c.steam.apiKey)}&steamids=${steamId}`);
          const p = (await pr.json())?.response?.players?.[0];
          if (p) { name = p.personaname || name; picture = p.avatarfull || null; }
        } catch { /* keep defaults */ }
      }
      login(req, res, { provider: 'steam', sub: steamId, name, picture }, st.r);
    } catch (e) {
      console.error('[auth] Steam sign-in failed:', e.message);
      res.redirect('/login?error=steam_failed');
    }
  });

  // ---------- Email + password ----------
  r.post('/auth/local/signup', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim().slice(0, 40);
    const back = (code) => res.redirect(`/login?mode=signup&error=${code}`);
    if (!EMAIL_RE.test(email)) return back('bad_email');
    if (password.length < 8) return back('weak_password');
    const db = loadAccounts();
    if (db[email]) return back('email_taken');
    db[email] = { id: crypto.randomUUID(), name: name || email.split('@')[0], hash: await hashPassword(password), created: new Date().toISOString() };
    saveAccounts();
    login(req, res, { provider: 'email', sub: db[email].id, email, name: db[email].name }, req.body?.returnTo);
  });

  r.post('/auth/local/login', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const acct = loadAccounts()[email];
    const ok = acct ? await checkPassword(password, acct.hash) : (await hashPassword(password), false); // same work either way
    if (!ok) return res.redirect(`/login?error=bad_login&returnTo=${encodeURIComponent(safeReturn(req.body?.returnTo))}`);
    login(req, res, { provider: 'email', sub: acct.id, email, name: acct.name }, req.body?.returnTo, req.body?.remember === 'on');
  });

  // ---------- Guest + logout ----------
  r.post('/auth/guest', (req, res) => {
    if (!providers().guest) return res.status(403).json({ error: 'Guest access is disabled' });
    req.session.regenerate(() => {
      req.session.user = { id: 'guest', provider: 'guest', name: 'AkashicGamer', email: null, picture: null, plan: 'Guest' };
      req.session.save(() => res.redirect(safeReturn(req.body?.returnTo)));
    });
  });

  r.post('/auth/logout', (req, res) => {
    req.session.destroy(() => { res.clearCookie('gak.sid'); res.redirect('/login'); });
  });

  return r;
}

export function requireUser(req, res, next) {
  if (req.session?.user) return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(401).json({ error: 'Sign in required' });
  res.redirect(`/login?returnTo=${encodeURIComponent(req.originalUrl)}`);
}
