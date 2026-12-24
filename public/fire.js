/* Цвет пламени меняется с возрастом серии, как у настоящего огня: от красных углей
   через жёлтый к голубому газовому, медному зелёному и калиевому фиолетовому. */
export const STAGES = [
  [0, 'Угольки', '#8a2a1c', '#d9562f', '#ffb27a', .45], [1, 'Искра', '#c2331a', '#ff6a2b', '#ffc27d', .55], [3, 'Огонёк', '#d8401a', '#ff7a2f', '#ffd38a', .66],
  [7, 'Ровное пламя', '#e2511b', '#ff8f2e', '#ffe29a', .76], [14, 'Яркое пламя', '#ea6a12', '#ffab2e', '#fff0b5', .85], [30, 'Костёр', '#f08a12', '#ffc83d', '#fff9dc', .93],
  [50, 'Белый жар', '#f0b85e', '#ffe2a6', '#ffffff', .97], [100, 'Голубое пламя', '#2456d6', '#4fa2ff', '#dff1ff', 1], [200, 'Медное пламя', '#0b8a6a', '#35d6a0', '#e0ffec', 1], [365, 'Фиолетовое пламя', '#6a34d8', '#b184ff', '#f7e9ff', 1]];
export const stage = n => STAGES.filter(s => s[0] <= n).pop();
let gid = 0;
export function icon(n, cls = 'fl') {
  const s = stage(n), id = 'g' + gid++;
  return `<svg class="${cls}" viewBox="0 0 68 84" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s[3]}"/><stop offset="1" stop-color="${s[2]}"/></linearGradient></defs>
  <path fill="url(#${id})" d="M35 2c4 13 27 25 27 50 0 18-12 30-28 30S6 70 6 53c0-13 8-20 12-31 5 4 7 8 8 13 7-9 11-20 9-33Z"/><path fill="${s[4]}" d="M36 38c2 8 13 13 13 26 0 9-6 15-15 15s-15-6-15-15c0-8 5-11 8-17 3 2 4 5 4 8 4-5 6-10 5-17Z"/></svg>`;
}
const FS = `precision highp float;uniform vec2 R;uniform float T,A,B,M,H;uniform vec3 C1,C2,C3;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+7.;a*=.5;}return v;}
float tongue(vec2 p,float k,float seed){float ht=.95*k;float y=p.y/ht;if(y<-.12||y>1.35)return 0.;
 float w=fb(vec2(p.x*3.2+seed,p.y*2.6-T*1.25))-.47;float w2=fb(vec2(p.x*7.+seed,p.y*5.-T*2.3))-.47;
 float x=p.x+(w*.42+w2*.13)*smoothstep(0.,.9,y);
 float yy=clamp(y,0.,1.);float prof=.30*k*pow(1.-yy,.72)*(.62+.9*sqrt(yy+.02)*(1.-yy*.35));
 float base=sqrt(clamp((y+.1)/.24,0.,1.));
 float d=1.-abs(x)/max(prof*base,.001);return clamp(d,0.,1.)*smoothstep(1.2,.7,y+w*.5)*smoothstep(.015,.07,prof*base);}
void main(){vec2 p=(gl_FragCoord.xy-vec2(.5*R.x,.09*R.y))/R.y;float sp=mix(.30,0.,M);
 float a=tongue(p+vec2(sp,0.),mix(.30,H*.78,A),1.7),b=tongue(p-vec2(sp,0.),mix(.30,H*.78,B),9.3);
 a*=mix(.55,1.,A);b*=mix(.55,1.,B);float one=tongue(p,H,4.1);float f=mix(max(a,b),one,smoothstep(.55,1.,M));
 vec3 c=mix(C1,C2,smoothstep(.04,.38,f));c=mix(c,C3,smoothstep(.42,.95,f));float al=smoothstep(.0,.2,f);
 float g=exp(-6.*length((p-vec2(0.,.3*H))*vec2(.75,1.)))*.30*(.35+.65*max(M,.5*(A+B)));
 vec3 o=c*al+C2*g*(1.-al);gl_FragColor=vec4(o,clamp(al+g*(1.-al),0.,1.));}`;
const rgb = s => [1, 3, 5].map(i => parseInt(s.substr(i, 2), 16) / 255);
/* Два языка пламени: левый ваш, правый друга. Когда отметились оба, они сливаются в один. */
export function fire(cv) {
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true });
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let to = { a: 0, b: 0, m: 0, h: .5 }, at = null, col = STAGES[1], raf = 0, t0 = performance.now(), last = 0, dead = false;
  if (!gl) { cv.replaceWith(Object.assign(document.createElement('div'), { innerHTML: icon(7), style: 'height:100%;display:grid;place-items:center' })); return { set() {}, stop() {} }; }
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, 'p'); const loc = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = k => gl.getUniformLocation(P, k), u = Object.fromEntries('R T A B M H C1 C2 C3'.split(' ').map(k => [k, U(k)]));
  function draw(now) {
    if (dead) return; if (!cv.isConnected) return stop();
    if (!calm) raf = requestAnimationFrame(draw);
    if (document.hidden || (now - last < 30 && !calm)) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.2); for (const i in to) at[i] += (to[i] - at[i]) * k;
    const d = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(cv.clientWidth * d), Hh = Math.round(cv.clientHeight * d);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; } gl.viewport(0, 0, W, Hh);
    gl.uniform2f(u.R, W, Hh); gl.uniform1f(u.T, calm ? 3 : (now - t0) / 1000 % 600); gl.uniform1f(u.A, at.a); gl.uniform1f(u.B, at.b); gl.uniform1f(u.M, at.m); gl.uniform1f(u.H, at.h);
    gl.uniform3fv(u.C1, rgb(col[2])); gl.uniform3fv(u.C2, rgb(col[3])); gl.uniform3fv(u.C3, rgb(col[4])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function stop() { dead = true; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  return { set(n, a, b) { col = stage(n); to = { a: +a, b: +b, m: a && b ? 1 : 0, h: col[5] * .92 }; at ||= { ...to }; if (calm || !raf) raf = requestAnimationFrame(draw); }, stop };
}
