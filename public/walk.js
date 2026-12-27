import { L as $t, form } from './lang.js';
/* Карта, по которой идут: Серийчик шагает по тропе, камера летит за ним. Мир собран заранее (map/world.bin), тени запечены.
   Чистый WebGL2, без библиотек. Не вышло — map.js покажет плоскую карту */
import { LEVELS, levelOf } from './levels.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const canWalk = () => { try { return !!window.DecompressionStream && !!window.WebGL2RenderingContext; } catch { return false; } };
/* Общие куски: изгиб мира, туман и цвета по мирам */
const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uV;uniform vec3 uC,uFog,uTop,uSun,uAmb;uniform float uT,uFar;uniform vec4 uB;`;
const BEND = `vec4 pj(vec3 p){vec2 d=p.xz-uC.xz;p.y-=dot(d,d)*.0042;return uV*vec4(p,1.);}`;
const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
const FOG = `vec3 fg(vec3 c,vec3 p){float d=distance(p,uC)/uFar;return mix(c,uFog,1.-exp(-d*d*d*1.6));}`;
const SH = {
  world: [HEAD + BEND + `layout(location=0)in vec3 aP;layout(location=1)in vec4 aM;layout(location=2)in vec4 aN;layout(location=3)in vec4 aC;out vec3 vP,vN,vC;flat out int vK;out vec3 vX;
void main(){vP=aP/300.;vK=int(aM.x+.5);vX=vec3(aM.y/255.,aM.z,aC.w/200.);vN=aN.xyz/127.;vC=aC.rgb/255.;vX.y=aN.w<0.?aN.w+256.:aN.w;gl_Position=pj(vP);}`,
  HEAD + NOISE + FOG + `in vec3 vP,vN,vC;flat in int vK;in vec3 vX;uniform sampler2D uS;out vec4 o;
void main(){vec3 V=uC-vP;float d=length(V);V/=d;if(vK==0&&d<2.2&&h(gl_FragCoord.xy)>smoothstep(.7,2.1,d))discard;
 vec3 N=normalize(vN),L=normalize(vec3(-.40,.86,.32)),c=vC*vC;float s=1.;
 if(vK>=2){vec2 q=vP.xz;float a=n(vec2(q.x*.8-uT*.45,q.y*2.1+uT*.1)),b=n(vec2(q.x*2.1-uT*.8,q.y*4.6));float m=a*.65+b*.35;vec3 k;
  if(vK==2){k=mix(vec3(.03,.22,.55),vec3(.16,.60,.92),m);k=mix(k,vec3(.95),smoothstep(.70,.80,m));vec3 R=reflect(-V,normalize(vec3((a-.5)*.5,1.,(b-.5)*.5)));k+=pow(max(dot(R,L),0.),40.)*.7;}
  else if(vK==3){k=mix(vec3(.45,.02,0.),vec3(1.,.28,.02),smoothstep(.25,.6,m));k=mix(k,vec3(1.,.82,.25),smoothstep(.58,.78,m));}
  else{k=mix(vec3(.10,.03,.42),vec3(.42,.20,.95),m);k=mix(k,vec3(.85,.60,1.),smoothstep(.66,.8,m));k+=step(.988,h(floor(q*9.)))*(.5+.5*sin(uT*3.+q.x*7.));}
  o=vec4(sqrt(fg(k,vP)),1.);return;}
 if(vK==1){vec2 u=vec2((vP.x+12.)/24.,(vP.z+16.)/84.);s=u.x>0.&&u.x<1.?mix(.42,1.,texture(uS,u).r):1.;float g=n(vP.xz*7.)*.6+n(vP.xz*23.)*.4;c*=.86+.28*g;c+=uB.x*step(.993,h(floor(vP.xz*42.)))*.25*(.5+.5*sin(uT*2.+vP.x*9.));}
 float df=max(dot(N,L)*.85+.15,0.)*s;vec3 H=normalize(L+V);float ao=vK==1?mix(.8,1.,s):vX.y/255.;
 vec3 l=uAmb*(.62+.38*N.y)*ao+uSun*df;vec3 r=c*l*(1.-min(vX.z,1.)*.55)+c*min(vX.z,1.3)*1.25;
 r+=uSun*pow(max(dot(N,H),0.),mix(18.,70.,vX.x))*mix(.05,.55,vX.x)*s;r+=uFog*pow(1.-max(dot(N,V),0.),3.)*.22*ao;
 o=vec4(sqrt(fg(r,vP)),1.);}`],
  sky: [HEAD + `layout(location=0)in vec2 a;out vec2 q;void main(){q=a;gl_Position=vec4(a,.9999,1.);}`,
    HEAD + NOISE + `in vec2 q;uniform vec3 uX,uY,uZ;uniform vec2 uA;out vec4 o;void main(){vec3 d=normalize(uZ+uX*q.x*uA.x+uY*q.y*uA.y);float y=d.y+.10;vec3 c=mix(uFog,uTop,smoothstep(0.,.62,y));
 vec2 u=d.xz/(max(d.y,.02)+.35);float cl=n(u*2.2+uT*.02)*.6+n(u*5.+uT*.03)*.3+n(u*11.)*.1;c=mix(c,mix(uFog*1.15+.05,vec3(1.),.35*uB.x+.2*uB.y),smoothstep(.52,.8,cl)*smoothstep(.02,.3,y)*(.75*uB.x+.6*uB.y+.35*uB.z+.12*uB.w));
 vec3 L=normalize(vec3(-.40,.52,.62));float s=max(dot(d,L),0.);c+=uSun*(pow(s,420.)*2.+pow(s,14.)*.16)*(uB.x+uB.y+.3*uB.z);
 vec2 g=vec2(atan(d.x,d.z)*14.,d.y*22.);vec2 i=floor(g),f=fract(g)-.5;float k=h(i);f-=(vec2(h(i+3.),h(i+7.))-.5)*.6;c+=(uB.w+.25*uB.z)*step(.62,k)*smoothstep(.11*k,0.,length(f))*(.55+.45*sin(uT*2.*k+k*40.))*smoothstep(0.,.2,y);
 float au=n(vec2(d.x*3.+uT*.05,uT*.04))*.28+.22;c+=uB.w*mix(vec3(.1,.9,.6),vec3(.7,.2,1.),n(d.xz*2.))*smoothstep(.16,0.,abs(y-au))*.32*n(vec2(d.x*26.+uT*.3,1.));
 o=vec4(sqrt(max(c,0.)),1.);}`],
  /* Плашка к камере: свет, приз, аватарки, Серийчик */
  spr: [HEAD + BEND + `layout(location=0)in vec2 a;layout(location=1)in vec4 iP;layout(location=2)in vec4 iU;layout(location=3)in vec4 iC;uniform vec3 uX,uY;uniform float uFlat;out vec2 u;out vec4 c;out vec3 p;out float fl;
void main(){vec2 s=vec2(iP.w);u=iU.xy+(vec2(a.x,-a.y)*.5+.5)*iU.zw;c=iC;p=iP.xyz;fl=iC.a<0.?1.:0.;c.a=abs(iC.a)*(iC.a>.99||iC.a<0.?smoothstep(1.6,3.2,distance(iP.xyz,uC)):1.);vec3 w=iP.xyz;w+=uFlat>.5?vec3(a.x*s.x,0.,a.y*s.y*.7)*.5:(uX*a.x*s.x+uY*a.y*s.y)*.5;gl_Position=pj(w);}`,
  HEAD + `in vec2 u;in vec4 c;in vec3 p;in float fl;uniform sampler2D uS;uniform int uM;out vec4 o;void main(){float d=distance(p,uC)/uFar,f=exp(-d*d*d*1.6);
 if(uM==0){float r=length(u-.5)*2.;float g=max(0.,1.-r);g=g*g*(.35+.65*g);o=vec4(c.rgb*g*c.a*f,0.);return;}
 if(uM==2){float r=length(u-.5)*2.;o=vec4(0.,0.,0.,smoothstep(1.,.2,r)*c.a);return;}
 vec4 t=texture(uS,u);if(t.a<.02)discard;vec3 k=t.rgb/max(t.a,.001);if(fl>.5)k=vec3(dot(k,vec3(.3,.59,.11)))*.8+.12;k=mix(uFog,k*k*c.rgb,f);o=vec4(sqrt(k)*t.a*c.a,t.a*c.a);}`],
  dust: [HEAD + BEND + `layout(location=0)in vec4 a;out vec4 c;uniform float uPx;void main(){vec3 box=vec3(14.,7.,16.);float fall=uB.x*.55+uB.y*.38-uB.z*.6+uB.w*.05;vec3 q=a.xyz*box;q.y-=uT*fall*(.6+a.w);q.x+=sin(uT*(.5+a.w)+a.w*40.)*(.35+.6*uB.y);q.z+=cos(uT*.4+a.w*30.)*.4;
 vec3 o=uC-box*.5+vec3(0.,1.2,0.);vec3 p=o+mod(q-o,box);gl_Position=pj(p);float d=distance(p,uC);vec3 k=vec3(1.)*uB.x+mix(vec3(1.,.55,.12),vec3(.95,.25,.12),step(.5,a.w))*uB.y+vec3(1.,.45,.10)*uB.z+mix(vec3(1.),vec3(.8,.65,1.),a.w)*uB.w;c=vec4(k,(.9*uB.x+.95*uB.y+.95*uB.z+(.4+.6*sin(uT*3.+a.w*50.))*uB.w)*smoothstep(8.,4.,d)*smoothstep(.4,1.2,d));gl_PointSize=min(uPx*(.030+.035*a.w)*(1.+.8*uB.y)/d*8.,uPx*.05);}`,
    HEAD + `in vec4 c;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,r)*c.a;o=vec4(c.rgb*a,a*(uB.x+uB.y));}`]
};
/* горизонт, верх неба, солнце, рассеянный свет: зима, осень, лава, космос */
const SKY = [[[.62, .80, .95], [.12, .36, .78], [.82, .72, .56], [.36, .45, .64]], [[1, .66, .34], [.42, .30, .52], [1.25, .84, .44], [.52, .42, .40]], [[.44, .10, .06], [.06, .02, .05], [1.05, .46, .26], [.46, .30, .34]], [[.26, .13, .62], [.015, .008, .07], [.70, .62, 1.05], [.52, .44, .88]]], EDGE = [14.5, 29.5, 44.5];
let DATA;
async function data(step) {
  if (DATA) return DATA; const r = await fetch('/map/world.bin'); if (!r.ok) throw new Error('world ' + r.status);
  const all = +r.headers.get('content-length') || 1.2e6; let got = 0; const rd = r.body.getReader(), src = new ReadableStream({ async pull(c) { const { done, value } = await rd.read(); if (done) return c.close(); got += value.length; step(Math.min(.95, got / all)); c.enqueue(value); } });
  const b = await new Response(src.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n;
  H.c = H.c.map(([nv, ni, z0, z1]) => {
    const un = (len, at) => { const s = new Uint8Array(b, at, len * 2), q = new Int16Array(len); for (let i = 0; i < len; i++) q[i] = s[i] | s[len + i] << 8; return q; };
    const p = un(nv * 3, o); o += nv * 6; const m = new Uint8Array(b, o, nv * 10); o += nv * 10; const d = un(ni, o); o += ni * 2;
    const v = new ArrayBuffer(nv * 16), i16 = new Int16Array(v), u8 = new Uint8Array(v); for (let k = 0; k < 3; k++) { let l = 0; for (let i = 0; i < nv; i++) i16[i * 8 + k] = l = l + p[k * nv + i] << 16 >> 16; }
    for (let k = 0; k < 10; k++) { let l = 0; for (let i = 0; i < nv; i++) u8[i * 16 + 6 + k] = l = l + m[k * nv + i] & 255; }
    const ix = new Uint16Array(ni); let l = 0; for (let i = 0; i < ni; i++) ix[i] = l = l + d[i] & 65535; return { v: u8, ix, ni, z0, z1 };
  });
  return DATA = H;
}
const img = u => new Promise((r, no) => { const m = new Image(); m.onload = () => r(m); m.onerror = no; m.src = u; });
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3]; return o; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], cl = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;

export async function walk(cv, { best, frames, faces, onLevel, tick, step, alive }) {
  const D = await data(step), shade = await img('/map/shade.webp'), icons = await Promise.all(LEVELS.map(l => img(`/map/i-${l.k}.webp`))); if (!alive()) return null;
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
  const P = {}; for (const [k, [v, f]] of Object.entries(SH)) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(k + ': ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(k + ' link: ' + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } P[k] = { p, u };
  }
  const tex = (src, mip = true) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
  const parts = D.c.map(c => { const a = gl.createVertexArray(); gl.bindVertexArray(a); buf(c.v); const at = (i, n, t, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, false, 16, o); }; at(0, 3, gl.SHORT, 0); at(1, 2, gl.UNSIGNED_BYTE, 6); at(2, 4, gl.BYTE, 8); at(3, 4, gl.UNSIGNED_BYTE, 12); buf(c.ix, gl.ELEMENT_ARRAY_BUFFER); return { a, ni: c.ni, z0: c.z0, z1: c.z1 }; });
  gl.bindVertexArray(null); const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const skyA = gl.createVertexArray(); gl.bindVertexArray(skyA); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const batch = (data, use = gl.STATIC_DRAW) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const b = buf(data, gl.ARRAY_BUFFER, use); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(1 + i, 1); } return { a, b, n: data.length / 12 }; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), glows = batch(new Float32Array(D.g.flatMap(([x, y, z, s, a, c]) => [x, y, z, s, 0, 0, 1, 1, ...rgb(c), a * .62])));
  const dA = gl.createVertexArray(); gl.bindVertexArray(dA); const ND = calm ? 60 : 170; buf(new Float32Array(Array.from({ length: ND * 4 }, Math.random))); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  /* призы: рисунок и подпись в одной текстуре */
  let live = true; const lv = levelOf(best), at = document.createElement('canvas'), g = at.getContext('2d'); at.width = 1024; at.height = 768;
  icons.forEach((m, i) => { const x = i % 4 * 256, y = Math.floor(i / 4) * 256, k = Math.min(200 / m.naturalWidth, 176 / m.naturalHeight), w = m.naturalWidth * k, h = m.naturalHeight * k; g.drawImage(m, x + 128 - w / 2, y + 184 - h, w, h); g.font = '800 34px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = $t('Ур. ') + (i + 1), tw = g.measureText(t).width + 40; g.fillStyle = 'rgba(20,16,40,.72)'; g.beginPath(); g.arc(x + 128 - tw / 2 + 24, y + 222, 24, Math.PI / 2, Math.PI * 1.5); g.arc(x + 128 + tw / 2 - 24, y + 222, 24, -Math.PI / 2, Math.PI / 2); g.fill(); g.fillStyle = '#fff'; g.fillText(t, x + 128, y + 224); });
  const tIcon = tex(at), tShade = tex(shade); let tKid = tex(await img('/kid.webp')), nKid = 1, tFace = null; const dress = () => frames().then(c => { if (c && live) { gl.deleteTexture(tKid); tKid = tex(c); nKid = 24; } }).catch(e => console.warn('walk kid', e?.message)); faces().then(c => { if (c && live) tFace = tex(c); }).catch(() => {});
  dress();
  /* тропа */
  const PN = D.path.length / 3, pt = s => { const q = cl(s, 0, PN - 1.001), i = Math.floor(q), f = q - i, a = i * 3; return [0, 1, 2].map(k => mix(D.path[a + k], D.path[a + 3 + k], f)); }, U = Math.hypot(D.path[33] - D.path[30], D.path[35] - D.path[32]);
  const stops = D.lv.map(([x, z]) => { let b = 0, d = 1e9; for (let i = 0; i < PN; i++) { const q = (D.path[i * 3] - x) ** 2 + (D.path[i * 3 + 2] - z) ** 2; if (q < d) { d = q; b = i; } } return b; }), S0 = stops[0] - 1.6 / U, S1 = stops.at(-1) + 1.2 / U;
  let raf = 0, last = 0, s = Math.max(S0, stops[Math.max(0, lv - 1)] - 5 / U), v = 0, goal = stops[Math.max(0, lv - 1)], held = false, look = 0, lookV = 0, cam = null, tgt = null, head = 0, face = 1, near = -1, scale = Math.min(devicePixelRatio || 1, 2), slow = 0, plank = 0, V, W = 1, Hh = 1, idle = 0;
  const size = () => { W = cv.clientWidth || innerWidth; Hh = cv.clientHeight || innerHeight; cv.width = Math.round(W * scale); cv.height = Math.round(Hh * scale); }; size(); const ro = new ResizeObserver(size); ro.observe(cv);
  const kidB = batch(new Float32Array(12), gl.DYNAMIC_DRAW), shB = batch(new Float32Array(12), gl.DYNAMIC_DRAW), icB = batch(new Float32Array(12 * 12), gl.DYNAMIC_DRAW), rayB = batch(new Float32Array(12 * 12), gl.DYNAMIC_DRAW), faB = batch(new Float32Array(12), gl.DYNAMIC_DRAW);
  const put = (b, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); };
  function frame(now) {
    if (!live) return; raf = requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(.05, raw || .016); last = now; if (document.hidden || !W) return;
    if (raw < .2) { slow = raw > .026 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && scale > 1) { scale = Math.max(1, scale * .8); slow = 0; size(); } }
    /* ходьба: палец, разгон, притяжение к уровню */
    const s0 = s; if (goal !== null) { const d = goal - s, sp = Math.min(Math.abs(d) * 3.2, 9 / U); s += Math.sign(d) * Math.min(Math.abs(d), sp * dt); v = 0; if (Math.abs(d) * U < .02) goal = null; }
    else if (!held) { s += v * dt; v *= Math.exp(-2.6 * dt); if (Math.abs(v) * U < 1.6) { const q = stops.reduce((a, b) => Math.abs(b - s) < Math.abs(a - s) ? b : a); if (Math.abs(q - s) * U < 1.3) { v = 0; s += (q - s) * Math.min(1, dt * 4.5); } } }
    s = cl(s, S0, S1); const sp = (s - s0) / dt * U, walkK = cl(Math.abs(sp) / 2, 0, 1); if (Math.abs(sp) > .15) { face = Math.sign(sp); idle = 0; } else idle += dt; if (!held) { lookV += (-look * 14 - lookV * 7) * dt; look += lookV * dt; }
    const K = pt(s), bridge = K[1] > .4; if (bridge && Math.abs(s - plank) * U > .55 && Math.abs(sp) > .4) { plank = s; tick('step'); }
    const ni = stops.findIndex(q => Math.abs(q - s) * U < 1.1); if (ni !== near) { near = ni; onLevel(ni); if (ni >= 0) tick('level'); }
    /* камера идёт по той же тропе сзади и плавно догоняет */
    let bk = pt(s - 4.6 / U), fw = pt(s + 3 / U), dx = K[0] - bk[0], dz = K[2] - bk[2], dl = Math.hypot(dx, dz); if (s - 4.6 / U < 0) { const e = pt(6), a = pt(0); dx = e[0] - a[0]; dz = e[2] - a[2]; dl = Math.hypot(dx, dz); }
    const an = Math.atan2(dx, dz) + look, cx = K[0] - Math.sin(an) * 4.5, cz = K[2] - Math.cos(an) * 4.5, wc = [cx, Math.max(K[1], bk[1]) + 2.15, cz], wt = [mix(K[0], fw[0], .26), K[1] + 1.25, mix(K[2], fw[2], .26)]; if (look) { const r = Math.hypot(wt[0] - cx, wt[2] - cz); wt[0] = cx + Math.sin(an) * r; wt[2] = cz + Math.cos(an) * r; }
    if (!cam) { cam = wc; tgt = wt; } const kc = 1 - Math.exp(-dt * 4.2), kt = 1 - Math.exp(-dt * 6); cam = cam.map((a, i) => mix(a, wc[i], kc)); tgt = tgt.map((a, i) => mix(a, wt[i], kt));
    const ph = s * U * 3.4, bob = calm ? 0 : walkK * .045 * Math.sin(ph * 2), eye = [cam[0], cam[1] + bob, cam[2]], Z = nrm(sub(tgt, eye)), X = nrm(crs(Z, [0, 1, 0])), Y = crs(X, Z), tv = Math.tan(32 * Math.PI / 180), as = W / Hh, th = Math.max(tv * as, .36), ty = th / as, zn = .15, zf = 60;
    V = mul([1 / th, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(zf + zn) / (zf - zn), -1, 0, 0, -2 * zf * zn / (zf - zn), 0], [X[0], Y[0], -Z[0], 0, X[1], Y[1], -Z[1], 0, X[2], Y[2], -Z[2], 0, -(X[0] * eye[0] + X[1] * eye[1] + X[2] * eye[2]), -(Y[0] * eye[0] + Y[1] * eye[1] + Y[2] * eye[2]), Z[0] * eye[0] + Z[1] * eye[1] + Z[2] * eye[2], 1]);
    const zz = K[2] + 1, B = [0, 0, 0, 0]; let bi = 0; while (bi < 3 && zz > EDGE[bi]) bi++; let w = 0; if (bi < 3 && EDGE[bi] - zz < 2.5) { w = .5 - (EDGE[bi] - zz) / 5; B[bi + 1] = w; } else if (bi > 0 && zz - EDGE[bi - 1] < 2.5) { w = .5 - (zz - EDGE[bi - 1]) / 5; B[bi - 1] = w; } B[bi] = 1 - w; const mixB = k => [0, 1, 2].map(j => B.reduce((a, b, i) => a + b * SKY[i][k][j], 0)), T = calm ? 5 : now / 1000 % 3600;
    const on = k => { const { p, u } = P[k]; gl.useProgram(p); u.uV && gl.uniformMatrix4fv(u.uV, false, V); u.uC && gl.uniform3fv(u.uC, eye); u.uFog && gl.uniform3fv(u.uFog, mixB(0)); u.uTop && gl.uniform3fv(u.uTop, mixB(1)); u.uSun && gl.uniform3fv(u.uSun, mixB(2)); u.uAmb && gl.uniform3fv(u.uAmb, mixB(3)); u.uT && gl.uniform1f(u.uT, T); u.uFar && gl.uniform1f(u.uFar, 21); u.uB && gl.uniform4fv(u.uB, B); u.uX && gl.uniform3fv(u.uX, X); u.uY && gl.uniform3fv(u.uY, Y); return u; };
    gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0);
    let u = on('world'); gl.bindTexture(gl.TEXTURE_2D, tShade); for (const c of parts) { const mz = cl(eye[2], c.z0, c.z1), dz = mz - eye[2]; if (Math.abs(dz) > 25 || (dz * Z[2] < 0 && Math.abs(dz) > 5 && Math.abs(Z[2]) > .75)) continue; gl.bindVertexArray(c.a); gl.drawElements(gl.TRIANGLES, c.ni, gl.UNSIGNED_SHORT, 0); }
    gl.depthFunc(gl.LEQUAL); u = on('sky'); gl.uniform3fv(u.uZ, Z); gl.uniform2f(u.uA, th, ty); gl.bindVertexArray(skyA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthFunc(gl.LESS);
    /* Серийчик: кадр поворота, прыжок шага, тень под ним */
    const hop = calm ? 0 : Math.abs(Math.sin(ph)) * .20 * walkK + (1 - walkK) * .03 * (1 + Math.sin(T * 2.4)), nx = pt(s + .8), pv = pt(s - .8), dir = [(nx[0] - pv[0]) * face, (nx[2] - pv[2]) * face], want = idle > .55 ? Math.sin(T * .8) * .25 : Math.atan2(dir[0] * X[0] + dir[1] * X[2], -(dir[0] * Z[0] + dir[1] * Z[2])); let dh = want - head; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); head += dh * Math.min(1, dt * 9);
    const fr = nKid > 1 ? ((Math.round(head / (Math.PI * 2) * 24) % 24) + 24) % 24 : 0, KS = 1.42, ku = nKid > 1 ? [fr % 6 / 6, Math.floor(fr / 6) / 4, 1 / 6, 1 / 4] : [0, 0, 1, 1];
    put(shB, [K[0], K[1] + .05, K[2], 1.05 - hop, 0, 0, 1, 1, 0, 0, 0, .42]); put(kidB, [K[0], K[1] + KS * .43 + hop, K[2], KS, ...ku, 1.06, 1.06, 1.06, 1]);
    const ic = [], ray = []; LEVELS.forEach((l, i) => { const [x, z] = D.lv[i], open = i < lv, y = 2.34 + (calm ? 0 : .07 * Math.sin(T * 1.7 + i)); ic.push([x, y, z, near === i ? 1.75 : 1.5, i % 4 / 4, Math.floor(i / 4) / 3, 1 / 4, 1 / 3, 1, 1, 1, open ? 1 : -1]); const c = open ? [1, .72, .28] : i === lv ? [.35, .62, 1] : [.5, .5, .6]; ray.push(x, y + .05, z, i === lv ? 3.4 + .4 * Math.sin(T * 3) : 2.7, 0, 0, 1, 1, ...c, open || i === lv ? .55 : .2); }); ic.sort((a, b) => Math.hypot(b[0] - eye[0], b[2] - eye[2]) - Math.hypot(a[0] - eye[0], a[2] - eye[2])); put(icB, ic.flat()); put(rayB, ray);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); u = on('spr'); const run = (b, m, t, flat) => { gl.uniform1i(u.uM, m); gl.uniform1f(u.uFlat, flat ? 1 : 0); if (t) gl.bindTexture(gl.TEXTURE_2D, t); gl.bindVertexArray(b.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n); };
    run(shB, 2, null, true); run(glows, 0); run(rayB, 0); run(icB, 1, tIcon); if (tFace && lv) { const [x, z] = D.lv[lv - 1]; put(faB, [x, 3.46 + .05 * Math.sin(T * 1.7 + lv - 1), z, 1.15, 0, 0, 1, 1, 1, 1, 1, 1]); run(faB, 1, tFace); } run(kidB, 1, tKid);
    u = on('dust'); gl.uniform1f(u.uPx, cv.height * .5); gl.bindVertexArray(dA); gl.drawArrays(gl.POINTS, 0, ND); gl.depthMask(true); gl.bindVertexArray(null);
  }
  /* палец: вверх — вперёд, вбок — осмотреться, нажатие на приз — дойти до него */
  let id = null, lx, ly, lt, moved = 0, px, py; const SENS = .022;
  const hit = (x, y) => { let b = -1, bd = 1e9; if (V) D.lv.forEach(([a, z], i) => { const d2 = (a - cam[0]) ** 2 + (z - cam[2]) ** 2, yy = 2.3 - d2 * .0042, q = [0, 1, 3].map(k => V[k] * a + V[4 + k] * yy + V[8 + k] * z + V[12 + k]); if (q[2] < .5) return; const X = (q[0] / q[2] * .5 + .5) * W, Y = (.5 - q[1] / q[2] * .5) * Hh, r = Math.max(30, .8 / q[2] * Hh * .8), d = Math.hypot(X - x, Y - y); if (d < r && q[2] < bd && q[2] < 20) { bd = q[2]; b = i; } }); return b; };
  const down = e => { if (id !== null) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch {} px = lx = e.clientX; py = ly = e.clientY; lt = e.timeStamp; moved = 0; held = true; v = 0; goal = null; lookV = 0; };
  const mv = e => { if (e.pointerId !== id) return; const dx = e.clientX - lx, dy = e.clientY - ly, t = Math.max(.004, (e.timeStamp - lt) / 1000); moved = Math.max(moved, Math.hypot(e.clientX - px, e.clientY - py)); const ds = -dy * SENS / U; s = cl(s + ds, S0, S1); v = v * .5 + cl(ds / t, -16 / U, 16 / U) * .5; if (Math.abs(e.clientX - px) > 14) look = cl(look + dx * .006, -1.3, 1.3); lx = e.clientX; ly = e.clientY; lt = e.timeStamp; };
  const up = e => { if (e.pointerId !== id) return; id = null; held = false; if (e.timeStamp - lt > 90) v = 0; if (moved < 8 && e.type === 'pointerup') { const i = hit(e.clientX, e.clientY); if (i >= 0) { goal = stops[i]; tick('tap'); } } };
  const wheel = e => { e.preventDefault(); goal = null; v = cl(v + e.deltaY * .03 / U, -14 / U, 14 / U); }, tm = e => { if (e.cancelable) e.preventDefault(); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('touchmove', tm, { passive: false }); cv.addEventListener('contextmenu', tm);
  step(1); raf = requestAnimationFrame(t => { last = t; frame(t); });
  return { dress, go(i) { goal = stops[cl(i, 0, stops.length - 1)]; v = 0; }, at: () => near, pos: () => cl((s - stops[0]) / (stops.at(-1) - stops[0]), 0, 1), jump(i) { s = stops[i]; cam = null; goal = null; v = 0; }, set(x) { s = x < 1 ? mix(S0, S1, x) : x; goal = null; cam = null; }, end() { live = false; cancelAnimationFrame(raf); ro.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
