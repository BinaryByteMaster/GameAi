// Shared shell: header, sidebar, search, user menu, toasts.
import { icon } from './icons.js';
import { brandMark } from './art.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function api(path, opts) {
  const res = await fetch(path, opts);
  if (res.status === 401) { location.href = `/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`; throw new Error('auth'); }
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

const NAV = [
  ['Workspace', [['home', 'Home', '/', 'home'], ['ask', 'Ask AI', '/ask', 'chat'], ['games', 'Game Hub', '/games', 'gamepad']]],
  ['AI Tools', [['optimizer', 'Build Optimizer', '#', 'layers'], ['simulator', 'Simulator', '#', 'flask'], ['analysis', 'Data Analysis', '#', 'bars']]],
  ['Database', [['items', 'Item Database', '/items', 'database'], ['champions', 'Champion Database', '#', 'atom']]],
  ['Library', [['explore', 'Explore Builds', '#', 'compass'], ['mybuilds', 'My Builds', '#', 'bookmark'], ['guides', 'Game Guides', '#', 'book']]],
];

export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

export async function mountShell(page, { tagline = 'The Ultimate Gaming Intelligence', searchPlaceholder = 'Search games, items, builds, guides...' } = {}) {
  const app = $('.app');
  const me = await api('/api/me');
  const u = me.user;
  const avatar = u.picture ? `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : `<span>${esc((u.name || 'G')[0].toUpperCase())}</span>`;

  app.insertAdjacentHTML('afterbegin', `
  <header class="topbar">
    <button class="iconbtn menu-btn" aria-label="Menu">${icon('menu')}</button>
    <a class="brand" href="/">${brandMark(52)}<div><b>GameAkashic <span>AI</span></b><small>${esc(tagline)}</small></div></a>
    <form class="search" role="search" autocomplete="off">
      ${icon('search')}<input name="q" placeholder="${esc(searchPlaceholder)}" aria-label="Search">
      <kbd>Ctrl + K</kbd><div class="search-results" hidden></div>
    </form>
    <div class="hright">
      <button class="iconbtn bell" aria-label="Notifications">${icon('bell')}<i class="dot"></i></button>
      <div class="user">
        <button class="user-btn" aria-haspopup="true" aria-expanded="false">
          <span class="avatar">${avatar}</span>
          <span class="user-meta"><b>${esc(u.name)}</b><small>${icon('star', 'tiny')} ${esc(u.plan || 'Premium')}</small></span>
          ${icon('down', 'chev')}
        </button>
        <div class="user-menu" hidden>
          <div class="um-head"><b>${esc(u.name)}</b><small>${esc(u.email || (u.provider === 'guest' ? 'Guest session' : ''))}</small></div>
          <a href="#" data-soon>${icon('user')} Profile</a><a href="#" data-soon>${icon('settings')} Settings</a>
          <form method="post" action="/auth/logout"><button>${icon('logout')} Sign out</button></form>
        </div>
      </div>
    </div>
  </header>
  <nav class="sidebar" aria-label="Main">
    ${NAV.map(([title, links]) => `<div class="nav-group"><h6>${title}</h6>${links.map(([key, label, href, ic]) =>
      `<a href="${href}" class="${key === page ? 'active' : ''}" ${href === '#' ? 'data-soon' : ''}>${icon(ic)}<span>${label}</span></a>`).join('')}</div>`).join('')}
    <div class="nav-group"><a href="#" data-soon>${icon('settings')}<span>Settings</span></a></div>
    <div class="pro-card">
      <svg viewBox="0 0 64 40" width="64" height="40" aria-hidden="true"><path d="M6 32L2 10l16 10L32 2l14 18 16-10-4 22z" fill="none" stroke="#6fe3ff" stroke-width="2.5"/><path d="M8 36h48" stroke="#6fe3ff" stroke-width="3"/></svg>
      <b>Pro Access</b><p>Unlock advanced analysis, more simulations and priority features.</p>
      <button class="btn-primary sm" data-soon>Upgrade Now ${icon('arrowRight')}</button>
    </div>
  </nav>`);

  // Interactions
  const userBtn = $('.user-btn'), menu = $('.user-menu');
  userBtn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; userBtn.setAttribute('aria-expanded', String(!menu.hidden)); });
  document.addEventListener('click', () => { menu.hidden = true; $('.search-results').hidden = true; });
  $('.menu-btn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('.bell').addEventListener('click', () => toast('You\'re all caught up. No new notifications.'));
  document.addEventListener('click', (e) => { const s = e.target.closest('[data-soon]'); if (s) { e.preventDefault(); toast('This part is still being built. Check back soon!'); } });

  const form = $('.search'), input = form.q, results = $('.search-results');
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = input.value.trim();
      if (!q) { results.hidden = true; return; }
      const { results: list } = await api(`/api/search?q=${encodeURIComponent(q)}`);
      results.innerHTML = list.map((r) => `<a href="${esc(r.href)}"><small>${esc(r.type)}</small>${esc(r.name)}</a>`).join('');
      results.hidden = false;
    }, 180);
  });
  form.addEventListener('click', (e) => e.stopPropagation());
  form.addEventListener('submit', (e) => { e.preventDefault(); const q = input.value.trim(); if (q) location.href = `/ask?q=${encodeURIComponent(q)}`; });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.focus(); } });
  $('main').insertAdjacentHTML('afterend', `<footer class="legal">GameAkashic AI was created under Riot Games' &quot;Legal Jibber Jabber&quot; policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project. Factorio screenshot courtesy of Wube Software's press kit. Other game names are trademarks of their owners and are used only to refer to their games.</footer>`);
  return me;
}
