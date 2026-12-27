/* Рельеф. Вся игра считается на плоскости, а холмы добавляются прямо при рисовании: каждая вершина поднимается на высоту улицы под ней */
import * as THREE from './three.js';
const HT = [.25, .55, .95, .50, .05, .45, 1.10, 1.70, 1.05, .30, .35, .95, 1.30, .70, .20, .15, .50, .80, .25, .10, .0, .15, .30, .10, .0].map(v => v * 1.7);
export const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function hill(x, z) { const u = Math.max(0, Math.min(4, x / 52 + 2)), v = Math.max(0, Math.min(4, z / 52 + 2)), i = Math.min(3, Math.floor(u)), j = Math.min(3, Math.floor(v)), f = ss(.24, .76, u - i), g = ss(.24, .76, v - j), k = j * 5 + i, a = HT[k] + (HT[k + 1] - HT[k]) * f, b = HT[k + 5] + (HT[k + 6] - HT[k + 5]) * f; return (a + (b - a) * g) * (1 - ss(118, 129, Math.max(Math.abs(x), Math.abs(z)))); }
/* Уклон вдоль направления yaw: машины наклоняются вместе с дорогой */
export const slope = (x, z, yaw, l = 1.4) => { const s = Math.sin(yaw) * l, c = Math.cos(yaw) * l; return Math.atan2(hill(x + s, z + c) - hill(x - s, z - c), 2 * l); };
export const HILL = `const float HT[25]=float[25](${HT.map(v => v.toFixed(4)).join()});
float hill(vec2 p){vec2 u=clamp(p/52.+2.,0.,4.),i=min(floor(u),vec2(3.)),f=smoothstep(.24,.76,u-i);int k=int(i.y)*5+int(i.x);return mix(mix(HT[k],HT[k+1],f.x),mix(HT[k+5],HT[k+6],f.x),f.y)*(1.-smoothstep(118.,129.,max(abs(p.x),abs(p.y))));}`;
const C = THREE.ShaderChunk;
C.project_vertex = `vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
mvPosition=modelMatrix*mvPosition;mvPosition.y+=hill(mvPosition.xz);mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`;
C.worldpos_vertex = C.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition; worldPosition.y += hill( worldPosition.xz );');
if (!/hill/.test(C.worldpos_vertex)) console.warn('рельеф: тени');
C.common = C.common + '\n' + HILL;
