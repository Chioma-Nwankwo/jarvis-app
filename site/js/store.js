// The only file that saves anything. Every panel goes through it, so sync.js can keep an account up to date by watching
// onChange and the `updated` stamps, without touching a panel.
// Synced collections hold records {id, updated, ...}. A deleted record leaves {id, updated, deleted} behind, with none of its
// text, so that a deletion can reach another device. Local collections (chat, past councils, documents, test results, daily counts and so on) stay on this device.
// AI keys, a YouTube key and a calendar's secret address are kept apart: they are not a collection, so exporting, importing and syncing cannot reach them.
import { cleanStrategy, COINS, FRAMES, COSTS } from './trade.js';
const PREFIX = 'jarvis.app.', KEYS = PREFIX + 'keys', ACCOUNT = PREFIX + 'account', SYNC = PREFIX + 'sync';
const LIMIT = { settings: 50, facts: 500, todos: 500, drills: 300, interviews: 300, chat: 40, councils: 10, questions: 60, models: 3, jobs: 200, strategies: 30, reviews: 600, abilities: 200, skills: 50, topics: 40, documents: 20, tests: 60, usage: 400, replay: 1, plans: 20, runs: 20, device: 5 };

const text = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
const long = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const texts = (v, n, each) => Array.isArray(v) ? v.map(x => text(x, each)).filter(Boolean).slice(0, n) : [];
const scores = (v, names) => v && names.every(k => num(v[k], 1, 10)) ? Object.fromEntries(names.map(k => [k, v[k]])) : null;
export const SPEAKING = ['point', 'reason', 'example', 'close', 'clarity', 'concision', 'confidence'];
export const INTERVIEW = ['correctness', 'structure', 'clarity'];
const SETTINGS = {
  name: v => text(v, 40), country: v => /^[A-Z]{2}$/.test(v) ? v : '', field: v => text(v, 80),
  work: v => ['remote', 'hybrid', 'onsite', 'any'].includes(v) ? v : '',
  service: v => ['openrouter', 'groq', 'gemini'].includes(v) ? v : '',
  'model.openrouter': v => text(v, 120), 'model.groq': v => text(v, 120), 'model.gemini': v => text(v, 120),
  readAloud: v => v === true, voice: v => text(v, 120), costs: v => Object.hasOwn(COSTS, v) ? v : '',
  city: v => { const t = text(v?.name, 60); return t && num(v.lat, -90, 90) && num(v.lon, -180, 180) ? { name: t, lat: v.lat, lon: v.lon } : ''; }, setup: v => v === true, tour: v => v === true,
};
const web = v => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href.slice(0, 1000) : ''; } catch { return ''; } };
const tally = v => v && Number.isInteger(v.n) && v.n >= 0 && Number.isFinite(v.pnl) ? { n: v.n, pnl: v.pnl } : null;
const seen = v => v && num(v.push, -100, 100) && [-1, 0, 1].includes(v.cvd) && [-1, 0, 1].includes(v.vwap) && [-1, 0, 1, null].includes(v.value) ? { push: v.push, cvd: v.cvd, vwap: v.vwap, value: v.value } : null;
const oneOf = (v, list) => list.includes(v) ? v : list[0];
const time = v => Number.isFinite(v) && v > 0 && v < 4e12 ? v : null;
export const JOB_STEPS = ['saved', 'applied', 'interview', 'offer', 'closed'], LEVELS = ['next', 'learning', 'have'], VERDICTS = ['', 'good', 'bad', 'unsure'];
// What each synced collection may hold. An imported file goes through these, so nothing unexpected gets in.
const CLEAN = {
  settings: r => Object.hasOwn(SETTINGS, r.id) ? { value: SETTINGS[r.id](r.value) } : null,
  facts: r => { const t = text(r.text, 500); return t ? { text: t, at: stamp(r.at) } : null; },
  todos: r => { const t = text(r.text, 500); return t ? { text: t, at: stamp(r.at), done: r.done === true } : null; },
  drills: r => { const s = scores(r.scores, SPEAKING); return s && num(r.overall, 1, 10) ? { at: stamp(r.at), prompt: text(r.prompt, 400), transcript: long(r.transcript, 8000), scores: s, overall: r.overall, tips: texts(r.tips, 2, 400) } : null; },
  interviews: r => { const s = scores(r.scores, INTERVIEW); return s && num(r.overall, 1, 10) ? { at: stamp(r.at), field: text(r.field, 80), topic: text(r.topic, 80), kind: r.kind === 'job' ? 'job' : 'you', prompt: text(r.prompt, 600), transcript: long(r.transcript, 8000), scores: s, overall: r.overall, missed: texts(r.missed, 3, 200), tip: text(r.tip, 400), model: long(r.model, 2000) } : null; },
  jobs: r => { const t = text(r.title, 200), l = web(r.link); return t && l ? { title: t, company: text(r.company, 120), place: text(r.place, 160), way: text(r.way, 20), link: l, source: text(r.source, 40), posted: time(r.posted), step: oneOf(r.step, JOB_STEPS), note: text(r.note, 500), at: stamp(r.at) } : null; },
  strategies: r => { const s = cleanStrategy(r), name = text(r.name, 60); return s && name ? { ...s, name, at: stamp(r.at), from: time(r.from), to: time(r.to), last: tally(r.last), was: (Array.isArray(r.was) ? r.was : []).slice(0, 8).map(w => tally(w) && { ...tally(w), words: text(w.words, 900) }).filter(Boolean) } : null; },
  reviews: r => { const t = r.trade, n = k => Number.isFinite(t?.[k]); return t && ['in', 'out', 'entry', 'exit', 'stop', 'target', 'pnl'].every(n) ? { name: text(r.name, 60), coin: oneOf(r.coin, COINS), frame: oneOf(r.frame, Object.keys(FRAMES)), trade: { side: t.side === 'short' ? 'short' : 'long', in: t.in, out: t.out, entry: t.entry, exit: t.exit, stop: t.stop, target: t.target, pnl: t.pnl, why: text(t.why, 20), ...(seen(t.saw) && { saw: seen(t.saw) }) }, verdict: oneOf(r.verdict, VERDICTS), note: text(r.note, 1000), at: stamp(r.at) } : null; },
  abilities: r => { const t = text(r.name, 80); return t ? { name: t, group: text(r.group, 60) || 'Other', why: text(r.why, 200), level: oneOf(r.level, LEVELS), at: stamp(r.at) } : null; },
  skills: r => { const t = text(r.name, 60), p = long(r.prompt, 3000); return t && p ? { name: t, prompt: p, at: stamp(r.at) } : null; },
  topics: r => { const t = text(r.name, 100); return t ? { name: t, at: stamp(r.at) } : null; },
};
// Times from another device may be a little ahead of this one's clock, but not by more than a day.
const stamp = v => Number.isFinite(v) && v > 0 ? Math.min(v, Date.now() + 864e5) : Date.now();
export const SYNCED = Object.keys(CLEAN);
const okId = id => typeof id === 'string' && /^[\w.-]{1,60}$/.test(id) && id !== '__proto__';

export function memoryBackend() { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: k => void m.delete(k), keys: () => [...m.keys()] }; }
function browserBackend() {
  try {
    const s = globalThis.localStorage; s.setItem(PREFIX + 'test', '1'); s.removeItem(PREFIX + 'test');
    return { getItem: k => s.getItem(k), setItem: (k, v) => s.setItem(k, v), removeItem: k => s.removeItem(k), keys: () => Object.keys(s) };
  } catch { return null; }
}

export function createStore(given) {
  const real = given ?? browserBackend();
  let db = real ?? memoryBackend(), full = false;
  const watchers = new Set();
  const tell = name => { for (const f of watchers) f(name); };
  // Always read from storage, never from a copy, so two open tabs don't undo each other's changes.
  const read = (key, empty) => { try { const v = JSON.parse(db.getItem(key)); return v && typeof v === 'object' ? v : empty; } catch { return empty; } };
  const write = (key, v) => { try { db.setItem(key, JSON.stringify(v)); full = false; return true; } catch { full = true; return false; } };
  const rows = name => { const v = read(PREFIX + name, []); return Array.isArray(v) ? v.filter(r => r && okId(r.id)) : []; };
  const save = (name, list) => {
    const live = list.filter(r => !r.deleted), gone = list.filter(r => r.deleted), cap = LIMIT[name];
    // Past the limit the oldest go. In a synced collection they leave a marker too, so the account doesn't keep them for ever.
    if (CLEAN[name]) gone.push(...live.slice(0, -cap).map(r => ({ id: r.id, updated: after(r), deleted: true })));
    const ok = write(PREFIX + name, [...live.slice(-cap), ...gone.sort((a, b) => a.updated - b.updated).slice(-500)]); tell(name); return ok;
  };
  const after = r => Math.max(Date.now(), (r?.updated ?? 0) + 1);   // a change is always newer than what it replaces, whatever the clocks say
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36).padStart(2, '0')).join('');

  const api = {
    /** false when this browser won't save: things then last only until the page is closed. */
    get lasting() { return !!real; },
    get full() { return full; },
    onChange(f) { watchers.add(f); return () => watchers.delete(f); },

    list: name => rows(name).filter(r => !r.deleted),
    get: (name, id) => api.list(name).find(r => r.id === id) ?? null,
    /** Adds a record, or changes the one with the same id. Returns it, or null when it isn't usable or didn't fit. */
    put(name, rec) {
      const list = rows(name), id = okId(rec.id) ? rec.id : newId(), had = list.find(r => r.id === id), old = had?.deleted ? undefined : had;
      const merged = { ...old, ...rec, id }, body = CLEAN[name] ? CLEAN[name](merged) : merged;
      if (!body) return null;
      const next = { ...body, id, updated: after(had) };
      return save(name, old ? list.map(r => r.id === id ? next : r) : [...list.filter(r => r.id !== id), next]) ? next : null;
    },
    remove(name, id) {
      const list = rows(name); if (!list.some(r => r.id === id && !r.deleted)) return false;
      return save(name, CLEAN[name] ? list.map(r => r.id === id ? { id, updated: after(r), deleted: true } : r) : list.filter(r => r.id !== id));
    },
    clear(name) { return save(name, CLEAN[name] ? rows(name).map(r => r.deleted ? r : { id: r.id, updated: after(r), deleted: true }) : []); },

    setting: (id, fallback = '') => api.get('settings', id)?.value || fallback,
    set: (id, value) => api.put('settings', { id, value }),

    // ---------- AI keys: this browser only ----------
    key: service => { const v = read(KEYS, {})[service]; return typeof v === 'string' ? v : ''; },
    setKey(service, value) { const ok = write(KEYS, { ...read(KEYS, {}), [service]: String(value).trim() }); tell('keys'); return ok; },
    removeKey(service) { const k = read(KEYS, {}); delete k[service]; Object.keys(k).length ? write(KEYS, k) : db.removeItem(KEYS); tell('keys'); },

    /** Counts one use of something today, for the charts in Insights. Stays on this device. */
    count(what) { const id = new Date().toLocaleDateString('en-CA'); api.put('usage', { id, [what]: (api.get('usage', id)?.[what] ?? 0) + 1 }); },

    // ---------- the account: who is signed in, and what it already has. Never exported. ----------
    get account() { const a = read(ACCOUNT, null); return a && typeof a.refresh === 'string' && typeof a.user === 'string' ? a : null; },
    setAccount(a) { a ? write(ACCOUNT, a) : db.removeItem(ACCOUNT); tell('account'); },
    get synced() { const s = read(SYNC, {}); return { user: s.user ?? '', rev: s.rev ?? 0, sent: s.sent ?? {}, at: s.at ?? 0 }; },
    setSynced(s) { s ? write(SYNC, s) : db.removeItem(SYNC); },
    /** Everything that can sync, deletions included. */
    rows: name => CLEAN[name] ? rows(name) : [],
    /** Takes the synced things off this device only. No markers are left, so the account keeps its copy. */
    forgetSynced() { for (const n of SYNCED) db.removeItem(PREFIX + n); tell('wipe'); },

    // ---------- moving to another device ----------
    exportData() { return { app: 'jarvis', version: 1, made: new Date().toISOString(), data: Object.fromEntries(SYNCED.map(n => [n, rows(n)])) }; },
    /** Merges a setup file in. For each thing the newest change wins, and a deletion counts as a change. */
    importData(file) {
      if (file?.app !== 'jarvis' || !file.data || typeof file.data !== 'object') return { error: 'That is not a Jarvis setup file.' };
      if (file.version !== 1) return { error: 'That file is from a newer Jarvis. Reload this page, then try again.' };
      let changed = 0, skipped = 0, failed = false;
      for (const name of SYNCED) {
        if (!Array.isArray(file.data[name])) continue;
        const mine = new Map(rows(name).map(r => [r.id, r])); let n = 0;
        for (const r of file.data[name].slice(0, 2000)) {
          if (!r || !okId(r.id) || !Number.isFinite(r.updated)) { skipped++; continue; }
          const updated = stamp(r.updated), body = r.deleted === true ? { deleted: true } : CLEAN[name](r);
          if (!body) { skipped++; continue; }
          if ((mine.get(r.id)?.updated ?? 0) >= updated) continue;
          mine.set(r.id, { ...body, id: r.id, updated }); n++;
        }
        if (n && !save(name, [...mine.values()].sort((a, b) => (a.at ?? a.updated) - (b.at ?? b.updated)))) failed = true;
        changed += n;
      }
      return failed ? { error: 'This browser ran out of space, so not everything was copied.' } : { changed, skipped };
    },
    /** Deletes everything Jarvis saved in this browser, keys included. */
    wipe() { for (const k of db.keys()) if (k.startsWith(PREFIX)) db.removeItem(k); tell('wipe'); },
  };
  return api;
}
