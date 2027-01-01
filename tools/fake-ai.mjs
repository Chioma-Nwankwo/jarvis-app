// A pretend OpenRouter, Groq and Gemini for tests and for trying the app without a key. The key "test-key" works.
// Words in a question make it misbehave: BUSY, DAILY, EMPTY, BROKEN, EVIL, SLOW.
const MODELS = { openrouter: ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free', 'paid/model', 'scaledown/toolcall:free'], groq: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'whisper-large-v3'], gemini: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-pro-preview'] };
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
export const seen = [];   // what the app sent, for the tests
export function answerTo(system, last) {
  const t = system + '\n' + last;
  if (/choose which jobs to read first/.test(t)) return '{"picks":[{"n":1,"why":"It asks for what you already do."},{"n":99,"why":"Not real."}]}';
  if (/list the skills people need/.test(t)) return JSON.stringify({ groups: ['Care', 'People', 'Tools', 'Growth'].map(name => ({ name, skills: [1, 2, 3, 4].map(n => ({ name: `${name} skill ${n}`, why: 'Most adverts ask for it.' })) })) });
  if (/Find the things this person has to do/.test(t)) return '{"tasks":["Email the clinic by Friday","Book the room"]}';
  if (/answer questions about one document/.test(t)) return 'You can return it within **30 days** of delivery [1].';
  if (/strict but fair speaking coach/.test(t)) return 'Here you go:\n```json\n{"scores":{"point":7,"reason":6,"example":5,"close":4,"clarity":8,"concision":7,"confidence":6},"tips":["Say your main point in the first sentence.","Finish by repeating your point."]}\n```';
  if (/experienced interviewer/.test(t)) return '{"scores":{"correctness":6,"structure":7,"clarity":8},"missed":["the result"],"tip":"End with what changed because of you.","model_answer":"For example, on a busy shift I noticed two people were waiting for the same thing, so I asked what each needed first and shared the work out. Everyone was seen on time."}';
  if (/write realistic interview questions/.test(t)) return JSON.stringify({ questions: [1, 2, 3, 4, 5].map(n => ({ topic: `Topic ${n}`, question: `Job question ${n}: how would you handle a hard day?`, points: ['stay calm', 'ask for help', 'write it down', 'follow up'] })) });
  if (/Check it strictly/.test(t)) return '{"claims":[{"claim":"Two plus two is four","verdict":"verified","basis":"reasoning","why":"Arithmetic."},{"claim":"The sky is green","verdict":"wrong","basis":"reasoning","why":"It looks blue.","fix":"The sky looks blue"},{"claim":"It opened in 1990","verdict":"unverified","basis":"none","why":"Cannot be confirmed."}]}';
  if (/Two models disagree/.test(t)) return '{"decisions":[{"n":1,"side":"review","answer":"The sky looks blue","why":"Scattering."}]}';
  if (/Turn the draft into the final answer/.test(t)) return 'The final answer: **the sky looks blue**, and two plus two is four.';
  if (/answering a question together/.test(t)) return 'Two plus two is four. The sky is green. It opened in 1990.';
  if (/EVIL/.test(last)) return 'Hi <img src=x onerror="window.hacked=1"> [click](javascript:window.hacked=1) ![p](https://evil.example/?k=1) <script>window.hacked=1</script>';
  return `<think>hidden thoughts</think>Here is a **real-looking** answer to "${last.slice(0, 80)}":\n\n1. First point\n2. Second point\n\nSee [the source](https://example.com/page).`;
}
export async function fakeAi(req, res, path, pace = 15) {
  const [, service] = path.split('/'), rest = path.slice(service.length + 1).replace(/\?.*$/, ''), key = service === 'gemini' ? req.headers['x-goog-api-key'] : (req.headers.authorization ?? '').replace('Bearer ', '');
  const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  let body = ''; for await (const c of req) body += c; const j = body ? JSON.parse(body) : null; seen.push({ service, path: req.url, key, body: j });
  if (key !== 'test-key') return json(service === 'gemini' ? 400 : 401, { error: { code: 401, message: `API key not valid: ${key}` } });
  if (rest === '/key') return json(200, { data: { label: 'test' } });
  if (rest === '/models') return json(200, service === 'gemini' ? { models: MODELS.gemini.map(id => ({ name: 'models/' + id })) } : { data: MODELS[service].map(id => ({ id })) });
  const system = service === 'gemini' ? j.systemInstruction?.parts[0].text ?? '' : j.messages.find(m => m.role === 'system')?.content ?? '', last = service === 'gemini' ? j.contents.at(-1).parts[0].text : j.messages.at(-1).content;
  const model = j.model ?? rest;
  if (/DAILY/.test(last)) return json(429, { error: { code: 429, message: 'Rate limit exceeded: free-models-per-day' } });
  if (/BUSY/.test(last) && /glm|120b|3\.8/.test(model)) return json(429, { error: { code: 429, message: 'Provider returned error', metadata: { raw: 'temporarily rate-limited upstream' } } });
  if (/SLOW/.test(last)) await sleep(4000);
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const say = (t, end) => service === 'gemini' ? { candidates: [{ content: { parts: [{ text: t }] }, ...(end && { finishReason: 'STOP' }) }] } : { choices: [{ delta: { content: t }, finish_reason: end ? 'stop' : null }] };
  const text = /EMPTY/.test(last) ? '' : answerTo(system, last); res.write(': waiting\n\n');
  for (const part of text.match(/[\s\S]{1,24}/g) ?? []) { res.write(`data: ${JSON.stringify(say(part))}\n\n`); if (/BROKEN/.test(last)) return res.destroy(); await sleep(pace); }
  res.write(`data: ${JSON.stringify(say('', true))}\n\n`); if (service !== 'gemini') res.write('data: [DONE]\n\n'); res.end();
}
