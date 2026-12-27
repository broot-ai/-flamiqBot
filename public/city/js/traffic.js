/* Движение: правая полоса, очередь на перекрёстке, дистанция, тормоз перед людьми. Дороги — сетка из шести улиц в каждую сторону */
const N = i => (i - 2.5) * 52, PI = Math.PI, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const LANE = 1.85, NEAR = 7.2;
const ok = (i, j) => i >= 0 && j >= 0 && i < 6 && j < 6, right = d => [-DIR[d][1], DIR[d][0]];
/* Точка на полосе: d — куда едем, m — метры от середины перекрёстка (минус — до него) */
const at = (i, j, d, m) => { const [x, z] = DIR[d], [a, c] = right(d); return [N(i) + x * m + a * LANE, N(j) + z * m + c * LANE]; };
function curve(i, j, d, e) { const A = at(i, j, d, -NEAR), B = at(i, j, e, NEAR), P = []; if (d === e) for (let k = 0; k <= 12; k++) P.push([A[0] + (B[0] - A[0]) * k / 12, A[1] + (B[1] - A[1]) * k / 12]); else { const c = DIR[d][0] ? [B[0], A[1]] : [A[0], B[1]]; for (let k = 0; k <= 12; k++) { const t = k / 12, u = 1 - t, q = .62, C1 = [A[0] + (c[0] - A[0]) * q, A[1] + (c[1] - A[1]) * q], C2 = [B[0] + (c[0] - B[0]) * q, B[1] + (c[1] - B[1]) * q]; P.push([0, 1].map(n => u * u * u * A[n] + 3 * u * u * t * C1[n] + 3 * u * t * t * C2[n] + t * t * t * B[n])); } } return line(P); }
function line(P) { const L = [0]; for (let k = 1; k < P.length; k++) L.push(L[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); return { P, L, len: L.at(-1) }; }
function pick(p, s) { let k = 1; while (k < p.L.length - 1 && p.L[k] < s) k++; const t = clamp((s - p.L[k - 1]) / (p.L[k] - p.L[k - 1] || 1), 0, 1), a = p.P[k - 1], b = p.P[k]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
/* Мешают ли друг другу два проезда через один перекрёсток */
export const clash = (a, b) => { if (a.d === b.d) return a.e === b.e; const opp = (a.d + 2) % 4 === b.d, r = x => (x.d + 1) % 4 === x.e, l = x => (x.d + 3) % 4 === x.e; if (a.e === b.e) return true; if (r(a) || r(b)) return false; return !(opp && !l(a) && !l(b)); };
export class Traffic {
  constructor(n, seed = 7) { let q = seed; this.rnd = () => (q = q * 16807 % 2147483647) / 2147483647; this.node = new Map(); this.L = []; const used = new Set(); for (let k = 0; k < n; k++) { let i, j, d, key; do { i = this.rnd() * 6 | 0; j = this.rnd() * 6 | 0; d = this.rnd() * 4 | 0; key = i + ',' + j + ',' + d; } while (!ok(i + DIR[d][0], j + DIR[d][1]) || used.has(key)); used.add(key); const c = { i: i + DIR[d][0], j: j + DIR[d][1], d, turn: null, s: 4 + this.rnd() * 14, v: 4, st: 0, roll: 0, y: 0, wait: 0, sh: 0, shT: 0, max: 6.2 + this.rnd() * 2.4, horn: 0 }; c.path = line([at(i, j, d, NEAR), at(c.i, c.j, d, -NEAR)]); this.L.push(c); this.place(c); } }
  place(c) { const a = pick(c.path, c.s - 1.2), b = pick(c.path, c.s + 1.2), m = pick(c.path, c.s), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); c.yaw = c.yaw === undefined ? yaw : c.yaw + wrap(yaw - c.yaw); c.x = m[0] - Math.cos(c.yaw) * c.sh; c.z = m[1] + Math.sin(c.yaw) * c.sh; }
  choose(c) { const o = []; for (const e of [c.d, (c.d + 1) % 4, (c.d + 3) % 4]) if (ok(c.i + DIR[e][0], c.j + DIR[e][1])) o.push(e); return o[this.rnd() * o.length | 0]; }
  /* people: кто может оказаться перед машиной: {x, z, r, car} */
  tick(dt, people, honk) {
    for (const c of this.L) {
      const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw), left = c.path.len - c.s; let lim = c.turn ? 4.4 : c.max, why = 0, still = 0;
      const see = (X, Z, r, gap, hard) => { const dx = X - c.x, dz = Z - c.z, f = dx * sx + dz * cz, s = Math.abs(dx * cz - dz * sx); if (f > 0 && f < 13 && s < r) { const l = Math.max(0, (f - gap) * 1.15); if (l < lim) { lim = l; why = hard; if (hard === 2) still = 1; } } };
      for (const p of people) if (Math.abs(p.x - c.x) < 14 && Math.abs(p.z - c.z) < 14 && !(p.still && c.shT > 0)) see(p.x, p.z, p.r, p.car ? 5.4 : 4.4, p.still ? 2 : 1);
      for (const o of this.L) if (o !== c && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14) { const dot = Math.sin(o.yaw) * sx + Math.cos(o.yaw) * cz; if (dot > .25) see(o.x, o.z, 1.6, 5.6, 0); }
      /* перекрёсток: выбираем поворот заранее, занимаем место в очереди, ждём у стоп-линии */
      if (!c.turn && left < 17) { c.e ??= this.choose(c); const k = c.i * 8 + c.j; let q = this.node.get(k); if (!q) this.node.set(k, q = []); if (!q.includes(c)) q.push(c); const me = q.indexOf(c), M = { d: c.d, e: c.e }; let free = true; for (let n = 0; n < q.length && free; n++) { const o = q[n]; if (o !== c && (o.go || n < me) && clash(M, { d: o.d, e: o.e })) free = false; } if (free) for (const o of this.L) if (o !== c && !o.turn && o.d === c.e && o.i === c.i + DIR[c.e][0] && o.j === c.j + DIR[c.e][1] && o.s < 7 && o.v < 1.5) free = false; if (c.wait > 16) free = true; if (free && left < 12) c.go = 1; if (!c.go) lim = Math.min(lim, Math.max(0, (left - 5.2) * .9)); else if (c.e !== c.d) lim = Math.min(lim, 4.4 + Math.max(0, left - 2) * .5); }
      const a = lim < c.v ? Math.min(9, 3.2 + (c.v - lim) * 2.4) : 2.4; c.br = lim < c.v - .35 || c.v < .3 ? 1 : 0; c.v = lim < c.v ? Math.max(lim, c.v - a * dt) : Math.min(lim, c.v + a * dt); if (c.v < .25) c.wait += dt; else if (c.v > 2) c.wait = 0;
      if (why && c.v < .4 && (c.horn -= dt) < 0) { c.horn = 4 + this.rnd() * 5; if (c.wait > 1.6) honk?.(c); }
      /* стоячая преграда на полосе: объезжаем, если навстречу никого */
      if (still && c.wait > 2.5 && c.shT <= 0 && !c.turn && left > 15 && !this.L.some(o => { if (o === c) return false; const dx = o.x - c.x, dz = o.z - c.z, f = dx * sx + dz * cz; return f > 0 && f < 30 && Math.abs(dx * cz - dz * sx) < 6 && Math.sin(o.yaw) * sx + Math.cos(o.yaw) * cz < 0; })) c.shT = 4.2; if (c.shT > 0) c.shT -= dt * Math.min(1, c.v / 3 + .15); c.sh += ((c.shT > 0 ? -3.5 : 0) - c.sh) * (1 - Math.exp(-1.6 * dt));
      const px = c.x, pz = c.z, py = c.yaw; c.s += c.v * dt; if (c.s >= c.path.len) { c.s -= c.path.len; if (c.turn) { const q = this.node.get(c.i * 8 + c.j); q.splice(q.indexOf(c), 1); c.go = 0; c.d = c.e; c.turn = null; c.e = undefined; c.i += DIR[c.d][0]; c.j += DIR[c.d][1]; c.path = line([at(c.i - DIR[c.d][0], c.j - DIR[c.d][1], c.d, NEAR), at(c.i, c.j, c.d, -NEAR)]); } else { c.path = curve(c.i, c.j, c.d, c.e); c.turn = { d: c.d, e: c.e }; c.go = 1; } } this.place(c); c.st += (clamp(-wrap(c.yaw - py) / Math.max(dt, .004) * .55, -1, 1) - c.st) * Math.min(1, dt * 6); c.roll += c.v * dt / .34; c.mx = c.x - px; c.mz = c.z - pz;
    }
  }
}
void PI;
