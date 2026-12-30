/* Сигнализация машин на стоянке: прыгнули на крышу — машина воет и мигает. Чем дальше, тем тише и глуше */
import { Sound } from './sound.js';
export const FAR = 100, LONG = 14; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* Громкость по расстоянию: рядом полная, к ста метрам — тишина */
export const loud = d => Math.max(0, 1 - d / FAR) ** 2 / (1 + d * .05);
/* Стоит ли точка на крыше этой машины */
export const atop = (o, k) => { const c = k.c, dx = o.x - k.x, dz = o.z - k.z; if (dx * dx + dz * dz > 30 || Math.abs(o.y - c.y1) > .3) return false; const s = Math.sin(k.yaw), q = Math.cos(k.yaw); return Math.abs(dx * q - dz * s) < c.hw + .25 && Math.abs(dx * s + dz * q) < c.hl + .25; };
export class Alarms {
  constructor(parked, free) { this.L = parked; this.free = free; this.on = new Map(); this.up = new WeakMap(); this.t = 0; }
  hit(k) { if (!this.L.includes(k) || k.x > 9e4 || !this.free(k)) return; const a = this.on.get(k); if (a) a.t = Math.max(a.t, LONG - 4); else this.on.set(k, { t: LONG, n: 0, s: null }); }
  end(k, chirp, d = 0) { const a = this.on.get(k); if (!a) return; a.s?.stop(); k.blink = 0; this.on.delete(k); if (chirp && d < 40) Sound.chirp(loud(d)); }
  /* Другие игроки: воздух, а потом крыша — значит, прыгнули */
  watch(P) { for (const o of P) { if (!o.here || o.mode >= 5) continue; const y = this.up.get(o); this.up.set(o, o.y); if (y === undefined || o.y >= y || y - o.y < .02) continue; for (const k of this.L) if (o.y < k.c.y1 + .3 && y > k.c.y1 + .06 && atop({ x: o.x, y: k.c.y1, z: o.z }, k)) { this.hit(k); break; } } }
  tick(dt, me, yaw, P) {
    if ((this.t -= dt) < 0) { this.t = .06; this.watch(P); }
    for (const [k, a] of this.on) {
      const dx = k.x - me.x, dz = k.z - me.z, d = Math.hypot(dx, dz, k.y - me.y); if (!this.free(k) || k.x > 9e4) { this.end(k, 1, d); continue; } if ((a.t -= dt) <= 0) { this.end(k); continue; }
      a.n += dt; k.blink = a.n % .8 < .4 ? 1 : 0; const v = loud(d) * Math.min(1, a.t / .3); a.s ||= Sound.alarm(LONG + 5); a.s?.set(v * .55, 700 + 11000 * loud(d * 1.4), Math.sin(wrap(Math.atan2(dx, dz) - yaw)) * Math.min(.8, d / 9));
    }
  }
}
