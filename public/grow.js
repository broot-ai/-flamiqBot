/* Подарки за друзей и знак года в приложении, раздел «Рост» в админке */
import { badgeScene, hornScene, shieldScene, banScene } from './fire.js';
import { grabbable, letGo } from './grab.js';
export const Y = 2026;
/* Сколько дней осталось вместе с сегодняшним, по часам телефона */
const left = end => { const d = new Date(); return Math.round((end - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
const cnt = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c}`;
export function grow(c) {
  const { S, call, run, sheet, esc, days, toast, hap, go, ARR, face, who, row } = c, has = () => S().gifts.includes('horns'), open = () => left(S().y27) > 0;
  /* Одна строка на главной: рожки, а до Нового года ещё и знак */
  const card = () => `<button class="lvb" data-a="horns"><img src="/map/g-horns.webp" alt=""><span class="t"><b>${has() ? 'Рожки ваши' : 'Рожки за нового друга'}</b><span class="small">${has() ? 'Наденьте их на любой огонёк' : 'Зажгите огонёк с тем, кого ещё нет в Серийчике. Получите оба'}</span></span>${ARR}</button>`;
  const chip = f => f.y26 ? `<button class="y26" data-a="mark"><img src="/map/g-y26.webp" alt="">Горит с ${Y}</button>` : '';
  const special = () => { const m = S().flames.some(f => f.y26); return `<h2>Особые</h2><div class="two spc">${[['horns', 'horns', 'Рожки', has(), 'За нового друга'], ['mark', 'y26', `Горит с ${Y}`, m, open() ? `До 31 декабря` : 'Больше не выдаётся']].map(([a, i, t, on, s]) => `<${on ? `div class="cell" role="button" tabindex="0" data-mark="${i}"` : `button data-a="${a}"`}><img src="/map/g-${i}.webp" alt="" class="${on ? '' : 'off'}"><b>${t}</b><span class="dim small">${on ? a === 'mark' ? 'Ваш, покрутите' : 'Ваши, покрутите' : s}</span></${on ? 'div' : 'button'}>`).join('')}</div>`; };
  const HP = '<div class="gbadge"><img src="/map/g-horns.webp" alt="Серийчик в рожках"></div>';
  const hornsSheet = id => {
    const show = h => { letGo(); sheet(h); live(document.querySelector('#sheet .gbadge'), hornScene(), id); };
    const l = S().flames.filter(f => !f.lost), f = l.find(x => x.id === id) || l[0], on = f?.wear === 'horns';
    if (!has()) return show(`${HP}<h2 class="mid big">Рожки за нового друга</h2><ul class="chk"><li>Позовите того, кто ещё не был в Серийчике</li><li>Он зажжёт с вами огонёк</li><li>Рожки получите вы оба, навсегда</li></ul><p class="note mid">Пример: Максим впервые открыл бота по вашему приглашению и зажёг огонёк. Рожки сразу у него и у вас.</p><button class="btn" data-a="invite">Позвать друга</button><button class="btn alt" data-a="close">Закрыть</button>`);
    if (!f) return show(`${HP}<h2 class="mid big">Рожки ваши</h2><p class="mid">Зажгите огонёк, и его Серийчика можно будет нарядить.</p><button class="btn" data-a="invite">Позвать друга</button>`);
    show(`${HP}<h2 class="mid big">Рожки ваши</h2>${l.length > 1 ? `<div class="nums hsel" role="radiogroup" aria-label="На какой огонёк">${l.map(x => `<button role="radio" aria-checked="${x.id === f.id}" aria-selected="${x.id === f.id}" data-a="hpick" data-k="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}<p class="mid">Огонёк общий, поэтому ${esc(f.name)} тоже увидит ${on ? 'перемену' : 'рожки'}.</p><button class="btn${on ? ' alt' : ''}" data-a="hput" data-k="${f.id}">${on ? 'Снять' : 'Надеть'}</button><button class="btn alt" data-a="close">Закрыть</button>`);
  };
  const markSheet = () => { const m = S().flames.filter(f => f.y26), n = left(S().y27); letGo(); sheet(`<div class="gbadge"><img src="/map/g-y26.webp" alt="Знак «Горит с ${Y}»"></div><h2 class="mid big">Горит с ${Y}</h2><ul class="chk"><li>Получает каждый огонёк, который зажгли до полуночи 31 декабря ${Y}</li><li>Остаётся навсегда, даже если серия прервётся</li><li>После Нового года получить его нельзя</li></ul>${open() ? `<p class="note mid">Осталось ${cnt(n, 'день', 'дня', 'дней')}. У вас с этим знаком: ${cnt(m.length, 'огонёк', 'огонька', 'огоньков')}.</p><button class="btn" data-a="invite">Зажечь ещё с кем-то</button>` : `<p class="note mid">У вас с этим знаком: ${cnt(m.length, 'огонёк', 'огонька', 'огоньков')}.</p>`}<button class="btn alt" data-a="close">Закрыть</button>`); live(document.querySelector('#sheet .gbadge'), badgeScene()); };
  /* Картинка стоит, пока живой значок загружается, потом уступает ему место */
  const live = (box, b, calm) => { const img = box.firstElementChild; b.dye(0); box.append(b.el); if (!calm) b.kick(); let k = 0; const t = () => { if (!b.el.isConnected || b.el.parentNode !== box) return; if (b.ready() && ++k > 3) return img.remove(); requestAnimationFrame(t); }; t(); };
  /* В наградах свой значок берут пальцем, как огоньки во льду */
  const wire = root => { root.querySelectorAll('[data-mark]').forEach(e => grabbable(e, hap, () => { hap(); e.dataset.mark === 'horns' ? hornsSheet() : markSheet(); })); };
  const acts = {
    horns: () => { hap(); hornsSheet(); }, mark: () => { hap(); markSheet(); }, hpick: b => { hap(); hornsSheet(b.dataset.k); },
    hput: b => run(b, async () => { const f = S().flames.find(x => x.id === b.dataset.k), on = f.wear === 'horns'; c.apply(await call('look', { id: f.id, wear: on ? '' : 'horns' })); hap('ok'); toast(on ? 'Сняли' : 'Готово, Серийчик в рожках'); }),
    growadm: () => { hap(); go('grow'); }
  };
  /* ---- админка ---- */
  const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '—', date = d => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const person = (x, right, sub) => `<button class="row" data-a="person" data-k="${x.id}">${face(x.id, x.name)}<span class="t"><b>${who(x.name, x.username)}</b>${sub ? `<span class="dim small">${sub}</span>` : ''}</span>${right}</button>`;
  async function page(root, here, back) {
    root.innerHTML = '<div class="sk"></div>'; let d; try { d = await call('admin/grow'); } catch (e) { return back(e); } if (!here()) return; const n = left(d.end), max = Math.max(1, d.sent, d.opened, d.lit);
    root.innerHTML = `<h1 class="mid">Рост</h1>
    <h2 class="hq">Половинка огонька<button class="q" data-a="help" data-k="agrow" aria-label="Что значат цифры"></button></h2><div class="box pad fun">${[['Отправили приглашений', d.sent, ''], ['Открыли', d.opened, ''], ['Зажгли огонёк', d.lit, ''], ['Из них новых людей', d.fresh, d.lit ? pc(d.fresh, d.lit) : '']].map(([t, v, p]) => `<div><span>${t}</span><b>${v}${p ? ` <em>${p}</em>` : ''}</b><i style="width:${Math.max(2, 100 * v / max)}%"></i></div>`).join('')}</div>
    <h2>По дням</h2><div class="box pad"><table class="gt"><tr><th></th><th>Отпр.</th><th>Откр.</th><th>Зажгли</th><th>Новых</th></tr>${d.days.map(x => `<tr><td>${date(x.day * 864e5)}</td><td>${x.sent}</td><td>${x.opened}</td><td>${x.lit}</td><td><b>${x.fresh}</b></td></tr>`).join('')}</table></div>
    <h2>Кто приглашает</h2>${d.top.length ? `<div class="box">${d.top.map(x => person(x, `<b>+${x.fresh}</b>`, `огоньков ${x.lit}, отправил ${x.sent}`)).join('')}</div>` : '<p class="dim mid small">Пока никто. Считаем с сегодняшнего дня.</p>'}
    <h2>Рожки за друга</h2><div class="tiles gti"><div><b>${d.horns}</b><span class="dim small">получили</span></div><div><b>${d.worn}</b><span class="dim small">огоньков в рожках</span></div></div>${d.gifts.length ? `<div class="box">${d.gifts.map(x => person(x, `<span class="dim small">${date(x.ts)}</span>`)).join('')}</div>` : '<p class="dim mid small">Рожки ещё никто не получил.</p>'}
    <h2>Знак «Горит с ${Y}»</h2><div class="tiles gti"><div><b>${d.y26}</b><span class="dim small">огоньков со знаком</span></div><div><b>${d.y26on}</b><span class="dim small">из них горят</span></div><div><b>${n > 0 ? n : 'всё'}</b><span class="dim small">${n > 0 ? 'дней осталось' : 'выдача закрыта'}</span></div></div>${d.marks.length ? `<div class="box">${d.marks.map(row).join('')}</div>` : ''}
    <h2>Без огонька: ${d.alone}</h2><p class="dim small">Пришли в бот, но ни с кем не зажгли. Кто остановил бота, не считаются.</p>${S().me.owner ? '<button class="btn" style="margin-bottom:10px" data-a="zgo" data-k="never">Написать им</button>' : ''}${d.alones.length ? `<div class="box">${d.alones.map(x => person(x, `<span class="dim small">${date(x.created)}</span>`)).join('')}</div>` : ''}`; c.watch();
  }
  return { card, chip, special, wire, acts, page, hornsSheet, shield: box => { letGo(); live(box, shieldScene()); }, ban: box => { letGo(); live(box, banScene()); } };
}
