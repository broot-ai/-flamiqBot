/* Стеклянный значок года: шейдер из артефакта «Значок 2026», без изменений */
export const BADGE = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,blink;
uniform sampler2D geo, pic, dig;              // огонёк: объём и рисунок; dig: контур цифр
out vec4 outc;
const float CAM=6.0, FOV=0.208, TAU=6.2831853, NB=28.;
const vec2 BOX=vec2(.85,1.1), SZ=vec2(192.,248.);
const vec3 KC=vec3(.005,.062,.135), KS=vec3(.675,.675,.38);   // место и размер огонька
const float RX=.825, RY=-.735, RH=.196;                      // лента

float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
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
vec3 fireR(float t){
  vec3 c=mix(vec3(.55,.03,.0),vec3(.86,.10,.0),smoothstep(0.,.24,t));
  c=mix(c,vec3(1.,.30,.01),smoothstep(.20,.46,t));c=mix(c,vec3(1.,.55,.03),smoothstep(.44,.72,t));
  c=mix(c,vec3(1.,.84,.14),smoothstep(.70,1.02,t));return mix(c,vec3(1.,.99,.80),smoothstep(1.02,1.7,t));
}
float eye(vec2 p,vec2 c,vec2 r){vec2 q=(p-c)/r;return length(q);}

vec3 gr(vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,float t){
  vec3 k=mix(a,b,smoothstep(0.,.26,t));k=mix(k,c,smoothstep(.22,.52,t));k=mix(k,d,smoothstep(.48,.80,t));
  k=mix(k,e,smoothstep(.78,1.10,t));return mix(k,vec3(1.,1.,.97),smoothstep(1.10,1.7,t));}
vec3 gold(float t){return gr(vec3(.50,.20,.0),vec3(.82,.42,.02),vec3(1.,.66,.10),vec3(1.,.82,.30),vec3(1.,.94,.62),t);}
vec3 ruby(float t){return gr(vec3(.30,.0,.04),vec3(.60,.03,.08),vec3(.90,.13,.15),vec3(1.,.34,.29),vec3(1.,.66,.56),t);}
vec3 milk(float t){return gr(vec3(.70,.50,.55),vec3(.86,.76,.80),vec3(.95,.92,.95),vec3(1.,.99,1.),vec3(1.),t);}
vec3 viol(float t){return gr(vec3(.05,.01,.13),vec3(.16,.04,.30),vec3(.34,.10,.58),vec3(.56,.26,.86),vec3(.80,.60,1.),t);}

// --- детали значка ---
float lens(vec3 p){vec3 a=vec3(.850,.850,p.z>0.?.115:.50);float k0=length(p/a),k1=length(p/(a*a));return k0*(k0-1.)/max(k1,1e-3);}
float rim(vec3 p,float l,float a){
  float d=smax(l-(.968+.026*cos(NB*a)),.838-l,.03);
  d=smax(d,abs(p.z)-.080,.085);
  return min(d*.78,length(vec2(l-.848,abs(p.z)-.050))-.030);
}
float zc(float x){return .335-.27*x*x;}        // выгиб ленты вперёд
float band(vec3 p){vec3 q=vec3(abs(p.x)-RX,abs(p.y-RY)-RH,abs(p.z-zc(p.x))-.030);
  q.xy+=.035;float c=length(max(q.xy,0.))+min(max(q.x,q.y),0.)-.035;
  return smax(c,q.z,.040)*.86;}
// загиб и хвост: лента уходит назад, внутрь, и снова наружу
float tail(vec3 p){
  float x=abs(p.x); vec2 q=vec2(x,p.z),A=vec2(RX-.030,zc(RX)),B=vec2(.615,.118),C=vec2(1.05,-.02);
  vec2 v=B-A; float h=clamp(dot(q-A,v)/dot(v,v),0.,1.); float d1=length(q-A-v*h)-.026, y1=mix(RY,RY-.072,h);
  d1=smax(d1,abs(p.y-y1)-mix(RH,.165,h)+.006,.03);
  q.y+=.030*sin((x-.615)*9.5);
  v=C-B; h=clamp(dot(q-B,v)/dot(v,v),0.,1.); float d2=length(q-B-v*h)-.026, yy=abs(p.y-RY+.072);
  d2=smax(d2,yy-.163,.03); d2=smax(d2,x-(.955+.42*yy),.025);
  return min(d1,d2)*.80;
}
float digits(vec3 p){
  vec2 u=vec2(p.x,p.y-RY); const vec2 B=vec2(.51,.18); vec2 c=clamp(u,-B+.004,B-.004); float o=length(u-c);
  if(o>.12)return o;
  float d=texture(dig,c/B*.5+.5).r+o, z=abs(p.z-zc(p.x)-.045)-.045;
  vec2 q=vec2(d+.018,z+.018);return (length(max(q,0.))+min(max(q.x,q.y),0.)-.018)*.80;
}
vec3 bulbP(float i,float s){float a=(i+.5)*TAU/NB;return vec3(cos(a)*.918,sin(a)*.918,s*.112);}
float bulbId(float a){return floor(a/TAU*NB);}
float bulbs(vec3 p,float a){float s=p.z<0.?-1.:1.;return length((p-bulbP(bulbId(a),s))*vec3(1.,1.,.92))-.0315;}
float wire(vec3 p,float l,float a){return (length(vec2(l-.918-.020*sin(NB*.5*a),abs(p.z)-.090))-.0075)*.8;}
float map(vec3 p){
  float l=length(p.xy),a=atan(p.y,p.x);
  float d=min(lens(p)*.9,rim(p,l,a)); d=min(d,min(bulbs(p,a),wire(p,l,a)));
  if(p.y<-.35)d=min(d,min(min(band(p),tail(p)),digits(p)));
  else d=min(d,max(.02,p.y+.52));
  return d;
}
vec3 nrmB(vec3 p){vec2 e=vec2(.0028,-.0028);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
// что видно сквозь ленту: линза, ободок или пустота (w — непрозрачность)
vec4 behind(vec3 p,vec3 d){float u=(.05-p.z)/min(d.z,-.15);vec2 q=(p+d*u).xy;float l=length(q),a=atan(q.y,q.x);
  vec3 c=viol(.24+.30*smoothstep(.5,.84,l));c=mix(c,gold(.62+.25*sin(l*60.)),smoothstep(.83,.85,l));
  return vec4(c,1.-smoothstep(.88,1.12,l));}
vec3 hueB(float i){i=mod(i,4.);return i<.5?vec3(1.,.13,.16):i<1.5?vec3(.16,1.,.34):i<2.5?vec3(.20,.55,1.):vec3(1.,.42,.95);}
// мигание: то бегут через одну, то вспыхивают все
float lit(float i){
  float c=mod(T,TAU*2.)/TAU, a=.5+.5*sin(T*4.+mod(i,2.)*3.14159), b=.5+.5*sin(T*6.-i*TAU/4.);
  float v=mix(smoothstep(.35,.65,a),smoothstep(.45,.75,b),smoothstep(.95,1.05,c)*smoothstep(2.,1.92,c));
  return .10+.90*v;
}
vec3 glowB(vec3 p,float a){vec3 c=vec3(0.);float id=bulbId(a),s=p.z<0.?-1.:1.;
  for(float k=-1.;k<=1.;k++){float i=mod(id+k+NB,NB);vec3 v=p-bulbP(i,s);c+=hueB(i)*lit(i)*exp(-dot(v,v)*150.);}return c;}

float hs2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs2(i),hs2(i+vec2(1,0)),f.x),mix(hs2(i+vec2(0,1)),hs2(i+vec2(1,1)),f.x),f.y);}
// глубина внутри линзы: слои звёзд, туманность и уходящие кольца света
vec3 space(vec3 p,vec3 r,float px){
  vec3 c=vec3(0.); float w=1.;
  for(int k=0;k<6;k++){
    float s=.03+.105*float(k); vec3 q=p+r*s; vec3 e=q/vec3(.85,.85,q.z>0.?.115:.50); float in_=smoothstep(1.,.93,length(e));
    vec2 g=q.xy*(5.6+float(k)*1.5)+float(k)*17.3,i=floor(g),f=fract(g)-.5; float h=hs2(i);
    vec2 o=(vec2(hs2(i+3.1),hs2(i+7.7))-.5)*.62; float R=.035+.075*hs2(i+11.), d=length(f-o);
    float st=smoothstep(R,R*.35,d)+.35*exp(-d*d*60.)*step(.86,h);
    c+=w*in_*step(.60,h)*st*mix(vec3(.72,.62,1.),vec3(1.),hs2(i+5.))*(.55+.45*sin(T*(1.+floor(h*3.))+h*40.))*.95;
    float l=length(q.xy)/.85; c+=w*in_*vec3(.46,.13,.78)*exp(-pow((l-(.93-.125*float(k)))*24.,2.))*.30;
    float n=ns(q.xy*3.2+float(k)*2.3+vec2(T*.0,.0))*ns(q.xy*7.+float(k)*5.1); c+=w*in_*mix(vec3(.62,.12,.80),vec3(.24,.20,.90),float(k)/5.)*n*n*.60;
    w*=.86;
  }
  return c;
}

float marchK(vec3 o,vec3 d,float px,out float cov){     // огонёк; t общий с миром
  cov=0.; float sc=length(d); vec3 a=(vec3(-.84,-1.08,-.70)-o)/d,b=(vec3(.84,1.08,.70)-o)/d,m0=min(a,b),m1=max(a,b);
  float t=max(max(m0.x,m0.y),m0.z),te=min(min(m1.x,m1.y),m1.z); if(t>te)return 1e3;
  float md=1e3,tm=t,tp=t; bool hit=false;
  for(int i=0;i<72;i++){vec3 p=o+d*t,g=G(p.xy);float H=sqrt(max(side(g,p.z),0.)),q=abs(p.z)-H;
    if(g.b<0.&&q<0.){hit=true;break;}
    float e=max(max(g.b,0.),q*.45),cd=length(vec2(max(g.b,0.),max(q,0.)*.6));if(cd<md){md=cd;tm=t;}
    tp=t;t+=max(e,.007)/sc;if(t>te)break;}
  if(!hit){cov=1.-clamp(md*KS.x/px,0.,1.);return cov>0.?tm:1e3;}
  for(int k=0;k<7;k++){float c=(tp+t)*.5;vec3 p=o+d*c;if(ins(p)<0.&&G(p.xy).b<0.)t=c;else tp=c;}
  cov=1.;return t;
}
vec3 shadeK(vec3 p,vec3 rdv,vec3 rdl,mat3 rot_,float lod){
  vec3 n=nrm(p),nw=normalize(n/KS),nv=rot*nw,pv=rot*(p*KS); vec3 rd=rdl;
  if(dot(nv,rdv)>-.03)nv=normalize(nv-rdv*(dot(nv,rdv)+.03));
  float f=clamp(-dot(nv,rdv),0.,1.);
  // луч внутри стекла до задней стенки
  vec3 r=normalize(refract(rd,n,1./1.42)),q=p+r*.03; float len=.03;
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
  vec3 sd_=mix(art(p.xy*.93,1.,lod+3.),fireR(.30+.62*sw),.55);
  body=mix(sd_,body,flat_);
  float lum=dot(c1,vec3(.2,.6,.2));
  body+=vec3(1.,.55,.10)*smoothstep(.55,.85,lum)*(.10+.06*sin(T*2.+p.y*5.));
  body=mix(body,body*body*vec3(1.02,.95,.8),.35); body*=.97+.16*ev+.12*(thru-.5);
  body+=vec3(.30,.13,.02)*smoothstep(.1,.9,dot(nv,normalize(vec3(.40,-.62,.5))));
  vec3 col=body;
  // стеклянная кромка
  float ring=.26+.62*pow(clamp(thru,0.,1.),1.4)+.30*ev;
  col=mix(col,fireR(ring),.78*smoothstep(.66,.16,f));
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
  // отражения окон
  vec3 rf=reflect(rdv,nv);
  float e=env(normalize(rf+pv*vec3(.16,.12,0.)));
  float fr=.50+.45*pow(1.-f,3.);
  col=mix(col,vec3(1.,.98,.92),clamp(e*fr*mix(1.,.55,feat),0.,.92));
  float hs=max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.);
  col+=vec3(.7,.65,.5)*smoothstep(.993,.9993,hs)*(1.-feat);

  return col;
}

void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+2.05;
  if(h<0.){outc=vec4(0.);return;}
  h=sqrt(h); float t=-bq-h, te=-bq+h, md=1e3, tm=t; bool hit=false;
  if(abs(rd.z)>.001){float a=(-.56-ro.z)/rd.z,b=(.50-ro.z)/rd.z;t=max(t,min(a,b));te=min(te,max(a,b));}
  tm=t;
  vec3 bob=vec3(0.,.012*sin(T),0.);
  vec3 ko=(ro-KC-bob)/KS,kd=rd/KS; float kc,kt=marchK(ko,kd,px,kc);
  if(t<te)for(int i=0;i<84;i++){
    float d=map(ro+rd*t); if(d<md){md=d;tm=t;}
    if(d<.0009){hit=true;break;}
    t+=d; if(t>te||(kc>=1.&&t>kt))break;
  }
  float al=1.; if(!hit){al=1.-clamp(md/px,0.,1.);t=tm;}
  if(kc>=1.&&kt<t)al=0.;
  vec3 col=vec3(0.);
  if(al>0.){
    vec3 p=ro+rd*t,n=nrmB(p),nv=rot*n,pv=rot*p;
    if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
    float f=clamp(-dot(n,rd),0.,1.),l=length(p.xy),a=atan(p.y,p.x);
    float dl=lens(p)*.9,dr=rim(p,l,a),db=bulbs(p,a),dw=wire(p,l,a),dn=1e3,dt=1e3,dg=1e3;
    if(p.y<-.35){dn=band(p);dt=tail(p);dg=digits(p);}
    float mn=min(min(min(dl,dr),min(db,dw)),min(min(dn,dt),dg));
    vec3 r=refract(rd,n,1./1.42); float thru=bands(rot*refract(rd,normalize(n+.35*vec3(p.xy,0.)),1./1.6)*1.15+pv*.8);
    float ao=clamp(map(p+n*.09)/.074,0.,1.);
    float key=max(dot(nv,normalize(vec3(-.4,.75,.55))),0.),bot=smoothstep(.05,.85,dot(nv,normalize(vec3(.35,-.62,.55))));
    float e=env(normalize(reflect(rdv,nv)+pv*vec3(.22,.18,0.))), fr=.44+.50*pow(1.-f,3.);
    float L=.26+.24*(thru-.4)+.18*key+.24*bot+.10*f-.16*(1.-ao);
    vec3 gl=glowB(p,a); float glass=0.;
    vec3 kl=(p-KC-bob)/KS; float ks=G(kl.xy).b*KS.x, front=smoothstep(-.02,.06,p.z);
    if(mn==dl){
      // фиолетовая линза
      float d0=.10+.20*pow(1.-f,1.6)+.20*smoothstep(.45,1.,l/.85)+.10*bot;
      col=viol(d0)+space(p,r,px);
      float sh=G(((p-KC-bob)/KS).xy+vec2(-.03,.07)).b*KS.x;
      col*=1.-.42*exp(-max(sh,0.)*9.)*front;
      col+=vec3(1.,.36,.08)*exp(-max(ks,0.)*7.)*.26*front;             // тёплый свет огонька
      col=mix(col,vec3(.62,.42,1.),.55*pow(1.-f,2.5));
      col+=gl*.55*smoothstep(.70,.85,l);
      fr*=.80;
    }else if(mn==dr){
      float lip=smoothstep(.885,.865,l); L+=.02-.18*lip+.30*(thru-.5)+.16*pow(clamp(thru,0.,1.),2.); fr*=1.15;
      col=gold(L); col=mix(col,vec3(1.,.90,.46),.55*smoothstep(.45,.08,f)*(.3+.7*thru));
      col=mix(col,vec3(.72,.32,.0),.40*exp(-pow((f-.46)*8.,2.))*(1.-e));
      col=mix(col,col*.55+gl*1.25,clamp(max(gl.r,max(gl.g,gl.b))*.85,0.,.85))+gl*.22;
    }else if(mn==db){
      float i=bulbId(a),b=lit(i); vec3 h1=hueB(i);
      col=mix(h1*h1*.30+.04,h1*1.05,smoothstep(.05,.7,b)*.8+.2*bot); 
      col=mix(col,vec3(1.),smoothstep(.45,1.,f)*b*.80); col+=h1*b*.30; col=mix(col,h1*.8+.2,.5*pow(1.-f,2.)); fr*=.8;
    }else if(mn==dw){ col=mix(vec3(.02,.16,.07),vec3(.12,.48,.22),key+.4*bot)+gl*.5; }
    else if(mn==dg){
      float z=p.z-zc(p.x), fc=smoothstep(.70,.93,f);
      col=mix(vec3(.90,.70,.74),vec3(1.),fc); col*=.90+.16*smoothstep(-.12,.13,p.y-RY)+.10*(thru-.5);
      col=mix(col,vec3(.86,.20,.24),.62*smoothstep(.062,.030,z)); col=mix(col,vec3(1.),.6*key*(1.-fc));
      col=min(col,vec3(.97,.955,.97)); fr*=.9;
    }else{
      bool bk=mn==dt; float hx=abs(p.x);
      if(bk)L-=.20+.16*smoothstep(.80,.62,hx)*step(p.z,.24);
      else{
        L+=.06-.10*smoothstep(.55,.82,hx);                              // темнее к загибу
        float dd=texture(dig,clamp(vec2(p.x+.012,p.y-RY+.016)/vec2(.51,.18),-.98,.98)*.5+.5).r;
        L-=.20*smoothstep(.030,-.004,dd)*smoothstep(.54,.48,hx);        // тень от цифр
      }
      col=ruby(L); col=mix(col,vec3(1.,.50,.42),.60*smoothstep(.45,.08,f)*(.3+.7*thru));
      col=mix(col,vec3(.42,.0,.05),.40*exp(-pow((f-.46)*8.,2.))*(1.-e));
      vec4 bg=behind(p,normalize(rd-n*.18)); float see=(bk?.28:.38)*smoothstep(.25,.95,f)*step(rd.z,0.);
      vec3 tint=bg.rgb*vec3(1.05,.30,.30)+vec3(.20,.0,.02);
      col=mix(col,tint,see*bg.a); glass=see*(1.-bg.a)*.42;
      col+=vec3(1.,.40,.30)*.10*pow(clamp(thru,0.,1.),2.);
      float ey=RH-abs(p.y-RY+(bk?.072:0.))-(bk?.033:0.); col+=vec3(1.,.55,.45)*.38*exp(-pow((ey-.030)*70.,2.));   // светлая фаска
      if(!bk)col+=vec3(1.,.40,.10)*.16*smoothstep(-.60,-.53,p.y)*smoothstep(.5,.2,hx);
      fr*=1.25;
    }
    col=mix(col,vec3(1.,.99,.97),clamp(e*fr*mix(.35,1.,ao),0.,.90));
    float hl=max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.);
    col+=vec3(.6)*smoothstep(.992,.9992,hl)*ao;
    col=clamp(col,0.,1.); al*=1.-glass*(1.-e*fr);
  }
  vec4 o=vec4(col*al,al);
  if(kc>0.&&kt<t+(al>0.&&hit?0.:9.)){
    vec3 p=ko+kd*kt; vec3 c=shadeK(p,rdv,normalize(kd),rot,log2(max(592.*px/KS.x,1.))-.35);
    o=mix(o,vec4(clamp(c,0.,1.),1.),kc);
  }
  outc=o;
}`;
