import { L as $t, form, locale } from './lang.js';
/* Шаблоны сторис 1080×1920. Важное держим вдали от верхних 250 и нижних 300 пикселей: там интерфейс Telegram и соцсетей.
   Telegram ставит стикер-ссылку по центру на высоте 1440. Это место всегда свободно: либо стикер (Premium), либо наш адрес */
import { snapCube, snapLook, face3, TONES } from './fire.js';
const W = 1080, H = 1920, BONE = '#f4ebe1', SOOT = '#171315', RND = 'ui-rounded,"SF Pro Rounded",system-ui,Roboto,sans-serif';
const word = (n, a, b, c) => { const x = n % 10, y = n % 100; return form(n, a, b, c); };
const dn = n => word(n, $t('день'), $t('дня'), $t('дней')), num = n => n.toLocaleString(locale());
let big; /* Обычный огонёк — готовая картинка, остальные снимаем с живой сцены */
const flameImg = d => d.look && (face3(d.look.skin) || d.look.hue !== 'fire') ? d.art ||= snapLook(d.look, 1000).then(c => c || stock()) : stock();
const hot = d => TONES[d.look?.hue]?.[4] || '#ff7a2f', main = d => !d.look || d.look.hue === 'fire' ? '#ff7a2f' : hot(d), glow = d => !d.look || d.look.hue === 'fire' ? '255,90,30' : [1, 3, 5].map(i => parseInt(hot(d).slice(i, i + 2), 16)).join();
const stock = () => big ||= (async () => { const m = new Image(); m.src = '/flame-big.webp'; await m.decode(); return m; })();

function text(g, s, x, y, size, o = {}) {
  let k = size; do { g.font = `${o.w || 800} ${k}px ${o.f || RND}`; if (g.measureText(s).width <= (o.max || 940)) break; k -= 4; } while (k > 20);
  g.fillStyle = o.c || BONE; g.textAlign = o.a || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width;
}
function face(g, img, name, x, y, r, ring = '#ff7a2f') {
  g.save(); if (ring !== '#26100a') { g.shadowColor = ring + 'bf'; g.shadowBlur = 60; } g.beginPath(); g.arc(x, y, r + 9, 0, 7); g.fillStyle = ring; g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  if (img) { const s = Math.min(img.naturalWidth, img.naturalHeight); g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, x - r, y - r, r * 2, r * 2); }
  else { g.fillStyle = '#4a3a38'; g.fillRect(x - r, y - r, r * 2, r * 2); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = BONE; g.font = `700 ${r}px ${RND}`; g.fillText(([...name.trim()][0] || '?').toUpperCase(), x, y + r * .06); }
  g.restore();
}
function names(g, d, y, c) { text(g, $t`${d.name} и ${d.peer}`, W / 2, y, 52, { w: 700, c }); }
function foot(g, d, bg, fg) {
  if (d.nolink) return; const y = 1454;
  g.font = `700 42px ${RND}`; const t = d.link.replace('https://', ''), w = g.measureText(t).width + 110;
  g.fillStyle = bg; g.beginPath(); g.roundRect(W / 2 - w / 2, y - 60, w, 92, 46); g.fill(); text(g, t, W / 2, y, 42, { w: 700, c: fg });
}
function soot(g, glowY, col = '255,90,30') { g.fillStyle = SOOT; g.fillRect(0, 0, W, H); const r = g.createRadialGradient(W / 2, glowY, 0, W / 2, glowY, 900); r.addColorStop(0, `rgba(${col},.42)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 0, W, H); }

export const TEMPLATES = [
  { id: 'fire', name: $t('Огонёк'), ok: d => d.streak > 0, async draw(g, d) {
    soot(g, 640, glow(d)); g.drawImage(await flameImg(d), 185, 170, 710, 710);
    text(g, String(d.streak), W / 2, 1045, 270); text(g, $t`${dn(d.streak)} подряд`, W / 2, 1115, 56, { w: 600 });
    face(g, d.me, d.name, W / 2 - 78, 1240, 74, main(d)); face(g, d.other, d.peer, W / 2 + 78, 1240, 74, main(d)); foot(g, d, main(d), '#1c0f08');
  } },
  { id: 'duo', name: $t('Мы вдвоём'), ok: d => d.streak > 0, async draw(g, d) {
    soot(g, 720, glow(d)); text(g, $t('Держим огонёк'), W / 2, 330, 84); names(g, d, 408, '#d9c6ba');
    face(g, d.me, d.name, 262, 720, 200, main(d)); face(g, d.other, d.peer, 818, 720, 200, main(d)); g.drawImage(await flameImg(d), ...(face3(d.look?.skin) ? [285, 440, 510, 510] : [220, 380, 640, 640]));
    text(g, String(d.streak), W / 2, 1210, 250); text(g, $t`${dn(d.streak)} подряд`, W / 2, 1284, 56, { w: 600 }); foot(g, d, BONE, SOOT);
  } },
  { id: 'chat', name: $t('Переписка'), ok: d => d.msgs > 0, async draw(g, d) {
    const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#ffb13d'); b.addColorStop(.55, '#ff7a2f'); b.addColorStop(1, '#e8431c'); g.fillStyle = b; g.fillRect(0, 0, W, H); const k = '#26100a';
    face(g, d.me, d.name, 200, 370, 110, k); face(g, d.other, d.peer, 384, 370, 110, k);
    text(g, $t('Мы написали'), 80, 650, 76, { a: 'left', c: k }); text(g, num(d.msgs), 80, 890, 280, { a: 'left', c: k, max: 920 }); text(g, word(d.msgs, $t('сообщение'), $t('сообщения'), $t('сообщений')), 80, 990, 96, { a: 'left', c: k });
    text(g, $t`за ${num(d.talk)} ${dn(d.talk)}`, 80, 1115, 76, { a: 'left', c: k }); if (d.streak) text(g, $t`Серия: ${d.streak} ${dn(d.streak)}`, 80, 1210, 56, { a: 'left', c: k, w: 600 }); foot(g, d, k, '#ffd9b0');
  } },
  { id: 'stats', name: $t('Цифры'), ok: () => true, async draw(g, d) {
    soot(g, 300, glow(d)); g.drawImage(await flameImg(d), 620, 150, 460, 460); face(g, d.me, d.name, 160, 360, 86, main(d)); face(g, d.other, d.peer, 316, 360, 86, main(d)); text(g, $t`${d.name} и ${d.peer}`, 80, 540, 56, { a: 'left', w: 700, max: 620 });
    const rows = [[d.streak, dn(d.streak) + $t(' подряд')], [d.best, $t('рекорд серии')], ...(d.msgs ? [[d.msgs, word(d.msgs, $t('сообщение'), $t('сообщения'), $t('сообщений'))]] : []), [d.talk, dn(d.talk) + $t(' общаемся')]]; const st = 690 / rows.length;
    rows.forEach(([n, t], i) => { const y = 740 + i * st; const w = text(g, num(n), 80, y, 145, { a: 'left', c: i ? BONE : d.look && d.look.hue !== 'fire' ? hot(d) : '#ff8f45', max: 640 }); text(g, t, 80 + w + 30, y, 50, { a: 'left', w: 500, c: '#c4b3aa', max: 940 - w - 40 }); }); foot(g, d, main(d), '#1c0f08');
  } },
  { id: 'ice', name: $t('Лёд'), ok: () => true, async draw(g, d) {
    const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#dff0f8'); b.addColorStop(1, '#79aecb'); g.fillStyle = b; g.fillRect(0, 0, W, H); const k = '#0d2b3c';
    text(g, d.lost ? $t('Мы замёрзли') : $t('Не дай нам замёрзнуть'), W / 2, 335, 92, { c: k }); names(g, d, 413, '#2d5870');
    const c = await snapCube(d.pic, 900, d.lost ? .9 : .5); if (c) g.drawImage(c, 95, 380, 890, 890);
    text(g, d.lost ? $t`Серия была ${d.lost.n} ${dn(d.lost.n)}` : $t`Огонёк горит ${d.streak} ${dn(d.streak)}`, W / 2, 1310, 60, { c: k, w: 700 }); foot(g, d, k, '#dff0f8');
  } }
];
export async function render(t, d) { const c = document.createElement('canvas'); c.width = W; c.height = H; await t.draw(c.getContext('2d'), d); return c; }
