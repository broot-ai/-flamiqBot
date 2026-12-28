/* Планировка: прямые улицы, ровные кварталы. Игра, сервер и физика считают на сетке с улицами одной ширины, а несколько проспектов рисуются шире:
   всё, что по одну сторону от проспекта, просто отодвигается. Дома при этом не меняются, растягивается только само полотно проспекта.
   Камера переносится на то же место целиком (aim), поэтому при ходьбе ничего не плывёт */
import * as THREE from './three.js';
import { HILL } from './hill.js';
/* Проспекты: где проходят их середины на сетке, на сколько метров они шире, и половина обычной улицы */
export const AVE = { x: [-338, -130, -26], z: [-338, -130, -26], add: 6 };
const H = 5, E = AVE.add, W0 = 440, one = (L, v) => { let o = 0; for (const a of L) o -= E * (1 - Math.max(0, Math.min(1, (v - a + H) / (2 * H)))); return v + o; }, back = (L, V) => { let v = V, o = 0; for (let i = L.length - 1; i >= 0; i--) { const a = L[i], hi = a + H - o, lo = a - H - o - E; if (V >= hi) break; if (V > lo) return a - H + (V - lo) * 2 * H / (2 * H + E); o += E; } return V + o; };
/* Во сколько раз шире нарисовано место: [по x, по z] */
export const wide = (x, z) => { const k = 1 + E / (2 * H), f = (L, v) => L.some(a => Math.abs(v - a) < H) ? k : 1; return x > W0 ? [1, 1] : [f(AVE.x, x), f(AVE.z, z)]; };
/* Куда попадает точка сетки: [x, z, поворот двумя числами]. Поворота больше нет */
export const bent = (x, z) => x > W0 ? [x, z, 1, 0] : [one(AVE.x, x), one(AVE.z, z), 1, 0];
/* Обратно: нарисованная точка на сетке */
export const flat = (X, Z) => X > W0 ? [X, Z] : [back(AVE.x, X), back(AVE.z, Z)];
export const turn = () => 0;
/* Деталь, жёстко сидящая на другой (колесо на машине, вагон в поезде): где ей стоять на сетке, чтобы на экране она не отъехала */
export const stick = (x, z, ox, oz) => { if (x > W0) return [x + ox, z + oz]; return [back(AVE.x, one(AVE.x, x) + ox), back(AVE.z, one(AVE.z, z) + oz)]; };
export function seen(x, z, o = {}) { const b = bent(x, z); o.x = b[0]; o.z = b[1]; o.s = 1; return o; }
/* Длинные детали (бордюры, заборы, рельсы) режем точно по краям проспектов: между ними всё прямое */
const CUT = [...AVE.x.flatMap(v => [[0, v - H], [0, v + H]]), ...AVE.z.flatMap(v => [[2, v - H], [2, v + H]])];
export function split(c) {
  const { p, n, c: k, l } = c; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); } if (x0 > W0) return;
  for (const [a, v] of CUT) { if (a ? v <= z0 || v >= z1 : v <= x0 || v >= x1) continue; const out = [], mids = new Map(), mid = (q, r) => { const u = Math.min(q, r), w = Math.max(q, r), key = u * 1e6 + w; let m = mids.get(key); if (m !== undefined) return m; m = p.length / 3; const A = p[u * 3 + a], t = (v - A) / (p[w * 3 + a] - A); for (let i = 0; i < 3; i++) { p.push(p[u * 3 + i] + (p[w * 3 + i] - p[u * 3 + i]) * t); if (n) n.push(n[u * 3 + i] + (n[w * 3 + i] - n[u * 3 + i]) * t); } if (k) { const S = c.cs || 4; for (let i = 0; i < S; i++) k.push(k[u * S + i] + (k[w * S + i] - k[u * S + i]) * t); } if (l) l.push(l[u] + (l[w] - l[u]) * t); mids.set(key, m); return m; };
    const I = c.i; for (let i = 0; i < I.length; i += 3) { const T = [I[i], I[i + 1], I[i + 2]], s = T.map(q => { const d = p[q * 3 + a] - v; return d > 1e-3 ? 1 : d < -1e-3 ? -1 : 0; }); if (!(s.includes(1) && s.includes(-1))) { out.push(...T); continue; } const zi = s.indexOf(0); if (zi >= 0) { const o = T[zi], q = T[(zi + 1) % 3], r = T[(zi + 2) % 3], m = mid(q, r); out.push(o, q, m, o, m, r); continue; } const lone = s[0] !== s[1] && s[0] !== s[2] ? 0 : s[1] !== s[0] && s[1] !== s[2] ? 1 : 2, o = T[lone], q = T[(lone + 1) % 3], r = T[(lone + 2) % 3], m = mid(o, q), e = mid(o, r); out.push(o, m, e, m, q, r, m, r, e); } c.i = out; }
}
/* То же для готовой геометрии с номерами вершин */
export function cutGeo(g) { const A = g.attributes, c = { p: [...A.position.array], n: A.normal && [...A.normal.array], c: A.color && [...A.color.array], cs: A.color?.itemSize, l: A.aL && [...A.aL.array], i: g.index ? [...g.index.array] : Array.from({ length: A.position.count }, (_, i) => i) }; split(c); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); if (c.n) o.setAttribute('normal', new THREE.Float32BufferAttribute(c.n, 3)); if (c.c) o.setAttribute('color', new THREE.Float32BufferAttribute(c.c, c.cs)); if (c.l) o.setAttribute('aL', new THREE.Float32BufferAttribute(c.l, 1)); o.setIndex(c.i); return o; }
/* Камера считается на сетке рядом с игроком (p), а смотрит уже туда, где он нарисован */
export function aim(cam, eye, p) { const b = bent(p.x, p.z); eye.position.set(b[0] + cam.position.x - p.x, cam.position.y, b[1] + cam.position.z - p.z); eye.quaternion.copy(cam.quaternion); eye.fov = cam.fov; eye.aspect = cam.aspect; eye.projectionMatrix.copy(cam.projectionMatrix); eye.projectionMatrixInverse.copy(cam.projectionMatrixInverse); eye.updateMatrixWorld(); }
/* Что видно камере, решаем по нарисованному месту */
export function attach() { const S = new THREE.Sphere(), o = {}; THREE.Frustum.prototype.intersectsObject = function (m) { const s = m.boundingSphere !== undefined ? (m.boundingSphere === null && m.computeBoundingSphere(), m.boundingSphere) : (m.geometry.boundingSphere === null && m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); S.copy(s).applyMatrix4(m.matrixWorld); if (this.flip) S.center.y = -S.center.y; if (S.radius > 150) return true; seen(S.center.x, S.center.z, o); S.center.x = o.x; S.center.z = o.z; S.radius = S.radius + 2 + (S.radius > 12 ? E : 0); return this.intersectsSphere(S); }; }
const gv = L => `vec3(${L.map(v => (v - H).toFixed(1)).join()})`;
export const WARP = `vec4 wrap4(vec2 p){if(p.x>${W0}.)return vec4(p,1.,0.);return vec4(p-${E.toFixed(1)}*vec2(dot(vec3(1.)-clamp((p.xxx-${gv(AVE.x)})*${(1 / (2 * H)).toFixed(3)},0.,1.),vec3(1.)),dot(vec3(1.)-clamp((p.yyy-${gv(AVE.z)})*${(1 / (2 * H)).toFixed(3)},0.,1.),vec3(1.))),1.,0.);}
vec3 wpos(vec3 p){vec4 w=wrap4(p.xz);return vec3(w.x,p.y+hill(p.xz),w.y);}
vec2 wrot(vec2 p){return vec2(1.,0.);}
vec3 wobj(vec3 p,vec2 o){if(o==vec2(0.))return wpos(p);vec2 w=wrap4(o).xy+p.xz-o;return vec3(w.x,p.y+hill(p.xz),w.y);}
vec3 wdir(vec2 r,vec3 n){return n;}`;
const K = THREE.ShaderChunk;
K.common = K.common.replace(HILL, HILL + '\n' + WARP);
/* Подвижное и расставленное по одному (герой, машины, деревья) поворачивается целиком вокруг своей точки, а дома и дороги гнутся сами */
K.common += `
#ifdef USE_INSTANCING
#define WO (modelMatrix*instanceMatrix[3]).xz
#else
#define WO modelMatrix[3].xz
#endif`;
K.project_vertex = K.project_vertex.replace('mvPosition.y+=hill(mvPosition.xz);', 'mvPosition.xyz=wobj(mvPosition.xyz,WO);');
K.worldpos_vertex = K.worldpos_vertex.replace('worldPosition.y += hill( worldPosition.xz );', 'worldPosition.xyz = wobj( worldPosition.xyz, WO );');
if (!/wobj/.test(K.project_vertex) || !/wobj/.test(K.worldpos_vertex) || !/wrot/.test(K.common)) console.warn('изгиб: шейдеры');
