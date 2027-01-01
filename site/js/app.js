// The frame around every page: the menu, the address after #, and the Home Screen extras.
import { createStore } from './store.js';
import { SECTIONS, section } from './sections.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { quiet, stopListening } from './voice.js';
import { orbMode } from './orb.js';
import home from './pages/home.js';
import chat from './pages/chat.js';
import council from './pages/council.js';
import { speaking, interviews } from './pages/practice.js';
import memory from './pages/memory.js';
import control from './pages/control.js';
import settings from './pages/settings.js';
import setup from './pages/setup.js';
import menu from './pages/menu.js';
import soon from './pages/soon.js';

const store = createStore(), PAGES = { home, chat, council, speaking, interviews, memory, control, settings, menu };
const app = document.getElementById('app'), TABS = [['home', 'Home'], ['chat', 'Chat'], ['council', 'Council'], ['speaking', 'Practise'], ['menu', 'Menu']];
const main = h('main', { id: 'main', tabindex: '-1' });
const item = s => h('a', { href: '#/' + s.key, 'data-key': s.key }, icon(s.icon), h('span', null, s.name));
const side = h('nav.side', { 'aria-label': 'Sections' }, h('b.brand', null, 'JARVIS'), SECTIONS.filter(s => !s.soon).map(item), h('p.small', null, 'Coming soon'), SECTIONS.filter(s => s.soon).map(item));
const tabs = h('nav.tabs', { 'aria-label': 'Main sections' }, TABS.map(([key, name]) => h('a', { href: '#/' + key, 'data-key': key }, icon(key === 'menu' ? 'menu' : section(key).icon), h('span', null, name))));
app.append(side, main, tabs);

let leave = null, first = true;
function show() {
  const [key, part] = location.hash.replace(/^#\/?/, '').split('/'), s = section(key), fresh = !store.setting('setup') && !key;
  const at = fresh || key === 'setup' ? 'setup' : s || key === 'menu' ? key : 'home';
  leave?.(); leave = null; quiet(); stopListening(); orbMode('idle');
  app.classList.toggle('bare', at === 'setup'); app.dataset.page = at;
  const body = h('div.page', { class: 'page page-' + at }), info = section(at);
  if (info && at !== 'home') body.append(h('header.head', null, h('h1', null, info.name), h('p', null, info.line ?? info.soon)));
  const on = at === 'setup' ? setup : info?.soon ? soon : PAGES[at];
  leave = on({ store, body, part, section: info, go, redraw: show }) ?? null;
  main.replaceChildren(body); main.scrollTop = 0;
  const tab = TABS.some(([k]) => k === at) ? at : at === 'interviews' ? 'speaking' : 'menu';
  for (const a of side.querySelectorAll('a')) a.dataset.key === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  for (const a of tabs.querySelectorAll('a')) a.dataset.key === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.title = info && at !== 'home' ? `${info.name} · Jarvis` : 'Jarvis';
  if (!first) main.focus({ preventScroll: true }); first = false;   // so a screen reader starts at the new page
  if (part) requestAnimationFrame(() => document.getElementById(part)?.scrollIntoView());
}
function go(key) { const to = '#/' + key; if (location.hash === to) show(); else location.hash = to; }
addEventListener('hashchange', show);
document.getElementById('skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
show();
if (!store.lasting) toast('This browser won\'t let Jarvis save anything, so it forgets when you close this page. Private browsing can cause that.');

// The iPhone keyboard covers the page instead of shrinking it, so fit the app to what is still visible.
const view = window.visualViewport;
if (view) {
  const fit = () => { const typing = innerHeight - view.height > 140 && view.scale < 1.05; document.documentElement.classList.toggle('typing', typing); app.style.height = typing ? view.height + 'px' : ''; app.style.transform = typing && view.offsetTop ? `translateY(${view.offsetTop}px)` : ''; };
  view.addEventListener('resize', fit); view.addEventListener('scroll', fit);
}
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
