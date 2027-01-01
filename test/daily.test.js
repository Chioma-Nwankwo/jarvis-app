// The briefing, the weather, the calendar, timetables, hands-free, popular projects and the niche finder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../site/js/ics.js';
import { ADDRESS } from '../site/js/calendar.js';
import { answer as calendar, ADDRESS as allowed } from '../api/calendar.js';
import { answer as trending } from '../api/trending.js';
import { places, weather } from '../site/js/weather.js';
import { briefing, isBriefing } from '../site/js/briefing.js';
import { slot, due, runDue, task } from '../site/js/schedule.js';
import { sort } from '../site/js/hands.js';
import { niches, check } from '../site/js/youtube.js';
import { byTopic } from '../site/js/coach.js';
import { createStore, memoryBackend, SYNCED } from '../site/js/store.js';
import { fakeWorld } from '../tools/fake-world.mjs';
const S = () => createStore(memoryBackend()), DAY = 864e5, file = (...l) => ['BEGIN:VCALENDAR', ...l.flatMap(e => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n'), on = (text, a, b) => read(text, Date.parse(a), Date.parse(b)).map(e => new Date(e.at).toISOString().slice(0, 16));
const good = 'https://calendar.google.com/calendar/ical/ada%40example.test/private-0123456789abcdef/basic.ics';

test('calendar: names, zones, folded lines and alarms', () => {
  const t = file(['UID:1', 'SUMMARY:Lunch\\, with', '  Sam', 'DTSTART;TZID=America/New_York:20270310T120000', 'DTEND;TZID=America/New_York:20270310T130000', 'BEGIN:VALARM', 'SUMMARY:no', 'END:VALARM', 'LOCATION:Cafe']), [e] = read(t, Date.UTC(2027, 2, 10), Date.UTC(2027, 2, 11));
  assert.equal(e.name, 'Lunch, with Sam'); assert.equal(e.place, 'Cafe'); assert.equal(new Date(e.at).toISOString(), '2027-03-10T17:00:00.000Z'); assert.equal(e.end - e.at, 36e5); assert.equal(read(t, Date.UTC(2027, 2, 10, 18), Date.UTC(2027, 2, 11)).length, 0);
});
test('calendar: repeats, skipped days, moved days, ends and clock changes', () => {
  const wk = ['UID:w', 'SUMMARY:Class', 'DTSTART;TZID=Europe/London:20270301T090000', 'DTEND;TZID=Europe/London:20270301T100000'];
  assert.deepEqual(on(file([...wk, 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', 'EXDATE;TZID=Europe/London:20270303T090000']), '2027-03-01', '2027-03-11'), ['2027-03-01T09:00', '2027-03-08T09:00', '2027-03-10T09:00']);
  assert.deepEqual(on(file([...wk, 'RRULE:FREQ=WEEKLY']), '2027-03-28', '2027-04-06'), ['2027-03-29T08:00', '2027-04-05T08:00']);   // 9 in the morning there, before and after summer time
  assert.deepEqual(on(file([...wk, 'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3']), '2027-03-01', '2027-06-01').length, 3); assert.deepEqual(on(file([...wk, 'RRULE:FREQ=DAILY;UNTIL=20270303T090000Z']), '2027-03-01', '2027-04-01').length, 3);
  assert.deepEqual(on(file([...wk, 'RRULE:FREQ=WEEKLY'], ['UID:w', 'SUMMARY:Class', 'RECURRENCE-ID;TZID=Europe/London:20270308T090000', 'DTSTART;TZID=Europe/London:20270309T150000', 'DTEND;TZID=Europe/London:20270309T160000']), '2027-03-07', '2027-03-14'), ['2027-03-09T15:00']);
  assert.deepEqual(on(file(['UID:m', 'DTSTART:20270112T100000Z', 'RRULE:FREQ=MONTHLY;BYDAY=2TU']), '2027-02-01', '2027-04-01'), ['2027-02-09T10:00', '2027-03-09T10:00']); assert.deepEqual(on(file(['UID:m', 'DTSTART:20270131T100000Z', 'RRULE:FREQ=MONTHLY']), '2027-02-01', '2027-04-02'), ['2027-03-31T10:00']);
  assert.deepEqual(on(file(['UID:y', 'DTSTART:20200704T100000Z', 'RRULE:FREQ=YEARLY']), '2027-01-01', '2028-01-01'), ['2027-07-04T10:00']); assert.equal(on(file(['UID:x', 'STATUS:CANCELLED', 'DTSTART:20270704T100000Z']), '2027-01-01', '2028-01-01').length, 0);
});
test('an all-day event counts for its whole day, and a broken rule can\'t hang the page', () => {
  const d = new Date(2027, 4, 4, 15), t = file(['UID:b', 'SUMMARY:Birthday', 'DTSTART;VALUE=DATE:20270504', 'DTEND;VALUE=DATE:20270505']); const [e] = read(t, d.getTime(), d.getTime() + 36e5); assert.ok(e.allDay); const at = Date.now();
  read(file(['UID:z', 'DTSTART:20000101T000000Z', 'RRULE:FREQ=DAILY;BYMONTH=13'], ['UID:q', 'DTSTART:00010101T000000Z', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=77'], ['UID:n', 'DTSTART:20270101T000000Z', 'RRULE:FREQ=SECONDLY']), d.getTime(), d.getTime() + DAY); assert.ok(Date.now() - at < 2000);
});
test('the calendar function reaches Google Calendar and nothing else, and keeps nothing', async () => {
  const calls = [], f = async (u, o) => { calls.push([u, o]); return fakeWorld()(u, o); }, ask = (b, o) => calendar(new Request('http://x/api/calendar', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }), { fetch: f, ...o });
  const r = await ask({ address: good }); assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.match(await r.text(), /^BEGIN:VCALENDAR/); assert.equal(calls[0][1].redirect, 'error'); calls.length = 0;
  for (const a of ['http://169.254.169.254/', 'https://calendar.google.com.evil.example/calendar/ical/a/private-0123456789/basic.ics', good.replace('https', 'http'), good + '?x=1', good.replace('ical/', 'ical/../../'), 'https://calendar.google.com/calendar/ical/ada/public/basic.ics', good.replace('.com/', '.com' + '@' + 'evil.example/'), 5, null]) assert.equal((await ask({ address: a })).status, 400, String(a));
  for (const b of ['', 'x', 'null', JSON.stringify({ address: good, pad: 'x'.repeat(2000) })]) assert.equal((await ask(b)).status, 400); assert.equal(calls.length, 0);
  assert.equal((await ask({ address: good.replace('0123', 'wrong') })).status, 404); const body = (await (await ask({ address: good }, { fetch: async () => new Response('<html>') })).text()); assert.ok(!body.includes('private-')); assert.ok(ADDRESS.test(good)); assert.equal(String(allowed), String(ADDRESS));
});
test('popular projects: only the two lists the page asks for, safe links, kept for an hour', async () => {
  const ask = q => trending(new Request('http://x/api/trending' + q), { fetch: fakeWorld() }), r = await ask('?span=week'); assert.match(r.headers.get('cache-control'), /s-maxage=3600/); const { list } = await r.json(); assert.deepEqual(list.map(x => x.name), ['ada/tiny-helper']);
  for (const q of ['', '?span=year', '?span=constructor', '?span=week&x=1']) assert.equal((await ask(q)).status, 400, q); assert.equal((await trending(new Request('http://x/api/trending?span=month'), { fetch: async () => new Response('{}', { status: 403 }) })).status, 502);
});
test('weather in the units used there', async () => {
  const f = { fetch: fakeWorld() }, [a] = await places('Accra', f); assert.deepEqual(a, { name: 'Accra', where: 'Greater Accra, Ghana', lat: 5.56, lon: -.2 }); assert.deepEqual(await places('nowhere', f), []); const w = await weather(a, 'GH', f); assert.deepEqual([w.now, w.high, w.rain, w.word, w.unit], [28, 31, 60, 'rain', '°C']);
  let asked = ''; await weather(a, 'US', { fetch: async u => { asked = String(u); return fakeWorld()(u); } }); assert.match(asked, /fahrenheit/);
});
test('the briefing says what is there, and what it could not get', async () => {
  const s = S(); s.set('name', 'Ada'); s.set('city', { name: 'Accra', lat: 5.56, lon: -.2 }); s.put('todos', { text: 'Call Sam' }); const l = (await briefing(s, { fetch: fakeWorld() })).join(' '); assert.match(l, /Ada/); assert.match(l, /28°C in Accra/); assert.match(l, /1 to-do. First: Call Sam/); assert.ok(!/undefined|null|NaN/.test(l));
  const down = (await briefing(s, { fetch: async () => { throw Error('down'); } })).join(' '); assert.match(down, /weather service did not answer/); assert.match((await briefing(S())).join(' '), /Add your town/);
  for (const t of ['Brief me', 'Jarvis, good morning', 'good morning Jarvis!', 'Give me my morning briefing']) assert.ok(isBriefing(t), t); for (const t of ['Write a briefing about tea', 'Is it a good morning habit?']) assert.ok(!isBriefing(t), t);
});
test('a timetable: the last time it was due, caught up once, never twice', async () => {
  const at = (d, h) => new Date(2027, 0, d, h).getTime(), p = { every: 'work', time: '08:00', at: at(1, 9) }; assert.equal(slot(p, at(4, 9)), at(4, 8)); assert.equal(slot(p, at(3, 9)), at(1, 8)); assert.equal(due(p, at(3, 9)), false); assert.equal(due(p, at(4, 9)), true); assert.equal(slot({ every: 'week', day: 6, time: '20:00' }, at(4, 9)), at(2, 20));
  const s = S(); s.setKey('groq', 'x'); const own = s.put('skills', { name: 'Quote', prompt: 'Give me a quote' }); s.put('plans', { id: own.id, every: 'day', day: 1, time: '08:00', at: at(1, 9) }); let n = 0; const ask = async () => { n++; return { text: 'Be kind', model: 'openrouter/free' }; }, now = () => at(5, 9);
  assert.equal(await runDue(s, { now, ask }), 1); assert.equal(await runDue(s, { now, ask }), 0); assert.equal(n, 1); assert.equal(s.list('runs')[0].text, 'Be kind'); await runDue(s, { now: () => at(6, 9), ask: async () => { throw Error('x'); } }); assert.ok(s.list('runs').some(r => r.problem)); assert.equal(await runDue(s, { now: () => at(6, 10), ask }), 0);
  s.remove('skills', own.id); assert.equal(task(s, own.id), null); assert.ok(task(s, 'plan')); assert.equal(task(s, 'letter'), null); for (const c of ['plans', 'runs', 'device', 'replay']) assert.ok(!SYNCED.includes(c), c);
});
test('hands-free ignores everything until it hears the name', () => {
  for (const t of ['what time is dinner', 'my password is tea', 'stop']) assert.deepEqual(sort(t, false), { do: 'ignore' }, t); assert.deepEqual(sort('Hey Jarvis.', false), { do: 'listen' }); assert.deepEqual(sort('so Jarvis, what is a nurse?', false), { do: 'ask', text: 'what is a nurse?' });
  assert.deepEqual(sort('and a doctor?', true), { do: 'ask', text: 'and a doctor?' }); for (const t of ['that\'s all', 'Thank you Jarvis', 'stop listening', 'No, thanks.', 'Jarvis stop']) assert.equal(sort(t, true).do, 'sleep', t); assert.equal(sort('stop the clock in chess means what', true).do, 'ask');
});
test('the niche finder keeps the key in a header and uses only YouTube\'s numbers', async () => {
  const urls = [], f = async (u, o) => { urls.push([String(u), o]); return fakeWorld()(u, o); }, r = await niches('yt-test-key', 'facts', 30, { fetch: f }); assert.equal(r.looked, 3); assert.deepEqual(r.list.map(c => [c.name, c.videos, c.views]), [['Channel 3', 25, 9100000], ['Channel 1', 12, 5400000]]); assert.equal(r.list[1].video.title, 'Fact 1 & more');
  for (const [u, o] of urls) { assert.ok(!u.includes('yt-test-key')); assert.equal(o.headers['X-goog-api-key'], 'yt-test-key'); } await assert.rejects(check('bad', { fetch: f }), e => /did not accept/.test(e.message) && !e.message.includes('bad'));
});
test('a calendar address and a YouTube key are never exported or synced', () => { const s = S(); s.setKey('calendar', good); s.setKey('youtube', 'yt-secret'); s.set('name', 'Ada'); const t = JSON.stringify(s.exportData()); assert.ok(!t.includes('private-') && !t.includes('yt-secret')); assert.ok(!s.key('openrouter')); });
test('interview scores by topic, weakest first', () => assert.deepEqual(byTopic([{ topic: 'Teamwork', overall: 8 }, { topic: 'Safety', overall: 5 }, { topic: 'Teamwork', overall: 7 }, { overall: 1 }]), [{ topic: 'Safety', n: 1, score: 5 }, { topic: 'Teamwork', n: 2, score: 7.5 }]));
