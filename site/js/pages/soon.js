import { card, h } from '../ui.js';
/** A section that isn't built yet. It says so, and shows nothing made up. */
export default function soon({ body }) {
  body.append(card(h('p.eyebrow', null, 'Coming soon'), h('p.big', null, 'This part isn\'t ready yet'), h('p', null, 'There is nothing to set up or press here for now.'), h('a.btn', { href: '#/menu' }, 'See what works today')));
}
