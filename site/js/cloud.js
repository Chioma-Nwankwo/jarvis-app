// One cloud of particles that takes the form of the AI at work. Original shapes, not anyone's logo. Every form is worked out
// on the graphics chip from four random numbers per particle, so nothing is uploaded while it moves.
import { orb, orbLevel, rgb } from './orb.js';
const FORM = { openrouter: 4, groq: 3, gemini: 1, google: 1, nvidia: 5, openai: 2 }, SPARE = [0, 2, 3, 5];
export const MERGED = 6, TEAM = 7;
export const formOf = service => FORM[service] ?? 0;
/** A different shape for each council model: its maker's own where there is one, otherwise one nobody else has. */
export function teamForms(makers) {
  const used = new Set(makers.map(m => FORM[m]).filter(f => f !== undefined)), spare = SPARE.filter(f => !used.has(f));
  return makers.map((m, i) => FORM[m] ?? spare.shift() ?? SPARE[i % SPARE.length]);
}
/** What the council's cloud should be, from its steps. heads: [{name, form}]. */
export function teamPlan(steps, heads) {
  const now = steps.at(-1), busy = now?.status === 'running' ? now.model : null, lost = new Set(steps.filter(s => s.status === 'failed').map(s => s.model));
  return { form: TEAM, heads: heads.slice(0, 6).map(h => ({ form: h.form, on: h.name === busy ? 1 : lost.has(h.name) ? -.5 : 0 })) };
}
const vec = n => `vec3(${rgb(n).map(v => (v / 255).toFixed(3)).join()})`;
const VERTEX = () => `  precision highp float;
  attribute vec4 aS; uniform float uT,uLevel,uPix,uGain,uMix,uA,uB,uN,uAspect,uScale; uniform vec3 uEye; uniform vec4 uSat[6]; uniform float uW[6]; varying vec4 vC;
  const float TAU=6.28318;
  const vec3 EMBER=${vec('--accent')}, SUN=${vec('--accent-2')}, CREAM=${vec('--text')}, SAGE=${vec('--calm')};
  float hash(float n){return fract(sin(n*91.345)*47453.545);}
  vec3 ball(float a,float b){float z=b*2.-1.,q=sqrt(max(0.,1.-z*z)); return vec3(q*cos(a*TAU),z,q*sin(a*TAU));}
  vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
  vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
  vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
  // 0: sparks streaming out along 64 uneven rays, all round
  void burst(vec4 s,out vec3 p,out vec4 c){
    float r=floor(s.x*64.), f=fract(s.y+uT*(.10+.09*hash(r))), len=.62+.62*hash(r+7.);
    vec3 d=ball(r*.61803,(r+.5)/64.); p=ry(d*(.10+f*len)+(vec3(s.z,s.w,hash(s.z*57.))-.5)*(.02+.07*f),uT*.12);
    c=vec4(mix(EMBER,SUN,smoothstep(.1,.95,f)),smoothstep(0.,.12,f)*(1.-.75*f)*1.1);
  }
  // 1: four arms of uneven length, each two strands twisting round each other, from a small round heart, in a loose shimmer
  void spark(vec4 s,out vec3 p,out vec4 c){
    float q=floor(s.x*4.), f=s.y, len=(mod(q,2.)<.5?.8:1.16)*(1.+.07*sin(uT*1.5)), tw=f*11.-uT*1.3+(s.z<.5?0.:3.14159), w=.085*(1.-f)+.01;
    float a=q*TAU/4.; p=vec3(cos(a),sin(a),0.)*(.1+f*len)+vec3(-sin(a),cos(a),0.)*w*sin(tw)+vec3(0.,0.,w*cos(tw))+(ball(s.z,hash(s.w*71.))*.018);
    p=mix(p,ball(s.y,s.z)*.13*pow(hash(s.w*33.),.4),step(s.w,.1));
    float dust=step(.86,s.w); p=mix(p,ball(s.y+uT*.02,s.z)*(.5+.5*s.x),dust);
    float gl=.45+.55*pow(.5+.5*sin(uT*(2.+3.*s.z)+s.w*40.),2.); p=rx(ry(rz(p,uT*.16),.42*sin(uT*.4)),.3*cos(uT*.31));
    c=vec4(mix(CREAM,SAGE,smoothstep(.05,.6,f+dust)),gl*(1.-.35*f)*mix(1.15,.5,dust));
  }
  // 2: three loops, each passing through the next, turning around one another, with a saffron highlight running along them
  void loops(vec4 s,out vec3 p,out vec4 c){
    float j=floor(s.x*3.), a=s.y*TAU, tube=.05*sqrt(s.z), b=s.w*TAU; vec2 e=vec2(cos(a),sin(a));
    p=vec3(e.x*(1.08+tube*cos(b)),e.y*(.56+tube*cos(b)),tube*sin(b)); p=rx(p,.25*sin(uT*.5+j*2.1));
    if(j>1.5) p=p.zxy; else if(j>.5) p=p.yzx;
    p=rx(ry(p,uT*.28),.5+uT*.17); float hi=pow(max(0.,cos(a-uT*1.1-j*2.1)),10.);
    c=vec4(mix(CREAM,SUN,hi),.42+.75*hi);
  }
  // 3: short bright streaks racing round tilted orbits
  void streaks(vec4 s,out vec3 p,out vec4 c){
    float j=floor(s.x*22.), h=hash(j+3.), back=s.y*s.y, a=uT*(2.6+2.2*h)*(h>.5?1.:-1.)+j*2.4-back*1.3*(h>.5?1.:-1.), r=.5+.62*hash(j+11.);
    p=vec3(cos(a),0.,sin(a))*(r+(s.z-.5)*.03); p.y+=(s.w-.5)*.03; p=rz(rx(p,(hash(j+5.)-.5)*1.5+.5),(hash(j+9.)-.5)*1.6);
    c=vec4(mix(CREAM,mix(SUN,EMBER,back),smoothstep(0.,.25,back)),pow(1.-s.y,1.4)*1.25);
  }
  // 4: a middle node, five branches, three ends each, and packets travelling out along them
  void network(vec4 s,out vec3 p,out vec4 c){
    float i=floor(s.x*5.), j=floor(fract(s.x*5.)*3.); vec3 A=ball(i*.2+.05,.22+.56*hash(i+2.))*.52, E=A*1.55+ball(hash(i*3.+j),hash(i*5.+j+1.))*.36;
    float kind=s.y; vec3 dot3=ball(s.z,s.w); c=vec4(SAGE,.75);
    if(kind<.10){p=dot3*.10; c=vec4(SUN,.9);} else if(kind<.26){p=A+dot3*.06; c=vec4(CREAM,.8);} else if(kind<.46){p=E+dot3*.04; c=vec4(SAGE,.95);}
    else{float f=s.z*2.; vec3 a=f<1.?vec3(0.):A, b=f<1.?A:E; p=mix(a,b,fract(f))+(vec3(s.w,hash(s.w*31.),hash(s.w*77.))-.5)*.012;
      float go=fract(uT*.45+i*.2+j*.11)*2., near=exp(-pow((f-go)*9.,2.)); c=vec4(mix(SAGE,SUN,near),.38+1.1*near);}
    p=ry(p,uT*.22);
  }
  // 5: a small turning block of points, five to a side, with a wave of light passing through it
  void lattice(vec4 s,out vec3 p,out vec4 c){
    vec3 g=floor(s.xyz*5.)-2.; p=g*.33+(vec3(hash(s.w*31.),hash(s.w*57.),hash(s.w*83.))-.5)*.07;
    float wave=pow(.5+.5*sin(uT*1.6-(g.x+g.y+g.z)*.9),4.); c=vec4(mix(SAGE,SUN,wave),.3+.9*wave);
    p=rx(ry(p,uT*.24),.5);
  }
  void one(float id,vec4 s,out vec3 p,out vec4 c){
    if(id<.5) burst(s,p,c); else if(id<1.5) spark(s,p,c); else if(id<2.5) loops(s,p,c); else if(id<3.5) streaks(s,p,c); else if(id<4.5) network(s,p,c); else lattice(s,p,c);
  }
  void shape(float id,vec4 s,out vec3 p,out vec4 c){
    if(id<5.5){one(id,s,p,c); return;}
    float n=floor(fract(s.w*7.31+s.x*3.17)*max(1.,uN)); vec4 sat=vec4(0.); float w=0.;
    for(int i=0;i<6;i++) if(float(i)==n){sat=uSat[i]; w=uW[i];}
    one(sat.w,s,p,c);
    if(id>6.5){                                          // the council at work: a small copy of each head, the busy one larger and brighter
      p=vec3(sat.xy,0.)+p*sat.z; c.a*=mix(.42,1.15,w);
      if(s.z<.07){p=mix(vec3(0.),vec3(sat.xy,0.)*.8,fract(s.y+uT*.35)); c.a=.7*max(w,0.);}   // and a thread from it to the middle
    }else{                                               // the answer: every head's particles in one turning cluster
      float r=.34+.66*pow(s.y,.6), a=s.z+uT*.05/(r+.25); p=ball(a,s.w)*r*(.95+.05*sin(uT*1.4+s.x*9.)); p=rx(p,.35); c.a=.35+.55*s.x;
    }
  }
  void main(){
    vec3 p,q; vec4 c,d; shape(uA,aS,p,c);
    if(uMix>0.){ shape(uB,aS,q,d); float e=smoothstep(0.,1.,clamp(uMix*1.3-aS.w*.3,0.,1.)), arc=sin(e*3.14159);
      p=mix(p,q,e); p+=ball(aS.y,aS.z)*arc*.16; c=mix(c,d,e); }
    p*=1.+uLevel*(.10+.22*aS.z); vec3 mv=p*uScale-uEye; gl_Position=vec4(2.7475*mv.x/uAspect,2.7475*mv.y,-1.004*mv.z-.2004,-mv.z);   // a 40 degree lens
    float fade=clamp((mv.z+7.8)/2.6,.25,1.); gl_PointSize=(1.7+2.6*aS.z*aS.z+3.2*step(.985,aS.x*.5+aS.w*.5))*uPix*(1.+uLevel*.9)*(6.4/-mv.z);
    vC=vec4(c.rgb,c.a*fade*uGain*(.62+uLevel*.7));
  }`;
const FRAGMENT = 'precision mediump float; varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.5,.12,d)); }';
// How much is drawn, best first. It steps down by itself when frames come late.
const LEVELS = [{ n: 9000, dpr: 2 }, { n: 6500, dpr: 1.5 }, { n: 4500, dpr: 1.25 }, { n: 2800, dpr: 1 }], MORPH = 800; let level = 0;

function program(gl) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX()], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}
/** A canvas that draws for as long as it is on the page. plan() says what to be: { form, heads }. Falls back to the plain ring. */
export function cloud(plan, { small = false } = {}) {
  const c = document.createElement('canvas'); c.className = 'cloud'; c.setAttribute('aria-hidden', 'true');
  let gl, p; try { gl = c.getContext('webgl', { alpha: true, antialias: false }); p = gl && program(gl); } catch {} if (!p) return orb();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, seed = new Float32Array(LEVELS[0].n * 4).map(() => Math.random()), at = {};
  const u = n => at[n] ??= gl.getUniformLocation(p, n); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, 'aS'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.clearColor(0, 0, 0, 0);
  const sat = new Float32Array(24), weight = new Float32Array(6); let count = 0, A = plan().form, B = A, since = 0, time = 2, prev = 0, loud = 0, seen = false, sum = 0, frames = 0, late = 0;
  const frame = now => {
    if (!c.isConnected) { if (!seen) requestAnimationFrame(frame); else gl.getExtension('WEBGL_lose_context')?.loseContext(); return; }
    seen = true; still ? setTimeout(() => requestAnimationFrame(frame), 300) : requestAnimationFrame(frame);
    const w = c.clientWidth, h = c.clientHeight; if (document.hidden || !w || !h) { prev = 0; return; }
    const L = LEVELS[level], d = Math.min(devicePixelRatio || 1, L.dpr), W = Math.round(w * d), H = Math.round(h * d), dt = prev ? Math.min(100, now - prev) : 16;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; gl.viewport(0, 0, W, H); }
    const want = plan(); loud += (orbLevel(now) - loud) * (still ? 1 : .12); if (!still) time += dt / 1000 * (1 + loud * 1.4);
    if (!since && want.form !== A) { B = want.form; since = now; }          // one change at a time: a new wish waits for this one to land
    let mix = 0; if (since) { mix = still ? 1 : Math.min(1, (now - since) / MORPH); if (mix === 1) { A = B; mix = 0; since = 0; } }
    const heads = want.heads ?? [];
    if (heads.length) { const fresh = !count, k = fresh || still ? 1 : .09; count = heads.length; heads.forEach((x, i) => { const q = Math.PI / 2 + i * Math.PI * 2 / count + (still ? 0 : now / 16000), to = [count < 2 ? 0 : Math.cos(q) * .86, count < 2 ? 0 : Math.sin(q) * .86, x.on > 0 ? .46 : .34]; to.forEach((v, j) => { sat[i * 4 + j] += (v - sat[i * 4 + j]) * k; }); sat[i * 4 + 3] = x.form; weight[i] += (x.on - weight[i]) * k; }); }
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [n, v] of Object.entries({ uT: time, uLevel: loud, uPix: d * (small ? Math.min(.8, .35 + h / 900) : Math.min(1.6, Math.max(.8, h / 620))), uGain: small ? .7 : 1.2, uMix: mix, uA: A, uB: B, uN: Math.max(1, count), uAspect: w / h, uScale: 1 + loud * .07 })) gl.uniform1f(u(n), v);
    gl.uniform3f(u('uEye'), 0, small ? 0 : -.18, small ? 4.5 : Math.min(7.6, Math.max(5.6, 9.6 * h / w))); gl.uniform4fv(u('uSat'), sat); gl.uniform1fv(u('uW'), weight); gl.drawArrays(gl.POINTS, 0, small ? Math.min(L.n, Math.round(h * 16)) : L.n);
    if (prev && now - prev < 100) { sum += now - prev; if (++frames >= 90) { late = sum / frames > 20 ? late + 1 : 0; sum = frames = 0; if (late > 1 && level < LEVELS.length - 1) { late = 0; level++; } } }
    prev = now;
  };
  requestAnimationFrame(frame); return c;
}
