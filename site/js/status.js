// One short, true line about each section, for the map. Counted from what is saved, never made up.
import { numbers } from './today.js';
import { TASKS } from './tasks.js';
import { activeService, activeModel, modelName, lineUp } from './ai.js';
const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
const LINES = {
  home: s => { const n = s.list('todos').filter(t => !t.done).length; return n ? many(n, 'to-do') + ' open' : 'Nothing to do yet'; },
  chat: s => { const a = activeService(s); return a ? modelName(activeModel(s, a)) : 'Needs a free AI key'; },
  council: s => { const n = lineUp(s).length; return n > 1 ? many(n, 'model') + ' ready' : 'Needs two models'; },
  speaking: s => { const n = numbers(s).streak; return s.list('drills').length ? (n ? many(n, 'day') + ' in a row' : many(s.list('drills').length, 'answer')) : 'Not started'; },
  interviews: s => s.list('interviews').length ? many(s.list('interviews').length, 'answer') : 'Not started',
  memory: s => s.list('facts').length ? many(s.list('facts').length, 'memory', 'memories') : 'Nothing saved yet',
  jobs: s => s.list('jobs').length ? many(s.list('jobs').length, 'job') + ' saved' : s.setting('field') || 'Any field',
  trading: s => { const l = s.list('strategies'), on = l.filter(x => x.from && !x.to).length; return on ? `${on} practising now` : l.length ? many(l.length, 'idea') : 'Fake money only'; },
  review: s => s.list('reviews').some(r => r.verdict || r.note) ? many(s.list('reviews').filter(r => r.verdict || r.note).length, 'trade') + ' reviewed' : 'Nothing reviewed yet',
  documents: s => s.list('documents').length ? many(s.list('documents').length, 'document') : 'No documents yet',
  research: s => s.list('topics').length ? many(s.list('topics').length, 'topic') : 'No topics yet',
  skillmap: s => { const l = s.list('abilities'); return l.length ? `${l.filter(x => x.level === 'have').length} of ${l.length} learned` : 'Not started'; },
  skills: s => many(TASKS.length + s.list('skills').length, 'task') + ' ready',
  insights: s => { const n = s.list('usage').reduce((a, d) => a + Object.entries(d).reduce((b, [k, v]) => k !== 'updated' && typeof v === 'number' ? b + v : b, 0), 0); return n ? many(n, 'thing') + ' done here' : 'Nothing to chart yet'; },
  settings: s => s.setting('name') || 'Your details',
  control: () => navigator.onLine ? 'Connected' : 'Offline',
};
export const statusOf = (store, key) => LINES[key]?.(store) ?? '';
