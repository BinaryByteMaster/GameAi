import { mountShell, api, esc, $, $$, toast } from './layout.js';
import { icon } from './icons.js';
import { scene, gameBadge, itemIcon } from './art.js';

export const robot = (size = 104) => `<svg class="robot" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
  <defs><radialGradient id="rb" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#e8f4ff"/><stop offset="1" stop-color="#7fa8e0"/></radialGradient></defs>
  <ellipse cx="60" cy="110" rx="34" ry="5" fill="#3fd2ff" opacity=".35"/>
  <path d="M34 92c0-14 12-22 26-22s26 8 26 22v10H34z" fill="url(#rb)"/><circle cx="60" cy="88" r="7" fill="#3fd2ff"/>
  <rect x="24" y="22" width="72" height="52" rx="24" fill="url(#rb)"/><rect x="32" y="32" width="56" height="34" rx="16" fill="#0a1638"/>
  <ellipse cx="48" cy="49" rx="6" ry="8" fill="#5fe6ff"/><ellipse cx="72" cy="49" rx="6" ry="8" fill="#5fe6ff"/><path d="M52 60q8 5 16 0" stroke="#5fe6ff" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M18 40a6 10 0 000 22M102 40a6 10 0 010 22" stroke="#3fd2ff" stroke-width="6" stroke-linecap="round" fill="none"/>
  <path d="M18 58c-4 10 0 18 12 18" stroke="#9db3d8" stroke-width="2" fill="none"/><circle cx="31" cy="76" r="3" fill="#3fd2ff"/></svg>`;

function chart({ labels, values, highlight }) {
  const W = 380, H = 150, L = 34, B = 128, T = 10;
  const xs = values.map((_, i) => L + 18 + (i * (W - L - 40)) / (values.length - 1));
  const ys = values.map((v) => B - ((v - 10) / 95) * (B - T));
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
  const area = `${line} L${xs.at(-1)} ${B} L${xs[0]} ${B}Z`;
  const grid = [20, 40, 60, 80, 100].map((v) => { const y = B - ((v - 10) / 95) * (B - T); return `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="#173a78" stroke-dasharray="2 4"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" fill="#cfe0ff" font-size="11">${v}%</text>`; }).join('');
  const lx = labels.map((l, i) => `<text x="${L + 30 + i * ((W - L - 50) / (labels.length - 1))}" y="${H - 4}" text-anchor="middle" fill="#cfe0ff" font-size="11">${l}</text>`).join('');
  const lastX = xs.at(-1), lastY = ys.at(-1);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Performance over the month">
    <defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fd2ff" stop-opacity=".45"/><stop offset="1" stop-color="#3fd2ff" stop-opacity="0"/></linearGradient></defs>
    ${grid}<path d="${area}" fill="url(#ar)"/><path d="${line}" stroke="#3fd2ff" stroke-width="2.5" fill="none" style="filter:drop-shadow(0 0 4px #3fd2ff)"/>
    ${xs.slice(1, -1).map((x, i) => `<circle cx="${x}" cy="${ys[i + 1]}" r="3.5" fill="#bff3ff"/>`).join('')}
    <line x1="${lastX}" x2="${lastX}" y1="${lastY}" y2="${B}" stroke="#3fd2ff" stroke-dasharray="2 3"/>
    <circle cx="${lastX}" cy="${lastY}" r="6" fill="#06102a" stroke="#7ce6ff" stroke-width="3"/>
    <rect x="${lastX - 26}" y="${lastY - 30}" width="52" height="20" rx="5" fill="#0b2152" stroke="#3fd2ff"/><text x="${lastX}" y="${lastY - 16}" text-anchor="middle" fill="#7ce6ff" font-size="12" font-weight="700">${highlight}</text>
    ${lx}</svg>`;
}

async function init() {
  await mountShell('home', { tagline: 'The Gaming Intelligence Platform', searchPlaceholder: 'Search games, builds, items, characters or ask anything...' });
  const d = await api('/api/home');
  const gameById = Object.fromEntries(d.games.map((g) => [g.id, g]));
  const trendingFilters = [['all', 'All Games'], ['lol', 'LoL'], ['cod', 'CoD'], ['minecraft', 'Minecraft'], ['valorant', 'Valorant']];

  $('#main').innerHTML = `
  <section class="home-hero hero2">
    <div class="txt"><h1>Welcome to<br><big>GameAkashic <span class="ai">AI</span></big></h1>
    <p>Your all-in-one AI gaming companion.<br>Discover, analyze, optimize and master<br>your favorite games.</p>
    <div class="hero-cta"><a class="btn-primary" href="/ask">${icon('sparkle')} Ask Game AI</a><a class="btn-ghost" href="/games">${icon('gamepad')} Explore Games</a></div></div>
    <nav class="feature-cards">
      <a href="/games">${icon('gamepad')}<b>Game Hub</b><small>Discover games, data, and meta trends.</small>${icon('right', 'go')}</a>
      <a href="#" data-soon>${icon('layers')}<b>Build Lab</b><small>Generate, optimize, and share builds.</small>${icon('right', 'go')}</a>
      <a href="#" data-soon>${icon('bars')}<b>Game Insights</b><small>Analyze items, patches, and meta changes.</small>${icon('right', 'go')}</a>
      <a href="#" data-soon>${icon('trophy')}<b>Performance Coach</b><small>Get personalized tips to improve your gameplay.</small>${icon('right', 'go')}</a>
    </nav>
  </section>

  <div class="home-grid reveal">
    <section class="panel ask-card">${robot()}
      <div><h2>Ask GameAkashic <span class="ai">AI</span></h2><p>Get game tips, build advice, meta analysis, or any gaming question.</p></div>
      <form class="prompt-mini" id="quickAsk">${icon('chat')}<input name="q" placeholder="e.g. Best Ahri build for Patch 14.24?" aria-label="Ask a question">
        <button type="button" data-soon aria-label="Attach image">${icon('image')}</button><button type="button" data-soon aria-label="Voice input">${icon('mic')}</button>
        <button class="send" aria-label="Ask">${icon('send')}</button></form>
    </section>

    <section class="panel featured"><div class="panel-h"><h2>${icon('gamepad')} Featured Games</h2><a class="link" href="/games">View All ${icon('arrowRight')}</a></div>
      <div class="row reveal">${d.games.slice(0, 6).map((g) => `<a class="gtile" href="/games?q=${encodeURIComponent(g.name)}">${scene(g.scene, g.hue, { image: g.image, pos: g.imagePos, overlay: g.imageMode === 'overlay' })}
        <span class="lab">${gameBadge(g, 26)}<span>${esc(g.name)}</span></span></a>`).join('')}</div></section>

    <section class="panel trending"><div class="panel-h"><h2>${icon('fire')} Trending Builds</h2><a class="link" href="#" data-soon>View More ${icon('arrowRight')}</a></div>
      <div class="filters">${trendingFilters.map(([k, l], i) => `<button class="chip ${i ? '' : 'active'}" data-f="${k}">${l}</button>`).join('')}</div>
      <div id="builds"></div></section>

    <section class="panel progress"><div class="panel-h"><h2>${icon('bars')} Your Progress</h2>
      <label class="select" style="margin-left:auto;height:30px;font-size:13px"><select aria-label="Period"><option>This Month</option><option>Last Month</option><option>This Year</option></select>${icon('down', 'chev sm')}</label></div>
      <div class="stats">${d.progress.stats.map((s) => `<div class="stat">${icon(s.icon)}<b>${s.value}</b><small>${s.label}</small></div>`).join('')}</div>
      <div class="chart">${chart(d.progress.chart)}</div></section>

    <section class="panel patches"><div class="panel-h"><h2>${icon('layers')} Patch Updates</h2><a class="link" href="#" data-soon>View All ${icon('arrowRight')}</a></div>
      ${d.patches.map((p) => `<div class="patch">${gameBadge(gameById[p.game], 38)}<div><b>${esc(p.title)}</b><small>${esc(p.text)}</small></div>
        <div class="r"><span class="badge ${p.badge.toLowerCase()}">${p.badge}</span><small>${p.ago}</small></div></div>`).join('')}</section>
  </div>

  <div class="home-grid2 reveal">
    <section class="panel saved"><div class="panel-h"><h2>${icon('bookmark')} My Saved Builds</h2><a class="link" href="#" data-soon>View All ${icon('arrowRight')}</a></div>
      <div class="row">${d.saved.map((b) => `<a class="scard" href="#" data-soon>${scene(b.scene, b.hue, { image: b.image, pos: b.imagePos })}<span class="lab">${gameBadge(gameById[b.game], 26)}
        <span style="flex:1"><b>${esc(b.title)}</b><small>${esc(gameById[b.game].short)}</small></span>${icon('more', 'sm')}</span></a>`).join('')}
        <a class="scard new" href="/ask?q=${encodeURIComponent('Help me create a new build')}">${icon('plus')}<span>Create New Build</span></a></div></section>
    <section class="panel recs"><div class="panel-h"><h2>${icon('sparkle')} AI Recommendations for You</h2><a class="link" href="#" data-soon>View All ${icon('arrowRight')}</a></div>
      <div class="row">${d.recommendations.map((r) => `<a class="rcard" href="${r.href}"><div class="thumb">${scene(r.scene, r.hue, { image: r.image, pos: r.imagePos })}</div>
        <div class="txt"><b>${esc(r.title)}</b><small>${esc(r.text)}</small><span class="go">${icon('right', 'sm')}</span></div></a>`).join('')}</div></section>
  </div>`;

  const renderBuilds = (f) => {
    const list = d.trending.filter((b) => f === 'all' || b.game === f);
    $('#builds').className = 'reveal'; $('#builds').innerHTML = list.length ? list.map((b) => {
      const g = gameById[b.game];
      const its = b.items.map((id) => itemIcon(d.itemsById[id] || { icon: id, hue: g.hue }, 26)).join('');
      return `<div class="build-row"><div class="thumb">${scene(b.scene, b.hue, { image: b.image, pos: b.imagePos })}</div>
        <div><b>${esc(b.title)}</b><div class="meta">${gameBadge(g, 16)} ${esc(g.name)}
          <span>${icon(b.winIcon || 'crown')} ${b.winRate}</span><span>${icon(b.viewIcon)} ${b.views}</span></div></div>
        <div class="items">${its}</div><button class="bm" aria-label="Save build">${icon('bookmark', 'sm')}</button></div>`;
    }).join('') : `<div class="empty" style="padding:20px">${icon('fire')}<b>Nothing trending here yet</b>Builds for this game show up as players share them. Check back after the next patch.</div>`;
  };
  renderBuilds('all');
  $$('.filters .chip').forEach((c) => c.addEventListener('click', () => {
    $$('.filters .chip').forEach((x) => x.classList.toggle('active', x === c)); renderBuilds(c.dataset.f);
  }));
  $('#builds').addEventListener('click', (e) => { const b = e.target.closest('.bm'); if (!b) return; b.classList.toggle('on'); toast(b.classList.contains('on') ? 'Saved! Find it anytime in My Builds.' : 'Taken out of My Builds.'); });
  $('#quickAsk').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.q.value.trim() || 'Best Ahri build for Patch 14.24?'; location.href = `/ask?q=${encodeURIComponent(q)}`; });
}
init();
