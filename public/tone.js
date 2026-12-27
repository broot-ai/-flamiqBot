import { L as $t } from './lang.js';
/* Цвет огонька. Рисунок остаётся оранжевым в исходнике, а здесь поворачивается его оттенок: x — на сколько, y — насыщенность, z — насколько белеют светлые места, w — насколько темнее.
   Серое, белое и чёрное (глаза, блики, пепел) не меняются */
export const TONE = `uniform vec4 tint;
vec3 tone(vec3 c){
  if(tint.x==0.&&tint.y==0.)return c;
  c=max(c,0.); float v=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b)),d=v-m; if(d<.0005)return c;
  float h=v==c.r?(c.g-c.b)/d:v==c.g?2.+(c.b-c.r)/d:4.+(c.r-c.g)/d; h/=6.; if(h>.5)h-=1.;
  float s=min(d/v*tint.y,1.), l=smoothstep(.45,.95,dot(c,vec3(.25,.65,.10)));
  h=fract(.07+(h-.07)*.55+tint.x); vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.);
  return mix(c,v*mix(vec3(1.),k,s*(1.-l*tint.z))*(1.-tint.w*(1.-.55*l)),smoothstep(.06,.34,d/v));
}`;
/* id: [название, сдвиг, насыщенность, белизна, цвет кружка, поворот для маленьких картинок (CSS), темнота] */
export const TONES = {
  fire: [$t('Огненный'), 0, 0, 0, '#ff7a1a', ''], gold: [$t('Золотой'), .065, 1, .35, '#ffc21a', 'hue-rotate(24deg) saturate(1.1)'], red: [$t('Алый'), -.065, 1, .25, '#f0263c', 'hue-rotate(-28deg)'],
  pink: [$t('Розовый'), -.16, .82, .45, '#ff5aa8', 'hue-rotate(-62deg)'], violet: [$t('Фиолетовый'), -.32, .8, .5, '#a45bff', 'hue-rotate(-118deg) saturate(.9)'], blue: [$t('Синий'), .53, .92, .5, '#2f8bff', 'hue-rotate(186deg)'],
  mint: [$t('Бирюзовый'), .41, .85, .45, '#20d3cf', 'hue-rotate(150deg)'], green: [$t('Зелёный'), .30, .85, .35, '#2fd16a', 'hue-rotate(105deg)'], burg: [$t('Бургунди'), -.098, 1, .38, '#7d1a34', 'grayscale(1) brightness(.32) sepia(1) hue-rotate(-64deg) saturate(4.4)', .54] };
