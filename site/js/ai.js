// Talks to the AI services, straight from this browser with the person's own key. The key goes in a header to the service it
// belongs to and nowhere else: never in a web address, an error message or a log.
import { PAID_GEMINI_ONLY } from './countries.js';

export const SERVICES = {
  openrouter: {
    name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/settings/keys', terms: 'https://openrouter.ai/terms',
    pitch: 'The easiest start: one key gives you free models from several makers, so the Council works too.',
    limit: 'About 50 free messages a day. No payment card needed.',
    privacy: 'Some free models may keep or learn from what you send.',
  },
  groq: {
    name: 'Groq', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', terms: 'https://console.groq.com/docs/legal/services-agreement',
    pitch: 'Very fast. Made for developers: Groq says its service is not for consumer use, so read its agreement first.',
    limit: 'Free with daily limits, which Groq shows in your account. Stay on the free plan: an upgraded account is charged.',
    privacy: 'Groq says it does not train on what you send.',
  },
  gemini: {
    name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta', keyUrl: 'https://aistudio.google.com/apikey', terms: 'https://aistudio.google.com/docs/terms',
    pitch: 'Google\'s own models.',
    limit: 'Free with daily limits, which Google shows in AI Studio. Use a project without billing, or Google may charge you.',
    privacy: 'On the free plan Google may use what you send, and people may read it.',
  },
};
export const ORDER = ['openrouter', 'groq', 'gemini'];
/** Why a service can't be used from this country, or '' when it can. */
export function blocked(service, country) {
  if (service !== 'gemini') return '';
  if (!country) return 'Choose your country first: Google does not allow free Gemini apps everywhere.';
  return PAID_GEMINI_ONLY.has(country) ? 'Not available in your country: Google allows only paid Gemini in apps offered there. Pick another service.' : '';
}

// Good free models, best first. The lists of what exists come live from each service; these only set the order.
const BEST = {
  openrouter: ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'prime-intellect/intellect-4:free', 'particle-ai/particle-1:free', 'recursive/flint-v1.1:free', 'openrouter/free'],
  groq: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'],
  gemini: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-helium'],   // the ones with a free tier
};
const SKIP = /whisper|orpheus|guard|tts|embed|rerank|moderation|toolcall|-1\.7b|^~/i;
const rank = (service, id) => { const i = BEST[service].indexOf(id); return i < 0 ? 99 : i; };
const nice = id => id.replace(/^[^/]+\//, '').replace(/:free$/, '').replace(/[-_]/g, ' ').replace(/ (?:it|instruct)$/, '').replace(/ a\d+b\b/, '').replace(/\b(\d+)b\b/g, '$1B').replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\bGpt\b/, 'GPT').replace(/\bGlm\b/, 'GLM').replace(/\bOss\b/, 'OSS');
export const isFree = id => id === 'openrouter/free' || id.endsWith(':free');

export class AiError extends Error { constructor(kind, message) { super(message); this.kind = kind; } }
const fail = (kind, message) => { throw new AiError(kind, message); };
const headers = (service, key) => service === 'gemini' ? { 'x-goog-api-key': key } : { Authorization: `Bearer ${key}` };

/** Turns a service's error into something a person can act on. Never includes what the service wrote: it can quote the key. */
export function explain(service, status, message = '') {
  const n = SERVICES[service].name, m = String(message);
  if (status === 401 || /api.?key.?(?:not valid|invalid)|invalid api key/i.test(m)) return new AiError('key', `${n} did not accept your key. Check it in Settings, or make a new one.`);
  if (service === 'openrouter' && /data policy|privacy/i.test(m)) return new AiError('policy', 'Your OpenRouter privacy settings block its free models. Open openrouter.ai/settings/privacy, allow free models, then try again.');
  if (status === 403) return new AiError('key', `${n} refused this request. Your key may not be allowed to use this model.`);
  if (status === 402) return new AiError('quota', `${n} says this needs credit. Jarvis only uses free models, so pick another one in Settings.`);
  if (status === 429) return /per.?day|daily/i.test(m) ? new AiError('quota', `You have used today's free messages on ${n}. Try again tomorrow, or add another service in Settings.`)
    : new AiError('busy', `${n} is busy, or you have reached its free limit for now. Wait a minute, then try again.`);
  if (status === 413) return new AiError('long', 'That was too long for this model. Try something shorter, or clear the chat.');
  if (status === 404 || (status === 400 && /model/i.test(m))) return new AiError('model', `That model is not available on ${n} right now. Pick another one in Settings.`);
  if (status >= 500 || status === 408) return new AiError('busy', `${n} is having trouble right now. Try again in a moment.`);
  return new AiError('other', `${n} could not answer that (error ${status}).`);
}
async function call(service, url, init, doFetch, signal, wait) {
  const ctl = new AbortController(), stop = () => ctl.abort(), timer = setTimeout(stop, wait);
  signal?.addEventListener('abort', stop, { once: true }); if (signal?.aborted) stop();
  try { return await doFetch(url, { ...init, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); }
  catch {
    if (signal?.aborted) fail('stopped', 'Stopped.');
    if (ctl.signal.aborted) fail('busy', `${SERVICES[service].name} took too long to answer. Try again.`);
    if (globalThis.navigator?.onLine === false) fail('offline', 'You are offline. Connect to the internet, then try again.');
    return fail('offline', `Jarvis could not reach ${SERVICES[service].name}. Check your connection, and any ad blocker.`);
  } finally { clearTimeout(timer); }
}

/** Checks a key with its service and returns the free models it can use, best first. Costs no message. */
export async function listModels(service, key, { fetch: f = globalThis.fetch, signal } = {}) {
  const s = SERVICES[service], get = async path => {
    const r = await call(service, s.base + path, { headers: headers(service, key) }, f, signal, 20_000), j = await r.json().catch(() => null);
    if (!r.ok || !j) throw explain(service, r.ok ? 502 : r.status, j?.error?.message);
    return j;
  };
  if (service === 'openrouter') await get('/key');   // its model list is public, so the key needs its own check
  const j = await get(service === 'gemini' ? '/models?pageSize=200' : '/models');
  let ids = service === 'gemini' ? (j.models ?? []).map(m => String(m.name).replace(/^models\//, '')).filter(id => BEST.gemini.includes(id))
    : (j.data ?? []).filter(m => m.active !== false).map(m => String(m.id)).filter(id => !SKIP.test(id) && (service !== 'openrouter' || isFree(id)));
  ids = [...new Set(ids)].sort((a, b) => rank(service, a) - rank(service, b) || a.localeCompare(b));
  if (!ids.length) fail('model', `${s.name} accepted the key, but offers it no free model Jarvis can use.`);
  return ids.map(id => ({ id, name: modelName(id) }));
}
export const modelName = id => id === 'openrouter/free' ? 'Any free model (OpenRouter picks)' : nice(id);
export const makerOf = (service, id) => service === 'gemini' ? 'google' : id.split('/')[0];

// Reads "data: {...}" lines as they arrive.
async function* events(res, signal, service) {
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  try {
    for (;;) {
      let t; const late = new Promise((_, no) => { t = setTimeout(() => no(new AiError('busy', `${SERVICES[service].name} stopped halfway. Try again.`)), 60_000); });
      let c; try { c = await Promise.race([rd.read(), late]); } catch (e) { if (signal?.aborted) fail('stopped', 'Stopped.'); throw e instanceof AiError ? e : new AiError('offline', 'The connection dropped halfway. Try again.'); } finally { clearTimeout(t); }
      if (signal?.aborted) fail('stopped', 'Stopped.');
      buf += c.done ? dec.decode() + '\n' : dec.decode(c.value, { stream: true });
      const lines = buf.split(/\r?\n/); buf = lines.pop();
      for (const l of lines) { if (!l.startsWith('data:')) continue; const d = l.slice(5).trim(); if (!d || d === '[DONE]') continue; let j; try { j = JSON.parse(d); } catch { continue; } yield j; }
      if (c.done) return;
    }
  } finally { rd.cancel().catch(() => {}); }
}
// Some models think out loud first. That part is not the answer.
const noThinking = t => t.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').replace(/^\s+/, '');

/** One question to one model. messages: [{role: 'user'|'assistant', content}]. Returns { text, cut }. */
export async function ask({ service, model, key, system = '', messages, maxTokens = 2000, json = false, signal, onText, fetch: f = globalThis.fetch }) {
  if (!key) fail('nokey', 'Add a free AI key in Settings to get answers.');
  if (service === 'openrouter' && !isFree(model)) fail('model', 'Jarvis only uses free OpenRouter models. Pick one in Settings.');
  const s = SERVICES[service]; let url, body;
  if (service === 'gemini') {
    url = `${s.base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    body = { contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: maxTokens + 2000, ...(json && { responseMimeType: 'application/json' }) }, ...(system && { systemInstruction: { parts: [{ text: system }] } }) };
  } else {
    url = `${s.base}/chat/completions`;
    body = { model, stream: true, max_tokens: maxTokens, messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages] };
    if (service === 'openrouter') Object.assign(body, { provider: { max_price: { prompt: 0, completion: 0 } }, reasoning: { effort: 'low', exclude: true } });   // max_price: a second lock against any charge
    else if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
  }
  const res = await call(service, url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers(service, key) }, body: JSON.stringify(body) }, f, signal, 75_000);
  if (!res.ok) { const j = await res.json().catch(() => null), e = j?.error ?? j?.[0]?.error; throw explain(service, res.status, [e?.message, e?.metadata?.raw].filter(x => typeof x === 'string').join(' ')); }
  let raw = '', cut = false;
  for await (const j of events(res, signal, service)) {
    if (j.error) throw explain(service, Number(j.error.code) || 502, j.error.message);
    if (service === 'gemini') {
      if (j.promptFeedback?.blockReason) fail('refused', 'Gemini declined to answer that.');
      const c = j.candidates?.[0]; raw += (c?.content?.parts ?? []).filter(p => p.text && !p.thought).map(p => p.text).join(''); cut ||= c?.finishReason === 'MAX_TOKENS';
    } else { const c = j.choices?.[0]; if (typeof c?.delta?.content === 'string') raw += c.delta.content; cut ||= c?.finish_reason === 'length'; }
    if (onText && raw) { const t = noThinking(raw); if (t) onText(t); }
  }
  const text = noThinking(raw).trim();
  if (!text) fail('empty', `${s.name} sent back an empty answer. Try again, or pick another model in Settings.`);
  return { text, cut };
}

// The models a service really offered when its key was last checked. Until then, the usual best ones.
const known = (store, service) => { const l = store.get('models', service)?.list; return Array.isArray(l) && l.length ? l : BEST[service]; };
export function saveModels(store, service, models) { store.put('models', { id: service, list: models.map(m => m.id), at: Date.now() }); }

/** The person's services that are ready to use: a key is saved and their country allows it. */
export const ready = store => ORDER.filter(id => store.key(id) && !blocked(id, store.setting('country')));
/** The service chat uses: the chosen one when it is ready, otherwise the first that is. */
export const activeService = store => { const r = ready(store), want = store.setting('service'); return r.includes(want) ? want : r[0] ?? ''; };
export const activeModel = (store, service) => store.setting('model.' + service) || known(store, service)[0];

/** Asks the chosen model. If it is busy or gone, tries the service's next best ones, and says which one answered. */
export async function askMine(store, opts) {
  const service = activeService(store); if (!service) fail('nokey', 'Add a free AI key in Settings to get answers.');
  const first = activeModel(store, service), chain = [...new Set([first, ...known(store, service)])].slice(0, 3);
  if (service === 'openrouter' && !chain.includes('openrouter/free')) chain.push('openrouter/free');
  let shown = false, problem;
  for (const model of chain) {
    try {
      const r = await ask({ ...opts, service, model, key: store.key(service), onText: opts.onText && (t => { shown = true; opts.onText(t); }) });
      return { ...r, model, service, instead: model !== first };
    } catch (e) {
      if (!(e instanceof AiError) || shown || !['busy', 'model', 'empty'].includes(e.kind)) throw e;   // a bad key or a used-up day won't get better with another model
      problem ??= e;
    }
  }
  throw problem;
}

/** Who can sit on the council: models from every ready service, as different from each other as possible. */
export function lineUp(store, max = 5) {
  const all = ready(store).flatMap(service => [...new Set([activeModel(store, service), ...known(store, service)])].filter(id => id !== 'openrouter/free').map((id, i) => ({ service, id, i })));
  all.sort((a, b) => a.i - b.i);
  const seen = new Set(), fresh = all.filter(m => { const k = makerOf(m.service, m.id); return !seen.has(k) && seen.add(k); });
  return [...fresh, ...all.filter(m => !fresh.includes(m))].slice(0, max).map(({ service, id }) => ({
    id: service + ':' + id, name: modelName(id), service, maker: makerOf(service, id),
    ask: (prompt, { signal, json } = {}) => ask({ service, model: id, key: store.key(service), messages: [{ role: 'user', content: prompt }], maxTokens: 2500, json, signal }),
  }));
}

/** The first JSON object in a reply. Models like to wrap it in words or a code block. */
export function readJson(text) {
  const s = String(text ?? ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
export const looksLikeKey = t => /\b(?:sk-[\w-]{16,}|gsk_\w{16,}|AIza[\w-]{20,}|AQ\.[\w-]{20,}|nvapi-[\w-]{10,})/.test(String(t));
