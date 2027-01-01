import { h, card, btn, offerKey, speakBox, when, iconBtn } from '../ui.js';
import { render } from '../markdown.js';
import { lineUp, looksLikeKey, SERVICES } from '../ai.js';
import { runCouncil, DID } from '../council.js';
import { cloud, teamForms, teamPlan, MERGED } from '../cloud.js';

export default function council({ store, body }) {
  const models = lineUp(store); let ctl = null;
  const box = speakBox({ label: 'Question for the council', placeholder: 'For example: should I learn Excel or Python first?', rows: 3 });
  const ask = h('button.btn.go', { type: 'submit' }, 'Ask the council'), stop = btn('Stop', () => ctl?.abort(), '', { hidden: true });
  const live = h('div', { 'aria-live': 'polite' }), past = h('div');
  const MARK = { running: '…', done: 'Done', failed: 'Did not work', stopped: 'Stopped' };
  const steps = l => h('ol.steps', null, l.map(s => h('li', { class: s.status }, h('b', null, s.model), h('span', null, s.status === 'running' ? `is ${s.doing}` : s.status === 'done' ? DID[s.role] : s.why ?? 'stopped'), h('i', null, MARK[s.status]))));
  const SAYS = { verified: 'Held up', wrong: 'Disputed', unverified: 'Not confirmed' };
  const result = r => h('div', null, render(r.answer), h('p.verdict', null, h('b', { class: r.status === 'Checked' ? 'good' : '' }, r.status), ' ', r.how), r.notes.map(n => h('p.small', null, n)),
    h('details', null, h('summary', null, 'See who did what'), steps(r.steps), r.claims.length ? h('ul.claims', null, r.claims.map(c => h('li', null, h('b', null, SAYS[c.verdict]), h('span', null, c.claim), c.why && h('small', null, c.why), c.fix && h('small', null, `The objection says: ${c.fix}`), c.decision && h('small', null, `Decision: ${c.decision.answer || c.decision.why}`)))) : null));
  const drawPast = () => { const l = store.list('councils').reverse(); past.replaceChildren(...(l.length ? [card(h('h2', null, 'Earlier questions'), h('p.small', null, 'The last 10, kept on this device.'), l.map(r => h('details', null, h('summary', null, r.question), h('p.small', null, when(r.updated)), result(r), iconBtn('trash', 'Delete this answer', () => { store.remove('councils', r.id); drawPast(); }))))] : [])); };

  if (!models.length) { body.append(offerKey('The Council needs a free AI key.')); drawPast(); body.append(past); return; }
  if (models.length < 2) body.append(h('div.banner', null, h('p', null, `You have one model, ${models[0].name}, so there is nobody to check its answers. That is not a council. Ask it in Chat, or add another service.`), h('a.btn.go', { href: '#/settings/ai' }, 'Add another')));
  else {
    const forms = teamForms(models.map(m => m.maker)), heads = models.map((m, i) => ({ name: m.name, form: forms[i] })), idle = { form: MERGED, heads: heads.slice(0, 6).map(x => ({ form: x.form, on: 0 })) }; let plan = idle;
    const who = h('b', null, 'The council'), step = h('span', null, 'ready'), stage = h('div.cn-orb', null, h('div.stage', null, cloud(() => plan, { small: true })), who, step);
    const act = l => { const now = l.at(-1), live = now?.status === 'running'; plan = teamPlan(l, heads); who.textContent = live ? now.model : 'The council'; step.textContent = live ? now.doing : 'choosing the next model'; };
    const rest = text => { plan = idle; who.textContent = 'The council'; step.textContent = text; stage.classList.remove('busy'); };
    body.append(h('section.card.cn-hero', null, h('div.cn-ask', null, h('p.eyebrow', null, 'AI Council · free models only'), h('p.big', null, 'Ask a hard question'), h('form', { async onsubmit(e) {
      e.preventDefault(); if (ctl) return; box.stop(); const q = box.text;
      if (!q) { box.note.textContent = 'Type a question first.'; return; } if (looksLikeKey(q)) { box.note.textContent = 'That looks like an AI key, so it was not sent. Add keys in Settings only.'; return; }
      ctl = new AbortController(); const me = ctl; ask.disabled = true; stop.hidden = false; live.replaceChildren(); stage.classList.add('busy');
      const out = await runCouncil({ question: q, models, signal: me.signal, onStep: l => { if (!me.signal.aborted) { act(l); const first = !live.firstChild; live.replaceChildren(card(h('h2', null, 'The council is working'), h('p.small', null, 'This can take a minute or two.'), steps(l))); if (first) live.scrollIntoView({ block: 'nearest' }); } } }).catch(() => ({ error: 'Something went wrong in the council. Try again.' }));
      if (ctl === me) { ctl = null; ask.disabled = false; stop.hidden = true; rest(out.answer ? 'final answer ready' : 'ready'); }
      if (out.stopped) return live.replaceChildren(h('p.small', null, 'Stopped.'));
      if (out.error) return live.replaceChildren(h('div.msg.problem', null, h('p', null, out.error), h('div.row', null, h('a.btn', { href: '#/settings/ai' }, 'AI settings'))));
      store.put('councils', out); store.count('council'); box.clear(); live.replaceChildren(card(h('h2', null, q), result(out))); drawPast(); live.scrollIntoView({ block: 'start' });
    } }, box.area, h('div.row', null, ask, stop, box.talk), box.note)), stage,
    h('ul.cn-heads', { 'aria-label': 'On your council' }, models.map(m => h('li', null, h('b', null, m.name), h('span', null, `Ready, through ${SERVICES[m.service].name}`)))),
    h('p.small', null, 'Each question uses 2 to 4 of your free messages, sometimes more when a model is busy. Your name and memories are not sent, but don\'t type private things: these are free outside services.')), live);
  }
  drawPast(); body.append(past); return () => ctl?.abort();
}
