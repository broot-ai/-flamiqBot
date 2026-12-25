/* Шейдер из артефакта «Стеклянная ёлка» */
export const TREE = `#version 300 es
precision highp float;
uniform vec2 res; uniform mat3 rot; uniform float T;
uniform vec4 ball[14]; uniform vec4 lamp[30];  // xyz и номер цвета
out vec4 outc;
const float CAM=6.0, FOV=0.198, BR=.088;

float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
// ярус: колокол из округлых лепестков. b — низ, h — высота, R — радиус, n — лепестки
float tier(float l,float y,float a,float b,float h,float R,float n){
  float c=abs(cos(a*n*.5)),pe=mix(.72,sqrt(c*c+.012),smoothstep(.02,.24,l));
  float k=clamp((b+h-y)/h,0.,1.2);
  l/=1.+(pe-.72)*.34*k; y+=.085*(pe-.5)*k*k;
  float bow=.10*R*sin(3.14159*clamp(k,0.,1.));       // пухлый, чуть выгнутый бок
  vec2 nn=normalize(vec2(h,R));
  float side=dot(vec2(l-bow*.35,y)-vec2(0.,b+h),nn);
  return smax(side,(b-y)-.10*smoothstep(R,0.,l)*0.,.115);
}
float green(vec3 p){
  float l=length(p.xz),a=atan(p.z,p.x),y=p.y;
  float d=tier(l,y,a,.27,.53,.37,7.);
  d=smin(d,tier(l,y,a+.35,-.03,.60,.525,9.),.035);
  d=smin(d,tier(l,y,a+.1,-.35,.68,.675,11.),.035);
  return smin(d,tier(l,y,a+.5,-.70,.76,.82,13.),.035);
}
float star(vec3 p){
  p.y-=.865; vec2 q=vec2(abs(p.x),p.y);
  const vec2 k1=vec2(.809017,-.587785),k2=vec2(-.809017,-.587785);
  q-=2.*max(dot(k1,q),0.)*k1; q-=2.*max(dot(k2,q),0.)*k2; q.x=abs(q.x); q.y-=.150;
  vec2 ba=.47*vec2(.587785,.809017)-vec2(0.,1.); float h=clamp(dot(q,ba)/dot(ba,ba),0.,.150);
  float d=length(q-ba*h)*sign(q.y*ba.x-q.x*ba.y)-.022;
  return length(vec2(max(d+.082,0.),p.z*.98))-.082;
}
float trunk(vec3 p){vec2 q=vec2(length(p.xz)-.105,abs(p.y+.80)-.155);return length(max(q,0.))+min(max(q.x,q.y),0.)-.030;}
float map(vec3 p){return min(green(p)*.80,min(star(p)*.95,trunk(p)));}
vec3 nrm(vec3 p){vec2 e=vec2(.0035,-.0035);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}

float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(-.62,.62,.50),vec3(.7,.7,0.),vec2(.50,.20),.06)
    +.80*win(d,vec3(.85,.35,.40),vec3(-.2,1.,0.),vec2(.55,.10),.05)
    +.50*win(d,vec3(-.85,-.20,.45),vec3(.15,1.,0.),vec2(.42,.07),.05)
    +.50*win(d,vec3(.20,-.85,.40),vec3(1.,.25,0.),vec2(.45,.09),.08);
}
float bands(vec3 d){
  float a=sin(d.x*5.4+d.y*4.1+1.4*sin(d.y*4.6+d.z*2.)),b=sin(d.y*8.3-d.x*4.1+d.z*3.+a);
  return .5+.32*a+.20*b;
}
vec3 gr(vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,float t){
  vec3 k=mix(a,b,smoothstep(0.,.26,t));k=mix(k,c,smoothstep(.22,.52,t));k=mix(k,d,smoothstep(.48,.80,t));
  k=mix(k,e,smoothstep(.78,1.10,t));return mix(k,vec3(1.,1.,.96),smoothstep(1.10,1.7,t));
}
vec3 leafy(float t){return gr(vec3(.0,.14,.08),vec3(.0,.33,.14),vec3(.02,.62,.20),vec3(.28,.88,.30),vec3(.72,1.,.48),t);}
vec3 golden(float t){return gr(vec3(.55,.20,.0),vec3(.86,.42,.0),vec3(1.,.66,.04),vec3(1.,.84,.22),vec3(1.,.95,.58),t);}
vec3 amber(float t){return gr(vec3(.18,.05,.01),vec3(.36,.12,.02),vec3(.62,.27,.05),vec3(.86,.48,.14),vec3(1.,.76,.36),t);}
vec3 hue(float i){return i<.5?vec3(1.,.74,.06):i<1.5?vec3(.96,.05,.20):i<2.5?vec3(.10,.55,1.):vec3(.72,.20,.98);}
vec3 pal(float i){i=mod(i,5.);return i<1.?vec3(.55,1.,.30):i<2.?vec3(1.,.56,.10):i<3.?vec3(.15,.86,1.):i<4.?vec3(.90,.32,1.):vec3(1.,.88,.20);}

// огоньки внутри стекла: свечение вдоль преломлённого луча
vec3 lights(vec3 o,vec3 d,float len,float soft){
  vec3 c=vec3(0.); float s=T*1.2732395, st=floor(s), f=smoothstep(.0,.3,fract(s));  // 8 шагов за цикл
  for(int i=0;i<30;i++){
    vec3 v=lamp[i].xyz-o; float u=clamp(dot(v,d),0.,len); vec3 e=v-d*u; float q=dot(e,e);
    if(q>.045)continue;
    float k=lamp[i].w; vec3 h=mix(pal(k-st+1000.),pal(k-st+999.),f);
    float pu=.72+.42*pow(.5+.5*sin(T*3.-k*1.3),2.);
    c+=(h*(exp(-q*260.)*.95+exp(-q*2600.)*1.1)+vec3(1.)*exp(-q*5200.)*1.1)*pu*soft;
  }
  return c;
}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
  vec3 rdv=normalize(vec3(uv*FOV,-1.));
  mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv;
  float px=2.*FOV*CAM/res.y;
  float bq=dot(ro,rd), h=bq*bq-dot(ro,ro)+1.46;
  if(h<0.){outc=vec4(0.);return;}
  h=sqrt(h); float t=-bq-h, te=-bq+h, md=1e3, tm=t; bool hit=false;
  // шары: точное пересечение
  float bt=9e3,cov=0.; vec4 bb=vec4(0.);
  for(int i=0;i<14;i++){vec3 c=ball[i].xyz-ro; float m=dot(c,rd),e=sqrt(max(dot(c,c)-m*m,0.)),a=clamp((BR-e)/px+.5,0.,1.);
    if(a>0.){float q=m-sqrt(max(BR*BR-e*e,0.));if(q<bt){bt=q;cov=a;bb=ball[i];}}}
  for(int i=0;i<76;i++){
    float d=map(ro+rd*t);
    if(d<md){md=d;tm=t;}
    if(d<.0009){hit=true;break;}
    t+=d; if(t>te)break;
  }
  float al=1.; vec3 col=vec3(0.);
  if(!hit){al=1.-clamp(md/px,0.,1.);t=tm;}
  if(al>0.&&!(bt<t&&cov>=1.)){
    vec3 p=ro+rd*t,n=nrm(p),nv=rot*n,pv=rot*p;
    if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
    float f=clamp(-dot(n,rd),0.,1.);
    float dg=green(p)*.8,ds=star(p)*.95,dt=trunk(p); int id=ds<min(dg,dt)?1:dt<dg?2:0;
    // путь внутри стекла до выхода
    vec3 r=refract(rd,n,1./1.42),q=p+r*.03; float len=.03; const float ST=.062;
    float in1=0.;
    for(int i=0;i<18;i++){float d=map(q);if(d>0.){q+=r*d*-.5;break;}in1+=max(0.,.05-abs(d+.055));float w=max(ST*.6,-d*.9);q+=r*w;len+=w;}
    vec3 m=nrm(q),o=refract(r,-m,1.42);if(dot(o,o)<.5)o=reflect(r,-m);
    float thru=bands(rot*o), ev=env(normalize(rot*o));
    float ao=clamp(map(p+n*.11)/.088,0.,1.);
    float L=.20+.22*pow(clamp(thru,0.,1.),1.5)+.26*ev+.13*smoothstep(.2,.95,f)+in1*.55;
    // свет собирается в нижней кромке лепестков, под верхним ярусом темнее
    L+=.26*smoothstep(.05,.8,dot(nv,normalize(vec3(.35,-.60,.55))));
    L+=.10*nv.y-.20*(1.-ao);
    vec3 rf=reflect(rdv,nv);
    float e=env(normalize(rf+pv*vec3(.20,.16,0.)));
    vec3 lt=vec3(0.);
    if(id==0){
      L-=.10*smoothstep(.3,1.4,len);
      col=leafy(L); lt=lights(p,r,len+.05,1.);
      col=col*(1.-.35*clamp(max(lt.r,max(lt.g,lt.b)),0.,1.))+lt;
      col=mix(col,vec3(.55,1.,.42),.75*smoothstep(.42,.08,f)*(.30+.70*thru));
      col=mix(col,vec3(.0,.24,.11),.45*exp(-pow((f-.46)*8.,2.))*(1.-e));
    }else if(id==1){
      L+=.10+.16*sign(sin(atan(p.y-.865,p.x)*5.-1.57+3.14159*.5))*smoothstep(.0,.03,length(p.xy-vec2(0.,.865)));
      col=golden(L); col=mix(col,vec3(1.,.93,.45),.7*smoothstep(.45,.08,f));
      col=mix(col,vec3(.80,.36,.0),.40*exp(-pow((f-.46)*8.,2.))*(1.-e));
    }else{
      col=amber(L); col=mix(col,vec3(1.,.70,.28),.65*smoothstep(.42,.08,f)*(.3+.7*thru));
    }
    float fr=.42+.50*pow(1.-f,3.);
    col=mix(col,vec3(.97,1.,.97),clamp(e*fr*mix(.35,1.,ao),0.,.92));
    float hs=max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.);
    col+=vec3(.75)*smoothstep(.991,.999,hs)*ao;
    // мягкая тень от шаров
    for(int i=0;i<14;i++){vec3 c=p-ball[i].xyz;c.y+=.03;col*=1.-.42*smoothstep(BR*1.7,BR*.8,length(c));}
    if(id==0)col+=lt*.25;
  }
  vec4 o4=vec4(clamp(col,0.,1.)*al,al);
  if(cov>0.&&bt<t+(hit?0.:9.)){
    // стеклянный шар: преломляет, светлый полумесяц напротив лампы
    vec3 p=ro+rd*bt,n=normalize(p-bb.xyz),nv=rot*n,pv=rot*p; float f=clamp(-dot(nv,rdv),0.,1.);
    vec3 r=refract(rdv,nv,1./1.45),x=nv+r*(-2.*dot(nv,r)),o=refract(r,-x,1.45); vec3 h1=hue(bb.w);
    float th=bands(o*1.3+bb.w), L=.50+.38*smoothstep(-.1,.85,dot(nv,normalize(vec3(.45,-.65,.45))))+.30*(th-.5)-.12*smoothstep(.75,1.,f)+.30*env(o);
    vec3 c=mix(h1*h1*.42,h1,smoothstep(.10,.62,L)); c=mix(c,mix(h1,vec3(1.),.62),smoothstep(.62,1.15,L));
    c=mix(c,mix(h1,vec3(1.),.45),.75*smoothstep(.50,.12,f)*(.35+.65*th));
    c=mix(c,h1*h1*.30,.45*exp(-pow((f-.42)*8.,2.)));
    c=mix(c,vec3(1.),clamp(env(normalize(reflect(rdv,nv)+pv*.10))*(.62+.35*pow(1.-f,3.)),0.,.95));
    // золотой колпачок
    float cp=length((p-bb.xyz-vec3(0.,BR*.93,0.))*vec3(1.,1.3,1.));
    c=mix(c,golden(.45+.5*nv.x*-1.+.3*env(reflect(rdv,nv))),smoothstep(BR*.42,BR*.36,cp));
    o4=mix(o4,vec4(clamp(c,0.,1.),1.),cov);
  }
  outc=o4;
}`;
