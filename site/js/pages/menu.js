import { h } from '../ui.js';
import { icon } from '../icons.js';
import { SECTIONS } from '../sections.js';
import { tour } from './tour.js';
export default function menu({ store, body }) {
  const row = s => h('li', null, h('a', { href: '#/' + s.key }, icon(s.icon), h('span', null, h('b', null, s.name), h('small', null, s.line ?? s.soon))));
  body.append(h('header.head', null, h('h1', null, 'Everything in Jarvis'), h('p', null, 'What each part does, in one sentence.')), h('ul.menu', null, SECTIONS.filter(s => !s.soon).map(row)),
    h('h2.sub', null, 'Coming soon'), h('ul.menu.later', null, SECTIONS.filter(s => s.soon).map(row)), h('button.btn', { type: 'button', onclick: () => tour(store) }, 'Take the short tour'));
}
