// The frame around every page: the menu, the address after #, and the Home Screen extras.
import { createStore, SYNCED } from './store.js';
import { SECTIONS, section } from './sections.js';
import { h, toast } from './ui.js';
import { icon } from './icons.js';
import { quiet, stopListening, canListen, useVoice } from './voice.js';
import { orbMode } from './orb.js';
import { cloud, formOf } from './cloud.js';
import { stars } from './stars.js';
import { jump } from './jump.js';
import { ORDER, SERVICES, activeService, blocked } from './ai.js';
import center from './pages/center.js';
import home from './pages/home.js';
import chat, { pass } from './pages/chat.js';
import council from './pages/council.js';
import { speaking, interviews } from './pages/practice.js';
import memory from './pages/memory.js';
import map from './pages/map.js';
import jobs from './pages/jobs.js';
import trading from './pages/trading.js';
import review from './pages/review.js';
import documents from './pages/documents.js';
import research from './pages/research.js';
import skills from './pages/skills.js';
import skillmap from './pages/skillmap.js';
import insights from './pages/insights.js';
import privacy from './pages/privacy.js';
import { createSync } from './sync.js';
import control from './pages/control.js';
import settings from './pages/settings.js';
import setup from './pages/setup.js';
import menu from './pages/menu.js';
import soon from './pages/soon.js';
import { setup as setupHands } from './hands.js';
import { runDue } from './schedule.js';

const store = createStore(), sync = createSync(store), PAGES = { center, home, chat, council, speaking, interviews, jobs, skillmap, skills, documents, research, trading, review, insights, map, memory, control, settings, menu, privacy }, FULL = ['center', 'map'];
const app = document.getElementById('app'), TABS = [['home', 'Home'], ['chat', 'Chat'], ['council', 'Council'], ['speaking', 'Practise'], ['menu', 'Menu']];
const main = h('main', { id: 'main', tabindex: '-1' });
const item = s => h('a', { href: '#/' + s.key, 'data-key': s.key }, icon(s.icon), h('span', null, s.name));
const find = h('input', { type: 'search', 'aria-label': 'Ask Jarvis, or type the name of a section', placeholder: 'Ask Jarvis or jump to…', autocomplete: 'off', maxlength: 4000 });
const fold = h('button.ib', { type: 'button', 'aria-label': 'Make the menu smaller', 'aria-expanded': 'true', onclick() { const small = app.classList.toggle('folded'); fold.setAttribute('aria-expanded', String(!small)); fold.setAttribute('aria-label', small ? 'Make the menu bigger' : 'Make the menu smaller'); } }, icon('back'));
const side = h('nav.side', { 'aria-label': 'Sections' }, h('div.brand', null, h('a', { href: '#/' }, 'JARVIS'), fold),
  h('form.find', { role: 'search', onsubmit: e => { e.preventDefault(); const t = find.value.trim(); if (!t) return; find.value = ''; const to = jump(t); if (!to) pass(t); go(to ?? 'chat'); } }, icon('search'), find),
  h('div.links', null, SECTIONS.filter(s => !s.soon).map(item), SECTIONS.some(s => s.soon) && h('p.small', null, 'Coming soon'), SECTIONS.filter(s => s.soon).map(item)));
// On a wide screen: what is on and what is off, along the bottom, as on a dashboard.
const status = h('nav.status', { 'aria-label': 'What is on' }), wide = matchMedia('(min-width: 1000px)');
function drawStatus() {
  const light = (name, on, text) => h('a', { href: '#/control', class: on ? 'ok' : 'off' }, name, ' ', h('b', null, text ?? (on ? 'on' : 'off')));
  status.replaceChildren(...ORDER.map(id => light(SERVICES[id].name, !!store.key(id) && !blocked(id, store.setting('country')))), light('Voice', canListen()), light('Internet', navigator.onLine), light('Saving', store.lasting && !store.full, store.lasting && !store.full ? store.account ? 'here and in your account' : 'on this device' : 'off'));
}
const tabs = h('nav.tabs', { 'aria-label': 'Main sections' }, TABS.map(([key, name]) => h('a', { href: '#/' + key, 'data-key': key }, icon(key === 'menu' ? 'menu' : section(key).icon), h('span', null, name))));
const sky = stars(); app.append(sky, side, main, tabs, status);
store.onChange(drawStatus); addEventListener('online', drawStatus); addEventListener('offline', drawStatus);

let leave = null, first = true;
function show() {
  const [key, part] = location.hash.replace(/^#\/?/, '').split('/'), s = section(key), fresh = !store.setting('setup') && !key;
  const at = fresh || key === 'setup' ? 'setup' : s || key === 'menu' || key === 'privacy' ? key : wide.matches ? 'center' : 'home';
  leave?.(); leave = null; quiet(); stopListening(); orbMode('idle');
  app.classList.toggle('bare', at === 'setup'); app.classList.toggle('full', FULL.includes(at)); app.dataset.page = at; drawStatus();
  const body = h('div.page', { class: 'page page-' + at }), info = section(at);
  if (info && at !== 'home' && at !== 'map') body.append(h('header.head', null, h('h1', null, info.name), h('p', null, info.line ?? info.soon)));
  // The small cloud and the way back to the command center, at the top right of every panel on a wide screen.
  if (wide.matches && at !== 'setup' && !FULL.includes(at)) body.append(h('div.corner', null, at !== 'council' && at !== 'home' && cloud(() => ({ form: formOf(activeService(store) || 'gemini') }), { small: true }), h('a.ib', { href: '#/', 'aria-label': 'Close, and go to the command center' }, icon('x'))));
  const on = at === 'setup' ? setup : info?.soon ? soon : PAGES[at];
  leave = on({ store, sync, body, part, section: info, go, redraw: show }) ?? null;
  main.replaceChildren(body); main.scrollTop = 0;
  const tab = TABS.some(([k]) => k === at) ? at : at === 'interviews' ? 'speaking' : 'menu';
  for (const a of side.querySelectorAll('a')) a.dataset.key === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  for (const a of tabs.querySelectorAll('a')) a.dataset.key === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.title = at === 'privacy' ? 'Privacy · Jarvis' : info && at !== 'home' ? `${info.name} · Jarvis` : 'Jarvis';
  if (!first) main.focus({ preventScroll: true }); first = false;   // so a screen reader starts at the new page
  if (part && at === 'settings') requestAnimationFrame(() => document.getElementById(part)?.scrollIntoView());
}
function go(key) { const to = '#/' + key; if (location.hash === to) show(); else location.hash = to; }
addEventListener('hashchange', show); wide.addEventListener('change', () => { if (['home', 'center'].includes(app.dataset.page)) show(); });
document.getElementById('skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
show();
useVoice(store.setting('voice')); setupHands(store, go);
// Tasks on a timetable. Only one open tab does them.
const clockwork = () => { if (document.hidden || !store.setting('setup') || !navigator.onLine) return; const work = () => runDue(store, { onDone: r => { if (!r) return; toast(r.problem ? `${r.name} could not be done. See the Dashboard.` : `Done for you: ${r.name}. It is on the Dashboard.`); if (['home', 'center'].includes(app.dataset.page) && !document.activeElement?.matches('input,textarea')) show(); } }); navigator.locks ? navigator.locks.request('jarvis-timetable', { ifAvailable: true }, l => l && work()).catch(() => {}) : work(); };
setTimeout(clockwork, 3000); setInterval(clockwork, 30_000);
// Keep the account up to date: now, when the app comes back to the front, and just before it goes away.
if (store.account) { let news = false; const stop = store.onChange(n => { news ||= SYNCED.includes(n); }); sync.now().then(() => { stop(); if (news && ['home', 'map', 'center', 'setup'].includes(app.dataset.page) && !document.activeElement?.matches('input,textarea')) show(); }); }
document.addEventListener('visibilitychange', () => { if (store.account) sync.now(); }); addEventListener('online', () => { if (store.account) sync.now(); });
if (!store.lasting) toast('This browser won\'t let Jarvis save anything, so it forgets when you close this page. Private browsing can cause that.');

// The iPhone keyboard covers the page instead of shrinking it, so fit the app to what is still visible.
const view = window.visualViewport;
if (view) {
  const fit = () => { const typing = innerHeight - view.height > 140 && view.scale < 1.05; document.documentElement.classList.toggle('typing', typing); app.style.height = typing ? view.height + 'px' : ''; app.style.transform = typing && view.offsetTop ? `translateY(${view.offsetTop}px)` : ''; };
  view.addEventListener('resize', fit); view.addEventListener('scroll', fit);
}
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.().catch(() => {});
