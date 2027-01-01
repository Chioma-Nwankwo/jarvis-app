import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryBackend, SYNCED } from '../site/js/store.js';
const fresh = () => { const b = memoryBackend(); return { b, s: createStore(b) }; };
const drill = { at: 1e12, prompt: 'P', transcript: 'T', scores: { point: 5, reason: 5, example: 5, close: 5, clarity: 5, concision: 5, confidence: 5 }, overall: 5, tips: ['a', 'b'] };

test('the setup file holds the setup, and never a key, chat or council answer', () => {
  const { s } = fresh(); s.set('name', 'Ada'); s.set('country', 'GH'); s.setKey('openrouter', 'secret-key-value'); s.put('facts', { text: 'likes tea' }); s.put('chat', { role: 'user', content: 'private chat' }); s.put('councils', { question: 'private question' }); s.put('drills', drill);
  const file = JSON.stringify(s.exportData());
  for (const no of ['secret-key-value', 'private chat', 'private question']) assert.ok(!file.includes(no), no);
  const other = fresh().s, r = other.importData(JSON.parse(file));
  assert.equal(r.error, undefined); assert.equal(other.setting('name'), 'Ada'); assert.equal(other.list('facts')[0].text, 'likes tea'); assert.equal(other.list('drills').length, 1); assert.equal(other.key('openrouter'), '');
});
test('the newest change wins, and deletions travel without the deleted text', () => {
  const a = fresh().s, b = fresh().s, f = a.put('facts', { text: 'secret plan' }); b.importData(a.exportData()); assert.equal(b.list('facts').length, 1);
  const old = a.exportData(); a.remove('facts', f.id); assert.ok(!JSON.stringify(a.exportData()).includes('secret plan'));
  b.importData(a.exportData()); assert.equal(b.list('facts').length, 0);
  b.importData(old); assert.equal(b.list('facts').length, 0, 'an old file must not bring it back');
  a.set('name', 'Old'); const first = a.exportData(); a.set('name', 'New'); a.importData(first); assert.equal(a.setting('name'), 'New');
});
test('a bad or hostile file changes nothing it should not', () => {
  const { s } = fresh(); for (const x of [null, [], {}, { app: 'other' }, { app: 'jarvis', version: 9, data: {} }]) assert.ok(s.importData(x).error);
  const at = Date.now();
  const r = s.importData({ app: 'jarvis', version: 1, data: { keys: { groq: 'stolen' }, chat: [{ id: 'c', updated: at, content: 'x' }], facts: [{ id: '__proto__', updated: at, text: 'x' }, { id: 'ok1', updated: at, text: 'x'.repeat(9000), extra: 1 }, { id: 'ok2', updated: at, text: 5 }, null],
    settings: [{ id: 'evil', updated: at, value: 1 }, { id: 'country', updated: at, value: '<b>' }, { id: 'name', updated: at + 1e12, value: 'Future' }], drills: [{ ...drill, id: 'd', updated: at, scores: { point: 99 } }] } });
  assert.equal(r.error, undefined); assert.equal(s.key('groq'), ''); assert.equal(s.list('chat').length, 0); assert.equal(s.list('drills').length, 0); assert.equal(s.setting('country'), ''); assert.equal(s.setting('evil'), '');
  assert.deepEqual(s.list('facts').map(f => [f.id, f.text.length, f.extra]), [['ok1', 500, undefined]]);
  s.set('name', 'Mine'); assert.equal(s.setting('name'), 'Mine', 'a date in the future must not lock a setting');
});
test('limits, damaged storage, full storage and wiping', () => {
  const { s, b } = fresh(); for (let i = 0; i < 60; i++) s.put('chat', { role: 'user', content: String(i) }); assert.equal(s.list('chat').length, 40); assert.equal(s.list('chat').at(-1).content, '59');
  b.setItem('jarvis.app.facts', '{broken'); assert.deepEqual(s.list('facts'), []); assert.ok(s.put('facts', { text: 'works again' }));
  const tight = createStore({ ...memoryBackend(), setItem() { throw Error('full'); } }); assert.equal(tight.put('facts', { text: 'x' }), null); assert.equal(tight.full, true);
  s.setKey('groq', 'k'); b.setItem('someone-else', 'keep'); s.wipe(); assert.deepEqual(b.keys(), ['someone-else']);
});
test('removing a key really removes it, and watchers hear about changes', () => {
  const { s, b } = fresh(), heard = []; s.onChange(n => heard.push(n)); s.setKey('groq', ' abc '); assert.equal(s.key('groq'), 'abc'); s.removeKey('groq'); assert.equal(s.key('groq'), ''); assert.ok(!b.keys().some(k => /keys/.test(k))); s.put('todos', { text: 'x' }); assert.deepEqual(heard, ['keys', 'keys', 'todos']); assert.ok(!SYNCED.includes('keys'));
});
