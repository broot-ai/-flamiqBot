/* Светофоры. Фаза зависит только от общего времени города, поэтому у всех игроков горит одно и то же */
import * as THREE from './three.js';
import { open } from './land.js';
const N = i => -338 + i * 52, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], CYCLE = 18;
/* Светофор стоит там, где сходятся хотя бы три улицы, через один перекрёсток */
export const lit = (i, j) => (i + j) % 2 === 0 && [0, 1, 2, 3].filter(d => open(i, j, d)).length > 2;
/* 0 красный, 1 жёлтый, 2 зелёный для едущих в сторону d; t — секунды */
export function phase(i, j, d, t) { let q = ((t + (i * 5 + j * 3) % 9 * 2) % CYCLE + CYCLE) % CYCLE; if (d % 2) q = (q + CYCLE / 2) % CYCLE; return q < 6.8 ? 2 : q < 8.3 ? 1 : 0; }
/* Столб на углу перед перекрёстком, справа от подъезжающих: d — куда они едут */
export const POSTS = (() => { const L = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (lit(i, j)) for (let d = 0; d < 4; d++) if (open(i, j, (d + 2) % 4)) { const [x, z] = DIR[d]; L.push({ i, j, d, x: N(i) - x * 6.9 - z * 6.5, z: N(j) - z * 6.9 + x * 6.5 }); } return L; })();
export class Lights {
  constructor(scene, U) {
    const n = POSTS.length, o = new THREE.Object3D(), parts = [[new THREE.CylinderGeometry(.055, .075, 2.9, 10).translate(0, 1.45, 0), '#3a3f45'], [new THREE.CylinderGeometry(.13, .15, .22, 12).translate(0, .11, 0), '#2a2e33'], [new THREE.BoxGeometry(.40, 1.16, .26).translate(0, 3.42, 0), '#1e2125'], ...[0, 1, 2].map(k => [new THREE.CylinderGeometry(.165, .165, .17, 16, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 3.79 - k * .36, .20), '#15171a'])];
    for (const [g, c] of parts) { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: .3, side: 2 }), n); POSTS.forEach((p, k) => { o.position.set(p.x, .15, p.z); o.rotation.set(0, Math.atan2(-DIR[p.d][0], -DIR[p.d][1]), 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.frustumCulled = false; m.castShadow = parts.indexOf(parts.find(q => q[0] === g)) < 3; scene.add(m); }
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), m = this.m = new THREE.InstancedMesh(new THREE.CircleGeometry(.135, 18).translate(0, 0, .135), mat, n * 3); m.frustumCulled = false; this.k = new Int8Array(n).fill(-1); this.c = ['#ff3b2f', '#ffc22e', '#2fe07a'].map(c => new THREE.Color(c)); this.off = ['#3a1210', '#33280c', '#0c2e1a'].map(c => new THREE.Color(c));
    POSTS.forEach((p, k) => { for (let l = 0; l < 3; l++) { o.position.set(p.x, .15 + 3.79 - l * .36, p.z); o.rotation.set(0, Math.atan2(-DIR[p.d][0], -DIR[p.d][1]), 0); o.updateMatrix(); m.setMatrixAt(k * 3 + l, o.matrix); m.setColorAt(k * 3 + l, this.off[l]); } }); scene.add(m); void U;
  }
  tick(t) { let ch = false; POSTS.forEach((p, k) => { const f = phase(p.i, p.j, p.d, t); if (f === this.k[k]) return; this.k[k] = f; ch = true; for (let l = 0; l < 3; l++) this.m.setColorAt(k * 3 + l, l === f ? this.c[l] : this.off[l]); }); if (ch) this.m.instanceColor.needsUpdate = true; }
}
