/* Маршруты автобуса и троллейбуса. По кругу, повороты только налево: длинной машине так удобнее. Знает и сервер, и телефон */
import { NAMES } from './land.js';
const N = i => -338 + 52 * i, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/* Прямоугольник улиц: [i0, j0, i1, j1] */
const ring = ([a, b, c, d]) => { const L = []; for (let i = a; i < c; i++) L.push([i, d, 0]); for (let j = d; j > b; j--) L.push([c, j, 3]); for (let i = c; i > a; i--) L.push([i, b, 2]); for (let j = b; j < d; j++) L.push([a, j, 1]); return L; };
export const LOOPS = { bus: ring([0, 0, 8, 8]), trolley: ring([-3, -3, 4, 6]) };
/* Остановка на середине квартала: s — где на полосе замереть, x z — где стоит павильон */
const at = (i, j, d, m, r) => { const [x, z] = DIR[d]; return [N(i) + x * m - z * r, N(j) + z * m + x * r]; }, near = (x, z) => { let b = '', q = 1e9; for (const [a, c, n] of NAMES) { const e = Math.hypot(a - x, c - z); if (e < q) { q = e; b = n; } } return b; };
export const HALT = 11, BUS = []; for (const k in LOOPS) LOOPS[k].forEach((e, n) => { e[3] = -1; if (n % 2) return; const [i, j, d] = e, [x, z] = at(i, j, d, 26, 6.55), [bx, bz] = at(i, j, d, 26, 1.85), [px, pz] = at(i, j, d, 26, 14); e[3] = BUS.length; BUS.push({ k, n, i, j, d, x, z, bx, bz, ry: Math.atan2(-DIR[d][1] * -1, DIR[d][0] * -1), name: near(px, pz) }); });
/* Место машины на круге в метрах от начала */
export const along = c => { const L = LOOPS[c.ty], n = c.turn ? L.findIndex(e => e[0] === c.i && e[1] === c.j && e[2] === c.turn.e) : L.findIndex(e => e[0] + DIR[e[2]][0] === c.i && e[1] + DIR[e[2]][1] === c.j && e[2] === c.d); return n < 0 ? -1 : c.turn ? n * 52 - 7 + c.s : n * 52 + 7 + c.s; };
/* Сколько секунд до остановки: дорога и стоянки по пути */
export const wait = (c, S) => { const L = LOOPS[S.k].length * 52, a = along(c); if (a < 0) return 1e9; let g = S.n * 52 + 26 - a; if (g < -3) g += L; const n = Math.floor(g / 104); return Math.max(0, g / 5.2 + n * HALT); };
