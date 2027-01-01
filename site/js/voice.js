// Talking and listening, with what the browser already has. Typing always works, so nothing depends on this.
const SR = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = () => !!SR, canSpeak = () => 'speechSynthesis' in globalThis;
const WHY = { 'not-allowed': 'The microphone is blocked. Allow it for this site in your browser settings, or type instead.', 'service-not-allowed': 'This browser does not allow speech here. Type instead, or use the microphone key on your keyboard.',
  'audio-capture': 'No microphone was found. You can type instead.', network: 'Speech needs the internet and could not connect. You can type instead.', 'language-not-supported': 'Your browser cannot listen in this language. You can type instead.' };
let current = null, side = null;
/** Is a Talk button using the microphone? Browsers allow one listener at a time, so hands-free waits for it. */
export const micBusy = () => !!current;
/** Listens until stop() is called. onText(all the words so far), onEnd(problem or ''). Browsers stop by themselves after a pause, so it starts again. */
export function listen({ onText, onEnd }) {
  current?.stop(); side?.lost(); quiet();
  let kept = '', live = '', over = false, problem = '', rec, quick = 0;
  const all = () => `${kept} ${live}`.replace(/\s+/g, ' ').trim();
  const finish = () => { if (over) return; over = true; if (current === me) current = null; onEnd(problem); };
  const start = () => {
    const at = Date.now(); rec = new SR(); rec.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-GB'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => { if (over) return; live = Array.from(e.results, r => r[0].transcript).join(' '); onText(all()); };
    rec.onerror = e => { if (!['no-speech', 'aborted'].includes(e.error)) problem = WHY[e.error] ?? 'The microphone stopped. You can type instead.'; };
    rec.onend = () => {
      if (over) return; quick = Date.now() - at < 700 ? quick + 1 : 0;
      if (quick > 3) problem ||= 'This browser will not listen here. Type instead, or use the microphone key on your keyboard.';
      if (problem) return finish(); kept = all(); live = ''; start();
    };
    try { rec.start(); } catch { problem = 'The microphone could not start. You can type instead.'; finish(); }
  };
  const me = { stop() { if (over) return; finish(); try { rec.stop(); } catch {} } };
  current = me; start(); return me;
}
export const stopListening = () => current?.stop();
/** The quiet listener behind hands-free. onText gets each finished phrase. onEnd gets null when the browser simply stopped, or {text, hard}. */
export function listener({ onText, onEnd }) {
  const rec = new SR(); let over = false, problem = null; rec.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-GB'; rec.continuous = true; rec.interimResults = false;
  const end = () => { if (over) return; over = true; if (side === me) side = null; onEnd(problem); };
  rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length && !over; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript); };
  rec.onerror = e => { if (!['no-speech', 'aborted'].includes(e.error)) problem = { text: WHY[e.error] ?? 'The microphone stopped.', hard: ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(e.error) }; }; rec.onend = end;
  const me = { lost() { try { rec.abort(); } catch {} end(); }, stop() { over = true; if (side === me) side = null; try { rec.abort(); } catch {} } }; side = me; try { rec.start(); } catch { problem = { text: 'The microphone could not start.' }; end(); } return me;
}
/** Two soft notes: "I'm listening". */
export function chime() { try { const a = chime.at ??= new AudioContext(), t = a.currentTime; a.resume(); for (const [f, d] of [[660, 0], [990, .09]]) { const o = a.createOscillator(), v = a.createGain(); o.frequency.value = f; o.connect(v); v.connect(a.destination); v.gain.setValueAtTime(0, t + d); v.gain.linearRampToValueAtTime(.07, t + d + .02); v.gain.exponentialRampToValueAtTime(.0001, t + d + .25); o.start(t + d); o.stop(t + d + .3); } } catch {} }

let turn = 0, busy = false, chosen = '';
export const talking = () => busy;
/** The voices this browser has for English, the natural-sounding ones first. They are already here, so there is nothing to download. */
export const voices = () => canSpeak() ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)).sort((a, b) => nice(b) - nice(a) || a.name.localeCompare(b.name)) : [];
const nice = v => /natural|neural|premium|enhanced|siri/i.test(v.name) ? 2 : /google|online/i.test(v.name) ? 1 : 0;
export const isNatural = v => nice(v) > 0, useVoice = name => { chosen = name; };
export function quiet() { turn++; busy = false; if (canSpeak()) speechSynthesis.cancel(); }
/** Reads text aloud a sentence at a time: some browsers go silent in the middle of long text. */
export function speak(text, onDone = () => {}) {
  quiet(); if (!canSpeak()) return onDone();
  const mine = turn; busy = true; const done = onDone; onDone = () => { if (mine === turn) busy = false; done(); };
  const plain = text.replace(/```[\s\S]*?```/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*_`#>|]/g, '').trim();
  const parts = plain.match(/[^.!?\n]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
  const next = () => {
    if (mine !== turn) return onDone(); const s = parts.shift(); if (!s) return onDone();
    const u = new SpeechSynthesisUtterance(s), v = speechSynthesis.getVoices(); u.lang = 'en-GB'; u.voice = v.find(x => x.name === chosen) ?? v.find(x => /en[-_]GB/i.test(x.lang)) ?? v.find(x => /^en/i.test(x.lang)) ?? null;
    let gone = false; const go = () => { if (!gone) { gone = true; clearTimeout(t); next(); } }, t = setTimeout(go, 4000 + s.length * 150);   // some phones never say they finished
    u.onend = u.onerror = go; speechSynthesis.speak(u);
  };
  next();
}
/** iPhones only let a page speak if it first spoke during a tap. Call this from the tap. */
export function unlockVoice() { if (canSpeak() && !speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } }
