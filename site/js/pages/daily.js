// The cards both first screens share: the briefing with the weather, today's calendar, and what Jarvis did on its own.
import { h, add, fill, card, btn, iconBtn } from '../ui.js';
import { render } from '../markdown.js';
import { briefing, weatherLine } from '../briefing.js';
import { agenda, clock } from '../calendar.js';
import { speak, quiet, canSpeak, unlockVoice } from '../voice.js';
import { orbMode } from '../orb.js';
let sky = null;   // the last weather, for ten minutes
export function today(store) {
  const line = h('p', { role: 'status' }), out = h('div.brief', { 'aria-live': 'polite' }), events = h('ul.plain'), city = store.setting('city');
  const go = btn('Brief me', async () => { if (canSpeak()) unlockVoice(); go.disabled = true; fill(out, h('p.wait', null, 'Putting it together…')); const l = await briefing(store); go.disabled = false; if (!out.isConnected) return; fill(out, l.map(t => h('p', null, t)), canSpeak() && h('div', null, btn('Stop talking', () => { quiet(); orbMode('idle'); }, 'quiet'))); if (canSpeak()) { orbMode('speak'); speak(l.join('\n'), () => orbMode('idle')); } });
  if (!city) fill(line, h('a', { href: '#/settings/you' }, 'Add your town'), ' to see the weather.'); else if (sky?.key === city.name + city.lat && Date.now() - sky.at < 6e5) line.textContent = sky.text;
  else { line.textContent = 'Getting the weather…'; weatherLine(store).then(text => { sky = { key: city.name + city.lat, text, at: Date.now() }; line.textContent = text; }).catch(e => { line.textContent = e.message; }); }
  const by = city && h('a.small', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener noreferrer' }, 'Weather data by Open-Meteo.com');
  if (store.key('calendar')) { add(events, h('li.small', null, 'Reading your calendar…')); agenda(store, 2).then(l => fill(events, l.length ? l.slice(0, 6).map(e => h('li', null, h('b', null, `${new Date(Math.max(e.at, Date.now())).toDateString() === new Date().toDateString() ? 'Today' : 'Tomorrow'}, ${clock(e).toLowerCase()}: `), e.name, e.place && h('small', null, ` ${e.place}`))) : h('li.small', null, 'Nothing today or tomorrow.'))).catch(e => fill(events, h('li.small', null, e.message))); }
  return h('section.card.today', null, h('h2', null, 'Today'), line, store.key('calendar') && events, out, h('div.row', null, go, by));
}
/** Results of timetabled tasks that were not looked at yet. null when there are none. */
export function done(store, redraw) {
  const l = store.list('runs').filter(r => !r.seen).reverse(); if (!l.length) return null;
  return card(h('h2', null, 'Done for you'), l.map(r => h('details', { open: l.length === 1 }, h('summary', null, `${r.name}, ${new Date(r.at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`), r.problem ? h('p', null, `It did not work: ${r.problem}`) : render(r.text), r.by && h('p.small', null, `${r.by}. Check it before you use it.`), iconBtn('check', `Put away ${r.name}`, () => { store.put('runs', { id: r.id, seen: true }); redraw(); }))));
}
