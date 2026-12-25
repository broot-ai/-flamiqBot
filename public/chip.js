/* Аватарки-фишки. На месте палец крутит фишку, удержание поднимает её: она растёт и летит за пальцем,
   отпустили — возвращается. Один общий WebGL на все фишки, готовый кадр копируем в холст каждой */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, EXT = 132 / 92, HOLD = 230;
const FS = `precision highp float;
uniform vec2 uO;uniform float uS,uC,uW,uE;uniform mat3 uR;uniform sampler2D uP,uB;
const float H=.135,Q=.05,RI=.80;
float sd(vec3 p){vec2 q=vec2(length(p.xy)-(1.-Q),abs(p.z)-(H-Q));return min(max(q.x,q.y),0.)+length(max(q,0.))-Q;}
vec3 nor(vec3 p){vec2 q=vec2(length(p.xy)-(1.-Q),abs(p.z)-(H-Q));vec3 r=vec3(normalize(p.xy+1e-5),0.),z=vec3(0.,0.,sign(p.z));
 if(q.x>0.&&q.y>0.)return normalize(r*q.x+z*q.y);return q.x>q.y?r:z;}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec2 uv=((gl_FragCoord.xy-uO)/uS*2.-1.)*uE;float px=2.*uE/uS;
 vec3 ro=uR*vec3(0.,0.,5.),rd=uR*normalize(vec3(uv,-5.));float t=3.85,m=9.,mt=t;bool hit=false;
 for(int i=0;i<44;i++){float d=sd(ro+rd*t);if(d<m){m=d;mt=t;}if(d<.0012){hit=true;break;}t+=d;if(t>6.4)break;}
 float al=hit?1.:clamp(1.-m/px,0.,1.);if(al<=0.){gl_FragColor=vec4(0.);return;}
 vec3 p=ro+rd*(hit?t:mt),n=nor(p);float r=length(p.xy),an=atan(p.y,p.x),face=smoothstep(.6,.95,abs(n.z));
 vec3 fire=vec3(1.,.42,.13),ash=vec3(.34,.35,.39),ice=vec3(.38,.66,.86),acc=mix(mix(ash,ice,uC),fire,uW),cream=mix(mix(vec3(.80,.82,.86),vec3(.90,.97,1.),uC),vec3(1.,.93,.82),uW);
 float e=px*1.4,seg=abs(mod(an+3.14159/8.,3.14159/4.)-3.14159/8.);
 float notch=1.-smoothstep(.115-e,.115+e,seg);vec3 c=mix(acc,cream,notch);
 float dot1=(1.-notch)*(1.-smoothstep(.022-e,.022+e,length(vec2((seg-.39269)*r,r-.895))))*face;c=mix(c,cream,dot1);
 float ed=(1.-smoothstep(.012,.03,abs(p.z)))*(1.-face);c=mix(c,c*.72,ed);
 float gl=.55;
 if(face>.01){
  float in1=1.-smoothstep(RI-e,RI+e,r);vec2 q=p.xy/(2.*RI);vec3 pic;
  if(p.z>0.){pic=texture2D(uP,vec2(.5+q.x,.5-q.y)).rgb;float g=dot(pic,vec3(.3,.59,.11));pic=mix(pic,vec3(g)*vec3(.90,1.,1.10),uC*.7);
   float f=smoothstep(.42,1.02,r/RI+.28*(noise(p.xy*7.)-.5)+.16*(noise(p.xy*26.)-.5));pic=mix(pic,vec3(.88,.96,1.),f*uC*.75);}
  else{vec4 k=texture2D(uB,vec2(.5-q.x,.5-q.y));vec3 bg=mix(mix(vec3(.10,.11,.13),vec3(.10,.17,.23),uC),vec3(.23,.09,.04),uW)*(1.35-.6*r);pic=bg*(1.-k.a)+mix(vec3(dot(k.rgb,vec3(.33))),k.rgb,uW);}
  c=mix(c,pic,in1*face);gl=mix(gl,.30,in1);
  float rg=(1.-smoothstep(.010,.010+e,abs(r-RI)))*face;c=mix(c,cream,rg);
  float gr=smoothstep(.05,.0,abs(r-RI-.012))*sign(r-RI-.012);n=normalize(n+vec3(p.xy/r,0.)*gr*.30*face);
 }
 vec3 N=n*uR,V=normalize(vec3(-uv,5.)),L=normalize(vec3(-.42,.62,.86)),R=reflect(-V,N);
 float df=max(dot(N,L),0.),fr=pow(1.-max(dot(N,V),0.),4.),sp=pow(max(dot(R,L),0.),46.);
 float box=smoothstep(.30,.42,R.y)*(1.-smoothstep(.62,.74,R.y))*smoothstep(-.75,-.2,R.x+.3)*(1.-smoothstep(.35,.8,R.x));
 c*=.36+.82*df+.10*max(N.y,0.);c+=vec3(1.,.97,.92)*(sp*gl*.9+box*gl*.55)+mix(ice,fire,uW)*fr*.34;
 c=pow(clamp(c,0.,1.),vec3(.96));gl_FragColor=vec4(c*al,al);}`;
let G, back = null; const all = new Set(), keep = new Map(); let raf = 0, last = 0, hand = null;
function engine() {
  if (G !== undefined) return G; const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return G = null;
  const g = { cv, gl, ok: false };
  const build = () => {
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'shader'); return x; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    g.u = Object.fromEntries(['uO', 'uS', 'uC', 'uW', 'uE', 'uR', 'uP', 'uB'].map(k => [k, gl.getUniformLocation(p, k)])); gl.uniform1i(g.u.uP, 0); gl.uniform1i(g.u.uB, 1); gl.uniform1f(g.u.uE, EXT); gl.uniform2f(g.u.uO, 0, 0);
    g.back = tex(gl, 1, back); for (const c of all) c.tex = null; g.ok = true;
  };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); g.ok = false; }); cv.addEventListener('webglcontextrestored', () => { build(); wake(); });
  try { build(); } catch (e) { console.warn('chip', e.message); return G = null; }
  const im = new Image(); im.src = '/kid.webp'; im.decode().then(() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 512; const k = 400 / Math.max(im.naturalWidth, im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.drawImage(im, 256 - w / 2, 250 - h / 2, w, h); back = c; if (g.ok) g.back = tex(gl, 1, c); }).catch(() => {});
  return G = g;
}
function tex(gl, unit, src) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, src ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
}
function draw(c) {
  const { gl, cv, u } = G, css = c.cv.offsetWidth || 132, px = Math.min(760, Math.round(css * (c.up ? c.size : 1) * Math.min(devicePixelRatio || 1, 2.5)));
  if (cv.width < px || cv.height < px) cv.width = cv.height = px; if (c.cv.width !== px) c.cv.width = c.cv.height = px;
  c.tex ||= tex(gl, 0, c.pic); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.back);
  const a = Math.cos(c.yaw), b = Math.sin(c.yaw), d = Math.cos(c.pit), e = Math.sin(c.pit);
  gl.viewport(0, 0, px, px); gl.uniform1f(u.uS, px); gl.uniform1f(u.uC, c.cold); gl.uniform1f(u.uW, c.warm); gl.uniformMatrix3fv(u.uR, false, [a, 0, b, e * b, d, -e * a, -d * b, e, d * a]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  c.g.globalCompositeOperation = 'copy'; c.g.drawImage(cv, 0, cv.height - px, px, px, 0, 0, px, px);
}
const clamp = (x, m) => Math.max(-m, Math.min(m, x));
function frame(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let n = 0;
  for (const c of all) {
    if (!c.el.isConnected) { drop(c, true); all.delete(c); if (c.tex && G.ok) G.gl.deleteTexture(c.tex); continue; }
    n++; if (!c.seen && !c.up || !G.ok) continue; const s = now / 1000 + c.ph;
    if (c.mode !== 'spin') {
      const hy = calm ? -.3 : Math.sin(s * .9) * .34, hp = calm ? .08 : Math.sin(s * .67 + 1) * .12, tx = c.mode === 'up' ? clamp(c.hx * .0011, .75) : 0, ty = c.mode === 'up' ? clamp(c.hy * .0011, .6) : 0;
      const free = !c.up && Math.abs(c.vy) > 2.2; const home = Math.round(c.yaw / 6.28319) * 6.28319 + (c.up ? hy * .5 : hy) + tx, k = free ? 0 : 26, z = free ? 1.1 : 6.2;
      c.vy += ((home - c.yaw) * k - c.vy * z) * dt; c.vp += ((hp + ty - c.pit) * 26 - c.vp * 6.2) * dt; c.yaw += c.vy * dt; c.pit += c.vp * dt;
    }
    if (c.up) {
      const r = c.el.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, on = c.mode === 'up', hf = r.width / 2 * c.big + 8, tx = on ? Math.max(hf, Math.min(innerWidth - hf, c.fx)) : x0, ty = on ? Math.max(hf, Math.min(innerHeight - hf, c.fy)) : y0, want = on ? c.big : 1; c.hx *= .86; c.hy *= .86;
      for (let i = 0; i < 4; i++) { const h = dt / 4; c.ux += ((tx - c.x) * (on ? 420 : 170) - c.ux * (on ? 34 : 19)) * h; c.uy += ((ty - c.y) * (on ? 420 : 170) - c.uy * (on ? 34 : 19)) * h; c.x += c.ux * h; c.y += c.uy * h; c.us += ((want - c.size) * 240 - c.us * 20) * h; c.size += c.us * h; }
      const w = c.cv.offsetWidth; c.box.style.transform = `translate(${c.x - w / 2}px,${c.y - w / 2}px)`; c.cv.style.transform = `scale(${c.size})`; c.shade.style.opacity = Math.max(0, Math.min(1, (c.size - 1) / (c.big - 1)));
      if (!on && Math.hypot(c.x - x0, c.y - y0) < .6 && Math.abs(c.size - 1) < .01 && Math.hypot(c.ux, c.uy) < 12) drop(c);
    }
    draw(c);
  }
  if (n) raf = requestAnimationFrame(frame);
}
const wake = () => { if (!raf && all.size) { last = performance.now(); raf = requestAnimationFrame(frame); } };
function lift(c, hap) {
  if (hand && hand !== c) drop(hand); hand = c; const r = c.el.getBoundingClientRect(); if (!c.up) {
    const w = c.cv.offsetWidth; c.x = r.left + r.width / 2; c.y = r.top + r.height / 2; c.ux = c.uy = c.us = 0; c.size = 1; c.box = document.createElement('div'); c.box.className = 'chipup'; c.box.style.width = c.box.style.height = w + 'px'; c.shade = document.createElement('div'); c.shade.className = 'dusk'; c.box.append(c.cv); document.body.append(c.shade, c.box); c.up = true;
  }
  c.big = Math.max(1.5, Math.min(innerWidth * .62, 270) / r.width); c.mode = 'up'; hap('medium');
}
/* Вернуть холст на место */
function drop(c, gone) { if (!c.up) return; c.up = false; c.box.remove(); c.shade.remove(); c.cv.style.transform = ''; if (!gone) c.el.append(c.cv); c.mode = ''; if (hand === c) hand = null; }
function face(pic, name) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512;
  if (pic) { const s = Math.min(pic.naturalWidth, pic.naturalHeight); g.drawImage(pic, (pic.naturalWidth - s) / 2, (pic.naturalHeight - s) / 2, s, s, 0, 0, 512, 512); } else { const l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, '#5b5f68'); l.addColorStop(1, '#2d2f35'); g.fillStyle = l; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff'; g.font = '700 220px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 268); }
  return c;
}
export function chip(el, load, hap) {
  if (el.dataset.chip || !engine()) return; el.dataset.chip = 1;
  const id = el.dataset.p ? 'p:' + el.dataset.p : el.dataset.ph + el.dataset.who, was = keep.get(id), cv = document.createElement('canvas'), warm = el.classList.contains('warm');
  const c = { el, cv, g: cv.getContext('2d'), pic: face(was?.img, el.textContent), warm: warm ? 1 : 0, cold: warm ? 0 : +getComputedStyle(el).getPropertyValue('--c') || 0, yaw: was?.yaw || 0, pit: was?.pit || 0, vy: 0, vp: 0, ph: el.dataset.who === 'me' ? 0 : 2.4, mode: '', up: false, size: 1, seen: true, hx: 0, hy: 0 };
  keep.set(id, c); cv.className = 'chipcv'; el.classList.add('chip'); el.append(cv); all.add(c); wake(); if (was?.img) c.img = was.img;
  load().then(m => { if (m && m !== c.img) { c.img = m; c.pic = face(m); if (c.tex && G.ok) G.gl.deleteTexture(c.tex); c.tex = null; } });
  new IntersectionObserver(l => { c.seen = l.at(-1).isIntersecting; }).observe(el);
  let pid = null, t, x, y, lx, ly, lt, moved, held;
  el.addEventListener('pointerdown', e => {
    if (pid !== null) return; pid = e.pointerId; try { el.setPointerCapture(pid); } catch {} x = lx = e.clientX; y = ly = e.clientY; lt = e.timeStamp; moved = held = false; clearTimeout(t);
    const grab = () => { if (pid === null || moved) return; c.fx = lx; c.fy = ly - 40; held = true; lift(c, hap); }; c.up ? grab() : t = setTimeout(() => requestAnimationFrame(() => { t = setTimeout(grab); }), HOLD); /* кадр запаса: успеют дойти движения, если телефон занят */
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return; const dx = e.clientX - lx, dy = e.clientY - ly, dt = Math.max(.004, (e.timeStamp - lt) / 1000);
    if (c.mode === 'up') { c.fx = e.clientX; c.fy = e.clientY - 40; c.hx = c.hx * .5 + dx / dt * .5; c.hy = c.hy * .5 + dy / dt * .5; }
    else { if (!moved && Math.hypot(e.clientX - x, e.clientY - y) < 7) return; if (!moved) { moved = true; clearTimeout(t); c.mode = 'spin'; c.vy = c.vp = 0; }
      const k = 3.6 / el.clientWidth / 1.6; c.yaw += dx * k; c.pit = clamp(c.pit + dy * k, 1.35); c.vy = c.vy * .6 + dx * k / dt * .4; c.vp = c.vp * .6 + dy * k / dt * .4; }
    lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
  });
  const end = e => {
    if (e.pointerId !== pid) return; pid = null; clearTimeout(t);
    if (c.mode === 'up') { c.mode = 'back'; c.ux += clamp(c.hx, 2600) * .6; c.uy += clamp(c.hy, 2600) * .6; if (!calm) c.vy += 9 * (c.hx < 0 ? -1 : 1); hap('light'); }
    else if (moved) { if (e.timeStamp - lt > 90) c.vy = c.vp = 0; c.vy = clamp(c.vy, 18); c.vp = clamp(c.vp, 8); c.mode = ''; }
    else if (e.type === 'pointerup' && !calm) { c.vy += 11; hap('light'); }
  };
  for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, end);
  /* Фишка в профиле лежит внутри кнопки: нажатие открывает её, вращение и перенос — нет */
  el.addEventListener('click', e => { if (moved || held) { e.stopPropagation(); e.preventDefault(); } });
  el.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
}
