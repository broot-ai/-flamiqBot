/* Модели деревни одним файлом. Polyfork (polyfork.dev), CC BY 4.0, и Mint (mint.gg), CC0. Цвета части крыш изменены */
import * as THREE from '../../city/js/three.js';
export const U = { uT: { value: 0 }, uNight: { value: 0 }, uMe: { value: new THREE.Vector3() } };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, LUT = Uint16Array.from({ length: 256 }, (_, i) => Math.round(lin(i / 255) * 65535));
/* Один материал на всё: цвет в вершинах, окна и фонари загораются вечером. sway — листва качается */
export function paint(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .86, metalness: 0, ...o.mat });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG;varying float vG;varying vec3 vW3;uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=aG;${o.sway ? `
#ifdef USE_INSTANCING
vec2 wp=instanceMatrix[3].xz;
#else
vec2 wp=modelMatrix[3].xz;
#endif
float wk=smoothstep(.25,1.,position.y*${o.sway.toFixed(3)});transformed.x+=sin(uT*1.3+wp.x*.31+wp.y*.17+position.y*.5)*wk*.075;transformed.z+=cos(uT*1.05+wp.x*.21+wp.y*.27+position.x)*wk*.055;
#ifdef USE_INSTANCING
vW3=(instanceMatrix*vec4(transformed,1.)).xyz;
#else
vW3=(modelMatrix*vec4(transformed,1.)).xyz;
#endif` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;varying vec3 vW3;uniform float uNight;uniform vec3 uMe;').replace('#include <color_fragment>', `#include <color_fragment>
${o.sway ? `/* листва между камерой и игроком растворяется */{vec3 ab=uMe-cameraPosition;float t=clamp(dot(vW3-cameraPosition,ab)/dot(ab,ab),0.,1.);float q=distance(vW3,cameraPosition+ab*t),k=t<.93?smoothstep(1.,2.6,q):1.;k=min(k,smoothstep(.8,3.4,distance(vW3,cameraPosition)));if(k<fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584)))))discard;}` : ''}
if(vG>.5)diffuseColor.rgb=mix(vec3(.16,.30,.40),vec3(.9,.55,.2),uNight);`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vG>.5)totalEmissiveRadiance+=vec3(1.9,1.02,.34)*uNight;');
  };
  m.customProgramCacheKey = () => 'v' + (o.sway || 0) + (o.key || ''); return m;
}
export async function load(url, on) {
  const r = await fetch(url); if (!r.ok) throw new Error('pack ' + r.status);
  const all = Number(r.headers.get('content-length')) || 0, rd = r.body?.getReader(); let buf;
  if (rd) { const L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; on?.(Math.min(1, n / Math.max(all, 1950000))); } const u = new Uint8Array(n); let o = 0; for (const c of L) { u.set(c, o); o += c.length; } buf = u.buffer; } else buf = await r.arrayBuffer();
  const len = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), o = 4 + len;
  for (const k in J) for (const e of J[k].e) {
    const g = e.g = new THREE.BufferGeometry(), p = new Int16Array(buf, o + e.p, e.n * 3), c = new Uint8Array(buf, o + e.c, e.n * 4), P = new Float32Array(e.n * 3), C = new Uint16Array(e.n * 3), A = new Uint8Array(e.n);
    for (let i = 0; i < e.n; i++) { for (let a = 0; a < 3; a++) { P[i * 3 + a] = p[i * 3 + a] / 32767 * e.s; C[i * 3 + a] = LUT[c[i * 4 + a]]; } A[i] = c[i * 4 + 3]; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('aG', new THREE.BufferAttribute(A, 1, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + e.i, e.m), 1)); g.computeBoundingSphere();
  }
  return J;
}
/* Высота настила вдоль моста: луч сверху вниз по середине */
export function deck(M, n = 24) { const g = M.e[0].g, p = g.attributes.position.array, I = g.index.array, O = [], L = M.sz[0]; for (let k = 0; k <= n; k++) { const x = (k / n - .5) * L * .985; let y = -1e9; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]); if (Math.abs(d) < 1e-9) continue; const z = .013, u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d, v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue; y = Math.max(y, u * p[a + 1] + v * p[b + 1] + w * p[c + 1]); } O.push(y); } for (let k = 1; k <= n; k++) if (O[k] < -1e8) O[k] = O[k - 1]; for (let k = n; k--;) if (O[k] < -1e8) O[k] = O[k + 1]; return O; }
