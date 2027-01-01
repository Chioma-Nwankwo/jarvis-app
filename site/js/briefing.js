// The morning briefing: the date, the weather, what is on today and what is waiting. No AI is used. A part that fails is left out or named, never guessed.
import { weather } from './weather.js';
import { agenda, clock } from './calendar.js';
import { onDay } from './usnews.js';
import { greeting, numbers } from './today.js';
import { PLACES, getJson } from './places.js';
import { countryName } from './countries.js';
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, list = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
export const isBriefing = t => /^(?:hey |ok |okay )?(?:jarvis[,:]?\s+)?(?:good morning|(?:morning |daily )?briefing|brief me|(?:give me |read me |play |start )?(?:my|the) (?:morning |daily )?briefing)(?:[,]? jarvis)?[.!?]*$/i.test(t.trim());
export async function weatherLine(store, opts) { const city = store.setting('city'); if (!city) return ''; const w = await weather(city, store.setting('country'), opts); return `It is ${w.now}${w.unit} in ${city.name}, with ${w.sky}. Today: ${w.word}, up to ${w.high}${w.unit}${w.rain === null ? '' : `, ${w.rain}% chance of rain`}.`; }
/** Jobs in their field from the last 24 hours. */
async function newJobs(store, opts) {
  const q = store.setting('field').toLowerCase().replace(/[^\p{L}\p{N}+#. -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim(), cc = store.setting('country'), way = store.setting('work'); if (q.length < 2) return '';
  const j = await getJson(`${PLACES.jobs}?q=${encodeURIComponent(q)}&country=${cc}`, { name: 'the job search', wait: 12_000, ...opts }), n = j.jobs.filter(x => Date.now() - x.posted < 864e5 && (!way || way === 'any' || x.way === way)).length;
  return n ? `${many(n, 'new job')} for ${store.setting('field')} ${cc ? `in ${countryName(cc)} ` : ''}in the last 24 hours. You will find ${n === 1 ? 'it' : 'them'} in Jobs.` : '';
}
export async function briefing(store, opts = {}) {
  const now = new Date(), soft = async (p, sorry) => { try { return await p; } catch { return sorry; } };
  const [sky, events, jobs] = await Promise.all([soft(weatherLine(store, { wait: 8000, ...opts }), 'The weather service did not answer.'), soft(agenda(store, 1, opts), 'sorry'), soft(newJobs(store, opts), '')]);
  const todos = store.list('todos').filter(t => !t.done), runs = store.list('runs').filter(r => !r.seen && r.text), n = numbers(store), news = onDay(now.getTime());
  const out = [`${greeting(store, now)}. It is ${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.`, sky || 'Add your town in Settings and I will tell you the weather.',
    events === 'sorry' ? 'I could not read your calendar.' : events ? events.length ? `On your calendar: ${list(events.slice(0, 5).map(e => `${e.name}${e.allDay ? ', all day' : ` at ${clock(e)}`}`))}${events.length > 5 ? `, and ${events.length - 5} more` : ''}.` : 'Nothing else on your calendar today.' : '',
    todos.length ? `You have ${many(todos.length, 'to-do')}. First: ${todos[0].text}.` : 'Your to-do list is empty.', jobs, news.length && `Big US news today: ${list(news.map(x => `${x.name} at ${new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`))}. Prices can jump around then.`,
    runs.length && `I finished ${list(runs.map(r => r.name))} for you. You will find ${runs.length === 1 ? 'it' : 'them'} on the Dashboard.`, n.streak ? `You have practised ${many(n.streak, 'day')} in a row.` : 'One short speaking practice today would start a new streak.'];
  return out.filter(Boolean);
}
