/* Земля деревни: одна и та же у всех игроков. Высоты считаются один раз при запуске, по этой же сетке и рисуем, и ходим */
import { HOMES } from './homes.js';
export { HOMES };
export const W = 128, N = W * 2 + 1;
const hyp = Math.hypot, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
export const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const noise = n2;
const ridge = (x, y) => { let a = 0, k = .55; for (let i = 0; i < 3; i++) { a += k * (1 - Math.abs(n2(x, y) * 2 - 1)); x = x * 2.03 + 7; y = y * 2.03 + 3; k *= .38; } return a * 1.12; };
/* Плавная линия через точки */
export function curve(P, step = 1) { const O = [], g = i => P[cl(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), n = Math.max(1, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; O.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } O.push(P.at(-1).slice(0, 2)); return O; }
/* Река: уровень воды зависит только от того, как далеко на север. На севере водопад */
const LV = [[-128, 27], [-85, 27], [-81.5, 13.6], [-77, 13], [-62, 11.6], [-46, 10], [-30, 8.5], [-12, 7], [6, 5.4], [24, 3.7], [42, 2], [56, .5], [62, 0], [128, 0]];
const line = (T, z) => { if (z <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (z <= T[i][0]) return mix(T[i - 1][1], T[i][1], (z - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T.at(-1)[1]; };
export const level = z => line(LV, z);
export const RIVER = curve([[-8, -104], [-8, -92], [-8, -80], [-11, -70], [-15, -60], [-7, -47], [-11, -31], [-20, -14], [-14, 5], [1, 20], [3, 38], [9, 52], [16, 66]]);
export const FALL = { x: -8, z0: -85, z1: -81 };
export const LAKE = { x: 24, z: 92, rx: 56, rz: 32 }, ISLE = { x: 44, z: 86, r: 9 }, TARN = { x: -8, z: -99, r: 11 };
export const lakeAt = (x, z) => { const a = Math.atan2(z - LAKE.z, x - LAKE.x), w = 1 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5); return hyp((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) / w; };
export function toLine(L, x, z) { let m = 1e9, k = 0; for (let i = 0; i < L.length; i++) { const d = (L[i][0] - x) ** 2 + (L[i][1] - z) ** 2; if (d < m) { m = d; k = i; } } return [Math.sqrt(m), k]; }
/* Мосты: [модель, x, z, поворот, масштаб]. Настил и берега подгоняются друг к другу */
export const BRIDGES = [['bridge', -24, -8.4, -13.2, -5.4, 3.4], ['bridge2', -15.4, -50.2, -6, -55.9, 3], ['bridge3', -2, 37.7, 8, 38.4, 2.7]].map(([m, ax, az, bx, bz, w]) => ({ m, x: (ax + bx) / 2, z: (az + bz) / 2, yaw: -Math.atan2(bz - az, bx - ax), l: hyp(bx - ax, bz - az) + .8, w }));
/* Мостки на остров */
export const DOCK = { ax: 32.5, az: 63, bx: 41, bz: 80, y: .62, w: 2.1 };
/* Дороги: точки, ширина */
const RD = {
  square: [[-13.200, -5.400], [-4, -4], [8, -1], [18, 0], [30, 2]],
  south: [[20, 2], [22, 14], [17, 27], [20, 41], [27, 53], [30, 61]],
  mill: [[28, 1], [40, -4], [49, -15], [44, -28], [52, -38], [66, -36], [68, -25]],
  north: [[18, -2], [19, -16], [14, -30], [9, -43], [3, -52], [-6, -55.900]],
  hamlet: [[-15.400, -50.200], [-24, -51], [-36, -52], [-46, -44], [-50, -31], [-44, -20], [-34, -11], [-24, -8.400]],
  church: [[-46, -23], [-50, -11], [-59, -5], [-70, -8], [-72, -15], [-69, -19]],
  west: [[-26, -8.500], [-33, 5], [-30, 20], [-20, 31], [-8, 37], [-2, 37.700]],
  farm: [[-30, 19], [-42, 24], [-54, 32], [-62, 44]],
  shore: [[8, 38.400], [14, 40], [20, 41]],
  east: [[30, 2], [42, 10], [54, 14], [64, 26], [62, 40], [50, 50], [36, 56], [29, 58]],
  ridge: [[66, -36], [56, -50], [40, -54], [24, -50], [9, -43]],
  beach: [[-20, 31], [-22, 44], [-20, 56], [-14, 64]]
};
export const ROADS = Object.fromEntries(Object.entries(RD).map(([k, p]) => [k, curve(p)]));
export const roadW = k => ({ square: 2.1, church: 1.3, farm: 1.5, shore: 1.4, beach: 1.2, ridge: 1.4 }[k] || 1.7);
/* Ровные места: [x, z, радиус, высота над рекой или null — средняя] */
export const FLATS = [{ k: 'sq', x: 20, z: -1, r: 12 }, { k: 'inn', x: 32, z: -9, r: 8 }, { k: 'smith', x: 9, z: 10, r: 6.5 }, { k: 'mill', x: 74, z: -28, r: 8 }, { k: 'church', x: -68, z: -24, r: 10 }, { k: 'saw', x: 31, z: -44, r: 7.5 }, { k: 'barn', x: -66, z: 52, r: 10 }, { k: 'stable', x: -50, z: 44, r: 8 }, { k: 'field', x: -76, z: 34, r: 11 }, { k: 'camp', x: -12, z: 60, r: 6, h: 1.1 }, { k: 'pier', x: 31, z: 60, r: 5, h: 1 }];
/* Долина без дорог и домов */
const bump = (x, z, a, c, r, h) => h * ss(r, r * .28, hyp(x - a, z - c));
export function wild(x, z) {
  const [d] = toLine(RIVER, x, z), cliff = ss(-79.500, -85.500, z + (n2(x * .22, 3) - .5) * 5 + Math.max(0, Math.abs(x + 8) - 5) * .06), up = line([[-128, 28.600], [-85, 28.600], [-80, 28.400]], z), low = line([[-85, 15.200], [-62, 13.200], [-46, 11.600], [-30, 10.100], [-12, 8.500], [6, 6.900], [24, 5.200], [42, 3.400], [56, 1.700], [66, 1], [128, 1]], Math.max(z, -84)), base = mix(low, up, cliff);
  let h = base + 8.500 * ss(16, 74, d) * (1 - .55 * ss(30, 70, z)) + (n2(x * .06, z * .06) - .5) * 3 * ss(8, 26, d) + (n2(x * .19 + 9, z * .19) - .5) * .9 * ss(6, 16, d);
  h += bump(x, z, 74, -28, 27, 8) + bump(x, z, -68, -24, 30, 5.500) + bump(x, z, 40, -30, 18, 3) + bump(x, z, -44, 6, 22, 4) - bump(x, z, 58, 24, 26, 2.500);
  /* горы вокруг, на юге пониже: там озеро и дальний лес */
  const r = hyp(x * .98, (z + 4) * 1.02) + (n2(x * .035 + 20, z * .035) - .5) * 16, S = ss(40, 104, z), m = ss(90, 132, r); h += m * (.35 + .95 * ridge(x * .032 + 5, z * .032 + 9)) * mix(48, 16, S) + ss(84, 100, r) * 3 * (1 - S);
  /* озеро наверху, река, большое озеро */
  const t = hyp(x - TARN.x, (z - TARN.z) * 1.15); h = mix(25, h, ss(TARN.r * .7, TARN.r * 1.25, t)); const l = level(z), wd = z < -86 ? 2.400 : 2.900; if (z < 70) h = mix(Math.min(h, l - 1.150), h, ss(wd - .6, wd + 3.200, d));
  const e = lakeAt(x, z); h = mix(-3.200, h, ss(.72, 1.06, e)); { const q = hyp(x - ISLE.x, z - ISLE.z); h = Math.max(h, mix(1.500, -3.200, ss(ISLE.r * .72, ISLE.r * 1.35, q))); }
  return h;
}
/* ---- сетка ---- */
export const G = new Float32Array(N * N);
export const RH = {}; // высоты вдоль дорог
{
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) G[j * N + i] = wild(i - W, j - W);
  const at = (x, z) => G[cl(Math.round(z + W), 0, N - 1) * N + cl(Math.round(x + W), 0, N - 1)];
  const put = (x, z, r, fall, h) => { const R = Math.ceil(r + fall); for (let j = Math.max(0, Math.floor(z + W - R)); j <= Math.min(N - 1, z + W + R); j++) for (let i = Math.max(0, Math.floor(x + W - R)); i <= Math.min(N - 1, x + W + R); i++) { const k = 1 - ss(r, r + fall, hyp(i - W - x, j - W - z)); if (k > 0) G[j * N + i] = mix(G[j * N + i], h, k); } };
  for (const f of FLATS) { let s = 0, n = 0; for (let a = 0; a < 12; a++) for (const q of [.3, .8]) { s += at(f.x + Math.cos(a) * f.r * q, f.z + Math.sin(a) * f.r * q); n++; } f.y = f.h ?? s / n; put(f.x, f.z, f.r, 7, f.y); }
  /* дорога: сглаженный подъём; у мостов — вровень с настилом */
  const F = new Float32Array(N * N), K = new Float32Array(N * N), M = new Float32Array(N * N);
  for (const [k, P] of Object.entries(ROADS)) {
    let h = P.map(p => at(p[0], p[1])); const pin = P.map(p => { for (const b of BRIDGES) if (hyp(p[0] - b.x, p[1] - b.z) < b.l / 2 + 2) return level(b.z) + 1.550; for (const f of FLATS) if (hyp(p[0] - f.x, p[1] - f.z) < f.r) return f.y; return null; });
    for (let q = 0; q < 60; q++) h = h.map((v, i) => pin[i] ?? (i && i < h.length - 1 ? (h[i - 1] + v * 1.2 + h[i + 1]) / 3.2 : v)); RH[k] = h; const w = roadW(k);
    P.forEach((p, i) => { const R = w + 6; for (let j = Math.max(0, Math.floor(p[1] + W - R)); j <= Math.min(N - 1, p[1] + W + R); j++) for (let a = Math.max(0, Math.floor(p[0] + W - R)); a <= Math.min(N - 1, p[0] + W + R); a++) { const q = 1 - ss(w + .3, w + 5, hyp(a - W - p[0], j - W - p[1])); if (q <= 0) continue; const o = j * N + a, s = q ** 6; F[o] += h[i] * s; K[o] += s; M[o] = Math.max(M[o], q); } });
  }
  for (let o = 0; o < N * N; o++) if (K[o] > 0) { const x = o % N - W, z = Math.floor(o / N) - W, d = toLine(RIVER, x, z)[0]; G[o] = mix(G[o], F[o] / K[o], M[o] * ss(3.300, 5, d)); }
  /* площадки под домами: по высоте дороги у калитки */
  for (const p of HOMES) { p.y = p.h ?? at(p.x, p.z); }
  for (const p of HOMES) put(p.x, p.z, p.r, 4.500, p.y);
}
/* Высота земли: те же два треугольника, что и на экране */
export function ground(x, z) { const u = cl(x + W, 0, N - 1.001), v = cl(z + W, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i, a = G[k], b = G[k + 1], c = G[k + N], d = G[k + N + 1]; return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g); }
export const steep = (x, z) => hyp(ground(x + .6, z) - ground(x - .6, z), ground(x, z + .6) - ground(x, z - .6)) / 1.2;
/* Вода в этой точке: уровень или null */
export function water(x, z) { if (lakeAt(x, z) < 1.12 && z > 55) return 0; if (hyp(x - TARN.x, (z - TARN.z) * 1.15) < TARN.r * 1.25 && z < -86) return 27; const d = toLine(RIVER, x, z)[0]; return d < 5 && z < 68 ? level(z) : null; }
export const roadAt = (x, z) => { let m = 1e9; for (const k in ROADS) m = Math.min(m, toLine(ROADS[k], x, z)[0] - roadW(k)); return m; };
/* Точка у предмета: сдвиг вправо и вперёд с учётом поворота */
export const near = (p, r, f) => [p.x + r * Math.cos(p.yaw) + f * Math.sin(p.yaw), p.z - r * Math.sin(p.yaw) + f * Math.cos(p.yaw)];
/* Монетки дня: у всех одинаковые, место выбирает номер дня */
export const COINS = 30;
export function coins(day) { const P = Object.values(ROADS).flat().filter(p => toLine(RIVER, p[0], p[1])[0] > 6), O = []; for (let i = 0, q = 0; O.length < COINS && q < 4000; q++) { const p = P[Math.floor(hash(day * 1.7 + 3, q) * P.length)], a = hash(day + 11, q) * 6.283, r = 1 + hash(day + 5, q * 3) * (i % 3 ? 4 : 13), x = p[0] + Math.cos(a) * r, z = p[1] + Math.sin(a) * r; if (steep(x, z) > .8 || toLine(RIVER, x, z)[0] < 5.500 || lakeAt(x, z) < 1.14 || FLATS.some(f => hyp(x - f.x, z - f.z) < f.r + 1) || HOMES.some(h => hyp(x - h.x, z - h.z) < h.r + 5) || O.some(c => hyp(c[0] - x, c[1] - z) < 7)) continue; O.push([+x.toFixed(2), +z.toFixed(2)]); i++; } return O; }
