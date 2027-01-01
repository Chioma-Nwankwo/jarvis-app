// Optional accounts. Talks to the account service (Supabase) directly, with no library. Signing in keeps the synced collections
// of store.js the same on every device. AI keys, chats, council answers and documents never leave this device.
import { PLACES, SYNC_KEY } from './places.js';
import { SYNCED } from './store.js';
export class SyncError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
const OFF = 'The account service can\'t be reached right now. Everything still works on this device, and Jarvis will try again.';
const WHY = {
  invalid_credentials: 'That email and password don\'t match an account.', user_already_exists: 'There is already an account with that email. Sign in instead.', email_exists: 'There is already an account with that email. Sign in instead.',
  weak_password: 'That password is too easy to guess. Use a longer one.', email_address_invalid: 'That email address doesn\'t look right.', validation_failed: 'That email address doesn\'t look right.', email_not_confirmed: 'This account\'s email is not confirmed yet. Open the link in the email you got, then sign in.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.', over_email_send_rate_limit: 'New accounts are paused for now because too many people signed up at once. Try again in an hour.', email_address_not_authorized: 'New accounts are not open yet. Everything still works on this device.', signup_disabled: 'New accounts are closed for now.', email_provider_disabled: 'New accounts are closed for now.', same_password: 'That is already your password.',
};
export function createSync(store, { fetch: f = (...a) => globalThis.fetch(...a), wait = 4000 } = {}) {
  let busy = null, timer = null, state = { now: 'idle', note: '' }, pulling = false; const watchers = new Set();
  const tell = (now, note = '') => { state = { now, note }; for (const w of watchers) w(state); };
  async function call(path, { method = 'POST', body, token } = {}) {
    let r, j; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20_000);
    try { r = await f(PLACES.sync + path, { method, headers: { apikey: SYNC_KEY, ...(token && { Authorization: `Bearer ${token}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) }, ...(body !== undefined && { body: JSON.stringify(body) }), signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); j = await r.json().catch(() => null); }
    catch { throw new SyncError('offline', globalThis.navigator?.onLine === false ? 'You are offline. Your changes are saved here and will sync later.' : OFF); } finally { clearTimeout(t); }
    if (r.ok) return j;
    const code = j?.error_code ?? j?.code; if (WHY[code]) throw new SyncError(code, WHY[code]);
    if (code === '54000') throw new SyncError('full', 'Your account is full. Delete some old answers or jobs, then sync again.');
    throw new SyncError(r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'busy' : r.status >= 500 ? 'offline' : 'other', r.status === 429 ? WHY.over_request_rate_limit : r.status >= 500 ? OFF : `The account service said no (error ${r.status}). Try again later.`);
  }
  const keep = s => { if (!s?.access_token || !s.user?.id) return false; store.setAccount({ user: s.user.id, email: s.user.email ?? '', access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in ?? 3600) * 1000 }); return true; };
  async function token() {
    const a = store.account; if (!a) throw new SyncError('out', 'You are signed out.');
    if (a.until > Date.now() + 60_000) return a.access;
    try { keep(await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: a.refresh } })); return store.account.access; }
    catch (e) { if (e.kind === 'offline' || e.kind === 'busy' || e.kind === 'over_request_rate_limit') throw e; store.setAccount(null); throw new SyncError('out', 'You have been signed out. Sign in again to keep syncing. Nothing on this device was lost.'); }
  }
  async function pull(t) {
    for (;;) {
      const s = store.synced, got = await call(`/rest/v1/records?select=coll,id,updated,deleted,body,rev&rev=gt.${s.rev}&order=rev&limit=500`, { method: 'GET', token: t }); if (!Array.isArray(got)) throw new SyncError('offline', OFF); if (!got.length) return;
      const data = {}; for (const r of got) (data[r.coll] ??= []).push({ ...(r.deleted ? {} : r.body), id: r.id, updated: r.updated, ...(r.deleted && { deleted: true }) });
      const done = store.importData({ app: 'jarvis', version: 1, data }); if (done.error) throw new SyncError('full', done.error);
      for (const n of Object.keys(data)) { const mine = new Map(store.rows(n).map(r => [r.id, r.updated])); for (const r of data[n]) if (mine.get(r.id) === r.updated) s.sent[n + '/' + r.id] = r.updated; }
      store.setSynced({ ...s, rev: got.at(-1).rev }); if (got.length < 500) return;
    }
  }
  async function push(t) {
    const s = store.synced, due = SYNCED.flatMap(n => store.rows(n).filter(r => s.sent[n + '/' + r.id] !== r.updated).map(({ id, updated, deleted, ...body }) => ({ coll: n, id, updated, deleted: deleted === true, body: deleted ? null : body })));
    for (let i = 0; i < due.length; i += 200) { const part = due.slice(i, i + 200); await call('/rest/v1/rpc/push', { body: { rows: part }, token: t }); for (const r of part) s.sent[r.coll + '/' + r.id] = r.updated; store.setSynced(s); }
    // Forget the marks of things that are no longer here, so the list can't grow for ever.
    const here = new Set(SYNCED.flatMap(n => store.rows(n).map(r => n + '/' + r.id))); store.setSynced({ ...store.synced, sent: Object.fromEntries(Object.entries(s.sent).filter(([k]) => here.has(k))), at: Date.now() });
  }
  const once = async () => {
    const a = store.account; if (!a) return; tell('busy');
    try { if (store.synced.user !== a.user) store.setSynced({ user: a.user, rev: 0, sent: {}, at: 0 }); const t = await token(); pulling = true; try { await pull(t); } finally { pulling = false; } await push(t); tell('ok'); }
    catch (e) { tell(e.kind === 'out' ? 'out' : 'bad', e instanceof SyncError ? e.message : 'Syncing did not work. Nothing on this device was lost.'); }
  };
  const api = {
    get state() { return state; }, onState(w) { watchers.add(w); return () => watchers.delete(w); },
    /** Brings both sides up to date: first what is new there, then what is new here. One at a time, even with two tabs open. */
    now() { clearTimeout(timer); timer = null; return busy ??= (globalThis.navigator?.locks ? navigator.locks.request('jarvis-sync', once) : once()).finally(() => { busy = null; }); },
    soon() { if (!store.account || pulling) return; clearTimeout(timer); timer = setTimeout(() => api.now(), wait); },
    /** True when this device holds things that belong to a different account than the one signed in. */
    get mixed() { const a = store.account, was = store.synced.user; return !!a && !!was && was !== a.user; },
    async signUp(email, password) { const s = await call('/auth/v1/signup', { body: { email, password } }); if (!keep(s)) throw new SyncError('confirm', 'Almost done. Open the link in the email you were sent, then sign in here.'); },
    async signIn(email, password) { if (!keep(await call('/auth/v1/token?grant_type=password', { body: { email, password } }))) throw new SyncError('offline', OFF); },
    async signOut() { const a = store.account; store.setAccount(null); tell('idle'); if (a) await call('/auth/v1/logout?scope=local', { token: a.access }).catch(() => {}); },
    async newPassword(password) { await call('/auth/v1/user', { method: 'PUT', body: { password }, token: await token() }); },
    async remove() { await call('/rest/v1/rpc/delete_account', { body: {}, token: await token() }); store.setAccount(null); store.setSynced(null); tell('idle'); },
  };
  store.onChange(n => { if (SYNCED.includes(n)) api.soon(); });
  return api;
}
