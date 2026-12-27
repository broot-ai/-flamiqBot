import { L as $t, form } from './lang.js';
/* Вход в аккаунт: синяя шторка, белая карточка и бегущая дорожка знаков вокруг неё.
   Дорожка — только рисунок. Настоящий код и пароль в неё не попадают */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = () => ABC[crypto.getRandomValues(new Uint8Array(1))[0] % ABC.length];
export const X = $t('<button class="lgx" data-a="close" aria-label="Закрыть"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" aria-hidden="true"><path d="M2.500 2.500l11 11M13.500 2.500l-11 11"/></svg></button>');
export const frame = (card, under = '') => `${X}<div class="lgw"><canvas aria-hidden="true"></canvas><div class="lgc">${card}</div></div>${under ? `<div class="lgu">${under}</div>` : ''}`;
export const cells = n => $t`<label class="lgn">${'<i></i>'.repeat(n)}<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="60" aria-label="Код из Telegram, цифр: ${n}"></label>`;

let pulse = 0, mood = '';
/* Волна света по дорожке: на каждую цифру и на ответ Telegram */
export const beat = m => { pulse = performance.now(); mood = m || ''; };
export function track(box) {
  const c = box.querySelector('canvas'), card = box.querySelector('.lgc'), g = c.getContext('2d'), GAP = 17; const ink = getComputedStyle(box).getPropertyValue('--trk').trim() || '10,52,160,.42'; let W = 0, H = 0, L = 0, n = 0, T = [], R = 0, w = 0, h = 0, last = 0, off = 0, flip = 0; pulse = 0;
  const size = () => {
    const d = Math.min(3, devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    w = card.offsetWidth + GAP * 2; h = card.offsetHeight + GAP * 2; R = 30 + GAP; L = 2 * (w + h) - 8 * R + 2 * Math.PI * R; n = Math.round(L / 9.6 / 5) * 5; while (T.length < n) T.push(T.length % 5 === 4 ? ' ' : rnd()); T.length = n; if (calm) draw(0);
  };
  /* Точка на скруглённом прямоугольнике и поворот буквы в ней, по часовой стрелке */
  const at = s => {
    s = ((s % L) + L) % L; const a = w - 2 * R, b = h - 2 * R, q = Math.PI * R / 2, x0 = (W - w) / 2, y0 = (H - h) / 2;
    const arc = (cx, cy, from, t) => { const k = from + t / R; return [cx + R * Math.cos(k), cy + R * Math.sin(k), k + Math.PI / 2]; };
    if (s < a) return [x0 + R + s, y0, 0]; s -= a; if (s < q) return arc(x0 + w - R, y0 + R, -Math.PI / 2, s); s -= q;
    if (s < b) return [x0 + w, y0 + R + s, Math.PI / 2]; s -= b; if (s < q) return arc(x0 + w - R, y0 + h - R, 0, s); s -= q;
    if (s < a) return [x0 + w - R - s, y0 + h, Math.PI]; s -= a; if (s < q) return arc(x0 + R, y0 + h - R, Math.PI / 2, s); s -= q;
    if (s < b) return [x0, y0 + h - R - s, -Math.PI / 2]; s -= b; return arc(x0 + R, y0 + R, Math.PI, s);
  };
  function draw(t) {
    g.clearRect(0, 0, W, H); g.font = '700 12.500px ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const age = (t - pulse) / 1000, on = pulse && age < 1.5, head = age / 1.1, tone = mood === 'bad' ? '255,120,120' : '255,255,255', rest = `rgba(${ink})`;
    for (let i = 0; i < n; i++) {
      if (T[i] === ' ') continue; const s = i * L / n + off, [x, y, a] = at(s); let k = 0; if (Math.hypot(x - 22, y - 22) < 31) continue; /* место под крестик */
      if (on) { const u = (((s - L * .5) % L) + L) % L / L, d = Math.min(u, 1 - u) * 2; k = Math.max(0, 1 - Math.abs(d - head) * 5) * Math.max(0, 1 - age / 1.5); if (mood) k = Math.max(k, Math.max(0, 1 - age / 1.5)); }
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = k > .02 ? `rgba(${tone},${.35 + .65 * k})` : rest; g.fillText(T[i], 0, 0); g.restore();
    }
  }
  function step(t) {
    if (!c.isConnected) return ro.disconnect(); requestAnimationFrame(step); if (document.hidden) return; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; off = (off + dt * 13) % L;
    if (t - flip > 110) { flip = t; const i = Math.floor(Math.random() * n); if (T[i] !== ' ') T[i] = rnd(); } draw(t);
  }
  const ro = new ResizeObserver(size); ro.observe(card); size(); if (!calm) requestAnimationFrame(step);
}

/* Клеточки кода: настоящее поле лежит поверх прозрачным, поэтому вставка и подсказка кода над клавиатурой работают */
export function codeField(box, done) {
  const f = box.querySelector('.lgn'), c = f.querySelector('input'), I = [...f.querySelectorAll('i')], p = box.querySelector('p'), hint = p?.textContent; let was = 0;
  const show = () => { const v = c.value; I.forEach((e, i) => { const s = v[i] || ''; if (e.textContent !== s) { e.textContent = s; e.className = s ? 'in' : ''; } e.classList.toggle('cur', document.activeElement === c && i === Math.min(v.length, I.length - 1) && v.length < I.length); }); if (v.length > was) beat(); was = v.length; };
  c.oninput = () => { const v = c.value.replace(/\D/g, '').slice(0, I.length); if (v !== c.value) c.value = v; if (p?.className) { p.className = ''; p.textContent = hint; } show(); if (v.length === I.length && !f.classList.contains('busy')) done(); };
  c.onfocus = c.onblur = show; c.focus(); show();
  /* Вставили код длиннее, чем обещал Telegram: добавляем клеточки */
  const grow = n => { while (I.length < Math.min(n, 6)) { const e = document.createElement('i'); I.at(-1).after(e); I.push(e); } };
  return { grow, busy: on => f.classList.toggle('busy', on), bad: m => { if (!f.isConnected) return false; if (p) { p.textContent = m; p.className = 'lge'; } beat('bad'); f.classList.remove('busy'); f.classList.add('bad'); setTimeout(() => { if (!f.isConnected) return; f.classList.remove('bad'); c.value = ''; was = 0; show(); c.focus(); }, 620); return true; }, good: () => { beat('good'); f.classList.add('good'); } };
}

/* QR-код со скруглёнными точками, посередине Серийчик */
export function drawQr(c, q, logo) {
  const n = q.getModuleCount(), S = c.width, k = S / n, g = c.getContext('2d'), hole = Math.floor(n * .11), m = (n - 1) / 2, eye = (y, x) => (y < 7 && (x < 7 || x > n - 8)) || (y > n - 8 && x < 7), dark = (y, x) => y >= 0 && x >= 0 && y < n && x < n && !eye(y, x) && !(Math.abs(y - m) <= hole && Math.abs(x - m) <= hole) && q.isDark(y, x);
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.fillStyle = '#000'; const box = (x, y, s, r) => { g.beginPath(); g.roundRect(x * k, y * k, s * k, s * k, r); g.fill(); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (dark(y, x)) { const u = dark(y - 1, x), d = dark(y + 1, x), l = dark(y, x - 1), r = dark(y, x + 1), o = k * .5; g.beginPath(); g.roundRect(x * k - .3, y * k - .3, k + .6, k + .6, [u || l ? 0 : o, u || r ? 0 : o, d || r ? 0 : o, d || l ? 0 : o]); g.fill(); }
  for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]]) { box(x, y, 7, k * 2.1); g.fillStyle = '#fff'; box(x + 1, y + 1, 5, k * 1.4); g.fillStyle = '#000'; box(x + 2, y + 2, 3, k * .9); }
  if (logo?.complete && logo.naturalWidth) { const s = (hole * 2 + 1) * k * .96; g.drawImage(logo, S / 2 - s / 2, S / 2 - s / 2, s, s); }
}
