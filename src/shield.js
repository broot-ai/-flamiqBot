import { L as $t, T as $T } from './lang.js';
/* ЗАЩИТА АККАУНТА. Следит за списком устройств и за облачным паролем, предупреждает и закрывает чужой вход.
   Включает её только сам человек. Сообщения и коды входа здесь не нужны и не запрашиваются.
   u — объект Userbot этого человека, всё состояние лежит в его зашифрованной коробке u.d.sh */
import bigInt from 'big-integer';
import { app, esc, hex, hmac, say } from './tg.js';
import * as E from './engine.js';
export const CHECK = 2 * 6e4, DAY = 864e5, WINDOW = 10 * 6e4;
const PASS = 10 * 6e4, bad = fail => ({ fail }), str = (s, n = 40) => String(s || '').replace(/[\p{C}]/gu, ' ').trim().slice(0, n);
const code = e => String(e?.errorMessage || e?.message || e), DEAD = /AUTH_KEY|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED/;
const on = u => !!u.d.sh?.on, page = env => app(env, $t('Открыть защиту'), '?go=shield');
const SETS = 'tg://settings/devices', setsRow = () => [{ text: $t('Открыть «Устройства»'), url: SETS }], isSets = x => x[0]?.url === SETS;

/* ---- что знаем об устройствах ---- */
const dev = a => ({ h: String(a.hash), n: str([a.appName, a.deviceModel].filter(Boolean).join(', ')) || $t('Неизвестное устройство'), p: str(a.country || a.region), m: str(a.deviceModel), ap: str([a.appName, a.appVersion].filter(Boolean).join(' ')), pl: str(a.platform, 20), t: (a.dateCreated || 0) * 1000, a: (a.dateActive || 0) * 1000, off: !a.officialApp, wait: !!a.passwordPending });
async function devices(u, c) {
  const r = await c.invoke(new u.lib.Api.account.GetAuthorizations()), l = r?.authorizations || [], me = l.find(a => a.current);
  if (!me) throw new Error($t('Telegram не показал список устройств')); return { me: dev(me), l: l.filter(a => !a.current).map(dev), ttl: r.authorizationTtlDays || 0 };
}
/* Сам пароль узнать нельзя. Видно, включён ли он, есть ли почта и не меняли ли его: соль у пароля постоянная, пока он тот же */
async function password(u, c) {
  const r = await c.invoke(new u.lib.Api.account.GetPassword()), s = r?.currentAlgo?.salt1;
  return { has: !!r?.hasPassword, mail: !!r?.hasRecovery, reset: (r?.pendingResetDate || 0) * 1000, s: s ? hex(await hmac(u.env.BOT_TOKEN, 'shield:' + hex(new Uint8Array(s)))).slice(0, 24) : null };
}
const log = (s, k, x = '') => { s.log = [{ t: Date.now(), k, x }, ...(s.log || [])].slice(0, 40); };
/* Тревога должна дойти: не принял Telegram ссылку на настройки — шлём без неё */
async function send(u, text, rows = []) {
  const go = l => say(u.env, u.d.uid, text, l).catch(() => ({ ok: false })), r = await go(rows); if (r?.ok || r?.error_code === 403 || !rows.some(isSets)) return r || {};
  return go(rows.filter(x => !isSets(x)));
}

/* ---- код защиты: его не знает тот, кто вошёл в аккаунт ---- */
const pinOf = (u, p, salt) => hmac(u.env.BOT_TOKEN, `shield-pin:${u.d.uid}:${salt}:${p}`).then(hex);
async function pinBad(u, p) {
  const s = u.d.sh; if (s.lock > Date.now()) return $t`Слишком много попыток. Подождите ${Math.ceil((s.lock - Date.now()) / 6e4)} мин.`;
  s.tries = (s.tries || 0) + 1; /* считаем до проверки: параллельные запросы не дадут лишних попыток */
  if (/^\d{6}$/.test(String(p || '')) && await pinOf(u, p, s.salt) === s.pin) { s.tries = 0; return null; }
  if (s.tries >= 5) { s.tries = 0; s.lock = Date.now() + 36e5; log(s, 'lock'); await u.save(); await send(u, $t('<b>Пять раз ввели неверный код защиты</b> 🛡\n\nМеню защиты закрыто на час. Если это были не вы, проверьте устройства.'), [[page(u.env)], setsRow()]); return $t('Код неверный. Меню защиты закрыто на час.'); }
  await u.save(); return $t`Код неверный. Осталось попыток: ${5 - s.tries}.`;
}

/* ---- закрыть чужой вход. Замок в guard.js пропустит только этот номер сеанса и только сейчас ---- */
async function kick(u, c, a, auto, by) {
  if (a.st === 'out' || a.st === 'gone') return true; if (a.h === '0' || u.d.sh.known[a.h]) return false;
  u.kicking = a.h;
  try { await c.invoke(new u.lib.Api.account.ResetAuthorization({ hash: bigInt(a.h) })); a.st = 'out'; a.outAt = Date.now(); a.why = null; log(u.d.sh, auto ? 'auto' : by ? 'fkick' : 'kick', by ? `${by}: ${a.n}` : a.n); await u.tick(auto ? 'shield:auto' : by ? 'shield:fkick' : 'shield:kick'); return true; }
  catch (e) {
    const m = code(e); if (DEAD.test(m)) throw e; if (/HASH_INVALID/.test(m)) { a.st = 'gone'; return true; }
    const was = a.why; a.why = /FRESH_RESET/.test(m) ? 'fresh' : e?.seconds ? 'wait' : 'err'; if (!was) log(u.d.sh, 'fail', a.n); await u.tick('shield:fail:' + m.slice(0, 40)); return false;
  } finally { u.kicking = null; }
}
const place = a => `<b>${esc(a.n)}</b>${a.p ? $t`\nСтрана: ${esc(a.p)}` : ''}${a.off ? $t('\nНеофициальное приложение') : ''}`;
const AFTER = $t('\n\nТеперь смените облачный пароль: Настройки, Конфиденциальность, Облачный пароль. Никому не говорите код входа, даже «поддержке».');
async function alarm(u, a) {
  if (a.st === 'out') return send(u, $t`<b>Чужой вход закрыт</b> 🛡\n\n${place(a)}\n\nВы разрешили выгонять неизвестные входы, и я выгнал его сразу.${$T(AFTER)}\n\nЭто были вы? Откройте защиту, нажмите «Войти с нового устройства» и зайдите ещё раз.`, [[page(u.env)]]);
  const no = a.why === 'fresh' ? $t('\n\nВыгнать его сам пока не могу: Telegram разрешает это через сутки после входа Серийчика. Закройте его в «Устройствах».') : a.why ? $t('\n\nВыгнать сразу не получилось, пробую ещё. Быстрее закрыть его в «Устройствах».') : '';
  return send(u, $t`<b>${a.wait ? $t('Кто-то ввёл код входа и подбирает пароль') : $t('Новый вход в ваш Telegram')}</b> 🚨\n\n${place(a)}\n\n${a.wait ? $t('Код у него уже есть, остался облачный пароль.') : $t('Это вы?')} Если нет, нажмите «Это не я».${no}`, [[{ text: $t('Это не я, выгнать'), callback_data: 'sk:' + a.id, style: 'danger' }], [app(u.env, $t('Это я'), '?go=shield')], setsRow()]);
}
async function friendOf(u) { const f = u.d.sh.friend && await E.getFlame(u.env, u.d.sh.friend); return f?.status === 'active' && [f.a, f.b].includes(u.d.uid) ? E.getUser(u.env, E.other(f, u.d.uid)) : null; }
/* Другу: что случилось, без устройств и страны. Кнопка «выгнать» есть, только если человек сам её разрешил */
const CALL = $t('Позвоните или скажите лично. В Telegram лучше не писать: там может отвечать чужой.'), WHY = $t('Вы получили это, потому что друг выбрал вас для таких случаев.');
async function tellFriend(u, text, more = '', id = null) {
  const s = u.d.sh, f = await friendOf(u); if (!f) return false; const day = Math.floor(Date.now() / DAY); if (s.fd !== day) { s.fd = day; s.fn = 0; } if (s.fn >= 10) return false; s.fn++;
  const me = await E.getUser(u.env, u.d.uid), btn = id && s.fk, r = await say(u.env, f.id, () => [`<b>${esc(me?.first_name || $t('Ваш друг'))}: ${$T(text)}</b> 🚨\n\n${$T(CALL)}${more ? '\n\n' + $T(more) : ''}${btn ? $t('\n\nЕсли это не он, нажмите «Это чужой, выгнать», и Серийчик закроет этот вход.') : ''}\n\n${$T(WHY)}`, btn ? [[{ text: $t('Это чужой, выгнать'), callback_data: `sf:${u.d.uid}:${id}`, style: 'danger' }]] : []]).catch(() => ({}));
  if (r.ok) log(s, 'friend', str(f.first_name)); return !!r.ok;
}
/* Пробная тревога другу: не больше трёх в день, чтобы ему не надоесть */
async function testFriend(u) {
  const s = u.d.sh, f = await friendOf(u); if (!f) return null; const day = Math.floor(Date.now() / DAY); if (s.td !== day) { s.td = day; s.tn = 0; } if (s.tn >= 3) return 'lim'; s.tn++; s.tp = s.fk ? 1 : 0;
  const me = await E.getUser(u.env, u.d.uid), r = await say(u.env, f.id, () => [$t`<b>${esc(me?.first_name || $t('Ваш друг'))}: пробная тревога</b> 🛡\n\nВсё спокойно, это проверка. Друг выбрал вас, чтобы вы помогли, если в его Telegram войдёт чужой.\n\n${s.fk ? $t('Тогда вам придёт такое же сообщение с кнопкой. Нажмите её сейчас, чтобы проверить.') : $t('Тогда вам придёт сообщение, и вы ему позвоните.')}`, s.fk ? [[{ text: $t('Выгнать (проверка)'), callback_data: `sf:${u.d.uid}:test`, style: 'danger' }]] : []]).catch(() => ({})); return r.ok ? 'ok' : 'no';
}

/* ---- проверка: каждые две минуты и по кнопке ---- */
export async function check(u, c, force) {
  if (!on(u)) return; if (u.shing) return u.shing; const s = u.d.sh; if (!force && (Date.now() - (s.last || 0) < 4e4 || s.wait > Date.now())) return;
  return u.shing = (async () => {
    try { await look(u, c, force); delete s.err; } catch (e) { const m = code(e); if (DEAD.test(m)) throw e; console.warn('shield', m); s.err = Date.now(); if (e?.seconds) s.wait = Date.now() + (e.seconds + 5) * 1000; if (force) throw e; }
    finally { if (u.d.sh === s) await u.save(); }
  })().finally(() => { u.shing = null; });
}
async function look(u, c, force) {
  const s = u.d.sh, { me, l, ttl } = await devices(u, c), now = Date.now(), have = new Set(l.map(a => a.h)); if (u.d.sh !== s) return;
  s.born = me.t; s.ttl = ttl;
  for (const h of Object.keys(s.known)) if (!have.has(h)) { log(s, 'left', s.known[h].n); delete s.known[h]; }
  for (const a of s.alerts) if (a.st === 'open' && !have.has(a.h)) { a.st = 'gone'; log(s, 'gone', a.n); }
  for (const x of l) {
    if (s.known[x.h]) { Object.assign(s.known[x.h], { a: x.a, p: x.p, m: x.m, ap: x.ap, pl: x.pl }); continue; }
    let a = s.alerts.find(y => y.h === x.h), fresh = !a || a.st === 'gone' || a.wait && !x.wait;
    if (a?.st === 'out' && now - a.outAt < 3 * 6e4) continue; /* список у Telegram обновляется не сразу */
    if (a?.st === 'out') { fresh = true; a.fr = 0; }
    /* Человек сам предупредил, что сейчас войдёт: один вход, десять минут */
    if (s.win > now && !x.wait && x.t >= s.winAt - 6e4) { s.win = 0; s.known[x.h] = x; if (a) a.st = 'mine'; log(s, 'mine', x.n); await send(u, $t`<b>Новое устройство добавлено</b> 🛡\n\n${place(x)}\n\nВы предупредили об этом входе, поэтому тревоги нет. Это не ваше устройство? Закройте его в «Устройствах».`, [setsRow()]); continue; }
    if (!a) { a = { id: hex(crypto.getRandomValues(new Uint8Array(5))), at: now }; s.alerts = [a, ...s.alerts].slice(0, 20); log(s, 'new', x.n); await u.tick('shield:new'); }
    Object.assign(a, { h: x.h, n: x.n, p: x.p, m: x.m, ap: x.ap, pl: x.pl, t: x.t, off: x.off, wait: x.wait, st: 'open' });
    if (s.off) { s.off = 0; log(s, 'keep'); } /* чужой вход отменяет выключение без кода */
    if (s.auto) { await kick(u, c, a, true); if (a.st === 'out') fresh = true; }
    if (fresh && a.st !== 'gone') await alarm(u, a);
  }
  /* Друг узнаёт сразу, даже если чужого уже выгнали */
  for (const a of s.alerts) if (!a.fr && (a.st === 'open' || a.st === 'out' && a.outAt >= now)) a.fr = await tellFriend(u, 'в Telegram вошли с неизвестного устройства', a.st === 'out' ? 'Серийчик уже выгнал чужого. Пусть друг сменит облачный пароль.' : '', a.st === 'open' ? a.id : null) ? 1 : 0;
  if (force || now - (s.pwAt || 0) > PASS) {
    const p = await password(u, c), was = s.pw; s.pw = p; s.pwAt = now;
    if (was?.has && !p.has) { log(s, 'pwoff'); await send(u, $t('<b>Облачный пароль выключили</b> 🚨\n\nТеперь для входа хватит одного кода. Если это не вы, включите пароль снова и проверьте устройства.'), [[page(u.env)], setsRow()]); }
    else if (was?.has && p.s && was.s && p.s !== was.s) { log(s, 'pwnew'); await send(u, $t('<b>Облачный пароль сменили</b> 🔑\n\nЕсли это вы, всё в порядке. Если нет, проверьте устройства прямо сейчас.'), [[page(u.env)], setsRow()]); }
    if (p.reset && p.reset !== was?.reset) { log(s, 'reset'); await send(u, $t`<b>Кто-то запросил сброс облачного пароля</b> 🚨\n\nTelegram снимет пароль ${new Date(p.reset).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}, если сброс не отменить. Не вы? Откройте Настройки, Конфиденциальность, Облачный пароль и отмените.`, [[page(u.env)]]); }
  }
  /* Забыли код: защита снимается через сутки, если за это время ничего не случилось */
  if (s.off && s.off <= now) { u.d.sh = null; await u.save(); await send(u, $t('<b>Защита выключена</b>\n\nПрошли сутки после вашей просьбы. Включить снова и задать новый код можно в любой момент.'), [[page(u.env)]]); return; }
  s.last = now;
}
/* Telegram завершил сеанс Серийчика: защиты больше нет, об этом надо сказать громко */
export async function died(u) { if (!on(u)) return false; await tellFriend(u, 'защита Telegram внезапно отключилась'); await send(u, $t('<b>Защита аккаунта отключилась</b> 🚨\n\nКто-то завершил сеанс Серийчика в Telegram. Если это не вы, проверьте устройства прямо сейчас.'), [setsRow(), [page(u.env)]]); return true; }

/* ---- что видит человек ---- */
export async function view(u) {
  const s = u.d.sh; if (u.d.stage !== 'on') return { stage: 'none' }; if (!on(u)) return { stage: 'on', on: false };
  const d = ({ h, ...x }) => x, f = await friendOf(u);
  return { stage: 'on', on: true, auto: !!s.auto, last: s.last || 0, err: !!s.err, every: u.live() ? 1 : 2, ready: (s.born || 0) + DAY, win: s.win > Date.now() ? s.win : 0, off: s.off || 0, lock: s.lock > Date.now() ? s.lock : 0, pw: s.pw ? { has: s.pw.has, mail: s.pw.mail, reset: s.pw.reset } : null, ttl: s.ttl || 0,
    friend: f ? { id: s.friend, name: f.first_name, kick: !!s.fk, test: s.tf || null } : null, devs: Object.values(s.known).sort((x, y) => (y.a || 0) - (x.a || 0)).map(d), alerts: s.alerts.filter(a => a.st === 'open').map(d), log: (s.log || []).slice(0, 15) };
}
const weak = p => /^(\d)\1{5}$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);

export async function op(u, b) {
  if (u.d.stage !== 'on') return bad($t('Сначала войдите в аккаунт.')); const s = u.d.sh, now = Date.now();
  if (b.do === 'on') {
    if (on(u)) return bad($t('Защита уже включена.')); const p = String(b.pin || ''); if (!/^\d{6}$/.test(p)) return bad($t('Код защиты — шесть цифр.')); if (weak(p)) return bad($t('Этот код легко угадать. Придумайте другой.'));
    const c = await u.client(), { me, l, ttl } = await devices(u, c);
    /* Иначе взломщик включил бы защиту сам и выгнал хозяина. Telegram ждёт столько же, прежде чем новый вход сможет закрывать другие */
    const young = l.filter(a => a.t > now - DAY || a.wait).sort((x, y) => y.t - x.t)[0]; if (young) return bad($t`Есть вход моложе суток: ${young.n}. Если он чужой, закройте его в Настройках, раздел «Устройства». Если ваш, включите защиту ${new Date(young.t + DAY).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: b.tz || 'Europe/Moscow' })}.`);
    const pw = await password(u, c), salt = hex(crypto.getRandomValues(new Uint8Array(12)));
    u.d.sh = { on: 1, since: now, salt, pin: await pinOf(u, p, salt), auto: b.auto === true, born: me.t, ttl, known: Object.fromEntries(l.map(a => [a.h, a])), alerts: [], pw, pwAt: now, last: now }; log(u.d.sh, 'on'); if (b.auto === true) log(u.d.sh, 'autoon');
    await u.save(); await u.st.setAlarm(now + CHECK); await u.tick('shield:on'); return {};
  }
  if (!on(u)) return bad($t('Защита выключена.'));
  /* Это безопасно и без кода: выгнать можно только то, что защита сама назвала неизвестным */
  if (b.do === 'check') { if (s.wait > now) return bad($t('Telegram просит подождать. Проверка повторится сама.')); if (now - (s.last || 0) > 8e3) await check(u, await u.client(), true); return {}; }
  /* Кнопка у друга. Сюда попадают только из бота: нажать может лишь тот, кого человек выбрал, и только если он это разрешил */
  if (b.do === 'fkick') {
    const f = await friendOf(u); if (!s.fk || !f || f.id !== b.from) return bad($t('Эта кнопка больше не работает.')); const n = str(f.first_name) || $t('Друг');
    if (b.id === 'test') { if (!s.tp) return bad($t('Проверка уже пройдена.')); s.tp = 0; await u.save(); await send(u, $t`<b>${esc(n)} нажимает «Выгнать»</b> 🛡\n\nКнопка у друга работает. Это была проверка, никого не выгнали.`, [[page(u.env)]]); return { test: true }; }
    const a = s.alerts.find(x => x.id === b.id); if (!a) return bad($t('Этого входа уже нет.')); if (a.st === 'mine') return bad($t('Друг уже ответил, что это он.')); if (a.st === 'out' || a.st === 'gone') return { done: true };
    const ok = await kick(u, await u.client(), a, false, n); await u.save(); if (!ok) return bad($t('Пока не получилось. Позвоните другу: пусть закроет вход в Настройках, раздел «Устройства».'));
    if (a.st === 'out') await send(u, $t`<b>Чужой вход закрыт</b> 🛡\n\n${place(a)}\n\nЕго выгнал ваш друг ${esc(n)}.${$T(AFTER)}\n\nЭто были вы? Откройте защиту, нажмите «Войти с нового устройства» и зайдите ещё раз.`, [[page(u.env)]]); return { done: true };
  }
  if (b.do === 'kick') {
    if (b.id === 'test') return { test: true };
    const a = s.alerts.find(x => x.id === b.id); if (!a || a.st === 'mine') return bad($t('Этот вход уже отмечен как ваш.')); if (a.st === 'out' || a.st === 'gone') return { done: true };
    const ok = await kick(u, await u.client(), a); await u.save(); if (ok) return { done: true };
    return bad(a.why === 'fresh' ? $t('Telegram пока не разрешает: Серийчик вошёл меньше суток назад. Закройте этот вход в Настройках, раздел «Устройства».') : $t('Не получилось. Закройте этот вход в Настройках, раздел «Устройства».'));
  }
  if (b.do === 'test') { if (s.test > now - 6e4) return bad($t('Пробную тревогу можно раз в минуту.')); s.test = now; s.tf = await testFriend(u); await u.save(); const r = await send(u, $t('<b>Пробная тревога</b> 🛡\n\nТак я напишу, если в ваш Telegram войдут с нового устройства. Сейчас всё спокойно, кнопка ниже никого не выгонит.'), [[{ text: $t('Это не я, выгнать'), callback_data: 'sk:test', style: 'danger' }], [page(u.env)]]); return r.ok ? {} : bad($t('Бот не смог вам написать. Проверьте, не заблокирован ли он.')); }
  if (b.do === 'forgot') { if (!s.off) { s.off = now + DAY; log(s, 'forgot'); await u.save(); await send(u, $t('<b>Защита выключится через сутки</b> 🛡\n\nВы сказали, что забыли код. Если это были не вы, нажмите «Оставить защиту» и проверьте устройства.'), [[{ text: $t('Оставить защиту'), callback_data: 'sh:keep' }], [page(u.env)], setsRow()]); } return {}; }
  if (b.do === 'keep') { if (s.off) { s.off = 0; log(s, 'keep'); await u.save(); } return {}; }
  if (b.do === 'nowin') { s.win = 0; await u.save(); return {}; }
  /* Всё, что ослабляет защиту, только с кодом */
  if (!['auto', 'mine', 'window', 'friend', 'fk', 'off'].includes(b.do)) return bad($t('Неизвестное действие.'));
  if (b.do === 'friend' && b.id) { const f = await E.getFlame(u.env, String(b.id)); if (f?.status !== 'active' || ![f.a, f.b].includes(u.d.uid)) return bad($t('Выберите друга, с которым у вас огонёк.')); }
  const no = await pinBad(u, b.pin); if (no) return bad(no);
  if (b.do === 'auto') { s.auto = b.on === true; log(s, s.auto ? 'autoon' : 'autooff'); if (s.auto && s.alerts.some(a => a.st === 'open')) { s.last = 0; await check(u, await u.client(), true); } }
  if (b.do === 'mine') { const a = s.alerts.find(x => x.id === b.id && x.st === 'open'); if (!a) return bad($t('Этого входа уже нет.')); if (a.wait) return bad($t('Этот вход ещё не закончен: на том устройстве не введён облачный пароль.')); a.st = 'mine'; s.known[a.h] = { h: a.h, n: a.n, p: a.p, m: a.m, ap: a.ap, pl: a.pl, t: a.t, a: now, off: a.off }; log(s, 'mine', a.n); }
  if (b.do === 'window') { if (s.alerts.some(a => a.st === 'open')) return bad($t('Сначала решите, что делать с неизвестным входом.')); s.win = now + WINDOW; s.winAt = now; log(s, 'window'); }
  if (b.do === 'friend') { s.friend = b.id ? String(b.id) : null; s.fk = b.id ? 1 : 0; s.tf = null; log(s, b.id ? 'fon' : 'foff'); }
  if (b.do === 'fk') { if (!s.friend) return bad($t('Сначала выберите друга.')); s.fk = b.on === true ? 1 : 0; log(s, s.fk ? 'fkon' : 'fkoff'); }
  if (b.do === 'off') { u.d.sh = null; await u.tick('shield:off'); }
  await u.save(); return {};
}
