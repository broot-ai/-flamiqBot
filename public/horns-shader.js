/* Серийчик в стеклянных рожках. Стекло и огонёк те же, что в значке 2026 */
export const HORNS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,blink;
uniform float FOV, solo;                      // solo: одни рожки, для наряда
uniform sampler2D geo, pic;
out vec4 outc;
const float CAM=6.0, TAU=6.2831853;
const vec2 BOX=vec2(.85,1.1), SZ=vec2(192.,248.);
const vec3 KC=vec3(0.), KS=vec3(1.);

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


// --- рожки из стекла: координаты от макушки, половина зеркалится ---
const vec3 HO=vec3(.01,.32,0.);
// ближайшая точка кривой: x расстояние, y место на ней
void bez(inout vec2 res_,vec3 pos,vec3 A,vec3 B,vec3 C,float ra,float rb,float ta,float tb){
  vec3 a=B-A,b=A-2.*B+C,c=a*2.,d=A-pos; float kk=1./dot(b,b),kx=kk*dot(a,b),ky=kk*(2.*dot(a,a)+dot(d,b))/3.,kz=kk*dot(d,a);
  float p=ky-kx*kx,q=kx*(2.*kx*kx-3.*ky)+kz,h=q*q+4.*p*p*p,t;
  if(h>=0.){h=sqrt(h);vec2 x=(vec2(h,-h)-q)*.5,w=sign(x)*pow(abs(x),vec2(1./3.));t=clamp(w.x+w.y-kx,0.,1.);}
  else{float z=sqrt(-p),v=acos(clamp(q/(p*z*2.),-1.,1.))/3.,m=cos(v),n=sin(v)*1.732050808;vec2 k=clamp(vec2(m+m,-n-m)*z-kx,0.,1.);
    vec3 e=d+(c+b*k.x)*k.x,g=d+(c+b*k.y)*k.y;t=dot(e,e)<dot(g,g)?k.x:k.y;}
  float l=length(d+(c+b*t)*t)-mix(ra,rb,t);if(l<res_.x)res_=vec2(l,mix(ta,tb,t));
}
vec2 antler(vec3 p){                          // x: расстояние, y: от корня к кончику
  vec2 b0=vec2(1e3,0.),b1=b0,b2=b0,b3=b0;
  bez(b0,p,vec3(0.3000,0.0000,0.1650),vec3(0.4869,0.1467,0.1482),vec3(0.5264,0.3337,0.1426),0.0784,0.0627,0.00,0.50);
  bez(b0,p,vec3(0.5264,0.3337,0.1426),vec3(0.5658,0.5207,0.1370),vec3(0.6282,0.7106,0.1986),0.0627,0.0426,0.50,1.00);
  bez(b1,p,vec3(0.4576,0.1841,0.1538),vec3(0.6572,0.2023,0.2098),vec3(0.7630,0.3785,0.2210),0.0582,0.0358,0.00,1.00);
  bez(b2,p,vec3(0.5344,0.4004,0.1426),vec3(0.7069,0.4276,0.1818),vec3(0.7830,0.5904,0.1986),0.0526,0.0336,0.00,1.00);
  bez(b3,p,vec3(0.3663,0.0823,0.1650),vec3(0.3624,0.1899,0.2938),vec3(0.4225,0.2673,0.3106),0.0515,0.0336,0.00,1.00);
  float d=smin(smin(b0.x,b1.x,.045),smin(b2.x,b3.x,.03),.04);
  vec4 w=exp(-40.*(vec4(b0.x,b1.x,b2.x,b3.x)-d));
  return vec2(d,dot(w,vec4(b0.y,b1.y,b2.y,b3.y))/dot(w,vec4(1.)));
}
float band(vec3 p){float d=1e3;vec2 r=vec2(1e3,0.);bez(r,p,vec3(0.0000,-0.0300,0.4680),vec3(0.1600,-0.0300,0.4680),vec3(0.3150,-0.0600,0.3250),.046,.046,0.,1.);bez(r,p,vec3(0.3150,-0.0600,0.3250),vec3(0.4700,-0.0900,0.1820),vec3(0.5030,-0.1550,0.0900),.046,.046,0.,1.);d=r.x+.046; return d-.046;}
float bell(vec3 p){float d=length(p)-.090;d=smax(d,-(length(vec2(length(p.xz)-.090,p.y+.012))-.011),.010);return smax(d,-(length(vec2(p.x,p.y+.045))-.013-.5*max(0.,-p.z)),.01);}
float leaf(vec3 p,float k){float c=cos(k),s=sin(k);p.xy=mat2(c,-s,s,c)*p.xy;vec3 a=vec3(.095,.040,.048);float k0=length(p/a),k1=length(p/(a*a));return k0*(k0-1.)/max(k1,1e-3);}
float leaves(vec3 p){return min(leaf(p-vec3(.232,.012,.355),-.38),leaf(p-vec3(.392,.012,.290),.38));}
const vec3 BL=vec3(.312,-.072,.405);
float map(vec3 w){vec3 p=w-HO;p.x=abs(p.x);return min(min(antler(p).x*.92,band(p)),min(bell(p-BL),leaves(p)*.85));}
vec3 nrmB(vec3 p){vec2 e=vec2(.0026,-.0026);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
vec3 amber(float t){return gr(vec3(.26,.05,.0),vec3(.56,.17,.01),vec3(.93,.42,.05),vec3(1.,.70,.20),vec3(1.,.90,.55),t);}
vec3 cream(float t){return gr(vec3(.72,.34,.06),vec3(.95,.58,.16),vec3(1.,.80,.40),vec3(1.,.93,.68),vec3(1.,.99,.90),t);}
vec3 emer(float t){return gr(vec3(.0,.16,.07),vec3(.0,.36,.15),vec3(.06,.66,.30),vec3(.30,.90,.50),vec3(.74,1.,.80),t);}

void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y; uv.y-=.030*sin(T)*(1.-solo);
  vec3 rdv=normalize(vec3(uv*FOV,-1.)); mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM), rd=inv*rdv; float px=2.*FOV*CAM/res.y, lod=log2(max(592.*px,1.))-.35;
  float kc,kt=marchK(ro,rd,px,kc);
  // рожки: только внутри своей коробки
  vec3 A=(vec3(-.93,.05,-.12)-ro)/rd,C=(vec3(.95,1.24,.60)-ro)/rd,mi=min(A,C),ma=max(A,C);
  float t=max(max(mi.x,mi.y),mi.z),te=min(min(ma.x,ma.y),ma.z),md=1e3,tm=t; bool hit=false;
  if(t<te){for(int i=0;i<64;i++){float d=map(ro+rd*t);if(d<md){md=d;tm=t;}if(d<.0010){hit=true;break;}t+=d;if(t>te||(kc>=1.&&t>kt))break;}}
  float al=0.;if(hit)al=1.;else{al=1.-clamp(md/px,0.,1.);t=tm;}
  if(kc>=1.&&kt<t)al=0.;
  if(solo>.5&&al<=0.){outc=vec4(0.);return;}
  vec4 o=vec4(0.);
  if(kc>0.){vec3 p=ro+rd*kt; vec3 c=shadeK(p,rdv,rd,rot,lod);
    if(p.y>-.05){float s=map(p+vec3(-.02,.05,.03));c*=1.-.40*exp(-max(s,0.)*13.);} // мягкая тень под рожками
    o=vec4(clamp(c,0.,1.),1.)*kc;}
  if(al>0.){
    vec3 p=ro+rd*t,n=nrmB(p),nv=rot*n,pv=rot*p; if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
    vec3 h=p-HO;h.x=abs(h.x); vec2 an=antler(h); float da=an.x*.92,db=band(h),dc=bell(h-BL),de=leaves(h)*.85,mn=min(min(da,db),min(dc,de));
    float f=clamp(-dot(n,rd),0.,1.),thru=bands(rot*refract(rd,normalize(n+.25*vec3(p.xy,0.)),1./1.6)*1.15+pv*.8);
    float ao=clamp(map(p+n*.08)/.066,0.,1.),key=max(dot(nv,normalize(vec3(-.4,.75,.55))),0.),bot=smoothstep(.05,.85,dot(nv,normalize(vec3(.35,-.62,.55))));
    float e=env(normalize(reflect(rdv,nv)+pv*vec3(.22,.18,0.))),fr=.46+.50*pow(1.-f,3.); vec3 r=refract(rd,n,1./1.42);
    float L=.30+.26*(thru-.4)+.20*key+.26*bot+.10*f-.18*(1.-ao); vec3 col; float see=0.; vec3 tint=vec3(1.);
    float warm=exp(-max(G(p.xy).b,0.)*5.)*.5;                         // отсвет огонька
    if(mn==da){float k=smoothstep(.45,1.05,an.y); L+=.34*(thru-.5)-.10*(1.-k);
      float iv=bands(h*2.6+rot*r*.9+vec3(0.,.10*T*0.,0.));L+=.20*smoothstep(.55,.95,iv);          // жилки света внутри
      
      col=mix(amber(L+.04),cream(L+.10),k);
      col=mix(col,mix(vec3(1.,.74,.32),vec3(1.,.97,.84),k),.62*smoothstep(.46,.06,f)*(.3+.7*thru));   // светлая кромка
      col=mix(col,mix(vec3(.36,.10,.0),vec3(.80,.50,.20),k),.42*exp(-pow((f-.46)*8.,2.))*(1.-e));
      col+=vec3(1.,.56,.18)*.20*pow(clamp(thru,0.,1.),2.)*(1.-k)+vec3(1.,.36,.06)*warm*.35;
      see=.36*smoothstep(.30,.95,f)*(1.-.3*k);tint=vec3(1.05,.72,.42);
    }else if(mn==db){col=ruby(L);col=mix(col,vec3(1.,.50,.42),.60*smoothstep(.45,.08,f)*(.3+.7*thru));
      col=mix(col,vec3(.42,.0,.05),.40*exp(-pow((f-.46)*8.,2.))*(1.-e));col+=vec3(1.,.40,.30)*.10*pow(clamp(thru,0.,1.),2.);see=.34*smoothstep(.25,.95,f);tint=vec3(1.05,.34,.32);fr*=1.2;
    }else if(mn==dc){col=gold(L+.04);col=mix(col,vec3(1.,.90,.46),.55*smoothstep(.45,.08,f)*(.3+.7*thru));col*=1.-.55*exp(-abs(h.y-BL.y+.012)*70.)*step(length(h-BL),.0885);fr*=1.15;
    }else{col=emer(L);col=mix(col,vec3(.62,1.,.72),.60*smoothstep(.45,.08,f)*(.3+.7*thru));see=.28*smoothstep(.25,.95,f);tint=vec3(.35,1.,.5);}
    if(kc>0.&&solo<.5)col=mix(col,(o.rgb/max(kc,.01))*tint,see*kc);     // сквозь стекло виден огонёк
    col=mix(col,vec3(1.,.99,.96),clamp(e*fr*(mn==da?1.25:1.)*mix(.35,1.,ao),0.,.92));
    col+=vec3(.6)*smoothstep(.992,.9992,max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.))*ao;
    float a=al*(1.-see*.30*(1.-max(kc,solo*(1.-step(.05,G(p.xy).b)))));
    o=vec4(clamp(col,0.,1.)*a,a)+(solo>.5?vec4(0.):o*(1.-a));
  }else if(solo>.5)o=vec4(0.);
  outc=o;
}
`;
