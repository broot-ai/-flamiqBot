/* Живая планировка. Игра, сервер и физика считают на ровной сетке, а рисуется она согнутой: улицы идут дугами и веером к морю,
   кварталы разного размера и под разным углом. Каждый квартал жёсткий (дома не кривятся), изгиб живёт только на улицах между ними.
   Кадр считается от того места, где стоит игрок: рядом с ним всё как на ровной сетке, поэтому камера и управление не меняются */
import * as THREE from './three.js';
import { BL, SITES } from './land.js';
import { HILL } from './hill.js';
const N = 16, I0 = -3, C = [[1, 0], [-.1494, -.1779], [.002, .0371], [-.024, .016], [.0064, .003]], O = -104, L = 260, E0 = 21 / 52, E1 = 31 / 52;
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], cl = v => Math.max(-.6, Math.min(10, v));
/* Плавный изгиб: многочлен комплексной переменной сохраняет прямые углы на перекрёстках */
function bend(x, z) { const u = [(x - O) / L, (z - O) / L]; let w = [0, 0], d = [0, 0], p = [1, 0]; C.forEach((c, n) => { const t = mul(c, p); d = [d[0] + (n + 1) * t[0], d[1] + (n + 1) * t[1]]; p = mul(p, u); const q = mul(c, p); w = [w[0] + q[0], w[1] + q[1]]; }); return [w[0] * L, w[1] * L, d[0], d[1]]; }
/* Участки из нескольких кварталов гнутся одним куском: горы, площадь старого города, парк, порт */
const RIGID = [...SITES, [1, 5, 2, 7], [7, 6, 7, 7], [9, 2, 9, 3], [9, 0, 9, 1]];
const T = new Float32Array(N * N * 4); { const at = (i, j) => { const s = RIGID.find(r => i >= r[0] && i <= r[2] && j >= r[1] && j <= r[3]), a = s ? (s[0] + s[2]) / 2 : cl(i), b = s ? (s[1] + s[3]) / 2 : cl(j), x = BL(a), z = BL(b), f = bend(x, z), o = mul([f[2], f[3]], [BL(i) - x, BL(j) - z]), t = s || i < 0 || j < 0 ? 0 : Math.sin(i * 12.9 + j * 78.2) * .032; const d = mul([f[2], f[3]], [Math.cos(t), Math.sin(t)]); return [f[0] + o[0], f[1] + o[1], d[0], d[1]]; }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) T.set(at(i + I0, j + I0), (j * N + i) * 4); }
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* Куда попадает точка ровной сетки: [x, z, поворот и размер двумя числами] */
export function bent(x, z) {
  const u = (x + 312) / 52 - I0, v = (z + 312) / 52 - I0, i = Math.max(0, Math.min(N - 2, Math.floor(u))), j = Math.max(0, Math.min(N - 2, Math.floor(v))), f = ss(E0, E1, u - i), g = ss(E0, E1, v - j), r = [0, 0, 0, 0];
  for (const [a, b, w] of [[0, 0, (1 - f) * (1 - g)], [1, 0, f * (1 - g)], [0, 1, (1 - f) * g], [1, 1, f * g]]) if (w) { const k = ((j + b) * N + i + a) * 4, px = x - BL(i + a + I0), pz = z - BL(j + b + I0), c = T[k + 2], d = T[k + 3]; r[0] += w * (T[k] + px * c - pz * d); r[1] += w * (T[k + 1] + px * d + pz * c); r[2] += w * c; r[3] += w * d; } return r;
}
/* Длинные детали (бордюры, заборы, рельсы) через улицу дробятся, чтобы лечь на изгиб. Решение зависит только от концов ребра, поэтому соседи не расходятся */
const EPS = .035, off = (x0, z0, x1, z1) => { if (Math.hypot(x1 - x0, z1 - z0) < 1.6) return false; const a = bent(x0, z0), b = bent(x1, z1); for (const t of [.5, .25, .75]) { const m = bent(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (Math.hypot(m[0] - a[0] - (b[0] - a[0]) * t, m[1] - a[1] - (b[1] - a[1]) * t) > EPS) return true; } return false; };
export function split(c) {
  const { p, n, c: k, l } = c, mids = new Map(), out = [], mid = (a, b) => { const q = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mids.get(q); if (m === undefined) { m = p.length / 3; for (let i = 0; i < 3; i++) { p.push((p[a * 3 + i] + p[b * 3 + i]) / 2); n.push((n[a * 3 + i] + n[b * 3 + i]) / 2); } for (let i = 0; i < 4; i++) k.push((k[a * 4 + i] + k[b * 4 + i]) / 2); l.push((l[a] + l[b]) / 2); mids.set(q, m); } return m; }, bad = (a, b) => off(p[a * 3], p[a * 3 + 2], p[b * 3], p[b * 3 + 2]);
  const go = (a, b, d, r) => { const e = r < 9 ? [bad(a, b), bad(b, d), bad(d, a)] : [0, 0, 0], s = e.filter(Boolean).length; if (!s) return void out.push(a, b, d); if (s === 3) { const x = mid(a, b), y = mid(b, d), z = mid(d, a); go(a, x, z, r + 1); go(x, b, y, r + 1); go(z, y, d, r + 1); return go(x, y, z, r + 1); } if (s === 1) { if (e[1]) return go(b, d, a, r); if (e[2]) return go(d, a, b, r); const x = mid(a, b); go(a, x, d, r + 1); return go(x, b, d, r + 1); } if (!e[0]) return go(b, d, a, r); if (!e[1]) return go(d, a, b, r); /* делятся ab и bd */ const x = mid(a, b), y = mid(b, d); go(x, b, y, r + 1); go(a, x, y, r + 1); go(a, y, d, r + 1); };
  for (let i = 0; i < c.i.length; i += 3) go(c.i[i], c.i[i + 1], c.i[i + 2], 0); c.i = out;
}
export const turn = (x, z) => { const b = bent(x, z); return Math.atan2(b[3], b[2]); };
const A = new Float32Array(4), B = new Float32Array([1, 0, 1, 0]); let frame = 0;
/* Точка в кадре игрока */
export function seen(x, z, o = {}) { const b = bent(x, z), X = b[0] - A[2], Z = b[1] - A[3], k = ss(4, 16, Math.hypot(x - A[0], z - A[1])), px = X * B[0] - Z * B[1] + A[0], pz = X * B[1] + Z * B[0] + A[1]; o.x = x + (px - x) * k; o.z = z + (pz - z) * k; o.s = 1 + (Math.hypot(b[2], b[3]) * B[2] - 1) * k; return o; }
export const angle = () => Math.atan2(-B[1], B[0]);
let GL, cur = null; const loc = new WeakMap(), put = p => { const l = loc.get(p); if (l && l.f !== frame) { l.f = frame; GL.uniform4fv(l.a, A); GL.uniform4fv(l.b, B); } };
export function follow(x, z) { const b = bent(x, z), m = b[2] * b[2] + b[3] * b[3]; A[0] = x; A[1] = z; A[2] = b[0]; A[3] = b[1]; B[0] = b[2] / m; B[1] = -b[3] / m; B[2] = 1 / Math.sqrt(m); frame++; if (cur) put(cur); }
/* Данные изгиба нужны каждому шейдеру, поэтому передаём их при включении программы */
export function attach(R) {
  const gl = GL = R.getContext(), use = gl.useProgram.bind(gl), unit = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 2; /* последнее место three.js берёт под свои черновики */
  const load = () => { const was = gl.getParameter(gl.ACTIVE_TEXTURE); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, T); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.activeTexture(was); }; load();
  gl.useProgram = p => { use(p); cur = p; if (!p) return; let l = loc.get(p); if (l === undefined) { const a = gl.getUniformLocation(p, 'wA'); l = a ? { a, b: gl.getUniformLocation(p, 'wB'), f: -1 } : null; loc.set(p, l); if (l) gl.uniform1i(gl.getUniformLocation(p, 'wT'), unit); } put(p); };
  /* Что видно камере, решаем по согнутому месту, а не по ровному */
  const S = new THREE.Sphere(), o = {}; THREE.Frustum.prototype.intersectsObject = function (m) { const s = m.boundingSphere !== undefined ? (m.boundingSphere === null && m.computeBoundingSphere(), m.boundingSphere) : (m.geometry.boundingSphere === null && m.geometry.computeBoundingSphere(), m.geometry.boundingSphere); S.copy(s).applyMatrix4(m.matrixWorld); if (S.radius > 150) return true; seen(S.center.x, S.center.z, o); S.center.x = o.x; S.center.z = o.z; S.center.y *= o.s; S.radius = S.radius * Math.max(1, o.s) * 1.06 + 2; return this.intersectsSphere(S); };
}
export const WARP = `uniform highp sampler2D wT;uniform highp vec4 wA,wB;
vec4 wcell(ivec2 c,vec2 p){vec4 t=texelFetch(wT,c,0);vec2 q=p-(vec2(c)*52.-468.);return vec4(t.x+q.x*t.z-q.y*t.w,t.y+q.x*t.w+q.y*t.z,t.zw);}
vec4 wrap4(vec2 p){vec2 u=(p+468.)/52.,b=clamp(floor(u),0.,14.),f=smoothstep(${E0.toFixed(5)},${E1.toFixed(5)},u-b);ivec2 c=ivec2(b);if(f.x<=0.&&f.y<=0.)return wcell(c,p);return mix(mix(wcell(c,p),wcell(c+ivec2(1,0),p),f.x),mix(wcell(c+ivec2(0,1),p),wcell(c+ivec2(1,1),p),f.x),f.y);}
vec2 wmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec3 wpos(vec3 p){p.y+=hill(p.xz);vec4 w=wrap4(p.xz);float k=smoothstep(4.,16.,distance(p.xz,wA.xy));vec2 q=wmul(w.xy-wA.zw,wB.xy)+wA.xy;return vec3(mix(p.x,q.x,k),p.y*mix(1.,length(w.zw)*wB.z,k),mix(p.z,q.y,k));}
vec2 wrot(vec2 p){vec4 w=wrap4(p);float k=smoothstep(4.,16.,distance(p,wA.xy));return normalize(mix(vec2(1.,0.),wmul(w.zw,wB.xy),k));}
vec3 wdir(vec2 r,vec3 n){return vec3(n.x*r.x-n.z*r.y,n.y,n.x*r.y+n.z*r.x);}`;
const K = THREE.ShaderChunk;
K.common = K.common.replace(HILL, HILL + '\n' + WARP);
K.project_vertex = K.project_vertex.replace('mvPosition.y+=hill(mvPosition.xz);', 'mvPosition.xyz=wpos(mvPosition.xyz);');
K.worldpos_vertex = K.worldpos_vertex.replace('worldPosition.y += hill( worldPosition.xz );', 'worldPosition.xyz = wpos( worldPosition.xyz );');
K.defaultnormal_vertex += `\n{vec4 wq=vec4(position,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
vec2 wr=wrot((modelMatrix*wq).xz);mat3 wv=mat3(viewMatrix);transformedNormal=wv*wdir(wr,transpose(wv)*transformedNormal);}`;
if (!/wpos/.test(K.project_vertex) || !/wpos/.test(K.worldpos_vertex) || !/wrot/.test(K.common)) console.warn('изгиб: шейдеры');
