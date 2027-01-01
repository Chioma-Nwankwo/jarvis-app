import { h, btn } from '../ui.js';
import { icon } from '../icons.js';
const STEPS = [
  ['home', 'This is Jarvis', 'Jarvis is your own AI helper. It answers questions, helps you practise for job interviews, and remembers what you ask it to.'],
  ['message', 'Ask anything in Chat', 'Type, or press Talk. Say "remember that…" to save a fact, or "remind me to…" to add to your to-do list.'],
  ['council', 'Use the Council for hard questions', 'One AI model answers and others check it. You see what held up and what did not. It is slower than Chat.'],
  ['target', 'Practise out loud', 'Speaking gives you a topic. Interviews asks questions for your job. Both give a score and tell you what to improve.'],
  ['briefcase', 'There is more in the menu', 'Find jobs, ask questions about a document, follow a topic, or test a trading idea with fake money. Map shows it all in 3D.'],
  ['book', 'You are in control', 'Your things are saved on this device. If you want them on your other devices too, make an account in Settings. You can delete everything at any time.'],
];
export function tour(store) {
  let i = 0; const d = h('dialog.sheet.tour', { 'aria-label': 'Short tour of Jarvis' });
  const draw = () => {
    const [pic, title, text] = STEPS[i], end = i === STEPS.length - 1;
    d.replaceChildren(h('div.pic', null, icon(pic)), h('p.small', null, `${i + 1} of ${STEPS.length}`), h('h2', null, title), h('p', null, text),
      h('div.row', null, i ? btn('Back', () => { i--; draw(); }) : btn('Skip', () => d.close()), btn(end ? 'Start using Jarvis' : 'Next', () => { if (end) return d.close(); i++; draw(); }, 'go', { autofocus: true })));
    d.querySelector('.go').focus();
  };
  draw(); d.addEventListener('close', () => { d.remove(); store.set('tour', true); document.querySelector('[data-tour]')?.replaceWith(); }); document.body.append(d); d.showModal();
}
