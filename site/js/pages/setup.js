import { h, btn, toast } from '../ui.js';
import { cloud, formOf } from '../cloud.js';
import { ready, activeService, activeModel, modelName } from '../ai.js';
import { nameField, countryField, fieldField, workField, aiPanel, keyPromise, importButton, homeScreenSteps, isIphone } from './settings.js';
import { standalone } from './control.js';
import { tour } from './tour.js';

// First-run setup. Every answer is saved as it is given, every step can be skipped, and all of it can be changed in Settings.
export default function setup({ store, body, go }) {
  let i = 0; const box = h('div.setup', { 'aria-live': 'off' }); body.append(box);
  const done = show => { store.set('setup', true); go(''); if (show) setTimeout(() => tour(store), 150); else if (!ready(store).length) toast('You can finish setting up in Settings.'); };
  const STEPS = [
    () => [h('div.orbbox', null, cloud(() => ({ form: 1 }), { small: true })), h('h1', null, 'Meet Jarvis'), h('p.lead', null, 'Your own AI helper. Ask it questions, practise for job interviews, and let it remember things for you. It\'s free.'),
      isIphone() && !standalone() && h('div.banner.soft', null, h('div', null, h('p', null, h('b', null, 'On an iPhone? Do this first.'), ' The Home Screen app keeps its own data, so add it before you set up.'), homeScreenSteps())),
      h('div.stack', null, btn('Set up Jarvis', () => to(1), 'go'), btn('I have an account', () => go('settings/account')), importButton(store, () => to(3)), btn('Skip and look around', () => done(false), 'quiet'))],
    () => [h('h1', null, 'About you'), h('p', null, 'So Jarvis can greet you, and only offer what is allowed where you live.'), nameField(store), countryField(store), nav()],
    () => [h('h1', null, 'Your work'), h('p', null, 'So interview questions and advice fit your job.'), fieldField(store), workField(store), nav()],
    () => { const has = ready(store).length, panel = aiPanel(store, added => { if (added) to(4); }); return [h('h1', null, 'Connect an AI'), h('p', null, 'Jarvis uses an AI service to think. You need a free key from one of these.'), keyPromise(), panel.box, nav(has ? 'Next' : 'Skip for now')]; },
    () => { const s = activeService(store), name = store.setting('name'); return [h('div.orbbox', null, cloud(() => ({ form: s ? formOf(s) : 1 }), { small: true })), h('h1', null, name ? `You're ready, ${name}` : 'You\'re ready'), h('p.lead', null, s ? `Jarvis will answer with ${modelName(activeModel(store, s))}.` : 'You can look around now. Jarvis starts answering once you add a free AI key in Settings.'), h('div.stack', null, btn('Show me around', () => done(true), 'go'), btn('Skip the tour', () => done(false), 'quiet'))]; },
  ];
  const nav = (next = 'Next') => h('div.row.ends', null, btn('Back', () => to(i - 1)), btn(next, () => to(i + 1), next === 'Skip for now' ? '' : 'go'));
  const to = n => { i = n; box.replaceChildren(...STEPS[i]().filter(Boolean)); if (i && i < 4) box.prepend(h('p.small', null, `Step ${i} of 3`)); const t = box.querySelector('h1'); t.tabIndex = -1; t.focus({ preventScroll: true }); document.getElementById('main').scrollTop = 0; };
  requestAnimationFrame(() => to(0));
}
