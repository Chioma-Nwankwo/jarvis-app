// Hands-free: say "Jarvis", then a question. It works on every page while Jarvis is open and in front.
// The browser turns sound into words. Until it hears the name, what was said is thrown away: not kept, not shown and not sent to the AI.
import { h, add, fill, btn, sure, toast } from './ui.js';
import { render } from './markdown.js';
import { canListen, listener, micBusy, talking, speak, quiet, unlockVoice, chime } from './voice.js';
import { local, reply } from './chat.js';
import { jump } from './jump.js';
import { section } from './sections.js';
import { orbMode } from './orb.js';
const NAME = /\b(?:jarvis|jarvi|jervis|javis)\b/i, DONE = /^(?:no[, ]*)?(?:that'?s all|that is all|stop(?: listening)?|good ?bye|bye|never ?mind|nothing|(?:no )?thank(?:s| you)(?: jarvis)?)[.!]*$/i, WAIT = 60_000;
/** What to do with words that were heard. awake: the name was already said. */
export function sort(text, awake) {
  const t = text.trim(), m = t.match(NAME), rest = (m ? t.slice(m.index + m[0].length) : t).replace(/^[\s,.!?:;-]+/, '').trim();
  if (awake && DONE.test(t.replace(NAME, '').replace(/[\s,]+/g, ' ').trim())) return { do: 'sleep' };
  if (!m && !awake) return { do: 'ignore' }; if (!rest) return { do: 'listen' }; if (DONE.test(rest)) return { do: 'sleep' }; return { do: 'ask', text: rest };
}
let on = false, mode = 'off', mic = null, ctl = null, sleepAt = 0, slow = 0, retry = 0, store, go, line, answer, box, stop;
function build() {
  line = h('p', { role: 'status' }); answer = h('div.said'); stop = btn('Stop', () => { ctl?.abort(); quiet(); awake(); }, '', { hidden: true });
  box = h('aside.hands', { 'aria-label': 'Hands-free', hidden: true }, answer, h('div.row', null, line, stop, btn('Turn off', () => set(false)))); document.body.append(box);
}
const SAY = { wait: 'Say "Jarvis"', hear: 'Listening…', think: 'Thinking…', speak: 'Speaking', rest: 'Paused' };
const face = m => { mode = m; line.textContent = SAY[m] ?? ''; box.dataset.mode = m; stop.hidden = !['think', 'speak'].includes(m); orbMode({ hear: 'listen', think: 'think', speak: 'speak' }[m] ?? 'idle'); };
const show = (...x) => fill(answer, ...x), awake = () => { sleepAt = Date.now() + WAIT; face('hear'); setTimeout(open, 250); }, sleep = () => { ctl?.abort(); show(); face('wait'); };
const drop = () => { const m = mic; mic = null; m?.stop(); };
function open() {
  if (!on || mic || ['think', 'speak'].includes(mode) || document.hidden || micBusy() || talking() || Date.now() < slow) return; const mine = mic = listener({ onText: t => mine === mic && heard(t), onEnd: why => {
    if (mine !== mic) return; mic = null; if (why) { if (why.hard) { set(false); return toast(why.text); } retry = Math.min(30_000, (retry || 1000) * 2); slow = Date.now() + retry; line.textContent = why.text; } else { retry = 0; slow = Date.now() + 200; } } });
}
function heard(text) {
  if (talking()) return; const w = sort(text, mode === 'hear'); if (w.do === 'ignore') return; if (w.do === 'sleep') return sleep(); if (w.do === 'listen') { chime(); show(); return awake(); } drop(); run(w.text);
}
async function run(text) {
  const to = jump(text); if (to) { show(h('p', null, `Opening ${section(to).name}.`)); go(to); return awake(); }
  show(h('p.small', null, text)); face('think'); ctl = new AbortController(); const me = ctl; let said;
  try { said = (local(store, text) ?? await reply(store, text, { signal: me.signal })).content; } catch (e) { if (e.kind === 'stopped') return; said = e.kind ? e.message : 'Something went wrong in Jarvis. Try again.'; }
  if (!on || me.signal.aborted) return; if (location.hash.startsWith('#/chat')) go('chat'); show(h('p.small', null, text), render(said), h('a.small', { href: '#/chat' }, 'Open in Chat')); face('speak'); speak(said, () => { if (on && mode === 'speak') awake(); });
}
/** Once a second: start listening again when nothing else is using the microphone, and go back to waiting after a minute of silence. */
function tick() { if (!on) return; if (document.hidden || micBusy()) { drop(); if (mode === 'wait' || mode === 'hear') face('rest'); return; } if (mode === 'rest') face('wait'); if (mode === 'hear' && Date.now() > sleepAt) sleep(); open(); }
export const handsOn = () => on;
export function set(want) {
  on = want; store.put('device', { id: 'hands', on }); box.hidden = !on; document.body.classList.toggle('handsfree', on); for (const e of document.querySelectorAll('input[data-hands]')) e.checked = on;
  if (on) { unlockVoice(); face('wait'); tick(); } else { ctl?.abort(); drop(); quiet(); show(); face('off'); }
}
export function setup(s, goTo) { store = s; go = goTo; build(); setInterval(tick, 1000); document.addEventListener('visibilitychange', tick); if (canListen() && store.get('device', 'hands')?.on) set(true); }
/** The switch, for Settings, the Dashboard and the command center. null where the browser can't listen. */
export const handsSwitch = (label = 'Hands-free: say "Jarvis"') => canListen() ? h('label.switch', null, h('input', { type: 'checkbox', 'data-hands': '', checked: on, async onchange(e) {
  if (!e.target.checked) return set(false); e.target.checked = false;
  if (await sure('Talk without touching anything?', 'While Jarvis is open in front of you, your browser listens for the name "Jarvis". Say "Jarvis", then your question. Jarvis answers out loud and listens for the next one. Say "that\'s all" when you are done. Your browser may send the sound to its maker, such as Google or Apple, to turn it into words. Jarvis ignores what it hears before its name.', 'Turn on')) set(true);
} }), h('span', null, label)) : null;
