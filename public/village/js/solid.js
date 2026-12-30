/* Столкновения: повёрнутые коробки и круги, разложенные по клеткам. Настилы мостов и мостков — отдельные поверхности */
import { ground, steep, water, W, near, level } from './land.js';
import { P, DECKS } from './plan.js';
import { deck } from './pack.js';
const hyp = Math.hypot, C = 8, K = 34, grid = Array.from({ length: K * K }, () => []), cell = v => Math.max(0, Math.min(K - 1, Math.floor((v + W) / C)));
export const SOL = [], SURF = [];
function put(s) { SOL.push(s); const r = s.r || hyp(s.hx, s.hz); for (let i = cell(s.x - r - .6); i <= cell(s.x + r + .6); i++) for (let j = cell(s.z - r - .6); j <= cell(s.z + r + .6); j++) grid[j * K + i].push(s); }
const box = (x, z, yaw, hx, hz, y0, y1, o = {}) => put({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hx, hz, y0, y1, ...o });
/* Нижняя часть модели: по ней и размер коробки, чтобы навесы крыш не мешали */
const feet = new Map(); function foot(M, k, top = 1.7) { const id = k + top; if (feet.has(id)) return feet.get(id); let a = 1e9, b = -1e9, c = 1e9, d = -1e9, h = 0; for (const e of M[k].e) { if (e.k === 'spin') continue; const p = e.g.attributes.position.array, I = e.g.index.array; for (let q = 0; q < I.length; q++) { const i = I[q] * 3, y = p[i + 1] + e.at[1]; h = Math.max(h, y); if (y > top) continue; const x = p[i] + e.at[0], z = p[i + 2] + e.at[2]; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } } const f = [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2, h]; feet.set(id, f); return f; }
export function build(M) {
  for (const p of P) {
    if (p.bridge) { const b = p.bridge, z = M[p.k].sz, sx = b.l / z[0], prof = deck(M[p.k]), sy = 1; const y = b.y = (level(b.z) + 1.550) - prof[0] * sy + .02; p.y = y; p.sx = sx; p.sy = sy; p.sz = b.w * 1.25 / z[2]; SURF.push({ x: b.x, z: b.z, c: Math.cos(b.yaw), s: Math.sin(b.yaw), hx: b.l / 2, hz: b.w / 2, h: prof.map(v => y + v * sy) }); for (const s of [-1, 1]) { const [X, Z] = near({ x: b.x, z: b.z, yaw: b.yaw }, 0, s * (b.w / 2 + .1)); box(X, Z, b.yaw, b.l / 2, .12, y - 2, y + 2.600, { rail: 1 }); } continue; }
    if (!p.c) { if (p.legs) for (const a of [-1, 1]) for (const b of [-1, 1]) { const f = foot(M, p.k), [x, z] = near(p, a * (f[2] - .2), b * (f[3] - .2)); put({ x, z, r: .22, y0: p.y - 1, y1: p.y + 3 }); } continue; }
    if (p.c === 'b') { const f = foot(M, p.k), [x, z] = near(p, f[0] * p.s, f[1] * p.s); box(x, z, p.yaw, Math.max(.12, f[2] * p.s), Math.max(.12, f[3] * p.s), p.y - 1, p.y + f[4] * p.s, { home: p.home, top: !p.home && f[4] * p.s < 1.8 }); }
    else put({ x: p.x, z: p.z, r: p.c * (p.tree ? 1 : 1), y0: p.y - 1, y1: p.y + Math.min(9, M[p.k].sz[1] * p.s), top: !p.tree && M[p.k].sz[1] * p.s < 1.4 });
  }
  for (const d of DECKS) SURF.push({ x: d.x, z: d.z, c: Math.cos(d.yaw), s: Math.sin(d.yaw), hx: d.l / 2, hz: d.w / 2, h: [d.y, d.y] });
}
const loc = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.c - dz * s.s, dx * s.s + dz * s.c]; };
/* Пол под ногами: земля, настил или крышка низкого предмета */
export function floor(x, z, y) { let h = ground(x, z), on = 0; for (const s of SURF) { const [u, v] = loc(s, x, z); if (Math.abs(u) > s.hx || Math.abs(v) > s.hz) continue; const t = (u / s.hx + 1) / 2 * (s.h.length - 1), i = Math.min(s.h.length - 2, Math.floor(t)), q = s.h[i] + (s.h[i + 1] - s.h[i]) * (t - i); if (q > h - .3 && y > q - .7) { h = Math.max(h, q); on = 1; } } for (const s of grid[cell(z) * K + cell(x)]) { if (!s.top || y < s.y1 - .3) continue; if (s.r ? hyp(x - s.x, z - s.z) < s.r : (([u, v]) => Math.abs(u) < s.hx + .1 && Math.abs(v) < s.hz + .1)(loc(s, x, z))) { if (s.y1 > h) { h = s.y1; on = 2; } } } return [h, on]; }
/* Вытолкнуть круг радиуса r из всего твёрдого */
export function push(p, r, y) { for (let n = 0; n < 3; n++) { let hit = 0; for (const s of grid[cell(p.z) * K + cell(p.x)]) { if (y > s.y1 - .25 || y + 1.5 < s.y0) continue; if (s.r) { const dx = p.x - s.x, dz = p.z - s.z, d = hyp(dx, dz), R = s.r + r; if (d < R) { const k = d > 1e-4 ? (R - d) / d : 0; p.x += d > 1e-4 ? dx * k : R; p.z += dz * k; hit = 1; } continue; } const [u, v] = loc(s, p.x, p.z), a = Math.max(-s.hx, Math.min(s.hx, u)), b = Math.max(-s.hz, Math.min(s.hz, v)); let du = u - a, dv = v - b, d = hyp(du, dv); if (d >= r) continue; if (d > 1e-4) { const k = (r - d) / d; du *= k; dv *= k; } else { const e = s.hx - Math.abs(u), g = s.hz - Math.abs(v); if (e < g) { du = (u < 0 ? -1 : 1) * (e + r); dv = 0; } else { du = 0; dv = (v < 0 ? -1 : 1) * (g + r); } } p.x += du * s.c + dv * s.s; p.z += -du * s.s + dv * s.c; hit = 1; } if (!hit) break; } }
export const LIM = 113;
/* Можно ли сюда ступить с высоты y: крутой подъём не пускает */
export function can(x, z, y) { if (hyp(x, z) > LIM) return false; const g = ground(x, z); if (g - y > 1.1) return false; return !(g > y + .02 && steep(x, z) > 1.45); }
/* Камера: не проходит сквозь дома и землю */
export function clear(ax, ay, az, bx, by, bz) { const n = 14; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t; if (y < ground(x, z) + .35) return (i - 1) / n; for (const s of grid[cell(z) * K + cell(x)]) { if (s.rail || y > s.y1 || s.y1 - s.y0 < 4.8 || s.r && s.r < 1.2) continue; if (s.r ? hyp(x - s.x, z - s.z) < s.r + .3 : (([u, v]) => Math.abs(u) < s.hx + .3 && Math.abs(v) < s.hz + .3)(loc(s, x, z))) return Math.max(.08, (i - 1.3) / n); } } return 1; }
export { water };
