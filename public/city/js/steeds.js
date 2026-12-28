/* Ламы и барашки, на которых катаются. Стоят на ранчо, под всадником бегут, брошенные возвращаются домой */
import { HERD, RIDE } from './kinds.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = { llama: 1.9, ram: 1.5 };
export class Steeds {
  constructor(zoo) { this.zoo = zoo; this.L = HERD.map((h, i) => ({ ...h, i, hx: h.x, hz: h.z, hy: h.yaw, y: .22, v: 0, d: 0, s0: i * 3 + 1, sz: RIDE[h.k].sz, R: RIDE[h.k], T: i * 7 })); }
  home(k) { Object.assign(k, { x: k.hx, z: k.hz, yaw: k.hy, y: .22, v: 0, d: 0, idle: 0, away: 0 }); }
  /* Сервер сказал, где скакун и кто на нём */
  got(i, c) { const k = this.L[i]; if (!k) return; if (c.h) { this.home(k); return; } k.d = c.d; k.away = 1; if (!c.d && c.x !== undefined) Object.assign(k, { x: c.x, y: c.y, z: c.z, yaw: c.yaw, v: 0 }); }
  reset() { for (const k of this.L) this.home(k); }
  near(me) { let b = null, d = 2.3; for (const k of this.L) if (!k.d) { const q = Math.hypot(k.x - me.x, k.z - me.z); if (q < d && Math.abs(k.y - me.y) < 1.8) { d = q; b = k; } } return b; }
  tick(dt, me, blobs, tint, offline, puff) {
    for (const k of this.L) {
      const d = Math.hypot(k.x - me.x, k.z - me.z); if (offline && k.away && !k.d) { k.idle = (k.idle || 0) + dt; if (k.idle > 40 && d > 30) { puff(k); this.home(k); } } if (d > 110) { if (k.g) k.g.visible = false; continue; }
      const H = this.zoo.need(k.k); if (!H) continue; if (!k.g) { this.zoo.body(k, H); k.m.material = tint(k.m.material, k.c); } k.g.visible = true; const v = Math.abs(k.v), run = v > 8.2, c = v < .35 ? 'idle' : run ? 'run' : 'walk', C = H.clips[c]; if (c !== k.clip0) { k.clip0 = c; if (c === 'idle') k.T = Math.random() * 6; } k.T += c === 'idle' ? dt : dt * v * C.d / (STEP[k.k] * k.sz * (run ? 1.75 : 1)); this.zoo.pose(k, H, c, k.T);
      k.lean = (k.lean || 0) + (Math.max(-.16, Math.min(.16, wrap(k.yaw - (k.py ?? k.yaw)) / Math.max(dt, .004) * -.05 * Math.min(1, v / 6))) - (k.lean || 0)) * Math.min(1, dt * 7); k.py = k.yaw; k.pit = (k.pit || 0) + (Math.max(-.35, Math.min(.35, -(k.vy || 0) * .035)) - (k.pit || 0)) * Math.min(1, dt * 8); k.g.position.set(k.x, k.y, k.z); k.g.rotation.set(k.pit, k.yaw, k.lean, 'YXZ'); k.m.castShadow = d < 40; if (d < 60) blobs.add(k.x, (k.fl ?? k.y) + .02, k.z, 1.5, 2.6, k.yaw);
      /* седок подпрыгивает вместе со спиной */ k.bob = c === 'idle' ? .012 * Math.sin(k.T * 2) : (run ? .13 : .05) * Math.abs(Math.sin(k.T / C.d * 6.283));
    }
  }
}
