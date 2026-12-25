/* Карта уровней: общая на двоих. Нажатие на уровень показывает, что он даёт */
import { LEVELS, levelOf } from './levels.js';
const LOCK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.500A1.500 1.500 0 0 1 19 11.500v8a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-8A1.500 1.500 0 0 1 6.500 10Zm2 0h6V7.500a3 3 0 0 0-6 0Z"/></svg>', OK = '<svg class="ok" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2fc46a"/><path d="m7 12.300 3.400 3.400L17 9" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function mapPage(c, root, f) {
  const { days, esc, hap, toast, run, ava, fillPhotos, save } = c, lv = levelOf(f.best), next = LEVELS[lv]; let on = -1;
  root.classList.add('mapp'); document.body.classList.add('mapon');
  root.innerHTML = `<div class="mhead"><b>Карта Серийчика</b><span>${lv ? `Уровень ${lv}` : 'Начало пути'}${next ? `, до следующего ${days(next.d - f.streak)}` : ', пройдена вся карта'}</span></div>
    <div class="mworld">${[0, 1, 2, 3].map(i => `<img src="/map/${i}.webp" alt="" draggable="false"${i > 1 ? ' loading="lazy"' : ''}>`).join('')}
    ${LEVELS.map((l, i) => `<button class="lv${i < lv ? ' done' : ''}${i === lv ? ' next' : ''}" data-n="${i}" style="left:${l.x * 100}%;top:${l.y * 100}%" aria-label="Уровень ${i + 1}: ${l.t}. ${i < lv ? 'Открыт' : 'Нужно ' + days(l.d)}"><img src="/map/i-${l.k}.webp" alt="" draggable="false"><span>${i < lv ? OK : LOCK}Ур. ${i + 1}</span></button>`).join('')}
    ${lv ? `<div class="here" style="left:${LEVELS[lv - 1].x * 100}%;top:${LEVELS[lv - 1].y * 100}%">${ava(f, 'me')}${ava(f, 'peer')}</div>` : ''}<div class="mtip" hidden></div></div>`;
  fillPhotos(); const world = root.querySelector('.mworld'), tip = root.querySelector('.mtip');
  function show(i) {
    on = i; const l = LEVELS[i], open = i < lv, kind = l.wear ? 'wear' : l.bg ? 'bg' : null, worn = kind && f[kind] === l.k;
    tip.hidden = false; tip.innerHTML = `<b>${l.t}</b><span>${l.s}</span>${open ? (kind ? `<button class="btn${worn ? ' alt' : ''}" data-m="put">${worn ? (l.wear ? 'Снять' : 'Убрать фон') : l.wear ? 'Надеть' : 'Поставить фон'}</button>` : l.k === 'born' ? '<button class="btn" data-m="name">Имя и цвет</button>' : '<button class="btn" data-m="try">Попробовать</button>') : `<div class="mbar"><i style="width:${Math.max(4, 100 * f.streak / l.d)}%"></i><em>${f.streak} из ${days(l.d)}</em></div>`}`;
    const W = world.clientWidth, w = tip.offsetWidth, x = Math.max(12, Math.min(W - w - 12, l.x * W - w / 2)); tip.style.left = x + 'px'; tip.style.top = `calc(${l.y * 100}% + 34px)`; tip.style.setProperty('--a', l.x * W - x + 'px'); tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in');
    const b = tip.getBoundingClientRect(), over = b.bottom + 24 - innerHeight; if (over > 0) scrollBy({ top: over, behavior: 'smooth' });
  }
  const click = e => {
    const b = e.target.closest('[data-m]'), n = e.target.closest('.lv');
    if (n) { hap(); return +n.dataset.n === on && !tip.hidden ? (tip.hidden = true) : show(+n.dataset.n); }
    if (!b) { if (!e.target.closest('.mtip')) tip.hidden = true; return; }
    const l = LEVELS[on]; if (b.dataset.m === 'try') return c.play(f, l.k); if (b.dataset.m === 'name') return c.name(f);
    run(b, async () => { const kind = l.wear ? 'wear' : 'bg', r = await save(f, { [kind]: f[kind] === l.k ? '' : l.k }); f = { ...f, wear: r.wear, bg: r.bg, skin: r.skin }; hap('ok'); show(on); toast(f[kind] ? (l.wear ? 'Готово, Серийчик переоделся' : 'Готово, фон на главной') : 'Убрали'); });
  };
  root.addEventListener('click', click);
  const cur = LEVELS[Math.max(0, lv - 1)]; requestAnimationFrame(() => scrollTo(0, Math.max(0, cur.y * world.clientWidth * 4608 / 1170 - innerHeight * .42)));
  return { end() { root.removeEventListener('click', click); root.classList.remove('mapp'); document.body.classList.remove('mapon'); }, back() { if (tip.hidden) return false; tip.hidden = true; return true; } };
}
