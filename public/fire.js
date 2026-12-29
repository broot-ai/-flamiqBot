import { L as $t } from './lang.js';
/* Две 3D-сцены: пламя, пока серия жива, и кубик льда с двумя фото, когда она прервалась.
   Обе крутятся пальцем, мышью и стрелками. */
import { FLAME, ICE, FREE, FROZEN } from './shaders.js';
import { TONES } from './tone.js';
export { TONES };
export const NAMES = { 3: $t('Огонёк'), 7: $t('Золотое пламя'), 14: $t('Розовое пламя'), 30: $t('Алый костёр'), 50: $t('Белый жар'), 100: $t('Голубое пламя'), 200: $t('Медное пламя'), 365: $t('Фиолетовое пламя') };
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
  const cv = document.createElement('canvas'), fx = document.createElement('canvas'), g2 = fx.getContext('2d'); const bk = sc.back && document.createElement('canvas'), gb = bk?.getContext('2d'); stage.append(...(bk ? [bk] : []), cv, fx);
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const fallback = () => { stage.innerHTML = sc.fallback; };
  let val = sc.start, want = sc.start, src = null;
  if (!gl) { fallback(); return { el: stage, mat: null, onTick() {}, face() {}, down() {}, drag() {}, drop() {}, ready: () => false, rest: () => true, dye() {}, tone() {}, set() {}, kick() {}, mood() {}, picture() {}, async snap() { return null; } }; }
  const full = Math.min(devicePixelRatio || 1, 2);
  let prog, uRes, uRot, uT, uV, uC, uB, uTone, tint = [0, 0, 0, 0], hue = sc.hue ? 3 : 0, tn = 'fire', low = full * (sc.low || 1), scale = sc.still ? full : low, dirty = true, slow = 0, lag = 0, ready = false;
  const spots = sc.spots, proj = v => { const k = 1 / ((CAM - v[2]) * sc.F); return [.5 + v[0] * k * .5, .5 - (v[1] * k - (sc.dy || 0)) * .5]; };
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
    gl.useProgram(prog); [uRes, uRot, uT, uV, uC, uB, uTone] = ['res', 'rot', 'T', sc.value, 'C[0]', 'blink', 'tint'].map(k => gl.getUniformLocation(prog, k));
    sc.textures(gl, tex, () => src, prog); ready = dirty = true;
  }
  function size() {
    const w = stage.clientWidth; if (!w) return;
    cv.width = cv.height = Math.round(w * scale); fx.width = fx.height = Math.round(w * Math.min(devicePixelRatio || 1, 3)); if (bk) bk.width = bk.height = Math.round(w * Math.min(devicePixelRatio || 1, 1.5)); dirty = true;
  }
  let go = null, tick = null; let yaw = calm || sc.remote ? sc.TURN : sc.TURN - 3.4, pit = sc.HOME, vy = 0, vp = 0, held = false, idle = 9;
  const mat = () => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pit), s = Math.sin(pit); return [a, 0, b, s * b, c, -s * a, -c * b, s, c * a]; };
  const dye = (wink = 0) => { if (hue) gl.uniform3fv(uC, HUES[hue].flatMap(rgb)); if (uTone) gl.uniform4fv(uTone, tint); if (uB) gl.uniform1f(uB, wink); sc.paint?.(gl, tn); };
  function sparkle(m, t) {
    const W = fx.width; g2.clearRect(0, 0, W, W); sc.air?.(g2, t, W, m, proj); if (bk) sc.back(gb, m, t, bk.width, proj);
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
    /* crisp: в покое рисуем в полном разрешении. Телефон не успевает — остаёмся на обычном */
    if (sc.crisp) { if (scale === full && full > low && raw > .045 && raw < .3 && ++lag > 12) sc.crisp = false; const w = move || held || !sc.crisp ? low : full; if (w !== scale) { scale = w; size(); } }
    if (move || dirty || (odd && !calm && !sc.still)) {
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uRes, cv.width, cv.height); gl.uniformMatrix3fv(uRot, true, mat()); if (uT) gl.uniform1f(uT, calm ? 0 : now / 1000 % 6283); gl.uniform1f(uV, val); dye(calm ? 0 : sc.wink?.(now / 1000)); gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  return { matAt, el: stage, down, drag, drop, mat, proj, onTick(f) { tick = f; }, face(a) { const t = a - Math.PI / 2; go = yaw + Math.atan2(Math.sin(t - yaw), Math.cos(t - yaw)); }, F: sc.F, CAM, ready: () => ready, mood(o) { sc.mood?.(o); }, rest: () => !held && !vy && !vp && yaw === sc.TURN && pit === sc.HOME, tone(k) { tn = TONES[k] ? k : 'fire'; const t = TONES[k] || TONES.fire; tint = [...t.slice(1, 4), t[6] || 0]; dirty = true; }, dye(n) { hue = n; yaw = sc.TURN; pit = sc.HOME; vy = vp = 0; dirty = true; }, set(v) { want = v; }, kick() { if (!calm) { vy = 9; idle = 0; } }, picture(c) { src = c; if (ready) { sc.upload(gl, c); dirty = true; } },
    /* Кадр для сторис: рисуем в нужном размере и сразу возвращаем экранный */
    async snap(px, v, asIs) {
      for (let i = 0; i < 60 && !ready; i++) await new Promise(r => setTimeout(r, 100)); if (!ready) return null;
      const s = [yaw, pit]; if (!asIs) { yaw = sc.TURN; pit = sc.HOME; } else if (typeof asIs === 'object') { yaw = asIs.yaw; pit = sc.HOME; } cv.width = cv.height = px; gl.viewport(0, 0, px, px); gl.uniform2f(uRes, px, px); gl.uniformMatrix3fv(uRot, true, mat()); gl.uniform1f(uV, v); if (sc.value === 'lit' && uT) gl.uniform1f(uT, 0); dye(); gl.drawArrays(gl.TRIANGLES, 0, 3);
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
  label: $t('Огонёк. Вращается пальцем'), fallback: icon('still'), fs: FLAME, value: 'lit', start: 0, F: .24, HOME: .06, TURN: -.30, star: ['255,240,190', '255,190,90', '255,120,40'], big: [.74, .90, .07], small: .055, shine: v => ss(.35, .9, v), spots: flameSpots(),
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
  label: $t('Кубик льда с вашими фотографиями. Вращается пальцем'), fallback: '<div class="still iced">🧊</div>', fs: ICE, value: 'cold', start: 0, still: true, F: .226, HOME: .20, TURN: -.28, star: ['235,250,255', '150,220,255', '110,200,255'], big: [.80, .95, .055], small: .034, shine: () => 1, spots: iceSpots(),
  air: (g2, t, W) => mist(g2, calm ? 3 : t, W), async load() {},
  textures(gl, tex, src) { tex(0, 'pic', true); if (src()) this.upload(gl, src()); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([90, 130, 160, 255])); },
  upload(gl, c) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
};
/* Награды: те же сцены, но с палитрой. Жест приходит снаружи, от плитки в сетке */
const load = async () => { if (!sdf) await fireScene.load(); };
const freeScene = { ...fireScene, label: $t('Награда. Вращается пальцем'), fs: FREE, star: ['255,255,255', '255,255,255', '255,255,255'], hue: true, remote: true, wrap: true, start: 1, TURN: -.30, load, still: false };
const frozenScene = { ...iceScene, label: $t('Огонёк во льду. Вращается пальцем'), fs: FROZEN, low: .75, hue: true, remote: true, wrap: true, start: .55, load, textures(gl, tex) { fireScene.textures(gl, tex); } };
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
  return X ||= make({ label: $t('Новогодняя 3D-ёлка. Вращается пальцем'), fallback: '<div class="still iced">🎄</div>', fs: TREE, value: 'none', start: 1, free: true, low: .82, F: .190, HOME: .15, TURN: 0, star: ['255,255,235', '255,240,170', '255,225,120'], big: [.74, .90, .034], small: .05, shine: () => 1, spots: treeSpots(), async load() {},
    textures(gl, tex, src, prog) { gl.uniform4fv(gl.getUniformLocation(prog, 'lamp'), LAMP.flat()); } });
}
/* По одной сцене на приложение: при смене экрана они переезжают на новое место */
let F, I;
/* Огонёк с глазами. Горит — весёлый, гаснет — серый, с дымом и угольками. Файлы загружаются, только когда он понадобился */
const kidTex = n => ({
  async load() { const m = new Image(); m.src = `/kid-${n}-pic.webp`; const [b] = await Promise.all([fetch(`/kid-${n}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), m.decode()]);
    const d = new DataView(b); this.geo = new Float32Array(192 * 248 * 4); for (let i = 0; i < 192 * 248; i++) for (let k = 0; k < 3; k++) this.geo[i * 4 + k] = d.getInt16((i * 3 + k) * 2, true) / 20000; this.pic = m; },
  textures(gl, tex) { tex(0, 'geo'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 192, 248, 0, gl.RGBA, gl.FLOAT, this.geo); tex(1, 'pic', true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.pic); gl.generateMipmap(gl.TEXTURE_2D); } });
const kidSpots = l => l.flatMap(([x, y, z], i) => [1, -1].map(k => ({ p: [x, y, z * k], n: [x * .4, y * .2, k], ph: i * 2.3 + k })));
let smokePuff;
function smoke(g, m, t, W, proj, from = [[[.14, .90, 0], 34, .11, .055, .040, 0], [[.50, .10, 0], 26, .085, .05, .034, 2.4], [[-.44, .42, 0], 18, .10, .035, .024, 4.1]]) {
  if (!smokePuff) { smokePuff = document.createElement('canvas'); smokePuff.width = smokePuff.height = 96; const c = smokePuff.getContext('2d'), r = c.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, 'rgba(142,142,150,.50)'); r.addColorStop(.55, 'rgba(142,142,150,.20)'); r.addColorStop(1, 'rgba(142,142,150,0)'); c.fillStyle = r; c.fillRect(0, 0, 96, 96); }
  g.clearRect(0, 0, W, W);
  for (const [P, n, sp, am, sz, sd] of from) {
    const q = proj(mul(m, P));
    for (let i = 0; i < n; i++) { const l = ((t * sp + i / n + sd) % 1 + 1) % 1, x = q[0] + am * l * 2 * Math.sin(l * 7 - t * .9 + sd) + .02 * l, y = q[1] + .03 - l * .34, r = sz * (.45 + 1.7 * l);
      g.globalAlpha = .62 * Math.pow(Math.sin(Math.PI * Math.min(1, l * 1.02)), 1.2) * (1 - l * .45) * Math.max(0, Math.min(1, y * 7)); g.drawImage(smokePuff, (x - r) * W, (y - r) * W, 2 * r * W, 2 * r * W); } }
  g.globalAlpha = 1;
}
const KID = { fallback: '<img class="still" src="/kid.webp" alt="">', start: 1, HOME: .05, TURN: -.10, big: [1, 2, 0], shine: () => 1 };
const kids = {
  live: () => ({ ...KID, ...kidTex('live'), label: $t('Огонёк с глазами. Вращается пальцем'), value: 'lit', F: .196, small: .055, star: ['255,240,190', '255,190,90', '255,120,40'], spots: kidSpots([[-.02, .72, .10], [-.40, .10, .30], [.50, .36, .10], [.62, -.22, .12], [-.62, -.60, .10], [.64, -.66, .12], [-.30, -.80, .30], [.28, -.84, .30], [.31, .42, .07]]),
    wink(t) { const b = t % 4.3, q = b < .32 ? b : b > .5 && b < .8 && (t / 4.3 | 0) % 3 === 1 ? b - .5 : 9; return q > .32 ? 0 : Math.sin(Math.PI * q / .32); } }),
  sad: () => ({ ...KID, fallback: '<img class="still" src="/kid-out.webp" alt="">', ...kidTex('sad'), label: $t('Потухающий огонёк. Вращается пальцем'), value: 'none', F: .212, dy: .09, small: .018, star: ['255,255,255', '225,228,240', '200,205,220'], spots: kidSpots([[.02, .62, .08], [-.52, .02, .10], [.55, -.55, .12], [-.10, -.88, .30], [.40, .40, .10]]), back: smoke,
    wink(t) { const b = t % 5.2; return b > .95 ? 0 : Math.pow(Math.sin(Math.PI * b / .95), .7); } }) };
const KS = {};
/* Значок «Горит с 2026» из артефакта: огонёк, стеклянная линза, гирлянда и лента. Объём огонька тот же, что у Серийчика */
const HB = ['255,60,60', '70,255,110', '80,160,255', '255,130,245'];
function lamps(g, t, W, m, proj) {
  const TT = Math.PI * 2, c = t % (TT * 2) / TT, k = ss(.95, 1.05, c) * (1 - ss(1.92, 2, c));
  for (let i = 0; i < 28; i++) { const a = (i + .5) * TT / 28, v = ss(.35, .65, .5 + .5 * Math.sin(t * 4 + i % 2 * Math.PI)) * (1 - k) + ss(.45, .75, .5 + .5 * Math.sin(t * 6 - i * TT / 4)) * k;
    for (const s of [1, -1]) { const f = m[8] * s; if (f < .12 || v < .04 || s > 0 && a > Math.PI * 1.18 && a < Math.PI * 1.82) continue;
      const q = proj(mul(m, [Math.cos(a) * .918, Math.sin(a) * .918, s * .13])), x = q[0] * W, y = q[1] * W, r = .062 * W * (.6 + .4 * v), l = g.createRadialGradient(x, y, 0, x, y, r), h = HB[i % 4];
      l.addColorStop(0, `rgba(${h},${.55 * v * f})`); l.addColorStop(.35, `rgba(${h},${.26 * v * f})`); l.addColorStop(1, `rgba(${h},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
}
/* Серийчик в стеклянных рожках */
let HN;
export function hornScene() {
  const k = kids.live(), tx = kidTex('live');
  return HN ||= make({ ...k, label: $t('Серийчик в стеклянных рожках. Вращается пальцем'), fallback: '<img class="still" src="/map/g-horns.webp" alt="">', value: 'none', F: .212, TURN: -.16, wrap: true, small: .042,
    spots: [[-.42, -.10, .30], [.62, -.22, .12], [-.62, -.60, .10], [.28, -.84, .30], [.47, 1.02, .22], [-.70, .74, .24]].map(([x, y, z], i) => ({ p: [x, y, z], n: [x * .3, y * .15, 1], ph: i * 2.3 })),
    async load() { const [s] = await Promise.all([import('./horns-shader.js'), tx.load()]); this.fs = s.HORNS; },
    textures(gl, tex, src, prog) { tx.textures(gl, tex); gl.uniform1f(gl.getUniformLocation(prog, 'FOV'), this.F); gl.uniform1f(gl.getUniformLocation(prog, 'solo'), 0); } });
}
/* Серийчик в очках на зелёном стеклянном щите: страница «Это безопасно?» */
let SD;
export function shieldScene() {
  const k = kids.live(), tx = kidTex('live');
  return SD ||= make({ ...k, label: $t('Серийчик в очках на стеклянном щите. Вращается пальцем'), fallback: '<img class="still" src="/map/g-shield.webp" alt="">', value: 'none', F: .222, HOME: .04, TURN: -.12, wrap: true, small: .042,
    spots: [[-.80, .74, -.17], [.82, .20, -.17], [.02, -1.14, -.17], [-.42, -.42, .30], [.42, -.52, .30]].map(([x, y, z], i) => ({ p: [x, y, z], n: [x * .3, y * .15, 1], ph: i * 2.3 })), wink: () => 0,
    async load() { const [s] = await Promise.all([import('./shield-shader.js'), tx.load()]); this.fs = s.SHIELD; },
    textures(gl, tex, src, prog) { tx.textures(gl, tex); gl.uniform1f(gl.getUniformLocation(prog, 'FOV'), this.F); } });
}
/* Стеклянный знак «вход закрыт» */
let BN;
export function banScene() {
  return BN ||= make({ label: $t('Стеклянный знак «вход закрыт». Вращается пальцем'), fallback: '<img class="still" src="/map/g-ban.webp" alt="">', value: 'none', start: 1, F: .186, HOME: .05, TURN: -.16, wrap: true, star: ['255,235,230', '255,150,130', '255,70,60'], big: [1, 2, 0], small: .05, shine: () => 1,
    spots: [[-.56, .60, .20], [.80, .10, .20], [.10, -.80, .20], [-.80, -.18, .20], [.24, -.20, .20]].map(([x, y, z], i) => ({ p: [x, y, z], n: [x * .3, y * .15, 1], ph: i * 2.3 })),
    async load() { this.fs = (await import('./ban-shader.js')).BAN; }, textures(gl, tex, src, prog) { gl.uniform1f(gl.getUniformLocation(prog, 'FOV'), this.F); } });
}
/* Знак года: 2026 — медаль с лентой, 2027 — Серийчик в худи и золотые цифры-шары */
let BG;
export function badgeScene(y = 2026) {
  if (y === 2027) return first27(); const k = kids.live(), tx = kidTex('live');
  return BG ||= make({ ...k, label: $t('Значок «Горит с 2026». Вращается пальцем'), fallback: '<img class="still" src="/map/g-y26.webp" alt="">', value: 'none', F: .208, HOME: .06, TURN: -.22, wrap: true, small: .042, air: lamps,
    spots: [[-.27, .29, .36], [-.42, -.17, .24], [.20, -.35, .40], [.30, .42, .27], [-.70, .68, .09], [.78, -.60, .21]].map(([x, y, z]) => ({ p: [x, y, z], n: [x * .3, y * .2, 1], ph: x * 9 + y * 5 })),
    async load() {
      const [s, b] = await Promise.all([import('./badge-shader.js'), fetch('/badge-dig.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), tx.load()]);
      this.fs = s.BADGE; const d = new DataView(b); this.dig = new Float32Array(384 * 136); for (let i = 0; i < this.dig.length; i++) this.dig[i] = d.getInt16(i * 2, true) / 60000;
    },
    textures(gl, tex) { tex(2, 'dig'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 384, 136, 0, gl.RED, gl.FLOAT, this.dig); tx.textures(gl, tex); } });
}
/* Серийчик в худи. Одна сцена и для горящего, и для погасшего: огонь гаснет плавно, рука опускается, глаза закрываются */
let HD;
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), COAL = [.045, .04, .06], SNOW = [1, 1, 1], PAL = {};
const hoodPal = k => PAL[k] ||= k === 'fire' ? ['#0c090e', '#1a0c11', '#5c1408', '#cd3404', '#fa680a', '#ff9e1c', '#ffcd46', '#ffeb96'].flatMap(rgb) : (c => [mixc(COAL, c, .02), mixc(COAL, c, .07), mixc(COAL, c, .30), mixc(COAL, c, .76), c, mixc(c, SNOW, .34), mixc(c, SNOW, .64), mixc(c, SNOW, .88)].flat())(rgb(TONES[k][4]));
const hoodKit = () => ({ label: $t('Серийчик в худи. Вращается пальцем'), fallback: '<img class="still" src="/hood.webp" alt="">', value: 'lit', start: 1, F: .192, HOME: .04, TURN: 0, star: ['255,240,190', '255,190,90', '255,120,40'], big: [1, 2, 0], small: 0, shine: () => 0, spots: [], low: .9,
    async load() {
      const im = n => { const i = new Image(); i.src = `/${n}.webp`; return i.decode().then(() => i); }, [b, a, c] = await Promise.all([fetch('/hood.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), im('hood-pic'), im('hood-icon')]);
      const d = new DataView(b); this.geo = new Float32Array(b.byteLength / 2); for (let i = 0; i < this.geo.length; i++) this.geo[i] = d.getInt16(i * 2, true) / (i % 2 ? 8000 : 20000); this.pics = [a, c];
    },
    textures(gl, tex, src, prog) {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); tex(0, 'geo'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, 256, 256, 0, gl.RG, gl.FLOAT, this.geo);
      ['head', 'icon'].forEach((n, i) => { tex(i + 1, n, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.pics[i]); gl.generateMipmap(gl.TEXTURE_2D); });
      this.uF = gl.getUniformLocation(prog, 'F[0]'); gl.uniform3fv(gl.getUniformLocation(prog, 'hood'), rgb('#403c40'));
    },
    paint(gl, k) { this.k = k; gl.uniform3fv(this.uF, hoodPal(k)); },
    /* Искры над головой, а у погасшего вместо них дымок */
    air(g, t, W, m, proj) {
      if (this.out) return; g.fillStyle = `rgb(${hoodPal(this.k || 'fire').slice(15, 18).map(v => Math.round(v * 255))})`;
      for (let i = 0; i < 12; i++) { const r = x => i * x % 1, l = (t / 3 + r(.387)) % 1, q = proj(mul(m, [-.32 + r(.618) + .03 * Math.sin(t * 4.19 + i * 2), .38 + .62 * l, -.25 + .5 * r(.271)])); g.globalAlpha = Math.pow(Math.sin(Math.PI * l), 1.3) * .9; g.beginPath(); g.arc(q[0] * W, q[1] * W, W * (.0025 + .0035 * r(.73)) * (1 - .5 * l), 0, 7); g.fill(); }
      g.globalAlpha = 1;
    },
    back(g, m, t, W, proj) { if (this.out) smoke(g, m, t, W, proj, [[[.42, .80, 0], 34, .11, .045, .036, 0], [[.68, .52, 0], 22, .085, .04, .028, 2.4], [[.02, .60, 0], 16, .10, .03, .022, 4.1]]); else g.clearRect(0, 0, W, W); },
    mood(out) { this.out = out; } });
async function hoodScene() { const { HOOD } = await import('./hood-shader.js'); return HD ||= make({ ...hoodKit(), fs: HOOD }); }
let N27; const CONF = ['#ffd95c', '#ff5d7a', '#4fb4ff', '#6fe08a', '#c58bff', '#ffffff'];
function first27() {
  const h = hoodKit(); return N27 ||= make({ ...h, back: null, mood: null, label: $t('Значок «Первый огонёк 2027». Вращается пальцем'), fallback: '<img class="still" src="/map/g-y27.webp" alt="">', F: .234, HOME: .05, TURN: -.12, wrap: true, crisp: true,
    async load() { const [s, b] = await Promise.all([import('./ny27-shader.js'), fetch('/dig-2027.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), h.load.call(this)]); this.fs = s.NY27; const d = new DataView(b); this.dig = new Float32Array(320 * 112); for (let i = 0; i < this.dig.length; i++) this.dig[i] = d.getInt16(i * 2, true) / 60000; },
    textures(gl, tex, src, prog) { h.textures.call(this, gl, tex, src, prog); tex(3, 'dig'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 320, 112, 0, gl.RED, gl.FLOAT, this.dig); },
    /* Конфетти: сыплется по бокам, лицо и цифры не закрывает */
    air(g, t, W, m, proj) {
      for (let i = 0; i < 26; i++) { const r = x => i * x % 1, l = (t / 7 + r(.387)) % 1, sd = i % 2 ? 1 : -1, q = proj(mul(m, [sd * (.72 + .50 * r(.618)) + .05 * Math.sin(t * 1.7 + i), 1.12 - 1.75 * l, -.35 + .5 * r(.271)])), z = W * (.009 + .008 * r(.73)), a = t * (1.2 + r(.91) * 1.6) + i;
        g.save(); g.globalAlpha = Math.min(1, 5 * l, 5 * (1 - l)); g.translate(q[0] * W, q[1] * W); g.rotate(a * .7); g.scale(1, .25 + .75 * Math.abs(Math.cos(a))); g.fillStyle = CONF[i % 6]; if (i % 3) g.fillRect(-z, -z * .55, z * 2, z * 1.1); else { g.beginPath(); g.arc(0, 0, z * .7, 0, 7); g.fill(); } g.restore(); }
    } });
}
/* Фигурки с лицом: у них свои тексты и картинки, лёд им не нужен */
export const face3 = k => k === 'kid' || k === 'hood';
const figure = look => look.skin === 'hood' ? hoodScene() : look.skin === 'kid' ? kidScene('live') : F ||= make(fireScene);
async function kidScene(n) { const m = await import('./kid-shader.js'); return KS[n] ||= make({ ...kids[n](), fs: n === 'live' ? m.LIVE : m.SAD }); }
/* Наряды: каждый снят с 36 сторон. Берём кадр под нынешний поворот, остаток поворота досчитываем сдвигом */
const WEAR = {"cap": [0.0464, 0.1679, 0.9071, 0.3982], "glasses": [0.1321, 0.5321, 0.7339, 0.2857], "beanie": [0.2232, -0.0036, 0.5536, 0.4839], "phones": [0.1143, 0.2286, 0.7714, 0.4929], "crown": [0.1786, 0.1321, 0.6429, 0.3286], "horns": [0.1268, -0.0036, 0.7464, 0.4661]}, WN = 36, YAW0 = -.10, PIT0 = .05;
const rotm = (y, p) => { const a = Math.cos(y), b = Math.sin(y), c = Math.cos(p), s = Math.sin(p); return [a, 0, b, s * b, c, -s * a, -c * b, s, c * a]; };
function dress(s, k) {
  let e = s.el.querySelector('.wear'); if (!s.mat || !WEAR[k]) { e?.remove(); s.onTick(null); return; }
  if (!e) { e = document.createElement('div'); e.className = 'wear'; s.el.append(e); } const [x, y, w, h] = WEAR[k], A = [0, k === 'glasses' ? -.33 : k === 'phones' ? 0 : .4, 0];
  Object.assign(e.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%', backgroundImage: `url(/wear/${k}.webp)` }); let was = -1;
  s.onTick((m, vy, t) => { const yaw = Math.atan2(m[2], m[0]), i = ((Math.round((yaw - YAW0) / (Math.PI * 2) * WN) % WN) + WN) % WN, p = s.proj(mul(m, A)), q = s.proj(mul(rotm(YAW0 + i / WN * Math.PI * 2, PIT0), A)), W = s.el.clientWidth;
    if (i !== was) { was = i; e.style.backgroundPosition = `${i % 6 * 20}% ${Math.floor(i / 6) * 20}%`; } e.style.transform = `translate(${((p[0] - q[0]) * W).toFixed(2)}px,${((p[1] - q[1] - (calm ? 0 : .0175 * Math.sin(t % 6283))) * W).toFixed(2)}px)`; });
}
/* Меньше половины тепла — уже гаснет */
export const kidMood = heat => heat < .5 ? 'sad' : 'live';
export async function kid(place, heat, tone, alive, wear, skin) {
  if (skin === 'hood') { const s = await hoodScene(), out = kidMood(heat) === 'sad'; if (!alive()) return null; place.replaceChildren(s.el); s.mood(out); s.tone(tone); s.set(out ? 0 : heat); return s; }
  const s = await kidScene(kidMood(heat)); if (!alive()) return null; place.replaceChildren(s.el); if (kidMood(heat) === 'live') dress(s, wear); s.tone(tone); s.set(heat); return s; }
export function flame(place, heat, tone) { F ||= make(fireScene); place.replaceChildren(F.el); F.tone(tone); F.set(heat); return F; }
/* Картинка выбранного огонька для сторис */
export async function snapLook(look, px) { const s = await figure(look); s.tone(look.hue); const c = await s.snap(px, 1), w = look.skin === 'kid' && WEAR[look.wear]; if (c && w) { const m = new Image(); m.src = `/wear/${look.wear}.webp`; try { await m.decode(); c.getContext('2d').drawImage(m, 0, 0, m.naturalWidth / 6, m.naturalHeight / 6, w[0] * px, w[1] * px, w[2] * px, w[3] * px); } catch {} } return c; }
/* Маленький огонёк в списках */
export const lookIcon = (look, cls = 'mini', heat = 1, out) => { const kd = face3(look.skin), t = TONES[look.hue]?.[5] || '', c = !out && heat < 1 ? ` grayscale(${(1 - heat).toFixed(2)}) brightness(${(.75 + .25 * heat).toFixed(2)})` : ''; return `<img class="${cls}" src="/${kd ? look.skin + (out || heat < .5 ? '-out' : '') : 'flame'}.webp" alt="" draggable="false"${t || c ? ` style="filter:${t}${kd && heat < .5 ? '' : c}"` : ''}>`; };
export async function snapCube(pic, px, cold) { I ||= make(iceScene); I.picture(pic); return I.snap(px, cold); }
export function cube(place, cold, canvas) { I ||= make(iceScene); place.replaceChildren(I.el); I.set(cold); I.picture(canvas); return I; }
/* Серийчик со всех сторон для карты: 24 поворота в одной картинке 6 на 4 */
export async function snapTurn(look, px, alive) {
  const kd = look.skin === 'kid', s = await figure(look), w = kd && WEAR[look.wear], c = document.createElement('canvas'), g = c.getContext('2d'); c.width = px * 6; c.height = px * 4; let m = null; if (w) try { m = new Image(); m.src = `/wear/${look.wear}.webp`; await m.decode(); } catch { m = null; }
  for (let i = 0; i < 24; i++) {
    if (!alive()) return null; s.tone(look.hue); const x = i % 6 * px, y = Math.floor(i / 6) * px, p = await s.snap(px, 1, { yaw: YAW0 + i / 24 * Math.PI * 2 }); if (!p) return null; if (look.skin === 'hood') g.drawImage(p, x + px * .035, y - px * .005, px * .93, px * .93); /* чуть выше, чтобы ноги не уходили в землю */ else g.drawImage(p, x, y);
    if (m) { const k = Math.round(i / 24 * WN) % WN, W = m.naturalWidth / 6, H = m.naturalHeight / 6; g.drawImage(m, k % 6 * W, Math.floor(k / 6) * H, W, H, x + w[0] * px, y + w[1] * px, w[2] * px, w[3] * px); }
    if (i % 3 === 2) await new Promise(r => setTimeout(r));
  }
  return c;
}
