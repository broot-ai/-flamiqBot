/* Движение: только правая полоса, очередь на перекрёстке, дистанция, тормоз перед людьми. Дороги — сетка из десяти улиц в каждую сторону */
import { open, G0 } from './land.js';
import { lit, phase } from './signal.js';
import { kindOf, dim } from './kinds.js';
const N = i => -338 + i * 52, PI = Math.PI, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const LANE = 1.85, NEAR = 7.2;
const key = c => (c.i + 8) * 64 + c.j + 8;
const right = d => [-DIR[d][1], DIR[d][0]];
/* Точка на полосе: d — куда едем, m — метры от середины перекрёстка (минус — до него) */
const at = (i, j, d, m) => { const [x, z] = DIR[d], [a, c] = right(d); return [N(i) + x * m + a * LANE, N(j) + z * m + c * LANE]; };
function curve(i, j, d, e) { const A = at(i, j, d, -NEAR), B = at(i, j, e, NEAR), P = []; if (d === e) for (let k = 0; k <= 12; k++) P.push([A[0] + (B[0] - A[0]) * k / 12, A[1] + (B[1] - A[1]) * k / 12]); else { const c = DIR[d][0] ? [B[0], A[1]] : [A[0], B[1]]; for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t, q = .62, C1 = [A[0] + (c[0] - A[0]) * q, A[1] + (c[1] - A[1]) * q], C2 = [B[0] + (c[0] - B[0]) * q, B[1] + (c[1] - B[1]) * q]; P.push([0, 1].map(n => u * u * u * A[n] + 3 * u * u * t * C1[n] + 3 * u * t * t * C2[n] + t * t * t * B[n])); } } return line(P); }
function line(P) { const L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); return { P, L, len: L.at(-1) }; }
function pick(p, s) { let k = 1; while (k < p.L.length - 1 && p.L[k] < s) k++; const t = clamp((s - p.L[k - 1]) / (p.L[k] - p.L[k - 1] || 1), 0, 1), a = p.P[k - 1], b = p.P[k]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
/* Мешают ли друг другу два проезда через один перекрёсток */
export const clash = (a, b) => { if (a.d === b.d) return a.e === b.e; const opp = (a.d + 2) % 4 === b.d, r = x => (x.d + 1) % 4 === x.e, l = x => (x.d + 3) % 4 === x.e; if (a.e === b.e) return true; if (r(a) || r(b)) return false; return !(opp && !l(a) && !l(b)); };
export class Traffic {
  constructor(n, seed = 7) { let q = seed; this.rnd = () => (q = q * 16807 % 2147483647) / 2147483647; this.node = new Map(); this.L = []; const used = new Set(); for (let k = 0; k < n; k++) { let i, j, d, key; do { i = 4 + this.rnd() * 6 | 0; j = 4 + this.rnd() * 6 | 0; d = this.rnd() * 4 | 0; key = i + ',' + j + ',' + d; } while (!open(i, j, d) || used.has(key)); used.add(key); const c = { i: i + DIR[d][0], j: j + DIR[d][1], d, turn: null, ...kindOf(k), s: 4 + this.rnd() * 14, v: 4, st: 0, roll: 0, y: 0, wait: 0, sh: 0, shT: 0, max: 6.2 + this.rnd() * 2.4, horn: 0 }; c.hl = dim(c.ty).hl; c.path = line([at(i, j, d, NEAR), at(c.i, c.j, d, -NEAR)]); this.L.push(c); this.place(c); } }
  place(c) { const h = Math.max(1.2, c.hl * .5), a = pick(c.path, c.s - h), b = pick(c.path, c.s + h), m = pick(c.path, c.s), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); c.yaw = c.yaw === undefined ? yaw : c.yaw + wrap(yaw - c.yaw); c.x = m[0] + (c.ox || 0); c.z = m[1] + (c.oz || 0); }
  choose(c) { const o = []; for (const e of [c.d, (c.d + 1) % 4, (c.d + 3) % 4]) if (open(c.i, c.j, e)) o.push(e); if (!o.length) o.push((c.d + 2) % 4); /* длинные машины не поворачивают направо, если можно иначе: иначе задние колёса заедут на тротуар */ if (c.hl > 3 && o.length > 1) { const r = o.indexOf((c.d + 1) % 4); if (r >= 0) o.splice(r, 1); } return o[this.rnd() * o.length | 0]; }
  /* Сколько машин сейчас в городе. Лишние убираются далеко за море и не считаются */
  size(n) { this.L.forEach((c, k) => { if (k < n) { if (c.off && !c.lost) { c.off = 0; c.v = 4; this.free(c); c.turn = null; c.go = 0; c.e = undefined; c.path = line([at(c.i - DIR[c.d][0], c.j - DIR[c.d][1], c.d, NEAR), at(c.i, c.j, c.d, -NEAR)]); c.s = Math.min(c.s, c.path.len); this.place(c); } } else { if (!c.off) this.hide(c); c.lost = 0; } }); }
  /* Машину забрал игрок: из потока она пропадает, а новая появится там, где этого никто не увидит */
  take(c) { this.hide(c); c.lost = 1; }
  hide(c) { this.free(c); c.off = 1; c.x = c.z = 1e5; c.v = c.ox = c.oz = 0; c.go = 0; }
  free(c) { const w = this.node.get(key(c)); if (w?.includes(c)) w.splice(w.indexOf(c), 1); }
  /* Далёкие от всех машины переезжают поближе к кому-то из игроков, но туда, где этого никто не увидит. me: {x, z, look} */
  recycle(all) {
    if (!all.length) return; const me = all[this.rnd() * all.length | 0], few = this.L.filter(c => !c.off && Math.hypot(c.x - me.x, c.z - me.z) < 150).length < 7;
    for (const c of this.L) { if (c.lost ? false : c.off || c.turn || c.go || all.some(p => Math.hypot(c.x - p.x, c.z - p.z) < 185)) continue; for (let t = 0; t < 14; t++) { const i = Math.floor(G0 + this.rnd() * (10 - G0)), j = Math.floor(G0 + this.rnd() * (10 - G0)), e = this.rnd() * 4 | 0; if (!open(i, j, e)) continue; const s = 8 + this.rnd() * 14, [x, z] = at(i, j, e, NEAR + s); if (Math.hypot(x - me.x, z - me.z) > 165 || all.some(p => { const q = Math.hypot(x - p.x, z - p.z) || 1, f = p.look === undefined ? 0 : ((x - p.x) * Math.sin(p.look) + (z - p.z) * Math.cos(p.look)) / q; return q < (f > .1 ? 135 : p.look === undefined ? few ? 95 : 120 : 70); }) || this.L.some(o => Math.hypot(o.x - x, o.z - z) < 16)) continue; this.free(c); Object.assign(c, { off: 0, lost: 0, i: i + DIR[e][0], j: j + DIR[e][1], d: e, turn: null, e: undefined, go: 0, s, v: 5, wait: 0, yaw: undefined, ox: 0, oz: 0 }); c.path = line([at(i, j, e, NEAR), at(c.i, c.j, e, -NEAR)]); this.place(c); return c; } return; }
  }
  /* Снимок для других: где машина на своей полосе, куда повернёт, с какой скоростью едет */
  snap(near) { const L = []; this.L.forEach((c, n) => { if (!c.off && (!near || near(c))) L.push([n, c.i, c.j, c.d, c.turn ? 1 : 0, c.e ?? -1, Math.round(c.s * 100) / 100, Math.round(c.v * 10) / 10, c.go ? 1 : 0]); }); return L; }
  /* Принять снимок сервера. Небольшую разницу машина проезжает плавно, рывка не видно */
  load(rows, lat = 0) {
    const got = new Set(); for (const [n, i, j, d, t, e, s, v, go] of rows) { const c = this.L[n]; if (!c) continue; got.add(n); const x = c.x, z = c.z, was = c.off, far = i !== c.i || j !== c.j || d !== c.d || !!t !== !!c.turn || t && c.turn.e !== e; c.off = 0;
      if (far || was) { Object.assign(c, { i, j, d }); c.turn = t ? { d, e } : null; c.path = t ? curve(i, j, d, e) : line([at(i - DIR[d][0], j - DIR[d][1], d, NEAR), at(i, j, d, -NEAR)]); } c.e = e < 0 ? undefined : e; c.go = go; c.v = v; c.s = Math.min(c.path.len, s + v * lat); c.ox = c.oz = 0; if (was) c.yaw = undefined; const y = c.yaw; this.place(c); const dx = x - c.x, dz = z - c.z; if (!was && Math.hypot(dx, dz) < 9) { c.ox = dx; c.oz = dz; c.x = x; c.z = z; } else c.yaw = undefined, this.place(c); void y; }
    this.L.forEach((c, n) => { if (!c.off && !got.has(n)) this.hide(c); }); this.node.clear(); for (const c of this.L) if (!c.off && (c.turn || c.e !== undefined)) { const k = key(c), q = this.node.get(k); q ? q.push(c) : this.node.set(k, [c]); } for (const q of this.node.values()) q.sort((a, b) => b.go - a.go || (b.turn ? 1 : 0) - (a.turn ? 1 : 0) || (a.path.len - a.s) - (b.path.len - b.s));
  }
  /* people: кто может оказаться перед машиной: {x, z, r, car} */
  tick(dt, people, honk, now = null) {
    const ease = Math.exp(-3 * dt); for (const c of this.L) {
      if (c.off) continue; c.ox = (c.ox || 0) * ease; c.oz = (c.oz || 0) * ease; const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), E = c.hl - 2.2, left = c.path.len - c.s - E; let lim = c.turn ? 4.4 : c.max, why = 0, still = 0;
      const see = (X, Z, r, gap, hard) => { const dx = X - c.x, dz = Z - c.z, f = dx * sx + dz * cz, s = Math.abs(dx * cz - dz * sx); if (f > 0 && f < 13 + E * 2 && s < r) { const l = Math.max(0, (f - gap) * 1.15); if (l < lim) { lim = l; why = hard; if (hard === 2) still = 1; } } };
      for (const p of people) if (Math.abs(p.x - c.x) < 18 && Math.abs(p.z - c.z) < 18) see(p.x, p.z, p.r, (p.car ? 5.4 : 4.4) + E, p.still ? 2 : 1);
      for (const o of this.L) if (o !== c && Math.abs(o.x - c.x) < 19 && Math.abs(o.z - c.z) < 19) { const dot = Math.sin(o.yaw) * sx + Math.cos(o.yaw) * cz; if (dot > .25) see(o.x, o.z, 1.6, 5.6 + E + o.hl - 2.2, 0); }
      /* перекрёсток: выбираем поворот заранее, занимаем место в очереди, ждём у стоп-линии */
      if (!c.turn && left < 17) { c.e ??= this.choose(c); const k = key(c); let q = this.node.get(k); if (!q) this.node.set(k, q = []); if (!q.includes(c)) q.push(c); const me = q.indexOf(c), M = { d: c.d, e: c.e }; let free = true; for (let n = 0; n < q.length && free; n++) { const o = q[n]; if (o !== c && (o.go || n < me) && clash(M, { d: o.d, e: o.e })) free = false; } if (free) for (const o of this.L) if (o !== c && !o.off && !o.turn && o.d === c.e && o.i === c.i + DIR[c.e][0] && o.j === c.j + DIR[c.e][1] && o.s < 7 && o.v < 1.5) free = false; if (c.wait > 16) free = true; /* светофор: на красный стоим, на жёлтый едем, только если уже не остановиться */ const L = now !== null && lit(c.i, c.j) ? phase(c.i, c.j, c.d, now) : 2; if (L === 0 || L === 1 && left > 7) { if (left > 3.2 && !(c.go && left < 4.4)) { free = false; c.go = 0; } if (c.v < .3) c.wait = Math.min(c.wait, 3); } if (free && left < 12) c.go = 1; if (!c.go) lim = Math.min(lim, Math.max(0, (left - 5.2) * .9)); else if (c.e !== c.d) lim = Math.min(lim, 4.4 + Math.max(0, left - 2) * .5); }
      const a = lim < c.v ? Math.min(9, 3.2 + (c.v - lim) * 2.4) : 2.4; c.br = lim < c.v - .35 || c.v < .3 ? 1 : 0; c.v = lim < c.v ? Math.max(lim, c.v - a * dt) : Math.min(lim, c.v + a * dt); if (c.v < .25) c.wait += dt; else if (c.v > 2) c.wait = 0;
      if (why && c.v < .4 && (c.horn -= dt) < 0) { c.horn = 4 + this.rnd() * 5; if (c.wait > 1.6) honk?.(c); }
      const px = c.x, pz = c.z, py = c.yaw; c.s += c.v * dt; if (c.s >= c.path.len) { c.s -= c.path.len; if (c.turn) { this.free(c); c.go = 0; c.d = c.e; c.turn = null; c.e = undefined; c.i += DIR[c.d][0]; c.j += DIR[c.d][1]; c.path = line([at(c.i - DIR[c.d][0], c.j - DIR[c.d][1], c.d, NEAR), at(c.i, c.j, c.d, -NEAR)]); } else { c.path = curve(c.i, c.j, c.d, c.e); c.turn = { d: c.d, e: c.e }; c.go = 1; } } this.place(c); c.st += (clamp(-wrap(c.yaw - py) / Math.max(dt, .004) * .55, -1, 1) - c.st) * Math.min(1, dt * 6); c.roll += c.v * dt / .34; c.mx = c.x - px; c.mz = c.z - pz;
    }
  }
}
void PI;
