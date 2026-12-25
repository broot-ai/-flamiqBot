/* Две 3D-сцены: пламя, пока серия жива, и кубик льда с двумя фото, когда она прервалась.
   Обе крутятся пальцем, мышью и стрелками. */
import { FLAME, ICE, FREE, FROZEN } from './shaders.js';
export const NAMES = { 3: 'Огонёк', 7: 'Золотое пламя', 14: 'Розовое пламя', 30: 'Алый костёр', 50: 'Белый жар', 100: 'Голубое пламя', 200: 'Медное пламя', 365: 'Фиолетовое пламя' };
/* От тени к свету. Медь горит зелёным, поэтому «Медное пламя» изумрудное */
export const HUES = {
  3: ['#5c0002', '#d8300a', '#ff7a14', '#ffc62e', '#fff6cc'], 7: ['#5a2a00', '#c87405', '#ffb31a', '#ffe063', '#fffbe0'], 14: ['#5a0030', '#d01470', '#ff4fa0', '#ff9fcb', '#fff0f7'], 30: ['#3a0008', '#a00014', '#ee1c2a', '#ff6a5a', '#ffe2d8'],
  50: ['#6b5a52', '#c4ab9c', '#f3e2d6', '#fffaf4', '#ffffff'], 100: ['#04135e', '#0d47d8', '#2f9bff', '#8fdcff', '#f0fcff'], 200: ['#003a22', '#00915a', '#1fd98c', '#8dffc8', '#f0fff8'], 365: ['#26065e', '#6a22d6', '#a45bff', '#d6b0ff', '#faf2ff'] };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/* Картинка награды: во льду или уже на свободе */
export const award = (n, free, cls = '') => `<img class="${cls}" src="/award/${free ? 'f' : 'i'}${n}.webp" alt="" draggable="false">`;
export const icon = (cls = 'fl', n = 0, heat = 1) => `<img class="${cls}${n ? ' a' + n : ''}" src="/flame.webp" alt="" draggable="false"${heat < 1 ? ` style="filter:grayscale(${(1 - heat).toFixed(2)}) brightness(${(.75 + .25 * heat).toFixed(2)})"` : ''}>`;

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, CAM = 6;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];

function make(sc) {
  const stage = document.createElement('div'); stage.className = 'flame'; stage.tabIndex = 0; stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', sc.label);
  const cv = document.createElement('canvas'), fx = document.createElement('canvas'), g2 = fx.getContext('2d'); stage.append(cv, fx);
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const fallback = () => { stage.innerHTML = sc.fallback; };
  let val = sc.start, want = sc.start, src = null;
  if (!gl) { fallback(); return { el: stage, mat: null, onTick() {}, face() {}, down() {}, drag() {}, drop() {}, ready: () => false, rest: () => true, dye() {}, set() {}, kick() {}, picture() {}, async snap() { return null; } }; }
  const full = Math.min(devicePixelRatio || 1, 2);
  let prog, uRes, uRot, uT, uV, uC, hue = sc.hue ? 3 : 0, low = full * (sc.low || 1), scale = sc.still ? full : low, dirty = true, slow = 0, ready = false;
  const spots = sc.spots, proj = v => { const k = 1 / ((CAM - v[2]) * sc.F); return [.5 + v[0] * k * .5, .5 - (v[1] * k) * .5]; };
  function star(x,y,r,a){const c=sc.star;
    const gr=g2.createRadialGradient(x,y,0,x,y,r*1.7);
    gr.addColorStop(0,`rgba(${c[0]},${.85*a})`);gr.addColorStop(.4,`rgba(${c[1]},${.5*a})`);gr.addColorStop(1,`rgba(${c[2]},0)`);
    g2.fillStyle=gr;g2.beginPath();g2.arc(x,y,r*1.7,0,7);g2.fill();
    g2.beginPath();
    const q=.13*r;g2.moveTo(x,y-r);
    g2.quadraticCurveTo(x+q,y-q,x+r,y);g2.quadraticCurveTo(x+q,y+q,x,y+r);
    g2.quadraticCurveTo(x-q,y+q,x-r,y);g2.quadraticCurveTo(x-q,y-q,x,y-r);
    g2.lineJoin='round';g2.lineWidth=r*.075;g2.fillStyle=g2.strokeStyle=`rgba(255,255,255,${a})`;g2.fill();g2.stroke();
  }
  function tex(unit, name, mip) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(prog, name), unit); return t;
  }
  function build() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, sc.fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return fallback(); }
    gl.useProgram(prog); [uRes, uRot, uT, uV, uC] = ['res', 'rot', 'T', sc.value, 'C[0]'].map(k => gl.getUniformLocation(prog, k));
    sc.textures(gl, tex, () => src, prog); ready = dirty = true;
  }
  function size() {
    const w = stage.clientWidth; if (!w) return;
    cv.width = cv.height = Math.round(w * scale); fx.width = fx.height = Math.round(w * Math.min(devicePixelRatio || 1, 3)); dirty = true;
  }
  let go = null, tick = null; let yaw = calm || sc.remote ? sc.TURN : sc.TURN - 3.4, pit = sc.HOME, vy = 0, vp = 0, held = false, idle = 9;
  const mat = () => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pit), s = Math.sin(pit); return [a, 0, b, s * b, c, -s * a, -c * b, s, c * a]; };
  const dye = () => { if (hue) gl.uniform3fv(uC, HUES[hue].flatMap(rgb)); };
  function sparkle(m, t) {
    const W = fx.width; g2.clearRect(0, 0, W, W); sc.air?.(g2, t, W);
    for (const s of spots) {
      const n = mul(m, s.n), q = proj(mul(m, s.p)); let r;
      if (s.big) r = ss(sc.big[0], sc.big[1], n[2]) * sc.big[2] * (calm ? 1 : .93 + .07 * Math.sin(t * 2.2));
      else r = ss(.55, .85, n[2]) * Math.max(0, 1 - Math.abs(n[0] - .25 * Math.sin(s.ph * 3)) * 2.2) * sc.small * (calm ? .6 : Math.pow(.5 + .5 * Math.sin(t * 3 + s.ph), 3));
      r *= sc.shine(val); if (r > .004) star(q[0] * W, q[1] * W, r * W, Math.min(1, r * 40));
    }
  }
  function step(dt) {
    if (held) return; idle += dt;
    if (sc.free) { vy *= Math.exp(-dt * 1.9); vp += ((sc.HOME - pit) * 14 - vp * 6) * dt; yaw += vy * dt; pit += vp * dt; if (go !== null) { yaw += (go - yaw) * (1 - Math.exp(-dt * 6)); if (Math.abs(go - yaw) < .004) go = null; } if (Math.abs(vy) < .01 && Math.abs(vp) + Math.abs(sc.HOME - pit) < .002) { vy = vp = 0; pit = sc.HOME; } return; }
    const pull = ss(.25, 1.3, idle), q = Math.PI * 2, ty = Math.round((yaw - sc.TURN + vy * .25) / q) * q + sc.TURN;
    vy += ((ty - yaw) * 6 * pull - vy * (1.5 + 3.2 * pull)) * dt; vp += ((sc.HOME - pit) * 14 * Math.max(.35, pull) - vp * (3 + 3 * pull)) * dt;
    yaw += vy * dt; pit += vp * dt;
    if (Math.abs(vy) + Math.abs(vp) + Math.abs(ty - yaw) + Math.abs(sc.HOME - pit) < .002) { yaw = sc.wrap ? sc.TURN : ty; pit = sc.HOME; vy = vp = 0; }
  }
  let last = 0, py, pp, odd = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || document.hidden || !stage.isConnected) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(raw, .033); last = now; step(dt);
    if (Math.abs(want - val) > .002) { val = calm ? want : val + (want - val) * (1 - Math.exp(-dt * 2.2)); dirty = true; }
    const move = yaw !== py || pit !== pp; odd = !odd;
    if (sc.still) { const w = move || held ? low : full; if (w !== scale) { scale = w; size(); } }
    if (move || dirty || (odd && !calm && !sc.still)) {
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uRes, cv.width, cv.height); gl.uniformMatrix3fv(uRot, true, mat()); if (uT) gl.uniform1f(uT, calm ? 0 : now / 1000 % 6283); gl.uniform1f(uV, val); dye(); gl.drawArrays(gl.TRIANGLES, 0, 3);
      /* если телефон не успевает, немного снижаем разрешение */
      if (move && !dirty && raw < .2) { slow = raw > .024 ? slow + 1 : Math.max(0, slow - 1); if (slow > 20 && low > .8) { low *= .82; slow = 0; if (!sc.still) { scale = low; size(); return; } } }
      dirty = false; py = yaw; pp = pit;
    }
    sparkle(mat(), calm ? .7 : now / 1000); tick?.(mat(), vy, now / 1000);
  }
  let id = null, lx, ly, lt;
  const down = e => { held = true; go = null; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; vy = vp = 0; };
  const drag = e => {
    const k = 3.4 / stage.clientWidth, dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k, dt = Math.max(.004, (e.timeStamp - lt) / 1000);
    yaw += dx; pit += dy * (1 - ss(.7, 1.5, Math.abs(pit)) * (dy * pit > 0 ? 1 : 0));
    vy = vy * .6 + dx / dt * .4; vp = vp * .6 + dy / dt * .4; lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
  };
  const drop = e => { held = false; idle = 0; if (e.timeStamp - lt > 90) vy = vp = 0; vy = Math.max(-14, Math.min(14, vy)); vp = Math.max(-6, Math.min(6, vp)); };
  const up = e => { if (e.pointerId !== id) return; id = null; drop(e); };
  if (!sc.remote) {
    stage.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; stage.setPointerCapture(id); down(e); });
    stage.addEventListener('pointermove', e => { if (e.pointerId === id) drag(e); });
  }
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(k, up);
  stage.addEventListener('keydown', e => { const k = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (k) { e.preventDefault(); vy += k[0]; vp += k[1]; idle = 0; } });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); cv.addEventListener('webglcontextrestored', build);
  new ResizeObserver(size).observe(stage);
  sc.load().then(() => { build(); size(); requestAnimationFrame(t => { last = t; frame(t); }); }).catch(e => { console.error(e); fallback(); });
  const matAt = y => { const s = [yaw, pit]; yaw = y; pit = sc.HOME; const m = mat(); [yaw, pit] = s; return m; };
  return { matAt, el: stage, down, drag, drop, mat, proj, onTick(f) { tick = f; }, face(a) { const t = a - Math.PI / 2; go = yaw + Math.atan2(Math.sin(t - yaw), Math.cos(t - yaw)); }, F: sc.F, CAM, ready: () => ready, rest: () => !held && !vy && !vp && yaw === sc.TURN && pit === sc.HOME, dye(n) { hue = n; yaw = sc.TURN; pit = sc.HOME; vy = vp = 0; dirty = true; }, set(v) { want = v; }, kick() { if (!calm) { vy = 9; idle = 0; } }, picture(c) { src = c; if (ready) { sc.upload(gl, c); dirty = true; } },
    /* Кадр для сторис: рисуем в нужном размере и сразу возвращаем экранный */
    async snap(px, v, asIs) {
      for (let i = 0; i < 60 && !ready; i++) await new Promise(r => setTimeout(r, 100)); if (!ready) return null;
      const s = [yaw, pit]; if (!asIs) { yaw = sc.TURN; pit = sc.HOME; } else if (typeof asIs === 'object') { yaw = asIs.yaw; pit = sc.HOME; } cv.width = cv.height = px; gl.viewport(0, 0, px, px); gl.uniform2f(uRes, px, px); gl.uniformMatrix3fv(uRot, true, mat()); gl.uniform1f(uV, v); dye(); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(cv, 0, 0); [yaw, pit] = s; size(); return c;
    } };
}

let sdf, glow;
function flameSpots() {
  const spots=[];
  for(const z of[1,-1]){
    spots.push({p:[.47,.22,z*.14],n:[0,0,z],big:1,ph:0});
    [[.02,.93],[-.48,.36],[-.62,-.25],[.63,-.30],[.12,-.93],[-.12,.55]].forEach(([x,y],i)=>
      spots.push({p:[x,y,z*.10],n:[x*.5,y*.2,z*.9],ph:i*2.3+z}))}
  return spots;
}
const fireScene = {
  label: 'Огонёк. Вращается пальцем', fallback: icon('still'), fs: FLAME, value: 'lit', start: 0, F: .24, HOME: .06, TURN: -.30, star: ['255,240,190', '255,190,90', '255,120,40'], big: [.74, .90, .07], small: .055, shine: v => ss(.35, .9, v), spots: flameSpots(),
  async load() {
    const img = new Image(); img.src = '/flame-glow.jpg';
    const [b] = await Promise.all([fetch('/flame.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), img.decode()]);
    const d = new DataView(b); sdf = new Float32Array(b.byteLength / 2); for (let i = 0; i < sdf.length; i++) sdf[i] = d.getInt16(i * 2, true) / 20000; glow = img;
  },
  textures(gl, tex) {
    tex(0, 'sdf'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 168, 224, 0, gl.RED, gl.FLOAT, sdf);
    tex(1, 'glow'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glow);
  }
};
function iceSpots() {
  const spots=[];
  for(let i=0;i<4;i++){const c=Math.cos(i*Math.PI/2),d=Math.sin(i*Math.PI/2),R=(x,y,z)=>[x*c+z*d,y,-x*d+z*c];
    // большая на верхнем углу, мелкие на рёбрах и гранях
    spots.push({p:R(-.62,.63,.68),n:R(.05,.24,.97),big:1,ph:0});
    [[-.30,.70,.68],[.70,-.10,.68],[-.35,-.25,.72],[.30,-.62,.70],[.15,.72,.2]].forEach((v,k)=>
      spots.push({p:R(...v),n:R(v[0]*.4,.35,.85),ph:i*1.7+k*2.3}))}
  return spots;
}
const puff=document.createElement('canvas');puff.width=puff.height=128;{const c=puff.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(226,242,252,.55)');g.addColorStop(.5,'rgba(214,234,248,.20)');g.addColorStop(1,'rgba(210,232,248,0)');c.fillStyle=g;c.fillRect(0,0,128,128)}
function mist(g2,t,W){for(let i=0;i<22;i++){const a=i*2.399,life=((t*.075+i*.618)%1+1)%1,side=Math.sin(a*3.1);
  const x=.5+side*(.20+.20*life)+.03*Math.sin(t*.5+a),y=.70+.02*Math.cos(a)+.17*Math.sqrt(life),r=(.10+.13*life)*(.8+.4*Math.abs(Math.cos(a)));
  g2.globalAlpha=.50*Math.sin(Math.PI*life);g2.drawImage(puff,(x-r)*W,(y-r*.55)*W,2*r*W,1.1*r*W)}
  // ледяная пыль в воздухе
  for(let i=0;i<16;i++){const l=((t*.05+i*.618)%1+1)%1,x=.12+.76*((i*.382)%1)+.02*Math.sin(t+i),y=.14+.74*l;
    g2.globalAlpha=.75*Math.sin(Math.PI*l)*Math.pow(.5+.5*Math.sin(t*2.3+i*2),2);g2.fillStyle='#e9f7ff';g2.beginPath();g2.arc(x*W,y*W,W*.0022*(1+i%3*.5),0,7);g2.fill()}
  g2.globalAlpha=1}
const iceScene = {
  label: 'Кубик льда с вашими фотографиями. Вращается пальцем', fallback: '<div class="still iced">🧊</div>', fs: ICE, value: 'cold', start: 0, still: true, F: .226, HOME: .20, TURN: -.28, star: ['235,250,255', '150,220,255', '110,200,255'], big: [.80, .95, .055], small: .034, shine: () => 1, spots: iceSpots(),
  air: (g2, t, W) => mist(g2, calm ? 3 : t, W), async load() {},
  textures(gl, tex, src) { tex(0, 'pic', true); if (src()) this.upload(gl, src()); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 130, 160, 255])); },
  upload(gl, c) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
};
/* Награды: те же сцены, но с палитрой. Жест приходит снаружи, от плитки в сетке */
const load = async () => { if (!sdf) await fireScene.load(); };
const freeScene = { ...fireScene, label: 'Награда. Вращается пальцем', fs: FREE, star: ['255,255,255', '255,255,255', '255,255,255'], hue: true, remote: true, wrap: true, start: 1, TURN: -.30, load, still: false };
const frozenScene = { ...iceScene, label: 'Огонёк во льду. Вращается пальцем', fs: FROZEN, low: .75, hue: true, remote: true, wrap: true, start: .55, load, textures(gl, tex) { fireScene.textures(gl, tex); } };
let W, Z;
export const awardScene = free => free ? W ||= make(freeScene) : Z ||= make(frozenScene);
/* Стеклянная ёлка: крутится свободно и остаётся там, где её оставили */
const GLINT = [], LAMP = [];
[[.27, .37, 2, 4, .95], [-.03, .525, 3, 6, 2.05], [-.35, .675, 4, 9, 1.0], [-.70, .82, 5, 11, 1.75]].forEach(([b, R, n, m, o], t) => {
  for (let i = 0; i < n; i++) { const a = o + i / n * 2 * Math.PI; GLINT.push([Math.cos(a) * R * .93, b + .07, Math.sin(a) * R * .93]); }
  for (let i = 0; i < m; i++) { const a = o + .5 + (i + (i % 2) * .18) / m * 2 * Math.PI, k = .60 + .10 * (i % 2); LAMP.push([Math.cos(a) * R * k, b + .17 + .05 * (i % 2), Math.sin(a) * R * k, LAMP.length]); } });
let TREE;
const treeSpots = () => [...[1, -1].map(z => ({ p: [-.075 * z, .955, z * .085], n: [0, 0, z], big: 1, ph: 0 })), ...GLINT.map((b, i) => { const l = Math.hypot(b[0], b[2]), n = [b[0] / l, b[2] / l]; return { p: [b[0] + n[0] * .06 - n[1] * .03, b[1] + .045, b[2] + n[1] * .06 + n[0] * .03], n: [n[0], .1, n[1]], ph: i * 2.3 }; })];
let X;
export async function treeScene() {
  TREE ||= (await import('./tree-shader.js')).TREE;
  return X ||= make({ label: 'Новогодняя 3D-ёлка. Вращается пальцем', fallback: '<div class="still iced">🎄</div>', fs: TREE, value: 'none', start: 1, free: true, low: .82, F: .190, HOME: .15, TURN: 0, star: ['255,255,235', '255,240,170', '255,225,120'], big: [.74, .90, .034], small: .05, shine: () => 1, spots: treeSpots(), async load() {},
    textures(gl, tex, src, prog) { gl.uniform4fv(gl.getUniformLocation(prog, 'lamp'), LAMP.flat()); } });
}
/* По одной сцене на приложение: при смене экрана они переезжают на новое место */
let F, I;
export function flame(place, heat) { F ||= make(fireScene); place.replaceChildren(F.el); F.set(heat); return F; }
export async function snapCube(pic, px, cold) { I ||= make(iceScene); I.picture(pic); return I.snap(px, cold); }
export function cube(place, cold, canvas) { I ||= make(iceScene); place.replaceChildren(I.el); I.set(cold); I.picture(canvas); return I; }
