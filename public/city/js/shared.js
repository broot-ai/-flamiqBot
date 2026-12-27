/* Общие предметы: мячи, коробки, урны, лифты, шар, вертолёт и машины. У всех игроков они в одном месте.
   Мяч считает телефон того, кто его тронул последним, остальные повторяют за ним. Главный во всём сервер */

const hyp = Math.hypot, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
export class Shared {
  /* c: town, me, P, props, loose, lifts, rides, flow, parked, W, home(k), fx(k, p), jet(o), drive(), play() */
  constructor(c) { this.c = c; this.sendT = 0; c.loose.say = m => c.town.say(m); c.rides.say = m => c.town.say(m); this.kin = Array.from({ length: 6 }, () => c.P.kine(.42)); }
  get id() { return this.c.town.id; } get on() { return this.c.town.on; }

  /* ---------- вошли в город: ставим всё так, как у остальных ---------- */
  hello(w = {}) {
    const { c } = this; c.loose.net = c.rides.net = 1; for (const b of c.props) this.back(b); for (const [i, p] of Object.entries(w.props || {})) this.put(c.props[i], p, 0, 1); c.loose.home(); for (const [i, h] of Object.entries(w.loose || {})) this.knock(+i, h, 1);
    for (const k of c.parked) if (k.moved && !k.net) c.home(k); c.lifts.forEach((l, i) => { const s = w.lifts?.[i]; if (s) this.lift(i, s, 1); }); const B = c.rides.bal; B.up = 0; Object.assign(B, { x: B.hx, y: B.hy, z: B.hz }); if (w.bal) this.bal(w.bal); this.heli(w.heli); if (w.cars) this.cars(w.cars);
  }
  bye() { const { c } = this; c.loose.net = c.rides.net = 0; c.flow.size(26); for (const o of c.loose.act) o.back = 24; for (const b of c.props) b.own = 0; for (const k of this.kin) k.position.y = -50; if (c.rides.heli.on === 2) c.rides.heli.on = 0; for (const k of c.parked) if (k.moved) k.idle = 0; }
  got(m) {
    const { c } = this; switch (m.t) {
      case 'n': this.knock(m.i, m.h); break; case 'lay': { const o = c.loose.L[m.i]; if (o) c.loose.rest(o, m.p); break; } case 'lr': for (const i of m.l) { const o = c.loose.L[i]; if (o?.fly) c.loose.reset(o); } break; case 'bh': for (const i of m.l) if (c.props[i]) this.back(c.props[i]); break;
      case 'lift': this.lift(m.i, m.s); break; case 'bal': this.bal(m.at); break; case 'heli': this.heli(m.p); break; case 'paint': if (c.parked[m.i]) c.parked[m.i].col = m.c; break; case 'fx': { const p = c.town.P.get(m.id); if (p) c.fx(m.k, p); break; }
    }
  }
  /* Поток машин ведёт сервер */
  cars([at, rows]) { /* часы: самое быстрое сообщение точнее всех */ const t = this.c.town, k = at - Date.now(); if (k > t.skew || t.skew - k > 5000) t.skew = k; this.c.flow.load(rows, Math.max(0, Math.min(1, (this.c.town.time - at) / 1000))); }

  /* ---------- мячи и коробки ---------- */
  claim(b) { if (!this.on || b.own === this.id) return; b.own = this.id; b.clT = performance.now(); b.cl = 1; b.sl = 0; b.fx = null; }
  back(b) { b.own = 0; b.fx = null; b.sl = 1; b.position.set(...b.home); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.set(0, 0, 0, 1); b.wakeUp(); }
  /* p: x y z vx vy vz qx qy qz qw лёг */
  put(b, p, own, now) {
    if (!b) return; if (!now && b.own === this.id && performance.now() - b.clT < 600) return; b.own = p[10] ? 0 : own; b.sl = p[10] ? 1 : 0; const q = b.position, d = hyp(p[0] - q.x, p[1] - q.y, p[2] - q.z); if (now || d > 3) { q.set(p[0], p[1], p[2]); b.fx = null; } else b.fx = { x: p[0] - q.x, y: p[1] - q.y, z: p[2] - q.z, t: .2 }; b.wakeUp(); b.velocity.set(p[3], p[4], p[5]); if (!b.r || p[10]) b.quaternion.set(p[6], p[7], p[8], p[9]); if (p[10]) { b.velocity.setZero(); b.angularVelocity.setZero(); if (!b.fx) b.sleep(); }
  }
  recv(L) { for (const [own, i, ...p] of L) if (own !== this.id) this.put(this.c.props[i], p, own); }
  tick(dt) {
    const { c } = this; if (!this.on) return; const { me, town } = c, P = [...town.P.values()].filter(p => p.here), near = P.map(p => [p, hyp(p.x - me.x, p.z - me.z)]).filter(x => x[1] < 40 && x[0].mode < 5).sort((a, b) => a[1] - b[1]);
    /* чужие игроки тоже отталкивают мяч */ this.kin.forEach((k, i) => { const p = near[i]?.[0]; if (!p) { k.position.y = -50; k.velocity.setZero(); return; } k.position.set(p.x, p.y + .4, p.z); k.velocity.set(Math.sin(p.yaw) * p.v, 0, Math.cos(p.yaw) * p.v); });
    const now = performance.now(), mine = me.x, D = c.drive(); void mine; this.sendT -= dt; const out = []; for (const b of c.props) {
      if (b.fx) { const f = b.fx, k = Math.min(1, dt / f.t); b.position.x += f.x * k; b.position.y += f.y * k; b.position.z += f.z * k; f.x *= 1 - k; f.y *= 1 - k; f.z *= 1 - k; f.t -= dt; if (f.t <= 0) { b.fx = null; if (b.sl) b.sleep(); } }
      const q = b.position, d = hyp(q.x - me.x, q.z - me.z), v = b.velocity.length(), awake = b.sleepState !== 2;
      if (b.own !== this.id && c.play()) { if (D ? d < 3 && Math.abs(D.v) > 1 : d < .55 + (b.r || .4) && Math.abs(q.y - me.y - .5) < 1.4 && (hyp(me.vx, me.vz) > .4 || v > 1)) this.claim(b); else if (awake && v > .3 && !b.fx && (!b.own || !town.P.has(b.own)) && d < 60 && !P.some(p => { const e = hyp(q.x - p.x, q.z - p.z); return e < d || e === d && p.id < this.id; })) this.claim(b); }
      if (b.own !== this.id) continue; const sl = !awake; if (sl && b.sl) { b.own = 0; continue; } if (this.sendT <= 0 || sl && !b.sl) { b.sl = sl ? 1 : 0; const V = b.velocity, Q = b.quaternion; out.push([b.i, r2(q.x), r2(q.y), r2(q.z), r2(V.x), r2(V.y), r2(V.z), r3(Q.x), r3(Q.y), r3(Q.z), r3(Q.w), sl ? 1 : 0, b.cl ? 1 : 0]); b.cl = 0; }
    }
    if (this.sendT <= 0) this.sendT = out.length > 12 ? .5 : .2; for (let i = 0; i < out.length; i += 12) town.say(['v', ...out.slice(i, i + 12)]); void now;
  }

  /* ---------- урны, гидранты, столбики ---------- */
  knock(i, [dx, dz, v, foot, rest], now) { const L = this.c.loose, o = L.L[i]; if (!o) return; if (!o.fly) { L.hit(o, dx, dz, v, foot, 1); if (o.k === 'hydrant' && !now) this.c.jet(o); } if (rest) L.rest(o, rest, now); }

  /* ---------- лифты, шар, вертолёт ---------- */
  lift(i, [up, y, at], now) { const l = this.c.lifts[i]; if (!l) return; l.to = up ? l.y1 : l.y0; let t = Math.max(0, Math.min(60, (this.c.town.time - at) / 1000)), q = y; while (t > 0) { const d = l.to - q; if (Math.abs(d) < .02) { q = l.to; break; } q += Math.sign(d) * Math.min(Math.abs(d), Math.min(l.v, Math.abs(d) * 2 + .4) * .05); t -= .05; } if (now || Math.abs(q - l.y) > 1.5) l.y = q; }
  bal(at) { const B = this.c.rides.bal; if (!at) return; const t = (this.c.town.time - at) / 1000; if (t < 76) { B.up = 1; B.t = Math.max(0, t); } }
  heli(p) { const H = this.c.rides.heli; if (H.on) return; Object.assign(H, p ? { x: p[0], y: p[1], z: p[2], yaw: p[3] } : { x: H.hx, y: H.hy, z: H.hz, yaw: .6 }, { v: 0, vy: 0, lean: 0, bank: 0 }); }
  /* Кто стоит в лифте, едет вместе с ним */
  carry(p) { for (const l of this.c.lifts) if (l.c.dy && Math.abs(p.x - l.x) < l.w / 2 && Math.abs(p.z - l.z) < l.d / 2 && Math.abs(p.y - l.y) < 3) return l.y; return null; }
  /* Место того, кто сидит на аттракционе */
  seat(p) { const R = this.c.rides; if (p.ex === 1) { const q = R.cabin(p.ex2 | 0); return [q[0], q[1] - 1.66, q[2] + (p.id % 2 ? -.30 : .2), 0]; } if (p.ex === 2) { const [x, z, y] = R.place(p.id); return [x, .80, z, y]; } if (p.ex === 3 && R.bal.up) return [R.bal.x + (p.id % 2 ? .4 : -.4), R.bal.y + .55, R.bal.z, p.yaw]; return null; }
}
