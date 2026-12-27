import { L as $t } from './lang.js';
/* Карта уровней: общая на двоих. Нажатие на уровень показывает, что он даёт */
import { LEVELS, levelOf } from './levels.js';
import { canWalk, walk } from './walk.js';
import { snapTurn } from './fire.js';
const LOCK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.500A1.500 1.500 0 0 1 19 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-8A1.500 1.500 0 0 1 6.500 10Zm2 0h6V7.500a3 3 0 0 0-6 0Z"/></svg>', OK = '<svg class="ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2fc46a"/><path d="m7 12.300 3.400 3.400L17 9" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const card = (i, lv, f, days) => {
  const l = LEVELS[i], open = i < lv, kind = l.wear ? 'wear' : l.bg ? 'bg' : null, worn = kind && f[kind] === l.k;
  return `<b>${l.t}</b><span>${l.s}</span>${open ? (kind ? `<button class="btn${worn ? ' alt' : ''}" data-m="put">${worn ? (l.wear ? $t('Снять') : $t('Убрать фон')) : l.wear ? $t('Надеть') : $t('Поставить фон')}</button>` : l.k === 'born' ? $t('<button class="btn" data-m="name">Имя и цвет</button>') : $t('<button class="btn" data-m="try">Попробовать</button>')) : $t`<div class="mbar"><i style="width:${Math.max(4, 100 * f.streak / l.d)}%"></i><em>${f.streak} из ${l.d} ${l.d % 10 === 1 && l.d % 100 !== 11 ? $t('дня') : $t('дней')}</em></div>`}`;
};
const pref = v => { try { return v === undefined ? localStorage.getItem('map') : localStorage.setItem('map', v); } catch { return null; } };
/* Обычно карта объёмная. Телефон не тянет или человек выбрал плоскую — показываем её */
export function mapPage(c, root, f) {
  let P = null, gone = false; const flat = () => { if (!gone) P = flatPage(c, root, f, canWalk() ? () => { pref('3d'); P.end(); P = walkPage(c, root, f, over, e => { f = e; }); } : null); }, over = save => { P?.end(); if (save) pref('flat'); flat(); };
  if (canWalk() && pref() !== 'flat') P = walkPage(c, root, f, over, e => { f = e; }); else flat();
  return { end() { gone = true; P?.end(); }, back() { return P?.back() || false; } };
}
function walkPage(c, root, f, flat, upd) {
  const { days, esc, hap, toast, run, photo, save, vibe } = c, lv = levelOf(f.best); let W = null, live = true, on = -1, hint = true;
  scrollTo(0, 0); root.classList.add('mapp', 'walk'); document.body.classList.add('mapon', 'walkon');
  root.innerHTML = $t`<canvas class="wcv" aria-label="Карта уровней. Проведите вверх, чтобы идти вперёд"></canvas><div class="wload"><img src="/kid.webp" alt=""><b>Собираем мир…</b><div class="mbar"><i style="width:4%"></i></div></div>
    <div class="wrail">${LEVELS.map((l, i) => $t`<button data-go="${i}" class="${i < lv ? 'done' : ''}${i === lv ? ' next' : ''}" aria-label="Уровень ${i + 1}: ${l.t}"></button>`).join('')}</div><button class="wflat" data-m="flat">Плоская карта</button><div class="whint" hidden><i></i>Проведите вверх, чтобы идти</div><div class="mtip wtip" hidden></div>`;
  const tip = root.querySelector('.wtip'), hn = root.querySelector('.whint'), rail = [...root.querySelectorAll('[data-go]')];
  const show = i => { on = i; rail.forEach((b, k) => b.classList.toggle('on', k === i)); if (i < 0) { tip.hidden = true; return; } tip.hidden = false; tip.innerHTML = $t`<small>Уровень ${i + 1}</small>` + card(i, lv, f, days); tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in'); };
  const faces = async () => {
    const a = await Promise.all([photo(f.id, 'me'), photo(f.id, 'peer')]), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 256;
    [[f.name, a[1], 164], [c.me(), a[0], 92]].forEach(([n, m, x]) => { g.save(); g.beginPath(); g.arc(x, 128, 58, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x, 128, 51, 0, 7); g.clip(); if (m) { const s = Math.min(m.naturalWidth, m.naturalHeight); g.drawImage(m, (m.naturalWidth - s) / 2, (m.naturalHeight - s) / 2, s, s, x - 51, 77, 102, 102); } else { g.fillStyle = '#5b5f68'; g.fillRect(x - 51, 77, 102, 102); g.fillStyle = '#fff'; g.font = '700 48px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.inits(n), x, 131); } g.restore(); }); return cv;
  };
  walk(root.querySelector('.wcv'), { best: f.best, alive: () => live, faces, frames: () => snapTurn({ skin: f.skin, hue: f.hue, wear: f.wear }, 256, () => live), onLevel: show, tick: vibe,
    step: k => { const b = root.querySelector('.wload i'); if (b) b.style.width = 4 + k * 96 + '%'; if (k >= 1) { root.querySelector('.wload')?.classList.add('out'); setTimeout(() => root.querySelector('.wload')?.remove(), 500); setTimeout(() => { if (live && hint) hn.hidden = false; }, 1800); } } })
    .then(w => { if (!live) return w?.end(); W = w; if (w) root.querySelector('.wcv').walker = w; }).catch(e => { console.warn('walk', e.message); if (live) flat(false); });
  const cv = root.querySelector('.wcv'), used = () => { hint = false; hn.hidden = true; }; let y0 = 0; cv.addEventListener('pointerdown', e => { y0 = e.clientY; }); cv.addEventListener('pointermove', e => { if (e.buttons && Math.abs(e.clientY - y0) > 30) used(); });
  const click = e => {
    const g = e.target.closest('[data-go]'), b = e.target.closest('[data-m]'); if (g) { hap(); used(); return W?.go(+g.dataset.go); } if (!b) return; if (b.dataset.m === 'flat') { hap(); return flat(true); }
    const l = LEVELS[on]; if (!l) return; if (b.dataset.m === 'try') return c.play(f, l.k); if (b.dataset.m === 'name') return c.name(f);
    run(b, async () => { const kind = l.wear ? 'wear' : 'bg', r = await save(f, { [kind]: f[kind] === l.k ? '' : l.k }); f = { ...f, wear: r.wear, bg: r.bg, skin: r.skin }; upd(f); hap('ok'); show(on); W?.dress(); toast(f[kind] ? (l.wear ? $t('Готово, Серийчик переоделся') : $t('Готово, фон на главной')) : $t('Убрали')); });
  };
  root.addEventListener('click', click);
  return { end() { live = false; W?.end(); root.removeEventListener('click', click); root.classList.remove('mapp', 'walk'); document.body.classList.remove('mapon', 'walkon'); }, back() { return false; } };
}
function flatPage(c, root, f, to3d) {
  const { days, esc, hap, toast, run, ava, fillPhotos, save } = c, lv = levelOf(f.best); let on = -1;
  root.classList.add('mapp'); document.body.classList.add('mapon');
  root.innerHTML = `<div class="mtop"><img src="/map/top.webp" alt="" draggable="false"></div><div class="mworld">${[0, 1, 2, 3].map(i => `<img src="/map/${i}.webp" alt="" draggable="false"${i > 1 ? ' loading="lazy"' : ''}>`).join('')}
    ${LEVELS.map((l, i) => $t`<button class="lv${i < lv ? ' done' : ''}${i === lv ? ' next' : ''}" data-n="${i}" style="left:${l.x * 100}%;top:${l.y * 100}%" aria-label="Уровень ${i + 1}: ${l.t}. ${i < lv ? $t('Открыт') : $t('Нужно ') + days(l.d)}"><img src="/map/i-${l.k}.webp" alt="" draggable="false"><span>${i < lv ? OK : LOCK}Ур. ${i + 1}</span></button>`).join('')}
    ${lv ? `<div class="here" style="left:${LEVELS[lv - 1].x * 100}%;top:${LEVELS[lv - 1].y * 100}%">${ava(f, 'me')}${ava(f, 'peer')}</div>` : ''}<div class="mtip" hidden></div></div>${to3d ? $t('<button class="wflat" data-m="3d">Идти по карте</button>') : ''}`;
  fillPhotos(); const world = root.querySelector('.mworld'), tip = root.querySelector('.mtip');
  function show(i) {
    on = i; const l = LEVELS[i];
    tip.hidden = false; tip.innerHTML = card(i, lv, f, days);
    const W = world.clientWidth, w = tip.offsetWidth, x = Math.max(12, Math.min(W - w - 12, l.x * W - w / 2)); tip.style.left = x + 'px'; tip.style.top = `calc(${l.y * 100}% + 34px)`; tip.style.setProperty('--a', l.x * W - x + 'px'); tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in');
    const b = tip.getBoundingClientRect(), over = b.bottom + 24 - innerHeight; if (over > 0) scrollBy({ top: over, behavior: 'smooth' });
  }
  const click = e => {
    const b = e.target.closest('[data-m]'), n = e.target.closest('.lv');
    if (n) { hap(); return +n.dataset.n === on && !tip.hidden ? (tip.hidden = true) : show(+n.dataset.n); }
    if (!b) { if (!e.target.closest('.mtip')) tip.hidden = true; return; }
    if (b.dataset.m === '3d') { hap(); return to3d(); } const l = LEVELS[on]; if (b.dataset.m === 'try') return c.play(f, l.k); if (b.dataset.m === 'name') return c.name(f);
    run(b, async () => { const kind = l.wear ? 'wear' : 'bg', r = await save(f, { [kind]: f[kind] === l.k ? '' : l.k }); f = { ...f, wear: r.wear, bg: r.bg, skin: r.skin }; hap('ok'); show(on); toast(f[kind] ? (l.wear ? $t('Готово, Серийчик переоделся') : $t('Готово, фон на главной')) : $t('Убрали')); });
  };
  root.addEventListener('click', click);
  const cur = LEVELS[Math.max(0, lv - 1)]; requestAnimationFrame(() => scrollTo(0, Math.max(0, world.offsetTop + cur.y * world.clientWidth * 4608 / 1170 - innerHeight * .42)));
  return { end() { root.removeEventListener('click', click); root.classList.remove('mapp'); document.body.classList.remove('mapon'); }, back() { if (tip.hidden) return false; tip.hidden = true; return true; } };
}
