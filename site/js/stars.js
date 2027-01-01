// A few faint, still stars behind the panels on a wide screen.
import { rgb } from './orb.js';
export function stars() {
  const c = document.createElement('canvas'); c.className = 'stars'; c.setAttribute('aria-hidden', 'true');
  const all = Array.from({ length: 220 }, () => [Math.random(), Math.random(), Math.random()]), tone = rgb('--text-muted');
  const draw = () => {
    const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return; c.width = w * d; c.height = h * d;
    const g = c.getContext('2d'); g.scale(d, d); for (const [x, y, s] of all) { g.fillStyle = `rgba(${tone},${.12 + s * .4})`; g.beginPath(); g.arc(x * w, y * h, .5 + s * .6, 0, 7); g.fill(); }
  };
  new ResizeObserver(draw).observe(c); return c;
}
