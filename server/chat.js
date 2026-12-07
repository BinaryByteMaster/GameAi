// Ask AI: streams answers from the Claude API when ANTHROPIC_API_KEY is set,
// otherwise streams a canned demo answer so the page still works.
import Anthropic from '@anthropic-ai/sdk';
import { ahriBuild } from './data.js';

let client = null;
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  client ??= new Anthropic();
  return client;
}
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

const SYSTEM = `You are GameAkashic AI, "The Ultimate Gaming Intelligence": an expert assistant for players of
League of Legends, Call of Duty, Minecraft, Valorant, Dota 2, Factorio, Satisfactory and other games.
Give practical, specific advice: builds, item orders, loadouts, counters, farm designs, strategy and patch analysis.
Be concise and well structured. Use short Markdown headings, numbered item orders and bullet points.
If you are unsure whether something changed in a recent patch, say so plainly rather than guessing.
Voice: friendly, upbeat and direct, like a skilled teammate. Lead with the answer in one or two sentences, then the details.
If a question isn't about games, say briefly that you focus on gaming and suggest a gaming question you can help with.
If a question is unclear, answer the most likely reading and ask one short clarifying question at the end.
You are an AI assistant. If someone sincerely asks whether you are human, say that you are an AI.`;

// Chat history per signed-in user (in memory; use a database in production).
const histories = new Map();
export function historyFor(userId) {
  if (!histories.has(userId)) {
    histories.set(userId, [
      { id: 'c1', title: 'Ahri best build Patch 14.23', when: 'Today, 10:24 AM', messages: [] },
      { id: 'c2', title: 'Low recoil loadout for CQB', when: 'Yesterday, 8:16 PM', messages: [] },
      { id: 'c3', title: 'Minecraft iron farm design', when: 'Nov 28, 3:42 PM', messages: [] },
    ]);
  }
  return histories.get(userId);
}

function demoAnswer(q, ctx) {
  const lower = q.toLowerCase();
  if (lower.includes('ahri') || (ctx.champion === 'Ahri' && lower.includes('build'))) {
    return { text: 'Here is an optimized Ahri build for Patch 14.23 focused on high burst, lane control and team carry potential.', card: 'ahri' };
  }
  return {
    text: `Good question! I'm running in **demo mode** right now, so I can't give you a live answer about ${ctx.game || 'your game'} yet.\n\n` +
      'To switch me on, whoever runs this site needs to:\n1. Add a Claude API key as `ANTHROPIC_API_KEY` in the `.env` file.\n2. Restart the server.\n\nUntil then, try **Best Ahri build for Patch 14.23** to see what a full answer looks like.',
  };
}

export async function handleChat(req, res) {
  const { message = '', history = [], context = {}, webResearch = false, conversationId } = req.body || {};
  const q = String(message).slice(0, 4000).trim();
  if (!q) return res.status(400).json({ error: 'Message is required' });

  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const user = req.session.user;
  const list = historyFor(user.id);
  let convo = list.find((c) => c.id === conversationId);
  if (!convo) {
    convo = { id: `c${Date.now()}`, title: q.slice(0, 40), when: 'Just now', messages: [] };
    list.unshift(convo);
  }
  send('conversation', { id: convo.id, title: convo.title });

  const anthropic = getClient();
  if (!anthropic) {
    const demo = demoAnswer(q, context);
    await new Promise((r) => setTimeout(r, 1200)); // lets the thinking indicator show, like a real answer
    for (const word of demo.text.split(/(\s+)/)) { send('text', word); await new Promise((r) => setTimeout(r, 12)); }
    if (demo.card) send('card', ahriBuild);
    send('sources', demo.card ? ahriBuild.sources : []);
    convo.messages.push({ role: 'user', content: q }, { role: 'assistant', content: demo.text });
    send('done', { demo: true });
    return res.end();
  }

  const ctxLine = [context.game && `Game: ${context.game}`, context.champion && `Character: ${context.champion}`, context.topic && `Topic: ${context.topic}`]
    .filter(Boolean).join(' | ');
  const messages = [
    ...history.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 8000) })),
    { role: 'user', content: ctxLine ? `[${ctxLine}]\n\n${q}` : q },
  ];

  const tools = webResearch ? [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }] : undefined;
  let aborted = false;
  req.on('close', () => { aborted = true; });

  try {
    const stream = anthropic.beta.messages.stream({
      model: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
      max_tokens: 16000,
      system: SYSTEM,
      messages,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      ...(tools ? { tools } : {}),
    });
    stream.on('text', (t) => { if (!aborted) send('text', t); });
    const final = await stream.finalMessage();

    const sources = [];
    for (const block of final.content) {
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content.slice(0, 3)) sources.push(['web', r.title, r.url]);
      }
    }
    if (final.stop_reason === 'refusal') send('text', '\n\nSorry, I can\'t help with that request.');
    send('sources', sources);
    const answer = final.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    convo.messages.push({ role: 'user', content: q }, { role: 'assistant', content: answer });
    send('done', { model: final.model });
  } catch (e) {
    console.error('[chat] Claude API error:', e.status || '', e.message);
    send('error', { code: e.status === 401 ? 'auth' : 'server' });
  }
  res.end();
}
