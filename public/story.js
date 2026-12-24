/* Шаблоны сторис 1080×1920. Важное держим вдали от верхних 250 и нижних 300 пикселей: там интерфейс Telegram и соцсетей */
import { snapCube } from './fire.js';
const W = 1080, H = 1920, BONE = '#f4ebe1', SOOT = '#171315', RND = 'ui-rounded,"SF Pro Rounded",system-ui,Roboto,sans-serif';
const word = (n, a, b, c) => { const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x > 1 && x < 5 && (y < 12 || y > 14) ? b : c; };
const dn = n => word(n, 'день', 'дня', 'дней'), num = n => n.toLocaleString('ru-RU');
let big; const flameImg = () => big ||= (async () => { const m = new Image(); m.src = '/flame-big.webp'; await m.decode(); return m; })();

function text(g, s, x, y, size, o = {}) {
  let k = size; do { g.font = `${o.w || 800} ${k}px ${o.f || RND}`; if (g.measureText(s).width <= (o.max || 940)) break; k -= 4; } while (k > 20);
  g.fillStyle = o.c || BONE; g.textAlign = o.a || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width;
}
function face(g, img, name, x, y, r, ring = '#ff7a2f') {
  g.save(); if (ring === '#ff7a2f') { g.shadowColor = 'rgba(255,110,40,.75)'; g.shadowBlur = 60; } g.beginPath(); g.arc(x, y, r + 9, 0, 7); g.fillStyle = ring; g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  if (img) { const s = Math.min(img.naturalWidth, img.naturalHeight); g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, x - r, y - r, r * 2, r * 2); }
  else { g.fillStyle = '#4a3a38'; g.fillRect(x - r, y - r, r * 2, r * 2); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = BONE; g.font = `700 ${r}px ${RND}`; g.fillText(([...name.trim()][0] || '?').toUpperCase(), x, y + r * .06); }
  g.restore();
}
function names(g, d, y, c) { text(g, `${d.name} и ${d.peer}`, W / 2, y, 52, { w: 700, c }); }
function foot(g, d, bg, fg, y = 1560) {
  g.font = `700 42px ${RND}`; const t = d.link.replace('https://', ''), w = g.measureText(t).width + 110;
  g.fillStyle = bg; g.beginPath(); g.roundRect(W / 2 - w / 2, y - 60, w, 92, 46); g.fill(); text(g, t, W / 2, y, 42, { w: 700, c: fg });
}
function soot(g, glowY, col = '255,90,30') { g.fillStyle = SOOT; g.fillRect(0, 0, W, H); const r = g.createRadialGradient(W / 2, glowY, 0, W / 2, glowY, 900); r.addColorStop(0, `rgba(${col},.42)`); r.addColorStop(1, `rgba(${col},0)`); g.fillStyle = r; g.fillRect(0, 0, W, H); }

export const TEMPLATES = [
  { id: 'fire', name: 'Огонёк', ok: d => d.streak > 0, async draw(g, d) {
    soot(g, 640); g.drawImage(await flameImg(), 130, 230, 820, 820);
    text(g, String(d.streak), W / 2, 1210, 300); text(g, `${dn(d.streak)} подряд`, W / 2, 1282, 56, { w: 600 });
    face(g, d.me, d.name, W / 2 - 78, 1400, 74); face(g, d.other, d.peer, W / 2 + 78, 1400, 74); foot(g, d, '#ff7a2f', '#1c0f08', 1610);
  } },
  { id: 'duo', name: 'Мы вдвоём', ok: d => d.streak > 0, async draw(g, d) {
    soot(g, 820); text(g, 'Держим огонёк', W / 2, 400, 84); names(g, d, 480, '#d9c6ba');
    face(g, d.me, d.name, 262, 820, 200); face(g, d.other, d.peer, 818, 820, 200); g.drawImage(await flameImg(), 220, 480, 640, 640);
    text(g, String(d.streak), W / 2, 1330, 250); text(g, `${dn(d.streak)} подряд`, W / 2, 1405, 56, { w: 600 }); foot(g, d, BONE, SOOT);
  } },
  { id: 'chat', name: 'Переписка', ok: d => d.msgs > 0, async draw(g, d) {
    const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#ffb13d'); b.addColorStop(.55, '#ff7a2f'); b.addColorStop(1, '#e8431c'); g.fillStyle = b; g.fillRect(0, 0, W, H); const k = '#26100a';
    face(g, d.me, d.name, 210, 420, 120, k); face(g, d.other, d.peer, 410, 420, 120, k);
    text(g, 'Мы написали', 80, 760, 76, { a: 'left', c: k }); text(g, num(d.msgs), 80, 1000, 280, { a: 'left', c: k, max: 920 }); text(g, word(d.msgs, 'сообщение', 'сообщения', 'сообщений'), 80, 1100, 96, { a: 'left', c: k });
    text(g, `за ${num(d.talk)} ${dn(d.talk)}`, 80, 1230, 76, { a: 'left', c: k }); if (d.streak) text(g, `Серия: ${d.streak} ${dn(d.streak)}`, 80, 1330, 56, { a: 'left', c: k, w: 600 }); foot(g, d, k, '#ffd9b0');
  } },
  { id: 'stats', name: 'Цифры', ok: () => true, async draw(g, d) {
    soot(g, 300); g.drawImage(await flameImg(), 620, 170, 480, 480); face(g, d.me, d.name, 160, 400, 86); face(g, d.other, d.peer, 316, 400, 86); text(g, `${d.name} и ${d.peer}`, 80, 590, 56, { a: 'left', w: 700, max: 620 });
    const rows = [[d.streak, dn(d.streak) + ' подряд'], [d.best, 'рекорд серии'], ...(d.msgs ? [[d.msgs, word(d.msgs, 'сообщение', 'сообщения', 'сообщений')]] : []), [d.talk, dn(d.talk) + ' общаемся']]; const st = 860 / rows.length;
    rows.forEach(([n, t], i) => { const y = 800 + i * st; const w = text(g, num(n), 80, y, 150, { a: 'left', c: i ? BONE : '#ff8f45', max: 640 }); text(g, t, 80 + w + 30, y, 50, { a: 'left', w: 500, c: '#c4b3aa', max: 940 - w - 40 }); }); foot(g, d, '#ff7a2f', '#1c0f08', 1620);
  } },
  { id: 'ice', name: 'Лёд', ok: () => true, async draw(g, d) {
    const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#dff0f8'); b.addColorStop(1, '#79aecb'); g.fillStyle = b; g.fillRect(0, 0, W, H); const k = '#0d2b3c';
    text(g, d.lost ? 'Мы замёрзли' : 'Не дай нам замёрзнуть', W / 2, 400, 92, { c: k }); names(g, d, 480, '#2d5870');
    const c = await snapCube(d.pic, 900, d.lost ? .9 : .5); if (c) g.drawImage(c, 65, 470, 950, 950);
    text(g, d.lost ? `Серия была ${d.lost.n} ${dn(d.lost.n)}` : `Огонёк горит ${d.streak} ${dn(d.streak)}`, W / 2, 1440, 60, { c: k, w: 700 }); foot(g, d, k, '#dff0f8', 1590);
  } }
];
export async function render(t, d) { const c = document.createElement('canvas'); c.width = W; c.height = H; await t.draw(c.getContext('2d'), d); return c; }
