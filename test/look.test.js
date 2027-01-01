// The command center and Dashboard: numbers, shapes and jumping to a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryBackend, SPEAKING } from '../site/js/store.js';
import { numbers, greeting } from '../site/js/today.js';
import { teamForms, teamPlan, TEAM } from '../site/js/cloud.js';
import { jump } from '../site/js/jump.js';
const now = new Date(2026, 11, 16, 12).getTime(), drill = (days, overall) => ({ at: now - days * 864e5, prompt: 'p', transcript: 't', scores: Object.fromEntries(SPEAKING.map(k => [k, 5])), overall, tips: [] });

test('the numbers come only from saved answers', () => {
  const s = createStore(memoryBackend()), none = numbers(s, now); assert.deepEqual([none.streak, none.week, none.speaking, none.interviews], [0, 0, null, null]);
  for (const [d, o] of [[0, 6], [1, 7], [2, 8], [9, 1]]) s.put('drills', drill(d, o));
  const n = numbers(s, now); assert.equal(n.streak, 3); assert.equal(n.weekDrills, 3); assert.equal(n.speaking, 7); assert.deepEqual(n.perDay, [0, 0, 0, 0, 1, 1, 1]);   // 16 December 2026 is a Wednesday; weeks start on Monday
});
test('the greeting follows the clock and the saved name', () => { const s = createStore(memoryBackend()); assert.equal(greeting(s, new Date(2027, 0, 1, 9)), 'Good morning'); s.set('name', 'Ada'); assert.equal(greeting(s, new Date(2027, 0, 1, 20)), 'Good evening, Ada'); });
test('each council model gets its own shape, and the busy one stands out', () => {
  const f = teamForms(['z-ai', 'google', 'nvidia']); assert.equal(new Set(f).size, 3);
  const p = teamPlan([{ model: 'B', status: 'failed' }, { model: 'A', status: 'running' }], [{ name: 'A', form: 0 }, { name: 'B', form: 1 }, { name: 'C', form: 2 }]); assert.equal(p.form, TEAM); assert.deepEqual(p.heads.map(x => x.on), [1, -.5, 0]);
});
test('a section name jumps there, and a question does not', () => { assert.equal(jump('Open the council.'), 'council'); assert.equal(jump('control room'), 'control'); assert.equal(jump('show the map'), 'map'); assert.equal(jump('what is a council?'), null); });
