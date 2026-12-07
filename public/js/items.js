import { mountShell, api, esc, $, $$, toast } from './layout.js';
import { icon } from './icons.js';
import { heroArt, gameBadge, itemIcon } from './art.js';

const GAMES = [['lol', 'League of Legends', 'L', 268], ['valorant', 'Valorant', 'V', 352], ['cod', 'Call of Duty', 'COD', 210], ['minecraft', 'Minecraft', 'M', 120], ['dota2', 'Dota 2', 'D', 8], ['factorio', 'Factorio', 'F', 32]];
const STATS = [['All', 'All'], ['ad', 'Attack Damage'], ['as', 'Attack Speed'], ['crit', 'Crit Chance'], ['ap', 'Ability Power'], ['ah', 'Ability Haste'], ['hp', 'Health'], ['armor', 'Armor'], ['ms', 'Move Speed']];
const state = { game: 'lol', q: '', role: 'All', stat: 'All', tier: 'All', sort: 'popular', page: 1, view: 'grid', selected: null };
const saved = new Set(JSON.parse(localStorage.getItem('gak.savedItems') || '[]'));
const statIcon = (k) => ({ ad: 'ad', as: 'as', crit: 'crit', critdmg: 'crown', ms: 'ms', leth: 'leth', pen: 'pen2', armor: 'armor', mr: 'mr', hp: 'hp', ah: 'ah', ap: 'ap', mana: 'mana', regen: 'regen', shield: 'shield' }[k] || 'sparkle');

function cardHtml(it) {
  return `<div class="icard ${state.selected === it.id ? 'sel' : ''}" data-id="${it.id}" tabindex="0" role="button" aria-label="${esc(it.name)}">
    <div class="top">${itemIcon(it, 52)}<div><h4>${esc(it.name)}</h4>
      <div class="cost"><i class="coin"></i>${it.cost.toLocaleString()} <span class="badge ${it.tier.toLowerCase()}">${it.tier}</span></div></div></div>
    <button class="bmk ${saved.has(it.id) ? 'on' : ''}" data-save="${it.id}" aria-label="Bookmark">${icon('bookmark', 'sm')}</button>
    <ul>${it.stats.map(([k, t]) => `<li>${icon(statIcon(k))}${esc(t)}</li>`).join('')}</ul></div>`;
}

function pager(page, pages) {
  const nums = [];
  for (let i = 1; i <= pages; i++) if (i <= 5 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
  let out = `<button data-p="${Math.max(1, page - 1)}" aria-label="Previous">${icon('arrowLeft', 'sm')}</button>`, last = 0;
  for (const n of nums) { if (n - last > 1) out += '<span>…</span>'; out += `<button data-p="${n}" class="${n === page ? 'active' : ''}">${n}</button>`; last = n; }
  return out + `<button data-p="${Math.min(pages, page + 1)}" aria-label="Next">${icon('arrowRight', 'sm')}</button>`;
}

async function load() {
  const grid = $('#igrid');
  if (state.game !== 'lol') {
    const g = GAMES.find((x) => x[0] === state.game);
    grid.innerHTML = `<div class="empty">${icon('database')}<b>${esc(g[1])} items are on the way</b>We're still adding this game's item data. Ask AI can answer item questions in the meantime.<br><a class="btn-ghost" href="/ask?q=${encodeURIComponent(`Best items in ${g[1]} right now`)}">${icon('chat', 'sm')} Ask about ${esc(g[1])} items</a></div>`;
    $('#ishow').innerHTML = `Showing <b>0</b> items`; $('#pager').innerHTML = ''; return;
  }
  const qs = new URLSearchParams({ game: state.game, q: state.q, role: state.role, stat: state.stat, tier: state.tier, sort: state.sort, page: state.page, perPage: 12 });
  const d = await api(`/api/items?${qs}`);
  $('#ishow').innerHTML = `Showing <b>${d.total}</b> items (Patch ${d.patch})`;
  grid.innerHTML = d.items.length ? d.items.map(cardHtml).join('') : `<div class="empty">${icon('search')}<b>No items match that</b>Try fewer filters or a shorter search.</div>`;
  $('#pager').innerHTML = d.pages > 1 ? pager(d.page, d.pages) : '';
  if (!state.selected && d.items[0]) select(d.items[0].id, false);
}

async function select(id, scroll = true) {
  state.selected = id;
  $$('.icard').forEach((c) => c.classList.toggle('sel', c.dataset.id === id));
  const it = await api(`/api/items/${encodeURIComponent(id)}`);
  const d = $('#detail'); d.hidden = false;
  d.innerHTML = `<button class="close" aria-label="Close">${icon('x')}</button>
    <div class="dh">${itemIcon(it, 106)}<div><h2>${esc(it.name)}</h2>
      <div class="tags"><span class="badge ${it.tier.toLowerCase()}">${it.tier}</span><span class="tagx">${icon('ad')} ${esc(it.role)}</span>${it.tags.map((t) => `<span class="tagx">${icon('ad')} ${esc(t)}</span>`).join('')}</div></div></div>
    <div class="kv"><div><small>Cost</small><b><i class="coin"></i>${it.cost.toLocaleString()}</b></div><div><small>Patch</small><b>${icon('layers', 'sm')} ${esc(it.patch)} <span class="badge current">Current</span></b></div></div>
    <div class="dsec"><h5>Stats</h5><ul>${it.stats.map(([k, t]) => `<li>${icon(statIcon(k))}${esc(t.replace('Crit Chance', 'Critical Strike Chance').replace('Crit Damage', 'Critical Strike Damage'))}</li>`).join('')}</ul></div>
    <div class="dsec"><h5>${icon('crown')} Unique Effect</h5><div class="uniq">${icon('crown')}<div><b>${esc(it.unique.name)}</b><p>${esc(it.unique.text)}</p></div></div></div>
    <div class="dsec"><h5>Builds Into</h5><div class="tree"><div class="root">${itemIcon(it, 44)}<span><i class="coin" style="width:11px;height:11px"></i>${it.cost.toLocaleString()}</span></div>
      <div class="lines"></div><div class="leaves">${it.buildsFrom.map(([n, c, ic, img]) => `<div class="leaf" title="${esc(n)}">${itemIcon({ icon: ic, hue: it.hue + 180, image: img }, 44)}<span>${c.toLocaleString()}</span></div>`).join('')}</div></div></div>
    <button class="btn-primary" data-usage>${icon('bars')} View Build Usage</button>
    <button class="btn-ghost" data-add>${icon('star')} Add to My Builds</button>`;
  $('.close', d).onclick = () => { d.hidden = true; state.selected = null; $$('.icard').forEach((c) => c.classList.remove('sel')); };
  $('[data-usage]', d).onclick = () => { location.href = `/ask?q=${encodeURIComponent(`Which champions build ${it.name} and when?`)}`; };
  $('[data-add]', d).onclick = () => toast(`${it.name} is in My Builds now. Nice pick!`);
  if (scroll && innerWidth < 1100) d.scrollIntoView({ behavior: 'smooth' });
}

async function init() {
  await mountShell('items', { tagline: 'The Gaming Knowledge Engine' });
  const sel = (id, lbl, ic, opts) => `<label class="select">${icon(ic)}<span class="lbl">${lbl}:</span><select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>${icon('down', 'chev')}</label>`;
  $('#main').innerHTML = `
  <section class="hero">${heroArt('items')}<div class="hero-content"><span class="hero-emblem">${icon('layers')}</span>
    <div><h1>Item <span class="ai">Database</span></h1><p>Browse, search and analyse in-game items, stats and patch changes</p></div></div></section>
  <div class="items-layout"><div>
    <div class="game-tabs" role="tablist">${GAMES.map(([id, n, glyph, hue]) => `<button data-g="${id}" class="${id === 'lol' ? 'active' : ''}">${gameBadge({ name: n, glyph, hue }, 30)} ${n}</button>`).join('')}
      <button data-soon>${icon('plus', 'sm')} More ${icon('down', 'sm')}</button></div>
    <div class="sub-tabs"><button class="active">${icon('flask', 'sm')} Items</button><button data-soon>${icon('flask', 'sm')} Item Builds</button>
      <button data-soon>${icon('tree', 'sm')} Crafting Tree</button><button data-soon>${icon('spark', 'sm')} Patch Changes <span class="count">14</span></button><button data-soon>${icon('table', 'sm')} Statistics</button></div>
    <div class="ifilters">
      <label class="field">${icon('search')}<input id="iq" placeholder="Search items..."></label>
      ${sel('role', 'Role', 'shield', [['All', 'All'], ['Marksman', 'Marksman'], ['Fighter', 'Fighter'], ['Mage', 'Mage'], ['Tank', 'Tank'], ['Support', 'Support']])}
      ${sel('stat', 'Stat', 'bars', STATS)}
      ${sel('tier', 'Tier', 'tag', [['All', 'All'], ['Mythic', 'Mythic'], ['Legendary', 'Legendary'], ['Epic', 'Epic']])}
      ${sel('patch', 'Patch', 'layers', [['14.23', '14.23']])}
      ${sel('sort', 'Sort', 'sort', [['popular', 'Popular'], ['cost-high', 'Cost: High'], ['cost-low', 'Cost: Low'], ['name', 'A–Z']])}
    </div>
    <div class="ishow"><span id="ishow"></span><div class="viewtog"><button class="active" data-v="grid" aria-label="Grid view">${icon('grid', 'sm')}</button><button data-v="list" aria-label="List view">${icon('list', 'sm')}</button></div></div>
    <div class="items-grid reveal" id="igrid"></div>
    <div class="pager" id="pager"></div>
  </div><aside class="detail" id="detail" hidden></aside></div>`;

  const reload = () => { state.page = 1; load(); };
  let t; $('#iq').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; reload(); }, 200); });
  for (const k of ['role', 'stat', 'tier', 'sort']) $(`#${k}`).addEventListener('change', (e) => { state[k] = e.target.value; reload(); });
  $$('.game-tabs [data-g]').forEach((b) => b.addEventListener('click', () => {
    $$('.game-tabs [data-g]').forEach((x) => x.classList.toggle('active', x === b)); state.game = b.dataset.g; state.selected = null; $('#detail').hidden = true; reload();
  }));
  $$('.viewtog button').forEach((b) => b.addEventListener('click', () => {
    $$('.viewtog button').forEach((x) => x.classList.toggle('active', x === b)); $('#igrid').classList.toggle('list', b.dataset.v === 'list');
  }));
  $('#pager').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { state.page = +b.dataset.p; load(); } });
  $('#igrid').addEventListener('click', (e) => {
    const s = e.target.closest('[data-save]');
    if (s) { const id = s.dataset.save; saved.has(id) ? saved.delete(id) : saved.add(id); s.classList.toggle('on'); localStorage.setItem('gak.savedItems', JSON.stringify([...saved])); toast(saved.has(id) ? 'Bookmarked. It\'s saved on this device.' : 'Bookmark cleared.'); return; }
    const c = e.target.closest('.icard'); if (c) select(c.dataset.id);
  });
  $('#igrid').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const c = e.target.closest('.icard'); if (c) select(c.dataset.id); } });

  const pre = new URLSearchParams(location.search).get('item');
  if (pre) state.selected = pre;
  await load();
  if (pre) select(pre);
}
init();
