/* Знак «Первый огонёк 2027»: Серийчик в худи и надутые золотые цифры. Сам Серийчик тот же, что в hood-shader.js */
export const NY27 = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 res; uniform mat3 rot; uniform float T,lit; uniform vec3 hood,F[8];
uniform sampler2D geo,head,icon,dig;              // geo: объём пламени; head: рисунок свечения и глаза
out vec4 o;
const float CAM=6.,FOV=.234,K=560.,TAU=6.2831853; const vec2 C0=vec2(600.,615.);
bool BX; // ближе всего служебная граница, а не сам персонаж
float A,u; // фаза цикла: три секунды на взмах
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float cap(vec3 p,vec3 a,vec3 b,float r,float q){vec3 v=b-a;float h=clamp(dot(p-a,v)/dot(v,v),0.,1.);return length(p-a-v*h)-mix(r,q,h);}
float cap2(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}

// --- анимация: дыхание, наклон головы, взмах ---
vec3 breathe(vec3 p){float s=1.+.009*sin(A*2.);p.y=-1.02+(p.y+1.02)/s;p.xz*=1.-.008*sin(A*2.);return p;}
vec2 headPx(vec3 p){                          // точка -> пиксель рисунка головы
  vec2 v=vec2(.071,-.08); p.xy-=vec2(0.,.010*sin(A*2.-.6)); p.xy=v+R(radians(2.8*sin(A+.4)))*(p.xy-v);
  vec2 q=C0+vec2(p.x,-p.y)*K; q.y+=9.*sin(A*2.+1.)*smoothstep(858.,886.,q.x)*smoothstep(266.,236.,q.y);
  float h=clamp((470.-q.y)/420.,0.,1.1),w=pow(h,1.5); float z=p.z*2.;
  q+=w*vec2(16.*sin(A*3.+q.y*.016+z)+7.*sin(A*5.-q.y*.028+1.),9.*sin(A*4.)+6.*sin(A*3.+q.x*.012));
  q.x+=smoothstep(880.,1000.,q.x)*clamp((650.-q.y)/200.,0.,1.)*4.*sin(A*4.+q.y*.03); return q;}
float headD(vec3 p){vec2 q=headPx(p)/1254.,c=clamp(q,.004,.996);vec2 g=texture(geo,c).rg;float z=p.z+.03;
  return (z*z-g.r)/sqrt(4.*z*z+g.g*g.g+.002)*.66+length(q-c)*1.6;}
vec2 geoS(vec2 q){vec2 st=q*256.-.5,i=floor(st),f=st-i,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,s=(i-.5+w1/a)/256.,t=(i+1.5+w3/b)/256.;
  return a.y*(a.x*texture(geo,s).rg+b.x*texture(geo,vec2(t.x,s.y)).rg)+b.y*(a.x*texture(geo,vec2(s.x,t.y)).rg+b.x*texture(geo,t).rg);}
const vec3 E=vec3(-.535,-.310,.05),CU=vec3(-.578,-.082,.075),NA=vec3(-.417,.905,.083);
vec3 fore(vec3 p){vec3 q=p-E;float a=radians(4.+13.*sin(A*3.)*smoothstep(.4,.8,lit)+138.*(1.-smoothstep(.3,.7,lit)));q.xy=R(-a)*q.xy;return q+E;}   // предплечье вокруг локтя
float ribs(float a,float n){return cos(a*n);}
float cuff(vec3 p,vec3 c,vec3 n,float r){vec3 q=p-c;float y=dot(q,n);vec3 v=q-n*y;vec3 e=normalize(cross(n,vec3(.13,.2,1.))),g=cross(n,e);
  float l=length(v),a=atan(dot(v,g),dot(v,e));vec2 b=abs(vec2(l-(r-.028+.0035*ribs(a,34.)),y))-vec2(.020,.034);return length(max(b,0.))+min(max(b.x,b.y),0.)-.020;}

float legs(vec3 p){vec3 q=vec3(abs(p.x-.015)-.222,p.y,p.z-.015);
  float d=cap(q,vec3(-.045,-.62,0.),vec3(0.,-.845,.025),.140,.202);return smax(d,-(p.y+1.02),.075);}
float mitten(vec3 f){vec3 q=vec3(f.xy,(f.z-.08)*1.18);
  float d=cap(q,vec3(-.592,-.04,0.),vec3(-.650,.068,0.),.082,.116);return smin(d,cap(q,vec3(-.575,-.005,.01),vec3(-.500,.078,.02),.045,.043),.035)*.88;}
float torso(vec3 p){vec3 q=vec3(p.xy,p.z/.86);float d=cap(q,vec3(0.,-.20,0.),vec3(0.,-.545,0.),.30,.408);
  d+=.006*sin(p.x*17.+p.y*9.)*smoothstep(-.35,-.62,p.y);                  // складки над резинкой
  d=smax(d,-(p.y+.690+.05*p.x),.05)*.86;
  float l=length(q.xz),a=atan(q.z,q.x),y=p.y+.712+.05*p.x; vec2 b=abs(vec2(l-(.372+.0045*ribs(a,84.)),y))-vec2(.018,.040);
  return smin(d,(length(max(b,0.))+min(max(b.x,b.y),0.)-.024)*.86,.012);}
float collar(vec3 p){
  float a=atan(p.x,p.z),fr=.5+.5*cos(a),f3=pow(fr,5.),bk=1.-fr; float l=length(vec2(p.x,p.z*1.12));
  float y=.005-.150*f3+.02*bk, r=mix(.128,.074,f3)+.018*sin(abs(a)*2.);
  vec2 q=vec2(l-(.345-.030*f3),(p.y-y)*.90);
  float d=length(q)-r;
  vec3 h=(p-vec3(0.,-.115,-.355))/vec3(.285,.225,.135);float g=(length(h)-1.)*.135;     // капюшон на спине
  return smin(d*.88,g,.10);}
float sleeves(vec3 p,vec3 f){
  float d=cap(p,vec3(-.265,-.200,0.),E,.150,.160);
  d=smin(d,cap(f,E,CU-NA*.045,.160,.128),.04);
  float w=.005*sin(dot(f-E,vec3(9.,30.,6.)));d+=w*smoothstep(.25,.0,length(f-E));
  float g=cap(p,vec3(.275,-.215,0.),vec3(.545,-.440,.07),.150,.150); g=smin(g,cap(p,vec3(.545,-.440,.07),vec3(.420,-.545,.215),.150,.122),.04);
  return min(d,g);}
const vec3 C2=vec3(.372,-.572,.232),N2=vec3(-.800,-.560,-.215);
float cloth(vec3 p,vec3 f){
  float d=smin(torso(p),sleeves(p,f),.045); d=min(d,min(cuff(f,CU,NA,.138),cuff(p,C2,N2,.124)));
  return smin(d,collar(p),.018);}
float cords(vec3 p){                          // шнурки и люверсы
  vec3 q=vec3(abs(p.x)-.0,p.y,p.z);float s=sign(p.x),t=clamp((-.17-p.y)/.31,0.,1.);
  q.x-=.012*sin(A*2.-.8+s*.4)*t*t*s; q.z-=.006*sin(A*4.)*t;
  float d=cap(q,vec3(.140,-.165,.345),vec3(.152,-.455,.362),.0135,.0125);
  d=min(d,cap(q,vec3(.152,-.455,.362),vec3(.153,-.490,.366),.021,.019));
  vec3 g=q-vec3(.139,-.150,.352);g.yz=R(-.45)*g.yz;return min(d,length(vec2(length(g.xy)-.021,g.z))-.0085);}
float doodle(vec3 p){
  float z=p.z-.05; vec2 q=p.xy-vec2(-.420,.688-.013*sin(A*2.));q=R(-radians(7.*sin(A*2.+.5)))*q;
  vec2 a=vec2(-.125,.028),b=vec2(-.046,-.020),c=vec2(-.023,.114),d=vec2(.056,.019),e=vec2(.099,.121),f=vec2(.122,-.038),g=vec2(-.050,-.113);
  float m=min(min(min(cap2(q,a,b),cap2(q,b,c)),min(cap2(q,c,d),cap2(q,d,e))),min(min(cap2(q,e,f),cap2(q,f,g)),cap2(q,g,a)));
  vec2 w=(p.xy-vec2(-.482,.384))/(1.+.13*sin(A*3.))+vec2(-.482,.384);
  m=min(m,min(cap2(w,vec2(-.616,.566),vec2(-.546,.507)),cap2(w,vec2(-.636,.445),vec2(-.573,.445))));
  return length(vec2(m,z))-.0098;}
// --- цифры: надутая фольга, ряд чуть выгнут вперёд ---
const vec3 DC=vec3(0.,-.815,.560),DB=vec3(1.02,.357,.15);
float dz(float x){return -.20*x*x;}
float digT(vec2 u){vec2 c=clamp(u,-DB.xy+.004,DB.xy-.004);return texture(dig,c/DB.xy*.5+.5).r+length(u-c);}
float digS(vec2 u){vec2 S=vec2(320.,112.),st=(u/DB.xy*.5+.5)*S-.5,i=floor(st),f=st-i,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,s=(i-.5+w1/a)/S,t=(i+1.5+w3/b)/S;
  return a.y*(a.x*texture(dig,s).r+b.x*texture(dig,vec2(t.x,s.y)).r)+b.y*(a.x*texture(dig,vec2(s.x,t.y)).r+b.x*texture(dig,t).r);}
const float DR=.118;
float puff(float d,float z){return length(vec2(max(d+DR,0.),z*.86))-DR;}
float digits(vec3 p){vec3 q=p-DC;return puff(digT(q.xy),q.z-dz(q.x))*.80;}
float digBox(vec3 p){vec3 q=abs(p-DC-vec3(0.,0.,-.10))-vec3(1.02,.36,.25);return length(max(q,0.));}
vec3 digN(vec3 p){vec3 q=p-DC;const float e=.007;float z=q.z-dz(q.x);
  float d=digS(q.xy);vec2 g=vec2(digS(q.xy+vec2(e,0.))-digS(q.xy-vec2(e,0.)),digS(q.xy+vec2(0.,e))-digS(q.xy-vec2(0.,e)))/(2.*e);
  vec3 n=vec3(g*max(d+DR,0.),z*.74);n.x+=.40*q.x*n.z;return normalize(n);}
float win(vec3 d,vec3 c,vec3 k,vec2 s,float w){c=normalize(c);k=normalize(k-c*dot(k,c));vec3 v=cross(c,k);float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,k),dot(d,v))/z)-s;return smoothstep(w,-w,max(q.x,q.y));}
vec3 foil(float t){vec3 c=mix(vec3(.34,.12,.0),vec3(.72,.33,.02),smoothstep(0.,.28,t));c=mix(c,vec3(1.,.70,.12),smoothstep(.22,.48,t));c=mix(c,vec3(1.,.88,.42),smoothstep(.46,.78,t));return mix(c,vec3(1.,.985,.90),smoothstep(.80,1.15,t));}
// номер материала: 0 голова, 1 тело, 2 ткань, 3 шнурки, 4 рисунки
vec2 mapI(vec3 p){
  BX=false;float hd=headD(p);vec2 r=vec2(hd,0.);
  if(p.y<.30){vec3 b=breathe(p),f=fore(b);float d=min(legs(b),mitten(f));if(d<r.x)r=vec2(d,1.);d=cloth(b,f);if(d<r.x)r=vec2(d,2.);
    if(p.z>.15&&p.y<.0){d=cords(b);if(d<r.x)r=vec2(d,3.);}else r.x=min(r.x,max(.02,.17-p.z)*step(p.y,.02)+step(.02,p.y)*9.);}
  else r.x=min(r.x,max(.03,p.y-.215));
  if(p.x<-.20&&p.y>.33&&p.y<.92){float d=doodle(p);if(d<r.x)r=vec2(d,4.);}
  else{vec3 q=abs(p-vec3(-.47,.62,.05))-vec3(.27,.30,.02);float bx=max(length(max(q,0.)),.012);if(bx<r.x){r.x=bx;BX=true;}}
  float bx=digBox(p);if(bx<.05){float d=digits(p);if(d<r.x){r=vec2(d,5.);BX=false;}}else if(bx<r.x){r.x=bx;BX=true;}
  return r;}
float map(vec3 p){return mapI(p).x;}
// без служебных границ: для мягких теней
float mapA(vec3 p){vec3 b=breathe(p),f=fore(b);return min(min(headD(p),mitten(f)),min(legs(b),min(cloth(b,f),digBox(p)<.2?digits(p):9.)));}
vec3 nrm(vec3 p){vec2 e=vec2(.0032,-.0032);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 fire(float l){float k[8]=float[8](0.,.10,.24,.42,.60,.78,.92,1.);vec3 c=F[0];for(int i=1;i<8;i++)c=mix(c,F[i],clamp((l-k[i-1])/(k[i]-k[i-1]),0.,1.));return c;}
vec3 fab(vec3 c,vec3 n,vec3 p,float f,float ao){
  float key=clamp(dot(n,normalize(vec3(-.45,.62,.64)))*.6+.4,0.,1.),fil=clamp(dot(n,normalize(vec3(.7,.1,.6)))*.5+.5,0.,1.);
  float dk=1.-smoothstep(.10,.50,dot(c,vec3(.3,.6,.1)));
  vec3 k=c*(.20+.80*key*key+.22*fil)*(.35+.65*ao);
  vec3 Lh=vec3(.05,.42,.18)-p; float d2=dot(Lh,Lh); k+=(c*.55+.05)*F[4]*max(dot(n,normalize(Lh)),0.)*.42/(d2*1.7+.22)*ao;   // свет от пламени
  float rm=pow(1.-f,2.6); k+=mix(F[5],vec3(1.),.25)*rm*mix(.42,.80,dk)*(.35+.65*ao)*(.55+.45*n.y*.6+.2);
  return k;}
void main(){
  u=fract(T/3.); A=TAU*u; vec2 uv=(gl_FragCoord.xy*2.-res)/res.y; vec3 dv=normalize(vec3(uv*FOV,-1.)); mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM),rd=inv*dv; float px=2.*FOV*CAM/res.y,b=dot(ro,rd),h=b*b-dot(ro,ro)+2.30;
  o=vec4(0.); if(h<0.)return; h=sqrt(h); float t=-b-h,te=-b+h,md=1e3,tm=t,gh=1e3; bool hit=false;
  for(int i=0;i<100;i++){vec3 p=ro+rd*t;float d=map(p); gh=min(gh,headD(p)); if(d<md&&!BX){md=d;tm=t;} if(d<.0008){hit=true;break;} t+=d*.92; if(t>te)break;}
  float hv=(.36*exp(-max(gh,0.)*26.)+.09*exp(-max(gh,0.)*9.))*smoothstep(-.35,.15,(inv*vec3(uv*FOV*CAM,0.)).y)*(1.+.10*sin(A*6.))*smoothstep(1.,.86,length(uv)); vec4 halo=vec4(F[4]*hv,hv*.85)*smoothstep(.3,1.,lit);
  float al=1.; if(!hit){al=1.-clamp(md/px,0.,1.);t=tm;} if(al<=0.){o=halo;return;}
  vec3 p=ro+rd*t; float id=mapI(p).y; vec3 n=nrm(p),col;
  if(id<.5){                                  // гладкая нормаль пламени
    vec2 q=headPx(p)/1254.;const float e=.0045;vec2 g=vec2(geoS(q+vec2(e,0.)).r-geoS(q-vec2(e,0.)).r,geoS(q+vec2(0.,e)).r-geoS(q-vec2(0.,e)).r)/(2.*e*1254./K);
    vec3 m=vec3(-g.x,g.y,2.*(p.z+.03)); m.xy=R(-radians(2.8*sin(A+.4)))*m.xy; n=normalize(m);}
  if(id==2.){float s=75.;vec3 j=vec3(ns(p*s),ns(p*s+31.),ns(p*s+57.))-.5;n=normalize(n+j*.34+.12*(vec3(ns(p*24.),ns(p*24.+9.),ns(p*24.+17.))-.5));}
  if(id==1.){float s=95.;n=normalize(n+(vec3(ns(p*s),ns(p*s+31.),ns(p*s+57.))-.5)*.10);}
  float f=clamp(-dot(n,rd),0.,1.),ao=clamp(mapA(p+n*.045)/.040,0.,1.)*.5+clamp(mapA(p+n*.14)/.12,0.,1.)*.5;
  vec3 nv=rot*n;                              // лампы стоят на месте, поворачивается персонаж
  if(id<.5){
    vec2 q=headPx(p); vec3 tx=textureLod(head,q/1254.,1.+3.6*smoothstep(.75,.15,abs(n.z))).rgb; float l=tx.r*.98;
    l=max(l,.80*pow(1.-f,1.7)+.06*smoothstep(.6,.2,f)); l=mix(l,max(l,.52),smoothstep(.42,.12,abs(n.z))*.7);
    float hot=smoothstep(.12,.5,l),fl=ns(vec3(p.x*3.7,-p.y*3.4+0.,p.z*3.)+vec3(.3*sin(A+p.y*6.),.5*sin(A),.5*cos(A)))*.6+.4*ns(vec3(p.x*7.,p.y*6.,p.z*6.)+vec3(.7*sin(A),.7*cos(A),.4*sin(A*2.)));
    l=l*(1.-.26*hot*(1.-fl))+.14*hot*(fl-.4)+.03*sin(A*6.)*hot; col=fire(clamp(l,0.,1.)*.97);
    float sp=pow(max(dot(nv,normalize(vec3(-.40,.62,1.5))),0.),70.);col+=mix(F[5],vec3(1.),.4)*sp*.13;
    // глаза на лице
    float w=max(0.,1.-abs(u-.62)/.045);w=w*w*(3.-2.*w);
    if(p.z>.05)for(int i=0;i<2;i++){vec2 c=i==0?vec2(528.,489.):vec2(740.,535.),d=q-c;if(lit<.5)d.y=-d.y;if(abs(d.x)<95.&&abs(d.y)<100.){vec2 e=c+vec2(d.x/(1.+.1*w),18.*w+(d.y-18.*w)/(1.-.8*w));col=mix(col,mix(F[7],vec3(1.,.985,.93),.72),textureLod(head,e/1254.,max(0.,log2(px*457.)-.6)).b);}}
    col*=.55+.45*smoothstep(.0,.5,ao+smoothstep(-.02,.12,p.y));
  }else if(id==1.){
    float l=.115+.70*pow(1.-f,1.7)+.16*max(nv.y,0.)*max(nv.y,0.)+.10*max(dot(nv,normalize(vec3(-.5,.5,.7))),0.);
    col=fire(l*(.55+.45*ao)); col+=F[4]*.10*exp(-length(p-vec3(.05,.3,.3))*2.5);
    col*=mix(1.,.55,smoothstep(-.93,-1.02,p.y));
  }else if(id==2.){
    col=fab(hood,nv,rot*p,f,ao);
    // значок на груди
    vec3 bp=breathe(p); if(bp.z>.12){vec2 c=(C0+vec2(bp.x,-bp.y)*K-vec2(490.,720.))/vec2(230.,210.); float gl=exp(-dot(bp.xy-vec2(.009,-.389),bp.xy-vec2(.009,-.389))*50.);col+=F[3]*gl*.26*(1.+.35*sin(A*2.));
      if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.){vec4 k=textureLod(icon,c,clamp(log2(px*560.),0.,4.));float y=dot(k.rgb,vec3(.25,.65,.1));vec3 m=fire(.42+y*.60);float nr=1.-smoothstep(.34,.66,distance(hood,F[4]));m=mix(m,mix(F[6],vec3(1.),.35+.6*y),nr*.94);col=mix(col,m*(.90+.10*nv.z)*(1.+.1*sin(A*2.)),k.a);}}
  }else if(id==3.){col=fab(mix(hood*1.12,vec3(.5),.08),nv,rot*p,f,ao);}
  else if(id==5.){
    n=digN(p);nv=rot*n;f=clamp(-dot(n,rd),0.,1.);vec3 vd=rot*rd,rf=reflect(vd,nv);
    float L=.53+.22*nv.y+.10*sin(rf.x*4.2+rf.y*5.+1.2*sin(rf.y*4.+rf.x*2.))+.07*sin(rf.y*11.-rf.x*5.);
    L-=.26*smoothstep(-.10,-.75,rf.y);
    float w=win(rf,vec3(-.55,.70,.55),vec3(.8,.5,0.),vec2(.44,.13),.05)+.75*win(rf,vec3(.80,.35,.45),vec3(-.1,1.,0.),vec2(.50,.08),.05)+.55*win(rf,vec3(.10,-.75,.55),vec3(1.,.1,0.),vec2(.60,.07),.06);
    L+=.62*w+.28*pow(1.-f,2.4); L*=.52+.48*ao; col=foil(L);
    col+=F[4]*.20*pow(max(nv.y,0.),2.)*exp(-abs(p.x)*1.4)*ao;                 // отсвет пламени сверху
  }
  else col=mix(F[5],F[6],.35*pow(f,2.))*(.92+.12*f);
  col=clamp(col,0.,1.); col=mix(vec3(dot(col,vec3(.42,.48,.10)))*vec3(.80,.81,.86),col,.06+.94*lit); o=vec4(col*al,al)+halo*(1.-al);
}`;
