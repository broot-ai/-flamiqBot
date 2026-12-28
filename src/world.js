/* Общий мир комнаты: поток машин, мячи и коробки, сбитые урны, лифты, шар и вертолёт.
   Поток машин считает сервер. Мяч считает телефон того, кто его тронул последним, а сервер следит, чтобы хозяин был один */
import { Traffic } from '../public/city/js/traffic.js';
import { OWN, POOL } from '../public/city/js/kinds.js';
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, near = (p, x, z, r) => !!p.p && Math.hypot(p.p[0] - x, p.p[2] - z) < r;
const PROPS = 43, LOOSE = 2000, LIFTS = 8, FLIGHT = 76e3, KNOCKED = 45e3, FX = ['bell', 'siren', 'horn', 'fire', 'shot'], PAINT = ['#e8452e', '#ffb81e', '#19b8a6', '#7a4bd8', '#ff7ab8', '#2f6fd0', '#f4f1ea', '#17181b'];
export const crowd = n => Math.min(60, 20 + 8 * n);
export class World {
  constructor(room) { this.r = room; this.props = {}; this.loose = {}; this.lifts = {}; this.balAt = 0; this.copter = null; this.flow = null; this.out = new Set(); this.n = 0; }
  get time() { return this.r.now(); } get P() { return [...this.r.P.values()]; }
  save() { return { props: Object.fromEntries(Object.entries(this.props).map(([i, b]) => [i, b.p])), loose: this.loose, lifts: this.lifts, bal: this.balAt, heli: this.copter, flow: this.flow?.snap() }; }
  load(s) { if (!s) return; for (const i in s.props || {}) this.props[i] = { own: 0, at: this.time, p: s.props[i] }; this.loose = s.loose || {}; this.lifts = s.lifts || {}; this.balAt = s.bal || 0; this.copter = s.heli || null; if (s.flow?.length) { this.road(); this.flow.load(s.flow); } }
  road() { if (!this.flow) { this.flow = new Traffic(60, 1 + this.time % 9973); this.flow.size(crowd(this.r.P.size)); } return this.flow; }
  /* Для только что вошедшего */
  view() { const now = this.time, F = this.road(); return { props: Object.fromEntries(Object.entries(this.props).map(([i, b]) => [i, b.p])), loose: Object.fromEntries(Object.entries(this.loose).map(([i, o]) => [i, o.h])), lifts: this.lifts, bal: now - this.balAt < FLIGHT ? this.balAt : 0, heli: this.copter?.p || null, cars: [now, F.snap()] }; }

  /* ---- раз в 200 мс ---- */
  tick(now) {
    const F = this.road(), P = this.P, here = P.filter(p => p.p); this.n++; const ppl = here.filter(p => p.p[4] < 5 && p.p[1] < 1.6).map(p => ({ x: p.p[0], z: p.p[2], r: 1.6 }));
    for (const c of Object.values(this.r.cars)) if (c.x !== undefined) ppl.push({ x: c.x, z: c.z, r: 2.1, car: 1, still: !c.d }); const t = now / 1000; F.tick(.1, ppl, null, t - .1); F.tick(.1, ppl, null, t);
    if (this.n % 3 === 0) { F.size(crowd(P.length)); F.recycle(here.map(p => ({ x: p.p[0], z: p.p[2] }))); }
    if (this.n % 2 === 0) for (const p of here) this.r.send(p, ['c', now, F.snap(c => Math.hypot(c.x - p.p[0], c.z - p.p[2]) < 235)]);
    if (this.out.size) { const L = [...this.out].map(i => [this.props[i].own, i, ...this.props[i].p]); this.out.clear(); for (const p of P) { const l = L.filter(b => b[0] !== p.id); if (l.length) this.r.send(p, ['b', ...l]); } }
    if (this.n % 5) return;
    /* возвращаем на место то, что давно лежит и никому не нужно */
    const back = []; for (const [i, b] of Object.entries(this.props)) if (now - b.at > 9e4 && !here.some(p => near(p, b.p[0], b.p[2], 30))) { delete this.props[i]; back.push(+i); } if (back.length) this.r.all({ t: 'bh', l: back });
    const up = []; for (const [i, o] of Object.entries(this.loose)) if (now - o.at > KNOCKED && !here.some(p => near(p, o.x, o.z, 2.5))) { delete this.loose[i]; up.push(+i); } if (up.length) this.r.all({ t: 'lr', l: up });
    for (const [i, c] of Object.entries(this.r.cars)) { if (c.d || c.p) { c.at = now; continue; } if (c.x === undefined || now - (c.at ||= now) < 3e4 || here.some(p => near(p, c.x, c.z, now - c.at > 6e4 ? 14 : 40))) continue; this.home(i); }
    const h = this.copter; if (h) { if (P.some(p => p.p?.[4] === 4 && p.p[5] === 4)) h.at = now; else if (now - h.at > 4e4 && !here.some(p => near(p, h.p[0], h.p[2], 60))) { this.copter = null; this.r.all({ t: 'heli', p: null }); } }
  }
  home(i) { delete this.r.cars[i]; this.r.all({ t: 'k', i: +i, c: { d: 0, p: 0, h: 1 } }); }
  /* Забрать машину у водителя: она выходит из потока и становится машиной игрока */
  steal(p, [, n], now) {
    const c = Number.isInteger(n) && this.road().L[n], R = this.r; if (!c || c.off || !(p.p?.[4] < 5) || !near(p, c.x, c.z, c.hl + 7) || now - (p.qt || 0) < 1200) return; p.qt = now; if (R.round?.who.has(p.id) && R.round.st !== 'wait' || Object.values(R.cars).some(k => k.d === p.id || k.p === p.id)) return;
    let i = OWN; while (i < OWN + POOL && R.cars[i]) i++; if (i === OWN + POOL) return R.note(p, 'В городе и так много брошенных машин. Возьмите одну из них.');
    const k = R.cars[i] = { d: p.id, p: 0, f: n, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100, yaw: Math.round(c.yaw * 100) / 100, y: 0, m: 0 }; this.flow.take(c); R.all({ t: 'k', i, c: k, q: n + 1 });
  }
  moved(p, now) { if (p.p[4] === 4 && p.p[5] === 4) this.copter = { p: [p.p[0], p.p[1] - .75, p.p[2], p.p[3]], at: now }; }
  /* Кто ушёл, тот больше ничего не держит */
  left(id) { for (const b of Object.values(this.props)) if (b.own === id) { b.own = 0; b.at = this.time; } }

  /* ---- сообщения игроков ---- */
  /* Мяч: [номер, x y z, скорость, поворот, лёг, «взял себе»] */
  prop(p, [, ...L], now) {
    for (const m of L.slice(0, 12)) { if (!Array.isArray(m) || m.length !== 13) continue; const [i, x, y, z, vx, vy, vz, qx, qy, qz, qw, sl, cl] = m; if (!Number.isInteger(i) || i < 0 || i >= PROPS || !num(x, -510, 160) || !num(y, -5, 90) || !num(z, -510, 160) || ![vx, vy, vz].every(v => num(v, -60, 60)) || ![qx, qy, qz, qw].every(v => num(v, -1.01, 1.01)) || !near(p, x, z, 130)) continue;
      const b = this.props[i], busy = b && b.own && b.own !== p.id && this.r.P.has(b.own) && now - b.at < 1500; if (busy && (!cl || now - (b.cl || 0) < 250)) continue; if (b && b.own !== p.id && !cl) continue;
      this.props[i] = { own: p.id, at: now, cl: cl ? now : b?.cl || 0, p: [x, y, z, vx, vy, vz, qx, qy, qz, qw, sl ? 1 : 0] }; this.out.add(i); }
  }
  knock(p, [, i, dx, dz, v, foot, x, z], now) { if (!Number.isInteger(i) || i < 0 || i >= LOOSE || this.loose[i] || !num(dx, -60, 60) || !num(dz, -60, 60) || !num(v, 0, 40) || !num(x, -510, 160) || !num(z, -510, 160) || !near(p, x, z, 14)) return; const h = [dx, dz, v, foot ? 1 : 0]; this.loose[i] = { h, x, z, at: now, by: p.id }; this.r.all({ t: 'n', i, h }, p); }
  rest(p, [, i, ...q]) { const o = this.loose[i]; if (!o || o.by !== p.id || o.h[4] || q.length !== 7 || !num(q[0], -560, 200) || !num(q[1], -40, 90) || !num(q[2], -560, 200) || !q.slice(3).every(v => num(v, -1.01, 1.01))) return; o.h[4] = q; this.r.all({ t: 'lay', i, p: q }, p); }
  lift(p, [, i, up, y], now) { if (!Number.isInteger(i) || i < 0 || i >= LIFTS || !num(y, -2, 110)) return; const s = this.lifts[i] = [up ? 1 : 0, y, now]; this.r.all({ t: 'lift', i, s }, p); }
  fly(p, m, now) { if (now - this.balAt < FLIGHT) return; this.balAt = now; this.r.all({ t: 'bal', at: now }); }
  paint(p, [, i, c]) { const k = this.r.cars[i]; if (k?.d !== p.id || !PAINT.includes(c)) return; k.col = c; this.r.all({ t: 'paint', i, c }, p); }
  fx(p, [, k], now) { if (!FX.includes(k) || now - (p.fx || 0) < 900) return; p.fx = now; this.r.all({ t: 'fx', id: p.id, k }, p); }
}
