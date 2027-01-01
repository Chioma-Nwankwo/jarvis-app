// The US announcements that move prices most, and when they come out. The dates are typed in from the official calendars for 2027
// (checked 2 January 2027), so nothing is downloaded. Add the next year from the same three pages.
const TIMES = { jobs: '08:30', cpi: '08:30', ppi: '08:30', gdp: '08:30', pce: '08:30', fed: '14:00' };   // New York time
export const KINDS = {
  fed: { name: 'Fed interest rate decision', what: 'What it costs to borrow dollars. Often the biggest mover of all.', by: 'Federal Reserve', link: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm' },
  jobs: { name: 'US jobs report', what: 'How many people found work, and the unemployment rate.', by: 'Bureau of Labor Statistics', link: 'https://www.bls.gov/schedule/news_release/empsit.htm' },
  cpi: { name: 'US inflation (CPI)', what: 'How fast prices in shops are rising.', by: 'Bureau of Labor Statistics', link: 'https://www.bls.gov/schedule/news_release/cpi.htm' },
  ppi: { name: 'US producer prices (PPI)', what: 'What businesses are paid. An early hint about inflation.', by: 'Bureau of Labor Statistics', link: 'https://www.bls.gov/schedule/news_release/ppi.htm' },
  gdp: { name: 'US growth (GDP)', what: 'How much the US economy grew.', by: 'Bureau of Economic Analysis', link: 'https://www.bea.gov/news/schedule' },
  pce: { name: 'US spending and inflation (PCE)', what: 'The inflation number the Fed watches most.', by: 'Bureau of Economic Analysis', link: 'https://www.bea.gov/news/schedule' },
};
const DATES = {
  jobs: '01-08 02-05 03-05 04-02 05-07 06-04 07-02 08-06 09-03 10-08 11-05 12-03', cpi: '01-13 02-11 03-10 04-13 05-12 06-10 07-14 08-11 09-14 10-14 11-10 12-10', ppi: '01-14 02-12 03-12 04-14 05-13 06-11 07-15 08-10 09-10 10-15 11-12 12-15',
  gdp: '01-28 02-25 03-31 04-29 05-27 06-25 07-29 08-25 09-30 10-28 11-24 12-22', pce: '01-28 02-25 03-31 04-29 05-27 06-25 07-29 08-25 09-30 10-28 11-24 12-22', fed: '01-27 03-17 04-28 06-09 07-28 09-15 10-27 11-17',
};
export const YEAR = 2027;
/** A New York clock time as a moment, summer time included. */
export function newYork(day, time) {
  const guess = Date.parse(`${day}T${time}:00Z`), p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(guess).map(x => [x.type, +x.value]));
  return 2 * guess - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}
export const ALL = Object.entries(DATES).flatMap(([kind, l]) => l.split(' ').map(d => ({ kind, at: newYork(`${YEAR}-${d}`, TIMES[kind]), ...KINDS[kind] }))).sort((a, b) => a.at - b.at);
/** The next few, and what came out in the last hour. */
export const coming = (now = Date.now(), n = 5) => ALL.filter(x => x.at > now - 36e5).slice(0, n);
export const onDay = (now = Date.now()) => { const d = new Date(now).toDateString(); return ALL.filter(x => new Date(x.at).toDateString() === d); };
