// Turns a model's markdown into a small tree, then into page elements. It never makes HTML from text, so nothing a model writes
// can run as code. Pictures are not loaded: an address in one could carry your words to another site.
const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };
export function inline(t) {
  const out = [], re = /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|(?<![\w*])\*([^*\s][^*\n]*?)\*(?![\w*])|!?\[([^\]\n]*)\]\((\S+?)\)/g; let at = 0, m;
  while ((m = re.exec(t))) {
    if (m.index > at) out.push(t.slice(at, m.index));
    at = re.lastIndex;
    if (m[1] !== undefined) out.push({ tag: 'code', kids: [m[1]] });
    else if (m[2] !== undefined) out.push({ tag: 'strong', kids: [m[2]] });
    else if (m[3] !== undefined) out.push({ tag: 'em', kids: [m[3]] });
    else { const href = m[0][0] === '!' ? null : safe(m[5]); out.push(href ? { tag: 'a', href, kids: [m[4] || href] } : m[4]); }
  }
  if (at < t.length) out.push(t.slice(at));
  return out;
}
export function parse(md) {
  const lines = String(md).replace(/\r/g, '').split('\n'), out = []; let para = [], i = 0;
  const flush = () => { if (para.length) out.push({ tag: 'p', kids: inline(para.join(' ')) }); para = []; };
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  while (i < lines.length) {
    const l = lines[i]; let m;
    if (/^\s*```/.test(l)) { flush(); const code = []; while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]); i++; out.push({ tag: 'pre', kids: [{ tag: 'code', kids: [code.join('\n')] }] }); continue; }
    if (!l.trim()) { flush(); i++; continue; }
    if ((m = l.match(/^\s*#{1,6}\s+(.*)/))) { flush(); out.push({ tag: 'h3', kids: inline(m[1]) }); i++; continue; }
    if (/^\s*(?:[-*_]\s*){3,}$/.test(l)) { flush(); i++; continue; }
    if (l.includes('|') && /^\s*\|?\s*:?-{2,}[-:| ]*$/.test(lines[i + 1] ?? '')) {
      flush(); const head = cells(l), rows = []; i += 2; while (i < lines.length && lines[i].includes('|')) rows.push(cells(lines[i++]));
      out.push({ tag: 'table', kids: [{ tag: 'tr', kids: head.map(c => ({ tag: 'th', kids: inline(c) })) }, ...rows.map(r => ({ tag: 'tr', kids: r.map(c => ({ tag: 'td', kids: inline(c) })) }))] }); continue;
    }
    if ((m = l.match(/^\s*(?:([-*+•])|\d+[.)])\s+(.*)/))) {
      flush(); const tag = m[1] ? 'ul' : 'ol', kids = [];
      while (i < lines.length) {
        const x = lines[i].match(/^\s*(?:([-*+•])|\d+[.)])\s+(.*)/);
        if (x && (!!x[1] === (tag === 'ul') || /^\s{2,}/.test(lines[i]))) { kids.push({ tag: 'li', kids: inline(x[2]) }); i++; }
        else if (!x && lines[i].trim() && /^\s{2,}/.test(lines[i])) { kids.at(-1).kids.push(' ', ...inline(lines[i].trim())); i++; } else if (!lines[i].trim() && /^\s*(?:[-*+•]|\d+[.)])\s/.test(lines[i + 1] ?? '')) i++; else break;
      }
      out.push({ tag, kids }); continue;
    }
    para.push(l.replace(/^\s*>\s?/, '').trim()); i++;
  }
  flush(); return out;
}
export function render(md) {
  const make = n => {
    if (typeof n === 'string') return document.createTextNode(n);
    const e = document.createElement(n.tag); if (n.href) { e.href = n.href; e.target = '_blank'; e.rel = 'noopener noreferrer'; }
    e.append(...n.kids.map(make)); return e;
  };
  const d = document.createElement('div'); d.className = 'md'; d.append(...parse(md).map(make)); return d;
}
