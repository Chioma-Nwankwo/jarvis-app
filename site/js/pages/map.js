// The 3D map of everything in Jarvis. Each label is a plain link, so it works by keyboard, by voice-over and without 3D.
import { h } from '../ui.js';
import { icon } from '../icons.js';
import { SECTIONS } from '../sections.js';
import { greeting } from '../today.js';
import { statusOf } from '../status.js';
import { world } from '../world.js';
export default function map({ store, body, go }) {
  const beams = SECTIONS.filter(s => s.key !== 'map').map(s => ({ go: () => go(s.key), el: h('a.beacon', { href: '#/' + s.key, draggable: 'false' }, h('b', null, s.name), h('span', null, statusOf(store, s.key) || s.line)) }));
  const box = h('div.scene', null, h('nav', { 'aria-label': 'Everything in Jarvis' }, beams.map(b => b.el)));
  body.append(h('header.top', null, h('div.mark', null, h('h1', null, 'JARVIS'), h('span', null, 'Map')), h('a.ib', { href: '#/', 'aria-label': 'Close the map' }, icon('x'))), box, h('p.hello', null, greeting(store) + '.', h('small', null, 'Choose a light to go there. Drag to look around.')));
  if (!world(box, beams)) { body.classList.add('flat'); body.querySelector('.hello small').textContent = 'This browser can\'t draw in 3D, so here is a plain list.'; }
}
