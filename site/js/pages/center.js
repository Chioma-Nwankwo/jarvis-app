// The command center: the first screen on a laptop. Thin panels around the cloud, and a box that answers right here.
import { h, btn, toast } from '../ui.js';
import { render } from '../markdown.js';
import { cloud, formOf } from '../cloud.js';
import { orbMode, orbState, orbLevel, rgb } from '../orb.js';
import { ready, activeService, activeModel, modelName, SERVICES } from '../ai.js';
import { canListen, listen, speak, quiet, canSpeak, unlockVoice } from '../voice.js';
import { local, reply } from '../chat.js';
import { section } from '../sections.js';
import { greeting, numbers, spark, month, todos } from '../today.js';
import { tour } from './tour.js';
import { jump } from '../jump.js';
import { today, done } from './daily.js';
import { handsSwitch } from '../hands.js';

const SAYS = { idle: 'Idle', listen: 'Listening', think: 'Thinking', speak: 'Speaking' };
export default function center({ store, body, go, redraw }) {
  let over = false, ctl = null, mic = null; const on = ready(store);
  // ---------- top: who answers, and the clock ----------
  const hm = h('b'), sec = h('span'), date = h('p'), tick = () => { const d = new Date(), t = d.toLocaleTimeString('en-GB'); hm.textContent = t.slice(0, 5); sec.textContent = t.slice(5); date.textContent = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }); }; tick(); const clock = setInterval(tick, 1000);
  const name = h('b'), step = h('span'), face = () => { const s = activeService(store); name.textContent = s ? modelName(activeModel(store, s)) : 'Jarvis'; for (const b of brain.children) b.setAttribute('aria-pressed', String(b.dataset.id === s)); };
  const brain = h('div.brain', { role: 'group', 'aria-label': 'Who answers' }, on.length ? on.map(id => h('button', { type: 'button', 'data-id': id, onclick: () => { store.set('service', id); face(); } }, SERVICES[id].name)) : h('a', { href: '#/settings/ai' }, 'Add a free AI key'));
  // ---------- left: numbers and to-dos ----------
  const vitals = h('div'), vital = (big, unit, label, line) => h('div.vital', null, h('p', null, h('b', null, big), unit && h('small', null, ' ' + unit)), spark(line), h('span', null, label)), out = v => v === null ? '–' : String(v);
  const drawVitals = () => { const n = numbers(store), open = store.list('todos').filter(t => !t.done).length; vitals.replaceChildren(vital(String(n.streak), n.streak === 1 ? 'day' : 'days', 'Practice streak', n.perDay), vital(String(n.week), '', 'Answers this week', n.perDay), vital(out(n.speaking), '', 'Average speaking score, last 7 days', n.speakingLine), vital(out(n.interviews), '', 'Average interview score, last 7 days', n.interviewLine), vital(String(open), '', open === 1 ? 'To-do open' : 'To-dos open', []), vital(String(store.list('facts').length), '', 'Things remembered', [])); };
  const todo = todos(store, 'To-do list', drawVitals), title = (t, extra) => h('h2', null, t, extra);
  // ---------- right: where to go, and voice ----------
  const tile = (key, text) => h('a.tile', { href: '#/' + key }, h('b', null, section(key).name), h('i', { 'aria-hidden': 'true' }, '↗'), h('span', null, text)), state = h('i', { role: 'status' }, 'Idle'), wave = h('canvas.wave', { 'aria-hidden': 'true' });
  const ask = h('input', { 'aria-label': 'Type a question or command', placeholder: 'Type instead…', autocomplete: 'off', maxlength: 4000 }), talk = btn('● Talk', () => (mic ? heard() : hear()), 'go'), stop = btn('Stop', () => { ctl?.abort(); mic?.stop(); quiet(); orbMode('idle'); });
  // ---------- the middle: the cloud and the answer ----------
  const caption = h('div.caption', { 'aria-live': 'polite' }, h('p', null, greeting(store) + '.'));
  const tell = (...x) => caption.replaceChildren(...x.filter(Boolean));
  const loud = text => { if (store.setting('readAloud') && canSpeak() && !over) { orbMode('speak'); speak(text, () => { if (orbState() === 'speak') orbMode('idle'); }); } };
  async function run(text) {
    if (!text || ctl) return; const to = jump(text); if (to) return go(to);
    ask.value = ''; quiet(); if (store.setting('readAloud')) unlockVoice();
    const quick = local(store, text); if (quick) { tell(h('p.said', null, text), render(quick.content)); todo.draw(); drawVitals(); return loud(quick.content); }
    const answer = h('div', null, h('p.wait', null, 'Thinking…')); tell(h('p.said', null, text), answer); orbMode('think'); ctl = new AbortController(); let due = 0, full = '';
    try {
      const a = await reply(store, text, { signal: ctl.signal, onText: t => { full = t; due ||= requestAnimationFrame(() => { due = 0; answer.replaceChildren(render(full)); }); } });
      cancelAnimationFrame(due); if (over) return; answer.replaceChildren(render(a.content)); caption.append(h('p.small', null, a.by + '. ', h('a', { href: '#/chat' }, 'Open in Chat'))); orbMode('idle'); loud(a.content);
    } catch (e) {
      cancelAnimationFrame(due); if (over) return; orbMode('idle');
      if (e.kind === 'stopped') answer.append(h('p.small', null, 'Stopped.')); else answer.replaceChildren(h('p', null, e.kind ? e.message : 'Something went wrong in Jarvis. Try again.'), h('a', { href: '#/settings/ai' }, e.kind === 'nokey' ? 'Add a free key' : 'AI settings'));
    } finally { ctl = null; }
  }
  let words = '';
  const heard = () => { const t = words.trim(); mic?.stop(); words = ''; if (t) run(t); };
  function hear() {
    if (!canListen()) return toast('This browser can\'t listen. Type instead.'); if (store.setting('readAloud')) unlockVoice();
    words = ''; orbMode('listen'); talk.textContent = '● Send'; tell(h('p.said', null, 'Listening. Press Send when you have finished.'));
    mic = listen({ onText: t => { words = t; tell(h('p.said', null, t)); }, onEnd: why => { mic = null; talk.textContent = '● Talk'; if (orbState() === 'listen') orbMode('idle'); if (why && !over) tell(h('p', null, why)); } });
  }
  const tone = rgb('--accent-2'), dull = rgb('--border'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = t => {
    if (over) return; still ? setTimeout(() => requestAnimationFrame(draw), 300) : requestAnimationFrame(draw); const m = orbState(); if (state.textContent !== SAYS[m]) { state.textContent = SAYS[m]; step.textContent = m === 'idle' ? '' : SAYS[m].toLowerCase(); }
    const w = wave.clientWidth, q = wave.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || document.hidden) return; if (wave.width !== Math.round(w * d)) { wave.width = Math.round(w * d); wave.height = Math.round(q * d); }
    const g = wave.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, q); const bars = Math.floor(w / 5), lively = m === 'idle' ? 0 : orbLevel(t);
    for (let i = 0; i < bars; i++) { const k = Math.abs(i - bars / 2) / (bars / 2), v = lively * (.35 + .65 * Math.abs(Math.sin(i * 1.7 + t / 160))) * (1 - k * .6), y = Math.max(1, v * q); g.fillStyle = lively ? `rgba(${tone},${.45 + v * .55})` : `rgb(${dull})`; g.fillRect(i * 5, (q - y) / 2, 2, y); }
  };
  drawVitals(); face();
  body.append(cloud(() => { const s = activeService(store); return { form: s ? formOf(s) : 1 }; }),
    h('header.top', null, h('div.mark', null, h('h1', null, 'JARVIS'), h('span', null, 'Command center'), h('a', { href: '#/map' }, 'Map'), h('a', { href: '#/home' }, 'Panels'), h('a', { href: '#/settings' }, 'Settings')), brain, h('div.clock', null, h('p', null, hm, sec), date)),
    h('div.col', null, h('section.card', null, title('Your numbers'), vitals), todo.box, ...[done(store, redraw)].filter(Boolean)),
    h('div.mid', null, h('div.who', null, name, step), caption),
    h('div.col', null, today(store), !store.setting('tour') && h('div.card', { 'data-tour': '' }, h('p', null, 'New here? See what each part does.'), btn('Take the short tour', () => tour(store))),
      h('section.card', null, title('Start here'), h('div.tiles', null, tile('chat', 'Ask anything, and keep the whole conversation.'), tile('council', 'One AI answers a hard question and others check it.'), tile('speaking', 'Talk for a minute and get a score with tips.'), tile('interviews', 'Real questions for your job, scored out of 10.')), h('a.small', { href: '#/menu' }, 'See everything Jarvis does')),
      h('section.card', null, title('Voice', state), wave, h('div.row', null, talk, stop, canSpeak() && h('label.switch', null, h('input', { type: 'checkbox', checked: store.setting('readAloud'), onchange: e => { store.set('readAloud', e.target.checked); e.target.checked ? unlockVoice() : quiet(); } }), h('span', null, 'Read aloud'))), handsSwitch(), h('form.row', { onsubmit: e => { e.preventDefault(); run(ask.value.trim()); } }, ask, h('button.btn', { type: 'submit' }, 'Send'))),
      month(numbers(store).days)));
  requestAnimationFrame(draw);
  return () => { over = true; clearInterval(clock); ctl?.abort(); };
}
