import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';
import { seen } from '../tools/fake-ai.mjs';
import { SERVICES, ask, askMine, listModels, explain, blocked, ready, lineUp, activeService, saveModels, isFree, looksLikeKey, readJson, modelName } from '../site/js/ai.js';
import { createStore, memoryBackend } from '../site/js/store.js';
import { COUNTRIES, PAID_GEMINI_ONLY } from '../site/js/countries.js';
let site; const real = {};
before(async () => { site = await serve({ fake: true, pace: 0 }); for (const k in SERVICES) { real[k] = SERVICES[k].base; SERVICES[k].base = `${site.url}/fake/${k}`; } });
after(() => site.close());
const store = (service = 'openrouter', country = 'GH') => { const s = createStore(memoryBackend()); s.set('country', country); s.setKey(service, 'test-key'); return s; };
const hi = [{ role: 'user', content: 'Hello' }];

test('every service answers, hides its thinking, and gets the key in a header only', async () => {
  for (const service of ['openrouter', 'groq', 'gemini']) {
    const list = await listModels(service, 'test-key'), got = []; seen.length = 0;
    const r = await ask({ service, model: list[0].id, key: 'test-key', system: 'S', messages: hi, onText: t => got.push(t) });
    assert.match(r.text, /^Here is a \*\*real-looking\*\* answer to "Hello"/); assert.ok(got.length > 2); assert.ok(got.every(t => !t.includes('hidden')));
    assert.equal(seen[0].key, 'test-key'); assert.ok(!seen[0].path.includes('test-key')); assert.ok(!JSON.stringify(seen[0].body).includes('test-key'));
  }
});
test('only free models are listed or used', async () => {
  assert.deepEqual((await listModels('openrouter', 'test-key')).map(m => m.id), ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free']);
  assert.ok(!(await listModels('gemini', 'test-key')).some(m => /pro/.test(m.id))); assert.ok(!(await listModels('groq', 'test-key')).some(m => /whisper/.test(m.id)));
  await assert.rejects(ask({ service: 'openrouter', model: 'paid/model', key: 'test-key', messages: hi }), { kind: 'model' }); assert.ok(!isFree('a/b:freedom'));
  seen.length = 0; await ask({ service: 'openrouter', model: 'openrouter/free', key: 'test-key', messages: hi }); assert.deepEqual(seen[0].body.provider, { max_price: { prompt: 0, completion: 0 } });
});
test('a wrong key is refused in plain words that never repeat the key', async () => {
  for (const service of ['openrouter', 'groq', 'gemini']) await assert.rejects(listModels(service, 'my-wrong-key'), e => e.kind === 'key' && !e.message.includes('my-wrong-key'));
  for (const st of [400, 401, 402, 403, 404, 413, 429, 500, 503]) assert.ok(!explain('groq', st, 'quoting abc-key').message.includes('abc-key'));
});
test('a busy model is replaced, a used-up day is not retried', async () => {
  const s = store(), r = await askMine(s, { messages: [{ role: 'user', content: 'BUSY please' }] }); assert.equal(r.instead, true); assert.notEqual(r.model, 'z-ai/glm-5.3:free');
  seen.length = 0; await assert.rejects(askMine(s, { messages: [{ role: 'user', content: 'DAILY' }] }), { kind: 'quota' }); assert.equal(seen.length, 1);
  await assert.rejects(askMine(s, { messages: [{ role: 'user', content: 'EMPTY' }] }), { kind: 'empty' });
  await assert.rejects(askMine(s, { messages: [{ role: 'user', content: 'BROKEN' }], onText() {} }), { kind: 'offline' });
  await assert.rejects(askMine(createStore(memoryBackend()), { messages: hi }), { kind: 'nokey' });
});
test('stopping works before and during an answer', async () => {
  const c = new AbortController(); c.abort(); await assert.rejects(ask({ service: 'groq', model: 'openai/gpt-oss-120b', key: 'test-key', messages: hi, signal: c.signal }), { kind: 'stopped' });
  const d = new AbortController(), p = ask({ service: 'groq', model: 'openai/gpt-oss-120b', key: 'test-key', messages: [{ role: 'user', content: 'SLOW' }], signal: d.signal }); setTimeout(() => d.abort(), 50); await assert.rejects(p, { kind: 'stopped' });
});
test('Gemini is off in the EEA, Switzerland and the UK, and until a country is chosen', () => {
  for (const c of ['DE', 'FR', 'IE', 'NO', 'IS', 'LI', 'CH', 'GB']) assert.ok(blocked('gemini', c), c);
  for (const c of ['NG', 'US', 'IN', 'GH', 'CA']) assert.equal(blocked('gemini', c), ''); assert.ok(blocked('gemini', '')); assert.equal(blocked('groq', 'DE'), '');
  const s = store('gemini', 'US'); s.set('service', 'gemini'); assert.equal(activeService(s), 'gemini'); s.set('country', 'FR'); assert.deepEqual(ready(s), []); assert.equal(activeService(s), ''); assert.equal(lineUp(s).length, 0);
  assert.equal(PAID_GEMINI_ONLY.size, 39); assert.ok([...PAID_GEMINI_ONLY].every(c => COUNTRIES.some(x => x.code === c))); assert.equal(new Set(COUNTRIES.map(c => c.code)).size, COUNTRIES.length);
});
test('the council line-up uses what the person has, from different makers first', () => {
  const s = store(); saveModels(s, 'openrouter', [{ id: 'a/one:free' }, { id: 'a/two:free' }, { id: 'b/one:free' }, { id: 'openrouter/free' }]); assert.deepEqual(lineUp(s).map(m => m.id), ['openrouter:a/one:free', 'openrouter:b/one:free', 'openrouter:a/two:free']);
  saveModels(s, 'openrouter', [{ id: 'a/one:free' }]); assert.equal(lineUp(s).length, 1); s.setKey('groq', 'test-key'); assert.ok(lineUp(s).length > 1);
});
test('small helpers', () => {
  assert.deepEqual(readJson('Sure! ```json\n{"a":1}\n```'), { a: 1 }); assert.equal(readJson('no'), null);
  for (const k of ['sk-' + 'or-v1-' + 'a'.repeat(30), 'gsk' + '_' + 'a'.repeat(30), 'AI' + 'za' + 'a'.repeat(35)]) assert.ok(looksLikeKey('here: ' + k)); assert.ok(!looksLikeKey('what is a risk-based approach to task-management?'));
  assert.ok(Object.values(real).every(u => u.startsWith('https://')));
});

test('model names read like names', () => { for (const [id, name] of [['google/gemma-4-31b-it:free', 'Gemma 4 31B'], ['nvidia/nemotron-3-ultra-550b-a55b:free', 'Nemotron 3 Ultra 550B'], ['openai/gpt-oss-120b', 'GPT OSS 120B'], ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash Lite']]) assert.equal(modelName(id), name); });
