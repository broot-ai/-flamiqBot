/* Строительный набор: коробки и простые формы складываются в большие общие сетки по участкам, чтобы город рисовался быстро */
import { dress } from './plow.js'; import * as THREE from './three.js';
import { hill } from './hill.js';
import { SIZE } from './props.js';
export const CELL = 52, C = {}; export const col = h => C[h] ||= new THREE.Color(h);
const FACES = [[1, 0, 0, [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [-1, 0, 0, [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], [0, 1, 0, [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [0, -1, 0, [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], [0, 0, 1, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [0, 0, -1, [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]];
/* Вид поверхности: 0 штукатурка, 1 кирпич, 2 доски, 3 плитка, 4 трава, 5 гладко, 6 черепица, 7 паркет, 8 ткань */
export const K = { plain: 0, brick: 1, wood: 2, tile: 3, grass: 4, flat: 5, roof: 6, parquet: 7, cloth: 8, concrete: 9, mosaic: 10, terrazzo: 11, carpet: 12, asphalt: 13, walnut: 14, clay: 15, stone: 16, diamond: 17 };
/* Большие плоскости на склоне дробятся, чтобы лечь на рельеф */
const bend = (x0, z0, w, d) => { if (w < 2 && d < 2) return false; const h = (a, c) => hill(x0 + a * w, z0 + c * d), a = h(0, 0), b = h(1, 0), c = h(0, 1), e = h(1, 1); for (const [u, v] of [[.5, .5], [.25, 0], [.5, 0], [.75, 1], [0, .25], [1, .5], [0, .75], [.25, .75], [.75, .25]]) if (Math.abs(h(u, v) - (a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v)) > .025) return true; return false; };
export class Builder {
  constructor() { this.ch = new Map(); this.grid = new Map(); this.cols = []; this.wins = new Map(); this.signs = []; this.prim = {}; this.lit = 0; this.lawns = []; this.reg = null; this.regs = new Map(); this.doors = []; }
  /* Слои: 0 — дома, 3 — детали домов (видны до сотни метров), 1 — мелочи (видны вблизи), 2 — убранство комнат */
  buf(mat, x, z, fine) { const y = mat !== 'solid' ? 0 : this.lit > .1 ? 2 : fine === true ? 1 : fine || 0; mat += y || ''; const k = mat + (y === 2 && this.reg ? '|' + this.reg : '|' + Math.round(x / CELL) + '|' + Math.round(z / CELL)); let b = this.ch.get(k); if (!b) this.ch.set(k, b = { mat, room: y === 2 && this.reg ? 1 : 0, p: [], n: [], c: [], l: [], i: [] }); return b; }
  /* Коробка: середина по x и z, низ по y */
  box(x, y, z, w, h, d, color, o = {}) {
    /* Шахта лифта: всё, что её пересекает, строится вокруг проёма, а не сквозь него */
    const H = this.hole; if (H && y + h > H.y && x + w / 2 > H.x0 + .001 && x - w / 2 < H.x1 - .001 && z + d / 2 > H.z0 + .001 && z - d / 2 < H.z1 - .001) { const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, a = Math.max(X0, H.x0), c = Math.min(X1, H.x1), e = Math.max(Z0, H.z0), g = Math.min(Z1, H.z1); for (const [p, q, r, s] of [[X0, a, Z0, Z1], [c, X1, Z0, Z1], [a, c, Z0, e], [a, c, g, Z1]]) if (q - p > .02 && s - r > .02) this.box((p + q) / 2, y, (r + s) / 2, q - p, h, s - r, color, o); return this; }
    const b = this.buf(o.mat || 'solid', x, z, o.far ? 0 : ((m, M) => m < .24 ? true : m < .95 && M < 9 ? 3 : 0)(...[w, h, d].sort((a, c) => c - a).slice(0, 2).reverse())), c = col(color), k = (o.k ?? 0) / 20 + .025, x0 = x - w / 2, z0 = z - d / 2, bd = o.mat !== 'glass' && bend(x0, z0, w, d), nx1 = bd ? Math.ceil(w / 2.6) : 1, nz1 = bd ? Math.ceil(d / 2.6) : 1;
    for (const [nx, ny, nz, q] of FACES) {
      if (ny < 0 && (y <= .01 || o.nb)) continue; const S1 = ny ? nx1 : nx ? nz1 : nx1, S2 = ny ? nz1 : 1, s = b.p.length / 3;
      for (let j = 0; j <= S2; j++) for (let i = 0; i <= S1; i++) { const u = i / S1, v = j / S2, m0 = (1 - u) * (1 - v), m1 = u * (1 - v), m2 = u * v, m3 = (1 - u) * v, g = n => q[0][n] * m0 + q[1][n] * m1 + q[2][n] * m2 + q[3][n] * m3, e = g(1); b.p.push(x0 + g(0) * w, y + e * h, z0 + g(2) * d); b.n.push(nx, ny, nz); const m = ny ? 1 : e > .5 ? 1 : h > 1.2 ? .86 : .94; b.c.push(c.r * m, c.g * m, c.b * m, k); b.l.push(this.lit); }
      for (let j = 0; j < S2; j++) for (let i = 0; i < S1; i++) { const r = s + j * (S1 + 1) + i, l = r + S1 + 1; b.i.push(r, r + 1, l + 1, r, l + 1, l); }
    }
    if (y < .3 && h < .3 && w * d > 2 && y > .1) this.lawns.push([x0, z0, w, d, o.k === K.grass, color]);
    if (o.solid !== false) this.wall(x0, y, z0, x0 + w, y + h, z0 + d, o);
    return this;
  }
  wall(x0, y0, z0, x1, y1, z1, o = {}) { const c = { x0, y0, z0, x1, y1, z1 }; if (o.bounce) c.bounce = o.bounce; if (o.ramp) c.ramp = o.ramp; if (o.cam === false) c.nocam = 1; if (o.awn) c.awn = 1; if (o.id) c.id = o.id; this.cols.push(c); for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const k = i * 4096 + j; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c); } return c; }
  drop(c) { for (const a of this.grid.values()) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } }
  /* Скат: высота растёт вдоль оси. ramp: [ось, от, до] */
  ramp(x0, z0, x1, z1, ax, ya, yb) { return this.wall(x0, Math.min(ya, yb) - .4, z0, x1, Math.max(ya, yb), z1, { ramp: [ax, ya, yb], cam: false }); }
  geo(g, m, color, o = {}) {
    g.boundingBox || g.computeBoundingBox(); const e = m.elements, bs = g.boundingBox, S = [0, 1, 2].map(i => Math.hypot(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]) * (bs.max.getComponent(i) - bs.min.getComponent(i))).sort((a, d) => d - a), b = this.buf(o.mat || 'solid', e[12], e[14], o.far ? 0 : S[1] < .26 || S[0] < .7 ? true : S[1] < 1 && S[0] < 9 ? 3 : 0), c = col(color), c2 = o.to ? col(o.to) : c, k = (o.k ?? 0) / 20 + .025, P = g.attributes.position, N = g.attributes.normal, s = b.p.length / 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m); g.boundingBox || g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = g.boundingBox.max.y - y0 || 1;
    for (let i = 0; i < P.count; i++) { const t = (P.getY(i) - y0) / yh; v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); const a = o.to ? 1 : .86 + .14 * t; b.c.push((c.r + (c2.r - c.r) * t) * a, (c.g + (c2.g - c.g) * t) * a, (c.b + (c2.b - c.b) * t) * a, k); b.l.push(this.lit); }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(s + g.index.getX(i)); else for (let i = 0; i < P.count; i++) b.i.push(s + i); return this;
  }
  at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); }
  p(k, f) { return this.prim[k] ||= f(); }
  cyl(x, y, z, r0, r1, h, color, o = {}) { const n = o.n || 14; this.geo(this.p(`c${r0},${r1},${h},${n},${o.open ? 1 : 0}`, () => new THREE.CylinderGeometry(r1, r0, h, n, 1, !!o.open).translate(0, h / 2, 0)), this.at(x, y, z, o.rx, o.ry, o.rz), color, o); if (o.solid !== false) this.disc(x, z, Math.max(r0, r1), y, y + h, o); return this; }
  /* Круглое препятствие: полосы по дуге, чтобы у края не проваливаться и не упираться в пустоту */
  disc(x, z, r, y0, y1, o = {}) { if (r < .7) { const q = r * .88; return this.wall(x - q, y0, z - q, x + q, y1, z + q, o); } const n = Math.min(16, Math.ceil(r / .3)); for (let i = 0; i < n; i++) { const a = -r + 2 * r * i / n, b = a + 2 * r / n, m = (a + b) / 2, d = Math.sqrt(r * r - m * m); this.wall(x + a, y0, z - d, x + b, y1, z + d, o); } }
  /* Бортик кольцом */
  ring(x, z, r0, r1, y0, y1) { const n = Math.ceil(r1 * 9); for (let i = 0; i < n; i++) { const u = i / n * 6.2832, m = (r0 + r1) / 2, h = (r1 - r0) / 2 + .04; this.wall(x + Math.cos(u) * m - h, y0, z + Math.sin(u) * m - h, x + Math.cos(u) * m + h, y1, z + Math.sin(u) * m + h); } }
  ball(x, y, z, r, color, o = {}) { return this.geo(this.p('b' + (o.n || 12), () => new THREE.SphereGeometry(1, o.n || 12, (o.n || 12) * .7 | 0)), this.at(x, y, z, 0, 0, 0, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1)), color, o); }
  /* Коробка со скруглёнными рёбрами */
  rb(x, y, z, w, h, d, r, color, o = {}) { this.geo(this.p(`r${w},${h},${d},${r}`, () => round(w, h, d, r)), this.at(x, y, z, 0, o.ry || 0, 0), color, o); if (o.solid) this.wall(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, o); return this; }
  /* Труба или балка между двумя точками */
  bar(a, c, r, color, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...c), l = A.distanceTo(B), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(r, l, r)); return this.geo(o.sq ? this.p('u', () => new THREE.BoxGeometry(1, 1, 1)) : this.p('t' + (o.n || 10), () => new THREE.CylinderGeometry(1, 1, 1, o.n || 10)), m, color, o); }
  /* Профиль снаружи вверх: если его описали наоборот, деталь была бы вывернута наизнанку */
  lathe(x, y, z, pts, color, o = {}) { { const p = pts[0], q = pts.at(-1), L = Math.abs(q[1] - p[1]) < .02 ? pts : [...pts, [0, q[1]], [0, p[1]]]; let A = 0; L.forEach((a, i) => { const c = L[(i + 1) % L.length]; A += a[0] * c[1] - c[0] * a[1]; }); if (A < -1e-6) pts = [...pts].reverse(); } return this.geo(this.p('l' + pts.join() + (o.n || 18), () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.n || 18)), this.at(x, y, z, 0, o.ry || 0, 0, o.s || 1), color, o); }
  /* Готовая модель: мебель — масштабом, мелочи — размером в метрах. reg делит город на участки, которые рисуются только рядом */
  put(name, x, y, z, ry = 0, s = 1, o = {}) { const K = this.reg || 'o' + Math.round(x / 52) + '|' + Math.round(z / 52); let r = this.regs.get(K); if (!r) this.regs.set(K, r = { in: !!this.reg, items: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }); r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.z0 = Math.min(r.z0, z); r.z1 = Math.max(r.z1, z); const S = SIZE[name]; if (S === undefined) { console.warn('нет модели', name); return this; } let v = Array.isArray(s) ? S ? s.map((q, i) => q / S[i]) : s : (s = S ? s / Math.max(...S) : s, [s, s, s]); r.items.push({ name, m: this.at(x, y, z, o.rx || 0, ry, o.rz || 0, ...v), lit: this.lit, tint: o.tint }); return this; }
  rbox(x, y, z, w, h, d, color, rx, ry, rz, o = {}) { return this.geo(this.p('u', () => new THREE.BoxGeometry(1, 1, 1)), this.at(x, y, z, rx, ry, rz, w, h, d), color, o); }
  /* Двускатная крыша, конёк вдоль z (или x при ry) */
  gable(x, y, z, w, h, d, color, o = {}) { (this.roofs ||= []).push([x, z, w, d, o.ry ? 1 : 0]); const g = this.p(`g`, () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }); this.geo(g, o.ry ? this.at(x, y, z, 0, Math.PI / 2, 0, d, h, w) : this.at(x, y, z, 0, 0, 0, w, h, d), color, { k: K.roof, ...o }); if (o.ry) { this.ramp(x - w / 2, z - d / 2, x + w / 2, z, 'z', y, y + h); this.ramp(x - w / 2, z, x + w / 2, z + d / 2, 'z', y + h, y); } else { this.ramp(x - w / 2, z - d / 2, x, z + d / 2, 'x', y, y + h); this.ramp(x, z - d / 2, x + w / 2, z + d / 2, 'x', y + h, y); } if (o.k !== K.cloth && h > 1.3 && Math.min(w, d) > 4.5 && y > 1.5) dress(this, K, x, y, z, w, h, d, o.ry ? 1 : 0, color, this.smoke ||= []); return this; }
  pyr(x, y, z, w, h, color, o = {}) { return this.geo(this.p('y', () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0)), this.at(x, y, z, 0, 0, 0, w, h, o.d || w), color, { k: K.roof, ...o }); }
  /* Окно с комнатой за стеклом. nx,nz — куда смотрит */
  win(x, y, z, w, h, nx, nz, seed) { const k = Math.round(x / CELL) + '|' + Math.round(z / CELL); let b = this.wins.get(k); if (!b) this.wins.set(k, b = { p: [], n: [], u: [], s: [], i: [] }); const tx = nz, tz = -nx, s = b.p.length / 3; for (const [a, e] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { b.p.push(x + tx * a * w, y + e * h, z + tz * a * w); b.n.push(nx, 0, nz); b.u.push(a + .5, e); b.s.push(w, h, seed); } b.i.push(s, s + 1, s + 2, s, s + 2, s + 3); return this; }
  sign(text, x, y, z, w, h, nx, nz, o = {}) { this.signs.push({ text, x, y, z, w, h, nx, nz, ...o }); return this; }
  door(x, y, z, w, h, nx, nz, o = {}) { this.doors.push({ x, y, z, w, h, nx, nz, ...o }); return this; }
  frame(x, z, q = 0, y = 0) { return new Frame(this, x, z, q, y); }
}
/* Местная система координат: мебель и дома описаны лицом к +z, а ставятся любой стороной */
export class Frame {
  constructor(b, x, z, q, y) { Object.assign(this, { b, x, z, q: ((q % 4) + 4) % 4, y }); }
  xz(lx, lz) { const q = this.q; return q === 0 ? [this.x + lx, this.z + lz] : q === 1 ? [this.x + lz, this.z - lx] : q === 2 ? [this.x - lx, this.z - lz] : [this.x - lz, this.z + lx]; }
  dir(nx, nz) { const q = this.q; return q === 0 ? [nx, nz] : q === 1 ? [nz, -nx] : q === 2 ? [-nx, -nz] : [-nz, nx]; }
  box(lx, y, lz, w, h, d, c, o) { const [x, z] = this.xz(lx, lz); this.b.box(x, this.y + y, z, this.q % 2 ? d : w, h, this.q % 2 ? w : d, c, o); return this; }
  cyl(lx, y, lz, r0, r1, h, c, o) { const [x, z] = this.xz(lx, lz); this.b.cyl(x, this.y + y, z, r0, r1, h, c, o); return this; }
  ball(lx, y, lz, r, c, o) { const [x, z] = this.xz(lx, lz); this.b.ball(x, this.y + y, z, r, c, o); return this; }
  win(lx, y, lz, w, h, nx, nz, s) { const [x, z] = this.xz(lx, lz), [a, c] = this.dir(nx, nz); this.b.win(x, this.y + y, z, w, h, a, c, s); return this; }
  sign(t, lx, y, lz, w, h, nx, nz, o) { const [x, z] = this.xz(lx, lz), [a, c] = this.dir(nx, nz); this.b.sign(t, x, this.y + y, z, w, h, a, c, o); return this; }
  rbox(lx, y, lz, w, h, d, c, rx, ry, rz, o) { const [x, z] = this.xz(lx, lz), m = new THREE.Matrix4().makeRotationY(this.q * Math.PI / 2).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).scale(new THREE.Vector3(w, h, d)); m.setPosition(x, this.y + y, z); this.b.geo(this.b.p('u', () => new THREE.BoxGeometry(1, 1, 1)), m, c, o); return this; }
  ramp(lx0, lz0, lx1, lz1, ya, yb) { /* растёт вдоль местной z от ya до yb */ const [xa, za] = this.xz(lx0, lz0), [xb, zb] = this.xz(lx1, lz1), q = this.q, ax = q % 2 ? 'x' : 'z', up = q === 0 || q === 1; this.b.ramp(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), ax, this.y + (up ? ya : yb), this.y + (up ? yb : ya)); return this; }
  put(n, lx, y, lz, ry = 0, s = 1, o) { const [x, z] = this.xz(lx, lz); this.b.put(n, x, this.y + y, z, ry + this.q * Math.PI / 2, s, o); return this; }
  wall(lx, y, lz, w, h, d, o = {}) { const [x, z] = this.xz(lx, lz), a = (this.q % 2 ? d : w) / 2, c = (this.q % 2 ? w : d) / 2; this.b.wall(x - a, this.y + y, z - c, x + a, this.y + y + h, z + c, { cam: false, ...o }); return this; }
  rb(lx, y, lz, w, h, d, r, c, o = {}) { const [x, z] = this.xz(lx, lz); this.b.rb(x, this.y + y, z, this.q % 2 ? d : w, h, this.q % 2 ? w : d, r, c, o); return this; }
  bar(a, c, r, col, o) { const p = v => { const [x, z] = this.xz(v[0], v[2]); return [x, this.y + v[1], z]; }; this.b.bar(p(a), p(c), r, col, o); return this; }
  lathe(lx, y, lz, pts, c, o) { const [x, z] = this.xz(lx, lz); this.b.lathe(x, this.y + y, z, pts, c, o); return this; }
  door(lx, y, lz, w, h, nx, nz, o) { const [x, z] = this.xz(lx, lz), [a, c] = this.dir(nx, nz); this.b.door(x, this.y + y, z, w, h, a, c, o); return this; }
  sub(lx, lz, q = 0, y = 0) { const [x, z] = this.xz(lx, lz), n = new Frame(this.b, x, z, this.q + q, this.y + y); if (this.fl !== undefined) n.fl = this.fl; if (this.top !== undefined) n.top = this.top - y; return n; }
}

function round(w, h, d, r) { const n = 2, g = new THREE.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H); const v = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { const e = [P.getX(i), P.getY(i), P.getZ(i)].map((q, a) => { const k = Math.round((q + .5) * (n * 2 + 1)), I = H[a] - r; return k <= n ? -I - r * (1 - k / n) : I + r * (1 - (n * 2 + 1 - k) / n); }); v.set(...e); c.set(...e.map((q, a) => Math.max(-H[a] + r, Math.min(H[a] - r, q)))); v.sub(c); if (v.lengthSq() < 1e-9) v.set(N.getX(i), N.getY(i), N.getZ(i)); v.normalize(); N.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, c.x + v.x * r, c.y + v.y * r + h / 2, c.z + v.z * r); } return g; }
