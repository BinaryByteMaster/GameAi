// Sign in with Google and Sign in with Apple (OAuth 2.0 / OpenID Connect).
// No passport dependency: both flows are short, and `jose` verifies the
// ID tokens against each provider's published keys.
import fs from 'node:fs';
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
    allowGuest: (env.ALLOW_GUEST ?? 'true') !== 'false',
  };
}

export function providers() {
  const c = cfg();
  return {
    google: Boolean(c.google.id && c.google.secret),
    apple: Boolean(c.apple.id && c.apple.team && c.apple.key && c.apple.privateKey),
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

function login(req, res, profile, returnTo) {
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
