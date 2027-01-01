// Talking and listening, with what the browser already has. Typing always works, so nothing depends on this.
const SR = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canListen = () => !!SR, canSpeak = () => 'speechSynthesis' in globalThis;
const WHY = { 'not-allowed': 'The microphone is blocked. Allow it for this site in your browser settings, or type instead.', 'service-not-allowed': 'This browser does not allow speech here. Type instead, or use the microphone key on your keyboard.',
  'audio-capture': 'No microphone was found. You can type instead.', network: 'Speech needs the internet and could not connect. You can type instead.', 'language-not-supported': 'Your browser cannot listen in this language. You can type instead.' };
let current = null;
/** Listens until stop() is called. onText(all the words so far), onEnd(problem or ''). Browsers stop by themselves after a pause, so it starts again. */
export function listen({ onText, onEnd }) {
  current?.stop(); quiet();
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

let turn = 0;
export function quiet() { turn++; if (canSpeak()) speechSynthesis.cancel(); }
/** Reads text aloud a sentence at a time: some browsers go silent in the middle of long text. */
export function speak(text, onDone = () => {}) {
  quiet(); if (!canSpeak()) return onDone();
  const mine = turn, plain = text.replace(/```[\s\S]*?```/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[*_`#>|]/g, '').trim();
  const parts = plain.match(/[^.!?\n]+[.!?]*/g)?.map(s => s.trim()).filter(Boolean) ?? [];
  const next = () => {
    if (mine !== turn) return onDone(); const s = parts.shift(); if (!s) return onDone();
    const u = new SpeechSynthesisUtterance(s), v = speechSynthesis.getVoices(); u.lang = 'en-GB'; u.voice = v.find(x => /en[-_]GB/i.test(x.lang)) ?? v.find(x => /^en/i.test(x.lang)) ?? null;
    let gone = false; const go = () => { if (!gone) { gone = true; clearTimeout(t); next(); } }, t = setTimeout(go, 4000 + s.length * 150);   // some phones never say they finished
    u.onend = u.onerror = go; speechSynthesis.speak(u);
  };
  next();
}
/** iPhones only let a page speak if it first spoke during a tap. Call this from the tap. */
export function unlockVoice() { if (canSpeak() && !speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } }
