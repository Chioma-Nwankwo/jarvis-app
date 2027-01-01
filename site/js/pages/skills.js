import { h, add, fill, card, btn, toast, sure, offerKey, speakBox } from '../ui.js';
import { icon } from '../icons.js';
import { render } from '../markdown.js';
import { askMine, activeService, looksLikeKey, modelName, readJson } from '../ai.js';
import { TASKS, taskSystem, box } from '../tasks.js';
import { EVERY, DAYS, task, words } from '../schedule.js';
export default function skills({ store, body, part, go, redraw }) {
  const own = part && store.get('skills', part), t = own ? { name: own.name, line: 'Your own task.', box: 'What should it work on?', hint: 'Type or paste here', optional: true, ask: (s, x) => `${own.prompt}\n${box(x || '(nothing added)')}` } : TASKS.find(x => x.key === part);
  if (t) return one();
  const row = (to, name, line, pic) => h('li', null, h('a', { href: '#/skills/' + to }, icon(pic), h('span', null, h('b', null, name), h('small', null, line)))), mine = store.list('skills');
  const name = h('input', { 'aria-label': 'Name of your task', placeholder: 'Name, for example: Write a caption', maxlength: 60 }), prompt = h('textarea', { rows: 4, 'aria-label': 'What should Jarvis do?', placeholder: 'What should Jarvis do? For example: write a short, friendly caption for a photo I describe', maxlength: 3000 });
  add(body, h('ul.menu', null, TASKS.map(x => row(x.key, x.name, x.line, x.icon))), mine.length > 0 && h('h2.sub', null, 'Your own'), mine.length > 0 && h('ul.menu', null, mine.map(x => row(x.id, x.name, x.prompt.slice(0, 90), 'star'))),
    card(h('h2', null, 'Make your own'), h('form', { onsubmit: e => { e.preventDefault(); if (!name.value.trim() || prompt.value.trim().length < 5) return toast('Give it a name, and say what it should do.'); if (looksLikeKey(prompt.value)) return toast('That looks like an AI key, so it was not saved.'); const r = store.put('skills', { name: name.value, prompt: prompt.value, at: Date.now() }); r ? go('skills/' + r.id) : toast('That could not be saved. This browser may be out of space.'); } }, name, prompt, h('div.row', null, h('button.btn', { type: 'submit' }, 'Save task')))));
  function one() {
    const area = speakBox({ label: t.box, placeholder: t.hint, rows: 6 }), out = h('div', { 'aria-live': 'polite' }), run = h('button.btn.go', { type: 'submit' }, 'Do it'), stop = btn('Stop', () => ctl?.abort(), '', { hidden: true }); let ctl = null;
    const done = r => {
      if (t.list) {
        const l = (readJson(r.text)?.tasks ?? []).map(x => String(x).trim().slice(0, 500)).filter(Boolean).slice(0, 20); if (!l.length) return fill(out, card(h('p', null, 'Jarvis found no tasks in that.')));
        const boxes = l.map(x => h('input', { type: 'checkbox', checked: true, value: x })); return fill(out, card(h('h2', null, 'Which ones should go on your list?'), h('ul.list', null, boxes.map((b, i) => h('li', null, h('label', null, b, h('span', null, l[i]))))), h('div.row', null, btn('Add these to my to-dos', () => { const pick = boxes.filter(b => b.checked); for (const b of pick) store.put('todos', { text: b.value, at: Date.now(), done: false }); toast(`${pick.length} added to your to-do list.`); go('home'); }, 'go'))));
      }
      fill(out, card(render(r.text), h('p.small', null, `${modelName(r.model)}. Check it before you use it.${r.cut ? ' The answer was cut short.' : ''}`), h('div.row', null, btn('Copy', async () => { try { await navigator.clipboard.writeText(r.text); toast('Copied.'); } catch { toast('Could not copy. Select the text instead.'); } }))));
    };
    add(body, h('a.back', { href: '#/skills' }, '← All tasks'), card(h('h2', null, t.name), h('p', null, t.line), activeService(store) ? h('form', { async onsubmit(e) {
      e.preventDefault(); if (ctl) return; area.stop(); const x = area.text; if (!x && !t.optional) { area.note.textContent = 'Type or paste something first.'; return area.area.focus(); } if (looksLikeKey(x)) { area.note.textContent = 'That looks like it has an AI key in it, so it was not sent.'; return; }
      ctl = new AbortController(); run.disabled = true; stop.hidden = false; fill(out, h('p.wait', null, 'Working on it…'));
      try { const r = await askMine(store, { system: taskSystem(store), messages: [{ role: 'user', content: t.ask(store, x) }], json: !!t.list, maxTokens: 2500, signal: ctl.signal, ...(!t.list && { onText: s => fill(out, card(render(s))) }) }); store.count('skills'); done(r); }
      catch (err) { fill(out, h('div.problem', null, h('p', null, err.kind ? err.message : 'Something went wrong in Jarvis. Try again.'))); } finally { ctl = null; run.disabled = false; stop.hidden = true; }
    } }, h('label.field', null, t.box, area.area), area.note, h('div.row', null, run, area.talk, stop)) : offerKey('This needs a free AI key.'), h('p.small', null, `What you type goes to your AI service.${t.uses ? ' ' + t.uses : ''}`)), out, task(store, part) && timetable(),
      own && h('div', null, btn('Delete this task', async () => { if (await sure(`Delete ${own.name}?`, 'This cannot be undone.', 'Delete')) { store.remove('skills', own.id); store.remove('plans', own.id); go('skills'); } }, 'quiet')));
    return () => { ctl?.abort(); area.stop(); };
  }
  /** When this task should run on its own, and what it made. Kept on this device, so two devices don't both do it. */
  function timetable() {
    const p = store.get('plans', part), every = h('select', null, [['', 'Only when I press "Do it"'], ...Object.entries(EVERY)].map(([k, n]) => h('option', { value: k, selected: k === (p?.every ?? '') }, n))), day = h('select', null, DAYS.map((n, i) => h('option', { value: i, selected: i === (p?.day ?? 1) }, n))), time = h('input', { type: 'time', value: p?.time ?? '08:00' }), dayBox = h('label.field', { hidden: every.value !== 'week' }, 'Day', day), timeBox = h('label.field', { hidden: !every.value }, 'Time', time), note = h('p.small', { role: 'status' }, p && `Set: ${words(p)}.`);
    const save = () => { dayBox.hidden = every.value !== 'week'; timeBox.hidden = !every.value; if (!every.value) { store.remove('plans', part); note.textContent = ''; return; } if (!/^\d\d:\d\d$/.test(time.value)) return; const r = store.put('plans', { id: part, every: every.value, day: Number(day.value), time: time.value, at: Date.now() }); note.textContent = r ? `Set: ${words(r)}.` : 'That could not be saved. This browser may be out of space.'; }; for (const e of [every, day, time]) e.addEventListener('change', save);
    const old = store.list('runs').filter(r => r.task === part).slice(-5).reverse();
    return card(h('h2', null, 'Do it for me on a timetable'), h('div.three', null, h('label.field', null, 'How often', every), dayBox, timeBox), note, h('p.small', null, 'Jarvis has to be open to work. If it was closed at that time, it does the task once the next time you open it. Each run uses a few of your free AI messages, and the result waits on your Dashboard.'),
      old.length > 0 && h('div', null, h('h3', null, 'Last results'), old.map(r => h('details', null, h('summary', null, new Date(r.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), r.problem ? h('p', null, `It did not work: ${r.problem}`) : render(r.text)))));
  }
}
