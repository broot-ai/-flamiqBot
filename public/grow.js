import { L as $t, form, locale } from './lang.js';
/* Подарки за друзей и знак года в приложении, раздел «Рост» в админке */
import { badgeScene, hornScene, shieldScene, banScene } from './fire.js';
import { grabbable, letGo } from './grab.js';
export const Y = 2026;
/* Сколько дней осталось вместе с сегодняшним, по часам телефона */
const left = end => { const d = new Date(); return Math.round((end - Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
const cnt = (n, a, b, c) => `${n} ${form(n, a, b, c)}`;
export function grow(c) {
  const { S, call, run, sheet, esc, days, toast, hap, go, ARR, face, who, row } = c, has = () => S().gifts.includes('horns'), open = () => left(S().y27) > 0;
  /* «Первый огонёк 2027» дают один день, 1 января: >1 — ещё рано, 1 — сегодня, меньше — всё */
  const day1 = () => left(S().y27 + 864e5), soon = () => day1() > 0 && !(S().flames.length && S().flames.every(f => f.y27));
  /* Одна строка на главной: рожки, а до Нового года ещё и знак */
  const card = () => `${soon() ? $t`<button class="lvb" data-a="y27"><img src="/map/g-y27.webp" alt=""><span class="t"><b>Первый огонёк 2027</b><span class="small">${day1() === 1 ? $t('Редкий знак, только сегодня. Напишите друг другу') : $t('Редкий знак. Его дают всего один день, 1 января')}</span></span>${ARR}</button>` : ''}<button class="lvb" data-a="horns"><img src="/map/g-horns.webp" alt=""><span class="t"><b>${has() ? $t('Рожки ваши') : $t('Рожки за нового друга')}</b><span class="small">${has() ? $t('Наденьте их на любой огонёк') : $t('Зажгите огонёк с тем, кого ещё нет в Серийчике. Получите оба')}</span></span>${ARR}</button>`;
  /* Оба знака встают рядом, тогда на них только год, чтобы главная не вытягивалась */
  const chip = f => { const two = f.y26 && f.y27, one = (k, a, t) => `<button class="y26${a === 'y27' ? ' y27' : ''}" data-a="${a}" aria-label="${t}"><img src="/map/g-${k}.webp" alt="">${two ? 20 + k.slice(1) : t}</button>`; return (f.y26 ? one('y26', 'mark', $t`Горит с ${Y}`) : '') + (f.y27 ? one('y27', 'y27', $t('Первый в 2027')) : ''); };
  const special = () => { const m = S().flames.some(f => f.y26); return $t`<h2>Особые</h2><div class="two spc">${[['horns', 'horns', $t('Рожки'), has(), $t('За нового друга')], ['mark', 'y26', $t`Горит с ${Y}`, m, open() ? $t`До 31 декабря` : $t('Больше не выдаётся')], ['y27', 'y27', $t('Первый огонёк 2027'), S().flames.some(f => f.y27), day1() > 0 ? $t('Только 1 января') : $t('Больше не выдаётся')]].map(([a, i, t, on, s]) => `<${on ? `div class="cell" role="button" tabindex="0" data-mark="${i}"` : `button data-a="${a}"`}><img src="/map/g-${i}.webp" alt="" class="${on ? '' : 'off'}"><b>${t}</b><span class="dim small">${on ? a !== 'horns' ? $t('Ваш, покрутите') : $t('Ваши, покрутите') : s}</span></${on ? 'div' : 'button'}>`).join('')}</div>`; };
  const HP = $t('<div class="gbadge"><img src="/map/g-horns.webp" alt="Серийчик в рожках"></div>');
  const hornsSheet = id => {
    const show = h => { letGo(); sheet(h); live(document.querySelector('#sheet .gbadge'), hornScene(), id); };
    const l = S().flames.filter(f => !f.lost), f = l.find(x => x.id === id) || l[0], on = f?.wear === 'horns';
    if (!has()) return show($t`${HP}<h2 class="mid big">Рожки за нового друга</h2><ul class="chk"><li>Позовите того, кто ещё не был в Серийчике</li><li>Он зажжёт с вами огонёк</li><li>Рожки получите вы оба, навсегда</li></ul><p class="note mid">Пример: Максим впервые открыл бота по вашему приглашению и зажёг огонёк. Рожки сразу у него и у вас.</p><button class="btn" data-a="invite">Позвать друга</button><button class="btn alt" data-a="close">Закрыть</button>`);
    if (!f) return show($t`${HP}<h2 class="mid big">Рожки ваши</h2><p class="mid">Зажгите огонёк, и его Серийчика можно будет нарядить.</p><button class="btn" data-a="invite">Позвать друга</button>`);
    show($t`${HP}<h2 class="mid big">Рожки ваши</h2>${l.length > 1 ? $t`<div class="nums hsel" role="radiogroup" aria-label="На какой огонёк">${l.map(x => `<button role="radio" aria-checked="${x.id === f.id}" aria-selected="${x.id === f.id}" data-a="hpick" data-k="${x.id}">${esc(x.name)}</button>`).join('')}</div>` : ''}<p class="mid">Огонёк общий, поэтому ${esc(f.name)} тоже увидит ${on ? $t('перемену') : $t('рожки')}.</p><button class="btn${on ? ' alt' : ''}" data-a="hput" data-k="${f.id}">${on ? $t('Снять') : $t('Надеть')}</button><button class="btn alt" data-a="close">Закрыть</button>`);
  };
  const markSheet = () => { const m = S().flames.filter(f => f.y26), n = left(S().y27); letGo(); sheet($t`<div class="gbadge"><img src="/map/g-y26.webp" alt="Знак «Горит с ${Y}»"></div><h2 class="mid big">Горит с ${Y}</h2><ul class="chk"><li>Получает каждый огонёк, который зажгли до полуночи 31 декабря ${Y}</li><li>Остаётся навсегда, даже если серия прервётся</li><li>После Нового года получить его нельзя</li></ul>${open() ? $t`<p class="note mid">Осталось ${cnt(n, $t('день'), $t('дня'), $t('дней'))}. У вас с этим знаком: ${cnt(m.length, $t('огонёк'), $t('огонька'), $t('огоньков'))}.</p><button class="btn" data-a="invite">Зажечь ещё с кем-то</button>` : $t`<p class="note mid">У вас с этим знаком: ${cnt(m.length, $t('огонёк'), $t('огонька'), $t('огоньков'))}.</p>`}<button class="btn alt" data-a="close">Закрыть</button>`); live(document.querySelector('#sheet .gbadge'), badgeScene()); };
  const firstSheet = () => {
    const m = S().flames.filter(f => f.y27), d = day1(), l = S().flames.filter(f => !f.y27), who = l.map(f => esc(f.name));
    letGo(); sheet($t`<div class="gbadge"><img src="/map/g-y27.webp" alt="Знак «Первый огонёк 2027»"></div><h2 class="mid big">Первый огонёк 2027</h2><ul class="chk"><li>Его дают всего один день, 1 января 2027</li><li>Получит огонёк, где в этот день отметились оба. Подойдёт и новый, и тот, что уже горит</li><li>Остаётся навсегда, даже если серия прервётся</li></ul><p class="note mid">${m.length ? $t`У вас с этим знаком: ${cnt(m.length, $t('огонёк'), $t('огонька'), $t('огоньков'))}.` : d > 1 ? $t`До 1 января ${cnt(d - 1, $t('день'), $t('дня'), $t('дней'))}. Позовите друга сейчас, чтобы успеть вдвоём.` : d === 1 ? who.length ? $t`Сегодня тот самый день. Ещё без знака: ${who.slice(0, 3).join(', ')}${who.length > 3 ? '…' : ''}` : $t('Сегодня тот самый день. Успейте до полуночи.') : $t('Знак больше не выдаётся.')}</p>${d > 0 ? $t('<button class="btn" data-a="invite" data-k="y27">Позвать друга</button>') : ''}<button class="btn alt" data-a="close">Закрыть</button>`);
    live(document.querySelector('#sheet .gbadge'), badgeScene(2027));
  };
  /* Картинка стоит, пока живой значок загружается, потом уступает ему место */
  const live = (box, b, calm) => { const img = box.firstElementChild; b.dye(0); box.append(b.el); if (!calm) b.kick(); let k = 0; const t = () => { if (!b.el.isConnected || b.el.parentNode !== box) return; if (b.ready() && ++k > 3) return img.remove(); requestAnimationFrame(t); }; t(); };
  /* В наградах свой значок берут пальцем, как огоньки во льду */
  const wire = root => { root.querySelectorAll('[data-mark]').forEach(e => grabbable(e, hap, () => { hap(); ({ horns: hornsSheet, y27: firstSheet }[e.dataset.mark] || markSheet)(); })); };
  const acts = {
    horns: () => { hap(); hornsSheet(); }, mark: () => { hap(); markSheet(); }, y27: () => { hap(); firstSheet(); }, hpick: b => { hap(); hornsSheet(b.dataset.k); },
    hput: b => run(b, async () => { const f = S().flames.find(x => x.id === b.dataset.k), on = f.wear === 'horns'; c.apply(await call('look', { id: f.id, wear: on ? '' : 'horns' })); hap('ok'); toast(on ? $t('Сняли') : $t('Готово, Серийчик в рожках')); }),
    growadm: () => { hap(); go('grow'); }
  };
  /* ---- админка ---- */
  const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '—', date = d => new Date(d).toLocaleDateString(locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const person = (x, right, sub) => `<button class="row" data-a="person" data-k="${x.id}">${face(x.id, x.name)}<span class="t"><b>${who(x.name, x.username)}</b>${sub ? `<span class="dim small">${sub}</span>` : ''}</span>${right}</button>`;
  async function page(root, here, back) {
    root.innerHTML = '<div class="sk"></div>'; let d; try { d = await call('admin/grow'); } catch (e) { return back(e); } if (!here()) return; const n = left(d.end), max = Math.max(1, d.sent, d.opened, d.lit);
    root.innerHTML = $t`<h1 class="mid">Рост</h1>
    <h2 class="hq">Половинка огонька<button class="q" data-a="help" data-k="agrow" aria-label="Что значат цифры"></button></h2><div class="box pad fun">${[[$t('Отправили приглашений'), d.sent, ''], [$t('Открыли'), d.opened, ''], [$t('Зажгли огонёк'), d.lit, ''], [$t('Из них новых людей'), d.fresh, d.lit ? pc(d.fresh, d.lit) : '']].map(([t, v, p]) => `<div><span>${t}</span><b>${v}${p ? ` <em>${p}</em>` : ''}</b><i style="width:${Math.max(2, 100 * v / max)}%"></i></div>`).join('')}</div>
    <h2>По дням</h2><div class="box pad"><table class="gt"><tr><th></th><th>Отпр.</th><th>Откр.</th><th>Зажгли</th><th>Новых</th></tr>${d.days.map(x => `<tr><td>${date(x.day * 864e5)}</td><td>${x.sent}</td><td>${x.opened}</td><td>${x.lit}</td><td><b>${x.fresh}</b></td></tr>`).join('')}</table></div>
    <h2>Кто приглашает</h2>${d.top.length ? `<div class="box">${d.top.map(x => person(x, `<b>+${x.fresh}</b>`, $t`огоньков ${x.lit}, отправил ${x.sent}`)).join('')}</div>` : $t('<p class="dim mid small">Пока никто. Считаем с сегодняшнего дня.</p>')}
    <h2>Рожки за друга</h2><div class="tiles gti"><div><b>${d.horns}</b><span class="dim small">получили</span></div><div><b>${d.worn}</b><span class="dim small">огоньков в рожках</span></div></div>${d.gifts.length ? `<div class="box">${d.gifts.map(x => person(x, `<span class="dim small">${date(x.ts)}</span>`)).join('')}</div>` : $t('<p class="dim mid small">Рожки ещё никто не получил.</p>')}
    <h2>Знак «Горит с ${Y}»</h2><div class="tiles gti"><div><b>${d.y26}</b><span class="dim small">огоньков со знаком</span></div><div><b>${d.y26on}</b><span class="dim small">из них горят</span></div><div><b>${n > 0 ? n : $t('всё')}</b><span class="dim small">${n > 0 ? $t('дней осталось') : $t('выдача закрыта')}</span></div></div>${d.marks.length ? `<div class="box">${d.marks.map(row).join('')}</div>` : ''}
    <h2>Знак «Первый огонёк 2027»</h2><div class="tiles gti"><div><b>${d.y27}</b><span class="dim small">огоньков со знаком</span></div><div><b>${d.y27new}</b><span class="dim small">зажгли в этот день</span></div></div><p class="dim small">Выдаётся сам, только 1 января.</p>
    <h2>Без огонька: ${d.alone}</h2><p class="dim small">Пришли в бот, но ни с кем не зажгли. Кто остановил бота, не считаются.</p>${S().me.owner ? $t('<button class="btn" style="margin-bottom:10px" data-a="zgo" data-k="never">Написать им</button>') : ''}${d.alones.length ? `<div class="box">${d.alones.map(x => person(x, `<span class="dim small">${date(x.created)}</span>`)).join('')}</div>` : ''}`; c.watch();
  }
  return { card, chip, special, wire, acts, page, hornsSheet, shield: box => { letGo(); live(box, shieldScene()); }, ban: box => { letGo(); live(box, banScene()); } };
}
