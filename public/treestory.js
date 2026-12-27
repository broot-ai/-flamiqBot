import { L as $t, form } from './lang.js';
/* Шаблоны сторис с ёлкой, 1080×1920. Telegram ставит стикер-ссылку по центру на высоте 1440 (занимает 1400–1480):
   полоса 1370–1510 во всех шаблонах пустая. Без Premium стикера нет, и там стоит наша плашка с именем бота */
const W = 1080, H = 1920, C = W / 2, RND = 'ui-rounded,"SF Pro Rounded",system-ui,Roboto,sans-serif', SERIF = '"New York",ui-serif,Georgia,"Noto Serif",serif';
export const FREE = [1370, 1510];
const rnd = (i, k = .6180) => (i * k) % 1;
const word = (n, a, b, c) => { const x = n % 10, y = n % 100; return form(n, a, b, c); };
const gifts = n => `${n} ${word(n, $t('подарок'), $t('подарка'), $t('подарков'))}`;
function text(g, s, x, y, size, o = {}) {
  let k = size; do { g.font = `${o.i ? 'italic ' : ''}${o.w || 800} ${k}px ${o.f || RND}`; if (g.measureText(s).width <= (o.max || 940)) break; k -= 3; } while (k > 22);
  g.fillStyle = o.c || '#fff'; g.textAlign = o.a || 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}
function grad(g, stops, x0 = 0, y0 = 0, x1 = 0, y1 = H) { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, c]) => l.addColorStop(p, c)); return l; }
function fill(g, stops) { g.fillStyle = grad(g, stops); g.fillRect(0, 0, W, H); }
function spot(g, x, y, r, rgb, a) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${rgb},${a})`); l.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = l; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
function flakes(g, d, n, a = 1, big = 34, box = [0, 0, W, H]) { for (let i = 1; i <= n; i++) { const z = Math.pow(rnd(i), 1.7), r = 5 + big * z; g.save(); g.globalAlpha = a * (.3 + .6 * z); g.translate(box[0] + rnd(i, .7548777) * box[2], box[1] + rnd(i, .5698403) * box[3]); g.rotate(i); g.scale(1, .65 + .35 * rnd(i, .37)); g.drawImage(d.flakes[i % 4], -r, -r, 2 * r, 2 * r); g.restore(); } }
/* Ёлка занимает в своём квадрате высоту .04–.93. bottom — где стоит ствол */
function tree(g, d, s, bottom, x = C) { g.imageSmoothingQuality = 'high'; if (d.tree) g.drawImage(d.tree, x - s / 2, bottom - s * .925, s, s); }
function foot(g, d, bg, fg) { if (d.nolink) return; g.font = `700 44px ${RND}`; const w = g.measureText('@' + d.bot).width + 110; g.fillStyle = bg; g.beginPath(); g.roundRect(C - w / 2, 1394, w, 92, 46); g.fill(); text(g, '@' + d.bot, C, 1455, 44, { w: 700, c: fg }); }
const under = d => d.n ? gifts(d.n) + $t(' от друзей') : $t('Ждёт первый подарок');

export const TREES = [
  { id: 'night', name: $t('Вечер'), draw(g, d) {
    fill(g, [[0, '#241a4d'], [.5, '#3b1d45'], [1, '#0b0612']]); spot(g, 250, 700, 640, '86,92,230', .42); spot(g, 860, 900, 640, '210,70,150', .42); flakes(g, d, 80);
    text(g, $t('Моя ёлка'), C, 335, 104); text(g, under(d), C, 412, 48, { w: 600, c: 'rgba(255,255,255,.78)' }); tree(g, d, 950, 1350); foot(g, d, '#fff', '#241a4d');
  } },
  { id: 'globe', name: $t('Снежный шар'), draw(g, d) {
    fill(g, [[0, '#0e2a5c'], [.55, '#2d6fb7'], [1, '#0d2147']]); spot(g, C, 760, 760, '160,215,255', .5); flakes(g, d, 46, .55, 26);
    const y = 745, R = 430;
    /* подставка */
    g.save(); g.shadowColor = 'rgba(3,14,40,.55)'; g.shadowBlur = 60; g.shadowOffsetY = 26; g.fillStyle = grad(g, [[0, '#d8433b'], [.5, '#b3221f'], [1, '#7c1216']], 0, 1080, 0, 1350); g.beginPath(); g.moveTo(262, 1090); g.lineTo(818, 1090); g.quadraticCurveTo(842, 1230, 890, 1300); g.quadraticCurveTo(900, 1345, 850, 1348); g.lineTo(230, 1348); g.quadraticCurveTo(180, 1345, 190, 1300); g.quadraticCurveTo(238, 1230, 262, 1090); g.fill(); g.restore();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(222, 1296, 636, 7); text(g, $t('Ёлка: ') + d.name, C, 1262, 68, { max: 520, c: '#ffe3a8' });
    /* стекло, снег внутри, ёлка */
    g.save(); g.beginPath(); g.arc(C, y, R, 0, 7); g.clip(); const s = g.createRadialGradient(C, y - 60, 40, C, y, R); s.addColorStop(0, '#d9f1ff'); s.addColorStop(.7, '#8cc6ee'); s.addColorStop(1, '#4b8fcb'); g.fillStyle = s; g.fillRect(C - R, y - R, 2 * R, 2 * R);
    g.fillStyle = '#d3e9fa'; g.beginPath(); g.ellipse(C - 170, y + 420, 420, 190, 0, 0, 7); g.fill(); g.fillStyle = '#f4fbff'; g.beginPath(); g.ellipse(C + 80, y + 440, 520, 190, 0, 0, 7); g.fill(); tree(g, d, 760, y + 330); flakes(g, d, 60, .95, 15, [C - R, y - R, 2 * R, 2 * R]); g.restore();
    g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(C, y, R - 4, 0, 7); g.stroke(); g.lineCap = 'round'; g.lineWidth = 26; g.strokeStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.arc(C, y, R - 52, 3.55, 4.25); g.stroke(); g.beginPath(); g.arc(C, y, R - 52, 4.42, 4.47); g.stroke();
    text(g, under(d), C, 268, 60, { w: 700 }); foot(g, d, '#fff', '#12356d');
  } },
  { id: 'forest', name: $t('Лес'), draw(g, d) {
    fill(g, [[0, '#7fb6e6'], [.42, '#cfe6f6'], [.62, '#fbe3d3'], [1, '#e9f3fb']]); spot(g, 800, 470, 420, '255,244,214', .95); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(800, 470, 74, 0, 7); g.fill();
    const pine = (x, y, h, c) => { g.fillStyle = c; for (let k = 0; k < 4; k++) { const t = y - h + k * h * .2, w = h * (.13 + k * .075); g.beginPath(); g.moveTo(x, t); g.lineTo(x + w, t + h * .34); g.quadraticCurveTo(x, t + h * .27, x - w, t + h * .34); g.fill(); } };
    for (let i = 1; i < 26; i++) pine(i * 46 - 60, 1080 + 40 * Math.sin(i * 1.3), 190 + 120 * rnd(i), '#9fc0d9'); g.fillStyle = '#dcebf6'; g.beginPath(); g.moveTo(0, 1090); g.quadraticCurveTo(300, 1010, 620, 1085); g.quadraticCurveTo(880, 1140, W, 1060); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (const [x, h] of [[70, 420], [190, 300], [905, 330], [1015, 470]]) pine(x, 1215, h, '#5f8fae');
    g.fillStyle = grad(g, [[0, '#ffffff'], [1, '#cfe2f1']], 0, 1150, 0, H); g.beginPath(); g.moveTo(0, 1230); g.quadraticCurveTo(260, 1150, 560, 1215); g.quadraticCurveTo(860, 1270, W, 1175); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = 'rgba(70,110,150,.28)'; g.beginPath(); g.ellipse(C, 1318, 330, 34, 0, 0, 7); g.fill(); tree(g, d, 930, 1330); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(C, 1344, 170, 22, 0, 0, 7); g.fill();
    text(g, $t('Моя ёлка'), C, 330, 104, { c: '#123a5c' }); text(g, under(d), C, 405, 48, { w: 600, c: '#2f5d80' }); flakes(g, d, 60, .95, 24); foot(g, d, '#123a5c', '#fff');
  } },
  { id: 'card', name: $t('Открытка'), draw(g, d) {
    fill(g, [[0, '#b71f26'], [1, '#7d0f19']]); g.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < 14; y++) for (let x = 0; x < 9; x++) { g.beginPath(); g.arc(x * 135 + (y % 2 ? 67 : 0), y * 142 + 30, 13, 0, 7); g.fill(); }
    g.save(); g.shadowColor = 'rgba(50,0,6,.55)'; g.shadowBlur = 70; g.shadowOffsetY = 26; g.fillStyle = '#fff8ec'; g.beginPath(); g.roundRect(92, 232, 896, 1118, 28); g.fill(); g.restore(); g.strokeStyle = '#c8973f'; g.lineWidth = 4; g.beginPath(); g.roundRect(120, 260, 840, 1062, 16); g.stroke();
    text(g, $t('С Новым годом!'), C, 400, 98, { f: SERIF, w: 700, i: 1, c: '#a31b22', max: 760 }); text(g, d.n ? $t`На моей ёлке ${gifts(d.n)}` : $t('Нарядите мою ёлку'), C, 470, 44, { f: SERIF, w: 500, c: '#6d5140', max: 760 }); tree(g, d, 830, 1290); foot(g, d, '#fff8ec', '#a31b22');
  } },
  { id: 'count', name: $t('До Нового года'), ok: d => d.left > 0, draw(g, d) {
    fill(g, [[0, '#ffcf5a'], [.6, '#ff9a3d'], [1, '#f0642c']]); spot(g, 780, 900, 700, '255,246,196', .75); const k = '#4a1408';
    text(g, String(d.left), 84, 660, 460, { a: 'left', c: k, max: 620 }); text(g, $t`${word(d.left, $t('день'), $t('дня'), $t('дней'))} до`, 96, 770, 84, { a: 'left', c: k }); text(g, $t('Нового'), 96, 865, 84, { a: 'left', c: k }); text(g, $t('года'), 96, 960, 84, { a: 'left', c: k });
    g.fillStyle = 'rgba(120,40,10,.25)'; g.beginPath(); g.ellipse(700, 1336, 270, 26, 0, 0, 7); g.fill(); tree(g, d, 900, 1345, 710); flakes(g, d, 34, .9, 26); text(g, d.n ? gifts(d.n) : $t('Повесь первый'), 96, 1085, 50, { a: 'left', w: 700, c: '#7c2a10', max: 330 }); foot(g, d, k, '#ffd98a');
  } },
  { id: 'gifts', name: $t('Мои подарки'), ok: d => d.big.length > 0, draw(g, d) {
    fill(g, [[0, '#0f6b4f'], [.55, '#0a4a3a'], [1, '#04261f']]); spot(g, C, 560, 700, '120,240,170', .3); tree(g, d, 470, 610); text(g, d.n === 1 ? $t('Мне подарили') : $t`Мне подарили ${d.n}`, C, 715, 84); const l = d.big.slice(0, 6), row = l.length < 4 ? [l] : l.length === 4 ? [l.slice(0, 2), l.slice(2)] : [l.slice(0, 3), l.slice(3)], h = row.length > 1 ? 292 : 480;
    row.forEach((r, j) => { const w = Math.min(420, (W - 120) / r.length), z = Math.min(w * .72, h * .66), y0 = 760 + j * (h + 8); r.forEach((x, i) => { const cx = C + (i - (r.length - 1) / 2) * w; g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.roundRect(cx - w / 2 + 10, y0, w - 20, h, 40); g.fill(); g.drawImage(x.img, cx - z / 2, y0 + 18, z, z); text(g, x.from, cx, y0 + h - 28, row.length > 1 ? 36 : 44, { w: 600, max: w - 60, c: '#d9f7e6' }); }); });
    foot(g, d, '#fff', '#0a4a3a');
  } },
  { id: 'photo', name: $t('Снимок'), draw(g, d) {
    fill(g, [[0, '#f3e4ff'], [.5, '#ffd9e6'], [1, '#ffeccf']]); for (let i = 1; i < 40; i++) { const x = rnd(i, .7548777) * W, y = rnd(i, .5698403) * H, r = 9 + 15 * rnd(i); g.fillStyle = ['#ff7a9c', '#8b7bff', '#ffb52e', '#37c78a'][i % 4]; g.save(); g.globalAlpha = .75; g.translate(x, y); g.rotate(i); i % 3 ? g.fillRect(-r, -r * .35, 2 * r, r * .7) : (g.beginPath(), g.arc(0, 0, r * .7, 0, 7), g.fill()); g.restore(); }
    g.save(); g.translate(C, 775); g.rotate(-.045); g.shadowColor = 'rgba(80,30,90,.35)'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-410, -520, 820, 1040, 14); g.fill(); g.shadowColor = 'transparent'; g.beginPath(); g.rect(-364, -474, 728, 800); g.clip(); g.fillStyle = grad(g, [[0, '#2b2a75'], [1, '#8a3f92']], 0, -474, 0, 326); g.fillRect(-364, -474, 728, 800); g.translate(-364, -474); flakes(g, d, 40, .8, 20, [0, 0, 728, 800]); tree(g, d, 800, 778, 364); g.restore();
    g.save(); g.translate(C, 775); g.rotate(-.045); text(g, $t('Моя ёлка'), 0, 428, 82, { f: SERIF, i: 1, w: 700, c: '#3a2350' }); text(g, under(d), 0, 484, 40, { f: SERIF, w: 500, c: '#7a6390' }); g.restore(); foot(g, d, '#3a2350', '#fff');
  } }
];
export function paintTree(t, d) { const c = document.createElement('canvas'); c.width = W; c.height = H; t.draw(c.getContext('2d'), d); return c; }
