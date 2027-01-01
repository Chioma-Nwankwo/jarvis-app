// Accounts: two devices stay the same, two people stay apart, and private things never leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createStore, memoryBackend, SYNCED } from '../site/js/store.js';
import { createSync } from '../site/js/sync.js';
import { fakeWorld } from '../tools/fake-world.mjs';
const device = world => { const s = createStore(memoryBackend()); return { s, y: createSync(s, { fetch: world, wait: 1e6 }) }; }, pass = 'correct horse battery';
async function pair() { const w = fakeWorld(), a = device(w), b = device(w); await a.y.signUp('a@example.test', pass); await a.y.now(); await b.y.signIn('a@example.test', pass); await b.y.now(); return { w, a, b }; }

test('what one device adds, changes or deletes reaches the other', async () => {
  const { w, a, b } = await pair(); a.s.set('name', 'Ada'); const f = a.s.put('facts', { text: 'likes tea' }); await a.y.now(); await b.y.now(); assert.equal(b.s.setting('name'), 'Ada'); assert.equal(b.s.list('facts')[0].text, 'likes tea');
  b.s.remove('facts', f.id); b.s.put('todos', { text: 'call Sam' }); await b.y.now(); await a.y.now(); assert.equal(a.s.list('facts').length, 0); assert.equal(a.s.list('todos')[0].text, 'call Sam'); assert.ok(!JSON.stringify([...w.records.values()]).includes('likes tea'), 'deleted words stayed in the account');
  const n = w.seen.length; await a.y.now(); await a.y.now(); assert.ok(!w.seen.slice(n).some(x => /push/.test(x.url)), 'sent things again that had not changed'); assert.equal(a.y.state.now, 'ok');
});
test('the newest change wins when both changed the same thing', async () => { const { a, b } = await pair(); a.s.set('field', 'Nursing'); await a.y.now(); await b.y.now(); a.s.set('field', 'Older'); await new Promise(r => setTimeout(r, 5)); b.s.set('field', 'Newer'); await b.y.now(); await a.y.now(); await b.y.now(); assert.equal(a.s.setting('field'), 'Newer'); assert.equal(b.s.setting('field'), 'Newer'); });
test('keys, chats, council answers, documents and the session are never sent or put in the setup file', async () => {
  const { w, a } = await pair(); a.s.setKey('openrouter', 'very-secret-key'); a.s.put('chat', { role: 'user', content: 'private chat' }); a.s.put('councils', { question: 'private question' }); a.s.put('documents', { name: 'x', text: 'private paper' }); a.s.count('chat'); a.s.set('name', 'Ada'); await a.y.now();
  const sent = JSON.stringify(w.seen.map(x => [x.url, x.body])); for (const x of ['very-secret-key', 'private chat', 'private question', 'private paper', 'usage']) assert.ok(!sent.includes(x), x);
  const file = JSON.stringify(a.s.exportData()); for (const x of [a.s.account.access, a.s.account.refresh, 'a@example.test', 'very-secret-key', 'private paper']) assert.ok(!file.includes(x)); assert.ok(!w.seen.some(x => x.url.includes(pass) || x.url.includes('a@example')), 'sign-in details in an address');
});
test('two people are kept apart, on the same device too', async () => {
  const { w, a } = await pair(); a.s.put('facts', { text: 'a secret of A' }); await a.y.now(); await a.y.signOut(); assert.equal(a.s.account, null); await a.y.signUp('b@example.test', pass); assert.equal(a.y.mixed, true); a.s.forgetSynced(); a.s.setSynced(null); await a.y.now(); assert.equal(a.s.list('facts').length, 0);
  const c = device(w); await c.y.signIn('b@example.test', pass); await c.y.now(); assert.equal(c.s.list('facts').length, 0); await a.y.signOut(); a.s.forgetSynced(); a.s.setSynced(null); await a.y.signIn('a@example.test', pass); await a.y.now(); assert.equal(a.s.list('facts')[0].text, 'a secret of A');
});
test('without internet everything still saves, and syncs later', async () => { const { w, a, b } = await pair(); w.down = true; a.s.put('facts', { text: 'made offline' }); await a.y.now(); assert.equal(a.y.state.now, 'bad'); assert.ok(a.s.account, 'signed out by a bad connection'); w.down = false; await a.y.now(); await b.y.now(); assert.equal(b.s.list('facts')[0].text, 'made offline'); });
test('an old sign-in is renewed, and a dead one signs out without losing anything', async () => { const { a } = await pair(); const old = a.s.account; a.s.setAccount({ ...old, until: 0 }); await a.y.now(); assert.equal(a.y.state.now, 'ok'); assert.notEqual(a.s.account.access, old.access); a.s.put('facts', { text: 'keep me' }); a.s.setAccount({ ...a.s.account, until: 0, refresh: 'gone' }); await a.y.now(); assert.equal(a.y.state.now, 'out'); assert.equal(a.s.account, null); assert.equal(a.s.list('facts').length, 1); });
test('wrong details are explained, and an account can be deleted', async () => { const { w, a, b } = await pair(); await assert.rejects(device(w).y.signIn('a@example.test', 'nope'), /don't match/); await assert.rejects(device(w).y.signUp('a@example.test', pass), /already an account/); a.s.put('facts', { text: 'x' }); await a.y.now(); await a.y.remove(); assert.equal(w.records.size, 0); assert.equal(a.s.list('facts').length, 1); await assert.rejects(b.y.signIn('a@example.test', pass), /don't match/); });
test('the database accepts exactly the collections that sync', () => { const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'); assert.deepEqual([...sql.match(/coll in \(([^)]+)\)/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]).sort(), [...SYNCED].sort()); assert.match(sql, /enable row level security/); });
