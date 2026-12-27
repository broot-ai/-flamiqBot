import { L as $t, form, locale, page } from './lang.js';
/* Страница розыгрыша Telegram Premium. Всё важное считает сервер, здесь только показ */
const tg = window.Telegram?.WebApp, $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
page('title', 'h1', '#lead', '#main'); $('#star').setAttribute('aria-label', $t('Звезда Telegram Premium'));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let S, busy = false, watch = 0;
try { tg.ready(); tg.expand(); tg.disableVerticalSwipes?.(); if (['ios', 'android'].includes(tg.platform) && tg.isVersionAtLeast('8.0')) tg.requestFullscreen(); tg.setHeaderColor('#8a76f7'); tg.setBackgroundColor('#efeef4'); tg.setBottomBarColor?.('#efeef4'); } catch {}
const hap = k => { try { k ? tg.HapticFeedback.notificationOccurred(k) : tg.HapticFeedback.impactOccurred('light'); } catch {} };
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 3200); };
async function call(body) {
  const r = await fetch('/api/raffle', { method: body ? 'POST' : 'GET', headers: { 'x-init-data': tg?.initData || '' }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || $t('Нет связи. Попробуйте ещё раз.')); return j;
}
const plural = (n, a, b, c) => form(n, a, b, c);
const when = t => new Date(t).toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const left = () => { const m = Math.max(0, Math.ceil((S.end - Date.now()) / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24; return d ? $t`${d} д ${h} ч` : h ? $t`${h} ч ${m % 60} мин` : $t`${m} мин`; };
const I = { bolt: '<svg viewBox="0 0 20 26"><path d="M12.300.900 1.700 14.300c-.500.700 0 1.600.800 1.600h5.200L6 24.200c-.200 1.100 1.100 1.700 1.800.800L18.300 11.700c.500-.700 0-1.600-.800-1.600h-5.200L14.100 1.700c.200-1.100-1.100-1.700-1.800-.800z"/></svg>', chan: '<svg viewBox="0 0 24 24"><path d="M3 10v4a2 2 0 0 0 2 2h1l1.300 4.300a1 1 0 0 0 1 .700h1.200a1 1 0 0 0 1-1.300L9.600 16H11l7.500 3.800A1 1 0 0 0 20 19V5a1 1 0 0 0-1.500-.900L11 8H5a2 2 0 0 0-2 2z"/></svg>', gift: '<svg viewBox="0 0 24 24"><path d="M12 7s-1-4.500-4-4.500A2.300 2.300 0 0 0 7.500 7H4a1.500 1.500 0 0 0-1.500 1.500V11h8.600V7h1.800v4h8.600V8.500A1.500 1.500 0 0 0 20 7h-3.500A2.300 2.300 0 0 0 16 2.500C13 2.500 12 7 12 7zM4 12.800V19a2 2 0 0 0 2 2h5.100v-8.200zm8.900 0V21H18a2 2 0 0 0 2-2v-6.200z"/></svg>', share: '<svg viewBox="0 0 24 24"><path d="M14 4.300v3.900C7 9 3.800 13.700 3 19.300c-.100.700.700 1 1.100.500C6.600 16.700 9.600 15.500 14 15.500v4c0 .900 1 1.300 1.700.700l6.300-7.500c.400-.400.400-1.100 0-1.500l-6.300-7.600c-.700-.600-1.700-.200-1.700.700z"/></svg>', ok: '<svg viewBox="0 0 24 24"><path d="m5 12.500 4.700 4.700L19.500 7"/></svg>' };
const DONE = $t`<span class="done" role="img" aria-label="Готово">${I.ok}</span>`;

function draw() {
  const s = S, c = s.joined || !s.over ? s.chances : 0, best = 1 + s.vote * 4, w = Math.min(92, Math.max(24, c / best * 92));
  $('#lead').innerHTML = s.done ? $t('Победители выбраны. Спасибо всем, кто участвовал!') : s.over ? $t('Приём участников закрыт. Выбираем победителей…') : $t`Дарим <b>${s.prizes} подписки</b> Telegram Premium <b>на ${s.months} месяца</b>`;
  $('#meter').style.cssText = `--w:${w}%`; $('#meter').hidden = s.over || s.org; $('#tiles').style.marginTop = s.over || s.org ? '12px' : '';
  $('#meter').innerHTML = $t`<div class="bar"><i></i><span class="l">${s.joined ? $t('Ваши шансы') : $t('Будет шансов')}</span><span class="r">+${s.vote} за голос</span><div class="pop" aria-label="Шансов: ${c}">${I.bolt}${c}</div></div>`;
  if (w < 46) $('.bar .l').textContent = $t('Шансы');
  $('#tiles').innerHTML = $t`<button data-a="chan">${I.chan}канал</button><button data-a="boost">${I.bolt}голос</button><button data-a="share">${I.share}позвать</button>`;
  const step = (icon, t, d, ok, a, btn) => `<button class="row" data-a="${a}"><span class="p">${icon}</span><div><strong>${t}</strong><small>${d}</small></div>${ok ? DONE : `<span class="pill">${btn}</span>`}</button>`;
  $('#main').innerHTML = $t`${s.winners.length ? $t`<h2>Победители</h2><div class="card">${s.winners.map(x => $t`<div class="row"><span class="p">${x.place}</span><div><strong>${esc(x.name)}${x.me ? $t(' — это вы! 🎉') : ''}</strong><small>Premium на ${s.months} месяца</small></div></div>`).join('')}</div>` : s.done ? $t('<p class="wait">Участников, выполнивших условия, не оказалось.</p>') : ''}
  <div class="boxes">${Array.from({ length: s.prizes }, (_, i) => $t`<button data-a="box" data-i="${i}" aria-label="Приз ${i + 1}: Premium на ${s.months} месяца"><div class="an"></div><b>${s.months} месяца</b><span>Premium</span></button>`).join('')}</div>
  ${s.over ? '' : $t`<h2>Как участвовать</h2><div class="card">${step('<img src="/ava-chan.webp" alt="">', esc(s.title), $t('Подписка обязательна'), s.sub === true, 'chan', $t('Подписаться'))}${step('<img class="fl" src="/map/g-half.webp" alt="">', $t('Огонёк с другом'), s.flame === 2 ? $t('Огонёк горит, условие выполнено') : s.flame ? $t('Не горит. Напишите оба сегодня') : $t('Нужен хотя бы один'), s.flame === 2, 'flame', s.flame ? $t('Открыть') : $t('Зажечь'))}${step(I.bolt, $t('Голос за канал'), s.boosts ? $t`Ваших голосов: ${s.boosts}. Это +${s.boosts * s.vote} ${plural(s.boosts * s.vote, $t('шанс'), $t('шанса'), $t('шансов'))}` : $t`По желанию, даёт +${s.vote} шанса`, s.boosts > 0, 'boost', $t('Отдать'))}</div><p class="note">Голоса есть только у тех, у кого уже есть Telegram Premium. Без голоса участвовать тоже можно.</p>`}
  <h2>Общий обзор</h2><div class="card stat"><div><b>${s.people}</b><span>${plural(s.people, $t('Участник'), $t('Участника'), $t('Участников'))}</span></div><div><b>${s.prizes}</b><span>Приза</span></div>${s.done ? '' : `<div><b id="left">${s.over ? $t('Сейчас') : left()}</b><span>${s.over ? $t('Выбираем') : $t('До итогов')}</span></div>`}${s.done && !s.org ? '' : `<div><b>${s.org ? s.tickets : s.joined ? s.chances : '0'}</b><span>${s.org ? $t('Всего шансов') : $t('Ваши шансы')}</span></div>`}</div>
  <h2>Условия</h2><ul class="card rules"><li>Итоги: <b>${when(s.end)}</b> по вашему времени.</li><li>Нужны подписка на канал и хотя бы один горящий огонёк. Огонёк горит, когда вы с другом оба пишете каждый день.</li><li>Участие даёт 1 шанс, каждый голос за канал ещё ${s.vote}.</li><li>Перед выбором бот проверит всё ещё раз. Кто отписался или чей огонёк погас, тот не участвует.</li><li>Победителей выбирает случай, их имена появятся на этой странице. Организаторы не участвуют.</li><li>Победителям напишет бот @SeriychikApp. Денег и кодов он не попросит.</li></ul><p class="note">Розыгрыш проводит канал «${esc(s.title)}». Telegram его не проводит и за него не отвечает.</p>${owner()}
  <button class="home" data-a="home">Открыть Серийчик</button>`;
  dock(); boxes();
}
const local = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
function owner() {
  const a = S.admin; if (!a) return '';
  return $t`<h2>Видят только организаторы</h2>${a.votes ? '' : S.over ? '' : $t('<p class="note">Telegram не отдал боту голоса. Проверьте, что бот — администратор канала.</p>')}${a.owner && !S.over ? $t`<div class="card own"><label for="end">Когда подвести итоги</label><input id="end" type="datetime-local" value="${local(S.end)}"><button class="b2" data-a="end">Сохранить время</button><button class="b2 red" data-a="now">Выбрать победителей сейчас</button></div>` : ''}
  <h2>${a.list.length < 200 ? $t`Участники: ${a.list.length}` : $t('Последние 200 участников')}</h2><div class="card">${a.list.map(x => $t`<button class="row" data-a="user" data-u="${esc(x.username || '')}"><span class="p">${x.place || esc([...(x.name || '?')][0])}</span><div><strong>${esc(x.name || $t('Без имени'))}</strong><small>${x.username ? '@' + esc(x.username) + ', ' : ''}голосов: ${x.boosts}</small></div></button>`).join('') || $t('<p class="wait">Пока никого</p>')}</div>`;
}
function dock() {
  const d = $('#dock'), b = S.over ? null : S.org ? ['share', $t('Позвать участников')] : S.joined ? S.sub === false ? ['chan', $t('Вернуть подписку на канал')] : S.flame < 2 ? ['flame', $t('Зажечь огонёк снова')] : S.boosts ? ['share', $t('Вы участвуете. Позвать друзей'), 'ok'] : ['boost', $t`Вы участвуете. Добавить +${S.vote} шанса`, 'ok'] : S.sub === false ? ['chan', $t('Подписаться на канал')] : S.flame < 2 ? ['flame', S.flame ? $t('Открыть мой огонёк') : $t('Зажечь огонёк с другом')] : ['join', $t('Участвовать')];
  d.hidden = !b; if (b) d.innerHTML = `<button data-a="${b[0]}"${b[2] ? ` class="${b[2]}"` : ''}>${b[1]}</button>`;
}

/* ---- анимации ---- */
let boxData, anims = [], star;
const json = u => fetch(u).then(r => r.json());
async function boxes() {
  if (!window.lottie) return; anims.forEach(a => a.destroy()); anims = []; const l = [...document.querySelectorAll('.boxes .an')]; boxData ||= json('/prem/box.json'); const d = await boxData.catch(() => null); if (!d) return;
  anims = l.filter(e => e.isConnected && !e.firstChild).map((e, i) => { const a = window.lottie.loadAnimation({ container: e, renderer: 'svg', loop: false, autoplay: false, animationData: structuredClone(d) }); if (calm || boxes.was) a.goToAndStop(a.totalFrames - 1, true); else setTimeout(() => a.play(), 250 + i * 260); return a; }); boxes.was = true;
}
async function shine() {
  const d = await json('/prem/star.json'); star = window.lottie.loadAnimation({ container: $('#star'), renderer: 'svg', loop: !calm, autoplay: !calm, animationData: d }); if (calm) star.goToAndStop(0, true);
  $('#star').onclick = () => { hap(); star.goToAndPlay(0, true); burst(); };
}
/* Искры за звездой, как на экране голосов */
const cv = $('#sky'), g = cv.getContext('2d'); let W = 0, H = 0, P = [];
const spark = far => { const a = Math.random() * 6.283, v = .25 + Math.random() * .75; return { x: Math.cos(a), y: Math.sin(a) * .8, d: far ? Math.random() : 0, v: v * .0016, s: 2 + Math.random() * 4, f: Math.random() * 6 }; };
function size() { const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); }
const burst = () => { for (let i = 0; i < 26; i++) P.push({ ...spark(), v: .006 + Math.random() * .010, once: true }); };
function sky(t) {
  if (!document.hidden) { if (Math.abs(cv.getBoundingClientRect().height - H) > 1) size(); g.clearRect(0, 0, W, H); const b = $('#star').getBoundingClientRect(), h = cv.getBoundingClientRect(), cx = b.left - h.left + b.width / 2, cy = b.top - h.top + b.height / 2, R = Math.max(W, 380) * .72; g.fillStyle = '#fff';
    P = P.filter(p => { p.d += p.v * 1.6; if (p.d > 1) { if (p.once) return false; Object.assign(p, spark()); } const q = .16 + p.d * .84, x = cx + p.x * R * q, y = cy + p.y * R * q, s = p.s * (.5 + p.d * .7); g.globalAlpha = (y > cy + b.height * .52 ? .18 : 1) * Math.sin(p.d * 3.14) * (.55 + .35 * Math.sin(t / 260 + p.f)); g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); return true; }); }
  if (!calm) requestAnimationFrame(sky);
}
P = Array.from({ length: 46 }, () => spark(true)); size(); requestAnimationFrame(sky);

/* ---- действия ---- */
const open = u => { try { tg.openTelegramLink(u); } catch { window.open(u, '_blank'); } };
async function refresh(quiet) { if (busy) return; try { const was = S, n = await call(); if (JSON.stringify(n) === JSON.stringify(was)) return; S = n; if (document.activeElement?.id === 'end') return; draw(); if (was && !was.sub && n.sub) { hap('success'); toast(n.flame === 2 ? $t('Подписка есть. Осталось нажать «Участвовать»') : $t('Подписка есть. Теперь нужен огонёк с другом')); } else if (was && n.boosts > was.boosts) { hap('success'); burst(); toast($t('Голос засчитан, шансов больше')); } } catch (e) { if (!quiet) throw e; } }
/* После похода в канал проверяем подписку сами, минуту */
const look = () => { watch = Date.now() + 6e4; };
setInterval(() => { if (!S) return; const e = $('#left'); if (e && !S.over) e.textContent = left(); if (!document.hidden && (Date.now() < watch || S.over && !S.done && Math.floor(Date.now() / 4000) % 3 === 0 || !S.over && Date.now() >= S.end)) refresh(true); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) refresh(true); }); try { tg.onEvent('activated', () => S && refresh(true)); } catch {}
const ask = t => new Promise(r => { try { tg.showConfirm(t, r); } catch { r(confirm(t)); } });
const send = async (b, body, ok) => { if (busy) return; busy = true; b.disabled = true; try { S = await call(body); draw(); hap('success'); burst(); toast(ok); } catch (e) { hap('error'); toast(e.message); b.disabled = false; } finally { busy = false; } if (S && !S.joined && body.op === 'join') refresh(true); };
const acts = {
  chan: () => { hap(); look(); open(S.chan); }, boost: () => { hap(); look(); open(S.boost); }, share: async b => {
    hap(); if (!tg?.shareMessage || !tg.isVersionAtLeast('8.0')) return open(S.share); if (busy) return; busy = true; b.disabled = true;
    try { const r = await call({ op: 'card' }); tg.shareMessage(r.id, ok => { if (ok) { hap('success'); toast($t('Отправлено')); } }); } catch { open(S.share); } finally { busy = false; b.disabled = false; }
  }, flame: () => { hap(); location.href = '/?home=1' + location.hash; }, home: () => { location.href = '/?home=1' + location.hash; },
  box: b => { hap(); const a = anims[+b.dataset.i]; a?.goToAndPlay(0, true); }, join: b => send(b, { op: 'join' }, $t('Вы участвуете! Удачи')), user: b => b.dataset.u && open('https://t.me/' + b.dataset.u),
  end: b => { const t = new Date($('#end').value).getTime(); $('#end').blur(); return send(b, { op: 'end', end: t }, $t('Время сохранено')); },
  now: async b => { if (await ask($t`Выбрать ${S.prizes} победителей сейчас? Участников: ${S.people}. Отменить будет нельзя.`)) send(b, { op: 'now' }, $t('Победители появятся через минуту-две')); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && S) acts[b.dataset.a]?.(b); });
window.addEventListener('load', () => { shine().catch(() => {}); if (S) boxes(); });
const start = () => refresh().catch(e => { $('#main').innerHTML = `<p class="wait">${esc(tg?.initData ? e.message : $t('Откройте страницу из Telegram.'))}</p>`; const d = $('#dock'); d.hidden = false; d.innerHTML = $t('<button id="again">Попробовать снова</button>'); $('#again').onclick = tg?.initData ? start : () => { location.href = 'https://t.me/SeriychikApp?startapp=premium'; }; if (!tg?.initData) $('#again').textContent = $t('Открыть в Telegram'); });
start();
