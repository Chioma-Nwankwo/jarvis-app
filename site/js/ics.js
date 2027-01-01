// Reads a calendar file (iCalendar, .ics) and lists what is on between two times, repeats included. Plain maths, no network.
const DAY = 864e5, WEEK = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], clean = v => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 200);
/** A clock time somewhere, as a moment. parts: [year, month, day, hour, minute, second]. */
function zoned(p, zone) {
  if (!zone) return new Date(p[0], p[1] - 1, p[2], p[3], p[4], p[5]).getTime(); const want = Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]); let f;
  try { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { return zoned(p, ''); }
  const shown = t => { const o = Object.fromEntries(f.formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second); }; let t = want - (shown(want) - want); return want - (shown(t) - t);
}
/** { p: clock parts, zone, allDay } */
function date(v, params) { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?$/); return m && { p: [+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)], zone: m[7] ? 'UTC' : params.TZID?.replace(/"/g, '') ?? '', allDay: !m[4] }; }
const moment = d => zoned(d.p, d.allDay ? '' : d.zone), at = (d, day) => { const x = new Date(day); return moment({ ...d, p: [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), d.p[3], d.p[4], d.p[5]] }); };
/** The days a rule lands on, as UTC midnights, from its first day up to `end`. */
function* days(rule, d, end) {
  const first = Date.UTC(d.p[0], d.p[1] - 1, d.p[2]), every = Math.max(1, Number(rule.INTERVAL) || 1), by = (rule.BYDAY ?? '').split(',').filter(Boolean).map(x => ({ n: parseInt(x, 10) || 0, d: WEEK.indexOf(x.slice(-2)) })).filter(x => x.d >= 0), dates = (rule.BYMONTHDAY ?? '').split(',').filter(Boolean).map(Number), months = (rule.BYMONTH ?? '').split(',').filter(Boolean).map(Number), pos = Number(rule.BYSETPOS) || 0;
  const inMonth = (y, m) => { const len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), all = Array.from({ length: len }, (_, i) => Date.UTC(y, m, i + 1)), dow = t => new Date(t).getUTCDay(); let l;
    if (by.length) l = all.filter(t => by.some(b => { if (dow(t) !== b.d) return false; const k = new Date(t).getUTCDate(); return !b.n || (b.n > 0 ? Math.ceil(k / 7) === b.n : Math.ceil((len - k + 1) / 7) === -b.n); })); else l = (dates.length ? dates : [d.p[2]]).map(k => k < 0 ? len + k + 1 : k).filter(k => k >= 1 && k <= len).map(k => all[k - 1]).sort((a, b) => a - b);
    return pos ? [l.at(pos > 0 ? pos - 1 : pos)].filter(Boolean) : l; };
  for (let i = 0; i < 20_000; i += 1) {
    let l, from;
    if (rule.FREQ === 'DAILY') { from = first + i * every * DAY; l = !by.length || by.some(b => b.d === new Date(from).getUTCDay()) ? [from] : []; }
    else if (rule.FREQ === 'WEEKLY') { const start = { SU: 0 }[rule.WKST] ?? 1; from = first - (new Date(first).getUTCDay() - start + 7) % 7 * DAY + i * every * 7 * DAY; l = (by.length ? by.map(b => from + (b.d - start + 7) % 7 * DAY) : [first + i * every * 7 * DAY]).sort((a, b) => a - b); }
    else if (rule.FREQ === 'MONTHLY') { const m = d.p[1] - 1 + i * every; from = Date.UTC(d.p[0], m, 1); l = inMonth(new Date(from).getUTCFullYear(), new Date(from).getUTCMonth()); }
    else if (rule.FREQ === 'YEARLY') { const y = d.p[0] + i * every; from = Date.UTC(y, 0, 1); l = (months.length ? months.map(m => m - 1) : [d.p[1] - 1]).flatMap(m => inMonth(y, m)); }
    else { yield first; return; }
    if (from > end + DAY) return; if (months.length && rule.FREQ !== 'YEARLY') l = l.filter(t => months.includes(new Date(t).getUTCMonth() + 1)); for (const t of l) if (t >= first) yield t;
  }
}
export function read(text, from, to) {
  const events = [], lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/); let e = null, deep = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { e = { not: [] }; deep = 0; continue; } if (!e) continue; if (/^BEGIN:/.test(line)) { deep++; continue; } if (line === 'END:VEVENT') { if (e.start) events.push(e); e = null; continue; } if (/^END:/.test(line)) { deep--; continue; } if (deep) continue;
    const m = line.match(/^([A-Z-]+)((?:;[^:;="]+=(?:"[^"]*"|[^:;"]*))*):(.*)$/); if (!m) continue; const params = Object.fromEntries(m[2].split(';').filter(Boolean).map(x => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)])), v = m[3];
    if (m[1] === 'SUMMARY') e.name = clean(v); else if (m[1] === 'LOCATION') e.place = clean(v); else if (m[1] === 'UID') e.uid = v; else if (m[1] === 'STATUS') e.off = v === 'CANCELLED'; else if (m[1] === 'DTSTART') e.start = date(v, params); else if (m[1] === 'DTEND') e.end = date(v, params);
    else if (m[1] === 'RRULE') e.rule = Object.fromEntries(v.split(';').map(x => x.split('='))); else if (m[1] === 'EXDATE') e.not.push(...v.split(',').map(x => date(x, params)).filter(Boolean).map(moment)); else if (m[1] === 'RECURRENCE-ID') e.instead = date(v, params);
  }
  // One meeting of a repeating event that was moved or cancelled replaces the one the rule would give.
  const moved = new Set(events.filter(x => x.instead).map(x => `${x.uid}|${moment(x.instead)}`)), out = [];
  for (const x of events) {
    if (x.off) continue; const s = moment(x.start), long = Math.max(0, x.end ? moment(x.end) - s : x.start.allDay ? DAY : 0), put = t => { if ((t + long > from || t >= from) && t < to) out.push({ at: t, end: t + long, allDay: x.start.allDay, name: x.name || 'Busy', place: x.place ?? '' }); };
    if (!x.rule || x.instead) { put(s); continue; }
    const last = x.rule.UNTIL && date(x.rule.UNTIL, {}), until = last ? last.allDay ? moment(last) + DAY - 1 : moment(last) : Infinity, count = Number(x.rule.COUNT) || Infinity; let n = 0;
    for (const day of days(x.rule, x.start, to + DAY)) { const t = at(x.start, day); if (t > until || t >= to || ++n > count) break; if (!x.not.includes(t) && !moved.has(`${x.uid}|${t}`)) put(t); }
  }
  return out.sort((a, b) => b.allDay - a.allDay && new Date(a.at).toDateString() === new Date(b.at).toDateString() ? b.allDay - a.allDay : a.at - b.at);
}
