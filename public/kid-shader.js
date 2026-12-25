/* Огонёк с глазами: шейдеры из артефактов «Стеклянный огонёк» (горит) и «Потухающий огонёк» (гаснет).
   Добавлены свой цвет (tint) и тепло (lit), остальное как в артефактах. */
import { TONE } from './tone.js';
export const LIVE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,blink,lit;
uniform sampler2D geo, pic;                   // geo: объём спереди/сзади и контур; pic: рисунок и он же без лица
out vec4 outc;
const float CAM=6.0, FOV=0.196;
const vec2 BOX=vec2(.85,1.1), SZ=vec2(192.,248.);

vec3 G(vec2 p){vec2 q=clamp(p,-BOX+.01,BOX-.01);vec3 g=texture(geo,q/BOX*.5+.5).rgb;g.b+=length(p-q);return g;}
vec3 GS(vec2 p){                              // гладкая выборка для ровных бликов
  vec2 q=clamp(p,-BOX+.02,BOX-.02),st=(q/BOX*.5+.5)*SZ-.5,i=floor(st),f=st-i;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,u=(i-.5+w1/a)/SZ,v=(i+1.5+w3/b)/SZ;
  return a.y*(a.x*texture(geo,vec2(u.x,u.y)).rgb+b.x*texture(geo,vec2(v.x,u.y)).rgb)+b.y*(a.x*texture(geo,vec2(u.x,v.y)).rgb+b.x*texture(geo,vec2(v.x,v.y)).rgb);
}
float side(vec3 g,float z){return z>0.?g.r:g.g;}
// знак: внутри < 0
float ins(vec3 p){vec3 g=G(p.xy);return p.z*p.z-side(g,p.z);}
vec3 nrm(vec3 p){const float e=.009;float k=smoothstep(-.05,.05,p.z);
  vec3 a=GS(p.xy+vec2(e,0.))-GS(p.xy-vec2(e,0.)),b=GS(p.xy+vec2(0.,e))-GS(p.xy-vec2(0.,e));
  vec2 d=vec2(mix(a.g,a.r,k),mix(b.g,b.r,k))/(2.*e);return normalize(vec3(-d,2.*p.z));}
vec3 art(vec2 p,float half_,float lod){vec2 u=clamp(p/BOX*.5+.5,vec2(.004),vec2(.996));return textureLod(pic,vec2((u.x+half_)*.5,1.-u.y),lod).rgb;}

float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(-.60,.66,.50),vec3(.7,.6,0.),vec2(.42,.15),.05)
    +.85*win(d,vec3(.88,.25,.42),vec3(-.12,1.,0.),vec2(.60,.09),.045)
    +.60*win(d,vec3(-.90,-.12,.42),vec3(.1,1.,0.),vec2(.46,.06),.04)
    +.60*win(d,vec3(.30,-.86,.42),vec3(1.,.3,0.),vec2(.46,.08),.06);
}
float bands(vec3 d){float a=sin(d.x*5.4+d.y*4.1+1.4*sin(d.y*4.6+d.z*2.)),b=sin(d.y*8.3-d.x*4.1+d.z*3.+a);return .5+.32*a+.20*b;}
vec3 ramp(float t){
  vec3 c=mix(vec3(.55,.03,.0),vec3(.86,.10,.0),smoothstep(0.,.24,t));
  c=mix(c,vec3(1.,.30,.01),smoothstep(.20,.46,t));c=mix(c,vec3(1.,.55,.03),smoothstep(.44,.72,t));
  c=mix(c,vec3(1.,.84,.14),smoothstep(.70,1.02,t));return mix(c,vec3(1.,.99,.80),smoothstep(1.02,1.7,t));
}
float eye(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return length(q);}
${TONE}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  uv.y-=.035*sin(T);
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y, lod=log2(max(592.*px,1.))-.35;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+1.24;
  if(h<0.){outc=vec4(0.);return;}
  h=sqrt(h); float t=-bq-h, te=-bq+h, md=1e3, tm=t, tp=t; bool hit=false;
  const float ZM=.70; if(abs(rd.z)>.001){float a=(-ZM-ro.z)/rd.z,b=(ZM-ro.z)/rd.z;t=max(t,min(a,b));te=min(te,max(a,b));}
  tp=t; tm=t;
  for(int i=0;i<90;i++){
    vec3 p=ro+rd*t,g=G(p.xy); float H=sqrt(max(side(g,p.z),0.)),o=abs(p.z)-H;
    if(g.b<0.&&o<0.){hit=true;break;}
    float d=max(max(g.b,0.),o*.45), cd=length(vec2(max(g.b,0.),max(o,0.)*.6)); if(cd<md){md=cd;tm=t;}
    tp=t; t+=max(d,.0055); if(t>te)break;
  }
  float al=1.;
  if(!hit){al=1.-clamp(md/px,0.,1.);if(al<=0.){outc=vec4(0.);return;}t=tm;}
  else for(int k=0;k<8;k++){float c=(tp+t)*.5;if(ins(ro+rd*c)<0.&&G((ro+rd*c).xy).b<0.)t=c;else tp=c;}
  vec3 p=ro+rd*t,n=nrm(p),nv=rot*n,pv=rot*p;
  if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
  float f=clamp(-dot(n,rd),0.,1.);

  // луч внутри стекла до задней стенки
  vec3 r=refract(rd,n,1./1.42),q=p+r*.03; float len=.03;
  for(int i=0;i<16;i++){vec3 g=G(q.xy);float H=sqrt(max(side(g,q.z),0.));if(g.b>0.||abs(q.z)>H)break;float w=max(.035,(H-abs(q.z))*.45);q+=r*w;len+=w;}
  vec3 m=nrm(q),o=refract(r,-m,1.42);if(dot(o,o)<.5)o=reflect(r,-m);
  float thru=bands(rot*o),ev=env(normalize(rot*o));

  float front=smoothstep(.02,.10,p.z), flat_=smoothstep(.10,.42,abs(n.z));
  // рисунок лежит в глубине стекла и колышется, лицо — на поверхности
  vec2 wv=vec2(sin(p.y*6.+T+p.x*2.),cos(p.x*5.-T))*.010*smoothstep(1.2,.1,abs(p.y+.2)*0.+.3);
  vec3 q1=p+r*.075,q2=p+r*min(len,.42);
  vec3 c1=art(q1.xy+wv,1.,lod),c2=art(q2.xy*.97-wv*1.5,1.,lod+1.5);
  vec3 body=c1*.90+c2*.15;
  // бока: у рисунка там нет данных, поэтому живые переливы
  float sw=bands(vec3(p.z*1.5+.2*sin(p.y*4.),p.y*.9,p.z)+vec3(.12*sin(T),0.,0.));
  vec3 sd_=mix(art(p.xy*.93,1.,lod+3.),ramp(.30+.62*sw),.55);
  body=mix(sd_,body,flat_);
  float lum=dot(c1,vec3(.2,.6,.2));
  body+=vec3(1.,.55,.10)*smoothstep(.55,.85,lum)*(.10+.06*sin(T*2.+p.y*5.));
  body=mix(body,body*body*vec3(1.02,.95,.8),.35); body*=.97+.16*ev+.12*(thru-.5);
  body+=vec3(.30,.13,.02)*smoothstep(.1,.9,dot(nv,normalize(vec3(.40,-.62,.5))));
  vec3 col=body;
  // стеклянная кромка
  float ring=.26+.62*pow(clamp(thru,0.,1.),1.4)+.30*ev;
  col=mix(col,ramp(ring),.78*smoothstep(.66,.16,f));
  col=mix(col,vec3(1.,.82,.24),.70*smoothstep(.40,.06,f)*(.30+.70*thru));

  // лицо: глаза моргают
  vec2 fp=p.xy; float eL=eye(fp,vec2(-.339,-.261),vec2(.172,.198)),eR=eye(fp,vec2(.233,-.325),vec2(.201,.196)),e0=min(eL,eR);
  float eyeM=smoothstep(1.02,.97,e0);
  float br=max(smoothstep(1.,.86,eye(fp,vec2(-.262,-.015),vec2(.080,.046))),smoothstep(1.,.86,eye(fp,vec2(.258,-.041),vec2(.110,.072))));
  float mo=smoothstep(1.,.88,eye(fp,vec2(-.084,-.503),vec2(.118,.092)));
  vec3 fc=art(fp,0.,lod);
  // вокруг бровей и рта берём только сами черты
  float dark=smoothstep(.16,.06,length(fc-art(fp,1.,lod))*.0+dot(fc,vec3(.25,.6,.15))-.20);
  float feat=max(eyeM,max(br*smoothstep(.42,.30,fc.g),mo*smoothstep(.45,.33,fc.g)))*front;
  if(blink>.0&&eyeM>0.){
    bool l=eL<eR; vec2 c=l?vec2(-.339,-.261):vec2(.233,-.325),rr=l?vec2(.172,.198):vec2(.201,.196),e=(fp-c)/rr;
    float lid=mix(1.05,-.42,blink)-.30*(1.-e.x*e.x)*blink*1.0, w=.035;
    float sh=smoothstep(lid-w,lid+w,e.y);
    vec3 sk=mix(body,vec3(1.,.56,.04),.45)*(1.02+.06*e.y);
    float ln=smoothstep(.085,.045,abs(e.y-lid))*smoothstep(1.0,.90,abs(e.x));
    fc=mix(fc,sk,sh); fc=mix(fc,vec3(.22,.03,.0),ln*smoothstep(0.,.3,blink));
    if(e.y<lid-.07)fc=mix(fc,sk,smoothstep(.75,1.,blink));
  }
  col=mix(col,fc,feat);
  col=tone(col);
  float gy=dot(col,vec3(.42,.46,.12)); col=mix(vec3(gy*.80,gy*.84,gy*.90),col,smoothstep(.10,.95,lit));
  // отражения окон
  vec3 rf=reflect(rdv,nv);
  float e=env(normalize(rf+pv*vec3(.16,.12,0.)));
  float fr=.50+.45*pow(1.-f,3.);
  col=mix(col,vec3(1.,.98,.92),clamp(e*fr*mix(1.,.55,feat),0.,.92));
  float hs=max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.);
  col+=vec3(.7,.65,.5)*smoothstep(.993,.9993,hs)*(1.-feat);
  outc=vec4(clamp(col,0.,1.)*al,al);
}`;
export const SAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,blink;
uniform sampler2D geo, pic;                   // geo: объём спереди/сзади и контур; pic: рисунок и он же без лица
out vec4 outc;
const float CAM=6.0, FOV=0.212;
const vec2 BOX=vec2(.85,1.1), SZ=vec2(192.,248.);

vec3 G(vec2 p){vec2 q=clamp(p,-BOX+.01,BOX-.01);vec3 g=texture(geo,q/BOX*.5+.5).rgb;g.b+=length(p-q);return g;}
vec3 GS(vec2 p){                              // гладкая выборка для ровных бликов
  vec2 q=clamp(p,-BOX+.02,BOX-.02),st=(q/BOX*.5+.5)*SZ-.5,i=floor(st),f=st-i;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
  vec2 a=w0+w1,b=w2+w3,u=(i-.5+w1/a)/SZ,v=(i+1.5+w3/b)/SZ;
  return a.y*(a.x*texture(geo,vec2(u.x,u.y)).rgb+b.x*texture(geo,vec2(v.x,u.y)).rgb)+b.y*(a.x*texture(geo,vec2(u.x,v.y)).rgb+b.x*texture(geo,vec2(v.x,v.y)).rgb);
}
float side(vec3 g,float z){return z>0.?g.r:g.g;}
// знак: внутри < 0
float ins(vec3 p){vec3 g=G(p.xy);return p.z*p.z-side(g,p.z);}
vec3 nrm(vec3 p){const float e=.009;float k=smoothstep(-.05,.05,p.z);
  vec3 a=GS(p.xy+vec2(e,0.))-GS(p.xy-vec2(e,0.)),b=GS(p.xy+vec2(0.,e))-GS(p.xy-vec2(0.,e));
  vec2 d=vec2(mix(a.g,a.r,k),mix(b.g,b.r,k))/(2.*e);return normalize(vec3(-d,2.*p.z));}
vec4 art4(vec2 p,float half_,float lod){vec2 u=clamp(p/BOX*.5+.5,vec2(.004),vec2(.996));return textureLod(pic,vec2((u.x+half_)*.5,1.-u.y),lod);}
vec3 art(vec2 p,float h,float lod){return art4(p,h,lod).rgb;}

float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(-.60,.66,.50),vec3(.7,.6,0.),vec2(.42,.15),.05)
    +.85*win(d,vec3(.88,.25,.42),vec3(-.12,1.,0.),vec2(.60,.09),.045)
    +.60*win(d,vec3(-.90,-.12,.42),vec3(.1,1.,0.),vec2(.46,.06),.04)
    +.60*win(d,vec3(.30,-.86,.42),vec3(1.,.3,0.),vec2(.46,.08),.06);
}
float bands(vec3 d){float a=sin(d.x*5.4+d.y*4.1+1.4*sin(d.y*4.6+d.z*2.)),b=sin(d.y*8.3-d.x*4.1+d.z*3.+a);return .5+.32*a+.20*b;}
vec3 ramp(float t){                          // дымчатое стекло
  vec3 c=mix(vec3(.05,.05,.06),vec3(.13,.13,.145),smoothstep(0.,.24,t));
  c=mix(c,vec3(.26,.26,.28),smoothstep(.20,.46,t));c=mix(c,vec3(.44,.44,.465),smoothstep(.44,.72,t));
  c=mix(c,vec3(.68,.68,.70),smoothstep(.70,1.02,t));return mix(c,vec3(.96,.96,.97),smoothstep(1.02,1.7,t));
}
float eye(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return length(q);}
${TONE}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  uv.y+=.09;uv.y-=.018*sin(T);
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y, lod=log2(max(592.*px,1.))-.35;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+1.24;
  if(h<0.){outc=vec4(0.);return;}
  h=sqrt(h); float t=-bq-h, te=-bq+h, md=1e3, tm=t, tp=t; bool hit=false;
  const float ZM=.70; if(abs(rd.z)>.001){float a=(-ZM-ro.z)/rd.z,b=(ZM-ro.z)/rd.z;t=max(t,min(a,b));te=min(te,max(a,b));}
  tp=t; tm=t;
  for(int i=0;i<90;i++){
    vec3 p=ro+rd*t,g=G(p.xy); float H=sqrt(max(side(g,p.z),0.)),o=abs(p.z)-H;
    if(g.b<0.&&o<0.){hit=true;break;}
    float d=max(max(g.b,0.),o*.45), cd=length(vec2(max(g.b,0.),max(o,0.)*.6)); if(cd<md){md=cd;tm=t;}
    tp=t; t+=max(d,.0055); if(t>te)break;
  }
  float al=1.;
  if(!hit){al=1.-clamp(md/px,0.,1.);if(al<=0.){outc=vec4(0.);return;}t=tm;}
  else for(int k=0;k<8;k++){float c=(tp+t)*.5;if(ins(ro+rd*c)<0.&&G((ro+rd*c).xy).b<0.)t=c;else tp=c;}
  vec3 p=ro+rd*t,n=nrm(p),nv=rot*n,pv=rot*p;
  if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
  float f=clamp(-dot(n,rd),0.,1.);

  // луч внутри стекла до задней стенки
  vec3 r=refract(rd,n,1./1.42),q=p+r*.03; float len=.03;
  for(int i=0;i<16;i++){vec3 g=G(q.xy);float H=sqrt(max(side(g,q.z),0.));if(g.b>0.||abs(q.z)>H)break;float w=max(.035,(H-abs(q.z))*.45);q+=r*w;len+=w;}
  vec3 m=nrm(q),o=refract(r,-m,1.42);if(dot(o,o)<.5)o=reflect(r,-m);
  float thru=bands(rot*o),ev=env(normalize(rot*o));

  float front=smoothstep(.02,.10,p.z), flat_=smoothstep(.10,.42,abs(n.z));
  // рисунок лежит в глубине стекла и колышется, лицо — на поверхности
  vec2 wv=vec2(sin(p.y*6.+T+p.x*2.),cos(p.x*5.-T))*.010*smoothstep(1.2,.1,abs(p.y+.2)*0.+.3);
  vec3 q1=p+r*.075,q2=p+r*min(len,.42);
  vec3 c1=art(q1.xy+wv,1.,lod),c2=art(q2.xy*.97-wv*1.5,1.,lod+1.5);
  vec3 body=c1*.90+c2*.15;
  // бока: у рисунка там нет данных, поэтому живые переливы
  float sw=bands(vec3(p.z*1.5+.2*sin(p.y*4.),p.y*.9,p.z)+vec3(.12*sin(T),0.,0.));
  vec3 sd_=mix(art(p.xy*.93,1.,lod+3.),ramp(.30+.62*sw),.55);
  body=mix(sd_*.85,body,flat_);
  float lum=dot(c1,vec3(.2,.6,.2));
  
  body=mix(body,body*body,.45)*.80*mix(1.,.72,smoothstep(.0,1.,p.y)); body*=.97+.16*ev+.12*(thru-.5);
  body+=vec3(.12,.12,.13)*smoothstep(.1,.9,dot(nv,normalize(vec3(.40,-.62,.5))));
  vec3 col=body;
  // стеклянная кромка
  float ring=.26+.62*pow(clamp(thru,0.,1.),1.4)+.30*ev;
  col=mix(col,ramp(ring),.78*smoothstep(.66,.16,f));
  col=mix(col,vec3(.74,.75,.78),.62*smoothstep(.40,.06,f)*(.30+.70*thru));

  // тлеющие угольки: то разгораются, то гаснут
  float em=clamp((art4(q1.xy+wv,1.,lod).a-.08)/.92,0.,1.)*flat_;
  float br1=.5+.5*sin(T*2.+p.x*3.-p.y*2.),nz=.5+.5*sin(p.x*13.+sin(p.y*11.+T)*1.6)*sin(p.y*15.-T);
  float heat=em*(.16+.62*br1*nz)*smoothstep(.75,-.55,p.y);
  col=mix(col,mix(vec3(.50,.07,.0),vec3(1.,.48,.06),smoothstep(.1,.75,heat)),smoothstep(.03,.42,heat));
  col*=1.-.22*smoothstep(-.45,-1.,p.y)*flat_; col+=vec3(.16,.035,.0)*smoothstep(-.60,-1.05,p.y)*(.45+.35*sin(T))*flat_;

  // лицо: глаза моргают
  const vec2 CL=vec2(-.365,-.431),CR=vec2(.239,-.458),RL=vec2(.178,.166),RR=vec2(.206,.180);
  vec2 fp=p.xy; float eL=eye(fp,CL,RL),eR=eye(fp,CR,RR);
  vec4 fa=art4(fp,0.,lod); vec3 fc=fa.rgb; float feat=clamp((fa.a-.08)/.92,0.,1.)*front;
  float eyeM=step(min(eL,eR),1.12);
  if(blink>.0&&eyeM>0.){
    bool l=eL<eR; vec2 c=l?CL:CR,rr=l?RL:RR,e=(fp-c)/rr; e.y-=(l?.42:-.42)*e.x*(1.-blink*.55);
    float lid=mix(1.05,-.40,blink)-.26*(1.-e.x*e.x)*blink, w=.035;
    float sh=smoothstep(lid-w,lid+w,e.y);
    vec3 sk=mix(body,vec3(.46,.46,.48),.55)*(1.+.08*e.y);
    float ln=smoothstep(.085,.045,abs(e.y-lid))*smoothstep(1.0,.90,abs(e.x));
    fc=mix(fc,sk,sh); fc=mix(fc,vec3(.07,.065,.07),ln*smoothstep(0.,.3,blink));
    if(e.y<lid-.07)fc=mix(fc,sk,smoothstep(.75,1.,blink));
  }
  col=mix(col,fc,feat);
  col=tone(col);
  // отражения окон
  vec3 rf=reflect(rdv,nv);
  float e=env(normalize(rf+pv*vec3(.16,.12,0.)));
  float fr=.50+.45*pow(1.-f,3.);
  col=mix(col,vec3(.96,.97,1.),clamp(e*fr*mix(1.,.55,feat),0.,.92));
  float hs=max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.);
  col+=vec3(.55)*smoothstep(.993,.9993,hs)*(1.-feat);
  outc=vec4(clamp(col,0.,1.)*al,al);
}`;
