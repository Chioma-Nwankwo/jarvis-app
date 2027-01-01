// The only file that saves anything. Every panel goes through it, so Stage 2 can sync by watching onChange and the
// `updated` stamps, without touching a panel.
// Synced collections hold records {id, updated, ...}. A deleted record leaves {id, updated, deleted} behind, with none of its
// text, so that a deletion can reach another device. Local collections (chat, past councils, saved questions, model lists) stay on this device.
// AI keys are kept apart: they are not a collection, so exporting, importing and syncing cannot reach them.
const PREFIX = 'jarvis.app.', KEYS = PREFIX + 'keys';
const LIMIT = { settings: 50, facts: 500, todos: 500, drills: 300, interviews: 300, chat: 40, councils: 10, questions: 60, models: 3 };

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
  readAloud: v => v === true, setup: v => v === true, tour: v => v === true,
};
// What each synced collection may hold. An imported file goes through these, so nothing unexpected gets in.
const CLEAN = {
  settings: r => Object.hasOwn(SETTINGS, r.id) ? { value: SETTINGS[r.id](r.value) } : null,
  facts: r => { const t = text(r.text, 500); return t ? { text: t, at: stamp(r.at) } : null; },
  todos: r => { const t = text(r.text, 500); return t ? { text: t, at: stamp(r.at), done: r.done === true } : null; },
  drills: r => { const s = scores(r.scores, SPEAKING); return s && num(r.overall, 1, 10) ? { at: stamp(r.at), prompt: text(r.prompt, 400), transcript: long(r.transcript, 8000), scores: s, overall: r.overall, tips: texts(r.tips, 2, 400) } : null; },
  interviews: r => { const s = scores(r.scores, INTERVIEW); return s && num(r.overall, 1, 10) ? { at: stamp(r.at), field: text(r.field, 80), topic: text(r.topic, 80), kind: r.kind === 'job' ? 'job' : 'you', prompt: text(r.prompt, 600), transcript: long(r.transcript, 8000), scores: s, overall: r.overall, missed: texts(r.missed, 3, 200), tip: text(r.tip, 400), model: long(r.model, 2000) } : null; },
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
    const ok = write(PREFIX + name, [...live.slice(-cap), ...gone.slice(-500)]); tell(name); return ok;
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
