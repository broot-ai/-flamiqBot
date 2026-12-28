/* Живая земля зоопарка: холмы, ямы под воду, склоны в вольерах и список растений, скал и пещер.
   Здесь только расчёт: по нему одинаково стоят и звери, и кусты. Рисует flora.js */
import { col } from './build.js';
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, hyp = Math.hypot;
const N = (x, z) => { const h = (a, c) => { const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
export class Land {
  constructor(b, W, K) { this.b = b; this.W = W; this.K = K; this.L = []; this.N = W.wild = []; this.F = W.falls = []; W.land = (x, z) => this.at(x, z); let q = 4711; this.r = () => (q = q * 16807 % 2147483647) / 2147483647; }
  R(a, c) { return a + (c - a) * this.r(); }
  /* Новый участок земли. B: холмы [x, z, радиус, высота], M: вода [x, z, rx, rz] */
  pen(X0, X1, Z0, Z1, o = {}) { const e = { X0, X1, Z0, Z1, B: [], M: [], O: [], soft: 3, ...o }; e.H = (x, z) => this.of(e, x, z); this.L.push(e); return e; }
  find(x, z) { return this.L.find(e => x > e.X0 && x < e.X1 && z > e.Z0 && z < e.Z1); }
  at(x, z) { const e = this.find(x, z); return e ? this.of(e, x, z) : 0; }
  wet(e, x, z, m = 1) { return e.M.some(w => hyp((x - w[0]) / w[2], (z - w[1]) / w[3]) < m); }
  of(e, x, z) { let h = 0; for (const [a, c, r, k] of e.B) { const q = 1 - ((x - a) ** 2 + (z - c) ** 2) / (r * r); if (q > 0) h += k * q * q * (1 + .22 * (N(x * .9, z * .9) - .5)); } h += .16 * N(x * .35, z * .35); h *= ss(.15, e.soft, Math.min(x - e.X0, e.X1 - x, z - e.Z0, e.Z1 - z)); for (const w of e.M) { const d = hyp((x - w[0]) / w[2], (z - w[1]) / w[3]); h *= ss(1, 1 + 2.6 / Math.min(w[2], w[3]), d); } return h; }
  /* Земля одной сеткой. Крутые места темнее и каменистее */
  build(e) {
    const { b } = this, w = e.X1 - e.X0, d = e.Z1 - e.Z0, nx = Math.ceil(w / .85), nz = Math.ceil(d / .85), B = b.buf('solid', (e.X0 + e.X1) / 2, (e.Z0 + e.Z1) / 2, 0), s = B.p.length / 3, g = col(e.c), hi = col(e.hi || e.c), st = col(e.st || '#8d8171'), a = (e.k ?? this.K.grass) / 20 + .025, H = [], X = i => e.X0 + w * i / nx, Z = j => e.Z0 + d * j / nz;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X(i), z = Z(j), h = this.of(e, x, z), D = .3, sx = (this.of(e, x + D, z) - this.of(e, x - D, z)) / (2 * D), sz = (this.of(e, x, z + D) - this.of(e, x, z - D)) / (2 * D), l = Math.hypot(sx, 1, sz), t = ss(.55, 1.05, Math.hypot(sx, sz)), u = ss(.3, 2.2, h), n = .88 + .24 * N(x * .8, z * .8); H.push(h); B.p.push(x, .165 + h, z); B.n.push(-sx / l, 1 / l, -sz / l); const m = k => ((g[k] * (1 - u) + hi[k] * u) * (1 - t) + st[k] * t) * n; B.c.push(m('r'), m('g'), m('b'), a); B.l.push(.012); /* вольеры тёплые: снег на них не лежит */ }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const r = j * (nx + 1) + i, q = r + nx + 1; if (Math.max(H[r], H[r + 1], H[q], H[q + 1]) < .03) continue; B.i.push(s + r, s + q, s + r + 1, s + r + 1, s + q, s + q + 1); }
    /* холм твёрдый: ступенями по полтора метра */ for (let x = e.X0 + .75; x < e.X1; x += 1.5) for (let z = e.Z0 + .75; z < e.Z1; z += 1.5) { const h = this.of(e, x, z); if (h > .35) b.wall(x - .75, 0, z - .75, x + .75, .165 + h, z + .75, { cam: false }); }
  }
  /* Поставить модель. o.r: сколько места занимает, звери её обходят */
  put(n, x, z, s = 1, ry = 0, o = {}) { const e = this.find(x, z); this.N.push([n, x, .17 + (e ? this.of(e, x, z) : 0) + (o.y || 0), z, ry, ...(Array.isArray(s) ? s : [s, s, s]), o.t || 0]); if (o.r && e) e.O.push([x, z, o.r]); return this; }
  /* Рассыпать: список моделей, сколько, размер от и до */
  sow(e, L, n, a, c, o = {}) { const m = o.m ?? 1; let k = 0; for (let t = 0; t < n * 14 && k < n; t++) { let x = this.R(e.X0 + m, e.X1 - m), z = this.R(e.Z0 + m, e.Z1 - m); if (o.at) { const u = this.r() * 6.283, q = Math.sqrt(this.r()) * o.at[2]; x = o.at[0] + Math.cos(u) * q; z = o.at[1] + Math.sin(u) * q; if (x < e.X0 + m || x > e.X1 - m || z < e.Z0 + m || z > e.Z1 - m) continue; } if (this.wet(e, x, z, 1.15) || e.O.some(q => hyp(q[0] - x, q[1] - z) < q[2] + (o.r || 0) * .7) || o.no?.(x, z)) continue; k++; this.put(L[this.r() * L.length | 0], x, z, this.R(a, c), this.r() * 6.283, { r: o.r, t: o.t }); } return this; }
  /* Берег: камыш и лотосы */
  shore(e, w, n, lotus = 1) { for (let i = 0; i < n; i++) { const a = this.r() * 6.283, q = 1.04 + this.r() * .12, x = w[0] + Math.cos(a) * w[2] * q, z = w[1] + Math.sin(a) * w[3] * q; if (x < e.X0 + .6 || x > e.X1 - .6 || z < e.Z0 + .6 || z > e.Z1 - .6) continue; this.put(['reed', 'cattail', 'cattail', 'tuft', 'fern'][this.r() * 5 | 0], x, z, this.R(.7, 1.1), a); } for (let i = 0; i < lotus; i++) { const a = this.r() * 6.283, q = .25 + .45 * this.r(); this.N.push(['lotus', w[0] + Math.cos(a) * w[2] * q, .12, w[1] + Math.sin(a) * w[3] * q, a, .8, .8, .8, 0]); } }
}
