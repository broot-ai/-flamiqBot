/* Что рисовать в этом кадре: предметы за спиной и слишком далёкие видеокарте не отдаём.
   Владельцы сеток ничего не замечают: полные списки хранятся здесь, а в сетку попадает только видимое */
import * as THREE from './three.js';
const P = new THREE.Matrix4(), F = new THREE.Frustum(), A = new THREE.Vector3();
export const eye = new THREE.Vector3();
let a = { normal: new THREE.Vector3(), constant: 1e9 }, b = a;
/* Боковые плоскости взгляда. Запас растёт с расстоянием: улицы в шейдере немного раздвинуты */
export const seen = (x, y, z, r) => { const d = Math.hypot(x - eye.x, z - eye.z), m = r + 6 + d * .05; return a.normal.x * x + a.normal.y * y + a.normal.z * z + a.constant > -m && b.normal.x * x + b.normal.y * y + b.normal.z * z + b.constant > -m; };
class Pack {
  constructor(m, r) { this.m = m; const n = this.n = m.count, g = m.geometry; g.boundingSphere || g.computeBoundingSphere(); this.r = g.boundingSphere.radius; this.far = r || Math.max(70, Math.min(420, this.r * 95)); this.M = m.instanceMatrix.array.slice(0, n * 16); this.C = m.instanceColor ? m.instanceColor.array.slice(0, n * 3) : null; this.dirty = 1;
    m.setMatrixAt = (i, q) => { q.toArray(this.M, i * 16); this.dirty = 1; }; m.getMatrixAt = (i, q) => { q.fromArray(this.M, i * 16); }; if (this.C) { m.setColorAt = (i, c) => { c.toArray(this.C, i * 3); this.dirty = 1; }; m.getColorAt = (i, c) => { c.fromArray(this.C, i * 3); }; } }
  run() { const { m, M, C, n, r, far } = this, D = m.instanceMatrix.array, E = C && m.instanceColor.array, sh = m.castShadow; let k = 0; for (let i = 0; i < n; i++) { const o = i * 16, x = M[o + 12], z = M[o + 14], d = Math.hypot(x - eye.x, z - eye.z); if (d > far || !(sh && d < 40) && !seen(x, M[o + 13], z, r * 1.6)) continue; for (let j = 0; j < 16; j++) D[k * 16 + j] = M[o + j]; if (E) for (let j = 0; j < 3; j++) E[k * 3 + j] = C[i * 3 + j]; k++; }
    m.count = k; this.dirty = 0; up(m.instanceMatrix, k * 16); if (E) up(m.instanceColor, k * 3); }
}
export const up = (q, n) => { q.clearUpdateRanges(); q.addUpdateRange(0, Math.max(n, 1)); q.needsUpdate = true; };
export class Sift {
  constructor(scene) { this.L = []; this.f = []; this.p = new THREE.Vector3(1e9, 0, 0); this.q = new THREE.Quaternion(); this.v = 0; scene.traverse(m => { if (!m.isInstancedMesh || m.frustumCulled || m.count < 30 || m.userData.nr) return; const g = m.geometry; if (Object.values(g.attributes).some(e => e.isInstancedBufferAttribute) || (g.index?.count || g.attributes.position.count) / 3 * m.count < 2500) return; this.L.push(new Pack(m)); }); }
  add(f) { this.f.push(f); }
  /* Пересчёт, когда взгляд повернулся на пару градусов или сдвинулся на полметра */
  tick(cam, k = 1) { const s = cam.fov * cam.aspect + k; if (cam.position.distanceToSquared(this.p) < .25 && Math.abs(cam.quaternion.dot(this.q)) > .9998 && this.v === s) { for (const l of this.L) if (l.dirty) l.run(); return; }
    this.v = s; this.p.copy(cam.position); this.q.copy(cam.quaternion); cam.updateMatrixWorld(); F.setFromProjectionMatrix(P.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); [a, b] = F.planes; eye.copy(cam.position); for (const l of this.L) l.run(); for (const f of this.f) f(k); }
}
