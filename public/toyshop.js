import { L as $t } from './lang.js';
/* Магазин игрушек: большая живая игрушка сверху, все остальные сеткой ниже */
import { TOYS, TOY } from './toylist.js';
let ST = null; /* одна сцена на магазин и на главный экран: у телефона мало графических окон */
export async function stage(size) { const { ToyStage } = await import('./toystage.js'); if (!ST || ST.dead) ST = new ToyStage({ size, fur: 11 }); ST.size(size); ST.onTap = null; ST.toy?.root && (ST.yaw = ST.home, ST.vy = 0); return ST; }
const pose = k => TOY[k].pose === 'sit' ? $t('Сидит') : $t('Стоит');
export function toyShop({ root, call, esc, STAR, isOpen, state, hood, game, invoice, run, toast, hap, sheetLook }) {
  let D = null, k = null;
  const draw = () => {
    const own = D.own.includes(k), cost = D.list.find(x => x.k === k)?.stars, all = TOYS.map(t => t[0]).filter(x => D.own.includes(x) || D.list.some(y => y.k === x));
    root.querySelector('#tyi').innerHTML = $t`<h1 class="mid">${esc(TOY[k].n)}</h1><p class="mid dim">${esc(TOY[k].t)}</p>${own ? `<button class="btn${D.on === k ? ' alt' : ''}" data-ty="wear">${D.on === k ? $t('Убрать') : $t('Поставить рядом')}</button>` : $t`<button class="btn" data-ty="buy">Купить за ${STAR}${cost}</button>`}
      <p class="dim small mid">${pose(k)} рядом с Серийчиком в худи на главном экране.${game ? $t(' В игре он держит игрушку в руках.') : ''}</p>${hood === false && own ? $t('<button class="btn alt" data-ty="hood">Переодеть Серийчика в худи</button>') : ''}`;
    root.querySelector('#tyl').innerHTML = [['sit', $t('Сидят')], ['stand', $t('Стоят')]].map(([p, t]) => { const l = all.filter(x => TOY[x].pose === p); return l.length ? `<h2>${t}</h2><div class="tys">${l.map(x => `<button data-tk="${x}" aria-pressed="${x === k}"><img src="/toy/${x}.webp" alt="" loading="lazy"><b>${esc(TOY[x].n)}</b><span class="small">${D.own.includes(x) ? (x === D.on ? $t('Рядом с вами') : $t('Ваша')) : STAR + D.list.find(y => y.k === x).stars}</span></button>`).join('')}</div>` : ''; }).join('');
  };
  const show = async () => { const n = k, box = root.querySelector('#tys'); try { const s = await stage(Math.min(720, Math.round(box.clientWidth * Math.min(2.5, devicePixelRatio)))); if (n !== k || !box.isConnected) return; s.show(k); box.replaceChildren(s.el); s.run(); s.onLost = still; } catch { still(); } };
  const still = () => { const box = root.querySelector('#tys'); if (box) box.innerHTML = `<img src="/toy/${k}.webp" alt="">`; };
  return (async () => {
    root.innerHTML = '<div class="sk"></div>'; try { D = await call('toyshop'); } catch (e) { if (isOpen()) root.innerHTML = $t`<div class="empty"><h1>Магазин не открылся</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="toyshop">Попробовать ещё раз</button></div>`; return; } if (!isOpen()) return;
    k = D.on || D.list[0]?.k || D.own[0]; if (!k) { root.innerHTML = $t('<div class="empty"><h1>Полки пока пусты</h1><p class="dim">Загляните позже.</p></div>'); return; }
    root.innerHTML = $t('<div id="tys"></div><div id="tyi"></div><div id="tyl"></div><p class="dim small mid">Игрушка остаётся у вас навсегда и живёт только в Seriychik. В профиле Telegram она не отображается.</p>'); draw(); show(); state({ own: D.own, on: D.on });
    const wear = async x => { Object.assign(D, await call('toyon', { k: x })); state({ own: D.own, on: D.on }); draw(); };
    root.onclick = e => {
      if (!isOpen() || !root.querySelector('#tyi')) { root.onclick = null; return; } const t = e.target.closest('[data-tk]'), b = e.target.closest('[data-ty]');
      if (t) { hap(); k = t.dataset.tk; draw(); show(); scrollTo({ top: 0, behavior: 'smooth' }); }
      if (b?.dataset.ty === 'hood') { hap(); sheetLook(); }
      if (b?.dataset.ty === 'wear') run(b, async () => { const on = D.on === k ? null : k; await wear(on); hap('ok'); ST?.toy?.bounce(3); toast(on ? $t('Теперь рядом с вами') : $t('Убрали на полку')); });
      if (b?.dataset.ty === 'buy') { const x = k, cost = D.list.find(y => y.k === x)?.stars; run(b, async () => { const s = await invoice(b, chat => call('toybuy', { k: x, stars: cost, ...(chat && { chat }) }), 'toystatus'); if (s === 'cancelled') return; if (s === 'chat') return toast($t('Счёт отправлен в чат с ботом')); if (s === 'refunded') return toast($t('Звёзды вернулись: такая игрушка уже есть')); Object.assign(D, await call('toyshop')); state({ own: D.own, on: D.on }); if (!isOpen()) return; draw(); if (s === 'sent') { hap('ok'); ST?.toy?.bounce(5); toast(TOY[x].n + $t(' теперь с вами')); } else toast($t('Оплата прошла. Игрушка появится через минуту')); }); }
    };
  })();
}
/* Главный экран: игрушка рядом с Серийчиком в худи. place — его сцена */
export async function beside(place, k, alive, tap) {
  const e = document.createElement('div'); e.className = 'tby'; e.setAttribute('role', 'img'); e.setAttribute('aria-label', TOY[k].n); const still = () => { e.innerHTML = `<img src="/toy/${k}.webp" alt="">`; e.onclick = tap; };
  place.querySelector('.tby')?.remove(); place.append(e);
  try { const s = await stage(Math.round(e.clientWidth * Math.min(2.5, devicePixelRatio)) || 300); if (!alive() || !e.isConnected) return; s.show(k); e.replaceChildren(s.el); s.onTap = tap; s.onLost = still; s.run(); } catch { still(); }
}
