/* Премиальные значки: металл с эмалью, крутятся пальцем. Сам значок строит build из pin-geo.js, pin-misa.js или pin-cat.js */
import * as T from './city/js/three.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* box — место на странице. free — тянуть можно и вверх-вниз (в окне), иначе вверх-вниз листается страница */
export function pin(box, build, { free = false, hap = () => {} } = {}) {
  const cv = document.createElement('canvas'), R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 60);
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = .92; R.setPixelRatio(Math.min(devicePixelRatio, 2.5));
  cv.className = 'vpncv'; cv.style.touchAction = free ? 'none' : 'pan-y';
  /* Студия: световые панели и тёмные флаги, которые отражаются в металле */
  {const s=new T.Scene();s.background=new T.Color(.42,.43,.46);
   const pan=(x,y,z,w,h,i,c=0xffffff)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
   pan(0,9,4,13,5,5.5);pan(-9,2,5,3.2,11,5);pan(9,1,3,1.6,10,6.5);pan(3,-1,11,5,2.4,1.5);
   pan(5.6,1,6.5,3.2,12,.015);pan(-5.2,-4,7.5,3,9,.02);pan(0,-9,3,16,5,.03);pan(0,4.4,9.5,14,1.1,.05);pan(0,0,-10,14,10,.7);
   const p=new T.PMREMGenerator(R);sc.environment=p.fromScene(s,.012).texture;p.dispose()}
  const key=new T.DirectionalLight(0xffffff,1.6);key.position.set(-3,5,6);sc.add(key);

  /* Лёгкая выпуклость поверхности: плоская грань отражает свет переливом, а не одним пятном */
  const curve=(m,k)=>{m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vO=normal;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP;varying vec3 vO;uniform mat3 normalMatrix;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nif(abs(vO.z)>.98)normal=normalize(normal+normalMatrix*vec3(vP.xy*${k.toFixed(3)},0.));`)};return m};
  const V=p=>p.map(q=>new T.Vector2(q[0],q[1])),shp=l=>l.map(r=>{const s=new T.Shape(V(r[0]));s.holes=r.slice(1).map(h=>new T.Path(V(h)));return s});
  const ext=(l,z,d,b,m,seg=2)=>{const g=new T.ExtrudeGeometry(shp(l),{depth:d-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:seg,curveSegments:1});g.translate(0,0,z+b);return new T.Mesh(g,m)};
  const smooth=g=>{ /* склейка нормалей по углу 40° */
   const n=g.attributes.normal,p=g.attributes.position,M=new Map(),k=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*5e3)).join();
   for(let i=0;i<p.count;i++){if(Math.abs(n.getZ(i))>.995)continue;const q=k(i);(M.get(q)||M.set(q,[]).get(q)).push(i)}
   const src=n.array.slice(),a=new T.Vector3,b=new T.Vector3,c=new T.Vector3;
   for(const L of M.values())for(const i of L){a.fromArray(src,i*3);c.set(0,0,0);for(const j of L){b.fromArray(src,j*3);if(a.dot(b)>.76)c.add(b)}c.normalize().toArray(n.array,i*3)}};
  const B = build(T, sc, { curve, ext, smooth }), { root } = B, [Y0, X0] = B.home;
  let y = Y0, x = X0, vy = 0, vx = 0, drag = null, t = 0, last = 0, far = 0, idle = 9, seen = true, dead = false, W = 0;
  const near = () => Math.round(y / 6.2832) * 6.2832;
  const draw = dt => { const w = box.clientWidth, h = box.clientHeight; if (w && w !== W) { W = w; R.setSize(w, h, false); cam.aspect = w / h; const f = Math.tan(cam.fov * Math.PI / 360); cam.position.z = Math.max(B.fit[0] / f, B.fit[1] / (f * cam.aspect)); cam.updateProjectionMatrix(); } root.rotation.set(x, y, B.rot[0], B.rot[1]); B.step?.(dt); R.render(sc, cam); };
  const end = () => { if (dead) return; dead = true; eye.disconnect(); sc.traverse(o => { o.geometry?.dispose(); }); sc.environment.dispose(); R.dispose(); R.forceContextLoss(); };
  const loop = now => {
    if (dead) return; if (!cv.isConnected) return end(); requestAnimationFrame(loop); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; if (!seen || document.hidden || box.hasAttribute('data-off')) return;
    t += dt; if (!drag) {
      idle += dt; y += vy * dt * 60; x = Math.max(-1.2, Math.min(1.2, x + vx * dt * 60)); const k = Math.exp(-dt * 3); vy *= k; vx *= k;
      /* Отпустили — докручивается и возвращается лицом, дальше чуть покачивается */
      if (idle > .9) { const e = 1 - Math.exp(-dt * 2.2 * Math.min(1, (idle - .9) * 1.5)); y += (near() + (calm ? Y0 : Y0 * Math.cos(t * .75)) - y) * e; x += ((calm ? X0 : X0 * Math.cos(t * .5)) - x) * e; }
    } draw(dt);
  };
  const eye = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; }); eye.observe(box);
  cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; far = vy = vx = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; const a = e.clientX - drag[0], b = e.clientY - drag[1]; if (far < 6 && far + Math.abs(a) + Math.abs(b) >= 6) hap('light'); far += Math.abs(a) + Math.abs(b); vy = a * .009; vx = free ? b * .009 : 0; y += vy; x = Math.max(-1.2, Math.min(1.2, x + vx)); B.push?.(a, b); drag = [e.clientX, e.clientY]; };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; idle = 0; };
  /* Покрутили — это не нажатие */
  cv.addEventListener('click', e => { if (far > 8) { e.stopPropagation(); e.preventDefault(); } });
  const old = [...box.children]; box.append(cv); cv.style.visibility = 'hidden'; draw(0); (B.ready || Promise.resolve()).then(() => requestAnimationFrame(n => { if (dead) return; draw(0); cv.style.visibility = ''; old.forEach(e => e.remove()); loop(n); }));
  return { cv, end };
}
