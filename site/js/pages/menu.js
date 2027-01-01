import { h, add } from '../ui.js';
import { icon } from '../icons.js';
import { SECTIONS } from '../sections.js';
import { tour } from './tour.js';
export default function menu({ store, body }) {
  const row = s => h('li', null, h('a', { href: '#/' + s.key }, icon(s.icon), h('span', null, h('b', null, s.name), h('small', null, s.line ?? s.soon))));
  add(body, h('header.head', null, h('h1', null, 'Everything in Jarvis'), h('p', null, 'What each part does, in one sentence.')), h('ul.menu', null, SECTIONS.filter(s => !s.soon).map(row)),
    SECTIONS.some(s => s.soon) && h('h2.sub', null, 'Coming soon'), SECTIONS.some(s => s.soon) && h('ul.menu.later', null, SECTIONS.filter(s => s.soon).map(row)), h('a.btn', { href: '#/privacy' }, 'Your privacy'), h('button.btn', { type: 'button', onclick: () => tour(store) }, 'Take the short tour'));
}
