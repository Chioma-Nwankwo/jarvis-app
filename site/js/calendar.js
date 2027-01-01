// Google Calendar, read only. It uses the calendar's own "secret address", which is kept with the AI keys: on this device, never synced or exported.
import { PLACES } from './places.js';
import { read } from './ics.js';
export const ADDRESS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[\w%.@+-]{3,200}\/private-[\w-]{8,100}\/basic\.ics$/;
let kept = null;
/** The calendar file, kept for ten minutes so that moving between pages doesn't fetch it again. */
export async function load(address, { signal, fetch: f = globalThis.fetch } = {}) {
  if (!ADDRESS.test(address)) throw Error('That is not a Google Calendar secret address. It starts with https://calendar.google.com/calendar/ical/ and ends with /basic.ics.');
  if (kept?.address === address && Date.now() - kept.at < 6e5) return kept.text; let r;
  // In the message's body, not in the web address, so it can't end up in a log of visited addresses.
  try { r = await f(PLACES.calendar, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }), credentials: 'omit', signal: AbortSignal.any([AbortSignal.timeout(25_000), ...(signal ? [signal] : [])]) }); } catch { throw Error('Jarvis could not reach your calendar. Check your connection.'); }
  if (!r.ok) throw Error(r.status === 404 ? 'Google did not accept that address. It may have been reset. Copy it again.' : r.status === 413 ? 'That calendar is too big to read here.' : 'Google Calendar did not answer. Try again in a minute.');
  const text = await r.text(); if (!/^BEGIN:VCALENDAR/.test(text)) throw Error('Google sent something that is not a calendar.'); kept = { address, text, at: Date.now() }; return text;
}
export const forget = () => { kept = null; };
/** What is on from now to the end of the day `days` days from today. */
export async function agenda(store, days = 1, opts) { const address = store.key('calendar'); if (!address) return null; const end = new Date(); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() + days); return read(await load(address, opts), Date.now(), end.getTime()); }
export const clock = e => e.allDay ? 'All day' : new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
