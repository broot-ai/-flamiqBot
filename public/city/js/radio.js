/* Музыка из окон. Настоящие песни: CC0 и записи, ставшие общим достоянием. Песня и место в ней идут по часам города, поэтому рядом стоящие слышат одно и то же */
import * as THREE from './three.js';
import { Sound } from './sound.js';
import { hill } from './hill.js';
export const SONGS = [['Bohemian Groove', 'HoliznaCC0', 226], ['Highway Fever', 'HoliznaCC0', 240], ['House of the Rising Sun', 'HoliznaCC0', 240], ['Home Town Fairwell', 'HoliznaCC0', 232], ['Starving for Something', 'HoliznaCC0', 240], ['By the Light of the Silvery Moon', 'Billy Murray & Haydn Quartet', 161], ['Vesti la giubba', 'Enrico Caruso', 183], ['Because', 'John McCormack', 130]];
const FAR = 42, SHIFT = 1500, rnd = s => () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296; };
/* Окна, из которых может играть: снаружи, не выше пятого этажа */
export function sills(b) { const L = []; for (const w of b.wins.values()) for (let i = 0; i < w.p.length / 3; i += 4) { const g = k => (w.p[i * 3 + k] + w.p[i * 3 + 3 + k]) / 2, x = g(0), y = w.p[i * 3 + 1], z = g(2); if (y < 1 || y > 15 || x > 440 || w.p[i * 3 + 7] - y < 1.1) continue; const nx = w.n[i * 3], nz = w.n[i * 3 + 2], q = b.cols.some(c => c.y0 < y + .8 && c.y1 > y + .8 && x + nx * 1.4 > c.x0 && x + nx * 1.4 < c.x1 && z + nz * 1.4 > c.z0 && z + nz * 1.4 < c.z1); if (!q) L.push([x + nx * .25, y + .6, z + nz * .25, nx, nz]); } return L; }
export class Radio {
  constructor(scene, L) { this.L = L; this.spots = []; this.key = null; this.buf = new Map(); this.t = 0; this.told = new Set(); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '900 52px Rubik,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffb347'; x.strokeStyle = '#4a2208'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeText('♪', 32, 34); x.fillText('♪', 32, 34); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; this.S = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; }); }
  /* Каждые двадцать пять минут музыка переезжает в другие окна */
  pick(k) { const r = rnd(k * 7919 + 17), o = []; for (let n = 0; n < 900 && o.length < 26 && this.L.length; n++) { const w = this.L[r() * this.L.length | 0]; if (o.every(p => Math.hypot(p[0] - w[0], p[2] - w[2]) > 74)) o.push(w); } this.spots = o; }
  tick(dt, clock, me, yaw, tell) {
    const k = Math.floor(clock / SHIFT); if (k !== this.key) { this.key = k; this.pick(k); }
    let b = null, bd = FAR + 14, bi = 0; if (me.x < 440) this.spots.forEach((p, i) => { const d = Math.hypot(p[0] - me.x, (p[1] - me.y - 1) * .6, p[2] - me.z); if (d < bd) { bd = d; b = p; bi = i; } });
    this.near = b && [b, bd];
    this.S.forEach((s, i) => { s.visible = !!b && bd < FAR && Sound.on; if (!s.visible) return; const f = (clock * .32 + i / 3) % 1, a = Math.sin(f * 5 + i * 2) * .28; s.position.set(b[0] + b[3] * (.3 + f * .5) - b[4] * a, b[1] + .4 + f * 1.7 + hill(b[0], b[2]), b[2] + b[4] * (.3 + f * .5) + b[3] * a); s.scale.setScalar(.62 * Math.min(1, f * 5)); s.material.opacity = Math.min(1, (1 - f) * 2.2); });
    if ((this.t -= dt) > 0) return; this.t = .15; if (!b || !Sound.on) { Sound.tape(null); return; }
    const n = (bi + k) % SONGS.length, S = SONGS[n], at = (clock + bi * 41) % S[2], B = this.buf.get(n); if (!B) { Sound.tape(null); if (B === undefined) this.load(n); return; }
    const v = Math.max(0, 1 - bd / FAR), a = Math.atan2(b[0] - me.x, b[2] - me.z) - yaw; Sound.tape(B, bi + '|' + n + '|' + k, at, v * v * .75, 700 + 6500 * v * v, Math.sin(a) * Math.min(.8, bd / 9)); if (v > .62 && !this.told.has(n)) { this.told.add(n); tell('♪ ' + S[0] + ' — ' + S[1]); }
  }
  load(n) { this.buf.set(n, null); if (this.buf.size > 2) for (const q of this.buf.keys()) if (q !== n) { this.buf.delete(q); break; } fetch('song/' + (n + 1) + '.mp3').then(r => r.arrayBuffer()).then(a => Sound.decode(a, SONGS[n][2])).then(b => { if (this.buf.has(n)) this.buf.set(n, b); }).catch(() => { setTimeout(() => this.buf.delete(n), 15e3); }); }
}
