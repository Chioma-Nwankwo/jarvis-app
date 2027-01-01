import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCouncil, parseReview, parseDecisions } from '../site/js/council.js';
import { answerTo } from '../tools/fake-ai.mjs';
const model = (id, log, over = {}) => ({ id, name: id.toUpperCase(), async ask(p) { const role = /Check it strictly/.test(p) ? 'review' : /Two models disagree/.test(p) ? 'judge' : /Turn the draft/.test(p) ? 'format' : 'draft'; log.push([role, id]); const r = over[role] ?? answerTo('', p); if (r instanceof Error) throw r; return { text: r }; } });
const run = (models, q = 'Why?') => runCouncil({ question: q, models });
const review = c => JSON.stringify({ claims: c }), ok = { claim: 'c', verdict: 'verified', basis: 'reasoning' };

test('draft, check, settle and final answer come from different models', async () => {
  const log = [], r = await run(['a', 'b', 'c'].map(x => model(x, log)));
  assert.deepEqual(log, [['draft', 'a'], ['review', 'b'], ['judge', 'c'], ['format', 'b']]); assert.match(r.answer, /sky looks blue/); assert.equal(r.status, 'Partly checked'); assert.match(r.how, /2 of 3/); assert.deepEqual(r.open, ['It opened in 1990']);
});
test('agreement needs only two requests; nobody can award "Checked" but the count', async () => {
  const log = [], r = await run([model('a', log), model('b', log, { review: review([ok]) })]); assert.equal(log.length, 2); assert.equal(r.status, 'Checked');
  const bluff = await run([model('a', []), model('b', [], { review: review([{ ...ok, basis: 'none' }]) })]); assert.equal(bluff.status, 'Not confirmed');
});
test('a model that fails is replaced and not asked again', async () => {
  const log = [], r = await run([model('a', log, { draft: Error('busy') }), model('b', log), model('c', log)]); assert.equal(log.filter(x => x[1] === 'a').length, 1); assert.equal(r.steps[0].status, 'failed'); assert.equal(r.steps[0].why, 'busy'); assert.match(r.notes.join(), /No third model/);
});
test('it says so when nobody checked, when nobody answered, and when there is one model', async () => {
  const r = await run([model('a', []), model('b', [], { review: 'not json' })]); assert.equal(r.status, 'Not confirmed'); assert.match(r.how, /Nobody checked/); assert.match(r.notes.join(), /one model's answer/);
  assert.match((await run([model('a', [], { draft: Error('x.') }), model('b', [], { draft: Error('y.') })])).error, /None of your models/); assert.match((await run([model('a', [])])).error, /at least two/); assert.ok((await run([model('a', []), model('b', [])], ' ')).error);
});
test('if the rewrite fails, the corrections are still shown', async () => {
  const bad = { format: Error('busy') }, r = await run(['a', 'b', 'c'].map(x => model(x, [], bad))); assert.match(r.answer, /Corrections:[\s\S]*sky looks blue/);
});
test('stopping ends it, and odd replies are ignored', async () => {
  const c = new AbortController(), m = { id: 'a', name: 'A', ask: async () => { c.abort(); return { text: 'x' }; } }; assert.deepEqual(await runCouncil({ question: 'q', models: [m, m], signal: c.signal }), { stopped: true });
  assert.equal(parseReview('{"claims":[{"claim":5}]}'), null); assert.equal(parseDecisions('{"decisions":[{"n":9,"side":"draft"}]}', 2), null);
});
