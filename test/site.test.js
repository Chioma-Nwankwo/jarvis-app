// Rules about the files themselves: security, design and nothing personal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SECTIONS } from '../site/js/sections.js';
import { PLACES } from '../site/js/places.js';
import { SERVICES } from '../site/js/ai.js';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8'), files = readdirSync(at('site'), { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => /\.\w+$/.test(f)), code = files.filter(f => /\.(js|css|html|webmanifest)$/.test(f));

test('the page runs only its own scripts and talks only to the services it lists', () => {
  const head = JSON.parse(read('vercel.json')).headers[0].headers.find(h => h.key === 'Content-Security-Policy').value, meta = read('site/index.html').match(/Security-Policy" content="([^"]+)"/)[1];
  assert.equal(head, meta + "; frame-ancestors 'none'"); assert.ok(!/unsafe|\*/.test(head)); assert.deepEqual(head.match(/connect-src ([^;]+)/)[1].split(' '), ["'self'", ...Object.values(SERVICES).map(s => new URL(s.base).origin), ...Object.values(PLACES).filter(p => p.startsWith('https'))]);
  const html = read('site/index.html'); assert.ok(!/<script(?![^>]*src=)|\son\w+=|style=|<style/.test(html)); assert.ok(![...html.matchAll(/(?:src|href)="([^"]+)"/g)].some(m => /^(https?:)?\/\//.test(m[1])));
});
test('text never becomes HTML, and only store.js saves things', () => {
  for (const f of code.filter(f => f.endsWith('.js'))) { const s = read('site/' + f); assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|console\.\w+\(/.test(s), f); if (f !== 'js/store.js') assert.ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(s), f); if (f !== 'js/icons.js') assert.ok(!/DOMParser/.test(s), f); }
});
test('colours live only in theme.css', () => {
  const known = new Set([...read('site/css/theme.css').matchAll(/(--[\w-]+):/g)].map(m => m[1])), bg = read('site/css/theme.css').match(/--bg:(#\w+)/)[1];
  for (const f of code.filter(f => f !== 'css/theme.css')) { const s = read('site/' + f).replaceAll(bg, ''); assert.deepEqual(s.match(/(?<![&\w'/])#(?:[0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*\d/gi) ?? [], [], f); for (const [, v] of s.matchAll(/var\((--[\w-]+)/g)) assert.ok(known.has(v), `${f} ${v}`); }
  assert.equal(JSON.parse(read('site/manifest.webmanifest')).background_color, bg); assert.ok(read('site/index.html').includes(`content="${bg}"`));
});
test('the offline copy lists every file the app needs, and they all exist', () => {
  const sw = read('site/sw.js'), list = new Function(sw.match(/const SHELL = [\s\S]*?;\n/)[0] + 'return SHELL')(); for (const f of list) assert.ok(f === './' || existsSync(at('site/' + f)), f);
  for (const f of files.filter(f => !/^(sw\.js|index\.html|vendor\/.*|.*LICENSE.*)$/.test(f))) assert.ok(list.includes(f), `${f} is missing from sw.js`);
});
test('every section has one simple sentence, and unfinished ones say so', () => {
  assert.equal(SECTIONS.length, 17); for (const s of SECTIONS) { assert.ok(!!s.line !== !!s.soon, s.key); assert.ok((s.line ?? s.soon).length < 100, s.key); } assert.ok(SECTIONS.filter(s => s.soon).every(s => s.soon.startsWith('Will ')));
});
test('nothing private is in the project', () => { assert.match(execFileSync(process.execPath, [new URL('../tools/scan.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')], { encoding: 'utf8' }), /^Clean/); for (const f of code) assert.ok(!/Chioma/i.test(read('site/' + f)), f); });
