// New and popular projects on GitHub.
import { h, add, fill, card, btn, link, when } from '../ui.js';
import { PLACES, getJson } from '../places.js';
const kept = new Map();
export default function trending({ body }) {
  const ctl = new AbortController(), out = h('div.stackup', { 'aria-live': 'polite' }), tabs = h('div.seg', { role: 'group', 'aria-label': 'Made in the last' });
  const show = async span => {
    for (const b of tabs.children) b.dataset.span === span ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); fill(out, h('p.wait', null, 'Looking…'));
    try { if (!kept.has(span)) kept.set(span, await getJson(`${PLACES.trending}?span=${span}`, { name: 'GitHub', signal: ctl.signal })); } catch (e) { if (!e.stopped) fill(out, h('div.problem', null, h('p', null, e.message), h('div.row', null, btn('Try again', () => show(span)), h('a.btn', { href: 'https://github.com/trending', target: '_blank', rel: 'noopener noreferrer' }, 'Open GitHub Trending')))); return; }
    if (tabs.querySelector('[aria-current]')?.dataset.span !== span) return; const { list } = kept.get(span);
    fill(out, h('ol.found', null, list.map(r => h('li', null, link(r.name, r.link), r.text && h('p', null, r.text), h('small', null, [`${r.stars.toLocaleString('en-GB')} stars`, r.language, r.made && `made ${when(r.made)}`].filter(Boolean).join(' · '))))));
  };
  add(tabs, [['week', 'Last 7 days'], ['month', 'Last 30 days']].map(([k, n]) => h('button', { type: 'button', 'data-span': k, onclick: () => show(k) }, n)));
  add(body, h('a.back', { href: '#/research' }, '← Research'), card(h('h2', null, 'Popular new projects on GitHub'), h('p', null, 'Projects made in that time, the ones with the most stars first. Stars are likes, and some are bought, so check a project before you use it.'), h('p.small', null, 'From GitHub\'s public search, refreshed about once an hour. ', link('GitHub Trending', 'https://github.com/trending'), ' counts differently, and also shows older projects.')), tabs, out);
  show('week'); return () => ctl.abort();
}
