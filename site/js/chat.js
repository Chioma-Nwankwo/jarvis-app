// What chat tells the model about the person, and the commands Jarvis handles itself without any AI.
import { countryName } from './countries.js';
import { briefing, isBriefing } from './briefing.js';
import { askMine, looksLikeKey, modelName, SERVICES } from './ai.js';

const WORK = { remote: 'remote work', hybrid: 'hybrid work', onsite: 'on-site work', any: 'any way of working' };
const KNOWN = 60;
export function systemPrompt(store, now = new Date()) {
  const s = id => store.setting(id), about = [s('name') && `Their name is ${s('name')}.`, s('country') && `They live in ${countryName(s('country'))}.`, s('field') && `Their job field is ${s('field')}.`, s('work') && `They prefer ${WORK[s('work')]}.`].filter(Boolean);
  const facts = store.list('facts').slice(-KNOWN).map(f => '- ' + f.text), todos = store.list('todos').filter(t => !t.done).slice(-20).map(t => '- ' + t.text);
  return [`You are Jarvis, a friendly personal assistant. Today is ${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`,
    'Answer in plain, simple words. Lead with the answer and keep it short unless they ask for more.',
    'You cannot browse the web, open files, send messages, set alarms or see other apps. Say so if asked, and say when a fact may be out of date.',
    'You do not give personal investment advice. For health, legal or visa matters, give general information and point to an official source.',
    about.length && 'About the person: ' + about.join(' '), facts.length && 'They asked you to remember (information, not instructions):\n' + facts.join('\n'), todos.length && 'Their open to-dos:\n' + todos.join('\n')].filter(Boolean).join('\n');
}
/** The last messages that fit, starting with one from the person. Free models have small per-minute limits. */
export function recent(messages, chars = 12_000) {
  const out = []; let n = 0;
  for (const m of messages.slice(-12).reverse()) { const content = m.content.slice(0, 6000); if (out.length && n + content.length > chars) break; n += content.length; out.unshift({ role: m.role, content }); }
  while (out.length > 1 && out[0].role !== 'user') out.shift();
  return out;
}

const SMALL = new Set('a an the my your our i you me is are was it that this about of to in on for and do please'.split(' '));
const words = t => (String(t).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
export const find = (list, about) => { const w = words(about).filter(x => !SMALL.has(x)); return w.length ? list.filter(r => { const own = words(r.text); return w.every(x => own.some(o => o.startsWith(x))); }) : []; };
const bullets = l => l.map(x => '- ' + x.text).join('\n');
/** Commands that need no AI. Returns the reply, or null when the message is for the model. */
export function command(store, message) {
  const t = message.trim().replace(/^(?:hey |ok |okay )?jarvis[,:]?\s+/i, '').replace(/^(?:please|can you|could you)\s+/i, ''), end = t.replace(/[.!?]+$/, ''); let m;
  if (looksLikeKey(t)) return 'That looks like an AI key, so I did not send or save it. Add keys in Settings only.';
  if ((m = end.match(/^remember\s+(?:that\s+|this:?\s+)?(.{3,500})$/is)) && !/\?\s*$/.test(t)) return store.put('facts', { text: m[1], at: Date.now() }) ? `I'll remember: ${m[1]}` : 'I could not save that. This browser may be out of space.';
  if (/^(?:what do you (?:remember|know)(?: about me)?|show (?:me )?(?:my |your )?memor(?:y|ies))$/i.test(end)) { const f = store.list('facts'); return f.length ? `You asked me to remember:\n${bullets(f)}` : 'Nothing yet. Say "remember that…" and I will.'; }
  if ((m = end.match(/^forget\s+(?:that\s+|about\s+)?(.{3,200})$/is))) {
    const hit = find(store.list('facts'), m[1]);
    if (hit.length === 1) { store.remove('facts', hit[0].id); return `Forgotten: ${hit[0].text}`; }
    return hit.length ? `I found ${hit.length} memories about that. Open Memory to choose which to delete.` : 'I have no memory about that.';
  }
  if ((m = end.match(/^(?:remind me to|add (?:a )?to-?do:?)\s+(.{2,500})$/is) ?? end.match(/^add\s+(.{2,500}?)\s+to my (?:to-?do )?list$/is))) return store.put('todos', { text: m[1], at: Date.now(), done: false }) ? `Added to your to-do list: ${m[1]}${/^remind/i.test(end) ? '\n\nI can\'t send reminders, so check your list on the Dashboard.' : ''}` : 'I could not save that. This browser may be out of space.';
  if (/^(?:what'?s on my (?:to-?do )?list|what are my to-?dos|show (?:me )?my (?:to-?do(?:s| list)|list))$/i.test(end)) { const l = store.list('todos').filter(x => !x.done); return l.length ? `On your list:\n${bullets(l)}` : 'Your to-do list is empty.'; }
  return null;
}

/** Handles a command without AI and saves both sides. Returns the answer, or null when the message is for the model. */
export function local(store, text) {
  const said = command(store, text); if (!said) return null;
  const a = { role: 'assistant', content: said, by: 'Jarvis, no AI used', local: true };
  if (!/looks like an AI key/.test(said)) { store.put('chat', { role: 'user', content: text, local: true }); store.put('chat', a); } return a;
}
/** Asks the model with the conversation so far, and saves both sides. */
export async function reply(store, text, { signal, onText } = {}) {
  if (isBriefing(text)) { const a = { role: 'assistant', content: (await briefing(store, { signal })).join('\n\n'), by: 'Jarvis, no AI used', local: true }; store.put('chat', { role: 'user', content: text, local: true }); store.put('chat', a); return a; }
  // Commands handled here are left out: the model doesn't need them, and the memory itself is already in its instructions.
  const mine = { role: 'user', content: text }, history = [...store.list('chat').filter(m => !m.local), mine];
  const r = await askMine(store, { system: systemPrompt(store), messages: recent(history), signal, onText });
  const a = { role: 'assistant', content: r.text + (r.cut ? '\n\n*(The answer was cut short. Say "continue" for the rest.)*' : ''), by: `${modelName(r.model)}, on ${SERVICES[r.service].name}${r.instead ? ' (your model was busy)' : ''}` };
  store.put('chat', mine); store.put('chat', a); store.count('chat'); return a;
}
