import { TONE } from './tone.js';
/* Шейдеры из артефактов «Огненное пламя» и «Фото во льду» */
export const FLAME = `#version 300 es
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
${TONE}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y; uv/=mix(.80,1.,smoothstep(0.,.8,lit));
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
    halo=vec4(mix(vec3(.62,.02,.02),vec3(1.,.22,.05),exp(-md*26.))*a,a*.85)*smoothstep(.1,.9,lit);
    al=1.-clamp(md/px,0.,1.); if(al<=0.){outc=vec4(tone(halo.rgb),halo.a);return;} t=tm;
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
  L*=mix(.72,1.,lit);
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
  col=tone(col); halo.rgb=tone(halo.rgb);
  float gy=dot(col,vec3(.42,.46,.12)); col=mix(vec3(gy*.80,gy*.86,gy*.93)*.82,col,smoothstep(.05,.85,lit));
  outc=vec4(min(col,1.)*al,al)+halo*(1.-al);
}`;
export const ICE = `#version 300 es
precision highp float;
uniform vec2 res; uniform mat3 rot; uniform sampler2D pic; uniform float cold;           // rot: лёд -> экран
out vec4 outc;
const float CAM=6.0, FOV=0.226, B=.735;       // B — половина ребра
float wave(vec3 p){return sin(p.x*3.1+1.3*sin(p.y*2.3+.7))*sin(p.y*2.9+p.z*1.7+.4)*sin(p.z*3.3-p.x*1.1+2.);}
// колотый куб: узкая фаска, сколы на углах и рёбрах
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float map(vec3 p){
  vec3 q=abs(p)-(B-.065);
  float d=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.065;
  d=smax(d,dot(p,vec3(.62,.60,.505))-1.135,.015);
  d=smax(d,dot(p,vec3(-.70,.12,.704))-.955,.015);
  d=smax(d,dot(p,vec3(.10,-.74,.665))-.965,.015);
  d=smax(d,dot(p,vec3(-.55,-.60,-.58))-1.10,.015);
  d=smax(d,dot(p,vec3(.72,-.10,-.687))-.960,.015);
  d=smax(d,dot(p,vec3(-.50,.70,-.51))-1.12,.015);
  return (d+.007*wave(p*1.6))*.95;
}
vec3 nrm(vec3 p){vec2 e=vec2(.004,-.004);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float hash(float n){return fract(sin(n*127.1)*43758.5453);}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
bool in0(float x){return x<.02;}
// ломаные прямые трещинки: границы ячеек
float shard(vec2 g){vec2 i=floor(g),f=fract(g),m=vec2(0.);float a=9.,b=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(float(x),float(y)),h=i+o;
    vec2 v=o+vec2(h3(vec3(h,1.)),h3(vec3(h,5.)))-f;float d=dot(v,v);if(d<a){b=a;a=d;}else b=min(b,d);}
  return smoothstep(.055,.0,sqrt(b)-sqrt(a));}
float ridge(vec3 p){return 1.-abs(noise(p)*2.-1.);}
float fbm(vec3 p){return noise(p)*.52+noise(p*2.1+3.)*.28+noise(p*4.3+7.)*.20;}
// ледяные узоры, как на зимнем стекле: перья, растущие от рёбер
float fern(vec3 p){
  vec3 w=p+.10*vec3(noise(p*5.),noise(p*5.+9.),noise(p*5.+17.));
  float a=pow(ridge(w*vec3(7.,19.,7.)),5.), b=pow(ridge(w.yzx*vec3(8.,21.,8.)+4.),5.), c=pow(ridge(w*34.),3.);
  return clamp(a*.7+b*.7+c*.35,0.,1.);
}
float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(-.55,.75,.45),vec3(1.,.4,0.),vec2(.55,.32),.10)
    +.8*win(d,vec3(.85,.30,.45),vec3(.1,1.,0.),vec2(.60,.13),.06)
    +.6*win(d,vec3(-.80,-.25,.50),vec3(.2,1.,0.),vec2(.45,.08),.05)
    +.4*win(d,vec3(.25,-.85,.40),vec3(1.,.2,0.),vec2(.50,.10),.08);
}
float bands(vec3 d){return .5+.30*sin(d.x*5.+d.y*3.6+1.4*sin(d.y*4.+d.z*2.))+.20*sin(d.y*7.-d.x*3.+d.z*4.);}
vec3 ramp(float t){                          // холодный, почти бесцветный лёд
  vec3 c=mix(vec3(.13,.33,.47),vec3(.27,.51,.66),smoothstep(0.,.24,t));
  c=mix(c,vec3(.47,.69,.81),smoothstep(.20,.48,t));
  c=mix(c,vec3(.73,.88,.95),smoothstep(.45,.76,t));
  return mix(c,vec3(.98,1.,1.),smoothstep(.74,1.15,t));
}
// снимок-медальон внутри льда: диск c толщиной; возвращает расстояние, цвет и край
float dFdxy(vec2 s){return 2.*FOV*CAM/s.y*1.4;}
float disc(vec3 o,vec3 d,vec3 c,float R,float side,out vec3 col){
  const float H=.017; o-=c; float a=dot(d.xy,d.xy),b=dot(o.xy,d.xy),q=b*b-a*(dot(o.xy,o.xy)-R*R);
  if(q<0.)return 9.; q=sqrt(q); float iz=1./(abs(d.z)<1e-4?1e-4:d.z);
  float t1=(-b-q)/a,t2=(-b+q)/a,z1=(-H*sign(iz)-o.z)*iz,z2=(H*sign(iz)-o.z)*iz;
  float t=max(t1,z1); if(t>min(t2,z2)||t<0.)return 9.;
  vec3 p=o+d*t; float l=length(p.xy)/R;
  if(z1>t1){vec2 u=p.xy/R*.5+.5; if(d.z>0.)u.x=1.-u.x; u=clamp(u,.004,.996);
    col=textureLod(pic,vec2((u.x+side)*.5,1.-u.y),log2(max(720.*dFdxy(res)*.5/R,1.))).rgb;
    float fr=noise(vec3(p.xy*24.,side*7.))*.6+noise(vec3(p.xy*58.,3.))*.4;
    col=mix(col,vec3(.80,.94,1.),.80*smoothstep(.86,1.08,l+(fr-.5)*.30));
    col=mix(col,vec3(.95,1.,1.),.8*smoothstep(.972,.994,l));
  }else col=mix(vec3(.55,.80,.96),vec3(.95,1.,1.),.5+.5*p.y/R);
  return t;
}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+1.42;
  if(h<0.){outc=vec4(0.);return;}
  float t=-bq-sqrt(h), md=1e3, tm=t; bool hit=false;
  for(int i=0;i<70;i++){
    float d=map(ro+rd*t);
    if(d<md){md=d;tm=t;}
    if(d<.0007){hit=true;break;}
    t+=d; if(t>CAM+1.2)break;
  }
  float al=1.;
  if(!hit){al=1.-clamp(md/px,0.,1.);if(al<=0.){outc=vec4(0.);return;}t=tm;}
  vec3 p=ro+rd*t,n=nrm(p);
  vec3 ap=abs(p); float mx0=max(ap.x,max(ap.y,ap.z)), sec=ap.x+ap.y+ap.z-mx0-min(ap.x,min(ap.y,ap.z));
  float big=fbm(p*3.1+2.), fr=fern(p);
  // иней гуще у рёбер и углов, середина граней почти чистая
  float zone=smoothstep(.66,1.06,sec/B+(big-.5)*.62+.05*n.y);
  float frost=clamp(zone*(.16+1.05*fr)+smoothstep(.55,1.,zone)*.30+.13*fr*smoothstep(.45,.62,big),0.,1.);
  frost*=mix(.45,1.15,cold); frost=min(frost,1.);
  vec3 rough=vec3(noise(p*21.),noise(p*21.+31.),noise(p*21.+57.))-.5;
  n=normalize(n+rough*(.05+.30*frost));
  vec3 nv=rot*n,pv=rot*p;
  float f=clamp(-dot(n,rd),0.,1.);

  // луч внутри льда: дальние рёбра, трещины, пузырьки, морозная сердцевина
  vec3 q=p-n*.004, r=refract(rd,normalize(mix(n,sign(p)*step(vec3(max(abs(p.x),max(abs(p.y),abs(p.z)))),abs(p)),.86)),1./1.31); float L=.30, w=1., crack=0., bub=0., fog=0., edge=0., pw=0.; vec3 ph=vec3(0.);
  const float I=B-.035;
  for(int k=0;k<3;k++){
    vec3 tt=(sign(r)*I-q)/(r+sign(r)*1e-5); float bt=max(min(tt.x,min(tt.y,tt.z)),0.);
    vec3 ca,cb; float ta=disc(q,r,vec3(.225,.220,.17),.360,0.,ca), tb=disc(q,r,vec3(-.155,-.170,-.07),.444,1.,cb), th=min(ta,tb);
    bool got=th<bt; if(got){bt=th; ph=ta<tb?ca:cb;
      // тень верхнего снимка на нижнем
      if(tb<ta&&r.z<0.){vec2 g=(q+r*bt).xy-vec2(.205,.195); ph*=1.-.60*smoothstep(.45,.33,length(g));}
      pw=k==0?1.:.34*w;}
    if(k<2){
      // трещины: неровные изломы, каждый ловит свет под своим углом
      for(int i=0;i<5;i++){float a=float(i);
        vec3 pn=normalize(vec3(sin(a*2.4+.6),.75*cos(a*1.9+.3),cos(a*3.1+.4)));
        vec3 cc=.46*vec3(sin(a*5.1+1.),cos(a*3.7+.5),sin(a*2.3+2.));
        float dn=dot(r,pn), s=dot(cc-q,pn)/dn; vec3 c=q+r*s;
        s+=(noise(c*4.+a*7.)-.5)*.16/dn*min(1.,abs(dn)*2.5); c=q+r*s;
        if(s>0.&&s<bt){
          float n1=noise(c*6.+a*9.), m=length((c-cc)*vec3(1.,.8,1.));
          float rim=m-(.25+.13*hash(a+3.)+.34*(n1-.5));
          vec3 e1=normalize(cross(pn,vec3(.2,.9,.4))); vec2 g=vec2(dot(c-cc,e1),dot(c-cc,cross(pn,e1)));
          float vein=0.; if(in0(rim)&&k==0)vein=shard(g*5.2+a*7.)+.45*shard(g*11.+a*3.);
          float in_=smoothstep(.02,-.03,rim), gl=pow(abs(dot(normalize(rot*pn+.5*(vec3(n1,noise(c*9.),noise(c*8.+5.))-.5)),normalize(vec3(-.3,.6,.75)))),7.);
          crack+=w*in_*(.025+.42*vein+.30*smoothstep(-.022,.0,rim)*(.3+n1)+.20*gl*(.25+.9*n1));
        }}
      // застывшие нити воздуха: белые иглы от сердцевины наружу
      float ds=bt/14.; for(int i=0;i<14;i++){vec3 c=q+r*ds*(float(i)+.5); float l=length(c)+1e-3; vec3 dd=c/l;
        float nd=pow(noise(dd*17.+floor(l*3.)*5.),5.)*smoothstep(.16,.30,l)*smoothstep(.70,.42,l)*1.9;
        float core=smoothstep(.42,.03,length(c*vec3(1.,.8,1.)+vec3(0.,.10,.22)))*pow(fbm(c*9.),2.)*.55;
        fog+=w*ds*(nd+core);}
    }
    if(got)break;
    q+=r*bt;
    vec3 a=abs(q), s=sign(r); float mx=max(a.x,max(a.y,a.z)); 
    vec3 bn=vec3(equal(a,vec3(mx)))*sign(q); bn/=max(length(bn),1e-3);
    float md2=a.x+a.y+a.z-mx-min(a.x,min(a.y,a.z)); // второе по величине: близость к ребру
    float ed=smoothstep(I-.20,I-.03,md2);
    edge+=w*ed*(.30+.55*noise(q*7.));
    bn=normalize(bn+.09*(vec3(noise(q*6.),noise(q*6.+5.),noise(q*6.+11.))-.5));
    vec3 o=refract(r,-bn,1.31); float tr=dot(o,o)>.5?1.:0.;
    L+=w*tr*(.26*env(rot*o));
    L+=w*.10*dot(rot*bn,vec3(-.3,.8,-.2));
    w*=mix(.75,.42,tr); r=reflect(r,bn); q+=r*2e-3;
  }
  float over=crack*.62+fog*.55;
  L+=edge*.34+crack*1.05+fog*1.9;
  // освещение: верх светлее, низ гуще
  L+=.17*nv.y+.10*(f-.6)+.05*pv.y;
  float cv; {vec3 u=normalize(cross(n,vec3(.31,.9,.29))),v=cross(n,u);const float s=.06;
    cv=map(p+u*s)+map(p-u*s)+map(p+v*s)+map(p-v*s)-4.*map(p);}
  float rb=smoothstep(.006,.026,cv);
  L+=rb*(.30*smoothstep(-.3,.7,dot(nv,normalize(vec3(-.3,.75,.6))))+.10*(noise(p*13.)-.5));
  vec3 col=ramp(L);
  vec3 icy=pow(ph,vec3(.86))*vec3(1.03,1.02,1.03)*1.16+vec3(.015,.035,.055);
  icy=mix(icy,vec3(dot(icy,vec3(.3,.6,.1)))*vec3(.66,.80,.93),.60*cold);
  icy=mix(icy,vec3(.88,.97,1.),clamp(over+rb*.30,0.,.85));
  col=mix(col,icy,pw*(1.-.55*pow(1.-f,2.)));
  vec3 rf=reflect(rdv,nv);
  float e=env(normalize(rf+pv*vec3(.34,.30,.1)));
  col=mix(col,vec3(1.),clamp((1.-.6*frost)*e*(.38-.12*pw+.45*rb+.5*pow(1.-f,3.)),0.,.9));
  col=mix(col,vec3(.22,.62,.94),.55*pow(1.-f,2.5)*(1.-e)*smoothstep(.4,-.5,nv.y));
  col=mix(col,vec3(.86,.97,1.),.6*pow(1.-f,2.5)*smoothstep(.0,.8,nv.y));
  // слой инея: белый, матовый, с искрами
  float shade=.80+.20*dot(nv,normalize(vec3(-.4,.75,.5)))+.10*(fr-.5);
  col=mix(col,vec3(.90,.965,1.)*shade,frost*.86);
  vec3 cell=floor(p*62.); vec3 sn=normalize(vec3(h3(cell),h3(cell+7.),h3(cell+19.))-.5);
  float spk=pow(max(dot(rot*sn,normalize(vec3(-.2,.5,.85))),0.),42.)*smoothstep(.5,.12,length(fract(p*62.)-.5));
  col+=vec3(.75,.9,1.)*spk*(.25+1.1*frost);
  float hs=max(dot(nv,normalize(vec3(-.40,.62,1.6))),0.);
  col+=vec3(.5)*smoothstep(.990,.998,hs)*rb;
  // лёд действительно просвечивает: середина граней полупрозрачна
  float solid=clamp(.70+.30*rb+.4*pw+.35*pow(1.-f,2.)+.5*e+.7*crack+edge*.18+frost*.6+fog*.8,0.,1.);
  al*=solid;
  outc=vec4(min(col,1.)*al,al);
}`;

/* Награды: цвет огня задаёт палитра C (от тени к свету), поэтому восемь наград рисует одна программа */
const RAMP = `vec3 ramp(float t){
  vec3 c=mix(C[0],C[1],smoothstep(0.,.30,t)); c=mix(c,C[2],smoothstep(.24,.62,t)); c=mix(c,C[3],smoothstep(.56,1.0,t));
  return mix(c,C[4],smoothstep(.98,1.7,t));
}`;
const swap = (s, l) => l.reduce((a, [x, y]) => { if (!a.includes(x)) throw new Error('шейдер: ' + x.slice(0, 40)); return a.replace(x, y); }, s);
export const FREE = swap(FLAME.replace(/vec3 ramp\(float t\)\{[\s\S]*?\n\}/, () => RAMP), [
  ['uniform float T,lit;', 'uniform float T,lit; uniform vec3 C[5];'],
  ['mix(vec3(.62,.02,.02),vec3(1.,.22,.05),exp(-md*26.))', 'mix(C[1]*.8,C[2],exp(-md*26.))'],
  ['mix(col,vec3(1.,.80,.22),.80', 'mix(col,mix(C[3],C[4],.25),.80'], ['mix(col,vec3(.62,.03,.01),.40', 'mix(col,C[0]*1.3,.40']]);
/* Огонёк, вмороженный в куб: луч, преломлённый льдом, встречает объёмное пламя */
export const FROZEN = swap(ICE.replace(/void main\(\)\{/, () => RAMP.replace('ramp(', 'hot(') + `
const float K=.65, FR=.170; const vec2 FB=vec2(.9,1.2);
float fl2(vec2 p){vec2 q=clamp(p,-FB+.02,FB-.02);return textureLod(sdf,q/FB*.5+.5,0.).r+length(p-q);}
float fmap(vec3 p){p=p/K;float d=fl2(p.xy);return (length(vec2(max(d+FR,0.),(abs(p.z)+.05*smoothstep(-.12,-.30,d))*.94))-FR)*K*.92;}
float flameIn(vec3 o,vec3 d,float mx,out vec3 col){
  col=vec3(0.); float b=dot(o,d),h=b*b-dot(o,o)+.56; if(h<0.)return 9.; float t=max(0.,-b-sqrt(h)); bool hit=false;
  for(int i=0;i<34;i++){float s=fmap(o+d*t);if(s<.0015){hit=true;break;}t+=s;if(t>mx)break;}
  if(!hit)return 9.;
  vec3 p=o+d*t; const vec2 e=vec2(.006,0.);
  vec3 n=normalize(vec3(fmap(p+e.xyy)-fmap(p-e.xyy),fmap(p+e.yxy)-fmap(p-e.yxy),fmap(p+e.yyx)-fmap(p-e.yyx)));
  vec2 q=p.xy/K; float dd=fl2(q), f=clamp(-dot(n,d),0.,1.), g=texture(glow,(q+d.xy*.10)/FB*.5+.5).r+.45*texture(glow,(q*.94+d.xy*.2)/FB*.5+.5).r;
  vec3 ns=rot*n; float rim=smoothstep(-.20,-.06,dd);
  float L=.30+.34*smoothstep(.2,1.,q.y)+.22*smoothstep(-.09,0.,dd)+.95*(1.-exp(-g*1.7))+.16*ns.y;
  L=mix(L,.22+.75*bands(reflect(rot*d,ns)),rim*.62);
  col=hot(L); col=mix(col,C[4],.55*env(reflect(rot*d,ns))); col=mix(col,C[3],.55*pow(1.-f,2.2));
  return t;
}
void main(){`), [
  ['uniform float cold;', 'uniform float cold; uniform vec3 C[5]; uniform sampler2D sdf, glow; float bands(vec3 d); vec3 tint=vec3(0.);'],
  ['uniform sampler2D pic; ', ''],
  ['vec3 ca,cb; float ta=disc(q,r,vec3(.225,.220,.17),.360,0.,ca), tb=disc(q,r,vec3(-.155,-.170,-.07),.444,1.,cb), th=min(ta,tb);', 'vec3 ca; float th=k<2?flameIn(q,r,bt,ca):9.;'],
  ['ph=ta<tb?ca:cb;', 'ph=ca;'], ['if(tb<ta&&r.z<0.){vec2 g=(q+r*bt).xy-vec2(.205,.195); ph*=1.-.60*smoothstep(.45,.33,length(g));}', ''],
  ['if(got)break;', '{vec3 c=q+r*clamp(-dot(q,r),0.,bt); tint+=w*C[2]*exp(-dot(c,c)*5.5);} if(got)break;'],
  ['vec3 icy=pow(ph,vec3(.86))*vec3(1.03,1.02,1.03)*1.16+vec3(.015,.035,.055);', 'col=mix(col,col*.45+tint*.75,.42); vec3 icy=ph*1.06+vec3(.01,.02,.03);'],
  ['.60*cold);', '.10*cold);'], ['clamp(over+rb*.30,0.,.85)', 'clamp(over*.75+rb*.30,0.,.80)']]).replace(/float disc\([\s\S]*?\n\}\n/, '');
