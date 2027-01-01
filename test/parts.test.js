import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, inline } from '../site/js/markdown.js';
import { command, systemPrompt, recent } from '../site/js/chat.js';
import { choose, gradeDrill, gradeInterview, writeQuestions, streak, overall, DRILLS, ABOUT_YOU } from '../site/js/coach.js';
import { createStore, memoryBackend } from '../site/js/store.js';
import { answerTo } from '../tools/fake-ai.mjs';
const S = () => createStore(memoryBackend()), ask = async o => ({ text: answerTo(o.system ?? '', o.messages[0].content) });

test('markdown: only web links become links, and HTML stays text', () => {
  const links = JSON.stringify(parse('[a](javascript:alert(1)) [b](data:text/html,x) ![c](https://evil.example/x.png) [d](https://ok.example/a) <img src=x onerror=1>')); assert.ok(!/javascript:|data:text|evil/.test(links)); assert.ok(links.includes('"href":"https://ok.example/a"')); assert.ok(links.includes('<img src=x onerror=1>'));
  assert.deepEqual(parse('# T\n\n- a\n- **b**\n\n1. x\n2. y\n\n```js\n1 < 2\n```').map(n => n.tag), ['h3', 'ul', 'ol', 'pre']); assert.deepEqual(parse('|a|b|\n|--|--|\n|1|2|')[0].kids.length, 2); assert.deepEqual(inline('2 * 3 * 4 and snake_case'), ['2 * 3 * 4 and snake_case']);
});
test('chat commands work without AI', () => {
  const s = S(); assert.match(command(s, 'Jarvis, remember that my exam is in June.'), /I'll remember: my exam is in June/); assert.equal(s.list('facts')[0].text, 'my exam is in June'); assert.match(command(s, 'what do you remember?'), /exam/);
  assert.match(command(s, 'Remind me to call the bank'), /can't send reminders/); assert.match(command(s, 'add milk to my to-do list'), /milk/); assert.match(command(s, "what's on my list?"), /call the bank\n- milk/); assert.match(command(s, 'forget about my exam'), /Forgotten/); assert.equal(s.list('facts').length, 0);
  assert.match(command(s, 'remember my key is sk-' + 'a1'.repeat(15)), /did not send or save/); assert.equal(s.list('facts').length, 0);
  for (const t of ['Do you remember the moon landing?', 'remember when we met?', 'What should I add to my CV?', 'How do I forget my ex?']) assert.equal(command(s, t), null, t);
});
test('the model is told the person\'s details and nothing else', () => {
  const s = S(); assert.ok(!/About the person/.test(systemPrompt(s))); s.set('name', 'Ada'); s.set('country', 'KE'); s.set('field', 'Nursing'); s.set('work', 'onsite'); s.setKey('groq', 'secret'); s.put('facts', { text: 'likes tea' }); const p = systemPrompt(s);
  for (const x of ['Ada', 'Kenya', 'Nursing', 'on-site', 'likes tea']) assert.ok(p.includes(x), x); assert.ok(!p.includes('secret'));
  const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(3000) })), r = recent(long); assert.equal(r[0].role, 'user'); assert.ok(r.reduce((a, m) => a + m.content.length, 0) <= 12000);
});
test('grades are checked before they are used', async () => {
  const d = await gradeDrill(ask, 'P', 'my answer'); assert.equal(d.overall, 6.1); assert.equal(d.tips.length, 2); const i = await gradeInterview(ask, ABOUT_YOU[0], 'Nursing', 'x'); assert.equal(i.overall, 7); assert.ok(i.model && i.tip);
  let n = 0; await assert.rejects(gradeDrill(async () => { n++; return { text: '{"scores":{"point":"high"}}' }; }, 'P', 'x'), { kind: 'unreadable' }); assert.equal(n, 2);
  const wild = await gradeDrill(async () => ({ text: JSON.stringify({ scores: { point: 99, reason: -3, example: 5, close: 5, clarity: 5, concision: 5, confidence: 5 }, tips: ['t'] }) }), 'P', 'x'); assert.equal(wild.scores.point, 10); assert.equal(wild.scores.reason, 1); assert.equal(overall({ a: 1, b: 2 }), 1.5);
});
test('questions suit any job', async () => {
  const q = await writeQuestions(ask, 'Plumbing', 'Ghana'); assert.equal(q.length, 5); assert.ok(q.every(x => x.field === 'Plumbing' && x.kind === 'job' && x.points.length));
  const all = [...DRILLS, ...ABOUT_YOU.map(x => x.prompt)].join(' '); assert.ok(!/\b(AI|data|pipeline|chatbot|model|SQL|engineer\w*)\b/.test(all)); assert.ok(choose(ABOUT_YOU, ABOUT_YOU.slice(0, 5).map(x => ({ ...x, overall: 9 })), () => 0).id === 'y6');
});
test('streaks count days in a row', () => { const d = n => new Date(2027, 0, 10 - n, 12).getTime(), now = new Date(2027, 0, 10, 20); assert.equal(streak([d(0), d(1), d(1), d(3)], now), 2); assert.equal(streak([d(1), d(2)], now), 2); assert.equal(streak([d(2)], now), 0); assert.equal(streak([], now), 0); });
