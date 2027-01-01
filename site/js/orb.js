// The orb: a ring of spikes from terracotta to saffron and cream. Its colours come from css/theme.css.
const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
export const rgb = n => { const x = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); };
let mode = 'idle';
export const orbMode = m => { mode = m; }, orbState = () => mode;
/** How lively the particle cloud should be, 0 to 1. */
export const orbLevel = t => mode === 'listen' ? .45 + .15 * Math.sin(t / 220) : mode === 'think' ? .25 : mode === 'speak' ? .3 + .35 * Math.abs(Math.sin(t / 140)) : .02;
/** Draws for as long as the canvas is on the page. */
export function orb() {
  const c = document.createElement('canvas'); c.className = 'orb'; c.setAttribute('aria-hidden', 'true');
  const ember = rgb('--accent'), sun = rgb('--accent-2'), cream = rgb('--text'), stops = [[0, ember], [.45, sun], [.75, cream], [1, ember]], N = 150;
  const col = a => { for (let i = 1; i < stops.length; i++) if (a <= stops[i][0]) { const [p, x] = stops[i - 1], [q, y] = stops[i], t = (a - p) / (q - p); return x.map((v, k) => Math.round(v + (y[k] - v) * t)); } return ember; };
  const cols = Array.from({ length: N }, (_, i) => col(i / N)); let level = .08, seen = false;
  const frame = t => {
    if (!c.isConnected) { if (!seen) requestAnimationFrame(frame); return; }
    seen = true; if (!still.matches) requestAnimationFrame(frame); if (document.hidden) return;
    const d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const g = c.getContext('2d'), x = W / 2, y = H / 2, R = Math.min(W, H) * .36; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    level += ((mode === 'listen' ? .7 : mode === 'think' ? .35 : mode === 'speak' ? .4 + .25 * Math.abs(Math.sin(t / 140)) : .1 + .04 * Math.sin(t / 900)) - level) * .1;
    const core = g.createRadialGradient(x, y, 0, x, y, R * .9); core.addColorStop(0, `rgba(${sun},${.55 + level * .4})`); core.addColorStop(.12, `rgba(${ember},${.28 + level * .2})`); core.addColorStop(1, `rgba(${ember},0)`);
    g.fillStyle = core; g.beginPath(); g.arc(x, y, R * .9, 0, 7); g.fill(); g.lineCap = 'round'; g.lineWidth = Math.max(1, R / 50);
    for (let i = 0; i < N; i++) {
      const a = i / N * 2 * Math.PI + t * .00025, n = .5 + .5 * Math.sin(i * 1.73 + t * .0031) * Math.sin(i * .41 - t * .0017), L = R * (.06 + level * (.12 + .3 * n));
      g.strokeStyle = `rgba(${cols[i]},${.45 + .5 * n})`; g.beginPath(); g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(a) * (R + L), y + Math.sin(a) * (R + L)); g.stroke();
    }
  };
  requestAnimationFrame(frame); return c;
}
