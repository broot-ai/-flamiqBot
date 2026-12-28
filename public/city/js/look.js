/* Красота, которая почти ничего не стоит: свет фонарей и трещины посчитаны заранее в картинки, отражения рисуются маленькими и только вечером */
import * as THREE from './three.js';
import { hill } from './hill.js';
import { seen } from './warp.js';
import { ORG, SPAN } from './land.js';
const C = THREE.ShaderChunk;
/* Метка в матрице камеры: так любой материал знает, что рисуется отражение, и переворачивает предмет вниз от дороги */
export const MIR = 1e-6; C.project_vertex = C.project_vertex.replace('mvPosition.xyz=wobj(', 'if(projectionMatrix[3][3]>0.&&projectionMatrix[3][3]<.5)mvPosition.y=.04-mvPosition.y;mvPosition.xyz=wobj('); if (!/<\.5/.test(C.project_vertex)) console.warn('отражения: шейдер');
/* Тёплые пятна под фонарями: карта города сверху, два пикселя на метр. Ночью ей светятся и дорога, и снег, и стены домов */
export function lampMap(W, b) {
  const n = SPAN * 2, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.globalCompositeOperation = 'lighter';
  const spot = (px, pz, r, col, a) => { const X = (px - ORG) * 2, Y = (pz - ORG) * 2, R = r * 2, g = x.createRadialGradient(X, Y, 0, X, Y, R); for (const [k, v] of [[0, 1], [.12, .86], [.3, .48], [.55, .17], [.8, .04], [1, 0]]) g.addColorStop(k, `rgba(${col},${a * v})`); x.fillStyle = g; x.fillRect(X - R, Y - R, R * 2, R * 2); };
  for (const [a, , d] of W.lamps) spot(a, d, 13, '255,170,84', .95); for (const s of W.glows || []) spot(s[0], s[1], s[3] || 5, s[2], .8); void b;
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t;
}
/* Сетка трещин: раньше телефон считал её для каждой точки дороги, теперь это картинка */
export function cracks() {
  const N = 1024, K = 16, P = [], D = new Uint8Array(N * N); let q = 77; const rnd = () => (q = q * 1664525 + 1013904223 >>> 0) / 4294967296; for (let i = 0; i < K * K; i++) P.push([rnd(), rnd()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * K, v = y / N * K, i = u | 0, j = v | 0; let a = 81, b = 81; for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { const c = P[(j + dj + K) % K * K + (i + di + K) % K], ex = i + di + c[0] - u, ey = j + dj + c[1] - v, d = ex * ex + ey * ey; if (d < a) { b = a; a = d; } else if (d < b) b = d; } D[y * N + x] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 1600); }
  const t = new THREE.DataTexture(D, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/* Отражение улицы в мокром асфальте. Город рисуется второй раз вверх ногами, но в девять раз меньше точек, без теней, без мелочей и не в каждом кадре */
export class Mirror {
  constructor(R, U, post) {
    this.R = R; this.U = U; this.post = post; this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(3); this.on = 1; this.L = new WeakSet(); const gl = R.getContext(), real = gl.frontFace.bind(gl); let last = gl.CCW, inv = false; const flip = m => m === gl.CW ? gl.CCW : gl.CW;
    gl.frontFace = m => { last = m; real(inv ? flip(m) : m); }; this.inv = v => { inv = v; real(inv ? flip(last) : last); }; const o = { depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); this.a.isXRRenderTarget = true; this.b = new THREE.WebGLRenderTarget(4, 4, o); this.c = new THREE.WebGLRenderTarget(4, 4, o); U.tR.value = this.a.texture; U.tB.value = this.b.texture;
    /* мокрый асфальт тянет отражение к зрителю: размываем больше вверх и вниз */ this.m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform vec2 p;void main(){vec4 c=texture2D(t,v)*.22;c+=(texture2D(t,v+p)+texture2D(t,v-p))*.18;c+=(texture2D(t,v+p*2.3)+texture2D(t,v-p*2.3))*.13;c+=(texture2D(t,v+p*4.)+texture2D(t,v-p*4.))*.08;gl_FragColor=c;}', uniforms: { t: { value: null }, p: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  }
  size(w, h, k) { w = Math.max(8, w / k | 0); h = Math.max(8, h / k | 0); this.a.setSize(w, h); this.b.setSize(w >> 1, h >> 1); this.c.setSize(w >> 1, h >> 1); }
  /* Что отражается: дома, окна, вывески, огни, машины, герои. Трава, снежинки, мебель и земля — нет */
  mark(scene, skip) { scene.traverse(o => { if (this.L.has(o)) return; if (o.isLight) { o.layers.enable(3); this.L.add(o); return; } if (!(o.isMesh || o.isPoints)) return; this.L.add(o); const k = o.userData.k; if (skip.has(o.material) || o.userData.nr || this.far < 120 && !o.isInstancedMesh && (o.geometry.index?.count || 0) > 6e5 || k === ' L1' || k === ' L2' || k === ' L4' || o.material.transparent && o.material.blending !== THREE.AdditiveBlending && !o.userData.mr) return; o.layers.enable(3); }); }
  draw(scene, eye) {
    const { R, cam, a } = this, sh = R.shadowMap.needsUpdate, au = R.shadowMap.autoUpdate, bg = scene.background, col = this.k ||= new THREE.Color(), al = R.getClearAlpha(); cam.position.copy(eye.position); cam.quaternion.copy(eye.quaternion); cam.fov = eye.fov; cam.aspect = eye.aspect; cam.near = .3; cam.far = this.far || 170; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const E = cam.projectionMatrix.elements; E[15] = MIR; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    R.shadowMap.needsUpdate = R.shadowMap.autoUpdate = false; scene.background = null; R.getClearColor(col); R.setClearColor(0, 0); THREE.Frustum.prototype.flip = true; this.inv(true); R.setRenderTarget(a); R.clear(); R.render(scene, cam); this.inv(false); THREE.Frustum.prototype.flip = false; R.setClearColor(col, al); scene.background = bg;
    const p = this.post, w = this.b.width, h = this.b.height; p.pass(this.m, a.texture, this.c, 0, 2.6 / h); p.pass(this.m, this.c.texture, this.b, 1.1 / w, 1.2 / h); R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = sh;
  }
}
/* Свет в морозном воздухе: мягкий конус под каждым ближним фонарём и два луча перед машинами */
export class Shafts {
  constructor(scene, U, L, max = 26) {
    this.L = L; this.max = max; this.x = 1e9; this.o = new THREE.Object3D(); const mat = (col, k) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uTime: U.uTime, uFb: U.uFb, k: { value: k }, col: { value: new THREE.Color(col) } }, vertexShader: 'varying vec3 vN,vV,vP;varying float h;\n#include <common>\nvoid main(){vec3 transformed=position;h=uv.y;\n#include <project_vertex>\nmat3 im=mat3(instanceMatrix);vP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(viewMatrix)*im*normal);vV=normalize(-mvPosition.xyz);}', fragmentShader: 'varying vec3 vN,vV,vP;varying float h;uniform float uNight,uTime,k;uniform vec3 col;uniform sampler2D uFb;void main(){float e=abs(dot(normalize(vN),normalize(vV)));float f=texture2D(uFb,vec2(vP.x*.7+vP.z*.7+uTime*.25,vP.y*.8-uTime*.18)*.05).r;gl_FragColor=vec4(col,e*e*h*h*(.55+.9*f)*uNight*k);\n#include <colorspace_fragment>\n}' }); return m; };
    this.m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, 2.2, 4.1, 20, 1, true).translate(0, 2.35, 0), mat('#ffb765', .55), max); this.c = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, 1.15, 7, 14, 1, true).translate(0, -3.5, 0).rotateX(-Math.PI / 2 - .05), mat('#ffe9c4', .22), 28); for (const m of [this.m, this.c]) { m.frustumCulled = false; m.renderOrder = 5; m.userData.nr = 1; m.count = 0; scene.add(m); }
  }
  near(x, z) { if (Math.hypot(x - this.x, z - this.z) < 5) return; this.x = x; this.z = z; const o = this.o, A = this.L.map(l => [Math.hypot(l[0] - x, l[2] - z), l]).filter(a => a[0] < 75).sort((a, b) => a[0] - b[0]).slice(0, this.max); A.forEach(([, l], i) => { o.position.set(l[0], l[1], l[2]); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); }); this.m.count = A.length; this.m.instanceMatrix.needsUpdate = true; }
  begin() { this.n = 0; }
  car(x, y, z, yaw, s = .58, f = 2.0) { if (this.n > 26) return; const o = this.o, a = Math.sin(yaw), c = Math.cos(yaw); for (const q of [-s, s]) { o.position.set(x + a * f + c * q, y + .62, z + c * f - a * q); o.rotation.set(0, yaw, 0); o.scale.setScalar(1); o.updateMatrix(); this.c.setMatrixAt(this.n++, o.matrix); } }
  end(N) { this.m.visible = N > .08; this.c.visible = N > .08 && this.n > 0; this.c.count = this.n; if (this.c.visible) this.c.instanceMatrix.needsUpdate = true; }
}
void hill; void seen;
