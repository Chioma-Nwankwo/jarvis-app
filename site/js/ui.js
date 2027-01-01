// Small helpers for building the page. Text always goes in as text, never as HTML.
import { icon } from './icons.js';
import { canListen, listen } from './voice.js';

/** h('button.go', { onclick, 'aria-label': '…' }, 'Save', child, …). Names starting "on" are listeners; true/false set or leave out. */
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.'), e = document.createElement(name); if (classes.length) e.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else e.setAttribute(k, v === true ? '' : v);
  }
  return add(e, ...kids);
}
const real = kids => kids.flat(9).filter(x => x !== null && x !== undefined && x !== false);
/** Like append and replaceChildren, but they take lists and skip what isn't there. The browser's own would write "false" on the page. */
export const add = (e, ...kids) => { e.append(...real(kids)); return e; };
export const fill = (e, ...kids) => { e.replaceChildren(...real(kids)); return e; };
export const btn = (label, onclick, kind = '', props = {}) => h('button.btn' + (kind && '.' + kind), { type: 'button', onclick, ...props }, label);
export const iconBtn = (name, label, onclick, props = {}) => h('button.icon', { type: 'button', 'aria-label': label, title: label, onclick, ...props }, icon(name));
export const card = (...kids) => h('section.card', null, ...kids);
export const link = (label, href) => h('a', { href, ...(/^https/.test(href) && { target: '_blank', rel: 'noopener noreferrer' }) }, label);
export const when = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

let hide;
export function toast(message) { const t = document.getElementById('toast'); t.textContent = message; t.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => t.classList.remove('on'), 4500); }

/** A question with a yes and a no. Resolves true for yes. */
export function sure(title, text, yes) {
  return new Promise(ok => {
    const d = h('dialog.sheet', { 'aria-labelledby': 'sureT' }, h('h2', { id: 'sureT' }, title), h('p', null, text), h('div.row', null, btn('Cancel', () => d.close('no')), btn(yes, () => d.close('yes'), 'go')));
    d.addEventListener('close', () => { d.remove(); ok(d.returnValue === 'yes'); }); document.body.append(d); d.showModal();
  });
}

/** A text box with a microphone. talk is null where the browser can't listen: the hint then points to the keyboard's own mic. */
export function speakBox({ label, placeholder, rows = 5, onmic = () => {} }) {
  const area = h('textarea', { rows, 'aria-label': label, placeholder, maxlength: 8000 }), note = h('p.small', { role: 'status' });
  let mic = null, base = '';
  const face = on => { talk.replaceChildren(icon(on ? 'stop' : 'mic'), on ? 'Stop' : 'Talk'); talk.classList.toggle('live', on); };
  const stop = () => mic?.stop();
  const talk = canListen() ? h('button.btn', { type: 'button', onclick() {
    if (mic) return stop();
    base = area.value.trim(); note.textContent = 'Listening. Speak now, then press Stop.'; face(true); onmic(true);
    mic = listen({ onText: t => { area.value = `${base} ${t}`.trim(); area.scrollTop = area.scrollHeight; }, onEnd: why => { mic = null; face(false); note.textContent = why; onmic(false); } });
  } }) : null;
  if (talk) face(false); else note.textContent = 'This browser can\'t listen. Type, or tap the box and use the microphone key on your keyboard.';
  return { area, note, talk, stop, get text() { return area.value.trim(); }, clear() { stop(); area.value = ''; } };
}

/** A score out of 10 as a ring. */
export function ring(score, label) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), len = 2 * Math.PI * 42;
  for (const [k, v] of Object.entries({ viewBox: '0 0 100 100', role: 'img', 'aria-label': `${label}: ${score} out of 10` })) svg.setAttribute(k, v);
  for (const cls of ['track', 'fill']) { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ cx: 50, cy: 50, r: 42, class: cls, ...(cls === 'fill' && { 'stroke-dasharray': `${len * score / 10} ${len}`, transform: 'rotate(-90 50 50)' }) })) c.setAttribute(k, v); svg.append(c); }
  const t = document.createElementNS(NS, 'text'); for (const [k, v] of Object.entries({ x: 50, y: 51, 'text-anchor': 'middle', 'dominant-baseline': 'middle' })) t.setAttribute(k, v); t.textContent = String(score); svg.append(t);
  return h('div.ring', null, svg);
}
export const bars = rows => h('ul.bars', null, rows.map(([label, v]) => h('li', null, h('span', null, label), h('meter', { min: 0, max: 10, value: v, 'aria-label': `${label}: ${v} out of 10` }), h('b', null, String(v)))));
export const offerKey = (why = 'Jarvis needs a free AI key to answer.') => h('div.banner', null, h('p', null, why), h('a.btn.go', { href: '#/settings/ai' }, 'Add a free key'));
