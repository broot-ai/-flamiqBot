import { star } from './star.js';
import { L as $t, T as $T, form, locale, lang, LANGS } from './lang.js';
import { live } from './live.js';
import { shield } from './shield.js';
import { grow } from './grow.js';
import { SEGS, ZOV, GIFS, raffleText, raffleDay } from './zov.js';
import { flame, cube, kid, kidMood, icon, lookIcon, face3, TONES, NAMES, award } from './fire.js';
import { chip } from './chip.js';
import { NUMS, flameOf } from './nums.js';
import { grabbable, letGo, warmUp } from './grab.js';
import { showGifts, stopGifts, loopGift, still } from './anim.js';
import { treePage } from './tree.js';
import { yearPage } from './year.js';
import { mapPage } from './map.js';
import { LEVELS, levelOf } from './levels.js';
import { toyShop, beside, toyGhost } from './toyshop.js';
import { townPage, townCard, thingSheet, villageCard, villageSheet } from './town.js'; import { soonPage } from './soon.js'; import { givePage } from './giveadm.js'; import { statsPage, card as statCard } from './stats.js'; import { chatPage, spot } from './aichat.js';
import { helps } from './help.js';
import * as LG from './login.js';
import { PLACES, placeStart } from './places.js'; import { make as prMake } from './prpage.js';
import { TEMPLATES, render as paint } from './story.js';
import { langPage } from './langpage.js';
const tg = window.Telegram?.WebApp, $ = s => document.querySelector(s), root = $('#app'), nav = $('#nav');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const days = (n, only) => { const a = n % 10, b = n % 100, w = form(n, $t('день'), $t('дня'), $t('дней')); return only ? w : n + ' ' + w; };
const left = m => { const h = Math.floor(m / 60), r = m % 60; return [h && h + $t(' ч'), (r || !h) && r + $t(' мин')].filter(Boolean).join(' '); };
const hap = (t = 'light') => { try { t === 'ok' ? tg.HapticFeedback.notificationOccurred('success') : t === 'err' ? tg.HapticFeedback.notificationOccurred('error') : tg.HapticFeedback.impactOccurred(t); } catch {} };
const q = new URLSearchParams(location.search);
let S, tab = q.get('tab') || 'home', open = q.get('f') || (q.get('t') ? 't:' + q.get('t') : q.get('how') ? 'how' : q.get('emoji') ? 'glass' : q.get('admin') === 'emoji' ? 'emoji' : q.get('admin') === 'year' ? 'admyear' : /^u\d+$/.test(q.get('admin') || '') ? 'u:' + q.get('admin').slice(1) : q.get('admin') ? 'admin' : q.get('p') ? 'p:' + q.get('p') : null), F, busy = false, tt;

async function call(path, body) {
  let r; try { r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); } catch { throw Object.assign(new Error($t('Нет связи. Проверьте интернет и попробуйте ещё раз.')), { net: 1 }); }
  const j = await r.json().catch(() => ({})); if (j.gate) gatePage(j.gate); if (j.ban) banPage(); if (!r.ok) throw Object.assign(new Error($T(j.error) || $t('Сбой на сервере. Попробуйте ещё раз.')), { gate: j.gate }); return j;
}
/* Владелец закрыл доступ. Экран один, дальше него пройти нельзя */
let barred = false;
function banPage() {
  if (barred) return; barred = true; $('#sheet').hidden = true; nav.hidden = true; clearTimeout(demoT); try { tg.BackButton.hide(); } catch {}
  root.innerHTML = $t`<div class="banpg" id="ban"><div class="gbadge bang"><img src="/map/g-ban.webp" alt="Знак «вход закрыт»"></div><h1>Владелец закрыл вам доступ</h1><p class="dim">Серийчик для вас больше не работает. Ваши огоньки на паузе, друзья получили уведомление.</p><button class="btn alt" data-a="tgclose">Закрыть</button><button class="link wide" data-a="bandel">Удалить мои данные</button></div>`; GR.ban($('#ban .gbadge'));
}
/* Обязательная подписка: владелец включает её в админке */
function gatePage(link) {
  $('#sheet').hidden = true; nav.hidden = true; clearTimeout(demoT); if ($('#gate')) return;
  root.innerHTML = $t`<div class="empty" id="gate"><div class="stage"></div><h1>Подпишитесь на канал Seriychik</h1><p class="dim">После этого всё откроется, а ваши огоньки останутся на месте.</p><button class="btn" data-a="channel" data-k="${esc(link)}">Открыть канал</button><button class="btn alt" data-a="gatecheck">Я подписался</button><p class="gnote">Я сделал бота для вас полностью бесплатным. Оплатить его можно простой подпиской на канал ❤️</p></div>`; light(null);
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); }
/* Любое действие: блокируем кнопку, показываем ошибку, если не вышло */
async function run(btn, fn) {
  if (busy) return; busy = true; if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { hap('err'); toast(e.message); } finally { busy = false; if (btn?.isConnected) btn.disabled = false; }
}
const ask = t => new Promise(r => { try { tg.showConfirm(t, r); } catch { r(confirm(t)); } });
const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast($t('Не удалось скопировать. Выделите текст вручную.')); } };
/* Приглашение: готовая карточка, друга выбирают в списке чатов. Старый Telegram получит обычную ссылку */
async function invite(b) {
  if (!can('8.0') || !tg.shareMessage) return share();
  await run(b, async () => { let r; try { r = await call('invitecard', { k: b?.dataset?.k }); } catch { return share(); } tg.shareMessage(r.id, ok => { if (ok) { call('invsent', {}).catch(() => {}); hap('ok'); toast($t('Отправлено. Когда друг согласится, огонёк загорится')); } }); });
}
/* С кем зажечь огонёк: те, с кем вы и так пишете каждый день. Считает userbot, раз в полдня */
let CL = null; const asked = new Set();
const closeBox = () => S.me.ub_on ? '<div class="clo"></div>' : '';
async function drawClose() {
  const e = $('.clo'); if (!e) return; if (!CL) { e.innerHTML = $t('<p class="dim small mid">Смотрим, с кем вы пишете каждый день…</p>'); CL = call('close').catch(() => null); }
  const r = await CL; if (!r) CL = null; if (!e.isConnected) return; if (!r?.list.length) { e.innerHTML = ''; return; }
  e.innerHTML = $t`<h2>С кем зажечь огонёк</h2><div class="box trs">${r.list.map(x => `<div class="row"><span class="av" data-cp="${x.i}"><i>${esc(inits(x.name))}</i></span><span class="t"><b>${esc(x.name)}</b><span class="dim small">${x.daily ? $t('Пишете каждый день') : $t`Писали ${days(x.days)} из 14`}</span></span><button class="callb${asked.has(x.i) ? ' was' : ''}" data-a="callone" data-k="${x.i}">${asked.has(x.i) ? $t('Ещё раз') : $t('Позвать')}</button></div>`).join('')}</div><p class="dim small">Видите только вы. Приглашение отправляете сами, без вас никому ничего не уйдёт.</p>`;
  e.querySelectorAll('[data-cp]').forEach(async p => { const u = await pic(`yearpic?k=c&i=${p.dataset.cp}&v=${r.ts}`); if (u && p.isConnected) { const m = new Image(); m.src = u; m.alt = ''; p.prepend(m); } });
}
const share = () => { hap(); tg?.openTelegramLink ? tg.openTelegramLink(S.share) : window.open(S.share); };
let shut = null;
/* Прокручивается карточка внутри синей шторки или вся тёмная шторка */
const sheetBox = () => $('#sheet .pcard') || $('#sheet > div');
/* Оформление «Telegram»: шторка — голубой градиент, на нём сразу содержимое, кнопки внизу на виду. Дорожка знаков бывает только на входе */
function dress(same) {
  const s = $('#sheet'), d = $('#sheet > div'), all = [...d.children], foot = [], z = all.at(-1);
  if (z?.matches('p') && all.at(-2)?.matches('.btn,.link.wide')) { let b = all.length - 2; while (b > 0 && all[b - 1].matches('.btn,.link.wide')) b--; all[b].before(z); all.splice(b, 0, all.pop()); } /* пояснение остаётся в карточке, кнопки уходят под неё */
  while (all.length > 1 && foot.length < 3 && all.at(-1).matches('.btn,.link,.two,.pinb,.foot') && !all.at(-1).matches('.link:not(.wide)')) foot.unshift(all.pop());
  /* Крестик уже есть, поэтому лишнее «Понятно» рядом с главной кнопкой не нужно */
  if (foot.length > 1) { const i = foot.findIndex(e => e.dataset.a === 'close' && [$t('Понятно'), $t('Закрыть')].includes(e.textContent.trim())); if (i > -1) foot.splice(i, 1)[0].remove(); }
  const c = document.createElement('div'), u = document.createElement('div'); c.className = 'pcard'; u.className = 'lgu pfoot';
  foot.forEach(e => e.remove()); c.append(...d.childNodes); u.append(...foot); d.innerHTML = LG.X; d.append(c); if (foot.length) d.append(u);
  s.classList.add('lg', 'pop'); s.classList.toggle('same', same); c.addEventListener('scroll', () => c.classList.toggle('scr', c.scrollTop > 6), { passive: true });
}
function sheet(html, plain) { shut = null; const s = $('#sheet'), same = !s.hidden && s.classList.contains('lg'); s.classList.remove('lg', 'pop', 'same'); s.innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>'; s.hidden = false; back(); if (!plain && LOOK.get() === 'tg') dress(same); }
/* Синяя шторка входа. Между её шагами она не выезжает заново */
function login(card, under, cls = '') { const s = $('#sheet'), same = !s.hidden && s.classList.contains('lg'); sheet(LG.frame(card, under), true); s.classList.add('lg'); s.classList.toggle('same', same); if (cls) $('#sheet .lgc').classList.add(cls); LG.track($('#sheet .lgw')); }
/* Клавиатура не закрывает шторку входа */
{ const v = window.visualViewport, f = () => { const k = Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)), s = $('#sheet'); s.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); s.classList.toggle('kb', k > 80); }; if (v) { v.addEventListener('resize', f); v.addEventListener('scroll', f); } }
const closeSheet = () => { $('#sheet').hidden = true; back(); const f = shut; shut = null; f?.(); };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
/* Касания не проходят сквозь шторку: двигается только она сама. iOS не слушается overflow, поэтому гасим жест на краях */
let touchY = 0;
$('#sheet').addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
$('#sheet').addEventListener('touchmove', e => {
  if (e.target.closest('input,textarea')) return; /* в поле палец двигает курсор и вызывает «Вставить» */
  if (e.touches.length > 1) return e.preventDefault();
  const box = sheetBox(), y = e.touches[0].clientY, up = y < touchY, max = box ? box.scrollHeight - box.clientHeight : 0; touchY = y;
  if (!box?.contains(e.target) || max < 1 || (up ? box.scrollTop >= max - 1 : box.scrollTop <= 0)) if (e.cancelable) e.preventDefault();
}, { passive: false });
function back() { try { open || !$('#sheet').hidden ? tg.BackButton.show() : tg.BackButton.hide(); } catch {} }
let trail = [], Y = null;
const go = to => { $('#sheet').hidden = true; trail.push(open); open = to; scrollTo(0, 0); render(); };
const goBack = () => { if (!$('#sheet').hidden) return closeSheet(); if (Y?.back()) return; open = trail.pop() || null; scrollTo(0, 0); render(); };

/* Тепло огонька: 1 — горит, 0 — почти погас. Первые 12 часов дня горит ровно, потом сереет к полуночи */
const ACT = { chat: '<path d="M12 4.200c4.700 0 8.500 3.100 8.500 7s-3.800 7-8.500 7c-.9 0-1.700-.1-2.500-.3L5.200 19.800l.9-3.400C4.500 15.100 3.500 13.300 3.500 11.200c0-3.900 3.800-7 8.500-7Z"/>', story: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="10.500 2.850"/><path d="M12 8.500v7M8.500 12h7"/>', cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="3.500"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', add: '<circle cx="10" cy="8" r="3.800"/><path d="M3 19.500c0-3.600 3-6 7-6 1.500 0 2.900.3 4 .9M18 14.500v6M15 17.500h6"/>', look: '<path d="M14.500 4.200 19.800 9.500 11 18.300 5.700 13ZM5 14.500l4.500 4.500c-1.200 1.500-3.500 2-6 1.500-.5-2.500 0-4.800 1.500-6Z"/>' };
const act4 = (a, k, t, x = '') => `<button data-a="${a}"${x}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACT[k]}</svg>${t}</button>`;
const pairRow = f => LOOK.get() === 'tg' ? `<div class="acts">${act4('story', 'story', $t('Сторис'), ` data-id="${f.id}"`)}${act4('open', 'cal', $t('Календарь'), ` data-id="${f.id}"`)}${act4('look', 'look', $t('Вид'), ` data-id="${f.id}"`)}${act4('write', 'chat', $t('Написать'), ` data-id="${f.id}"`)}</div>` : $t`<div class="two"><button class="btn alt" data-a="story" data-id="${f.id}">Создать сторис</button><button class="btn alt" data-a="open" data-id="${f.id}">Календарь</button></div>`;
const GIFT = '<path d="M4 11.500h7.200V21H5.500A1.500 1.500 0 0 1 4 19.500zM12.800 11.500H20v8a1.500 1.500 0 0 1-1.500 1.500h-5.700zM3 7h18v3.200H3z"/><path d="M12 7C9 7 7 5.900 7 4.400 7 2 11 2.200 12 7c1-4.800 5-5 5-2.600C17 5.900 15 7 12 7Z" fill="none" stroke="currentColor" stroke-width="1.800"/>';
const heat = f => f.lost ? 0 : f.me && f.peer ? 1 : Math.max(.04, Math.min(1, f.left / 720));
const isKid = f => face3(f?.skin);
const cold = (f, who) => f[who] ? 0 : f.lost ? 1 : 1 - heat(f);
const ago = d => d <= 1 ? $t('вчера') : $t`${days(d)} назад`;
const status = f => {
  const n = f.name, h = heat(f);
  if (f.lost && isKid(f)) return f.me ? $t`Вы вернулись. Огонёк разгорится, когда напишет ${n}` : f.peer ? $t`${n} уже раздувает огонёк, дело за вами` : $t('Напишите друг другу, и огонёк разгорится');
  if (f.lost) return f.me ? $t`Вы вернулись. Лёд растает, когда напишет ${n}` : f.peer ? $t`${n} уже греет лёд, дело за вами` : $t('Напишите друг другу, и лёд растает');
  if (f.me && f.peer) return $t('Огонёк согревает вас обоих');
  const end = h < 1 ? $t`погаснет через ${left(f.left)}` : $t`до конца дня ${left(f.left)}`;
  return (f.me ? (h < 1 ? $t`${n} молчит` : $t`Ждём: ${n}`) : f.peer ? (h < 1 ? $t('Молчите только вы') : $t`${n} уже здесь`) : h < 1 ? $t('Вы оба молчите') : $t('Сегодня ещё никто не писал')) + `, ${end}`;
};
const blame = f => f.lost.me === f.lost.peer ? $t('Молчали оба.') : f.lost.me ? $t`Не хватило сообщения: ${f.name}.` : $t('Не хватило вашего сообщения.');
const mood = (f, who) => f[who] ? (f.lost ? (isKid(f) ? $t('раздувает огонёк') : $t('греет лёд')) : $t('греет огонёк')) : f.lost ? (isKid(f) ? $t('молчит') : $t('во льду')) : heat(f) < 1 ? $t('замерзает') : $t('пока молчит');

/* Фото профилей: свои и второго участника */
const photos = new Map(), inits = n => ([...String(n).trim()][0] || '?').toUpperCase();
function photo(id, who) {
  const k = who === 'me' ? 'me' : id;
  if (!photos.has(k)) photos.set(k, (async () => { const r = await fetch(`/api/photo?id=${encodeURIComponent(id)}&who=${who}`, { headers: { 'x-init-data': tg?.initData || '' } }); if (r.status !== 200) return null; const m = new Image(); m.src = URL.createObjectURL(await r.blob()); await m.decode(); return m; })().catch(() => null));
  return photos.get(k);
}
const ava = (f, who, cls = '') => { const c = cold(f, who); return `<span class="av ${cls}${f[who] ? ' warm' : ''}" style="--c:${c.toFixed(2)}" data-ph="${f.id}" data-who="${who}"><i>${esc(inits(who === 'me' ? S.me.name : f.name))}</i></span>`; };
function fillPhotos() { document.querySelectorAll('[data-ph]').forEach(async e => { const m = await photo(e.dataset.ph, e.dataset.who); if (m && e.isConnected && !e.querySelector('img')) { const x = new Image(); x.src = m.src; x.alt = ''; x.draggable = false; e.prepend(x); } });
  document.querySelectorAll('.duo .av.big[data-ph][style],.head .av[data-ph]').forEach(e => chip(e, () => photo(e.dataset.ph, e.dataset.who), hap)); }
function half(g, x, name, m) { if (m) { const s = Math.min(m.naturalWidth, m.naturalHeight); g.drawImage(m, (m.naturalWidth - s) / 2, (m.naturalHeight - s) / 2, s, s, x, 0, 512, 512); } else { const l = g.createLinearGradient(x, 0, x, 512); l.addColorStop(0, '#5f86a0'); l.addColorStop(1, '#2f4a60'); g.fillStyle = l; g.fillRect(x, 0, 512, 512); g.fillStyle = '#e9f5fc'; g.font = '700 240px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(inits(name), x + 256, 270); } }
/* Картинка для кубика льда: слева ваше фото, справа второго */
async function pair(f, done) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  half(g, 0, S.me.name); half(g, 512, f.name); done(c);
  const [a, b] = await Promise.all([photo(f.id, 'me'), photo(f.id, 'peer')]); if (a || b) { half(g, 0, S.me.name, a); half(g, 512, f.name, b); done(c); }
}
/* Фраза, которая уйдёт по нажатию от вошедшего */
const sayLine = f => S.me.ub_on && f.say ? $t`<p class="note mid sayl">Уйдёт сразу от вас: «${esc(f.say)}»</p>` : '';
/* Сообщения считаются сами: главное действие — написать. Иначе день закрывают отметками, и рядом есть объяснение */
const mainBtn = f => {
  const ice = f.lost ? ' icy' : '', q = $t('<button class="qm" data-a="why" aria-label="Зачем отмечаться">?</button>');
  if (f.auto && !(f.me && f.peer)) {
    if (f.me) return `<button class="btn${ice}" data-a="${S.me.ub_on ? 'poke' : 'nudge'}" data-id="${f.id}">${$t('Напомнить другу')}</button>${sayLine(f)}`;
    return (f.username || S.me.ub_on ? `<button class="btn${ice}" data-a="${S.me.ub_on ? 'poke' : 'write'}" data-id="${f.id}">${f.lost ? (isKid(f) ? $t('Написать и зажечь') : $t('Написать и растопить лёд')) : $t('Написать другу')}</button>${sayLine(f)}` : $t`<p class="note mid">Напишите другу в Telegram, и сообщение засчитается само.</p>`) + $t`<div class="man"><button class="link" data-a="check" data-id="${f.id}">Отметиться вручную</button>${q}</div>`;
  }
  return !f.me ? `<div class="ck"><button class="btn${ice}" data-a="check" data-id="${f.id}">${f.lost ? (isKid(f) ? $t('Зажечь снова') : $t('Растопить лёд')) : $t('Отметиться')}</button>${q}</div>` : !f.peer ? $t`<button class="btn" data-a="nudge" data-id="${f.id}">Напомнить другу</button>` : '';
};
/* Число стоит рядом с огоньком, как в TikTok; у льда числа нет */
const PEN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.700 5.300 18.700 9.300 9 19H5v-4ZM16 4l1.600-1.600a1.400 1.400 0 0 1 2 0l2 2a1.400 1.400 0 0 1 0 2L20 8Z"/></svg>';
/* Уровень и путь до следующего. Нажатие открывает карту */
const lvBar = f => { const n = levelOf(f.best), x = LEVELS[n]; return `<button class="lvb" data-a="map" data-id="${f.id}"><img src="/map/i-${(x || LEVELS[n - 1]).k}.webp" alt=""><span class="t"><b>${n ? $t`Уровень ${n}` : $t('Карта Серийчика')}</b><span class="lvp"><i style="width:${x ? Math.max(5, 100 * f.streak / x.d) : 100}%"></i></span><span class="small">${x ? $t`${x.t} через ${days(x.d - f.streak)}` : $t('Вся карта пройдена')}</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>`; };
/* Нажатие на огонёк: прыжок, а с 21 дня ещё и танец */
let moveN = 0;
function move(f, force) {
  const e = $('.lit .flame'), n = levelOf(f?.best || 0); if (!e || n < 2 || e.getAnimations().length) return; hap('medium'); moveN++; const dance = force ? force === 'dance' : n >= 8 && moveN % 3 === 0;
  e.style.transformOrigin = '50% 88%'; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  e.animate(dance ? [0, -14, 12, -14, 12, -10, 0].map((r, i) => ({ transform: `translateY(${i % 2 ? -10 : 0}px) rotate(${r}deg) scale(${i % 2 ? '.97,1.04' : '1.04,.96'})` })) : [{ transform: 'none' }, { transform: 'scale(1.12,.84)', offset: .16 }, { transform: 'translateY(-46px) scale(.92,1.1)', offset: .45 }, { transform: 'translateY(0) scale(1.1,.88)', offset: .74 }, { transform: 'translateY(-8px) scale(.98,1.02)', offset: .87 }, { transform: 'none' }], { duration: dance ? 1900 : 760, easing: 'ease-in-out' });
  const s = $('.lit .stage'); for (let i = 0; i < (dance ? 14 : 8); i++) { const p = document.createElement('i'); p.className = 'pop1'; p.textContent = dance ? ['✨', '🎵', '💛'][i % 3] : ['✨', '🧡'][i % 2]; s.append(p); const a = (i / 8 + Math.random() * .1) * Math.PI * 2, r = 80 + Math.random() * 50; p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translate(calc(-50% + ${Math.cos(a) * r}px),calc(-50% + ${Math.sin(a) * r - 30}px)) scale(1)`, opacity: 0 }], { duration: 900 + Math.random() * 500, delay: dance ? i * 90 : 180, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }).onfinish = () => p.remove(); }
}
let tap = null;
document.addEventListener('pointerdown', e => { tap = e.target.closest?.('.lit .flame') ? [e.clientX, e.clientY, e.timeStamp] : null; }, true);
document.addEventListener('pointerup', e => { if (!tap || Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) > 8 || e.timeStamp - tap[2] > 350) return; tap = null; move(open ? S.flames.find(x => x.id === open) : S.flames[0]); }, true);
const hero = f => $t`${f.bg && !f.lost ? `<div class="hbg" style="background-image:url(/bg/${f.bg}.webp)" aria-hidden="true"></div>` : ''}<button class="fname" data-a="look" data-id="${f.id}" aria-label="${esc(f.title || $t('Огонёк'))}. Изменить имя, персонажа и цвет"><b>${esc(f.title || $t('Огонёк'))}</b>${PEN}</button>${f.lost ? '<div class="stage"></div>' : `<div class="lit${isKid(f) ? ' kd' : ''}"><div class="stage"></div><b style="--n:${String(f.streak).length}">${f.streak}</b></div>`}
  <div class="count${f.lost ? ' ice' : ''}">${f.lost ? $t`<b class="w">Огонёк погас ${ago(f.lost.days)}</b>Серия была ${days(f.lost.n)}. ${esc(blame(f))}` : $t`${days(f.streak, 1)} подряд`}<div class="dim small">${esc(status(f))}</div>${GR.chip(f)}</div>
  <div class="duo">${['me', 'peer'].map(w => `<div>${ava(f, w, 'big')}<b>${w === 'me' ? $t('Вы') : esc(f.name)}</b><span class="small${f[w] ? ' hot' : cold(f, w) > .05 ? ' cool' : ' dim'}">${mood(f, w)}</span></div>`).join('')}</div>
${mainBtn(f)}`;
const tshop = () => { const at = open; return toyShop({ root, call, esc, STAR, id: at.slice(6), flames: () => S.flames, isOpen: () => open === at, state: (id, r) => { const f = S.flames.find(x => x.id === id); if (f) Object.assign(f, { toy: r.on, ghost: r.ghost }); if (S.toys) S.toys.own = r.shelf; }, invoice, run, toast, hap, look: f => lookSheet(f), invite: () => acts.invite() }); };
/* Витрина игрушек: строка на главной и в подарках */
const toyCard = f => `<button class="lvb tyc" data-a="toyshop" data-id="${f?.id || ''}"><img src="/toy/${f?.toy || 'bear'}.webp" alt=""><span class="t"><b>${f?.toy ? $t('Общая игрушка') : $t('Игрушка на двоих')}</b><span class="small">${f?.toy ? $t('Поменять или выбрать ещё одну') : $t('Её увидите только вы и друг')}</span></span>${ARR}</button>`;
function light(f) { const p = $('.stage'); fillPhotos(); if (p) burn(p, f); }
/* Ставит на место огонёк нужного вида. Пока грузился один, могли открыть другой: тогда первый не показываем */
let burnN = 0;
function burn(p, f, h = f ? heat(f) : 1) {
  const n = ++burnN;
  if (isKid(f)) { F = null; return kid(p, h, f.hue, () => n === burnN && p.isConnected, f.lost ? null : f.wear, f.skin).then(x => { if (x) { F = x; if (f?.id && f.skin === 'hood' && p.matches('main .stage, #app .stage, .lit .stage')) { const shop = () => { hap(); go('tshop:' + f.id); }; if (f.toy) beside(p, f.toy, () => n === burnN && p.isConnected, shop); else if (f.ghost) toyGhost(p, shop); else p.querySelector('.tby')?.remove(); } } }).catch(() => { if (n === burnN && p.isConnected) p.innerHTML = lookIcon(f, 'still', h); }); }
  if (f?.lost) { const c = Math.min(1, .35 + .22 * f.lost.days) * (f.me || f.peer ? .5 : 1); F = null; return pair(f, x => { if (n === burnN && p.isConnected) F = cube(p, c, x); }); }
  F = flame(p, h, f?.hue);
}
/* ---- вид общего огонька: имя, персонаж, цвет ---- */
let LK = null;
function lookSheet(f) {
  LK = { f, skin: f.skin, hue: f.hue, out: false };
  sheet($t`<div class="lkst"></div><div class="seg" role="tablist"><button role="tab" data-a="lkout" data-k="">Горит</button><button role="tab" data-a="lkout" data-k="1">Погас</button></div>
    <label class="fld"><span>Имя огонька</span><input name="ltitle" maxlength="20" placeholder="Огонёк" value="${esc(f.title)}" autocomplete="off" enterkeyhint="done"></label>
    <h3>Персонаж</h3><div class="pick p3 lks">${[['std', $t('Стеклянный')], ['kid', $t('С глазами')], ['hood', $t('В худи')]].map(([k, t]) => `<button data-a="lkskin" data-k="${k}">${lookIcon({ skin: k, hue: 'fire' }, 'lkic')}<span>${t}</span></button>`).join('')}</div>
    <h3>Цвет</h3><div class="hues">${Object.entries(TONES).map(([k, t]) => `<button data-a="lkhue" data-k="${k}" aria-label="${t[0]}" style="--h:${t[4]}"></button>`).join('')}</div>
    <button class="btn alt" data-a="map" data-id="${f.id}">Наряды и фоны</button>${S.gifts.includes('horns') ? $t('<button class="btn alt" data-a="horns">Рожки</button>') : ''}<p class="dim small mid">Огонёк у вас общий. ${esc(f.name)} увидит то же самое и получит уведомление.</p><button class="btn" data-a="lksave">Сохранить</button>`);
  shut = () => { LK = null; const x = S.flames.find(y => y.id === f.id) || f; light(x); }; drawLook();
}
function drawLook() {
  const { f, skin, hue, out } = LK, on = (a, v) => document.querySelectorAll(`#sheet [data-a=${a}]`).forEach(b => b.setAttribute('aria-selected', b.dataset.k === v));
  on('lkskin', skin); on('lkhue', hue); on('lkout', out ? '1' : ''); document.querySelectorAll('#sheet .lkic').forEach(i => { i.style.filter = TONES[hue][5]; });
  burn($('#sheet .lkst'), { ...f, skin, hue, me: true, peer: true, lost: out ? { days: 2 } : null });
}

/* Остальные огоньки: как список чатов, у каждого коротко, что делать сейчас. Ждут вас — кнопка сразу в строке */
const brief = f => f.lost ? $t('Погас, можно вернуть') : f.me && f.peer ? $t('Сегодня отметились оба') : f.me ? $t`Ждём ответа, ещё ${left(f.left)}` : $t`Осталось ${left(f.left)}`;
const pal = f => { const due = !f.me; return `<div class="pal"><button class="pmain" data-a="open" data-id="${f.id}">${ava(f, 'peer')}<span class="t"><b>${esc(f.name)}${f.lost ? '' : `<span class="pn">${lookIcon(f, 'mini', heat(f))}${f.streak}</span>`}</b><span class="small${due && !f.lost && f.left < 360 ? ' due' : ''}">${esc(brief(f))}</span></span></button>${due ? `<button class="pgo" data-a="write" data-id="${f.id}">${$t('Написать')}</button>` : f.peer ? '<svg class="pok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19.500 7"/></svg>' : ''}</div>`; };
const pals = l => `<h2>${$t('Друзья')}</h2><div class="box pals">${l.map(pal).join('')}<button class="padd" data-a="invite"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACT.add}</svg></i>${$t('Зажечь огонёк с другом')}</button></div>`;
/* Всё, что можно получить, одним блоком: уровень, знаки, игрушка */
const goals = f => `<h2>${$t('Награды')}</h2><div class="goals">${lvBar(f)}${GR.card()}${f.skin === 'hood' ? toyCard(f) : ''}</div>`;
function home() {
  if (!S.flames.length) {
    root.innerHTML = $t`<div class="empty"><img class="gpic hf" src="/map/g-half.webp" alt=""><h1>Ваша половина уже горит</h1><p class="dim">Вторую зажжёт друг. Отправьте ему приглашение, и когда он согласится, огонёк загорится целиком.</p><button class="btn" data-a="invite">Выбрать друга</button><button class="btn alt" data-a="copylink">Скопировать ссылку</button></div>${S.city?.open ? townCard(S.city) : ''}${S.village && !S.me.admin ? villageCard(S.village) : ''}${GR.card()}${closeBox()}${S.me.ub_on || !S.me.ub_ready ? '' : $t('<button class="lvb" data-a="ub"><img src="/year/half.webp" alt=""><span class="t"><b>Не знаете, кого позвать?</b><span class="small">Войдите, и покажем, с кем вы пишете каждый день</span></span>') + ARR + '</button>'}<button class="link wide" data-a="how">Как это работает</button>`;
    drawClose(); return light(null);
  }
  const [f, ...rest] = S.flames;
  root.innerHTML = hero(f) + pairRow(f) + pals(rest) + closeBox() + goals(f) + (S.city?.open ? townCard(S.city) : '') + (S.village && !S.me.admin ? villageCard(S.village) : '') + $t`<button class="link wide" data-a="how">Как это работает</button>`;
  drawClose(); light(f);
}
function calendar(f) {
  const out = [], end = f.today, start = end - 27 - ((new Date((end) * 864e5).getUTCDay() + 6) % 7);
  for (let d = start; d <= end; d++) {
    const c = f.cal[d] || {}, dt = new Date(d * 864e5).getUTCDate();
    const born = Math.floor(f.created / 864e5) - 1, cls = [c.day ? 'done' : c.lost || c.frozen ? 'ice' : (c.me ? 'l ' : '') + (c.peer ? 'r' : ''), d < born ? 'out' : '', d === end ? 'now' : ''].join(' ');
    out.push(`<i class="${cls}" aria-label="${dt}: ${c.day ? $t('засчитан') : c.frozen ? $t('заморозка') : c.me || c.peer ? $t('отметился один') : $t('пусто')}"><span style="position:relative;z-index:1">${c.lost ? '🧊' : c.frozen ? '❄︎' : dt}</span></i>`);
  }
  return `<div class="cal">${out.join('')}</div>`;
}
async function flamePage() {
  root.innerHTML = '<div class="sk"></div>';
  let f; try { f = await call('flame?id=' + encodeURIComponent(open)); } catch (e) { open = null; toast(e.message); return render(); }
  if (open !== f.id) return;
  root.innerHTML = hero(f) + $t`<button class="btn alt" data-a="story" data-id="${f.id}">Создать сторис</button><h2>Последние недели</h2>${calendar(f)}<p class="dim small" style="margin-top:12px">Целая клетка: были оба. Половина: только один. Снежинка: день спасла заморозка. Лёд: огонёк погас.</p>
    <div class="box">${f.msgs ? $t`<div class="row"><span class="t">Сообщений</span><span class="n">${f.msgs.toLocaleString(locale())}</span></div>` : ''}<div class="row"><span class="t">Дней общаетесь</span><span class="n">${f.talk}</span></div><div class="row"><span class="t">Лучшая серия</span><span class="n">${f.best}</span></div><div class="row"><span class="t">Заморозки<span class="dim small" style="display:block">Спасают пропущенный день. Новая за каждые 7 дней</span></span><span class="n">${f.freezes}</span></div><div class="row"><span class="t">День заканчивается в полночь</span><span class="dim small">${esc(f.tz.split('/').pop().replace(/_/g, ' '))}</span></div></div>
    <button class="link red" data-a="end" data-id="${f.id}" data-n="${esc(f.name)}">Завершить огонёк</button>`;
  light(f);
}
/* ---- очки, задания, награды ---- */
const pts = n => { const a = n % 10, b = n % 100; return n.toLocaleString(locale()) + ' ' + (form(n, $t('очко'), $t('очка'), $t('очков'))); };
const AW = [3, 7, 14, 30, 50, 100, 200, 365];
let TALL = false;
/* Тонкие значки заданий, как в окне рейтинга Telegram */
const TOUT = { circle: '<circle cx="12" cy="12" r="9"/><path d="M10 8.600v6.800l5.400-3.400z"/>', duet: '<circle cx="8.700" cy="12" r="6"/><path d="M12.900 7.700a6 6 0 1 1 0 8.600"/>', voice: '<path d="M3.500 10.500v3M7.750 7v10M12 4v16M16.250 7.500v9M20.500 10.500v3"/>', photo: '<path d="M8.300 6.500 9.600 4.700h4.800l1.300 1.800H18a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9.500a3 3 0 0 1 3-3z"/><circle cx="12" cy="13" r="3.700"/>', song: '<path d="M9 17.500V6l10.500-2v11.500"/><ellipse cx="6.500" cy="17.500" rx="2.500" ry="2.300"/><ellipse cx="17" cy="15.500" rx="2.500" ry="2.300"/>', early: '<path d="M6.500 16a5.500 5.500 0 0 1 11 0M2.500 16h1.800M19.700 16h1.800M12 5v2.300M4.900 8.900l1.600 1.600M19.100 8.900l-1.600 1.600M5 20h14"/>', talk: '<path d="M10 4c4 0 7 2.500 7 5.700s-3 5.700-7 5.700c-.8 0-1.500-.1-2.200-.3L4.500 16.700l.7-2.800C3.800 12.900 3 11.400 3 9.700 3 6.500 6 4 10 4z"/><path d="M19.300 11c1.100.9 1.700 2 1.700 3.300 0 1.400-.7 2.600-1.800 3.500l.6 2.200-2.800-1.200c-2.200.5-4.300 0-5.700-1.200"/>', auto: '<path d="M13 3 5.500 13.500H12L11 21l7.500-10.500H12z"/>' };
const lineIc = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TOUT[k]}</svg>`;
const CROWN = '<svg viewBox="0 0 30 24" fill="currentColor" aria-hidden="true"><path d="M4.600 9.300 9 11.800a1 1 0 0 0 1.400-.4L14 5a2.700 2.700 0 1 1 2 0l3.600 6.400a1 1 0 0 0 1.400.4l4.400-2.500a2.500 2.500 0 1 1 1.700 1.200l-2.200 9.300a2 2 0 0 1-2 1.600H7.100a2 2 0 0 1-2-1.600L2.900 10.500a2.500 2.500 0 1 1 1.700-1.200z"/></svg>';
/* Страница собрана как окно «Рейтинг» в Telegram: пузырь с очками над полосой, ниже список с метками */
function awards() {
  const P = S.points, have = new Map(S.awards.map(a => [a.n, a.ts])), next = AW.find(n => !have.has(n)), was = AW.filter(n => P.cost[n] <= P.total).pop(), from = was ? P.cost[was] : 0, auto = S.biz.on || S.me.ub_on || S.flames.some(f => f.auto), num = n => n.toLocaleString(locale());
  const p = next ? Math.max(0, Math.min(100, 100 * (P.total - from) / (P.cost[next] - from))) : 100, ends = `<span>${was ? NAMES[was] : $t('Начало')}</span><span>${next ? NAMES[next] : ''}</span>`, one = S.flames.length === 1 && S.flames[0];
  root.innerHTML = `<div class="rt"><h1 class="mid">${$t('Награды')}</h1>
  <div class="rtb" style="--p:${p.toFixed(1)}%"><div class="rtp" role="img" aria-label="${pts(P.total)}">${CROWN}<b>${num(P.total)}</b>${next ? `<span>/ ${num(P.cost[next])}</span>` : ''}</div><i class="rta"></i><div class="rtl">${ends}<div aria-hidden="true">${ends}</div></div></div>
  <p class="rts">${next ? $t`До следующего огонька ${pts(Math.max(0, P.cost[next] - P.total))}.<br>Он ждёт во льду.` : $t('Все огоньки на свободе')}${next ? ` <button data-a="nextaw" data-k="${next}">${$t('Посмотреть')} <svg viewBox="0 0 8 14" aria-hidden="true"><path d="m1.200 1.200 5.600 5.800-5.600 5.800" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}</p>
  <h2 class="rth">${$t('Очки дают за общение с друзьями.<br>Задания на сегодня:')}</h2>
  <div class="rti">${auto ? '' : `<button data-a="biz">${lineIc('auto')}<span><b>${$t('Автозачёт')}</b><span><i>${$t('Включить')}</i>${$t('Очки засчитаются сами, по вашим сообщениям.')}</span></span></button>`}${[...P.tasks].sort((a, b) => a.done - b.done).slice(0, TALL ? 99 : 3).map(t => `<div>${lineIc(t.id)}<span><b>${t.t}</b><span><i${t.done ? ' class="off"' : ''}>${t.done ? $t('Готово') : '+' + pts(t.p)}</i>${t.d}.${!t.done && t.need > 1 && t.have ? ' ' + $t`Уже ${t.have} из ${t.need}.` : ''}</span></span></div>`).join('')}</div>
  ${TALL ? '' : `<button class="rtall" data-a="tall">${$t`Все задания: ${P.tasks.length}`}</button>`}
  <button class="btn rtg" ${one ? `data-a="write" data-id="${one.id}"` : S.flames.length ? 'data-a="tab" data-k="home"' : 'data-a="share"'}>${S.flames.length ? $t('Написать другу') : $t('Позвать друга')}</button>
  ${GR.premium()}
  ${GR.special()}
  <h2>${$t('Огоньки во льду')}</h2>
  <div class="aw aw4">${AW.map(n => `<div class="cell" role="button" tabindex="0" data-n="${n}" data-free="${have.has(n) ? 1 : 0}" aria-label="${NAMES[n]}">${award(n, have.has(n))}<span class="small${have.has(n) ? ' own' : ''}">${have.has(n) ? $t('Ваш') : pts(P.cost[n])}</span></div>`).join('')}</div><p class="cap2">${$t('Лёд тает за очки. Нажмите на огонёк, чтобы покрутить его.')}</p></div>`;
  /* Пузырь стоит над концом полосы, но не вылезает за края */
  const w = $('.rtb'), b = $('.rtp'), W = w.clientWidth, x = W * p / 100, h = b.offsetWidth / 2; b.style.left = Math.max(h, Math.min(W - h, x)) + 'px'; $('.rta').style.left = Math.max(26, Math.min(W - 26, x)) + 'px';
  root.querySelectorAll('.aw .cell').forEach(c => grabbable(c, hap, awardSheet)); GR.wire(root); setTimeout(() => { if (tab === 'awards' && !open) warmUp(have.size); }, 500);
}
function awardSheet(c) {
  const n = +c.dataset.n, a = S.awards.find(x => x.n === n), left = S.points.cost[n] - S.points.total; hap();
  sheet($t`<div class="bigaw">${award(n, !!a)}</div><h2 class="mid big">${NAMES[n]}</h2>${a ? $t`<p class="mid dim">Растаял ${new Date(a.ts).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</p>` : $t`<p class="mid">Лёд растает, когда наберёте ${pts(S.points.cost[n])}. Осталось ${pts(Math.max(0, left))}.</p><p class="mid dim small">Или сразу, если продержите с другом ${days(n)} подряд.</p>`}<button class="btn alt" data-a="close">Понятно</button>`);
}
/* ---- подарки Telegram ---- */
const STAR = star('star');
let GL = null, GF = null;
const gan = (g, cls = '') => `<span class="gan ${cls}" data-id="${g.id}" data-kind="${g.kind}" data-e="${esc(g.e)}"></span>`;
const friends = () => $t`<div class="fr" role="radiogroup" aria-label="Кому">${S.flames.map(f => `<button role="radio" aria-checked="${f.id === GF}" data-a="gfriend" data-k="${f.id}">${ava({ ...f, peer: true }, 'peer')}<span class="small">${esc(f.name)}</span></button>`).join('')}</div>`;
/* Звёзды вокруг фото: места и цвета постоянные, мерцание вразнобой */
const sky = () => `<div class="sky" aria-hidden="true">${Array.from({ length: 54 }, (_, i) => { const a = i * 2.39996, d = 13 + 6.1 * Math.sqrt(i), z = 7 + (i * 7) % 11; return `<i style="left:${(50 + Math.cos(a) * d * .98).toFixed(1)}%;top:${(46 + Math.sin(a) * d * .95).toFixed(1)}%;width:${z}px;height:${z}px;color:${['#ffc23a', '#ff9f4a', '#ffe08a', '#ff7a4f'][i % 4]};animation-delay:-${(i * .37 % 3.6).toFixed(2)}s"></i>`; }).join('')}</div>`;
const giftFace = () => { const f = S.flames.find(x => x.id === GF), e = $('#gface'); if (e) e.innerHTML = f ? ava({ ...f, peer: true }, 'peer') : `<div style="height:112px">${eimg('orange', 'gf0')}</div>`; fillPhotos(); };
async function gifts() {
  if (!S.flames.some(f => f.id === GF)) GF = S.flames[0]?.id || null;
  root.innerHTML = $t`<div class="ghead gs">${sky()}<h1>Подарить другу</h1><p>Настоящий подарок Telegram</p></div>${friends()}${toyCard()}<div id="gl"><div class="sk"></div></div>`; giftFace();
  if (!GL) try { GL = (await call('gifts')).list; } catch (e) { if (tab !== 'gifts' || open) return; $('#gl').innerHTML = $t`<p class="dim mid">${esc(e.message)}</p><button class="btn alt" data-a="tab" data-k="gifts">Попробовать ещё раз</button>`; return; }
  const box = $('#gl'); if (!box) return;
  if (!GL.length) { GL = null; box.innerHTML = $t('<p class="dim mid">Telegram сейчас не отдаёт список подарков. Загляните через несколько минут.</p>'); return; }
  box.innerHTML = $t`<div class="ggrid">${GL.map(g => $t`<button data-a="gift" data-k="${g.id}" aria-label="Подарок ${esc(g.e)}, ${g.stars} звёзд, плюс ${pts(g.stars)}">${gan(g)}<span class="price">${STAR}${g.stars}</span>${g.left ? $t`<i class="lim">ещё ${g.left}</i>` : ''}</button>`).join('')}</div><p class="cap2">Цена как в Telegram. За каждую звезду вы получаете одно очко к наградам. Если подарок не дойдёт, звёзды вернутся.</p>`;
  showGifts(box);
}
function giftSheet(g) {
  const f = S.flames.find(x => x.id === GF);
  if (!f) return sheet($t`<div class="bigaw">${gan(g, 'big')}</div><h2 class="mid big">Кому подарить?</h2><p class="mid dim">Дарить можно тем, с кем у вас горит огонёк. Позовите друга, это одна кнопка.</p><button class="btn" data-a="share">Позвать друга</button><button class="btn alt" data-a="close">Позже</button>`), loopGift($('#sheet .gan'));
  sheet($t`<div class="bigaw">${gan(g, 'big')}</div><h2 class="mid big">Кому: ${esc(f.name)}</h2><p class="mid">Вам <b class="hot">+${pts(g.stars)}</b> к наградам</p>${inp('gtext', $t('Подпись, если хотите'), $t('maxlength="80" placeholder="С праздником!" enterkeyhint="done"')).replace('autocapitalize="off"', '')}
    <button class="btn" data-a="pay" data-k="${g.id}">Подарить за ${g.stars} ${STAR}</button><button class="btn alt" data-a="close">Не сейчас</button><p class="dim small mid" style="margin:12px 0 0">Подарок придёт от Seriychik с вашим именем в подписи.</p>`); loopGift($('#sheet .gan'));
}
/* ---- ёлка ---- */
const pics = new Map(), pic = p => { if (!pics.has(p)) pics.set(p, fetch('/api/' + p, { headers: { 'x-init-data': tg?.initData || '' } }).then(async r => r.status === 200 ? URL.createObjectURL(await r.blob()) : null).catch(() => null)); return pics.get(p); };
const tgLink = u => tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u);
const isPrem = () => !!tg?.initDataUnsafe?.user?.is_premium;
const fir = slug => { Y = treePage({ trees: () => go('trees'), premium: isPrem, bot: () => S.bot, call, esc, inits, sheet, closeSheet, hap, toast, run, pts, STAR, gan, invoice, ask, tgLink, pic, share: T => tgLink(T.share), catalog: async () => (await call('toys')).list, story: async (cv, T) => {
  if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис.'));
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .9)); let r; try { r = await fetch('/api/card', { method: 'POST', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'image/jpeg' }, body: blob }); } catch { throw new Error($t('Нет связи. Проверьте интернет и попробуйте ещё раз.')); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || $t('Не удалось подготовить картинку.')); const prem = isPrem();
  tg.shareToStory(j.url, { text: $t('Моя ёлка 🎄 Повесь на неё подарок') + (prem ? '' : ' ' + T.link), ...(prem && { widget_link: { url: T.link, name: $t('Повесить подарок') } }) }); told('tree');
} }, root, slug); };
/* Ёлки других пользователей */
const toysN = n => { const a = n % 10, b = n % 100; return n ? n + ' ' + (form(n, $t('игрушка'), $t('игрушки'), $t('игрушек'))) : $t('Пока без игрушек'); };
async function treesPage() {
  root.innerHTML = $t('<h1 class="mid">Другие ёлки</h1><p class="dim mid">Загружаем…</p>'); let L; try { L = await call('trees'); } catch (e) { if (open === 'trees' && !e.gate) root.innerHTML = $t`<h1 class="mid">Другие ёлки</h1><p class="dim mid">${esc(e.message)}</p>`; return; } if (open !== 'trees') return;
  const box = (h, l) => l.length ? `<h2>${h}</h2><div class="box trs">${l.map(t => `<button class="row" data-a="totree" data-k="${t.slug}"><span class="av" data-pic="photo?p=${t.slug}"><i>${esc(inits(t.name))}</i></span><span class="t"><b>${esc(t.name)}</b><span class="dim small">${toysN(t.n)}</span></span></button>`).join('')}</div>` : '';
  root.innerHTML = $t`<h1 class="mid">Другие ёлки</h1><p class="dim mid">Загляните в гости и повесьте игрушку.</p>${box($t('Друзья'), L.friends)}${box($t('Здесь висят ваши игрушки'), L.hung)}${box($t('Открытые для всех'), L.open)}${L.open.length ? '' : $t`<h2>Открытые для всех</h2><p class="dim small">${L.pub ? $t('Кроме вас пока никто не открыл свою ёлку.') : $t('Пока никто не открыл свою ёлку. Станьте первым.')}</p>`}
    <h2>Моя ёлка</h2><div class="box"><button class="row" role="switch" aria-checked="${L.pub}" data-a="treepub"><span class="t">Показывать всем<span class="dim small wrap" style="display:block">Любой пользователь увидит ваше имя, фото и игрушки и сможет повесить свою</span></span><span class="sw"></span></button></div>`;
  root.querySelectorAll('[data-pic]').forEach(async e => { const u = await pic(e.dataset.pic); if (u && e.isConnected) { const m = new Image(); m.src = u; m.alt = ''; e.prepend(m); } });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
/* Счёт и ожидание результата. make(chat) создаёт заказ; chat — старый Telegram, счёт уходит сообщением */
async function invoice(b, make, st0 = 'giftstatus') {
  const inside = can('6.1') && tg.openInvoice, o = await make(!inside); if (!inside) return 'chat';
  const how = await new Promise(r => tg.openInvoice(o.link, r)); if (how === 'cancelled') return how; if (how === 'failed') throw new Error($t('Оплата не прошла. Звёзды не списаны.'));
  b.textContent = $t('Отправляем…'); let st = ''; for (let i = 0; i < 12 && !['sent', 'refunded'].includes(st); i++) { await wait(900); st = (await call(st0 + '?o=' + o.id).catch(() => ({}))).status || ''; }
  return st;
}
async function pay(b) {
  const g = GL.find(x => x.id === b.dataset.k), f = S.flames.find(x => x.id === GF), text = $('#sheet [name=gtext]')?.value || '';
  const st = await invoice(b, chat => call('gift', { id: f.id, gift: g.id, text, ...(chat && { chat }) }));
  if (st === 'cancelled') return; if (st === 'chat') { closeSheet(); return toast($t('Счёт отправлен в чат с ботом')); }
  if (st === 'sent') { hap('ok'); S = await call('me'); render(); sheet($t`<div class="bigaw">${gan(g, 'big')}</div><h2 class="mid big">Подарок у друга</h2><p class="mid">${esc(f.name)} уже видит его в Telegram. Вам <b class="hot">+${pts(g.stars)}</b>.</p><button class="btn" data-a="tab" data-k="awards">Посмотреть награды</button><button class="btn alt" data-a="close">Готово</button>`); loopGift($('#sheet .gan')); }
  else if (st === 'refunded') { closeSheet(); hap('err'); toast($t('Подарок не дошёл, звёзды вернулись')); } else { closeSheet(); toast($t('Подарок в пути. Результат напишем в чат')); }
}
const sw = (k, on, t, sub = '') => `<button class="row" role="switch" aria-checked="${!!on}" data-a="set" data-k="${k}"><span class="t">${t}${sub && `<span class="dim small" style="display:block">${sub}</span>`}</span><span class="sw"></span></button>`;
const CMDS = [[$t('огонь'), $t('наша серия')], [$t('стат'), $t('дни, сообщения, рекорд')], [$t('лёд'), $t('сколько до заморозки')], [$t('зови'), $t('приглашение')], [$t('профиль'), $t('моя карточка')], [$t('приложение'), $t('ссылка на Seriychik')], [$t('огоньки'), $t('сколько их у меня')], [$t('награды'), $t('мои награды')], [$t('как'), $t('как это работает')], [$t('команды'), $t('весь список')]];
const linkRow = (t, d, u) => $t`<div class="row lnk"><span class="t"><b>${t}</b><span class="dim small wrap">${d}</span></span><button class="chip" data-a="copyurl" data-k="${esc(u)}">Скопировать</button><button class="chip" data-a="sendurl" data-k="${esc(u)}">Отправить</button></div>`;

/* ---- чужой или свой профиль по ссылке ---- */
async function profilePage(p) {
  root.innerHTML = '<div class="sk"></div>'; let u; try { u = await call('profile?p=' + encodeURIComponent(p)); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); }
  if (open !== 'p:' + p) return;
  root.innerHTML = `<div class="card"><span class="av huge${u.flames ? ' warm' : ''}" data-p="${esc(p)}"><i>${esc(inits(u.name))}</i></span><h1>${esc(u.name)}</h1><p class="dim">${u.flames ? $t`Огоньков горит: ${u.flames}. Самый долгий: ${days(u.longest)}` : $t('Пока ни одного огонька')}</p>
    ${u.awards.length ? `<div class="aws">${u.awards.map(n => `<span class="mid">${award(n, true)}</span>`).join('')}</div>` : ''}
    ${u.self ? $t`<button class="btn" data-a="sendurl" data-k="${esc(S.profile)}">Отправить мой профиль</button><button class="btn alt" data-a="copyurl" data-k="${esc(S.web)}">Скопировать для соцсетей</button>` : u.flame ? $t`<button class="btn" data-a="open" data-id="${u.flame}">Открыть наш огонёк</button>` : $t`<button class="btn" data-a="askflame" data-k="${esc(p)}">Предложить огонёк</button><p class="dim small" style="margin-top:12px">Огонёк загорится, когда ${esc(u.name)} согласится.</p>`}</div>`;
  const e = $('[data-p]'), pic = (async () => { const r = await fetch('/api/photo?p=' + encodeURIComponent(p), { headers: { 'x-init-data': tg?.initData || '' } }); if (r.status !== 200) return null; const x = new Image(); x.src = URL.createObjectURL(await r.blob()); x.alt = ''; await x.decode(); return x; })().catch(() => null);
  chip(e, () => pic, hap); const x = await pic; if (x && e?.isConnected) e.prepend(x);
}

/* ---- как это работает: живая демонстрация ---- */
const DEMO = [
  { t: $t('Пишете оба, и огонёк горит'), d: $t('Каждый день, когда вы оба написали друг другу, серия растёт на один. Огонёк греет и переписку, и ваши профили.'), f: { me: true, peer: true, left: 900, streak: 12 } },
  { t: $t('Кто-то замолчал'), d: $t('За 12 часов до полуночи огонёк начинает сереть. Профиль того, кто молчит, покрывается инеем.'), f: { me: true, peer: false, left: 360, streak: 12 } },
  { t: $t('Огонёк почти погас'), d: $t('До полуночи остался час. Одно сообщение, и он разгорится снова.'), f: { me: true, peer: false, left: 45, streak: 12 } },
  { t: $t('Погас. Вы оба во льду'), d: $t('Серия прервалась. Чем дольше молчите, тем крепче лёд.'), f: { me: false, peer: false, left: 900, streak: 0, lost: { n: 12, days: 3, me: true, peer: false } } },
  { t: $t('Написали, и лёд растаял'), d: $t('Как только напишут оба, загорится новый огонёк. Счёт начнётся с первого дня.'), f: { me: true, peer: true, left: 900, streak: 1 } }];
let demoT, demoAuto = true, demoI = 0, demoPic;
function howPage() {
  demoAuto = true;
  root.innerHTML = $t`<h1 class="mid">Как это работает</h1><div class="stage"></div><div class="duo" id="dd">${['me', 'peer'].map(w => `<div><span class="av big" data-dw="${w}"${w === 'me' && S.flames[0] ? ` data-ph="${S.flames[0].id}" data-who="me"` : ''}><i>${w === 'me' ? esc(inits(S.me.name)) : $t('Д')}</i></span><b>${w === 'me' ? $t('Вы') : $t('Друг')}</b><span class="small"></span></div>`).join('')}</div>
    <div class="steps">${DEMO.map((x, i) => `<button data-a="demo" data-k="${i}" aria-label="${x.t}"><i></i></button>`).join('')}</div><div class="say"><h2></h2><p class="dim"></p></div>
    <h2>Правила</h2><div class="box"><div class="row"><span class="t"><b>Заморозка</b><span class="dim small wrap">Спасает один пропущенный день. Одна есть сразу, новая даётся за каждые 7 дней, хранится до двух.</span></span><span class="n">❄︎</span></div>
    <div class="row"><span class="t"><b>Награды</b><span class="dim small wrap">Восемь огоньков во льду. Тают от очков или за дни подряд.</span></span>${icon()}</div>
    <div class="row"><span class="t"><b>Отмечаться не обязательно</b><span class="dim small wrap">Включите в профиле «Серия растёт сама», и обычные сообщения засчитаются сами.</span></span></div></div>
    <button class="btn" data-a="share">Позвать друга</button>`;
  fillPhotos(); demoStep(0);
}
async function demoStep(i) {
  clearTimeout(demoT); demoI = i; const x = DEMO[i], f = { id: 'demo', name: $t('Друг'), ...x.f }, p = $('.stage'); if (open !== 'how' || !p) return;
  document.querySelectorAll('.steps button').forEach((b, k) => { b.className = k < i ? 'was' : k === i ? 'now' + (demoAuto ? ' run' : '') : ''; if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $('.say h2').textContent = x.t; $('.say p').textContent = x.d;
  document.querySelectorAll('[data-dw]').forEach(a => { const w = a.dataset.dw; a.style.setProperty('--c', cold(f, w).toFixed(2)); a.classList.toggle('warm', !!f[w]); const m = a.parentNode.lastElementChild; m.textContent = mood(f, w); m.className = 'small ' + (f[w] ? 'hot' : 'cool'); });
  if (f.lost) { demoPic ||= await (async () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); half(g, 0, S.me.name, S.flames[0] && await photo(S.flames[0].id, 'me')); half(g, 512, $t('Друг')); return c; })(); if (open === 'how' && demoI === i) F = cube(p, .85, demoPic); }
  else { F = flame(p, heat(f)); if (i === 4) F.kick(); }
  if (demoAuto) demoT = setTimeout(() => demoStep((i + 1) % DEMO.length), i === 3 ? 6000 : 4500);
}

/* ---- сторис ---- */
let tplId = 'fire', story = null;
async function storyPage(id) {
  const f = S.flames.find(x => x.id === id); if (!f) { open = trail.pop() || null; return render(); }
  const d = { name: S.me.name, peer: f.name, streak: f.streak, best: f.best, msgs: f.msgs, talk: f.talk, lost: f.lost, link: S.app.split('?')[0], look: { skin: f.skin, hue: f.hue, wear: f.wear } }, list = TEMPLATES.filter(t => t.ok(d));
  story = { f, d, list, cards: {} }; if (!list.some(t => t.id === tplId)) tplId = f.lost ? 'ice' : list[0].id;
  root.innerHTML = $t`<h1 class="mid">Сторис</h1><div class="prev"><div class="sk"></div></div><div class="tpls" role="tablist">${list.map(t => `<button data-a="tpl" data-k="${t.id}">${t.name}</button>`).join('')}</div>
    <button class="btn" data-a="poststory">Выложить в сторис</button><div class="two"><button class="btn alt" data-a="sendstory">Отправить в чат</button><button class="btn alt" data-a="savestory">Скачать</button></div>
    <p class="dim small mid">Для Instagram, TikTok и VK нажмите «Скачать» и выложите картинку. На ней имя и фото друга, спросите его, если выкладываете для всех.</p>`;
  const [a, b] = await Promise.all([photo(f.id, 'me'), photo(f.id, 'peer')]); d.me = a; d.other = b;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); half(g, 0, d.name, a); half(g, 512, d.peer, b); d.pic = c;
  if (open === 's:' + id) showStory();
}
async function showStory() {
  const st = story, id = tplId, box = $('.prev'); if (!st || !box) return;
  document.querySelectorAll('.tpls button').forEach(b => b.setAttribute('aria-selected', b.dataset.k === id));
  const c = st.cards[id] ||= { canvas: await paint(TEMPLATES.find(t => t.id === id), st.d) };
  if (story === st && tplId === id && box.isConnected) box.replaceChildren(c.canvas);
}
async function upload(blob) {
  let r; try { r = await fetch('/api/card', { method: 'POST', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'image/jpeg' }, body: blob }); } catch { throw new Error($t('Нет связи. Проверьте интернет и попробуйте ещё раз.')); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || $t('Не удалось подготовить картинку.')); return j;
}
/* Владелец бота узнаёт, что кто-то делает сторис. Не дошло — не страшно */
const told = k => { call('storied', { k }).catch(() => {}); };
const storyOut = (c, text, url, name = $t('Узнать свои итоги')) => { if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); const p = isPrem(); tg.shareToStory(c.url, { text: text + (p ? '' : ' ' + url), ...(p && { widget_link: { url, name } }) }); told('year'); };
const sendOut = async (c, x) => { if (!can('8.0') || !tg.shareMessage) throw new Error($t('Обновите Telegram, чтобы отправлять карточки. Пока нажмите «Скачать».')); const r = await call('sendcard', { card: c.id, ...x }); tg.shareMessage(r.id, ok => ok && toast($t('Отправлено'))); };
const saveOut = c => { const url = c.url + '?dl=1'; if (can('8.0') && tg.downloadFile) tg.downloadFile({ url, file_name: 'seriychik.jpg' }); else if (tg?.openLink) tg.openLink(url); else window.open(url); };
const yearBan = () => S.year ? $t`<button class="yban" data-a="year"><img src="/year/fire.webp" alt=""><span><b>Итоги ${S.year}</b><span>Ваш год в Telegram в красивых карточках</span></span></button>` : '';
/* Картинка загружается на сервер один раз: Telegram забирает её по ссылке */
async function card(nolink) {
  const st = story, id = tplId, k = id + (nolink ? '-' : ''); st.cards[k] ||= { canvas: await paint(TEMPLATES.find(t => t.id === id), { ...st.d, nolink }) }; const c = st.cards[k]; if (c.up) return c.up;
  return c.up = await upload(await new Promise(r => c.canvas.toBlob(r, 'image/jpeg', .9)));
}
const can = v => tg?.isVersionAtLeast?.(v);

/* Значки в цветных плитках, как в настройках iOS */
const IC = {
  chat: ['#34c759', '<path d="M12 4c5 0 8.5 3.1 8.5 7s-3.500 7-8.500 7c-.9 0-1.800-.1-2.600-.3L5 20l1-3.500C4.400 15.200 3.500 13.300 3.500 11 3.500 7.100 7 4 12 4Z"/>'],
  people: ['#ff7a2f', '<circle cx="9" cy="8.500" r="3.700"/><path d="M2 19.500c0-3.600 3-6 7-6s7 2.400 7 6z"/><path d="M15.500 5.200a3.500 3.500 0 0 1 0 6.600M17.500 13.700c2.700.6 4.500 2.700 4.500 5.800h-3.500" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'],
  me: ['#ff453a', '<path d="M12.600 2.500c1 4 6.400 6.300 6.400 12A7 7 0 0 1 5 14.700c0-3 1.900-4.700 2.900-7.200 1.200.9 1.800 1.900 2 3.100 1.900-2.200 3-4.800 2.700-8.100Z"/>'],
  bell: ['#ff9f0a', '<path d="M12 3a6 6 0 0 1 6 6v4l1.800 3.200H4.200L6 13V9a6 6 0 0 1 6-6Z"/><path d="M9.700 18.500a2.400 2.400 0 0 0 4.600 0z"/>'],
  link: ['#0a84ff', '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>'],
  dot: ['#8e6cf0', '<circle cx="5.500" cy="16.500" r="2.300"/><path d="M11 7.500h9M11 12h9M11 16.500h6" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>'],
  mega: ['#2aabee', '<path d="M4 9.500v5h3l7.500 4.500V5L7 9.500Z"/><path d="M17.500 9a4.500 4.500 0 0 1 0 6" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>'],
  info: ['#5ac8fa', '<circle cx="12" cy="6.500" r="1.700"/><path d="M12 11v7.500" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'],
  brush: ['#ff375f', '<path d="M14.500 4.200 19.800 9.500 11 18.300 5.700 13ZM5 14.500l4.500 4.500c-1.200 1.500-3.500 2-6 1.500-.5-2.500 0-4.800 1.500-6Z"/>'],
  gift: ['#ff375f', GIFT], tree: ['#30a46c', '<path d="M12 1.800 7 8.500h2.200L5.300 14h2.500L3.500 19.500h7V22h3v-2.500h7L16.200 14h2.500l-3.900-5.500H17z"/>'],
  mail: ['#0a84ff', '<path d="M21.500 3.300 2.800 10.600c-.9.4-.9 1.600.1 1.900l4.700 1.500 1.800 5.700c.3.9 1.400 1.100 2 .4l2.600-2.700 4.600 3.400c.7.5 1.700.1 1.900-.7l3-15.400c.2-1-.9-1.800-2-1.400ZM9 13.300l8.600-5.500-6.900 6.900-.3 2.600Z"/>'],
  shield: ['#5e5ce6', '<path d="M12 2.500 20 5.500v6c0 5-3.300 8.500-8 10-4.700-1.500-8-5-8-10v-6Z"/>'],
  lang: ['#5e5ce6', '<circle cx="12" cy="12" r="8.500" fill="none" stroke="#fff" stroke-width="1.900"/><path d="M3.500 12h17M12 3.500c2.600 2.400 3.800 5.200 3.800 8.500s-1.200 6.100-3.800 8.500c-2.600-2.400-3.800-5.200-3.800-8.500s1.200-6.100 3.800-8.500Z" fill="none" stroke="#fff" stroke-width="1.900" stroke-linejoin="round"/>'],
  globe: ['#8e8e93', '<circle cx="12" cy="12" r="8" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 7.500V12l3 2" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>'] };
/* Цвета плиток как в настройках Telegram для iPhone */
const TGC = { chat: '#34c759', people: '#ff9f0a', me: '#ff453a', bell: '#ff453a', link: '#0a84ff', dot: '#5e5ce6', mega: '#ff9f0a', info: '#32ade6', brush: '#32ade6', gift: '#2fb3a4', mail: '#0a84ff', shield: '#8e8e93', globe: '#af52de' };
const tile = k => `<span class="tile" style="background:${LOOK.get() === 'tg' && TGC[k] || IC[k][0]}"><svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">${IC[k][1]}</svg></span>`;
const ARR = '<svg class="arr" viewBox="0 0 8 14" aria-hidden="true"><path d="m1 1 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CITY = { Kaliningrad: $t('Калининград'), Moscow: $t('Москва'), Samara: $t('Самара'), Yekaterinburg: $t('Екатеринбург'), Omsk: $t('Омск'), Novosibirsk: $t('Новосибирск'), Krasnoyarsk: $t('Красноярск'), Irkutsk: $t('Иркутск'), Yakutsk: $t('Якутск'), Vladivostok: $t('Владивосток'), Magadan: $t('Магадан'), Kamchatka: $t('Камчатка'), Volgograd: $t('Волгоград'), Saratov: $t('Саратов'), Minsk: $t('Минск'), Kiev: $t('Киев'), Kyiv: $t('Киев'), Almaty: $t('Алматы'), Tashkent: $t('Ташкент'), Baku: $t('Баку'), Tbilisi: $t('Тбилиси'), Yerevan: $t('Ереван'), Istanbul: $t('Стамбул'), Dubai: $t('Дубай'), Berlin: $t('Берлин'), London: $t('Лондон'), Paris: $t('Париж') };
const zone = z => { const c = z.split('/').pop(); let g = ''; try { g = new Intl.DateTimeFormat('en', { timeZone: z, timeZoneName: 'shortOffset' }).formatToParts().find(p => p.type === 'timeZoneName').value.replace('GMT', 'UTC'); } catch {} return (CITY[c] || c.replace(/_/g, ' ')) + (g ? ', ' + g : ''); };

/* Строка профиля: название, состояние и «?». Подробности — в шторке (help.js) */
const item = (k, t, a, right, o = {}) => $t`<div class="row li"><button data-a="${a}"${o.attr || ''}>${o.tile || tile(o.ic)}<span class="t">${t}</span>${right}</button><button class="q" data-a="help" data-k="${k}" aria-label="Объяснить: ${t}"></button></div>`;
const val = v => `<span class="val dim">${v}</span>${ARR}`;
const tog = (k, t, a, on, ic, key) => item(k, t, a, '<span class="sw"></span>', { ic, attr: ` role="switch" aria-checked="${!!on}"${key ? ` data-k="${key}"` : ''}` });
const plural = n => { const a = n % 10, b = n % 100; return form(n, $t('огонёк'), $t('огонька'), $t('огоньков')); };
/* Куда ведут кнопки из писем (?go=…) и прямые ссылки (startapp=go_…). Названия — в places.js */
const toTab = k => { tab = k; open = null; trail = []; render(); };
const GOTO = {
  ai: () => go('ai'), ...Object.fromEntries(Object.entries({ auto: '[data-a=biz]', me: '[data-a=set][data-k=show_name]', remind: '[data-a=set][data-k=remind]', lang: '[data-a=lang]', delete: '[data-a=del]' }).map(([k, s]) => ['show_' + k, () => { toTab('me'); if (k === 'remind') go('pbell'); spot(s, $t('Вот здесь')); }])),
  tiktok: () => { PR.set('earn'); go('tell'); }, promo: () => { PR.set('pic'); go('tell'); }, stream: () => { PR.set('live'); go('tell'); }, clips: () => S.me.admin ? go('clips') : GOTO.tiktok(),
  village: () => S.village ? sheet(villageSheet(S.village)) : toast($t('Деревня открыта только по ссылке. Эта ссылка не подходит или уже выключена')),
  city: () => S.city ? go('town') : toast($t('Город открыт только по ссылке. Эта ссылка не подходит или уже выключена')),
  invite: () => sheet($t('<img class="gpic" src="/map/g-half.webp" alt=""><h2 class="mid big">Кого позовёте?</h2><p class="mid">Выберите друга в списке чатов. Когда он согласится, огонёк загорится.</p><button class="btn" data-a="invite">Выбрать друга</button><button class="btn alt" data-a="copylink">Скопировать ссылку</button><button class="link wide" data-a="close">Не сейчас</button>')),
  toys: () => go('tshop'), app: () => {}, premium: () => location.replace('/premium' + location.hash), awards: () => toTab('awards'), tree: () => { toTab('me'); go('tree'); }, game: () => toTab('game'), gifts: () => toTab('gifts'), me: () => toTab('me'), trees: () => { tab = 'me'; open = 'tree'; trail = [null]; go('trees'); },
  look: () => S.flames.length ? lookSheet(S.flames[0]) : GOTO.invite(), horns: () => GR.hornsSheet(q.get('f')), trust: () => helpSheet('trust'), shield: () => go('shield'),
  ub: async () => { if (S.me.ub_on) ubSheet(await call('ub', { op: 'status' })); else await offer(true); }, biz: () => acts.biz(), style: () => styleSheet(false), emoji: () => S.pack ? go('glass') : helpSheet('live'),
  live: () => { toTab('me'); go('pmore'); helpSheet('live'); }, sticks: () => { toTab('me'); go('pmore'); helpSheet('sticks'); }, folder: () => { toTab('me'); go('pmore'); helpSheet('folder'); }, remind: () => { toTab('me'); go('pbell'); helpSheet('remind'); }, bio: () => { toTab('me'); go('pmore'); LV.acts.bio(); },
  tz: () => { toTab('me'); go('pbell'); acts.tz(); }, links: () => go('links'), cmds: () => go('cmds'), looks: () => { toTab('me'); looksSheet(); }, how: () => go('how'), channel: () => helpSheet('channel'),
  mark: () => GR.acts.mark(), y27: () => GR.acts.y27(), greet: () => LV.acts.greet(), year: () => S.year ? go('year') : toast($t('Итоги года откроются в декабре')),
  map: () => S.flames.length ? go('m:' + S.flames[0].id) : GOTO.invite(), story: () => { const f = S.flames.find(x => x.streak > 0); f ? go('s:' + f.id) : GOTO.invite(); }
};
const GR = grow({ S: () => S, call: (...a) => call(...a), run: (...a) => run(...a), sheet: h => sheet(h), esc, days, toast: (...a) => toast(...a), hap: (...a) => hap(...a), go: x => go(x), ARR, face: (...a) => face(...a), who: (...a) => who(...a), row: x => pairRowA(x), watch: () => watch(),
  apply: r => { S.flames = S.flames.map(y => y.id === r.id ? { ...y, ...r } : y); closeSheet(); render(); } });
const LV = live({ S: () => S, set: x => { S = x; }, call: (...a) => call(...a), run: (...a) => run(...a), sheet: h => sheet(h), closeSheet: () => closeSheet(), render: () => render(), esc, inits, days, item, tog, val, eimg: (...a) => eimg(...a), ARR, toast: (...a) => toast(...a), hap: (...a) => hap(...a), ask: t => ask(t), fillPhotos: () => fillPhotos(), tg, can, isPrem });
const SH = shield({ S: () => S, badge: b => GR.shield(b), call: (...a) => call(...a), run: (...a) => run(...a), sheet: h => sheet(h), closeSheet: () => closeSheet(), esc, toast: (...a) => toast(...a), hap: (...a) => hap(...a), tg, root: () => root, isOpen: () => open === 'shield', go: x => open === x ? render() : go(x) });
function profile() {
  const m = S.me, live = S.flames.filter(f => f.streak > 0), ex = S.flames[0];
  const ring = [[58, 0, 26], [58, 60, 26], [58, 120, 26], [58, 180, 26], [58, 240, 26], [58, 300, 26]].flatMap(([, a]) => [[98, a + 30, 26, .5], [142, a, 22, .38], [150, a + 32, 20, .3], [196, a + 12, 17, .2]]).map(([d, a, z, o]) => `<img src="/flame.webp" alt="" style="width:${z * 1.5}px;left:${(Math.cos(a / 57.3) * d * 1.15 - z * .75).toFixed(0)}px;top:${(Math.sin(a / 57.3) * d * .82 - z * .75).toFixed(0)}px;opacity:${o}">`).join('');
  root.innerHTML = $t`<button class="head" data-a="myprofile"><span class="patt" aria-hidden="true">${ring}</span><span class="av${live.length ? ' warm' : ''}"${ex ? ` data-ph="${ex.id}" data-who="me"` : ''}><i>${esc(inits(m.name))}</i></span><span class="t"><h1><span>${esc(m.name)}</span>${live.length ? eimg('orange') : ''}</h1><span class="small">${live.length ? $t`Горит ${live.length} ${plural(live.length)}, самый долгий ${days(Math.max(...live.map(f => f.streak)))}` : $t('Огоньков пока нет')}</span></span></button>
  <div class="box fir1"><button class="row aip" data-a="ai"><span class="tile"><img src="/hood.webp" alt=""></span><span class="t">Серийчик AI<span class="dim small">Ответит на любой вопрос</span></span>${ARR}</button><button class="row" data-a="tree">${tile('tree')}<span class="t">Моя ёлка</span>${ARR}</button></div>
  ${yearBan()}<h2>Огонёк в Telegram</h2><div class="box">
    ${tog('auto', $t('Серия растёт сама'), 'biz', S.biz.on || m.ub_on, 'chat')}
    ${tog('ub', $t('У имён друзей'), 'ub', m.ub_on, 'people')}
    ${tog('me', $t('У моего имени'), 'set', m.show_name, 'me', 'show_name')}
    ${item('style', $t('Вид огонька'), 'style', val(mark(12)), { ic: 'brush' })}
</div>
  <p class="cap2">${$t('Включите, и серия будет расти от обычных сообщений.')} <button data-a="help" data-k="auto">${$t('Как это работает')}</button></p>
  <div class="box">${item('grp', $t('Больше огонька'), 'pmore', ARR, { ic: 'gift' })}${item('grp', $t('Напоминания'), 'pbell', val(m.remind ? String(m.remind_hour).padStart(2, '0') + ':00' : $t('Выкл')), { ic: 'bell' })}${item('shield', $t('Защита аккаунта'), 'shield', ARR, { ic: 'shield' })}</div>
  <div class="box">${item('lang', $t('Язык'), 'lang', val(LANGS[lang()]), { ic: 'lang' })}${item('looks', $t('Оформление'), 'looks', val(LOOK.get() === 'tg' ? 'Telegram' : $t('Серийчик')), { ic: 'brush' })}${item('tell', $t('Рассказать о Серийчике'), 'prpage', ARR, { ic: 'mega' })}${item('links', $t('Мои ссылки'), 'links', ARR, { ic: 'link' })}${item('cmds', $t('Команды в чатах'), 'cmds', ARR, { ic: 'dot' })}</div>
  <div class="box">${item('rules', $t('Как это работает'), 'how', ARR, { ic: 'info' })}${item('trust', $t('Это безопасно?'), 'help" data-k="trust', ARR, { ic: 'shield' })}${item('channel', $t('Канал Seriychik'), 'channel', ARR, { ic: 'mega' })}</div>
  ${m.admin ? `<h2>${m.owner ? $t('Для владельца') : $t('Для администратора')}</h2><div class="box">${item('admin', $t('Админка'), 'admin', ARR, { ic: 'shield' })}${item('aemoji', $t('Эмодзи в сообщениях'), 'aemoji', ARR, { ic: 'brush' })}</div>` : ''}
  <button class="link red" data-a="del">Удалить аккаунт</button>`; 
  fillPhotos();
}
/* Внутренние страницы профиля. Переключатели перерисовывают ту же страницу */
function setPage(k) {
  const m = S.me;
  root.innerHTML = k === 'pbell' ? $t`<h1 class="mid">Напоминания</h1><div class="box">
    ${tog('remind', $t('Огонёк тускнеет'), 'set', m.remind, 'bell', 'remind')}
    ${m.remind ? $t`<label class="row sub"><span class="t">Во сколько</span><select data-s="remind_hour">${Array.from({ length: 24 }, (_, i) => `<option value="${i}"${i === m.remind_hour ? ' selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></label>` : ''}
    ${tog('notify', $t('Друг отметился'), 'set', m.notify, 'chat', 'notify')}
    ${item('tz', $t('Часовой пояс'), 'tz', val(esc(zone(m.tz).split(',')[0])), { ic: 'globe' })}</div><p class="cap2">${$t('Напишем в этот час и за 2 часа до полуночи, если вы ещё не писали другу.')}</p>`
    : `<h1 class="mid">${$t('Больше огонька')}</h1>${LV.section()}${S.pack || S.stickers ? `<div class="box" style="margin-top:22px">${S.pack ? item('glass', $t('Эмодзи-статус'), 'emoji', ARR, { tile: eimg('kid', 'e36') }) : ''}${S.stickers ? item('sticks', $t('Анимированные стикеры'), 'sticks', ARR, { tile: award(100, false, 'e36 stk') }) : ''}</div>` : ''}`;
}
/* Настоящая запись о чате человека: всё, что лежит в базе за последний день */
async function proof() {
  const box = $('#proof'); let d; try { d = await call('proof', {}); } catch { return; } if (!d.rows.length || !box.isConnected) return;
  const W = { voice: $t('голосовых'), circle: $t('кружков'), photo: $t('фото'), song: $t('песен') }, t = x => new Date(x).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  box.innerHTML = $t`<h3 style="margin-top:26px">Проверьте на своём чате</h3><p>Это настоящая запись из базы ${d.today ? $t('за сегодня') : $t('за ') + new Date(d.day * 864e5).toLocaleDateString(locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' })}. Текста в ней нет: для него нет даже поля.</p><div class="scene rec">${d.rows.map(r => `<div><b>${r.name ? esc(r.name) : $t('Вы')}</b><span>${r.ts ? $t('отмечено в ') + t(r.ts) : $t('не писали')}</span>${[r.n.msg && $t`сообщений: ${r.n.msg}`, ...Object.keys(W).filter(k => r.n[k]).map(k => `${W[k]}: ${r.n[k]}`)].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</div>`).join('')}<div class="no"><b>Текст сообщений</b><span>не записан</span></div></div>`; box.hidden = false;
}
/* Два оформления: в стиле Telegram и своё тёмное. Выбор виден сразу и хранится у нас, поэтому одинаков на всех устройствах */
function looksSheet() {
  const u = LOOK.get();
  sheet($t`<h2 class="mid">Оформление</h2><div class="uis" role="radiogroup" aria-label="Оформление">
    <button data-a="setui" data-k="tg" role="radio" aria-checked="${u === 'tg'}"><img src="${LOOKP}tg.webp" alt=""><b>Telegram</b><span>Светлое или тёмное, как у вас в Telegram</span></button>
    <button data-a="setui" data-k="own" role="radio" aria-checked="${u === 'own'}"><img src="${LOOKP}own.webp" alt=""><b>Серийчик</b><span>Всегда тёмное, с огненной шапкой</span></button></div><button class="btn" data-a="close">Готово</button>`);
}
function helpSheet(k) {
  const [top, text, go] = helps({ award, S, esc, inits, mark, days, eimg, tile, tg: LOOK.get() === 'tg' })[k]();
  sheet($t`${top}<div class="htxt">${text}</div>${go ? `<button class="btn" data-a="${go[0]}"${go[2] ? ` data-k="${go[2]}"` : ''}>${go[1]}</button>` : ''}<button class="btn alt" data-a="close">Понятно</button>${k === 'trust' ? $t('<div class="pinb"><button class="btn" data-a="gpt"><svg class="aic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200c5.200 0 9.200 3.400 9.200 7.800s-4 7.800-9.200 7.800c-1 0-2-.1-2.900-.4L4.600 21l.9-4.300C3.800 15.300 2.800 13.300 2.800 11c0-4.400 4-7.800 9.200-7.800Z" fill="currentColor"/><path d="M12 6.200c.5 2.900 1.700 4.200 4.600 4.800-2.900.5-4.100 1.800-4.600 4.700-.5-2.900-1.700-4.200-4.600-4.700 2.900-.6 4.100-1.900 4.600-4.800Z" fill="var(--aic,#fff)"/></svg>Изучить код через ChatGPT</button></div>') : ''}`); fillPhotos();
  const g = $('#sheet .shd'); if (g) { GR.shield(g); proof(); }
}
/* ---- админка ---- */
const A = { tab: 'users', sort: 'new', q: '', page: 0, n: 0 }; let aT;
const when = t => { if (!t) return $t('нет данных'); const m = (Date.now() - t) / 6e4; return m < 2 ? $t('только что') : m < 60 ? Math.floor(m) + $t(' мин назад') : m < 1440 ? Math.floor(m / 60) + $t(' ч назад') : new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }); };
const who = (n, u) => esc(n || $t('Удалён')) + (u ? ` <span class="dim">@${esc(u)}</span>` : '');
/* Галочка: человек вошёл в аккаунт Telegram («У имён друзей») */
/* Галочка — вошёл в аккаунт, звезда — подключил Business Mode */
const seal = (on, biz) => (on ? $t('&NoBreak;<svg class="seal" viewBox="0 0 24 24" role="img" aria-label="Вошёл в аккаунт"><path d="M8.94 2.58Q12.00 -1.00 15.06 2.58Q19.64 1.48 20.01 6.18Q24.36 7.98 21.90 12.00Q24.36 16.02 20.01 17.82Q19.64 22.52 15.06 21.42Q12.00 25.00 8.94 21.42Q4.36 22.52 3.99 17.82Q-0.36 16.02 2.10 12.00Q-0.36 7.98 3.99 6.18Q4.36 1.48 8.94 2.58z" fill="#3e88f7" stroke="#3e88f7" stroke-width="1" stroke-linejoin="round"/><path d="M7.700 12.300l3 3 5.700-6.100" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>') : '') + (biz ? $t('&NoBreak;<img class="seal" src="/biz.webp" alt="Подключил Business Mode" draggable="false">') : '');
const face = (id, n) => `<span class="av" data-u="${id || ''}"><i>${esc(inits(n || '?'))}</i></span>`;
/* Фото грузим по очереди и только видимые, чтобы не упереться в лимиты Telegram */
const seenU = new Map(), eye = new IntersectionObserver(l => l.forEach(x => { if (!x.isIntersecting) return; eye.unobserve(x.target); const e = x.target, id = e.dataset.u; if (!seenU.has(id)) seenU.set(id, fetch('/api/photo?u=' + id, { headers: { 'x-init-data': tg?.initData || '' } }).then(async r => r.status === 200 ? URL.createObjectURL(await r.blob()) : null).catch(() => null)); seenU.get(id).then(u => { if (u && e.isConnected && !e.querySelector('img')) { const m = new Image(); m.src = u; m.alt = ''; e.prepend(m); } }); }));
const watch = () => document.querySelectorAll('[data-u]:not([data-w])').forEach(e => { e.dataset.w = 1; if (e.dataset.u) eye.observe(e); });
const drawMust = () => { const e = $('#am'); if (e && A.ch) e.innerHTML = tog('must', $t('Обязательная подписка'), 'must', A.ch.must, 'mega') + (A.st ? tog('stnote', $t('Сообщать о сторис'), 'stnote', A.st.on, 'bell') : ''); };
const channelSheet = () => sheet($t`<h2>Сначала подключите канал</h2><p>Telegram покажет боту, кто подписан, только если бот — администратор канала.</p><ol><li>Нажмите кнопку ниже и выберите канал Seriychik.</li><li>Подтвердите. Права можно оставить самые простые.</li><li>Вернитесь и нажмите «Проверить».</li></ol><button class="btn" data-a="channel" data-k="${esc(A.ch?.add || 'https://t.me/' + S.bot)}">Добавить бота в канал</button><button class="btn alt" data-a="mustcheck">Проверить</button><p class="dim small mid" style="margin-top:12px">Бот уже администратор? Перешлите ему любой пост из канала.</p>`);
const cityLinkSheet = r => { const u = r.key && `https://t.me/${S.bot}?startapp=play_${r.key}`; sheet($t`<h2 class="mid big">Ссылка в город</h2>${u ? $t`<p class="mid">Кто её откроет, сможет играть. Остальные город не увидят.</p><div class="box"><button class="row" data-a="copyurl" data-k="${esc(u)}"><span class="t wrap">${esc(u.replace('https://', ''))}</span></button></div><button class="btn" data-a="citycall">Отправить</button><button class="btn alt" data-a="copyurl" data-k="${esc(u)}">Скопировать</button>` : $t('<p class="mid">Вход по ссылке выключен. Играют только администраторы.</p>')}<p class="dim small mid">Вошли по ссылке: ${r.n}</p>${S.me.owner ? (u ? $t('<button class="link wide" data-a="citynew">Сбросить ссылку для всех</button><button class="link wide" data-a="cityoff">Закрыть вход</button>') : $t('<button class="btn" data-a="citynew" data-k="first">Создать ссылку</button>')) : ''}`); };
const vilLinkSheet = r => { const u = r.key && `https://t.me/${S.bot}?startapp=dom_${r.key}`; sheet($t`<h2 class="mid big">Ссылка в деревню</h2>${u ? $t`<p class="mid">Кто её откроет, сможет войти в деревню и купить дом. Остальные её не увидят.</p><div class="box"><button class="row" data-a="copyurl" data-k="${esc(u)}"><span class="t wrap">${esc(u.replace('https://', ''))}</span></button></div><button class="btn" data-a="vilcall">Отправить</button><button class="btn alt" data-a="copyurl" data-k="${esc(u)}">Скопировать</button>` : $t('<p class="mid">Вход по ссылке выключен. В деревню заходят только администраторы.</p>')}<p class="dim small mid">Вошли по ссылке: ${r.n}</p>${S.me.owner ? (u ? $t('<button class="link wide" data-a="vilnew">Сбросить ссылку для всех</button><button class="link wide" data-a="viloff">Закрыть вход</button>') : $t('<button class="btn" data-a="vilnew" data-k="first">Создать ссылку</button>')) : ''}`); };
async function adminPage() {
  root.innerHTML = $t`<h1 class="mid">Админка</h1><div id="as"></div>${S.city ? $t`<h2>Город по ссылке</h2>${townCard(S.city)}<div class="box"><button class="row" data-a="citylink">${tile('link')}<span class="t">Ссылка для игроков</span>${ARR}</button></div>` : ''}${S.village ? $t`<h2>Деревня</h2>${villageCard(S.village)}<div class="box"><button class="row" data-a="villink">${tile('link')}<span class="t">Ссылка в деревню</span>${ARR}</button></div>` : ''}${S.me.owner ? $t`<div class="box"><button class="row" data-a="soul">${tile('chat')}<span class="t">Аккаунт Серийчика</span>${ARR}</button><button class="row" data-a="mail">${tile('mail')}<span class="t">Рассылка</span>${ARR}</button><button class="row" data-a="toys">${tile('gift')}<span class="t">Цены: игрушки и подарки на ёлке</span>${ARR}</button></div>` : ''}<div class="box"><button class="row" data-a="polladm">${tile('chat')}<span class="t">Опрос: откуда узнали</span>${ARR}</button><button class="row" data-a="admyear">${tile('dot')}<span class="t">Итоги года: кто посчитал и поделился</span>${ARR}</button><button class="row" data-a="give">${tile('gift')}<span class="t">Подарить игрушку</span>${ARR}</button><button class="row" data-a="rafpost">${tile('gift')}<span class="t">Пост розыгрыша</span>${ARR}</button><button class="row" data-a="adsadm">${tile('mega')}<span class="t">Рекламная панель</span>${ARR}</button><button class="row" data-a="clips">${tile('globe')}<span class="t">Ролики из TikTok</span>${ARR}</button><button class="row" data-a="plinks">${tile('link')}<span class="t">Ссылки на все разделы</span>${ARR}</button><button class="row" data-a="growadm">${tile('people')}<span class="t">Рост: приглашения, рожки, знак 2026</span>${ARR}</button></div><div class="box" id="am"></div><input id="aq" class="search" type="search" placeholder="@username, имя или ID" value="${esc(A.q)}" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Поиск">
    <div class="seg" id="at"></div><div class="tpls" id="ao"></div><div id="al"></div>`;
  $('#aq').oninput = e => { clearTimeout(aT); aT = setTimeout(() => { A.q = e.target.value; A.page = 0; adminList(true); }, 300); };
  if (S.me.owner) call('admin/stories').then(x => { A.st = x; drawMust(); }).catch(() => {});
  drawMust(); call('admin/channel').then(x => { A.ch = x; drawMust(); }).catch(() => {});
  call('admin/stat?brief').then(x => { const e = $('#as'); if (e) e.innerHTML = statCard(x); }).catch(e => toast(e.message));
  await adminList(true);
}
/* ---- рекламная панель: открывается только по секретной ссылке ---- */
let AD = null;
async function adsPage(key) {
  if (AD?.key !== key) { root.innerHTML = '<div class="sk"></div>'; try { AD = { ...await call('ads?k=' + encodeURIComponent(key)), key }; } catch (e) { if (open === 'pr:' + key) root.innerHTML = $t`<div class="empty"><h1>Панель не открылась</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="tab" data-k="home">В приложение</button></div>`; return; } if (open !== 'pr:' + key) return; }
  const strip = (g, t) => `<h2>${t}</h2><div class="adl">${AD.list.filter(a => a.g === g).map(a => `<button data-a="ad" data-k="${a.k}"><span class="adp"><img src="/${a.f}-s.webp" alt="" loading="lazy">${a.video ? '<i class="play"></i>' : ''}</span><span class="small">${esc(a.name)}</span></button>`).join('')}</div>`;
  root.innerHTML = $t`<h1 class="mid adh">Расскажите о Seriychik</h1><p class="dim mid">Готовые посты с кнопками, картинки и ролики. Каждый, кто придёт по вашей кнопке, засчитается вам.</p><h2>Готовые публикации</h2><div class="pch" role="tablist"></div><div class="pgr"></div><h2>Для сторис</h2>${strip('hood', $t('Огонёк у имени'))}${strip('video', $t('Ролики'))}${strip('kid', $t('Серийчик'))}${strip('fire', $t('Огонёк'))}${strip('tree', $t('Ёлка'))}
    <h2>Просто ссылка</h2><div class="box"><button class="row" data-a="adlink"><span class="t">Отправить контактам</span>${ARR}</button><button class="row" data-a="copyurl" data-k="${esc(AD.link)}"><span class="t">Скопировать</span></button></div><h2>Результат</h2><div class="box"><div class="row"><span class="t">Новых людей по вашей ссылке</span><b>${AD.came}</b></div></div>`; postGrid();
}
const LOOKP = lang() === 'ru' ? '/look/' : `/l/${lang()}/look/`;
const pic1 = p => '/' + p.c;
function postGrid() {
  const G = [AD.groups[0], ['all', $t('Все')], ...(AD.posts.some(p => p.gif) ? [['gif', $t('Гифки')]] : []), ...AD.groups.slice(1)], t = AD.tab ||= AD.groups[0][0];
  $('.pch').innerHTML = G.map(([k, n]) => `<button role="tab" data-a="ptab" data-k="${k}" aria-selected="${k === t}">${esc(n)}</button>`).join('');
  $('.pgr').innerHTML = AD.posts.filter(p => t === 'all' || (t === 'gif' ? p.gif : p.g === t)).map(p => `<button data-a="post" data-k="${p.k}"><span class="pim" style="aspect-ratio:${p.w}/${p.h}"><img src="${pic1(p)}" alt="" loading="lazy">${p.gif ? '<i>GIF</i>' : ''}</span><b>${esc(p.n)}</b><span class="dim small p2">${esc(p.t.replace(/<[^>]+>/g, '').split('\n').filter(Boolean).slice(p.t.includes('\n') ? 1 : 0).join(' '))}</span></button>`).join('');
}
/* Пост целиком: так же он будет выглядеть в канале или чате */
function postSheet(p) {
  sheet($t`<div class="pmsg"><div class="pmed" style="aspect-ratio:${p.w}/${p.h}">${p.gif ? `<video src="/${p.f}" poster="${pic1(p)}" autoplay muted loop playsinline></video>` : `<img src="/${p.f}" alt="">`}</div><div class="ptx">${p.t.replace(/\n/g, '<br>')}</div></div><div class="pkb">${p.b.map(r => `<div>${r.map(b => `<button data-a="pbtn" data-k="${esc(b.url)}">${esc(b.text)}</button>`).join('')}</div>`).join('')}</div>
    <button class="btn" data-a="psend" data-k="${p.k}">Выбрать канал или чат</button><button class="btn alt" data-a="pcopy" data-k="${p.k}">Скопировать текст со ссылкой</button><button class="btn alt" data-a="psave" data-k="${p.k}">Скачать ${p.gif ? $t('гифку') : $t('картинку')}</button>`);
}
function adSheet(a) {
  const f = a.f + (isPrem() ? '' : '-l');
  sheet($t`<h2 class="mid big">${esc(a.name)}</h2><div class="prev tprev${a.sq ? ' sq' : ''}">${a.video ? `<video src="/${a.f}.mp4" poster="/${a.f}.jpg" autoplay muted loop playsinline></video>` : `<img src="/${f}.jpg" alt="">`}</div>${a.video && window.LANG !== 'ru' ? $t('<p class="dim mid small">Этот ролик на русском языке.</p>') : ''}<p class="dim mid small">${esc(a.text)}</p><button class="btn" data-a="adstory" data-k="${a.k}">Выложить в сторис</button><button class="btn alt" data-a="adsend" data-k="${a.k}">Отправить контактам</button><button class="btn alt" data-a="adsave" data-k="${a.k}">Скачать</button>`);
}
async function adsAdmin(d) {
  if (!d) { root.innerHTML = '<div class="sk"></div>'; try { d = await call('admin/ads'); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); } if (open !== 'ads') return; }
  root.innerHTML = $t`<h1 class="mid">Рекламная панель</h1><p class="dim mid">Отправьте ссылку тому, кто готов рассказать о боте. В приложении панель больше нигде не видна.</p><div class="box pad"><code class="adurl">${esc(d.link.replace('https://', ''))}</code></div><button class="btn" data-a="sendurl" data-k="${esc(d.link)}">Отправить ссылку</button><div class="two"><button class="btn alt" data-a="copyurl" data-k="${esc(d.link)}">Скопировать</button><button class="btn alt" data-a="tgopenurl" data-k="${esc(d.link)}">Открыть</button></div>
    <h2>Ссылки для соцсетей</h2><div class="box">${d.nets.map(x => $t`<button class="row" data-a="copyurl" data-k="${esc(x.link)}">${tile('link')}<span class="t"><b>${x.name}</b><span class="dim">Открыли: ${x.n}, новых: ${x.f}</span></span><span class="lcp">Скопировать</span></button>`).join('')}</div><p class="dim mid small">Нажмите, чтобы скопировать. Каждый человек считается один раз.</p>
    <h2>Кто сколько привёл</h2>${d.top.length ? `<div class="box">${d.top.map(x => `<button class="row" data-a="person" data-k="${x.id}">${face(x.id, x.name)}<span class="t"><b>${who(x.name, x.username)}</b></span><b>${x.n}</b></button>`).join('')}</div>` : $t('<p class="dim mid small">Пока никого. Считаются только новые люди.</p>')}${S.me.owner ? $t('<button class="link red" data-a="adsnew">Сменить ссылку на панель</button>') : ''}`; watch();
}
/* ---- ролики из TikTok: проверяет и платит владелец ---- */
let CLP = null; const rub = n => Math.round(n).toLocaleString('ru-RU') + ' ₽', clipUrl = () => `https://t.me/${S.bot}?startapp=go_tiktok`, clipSt = c => ({ new: $t('Ждёт проверки'), ok: $t`К выплате ${rub(c.sum)}`, paid: $t`Выплачено ${rub(c.sum)}`, no: $t('Не засчитан') })[c.st];
async function clipsPage(d) {
  if (!d) { root.innerHTML = '<div class="sk"></div>'; try { d = await call('admin/clips'); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); } if (open !== 'clips') return; }
  CLP = d; root.innerHTML = $t`<h1 class="mid">Ролики из TikTok</h1><p class="dim mid">${d.on ? $t('Приём открыт') : $t('Приём закрыт')}. От ${rub(d.lo)} до ${rub(d.hi)} за каждые 10 000 просмотров${d.cap ? $t`, не больше ${rub(d.cap)} за ролик` : ''}.</p>
    <button class="btn" data-a="copyurl" data-k="${esc(clipUrl())}">Скопировать ссылку для авторов</button><div class="two"><button class="btn alt" data-a="toclips">Открыть страницу</button>${S.me.owner ? $t('<button class="btn alt" data-a="cliprules">Ставка и приём</button>') : ''}</div>
    <div class="box" style="margin-top:14px"><div class="row"><span class="t">Всего роликов</span><b>${d.n}</b></div><div class="row"><span class="t">Надо выплатить</span><b>${rub(d.due)}</b></div><div class="row"><span class="t">Уже выплачено</span><b>${rub(d.paid)}</b></div></div>
    <h2>Присланные</h2>${d.list.length ? `<div class="box">${d.list.map(c => `<button class="row" data-a="clip" data-k="${esc(c.id)}">${face(c.uid, c.name)}<span class="t"><b>${who(c.name, c.username)}</b><span class="dim">${clipSt(c)}</span></span>${ARR}</button>`).join('')}</div>` : $t('<p class="dim mid small">Пока никто не прислал.</p>')}`; watch();
}
function clipSheet(c) {
  const own = S.me.owner; sheet($t`<h2 class="mid big">${clipSt(c)}</h2><div class="box"><button class="row" data-a="person" data-k="${c.uid}">${face(c.uid, c.name)}<span class="t"><b>${who(c.name, c.username)}</b></span>${ARR}</button></div><p class="dim small mid" style="overflow-wrap:anywhere">${esc(c.url.replace('https://', ''))}</p><button class="btn alt" style="margin-bottom:16px" data-a="clipsee" data-k="${esc(c.url)}">Открыть ролик</button>${c.views ? $t`<p class="mid">Просмотров засчитано: ${c.views.toLocaleString('ru-RU')}</p>` : ''}${c.why ? `<p class="mid">${esc(c.why)}</p>` : ''}
    ${own && c.st === 'new' ? $t`${inp('cviews', $t('Настоящих просмотров'), 'inputmode="numeric" maxlength="13"')}${inp('crate', $t`Ставка за 10 000, от ${CLP.lo} до ${CLP.hi} ₽`, `inputmode="numeric" maxlength="6" value="${CLP.lo}"`)}<p class="mid" id="csum"></p><button class="btn" data-a="clipok" data-k="${esc(c.id)}" style="margin-bottom:20px">Засчитать</button>` : ''}${own && c.st === 'ok' ? $t`<button class="btn" data-a="clippaid" data-k="${esc(c.id)}">Я отправил деньги</button>` : ''}${own && (c.st === 'new' || c.st === 'ok') ? $t`${inp('cwhy', $t('Причина отказа, автор её увидит'), 'maxlength="200"')}<button class="btn alt" data-a="clipno" data-k="${esc(c.id)}">Не засчитывать</button>` : ''}`);
  const f = clipCalc, v = $('#sheet [name=cviews]'); if (v) { v.oninput = $('#sheet [name=crate]').oninput = () => { $('#csum').textContent = $t`К выплате ${rub(f().sum)}`; }; v.oninput(); }
}
const digits = n => Number(($(`#sheet [name=${n}]`)?.value || '').replace(/\D/g, '')), clipCalc = () => { const views = digits('cviews'), x = Math.floor(views / 1e4) * digits('crate'); return { views, sum: CLP.cap ? Math.min(CLP.cap, x) : x }; };
/* ---- подарки на ёлке: цены, показ и коллекционные по ссылке ---- */
let TL = null, KL = null; const kidsOf = r => [...r.kids.map(g => ({ ...g, id: 'toy:' + g.k, img: '/toy/' })), ...(r.goods || []).map(g => ({ ...g, id: 'good:' + g.k, img: '/good/' }))];
async function toysPage(fresh) {
  if (!fresh) { root.innerHTML = '<div class="sk"></div>'; try { const r = await call('admin/toys'); TL = r.list; KL = kidsOf(r); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); } if (open !== 'toys') return; }
  const row = g => `<button class="row toyr${g.off ? ' isoff' : ''}" data-a="toy" data-k="${g.id}"><span class="ti" data-tg="${g.id}" data-kind="${g.kind}">${esc(g.e)}</span><span class="t"><b>${esc(g.name || $t('Подарок ') + g.e)}</b>${g.off ? $t('<span class="dim small">Скрыт</span>') : !g.ready ? $t('<span class="dim small">Загружается</span>') : g.base && g.base !== g.stars ? $t`<span class="dim small">В Telegram ${g.base}</span>` : ''}</span><span class="price">${STAR}${g.stars}</span></button>`, n = TL.filter(g => g.nft), o = TL.filter(g => !g.nft);
  root.innerHTML = $t`<h1 class="mid">Игрушки и подарки</h1>${[['toy:', $t('Игрушки Серийчика')], ['good:', $t('Кофейня, ресторан, цветы, кино')]].map(([p, t]) => `<h2>${t}</h2><div class="box">${(KL || []).filter(g => g.id.startsWith(p)).map(g => `<button class="row toyr${g.off ? ' isoff' : ''}" data-a="ktoy" data-k="${g.id}"><span class="ti"><img src="${g.img + g.k}.webp" alt=""></span><span class="t"><b>${esc(g.name)}</b>${g.off ? $t('<span class="dim small">Скрыто</span>') : ''}</span><span class="price">${STAR}${g.stars}</span></button>`).join('')}</div>`).join('')}<h2>Подарки на ёлке</h2><p class="dim small mid">Нажмите на подарок, чтобы поменять цену. На раздел «Подарки» для друзей эти цены не влияют.</p><h2>Коллекционные</h2>${n.length ? `<div class="box">${n.map(row).join('')}</div>` : ''}<button class="btn alt" data-a="toyadd">Добавить по ссылке</button><h2>Обычные</h2><div class="box">${o.map(row).join('')}</div>`;
  root.querySelectorAll('[data-tg]').forEach(async e => { const g = TL.find(x => x.id === e.dataset.tg); if (!g?.ready) return; const u = await still(g.id, g.kind); if (u && e.isConnected) e.innerHTML = `<img src="${u}" alt="">`; });
}
function toySheet(g) {
  sheet($t`<div class="bigaw">${g.ready ? gan(g, 'big') : ''}</div><h2 class="mid big">${esc(g.name || $t('Подарок ') + g.e)}</h2>${inp('tprice', $t('Цена в звёздах, от 1 до 10 000'), `inputmode="numeric" maxlength="5" value="${g.stars}" enterkeyhint="done"`)}
    <button class="row anon" role="switch" aria-checked="${!g.off}" data-a="toyoff"><span class="t">Показывать на ёлке</span><span class="sw"></span></button><button class="btn" data-a="toysave" data-k="${g.id}">Сохранить</button>${g.nft ? $t`<button class="link red" data-a="toydel" data-k="${g.id}">Удалить из списка</button>` : g.base !== g.stars ? $t`<button class="btn alt" data-a="toybase" data-k="${g.base}">Вернуть цену Telegram: ${g.base}</button>` : ''}`);
  if (g.ready) loopGift($('#sheet .gan'));
}
/* ---- рассылка: черновик живёт в памяти, поэтому не пропадает, пока владелец смотрит письмо в чате ---- */
const L = { text: '', pic: null, gif: null, btns: [], id: null, d: null, seg: 'never', days: 3, tpl: null }; let lT;
const segBase = () => L.seg === 'away' ? 'away:' + L.days : L.seg, segKey = () => segBase() + (L.any && L.seg !== 'all' ? '+' : ''), segN = (k = segKey()) => L.d?.segs?.[k] ?? 0;
/* Кому сегодня уже писали: по умолчанию пропускаем, но владелец может включить и их */
const rested = () => { const k = segBase(), all = L.d && L.seg !== 'all' ? segN(k + '+') : 0, n = all - segN(k); return n > 0 ? $t`<button class="pinsw rst" role="switch" aria-checked="${!!L.any}" data-a="zany"><span>Писать и тем, кому уже писали<span class="dim small">За последние 20 часов сообщение получили ${n} из ${all}</span></span><span class="sw"></span></button>` : ''; };
/* Категории и готовые сообщения. Выбор шаблона заполняет письмо ниже, дальше его можно менять */
function zovDraw() {
  const e = $('#lz'); if (!e) return; const g = SEGS.find(x => x.k === L.seg), x = e.querySelector('.zt')?.scrollLeft || 0, old = L.zs === L.seg; L.zs = L.seg;
  e.innerHTML = $t`<h2>Кому</h2><div class="zs" role="radiogroup" aria-label="Кому отправить">${SEGS.map(s => `<button role="radio" aria-checked="${s.k === L.seg}" data-a="zseg" data-k="${s.k}"><span>${s.t}</span><b>${L.d ? segN((s.days ? 'away:' + L.days : s.k) + (s.k === 'all' ? '' : '+')) : ''}</b></button>`).join('')}</div>
    <p class="dim small">${g.d}</p>${g.days ? $t`<div class="zd" role="radiogroup" aria-label="Сколько дней">${g.days.map(n => `<button class="chip" role="radio" aria-checked="${n === L.days}" data-a="zday" data-k="${n}">${days(n)}</button>`).join('')}</div>` : ''}
    ${rested()}<h2>Готовые сообщения</h2><div class="zt">${ZOV.map((z, i) => [z, i]).filter(([z]) => z.s === L.seg && (z.gif === 'raffle' && L.d ? L.d.raffle : !z.end || Date.now() < z.end)).map(([z, i]) => `<button data-a="ztpl" data-k="${i}" aria-pressed="${L.tpl === i}"><img src="/msg/${z.p}.jpg" alt="" loading="lazy"><span>${z.n}</span></button>`).join('')}</div>`; if (old) e.querySelector('.zt').scrollLeft = x;
}
const TOS = to => PLACES.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, t]) => `<option value="${k}"${k === to ? ' selected' : ''}>${t}</option>`).join('')}</optgroup>`).join('') + $t`<optgroup label="Другое"><option value="url"${to === 'url' ? ' selected' : ''}>Своя ссылка</option></optgroup>`;
/* Прямая ссылка на раздел: её можно положить в любой пост */
const placeUrl = k => `https://t.me/${S.bot}?startapp${placeStart(k) && '=' + placeStart(k)}`;
/* Админка: ссылки на все разделы. Список берётся из places.js, новый раздел появится здесь сам */
function plinksPage() {
  root.innerHTML = $t`<h1 class="mid">Ссылки на разделы</h1><p class="dim small mid">Нажмите на строку, и ссылка скопируется. По ней человек сразу попадёт в этот раздел.</p>${PLACES.map(([g, l]) => `<h2>${g}</h2><div class="box">${l.map(([k, t]) => { const u = esc(placeUrl(k)); return $t`<div class="row plk"><button class="plc" data-a="copyurl" data-k="${u}"><b>${t}</b><span class="dim small">${u.replace('https://', '')}</span></button><button class="chip" data-a="sendurl" data-k="${u}" aria-label="Отправить ссылку: ${t}">Отправить</button></div>`; }).join('')}</div>`).join('')}<button class="btn" data-a="plall">Скопировать все сразу</button>`;
}
const people = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? $t('человеку') : $t('людям')}`;
const fmt = s => esc(s).replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]{1,500})\)/g, '<u>$1</u>').replace(/\*\*(\S(?:[\s\S]*?\S)?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(>])__(\S(?:[\s\S]*?\S)?)__(?=$|[\s.,!?:;)<])/g, '$1<i>$2</i>');
function mailView() {
  const e = $('#lv'); if (!e) return; const t = L.text.trim(), max = L.pic || L.gif ? 1024 : 4096;
  const nm = S.me.name, f1 = S.flames[0], sub = s => s.replaceAll('{имя}', nm).replaceAll('{друг}', f1?.name || $t('Аня')).replaceAll('{серия}', days(f1?.streak || 12));
  const old = e.querySelector('video'); e.innerHTML = L.pic || L.gif || t || L.btns.length ? $t`<div class="tgm">${L.gif ? `<video src="${GIFS[L.gif]}" autoplay muted loop playsinline></video>` : L.pic ? `<img src="${L.pic}" alt="">` : ''}${t ? `<p>${fmt(sub(t))}</p>` : ''}</div>${L.btns.map(b => `<span class="tgb">${esc(b.t || $t('Кнопка'))}</span>`).join('')}<span class="tgb off1">Не присылать такое</span>` : $t('<p class="dim mid small">Здесь появится ваше сообщение</p>');
  if (old && L.gif) e.querySelector('video')?.replaceWith(old), old.play?.().catch(() => {});
  $('#lc').textContent = L.text.length > max * .8 ? $t`${L.text.length} из ${max}` : ''; $('#lgo').disabled = !L.id || !segN();
}
const touched = () => { L.id = null; mailView(); };
function mailPage() {
  root.innerHTML = $t`<h1 class="mid">Рассылка</h1><div id="ls"></div><div id="lz"></div><h2>Так увидят</h2><div class="chatbg" id="lv"></div>
    <h2>${L.gif ? $t('Гифка') : $t('Картинка')}</h2><div class="box">${L.pic || L.gif ? $t`<button class="row" data-a="lnopic"><span class="t red">Убрать ${L.gif ? $t('гифку') : $t('картинку')}</span></button>` : $t`<label class="row pickf"><span class="t sky2">Выбрать картинку</span><input type="file" accept="image/*" id="lf"></label>`}</div>
    <h2>Текст</h2><div class="box ltext"><textarea id="lt" rows="5" placeholder="Напишите сообщение" aria-label="Текст рассылки"></textarea><div class="ltools"><button data-a="lfmt" data-k="**" aria-label="Жирный"><b>Ж</b></button><button data-a="lfmt" data-k="__" aria-label="Курсив"><i>К</i></button><button data-a="lfmt" data-k="[" aria-label="Ссылка">Ссылка</button>${[$t('имя'), $t('друг'), $t('серия')].map(k => `<button data-a="lvar" data-k="{${k}}">{${k}}</button>`).join('')}<span class="dim small" id="lc"></span></div></div>
    <h2>Кнопки</h2>${L.btns.map((b, i) => $t`<div class="box lb"><input data-l="t" data-i="${i}" maxlength="60" placeholder="Текст на кнопке" value="${esc(b.t)}" aria-label="Текст на кнопке"><div class="lto"><span>Куда ведёт</span><select data-l="to" data-i="${i}" aria-label="Куда ведёт">${TOS(b.to)}</select></div>${b.to === 'url' ? '' : $t`<button class="lcp" data-a="copyurl" data-k="${placeUrl(b.to)}">Скопировать ссылку на раздел</button>`}${b.to === 'url' ? $t`<input data-l="url" data-i="${i}" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="t.me/канал или сайт" value="${esc(b.url || '')}" aria-label="Ссылка">` : ''}<button class="row" data-a="ldel" data-k="${i}"><span class="t red">Удалить кнопку</span></button></div>`).join('')}
    ${L.btns.length < 6 ? $t('<button class="btn alt" data-a="ladd">Добавить кнопку</button>') : ''}
    <div class="lgo"><button class="btn alt" data-a="ltest">Сначала отправить себе</button><button class="btn" id="lgo" data-a="lsend">Отправить</button><p class="dim small mid" id="lw"></p></div><div id="lh"></div>`;
  $('#lt').value = L.text; $('#lt').oninput = e => { L.text = e.target.value; touched(); };
  if ($('#lf')) $('#lf').onchange = e => { const f = e.target.files[0]; if (f) run(null, async () => { L.pic = await shrink(f); L.p = null; touched(); mailPage(); }); };
  root.querySelectorAll('[data-l]').forEach(e => e.addEventListener('input', () => { L.btns[e.dataset.i][e.dataset.l] = e.value; touched(); if (e.dataset.l === 'to') mailPage(); }));
  zovDraw(); mailView(); if (L.d) mailDraw(L.d); mailLoad();
}
async function shrink(f) {
  const u = URL.createObjectURL(f), m = new Image(); m.src = u; try { await m.decode(); } catch { throw new Error($t('Картинка не открылась. Выберите другую.')); } finally { setTimeout(() => URL.revokeObjectURL(u), 5e3); }
  const k = Math.min(1, 1600 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(m.naturalWidth * k)); c.height = Math.max(1, Math.round(m.naturalHeight * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .9);
}
async function mailLoad() { clearTimeout(lT); try { mailDraw(await call('admin/mail')); } catch {} }
const segT = k => { const [a, n] = String(k || 'all').replace('+', '').split(':'), s = SEGS.find(x => x.k === a); return (s?.t || $t('Всем')) + (n ? ' ' + days(+n) : ''); };
function mailDraw(d) {
  L.d = d; if (open !== 'mail' || !$('#ls')) return; const now = d.list.find(x => x.status === 'sending'), was = d.list.filter(x => x !== now);
  $('#ls').innerHTML = now ? $t`<div class="box pad"><b>Отправляем</b><span class="bar"><i style="width:${Math.round((now.sent + now.failed) / Math.max(1, now.total) * 100)}%"></i></span><span class="dim small">${now.sent + now.failed} из ${now.total}</span><button class="link red" data-a="lstop" data-k="${now.id}">Остановить</button></div>` : '';
  zovDraw(); const n = segN(); $('#lgo').textContent = n ? $t`Отправить ${people(n)}` : $t('Сейчас некому'); $('#lgo').disabled = !L.id || !n;
  $('#lw').textContent = $t`Уйдёт ровно то, что пришло вам, только имена у каждого свои. Не получат те, кто остановил бота, выключил уведомления или нажал «Не присылать»${d.segs.quit ? $t` (таких ${d.segs.quit})` : ''}.${L.seg === 'all' || L.any ? '' : $t(' Кому уже писали за последние 20 часов, пропустим.')}`;
  $('#lh').innerHTML = was.length ? $t`<h2>Прошлые</h2><div class="box">${was.map(x => $t`<div class="row"><span class="t"><b>${esc(x.title)}</b><span class="dim small wrap">${segT(x.seg)}, ${when(x.created)}${x.status === 'stopped' ? $t(', остановлена') : ''}. Дошло ${x.sent} из ${x.total}</span></span></div>`).join('')}</div>` : '';
  if (now) lT = setTimeout(mailLoad, 2500);
}
async function adminList(reset) {
  const box = $('#al'); if (!box) return; const n = ++A.n; if (reset) A.page = 0;
  $('#at').innerHTML = [['users', $t('Люди')], ['flames', $t('Огоньки')]].map(([k, t]) => `<button data-a="atab" data-k="${k}" aria-selected="${k === A.tab}">${t}</button>`).join('');
  $('#ao').innerHTML = A.tab === 'users' ? [['new', $t('Новые')], ['seen', $t('Недавно заходили')], ['top', $t('Долгая серия')], ['ban', $t('Закрыт доступ')]].map(([k, t]) => `<button data-a="asort" data-k="${k}" aria-selected="${k === A.sort}">${t}</button>`).join('') : ''; $('#ao').hidden = A.tab !== 'users';
  let d; try { d = await call(`admin/${A.tab}?q=${encodeURIComponent(A.q)}&sort=${A.sort}&page=${A.page}`); } catch (e) { if (n === A.n) box.innerHTML = `<p class="dim mid">${esc(e.message)}</p>`; return; }
  if (n !== A.n || !box.isConnected) return; /* пришёл ответ на старый запрос */
  const html = d.rows.map(A.tab === 'users' ? x => $t`<button class="row" data-a="person" data-k="${x.id}">${face(x.id, x.name)}<span class="t"><b>${who(x.name, x.username)}${seal(x.ub_on, x.biz)}</b><span class="dim small wrap">${x.flames ? $t`Огоньков: ${x.flames}. ` : $t('Без огоньков. ')}Был(а): ${when(x.seen)}${x.ban ? $t('. <span class="red">Доступ закрыт</span>') : x.blocked ? $t('. Остановил(а) бота') : ''}</span></span><span class="n">${x.top ? icon('mini') + x.top : ''}</span></button>` : pairRowA).join('');
  $('#amore')?.remove(); if (!A.page) box.innerHTML = '<div class="box" id="ab"></div>';
  if (!A.page && !d.rows.length) box.innerHTML = `<p class="dim mid">${A.q ? $t('Никого не нашли. Проверьте написание.') : $t('Пока пусто.')}</p>`; else $('#ab').insertAdjacentHTML('beforeend', html);
  if (d.more) box.insertAdjacentHTML('beforeend', $t('<button class="btn alt" id="amore" data-a="amore">Показать ещё</button>')); watch();
}
const pairRowA = x => $t`<div class="row pr"><button data-a="person" data-k="${x.aid}">${face(x.aid, x.aname)}<b>${esc(x.aname || $t('Удалён'))}${seal(x.aub, x.abz)}</b><span class="dim small">${x.auser ? '@' + esc(x.auser) : '\u00a0'}</span></button><span class="mid"><span class="n">${x.streak ? icon('mini') + x.streak : '🧊'}</span><span class="dim small">рекорд ${x.best}</span></span><button data-a="person" data-k="${x.bid}">${face(x.bid, x.bname)}<b>${esc(x.bname || $t('Удалён'))}${seal(x.bub, x.bbz)}</b><span class="dim small">${x.buser ? '@' + esc(x.buser) : '\u00a0'}</span></button></div>`;
let PU = null; /* чья карточка открыта */
async function personPage(id) {
  root.innerHTML = '<div class="sk"></div>'; let u; try { u = await call('admin/user?id=' + encodeURIComponent(id)); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); }
  if (open !== 'u:' + id) return; const line = (t, v) => `<div class="row"><span class="t">${t}</span><span class="dim">${v}</span></div>`;
  root.innerHTML = $t`<div class="card"><span class="av huge" data-u="${u.id}"><i>${esc(inits(u.name))}</i></span><h1>${esc(u.name)}${seal(u.ub_on, u.biz)}</h1>${u.ban ? $t`<p class="red banln">🚫 Доступ закрыт ${when(u.ban)}</p>` : ''}<p class="dim">${u.username ? '@' + esc(u.username) : $t('Без username')}</p>${u.username ? $t`<button class="btn" data-a="tgopen" data-k="${esc(u.username)}">Написать в Telegram</button>` : $t`<button class="btn" data-a="reach" data-k="${u.id}">Открыть профиль в Telegram</button>`}${u.ban ? '' : $t`<button class="btn alt" data-a="giveto" data-k="${u.id}">Подарить игрушку</button>`}</div>
    <h2>С кем держит огонёк</h2>${u.flames.length ? `<div class="box">${u.flames.map(f => { const o = f.aid === u.id ? [f.bid, f.bname, f.buser, f.bub, f.bbz] : [f.aid, f.aname, f.auser, f.aub, f.abz]; return $t`<button class="row" ${o[0] ? `data-a="person" data-k="${o[0]}"` : ''}>${face(o[0], o[1])}<span class="t"><b>${who(o[1], o[2])}${seal(o[3], o[4])}</b><span class="dim small wrap">${f.status === 'active' ? (f.streak ? $t('Горит') : $t('Во льду')) : f.status === 'paused' ? $t('На паузе') : $t('Завершён')}, рекорд ${f.best}. С ${new Date(f.created).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })}</span></span><span class="n">${f.status !== 'active' ? '' : f.streak ? icon('mini') + f.streak : '🧊'}</span></button>`; }).join('')}</div>` : $t('<p class="dim">Пока ни с кем.</p>')}
    <h2>Данные</h2><div class="box">${line($t('Зашёл впервые'), new Date(u.created).toLocaleString(locale(), { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}${line($t('Был(а)'), when(u.seen))}${line($t('Серия растёт сама'), u.biz || u.ub_on ? $t('да') : $t('нет'))}${line($t('Вошёл в аккаунт Telegram'), u.ub_on ? $t('да') + seal(1) : $t('нет'))}${line('Business Mode', u.biz ? $t('подключён') + seal(0, 1) : $t('нет'))}${line($t('Уведомления'), u.ban ? $t('доступ закрыт') : u.blocked ? $t('остановил(а) бота') : $t('доходят'))}${line($t('Часовой пояс'), esc(zone(u.tz)))}${line($t('Награды'), u.awards.length ? u.awards.join(', ') : $t('нет'))}<button class="row" data-a="copyid" data-k="${u.id}"><span class="t">Telegram ID</span><span class="dim">${u.id}</span></button></div>${S.me.owner && !u.staff ? $t`<h2>Доступ</h2><button class="btn ${u.ban ? '' : 'danger'}" data-a="banask" data-k="${u.id}" data-on="${u.ban ? '' : 1}">${u.ban ? $t('Вернуть доступ') : $t('Закрыть доступ')}</button>` : ''}`; PU = u;
  watch();
}
function linksPage() {
  root.innerHTML = $t`<h1 class="mid">Мои ссылки</h1><div class="box">
    ${linkRow($t('Позвать друга'), $t('Он сразу зажигает с вами огонёк. Действует 30 дней'), S.link)}
    ${linkRow($t('Профиль для соцсетей'), $t('Для шапки Instagram, TikTok, VK. Огонёк загорится только с вашего согласия'), S.web)}
    ${linkRow($t('Профиль в Telegram'), $t('То же самое, но открывается прямо в приложении'), S.profile)}
    ${linkRow($t('Приложение'), $t('Просто ссылка на Seriychik'), S.app)}</div>
    <h2>Если ссылка попала не туда</h2><p class="dim small">Старая сразу перестанет работать.</p><button class="btn alt" data-a="newlink">Сменить приглашение</button><button class="btn alt" data-a="newslug">Сменить ссылку профиля</button>`;
}
function cmdsPage() {
  root.innerHTML = $t`<h1 class="mid">Команды в чатах</h1><div class="bub"><span class="out">.огонь</span><span class="turn dim small">сообщение превратится в ответ</span><span class="out big">🔥 Наш огонёк горит ${days(S.flames[0]?.streak || 12)}<br>Сегодня оба на месте.<i>Открыть Seriychik</i></span></div>
    <p class="dim">Напишите команду другу в личном чате. Нажмите на неё здесь, чтобы скопировать.</p>
    <div class="box">${CMDS.map(([k, d]) => `<button class="row cmd" data-a="copycmd" data-k=".${k}"><code>.${k}</code><span class="t dim small">${d}</span></button>`).join('')}</div>
    ${S.biz.on && S.biz.can_reply ? '' : $t('<p class="note">Чтобы команды работали, включите «Серия растёт сама» и разрешите боту отвечать на сообщения.</p><button class="btn" data-a="biz">Включить</button>')}`;
}
function render() {
  if (barred) return;
  back(); nav.hidden = !!open; clearTimeout(demoT);
  /* Вкладку «Игра» видят только администраторы */ if (tab === 'game' && !S.me.admin) tab = 'home';
  letGo(); stopGifts(); Y?.end(); Y = null; root.dataset.v = open || tab; topBar();
  nav.innerHTML = [['home', $t('Огоньки'), IC.me[1]], ['awards', $t('Награды'), '<path d="M7 3h10v2h3.500v2.500A4.500 4.500 0 0 1 16.500 12 5 5 0 0 1 13.200 14v3H16v3H8v-3h2.800v-3a5 5 0 0 1-3.300-2A4.500 4.500 0 0 1 3.500 7.500V5H7Zm0 4H5.500c0 1.300.6 2.200 1.600 2.600ZM17 7v2.600c1-.4 1.500-1.300 1.500-2.600Z"/>'], ['game', $t('Игра'), '<path fill-rule="evenodd" d="M7.500 6h9c3.300 0 5.500 3.600 5.900 8.300.2 2.400-.9 4.200-2.700 4.200-1.500 0-2.500-1-3.500-2.500H7.800c-1 1.500-2 2.500-3.500 2.500-1.800 0-2.900-1.800-2.700-4.200C2 9.600 4.200 6 7.500 6Zm-.4 3v1.600H5.500v1.800h1.600V14h1.800v-1.600h1.600v-1.800H8.900V9Zm8.400 3.500a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Zm2-3.300a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400Z"/>'], ['gifts', $t('Подарки'), GIFT], ['me', $t('Профиль'), '<circle cx="12" cy="7.500" r="4.200"/><path d="M3.800 20.500c0-4.200 3.500-7 8.200-7s8.200 2.800 8.200 7z"/>']].filter(([k]) => k !== 'game' || S.me.admin).map(([k, t, p]) => `<button data-a="tab" data-k="${k}"${k === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${p}</svg>${t}</button>`).join('');
  if (open === 'lang') return langPage(root, { now: lang(), hap, save: async l => { if (l === lang()) return goBack(); await setTongue(l); } });
  if (open === 'pmore' || open === 'pbell') return setPage(open);
  if (open === 'tshop' || open?.startsWith('tshop:')) return tshop(); if (open?.startsWith('gf:')) { const at = open; return import('./present.js').then(m => open === at && m.presentPage({ root, code: at.slice(3), call, esc, isOpen: () => open === at, hap, run, toast, state: t => { S.toys = t; S.gift = null; }, go: (x, same) => same ? render() : go(x), home: () => toTab('home'), share: c => tgLink('https://t.me/share/url?url=' + encodeURIComponent(`https://t.me/${S.bot}?startapp=gift_${c}`) + '&text=' + encodeURIComponent($t('Вам подарок от Серийчика 🎁 Откройте коробку'))) })).catch(e => { toast($t('Нет связи. Проверьте интернет и попробуйте ещё раз.')); goBack(); }); }
  if (open === 'ai') return chatPage({ root, S: () => S, call, esc, isOpen: () => open === 'ai', hap, toast, copy, days, ava, fillPhotos, sheet, closeSheet, setS: x => { S = x; }, look: v => LOOK.set(v), flame: id => go(id === S.flames[0]?.id ? null : id), sendTo: (u, t) => tgLink('https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent(t)), goto: k => { if (k === 'home') return toTab('home'); GOTO[k]?.(); } });
  if (open === 'stats' || open?.startsWith('st:')) { const at = open; return statsPage({ root, call, esc, key: at.slice(3).length === 20 && at[2] === ':' ? at.slice(3) : null, isOpen: () => open === at, face, who, watch, hap, owner: S.me.owner, run, copy, ask, toast, days, send: { sheet, closeSheet, link: u => tgLink('https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent($t('Статистика Seriychik'))) } }); }
  if (open === 'soul') return import('./souladm.js').then(m => open === 'soul' && m.soulAdm({ root, call, esc, isOpen: () => open === 'soul', hap, run, toast, copy, ask })).catch(e => toast(e.message));
  if (open === 'poll') return import('./polladm.js').then(m => open === 'poll' && m.pollAdm({ root, call, esc, isOpen: () => open === 'poll', owner: S.me.owner, run, hap, toast, sheet, closeSheet })).catch(() => { root.innerHTML = ''; toast($t('Нет связи. Проверьте интернет.')); });
  if (open === 'admyear') return import('./yearadm.js').then(m => open === 'admyear' && m.yearAdm({ root, call, esc, isOpen: () => open === 'admyear', face, who, when, watch, hap, run, toast, tog })).catch(e => toast(e.message));
  if (open === 'give' || open?.startsWith('give:')) { const at = open, id = at.slice(5); return givePage({ root, call, esc, to: id || null, name: PU && String(PU.id) === id ? PU.name : id, isOpen: () => open === at, run, hap, toast, copy, sheet, closeSheet, ask, back: goBack, send: (b, g) => { const plain = () => tgLink('https://t.me/share/url?url=' + encodeURIComponent(g.link) + '&text=' + encodeURIComponent($t('Вам подарок от Серийчика 🎁 Откройте коробку'))); if (!can('8.0') || !tg.shareMessage) return plain(); run(b, async () => { let r; try { r = await call('admin/give', { op: 'card', code: g.code }); } catch { return plain(); } tg.shareMessage(r.id, ok => ok && toast($t('Отправлено'))); }); } }); } if (open === 'town' && !S.city) open = null; if (open === 'town') return townPage({ root, call, esc, isOpen: () => open === 'town' }); if (open === 'plinks') return plinksPage(); if (open === 'shield') return SH.page(); if (open === 'how') return howPage(); if (open === 'links') return linksPage(); if (open === 'cmds') return cmdsPage(); if (open === 'tree') return fir(); if (open === 'trees') return treesPage(); if (open?.startsWith('m:')) { const f = S.flames.find(x => x.id === open.slice(2)); if (f) { Y = mapPage({ days, esc, hap, toast, run, ava, fillPhotos, photo, inits, me: () => S.me.name, vibe: k => { try { const h = tg.HapticFeedback; k === 'step' ? h.impactOccurred('soft') : k === 'level' ? h.impactOccurred('medium') : h.selectionChanged(); } catch {} }, play: (f, k) => { go(f.id === S.flames[0].id ? null : f.id); setTimeout(() => move(f, k), 1300); }, name: f => { goBack(); setTimeout(() => lookSheet(f), 60); }, save: async (f, x) => { const r = await call('look', { id: f.id, ...x }); S.flames = S.flames.map(y => y.id === r.id ? { ...y, skin: r.skin, wear: r.wear, bg: r.bg } : y); return r; } }, root, f); return; } open = null; } if (open === 'year') { Y = yearPage({ call, esc, hap, toast, run, pic, upload, storyOut, sendOut: c => sendOut(c, { year: true }), saveOut, isPrem, me: () => S.me.name, bot: () => S.bot }, root); return; } if (open === 'admin') return adminPage(); if (open === 'mail') return mailPage(); if (open === 'toys') return toysPage(); if (open === 'ads') return adsAdmin(); if (open === 'clips') return clipsPage(); if (open === 'tell') return PR.page(); if (open === 'glass') return emojiPage(); if (open === 'emoji') return adminEmoji(); if (open === 'grow') return GR.page(root, () => open === 'grow', e => { open = trail.pop() || null; toast(e.message); render(); }); if (open?.startsWith('u:')) return personPage(open.slice(2)); if (open?.startsWith('t:')) return fir(open.slice(2)); if (open?.startsWith('pr:')) return adsPage(open.slice(3)); if (open?.startsWith('p:')) return profilePage(open.slice(2)); if (open?.startsWith('s:')) return storyPage(open.slice(2)); if (open) return flamePage(); ({ home, awards, game: () => soonPage(root, { top: S.village ? villageCard(S.village) : '', call, sheet, closeSheet, run, toast, ask, isOpen: () => tab === 'game' && !open, save: (url, n) => { if (can('8.0') && tg.downloadFile) tg.downloadFile({ url: url + '?dl=1', file_name: n }); else if (tg?.openLink) tg.openLink(url + '?dl=1'); else window.open(url + '?dl=1'); }, story: (url, text) => { if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); const p = isPrem(), a = S.app.split('?')[0]; tg.shareToStory(url, { text: text + (p ? '' : ' ' + a), ...(p && { widget_link: { url: a, name: $t('Открыть Seriychik') } }) }); } }), gifts, me: profile }[tab] || home)();
}
const refresh = async () => { S = await call('me'); if ($('#sheet').hidden && !Y) render(); };

const inp = (n, label, attr) => `<label class="fld"><span>${label}</span><input name="${n}" ${attr} autocapitalize="off" autocorrect="off" spellcheck="false"></label>`;
/* ---- вид огонька: место и цифры ---- */
const mark = (n, num = S.me.tag_num) => flameOf(n, num);
const named = (name, n, pos = S.me.tag_pos, num = S.me.tag_num) => pos === 'start' ? `${mark(n, num)} ${name}` : `${name} ${mark(n, num)}`;
let ST = null;
/* Строка из списка чатов Telegram: видно ровно то, что увидят в нём */
const chatRow = (o, b, sub, time = '12:30') => `<div class="crow">${o}<span class="t"><b>${b}</b><span class="dim">${sub}</span></span><time>${time}</time></div>`;
const realRow = (l, n, t, h) => chatRow(`<span class="av"><i>${l}</i></span>`, n, t, h);
const ghost = w => LOOK.get() === 'tg' ? (w < 100 ? realRow($t('М'), $t('Мама'), $t('Ты поел?'), '14:20') : realRow($t('Р'), $t('Работа'), $t('Марат: завтра в 10:00'), '11:47')) : `<div class="crow gho" aria-hidden="true"><i></i><span class="t"><u style="width:${w}px"></u><u style="width:${w + 70}px"></u></span></div>`;
function styleSheet(first) {
  ST = { pos: S.me.tag_pos, num: S.me.tag_num.replace(/_$/, ''), gap: S.me.tag_num.endsWith('_') ? '1' : '', first }; const f = S.flames.find(x => x.streak > 0), av = f ? `<span class="av" data-ph="${f.id}" data-who="peer"><i>${esc(inits(f.name))}</i></span>` : $t('<span class="av"><i>А</i></span>');
  sheet($t`${first ? stepper(3) : ''}<h2 class="mid big">Огонёк у имени</h2><div class="clist">${ghost(86)}${chatRow(av, '<span id="sv" aria-live="polite"></span>', $t('Доброе утро! Как дела?'))}${ghost(120)}</div>
    <div class="opts"><div class="opt"><span>Место</span><div class="seg" id="sp" role="tablist"></div></div><div class="opt"><span>Пробел</span><div class="seg" id="sg" role="tablist"></div></div><div class="nums" id="sn" role="tablist" aria-label="Цифры"></div></div><button class="btn" data-a="savestyle">Готово</button>`);
  drawStyle(); fillPhotos();
}
function drawStyle() {
  const f = S.flames.find(x => x.streak > 0), opt = (k, v, t, a) => `<button role="tab" data-a="pickstyle" data-k="${k}" data-v="${v}" aria-selected="${ST[k] === v}"${a ? ` aria-label="${a}"` : ''}>${t}</button>`;
  $('#sv').textContent = named(f?.name || $t('Аня'), f?.streak || 20, ST.pos, ST.num + (ST.gap ? '_' : ''));
  $('#sp').innerHTML = opt('pos', 'start', $t('До имени')) + opt('pos', 'end', $t('После имени'));
  $('#sg').innerHTML = opt('gap', '', mark(20, ST.num), $t('Без пробела')) + opt('gap', '1', mark(20, ST.num + '_'), $t('С пробелом'));
  const n = $('#sn'), y = n.scrollTop; n.innerHTML = Object.entries(NUMS).map(([k, [, t]]) => opt('num', k, mark(20, k + (ST.gap ? '_' : '')), t)).join(''); n.scrollTop = y;
}
/* Пример из списка чатов: стрелка показывает, где появится огонёк */
const sample = on => { const f = S.flames.find(x => x.streak > 0), n = f?.name || $t('Аня'); if (LOOK.get() === 'tg') return `<div class="clist" aria-hidden="true">${ghost(86)}${chatRow(f ? `<span class="av" data-ph="${f.id}" data-who="peer"><i>${esc(inits(n))}</i></span>` : $t('<span class="av"><i>А</i></span>'), `<span>${named(esc(n), f?.streak || 12)}</span>`, $t('Доброе утро! Как спалось?'))}${ghost(120)}</div>`; return $t`<div class="chats" aria-hidden="true"><div class="gh"><i></i><span><u></u><u></u></span></div><div class="hot2">${f ? `<span class="av warm" data-ph="${f.id}" data-who="peer"><i>${esc(inits(n))}</i></span>` : $t('<span class="av warm"><i>А</i></span>')}<span class="t"><b>${S.me.tag_pos === 'start' ? `<em class="l">${mark(f?.streak || 12)}</em><span class="nm">${esc(n)}</span>` : `<span class="nm">${esc(n)}</span><em>${mark(f?.streak || 12)}</em>`}${on ? '' : '<svg class="arrow" viewBox="0 0 84 60"><path d="M78 6C76 34 50 42 10 40M28 22 8 40l22 13" fill="none" stroke="#ffd23d" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</b><span class="dim small">Сегодня вы оба на месте</span></span></div><div class="gh"><i></i><span><u></u><u></u></span></div></div>`; };
const stepper = n => $t`<div class="stp" aria-label="Шаг ${n} из 3">${[$t('Номер'), $t('Код'), $t('Готово')].map((t, i) => `<span class="${i + 1 < n ? 'was' : i + 1 === n ? 'now' : ''}">${t}</span>`).join('')}</div>`;
let ubAuto = false;
/* Код из любого текста: можно вставить и всё сообщение от Telegram целиком. */
const codeIn = (s, len) => { const l = (String(s || '').match(/\d+/g) || []).filter(x => x.length === 5 || x.length === 6); return l.find(x => x.length === (len || 6)) || l.find(x => x.length === 6) || l[0] || (/^[\d\s-]{5,12}$/.test(String(s || '').trim()) ? String(s).replace(/\D/g, '').slice(0, 6) : ''); };
function putCode(s) { const c = $('#sheet [name=code]'), k = c && codeIn(s, +c.dataset.len); if (!k) return false; CF?.grow(k.length); c.value = k; c.dispatchEvent(new Event('input')); return true; }
let CF = null;
const RISK = $t('<p>Имена контактов может менять только сам аккаунт, поэтому нужен вход. Папку, описание профиля и поздравления Seriychik трогает, только если вы включите их сами. Текст сообщений не сохраняется. Сессия хранится зашифрованной и удаляется при выходе. Закрыть доступ можно и в Telegram: Настройки, Устройства.</p><p>Seriychik не связан с Telegram. Telegram может ограничить аккаунт за сторонние программы.</p>');
function ubSheet(u) { ubSheet0(u); fillPhotos(); CF = null; const c = $('#sheet [name=code]'); if (c) { c.dataset.len = u.len || 0; CF = LG.codeField($('#sheet .lgc'), () => $('#sheet [data-op=code]').click()); c.onpaste = e => { e.preventDefault(); if (!putCode(e.clipboardData?.getData('text'))) toast($t('Здесь нет кода. Скопируйте сообщение от Telegram')); }; } }
/* Буфер обмена: сначала сам браузер, потом Telegram. Отказ или пустота — null */
const clip = async () => { try { const s = await navigator.clipboard.readText(); if (s) return s; } catch {} if (!tg?.readTextFromClipboard || !can('6.4')) return null; return new Promise(r => { const t = setTimeout(() => r(null), 1500); try { tg.readTextFromClipboard(s => { clearTimeout(t); r(s || null); }); } catch { clearTimeout(t); r(null); } }); };
/* Вход по QR-коду: код с экрана сканирует Telegram на телефоне */
const onPhone = () => ['ios', 'android', 'android_x'].includes(tg?.platform), QH = $t('<ol class="qsteps"><li>На телефоне откройте <b>Настройки Telegram → Устройства</b></li><li>Нажмите <b>Подключить устройство</b></li><li>Наведите камеру на этот код</li></ol>');
let QR = 0, PIN = true; /* PIN: закрепить чат с ботом после входа, человек может выключить */
async function qrSheet(b) {
  const my = ++QR, { default: make } = await import('./qr.js'), logo = Object.assign(new Image(), { src: '/kid.webp' }); let last = '';
  for (let miss = 0; ;) {
    let r; try { r = await call('ub', { op: 'qr', fresh: !last, pin: PIN }); miss = 0; } catch (e) { if (!last) throw e; if (e.net && ++miss < 4) { await wait(3000); continue; } if (my !== QR || !$('#sheet .qrbox')) return; hap('err'); login($t`<h2>Войти не получилось</h2><p style="margin:0">${esc(e.message)}</p>`, $t('<button class="lgb" data-a="ubqr" data-k="go">Показать новый код</button>')); return; }
    if (my !== QR || (last && !$('#sheet .qrbox'))) return;
    if (r && r.stage !== 'qr') { hap('ok'); ubSheet({ ...r, fresh: r.stage === 'on' }); if (r.stage === 'on') { S = await call('me'); } return; }
    if (r?.url && r.url !== last) {
      if (!last) { login($t`<div class="qrbox lgq"><canvas width="900" height="900" aria-label="QR-код для входа"></canvas></div><p style="margin:0">Тем же аккаунтом: <b>${esc(S.me.name)}</b></p>`, $t`<p>На телефоне: <b>Настройки Telegram → Устройства → Подключить устройство</b>. Наведите камеру на код.</p><p class="lgk">Скриншот не сработает: код меняется каждые 30 секунд. Никому его не пересылайте, он открывает доступ к аккаунту.</p>`, 'lgqr'); await logo.decode().catch(() => {}); if (my !== QR) return; }
      last = r.url; const q = make(0, 'Q'); q.addData(last); q.make(); LG.drawQr($('#sheet .qrbox canvas'), q, logo); LG.beat();
    }
    await wait(3000); if (my !== QR || !$('#sheet .qrbox') || $('#sheet').hidden) return;
  }
}
const VIA = { app: $t('Он в чате «Telegram», а не в SMS.'), email: $t('Он пришёл на вашу почту для входа.'), call: $t('Telegram позвонит и продиктует его.'), missed: $t('Telegram позвонит и сбросит. Код — последние цифры номера.'), fragment: $t('Он пришёл на Fragment, где куплен номер.') };
/* Приметная кнопка рядом со входом: что программа видит и чего не может */
const TRUST = $t('<button class="trust" data-a="help" data-k="trust"><span class="tile"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.500 4.500 5.500v6c0 4.700 3.100 8.300 7.500 10 4.400-1.700 7.500-5.300 7.500-10v-6Z" fill="#fff"/><path d="m8.300 12 2.700 2.700 4.900-5.200" stroke="#1f9d4d" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="t"><b>Это безопасно?</b><span class="small">Я не читаю ваши сообщения. Вот доказательства</span></span><i aria-hidden="true">›</i></button>');
const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linejoin="round" aria-hidden="true"><rect x="8.500" y="8.500" width="12" height="12" rx="3.500"/><path d="M15.500 8.500V7A3.500 3.500 0 0 0 12 3.500H7A3.500 3.500 0 0 0 3.500 7v5A3.500 3.500 0 0 0 7 15.500h1.500"/></svg>';
function ubSheet0(u) {
  const err = u.error ? `<p class="red">${esc(u.error)}</p>` : '';
  if (u.stage === 'on') return sheet($t`${u.fresh ? stepper(3) : ''}<h2 class="mid big">${!u.tagged && u.skipped.length ? $t('Остался один шаг') : u.fresh ? $t('Готово! Огонёк зажигается') : $t('Огонёк у имён друзей включён')}</h2>${err}${sample(true)}<ul class="chk"${!u.tagged && u.skipped.length ? ' hidden' : ''}><li>${u.tagged ? $t`Стоит у друзей: ${u.tagged}` : u.fresh ? $t('Появится в списке чатов через минуту') : $t('Появится у друзей в течение 15 минут')}</li><li>Число обновляется само</li><li>Видите его только вы</li>${u.pinned === 'ok' ? $t('<li>Серийчик закреплён в чатах</li>') : ''}</ul>${u.pinned === 'full' ? $t('<p class="note">Серийчика не закрепили: в Telegram закончились места для закреплённых чатов.</p>') : ''}${u.skipped.length ? $t`<p class="note">Нет в ваших контактах: ${u.skipped.map(esc).join(', ')}. Огонёк можно показать только у контактов.</p><button class="btn" data-a="ubgo" data-op="add" style="margin-bottom:10px">Добавить и показать огонёк</button>` : $t('<p>От вас ничего не нужно.</p>')}<button class="btn${u.skipped.length ? ' alt' : ''}" data-a="style"${u.fresh ? ' data-k="first"' : ''}>Выбрать, как показывать</button><button class="btn alt" data-a="ubgo" data-op="sync">Обновить сейчас</button>${u.pinned === 'ok' || u.fresh ? '' : $t('<button class="btn alt" data-a="ubgo" data-op="pin">Закрепить Серийчика в чатах</button>')}${TRUST}<button class="btn danger" data-a="ublogout" data-op="logout">Выключить и выйти</button><p class="dim small" style="margin-top:14px">Аккаунт ${esc(u.phone)}.${u.seen ? $t(' Проверено ') + new Date(u.seen).toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : ''}</p>`);
  if (u.stage === 'code') return login($t`<h2>Введите код</h2><p aria-live="polite">${VIA[u.via] || $t('Он пришёл в SMS.')} Вводите только здесь.</p>${LG.cells(u.len || 6)}<button class="lgp" data-a="pastecode">${COPY}Вставить код</button>${u.len ? '<button hidden data-a="ubgo" data-op="code"></button>' : ''}`,
    $t`${u.len ? '' : $t('<button class="lgb" data-a="ubgo" data-op="code" style="margin-bottom:10px">Войти</button>')}${u.via === 'app' ? $t('<button class="lgb" data-a="codechat">Открыть чат с кодом</button>') : ''}<div class="lgl"><button data-a="nocode" data-k="${u.next || ''}" data-via="${u.via}" data-p="${esc(u.phone || '')}">Код не пришёл?</button></div>`);
  if (u.stage === 'password') return login($t`<h2>Облачный пароль</h2><p>Пароль двухэтапной проверки Telegram. Нужен один раз и не сохраняется.</p>${inp('password', $t('Облачный пароль'), $t('type="password" autocomplete="off" placeholder="Пароль"'))}`, $t('<button class="lgb" data-a="ubgo" data-op="password">Войти</button><div class="lgl"><button data-a="ubgo" data-op="logout">Отменить вход</button></div>'));
  const setup = S.me.owner && !S.me.ub_ready;
  if (!setup && !S.me.ub_ready) return sheet($t('<h2>Скоро откроется</h2><p>Владелец ещё настраивает вход. Пока включите «Серия растёт сама».</p><button class="btn alt" data-a="close">Понятно</button>'));
  if (!setup) { const f = S.flames.find(x => x.streak > 0), n = f?.name || $t('Аня'), qr = !onPhone(); return login($t`<h2>Огонёк у имени друга</h2>${err}<p style="margin-bottom:10px">Так друг будет в вашем списке чатов. Видите только вы.</p>
    <div id="ex"><div class="lgs"><span class="av warm"${f ? ` data-ph="${f.id}" data-who="peer"` : ''}><i>${esc(inits(n))}</i></span><span><b>${named(esc(n), f?.streak || 12)}</b><small>Доброе утро! Как дела?</small></span></div>
    <button class="lgr" style="border:0" role="switch" aria-checked="${PIN}" data-a="pinsw"><span>Закрепить бота</span><span class="sw"></span></button><button class="lgr" data-a="help" data-k="trust"><span>Это безопасно?</span><i aria-hidden="true">›</i></button></div>
    <div id="manual" hidden>${inp('phone', $t('Телефон'), 'type="tel" autocomplete="tel" placeholder="+7 900 000-00-00"')}</div>`,
    $t`<p class="lgk">Seriychik получит доступ к вашему аккаунту. Он меняет имена контактов и смотрит, кто и когда писал в чатах с огоньком.</p><details class="lgd"><summary>Подробнее о доступе и рисках</summary>${RISK}</details>
    <button class="lgb" id="viatg" ${qr ? $t('data-a="ubqr" data-k="go">Войти по QR-коду') : $t('data-a="ubphone">Войти через Telegram')}</button><button class="lgb" id="mgo" hidden data-a="ubgo" data-op="start">Получить код</button>
    <div class="lgl"><button id="other" data-a="ubmanual">Ввести номер</button>${qr ? '' : $t('<button data-a="ubqr">По QR-коду</button>')}${ubAuto ? $t('<button data-a="ubskip">Не интересно</button>') : ''}</div>`); }
  sheet($t`<h2 class="mid big">Открыть вход для всех</h2>${err}<p>Это настраиваете только вы и один раз. Остальные увидят просто кнопку входа.</p><ol><li>Откройте <button class="link" data-a="mytg">my.telegram.org</button> и войдите по номеру.</li><li>API development tools: впишите название Seriychik и создайте приложение.</li><li>Скопируйте сюда api_id и api_hash.</li></ol>${inp('api_id', 'api_id', 'inputmode="numeric"')}${inp('api_hash', 'api_hash', 'autocomplete="off"')}
  <div id="manual" hidden>${inp('phone', $t('Телефон'), 'type="tel" autocomplete="tel" placeholder="+7 900 000-00-00"')}<button class="btn" id="mgo" data-a="ubgo" data-op="start">Получить код</button></div><button class="btn" id="viatg" data-a="ubphone">Войти через Telegram</button><button class="link wide" id="other" data-a="ubmanual">Ввести номер вручную</button>
  <details class="small dim"><summary>Подробнее о доступе и рисках</summary>${RISK}</details>`);
}

/* ---- фирменный огонёк: премиум-эмодзи ---- */
let EM = 'kid', ED = 0;
const eimg = (k, cls = '') => `<img class="${cls}" src="/emoji/${k}.webp" alt="" draggable="false">`;
const TERM = [[0, $t('Навсегда')], [3600, $t('1 час')], [28800, $t('8 часов')], [86400, $t('1 день')], [604800, $t('1 неделя')], [2592000, $t('1 месяц')]];
const myAva = cls => `<span class="av ${cls}"${S.flames[0] ? ` data-ph="${S.flames[0].id}" data-who="me"` : ''}><i>${esc(inits(S.me.name))}</i></span>`;
function emojiPage() {
  const P = S.pack; if (!P) { root.innerHTML = $t('<h1 class="mid">Эмодзи-статус</h1><p class="dim mid">Набор ещё создаётся. Загляните через пару минут.</p>'); return; }
  if (!P.list.some(x => x.k === EM)) EM = P.list[0].k;
  const cell = x => `<button data-a="epick" data-k="${x.k}">${eimg(x.k)}<span class="small">${x.t}</span></button>`, kid = P.list.filter(x => /^kid/.test(x.k)), old = P.list.filter(x => !/^kid/.test(x.k));
  root.innerHTML = $t`<h1 class="mid">Эмодзи-статус</h1><p class="dim mid">Значок рядом с вашим именем в Telegram. Нажмите на любой, чтобы примерить.</p>
    ${kid.length ? $t`<h2>Серийчик</h2><div class="egrid">${kid.map(cell).join('')}</div>` : ''}<h2>Огоньки</h2><div class="egrid">${old.map(cell).join('')}</div>
    <button class="btn alt" data-a="epack">Добавить набор в Telegram</button><p class="dim small mid" style="margin-top:12px">Эти же эмодзи можно вставлять в сообщения.</p>`;
}
/* Примерка: профиль и список чатов, как в Telegram, и срок */
function emojiSheet(k) {
  const x = S.pack.list.find(y => y.k === k); EM = k;
  sheet($t`<div class="tprof">${myAva('tp')}<div class="tn"><b>${esc(S.me.name)}</b>${eimg(k)}</div><span>в сети</span></div>
    <div class="clist one">${chatRow(myAva(''), `<span>${esc(S.me.name)}</span>${eimg(k)}`, $t('Так в списке чатов'))}</div>
    ${isPrem() ? $t`<h3>На какой срок</h3><div class="terms" role="tablist">${TERM.map(([v, t]) => `<button role="tab" data-a="eterm" data-k="${v}" aria-selected="${ED === v}">${t}</button>`).join('')}</div><button class="btn" data-a="eset">Установить «${esc(x.t)}»</button>` : $t`<p class="note mid">Эмодзи-статус Telegram даёт только с Premium. Без него можно поставить обычный 🔥 у имени: Профиль, «Вид огонька».</p><button class="btn" data-a="close">Понятно</button>`}`);
  fillPhotos();
}
/* ---- эмодзи в сообщениях бота, только владелец ---- */
let EA = null;
const eprev = x => { const k = EA.pack && Object.keys(EA.ids).find(k => EA.ids[k] === x.id); return k ? eimg(k, 'e36') : `<span class="e36">${x.g}</span>`; };
async function adminEmoji(fresh) {
  if (!fresh) { root.innerHTML = '<div class="sk"></div>'; try { EA = await call('admin/emoji'); } catch (e) { open = trail.pop() || null; toast(e.message); return render(); } if (open !== 'emoji') return; }
  root.innerHTML = $t`<h1 class="mid">Эмодзи в сообщениях</h1><p class="dim">Нажмите на эмодзи, чтобы заменить его во всех сообщениях бота. Чтобы поставить любой другой премиум-эмодзи, просто пришлите его боту.</p>
    <div class="box">${EA.slots.map(x => `<button class="row" data-a="eslot" data-k="${x.k}">${eprev(x)}<span class="t"><b>${x.t}</b><span class="dim small">${x.id ? (Object.values(EA.ids).includes(x.id) ? $t('Из набора Seriychik') : $t('Ваш премиум-эмодзи')) : $t('Обычный')}</span></span>${ARR}</button>`).join('')}</div>
    <button class="btn" data-a="etest">Прислать примеры в чат</button><button class="btn alt" data-a="ebot">Прислать боту свой эмодзи</button>${EA.pack ? '' : $t('<p class="note" style="margin-top:12px">Фирменный набор ещё создаётся.</p>')}`;
}
function slotSheet(k) {
  const x = EA.slots.find(y => y.k === k);
  sheet($t`<h2 class="mid">${x.t}</h2><div class="egrid">${EA.pack ? Object.keys(EA.ids).map(c => `<button data-a="eput" data-k="${k}" data-v="${c}" aria-pressed="${x.id === EA.ids[c]}">${eimg(c)}</button>`).join('') : ''}</div><button class="btn alt" data-a="eput" data-k="${k}" data-v="plain">Обычный ${x.g}</button>${x.own ? $t`<button class="btn alt" data-a="eput" data-k="${k}" data-v="brand">Как было сначала</button>` : ''}<p class="dim small mid" style="margin-top:12px">Свой премиум-эмодзи пришлите боту в чат, он спросит, куда его поставить.</p>`);
}

const PR = prMake({ root, S: () => S, call, esc, sheet, closeSheet, run, copy, toast, hap, can, isPrem, tg, inp, tile, ARR, isOpen: () => open === 'tell', watch }); PR.acts.prgo = () => go('tell');
const acts = {
  pmore: () => { hap(); go('pmore'); }, pbell: () => { hap(); go('pbell'); }, nextaw: b => { const c = $(`.aw .cell[data-n="${b.dataset.k}"]`); if (c) awardSheet(c); }, tall: () => { hap(); TALL = true; render(); },
  channel: b => { hap(); const u = b.dataset.k || S.channel; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  gatecheck: b => run(b, async () => { try { await call('me?fresh=1'); } catch (e) { throw e.gate ? new Error($t('Подписки пока не видно. Откройте канал и нажмите «Подписаться».')) : e; } hap('ok'); boot(); }),
  must: b => run(b, async () => { const on = b.getAttribute('aria-checked') !== 'true'; if (on && !A.ch?.ready) return channelSheet(); A.ch = await call('admin/channel', { must: on }); hap('ok'); drawMust(); toast(on ? $t('Включено. Без подписки бот не откроется') : $t('Выключено')); }),
  stnote: b => run(b, async () => { A.st = await call('admin/stories', { on: b.getAttribute('aria-checked') !== 'true' }); hap('ok'); drawMust(); toast(A.st.on ? $t('Бот напишет вам, когда кто-то делает сторис') : $t('Выключено')); }),
  mustcheck: b => run(b, async () => { A.ch = await call('admin/channel'); if (!A.ch.ready) throw new Error($t('Бот пока не администратор канала.')); hap('ok'); closeSheet(); drawMust(); toast($t('Канал подключён. Теперь можно включить')); }),
  why: () => { hap(); helpSheet('why'); }, help: b => { hap(); helpSheet(b.dataset.k); },
  sticks: () => { hap(); const u = S.stickers.url; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); }, emoji: () => { hap(); go('glass'); }, epick: b => { hap(); emojiSheet(b.dataset.k); }, eterm: b => { hap(); ED = +b.dataset.k; document.querySelectorAll('#sheet [data-a=eterm]').forEach(x => x.setAttribute('aria-selected', x === b)); },
  epack: () => { hap(); const u = 'https://t.me/addemoji/' + (S.pack.kids && /^kid/.test(EM) ? S.pack.kids : S.pack.name); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  eset: b => run(b, async () => {
    if (!can('8.0') || !tg.setEmojiStatus) throw new Error($t('Обновите Telegram, чтобы ставить значок рядом с именем.'));
    const why = await new Promise(r => { const off = e => { tg.offEvent('emojiStatusFailed', off); r(e?.error || 'UNKNOWN_ERROR'); }; tg.onEvent('emojiStatusFailed', off); tg.setEmojiStatus(S.pack.list.find(x => x.k === EM).id, ED ? { duration: ED } : {}, ok => { if (ok) { tg.offEvent('emojiStatusFailed', off); r(null); } else setTimeout(() => off(), 300); }); });
    if (!why) { hap('ok'); closeSheet(); toast(ED ? $t`Готово. Статус пропадёт через ${TERM.find(t => t[0] === ED)[1].replace('неделя', 'неделю')}` : $t('Готово. Статус стоит рядом с вашим именем')); } else if (why !== 'USER_DECLINED') throw new Error($t('Telegram не поставил значок. Попробуйте ещё раз.'));
  }),
  aemoji: () => { hap(); go('emoji'); }, eslot: b => { hap(); slotSheet(b.dataset.k); },
  eput: b => run(b, async () => { EA = await call('admin/emoji', { k: b.dataset.k, v: b.dataset.v }); hap('ok'); closeSheet(); adminEmoji(true); }),
  etest: b => run(b, async () => { await call('admin/emojitest', {}); hap('ok'); toast($t('Отправлено, посмотрите чат с ботом')); }),
  ebot: () => { const u = 'https://t.me/' + S.bot; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  tgclose: () => { try { tg.close(); } catch {} },
  bandel: b => { if (!b.dataset.yes) { b.dataset.yes = 1; b.classList.add('red'); b.textContent = $t('Нажмите ещё раз, чтобы удалить навсегда'); return; } run(b, async () => { await call('delete', {}); $('#ban .dim').textContent = $t('Ваши данные удалены.'); b.remove(); }); },
  banask: b => { const n = esc(PU.name), l = PU.flames.filter(f => f.status === (b.dataset.on ? 'active' : 'paused')).length;
    sheet(b.dataset.on ? $t`<h2 class="mid big">Закрыть доступ?</h2><p class="mid">${n} увидит экран «Владелец закрыл вам доступ» и получит такое же сообщение.</p><ul class="banl"><li>${l ? $t`Огоньки встанут на паузу: ${l}. Серии не сгорят, друзьям придёт уведомление.` : $t('Огоньков нет, уведомлять некого.')}</li>${PU.ub_on ? $t('<li>Серийчик выйдет из аккаунта Telegram этого человека. После возврата доступа войти нужно будет заново.</li>') : ''}<li>Доступ можно вернуть в любой момент.</li></ul><button class="btn danger" data-a="banyes" data-k="${PU.id}" data-on="1">Закрыть доступ</button><button class="btn alt" data-a="close">Отмена</button>`
      : $t`<h2 class="mid big">Вернуть доступ?</h2><p class="mid">${n} снова сможет открыть приложение.${l ? $t(' Огоньки продолжатся с того же места.') : ''} Сообщение придёт ${l ? $t('и ему, и друзьям') : $t('сразу')}.</p><button class="btn" data-a="banyes" data-k="${PU.id}">Вернуть доступ</button><button class="btn alt" data-a="close">Отмена</button>`); },
  banyes: b => run(b, async () => { const on = !!b.dataset.on; await call('admin/ban', { id: +b.dataset.k, on }); hap('ok'); closeSheet(); toast(on ? $t('Доступ закрыт') : $t('Доступ открыт')); personPage(b.dataset.k); }),
  copyid: b => copy(b.dataset.k, $t('ID скопирован')), copyurl: b => copy(b.dataset.k, $t('Ссылка скопирована')), copycmd: b => copy(b.dataset.k, $t('Команда скопирована')),
  clips: () => { hap(); go('clips'); }, toclips: () => { hap(); GOTO.tiktok(); }, clip: b => { hap(); clipSheet(CLP.list.find(x => x.id === b.dataset.k)); }, clipsee: b => { hap(); try { tg.openLink(b.dataset.k); } catch { window.open(b.dataset.k, '_blank', 'noopener'); } },
  clipok: b => run(b, async () => { const c = clipCalc(); await clipsPage(await call('admin/clips', { op: 'ok', id: b.dataset.k, ...c })); closeSheet(); toast($t('Засчитано, автору написали')); }),
  clippaid: async b => { if (await ask($t('Деньги уже у автора? Бот напишет ему, что выплата отправлена.'))) run(b, async () => { await clipsPage(await call('admin/clips', { op: 'paid', id: b.dataset.k })); closeSheet(); toast($t('Отмечено')); }); },
  clipno: b => run(b, async () => { await clipsPage(await call('admin/clips', { op: 'no', id: b.dataset.k, why: $('#sheet [name=cwhy]').value })); closeSheet(); toast($t('Не засчитано, автору написали')); }),
  cliprules: () => { hap(); sheet($t`<h2 class="mid big">Ставка и приём</h2>${inp('clo', $t('Самая низкая ставка за 10 000 просмотров, ₽'), `inputmode="numeric" maxlength="6" value="${CLP.lo}"`)}${inp('chi', $t('Самая высокая ставка, ₽'), `inputmode="numeric" maxlength="6" value="${CLP.hi}"`)}${inp('ccap', $t('Больше этого за один ролик не платим, ₽. 0 — без предела'), `inputmode="numeric" maxlength="8" value="${CLP.cap}"`)}<button class="row anon" role="switch" aria-checked="${CLP.on}" data-a="toyoff"><span class="t">Принимать ролики</span><span class="sw"></span></button><button class="btn" data-a="cliprsave">Сохранить</button>`); },
  cliprsave: b => run(b, async () => { await clipsPage(await call('admin/clips', { op: 'rules', lo: digits('clo'), hi: digits('chi'), cap: digits('ccap'), on: $('#sheet .anon').getAttribute('aria-checked') === 'true' })); closeSheet(); toast($t('Сохранено')); }),
  sendurl: b => { hap(); const u = 'https://t.me/share/url?url=' + encodeURIComponent(b.dataset.k); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  newslug: async b => { if (await ask($t('Старая ссылка на профиль перестанет работать, в том числе в соцсетях. Сменить?'))) run(b, async () => { S = await call('slug', {}); render(); toast($t('Ссылка изменена')); }); },
  askflame: b => run(b, async () => { await call('ask', { p: b.dataset.k }); hap('ok'); b.textContent = $t('Запрос отправлен'); b.removeAttribute('data-a'); toast($t('Мы сообщим, когда ответят')); }),
  poststory: b => run(b, async () => { if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); /* С Premium на место адреса встаёт кликабельный стикер, поэтому на картинке и в подписи адрес не повторяем */
    const prem = !!tg.initDataUnsafe?.user?.is_premium, c = await card(prem); tg.shareToStory(c.url, { text: $t('Держим огонёк 🔥') + (prem ? '' : ' ' + S.app.split('?')[0]), ...(prem && { widget_link: { url: S.app, name: $t('Открыть Seriychik') } }) }); told('fire'); }),
  sendstory: b => run(b, async () => { if (!can('8.0') || !tg.shareMessage) throw new Error($t('Обновите Telegram, чтобы отправлять карточки. Пока нажмите «Скачать».')); const c = await card(), r = await call('sendcard', { card: c.id }); tg.shareMessage(r.id, ok => ok && toast($t('Отправлено'))); }),
  savestory: b => run(b, async () => { const c = await card(), url = c.url + '?dl=1'; if (can('8.0') && tg.downloadFile) tg.downloadFile({ url, file_name: 'seriychik.jpg' }); else if (tg?.openLink) tg.openLink(url); else window.open(url); }),
  devices: b => run(b, async () => { await call('devices', {}); acts.ebot(); }),
  /* Код замка в шторке. Закрыли — возвращаемся туда же, где читали */
  guard: b => run(b, async () => { const [m, src] = await Promise.all([import('./codeview.js'), fetch('/guard.txt').then(r => { if (!r.ok) throw new Error($t('Не удалось загрузить код. Попробуйте ещё раз.')); return r.text(); })]), y = sheetBox()?.scrollTop || 0; if (!b.isConnected) return; hap(); sheet(m.codeSheet(src, b.dataset.k)); m.wire(sheetBox(), src, hap, copy); shut = () => { helpSheet('trust'); sheetBox().scrollTop = y; }; }),
  /* Независимая проверка: вопрос уже написан, человеку остаётся его отправить */
  gpt: () => { hap(); const u = 'https://chatgpt.com/?q=' + encodeURIComponent($t("Изучи код сервиса Seriychik. Сначала открой эту страницу, на ней серверный код с номерами строк: https://flamiq.brootai.workers.dev/code . Если она не открылась, открой файлы по одному: https://raw.githubusercontent.com/broot-ai/-flamiqBot/main/src/guard.js и https://raw.githubusercontent.com/broot-ai/-flamiqBot/main/src/userbot.js . Репозиторий: https://github.com/broot-ai/-flamiqBot . Проведи независимый аудит безопасности сервиса Seriychik. Главный вопрос: может ли Verifure, владелец сервиса, читать мои личные переписки Telegram? Проверь весь исходный код, все файлы, серверную часть, Cloudflare Workers, Durable Objects, Telegram Userbot, guard.js, API, админку, шифрование, хранение сессий и передачу данных. Установи, может ли владелец получить тексты сообщений, историю диалогов и медиа, может ли он делать это незаметно, есть ли фактическая отправка сообщений на сервер владельца и доказательства их просмотра. Раздели технические возможности и доказанные действия. Приводи конкретные файлы и строки. Не делай неподтверждённых обвинений. В конце дай однозначный вердикт о конфиденциальности моих переписок и перечисли недостающие данные для окончательного заключения.")); tg?.openLink ? tg.openLink(u) : window.open(u, '_blank'); },
  ghguard: () => { hap(); const u = 'https://github.com/broot-ai/-flamiqBot/blob/main/src/guard.js'; tg?.openLink ? tg.openLink(u) : window.open(u); },
  mytg: () => tg?.openLink ? tg.openLink('https://my.telegram.org/apps') : window.open('https://my.telegram.org/apps'),
  gfriend: b => { hap(); GF = b.dataset.k; document.querySelectorAll('.fr button').forEach(x => x.setAttribute('aria-checked', x === b)); giftFace(); },
  gift: b => { hap(); giftSheet(GL.find(x => x.id === b.dataset.k)); }, pay: b => run(b, () => pay(b).finally(() => { if (b.isConnected && b.textContent === 'Отправляем…') closeSheet(); })),
  tree: () => { hap(); go('tree'); }, tab: b => { if (b.dataset.k === 'tree') return acts.tree(); hap(); $('#sheet').hidden = true; tab = b.dataset.k; open = null; trail = []; scrollTo(0, 0); render(); },
  open: b => { hap(); go(b.dataset.id); },
  adsadm: () => { hap(); go('ads'); }, plinks: () => { hap(); go('plinks'); }, plall: () => copy(PLACES.map(([g, l]) => g + '\n' + l.map(([k, t]) => `${t}: ${placeUrl(k)}`).join('\n')).join('\n\n'), $t('Все ссылки скопированы')), tgopenurl: b => { hap(); go('pr:' + b.dataset.k.split('pr_').pop()); }, ad: b => { hap(); adSheet(AD.list.find(a => a.k === b.dataset.k)); },
  adsnew: async b => { if (await ask($t('Старая ссылка перестанет открываться у всех, кому вы её отправили. Сменить?'))) run(b, async () => { adsAdmin(await call('admin/ads', {})); toast($t('Ссылка изменена')); }); },
  adlink: () => { hap(); tgLink('https://t.me/share/url?url=' + encodeURIComponent(AD.link) + '&text=' + encodeURIComponent($t('Держим огонёк в Telegram: пишем друг другу каждый день, и серия растёт 🔥'))); },
  ptab: b => { hap(); AD.tab = b.dataset.k; const x = $('.pch').scrollLeft; postGrid(); $('.pch').scrollLeft = x; }, post: b => { hap(); postSheet(AD.posts.find(p => p.k === b.dataset.k)); }, pbtn: b => tgLink(b.dataset.k),
  psend: b => run(b, async () => { const p = AD.posts.find(x => x.k === b.dataset.k); if (!can('8.0') || !tg.shareMessage) throw new Error($t('Обновите Telegram, чтобы отправлять посты с кнопками. Пока можно скопировать текст.')); const r = await call('adsend', { key: AD.key, post: p.k }); tg.shareMessage(r.id, ok => ok && (hap('ok'), closeSheet(), toast($t('Опубликовано')))); }),
  pcopy: b => { const p = AD.posts.find(x => x.k === b.dataset.k); hap(); copy(p.t.replace(/<[^>]+>/g, '') + '\n\n' + p.b[0][0].url, $t('Текст скопирован')); },
  psave: b => run(b, async () => { const p = AD.posts.find(x => x.k === b.dataset.k), n = p.f.split('/').at(-1), url = `${location.origin}/s/get/${p.f}`; if (can('8.0') && tg.downloadFile) tg.downloadFile({ url, file_name: 'seriychik-' + n }); else if (tg?.openLink) tg.openLink(url); else window.open(url); }),
  adstory: b => run(b, async () => { const a = AD.list.find(x => x.k === b.dataset.k), p = isPrem(); if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); tg.shareToStory(`${location.origin}/${a.f}${a.video ? '.mp4' : (p ? '' : '-l') + '.jpg'}`, { text: p ? a.text : a.text + ' ' + a.link, ...(p && { widget_link: { url: a.link, name: a.btn.replace(/^\S+ /, '') } }) }); told('ad'); }),
  adsend: b => run(b, async () => { const a = AD.list.find(x => x.k === b.dataset.k); if (!can('8.0') || !tg.shareMessage) return tgLink('https://t.me/share/url?url=' + encodeURIComponent(a.link) + '&text=' + encodeURIComponent(a.text)); const r = await call('adsend', { key: AD.key, k: a.k }); tg.shareMessage(r.id, ok => ok && (hap('ok'), toast($t('Отправлено')))); }),
  adsave: b => run(b, async () => { const a = AD.list.find(x => x.k === b.dataset.k), n = a.k + (a.video ? '.mp4' : '-l.jpg'), url = `${location.origin}/s/get/${a.f}${a.video ? '.mp4' : '-l.jpg'}`; if (can('8.0') && tg.downloadFile) tg.downloadFile({ url, file_name: 'seriychik-' + n }); else if (tg?.openLink) tg.openLink(url); else window.open(url); }),
  year: () => { hap(); go('year'); }, totree: b => { hap(); go('t:' + b.dataset.k); }, treepub: b => run(b, async () => { const on = b.getAttribute('aria-checked') !== 'true'; S = await call('settings', { tree_pub: on }); hap('ok'); b.setAttribute('aria-checked', on); toast(on ? $t('Ваша ёлка открыта для всех') : $t('Ёлка скрыта из общего списка')); }),
  ai: () => { hap(); $('#sheet').hidden = true; go('ai'); }, stats: () => { hap(); go('stats'); }, give: () => { hap(); go('give'); }, admyear: () => { hap(); go('admyear'); }, soul: () => { hap(); go('soul'); }, giveto: b => { hap(); go('give:' + b.dataset.k); },
  toyshop: b => { hap(); const x = 'tshop' + (b?.dataset.id ? ':' + b.dataset.id : ''); if (open === x) render(); else go(x); }, toys: () => { hap(); go('toys'); }, toy: b => { hap(); toySheet(TL.find(x => x.id === b.dataset.k)); }, toyoff: b => { hap(); b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); }, toybase: b => { hap(); $('#sheet [name=tprice]').value = b.dataset.k; },
  ktoy: b => { hap(); const g = KL.find(x => x.id === b.dataset.k); sheet($t`<div class="bigaw"><img src="${g.img + g.k}.webp" alt="" style="width:170px"></div><h2 class="mid big">${esc(g.name)}</h2>${inp('tprice', $t('Цена в звёздах, от 1 до 10 000'), `inputmode="numeric" maxlength="5" value="${g.stars}" enterkeyhint="done"`)}<button class="row anon" role="switch" aria-checked="${!g.off}" data-a="toyoff"><span class="t">Продавать</span><span class="sw"></span></button><button class="btn" data-a="ktoysave" data-k="${g.id}">Сохранить</button><p class="dim small mid">Уже купленное остаётся у людей.</p>`); },
  ktoysave: b => run(b, async () => { const r = await call('admin/toys/set', { id: b.dataset.k, price: $('#sheet [name=tprice]').value.trim(), off: $('#sheet [data-a=toyoff]').getAttribute('aria-checked') !== 'true' }); TL = r.list; KL = kidsOf(r); closeSheet(); hap('ok'); toysPage(true); toast($t('Сохранено')); }),
  toysave: b => run(b, async () => { TL = (await call('admin/toys/set', { id: b.dataset.k, price: $('#sheet [name=tprice]').value.trim(), off: $('#sheet [data-a=toyoff]').getAttribute('aria-checked') !== 'true' })).list; closeSheet(); hap('ok'); toysPage(true); toast($t('Сохранено')); }),
  toydel: async b => { if (await ask($t('Убрать подарок из списка? Те, что уже висят на ёлках, останутся.'))) run(b, async () => { TL = (await call('admin/toys/del', { id: b.dataset.k })).list; closeSheet(); toysPage(true); toast($t('Удалено')); }); },
  toyadd: () => { hap(); sheet($t`<h2 class="mid big">Коллекционный подарок</h2><p class="mid dim">В Telegram откройте подарок, нажмите «Поделиться» и скопируйте ссылку.</p>${inp('tlink', $t('Ссылка'), 'placeholder="t.me/nft/SnowGlobe-7" inputmode="url"')}${inp('tprice', $t('Цена в звёздах'), 'inputmode="numeric" maxlength="5" value="100"')}<button class="btn" data-a="toynew">Добавить</button><button class="btn alt" data-a="close">Отмена</button>`); },
  toynew: b => run(b, async () => { TL = (await call('admin/toys/add', { link: $('#sheet [name=tlink]').value, price: $('#sheet [name=tprice]').value.trim() })).list; closeSheet(); hap('ok'); toysPage(true); toast($t('Добавлено')); }),
  /* Пост розыгрыша: тот же, что уходит по кнопке «Позвать» */
  rafpost: b => run(b, async () => { const end = (await call('raffle')).end; sheet($t`<h2 class="mid big">Пост розыгрыша</h2><div class="chatbg rafp"><div class="tgm"><video src="${GIFS.raffle}" autoplay muted loop playsinline></video><p>${fmt(raffleText(raffleDay(end)))}</p></div><span class="tgb">🎁 Участвовать</span></div><button class="btn" data-a="rafsend">Отправить в канал или чат</button>${S.me.owner ? $t('<button class="btn alt" data-a="rafmail">Разослать в боте</button>') : ''}`); }),
  rafsend: b => run(b, async () => { if (!can('8.0') || !tg.shareMessage) throw new Error($t('Обновите Telegram, чтобы отправлять посты с кнопкой.')); const r = await call('raffle', { op: 'card' }); tg.shareMessage(r.id, ok => { if (ok) { hap('ok'); closeSheet(); toast($t('Отправлено')); } }); }),
  rafmail: b => run(b, async () => { if (L.text.trim() && L.gif !== 'raffle' && !await ask($t('Заменить то, что вы написали в рассылке?'))) return; L.d = await call('admin/mail'); const i = ZOV.findIndex(z => z.gif === 'raffle'), z = ZOV[i]; Object.assign(L, { seg: z.s, text: raffleText(raffleDay(L.d.raffle || z.end)), pic: null, gif: z.gif, btns: z.b.map(x => ({ ...x })), tpl: i, id: null }); closeSheet(); go('mail'); }),
  mail: () => { hap(); go('mail'); }, polladm: () => { hap(); go('poll'); }, zseg: b => { hap(); L.seg = b.dataset.k; if (L.d) mailDraw(L.d); else zovDraw(); mailView(); }, zany: () => { hap(); L.any = !L.any; mailDraw(L.d); mailView(); }, zday: b => { hap(); L.days = +b.dataset.k; if (L.d) mailDraw(L.d); mailView(); },
  ztpl: async b => { hap(); const z = ZOV[b.dataset.k]; if (L.text.trim() && L.tpl === null && !await ask($t('Заменить то, что вы написали, на готовое сообщение?'))) return; if (z.gif) { Object.assign(L, { text: z.gif === 'raffle' && L.d?.raffle ? raffleText(raffleDay(L.d.raffle)) : z.t, pic: null, gif: z.gif, btns: z.b.map(x => ({ ...x })), tpl: +b.dataset.k, id: null }); const y = scrollY; mailPage(); return scrollTo(0, y); } run(null, async () => { const r = await fetch(`/msg/${z.p}.jpg`); if (!r.ok) throw new Error($t('Картинка не загрузилась. Попробуйте ещё раз.')); const bl = await r.blob(), pic = await new Promise((y, n) => { const f = new FileReader(); f.onload = () => y(f.result); f.onerror = n; f.readAsDataURL(bl); }); Object.assign(L, { text: z.t, pic, p: z.p, gif: null, btns: z.b.map(x => ({ ...x })), tpl: +b.dataset.k, id: null }); const y = scrollY; mailPage(); scrollTo(0, y); }); },
  lvar: b => { const e = $('#lt'); e.setRangeText(b.dataset.k, e.selectionStart, e.selectionEnd, 'end'); e.focus(); L.text = e.value; touched(); },
  zgo: b => { hap(); L.seg = b.dataset.k; go('mail'); },
  lnopic: () => { L.pic = L.gif = null; touched(); mailPage(); }, ladd: () => { hap(); L.btns.push({ t: '', to: 'app' }); touched(); mailPage(); [...root.querySelectorAll('[data-l=t]')].at(-1)?.focus(); }, ldel: b => { L.btns.splice(+b.dataset.k, 1); touched(); mailPage(); },
  lfmt: b => { const e = $('#lt'), a = e.selectionStart, z = e.selectionEnd, s = e.value.slice(a, z).trim() || $t('текст'), k = b.dataset.k, r = k === '[' ? `[${s}](https://)` : k + s + k; e.setRangeText(r, a, z, 'end'); e.focus(); if (k === '[') e.setSelectionRange(a + r.length - 1, a + r.length - 1); L.text = e.value; touched(); },
  ltest: b => run(b, async () => { const r = await call('admin/mail/test', { text: L.text, pic: L.pic, p: L.p, gif: L.gif, btns: L.btns }); L.id = r.id; mailView(); hap('ok'); toast($t('Отправлено вам. Посмотрите чат с ботом')); }),
  lsend: () => { hap(); sheet($t`<h2 class="mid big">Отправить ${people(segN())}?</h2><p class="mid">Кому: ${SEGS.find(x => x.k === L.seg).t.toLowerCase()}${L.seg === 'away' ? ', ' + days(L.days) : ''}.</p>${L.any && rested() ? $t`<p class="note mid">${segN() - segN(segBase())} из них уже получали сообщение за последние 20 часов.</p>` : ''}<p class="mid">Отменить отправленное не получится.</p><button class="btn" data-a="lgo">Отправить</button><button class="btn alt" data-a="close">Пока нет</button>`); },
  lgo: b => run(b, async () => { const d = await call('admin/mail/send', { id: L.id, seg: segKey() }); Object.assign(L, { text: '', pic: null, gif: null, btns: [], id: null, tpl: null, any: false }); closeSheet(); hap('ok'); scrollTo(0, 0); mailPage(); mailDraw(d); }),
  lstop: b => run(b, async () => { mailDraw(await call('admin/mail/stop', { id: b.dataset.k })); toast($t('Рассылка остановлена')); }),
  admin: () => { hap(); go('admin'); }, person: b => { hap(); go('u:' + b.dataset.k); }, atab: b => { hap(); A.tab = b.dataset.k; A.page = 0; adminList(true); }, asort: b => { hap(); A.sort = b.dataset.k; A.page = 0; adminList(true); }, amore: b => run(b, async () => { A.page++; await adminList(); }),
  /* Без входа в аккаунт открываем чат с готовой фразой: останется нажать «Отправить» */
  write: b => { const f = S.flames.find(x => x.id === b.dataset.id); if (!f?.username) return toast($t('Напишите другу в Telegram, и сообщение засчитается само.')); const u = 'https://t.me/' + f.username + (f.say ? '?text=' + encodeURIComponent(f.say) : ''); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  poke: b => run(b, async () => { hap('medium'); const f = await call('poke', { id: b.dataset.id, say: S.flames.find(x => x.id === b.dataset.id)?.say }); if (f.fresh) { await refresh(); return toast($t('Фраза обновилась. Нажмите ещё раз.')); } if (f.open && f.me) { await call('nudge', { id: b.dataset.id }); hap('ok'); return toast($t('Напоминание отправлено')); } /* от вас не ушло: напомнит бот */ if (f.open) { toast($t('Сообщение не ушло само. Откройте чат и отправьте его.')); return acts.write(b); } hap('ok'); if (!f.lost) F?.set(heat(f)); F?.kick(); toast(f.sent ? $t`Отправлено: ${f.name}` : $t('Вы сегодня уже писали')); await new Promise(r => setTimeout(r, 1300)); await refresh(); }),
  /* Без username профиль открывается только кнопкой в чате с ботом */
  reach: b => run(b, async () => { const id = b.dataset.k, r = await call('admin/reach', { id }); hap('ok'); if (r.username) return acts.tgopen({ dataset: { k: r.username } });
    if (r.sent) return sheet($t`<h2 class="mid big">Кнопка в чате с ботом</h2><p class="mid">У человека нет username, поэтому профиль открывается только оттуда.</p><button class="btn" data-a="tgopen" data-k="${esc(S.bot)}">Перейти в чат</button><button class="btn alt" data-a="close">Закрыть</button>`);
    sheet($t`<h2 class="mid big">Профиль закрыт</h2><p class="mid">Человек запретил ссылки на себя в настройках Telegram. Можно попросить его написать вам: придёт сообщение от бота с кнопкой.</p><button class="btn" data-a="reachask" data-k="${id}">Попросить написать</button><button class="btn alt" data-a="close">Закрыть</button>`); }),
  reachask: b => run(b, async () => { await call('admin/reach', { id: b.dataset.k, op: 'ask' }); closeSheet(); hap('ok'); toast($t('Попросили. Если человек напишет, увидите его профиль.')); }),
  tgopen: b => { const u = 'https://t.me/' + b.dataset.k; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  how: () => { hap(); go('how'); }, links: () => { hap(); go('links'); }, cmds: () => { hap(); go('cmds'); },
  town: () => { hap(); if (open === 'town') render(); else go('town'); }, toplay: () => { hap('medium'); try { if (tg.platform === 'ios' && innerHeight > innerWidth) tg.lockOrientation?.(); } catch {} location.href = '/city/' + location.hash; }, thing: b => { hap(); sheet(thingSheet(b.dataset.k, !b.classList.contains('no'), esc)); },
  tovil: () => { hap('medium'); location.href = '/village/' + location.hash; },
  villink: async () => { hap(); vilLinkSheet(await call('admin/village')); },
  vilnew: async b => { if (b.dataset.k !== 'first' && !await ask($t('Старая ссылка перестанет работать у всех. Дома и монеты сохранятся. Сбросить?'))) return; run(b, async () => { vilLinkSheet(await call('admin/village', { op: 'new' })); S = await call('me'); toast($t('Новая ссылка готова')); }); },
  viloff: async b => { if (await ask($t('В деревню смогут войти только администраторы. Дома сохранятся. Закрыть?'))) run(b, async () => { vilLinkSheet(await call('admin/village', { op: 'off' })); S = await call('me'); toast($t('Вход по ссылке закрыт')); }); },
  vilcall: () => { hap(); const u = 'https://t.me/share/url?url=' + encodeURIComponent(`https://t.me/${S.bot}?startapp=${S.village?.key ? 'dom_' + S.village.key : 'go_village'}`) + '&text=' + encodeURIComponent($t('У Серийчика появилась деревня. Выбирай дом, будем соседями 🏡')); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  citylink: async () => { hap(); cityLinkSheet(await call('admin/city')); },
  citynew: async b => { if (b.dataset.k !== 'first' && !await ask($t('Старая ссылка перестанет работать у всех. Кто вошёл по ней, больше не попадёт в игру без новой ссылки. Прогресс сохранится. Сбросить?'))) return; run(b, async () => { cityLinkSheet(await call('admin/city', { op: 'new' })); S = await call('me'); toast($t('Новая ссылка готова')); }); },
  cityoff: async b => { if (await ask($t('Играть смогут только администраторы. Прогресс игроков сохранится. Закрыть?'))) run(b, async () => { cityLinkSheet(await call('admin/city', { op: 'off' })); S = await call('me'); toast($t('Вход по ссылке закрыт')); }); },
  citycall: () => { hap(); const u = 'https://t.me/share/url?url=' + encodeURIComponent(`https://t.me/${S.bot}?startapp=${S.city?.key ? 'play_' + S.city.key : 'go_city'}`) + '&text=' + encodeURIComponent($t('Пойдём в город Серийчика? Там прятки, гонки и 32 спрятанные вещи 🔥')); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  looks: () => looksSheet(), lang: () => go('lang'),
  setui: b => { const k = b.dataset.k; if (k === LOOK.get()) return; hap('light'); LOOK.set(k); render(); looksSheet(); call('settings', { ui: k }).then(x => { S = x; }).catch(e => toast(e.message)); },
  tz: () => { let z = []; try { z = Intl.supportedValuesOf('timeZone'); } catch {} if (!z.includes(S.me.tz)) z.unshift(S.me.tz); sheet($t`<h2>Часовой пояс</h2><p class="dim">По нему приходят напоминания и заканчивается день у новых огоньков.</p><label class="row sub"><span class="t">Сейчас</span><select data-s="tz">${z.map(x => `<option value="${esc(x)}"${x === S.me.tz ? ' selected' : ''}>${esc(zone(x))}</option>`).join('')}</select></label><button class="btn" data-a="close">Готово</button>`); }, story: b => { hap(); go('s:' + b.dataset.id); }, myprofile: () => { hap(); go('p:' + S.web.split('/').pop()); },
  tpl: b => { hap(); tplId = b.dataset.k; showStory(); }, demo: b => { hap(); demoAuto = false; demoStep(+b.dataset.k); },
  map: b => { hap(); shut = null; go('m:' + b.dataset.id); }, look: b => { const f = S.flames.find(x => x.id === b.dataset.id); if (f) { hap(); lookSheet(f); } },
  lkskin: b => { hap(); LK.skin = b.dataset.k; drawLook(); F?.kick(); }, lkhue: b => { hap(); LK.hue = b.dataset.k; drawLook(); }, lkout: b => { hap(); LK.out = !!b.dataset.k; drawLook(); },
  lksave: b => run(b, async () => { const r = await call('look', { id: LK.f.id, skin: LK.skin, hue: LK.hue, title: $('#sheet [name=ltitle]').value }); shut = null; closeSheet(); hap('ok'); S.flames = S.flames.map(x => x.id === r.id ? { ...x, skin: r.skin, hue: r.hue, title: r.title, wear: r.wear, bg: r.bg } : x); render(); if (!r.same) toast($t`Готово. ${r.name} получит уведомление`); }),
  invite, callone: async b => { hap(); const x = (await CL)?.list.find(y => y.i === +b.dataset.k); if (!x) return; asked.add(x.i); b.textContent = $t('Ещё раз'); b.classList.add('was'); if (!x.user) return invite(b); const u = `https://t.me/${x.user}?text=${encodeURIComponent($t('Давай держать огонёк 🔥 ') + (x.daily ? $t('Мы и так пишем каждый день, пусть он растёт: ') : $t('Пишем друг другу каждый день, и он растёт: ')) + S.link)}`; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  share, copylink: () => copy(S.link, $t('Ссылка скопирована')), close: closeSheet,
  check: b => run(b, async () => { hap('medium'); const f = await call('checkin', { id: b.dataset.id }); hap('ok'); if (!f.lost) F?.set(heat(f)); F?.kick(); toast(f.done ? (f.streak === 1 ? $t('Огонёк снова горит') : $t`День засчитан. Серия: ${days(f.streak)}`) : $t`Вы отметились. Ждём: ${f.name}`); await new Promise(r => setTimeout(r, 1500)); await refresh(); }),
  nudge: b => run(b, async () => { await call('nudge', { id: b.dataset.id }); hap('ok'); toast($t('Напоминание отправлено')); }),
  end: async b => { if (await ask($t`Завершить огонёк? Серия с ${b.dataset.n} пропадёт у обоих.`)) run(b, async () => { S = await call('end', { id: b.dataset.id }); open = null; trail = []; render(); toast($t('Огонёк завершён')); }); },
  set: b => run(b, async () => { hap(); S = await call('settings', { [b.dataset.k]: b.getAttribute('aria-checked') !== 'true' }); render(); if (S.warn) toast(S.warn); }),
  newlink: async b => { if (await ask($t('Старая ссылка перестанет работать. Сменить?'))) run(b, async () => { S = await call('link', {}); render(); toast($t('Ссылка изменена')); }); },
  biz: () => S.biz.on ? sheet($t`<h2>Серия растёт сама</h2><ul class="chk"><li>Написали оба, и день засчитан</li><li>Текст сообщений не сохраняется</li>${S.biz.can_reply ? $t('<li>Команды в чатах работают</li>') : ''}</ul>${S.biz.can_reply ? '' : $t('<p class="note">Чтобы работали команды в чатах, разрешите боту отвечать на сообщения.</p>')}<p class="dim small">Выключить: настройки Telegram, «Автоматизация чатов».</p><button class="btn" data-a="close">Понятно</button><button class="btn alt" data-a="help" data-k="auto">Что видит Seriychik</button><button class="btn alt" data-a="bizcheck">Проверить подключение</button>`)
    : sheet($t`<h2>Серия растёт сама</h2>${S.me.ub_on ? $t('<p>Это уже работает через вход в аккаунт. Подключение бота добавит в чаты ответы с кнопкой.</p>') : ''}${S.biz.available ? '' : $t('<p>Владелец бота ещё не включил этот режим. Подключение заработает после этого.</p>')}<ol><li>Скопируйте имя бота:<br><button class="chip" data-a="copybot">@${esc(S.bot)}, скопировать</button></li><li>Telegram: Настройки, «Автоматизация чатов». Вставьте имя.</li><li>Выберите друзей, с которыми держите огонёк.</li><li>Разрешите отвечать на сообщения и менять имя.</li><li>Вернитесь сюда.</li></ol><button class="btn" data-a="bizcheck">Я подключил, проверить</button><button class="btn alt" data-a="help" data-k="auto">Что видит Seriychik</button>`),
  copybot: () => copy('@' + S.bot, $t('Имя бота скопировано')),
  bizcheck: b => run(b, async () => { S = await call('bizcheck', {}); if (S.biz.on) { hap('ok'); closeSheet(); render(); toast($t('Готово, теперь серия растёт сама')); } else toast($t('Подключения пока нет. Проверьте шаги выше.')); }),
  style: b => { hap(); styleSheet(b.dataset.k === 'first'); },
  pickstyle: b => { hap(); ST[b.dataset.k] = b.dataset.v; drawStyle(); },
  savestyle: b => run(b, async () => { S = await call('settings', { tag_pos: ST.pos, tag_num: ST.num + (ST.gap ? '_' : '') }); hap('ok'); closeSheet(); render(); toast(S.me.ub_on ? $t('Готово. Имена обновятся в течение минуты') : $t('Вид сохранён')); }),
  ubskip: b => run(b, async () => { S = await call('settings', { ub_skip: true }); closeSheet(); toast($t('Больше не предложим. Включить можно в профиле')); }),
  codechat: () => { hap(); const u = 'https://t.me/+42777'; tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
  ub: b => (ubAuto = false) || run(b, async () => ubSheet(await call('ub', { op: 'status' }))),
  ubgo: b => run(b, async () => {
    const o = { op: b.dataset.op, pin: PIN }; document.querySelectorAll('#sheet input').forEach(i => { o[i.name] = i.value.trim(); });
    const t = b.textContent, cf = o.op === 'code' ? CF : null; b.textContent = $t('Подождите…'); cf?.busy(true);
    try { let r; try { r = await call('ub', o); } catch (e) { if (cf && !e.net && cf.bad(e.message)) return hap('err'); cf?.busy(false); throw e; } hap('ok'); if (cf) { cf.good(); await wait(650); } else if (['start', 'password'].includes(o.op)) LG.beat('good'); if (o.op === 'logout') { closeSheet(); toast($t('Вы вышли, сессия удалена')); } else { const nw = r.stage === 'on' && ['code', 'password'].includes(o.op); ubSheet({ ...r, fresh: nw }); if (nw) setTimeout(async () => { try { const x = await call('ub', { op: 'status' }); if (!$('#sheet').hidden && $('#sheet [data-op=sync]') && x.stage === 'on') ubSheet({ ...x, fresh: true }); } catch {} }, 25000); if (o.op === 'sync') toast($t('Готово, имена обновлены')); if (o.op === 'pin') toast($t('Готово, Серийчик закреплён в чатах')); if (o.op === 'add') toast($t('Готово, огонёк подписан')); if (o.op === 'resend') toast($t('Запросили код ещё раз')); } if (['code', 'password', 'logout'].includes(o.op)) { const x = $('#sheet').hidden; S = await call('me'); if (x) render(); } } finally { if (b.isConnected) b.textContent = t; }
  }),
  pastecode: async () => { hap(); const s = await clip(); if (s === null) { $('#sheet [name=code]')?.focus(); return toast($t('Телефон не дал прочитать буфер. Нажмите на код над клавиатурой или введите его вручную')); } if (!putCode(s)) toast($t('В буфере нет кода. Скопируйте сообщение от Telegram')); },
  nocode: b => { hap(); const k = b.dataset; login($t`<h2>Код не пришёл</h2><ul>${k.via === 'app' ? $t('<li><b>Проверьте чат «Telegram»</b> с синей галочкой, архив и другие устройства с этим аккаунтом.') + (k.k ? '' : $t(' SMS для таких входов Telegram не шлёт.')) + '</li>' : ''}<li><b>Проверьте номер:</b> ${esc(k.p)}. Он должен быть от этого же аккаунта.</li><li><b>Код иногда не доходит</b> до сторонних приложений. Тогда поможет QR-код.</li><li><b>Не отправляйте код в чаты:</b> Telegram его сразу отменит.</li></ul>`,
    $t`<button class="lgb" data-a="ub">Код пришёл, ввести</button><div class="lgl"><button data-a="ubgo" data-op="resend">${{ sms: $t('Прислать по SMS'), call: $t('Получить звонком'), missed: $t('Получить звонком') }[k.k] || $t('Прислать ещё раз')}</button><button data-a="ubqr">По QR-коду</button><button data-a="ubgo" data-op="logout">Начать заново</button></div>`); },
  /* На телефоне сам себя не отсканируешь: сначала объясняем, где открыть код */
  ubqr: b => { hap(); if (b.dataset.k === 'go' || !onPhone()) return run(b, () => qrSheet(b)); sheet($t`<h2 class="mid big">Вход по QR-коду</h2><p class="mid dim">Нужен второй экран: компьютер, планшет или другой телефон. На обоих экранах должен быть один и тот же аккаунт: <b>${esc(S.me.name)}</b>.</p><ol class="qsteps"><li>Откройте там бота <b>@${esc(S.bot)}</b>. На компьютере подойдёт и <b>web.telegram.org</b></li><li>Запустите приложение и откройте <b>Профиль → У имён друзей</b></li><li>Нажмите <b>Войти по QR-коду</b></li><li>На этом телефоне: <b>Настройки Telegram → Устройства → Подключить устройство</b>, наведите камеру на код</li></ol><button class="btn" data-a="close">Понятно</button><button class="btn alt" data-a="ubqr" data-k="go">Показать QR-код на этом экране</button><p class="dim small mid" style="margin-top:12px">Нет второго экрана? Включите «Серия растёт сама», для этого вход не нужен.</p><button class="link wide" data-a="biz">Включить «Серия растёт сама»</button>`); },
  pinsw: b => { hap(); PIN = !PIN; b.setAttribute('aria-checked', PIN); },
  ubmanual: () => { $('#manual').hidden = $('#mgo').hidden = false; $('#viatg').hidden = $('#other').hidden = true; if ($('#ex')) $('#ex').hidden = true; $('#manual input').focus(); },
  /* Telegram сам спрашивает разрешение и отдаёт номер, вводить его не нужно */
  ubphone: b => {
    if (!tg?.requestContact || (tg.isVersionAtLeast && !tg.isVersionAtLeast('6.9'))) return acts.ubmanual();
    tg.requestContact((ok, r) => {
      const n = r?.responseUnsafe?.contact?.phone_number;
      if (!ok) return toast($t('Без номера войти не получится'));
      if (!n) return acts.ubmanual();
      $('#sheet [name=phone]').value = '+' + n.replace(/\D/g, ''); b.dataset.op = 'start'; acts.ubgo(b);
    });
  },
  ...LV.acts, ...GR.acts, ...SH.acts, ...PR.acts,
  ublogout: async b => { if (await ask((S.x?.greet ? $t('Запланированное поздравление останется в Telegram. ') : '') + $t('Выключить? Огоньки у имён друзей уберутся, вход в аккаунт удалится.'))) acts.ubgo(b); },
  accept: b => run(b, async () => { const r = await call('accept', { t: b.dataset.t }); hap('ok'); closeSheet(); open = r.id; await refresh(); setTimeout(() => offer().catch(() => {}), 2500); if (!tg.initDataUnsafe?.user?.allows_write_to_pm) try { tg.requestWriteAccess(); } catch {} }),
  del: async b => { if (await ask($t('Удалить аккаунт? Все огоньки и награды пропадут, вернуть их нельзя.'))) run(b, async () => { await call('delete', {}); toast($t('Аккаунт удалён')); setTimeout(() => tg?.close(), 1200); }); },
  retry: () => boot()
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) acts[b.dataset.a]?.(b); });
document.addEventListener('change', e => { const s = e.target.dataset.s; if (s) run(null, async () => { S = await call('settings', { [s]: s === 'tz' ? e.target.value : +e.target.value }); render(); toast($t('Сохранено')); }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !busy) refresh().catch(() => {}); });

/* Предлагаем при запуске, пока человек не вошёл и не нажал «Не интересно» */
async function offer(force) {
  if (S.me.ub_on || !S.me.ub_ready || !$('#sheet').hidden || (!force && (S.me.ub_skip || !S.flames.some(f => f.streak > 0)))) return;
  const u = await call('ub', { op: 'status' }).catch(() => null); if (!u || !$('#sheet').hidden) return; ubAuto = !force || !S.me.ub_skip; ubSheet(u);
}
/* Ёлка, карта и синяя шапка тёмные: значки Telegram над ними белые. Прокрутили шапку — значки снова тёмные */
function topBar() { LOOK.scene(/yolka|mapp/.test(root.className) || /^gf:/.test(root.dataset.v) || (['home', 'me', 'lang'].includes(root.dataset.v) && scrollY < 230)); }
addEventListener('scroll', topBar, { passive: true });
new MutationObserver(topBar).observe(root, { attributes: true, attributeFilter: ['class'] });
/* Язык хранится у нас и на телефоне. После выбора открываем приложение заново: все тексты собираются при запуске */
async function setTongue(l) { await call('lang', { lang: l }); if (setLang(l)) location.reload(); else toast($t('Сохранено')); }
/* Первый вход: на телефоне язык ещё не выбран. Выбирал на другом устройстве — берём оттуда, иначе спрашиваем */
async function tongue() {
  if (LANG_SET) return true; const r = await call('lang'); if (r.lang) { if (!setLang(r.lang) || r.lang === lang()) return true; location.reload(); return false; }
  root.dataset.v = 'lang'; nav.hidden = true; return new Promise(f => langPage(root, { now: LANG_TG, hap, save: async l => { await call('lang', { lang: l }); hap('ok'); if (l === lang() || !setLang(l)) { setLang(l); root.innerHTML = '<div class="sk"></div>'; scrollTo(0, 0); return f(true); } location.reload(); } }));
}
async function boot() {
  root.innerHTML = '<div class="sk"></div>';
  try { tg.ready(); tg.expand(); tg.disableVerticalSwipes?.(); if (['ios', 'android'].includes(tg.platform) && tg.isVersionAtLeast('8.0')) tg.requestFullscreen(); if (tg.isVersionAtLeast('8.0')) tg.unlockOrientation?.(); tg.BackButton.onClick(goBack); } catch {}
  if (!tg?.initData) {
    const h = await fetch('/health').then(r => r.json()).catch(() => ({}));
    root.innerHTML = $t`<div class="empty"><div class="stage"></div><h1>Огонёк на двоих</h1><p class="dim">Отмечайтесь оба каждый день, и серия растёт. Работает внутри Telegram.</p>${h.bot ? $t`<a class="btn" style="text-decoration:none" href="https://t.me/${esc(h.bot)}">Открыть в Telegram</a>` : $t('<p>Бот ещё настраивается.</p>')}</div>`;
    return light(null);
  }
  try {
    if (!await tongue()) return;
    S = await call('me'); if (S.me.lang && S.me.lang !== lang() && setLang(S.me.lang)) return location.reload(); if (S.me.ui !== LOOK.get()) LOOK.set(S.me.ui);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (!S.me.tz_set && tz) S = await call('settings', { tz });
    const sp = tg.initDataUnsafe?.start_param || ''; if (/^rt_/.test(sp)) { tab = 'me'; open = 'tree'; trail = [null]; } render();
    const gc = /^gift_[A-Za-z0-9]{20}$/.test(sp) ? sp.slice(5) : /^[A-Za-z0-9]{20}$/.test(q.get('gift') || '') ? q.get('gift') : ''; if (gc) return go('gf:' + gc);
    if (S.gift && !sp && !q.get('go') && !q.get('tab')) return go('gf:' + S.gift);
    if (sp === 'how') go('how'); else if (/^ry_/.test(sp) && S.year) go('year'); else if (/^st_[A-Za-z0-9]{20}$/.test(sp)) go('st:' + sp.slice(3)); else if (/^pr_[A-Za-z0-9]{20}$/.test(sp)) go('pr:' + sp.slice(3)); else if (/^p_[A-Za-z0-9]{10}$/.test(sp)) go('p:' + sp.slice(2)); else if (/^t_[A-Za-z0-9]{10}$/.test(sp)) go('t:' + sp.slice(2));
    const inv = sp.match(/^i_(\w{16})$/), place = q.get('go') || (/^play_/.test(sp) ? 'city' : /^dom_/.test(sp) ? 'village' : q.get('ub') || sp === 'ub' ? 'ub' : sp === 'trust' ? sp : sp.match(/^(?:go_|(?:r_)?[A-Za-z0-9]{3,20}-)([a-z]+)$/)?.[1] || '');
    if (inv) { const o = await call('invite?t=' + inv[1]); sheet($t`<img class="gpic" src="/map/g-half.webp" alt=""><h2 class="mid big">${esc(o.name)} держит половину огонька</h2><p class="mid">Вторая половина ваша. Зажгите её и пишите друг другу каждый день.</p>${o.fresh ? $t('<p class="note mid">🎁 Вы здесь впервые, поэтому оба получите рожки для Серийчика.</p>') : ''}<button class="btn" data-a="accept" data-t="${inv[1]}">Зажечь вторую половину</button><button class="btn alt" data-a="close">Отказаться</button>`); }
    else if (Object.hasOwn(GOTO, place)) await GOTO[place]();
    else if (!open) setTimeout(() => offer().catch(() => {}), 900);
  } catch (e) { if (barred) return; if (e.gate) return; if (S) return toast(e.message); root.innerHTML = $t`<div class="empty"><h1>Не получилось открыть</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="retry">Попробовать ещё раз</button></div>`; }
}
boot();
