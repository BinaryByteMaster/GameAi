import { mountShell, api, esc, $, $$, toast } from './layout.js';
import { icon } from './icons.js';
import { heroArt, scene, gameBadge, itemIcon, brandMark } from './art.js';

let ctx, me, conversationId = null, history = [], webResearch = true, busy = false;
const now = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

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

function userMsg(text) {
  return `<div class="msg-user"><div><div class="time">${now()}</div><div class="bubble">${esc(text)}</div></div>${userAvatar()}</div>`;
}

function aiMsg() {
  const el = document.createElement('div');
  el.className = 'msg-ai';
  el.innerHTML = `<div class="ai-avatar">${brandMark(40)}</div><div><div class="who"><b>GameAkashic <span class="ai">AI</span></b>${icon('sparkle', 'sm')}<small>${now()}</small></div>
    <div class="text typing"></div><div class="extra"></div>
    <div class="sources" hidden><span class="lbl">${icon('link', 'sm')} Sources (<span class="n">0</span>)</span><span class="srcs"></span>
      <span class="msg-actions"><button aria-label="Helpful">${icon('thumbUp')}</button><button aria-label="Not helpful">${icon('thumbDown')}</button><button aria-label="Copy" data-copy>${icon('copy')}</button></span></div></div>`;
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
  $('.n', box).textContent = sources.length;
  if (!sources.length) { $('.lbl', box).style.display = 'none'; }
  $('.srcs', box).innerHTML = sources.map(([mk, label, href]) => {
    const mark = mk === 'R' || mk === 'U' ? `<span class="mk ${mk}">${mk}</span>` : icon(mk === 'web' ? 'globe' : mk);
    return `<a class="src" href="${esc(href)}" target="_blank" rel="noopener">${mark}${esc(label)}</a>`;
  }).join('');
}

async function ask(q) {
  if (busy || !q.trim()) return;
  busy = true;
  const log = $('.chat-log');
  log.insertAdjacentHTML('beforeend', userMsg(q));
  const el = aiMsg(); log.append(el);
  const textEl = $('.text', el);
  el.scrollIntoView({ behavior: 'smooth', block: 'end' });
  let full = '';
  try {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: q, history, conversationId, webResearch, context: currentContext() }) });
    if (res.status === 401) { location.href = '/login?returnTo=/ask'; return; }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const ev = chunk.match(/^event: (.*)$/m)?.[1]; const data = JSON.parse(chunk.match(/^data: (.*)$/m)?.[1] || 'null');
        if (ev === 'text') { full += data; textEl.innerHTML = md(full); }
        else if (ev === 'card') $('.extra', el).innerHTML = buildCard(data);
        else if (ev === 'sources') setSources(el, data);
        else if (ev === 'conversation') { if (!conversationId) { conversationId = data.id; loadHistory(); } }
        else if (ev === 'error') { textEl.innerHTML = `<p style="color:#ffb3bc">${esc(data.message)}</p>`; }
      }
    }
    history.push({ role: 'user', content: q }, { role: 'assistant', content: full });
  } catch (e) {
    textEl.innerHTML = '<p style="color:#ffb3bc">Could not reach the server. Please try again.</p>';
  } finally {
    textEl.classList.remove('typing'); busy = false;
  }
}

function currentContext() {
  const gameSel = $('#ctxGame');
  return { game: gameSel.selectedOptions[0]?.textContent, champion: $('#ctxChamp').value, topic: $('#ctxTopic').value };
}

async function loadHistory() {
  const list = await api('/api/chat/history');
  $('#hist').innerHTML = list.map((c, i) => `<div class="hist ${(conversationId ? c.id === conversationId : i === 0) ? 'active' : ''}" data-id="${c.id}">${icon('chat')}
    <div><b>${esc(c.title)}</b><small>${esc(c.when)}</small></div><button aria-label="More" data-soon>${icon('more', 'sm')}</button></div>`).join('');
}

function seedDemo() {
  // The opening exchange shown in the design.
  const q = `What is the best build for Ahri in Patch 14.23 to carry mid lane?`;
  const log = $('.chat-log');
  log.innerHTML = userMsg(q).replace('Ahri', '<b>Ahri</b>');
  const el = aiMsg(); log.append(el);
  const t = $('.text', el); t.classList.remove('typing');
  t.innerHTML = md('Here is an optimized Ahri build for Patch 14.23 focused on high burst, lane control and team carry potential.');
  $('.extra', el).innerHTML = buildCard(ctx.ahriBuild);
  setSources(el, ctx.ahriBuild.sources);
}

async function init() {
  me = await mountShell('ask');
  ctx = await api('/api/ask/context');
  const champOpts = (g) => (ctx.champions[g] || ['Any']).map((c) => `<option>${esc(c)}</option>`).join('');

  $('#main').innerHTML = `
  <section class="hero">${heroArt('ask')}<div class="hero-content"><span class="hero-emblem">${icon('sparkle')}</span>
    <div><h1>Ask <span class="ai">AI</span></h1><p>Get real-time gaming advice, build recommendations, strategy tips and in-depth analysis.</p></div></div></section>
  <div class="ask-layout">
    <div>
      <section class="panel chat-panel"><div class="chat-log" aria-live="polite"></div></section>
      <form class="prompt-bar" id="promptForm">
        <button type="button" class="plus" aria-label="New chat" id="newChat">${icon('plus')}</button>
        <input name="q" placeholder="Ask anything about your games..." aria-label="Ask anything about your games" autocomplete="off">
        <button type="button" aria-label="Attach screenshot" data-upload>${icon('image')}</button>
        <button type="button" aria-label="Voice input" data-voice>${icon('mic')}</button>
        <button type="button" class="toggle" role="switch" aria-checked="true" aria-label="Web research" data-web></button>
        <button class="send" aria-label="Send">${icon('send')}</button>
      </form>
      ${me.aiEnabled ? '' : '<p class="muted" style="margin-top:8px;font-size:13px">Demo mode: add ANTHROPIC_API_KEY to .env for live AI answers.</p>'}
    </div>
    <aside class="side">
      <section class="panel ctx"><h3>${icon('gamepad')} Game Context</h3>
        <label class="select"><span id="ctxBadge">${gameBadge(ctx.games[0], 26)}</span><select id="ctxGame" aria-label="Game">${ctx.games.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>${icon('down', 'chev')}</label>
        <label class="select">${icon('user')}<select id="ctxChamp" aria-label="Character">${champOpts('lol')}</select>${icon('down', 'chev')}</label>
        <label class="select">${icon('target')}<span class="lbl">Topic</span><select id="ctxTopic" aria-label="Topic" style="border-left:1px solid #2a62c4;padding-left:12px">${ctx.topics.map((t) => `<option>${esc(t)}</option>`).join('')}</select>${icon('down', 'chev')}</label>
      </section>
      <section class="panel"><h3>${icon('sparkle')} Tools</h3>
        <div class="tool">${icon('image')}<div><b>Upload Screenshot</b><small>Analyse items, stats, or situations</small></div><button class="tbtn" data-upload aria-label="Upload">${icon('upload', 'sm')}</button></div>
        <div class="tool">${icon('mic')}<div><b>Voice Input</b><small>Ask your question by voice</small></div><button class="tbtn" data-voice aria-label="Voice">${icon('mic', 'sm')}</button></div>
        <div class="tool">${icon('globe')}<div><b>Web Research</b><small>Search the latest guides and patch notes</small></div><button class="toggle" role="switch" aria-checked="true" aria-label="Web research" data-web></button></div>
      </section>
      <section class="panel"><h3>${icon('history')} Chat History <a href="#" data-soon>View All</a></h3><div id="hist"></div></section>
    </aside>
  </div>`;

  $('#ctxGame').addEventListener('change', (e) => {
    const g = ctx.games.find((x) => x.id === e.target.value);
    $('#ctxBadge').innerHTML = gameBadge(g, 26);
    $('#ctxChamp').innerHTML = champOpts(g.id);
  });
  $$('[data-web]').forEach((b) => b.addEventListener('click', () => {
    webResearch = !webResearch;
    $$('[data-web]').forEach((x) => x.setAttribute('aria-checked', String(webResearch)));
    toast(`Web research ${webResearch ? 'on' : 'off'}`);
  }));
  $$('[data-upload]').forEach((b) => b.addEventListener('click', () => toast('Screenshot analysis is coming soon')));
  $$('[data-voice]').forEach((b) => b.addEventListener('click', startVoice));
  $('#newChat').addEventListener('click', () => { conversationId = null; history = []; $('.chat-log').innerHTML = ''; loadHistory(); $('#promptForm').q.focus(); });
  $('#promptForm').addEventListener('submit', (e) => { e.preventDefault(); const q = e.target.q.value; e.target.q.value = ''; ask(q); });
  $('#hist').addEventListener('click', async (e) => {
    const row = e.target.closest('.hist'); if (!row || e.target.closest('button')) return;
    const c = await api(`/api/chat/history/${row.dataset.id}`);
    conversationId = c.id; history = c.messages.slice();
    $$('.hist').forEach((h) => h.classList.toggle('active', h === row));
    const log = $('.chat-log'); log.innerHTML = '';
    if (!c.messages.length) { if (c.id === 'c1') seedDemo(); else log.innerHTML = `<p class="muted">${esc(c.title)} – ask a follow-up to continue this chat.</p>`; return; }
    for (const m of c.messages) {
      if (m.role === 'user') log.insertAdjacentHTML('beforeend', userMsg(m.content));
      else { const el = aiMsg(); $('.text', el).classList.remove('typing'); $('.text', el).innerHTML = md(m.content); log.append(el); }
    }
  });
  $('.chat-log').addEventListener('click', (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) { navigator.clipboard?.writeText(c.closest('.msg-ai').querySelector('.text').innerText); toast('Copied'); }
    else if (e.target.closest('.msg-actions button')) toast('Thanks for the feedback');
  });

  await loadHistory();
  const q = new URLSearchParams(location.search).get('q');
  if (q) ask(q); else seedDemo();
}

function startVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Voice input is not supported in this browser');
  const rec = new SR(); rec.lang = 'en-US';
  rec.onresult = (e) => { $('#promptForm').q.value = e.results[0][0].transcript; };
  rec.onend = () => toast('Voice captured'); rec.start(); toast('Listening…');
}

init();
