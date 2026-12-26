/* Стеклянный знак «вход закрыт»: толстое красное кольцо и перекладина. Стекло то же, что в остальных значках */
export const BAN = `#version 300 es
precision highp float;
uniform vec2 res; uniform mat3 rot; uniform float T,FOV;
out vec4 outc;
const float CAM=6.0;
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float map(vec3 p){                                  // сечение — овал: спереди широкое, с боков мягкое
  vec2 q=vec2(length(p.xy)-.80,p.z);
  float ring=(length(q/vec2(.165,.215))-1.)*.165;
  const float s=.70710678; vec2 u=vec2(p.x*s-p.y*s,p.x*s+p.y*s);   // перекладина из левого верхнего угла в правый нижний
  vec3 b=vec3(max(abs(u.x)-.74,0.),u.y,p.z); float bar=(length(b/vec3(.150,.150,.195))-1.)*.150;
  return smin(ring,bar,.10);}
vec3 nrm(vec3 p){vec2 e=vec2(1.,-1.)*max(.0028,FOV*9./res.y);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float win(vec3 d,vec3 c,vec3 u,vec2 s,float k){c=normalize(c);u=normalize(u-c*dot(u,c));vec3 v=cross(c,u);
  float z=dot(d,c);if(z<=0.)return 0.;vec2 q=abs(vec2(dot(d,u),dot(d,v))/z)-s;return smoothstep(k,-k,max(q.x,q.y));}
float env(vec3 d){
  return win(d,vec3(-.60,.66,.50),vec3(.7,.6,0.),vec2(.42,.15),.05)
    +.85*win(d,vec3(.88,.25,.42),vec3(-.12,1.,0.),vec2(.60,.09),.045)
    +.60*win(d,vec3(-.90,-.12,.42),vec3(.1,1.,0.),vec2(.46,.06),.04)
    +.60*win(d,vec3(.30,-.86,.42),vec3(1.,.3,0.),vec2(.46,.08),.06);}
float bands(vec3 d){float a=sin(d.x*5.4+d.y*4.1+1.4*sin(d.y*4.6+d.z*2.)),b=sin(d.y*8.3-d.x*4.1+d.z*3.+a);return .5+.32*a+.20*b;}
vec3 ruby(float t){
  vec3 k=mix(vec3(.32,.0,.03),vec3(.66,.02,.05),smoothstep(0.,.26,t));k=mix(k,vec3(.95,.10,.10),smoothstep(.22,.52,t));k=mix(k,vec3(1.,.36,.27),smoothstep(.48,.80,t));
  k=mix(k,vec3(1.,.72,.60),smoothstep(.78,1.10,t));return mix(k,vec3(1.,1.,.97),smoothstep(1.10,1.7,t));}
float hit(vec3 o,vec3 d,float t,float te,out float md,out float tm){md=1e3;tm=t;for(int i=0;i<64;i++){float h=map(o+d*t);if(h<md){md=h;tm=t;}if(h<.0012)return t;t+=h*.92;if(t>te)break;}return -1.;}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-res)/res.y; uv.y-=.018*sin(T);
  vec3 rdv=normalize(vec3(uv*FOV,-1.)); mat3 inv=transpose(rot);
  vec3 ro=inv*vec3(0.,0.,CAM),rd=inv*rdv; float px=2.*FOV*CAM/res.y;
  vec3 a=(vec3(-.98,-.98,-.23)-ro)/rd,c=(vec3(.98,.98,.23)-ro)/rd,m0=min(a,c),m1=max(a,c);
  float t0=max(max(m0.x,m0.y),m0.z),te=min(min(m1.x,m1.y),m1.z),md,tm; if(t0>te){outc=vec4(0.);return;}
  float t=hit(ro,rd,t0,te,md,tm),al=1.; if(t<0.){al=1.-clamp(md/px,0.,1.);if(al<=0.){outc=vec4(0.);return;}t=tm;}
  vec3 p=ro+rd*t,n=nrm(p),nv=rot*n,pv=rot*p; if(dot(nv,rdv)>-.03){nv=normalize(nv-rdv*(dot(nv,rdv)+.03));n=inv*nv;}
  float f=clamp(-dot(n,rd),0.,1.);
  // луч внутри стекла до задней стенки
  vec3 r=refract(rd,n,1./1.45),q=p+r*.03; float len=.03; for(int i=0;i<18;i++){float h=-map(q);if(h<.002)break;h=max(h,.012);q+=r*h;len+=h;}
  vec3 m=-nrm(q),o=refract(r,m,1.45); if(dot(o,o)<.5)o=reflect(r,m);
  float thru=bands(rot*o+pv*.35),ev=env(normalize(rot*o)),vein=bands(vec3((p+r*.12).xy*vec2(1.3,1.6),.3)+vec3(.10*sin(T*.7),.08*cos(T*.6),0.));
  float key=max(dot(nv,normalize(vec3(-.45,.75,.55))),0.),bot=smoothstep(.05,.85,dot(nv,normalize(vec3(.35,-.62,.55)))),ao=clamp(map(p+n*.10)/.085,0.,1.);
  float L=.34+.30*(thru-.45)+.20*(vein-.5)+.24*key+.17*bot+.10*p.y-.16*(1.-ao)+.10*ev-.10*smoothstep(.15,.5,len);
  vec3 col=ruby(L);
  col=mix(col,vec3(.40,.0,.03),.40*exp(-pow((f-.48)*7.,2.)));                // тёмная полоса у края даёт толщину
  col=mix(col,vec3(1.,.80,.72),.62*smoothstep(.46,.05,f)*(.25+.75*thru));      // светлая кромка
  col+=vec3(1.,.42,.30)*.16*pow(clamp(thru,0.,1.),2.)+vec3(1.,.55,.40)*.22*ev;
  // сквозь стекло видно дальнюю часть знака
  float d2,t2;float far=hit(q+o*.06,o,0.,1.6,d2,t2);if(far>0.)col=mix(col,ruby(.30+.25*thru),.22);
  float e=env(normalize(reflect(rdv,nv)+pv*vec3(.24,.20,0.)));
  col=mix(col,vec3(1.,.98,.96),clamp(e*(.46+.50*pow(1.-f,3.)),0.,.94));
  col+=vec3(.7,.6,.55)*smoothstep(.992,.9993,max(dot(nv,normalize(vec3(-.42,.62,1.5))),0.));
  float A=al*(.95+.05*(1.-f)); outc=vec4(clamp(col,0.,1.)*A,A);
}`;
