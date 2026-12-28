/* Серийчик: форма, материалы и живая походка. Ни одного готового движения: всё считается из скорости, прыжка и пружин */
import { HOODS, SIZES } from './play.js';
import * as THREE from './three.js';
import { PARTS, DATA } from './body.js';
import { Toy } from './toys.js';

const raw = Uint8Array.from(atob(DATA), c => c.charCodeAt(0)).buffer, cache = {};
export function part(name) {
  if (cache[name]) return cache[name];
  const [at, n, m] = PARTS[name], p = new Int16Array(raw, at, n * 3), nAt = at + n * 6 + (n * 3 % 2 ? 2 : 0), N = new Int8Array(raw, nAt, n * 4), I = new Uint16Array(raw, nAt + n * 4, m);
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) P[i] = p[i] / 20000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(N, 4), 3, 0, true)); g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere(); return cache[name] = g;
}
const rgb = h => { const c = new THREE.Color(h); return c; };
export const FIRES = {
  fire: ['#0c090e', '#1a0c11', '#5c1408', '#cd3404', '#fa680a', '#ff9e1c', '#ffcd46', '#ffeb96'].map(rgb)
};
for (const [k, h] of Object.entries({ gold: '#ffc21a', red: '#f0263c', pink: '#ff5aa8', violet: '#a45bff', blue: '#2f8bff', mint: '#20d3cf', green: '#2fd16a' })) {
  const c = rgb(h), a = rgb('#0c0b10'), w = rgb('#ffffff'), m = (x, y, t) => x.clone().lerp(y, t);
  FIRES[k] = [m(a, c, .01), m(a, c, .04), m(a, c, .18), m(a, c, .62), c, m(c, w, .25), m(c, w, .5), m(c, w, .8)];
}
const HEADTEX = new THREE.TextureLoader().load('head.png'); HEADTEX.colorSpace = THREE.NoColorSpace; HEADTEX.anisotropy = 4;
const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/* Тело из огня: тёмное внутри, раскалённое по краю */
function fireMat(kind, U) {
  const m = new THREE.MeshBasicMaterial({ toneMapped: false }); m.customProgramCacheKey = () => 'fire' + kind;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { headT: { value: HEADTEX }, faceT: { value: faceTex() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vP,vN,vV; uniform float uT,uHat; uniform vec2 uSway;`).replace('#include <begin_vertex>', `vec3 transformed=position; vP=position;
      ${kind === 'head' ? `float hh=clamp((position.y-.26)/.75,0.,1.1),w=pow(hh,1.5),zz=position.z*2.;
      transformed.x-=w*(.030*sin(uT*6.3-position.y*9.+zz)+.013*sin(uT*10.+position.y*15.)); transformed.y-=w*(.016*sin(uT*8.)+.011*sin(uT*6.+position.x*7.));
      transformed.x+=uSway.x*w; transformed.z+=uSway.y*w;
      transformed.y=mix(transformed.y,min(transformed.y,.46+(transformed.y-.46)*.18),uHat*smoothstep(.40,.60,position.y));
      /* под шапкой правый язычок пламени прижат к голове */ float ov=max(transformed.x-.34,0.);transformed.x-=uHat*ov*.70;transformed.y=mix(transformed.y,min(transformed.y,.345+(transformed.y-.345)*.15),uHat*smoothstep(.24,.38,position.x));` : ''}
      
#ifdef USE_INSTANCING
vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
#else
vN=normalize(normalMatrix*normal);
#endif
`).replace('#include <project_vertex>', '#include <project_vertex>\n vV=-mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP,vN,vV; uniform float uT,uHeat,uBlink,uMood,uFace; uniform vec3 F[8]; uniform sampler2D headT,faceT; ${NOISE}
      vec3 fire(float l){vec3 c=F[0];c=mix(c,F[1],clamp(l/.10,0.,1.));c=mix(c,F[2],clamp((l-.10)/.14,0.,1.));c=mix(c,F[3],clamp((l-.24)/.18,0.,1.));c=mix(c,F[4],clamp((l-.42)/.18,0.,1.));c=mix(c,F[5],clamp((l-.60)/.18,0.,1.));c=mix(c,F[6],clamp((l-.78)/.14,0.,1.));return mix(c,F[7],clamp((l-.92)/.08,0.,1.));}`)
      .replace('#include <map_fragment>', `vec3 n=normalize(vN);float f=clamp(dot(n,normalize(vV)),0.,1.),rim=pow(1.-f,1.7),l;
      ${kind === 'head' ? `vec2 q=vec2(600.+vP.x*560.,615.-vP.y*560.)/1254.;vec3 tx=texture2D(headT,vec2(q.x,1.-q.y)).rgb;l=max(tx.r,.80*rim);
      float hot=smoothstep(.12,.5,l),fl=.6*ns(vec3(vP.x*3.7,vP.y*3.4-uT*1.6,vP.z*3.))+.4*ns(vec3(vP.x*7.,vP.y*6.-uT*2.6,vP.z*6.));l=l*(1.-.30*hot*(1.-fl))+.16*hot*(fl-.4);l+=uHeat*(.10*hot+.10*rim);
      vec3 col=fire(clamp(l,0.,1.));
      if(vP.z>.05&&uFace>-.5){vec2 d=vP.xy-vec2(.0605,.150);d=vec2(d.x*.9775-d.y*.2111,d.x*.2111+d.y*.9775)/.72+.5;if(d.x>0.&&d.x<1.&&d.y>0.&&d.y<1.){vec4 e=texture2D(faceT,vec2((mod(uFace,8.)+d.x)/8.,1.-(floor(uFace/8.)+1.-d.y)/2.));col=col*(1.-e.a)+e.rgb*e.rgb;}}else if(vP.z>.05)for(int i=0;i<2;i++){vec2 c=i==0?vec2(-.129,.225):vec2(.25,.143),d=vP.xy-c;if(abs(d.x)<.17&&abs(d.y)<.18){
        if(uMood<-.5)d.y=-d.y; vec2 e=c+vec2(d.x/(1.+.1*uBlink),-.03*uBlink+(d.y+.03*uBlink)/(1.-.84*uBlink));vec2 r=vec2(600.+e.x*560.,615.-e.y*560.)/1254.;
        col=mix(col,mix(F[7],vec3(1.,.97,.90),.72),smoothstep(.35,.65,texture2D(headT,vec2(r.x,1.-r.y)).b));}}` : `l=.12+.62*rim+.10*max(n.y,0.)+uHeat*.12*rim;vec3 col=fire(l);`}
      diffuseColor.rgb=col;`);
  }; return m;
}
/* Ткань: вязка, рубчик на резинке и тёплый блик от пламени */
export function clothMat(color, U, rib) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .95 }); m.customProgramCacheKey = () => 'cloth' + rib;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vP; uniform vec3 F[8]; uniform float uHeat; ${NOISE}`)
      .replace('#include <map_fragment>', `float kn=ns(vP*75.);diffuseColor.rgb*=.80+.40*kn;float an=atan(vP.x,vP.z);${rib ? `float hem=smoothstep(.052,.036,abs(vP.y+(${rib.toFixed(3)})));diffuseColor.rgb*=1.-hem*.42*(.5+.5*sin(an*${rib > .5 ? '84.' : '34.'}));` : ''}`)
      .replace('#include <opaque_fragment>', `float rm=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);outgoingLight+=mix(F[5],vec3(1.),.3)*rm*(.16+.16*uHeat);${rib > .5 ? 'outgoingLight+=F[4]*(.05+.10*uHeat)*smoothstep(-.25,.10,vP.y);' : ''}
      #include <opaque_fragment>`);
  }; return m;
}
class Spring { constructor(k, d, x = 0) { Object.assign(this, { k, d, x, v: 0 }); } to(t, dt) { for (let n = Math.ceil(dt / .012), h = dt / n; n--;) { this.v += ((t - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; } }
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const pop = (g, m, sh = true) => { const x = new THREE.Mesh(g, m); x.castShadow = sh; x.receiveShadow = false; return x; };

/* Лица для эмоций рисуются на холсте один раз и ложатся на голову вместо обычных глаз */
export const FACES = ['hi', 'lol', 'love', 'wow', 'cry', 'angry', 'yes', 'no', 'come', 'five', 'cool', 'dance', 'sleep', 'think', 'scared', 'party'];
export function faces() {
  const S = 160, c = document.createElement('canvas'); c.width = S * 8; c.height = S * 2; const x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; const L = 80 - 43, Rr = 80 + 43, W = '#fff6e2';
  const P = (d, w = 11, k = W) => { x.lineWidth = w; x.strokeStyle = k; x.stroke(new Path2D(d)); }, D = (d, k = W) => { x.fillStyle = k; x.fill(new Path2D(d)); }, O = (a, b, r, k = W, q = r) => { x.fillStyle = k; x.beginPath(); x.ellipse(a, b, r, q, 0, 0, 7); x.fill(); };
  const up = a => P(`M${a - 19} 70Q${a} 38 ${a + 19} 70`), dn = a => P(`M${a - 19} 58Q${a} 86 ${a + 19} 58`), heart = (a, b, s, k) => D(`M${a} ${b + 17 * s}C${a - 34 * s} ${b - 4 * s} ${a - 18 * s} ${b - 27 * s} ${a} ${b - 9 * s}C${a + 18 * s} ${b - 27 * s} ${a + 34 * s} ${b - 4 * s} ${a} ${b + 17 * s}Z`, k), star = (a, b, r, k) => { let s = ''; for (let i = 0; i < 10; i++) { const u = i * .6283 - 1.571, q = i % 2 ? r * .46 : r; s += (i ? 'L' : 'M') + (a + Math.cos(u) * q) + ' ' + (b + Math.sin(u) * q); } D(s + 'Z', k); }, smile = (w = 16, y = 98) => P(`M${80 - w} ${y}Q80 ${y + w} ${80 + w} ${y}`, 8), open = (w, h, y = 94) => { D(`M${80 - w} ${y}Q80 ${y - 5} ${80 + w} ${y}Q${80 + w - 2} ${y + h} 80 ${y + h}Q${80 - w + 2} ${y + h} ${80 - w} ${y}Z`); D(`M${80 - w * .5} ${y + h * .78}Q80 ${y + h * .4} ${80 + w * .5} ${y + h * .78}Q80 ${y + h * 1.05} ${80 - w * .5} ${y + h * .78}Z`, '#ff5a4a'); };
  const F = { hi() { up(L); up(Rr); smile(15); }, lol() { P(`M${L - 16} 46L${L + 14} 62L${L - 16} 78`); P(`M${Rr + 16} 46L${Rr - 14} 62L${Rr + 16} 78`); open(27, 38); O(18, 88, 7, '#8fdcff', 11); O(142, 88, 7, '#8fdcff', 11); }, love() { heart(L, 64, 1.05, '#ff3d6e'); heart(Rr, 64, 1.05, '#ff3d6e'); smile(17, 100); }, wow() { O(L, 62, 22, W, 25); O(Rr, 62, 22, W, 25); O(L, 62, 8, '#1a0c11'); O(Rr, 62, 8, '#1a0c11'); O(80, 114, 11, W, 14); }, cry() { dn(L); dn(Rr); P(`M${L} 80V116`, 10, '#7fd4ff'); P(`M${Rr} 80V116`, 10, '#7fd4ff'); P('M62 116Q80 98 98 116', 8); }, angry() { O(L, 70, 14, W, 16); O(Rr, 70, 14, W, 16); P(`M${L - 21} 38L${L + 20} 56`, 11); P(`M${Rr + 21} 38L${Rr - 20} 56`, 11); P('M62 112Q80 100 98 112', 8); }, yes() { O(L, 62, 15, W, 20); P(`M${Rr - 19} 62H${Rr + 19}`); P('M60 98Q84 116 102 94', 8); }, no() { P(`M${L - 18} 62H${L + 18}`); P(`M${Rr - 18} 62H${Rr + 18}`); P('M64 110Q80 98 96 110', 8); }, come() { up(L); up(Rr); open(19, 25, 94); }, five() { star(L, 62, 25, '#ffd23a'); star(Rr, 62, 25, '#ffd23a'); open(20, 25, 96); }, cool() { const g = 'M10 46Q80 36 150 46V58C148 92 104 94 90 62Q80 54 70 62C56 94 12 92 10 58Z'; D(g, '#2a6bd8'); P(g, 6); P('M26 58L40 78M37 55L50 72M104 58L120 80', 6, '#cfe4ff'); P('M62 108Q88 118 102 100', 8); }, dance() { up(L); dn(Rr); O(80, 108, 10, W, 11); }, sleep() { dn(L); dn(Rr); O(80, 108, 7, W, 8); }, think() { O(L, 60, 13, W, 17); O(Rr, 56, 13, W, 17); P(`M${Rr - 16} 26Q${Rr + 2} 18 ${Rr + 20} 28`, 8); P(`M${L - 18} 36H${L + 16}`, 8); P('M68 106H94', 8); }, scared() { O(L, 62, 23, W, 26); O(Rr, 62, 23, W, 26); O(L, 64, 5, '#1a0c11'); O(Rr, 64, 5, '#1a0c11'); P('M56 112L66 103L76 112L86 103L96 112L104 104', 7); }, party() { star(L, 62, 24, '#ffd23a'); star(Rr, 62, 24, '#ff6aa8'); open(30, 40); } };
  FACES.forEach((k, i) => { x.save(); x.beginPath(); x.rect(i % 8 * S, (i >> 3) * S, S, S); x.clip(); x.translate(i % 8 * S, (i >> 3) * S); F[k](); x.restore(); }); return c;
}
let FT; const faceTex = () => { if (!FT) { FT = new THREE.CanvasTexture(faces()); FT.colorSpace = THREE.NoColorSpace; FT.anisotropy = 4; FT.premultiplyAlpha = true; } return FT; };
/* Позы эмоций: плечо вперёд, плечо в сторону, локоть. s: 1 левая рука, -1 правая */
const POSE = { dig: (s, t) => { const l = Math.max(0, Math.sin(t * 2.3)); return [-.75 - .62 * l * l - (s > 0 ? .18 : 0), .10, -.78 + .2 * l]; }, lol: (s, t) => [-.75 + .06 * Math.sin(t * 20), .12, -1.55], love: (s, t) => [-1.02, .02 + .05 * Math.sin(t * 5), -1.75], wow: s => [-1.55, .45, -1.75], cry: (s, t) => [-1.72 + .06 * Math.sin(t * 9 + s), .10, -1.5], angry: (s, t) => [-.1 + .10 * Math.sin(t * 26 + s), .85, -1.1], yes: s => s < 0 ? [-1.55, .05, -.25] : [-.1, .5, -.5], no: (s, t) => [-1.0, .0 + .04 * Math.sin(t * 9), -1.65], come: (s, t) => s < 0 ? [-1.35 + .55 * Math.sin(t * 9), .15, -1.0 + .5 * Math.sin(t * 9)] : [-.1, .45, -.4], five: s => s < 0 ? [-2.55, .12, -.10] : [-.15, .5, -.5], cool: s => [-.55, .75, -1.55], sleep: s => [-.15, .10, -.2], think: s => s < 0 ? [-1.35, .02, -1.95] : [-.95, .02, -1.5], scared: (s, t) => [-1.5 + .06 * Math.sin(t * 50), .10, -1.7], party: (s, t) => [-.15, 2.6 + .22 * Math.sin(t * 14 + s), -.2] };
const HEADT = { yes: t => [.18 * Math.sin(t * 10), 0, 0], no: t => [0, .38 * Math.sin(t * 9), 0], sleep: t => [.30 + .04 * Math.sin(t * 2), 0, .16], think: () => [-.12, .15, .14], cry: t => [.22, 0, .06 * Math.sin(t * 6)], lol: t => [-.22 + .05 * Math.sin(t * 20), 0, 0], love: t => [0, 0, .14 * Math.sin(t * 4)], angry: t => [.12, 0, .03 * Math.sin(t * 28)], cool: () => [-.08, .18, -.08], wow: () => [-.15, 0, 0] };
const HOP = { party: 9, lol: 16, five: 7, dance: 8, angry: 13 };
/* Рисунки на худи */
const IT = {}, iconGeo = () => { const g = new THREE.PlaneGeometry(.41, .375, 10, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .372 - x * x * 1.05 + .05 * y - Math.max(0, y - .09) * -.55); } return g; };
const SIGN = { heart: ['#ff4a78', 'M50 84C6 56 10 20 32 18c10 0 16 8 18 14 2-6 8-14 18-14 22 2 26 38-18 66z'], star: ['#ffd23a', 'M50 12l11 25 27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3z'], bolt: ['#ffe24a', 'M58 8L22 56h22l-8 36 40-52H53z'], crown: ['#ffc83a', 'M14 76L8 28l22 18 20-32 20 32 22-18-6 48z'], moon: ['#cfe0ff', 'M62 12a40 40 0 1 0 26 56A34 34 0 0 1 62 12z'] };
export function iconTex(k) { if (IT[k]) return IT[k]; let t; if (k === 'fire') t = new THREE.TextureLoader().load('icon.png'); else { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.translate(48, 48); x.scale(1.6, 1.6); if (k === 'smile') { x.fillStyle = '#ffd23a'; x.beginPath(); x.arc(50, 50, 40, 0, 7); x.fill(); x.strokeStyle = '#2a1206'; x.lineWidth = 7; x.lineCap = 'round'; x.stroke(new Path2D('M30 46q6-12 13 0M57 46q6-12 13 0M28 60q22 24 44 0')); } else { x.fillStyle = SIGN[k][0]; x.fill(new Path2D(SIGN[k][1])); } t = new THREE.CanvasTexture(c); t.anisotropy = 4; } t.colorSpace = THREE.SRGBColorSpace; return IT[k] = t; }
/* Водители и пассажиры: только голова и худи, все одним рисунком */
export class Riders {
  constructor(scene, max = 60) { this.max = max; this.o = new THREE.Object3D(); this.P = ['fire', 'pink', 'blue'].map((f, i) => { const U = { uT: { value: i * 3 }, uHeat: { value: 0 }, uBlink: { value: 0 }, uMood: { value: 0 }, uFace: { value: -1 }, uHat: { value: 0 }, uSway: { value: new THREE.Vector2() }, F: { value: FIRES[f] } }, h = new THREE.InstancedMesh(part('head1'), fireMat('head', U), max), b = new THREE.InstancedMesh(part('torso1'), clothMat(['#403c40', '#2f4a5f', '#7a4a34'][i], U, 0), max); for (const m of [h, b]) { m.frustumCulled = false; m.count = 0; scene.add(m); } return { U, h, b, n: 0 }; }); }
  begin() { for (const p of this.P) p.n = 0; }
  add(x, y, z, yaw, s, k) { const p = this.P[k % 3], o = this.o; if (p.n >= this.max) return; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(s * .85); o.updateMatrix(); p.b.setMatrixAt(p.n, o.matrix); p.h.setMatrixAt(p.n++, o.matrix); }
  end(dt) { for (const p of this.P) { p.U.uT.value += dt; for (const m of [p.h, p.b]) { m.count = p.n; m.visible = p.n > 0; m.instanceMatrix.needsUpdate = true; } } }
}
export class Hero {
  /* Как держит игрушку: плечо вперёд, плечо в сторону, локоть; место игрушки x, y, z и поворот */
  static TEL = [null, [-.62, .10, -1.35, .25, 0, -.33, .06, -.35, 3.14, 0], [-1.62, .10, -.10, 0, 0, -.36, .05, -1.5, 0, 0], [-1.30, .02, -.55, .22, 0, -.36, .05, -1.45, 0, 0], [-.10, 2.42, -.30, 0], [-.85, .10, -1.45, .22, 0, -.35, .06, -.9, 3.14, 0]];
  static HOLD = [-.45, .95, -1.20, .72, -.42, .22, .40];
  constructor({ lod = 0, fire = 'fire', hood = '#403c40', seed = 0 } = {}) {
    this.U = { uT: { value: seed * 7 }, uHeat: { value: 0 }, uBlink: { value: 0 }, uMood: { value: 0 }, uFace: { value: -1 }, uHat: { value: 0 }, uSway: { value: new THREE.Vector2() }, F: { value: FIRES[fire] } };
    const U = this.U, G = n => part(n + lod), el = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
    this.root = new THREE.Group(); this.size = el(this.root, 0, 0, 0); this.size.scale.setScalar(.85); this.body = el(this.size, 0, 1.02, 0);
    this.mats = { fire: fireMat('body', U), head: fireMat('head', U), cloth: clothMat(hood, U, .712), sleeve: clothMat(hood, U, .222), plain: clothMat(hood, U, 0) };
    this.hips = el(this.body, 0, -.62, 0); this.chest = el(this.hips, 0, .62, 0);
    this.torso = pop(G('torso'), this.mats.cloth); this.chest.add(this.torso);
    this.head = el(this.chest, 0, -.05, 0); this.hm = pop(G('head'), this.mats.head); this.hm.position.y = .05; this.head.add(this.hm);
    this.arms = [1, -1].map(s => { const sh = el(this.chest, s * .315, -.215, .01), up = pop(G('upper'), this.mats.plain), e = el(sh, 0, -.235, 0), fo = pop(G('fore'), this.mats.sleeve), h = el(e, 0, 0, 0), hd = pop(G('hand'), this.mats.fire); sh.add(up); e.add(fo); h.add(hd); if (s < 0) hd.scale.x = -1; sh.rotation.order = 'YXZ'; return { s, sh, e, h, sx: new Spring(150, 17), sz: new Spring(130, 15, .4), ex: new Spring(150, 17, -.5) }; });
    this.legs = [1, -1].map(s => { const g = el(this.body, s * .205, -.62, .01); g.add(pop(G('leg'), this.mats.fire)); return { s, g }; });
    /* Шнурки: два звена на пружинах. Значок на груди */
    if (!lod) {
      const cm = new THREE.MeshStandardMaterial({ color: '#6b666c', roughness: .8 }); this.cords = [1, -1].map(s => { const g = el(this.chest, s * .142, -.165, .352), c = pop(new THREE.CapsuleGeometry(.0135, .27, 3, 6).translate(0, -.15, 0), cm, false), t = pop(new THREE.CapsuleGeometry(.021, .035, 3, 8).translate(0, -.31, 0), cm, false), r = pop(new THREE.TorusGeometry(.023, .009, 6, 14), cm, false); g.add(c, t); r.position.copy(g.position).add(new THREE.Vector3(0, .012, -.004)); r.rotation.x = -.45; this.chest.add(r); this.cm = cm; return { g, x: new Spring(60, 5), z: new Spring(60, 5) }; });
      this.icon = pop(iconGeo(), new THREE.MeshBasicMaterial({ map: iconTex('fire'), transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), false); this.icon.position.set(.009, -.41, 0); this.chest.add(this.icon);
      /* Корона из фломастера, как на рисунке. Прячется, когда на голове шапка */
      const dm = new THREE.MeshBasicMaterial({ color: '#ffab2b', toneMapped: false }), line = (P, closed) => { const g = new THREE.Group(), n = P.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const a = new THREE.Vector3(...P[i], 0), b = new THREE.Vector3(...P[(i + 1) % n], 0), m = pop(new THREE.CapsuleGeometry(.011, a.distanceTo(b), 2, 6), dm, false); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.add(m); } return g; };
      this.doodle = el(this.head, 0, .05, .05); this.dm = dm; const cr = line([[-.125, .028], [-.046, -.02], [-.023, .114], [.056, .019], [.099, .121], [.122, -.038], [-.05, -.113]], true); cr.position.set(-.42, .688, 0); this.doodle.add(cr, line([[-.616, .566], [-.546, .507]]), line([[-.636, .445], [-.573, .445]])); this.crown0 = cr;
    }
    this.on = {}; this.ph = 0; this.t = seed * 3.1; this.blink = 2 + seed; this.sq = new Spring(190, 13, 0); this.lx = new Spring(70, 11); this.lz = new Spring(70, 11); this.hx = new Spring(60, 8); this.hz = new Spring(60, 8); this.fx = new Spring(45, 5); this.fz = new Spring(45, 5); this.look = 0; this.gait = 0; this.act = null; this.actT = 0; this.air = 0;
  }
  setFire(k) { this.U.F.value = FIRES[k] || FIRES.fire; if (this.dm) this.dm.color.copy(this.U.F.value[5]); }
  setHood(c) { for (const k of ['cloth', 'sleeve', 'plain']) this.mats[k].color.set(c); }
  /* Внешность: цвет худи, рисунок на груди, глаза, рост */
  setStyle(c = {}) {
    this.baseHood = HOODS[c.h] || HOODS.graphite; if (!this.on.body) this.setHood(this.baseHood); this.big = SIZES[c.z]?.[1] || 1; const f = FACES.indexOf(c.e); this.face = f < 0 ? -1 : f; if (!this.act) this.U.uFace.value = this.face; const i = c.i || 'fire'; if (i === this.ic) return; this.ic = i;
    if (!this.icon) { if (i === 'none') return; this.icon = pop(iconGeo(), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), false); this.icon.position.set(.009, -.41, 0); this.chest.add(this.icon); }
    this.icon.visible = i !== 'none'; if (i !== 'none') { this.icon.material.map = iconTex(i); this.icon.material.needsUpdate = true; }
  }
  /* Игрушка на согнутой руке. Рука занята, только пока герой на земле: за рулём, в воде и в полёте игрушка едет за спиной */
  setToy(k, fur = 0) {
    if ((this.toy?.k || null) === (k || null)) return; if (this.toy) { this.chest.remove(this.toy.root); this.toy.dispose(); this.toy = null; } if (!k) return;
    this.toy = new Toy(k, fur); this.toy.root.scale.setScalar(.72); this.chest.add(this.toy.root); this.toy.bounce(3); this.tk = 0;
  }
  /* Телефон в правой руке: 1 смотрит в него, 2 селфи, 3 снимает, 4 у уха, 5 громкая связь перед собой */
  /* Лопата для снега: черенок и широкий ковш, живёт у груди и качается вместе с руками */
  shovel() { const g = this.sp = new THREE.Group(), M = o => new THREE.MeshStandardMaterial(o), A = (geo, m, x, y, z, rx = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.x = rx; e.castShadow = true; e.frustumCulled = false; g.add(e); }; A(new THREE.CylinderGeometry(.026, .03, 1.45, 8), M({ color: '#9a6b3e', roughness: .75 }), 0, -.35, 0); A(new THREE.BoxGeometry(.30, .035, .035), M({ color: '#26282b', roughness: .6 }), 0, .38, 0); A(new THREE.BoxGeometry(.62, .46, .03), M({ color: '#3d6f9e', roughness: .45, metalness: .25 }), 0, -1.22, .05, -.22); A(new THREE.BoxGeometry(.62, .05, .035), M({ color: '#c9ced2', roughness: .3, metalness: .9 }), 0, -1.45, .10, -.22); this.scoop = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 6), M({ color: '#eef2f6', roughness: .95 })); this.scoop.scale.set(1.3, .75, .5); this.scoop.position.set(0, -1.16, .13); this.scoop.frustumCulled = false; g.add(this.scoop); this.chest.add(g); }
  phone(m) { if (m && !this.tm) { const g = this.tm = new THREE.Group(), M = o => new THREE.MeshStandardMaterial(o), B = (w, h, d, x, y, z, k) => { const e = pop(new THREE.BoxGeometry(w, h, d), k); e.position.set(x, y, z); g.add(e); return e; }; B(.17, .345, .024, 0, 0, 0, M({ color: '#d98a4a', roughness: .35, metalness: .6 })); B(.156, .33, .004, 0, 0, .0125, new THREE.MeshBasicMaterial({ color: '#ffb45a', toneMapped: false })); B(.075, .085, .012, -.035, .11, -.017, M({ color: '#2a2422', roughness: .4 })); g.traverse(o => { o.frustumCulled = false; }); this.arms[1].e.add(g); } if (this.tm) this.tm.visible = !!m && !this.hidePhone; this.tel = m; }
  play(name, sec = 1.6) { this.U.uFace.value = this.face ?? -1; this.act = name; this.actT = sec; this.actL = sec; }
  emote(k, sec = 3.6) { this.play({ hi: 'wave' }[k] || k, sec); this.U.uFace.value = FACES.indexOf(k); }
  land(v) { this.sq.v -= Math.min(9, v * .75); }
  /* st: скорость вперёд и вбок (м/с), ускорение, земля, vy, поворот, режим */
  update(dt, st) {
    dt = Math.min(dt, .05); this.t += dt; const U = this.U, t = this.t, v = Math.hypot(st.fwd, st.side || 0), run = Math.min(1, v / 7); U.uT.value += dt * (1 + run * .5);
    this.gait = damp(this.gait, st.ground && v > .25 ? Math.min(1, .35 + v / 6) : 0, 12, dt); this.ph += dt * (v > .25 ? 4.6 + v * 1.55 : 0) * (st.mode === 'skate' ? .45 : 1);
    const g = this.gait, s = Math.sin(this.ph), c = Math.cos(this.ph), rid = st.mode === 'ride', sit = st.mode === 'sit' || st.mode === 'drive' || rid, swim = st.mode === 'swim', glide = st.mode === 'glide', skate = st.mode === 'skate'; this.air = damp(this.air, st.ground || sit || swim ? 0 : 1, 14, dt);
    if (this.act && (this.actT -= dt) <= 0) { this.act = null; U.uFace.value = this.face ?? -1; } const A = this.act, ak = A ? Math.min(1, (this.actL - this.actT) * 7, this.actT * 7) : 0;
    /* Тело: приседание пружиной, покачивание, наклон по ускорению и в поворот */
    const sq = this.sq.to(st.crouch ? -.16 : 0, dt), breath = .010 * Math.sin(t * 2.2) * (1 - g); { const Z = .85 * (this.big || 1); this.size.scale.set(Z * (1 - sq * .55), Z * (1 + sq + breath), Z * (1 - sq * .55)); };
    const lean = this.lx.to(Math.max(-.3, Math.min(.34, st.acc * .018 + run * .16 + (glide ? .85 : 0) + (swim ? .5 : 0))), dt), roll = this.lz.to(Math.max(-.3, Math.min(.3, -(st.turn || 0) * .045 * (0.4 + run))), dt);
    this.hips.rotation.set(lean + (sit ? -.12 : 0), s * .13 * g, roll + s * .055 * g); this.hips.position.set(s * .022 * g, -.62 + Math.abs(c) * .055 * g - (sit ? .06 : 0), 0);
    /* Ноги: шаг с подъёмом, в воздухе поджаты */
    for (const L of this.legs) { const p = L.s > 0 ? s : -s, q = L.s > 0 ? c : -c, up = Math.max(0, q) * g; let rx = -p * (.42 + .42 * run) * g, y = up * (.10 + .10 * run), z = 0, rz = 0; if (skate) { rx *= .35; rz = L.s * .16 * g * Math.max(0, q); y *= .4; } if (this.air > .01) { const k = this.air, a = L.s > 0 ? -.75 : .35; rx = rx * (1 - k) + (glide ? .9 + .12 * Math.sin(t * 5 + L.s) : st.vy > 0 ? a : a * .35 + .15 * Math.sin(t * 14 + L.s)) * k; y += .07 * k; } if (sit) { rx = -1.38; y = .10; z = .16; } if (rid) { rx = -.62; rz = L.s * .62; y = .06; z = .05; } if (swim) { rx = .5 + .45 * Math.sin(t * 9 + (L.s > 0 ? 0 : 3.1)); y = .05; } L.g.rotation.set(rx + lean * .25, 0, rz); L.g.position.set(L.s * .205 + this.hips.position.x, -.62 + y - (sit ? .02 : 0), .01 + z); }
    /* Руки: противоход, каждая на своих пружинах, поэтому догоняют тело с опозданием */
    for (const a of this.arms) {
      const p = a.s > 0 ? s : -s; let x = p * (.5 + .45 * run) * g - .06, z = .42 + .05 * Math.sin(t * 2.2 + a.s) * (1 - g) + run * .06, e = -.45 - .75 * run * g - .2 * Math.max(0, -p) * g;
      if (this.air > .3) { x = st.vy > 0 ? -.5 : -.35 + .35 * Math.sin(t * 16 + a.s); z = st.vy > 0 ? 1.35 : 1.9 + .22 * Math.sin(t * 17); e = -.35; } if (glide) { x = -.2; z = 1.62 + .06 * Math.sin(t * 7 + a.s); e = -.08; } if (swim) { x = -1.2 + .8 * Math.sin(t * 5 + a.s * 1.57); z = .7; e = -.3; } if (rid) { x = -.95 + .06 * Math.sin(t * 9); z = .16; e = -.55; } if (st.mode === 'sit') { x = -.55; z = .3; e = -.7; } if (st.mode === 'drive') { x = -1.18 + (st.steer || 0) * a.s * .35; z = .12; e = -.42; }
      if (A === 'wave' && a.s < 0) { z = 2.35 + .32 * Math.sin(t * 11); x = -.1; e = -.55; } if (A === 'joy') { z = 2.55 + .2 * Math.sin(t * 13 + a.s); x = -.15; e = -.25; } if (A === 'grab') { x = -1.45 * ak; z = .15; e = -.35; } if (A === 'drink' && a.s > 0) { x = -1.5; z = .1; e = -1.45; } if (A === 'dance') { x = -.8 + .7 * Math.sin(t * 8 + a.s); z = 1 + .5 * Math.sin(t * 8); e = -1; } if (A === 'shiver') { x = -.9 + .06 * Math.sin(t * 50); z = .1; e = -1.5; } if (A === 'shrug') { z = .95; e = -1.35; x = -.3; }
      const Z = POSE[A]; if (Z && st.mode !== 'drive') [x, z, e] = Z(a.s, t);
      if (this.toy && a.s > 0 && this.tk < .5) { const H = Hero.HOLD; x = H[0] + .05 * p * g; z = H[1]; e = H[2]; }
      let ry = 0; if (this.tel && a.s < 0 && st.mode !== 'drive' && !swim && !glide) { const q = Hero.TEL[this.tel]; x = q[0] + .03 * p * g; z = q[1]; e = q[2]; ry = q[3]; const T = this.tm; if (T) { /* в разговоре телефон у уха, иначе в ладони */ const ear = this.tel === 4, to = ear ? this.head : a.e; if (T.parent !== to) to.add(T); if (ear) { T.position.set(-.51, .30, .08); T.rotation.set(-.18, -1.45, .10); } else { T.position.set(q[4], q[5], q[6]); T.rotation.set(q[7], q[8], q[9]); } } }
      a.sh.rotation.y = damp(a.sh.rotation.y, ry, 10, dt); a.sh.rotation.x = a.sx.to(x, dt); a.sh.rotation.z = a.s * a.sz.to(z, dt); a.e.rotation.x = a.ex.to(e, dt); a.h.rotation.z = A === 'wave' && a.s < 0 ? .3 * Math.sin(t * 11 + 1) : 0;
    }
    if (this.sp) { const q = t * 2.3 % 6.283, l = Math.max(0, Math.sin(q)), k = l * l * (3 - 2 * l); this.sp.position.set(.02, .02 + .30 * k, .50 + .10 * k); this.sp.rotation.set(-.62 - .75 * k, .55 * k * (q < 1.57 ? q / 1.57 : 1), .16); this.scoop.visible = q > .5 && q < 1.75; this.dig = q; }
    if (this.toy) { const T = this.toy, bk = this.tk = damp(this.tk, st.mode === 'drive' || swim || glide || skate || this.air > .6 && (st.vy || 0) < -7 ? 1 : 0, 9, dt), r = T.root, H = Hero.HOLD; r.position.set(H[3] * (1 - bk), H[4] + .018 * Math.abs(c) * g + (-.5 - H[4]) * bk, H[5] * (1 - bk) - .50 * bk); r.rotation.set(-.10 * (1 - bk), H[6] + (3.14 - H[6]) * bk, -.10 * (1 - bk)); r.visible = st.mode !== 'drive'; T.update(dt, roll * .6 + .05 * s * g, -lean * .5); if (this.sq.v < -3) T.sv += this.sq.v * dt * 3; }
    /* Голова и пламя отстают от тела */
    const hx = this.hx.to(-st.acc * .012 - lean * .55 + (glide ? -.35 : 0), dt), hz = this.hz.to((st.turn || 0) * .03 - s * .05 * g, dt); this.look = damp(this.look, st.look || 0, 6, dt);
    this.head.rotation.set(hx + (A === 'grab' ? .25 * ak : 0) + (st.pitch || 0), this.look - s * .06 * g, hz + .035 * Math.sin(t * 1.3)); this.head.position.y = -.05 + .012 * Math.sin(this.ph * 2 - .8) * g;
    if (HEADT[A]) { const h = HEADT[A](t); this.head.rotation.x += h[0] * ak; this.head.rotation.y += h[1] * ak; this.head.rotation.z += h[2] * ak; } this.body.position.y = 1.02 + (HOP[A] && st.ground && !sit ? Math.abs(Math.sin(t * HOP[A] * .5)) * (A === 'party' ? .22 : .06) * ak : 0);
    U.uSway.value.set(this.fx.to(Math.max(-.5, Math.min(.5, (st.side || 0) * -.04 + (st.turn || 0) * .05)), dt), this.fz.to(Math.max(-.62, Math.min(.35, -v * .055 - st.acc * .008 + (st.vy > 2 ? -.1 : 0))), dt));
    if ((this.blink -= dt) < 0) this.blink = 1.6 + Math.random() * 3.2; const b = Math.max(0, 1 - Math.abs(this.blink - .09) / .09); U.uBlink.value = st.sleep ? 1 : b * b * (3 - 2 * b);
    if (this.cords) for (const k of this.cords) { k.g.rotation.x = Math.max(-.12, k.x.to(-lean + st.acc * .03 + .10 * Math.sin(this.ph * 2) * g + (st.vy || 0) * .05, dt)); k.g.rotation.z = k.z.to(-roll * 1.4 + s * .10 * g, dt); }
    if (this.crown0) { this.crown0.rotation.z = -.12 * Math.sin(t * 4.2 + .5); this.crown0.position.y = .688 - .013 * Math.sin(t * 4.2); }
    for (const k in this.on) this.on[k].userData.tick?.(t, dt, st, this);
  }
}
