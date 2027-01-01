// The 3D map: a dark lagoon at sunset with a beam of light for each part of Jarvis. Drawn straight on the graphics chip, so there
// is no 3D library to download. Drag to look around; choose a beam and the camera flies to it.
import { rgb } from './orb.js';
const unit = n => rgb(n).map(v => v / 255), vec = n => `vec3(${unit(n).map(v => v.toFixed(3)).join()})`;
const WAVE = 'float H(vec2 p,float t){return .55*sin(p.x*.16+t*.6)*cos(p.y*.13+t*.4)+.3*sin((p.x+p.y)*.09-t*.5)+.12*sin(p.x*.5+p.y*.35+t*1.1);}';
const wave = (x, z, t) => .55 * Math.sin(x * .16 + t * .6) * Math.cos(z * .13 + t * .4) + .3 * Math.sin((x + z) * .09 - t * .5) + .12 * Math.sin(x * .5 + z * .35 + t * 1.1);
const P = 'precision highp float;', SUN_AT = [0, 2.2, -105], RAD = Math.PI / 180;

// ---------- where things are, as plain maths so it can be tested ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/** The camera at `eye` looking at `to`, as one matrix, with the direction that is "right" on the screen. */
export function camera(eye, to, fov, aspect, near = .1, far = 400) {
  const back = norm(sub(eye, to)), right = norm(cross([0, 1, 0], back)), up = cross(back, right), f = 1 / Math.tan(fov * RAD / 2), a = (far + near) / (near - far), b = 2 * far * near / (near - far);
  const row = (v, k) => [v[0] * k, v[1] * k, v[2] * k, -dot(v, eye) * k], x = row(right, f / aspect), y = row(up, f), z = row(back, 1);
  return { right, m: [0, 1, 2, 3].flatMap(i => [x[i], y[i], z[i] * a + (i === 3 ? b : 0), -z[i]]) };
}
/** Where a point lands: x and y from -1 to 1, and whether it is in front of the camera. */
export function project(m, [x, y, z]) { const q = i => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12], w = q(3); return { x: q(0) / w, y: q(1) / w, on: w > .1 }; }
/** Spreads n beams along an arc: the first in the middle, the rest either side. On a narrow screen the arc is wider than the view. */
export function arc(n, half, width) {
  const roomy = Math.min(34, half - 7), step = Math.max(n > 1 ? 2 * roomy / (n - 1) : 0, 46 / (width / (2 * half))), slots = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
  const order = slots.map((_, i) => i).sort((a, b) => Math.abs(slots[a]) - Math.abs(slots[b]) || a - b), out = [];
  order.forEach((slot, i) => { const deg = slots[slot], far = 46 + 28 * (deg / Math.max(1, slots.at(-1) || 1)) ** 2; out[i] = { deg, x: far * Math.sin(deg * RAD), z: -far * Math.cos(deg * RAD), row: slot % (width < 700 ? 4 : 3) }; });
  return { spots: out, turn: Math.max(0, (slots.at(-1) ?? 0) - roomy) };
}

// ---------- shaders ----------
const LAND = [() => `${P} attribute vec3 a; uniform mat4 uM; uniform vec3 uE; uniform float uT,uScale; varying float vA; varying vec3 vC; ${WAVE}
  void main(){ vec3 p=vec3(a.x,H(a.xy,uT),a.y); gl_Position=uM*vec4(p,1.); float d=distance(p,uE); gl_PointSize=clamp(.085*uScale/d,1.,5.);
    vA=smoothstep(118.,25.,d)*smoothstep(.5,5.,d)*(.25+.75*smoothstep(-.6,.9,p.y))*(.55+.45*a.z);
    float warm=exp(-pow(p.x/22.,2.))*smoothstep(35.,105.,-p.z); vC=mix(${vec('--text-muted')},${vec('--accent-2')},warm); }`,
() => `${P} varying float vA; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(vC,vA*smoothstep(.5,.1,r)); }`];
// kind 0: a glow. 1: a beam. 2: a pool of light lying on the water. 3: a small figure. 4: the sky.
const QUAD = [() => `${P} attribute vec2 a; uniform mat4 uM; uniform vec3 uP,uR; uniform vec2 uS; uniform float uKind; varying vec2 v;
  void main(){ v=a; if(uKind>3.5){gl_Position=vec4(a,.9999,1.); return;} vec3 p=uP+(uKind>1.5&&uKind<2.5?vec3(a.x*uS.x,0.,a.y*uS.y):uR*a.x*uS.x+vec3(0.,a.y*uS.y,0.)); gl_Position=uM*vec4(p,1.); }`,
() => `${P} uniform float uKind,uI,uCore,uLine; uniform vec2 uSun; uniform vec3 uCol; varying vec2 v;
  const vec3 BG=${vec('--bg')},EMBER=${vec('--accent')},SUN=${vec('--accent-2')},CREAM=${vec('--text')};
  void main(){ float r=length(v);
    if(uKind>3.5){ float h=v.y-uLine, near=exp(-pow((v.x-uSun.x)*.55,2.)), g=h>0.?.42*exp(-h*3.6):.1*exp(h*2.2); gl_FragColor=vec4(mix(BG,EMBER,g*(.35+.65*near)),1.); return; }
    if(uKind>2.5){ vec2 q=vec2(v.x*.4,v.y); float head=length(q-vec2(0.,.75))-.15, body=max(abs(q.x)-mix(.13,.24,smoothstep(-1.,.45,q.y)),max(q.y-.52,-1.-q.y)); gl_FragColor=vec4(BG,smoothstep(.03,-.03,min(head,body))); return; }
    if(uKind>1.5){ gl_FragColor=vec4(uCol,pow(max(0.,1.-r),2.2)*uI*.6); return; }
    if(uKind>.5){ float s=1.-abs(v.x), u=(v.y+1.)*.5; gl_FragColor=vec4(mix(uCol,CREAM,mix(.05,.35,uCore)),pow(s,mix(2.5,6.,uCore))*(exp(-u*2.2)*.85+.15)*uI*mix(.6,1.,uCore)); return; }
    float k=max(0.,1.-r); vec3 c=mix(EMBER,mix(SUN,CREAM,smoothstep(.85,1.,k)),smoothstep(.45,.9,k)); gl_FragColor=vec4(c,mix(k*k*.35,k*k,uCore)*uI); }`];
const RAIN = [() => `${P} attribute vec4 a,b; attribute vec3 c; uniform mat4 uM; uniform float uT; varying float vA,vS; varying vec3 vC;
  void main(){ float head=38.-mod(uT*b.y+b.z,42.); gl_Position=uM*vec4(a.x+a.z*b.w,head+a.w*b.x,a.y,1.); vA=(b.w>.05?.5:.18)*(1.-a.w)*smoothstep(-1.,5.,head)*smoothstep(38.,32.,head+b.x); vS=a.z; vC=c; }`,
() => `${P} varying float vA,vS; varying vec3 vC; void main(){ gl_FragColor=vec4(vC,vA*(1.-abs(vS))); }`];
function program(gl, [v, f]) {
  const p = gl.createProgram(), at = {}; for (const [t, s] of [[gl.VERTEX_SHADER, v()], [gl.FRAGMENT_SHADER, f()]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('shader'); return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
}
const ease = k => k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;

/** Draws the map into `box` for as long as it is on the page. beams: [{el, go}]: each label, and what to do on arrival. Returns false where 3D isn't available. */
export function world(box, beams) {
  const c = document.createElement('canvas'); c.className = 'world'; c.setAttribute('aria-hidden', 'true'); let gl, land, quad, rain;
  try { gl = c.getContext('webgl', { antialias: false, alpha: false }); land = program(gl, LAND); quad = program(gl, QUAD); rain = program(gl, RAIN); } catch { return false; }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
  // 40,000 points in checkerboard order, so that drawing only the first half thins them evenly on a slow device.
  const even = [], odd = []; for (let r = 0; r < 160; r++) for (let k = 0; k < 250; k++) ((r + k) % 2 ? odd : even).push(-87 + k * 174 / 249 + (Math.random() - .5) * .3, 14 - r * 124 / 159 + (Math.random() - .5) * .3, Math.random());
  const dots = buf([...even, ...odd]), flat = buf([-1, -1, 1, -1, -1, 1, 1, 1]), drops = [], cream = unit('--text'), sun = unit('--accent-2'), ember = unit('--accent'), calm = unit('--calm');
  for (let k = 0; k < 80; k++) { const q = Math.random(), x = -60 + Math.random() * 120, z = -100 + Math.random() * 85, b = [3 + Math.random() * 6, 5 + Math.random() * 8, Math.random() * 42, q < .2 ? .07 : .04], col = q < .1 ? sun : q < .2 ? ember : cream; for (const [s, e] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) drops.push(x, z, s, e, ...b, ...col); }
  const wet = buf(drops), use = (prog, b, list, stride) => { gl.useProgram(prog.p); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, size, off] of list) { const l = gl.getAttribLocation(prog.p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, off * 4); } };
  let dense = !(matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4), W = 0, Hh = 0, fov = 55, half = 40, plan = arc(beams.length, 40, 1280), yaw = 0, want = 0, fly = null, seen = false, prev = 0, sum = 0, frames = 0, hot = -1;
  const t0 = performance.now(), limit = v => Math.max(-plan.turn, Math.min(plan.turn, v));
  const size = () => { W = c.clientWidth; Hh = c.clientHeight; const d = Math.min(devicePixelRatio || 1, dense ? 1.5 : 1.25); c.width = Math.round(W * d); c.height = Math.round(Hh * d); gl.viewport(0, 0, c.width, c.height); fov = W < Hh ? 70 : 55; half = Math.atan(Math.tan(fov * RAD / 2) * W / Hh) / RAD; plan = arc(beams.length, half, W); want = limit(want); };
  const go = i => { if (fly) return; if (still) return beams[i].go(); fly = { i, at: performance.now(), yaw }; };
  beams.forEach((b, i) => { b.el.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (!moved) go(i); }); b.el.addEventListener('focus', () => { if (b.el.matches(':focus-visible')) want = limit(plan.spots[i].deg); }); for (const [n, v] of [['pointerenter', i], ['pointerleave', -1]]) b.el.addEventListener(n, () => { hot = v; }); });
  let grab = null, moved = false;
  box.addEventListener('pointerdown', e => { grab = { x: e.clientX, want }; moved = false; });
  box.addEventListener('pointermove', e => { if (!grab) return; const dx = e.clientX - grab.x; if (Math.abs(dx) > 6) moved = true; if (moved) want = limit(grab.want - dx * 2 * half / W); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(n, () => { grab = null; if (moved) setTimeout(() => { moved = false; }, 60); });
  box.addEventListener('wheel', e => { want = limit(want + (e.deltaX || e.deltaY) * .03); }, { passive: true });
  const frame = now => {
    if (!c.isConnected) { if (!seen) requestAnimationFrame(frame); else gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    seen = true; still && !fly ? setTimeout(() => requestAnimationFrame(frame), 120) : requestAnimationFrame(frame); if (document.hidden || !c.clientWidth) { prev = 0; return; }
    if (c.clientWidth !== W || c.clientHeight !== Hh) size();
    const t = still ? 0 : (now - t0) / 1000, drift = still ? 0 : 1; yaw += (want - yaw) * (still ? 1 : .12);
    let eye = [3.5 * Math.sin(t * .045) * drift, 3.4 + .35 * Math.sin(t * .06) * drift, 0]; const face = d => [eye[0] + 100 * Math.sin(d * RAD), 2.4, -100 * Math.cos(d * RAD)]; let to = face(yaw + 1.2 * Math.sin(t * .03) * drift), going = 0;
    if (fly) {
      const k = Math.min(1, (now - fly.at) / 1500), e = ease(k), s = plan.spots[fly.i], y = wave(s.x, s.z, t), side = [Math.cos(s.deg * RAD), Math.sin(s.deg * RAD)], near = [s.x - 8.5 * Math.sin(s.deg * RAD) + 2.4 * side[0], y + 2.5, s.z + 8.5 * Math.cos(s.deg * RAD) + 2.4 * side[1]]; going = e;
      eye = eye.map((v, i) => v + (near[i] - v) * e); to = to.map((v, i) => v + ([s.x + 2 * Math.sin(s.deg * RAD), y + 1.9, s.z - 2 * Math.cos(s.deg * RAD)][i] - v) * e);
      if (k === 1 && !fly.done) { fly.done = true; beams[fly.i].go(); return; }
    }
    const { m, right } = camera(eye, to, fov, W / Hh), sunAt = project(m, SUN_AT), line = project(m, [eye[0] + (to[0] - eye[0]) * 3, eye[1], eye[2] + (to[2] - eye[2]) * 3]).y;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(quad, flat, [['a', 2, 0]], 2); gl.uniformMatrix4fv(quad.u('uM'), false, m); gl.uniform3fv(quad.u('uR'), right);
    const put = (kind, p, w, h, i = 1, core = 0, col = calm) => { gl.uniform1f(quad.u('uKind'), kind); gl.uniform3fv(quad.u('uP'), p); gl.uniform2f(quad.u('uS'), w, h); gl.uniform1f(quad.u('uI'), i); gl.uniform1f(quad.u('uCore'), core); gl.uniform3fv(quad.u('uCol'), col); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.uniform1f(quad.u('uLine'), line); gl.uniform2f(quad.u('uSun'), sunAt.on ? sunAt.x : 9, sunAt.y); put(4, [0, 0, 0], 1, 1);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); if (sunAt.on) { put(0, SUN_AT, 75, 35, .5); put(0, SUN_AT, 46, 1.4, .7, 1); put(0, SUN_AT, 9, 9, .75, 1); put(0, SUN_AT, 4.2, 4.2, 1, 1); }
    use(land, dots, [['a', 3, 0]], 3); gl.uniformMatrix4fv(land.u('uM'), false, m); gl.uniform3fv(land.u('uE'), eye); gl.uniform1f(land.u('uT'), t); gl.uniform1f(land.u('uScale'), c.height / 2 * 1.9); gl.drawArrays(gl.POINTS, 0, dense ? 40000 : 20000);
    use(rain, wet, [['a', 4, 0], ['b', 4, 4], ['c', 3, 8]], 11); gl.uniformMatrix4fv(rain.u('uM'), false, m); gl.uniform1f(rain.u('uT'), t); gl.drawArrays(gl.TRIANGLES, 0, 480);
    for (const n of ['a', 'b', 'c']) { const l = gl.getAttribLocation(rain.p, n); if (l > 0) gl.disableVertexAttribArray(l); }
    use(quad, flat, [['a', 2, 0]], 2);
    beams.forEach((b, i) => {
      const s = plan.spots[i], y = wave(s.x, s.z, t), lit = (hot === i || fly?.i === i || document.activeElement === b.el ? 1.7 : 1) * (.9 + .1 * Math.sin(t * 2 + i)); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      put(1, [s.x, y + 24, s.z], .8, 24, lit); put(1, [s.x, y + 24, s.z], .18, 24, lit, 1); put(2, [s.x, y + .05, s.z], 3.5, 3.5, lit, 0, cream); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); put(3, [s.x, y + .8, s.z], .32, .8);
      const at = project(m, [s.x, y + 3.2, s.z]), px = (at.x + 1) / 2 * W, py = (1 - at.y) / 2 * Hh - s.row * 56, show = at.on && Math.abs(at.x) < 1.25 && !going, el = b.el;
      el.classList.toggle('away', !show); if (show) el.style.transform = `translate(${(px - el.offsetWidth / 2).toFixed(1)}px,${(py - el.offsetHeight).toFixed(1)}px)`;
    });
    if (prev && now - prev < 100) { sum += now - prev; if (++frames >= 120) { if (sum / frames > 22 && dense) { dense = false; W = 0; } sum = frames = 0; } } prev = now;
  };
  box.prepend(c); requestAnimationFrame(frame); return true;
}
