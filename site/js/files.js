// Turns a file into plain text, on this device. Word files are unzipped here; PDFs use Mozilla's PDF.js, which loads only when needed.
const MAX = 15e6, KEEP = 400_000, utf = new TextDecoder();
const bad = m => { throw Object.assign(Error(m), { plain: true }); };
const tidy = t => t.replace(/\r\n?/g, '\n').replace(/[\0-\x08\x0b-\x1f]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
const words = x => x.replace(/&(?:#(x?)([0-9a-f]+)|(\w+));/gi, (m, hex, n, name) => name ? ENT[name] ?? m : (c => c > 8 && c < 0x110000 ? String.fromCodePoint(c) : ' ')(parseInt(n, hex ? 16 : 10)));
/** One file out of a zip, as text. Stops if it unpacks to something huge. */
export async function unzip(buf, name, max = 3e7) {
  const v = new DataView(buf); let end = buf.byteLength - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--; if (end < 0) return null;
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i-- > 0 && at + 46 <= buf.byteLength && v.getUint32(at, true) === 0x02014b50;) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), head = v.getUint32(at + 42, true);
    if (utf.decode(new Uint8Array(buf, at + 46, n)) === name) {
      const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = new Uint8Array(buf, from, size); if (how === 0) return utf.decode(raw); if (how !== 8) return null;
      const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dec = new TextDecoder(); let out = '', total = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) return out + dec.decode(); total += value.length; if (total > max) { rd.cancel(); bad('That file is too big once it is unpacked.'); } out += dec.decode(value, { stream: true }); }
    }
    at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return null;
}
export const wordText = xml => tidy(words([...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:(?:br|cr)(?:\s[^>]*)?\/>|<\/w:p>|<\/w:tc>/g)].map(m => m[1] ?? (m[0] === '<w:tab/>' ? '\t' : m[0] === '</w:tc>' ? ' | ' : '\n')).join('')));
async function pdfText(buf, onPage) {
  const lib = await import('../vendor/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  const job = lib.getDocument({ data: new Uint8Array(buf), useWasm: false, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, enableXfa: false }); let out = '';
  try {
    const doc = await job.promise;
    for (let p = 1; p <= doc.numPages && out.length < KEEP; p++) { onPage?.(p, doc.numPages); const page = await doc.getPage(p), c = await page.getTextContent(); out += `\n\n[Page ${p}]\n` + c.items.map(i => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join(''); page.cleanup(); }
    return out;
  } catch (e) { if (e?.name === 'PasswordException') bad('That PDF is locked with a password. Save a copy without one, then try again.'); throw e; } finally { job.destroy(); }
}
/** Returns { name, text, cut }, or throws an Error with words a person can use. */
export async function readFile(file, onPage) {
  const name = file.name.slice(0, 120), kind = name.split('.').pop().toLowerCase(); if (file.size > MAX) bad('That file is over 15 MB. Try a smaller one.');
  let text;
  try {
    const buf = await file.arrayBuffer();
    if (kind === 'pdf') text = await pdfText(buf, onPage);
    else if (kind === 'docx') { const xml = await unzip(buf, 'word/document.xml'); if (!xml) bad('That Word file could not be read. Open it in Word, save it again, then try the new copy.'); text = wordText(xml); }
    else if (['txt', 'md', 'csv', 'text', 'markdown'].includes(kind)) text = utf.decode(buf);
    else bad('Jarvis reads PDF, Word (.docx), text, Markdown and CSV files.');
  } catch (e) { if (e.plain) throw e; bad('That file could not be read. It may be damaged.'); }
  text = tidy(text); if (text.replace(/\[Page \d+\]|\s/g, '').length < 20) bad(kind === 'pdf' ? 'There are no words in that PDF that Jarvis can read. It may be a scan, which is a picture of a page.' : 'That file has no words in it.');
  return { name, text: text.slice(0, KEEP), cut: text.length > KEEP };
}

// ---------- finding the right part of a long document ----------
const SMALL = new Set('the a an and or of to in on for is are was were be it this that with as by at from what which who how when where why do does did can i you my me about document tell'.split(' '));
const terms = t => (t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(w => !SMALL.has(w)).map(w => w.length > 5 ? w.slice(0, Math.max(5, w.length - 3)) : w);
/** Cuts text into passages of about 900 characters, at line ends where it can, and remembers the page. */
export function passages(text, size = 900) {
  const out = []; let now = '', page = 0; const add = () => { const t = now.trim(); if (t) out.push({ text: t, page }); now = ''; };
  for (const l of text.split('\n').flatMap(x => x.match(/[\s\S]{1,900}/g) ?? [''])) { const p = l.match(/^\[Page (\d+)\]$/); if (p) { add(); page = Number(p[1]); continue; } if (now.length + l.length > size) add(); now += l + '\n'; }
  add(); return out;
}
/** The passages that share the most unusual words with the question, in the order they appear. */
export function best(all, question, n = 7) {
  const q = [...new Set(terms(question))], bags = all.map(p => terms(p.text)), df = q.map(w => bags.filter(b => b.some(x => x.startsWith(w))).length);
  const scored = all.map((p, i) => ({ p, i, s: q.reduce((a, w, k) => { const f = bags[i].filter(x => x.startsWith(w)).length; return a + (f ? Math.log(1 + all.length / df[k]) * f / (f + 1) : 0); }, 0) })).filter(x => x.s > 0);
  return scored.sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.p);
}
