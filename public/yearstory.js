import { L as $t, form, locale } from './lang.js';
/* Шаблоны «Итоги года», 1080×1920. Полоса 1370–1510 пустая: туда Telegram ставит стикер-ссылку, а без Premium стоит наша плашка с именем бота.
   Верхние 230 пикселей без важного: там интерфейс сторис */
const W = 1080, H = 1920, C = W / 2, RND = 'ui-rounded,"SF Pro Rounded",Inter,system-ui,Roboto,sans-serif';
const word = (n, a, b, c) => { const x = n % 10, y = n % 100; return form(n, a, b, c); };
const num = n => Math.round(n).toLocaleString(locale()).replace(/\s/g, '\u2009'), dn = n => word(n, $t('день'), $t('дня'), $t('дней')), sms = n => word(n, $t('сообщение'), $t('сообщения'), $t('сообщений'));
const MON = [$t('января'), $t('февраля'), $t('марта'), $t('апреля'), $t('мая'), $t('июня'), $t('июля'), $t('августа'), $t('сентября'), $t('октября'), $t('ноября'), $t('декабря')], MO = [$t('Янв'), $t('Фев'), $t('Мар'), $t('Апр'), $t('Май'), $t('Июн'), $t('Июл'), $t('Авг'), $t('Сен'), $t('Окт'), $t('Ноя'), $t('Дек')];
const rnd = (i, k = .6180) => (i * k) % 1;
function text(g, s, x, y, size, o = {}) {
  let k = size; do { g.font = `${o.w || 800} ${k}px ${RND}`; if (g.measureText(s).width <= (o.max || 920)) break; k -= 3; } while (k > 22);
  g.fillStyle = o.c || '#fff'; g.textAlign = o.a || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); return g.measureText(s).width;
}
function lin(g, st, x0 = 0, y0 = 0, x1 = 0, y1 = H) { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => l.addColorStop(Array.isArray(c) ? c[0] : i / (st.length - 1), Array.isArray(c) ? c[1] : c)); return l; }
const fill = (g, st) => { g.fillStyle = lin(g, st, 0, 0, W * .35, H); g.fillRect(0, 0, W, H); };
function spot(g, x, y, r, rgb, a) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${rgb},${a})`); l.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
/* Картинка с мягкой тенью. h — высота, (x, y) — середина низа */
function pic(g, im, x, y, h, rot = 0, sh = 'rgba(0,0,0,.28)') { if (!im) return; const w = h * im.naturalWidth / im.naturalHeight; g.save(); g.translate(x, y); g.rotate(rot); g.imageSmoothingQuality = 'high'; g.shadowColor = sh; g.shadowBlur = h * .09; g.shadowOffsetY = h * .035; g.drawImage(im, -w / 2, -h, w, h); g.restore(); }
function face(g, p, x, y, r, ring = '#fff', k = 9) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = r * .3; g.shadowOffsetY = r * .08; g.beginPath(); g.arc(x, y, r + k, 0, 7); g.fillStyle = ring; g.fill(); g.restore(); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  if (p?.img) { const m = p.img, s = Math.min(m.naturalWidth, m.naturalHeight); g.drawImage(m, (m.naturalWidth - s) / 2, (m.naturalHeight - s) / 2, s, s, x - r, y - r, 2 * r, 2 * r); }
  else { const h = [...(p?.name || '?')].reduce((a, c) => a + c.codePointAt(0), 0) % 6; g.fillStyle = lin(g, [['#ff885e', '#ff516a'], ['#ffcd6a', '#ffa85c'], ['#82b1ff', '#665fff'], ['#a0de7e', '#54cb68'], ['#53edd6', '#28c9b7'], ['#e0a2f3', '#d669ed']][h], 0, y - r, 0, y + r); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.fillStyle = '#fff'; g.font = `700 ${r}px ${RND}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(([...(p?.name || '').trim()][0] || '?').toUpperCase(), x, y + r * .05); }
  g.restore();
}
function foot(g, d, bg, fg) { if (d.nolink) return; g.font = `700 44px ${RND}`; const s = '@' + d.bot, w = g.measureText(s).width + 110; box(g, C - w / 2, 1394, w, 92, 46, bg); text(g, s, C, 1455, 44, { w: 700, c: fg }); }
/* Пузырь сообщения с хвостиком. out — исходящее, хвостик справа */
function bubble(g, x, y, w, h, r, c, out) {
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  if (out) { g.lineTo(x + w, y + h - r * .55); g.quadraticCurveTo(x + w + 2, y + h - 6, x + w + r * .5, y + h); g.quadraticCurveTo(x + w - r * .1, y + h + 3, x + w - r * .42, y + h - r * .16); g.quadraticCurveTo(x + w - r * .7, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); }
  else { g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x + r * .7, y + h, x + r * .42, y + h - r * .16); g.quadraticCurveTo(x + r * .1, y + h + 3, x - r * .5, y + h); g.quadraticCurveTo(x - 2, y + h - 6, x, y + h - r * .55); }
  if (out) g.lineTo(x, y + r); else g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); g.fillStyle = c; g.fill();
}
function sparks(g, n, c, a = .8) { g.fillStyle = c; for (let i = 1; i <= n; i++) { const x = rnd(i, .7548777) * W, y = rnd(i, .5698403) * H, r = 5 + 17 * Math.pow(rnd(i), 2); g.globalAlpha = a * (.25 + .75 * rnd(i, .37)); g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); } g.globalAlpha = 1; }
const plus = (n, p) => num(n) + (p ? '+' : '');
const HUE = [['#ffb52e', 'gold'], ['#ff5fa8', 'pinko'], ['#48b4ff', 'blue'], ['#a678ff', 'violet'], ['#35e0c0', 'mint']];
/* Когда человек пишет чаще всего: лучшие три часа подряд */
const peakHour = h => { let b = 0, m = -1; for (let i = 0; i < 24; i++) { const s = h[(i + 23) % 24] + h[i] * 1.5 + h[(i + 1) % 24]; if (s > m) { m = s; b = i; } } return b; };
const TYPE = h => h < 5 || h >= 23 ? [$t('Я полуночник'), 'sleep', ['#1b1b5e', '#3a2a8c', '#0c0b33'], '#8fa4ff'] : h < 11 ? [$t('Я жаворонок'), 'gold', ['#ffcf4d', '#ff9f3f', '#ff7a4a'], '#fff'] : h < 17 ? [$t('Я дневной человек'), 'mint', ['#22b8e6', '#1f8fe0', '#2563d9'], '#eafcff'] : [$t('Я вечерний человек'), 'pinko', ['#ff7f66', '#d9468f', '#6b2fa8'], '#ffe3ef'];

export const YEAR = [
  { id: 'cover', name: $t('Обложка'), ok: () => true, draw(g, d) {
    fill(g, ['#2aa5ff', '#5b5bff', '#c044e8', '#ff5d8f']); spot(g, 180, 380, 620, '140,240,255', .55); spot(g, 960, 1500, 760, '255,190,90', .5); sparks(g, 60, '#fff', .7);
    text(g, $t('Мой год'), 84, 315, 104, { a: 'left' }); text(g, d.n ? $t('в Telegram') : $t('с Серийчиком'), 84, 412, 104, { a: 'left', c: 'rgba(255,255,255,.72)' });
    const y = String(d.year); g.save(); g.shadowColor = 'rgba(50,10,120,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 18; g.font = `900 600px ${RND}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = Math.max(g.measureText(y.slice(0, 2)).width, g.measureText(y.slice(2)).width), k = Math.min(1.25, 930 / w); g.translate(C, 0); g.scale(k, 1); g.fillStyle = '#fff'; g.fillText(y.slice(0, 2), 0, 900); g.fillStyle = 'rgba(255,255,255,.93)'; g.fillText(y.slice(2), 0, 1345); g.restore();
    pic(g, d.art.fire, 560, 1175, 560, .05, 'rgba(60,0,60,.45)'); text(g, d.name, C, 1630, 72, { max: 900 }); foot(g, d, '#fff', '#5a35d8');
  } },
  { id: 'msgs', name: $t('Сообщения'), ok: d => d.n > 0, draw(g, d) {
    fill(g, ['#7fd4ff', '#38a1ff', '#2168f3']); spot(g, 860, 300, 620, '255,255,255', .4); for (let i = 1; i < 15; i++) { g.save(); g.globalAlpha = .13 + .1 * rnd(i, .37); const w = 130 + 170 * rnd(i), x = rnd(i, .7548777) * (W + 100) - 100, y = rnd(i, .5698403) * H; bubble(g, x, y, w, 74, 36, '#fff', i % 2); g.restore(); }
    text(g, $t('За год у меня'), 84, 345, 88, { a: 'left' });
    pic(g, d.art.half, 820, 556, 330, .08, 'rgba(0,40,120,.35)'); g.save(); g.shadowColor = 'rgba(0,40,120,.35)'; g.shadowBlur = 60; g.shadowOffsetY = 22; bubble(g, 84, 520, 880, 400, 96, '#fff', true); g.restore(); text(g, plus(d.n, d.plus), 150, 755, 250, { a: 'left', c: '#1668e8', w: 900, max: 750 }); text(g, sms(d.n), 156, 855, 78, { a: 'left', c: '#4d6b93' });
    const o = d.n - d.me, p = Math.max(.24, Math.min(.76, d.me / d.n)), L = 912; box(g, 84, 1010, L * p - 6, 128, 40, '#0d3fae'); box(g, 84 + L * p + 6, 1010, L * (1 - p) - 6, 128, 40, 'rgba(255,255,255,.94)'); text(g, num(d.me), 84 + (L * p - 6) / 2, 1096, 62, { max: L * p - 40 }); text(g, num(o), 84 + L * p + 6 + (L * (1 - p) - 6) / 2, 1096, 62, { c: '#1668e8', max: L * (1 - p) - 40 });
    text(g, $t('от меня'), 96, 1200, 46, { a: 'left', w: 700 }); text(g, $t('мне'), 984, 1200, 46, { a: 'right', w: 700 }); text(g, $t`Это ${num(d.n / Math.max(1, d.days))} в день`, 84, 1310, 60, { a: 'left' }); foot(g, d, '#fff', '#1668e8');
  } },
  { id: 'friend', name: $t('Друг года'), ok: d => d.top.length > 0, draw(g, d) {
    const f = d.top[0]; fill(g, ['#ff9ac4', '#ff4f8f', '#d61f6d']); g.save(); g.translate(C, 760); for (let i = 0; i < 28; i++) { g.rotate(Math.PI / 14); g.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,0)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-170, -1500); g.lineTo(170, -1500); g.fill(); } g.restore(); spot(g, C, 760, 620, '255,235,200', .55); sparks(g, 34, '#fff', .8);
    text(g, $t('Мой человек года'), C, 345, 96); face(g, f, C, 735, 300, '#fff', 16); pic(g, d.art.pink, 848, 1075, 330, .14, 'rgba(120,0,60,.4)');
    text(g, f.name, C, 1190, 116, { w: 900 }); text(g, `${plus(f.n, f.plus)} ${sms(f.n)}`, C, 1275, 60, { w: 700 }); text(g, $t`Общались ${num(f.days)} ${dn(f.days)}`, C, 1345, 50, { w: 600, c: 'rgba(255,255,255,.85)' }); foot(g, d, '#fff', '#d61f6d');
  } },
  { id: 'top', name: $t('Мой топ'), ok: d => d.top.length > 1, draw(g, d) {
    fill(g, ['#40208f', '#28125f', '#130833']); spot(g, 940, 420, 700, '255,90,200', .35); spot(g, 60, 1250, 700, '70,130,255', .38); const l = d.top.slice(0, 5), m = l[0].n; text(g, $t('С кем я на связи'), 84, 345, 96, { a: 'left' });
    const st = Math.min(230, 930 / l.length), h = Math.min(160, st - 26), y0 = 420 + (930 - st * l.length) / 2;
    l.forEach((f, i) => { const y = y0 + i * st, w = Math.max(400, 912 * (.36 + .64 * f.n / m)), c = HUE[i][0]; g.save(); g.shadowColor = c + '66'; g.shadowBlur = 40; box(g, 84, y, w, h, h / 2, lin(g, [c + '99', c], 84, 0, 84 + w, 0)); g.restore(); face(g, f, 84 + h / 2, y + h / 2, h / 2 - 12, '#fff', 5);
      text(g, f.name, 84 + h + 20, y + h * .47, 50, { a: 'left', c: '#170a3a', max: w - h - 60 }); text(g, plus(f.n, f.plus), 84 + h + 20, y + h * .8, 46, { a: 'left', w: 700, c: 'rgba(23,10,58,.78)', max: w - h - 60 }); }); pic(g, d.art.gold, 890, y0 + st * l.length - 20, 260, .1); foot(g, d, '#fff', '#28125f');
  } },
  { id: 'run', name: $t('Серия'), ok: d => d.run?.n > 1, draw(g, d) {
    const r = d.run; fill(g, ['#ffd35a', '#ff9a34', '#ff5a24']); spot(g, C, 1000, 760, '255,246,190', .75); for (let i = 1; i < 40; i++) { const z = rnd(i); g.globalAlpha = .25 + .5 * z; g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(rnd(i, .7548777) * W, rnd(i, .5698403) * H, 3 + 8 * z, 0, 7); g.fill(); } g.globalAlpha = 1; const k = '#4a1206';
    text(g, $t('Самая долгая серия'), C, 335, 88, { c: k }); text(g, num(r.n), C, 720, 430, { c: k, w: 900, max: 900 }); text(g, $t`${dn(r.n)} подряд`, C, 820, 84, { c: k }); pic(g, d.art.fire, C, 1235, 370, 0, 'rgba(140,40,0,.4)'); text(g, $t`Писали друг другу каждый день: я и ${r.name}`, C, 1320, 48, { w: 700, c: '#5f1a08', max: 940 }); foot(g, d, k, '#ffd98a');
  } },
  { id: 'heat', name: $t('Год по дням'), ok: d => d.days > 1, draw(g, d) {
    fill(g, ['#141a2e', '#0b0e1c', '#05060d']); spot(g, 880, 520, 760, '255,110,40', .26); text(g, $t('Мой год по дням'), 84, 335, 92, { a: 'left' }); text(g, $t`Общение было ${num(d.days)} ${dn(d.days)} из ${d.past}`, 84, 405, 46, { a: 'left', w: 600, c: '#ffb27a' });
    const cw = 25.6, ch = 70, x0 = 196, y0 = 478, s = [...d.heat].filter(Boolean).sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))] || 1, lv = [q(.25), q(.55), q(.85)], col = ['#5a2418', '#a83a1a', '#ff7426', '#ffd257'];
    for (let m = 0; m < 12; m++) { text(g, MO[m], 84, y0 + m * ch + 40, 40, { a: 'left', w: 700, c: 'rgba(255,255,255,.62)' }); const last = new Date(Date.UTC(d.year, m + 1, 0)).getUTCDate(), off = (Date.UTC(d.year, m, 1) - Date.UTC(d.year, 0, 1)) / 864e5; for (let j = 0; j < last; j++) { const v = d.heat[off + j] || 0; g.fillStyle = v ? col[v <= lv[0] ? 0 : v <= lv[1] ? 1 : v <= lv[2] ? 2 : 3] : off + j < d.past ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.03)'; g.beginPath(); g.roundRect(x0 + j * cw, y0 + m * ch, cw - 4.6, 54, 8); g.fill(); } }
    foot(g, d, '#ff7426', '#1c0a02'); pic(g, d.art.fire, 890, 1845, 300, .1); text(g, $t('Чем ярче, тем больше'), 84, 1700, 50, { a: 'left', w: 700, c: '#ffd257' }); text(g, $t('мы переписывались'), 84, 1762, 50, { a: 'left', w: 700, c: '#ffd257' });
  } },
  { id: 'hour', name: $t('Моё время'), ok: d => d.h.some(Boolean), draw(g, d) {
    const p = peakHour(d.h), [t, a, bg, c] = TYPE(p), m = Math.max(...d.h), y = 780; fill(g, bg); spot(g, C, y, 640, '255,255,255', .2); sparks(g, p < 5 || p >= 23 ? 90 : 30, '#fff', .7); text(g, t, C, 345, 100);
    g.lineCap = 'round'; for (let i = 0; i < 24; i++) { const an = i / 24 * 2 * Math.PI - Math.PI / 2, v = d.h[i] / m, r0 = 232, r1 = r0 + 14 + 128 * v; g.lineWidth = 40; g.strokeStyle = i === p ? '#fff' : c; g.globalAlpha = i === p ? 1 : .32 + .5 * v; g.beginPath(); g.moveTo(C + Math.cos(an) * r0, y + Math.sin(an) * r0); g.lineTo(C + Math.cos(an) * r1, y + Math.sin(an) * r1); g.stroke(); } g.globalAlpha = 1;
    pic(g, d.art[a], C, y + 165, 340); text(g, `${p}:00`, C, 1275, 130, { w: 900 }); text(g, $t('в это время я пишу чаще всего'), C, 1342, 48, { w: 600, c: 'rgba(255,255,255,.88)' }); foot(g, d, '#fff', bg[2] === '#0c0b33' ? '#2a1f78' : '#31204f');
  } },
  { id: 'peak', name: $t('Главный день'), ok: d => d.peak?.n > 9, draw(g, d) {
    const x = new Date(Date.UTC(d.year, 0, 1 + d.peak.day)); fill(g, ['#c9f3df', '#5fd6a4', '#149a74']); spot(g, 220, 300, 620, '255,255,255', .6); text(g, $t('Самый болтливый'), C, 335, 92, { c: '#06402f' }); text(g, $t('день года'), C, 428, 92, { c: '#06402f' });
    g.save(); g.translate(C, 832); g.rotate(-.045); g.shadowColor = 'rgba(0,60,40,.4)'; g.shadowBlur = 70; g.shadowOffsetY = 28; box(g, -300, -290, 600, 640, 56, '#d9e8e1'); g.shadowBlur = 20; g.shadowOffsetY = 8; box(g, -300, -310, 600, 640, 56, '#fff'); g.shadowColor = 'transparent'; g.beginPath(); g.roundRect(-300, -310, 600, 168, [56, 56, 0, 0]); g.fillStyle = lin(g, ['#ff5b52', '#e8333c'], 0, -310, 0, -142); g.fill(); for (const q of [-160, 160]) { g.fillStyle = '#b81f2b'; g.beginPath(); g.arc(q, -262, 20, 0, 7); g.fill(); box(g, q - 11, -356, 22, 100, 11, '#eef3f1'); } text(g, MON[x.getUTCMonth()], 0, -178, 84, { max: 500 }); text(g, String(x.getUTCDate()), 0, 218, 400, { c: '#15231d', w: 900 }); text(g, [$t('воскресенье'), $t('понедельник'), $t('вторник'), $t('среда'), $t('четверг'), $t('пятница'), $t('суббота')][x.getUTCDay()], 0, 290, 48, { c: '#7c8b85', w: 600 }); g.restore();
    pic(g, d.art.green, 890, 1200, 340, .12, 'rgba(0,60,40,.4)'); text(g, `${num(d.peak.n)} ${sms(d.peak.n)}`, C, 1335, 84, { c: '#fff' }); foot(g, d, '#06402f', '#c9f3df');
  } },
  { id: 'media', name: $t('Голосом'), ok: d => d.voice + d.circle + d.photo > 0, draw(g, d) {
    fill(g, ['#8f6bff', '#6a3df0', '#3a1aa8']); spot(g, 960, 260, 640, '255,170,240', .5); text(g, $t('Не только текст'), C, 335, 96); const L = [d.voice && 'v', d.circle && 'c', d.photo && 'p'].filter(Boolean), st = 960 / L.length; const sh = f => { g.save(); g.shadowColor = 'rgba(25,5,90,.4)'; g.shadowBlur = 46; g.shadowOffsetY = 16; f(); g.restore(); };
    L.forEach((k, i) => { const y = 400 + st * i + st / 2, right = i % 2, tx = right ? 84 : 480, big = (n, s) => { text(g, num(n), tx, y + 24, 128, { a: 'left', w: 900, max: 500 }); text(g, s, tx, y + 86, 48, { a: 'left', w: 600, c: 'rgba(255,255,255,.85)', max: 500 }); }, x = right ? 800 : 262;
      if (k === 'v') { sh(() => bubble(g, x - 170, y - 74, 340, 148, 60, '#fff', right)); g.fillStyle = '#6a3df0'; g.beginPath(); g.arc(x - 100, y, 42, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 112, y - 20); g.lineTo(x - 78, y); g.lineTo(x - 112, y + 20); g.fill(); for (let j = 0; j < 13; j++) { const h = 14 + 62 * Math.abs(Math.sin(j * 1.7) * Math.cos(j * .6)); box(g, x - 40 + j * 14.500, y - h / 2, 8, h, 4, j < 6 ? '#6a3df0' : '#c9b8ff'); } big(d.voice, word(d.voice, $t('голосовое'), $t('голосовых'), $t('голосовых'))); }
      if (k === 'c') { sh(() => { g.fillStyle = lin(g, ['#ffd257', '#ff7a3d'], 0, y - 140, 0, y + 140); g.beginPath(); g.arc(x, y, 138, 0, 7); g.fill(); }); g.save(); g.beginPath(); g.arc(x, y, 138, 0, 7); g.clip(); pic(g, d.art.red, x, y + 118, 236); g.restore(); g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 154, -1.57, 2.7); g.stroke(); big(d.circle, word(d.circle, $t('кружок'), $t('кружка'), $t('кружков'))); }
      if (k === 'p') { for (const [r, c] of [[-.17, ['#ffb0d0', '#ff6f9f']], [.09, ['#8fe3ff', '#3a9bff']]]) { g.save(); g.translate(x, y); g.rotate(r); sh(() => box(g, -112, -128, 224, 256, 24, '#fff')); box(g, -94, -110, 188, 182, 14, lin(g, c, 0, -110, 0, 72)); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(42, -62, 22, 0, 7); g.fill(); g.beginPath(); g.moveTo(-94, 72); g.lineTo(-94, 26); g.lineTo(-34, -32); g.lineTo(24, 26); g.lineTo(52, 2); g.lineTo(94, 40); g.lineTo(94, 72); g.fill(); g.restore(); } big(d.photo, $t('фото')); } }); foot(g, d, '#fff', '#4a25c4');
  } },
  { id: 'flames', name: $t('Огоньки'), ok: d => d.flames > 0, draw(g, d) {
    fill(g, ['#ff8a3d', '#f0402e', '#a3123a']); spot(g, C, 700, 700, '255,226,130', .6); sparks(g, 40, '#ffe9b0', .7); const l = ['gold', 'pinko', 'blue', 'violet', 'mint', 'green'].slice(0, Math.min(6, d.flames - 1)); l.forEach((k, i) => { const s = i % 2 ? 1 : -1, r = Math.floor(i / 2); pic(g, d.art[k], C + s * (300 + r * 40), 790 - r * 185 + (s > 0 ? 24 : 0), 236 - r * 34, s * .1); }); pic(g, d.art.fire, C, 860, 540, 0, 'rgba(120,10,0,.45)');
    text(g, String(d.flames), C, 1120, 250, { w: 900 }); text(g, $t`${word(d.flames, $t('огонёк'), $t('огонька'), $t('огоньков'))} с близкими`, C, 1212, 76); if (d.best > 1) text(g, $t`Рекорд: ${num(d.best)} ${dn(d.best)} подряд`, C, 1300, 52, { w: 600, c: '#ffe0bd' }); foot(g, d, '#fff', '#c42333');
  } },
  { id: 'toys', name: $t('Ёлка'), ok: d => d.toys > 0, draw(g, d) {
    fill(g, ['#1f6fd0', '#0f3f95', '#081c4e']); spot(g, C, 760, 700, '120,220,255', .5); sparks(g, 100, '#fff', .75); text(g, $t('На моей ёлке'), C, 335, 92); pic(g, d.art.tree, C, 1130, 740, 0, 'rgba(0,10,50,.5)'); text(g, `${num(d.toys)} ${word(d.toys, $t('подарок'), $t('подарка'), $t('подарков'))}`, C, 1270, 118, { w: 900 }); text(g, $t('от друзей'), C, 1342, 52, { w: 600, c: '#bfe2ff' }); foot(g, d, '#fff', '#0f3f95');
  } },
  { id: 'sum', name: $t('Всё вместе'), ok: d => d.n > 0 && d.top.length > 0, draw(g, d) {
    fill(g, ['#ff5d8f', '#c044e8', '#5b5bff', '#2aa5ff']); sparks(g, 40, '#fff', .6); g.save(); g.shadowColor = 'rgba(40,0,90,.45)'; g.shadowBlur = 80; g.shadowOffsetY = 30; box(g, 84, 250, 912, 1096, 72, '#fff'); g.restore(); const k = '#1b1230', s = '#7d7492';
    text(g, $t`Мой ${d.year}`, 144, 384, 112, { a: 'left', c: k, w: 900, max: 560 }); pic(g, d.art.fire, 850, 420, 270, .1, 'rgba(255,90,0,.3)');
    const cell = (x, y, w, n, t, c, bg) => { box(g, x, y, w, 196, 40, bg); text(g, n, x + 32, y + 104, 84, { a: 'left', c, w: 900, max: w - 60 }); text(g, t, x + 32, y + 160, 38, { a: 'left', w: 600, c: s, max: w - 60 }); };
    const f = d.top[0], q = 392; cell(144, 450, 792, plus(d.n, d.plus), sms(d.n), '#1668e8', '#eaf3ff'); cell(144, 662, q, num(d.days), $t`${dn(d.days)} на связи`, '#e2571a', '#fff1e6'); cell(144 + q + 8, 662, q, d.run?.n > 1 ? num(d.run.n) : num(d.chats), d.run?.n > 1 ? $t`${dn(d.run.n)} подряд` : $t('собеседников'), '#d61f6d', '#ffecf4');
    cell(144, 874, q, `${peakHour(d.h)}:00`, $t('моё время'), '#5a35d8', '#f1ecff'); cell(144 + q + 8, 874, q, num(d.voice + d.circle), $t('голосовых и кружков'), '#0d8a68', '#e6faf3');
    box(g, 144, 1086, 792, 208, 40, '#f6f3fb'); face(g, f, 246, 1190, 70, '#ff5d8f', 7); text(g, f.name, 346, 1184, 62, { a: 'left', c: k, max: 550 }); text(g, $t('Мой человек года'), 346, 1240, 40, { a: 'left', c: s, w: 600 }); foot(g, d, '#fff', '#8a3ae0');
  } }
];
export function paintYear(t, d) { const c = document.createElement('canvas'); c.width = W; c.height = H; t.draw(c.getContext('2d'), d); return c; }
const ART = ['fire', 'gold', 'red', 'pink', 'pinko', 'violet', 'blue', 'mint', 'green', 'sleep', 'half', 'tree']; let art;
export const loadArt = () => art ||= Promise.all(ART.map(async k => { const m = new Image(); m.src = `/year/${k}.webp`; await m.decode(); return [k, m]; })).then(Object.fromEntries).catch(e => { art = null; throw e; });
