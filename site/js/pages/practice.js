import { h, card, btn, speakBox, ring, bars, when, offerKey, iconBtn } from '../ui.js';
import { ready, askMine, looksLikeKey } from '../ai.js';
import { countryName } from '../countries.js';
import { DRILLS, ABOUT_YOU, LABEL, byTopic, choose, gradeDrill, gradeInterview, writeQuestions } from '../coach.js';
import { speak, canSpeak } from '../voice.js';
import { SPEAKING, INTERVIEW } from '../store.js';

const switcher = on => h('div.seg', { role: 'group', 'aria-label': 'Kind of practice' }, [['speaking', 'Speaking'], ['interviews', 'Interviews']].map(([k, n]) => h('a', { href: '#/' + k, 'aria-current': k === on ? 'page' : null }, n)));
const MIN = 8;

// Both pages work the same way: get a question, answer it out loud or by typing, get a score. They differ in `kind`.
function practice({ store, body, redraw }, kind) {
  const coll = kind.coll; let ctl = null, now = null;
  const box = speakBox({ label: 'Your answer', placeholder: 'Press Talk and answer out loud, or type here.' }), stage = h('div'), result = h('div', { 'aria-live': 'polite' }), past = h('div');
  const show = r => card(h('div.score', null, ring(r.overall, 'Overall'), h('div', null, h('p.eyebrow', null, 'Your score, out of 10'), bars(kind.names.map(k => [LABEL[k], r.scores[k]])))),
    r.tips?.length ? [h('h3', null, r.tips.length > 1 ? 'Two tips' : 'One tip'), h('ol', null, r.tips.map(t => h('li', null, t)))] : null, r.tip && [h('h3', null, 'One tip'), h('p', null, r.tip)],
    r.missed?.length ? [h('h3', null, 'What you missed'), h('ul', null, r.missed.map(m => h('li', null, m)))] : null,
    r.model && h('details', null, h('summary', null, 'See a strong answer'), h('p', null, r.model), canSpeak() && btn('Read it aloud', () => speak(r.model))), h('p.small', null, 'An AI gave this score. Use it as a guide, not a fact.'));
  const topics = l => { const t = byTopic(l); return t.length > 0 && h('div', null, h('h3', null, 'Your score by topic'), h('p.small', null, 'Weakest first. Jarvis asks you more about these.'), h('div.topics', null, bars(t.slice(0, 12).map(x => [`${x.topic} (${x.n})`, x.score])))); };
  const drawPast = () => {
    const l = store.list(coll); past.replaceChildren(...(l.length ? [card(h('h2', null, 'Your progress'), h('p', null, `${l.length} ${l.length === 1 ? 'answer' : 'answers'} so far. Average of your last 5: `, h('b.key', null, String(Math.round(l.slice(-5).reduce((a, x) => a + x.overall, 0) / Math.min(5, l.length) * 10) / 10)), ' out of 10.'), topics(l),
      l.slice(-20).reverse().map(r => h('details', null, h('summary', null, h('b.key', null, String(r.overall)), ` ${r.prompt}`), h('p.small', null, when(r.at)), h('p', null, r.transcript), show(r), iconBtn('trash', 'Delete this answer', () => { store.remove(coll, r.id); drawPast(); }))))] : []));
  };
  const problem = (e, again) => { if (e.kind === 'stopped') return; result.replaceChildren(h('div.msg.problem', null, h('p', null, e.kind ? e.message : 'Something went wrong in Jarvis. Try again.'), h('div.row', null, btn('Try again', again), h('a.btn', { href: '#/settings/ai' }, 'AI settings')))); };
  const ask = opts => askMine(store, { ...opts, signal: ctl.signal });
  async function busy(text, work, again) { if (ctl) return; ctl = new AbortController(); result.replaceChildren(h('p.wait', { role: 'status' }, text)); try { await work(); } catch (e) { problem(e, again); } finally { ctl = null; } }

  function start(x) {
    now = x; box.clear(); result.replaceChildren();
    const send = btn('Get my score', grade, 'go');
    stage.replaceChildren(card(h('p.eyebrow', null, kind.tag(x)), h('p.big', null, x.prompt), box.area, h('div.row', null, box.talk, send, btn('Another question', next), canSpeak() && btn('Read it to me', () => speak(x.prompt))), box.note));
  }
  const next = () => kind.pick({ store, last: now, start, ask, busy: (t, w) => busy(t, w, next) });
  async function grade() {
    box.stop(); const said = box.text;
    if (looksLikeKey(said)) { box.note.textContent = 'That looks like an AI key, so it was not sent.'; return; }
    if (said.split(/\s+/).filter(Boolean).length < MIN) { box.note.textContent = `Say or type a little more first: at least ${MIN} words.`; return; }
    await busy('Scoring your answer…', async () => { const r = await kind.grade(ask, now, said), rec = { at: Date.now(), ...kind.keep(now), prompt: now.prompt, transcript: said, ...r }; store.put(coll, rec); result.replaceChildren(show(rec)); result.scrollIntoView({ block: 'nearest' }); drawPast(); }, grade);
  }
  body.append(switcher(coll === 'drills' ? 'speaking' : 'interviews'));
  if (!ready(store).length) body.append(offerKey('You need a free AI key to get a score.'));
  kind.before?.({ store, body, redraw, next }); stage.append(card(h('p', null, kind.how), btn('Give me a question', next, 'go')));
  body.append(stage, result, past); drawPast(); return () => ctl?.abort();
}

export const speaking = page => practice(page, {
  coll: 'drills', names: SPEAKING, how: 'You get a topic. Answer out loud for about a minute, as if to a real person. You can fix the words before you send them.', tag: () => 'Your topic', keep: () => ({}),
  pick({ store, last, start }) { const recent = [last?.prompt, ...store.list('drills').slice(-6).map(d => d.prompt)], pool = DRILLS.filter(p => !recent.includes(p)); start({ prompt: pool[Math.floor(Math.random() * pool.length)] }); },
  grade: (ask, x, said) => gradeDrill(ask, x.prompt, said),
});

let want = 'mixed';
export const interviews = page => {
  const field = page.store.setting('field');
  return practice(page, {
    coll: 'interviews', names: INTERVIEW, how: field ? `Questions for ${field}, and questions about you. Answer as you would in a real interview.` : 'Questions about you and how you work. Answer as you would in a real interview.',
    tag: x => `${x.kind === 'job' ? field : 'About you'} · ${x.topic}`, keep: x => ({ field, topic: x.topic, kind: x.kind }),
    before({ body }) {
      body.append(field ? h('div.tools', null, h('label', null, 'Questions ', h('select', { onchange: e => { want = e.target.value; } }, [['mixed', 'A mix'], ['job', `About ${field}`], ['you', 'About you']].map(([v, n]) => h('option', { value: v, selected: v === want }, n)))), h('a.small', { href: '#/settings/you' }, 'Change job field'))
        : h('div.banner.soft', null, h('p', null, 'Tell Jarvis your job field to get questions for it.'), h('a.btn', { href: '#/settings/you' }, 'Add my job field')));
    },
    async pick({ store, last, start, ask, busy }) {
      const past = store.list('interviews'), skip = last ? [...past, { prompt: last.prompt, topic: '', overall: 5 }] : past;
      if (!field || want === 'you' || (want === 'mixed' && Math.random() < .4)) return start(choose(ABOUT_YOU, skip));
      const mine = () => store.list('questions').filter(x => x.field === field && !past.some(p => p.prompt === x.prompt) && x.prompt !== last?.prompt);
      if (mine().length) return start(choose(mine(), skip));
      await busy(`Writing questions for ${field}…`, async () => {
        const fresh = await writeQuestions(ask, field, countryName(store.setting('country')), past.filter(p => p.kind === 'job').slice(-15).map(p => p.prompt));
        for (const x of fresh) store.put('questions', x); start(choose(fresh, skip));
      });
    },
    grade: (ask, x, said) => gradeInterview(ask, x, field, said),
  });
};
