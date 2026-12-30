/* Премиальный значок: металл с эмалью, щит на живой цепочке. Крутится пальцем, цепочка качается */
import * as T from './city/js/three.js';
import { G } from './pin-geo.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* box — место на странице. free — тянуть можно и вверх-вниз (в окне), иначе вверх-вниз листается страница */
export function pin(box, { free = false, hap = () => {} } = {}) {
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
  const metal=curve(new T.MeshPhysicalMaterial({color:0xe9eaec,metalness:1,roughness:.36}),.13),
   back=curve(new T.MeshPhysicalMaterial({color:0xe9eaec,metalness:1,roughness:.3}),.1),
   polish=new T.MeshPhysicalMaterial({color:0xe9eaec,metalness:1,roughness:.07}),
   enam=curve(new T.MeshPhysicalMaterial({color:0x0b63f0,metalness:0,roughness:.3,clearcoat:1,clearcoatRoughness:.03}),.2),
   black=curve(new T.MeshPhysicalMaterial({color:0x08090b,metalness:0,roughness:.4,clearcoat:.6,clearcoatRoughness:.12}),.05);

  const V=p=>p.map(q=>new T.Vector2(q[0],q[1])),shp=l=>l.map(r=>{const s=new T.Shape(V(r[0]));s.holes=r.slice(1).map(h=>new T.Path(V(h)));return s});
  const ext=(l,z,d,b,m,seg=2)=>{const g=new T.ExtrudeGeometry(shp(l),{depth:d-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:seg,curveSegments:1});g.translate(0,0,z+b);return new T.Mesh(g,m)};
  function pin(p){const o=new T.Group();
   /* гладкие боковые нормали корпуса */
   const base=ext(p.out,-.13,.2,.055,[back,polish],6);o.add(base);
   o.add(ext(p.face,.05,.085,.012,metal,2));
   o.add(ext(p.color,.05,.058,.004,enam,1));if(p.black.length)o.add(ext(p.black,.05,.058,.004,black,1));return o}
  const smooth=g=>{ /* склейка нормалей по углу 40° */
   const n=g.attributes.normal,p=g.attributes.position,M=new Map(),k=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*5e3)).join();
   for(let i=0;i<p.count;i++){if(Math.abs(n.getZ(i))>.995)continue;const q=k(i);(M.get(q)||M.set(q,[]).get(q)).push(i)}
   const src=n.array.slice(),a=new T.Vector3,b=new T.Vector3,c=new T.Vector3;
   for(const L of M.values())for(const i of L){a.fromArray(src,i*3);c.set(0,0,0);for(const j of L){b.fromArray(src,j*3);if(a.dot(b)>.76)c.add(b)}c.normalize().toArray(n.array,i*3)}};
  const root=new T.Group();sc.add(root);
  const win=pin(G.win),shd=pin(G.shd);[win,shd].forEach(o=>o.children.forEach(m=>smooth(m.geometry)));
  win.position.set(-.12,.72,0);win.rotation.z=.12;shd.position.set(.98,-1.72,.06);shd.rotation.z=-.16;root.add(win,shd);

  /* Застёжки сзади: игла и круглый зажим */
  const clutch=(o,x,y)=>{const a=new T.Mesh(new T.LatheGeometry([[0,0],[.2,0],[.23,.02],[.23,.06],[.2,.09],[.12,.1],[.11,.2],[.09,.23],[0,.23]].map(q=>new T.Vector2(...q)),40),polish);a.rotation.x=-Math.PI/2;a.position.set(x,y,-.14);o.add(a)};
  clutch(win,-.9,.3);clutch(win,.9,.3);clutch(shd,0,.05);

  /* Цепочка между двумя значками */
  const ear=(o,x,y)=>{const t=new T.Mesh(new T.TorusGeometry(.085,.03,14,36),polish);t.position.set(x,y,-.03);o.add(t);o.updateMatrixWorld(true);return t.getWorldPosition(new T.Vector3())};
  root.updateMatrixWorld(true);
  const A=ear(win,-1.12,-1.42).add(new T.Vector3(0,-.06,0)),B=ear(shd,-.8,.83).add(new T.Vector3(-.03,-.05,0));
  /* Цепочка живая: каждое звено держится за соседнее, тянется вниз и раскачивается от движения значка */
  const chain=(T,root,A,B,len,mat)=>{
   const n=Math.round(len/.128),L=len/n,P=[],Q=[],v=new T.Vector3(),t=new T.Vector3(),z=new T.Vector3(),y=new T.Vector3(),M=new T.Matrix4(),I=new T.Matrix4(),q=new T.Quaternion(),tw=[.38,1.18].map(a=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a)),one=new T.Vector3(1,1,1);
   const g=new T.TorusGeometry(.052,.0175,10,26);g.scale(1.5,1,1);const mesh=new T.InstancedMesh(g,mat,n);mesh.frustumCulled=false;root.add(mesh);
   for(let i=0;i<=n;i++){const u=i/n;P.push(A.clone().lerp(B,u).add(v.set(-.25*Math.sin(u*Math.PI),-1.05*Math.sin(u*Math.PI),.05)));Q.push(P[i].clone())}
   const a0=new T.Vector3(),b0=new T.Vector3(),a1=new T.Vector3(),b1=new T.Vector3();const Lm=new T.Matrix4(),d=new T.Vector3();let on=false;
   /* Звенья не проходят сквозь окно и щит */
   const solid=(p,o)=>{v.copy(p).applyMatrix4(I);let x=v.x-o.x,yy=v.y-o.y;const c=Math.cos(o.r),s=Math.sin(o.r),lx=x*c+yy*s,ly=yy*c-x*s;if(Math.abs(lx)>o.w(ly)||Math.abs(v.z)>.2)return;const d=(v.z<-.04?-.2:.2)-v.z;t.set(M.elements[8],M.elements[9],M.elements[10]).multiplyScalar(d*.5);p.add(t);return t};
   const B0=[{x:-.12,y:.72,r:.12,w:h=>Math.abs(h)<1.33?1.6:-1},{x:.98,y:-1.72,r:-.16,w:h=>h>.72||h<-.9?-1:h>.3?.78:.78*Math.sqrt((h+.93)/1.23)}];
   const place=()=>{I.copy(M).invert();z.set(0,0,1);for(let i=0;i<n;i++){const a=v.copy(P[i]).applyMatrix4(I),ax=a.x,ay=a.y,az=a.z;t.copy(P[i+1]).applyMatrix4(I);const bx=t.x,by=t.y,bz=t.z;t.set(bx-ax,by-ay,bz-az).normalize();y.crossVectors(z,t);if(y.lengthSq()<1e-4)y.set(0,1,0).cross(t);y.normalize();z.crossVectors(t,y);
     Lm.makeBasis(t,y,z);q.setFromRotationMatrix(Lm).multiply(tw[i%2]);mesh.setMatrixAt(i,Lm.compose(v.set((ax+bx)/2,(ay+by)/2,(az+bz)/2),q,one))}mesh.instanceMatrix.needsUpdate=true};
   return{P,mesh,
   /* Палец повёл значок в сторону, цепочка отстаёт */
   push(x,y){for(let i=1;i<n;i++){const w=Math.sin(i/n*Math.PI)/240*.09;Q[i].x+=x*w;Q[i].y-=y*w}},
   step(dt){root.updateMatrix();M.copy(root.matrix);a1.copy(A).applyMatrix4(M);b1.copy(B).applyMatrix4(M);
    if(!on){P.forEach((p,i)=>{p.applyMatrix4(M);Q[i].copy(p)});a0.copy(a1);b0.copy(b1);on=true;for(let i=0;i<180;i++)this.go(1/120,1,1,.97)}
    if(dt>0){dt=Math.min(dt,.05);const k=Math.max(1,Math.round(dt*240));for(let i=1;i<=k;i++)this.go(dt/k,i/k,k,.9965)}a0.copy(a1);b0.copy(b1);place()},
   go(h,u,k,air){I.copy(M).invert();for(let i=1;i<n;i++){const p=P[i],o=Q[i];d.subVectors(p,o).multiplyScalar(air).clampLength(0,.09);o.copy(p);p.add(d);p.y-=13*h*h}
    P[0].lerpVectors(a0,a1,u);P[n].lerpVectors(b0,b1,u);
    for(let r=0;r<14;r++)for(let i=0;i<n;i++){const a=P[i],b=P[i+1];d.subVectors(b,a);const s=d.length()||1e-6,f=(s-L)/s,wa=i?.5:0,wb=i<n-1?.5:0,w=wa+wb;if(!w)continue;a.addScaledVector(d,f*wa/w);b.addScaledVector(d,-f*wb/w)}
    for(let i=2;i<n-1;i++)for(const o of B0){const m=solid(P[i],o);if(m)Q[i].add(m)}}}};
  const LEN=new T.CubicBezierCurve3(A.clone(),new T.Vector3(A.x-.02,A.y-1.29,.05),new T.Vector3(B.x-.29,B.y-.95,.05),B.clone()).getLength();
  root.position.y=.12;const CH=chain(T,root,A,B,LEN,polish);
  let y = -.42, x = .16, vy = 0, vx = 0, drag = null, t = 0, last = 0, far = 0, idle = 9, seen = true, dead = false, W = 0;
  const near = () => Math.round(y / 6.2832) * 6.2832;
  const draw = dt => { const w = box.clientWidth, h = box.clientHeight; if (w && w !== W) { W = w; R.setSize(w, h, false); cam.aspect = w / h; const f = Math.tan(cam.fov * Math.PI / 360); cam.position.z = Math.max(2.62 / f, 2.15 / (f * cam.aspect)); cam.updateProjectionMatrix(); } root.rotation.set(x, y, 0, 'XYZ'); CH.step(dt); R.render(sc, cam); };
  const end = () => { if (dead) return; dead = true; eye.disconnect(); sc.traverse(o => { o.geometry?.dispose(); }); sc.environment.dispose(); R.dispose(); R.forceContextLoss(); };
  const loop = now => {
    if (dead) return; if (!cv.isConnected) return end(); requestAnimationFrame(loop); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; if (!seen || document.hidden || box.hasAttribute('data-off')) return;
    t += dt; if (!drag) {
      idle += dt; y += vy * dt * 60; x = Math.max(-1.2, Math.min(1.2, x + vx * dt * 60)); const k = Math.exp(-dt * 3); vy *= k; vx *= k;
      /* Отпустили — докручивается и возвращается лицом, дальше чуть покачивается */
      if (idle > .9) { const e = 1 - Math.exp(-dt * 2.2 * Math.min(1, (idle - .9) * 1.5)); y += (near() + (calm ? -.42 : -.42 * Math.cos(t * .75)) - y) * e; x += ((calm ? .16 : .16 * Math.cos(t * .5)) - x) * e; }
    } draw(dt);
  };
  const eye = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting; }); eye.observe(box);
  cv.onpointerdown = e => { drag = [e.clientX, e.clientY]; far = vy = vx = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; const a = e.clientX - drag[0], b = e.clientY - drag[1]; if (far < 6 && far + Math.abs(a) + Math.abs(b) >= 6) hap('light'); far += Math.abs(a) + Math.abs(b); vy = a * .009; vx = free ? b * .009 : 0; y += vy; x = Math.max(-1.2, Math.min(1.2, x + vx)); CH.push(a, b); drag = [e.clientX, e.clientY]; };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; idle = 0; };
  /* Покрутили — это не нажатие */
  cv.addEventListener('click', e => { if (far > 8) { e.stopPropagation(); e.preventDefault(); } });
  const old = [...box.children]; box.append(cv); draw(0); requestAnimationFrame(n => { old.forEach(e => e.remove()); loop(n); });
  return { cv, end };
}
