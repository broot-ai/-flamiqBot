/* Что где стоит в деревне. Только места: рисует это world.js, а столкновения считает solid.js */
import { HOMES, FLATS, BRIDGES, DOCK, ISLE, RIVER, ROADS, W, ground, steep, lakeAt, toLine, roadAt, noise, hash, near, level, water } from './land.js';
const hyp = Math.hypot, F = Object.fromEntries(FLATS.map(f => [f.k, f]));
/* Предмет: k — модель, s — размер, c — столкновение: 0 нет, 'b' коробка, число — круг такого радиуса */
export const P = [];
const add = (k, x, z, yaw = 0, o = {}) => { const p = { k, x, z, yaw, s: 1, c: 0, ...o }; p.y = o.y ?? ground(x, z) + (o.dy || 0); P.push(p); return p; };
export const SOIL = [], PAVE = []; /* грядки и мостовая для рисунка земли */
/* площадь */
{ const c = F.sq; PAVE.push([c.x, c.z, 9.500]);
  add('well', c.x, c.z - 1, .3, { c: 1.150 });
  add('stall', c.x - 7, c.z + 6.500, 2.5, { c: 'b' }); add('stall2', c.x - 1, c.z + 8.500, 3.14, { c: 'b' }); add('flowercart', c.x + 5.500, c.z + 6.500, -2.2, { c: .8 });
  add('board', c.x + 8.200, c.z + 3.800, -2.2, { c: 'b' }); add('post', c.x - 6.500, c.z - 6.200, .6, { c: .3 });
  for (const [a, k] of [[2.55, 'bench'], [3.7, 'bench'], [5.9, 'bench']]) add(k, c.x + Math.cos(a) * 7.500, c.z + Math.sin(a) * 7.500, -a - Math.PI / 2, { c: 'b' });
  for (const a of [.45, 2.2, 3.95, 5.3]) add('lamp2', c.x + Math.cos(a) * 9.200, c.z + Math.sin(a) * 9.200, -a + Math.PI / 2, { c: .25, lamp: 1 });
  add('barrel', c.x - 9.300, c.z + 5.300, 0, { c: .4 }); add('crate', c.x - 9, c.z + 6.900, .4, { c: 'b' }); add('cherry', c.x - 9.500, c.z - 3.500, 1, { s: 1.35, c: .35 }); add('cherry', c.x + 1.5, c.z - 10.500, 4, { s: 1.25, c: .35 }); add('planter', c.x - 3.500, c.z + 9.500, 0, { c: .5 }); }
/* таверна, кузница, лесопилка */
{ const c = F.inn; add('inn', c.x + .5, c.z - .8, -.55, { c: 'b', name: 'Таверна' }); const q = { x: c.x + .5, z: c.z - .8, yaw: -.55 }; for (const [r, f] of [[-6.600, 3.500], [-6.500, -.5]]) { const [x, z] = near(q, r, f); add('picnic', x, z, .3 + r, { c: 'b' }); } const [bx, bz] = near(q, 5.900, 3.800); add('barrel', bx, bz, 0, { c: .4 }); add('barrel', bx + .8, bz + .5, 1, { c: .4 }); const [lx, lz] = near(q, -4.700, 6.600); add('lamp', lx, lz, .4, { c: .2, lamp: 1 }); }
{ const c = F.smith; add('smith', c.x - .4, c.z + .4, 1.9, { c: 'b', name: 'Кузница' }); add('wood2', c.x + 1.600, c.z + 5.300, .2, { c: 'b' }); add('barrel', c.x + 4.700, c.z - 3.400, 0, { c: .4 }); add('barrow', c.x + 5.300, c.z + 2.900, 2, { c: .5 }); }
{ const c = F.saw; add('sawmill', c.x, c.z, -2.5, { c: 'b', name: 'Лесопилка' }); add('axe', c.x - 5.600, c.z + 3.700, 1, { c: .6 }); add('fallen', c.x + 6, c.z + 4.500, .5, { c: 'b' }); add('stump', c.x + 4, c.z + 6.700, 0, { c: .4 }); add('wood', c.x - 6, c.z - 3.500, 1.2, { c: 'b' }); }
/* мельница на холме, церковь */
{ const c = F.mill; add('windmill', c.x + 1.5, c.z - .5, -.9, { c: 2.900, name: 'Мельница' }); add('wagon', c.x - 4.700, c.z + 5.500, .8, { c: 'b' }); add('hay', c.x + 6.200, c.z + 2.200, .4, { c: 'b', s: 1.4 }); add('hay', c.x + 5.700, c.z + 3.900, 1.1, { c: 'b', s: 1.4 }); add('bench', c.x - 5.900, c.z - 3.900, -2, { c: 'b' }); add('lamp', c.x - 4.800, c.z + 1, 0, { c: .2, lamp: 1 }); }
{ const c = F.church; add('church', c.x + .3, c.z - 1.700, .12, { c: 'b', name: 'Церковь' }); for (const s of [-1, 1]) { add('hedge', c.x + s * 7, c.z + 3.500, Math.PI / 2, { c: 'b' }); add('lamp', c.x + s * 3.900 + .8, c.z + 7.900, s > 0 ? 3.14 : 0, { c: .2, lamp: 1 }); } add('oak', c.x - 8.200, c.z - 5, 1, { s: 1.15, c: .5 }); add('bench', c.x + 5.800, c.z + 7.200, -2.4, { c: 'b' }); }
/* водяная мельница у реки: колесо касается воды */
export const WMILL = (() => { const i = toLine(RIVER, -8, 14)[1], a = RIVER[i - 2], b = RIVER[i + 2], l = hyp(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, x = RIVER[i][0] + nx * 5.700, z = RIVER[i][1] + nz * 5.700, yaw = Math.atan2(nz, -nx); return { x, z, yaw, y: level(z) + 1.100 }; })();
add('watermill', WMILL.x, WMILL.z, WMILL.yaw, { y: WMILL.y, c: 'b', name: 'Водяная мельница' });
/* ферма */
{ const c = F.barn; add('barn', c.x - 2.500, c.z + 1.500, 1.9, { c: 'b', name: 'Ферма' }); add('silo', c.x - 3.800, c.z - 6, 0, { c: 1.700 }); add('coop', c.x + 6, c.z + 5, -2.2, { c: 'b' }); add('haystack', c.x + 3.500, c.z + 8, 0, { c: 1, s: 1.1 }); add('tractor', c.x + 5, c.z - 3.500, .6, { c: 'b' }); add('bucket', c.x + 4, c.z + 3, 0, {}); add('lamp', c.x + 7.800, c.z - .5, 2, { c: .2, lamp: 1 }); }
{ const c = F.stable; add('stable', c.x + .5, c.z + 1.500, -2.7, { c: 'b' }); add('hay', c.x - 5.400, c.z - 2.600, .2, { c: 'b', s: 1.4 }); add('wagon', c.x + 6.300, c.z - 3.500, 2.4, { c: 'b' }); add('granary', c.x - 6.500, c.z + 5, 2.6, { c: 'b' }); }
{ const c = F.field; SOIL.push([c.x, c.z, 15, 11, .25]); const q = { x: c.x, z: c.z, yaw: .25 }; for (let i = 0; i < 11; i++) for (let j = 0; j < 8; j++) { const [x, z] = near(q, -6.500 + i * 1.300, -4.600 + j * 1.300); if (i < 6) add('wheat', x + (hash(i, j) - .5) * .3, z + (hash(j, i) - .5) * .3, hash(i * 3, j) * 6, { s: 1.15 }); else if ((i + j) % 2 === 0) add('pumpkin', x, z, hash(i, j * 3) * 6, { s: 1.6 }); }
  for (const [r, f] of [[-8.700, -4], [9.300, 3]]) { const [x, z] = near(q, r, f); add('hive', x, z, .25 + (r < 0 ? 1.57 : -1.57), { c: .5, s: 1.2 }); } const [gx, gz] = near(q, 4, -9); void gx; void gz; }
/* загоны: овцы, коровы, лошади */
export const PENS = [{ x: -38, z: 52, rx: 7, rz: 6, yaw: .1, a: [['sheep', 6]] }, { x: -88, z: 14, rx: 0, rz: 0, yaw: 0, a: [] }, { x: -36, z: 66, rx: 6.500, rz: 5, yaw: .2, a: [['cow', 3], ['horse', 1]] }].filter(p => p.rx);
for (const p of PENS) { const L = []; for (const s of [-1, 1]) { for (let x = -p.rx + 1; x < p.rx; x += 2) L.push([x, s * p.rz, 0]); for (let z = -p.rz + 1; z < p.rz; z += 2) L.push([s * p.rx, z, Math.PI / 2]); } for (const [r, f, a] of L) { const [x, z] = near(p, r, f); if (roadAt(x, z) < .3) continue; add(Math.abs(r - (p.rx > 6.800 ? 0 : 1)) < 1.01 && f < 0 && !a ? 'gate' : 'fence', x, z, p.yaw + a, { c: 'b' }); } }
/* костёр у озера, лодки, мостки, остров */
{ const c = F.camp; add('fire', c.x, c.z, 0, { c: .9, fire: 1 }); for (const a of [.5, 2.4, 4.4]) add('logbench', c.x + Math.cos(a) * 2.700, c.z + Math.sin(a) * 2.700, -a + Math.PI / 2, { c: 'b' }); add('wood2', c.x - 4.700, c.z - 2, .4, { c: 'b' }); add('canoe', c.x + 4.200, c.z + 5.200, .7, { c: 'b' }); add('picnic', c.x - 4.700, c.z + 2.800, 1, { c: 'b' }); }
export const DECKS = [];
{ const D = DOCK, dx = D.bx - D.ax, dz = D.bz - D.az, L = hyp(dx, dz), yaw = -Math.atan2(dz, dx), n = Math.round(L / 2.450); for (let i = 0; i < n; i++) { const t = (i + .5) / n; add('dock', D.ax + dx * t, D.az + dz * t, yaw, { y: D.y - .39, sx: L / n / 2 * 1.01, sz: 1.35, s: 1 }); } DECKS.push({ x: (D.ax + D.bx) / 2, z: (D.az + D.bz) / 2, yaw, l: L, w: D.w, y: D.y });
  const c = F.pier; add('lamp2', c.x + 3.400, c.z + .4, 2, { c: .25, lamp: 1 }); add('post', c.x - 2.600, c.z - 1.800, 2.2, { c: .3 }); add('crate', c.x - 2.900, c.z + 1.200, .3, { c: 'b' }); add('barrel', c.x - 3.700, c.z + .3, 0, { c: .4 }); }
{ const c = ISLE; add('gazebo', c.x + .5, c.z + .5, .5, { c: 0, legs: 1 }); add('cherry', c.x - 5, c.z + 3, 2, { s: 1.4, c: .35 }); add('cherry', c.x + 5.200, c.z - 2.500, 5, { s: 1.2, c: .35 }); add('bench', c.x + 1, c.z + 5.200, 0, { c: 'b' }); add('lamp', c.x - 3, c.z - 4.400, 1, { c: .2, lamp: 1 }); }
export const BOATS = [{ k: 'boat', x: 26.500, z: 69.500, yaw: .5 }, { k: 'boat', x: 37.800, z: 66.800, yaw: 1.9 }, { k: 'canoe', x: 8, z: 82, yaw: 2.2 }];
/* мосты */
for (const b of BRIDGES) add(b.m, b.x, b.z, b.yaw, { bridge: b, y: 0 });
/* качели у обрыва с видом */
add('swingtree', -40.500, 8.500, .8, { c: .6 }); add('bench', 60.500, -14.500, 2.3, { c: 'b' });
/* ---- дворы ---- */
for (const h of HOMES) {
  const [w, d] = h.sz, R = n => hash(h.id * 7.3, n), W2 = w / 2, D2 = d / 2; h.k = h.m;
  add(h.m, h.x, h.z, h.yaw, { y: h.y, c: h.m === 'mush' ? 2.600 : 'b', home: h, noTop: 1 });
  const put = (k, r, f, a, o) => { const [x, z] = near(h, r, f); if (roadAt(x, z) < .5 || steep(x, z) > .75) return; return add(k, x, z, h.yaw + a, o); };
  if (h.m === 'mush') { for (let i = 0; i < 9; i++) put('mushroom', Math.cos(i * .7 + 1) * 4.200, Math.sin(i * .7 + 1) * 4.200, i, { s: 4 + R(i) * 4 }); continue; }
  put('mail', 1.900, D2 + 2.200, 0, { c: .2 }); const s = R(1) < .5 ? -1 : 1;
  put('lamp', -2.200, D2 + 2.300, 0, { c: .2, lamp: 1 });
  put(['planter', 'bush', 'azalea'][h.id % 3], s * (W2 - .8), D2 + 1, 0, { c: .4, s: h.id % 3 ? 1.1 : 1 });
  put(['bed', 'bench', 'wood2', 'bed', 'birdh', 'dogh'][h.id % 6], -s * (W2 - .4), D2 + 1.700, 0, { c: h.id % 6 === 4 ? .2 : 'b', s: h.id % 6 % 3 === 0 && h.id % 6 < 5 ? 1.4 : 1 });
  put(['apple', 'cherry', 'apple', 'birch', 'maple'][h.id % 5], s * (W2 + 1.300), -D2 + .4, R(3) * 6, { c: .35, s: 1.05 + R(4) * .3 });
  put(['wood', 'barrow', 'hive', 'picnic', 'birdbath', 'haystack'][(h.id * 5) % 6], -s * (W2 + 1.600), -.6, -s * 1.57, { c: .7 });
  /* забор сзади и по бокам */
  const X = W2 + 2.600, Z = D2 + 2.400, seg = (r, f, a) => { const [x, z] = near(h, r, f), [x1, z1] = near(h, r + (a ? 0 : 1), f + (a ? 1 : 0)), [x2, z2] = near(h, r - (a ? 0 : 1), f - (a ? 1 : 0)); if (roadAt(x, z) < 1 || toLine(RIVER, x, z)[0] < 5 || Math.abs(ground(x1, z1) - ground(x2, z2)) > .75) return; if (HOMES.some(q => q !== h && hyp(q.x - x, q.z - z) < q.r + 1.500) || FLATS.some(q => hyp(q.x - x, q.z - z) < q.r)) return; const g = Math.atan2(ground(x1, z1) - ground(x2, z2), 2); add(h.id % 4 === 1 ? 'wall' : 'fence', x, z, h.yaw + (a ? Math.PI / 2 : 0), { c: 'b', tilt: a ? -g : g }); };
  for (let r = -X + 1; r <= X - .9; r += 2) seg(r, -Z, 0); for (let f = -Z + 1; f <= D2 - 1; f += 2) { seg(-X, f, 1); seg(X, f, 1); }
}
/* фонари вдоль дорог */
for (const k of ['square', 'south', 'north', 'west', 'hamlet', 'east', 'mill']) ROADS[k].forEach((p, i, L) => { if (i % 17 !== 9 || i > L.length - 4) return; const q = L[i + 1], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, s = i % 34 === 9 ? 1 : -1, x = p[0] - (q[1] - p[1]) / l * s * 2.900, z = p[1] + (q[0] - p[0]) / l * s * 2.900; if (toLine(RIVER, x, z)[0] < 5.500 || roadAt(x, z) < .5 || steep(x, z) > .7 || P.some(o => hyp(o.x - x, o.z - z) < 3 || o.home && hyp(o.x - x, o.z - z) < o.home.r + 1)) return; add('lamp', x, z, Math.atan2(-(p[1] - z), p[0] - x), { c: .2, lamp: 1 }); });
/* ---- лес ---- */
const big = P.filter(p => p.c || p.home || p.bridge).map(p => [p.x, p.z, p.home ? p.home.r + 2.500 : p.bridge ? 7 : p.c === 'b' ? 3.400 : 2.200]), clear = (x, z, r) => roadAt(x, z) > 1.200 + r && !big.some(b => hyp(b[0] - x, b[1] - z) < b[2] + r) && !FLATS.some(f => hyp(f.x - x, f.z - z) < f.r + (f.k === 'field' ? 2 : -1) + r) && !PENS.some(p => hyp(p.x - x, p.z - z) < p.rx + 2.500) && hyp(x - ISLE.x, z - ISLE.z) > 12;
for (let j = -26; j <= 26; j++) for (let i = -26; i <= 26; i++) {
  const x = i * 4.700 + (hash(i, j) - .5) * 4, z = j * 4.700 + (hash(j, i + 50) - .5) * 4, r = hyp(x, z); if (Math.abs(x) > W - 3 || Math.abs(z) > W - 3) continue; const y = ground(x, z), wt = water(x, z), t = hash(i * 3 + 1, j * 5 + 2);
  if (lakeAt(x, z) < 1.09 || wt !== null && toLine(RIVER, x, z)[0] < 4.900 || z < -86 && hyp(x + 8, z + 99) < 15 || steep(x, z) > (r > 88 ? 1.7 : 1)) continue; const wood = noise(x * .045 + 3, z * .045 + 8), edge = Math.max(0, (r - 58) / 34), den = wood * .75 + edge * .8 + (z < -58 ? .28 : 0) - .22; if (t > den || !clear(x, z, .8)) continue; if (y > 40 && t > .25) continue;
  const q = hash(i + 7, j + 3), hi = y > 19 || r > 84 || z < -60, k = hi ? q < .55 ? 'pine' : q < .85 ? 'pine2' : q < .95 ? 'pine3' : 'birch' : z > 40 && q < .35 ? 'birch' : q < .25 ? 'oak2' : q < .45 ? 'oak' : q < .6 ? 'birch' : q < .72 ? 'maple' : q < .82 ? 'shade' : q < .92 ? 'pine2' : 'cherry';
  add(k, x, z, q * 6.283, { s: ({ pine: .85, pine2: 1.8, pine3: 2, shade: .85, cherry: 1.4 }[k] || 1) * (.8 + hash(j, i) * .45), c: ({ pine3: .3, birch: .3, shade: .4 }[k] || .42), dy: -.08, tree: 1 });
}
/* кусты, камни, грибы, папоротник, камыш */
for (let q = 0; q < 1500; q++) { const x = (hash(q, 1) - .5) * 190, z = (hash(q, 2) - .5) * 190, r = hyp(x, z), t = hash(q, 3); if (r > 98 || steep(x, z) > 1.1) continue; const e = lakeAt(x, z), d = toLine(RIVER, x, z)[0];
  if ((d > 3.100 && d < 4.700 && z < 60 && z > -78 || e > .985 && e < 1.06) && t < .55) { if (roadAt(x, z) > 1.5 && !BRIDGES.some(b => hyp(b.x - x, b.z - z) < 7.500) && hyp(x - 31, z - 62) > 7 && hyp(x - ISLE.x, z - ISLE.z) > 13) add(t < .28 ? 'reed2' : t < .42 ? 'reed' : 'rock3', x, z, t * 60, { s: .9 + hash(q, 4) * .5, dy: -.12 }); continue; }
  if (d < 5.500 || e < 1.12 || !clear(x, z, .1)) continue; const k = t < .22 ? 'bush' : t < .30 ? 'berry' : t < .36 ? 'azalea' : t < .56 ? 'fern' : t < .66 ? 'rock2' : t < .72 ? 'rock' : t < .76 ? 'stump' : t < .80 ? 'mushroom' : t < .83 ? 'rock3' : null; if (!k) continue; if (k === 'mushroom' && r < 40) continue;
  add(k, x, z, t * 90, { s: { bush: 1.3, berry: 1.2, azalea: 1, fern: .9, rock: 1.1, mushroom: 3.500 }[k] * (.75 + hash(q, 5) * .6) || 1, c: k === 'rock' ? 1 : 0, dy: -.05 }); }
/* кувшинки */
export const LILY = [[-6, 78], [2, 74], [58, 72], [66, 84], [14, 108], [-18, 92]].map(([x, z], i) => ({ x, z, yaw: i, s: 1.2 + i % 3 * .3 }));
