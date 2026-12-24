/* Стеклянное 3D-пламя из артефакта «Огненное пламя». Большой язык обнимает маленький: огонёк на двоих.
   Крутится пальцем, мышью и стрелками. Яркость показывает, кто сегодня отметился. */
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,lit;
uniform sampler2D sdf, glow;                  // контур пламени и рисунок огня внутри
out vec4 outc;
const float CAM=6.0, FOV=0.24, R=.170;
const vec2 BOX=vec2(.9,1.2), SZ=vec2(168.,224.);

float flat2(vec2 p){vec2 q=clamp(p,-BOX+.01,BOX-.01);return texture(sdf,q/BOX*.5+.5).r+length(p-q);}
// сглаженная выборка (кубический сплайн), чтобы блики были ровными
float flatS(vec2 p){
  vec2 q=clamp(p,-BOX+.02,BOX-.02), st=(q/BOX*.5+.5)*SZ-.5, i=floor(st), f=st-i;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,u=(i-.5+w1/a)/SZ,v=(i+1.5+w3/b)/SZ;
  return a.y*(a.x*texture(sdf,vec2(u.x,u.y)).r+b.x*texture(sdf,vec2(v.x,u.y)).r)
        +b.y*(a.x*texture(sdf,vec2(u.x,v.y)).r+b.x*texture(sdf,vec2(v.x,v.y)).r);
}
// толстое стекло: пухлый ободок и чуть вогнутая середина
float solid(float d,float z){
  float dip=.050*smoothstep(-.12,-.30,d);
  return length(vec2(max(d+R,0.),(abs(z)+dip)*.94))-R;
}
float map(vec3 p){return solid(flat2(p.xy),p.z)*.93;}
vec3 nrm(vec3 p){const float e=.006;
  float a=flatS(p.xy+vec2(e,0.)),b=flatS(p.xy-vec2(e,0.)),c=flatS(p.xy+vec2(0.,e)),d=flatS(p.xy-vec2(0.,e)),m=(a+b+c+d)*.25;
  return normalize(vec3(solid(a,p.z)-solid(b,p.z),solid(c,p.z)-solid(d,p.z),solid(m,p.z+e)-solid(m,p.z-e)));}

// студийный свет: резкие окна, как на фото стекла
float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(.75,.45,.50),vec3(-.5,.9,0.),vec2(.66,.24),.045)
    +.85*win(d,vec3(-.85,.10,.45),vec3(.15,1.,0.),vec2(.46,.13),.045)
    +.75*win(d,vec3(.35,-.85,.40),vec3(1.,.35,0.),vec2(.40,.08),.05)
    +.55*win(d,vec3(-.30,.80,.50),vec3(1.,.3,0.),vec2(.45,.12),.08);
}
// то, что видно сквозь край: светлые и тёмные ленты
float bands(vec3 d){
  float a=sin(d.x*6.2+d.y*4.1+1.5*sin(d.y*5.+d.z*2.)), b=sin(d.y*9.3-d.x*4.7+d.z*3.+a);
  return .5+.32*a+.22*b;
}
vec3 ramp(float t){
  vec3 c=mix(vec3(.36,.0,.01),vec3(.72,.03,.02),smoothstep(0.,.24,t));
  c=mix(c,vec3(.95,.15,.05),smoothstep(.20,.46,t));
  c=mix(c,vec3(1.,.46,.08),smoothstep(.44,.74,t));
  c=mix(c,vec3(1.,.80,.18),smoothstep(.72,1.02,t));
  return mix(c,vec3(1.,.98,.80),smoothstep(1.02,1.7,t));
}
float fire(vec3 q){                           // языки огня: живой слой внутри стекла
  vec2 w=vec2(sin(q.y*5.+T*.9+q.z*4.),cos(q.x*4.6-T*.7+q.z*3.))*.016
        +vec2(sin(q.y*11.-T*1.6),0.)*.005;
  vec2 u=(q.xy+w)/BOX*.5+.5, v=(vec2(q.x*.94-.01,q.y*.94-.05)-w*1.6)/BOX*.5+.5;
  float z1=q.z-.075*sin(q.x*3.4+q.y*2.6), z2=q.z+.10*sin(q.x*2.7-q.y*3.+1.);
  return texture(glow,u).r*exp(-z1*z1*420.)+.45*texture(glow,v).r*exp(-z2*z2*500.);
}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+2.6;
  if(h<0.){outc=vec4(0.);return;}
  h=sqrt(h); float t=-bq-h, te=-bq+h, md=1e3, tm=t; bool hit=false;
  // сразу к плите толщиной 2R
  if(abs(rd.z)>.02)t=max(t,(-ro.z-sign(rd.z)*(R*1.07+.004))/rd.z);
  for(int i=0;i<72;i++){
    float d=map(ro+rd*t);
    if(d<md){md=d;tm=t;}
    if(d<.0008){hit=true;break;}
    t+=d; if(t>te)break;
  }
  float al=1.;
  vec4 halo=vec4(0.);
  if(!hit){
    float w=clamp(md,.01,.35);
    for(int i=0;i<9;i++){float u=map(ro+rd*(tm-w)),v=map(ro+rd*(tm+w));if(u<md){md=u;tm-=w;}else if(v<md){md=v;tm+=w;}w*=.6;}
    float br=1.+.10*sin(T*1.7)+.05*sin(T*4.3);
    float a=(.62*exp(-md*19.)+.30*exp(-md*5.5))*br*smoothstep(1.,.72,length(uv));
    halo=vec4(mix(vec3(.62,.02,.02),vec3(1.,.22,.05),exp(-md*26.))*a,a*.85)*mix(.25,1.,lit);
    al=1.-clamp(md/px,0.,1.); if(al<=0.){outc=halo;return;} t=tm;
  }
  vec3 p=ro+rd*t,n=nrm(p),nv=rot*n,pv=rot*p;
  if(dot(nv,rdv)>-.02){nv=normalize(nv-rdv*(dot(nv,rdv)+.02));n=inv*nv;}
  float f=clamp(-dot(n,rd),0.,1.), d2=flatS(p.xy);
  float rim=smoothstep(-.20,-.07,d2);         // 1 — толстый край, 0 — середина

  // путь луча внутри: копим свет огня до выхода
  vec3 r=refract(rd,n,1./1.45), q=p+r*.02; float g=0.,len=0.; const float ST=.042;
  float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  q+=r*ST*j;
  for(int i=0;i<22;i++){ if(solid(flat2(q.xy),q.z)>0.){vec3 a=q-r*ST,c=q;for(int k=0;k<6;k++){vec3 h=(a+c)*.5;if(solid(flat2(h.xy),h.z)>0.)c=h;else a=h;}q=a;break;} g+=fire(q)*ST; q+=r*ST; len+=ST; }
  vec3 m=nrm(q), o=refract(r,-m,1.45); if(dot(o,o)<.5)o=reflect(r,-m);
  float thru=bands(rot*o);

  float tipY=smoothstep(.25,1.,p.y)*.42+.34*smoothstep(.30,.24,length((p.xy-vec2(-.15,-.17))*vec2(1.35,1.)))*step(p.x,.03)+.30*smoothstep(-.075,-.0,d2);
  float body=.24+tipY+.12*smoothstep(-.2,.9,pv.y*.0+f)+.07*smoothstep(.1,-.9,p.y);
  float gg=max(g-.012,0.);body+=.95*(1.-exp(-gg*8.5))+.75*pow(min(gg*7.5,1.25),3.);
  float ring=.10+.80*pow(clamp(thru,0.,1.),1.6)+.30*env(normalize(rot*o));
  ring+=g*2.;
  ring=ring*.85+.16+tipY*.7;
  float L=mix(body+.10*(thru-.5),ring,rim*.80);
  // золотистая каёмка на внутренней границе ободка
  float ln=exp(-pow((d2+.150)*52.,2.));
  L+=ln*.42*smoothstep(.15,.85,thru+.15);
  L-=.20*exp(-pow((d2+.110)*36.,2.))*(1.-thru);
  L*=mix(.60,1.,lit);
  vec3 col=ramp(L);
  // отражения окон: белые с мятным оттенком
  vec3 rf=reflect(rdv,nv);
  float e=env(normalize(rf+pv*vec3(.22,.18,0.)));
  float fr=.10+.90*pow(1.-f,3.);
  col=mix(col,vec3(1.,.97,.90),clamp(e*(.30+.55*rim),0.,.85));
  // светлый контур по самому краю
  col=mix(col,vec3(1.,.80,.22),.80*smoothstep(.45,.10,f)*(.35+.65*thru));
  col=mix(col,vec3(.62,.03,.01),.40*exp(-pow((f-.46)*9.,2.))*rim*(1.-e));
  float hs=max(dot(nv,normalize(vec3(-.40,.62,1.6))),0.);
  col+=vec3(.7,.7,.6)*smoothstep(.992,.999,hs)*.6*rim;
  outc=vec4(min(col,1.)*al,al)+halo*(1.-al);
}`;
export const NAMES = { 3: 'Огонёк', 7: 'Ровное пламя', 14: 'Яркое пламя', 30: 'Костёр', 50: 'Белый жар', 100: 'Голубое пламя', 200: 'Медное пламя', 365: 'Фиолетовое пламя' };
export const icon = (cls = 'fl', n = 0) => `<img class="${cls}${n ? ' a' + n : ''}" src="/flame.webp" alt="" draggable="false">`;

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const HOME = .06, TURN = -.30, F = .24, CAM = 6;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
const proj = v => { const k = 1 / ((CAM - v[2]) * F); return [.5 + v[0] * k * .5, .5 - (v[1] * k) * .5]; };

function make() {
  const stage = document.createElement('div'); stage.className = 'flame'; stage.tabIndex = 0; stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', 'Огонёк. Вращается пальцем');
  const cv = document.createElement('canvas'), fx = document.createElement('canvas'), g2 = fx.getContext('2d'); stage.append(cv, fx);
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const fallback = () => { stage.innerHTML = icon('still'); };
  let lit = 0, want = 0;
  if (!gl) { fallback(); return { el: stage, set() {}, kick() {} }; }
  let prog, uRes, uRot, uT, uL, scale = Math.min(devicePixelRatio || 1, 2), dirty = true, slow = 0, ready = false, sdf, glow;
  // точки, где вспыхивают звёздочки: нормаль -> точка на поверхности плода
  const spots=[];
  for(const z of[1,-1]){
    spots.push({p:[.47,.22,z*.14],n:[0,0,z],big:1,ph:0});
    [[.02,.93],[-.48,.36],[-.62,-.25],[.63,-.30],[.12,-.93],[-.12,.55]].forEach(([x,y],i)=>
      spots.push({p:[x,y,z*.10],n:[x*.5,y*.2,z*.9],ph:i*2.3+z}))}
  function star(x,y,r,a){
    const gr=g2.createRadialGradient(x,y,0,x,y,r*1.7);
    gr.addColorStop(0,`rgba(255,240,190,${.85*a})`);gr.addColorStop(.4,`rgba(255,190,90,${.5*a})`);gr.addColorStop(1,'rgba(255,120,40,0)');
    g2.fillStyle=gr;g2.beginPath();g2.arc(x,y,r*1.7,0,7);g2.fill();
    g2.beginPath();
    const q=.13*r;g2.moveTo(x,y-r);
    g2.quadraticCurveTo(x+q,y-q,x+r,y);g2.quadraticCurveTo(x+q,y+q,x,y+r);
    g2.quadraticCurveTo(x-q,y+q,x-r,y);g2.quadraticCurveTo(x-q,y-q,x,y-r);
    g2.lineJoin='round';g2.lineWidth=r*.075;g2.fillStyle=g2.strokeStyle=`rgba(255,255,255,${a})`;g2.fill();g2.stroke();
  }
  const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
  function tex(unit, name) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k + '_FILTER'], gl.LINEAR);
    for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(prog, name), unit);
  }
  function build() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return fallback(); }
    gl.useProgram(prog); [uRes, uRot, uT, uL] = ['res', 'rot', 'T', 'lit'].map(k => gl.getUniformLocation(prog, k));
    tex(0, 'sdf'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 168, 224, 0, gl.RED, gl.FLOAT, sdf);
    tex(1, 'glow'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glow);
    ready = dirty = true;
  }
  function size() {
    const w = stage.clientWidth; if (!w) return;
    cv.width = cv.height = Math.round(w * scale); fx.width = fx.height = Math.round(w * Math.min(devicePixelRatio || 1, 3)); dirty = true;
  }
  let yaw = calm ? TURN : TURN - 4.6, pit = HOME, vy = 0, vp = 0, held = false, idle = 9;
  const mat = () => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pit), s = Math.sin(pit); return [a, 0, b, s * b, c, -s * a, -c * b, s, c * a]; };
  function sparkle(m, t) {
    const W = fx.width; g2.clearRect(0, 0, W, W);
    for (const s of spots) {
      const n = mul(m, s.n), q = proj(mul(m, s.p)); let r;
      if (s.big) r = ss(.74, .90, n[2]) * .07 * (calm ? 1 : .93 + .07 * Math.sin(t * 2.2));
      else r = ss(.55, .85, n[2]) * Math.max(0, 1 - Math.abs(n[0] - .25 * Math.sin(s.ph * 3)) * 2.2) * .055 * (calm ? .6 : Math.pow(.5 + .5 * Math.sin(t * 3 + s.ph), 3));
      r *= lit; if (r > .004) star(q[0] * W, q[1] * W, r * W, Math.min(1, r * 40));
    }
  }
  function step(dt) {
    if (held) return; idle += dt;
    const pull = ss(.25, 1.3, idle), q = Math.PI * 2, ty = Math.round((yaw - TURN + vy * .25) / q) * q + TURN;
    vy += ((ty - yaw) * 6 * pull - vy * (1.5 + 3.2 * pull)) * dt; vp += ((HOME - pit) * 14 * Math.max(.35, pull) - vp * (3 + 3 * pull)) * dt;
    yaw += vy * dt; pit += vp * dt;
    if (Math.abs(vy) + Math.abs(vp) + Math.abs(ty - yaw) + Math.abs(HOME - pit) < .002) { yaw = ty; pit = HOME; vy = vp = 0; }
  }
  let last = 0, py, pp, odd = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || document.hidden || !stage.isConnected) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(raw, .033); last = now; step(dt);
    if (Math.abs(want - lit) > .002) { lit = calm ? want : lit + (want - lit) * (1 - Math.exp(-dt * 3)); dirty = true; }
    const move = yaw !== py || pit !== pp; odd = !odd;
    if (move || dirty || (odd && !calm)) {
      gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uRes, cv.width, cv.height); gl.uniformMatrix3fv(uRot, true, mat()); gl.uniform1f(uT, calm ? 0 : now / 1000 % 6283); gl.uniform1f(uL, lit); gl.drawArrays(gl.TRIANGLES, 0, 3);
      /* если телефон не успевает, немного снижаем разрешение */
      if (move && !dirty && raw < .2) { slow = raw > .024 ? slow + 1 : Math.max(0, slow - 1); if (slow > 20 && scale > .9) { scale *= .82; slow = 0; size(); return; } }
      dirty = false; py = yaw; pp = pit;
    }
    sparkle(mat(), calm ? .7 : now / 1000);
  }
  let id = null, lx, ly, lt;
  stage.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; stage.setPointerCapture(id); held = true; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; vy = vp = 0; });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const k = 3.4 / stage.clientWidth, dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k, dt = Math.max(.004, (e.timeStamp - lt) / 1000);
    yaw += dx; pit += dy * (1 - ss(.7, 1.5, Math.abs(pit)) * (dy * pit > 0 ? 1 : 0));
    vy = vy * .6 + dx / dt * .4; vp = vp * .6 + dy / dt * .4; lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
  });
  const up = e => { if (e.pointerId !== id) return; id = null; held = false; idle = 0; if (e.timeStamp - lt > 90) vy = vp = 0; vy = Math.max(-14, Math.min(14, vy)); vp = Math.max(-6, Math.min(6, vp)); };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(k, up);
  stage.addEventListener('keydown', e => { const k = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key]; if (k) { e.preventDefault(); vy += k[0]; vp += k[1]; idle = 0; } });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); cv.addEventListener('webglcontextrestored', build);
  new ResizeObserver(size).observe(stage);
  const img = new Image(); img.src = '/flame-glow.jpg';
  Promise.all([fetch('/flame.bin').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), img.decode()]).then(([b]) => {
    const d = new DataView(b); sdf = new Float32Array(b.byteLength / 2); for (let i = 0; i < sdf.length; i++) sdf[i] = d.getInt16(i * 2, true) / 20000;
    glow = img; build(); size(); requestAnimationFrame(t => { last = t; frame(t); });
  }).catch(e => { console.error(e); fallback(); });
  return { el: stage, set(a, b) { want = (a && b) ? 1 : (a || b) ? .55 : .12; }, kick() { if (!calm) { vy = 9; idle = 0; } } };
}
/* Одно пламя на всё приложение: при смене экрана просто переезжает на новое место */
let one;
export function flame(place, a, b) { one ||= make(); place.append(one.el); one.set(a, b); return one; }
