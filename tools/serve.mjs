// Serves site/ on this computer with the same headers Vercel sends.
//   npm start         the real app, on http://localhost:4173
//   npm run fake      the same app talking to a pretend AI (key: test-key), on http://localhost:4174
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeAi } from './fake-ai.mjs';
import { fakeWorld } from './fake-world.mjs';
import { answer } from '../api/jobs.js';
import { answer as calendar } from '../api/calendar.js';
import { answer as trending } from '../api/trending.js';
const ROOT = fileURLToPath(new URL('../site', import.meta.url)), HEADERS = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
export function serve({ port = 0, fake = false, pace } = {}) {
  const world = fakeWorld();
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = async r => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); };
    if (path === '/api/jobs') return answer(new Request('http://x' + req.url), { env: {}, ...(fake && { fetch: world }) }).then(send).catch(() => res.destroy());
    if (path === '/api/trending') return trending(new Request('http://x' + req.url), fake ? { fetch: world } : {}).then(send).catch(() => res.destroy());
    if (path === '/api/calendar') { let body = ''; for await (const c of req) body += c; return calendar(new Request('http://x' + req.url, { method: req.method, ...(body && { body }) }), fake ? { fetch: world } : {}).then(send).catch(() => res.destroy()); }
    if (fake && path.startsWith('/fake/world/')) { let body = ''; for await (const c of req) body += c; return world(req.url.slice(12), { method: req.method, headers: req.headers, ...(body && { body }) }).then(send).catch(() => res.destroy()); }
    if (fake && path.startsWith('/fake/')) return fakeAi(req, res, path.slice(5), pace).catch(() => res.destroy());
    const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
    for (const h of HEADERS) res.setHeader(h.key, h.value); res.setHeader('Cache-Control', 'no-cache');
    if (!file.startsWith(ROOT + sep)) { res.writeHead(404); return res.end(); }
    try {
      let data = await readFile(file);
      // The pretend AI sits at this address, so the page's security rules stay exactly as they are on the real site.
      if (fake && path === '/js/ai.js') data = data.toString().replace("'https://openrouter.ai/api/v1'", "'/fake/openrouter'").replace("'https://api.groq.com/openai/v1'", "'/fake/groq'").replace("'https://generativelanguage.googleapis.com/v1beta'", "'/fake/gemini'");
      if (fake && path === '/js/places.js') data = data.toString().replace(/'https:\/\/[\w.-]+'/g, m => `'/fake/world/${m.slice(1)}`);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }); res.end(data);
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); }
  });
  return new Promise((ok, no) => { server.on('error', no); server.listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } })); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const fake = process.argv.includes('--fake'), s = await serve({ port: Number(process.env.PORT) || (fake ? 4174 : 4173), fake }); console.log(`Jarvis is at ${s.url}${fake ? '  (pretend AI, key: test-key)' : ''}`); }
