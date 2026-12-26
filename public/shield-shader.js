/* Серийчик в очках на стеклянном щите. Стекло и огонёк те же, что в значке 2026 */
export const SHIELD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,blink;
uniform float FOV;
uniform sampler2D geo, pic;
out vec4 outc;
const float CAM=6.0, TAU=6.2831853;
const vec2 BOX=vec2(.85,1.1), SZ=vec2(192.,248.);
const vec3 KC=vec3(.025,-.10,.17), KS=vec3(.70);   // место и размер огонька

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


// --- щит: форма, толстая рамка, вставка, галочка на обороте ---
const float SZ0=-.27;
float sh2(vec2 p){p.x=abs(p.x);
  float s=p.y<.08?length(vec2(p.x+.5525,p.y-.08))-1.4425:p.x-.89;       // бока и острый низ
  float u=max(1.-p.x/.89,0.),t=(p.y-.80-.32*pow(u,1.55))*.88;            // плечи и вершина
  return smax(s,t,.035);}
float seg(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.))-r;}
vec3 shp(vec3 w){                              // x рамка, y вставка, z галочка
  vec3 p=w-vec3(0.,0.,SZ0);float d=sh2(p.xy);
  vec2 a=abs(vec2(d+.066,p.z))-vec2(.040,.060);float rim=length(max(a,0.))+min(max(a.x,a.y),0.)-.026;
  float h=.034+.055*smoothstep(0.,.75,-d-.08);                           // вставка чуть выпуклая
  float pan=smax(d+.075,abs(p.z)-h,.02)*.93;
  vec3 k=p-vec3(0.,.0,-.115);float ck=min(seg(k,vec3(.36,-.02,0.),vec3(.10,-.32,0.),.075),seg(k,vec3(.10,-.32,0.),vec3(-.40,.32,0.),.075));
  return vec3(rim,pan,ck);}
float mapS(vec3 w){vec3 v=shp(w);return min(v.x,min(v.y,v.z));}
vec3 nrmS(vec3 p){vec2 e=vec2(1.,-1.)*max(.0028,FOV*9./res.y);return normalize(e.xyy*mapS(p+e.xyy)+e.yyx*mapS(p+e.yyx)+e.yxy*mapS(p+e.yxy)+e.xxx*mapS(p+e.xxx));}

// --- очки, в координатах огонька ---
vec3 gl(vec3 p){p-=vec3(-.045,-.255,0.);float c=.9976,s=-.0700;p.xy=mat2(c,-s,s,c)*p.xy;p.z-=.735-.40*p.x*p.x;return p;}
float len2(vec2 p){                            // линза: ровный верх, круглый низ
  p-=vec2(.300,.0);float b=length(p*vec2(.98,.90)-vec2(0.,.055))-.262;return smax(b,p.y-.135+.04*p.x,.07);}
vec2 gls(vec3 w){                              // x оправа, y линза
  vec3 p=gl(w),q=vec3(abs(p.x),p.yz);float d=len2(q.xy);
  float fr=length(vec2(d,q.z))-.027;
  fr=smin(fr,seg(q,vec3(0.,.108,.0),vec3(.040,.108,.0),.025),.02);
  fr=min(fr,seg(q,vec3(.535,.105,.0),vec3(.64,.115,-.03),.029));
  fr=min(fr,seg(q,vec3(.64,.115,-.03),vec3(.745,.10,-.62),.026));
  return vec2(fr,smax(d,abs(q.z)-.012,.01));}
float mapG(vec3 p){vec2 v=gls(p);return min(v.x,v.y)*.90;}
vec3 nrmG(vec3 p){vec2 e=vec2(1.,-1.)*max(.0030,FOV*9./res.y);return normalize(e.xyy*mapG(p+e.xyy)+e.yyx*mapG(p+e.yyx)+e.yxy*mapG(p+e.yxy)+e.xxx*mapG(p+e.xxx));}

vec3 emer(float t){return gr(vec3(.0,.13,.06),vec3(.02,.34,.15),vec3(.10,.62,.30),vec3(.36,.88,.52),vec3(.76,1.,.82),t);}
vec3 mint(float t){return gr(vec3(.04,.36,.17),vec3(.14,.62,.33),vec3(.34,.85,.52),vec3(.62,.97,.74),vec3(.90,1.,.94),t);}
vec3 pink(float t){return gr(vec3(.38,.0,.17),vec3(.70,.05,.34),vec3(.97,.22,.56),vec3(1.,.50,.74),vec3(1.,.82,.92),t);}
void over(inout vec4 a,vec4 b){a=b+a*(1.-b.a);}  // b поверх a

void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y; uv.y-=.022*sin(T);
  vec3 rdv=normalize(vec3(uv*FOV,-1.)); mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv; float px=2.*FOV*CAM/res.y;
  vec3 bob=vec3(0.,.012*sin(T*1.3+1.),0.),kc0=KC+bob;
  vec3 ko=(ro-kc0)/KS,kd=rd/KS,kn=normalize(rd); float kc,kt=marchK(ko,kd,px,kc);

  // щит
  vec3 A=(vec3(-.93,-1.30,SZ0-.21)-ro)/rd,C=(vec3(.93,1.16,SZ0+.10)-ro)/rd,mi=min(A,C),ma=max(A,C);
  float t=max(max(mi.x,mi.y),mi.z),te=min(min(ma.x,ma.y),ma.z),md=1e3,tm=t,as=0.;bool hit=false;
  if(t<te){for(int i=0;i<56;i++){float d=mapS(ro+rd*t);if(d<md){md=d;tm=t;}if(d<.0010){hit=true;break;}t+=d;if(t>te)break;}
    if(hit)as=1.;else{as=1.-clamp(md/px,0.,1.);t=tm;}}
  // очки
  float gt=1e3,ag=0.;{vec3 a=(vec3(-.88,-.62,-.02)-ko)/kd,c=(vec3(.78,-.02,.80)-ko)/kd,m0=min(a,c),m1=max(a,c);
    float q=max(max(m0.x,m0.y),m0.z),qe=min(min(m1.x,m1.y),m1.z),ml=1e3,tq=q,sc=length(kd);bool h=false;
    if(q<qe){for(int i=0;i<56;i++){float d=mapG(ko+kd*q);if(d<ml){ml=d;tq=q;}if(d<.0012){h=true;break;}q+=d/sc;if(q>qe)break;}
      if(h){ag=1.;gt=q;}else{ag=1.-clamp(ml*KS.x/px,0.,1.);gt=tq;}}}

  vec4 LK=vec4(0.),LS=vec4(0.),LG=vec4(0.);
  if(kc>0.){vec3 p=ko+kd*kt,c=shadeK(p,rdv,kn,rot,log2(max(592.*px/KS.x,1.))-.35);
    if(p.z>-.1){float s=gls(p+vec3(-.02,.045,.05)).x;c*=1.-.42*exp(-max(s,0.)*15.);}      // тень от очков
    float bk=smoothstep(-.05,-.5,p.z);c=mix(c,c*vec3(.55,.95,.55),.35*bk);
    LK=vec4(clamp(c,0.,1.),1.)*kc;}
  if(as>0.){
    vec3 p=ro+rd*t,n=nrmS(p),nv=rot*n,pv=rot*p;if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
    vec3 v=shp(p);float mn=min(v.x,min(v.y,v.z)),d2=sh2(p.xy),fz=sign(p.z-SZ0);
    float f=clamp(-dot(n,rd),0.,1.);vec3 r=refract(rd,n,1./1.45);
    float thru=bands(rot*refract(rd,normalize(n+.22*vec3(p.xy,0.)),1./1.5)*1.1+pv*.9);
    float key=max(dot(nv,normalize(vec3(-.45,.75,.55))),0.),bot=smoothstep(.05,.85,dot(nv,normalize(vec3(.35,-.62,.55))));
    float e=env(normalize(reflect(rdv,nv)+pv*vec3(.26,.22,0.))),fr=.42+.52*pow(1.-f,3.);
    float ao=clamp(mapS(p+n*.09)/.075,0.,1.);
    vec3 col;float a=1.;
    // свет и тень от огонька на стекле
    vec2 kp=(p.xy-kc0.xy)/KS.xy;float kg=G(kp).b,near=p.z>SZ0?1.:.0;
    float glow=exp(-max(kg,0.)*3.6)*near,shad=exp(-max(G(kp+vec2(-.06,.10)).b,0.)*9.)*near;
    if(mn==v.x){                                                         // рамка
      float wv=bands(vec3(p.xy*1.5,p.z*2.)+rot*r*1.3);float L=.30+.34*(thru-.45)+.30*(wv-.5)+.26*key+.14*bot-.16*(1.-ao)+.10*p.y;
      col=mint(L);col=mix(col,vec3(.93,1.,.95),.60*smoothstep(.50,.06,f)*(.25+.75*thru));
      col=mix(col,vec3(.05,.42,.20),.42*exp(-pow((f-.50)*7.,2.))*(1.-e));
      col+=vec3(.25,.9,.45)*.12*pow(clamp(thru,0.,1.),2.);a=.96;
    }else if(mn==v.z){                                                   // галочка
      float L=.62+.28*(thru-.4)+.30*key;col=mix(vec3(.55,.90,.68),vec3(1.),clamp(L,0.,1.));
      col=mix(col,vec3(1.),.6*smoothstep(.45,.08,f));col*=mix(vec3(.55,.85,.65),vec3(1.),ao);
    }else{                                                               // вставка
      vec3 q=p+r*.16;float vein=bands(vec3(q.xy*vec2(.8,1.1),.4)+rot*r*1.1);
      float L=.33+.13*p.y+.24*(vein-.5)+.16*(thru-.45)+.12*key;
      float sl=smoothstep(.012,-.012,p.x*.96-p.y*.30-.10*fz);L+=.10*sl;  // косой блик, как на картинке
      col=emer(L);
      float inn=smoothstep(-.30,-.10,d2);col=mix(col,emer(L+.22),.55*inn);          // край светлее, видно толщину
      col=mix(col,vec3(.70,1.,.80),.5*smoothstep(.40,.06,f)*(.3+.7*thru));
      col*=1.-.42*shad;col*=mix(.62,1.,ao);col=mix(col,vec3(.62,.80,.16),.34*glow);col+=vec3(.55,1.,.70)*.20*smoothstep(.62,.95,vein);
      a=.93-.10*vein;
      if(fz<0.&&kc>0.&&kt>t){col=mix(col,LK.rgb/max(kc,.01)*vec3(.40,1.,.50),.42*kc*smoothstep(.2,.9,f));a=.97;}  // сзади сквозь стекло виден огонёк
    }
    col=mix(col,vec3(.97,1.,.98),clamp(e*fr*mix(.45,1.,ao)*(1.-.5*shad),0.,.92));
    col+=vec3(.65)*smoothstep(.990,.9990,max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.))*(1.-.6*shad)*(mn==v.x?smoothstep(.75,1.,ao):.35*smoothstep(-.10,-.17,d2));
    if(mn==v.y&&fz>0.){float u=p.x*.90-p.y*.44+.55*dot(rot[0],vec3(0.,0.,1.));float g=smoothstep(.030,.0,abs(u+.52)-.085)+.7*smoothstep(.02,.0,abs(u+.335)-.020);col=mix(col,vec3(.86,1.,.92),.26*g*(1.-.8*shad)*smoothstep(-.10,-.16,d2));}
    if(mn<v.z)col=mix(vec3(.07,.40,.20),col,smoothstep(.0,.012+px*1.2,abs(v.x-v.y)));   // ровный стык рамки и вставки
    a*=as;LS=vec4(clamp(col,0.,1.)*a,a);
  }
  if(ag>0.){
    vec3 p=ko+kd*gt,n=nrmG(p),nv=rot*n,pv=rot*(p*KS);if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
    vec2 v=gls(p);float f=clamp(-dot(nv,rdv),0.,1.),thru=bands(rot*refract(kn,n,1./1.5)*1.3+pv*1.4);
    float key=max(dot(nv,normalize(vec3(-.4,.75,.55))),0.),bot=smoothstep(.05,.85,dot(nv,normalize(vec3(.35,-.62,.55))));
    float e=env(normalize(reflect(rdv,nv)+pv*vec3(.30,.26,0.)));vec3 col;float a=1.;
    if(v.x<=v.y+.001){float L=.36+.30*(thru-.45)+.28*key+.14*bot;col=pink(L);
      col=mix(col,vec3(1.,.84,.93),.55*smoothstep(.45,.08,f)*(.3+.7*thru));col=mix(col,vec3(.55,.0,.26),.36*exp(-pow((f-.46)*8.,2.))*(1.-e));
      col=mix(col,vec3(1.,.97,.99),clamp(e*(.52+.45*pow(1.-f,3.)),0.,.92));
      col+=vec3(.7)*smoothstep(.985,.9985,max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.));
    }else{vec3 g=gl(p);float u=clamp((g.y+.22)/.34,0.,1.);
      col=mix(vec3(.34,.13,.27),vec3(.07,.05,.11),u);a=mix(.60,.82,u);
      float lx=abs(g.x)-.300,s1=(g.x<0.?lx*-1.:lx)*.90-g.y*.42+.055+.22*dot(rot[2],vec3(1.,0.,0.));  // две косые полоски, скользят при повороте
      float st=smoothstep(.024,.017,abs(s1))+.8*smoothstep(.013,.007,abs(s1-.058));st*=smoothstep(-.145,-.115,g.y)*smoothstep(.055,.025,g.y);
      col=mix(col,vec3(1.),clamp(st*.80,0.,1.));a=max(a,st*.86);
      float w=clamp(e*.55,0.,.7);col=mix(col,vec3(1.,.96,1.),w);a=max(a,w);
      }
    a*=ag;LG=vec4(clamp(col,0.,1.)*a,a);
  }
  // складываем слои от дальнего к ближнему
  vec4 o=vec4(0.);bool sf=as>0.&&(kc<=0.||t<kt);
  if(sf&&ag>0.&&t>gt)sf=false;
  if(!sf)over(o,LS);
  if(ag>0.&&kc>0.&&gt>kt){over(o,LG);over(o,LK);}else{over(o,LK);over(o,LG);}
  if(sf)over(o,LS);
  outc=o;
}
`;
