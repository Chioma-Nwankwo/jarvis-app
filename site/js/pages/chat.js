import { h, btn, iconBtn, offerKey, speakBox, sure, toast } from '../ui.js';
import { icon } from '../icons.js';
import { render } from '../markdown.js';
import { askMine, ready, activeService, activeModel, modelName, SERVICES } from '../ai.js';
import { systemPrompt, recent, command } from '../chat.js';
import { speak, quiet, unlockVoice, canSpeak } from '../voice.js';
import { orbMode } from '../orb.js';

let waiting = '';
/** Carries a question here from another page. */
export const pass = text => { waiting = text; };

export default function chat({ store, body }) {
  const log = h('div.log', { role: 'log', 'aria-live': 'off', 'aria-label': 'Conversation' }), say = h('p.sr', { 'aria-live': 'polite' });
  const box = speakBox({ label: 'Message', placeholder: 'Message Jarvis', rows: 1, onmic: on => orbMode(on ? 'listen' : 'idle') });
  const send = h('button.round', { type: 'submit', 'aria-label': 'Send' }, icon('send')); let ctl = null;
  const scroller = () => document.getElementById('main'), down = () => { const s = scroller(); s.scrollTop = s.scrollHeight; }, near = () => { const s = scroller(); return s.scrollHeight - s.scrollTop - s.clientHeight < 120; };
  const grow = () => { box.area.style.height = 'auto'; box.area.style.height = Math.min(box.area.scrollHeight, 160) + 'px'; };

  const bubble = m => {
    const b = h('div', { class: 'msg ' + m.role }); if (m.role === 'user') { b.append(h('p', null, m.content)); return b; }
    b.append(render(m.content), h('div.under', null, h('span', null, m.by ?? 'Jarvis'), canSpeak() && iconBtn('speaker', 'Read this aloud', () => { orbMode('speak'); speak(m.content, () => orbMode('idle')); })));
    return b;
  };
  const empty = () => h('div.start', null, h('p', null, 'Ask a question, or try one of these:'), h('div.chips', null, ['Remember that I like short answers', 'Remind me to update my CV', 'What can you do?'].map(t => h('button.chip', { type: 'button', onclick: () => run(t) }, t))));
  const draw = () => { const l = store.list('chat'); log.replaceChildren(...(l.length ? l.map(bubble) : [empty()])); };
  const face = on => { send.replaceChildren(icon(on ? 'stop' : 'send')); send.setAttribute('aria-label', on ? 'Stop' : 'Send'); };

  async function run(text) {
    if (ctl || !text) return; box.clear(); grow(); quiet(); if (store.setting('readAloud')) unlockVoice(); box.note.textContent = '';
    if (!store.list('chat').length) log.replaceChildren();
    const mine = { role: 'user', content: text }, quick = command(store, text); 
    log.append(bubble(mine));
    if (quick) { const a = { role: 'assistant', content: quick, by: 'Jarvis, no AI used', local: true }; if (!/looks like an AI key/.test(quick)) { store.put('chat', { ...mine, local: true }); store.put('chat', a); } log.append(bubble(a)); say.textContent = quick; return down(); }
    const live = h('div.msg.assistant', null, h('p.wait', null, 'Thinking…')); log.append(live); down(); orbMode('think');
    ctl = new AbortController(); const me = ctl; face(true); let full = '', due = 0;
    const paint = () => { due = 0; const stick = near(); live.replaceChildren(render(full)); if (stick) down(); };
    try {
      // Commands handled here are left out: the model doesn't need them, and the memory itself is already in its instructions.
      const history = [...store.list('chat').filter(m => !m.local), mine];
      const r = await askMine(store, { system: systemPrompt(store), messages: recent(history), signal: me.signal, onText: t => { full = t; due ||= requestAnimationFrame(paint); } });
      cancelAnimationFrame(due); const a = { role: 'assistant', content: r.text + (r.cut ? '\n\n*(The answer was cut short. Say "continue" for the rest.)*' : ''), by: `${modelName(r.model)}, on ${SERVICES[r.service].name}${r.instead ? ' (your model was busy)' : ''}` };
      store.put('chat', mine); store.put('chat', a); const stick = near(); live.replaceWith(bubble(a)); if (stick) down(); say.textContent = r.text; orbMode('idle');
      if (store.setting('readAloud') && log.isConnected) { orbMode('speak'); speak(r.text, () => orbMode('idle')); }
    } catch (e) {
      cancelAnimationFrame(due); orbMode('idle');
      if (e.kind === 'stopped' && full) { const a = { role: 'assistant', content: full, by: 'Stopped' }; store.put('chat', mine); store.put('chat', a); live.replaceWith(bubble(a)); }
      else { const why = e.kind ? e.message : 'Something went wrong in Jarvis. Try again.'; live.className = 'msg problem'; live.replaceChildren(h('p', null, why), h('div.row', null, e.kind === 'nokey' ? h('a.btn.go', { href: '#/settings/ai' }, 'Add a free key') : btn('Try again', () => { const before = live.previousSibling; live.remove(); before?.remove(); run(text); }), ['key', 'quota', 'model', 'policy', 'empty'].includes(e.kind) && h('a.btn', { href: '#/settings/ai' }, 'AI settings'))); say.textContent = why; down(); }
    } finally { ctl = null; face(false); }
  }
  box.area.addEventListener('input', grow);
  box.area.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
  const form = h('form.composer', { onsubmit: e => { e.preventDefault(); if (ctl) return ctl.abort(); box.stop(); run(box.text); } }, box.talk, box.area, send);
  const s = activeService(store), voice = h('label.switch', null, h('input', { type: 'checkbox', checked: store.setting('readAloud'), onchange: e => { store.set('readAloud', e.target.checked); e.target.checked ? unlockVoice() : quiet(); } }), h('span', null, 'Read answers aloud'));
  const wipe = btn('Clear chat', async () => { if (await sure('Clear this chat?', 'The messages are deleted from this device. Your memories stay.', 'Clear chat')) { ctl?.abort(); store.clear('chat'); draw(); toast('Chat cleared.'); } });
  if (!ready(store).length) body.append(offerKey());
  body.append(h('div.tools', null, h('a.small', { href: '#/settings/ai' }, s ? `Answering: ${modelName(activeModel(store, s))}` : 'No AI chosen yet'), canSpeak() && voice, wipe), log, say, h('div.dock', null, box.note, form));
  draw(); face(false); requestAnimationFrame(down);
  if (waiting) { const t = waiting; waiting = ''; requestAnimationFrame(() => run(t)); }
  return () => ctl?.abort();
}
