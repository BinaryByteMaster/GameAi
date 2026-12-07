import { mountShell, api, esc, $, $$, toast } from './layout.js';
import { icon } from './icons.js';
import { heroArt, scene, gameBadge } from './art.js';

const CATS = [['all', 'All Games', 'grid'], ['MOBA', 'MOBA', 'swords'], ['FPS', 'FPS', 'crosshair'], ['Sandbox', 'Sandbox', 'box'], ['Automation', 'Automation', 'settings']];
let all = [], state = { cat: 'all', q: '', genre: 'All', platform: 'All', sort: 'popular' };

const playersNum = (s) => parseFloat(s) * (s.includes('M') ? 1e6 : 1);

function card(g, small) {
  const hot = g.tags?.includes('hot');
  return `<article class="gcard ${small ? 'small' : ''}">
    <div class="art">${scene(g.scene, g.hue, { image: g.image, pos: g.imagePos, overlay: g.imageMode === 'overlay' })}
      <div class="pills"><span class="pill">${icon(hot ? 'fire' : 'users')} ${esc(g.players)} Players</span><span class="pill">${esc(g.version)}</span></div></div>
    <div class="info">
      <div class="title">${gameBadge(g, small ? 40 : 46)}<div><h3>${esc(g.name)}</h3><div class="sub"><span>${esc(g.genre)}</span>|<span>${esc(g.studio)}</span></div></div>
        <span class="plats">${g.platforms.map((p) => icon(p)).join('')}</span></div>
      <p>${esc(g.description)}</p>
      <div class="acts">
        <a href="/ask?q=${encodeURIComponent(`Best builds for ${g.name}`)}">${icon('layers')} Builds</a>
        <a href="#" data-soon>${icon('wand')} Optimizer</a>
        <a href="#" data-soon>${icon('flask')} Simulator</a>
        <a href="${g.id === 'lol' ? '/items' : '#'}" ${g.id === 'lol' ? '' : 'data-soon'}>${icon('bars')} Data</a>
      </div></div></article>`;
}

function render() {
  let list = all.filter((g) => state.cat === 'all' || (g.category || g.genre) === state.cat)
    .filter((g) => state.genre === 'All' || g.genre === state.genre)
    .filter((g) => state.platform === 'All' || g.platforms.includes(state.platform))
    .filter((g) => !state.q || g.name.toLowerCase().includes(state.q.toLowerCase()));
  if (state.sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === 'popular') list = [...list].sort((a, b) => all.indexOf(a) - all.indexOf(b));
  if (state.sort === 'players') list = [...list].sort((a, b) => playersNum(b.players) - playersNum(a.players));
  $('#grid').innerHTML = list.length ? list.map((g, i) => card(g, list.length > 3 && i >= 3)).join('')
    : `<div class="empty">${icon('search')}<b>No games match that yet</b>Try a different name or clear the filters to see all ${all.length} games.<br><button class="btn-ghost" data-reset>Show all games</button></div>`;
}

async function init() {
  await mountShell('games', { tagline: 'The Gaming Intelligence Engine', searchPlaceholder: 'Search games, champions, items, builds, or ask anything...' });
  const d = await api('/api/games');
  all = d.games;
  state.q = new URLSearchParams(location.search).get('q') || '';
  const genres = [...new Set(all.map((g) => g.genre))];
  const counts = { all: d.total, ...d.counts };

  $('#main').innerHTML = `
  <section class="hero">${heroArt('hub')}<div class="hero-content"><span class="hero-emblem">${icon('eye')}</span>
    <div><h1>Game <span class="ai">Hub</span></h1><p>Discover games, data, builds and powerful tools</p></div></div></section>
  <div class="cat-tabs" role="tablist">${CATS.map(([k, l, ic]) => `<button role="tab" data-cat="${k}" class="${k === 'all' ? 'active' : ''}">${icon(ic)} ${l} (${counts[k] || 0})</button>`).join('')}</div>
  <div class="toolbar">
    <label class="field">${icon('search')}<input id="gq" placeholder="Search games..." value="${esc(state.q)}"></label>
    <label class="select">${icon('layers')}<span class="lbl">Genre:</span><select id="genre"><option>All</option>${genres.map((g) => `<option>${esc(g)}</option>`).join('')}</select>${icon('down', 'chev')}</label>
    <label class="select">${icon('monitor')}<span class="lbl">Platform:</span><select id="platform"><option>All</option><option value="windows">PC</option><option value="apple">Mac</option><option value="playstation">PlayStation</option><option value="xbox">Xbox</option><option value="switch">Switch</option></select>${icon('down', 'chev')}</label>
    <label class="select">${icon('tag')}<span class="lbl">Tools:</span><select id="tools"><option>All</option><option>Builds</option><option>Optimizer</option><option>Simulator</option><option>Data</option></select>${icon('down', 'chev')}</label>
    <label class="select">${icon('sort')}<span class="lbl">Sort:</span><select id="sort"><option value="popular">Popular</option><option value="players">Players</option><option value="name">A–Z</option></select>${icon('down', 'chev')}</label>
  </div>
  <div class="games-grid reveal" id="grid"></div>`;
  $('#grid').addEventListener('click', (e) => { if (!e.target.closest('[data-reset]')) return; Object.assign(state, { cat: 'all', q: '', genre: 'All', platform: 'All' }); $('#gq').value = ''; $('#genre').value = 'All'; $('#platform').value = 'All'; $$('.cat-tabs button').forEach((x) => x.classList.toggle('active', x.dataset.cat === 'all')); render(); });

  $$('.cat-tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.cat-tabs button').forEach((x) => x.classList.toggle('active', x === b)); state.cat = b.dataset.cat; render();
  }));
  $('#gq').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('#genre').addEventListener('change', (e) => { state.genre = e.target.value; render(); });
  $('#platform').addEventListener('change', (e) => { state.platform = e.target.value; render(); });
  $('#sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
  $('#tools').addEventListener('change', () => toast('Every game here works with all four tools.'));
  render();
}
init();
