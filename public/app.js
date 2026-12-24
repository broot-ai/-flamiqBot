import { flame, icon, NAMES } from './fire.js';
const tg = window.Telegram?.WebApp, $ = s => document.querySelector(s), root = $('#app'), nav = $('#nav');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const days = (n, only) => { const a = n % 10, b = n % 100, w = a === 1 && b !== 11 ? 'день' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'дня' : 'дней'; return only ? w : n + ' ' + w; };
const left = m => (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + m % 60 + ' мин';
const hap = (t = 'light') => { try { t === 'ok' ? tg.HapticFeedback.notificationOccurred('success') : t === 'err' ? tg.HapticFeedback.notificationOccurred('error') : tg.HapticFeedback.impactOccurred(t); } catch {} };
const q = new URLSearchParams(location.search);
let S, tab = q.get('tab') || 'home', open = q.get('f'), F, busy = false, tt;

async function call(path, body) {
  let r; try { r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); } catch { throw new Error('Нет связи. Проверьте интернет и попробуйте ещё раз.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Сбой на сервере. Попробуйте ещё раз.'); return j;
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3200); }
/* Любое действие: блокируем кнопку, показываем ошибку, если не вышло */
async function run(btn, fn) {
  if (busy) return; busy = true; if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { hap('err'); toast(e.message); } finally { busy = false; if (btn?.isConnected) btn.disabled = false; }
}
const ask = t => new Promise(r => { try { tg.showConfirm(t, r); } catch { r(confirm(t)); } });
const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch { toast('Не удалось скопировать. Выделите текст вручную.'); } };
const share = () => { hap(); tg?.openTelegramLink ? tg.openTelegramLink(S.share) : window.open(S.share); };
function sheet(html) { const s = $('#sheet'); s.innerHTML = '<div role="dialog" aria-modal="true">' + html + '</div>'; s.hidden = false; back(); }
const closeSheet = () => { $('#sheet').hidden = true; back(); };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
function back() { try { open || !$('#sheet').hidden ? tg.BackButton.show() : tg.BackButton.hide(); } catch {} }
const goBack = () => { if (!$('#sheet').hidden) return closeSheet(); open = null; render(); };

const status = f => f.me && f.peer ? 'День засчитан' : f.me ? `Ждём: ${f.name}` : f.peer ? `${f.name} уже здесь, очередь за вами` : 'Сегодня ещё никто не отметился';
const hero = f => `<div class="stage"></div>
  <div class="who small"><div><b>Вы</b><span class="dim">${f.me ? 'отметились' : 'ещё нет'}</span></div><div><b>${esc(f.name)}</b><span class="dim">${f.peer ? 'на месте' : 'ещё нет'}</span></div></div>
  <div class="count"><b>${f.streak}</b>${days(f.streak, 1)} подряд<div class="dim small">${esc(status(f))}${f.me && f.peer ? '' : `<br>До конца дня ${left(f.left)}`}</div></div>
  ${!f.me ? `<button class="btn" data-a="check" data-id="${f.id}">Отметиться</button>` : !f.peer ? `<button class="btn" data-a="nudge" data-id="${f.id}">Напомнить другу</button>` : ''}`;
function light(f) { const c = $('.stage'); if (c) F = flame(c, f ? f.me : 1, f ? f.peer : 0); }

function home() {
  if (!S.flames.length) {
    root.innerHTML = `<div class="empty"><div class="stage"></div><h1>Чтобы зажечь огонёк, нужны двое</h1><p class="dim">Позовите человека, с которым общаетесь каждый день. Когда он согласится, пламя разгорится в полную силу.</p><button class="btn" data-a="share">Позвать друга</button><button class="btn alt" data-a="copylink">Скопировать ссылку</button></div>`;
    return light(null);
  }
  const [f, ...rest] = S.flames;
  root.innerHTML = hero(f) + `<button class="btn alt" data-a="open" data-id="${f.id}">Календарь серии</button>` +
    (rest.length ? '<h2>Остальные огоньки</h2>' + rest.map(x => `<button class="row" data-a="open" data-id="${x.id}">${icon()}<span class="t"><b>${esc(x.name)}</b><span class="dim small">${esc(status(x))}</span></span><span class="n">${x.streak}</span></button>`).join('') : '') +
    `<h2>Ещё один огонёк</h2><button class="btn alt" data-a="share">Позвать друга</button>`;
  light(f);
}
function calendar(f) {
  const out = [], end = f.today, start = end - 27 - ((new Date((end) * 864e5).getUTCDay() + 6) % 7);
  for (let d = start; d <= end; d++) {
    const c = f.cal[d] || {}, dt = new Date(d * 864e5).getUTCDate();
    const born = Math.floor(f.created / 864e5) - 1, cls = [c.day ? 'done' : c.frozen ? 'ice' : (c.me ? 'l ' : '') + (c.peer ? 'r' : ''), d < born ? 'out' : '', d === end ? 'now' : ''].join(' ');
    out.push(`<i class="${cls}" aria-label="${dt}: ${c.day ? 'засчитан' : c.frozen ? 'заморозка' : c.me || c.peer ? 'отметился один' : 'пусто'}"><span style="position:relative;z-index:1">${c.frozen ? '❄︎' : dt}</span></i>`);
  }
  return `<div class="cal">${out.join('')}</div>`;
}
async function flamePage() {
  root.innerHTML = '<div class="sk"></div>';
  let f; try { f = await call('flame?id=' + encodeURIComponent(open)); } catch (e) { open = null; toast(e.message); return render(); }
  if (open !== f.id) return;
  root.innerHTML = hero(f) + `<h2>Последние недели</h2>${calendar(f)}<p class="dim small" style="margin-top:12px">Целая клетка: были оба. Половина: только один. Снежинка: день спасла заморозка.</p>
    <div class="box"><div class="row"><span class="t">Лучшая серия</span><span class="n">${f.best}</span></div><div class="row"><span class="t">Заморозки<span class="dim small" style="display:block">Спасают пропущенный день. Новая за каждые 7 дней</span></span><span class="n">${f.freezes}</span></div><div class="row"><span class="t">День заканчивается в полночь</span><span class="dim small">${esc(f.tz.split('/').pop().replace(/_/g, ' '))}</span></div></div>
    <button class="link red" data-a="end" data-id="${f.id}" data-n="${esc(f.name)}">Завершить огонёк</button>`;
  light(f);
}
function awards() {
  const have = new Map(S.awards.map(a => [a.n, a.ts]));
  root.innerHTML = `<h1>Чем дольше горит, тем горячее цвет</h1><div class="aw">` + [3, 7, 14, 30, 50, 100, 200, 365].map(n => `<div class="${have.has(n) ? '' : 'no'}">${icon('big', n)}<b>${NAMES[n]}</b><span class="dim small">${have.has(n) ? 'Получено ' + new Date(have.get(n)).toLocaleDateString('ru', { day: 'numeric', month: 'long' }) : days(n) + ' подряд'}</span></div>`).join('') + '</div>';
}
const sw = (k, on, t, sub = '') => `<button class="row" role="switch" aria-checked="${!!on}" data-a="set" data-k="${k}"><span class="t">${t}${sub && `<span class="dim small" style="display:block">${sub}</span>`}</span><span class="sw"></span></button>`;
function profile() {
  const m = S.me, b = S.biz; let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch {} if (!zones.includes(m.tz)) zones.unshift(m.tz);
  root.innerHTML = `<h1>${esc(m.name)}</h1>
  <h2>Business Mode</h2><div class="box">
    <button class="row" data-a="biz"><span class="t"><b>${b.on ? 'Аккаунт подключён' : 'Подключить аккаунт'}</b><span class="dim small">${b.on ? (b.seen ? 'Последнее засчитанное сообщение: ' + new Date(b.seen).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Ждём первое сообщение') : 'Серия будет расти от обычной переписки'}</span></span></button>
    ${sw('show_name', m.show_name, 'Огонёк рядом с моим именем', m.name_tag ? 'Сейчас: ' + esc(m.name_tag) : 'Число вашей самой долгой серии. Видно всем')}</div>
  <h2>Userbot</h2><div class="box"><button class="row" data-a="ub"><span class="t"><b>Огонёк у имён друзей</b><span class="dim small">${m.ub_server ? (m.ub_on ? 'Работает на сервере' : 'Войдите в свой аккаунт. Работает на сервере, компьютер не нужен') : m.ub ? (m.ub_seen ? 'Работал ' + new Date(m.ub_seen).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Ключ создан, программа ещё не запускалась') : 'Вход в аккаунт на вашем компьютере'}</span></span></button></div>
  <h2>Уведомления</h2><div class="box">${sw('remind', m.remind, 'Напоминать, если я не отметился')}
    ${m.remind ? `<label class="row"><span class="t">Время напоминания</span><select data-s="remind_hour">${Array.from({ length: 24 }, (_, i) => `<option value="${i}"${i === m.remind_hour ? ' selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></label>` : ''}
    ${sw('notify', m.notify, 'Сообщать, когда друг отметился')}
    <label class="row"><span class="t">Часовой пояс<span class="dim small" style="display:block">Для новых огоньков и напоминаний</span></span><select data-s="tz">${zones.map(z => `<option${z === m.tz ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select></label></div>
  <h2>Моя ссылка</h2><div class="box pad"><code class="key">${esc(S.link)}</code><button class="btn alt" data-a="copylink">Скопировать ссылку</button><button class="link" data-a="newlink">Сменить ссылку</button></div>
  <button class="link red" data-a="del">Удалить аккаунт</button>`;
}
function render() {
  back(); nav.hidden = !!open;
  nav.innerHTML = [['home', 'Огоньки'], ['awards', 'Награды'], ['me', 'Профиль']].map(([k, t]) => `<button data-a="tab" data-k="${k}"${k === tab ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  if (open) return flamePage(); ({ home, awards, me: profile }[tab] || home)();
}
const refresh = async () => { S = await call('me'); if ($('#sheet').hidden) render(); };

const inp = (n, label, attr) => `<label class="fld"><span>${label}</span><input name="${n}" ${attr} autocapitalize="off" autocorrect="off" spellcheck="false"></label>`;
function ubSheet(u) {
  const err = u.error ? `<p class="red">${esc(u.error)}</p>` : '';
  if (u.stage === 'on') return sheet(`<h2>Userbot работает</h2>${err}<p>Аккаунт ${esc(u.phone)}. ${u.seen ? 'Последняя проверка: ' + new Date(u.seen).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : ''}</p><p>Огоньков у имён друзей: ${u.tagged}.</p>${u.skipped.length ? `<p class="dim small">Добавьте в контакты Telegram, чтобы увидеть огонёк: ${u.skipped.map(esc).join(', ')}.</p>` : ''}<p class="dim small">Переписка с друзьями засчитывается сама. Команды в чате: <code>.огонь</code> показывает серию, <code>.пинг</code> проверяет, что userbot на связи.</p><button class="btn" data-a="ubgo" data-op="sync">Обновить сейчас</button><button class="btn alt" data-a="ublogout" data-op="logout">Выйти из аккаунта</button>`);
  if (u.stage === 'code') return sheet(`<h2>Введите код</h2><p>${u.via_app ? 'Код пришёл сообщением от Telegram в самом приложении.' : 'Код пришёл в SMS.'} Вводите его только здесь: если отправить код в чат, Telegram его отменит.</p>${inp('code', 'Код', 'inputmode="numeric" autocomplete="one-time-code" maxlength="8"')}<button class="btn" data-a="ubgo" data-op="code">Войти</button><button class="btn alt" data-a="ubgo" data-op="logout">Отменить вход</button>`);
  if (u.stage === 'password') return sheet(`<h2>Облачный пароль</h2><p>На аккаунте включена двухэтапная проверка. Пароль нужен один раз и не сохраняется.</p>${inp('password', 'Пароль', 'type="password" autocomplete="off"')}<button class="btn" data-a="ubgo" data-op="password">Войти</button><button class="btn alt" data-a="ubgo" data-op="logout">Отменить вход</button>`);
  sheet(`<h2>Войти в свой аккаунт</h2>${err}<p>Userbot поставит огонёк у имён друзей («Аня 🔥12») и сам засчитает переписку. Работает на сервере круглосуточно.</p><ol><li>Откройте <button class="link" data-a="mytg">my.telegram.org</button> и войдите по номеру.</li><li>Раздел API development tools. Заполните название, например Flamiq, и создайте приложение.</li><li>Скопируйте сюда api_id и api_hash.</li></ol>${inp('api_id', 'api_id', 'inputmode="numeric"')}${inp('api_hash', 'api_hash', 'autocomplete="off"')}${inp('phone', 'Телефон', 'type="tel" placeholder="+7 900 000-00-00"')}<button class="btn" data-a="ubgo" data-op="start">Получить код</button><p class="dim small" style="margin-top:14px">Сессия хранится на вашем сервере в зашифрованном виде и даёт полный доступ к аккаунту. Telegram следит за неофициальными программами, риск ограничений есть.</p>`);
}

const acts = {
  mytg: () => tg?.openLink ? tg.openLink('https://my.telegram.org/apps') : window.open('https://my.telegram.org/apps'),
  tab: b => { hap(); tab = b.dataset.k; open = null; scrollTo(0, 0); render(); },
  open: b => { hap(); open = b.dataset.id; scrollTo(0, 0); render(); },
  share, copylink: () => copy(S.link, 'Ссылка скопирована'), close: closeSheet,
  check: b => run(b, async () => { hap('medium'); const f = await call('checkin', { id: b.dataset.id }); hap('ok'); F?.set(f.me, f.peer); F?.kick(); toast(f.done ? `День засчитан. Серия: ${days(f.streak)}` : `Вы отметились. Ждём: ${f.name}`); await new Promise(r => setTimeout(r, 1500)); await refresh(); }),
  nudge: b => run(b, async () => { await call('nudge', { id: b.dataset.id }); hap('ok'); toast('Напоминание отправлено'); }),
  end: async b => { if (await ask(`Завершить огонёк? Серия с ${b.dataset.n} пропадёт у обоих.`)) run(b, async () => { S = await call('end', { id: b.dataset.id }); open = null; render(); toast('Огонёк завершён'); }); },
  set: b => run(b, async () => { hap(); S = await call('settings', { [b.dataset.k]: b.getAttribute('aria-checked') !== 'true' }); render(); if (S.warn) toast(S.warn); }),
  newlink: async b => { if (await ask('Старая ссылка перестанет работать. Сменить?')) run(b, async () => { S = await call('link', {}); render(); toast('Ссылка изменена'); }); },
  biz: () => sheet(`<h2>Подключить аккаунт</h2>${S.biz.available ? '' : '<p>Владелец бота ещё не включил Business Mode в BotFather. Подключение заработает после этого.</p>'}<ol><li>Откройте настройки Telegram, раздел «Автоматизация чатов». В старых версиях это «Telegram для бизнеса», затем «Чат-боты».</li><li>Вставьте <code>@${esc(S.bot)}</code></li><li>Выберите чаты с теми, с кем держите огонёк.</li><li>Для огонька рядом с именем разрешите менять имя. Другие права не нужны.</li></ol><p class="dim small">Текст сообщений не сохраняется: только кто и в какой день писал. Отключить бота можно там же.</p><button class="btn" data-a="copybot">Скопировать имя бота</button><button class="btn alt" data-a="bizcheck">Проверить подключение</button>`),
  copybot: () => copy('@' + S.bot, 'Имя бота скопировано'),
  bizcheck: b => run(b, async () => { S = await call('bizcheck', {}); if (S.biz.on) { hap('ok'); closeSheet(); render(); toast('Аккаунт подключён'); } else toast('Подключения пока нет. Проверьте шаги выше.'); }),
  ub: b => S.me.ub_server ? run(b, async () => ubSheet(await call('ub', { op: 'status' }))) : sheet(`<h2>Огонёк у имён друзей</h2><p>Программа входит в ваш аккаунт на вашем компьютере и подписывает контакты: «Аня 🔥12». Видите это только вы.</p><p class="dim small">Код входа вводится только в самой программе. Не присылайте его никому, даже этому боту.</p><p class="dim small">Telegram следит за неофициальными программами. Она меняет имена редко, но риск ограничений аккаунта остаётся.</p><button class="btn" data-a="ubkey">${S.me.ub ? 'Создать новый ключ' : 'Создать ключ'}</button>${S.me.ub ? '<button class="btn alt" data-a="uboff">Отозвать ключ</button>' : '<button class="btn alt" data-a="close">Не сейчас</button>'}`),
  ubgo: b => run(b, async () => {
    const o = { op: b.dataset.op }; document.querySelectorAll('#sheet input').forEach(i => { o[i.name] = i.value.trim(); });
    const t = b.textContent; b.textContent = 'Подождите…';
    try { const r = await call('ub', o); hap('ok'); if (o.op === 'logout') { closeSheet(); toast('Вы вышли, сессия удалена'); } else { ubSheet(r); if (o.op === 'sync') toast('Готово, имена обновлены'); } if (['code', 'password', 'logout'].includes(o.op)) { const x = $('#sheet').hidden; S = await call('me'); if (x) render(); } } finally { if (b.isConnected) b.textContent = t; }
  }),
  ublogout: async b => { if (await ask('Выйти из userbot? Огоньки у имён друзей уберутся, сессия удалится.')) acts.ubgo(b); },
  ubkey: b => run(b, async () => { const { key } = await call('ubkey', {}); S.me.ub = true; sheet(`<h2>Ваш ключ</h2><p>Вставьте его в программу при первом запуске. Второй раз он не покажется.</p><code class="key">${key}</code><button class="btn" data-a="copykey" data-k="${key}">Скопировать ключ</button><button class="btn alt" data-a="done">Готово</button>`); }),
  copykey: b => copy(b.dataset.k, 'Ключ скопирован'), done: () => { closeSheet(); render(); },
  uboff: b => run(b, async () => { await call('ubkey', { off: true }); closeSheet(); await refresh(); toast('Ключ отозван'); }),
  accept: b => run(b, async () => { const r = await call('accept', { t: b.dataset.t }); hap('ok'); closeSheet(); open = r.id; await refresh(); }),
  del: async b => { if (await ask('Удалить аккаунт? Все огоньки и награды пропадут, вернуть их нельзя.')) run(b, async () => { await call('delete', {}); toast('Аккаунт удалён'); setTimeout(() => tg?.close(), 1200); }); },
  retry: () => boot()
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) acts[b.dataset.a]?.(b); });
document.addEventListener('change', e => { const s = e.target.dataset.s; if (s) run(null, async () => { S = await call('settings', { [s]: s === 'tz' ? e.target.value : +e.target.value }); render(); toast('Сохранено'); }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !busy) refresh().catch(() => {}); });

async function boot() {
  root.innerHTML = '<div class="sk"></div>';
  try { tg.ready(); tg.expand(); tg.disableVerticalSwipes?.(); tg.setHeaderColor('#171315'); tg.setBackgroundColor('#171315'); tg.setBottomBarColor?.('#171315'); tg.BackButton.onClick(goBack); } catch {}
  if (!tg?.initData) {
    const h = await fetch('/health').then(r => r.json()).catch(() => ({}));
    root.innerHTML = `<div class="empty"><div class="stage"></div><h1>Огонёк на двоих</h1><p class="dim">Отмечайтесь оба каждый день, и серия растёт. Работает внутри Telegram.</p>${h.bot ? `<a class="btn" style="text-decoration:none" href="https://t.me/${esc(h.bot)}">Открыть в Telegram</a>` : '<p>Бот ещё настраивается.</p>'}</div>`;
    return light({ me: 1, peer: 1 });
  }
  try {
    S = await call('me');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (!S.me.tz_set && tz) S = await call('settings', { tz });
    render();
    const inv = (tg.initDataUnsafe?.start_param || '').match(/^i_(\w{16})$/);
    if (inv) { const o = await call('invite?t=' + inv[1]); sheet(`<h2>${esc(o.name)} зовёт вас держать огонёк</h2><p>Отмечайтесь оба каждый день, и серия будет расти.</p><button class="btn" data-a="accept" data-t="${inv[1]}">Зажечь огонёк</button><button class="btn alt" data-a="close">Отказаться</button>`); }
  } catch (e) { if (S) return toast(e.message); root.innerHTML = `<div class="empty"><h1>Не получилось открыть</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="retry">Попробовать ещё раз</button></div>`; }
}
boot();
