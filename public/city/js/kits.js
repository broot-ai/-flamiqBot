/* Большие готовые модели: спецмашины, автобусы, вертолёт, звери. Лежат отдельными файлами и грузятся, когда нужны.
   Модели: Polyfork (polyfork.dev), лицензия CC BY 4.0 */
import * as THREE from './three.js';
const wait = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .05 });
export const kit = n => wait[n] ||= fetch('m/' + n + '.bin').then(r => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then(open).catch(e => { delete wait[n]; throw e; });
function open(buf) {
  const len = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), o = 4 + len;
  for (const e of H.parts) { const g = e.g = new THREE.BufferGeometry(), p = new Int16Array(buf, o + e.p, e.n * 4), q = new Int8Array(buf, o + e.q, e.n * 4), P = new Float32Array(e.n * 3), N = new Int8Array(e.n * 3), C = new Uint8Array(e.n * 3), c = new Uint8Array(buf, o + e.c, e.n * 4); for (let i = 0; i < e.n; i++) for (let a = 0; a < 3; a++) { P[i * 3 + a] = p[i * 4 + a] / 32767 * e.s; N[i * 3 + a] = q[i * 4 + a]; C[i * 3 + a] = c[i * 4 + a]; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + e.i, e.m), 1)); if (e.j !== undefined) { e.J = new Uint8Array(buf, o + e.j, e.n * 4); e.W = new Uint8Array(buf, o + e.w, e.n * 4); } }
  H.f32 = (at, n) => new Float32Array(buf.slice(o + at, o + at + n * 4)); return H;
}
export const kitMat = mat;
/* Отдельная вещь с подвижными частями: вертолёт */
export async function thing(n, s = 1) { const H = await kit(n), G = new THREE.Group(), P = {}; for (const e of H.parts) { const m = new THREE.Mesh(e.g, mat); m.position.set(...e.at); m.castShadow = m.receiveShadow = true; G.add(m); P[e.name] = m; } G.scale.setScalar(s); return { G, P, sz: H.sz }; }
/* Размеры машин: половина ширины и длины, высота, масштаб модели, предел скорости, есть ли сирена */
export { DIM } from './kinds.js';
import { DIM } from './kinds.js';
import { stick } from './warp.js';
/* Много одинаковых машин разом: кузов и колёса по сторонам */
export class Kits {
  constructor(scene) { this.scene = scene; this.S = {}; this.A = new THREE.Matrix4(); this.B = new THREE.Matrix4(); this.C = new THREE.Matrix4(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.k = new THREE.Vector3(1, 1, 1); }
  type(n) { let t = this.S[n]; if (t) return t; t = this.S[n] = { n: 0, L: null }; const D = DIM[n], mk = (g, m) => { const x = new THREE.InstancedMesh(g, mat, m); x.count = 0; x.frustumCulled = false; x.castShadow = x.receiveShadow = true; this.scene.add(x); return x; }; kit(n).then(H => { const L = [], W = {}; for (const e of H.parts) { if (e.name === 'body') { L.push({ m: mk(e.g, 12), at: [[0, 0, 0]] }); continue; } const side = e.at[0] < 0 ? 'l' : 'r'; if (W[side]) W[side].at.push(e.at); else L.push(W[side] = { at: [e.at], w: 1, g: e.g }); } for (const x of L) if (x.w) x.m = mk(x.g, 12 * x.at.length); t.L = L; t.s = D.s; }).catch(() => { setTimeout(() => { delete this.S[n]; }, 4000); }); return t; }
  begin() { for (const k in this.S) { const t = this.S[k]; t.n = 0; if (t.L) for (const x of t.L) x.n = 0; } }
  add(n, x, y, z, yaw, pit, tilt, roll, st) { const t = this.type(n); if (!t.L || t.n >= 12) return; t.n++; this.A.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(pit, yaw, tilt)), this.k.set(...t.s)); for (const p of t.L) for (const a of p.at) { this.B.makeTranslation(...a); if (p.w) { this.e.set(roll, a[2] > 0 ? -st * .5 : 0, 0); this.B.multiply(this.C.makeRotationFromEuler(this.e)); } this.C.multiplyMatrices(this.A, this.B); if (p.w) { const E = this.C.elements; [E[12], E[14]] = stick(x, z, E[12] - x, E[14] - z); } p.m.setMatrixAt(p.n++, this.C); } }
  end() { for (const k in this.S) { const t = this.S[k]; if (t.L) for (const x of t.L) { x.m.count = x.n; x.m.visible = x.n > 0; if (x.n) x.m.instanceMatrix.needsUpdate = true; } } }
}
