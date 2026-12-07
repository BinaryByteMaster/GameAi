// Ask AI chat. Conversation design follows the conversational-ux,
// interfaces-that-feel and loading-states guidance: a welcome turn with
// suggestion chips, an implicit context confirmation, a thinking indicator
// with honest status steps, a stop control, follow-up chips, and an error
// reprompt ladder where every retry adds something new.
import { mountShell, api, esc, $, $$, toast } from './layout.js';
import { icon } from './icons.js';
import { heroArt, scene, gameBadge, itemIcon, brandMark } from './art.js';

let ctx, me, conversationId = null, history = [], webResearch = true, busy = false, controller = null, failures = 0, lastQuestion = '';
const now = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// Starter questions per game: common paths, not every path.
const STARTERS = {
  lol: ['Best Ahri build for Patch 14.23', 'How do I counter Yasuo mid?', 'Which items are strongest this patch?', 'Explain wave management simply'],
  cod: ['Best low-recoil AR loadout for Season 6', 'Which attachments help close-quarters fights?', 'How do I improve my aim?'],
  minecraft: ['Best iron farm design for 1.21', 'How do I start an automatic gold farm?', 'Easy redstone door for beginners'],
  valorant: ['Best agents for a beginner', 'How do I hold a site as Sage?', 'Crosshair settings that help with headshots'],
  dota2: ['Easy heroes to learn first', 'How does last hitting work?', 'Core items for Pudge'],
  factorio: ['A good starter main-bus layout', 'How do I set up oil processing?', 'When should I move to trains?'],
  satisfactory: ['Where should I build my first factory?', 'How do I balance belts?', 'Early power setup that scales'],
};
const STATUS_STEPS = (game, web) => [
  'Reading your question',
  web ? `Searching the latest ${game} guides and patch notes` : `Checking what I know about ${game}`,
  'Putting the answer together',
];

// Minimal, safe Markdown: escape first, then format.
function md(src) {
  const lines = esc(src).split('\n');
  let html = '', inList = null;
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(^|\s)\*(?!\s)(.+?)\*(?=\s|$)/g, '$1<i>$2</i>');
  for (const line of lines) {
    const ol = line.match(/^\s*\d+\.\s+(.*)/), ul = line.match(/^\s*[-*•]\s+(.*)/), h = line.match(/^#{1,4}\s+(.*)/);
    const type = ol ? 'ol' : ul ? 'ul' : null;
    if (inList && inList !== type) { html += `</${inList}>`; inList = null; }
    if (type && !inList) { html += `<${type}>`; inList = type; }
    if (type) html += `<li>${inline((ol || ul)[1])}</li>`;
    else if (h) html += `<h4>${inline(h[1])}</h4>`;
    else html += line.trim() ? `<p>${inline(line)}</p>` : '';
  }
  if (inList) html += `</${inList}>`;
  return html;
}

const userAvatar = () => `<span class="avatar">${me.user.picture ? `<img src="${esc(me.user.picture)}" alt="" referrerpolicy="no-referrer">` : icon('user')}</span>`;
const userMsg = (text) => `<div class="msg-user"><div><div class="time">${now()}</div><div class="bubble">${esc(text)}</div></div>${userAvatar()}</div>`;
const chips = (list, cls = '', label = '') => `<div class="suggest ${cls}">${label ? `<span class="lbl">${label}</span>` : ''}${list.map((q) => `<button type="button" data-ask="${esc(q)}">${icon(cls ? 'arrowRight' : 'sparkle')}${esc(q)}</button>`).join('')}</div>`;

function aiMsg() {
  const el = document.createElement('div');
  el.className = 'msg-ai';
  el.innerHTML = `<div class="ai-avatar">${brandMark(40)}</div><div><div class="who"><b>GameAkashic <span class="ai">AI</span></b>${icon('sparkle', 'sm')}<small>${now()}</small></div>
    <div class="text"></div><div class="extra"></div>
    <div class="sources" hidden><span class="lbl"></span><span class="srcs"></span>
      <span class="msg-actions"><button aria-label="Helpful" data-fb="up">${icon('thumbUp')}</button><button aria-label="Not helpful" data-fb="down">${icon('thumbDown')}</button><button aria-label="Copy answer" data-copy>${icon('copy')}</button></span></div>
    <div class="follow"></div></div>`;
  return el;
}

function buildCard(b) {
  const it = (id) => ctx.itemsById[id];
  return `<div class="build-card">
    <div class="bc-top"><div class="bc-portrait">${scene('mage', 268, { image: b.portrait, pos: '50% 20%' })}</div>
      <div><h3>${esc(b.title)}</h3><div class="bc-tags">${b.tags.map(([ic, l]) => `<span class="chip">${icon(ic)} ${esc(l)}</span>`).join('')}</div></div></div>
    <div class="bc-body"><div>
      <div class="bc-sec">${icon('layers')} Core Build (Order)</div>
      <div class="core">${b.core.map((id, i) => `${i ? `<span class="arrow">${icon('right', 'sm')}</span>` : ''}<a class="it" href="/items?item=${id}">${itemIcon(it(id), 50)}<span>${esc(it(id)?.name)}</span></a>`).join('')}</div>
    </div><ul class="why"><li class="bc-sec" style="margin-top:0">${icon('target')} Why this build?</li>${b.why.map((w) => `<li>${icon('check')}<span>${esc(w)}</span></li>`).join('')}</ul></div>
    <div class="bc-sec" style="margin-top:12px">${icon('layers')} Build Stats (Full Build)</div>
    <div class="bstats">${b.stats.map(([ic, l, v]) => `<div>${icon(ic)}<span><small>${esc(l)}</small><b>${esc(v)}</b></span></div>`).join('')}</div>
    <details class="alt"><summary>${icon('layers')} Alternative Builds ${icon('down', 'chev')}</summary>
      ${b.alternatives.map((a) => `<div class="altrow"><b>${esc(a.name)}</b>${a.items.map((id) => itemIcon(it(id), 32)).join('')}</div>`).join('')}</details>
  </div>`;
}

function setSources(el, sources) {
  const box = $('.sources', el);
  box.hidden = false;
  $('.lbl', box).innerHTML = `${icon('link', 'sm')} <span>Sources (${sources.length})</span>`;
  $('.lbl', box).style.display = sources.length ? '' : 'none';
  $('.srcs', box).innerHTML = sources.map(([mk, label, href]) => {
    const mark = mk === 'R' || mk === 'U' ? `<span class="mk ${mk}">${mk}</span>` : icon(mk === 'web' ? 'globe' : mk);
    return `<a class="src" href="${esc(href)}" target="_blank" rel="noopener">${mark}${esc(label)}</a>`;
  }).join('');
}

function followUps(q, c) {
  const l = q.toLowerCase();
  const champ = c.champion && c.champion !== 'Any' ? ` ${c.champion}` : '';
  if (/build|item/.test(l)) return [`What runes go with this${champ} build?`, 'Show a safer build for hard matchups', 'Which item should I buy first if I\'m behind?'];
  if (/counter|matchup|vs/.test(l)) return ['What should I build for this matchup?', 'When is my power spike?', 'Tips for the first three levels'];
  if (/farm|redstone|design/.test(l)) return ['Give me a materials list', 'Can you make it more compact?', 'How do I make it faster?'];
  if (/loadout|attachment|aim|recoil/.test(l)) return ['Best perks for this loadout', 'A loadout for long range instead', 'How do I practise recoil control?'];
  return (STARTERS[c.gameId] || STARTERS.lol).filter((s) => s !== q).slice(0, 3);
}

function currentContext() {
  const g = $('#ctxGame');
  return { gameId: g.value, game: g.selectedOptions[0]?.textContent, champion: $('#ctxChamp').value, topic: $('#ctxTopic').value };
}

function renderCtxLine() {
  const c = currentContext();
  $('#ctxLine').innerHTML = `${icon('check')} Answering for <b>${esc(c.game)}</b>${c.champion && c.champion !== 'Any' ? ` · <b>${esc(c.champion)}</b>` : ''} · <b>${esc(c.topic)}</b>${webResearch ? ' · with web research' : ''}`;
}

function welcome() {
  const c = currentContext();
  const first = me.user.name && me.user.provider !== 'guest' ? `, ${esc(me.user.name.split(' ')[0])}` : '';
  $('.chat-log').innerHTML = `<div class="welcome"><div class="ai-avatar">${brandMark(40)}</div><div>
    <h3>Hey${first}! What are we playing today?</h3>
    <p>I can plan builds, explain matchups, design farms and break down patch changes for ${esc(c.game)}. Pick a question or ask your own.</p>
    ${chips(STARTERS[c.gameId] || STARTERS.lol)}</div></div>`;
}

const syncSend = () => { $('#sendBtn').disabled = !busy && !$('#promptForm').q.value.trim(); };
function setBusy(on) {
  busy = on;
  const send = $('#sendBtn');
  send.classList.toggle('stop', on);
  send.innerHTML = on ? icon('x') : icon('send');
  send.setAttribute('aria-label', on ? 'Stop answering' : 'Send');
  syncSend();
}

function errorCard(el, kind) {
  failures++;
  const starters = (STARTERS[currentContext().gameId] || STARTERS.lol).slice(0, 3);
  const extra = failures === 2 ? `<p>Or try a shorter question, like one of these:</p>${chips(starters)}`
    : failures >= 3 ? '<p>It still isn\'t working, so the AI service may be down for a bit. You can keep browsing the Item Database or Game Hub while it recovers.</p>' : '';
  const msg = kind === 'auth' ? 'The AI key on this server isn\'t working. Whoever runs the site needs to check ANTHROPIC_API_KEY.'
    : kind === 'offline' ? 'I lost the connection before I could answer. Check your internet, then try again.'
      : 'Sorry, I couldn\'t finish that answer. That\'s on us, not you.';
  $('.extra', el).innerHTML = `<div class="err-card" role="alert"><p>${msg}</p>${extra}
    <div class="acts"><button class="btn-primary" data-retry>${icon('history', 'sm')} Try again</button>${failures >= 3 ? `<a class="btn-ghost" href="/items">${icon('database', 'sm')} Item Database</a><a class="btn-ghost" href="/games">${icon('gamepad', 'sm')} Game Hub</a>` : ''}</div></div>`;
}

async function ask(q) {
  q = q.trim();
  if (busy || !q) return;
  lastQuestion = q;
  setBusy(true);
  const log = $('.chat-log');
  $('.welcome', log)?.remove();
  $$('.follow', log).forEach((f) => { f.innerHTML = ''; });
  log.insertAdjacentHTML('beforeend', userMsg(q));
  const el = aiMsg(); log.append(el);
  const textEl = $('.text', el);
  const c = currentContext();
  // Thinking indicator: honest steps, then skeleton lines until the first words arrive.
  const steps = STATUS_STEPS(c.game, webResearch);
  textEl.innerHTML = `<div class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="status">${steps[0]}…</span></div>
    <div class="think-sk"><div class="sk sk-line"></div><div class="sk sk-line"></div><div class="sk sk-line"></div></div>`;
  let step = 0;
  const ticker = setInterval(() => { if (step < steps.length - 1) { step++; const s = $('.status', textEl); if (s) s.outerHTML = `<span class="status">${steps[step]}…</span>`; } }, 1600);
  el.scrollIntoView({ behavior: 'smooth', block: 'end' });

  let full = '', gotText = false, errored = null;
  controller = new AbortController();
  try {
    const res = await fetch('/api/chat', { method: 'POST', signal: controller.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: q, history, conversationId, webResearch, context: c }) });
    if (res.status === 401) { location.href = '/login?returnTo=/ask'; return; }
    if (!res.ok || !res.body) throw new Error('server');
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = chunk.match(/^event: (.*)$/m)?.[1]; const data = JSON.parse(chunk.match(/^data: (.*)$/m)?.[1] || 'null');
        if (ev === 'text') { if (!gotText) { gotText = true; clearInterval(ticker); } full += data; textEl.innerHTML = md(full); }
        else if (ev === 'card') $('.extra', el).innerHTML = buildCard(data);
        else if (ev === 'sources') setSources(el, data);
        else if (ev === 'conversation') { if (!conversationId) { conversationId = data.id; loadHistory(); } }
        else if (ev === 'error') errored = data.code || 'server';
      }
    }
    if (errored) throw new Error(errored);
    failures = 0;
    history.push({ role: 'user', content: q }, { role: 'assistant', content: full });
    $('.follow', el).innerHTML = chips(followUps(q, c), 'followups', 'Keep going');
  } catch (e) {
    if (e.name === 'AbortError') {
      textEl.innerHTML = (full ? md(full) : '') + '<p class="muted">Stopped. Ask again whenever you\'re ready.</p>';
    } else {
      if (!gotText) textEl.innerHTML = '';
      errorCard(el, e.message === 'auth' ? 'auth' : navigator.onLine ? 'server' : 'offline');
    }
  } finally {
    clearInterval(ticker); controller = null; setBusy(false);
  }
}

async function loadHistory() {
  const list = await api('/api/chat/history');
  $('#hist').innerHTML = list.length ? list.map((c, i) => `<div class="hist ${(conversationId ? c.id === conversationId : i === 0) ? 'active' : ''}" data-id="${c.id}" tabindex="0">${icon('chat')}
    <div><b>${esc(c.title)}</b><small>${esc(c.when)}</small></div><button aria-label="More options" data-soon>${icon('more', 'sm')}</button></div>`).join('')
    : '<p class="muted" style="font-size:13px;padding:6px 4px">Your chats will show up here.</p>';
}

function seedDemo() {
  // The opening exchange shown in the design.
  const q = 'What is the best build for Ahri in Patch 14.23 to carry mid lane?';
  const log = $('.chat-log');
  log.innerHTML = userMsg(q).replace('Ahri', '<b>Ahri</b>');
  const el = aiMsg(); log.append(el);
  $('.text', el).innerHTML = md('Here is an optimized Ahri build for Patch 14.23 focused on high burst, lane control and team carry potential.');
  $('.extra', el).innerHTML = buildCard(ctx.ahriBuild);
  setSources(el, ctx.ahriBuild.sources);
  $('.follow', el).innerHTML = chips(['What runes go with this Ahri build?', 'How do I play Ahri against Zed?', 'Show a safer build for hard matchups'], 'followups', 'Keep going');
  history = [{ role: 'user', content: q }, { role: 'assistant', content: 'Recommended Ahri build for Patch 14.23: Luden\'s Companion, Sorcerer\'s Shoes, Shadowflame, Rabadon\'s Deathcap, Void Staff, Zhonya\'s Hourglass.' }];
}

async function init() {
  me = await mountShell('ask');
  ctx = await api('/api/ask/context');
  const champOpts = (g) => (ctx.champions[g] || ['Any']).map((c) => `<option>${esc(c)}</option>`).join('');

  $('#main').innerHTML = `
  <section class="hero">${heroArt('ask')}<div class="hero-content"><span class="hero-emblem">${icon('sparkle')}</span>
    <div><h1>Ask <span class="ai">AI</span></h1><p>Get real-time gaming advice, build recommendations, strategy tips and in-depth analysis.</p></div></div></section>
  <div class="ask-layout reveal">
    <div>
      <section class="panel chat-panel"><div class="chat-log" aria-live="polite"></div></section>
      <form class="prompt-bar" id="promptForm">
        <button type="button" class="plus" aria-label="Start a new chat" title="New chat" id="newChat">${icon('plus')}</button>
        <input name="q" placeholder="Ask anything about your games..." aria-label="Ask anything about your games" autocomplete="off" maxlength="4000">
        <button type="button" aria-label="Attach a screenshot" title="Attach a screenshot" data-upload>${icon('image')}</button>
        <button type="button" aria-label="Ask by voice" title="Ask by voice" data-voice>${icon('mic')}</button>
        <button type="button" class="toggle" role="switch" aria-checked="true" aria-label="Web research" title="Web research" data-web></button>
        <button class="send" id="sendBtn" aria-label="Send" disabled>${icon('send')}</button>
      </form>
      <div class="ctx-line" id="ctxLine"></div>
      ${me.aiEnabled ? '' : '<p class="muted" style="margin:6px 4px 0;font-size:12.5px">Demo mode: answers are examples until a Claude API key is added to the server.</p>'}
    </div>
    <aside class="side">
      <section class="panel ctx"><h3>${icon('gamepad')} Game Context</h3>
        <label class="select"><span id="ctxBadge">${gameBadge(ctx.games[0], 26)}</span><select id="ctxGame" aria-label="Game">${ctx.games.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>${icon('down', 'chev')}</label>
        <label class="select">${icon('user')}<select id="ctxChamp" aria-label="Champion or character">${champOpts('lol')}</select>${icon('down', 'chev')}</label>
        <label class="select">${icon('target')}<span class="lbl">Topic</span><select id="ctxTopic" aria-label="Topic" style="border-left:1px solid #2a62c4;padding-left:12px">${ctx.topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select>${icon('down', 'chev')}</label>
      </section>
      <section class="panel"><h3>${icon('sparkle')} Tools</h3>
        <div class="tool">${icon('image')}<div><b>Upload Screenshot</b><small>Analyse items, stats, or situations</small></div><button class="tbtn" data-upload aria-label="Upload a screenshot">${icon('upload', 'sm')}</button></div>
        <div class="tool">${icon('mic')}<div><b>Voice Input</b><small>Ask your question by voice</small></div><button class="tbtn" data-voice aria-label="Ask by voice">${icon('mic', 'sm')}</button></div>
        <div class="tool">${icon('globe')}<div><b>Web Research</b><small>Search the latest guides and patch notes</small></div><button class="toggle" role="switch" aria-checked="true" aria-label="Web research" data-web></button></div>
      </section>
      <section class="panel"><h3>${icon('history')} Chat History <a href="#" data-soon>View All</a></h3><div id="hist"></div></section>
    </aside>
  </div>`;

  const form = $('#promptForm');
  $('#ctxGame').addEventListener('change', (e) => {
    const g = ctx.games.find((x) => x.id === e.target.value);
    $('#ctxBadge').innerHTML = gameBadge(g, 26);
    $('#ctxChamp').innerHTML = champOpts(g.id);
    renderCtxLine();
    if ($('.welcome')) welcome();
  });
  $('#ctxChamp').addEventListener('change', renderCtxLine);
  $('#ctxTopic').addEventListener('change', renderCtxLine);
  $$('[data-web]').forEach((b) => b.addEventListener('click', () => {
    webResearch = !webResearch;
    $$('[data-web]').forEach((x) => x.setAttribute('aria-checked', String(webResearch)));
    renderCtxLine();
    toast(webResearch ? 'Web research is on. I\'ll check the latest patch notes.' : 'Web research is off. Answers will be quicker.');
  }));
  $$('[data-upload]').forEach((b) => b.addEventListener('click', () => toast('Screenshot analysis is coming soon. For now, describe what you see.')));
  $$('[data-voice]').forEach((b) => b.addEventListener('click', startVoice));
  $('#newChat').addEventListener('click', () => { if (busy) controller?.abort(); conversationId = null; history = []; failures = 0; welcome(); loadHistory(); form.q.focus({ preventScroll: true }); });
  form.q.addEventListener('input', syncSend);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (busy) { controller?.abort(); return; }
    const q = form.q.value; form.q.value = ''; syncSend(); ask(q);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && busy) controller?.abort(); });

  $('#hist').addEventListener('click', async (e) => {
    const row = e.target.closest('.hist'); if (!row || e.target.closest('button') || busy) return;
    const c = await api(`/api/chat/history/${row.dataset.id}`);
    conversationId = c.id; history = c.messages.slice(); failures = 0;
    $$('.hist').forEach((h) => h.classList.toggle('active', h === row));
    const log = $('.chat-log'); log.innerHTML = '';
    if (!c.messages.length) {
      if (c.id === 'c1') seedDemo();
      else { welcome(); $('.welcome h3').textContent = `Picking up "${c.title}"`; $('.welcome p').textContent = 'Ask a follow-up and I\'ll continue from here.'; }
      return;
    }
    for (const m of c.messages) {
      if (m.role === 'user') log.insertAdjacentHTML('beforeend', userMsg(m.content));
      else { const el = aiMsg(); $('.text', el).innerHTML = md(m.content); log.append(el); }
    }
  });
  $('.chat-log').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-ask]');
    if (chip) { ask(chip.dataset.ask); return; }
    if (e.target.closest('[data-retry]')) { const el = e.target.closest('.msg-ai'); el.previousElementSibling?.remove(); el.remove(); ask(lastQuestion); return; }
    const c = e.target.closest('[data-copy]');
    if (c) { navigator.clipboard?.writeText(c.closest('.msg-ai').querySelector('.text').innerText); toast('Copied. Paste it anywhere.'); return; }
    const fb = e.target.closest('[data-fb]');
    if (fb) { fb.parentElement.querySelectorAll('[data-fb]').forEach((b) => { b.style.color = b === fb ? 'var(--cyan)' : ''; }); toast(fb.dataset.fb === 'up' ? 'Glad that helped!' : 'Thanks. Tell me what was off and I\'ll try again.'); }
  });

  renderCtxLine();
  await loadHistory();
  const q = new URLSearchParams(location.search).get('q');
  if (q) ask(q); else seedDemo();
}

function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Voice input isn\'t supported in this browser. Try Chrome or Edge.');
  const rec = new SR(); rec.lang = 'en-US';
  rec.onresult = (e) => { $('#promptForm').q.value = e.results[0][0].transcript; syncSend(); $('#promptForm').q.focus(); };
  rec.onerror = () => toast('I didn\'t catch that. Try again a little closer to the mic.');
  rec.start(); toast('Listening… go ahead.');
}

init();
