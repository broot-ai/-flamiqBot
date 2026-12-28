/* Физика: свой бегун с шагом на ступени, скатами и пружинами плюс настоящие твёрдые тела для мячей, коробок и конусов */
import * as THREE from './three.js';
import * as CANNON from './cannon.js';
import { ground, SEA } from './city.js';
let stamp = 0;
export class Phys {
  constructor(b) { this.b = b; this.grid = b.grid; this.movers = []; this.out = []; this.world(); }
  near(x0, z0, x1, z1) { const o = this.out; o.length = 0; stamp++; for (let i = Math.floor(x0 / 4), e = Math.floor(x1 / 4); i <= e; i++) for (let j = Math.floor(z0 / 4), f = Math.floor(z1 / 4); j <= f; j++) { const a = this.grid.get(i * 4096 + j); if (a) for (const c of a) if (c.st !== stamp) { c.st = stamp; o.push(c); } } for (const m of this.movers) o.push(m); return o; }
  top(c, x, z) { if (!c.ramp) return c.y1; const [ax, a, b] = c.ramp, t = ax === 'x' ? (x - c.x0) / (c.x1 - c.x0) : (z - c.z0) / (c.z1 - c.z0); return a + (b - a) * Math.max(0, Math.min(1, t)); }
  /* Ближайшая к точке точка коробки. Машина повёрнута, поэтому её считаем в её собственных осях */
  close(c, x, z) { const k = c.car; if (!k) return [Math.max(c.x0, Math.min(c.x1, x)), Math.max(c.z0, Math.min(c.z1, z))]; const s = Math.sin(k.yaw), q = Math.cos(k.yaw), dx = x - k.x, dz = z - k.z, u = Math.max(-c.hw, Math.min(c.hw, dx * q - dz * s)), v = Math.max(-c.hl, Math.min(c.hl, dx * s + dz * q)); return [k.x + u * q + v * s, k.z - u * s + v * q]; }
  /* Высота опоры под кругом: не выше, чем можно шагнуть */
  floor(x, z, r, y, step, list) { let best = ground(x, z), on = null; for (const c of list) { let dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1); if (dx * dx + dz * dz > r * r) continue; if (c.car) { const q = this.close(c, x, z); dx = q[0] - x; dz = q[1] - z; if (dx * dx + dz * dz > r * r) continue; } const t = this.top(c, x, z); if (t <= y + step && t > best) { best = t; on = c; } } return [best, on]; }
  /* e: x y z vx vy vz r h ground */
  step(e, dt) {
    const n = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vz, e.vy) * dt / .22)), h = dt / n; e.bounced = 0; e.hit = 0;
    if (e.on && e.on.dy) e.y += e.on.dy; if (e.on?.car && e.on.car.mx !== undefined) { e.x += e.on.car.mx; e.z += e.on.car.mz; } e.car = null;
    for (let k = 0; k < n; k++) {
      const X0 = e.x, Z0 = e.z; e.x += e.vx * h; e.z += e.vz * h; { /* круче сорока восьми градусов в гору не взойти */ const g1 = ground(e.x, e.z); if (g1 > e.y + .1 && g1 > 1 && g1 - Math.max(e.y, ground(X0, Z0)) > Math.hypot(e.vx, e.vz) * h * 1.25 + .02) { e.x = X0; e.z = Z0; e.vx *= .3; e.vz *= .3; } } const L = this.near(e.x - 1.2, e.z - 1.2, e.x + 1.2, e.z + 1.2), st = e.ground ? .42 : .22;
      for (let it = 0; it < 3; it++) for (const c of L) {
        if (c.pass || e.y + e.h <= c.y0 || c.y1 <= e.y + .01) continue; const t = this.top(c, Math.max(c.x0, Math.min(c.x1, e.x)), Math.max(c.z0, Math.min(c.z1, e.z))); if (t <= e.y + st) continue; if (c.ramp && c.y0 > e.y - .1 && t - e.y > 1.2) { }
        const [px, pz] = this.close(c, e.x, e.z); let dx = e.x - px, dz = e.z - pz, d = dx * dx + dz * dz; if (d >= e.r * e.r) continue;
        if (d > 1e-9) { d = Math.sqrt(d); const m = (e.r - d) / d; e.x += dx * m; e.z += dz * m; const nx = dx / d, nz = dz / d, vn = e.vx * nx + e.vz * nz; if (c.car && !e.car) { e.car = c.car; e.nx = nx; e.nz = nz; } if (vn < 0) { e.hit = Math.max(e.hit, -vn); e.vx -= vn * nx; e.vz -= vn * nz; } }
        else if (c.car) { const s = Math.sin(c.car.yaw), q = Math.cos(c.car.yaw), u = (e.x - c.car.x) * q - (e.z - c.car.z) * s, m = (u < 0 ? -1 : 1) * (c.hw + e.r) - u; e.x += m * q; e.z -= m * s; e.car = c.car; e.nx = Math.sign(m) * q; e.nz = -Math.sign(m) * s; }
        else { const a = e.x - c.x0 + e.r, b = c.x1 - e.x + e.r, f = e.z - c.z0 + e.r, g = c.z1 - e.z + e.r, m = Math.min(a, b, f, g); if (m > 1.6) continue; if (m === a) e.x -= a; else if (m === b) e.x += b; else if (m === f) e.z -= f; else e.z += g; }
      }
      const y0 = e.y; e.y += e.vy * h; { const g1 = ground(e.x, e.z); if (g1 > 1 && e.y < g1 && e.vy > 0) e.y = g1 + .02; } if (e.vy > 0) for (const c of L) { if (c.pass || c.bounce || c.ramp || c.y0 < y0 + e.h - .02 || c.y0 > e.y + e.h) continue; const dx = Math.max(c.x0 - e.x, 0, e.x - c.x1), dz = Math.max(c.z0 - e.z, 0, e.z - c.z1); if (dx * dx + dz * dz < e.r * e.r * .5) { e.y = c.y0 - e.h; e.vy = Math.min(0, e.vy); } }
      const [g, on] = this.floor(e.x, e.z, e.r * .72, Math.max(y0, e.y), st, L);
      if (e.vy <= 0 && (e.y <= g || (e.ground && e.y - g < .46))) { if (!e.ground) e.fell = -e.vy; e.rise = (e.rise || 0) + (g - e.y); e.y = g; e.on = on; if (on?.bounce && (e.fell > 2 || !e.ground)) { e.vy = on.bounce; e.ground = false; e.bounced = 1; e.on = null; } else { e.vy = 0; e.ground = true; } } else { e.ground = false; e.on = null; }
    }
    e.vy = Math.max(e.vy, -40);
  }
  /* Застрял ли: пояс и грудь внутри чего-то твёрдого */
  stuck(e) { const y = e.y + .55; for (const c of this.near(e.x - .1, e.z - .1, e.x + .1, e.z + .1)) if (!c.pass && !c.bounce && !c.ramp && !c.car && c.y0 < y && c.y1 > y + .35 && e.x > c.x0 + .06 && e.x < c.x1 - .06 && e.z > c.z0 + .06 && e.z < c.z1 - .06) return c; return null; }
  /* Луч для камеры: доля пути до первой стены */
  ray(x, y, z, dx, dy, dz, len) {
    let best = len; const x1 = x + dx * len, z1 = z + dz * len, L = this.near(Math.min(x, x1) - .3, Math.min(z, z1) - .3, Math.max(x, x1) + .3, Math.max(z, z1) + .3), P = .16;
    for (const c of L) { if ((c.nocam || c.pass || c.bounce) && !c.awn) continue; let a = 0, b = best; const Q = c.awn ? .5 : P; for (const [o, d, l, h] of [[x, dx, c.x0 - P, c.x1 + P], [y, dy, c.y0 - Q, c.y1 + Q], [z, dz, c.z0 - P, c.z1 + P]]) { if (Math.abs(d) < 1e-6) { if (o < l || o > h) { b = -1; break; } continue; } let t0 = (l - o) / d, t1 = (h - o) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) break; } if (a <= b && a > .001 && a < best) best = a; }
    return best;
  }
  /* ---- твёрдые тела ---- */
  world() {
    const w = this.w = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) }); w.allowSleep = true; w.solver.iterations = 6; w.defaultContactMaterial.friction = .45; w.defaultContactMaterial.restitution = .35; this.dyn = []; const self = this, tmp = [];
    /* Пары считаем сами: рядом со спящим телом никто ничего не проверяет */
    w.broadphase = Object.assign(new CANNON.NaiveBroadphase(), { collisionPairs(world, p1, p2) { for (const b of self.dyn) { if (b.sleepState === 2 || !b.on) continue; const q = b.position, r = b.boundingRadius + .1, L = self.near(q.x - r, q.z - r, q.x + r, q.z + r); for (const c of L) if (c.y1 > q.y - r && c.y0 < q.y + r && !c.ramp && !c.pass) { p1.push(b); p2.push(self.still(c)); } p1.push(b); p2.push(self.land); for (const o of self.dyn) if (o !== b && o.on && (o.sleepState === 2 || o.id > b.id) && o.position.distanceTo(q) < r + o.boundingRadius) { p1.push(b); p2.push(o); } for (const k of self.kin) if (k.position.distanceTo(q) < r + k.boundingRadius) { p1.push(b); p2.push(k); if (b.sleepState === 2) b.wakeUp(); } } for (const k of self.kin) for (const b of self.dyn) if (b.sleepState === 2 && b.on && k.position.distanceTo(b.position) < b.boundingRadius + k.boundingRadius + .1) b.wakeUp(); } });
    this.land = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: w.defaultMaterial }); this.land.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(this.land); this.kin = []; void tmp;
  }
  still(c) { if (c.body) return c.body; const s = new CANNON.Vec3((c.x1 - c.x0) / 2, (c.y1 - c.y0) / 2, (c.z1 - c.z0) / 2), b = c.body = new CANNON.Body({ mass: 0, shape: new CANNON.Box(s), material: this.w.defaultMaterial }); b.position.set(c.x0 + s.x, c.y0 + s.y, c.z0 + s.z); this.w.addBody(b); b.updateAABB(); return b; }
  kine(r) { const b = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, shape: r.x ? new CANNON.Box(new CANNON.Vec3(r.x, r.y, r.z)) : new CANNON.Sphere(r) }); b.position.y = -50; this.w.addBody(b); this.kin.push(b); return b; }
  prop(kind, x, y, z) { const S = { ball: [.32, .5, .72], ball2: [.38, .5, .72], foot: [.3, .45, .66], beach: [.55, .25, .8] }[kind]; let b; if (S) { b = new CANNON.Body({ mass: S[1], shape: new CANNON.Sphere(S[0]), linearDamping: kind === 'beach' ? .35 : .22, angularDamping: .3 }); b.material = this.rub ||= new CANNON.Material('rub'); if (!this.cm) this.w.addContactMaterial(this.cm = new CANNON.ContactMaterial(this.rub, this.w.defaultMaterial, { friction: .4, restitution: .66 })); b.r = S[0]; } else { const h = kind === 'cone' ? new CANNON.Vec3(.2, .32, .2) : new CANNON.Vec3(.36, .36, .36); b = new CANNON.Body({ mass: kind === 'cone' ? .5 : .9, shape: new CANNON.Box(h), linearDamping: .12, angularDamping: .2 }); } b.position.set(x, y, z); b.home = [x, y, z]; b.sleepSpeedLimit = .25; b.sleepTimeLimit = .6; b.kind = kind; this.w.addBody(b); this.dyn.push(b); b.on = true; return b; }
  tick(dt) { this.w.step(1 / 60, dt, 3); for (const b of this.dyn) if (b.position.y < SEA - 1 || b.position.x < -502 || b.position.z < -502 || b.position.x > 150 || b.position.z > 150) { b.position.set(...b.home); b.velocity.setZero(); b.angularVelocity.setZero(); } }
}
