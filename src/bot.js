import { tg, say, edit as editMsg, once, esc, days, app, sha, hookSecret, emojis, paint, SLOTS } from './tg.js';
import * as E from './engine.js';
import { both } from './api.js';
import { LIST, claim, parse, run } from './commands.js';
import { setEmoji } from './emoji.js';

export const inviteUrl = (bot, u) => `https://t.me/${bot}?start=i_${u.link}`;
export const shareUrl = (bot, u) => 'https://t.me/share/url?url=' + encodeURIComponent(inviteUrl(bot, u)) + '&text=' + encodeURIComponent('Давай держать огонёк 🔥 Каждый день без пропусков');

/* Прямая ссылка на приложение работает, если в BotFather включён Main Mini App, иначе ведём через бота */
export const appUrl = (b, p = '') => b.app ? `https://t.me/${b.username}?startapp${p ? '=' + p : ''}` : `https://t.me/${b.username}?start=${p || 'app'}`;
export const profileUrl = async (env, u) => appUrl(await botInfo(env), 'p_' + await E.slugOf(env, u));

export async function meta(env, k) { return (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v; }
const setMeta = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, v).run();
export const botInfo = async env => JSON.parse(await meta(env, 'bot') || '{}');

const SETUP = '2';
/* Бот сам прописывает вебхук, команды и кнопку меню, как только появляется BOT_TOKEN */
export async function ensureSetup(env, refresh) {
  if (!env.BOT_TOKEN) return false;
  const want = SETUP + ':' + (await sha(env.BOT_TOKEN + env.PUBLIC_URL)).slice(0, 16), done = await meta(env, 'setup') === want;
  if (done && !refresh) return true;
  const me = await tg(env, 'getMe'); if (!me.ok) return `getMe: ${me.error_code} ${me.description}`;
  await setMeta(env, 'bot', JSON.stringify({ username: me.result.username, biz: !!me.result.can_connect_to_business, inline: !!me.result.supports_inline_queries, app: !!me.result.has_main_web_app }));
  if (done) return true;
  const hook = await tg(env, 'setWebhook', { url: env.PUBLIC_URL + '/tg', secret_token: await hookSecret(env), max_connections: 40, allowed_updates: ['message', 'callback_query', 'inline_query', 'my_chat_member', 'business_connection', 'business_message'] });
  if (!hook.ok) return `setWebhook: ${hook.error_code} ${hook.description}`;
  await tg(env, 'setMyCommands', { commands: [['flames', 'Мои огоньки'], ['create', 'Позвать друга'], ['business', 'Автоматический учёт и огонёк в имени'], ['userbot', 'Огонёк у имён друзей'], ['commands', 'Команды через точку в чатах'], ['privacy', 'Какие данные хранятся'], ['help', 'Как это работает']].map(([command, description]) => ({ command, description })) });
  await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Огоньки', web_app: { url: env.PUBLIC_URL + '/' } } });
  await tg(env, 'setMyShortDescription', { short_description: 'Огонёк на двоих: держите серию каждый день' });
  await tg(env, 'setMyDescription', { description: 'Огонёк на двоих. Отмечайтесь оба каждый день, и серия растёт. Пропустили день — огонёк гаснет.' });
  await setMeta(env, 'setup', want);
  return true;
}

export async function onUpdate(env, up, later = p => p) {
  if (up.business_message) return onBizMessage(env, up.business_message);
  const fresh = await env.DB.prepare('INSERT OR IGNORE INTO updates(id,ts) VALUES(?,?)').bind(up.update_id, Date.now()).run();
  if (!fresh.meta.changes) return;
  try {
    if (up.message) await onMessage(env, up.message);
    else if (up.callback_query) await onCallback(env, up.callback_query, later);
    else if (up.inline_query) await onInline(env, up.inline_query);
    else if (up.business_connection) await onBizConn(env, up.business_connection);
    else if (up.my_chat_member?.chat.type === 'private') await env.DB.prepare('UPDATE users SET blocked=? WHERE id=?').bind(up.my_chat_member.new_chat_member.status === 'kicked' ? 1 : 0, up.my_chat_member.chat.id).run();
  } catch (e) {
    /* Telegram пришлёт событие ещё раз */
    await env.DB.prepare('DELETE FROM updates WHERE id=?').bind(up.update_id).run();
    throw e;
  }
}

async function onMessage(env, m) {
  if (m.chat.type !== 'private' || !m.from || m.from.is_bot) return;
  if (m.contact) return; /* номер пришёл из входа в приложении */
  const me = await E.touchUser(env, m.from, true), bot = (await botInfo(env)).username;
  /* Владелец присылает премиум-эмодзи и выбирает, что им заменить */
  const own = String(me.id) === env.ADMIN_ID && !/^\//.test(m.text || '') && ((m.entities || []).find(e => e.type === 'custom_emoji')?.custom_emoji_id || m.sticker?.custom_emoji_id);
  if (own) return say(env, me.id, '<b>Что заменить этим эмодзи?</b>\n\nОн появится во всех сообщениях бота.', Object.entries(SLOTS).map(([k, [g, t]]) => ({ text: `${g} ${t}`, callback_data: `em:${k}:${own}` })).reduce((a, x, i) => (i % 2 ? a.at(-1).push(x) : a.push([x]), a), []));
  const [cmd, arg] = (m.text || '').trim().split(/\s+/), c = cmd.split('@')[0];
  if (c === '/start' && arg?.startsWith('i_')) return showInvite(env, me, arg.slice(2));
  if (c === '/start' && arg?.startsWith('p_')) return say(env, me.id, 'Откройте профиль в приложении.', [[app(env, 'Открыть профиль', '?p=' + encodeURIComponent(arg.slice(2)))]]);
  if (c === '/start' && arg === 'how') return say(env, me.id, 'Огонёк горит, пока вы пишете друг другу. Посмотрите, что будет, если замолчать.', [[app(env, 'Как это работает', '?how=1')]]);
  if (c === '/commands') return say(env, me.id, '<b>Команды через точку</b>\n\nНапишите команду в личном чате с другом, и сообщение превратится в ответ с кнопкой.\n\n' + LIST.map(([k, d]) => `<code>.${k}</code> ${d}`).join('\n') + '\n\nЧтобы работало, подключите бота к чатам и разрешите отвечать на сообщения: /business', [[app(env, 'Подключить', '?tab=me')]]);
  if (c === '/create') return say(env, me.id, `Отправьте другу эту ссылку. Когда он согласится, загорится ваш общий огонёк.\n\n${inviteUrl(bot, me)}\n\nСсылка действует 30 дней. Сменить её можно в профиле.`, [[{ text: 'Отправить другу', url: shareUrl(bot, me) }]]);
  if (c === '/flames') {
    const l = (await env.DB.prepare("SELECT f.*, p.first_name pname FROM flames f JOIN users p ON p.id=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE (f.a=?1 OR f.b=?1) AND f.status='active' ORDER BY f.streak DESC LIMIT 20").bind(me.id).all()).results;
    if (!l.length) return say(env, me.id, 'Огоньков пока нет. Позовите друга, с которым общаетесь каждый день.', [[{ text: 'Отправить другу', url: shareUrl(bot, me) }]]);
    return say(env, me.id, '<b>Ваши огоньки</b>\n\n' + l.map(f => `${esc(f.pname)}: ${days(f.streak)}`).join('\n'), [...l.slice(0, 8).map(f => [{ text: '🔥 Отметиться: ' + f.pname, callback_data: 'ck:' + f.id }]), [app(env, 'Открыть Flamiq')]]);
  }
  if (c === '/business') return say(env, me.id, `<b>Автоматический учёт</b>\n\nПодключите бота к аккаунту, и серия будет расти от обычной переписки. Отмечаться руками не придётся. Ещё бот сможет показывать огонёк рядом с вашим именем.\n\n1. Настройки Telegram → «Автоматизация чатов» (в старых версиях «Telegram для бизнеса» → «Чат-боты»).\n2. Вставьте <code>@${bot}</code>.\n3. Выберите чаты с теми, с кем держите огонёк.\n4. Разрешите отвечать на сообщения, чтобы работали команды через точку (/commands), и менять имя, чтобы показывать огонёк рядом с ним. Остальные права не нужны.\n\nТекст сообщений бот не сохраняет, только факт: кто и в какой день писал.`, [[{ text: 'Скопировать имя бота', copy_text: { text: '@' + bot } }], [app(env, 'Проверить подключение', '?tab=me')]]);
  if (c === '/userbot') return say(env, me.id, `<b>Огонёк у имён друзей</b>\n\nВойдите один раз в свой аккаунт, и рядом с именами друзей появится огонёк: «Аня 🔥¹²». Переписка будет засчитываться сама. Работает на сервере, компьютер не нужен.\n\nКод входа вводите только в приложении. В чат его не присылайте, даже этому боту. Выйти можно в любой момент.`, [[app(env, 'Войти в аккаунт', '?tab=me')]]);
  if (c === '/privacy') return say(env, me.id, '<b>Что хранится</b>\n\nИмя, username, часовой пояс, ваши огоньки и дни, когда вы отмечались. При подключении к аккаунту бот видит новые сообщения в выбранных вами чатах, но запоминает только дату и автора, и только для людей с общим огоньком.\n\nЕсли вы включили «Огонёк у имён друзей», на сервере в зашифрованном виде лежит сессия вашего аккаунта. Она удаляется при выходе.\n\nВладелец бота видит имена, username и серии, но не переписку.\n\nФото профилей показываются только вам двоим и не сохраняются.\n\nУдалить всё можно в профиле, кнопка «Удалить аккаунт».', [[app(env, 'Открыть профиль', '?tab=me')]]);
  if (c === '/stats' && String(me.id) === env.ADMIN_ID) {
    const q = async (s, ...a) => (await env.DB.prepare(s).bind(...a).first()).n, d = Date.now();
    const [u, un, f, av, ac, bz, b] = [await q('SELECT COUNT(*) n FROM users'), await q('SELECT COUNT(*) n FROM users WHERE created>?', d - 864e5), await q("SELECT COUNT(*) n FROM flames WHERE status='active' AND streak>0"), await q("SELECT ROUND(AVG(streak),1) n FROM flames WHERE status='active' AND streak>0"), await q('SELECT COUNT(DISTINCT uid) n FROM activity WHERE ts>?', d - 864e5), await q('SELECT COUNT(DISTINCT uid) n FROM biz WHERE enabled=1'), await botInfo(env)];
    return say(env, me.id, `<b>Статистика</b>\nПодробно: Профиль → Админка\n\nПользователей: ${u} (+${un} за сутки)\nАктивны за сутки: ${ac}\nГорящих огоньков: ${f}\nСредняя серия: ${av ?? 0}\nПодключили аккаунт: ${bz}\n\nBusiness Mode: ${b.biz ? 'включён' : 'выключен в BotFather'}\nInline Mode: ${b.inline ? 'включён' : 'выключен в BotFather'}`);
  }
  return say(env, me.id, `<b>Огонёк на двоих</b> 🔥\n\n1. Отправьте другу ссылку.\n2. Каждый день отмечайтесь оба.\n3. Пропустили день — огонёк гаснет. Одна заморозка есть сразу, новая даётся за каждые 7 дней.\n\nЧтобы не отмечаться руками, подключите бота к аккаунту: /business`, [[{ text: 'Позвать друга', url: shareUrl(bot, me) }], [app(env, 'Открыть Flamiq')]],
    { k: 'lit', n: 'Огонёк на двоих', w: 'Не дайте ему погаснуть' });
}

async function showInvite(env, me, token) {
  const o = await E.byLink(env, token);
  if (!o) return say(env, me.id, 'Эта ссылка больше не действует. Попросите друга прислать новую.');
  if (o.id === me.id) return say(env, me.id, 'Это ваша собственная ссылка. Отправьте её другу.');
  const f = await E.pairFlame(env, me.id, o.id);
  if (f) return say(env, me.id, `У вас с ${esc(o.first_name)} уже есть огонёк: ${days(f.streak)}.`, [[app(env, 'Открыть огонёк', '?f=' + f.id)]]);
  return say(env, me.id, `🔥 <b>${esc(o.first_name)} зовёт вас держать огонёк</b>\n\nОтмечайтесь оба каждый день, и серия будет расти.`, [[{ text: 'Зажечь огонёк', callback_data: 'ac:' + token }], [{ text: 'Отказаться', callback_data: 'no' }]]);
}

const lit = (env, o, f) => [`🔥 <b>Огонёк с ${esc(o.first_name)} горит</b>\n\nСерия: ${days(f.streak)}.`, [[app(env, 'Открыть огонёк', '?f=' + f.id)]], { k: 'lit', n: f.streak, w: days(f.streak).replace(/^\d+ /, '') + ' вместе' }];
async function onCallback(env, q, later) {
  const me = await E.touchUser(env, q.from, true), d = q.data || '', msg = q.message;
  const answer = (text, alert) => tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!alert });
  const edit = (text, rows, card) => editMsg(env, msg, text, rows, card);
  if (d === 'nopromo') { await env.DB.prepare('UPDATE users SET ub_skip=1 WHERE id=?').bind(me.id).run(); if (msg) await tg(env, 'deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id }); return answer('Больше не предложим. Включить можно в профиле.'); }
  if (d.startsWith('em:') && String(me.id) === env.ADMIN_ID) {
    const [, k, id] = d.split(':'); if (!SLOTS[k] || !/^\d{5,25}$/.test(id)) return answer();
    await setEmoji(env, k, id); await edit(`${SLOTS[k][0]} <b>Эмодзи заменён</b>\n\nТеперь он стоит на месте «${SLOTS[k][1]}» во всех сообщениях бота.`, [[app(env, 'Все эмодзи', '?admin=emoji')]]); return answer();
  }
  if (d === 'no') { await edit('Приглашение отклонено.'); return answer(); }
  if (d.startsWith('ac:')) {
    const o = await E.byLink(env, d.slice(3));
    if (!o) return answer('Эта ссылка больше не действует.', true);
    const r = await E.accept(env, me, o);
    if (r.error) return answer(r.error, true);
    if (!r.dup) later(both(env, r.flame));
    await edit(...lit(env, o, r.flame));
    return answer();
  }
  if (d.startsWith('rq:')) {
    const from = Number(d.slice(3)), asked = await env.DB.prepare('SELECT 1 x FROM sent WHERE uid=? AND k=?').bind(me.id, 'rq:' + from).first(), u = asked && await E.getUser(env, from);
    if (!u) return answer('Этот запрос уже не действует.', true);
    const r = await E.accept(env, me, u); if (r.error) return answer(r.error, true);
    if (!r.dup) later(both(env, r.flame));
    await edit(...lit(env, u, r.flame));
    return answer();
  }
  if (d.startsWith('ck:')) {
    const f = await E.myFlame(env, d.slice(3), me.id);
    if (!f) return answer('Этот огонёк уже завершён.', true);
    const r = await checkin(env, f, me);
    return answer(r.done ? `День засчитан! Серия: ${days(r.flame.streak)}` : 'Вы отметились. Теперь очередь второго.');
  }
  return answer();
}

/* Отметка руками: сообщаем второму, один раз в день */
export async function checkin(env, f, me) {
  const r = await E.mark(env, f, me.id, Date.now(), 'manual'), today = E.local(Date.now(), f.tz).day;
  f = r.flame;
  const p = await E.getUser(env, E.other(f, me.id));
  if (r.first && p?.notify && !p.blocked && await once(env, p.id, `ck:${f.id}:${today}`)) await say(env, p.id, r.completed
    ? `🔥 ${esc(me.first_name)} тоже на месте. День засчитан, серия: ${days(f.streak)}.`
    : `🔥 <b>${esc(me.first_name)} уже отметился(-лась)</b>\n\nОсталось вам, чтобы день засчитался.`,
    [r.completed ? [app(env, 'Открыть огонёк', '?f=' + f.id)] : [{ text: '🔥 Отметиться', callback_data: 'ck:' + f.id }]]);
  return { flame: f, done: f.last_day >= today };
}

async function onInline(env, q) {
  const me = await E.touchUser(env, q.from), bot = (await botInfo(env)).username;
  const top = await env.DB.prepare("SELECT MAX(streak) n, COUNT(*) c FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(me.id).first();
  const kb = { inline_keyboard: [[{ text: '🔥 Зажечь огонёк', url: inviteUrl(bot, me) }]] };
  const art = (id, title, description, text) => ({ type: 'article', id, title, description, input_message_content: { message_text: text, parse_mode: 'HTML' }, reply_markup: kb });
  const results = [art('invite', 'Позвать держать огонёк', 'Отправит приглашение в этот чат', `🔥 <b>${esc(me.first_name)} зовёт вас держать огонёк</b>\n\nОтмечайтесь оба каждый день, и серия будет расти.`)];
  if (top.n) results.push(art('brag', `Похвастаться: ${days(top.n)}`, 'Без имени второго участника', `🔥 <b>${days(top.n)} подряд</b>\n\nСтолько горит мой самый долгий огонёк. Попробуем так же?`));
  return tg(env, 'answerInlineQuery', { inline_query_id: q.id, results, is_personal: true, cache_time: 10 });
}

/* ---- подключение к личному аккаунту ---- */
async function saveConn(env, c) {
  await env.DB.prepare('INSERT INTO biz(id,uid,enabled,rights,updated) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET enabled=?3, rights=?4, updated=?5')
    .bind(c.id, c.user.id, c.is_enabled ? 1 : 0, JSON.stringify(c.rights || {}), Date.now()).run();
}
async function onBizConn(env, c) {
  await E.touchUser(env, c.user); await saveConn(env, c);
  if (!c.is_enabled) return say(env, c.user.id, 'Бот отключён от аккаунта. Огоньки остались, теперь отмечайтесь руками.');
  await E.syncName(env, c.user.id);
  return say(env, c.user.id, `✅ <b>Бот подключён к аккаунту</b>\n\nТеперь переписка в выбранных чатах засчитывается сама: день закрыт, когда написали оба.` + (c.rights?.can_edit_name ? '\n\nМожно включить огонёк рядом с вашим именем.' : '\n\nЧтобы показывать огонёк рядом с именем, разрешите боту менять имя.'), [[app(env, 'Настроить', '?tab=me')]]);
}
async function onBizMessage(env, m) {
  if (m.chat?.type !== 'private' || !m.from || m.is_from_offline || m.sender_business_bot) return;
  let c = await env.DB.prepare('SELECT * FROM biz WHERE id=?').bind(m.business_connection_id).first();
  if (!c) {
    const r = await tg(env, 'getBusinessConnection', { business_connection_id: m.business_connection_id });
    if (!r.ok) return;
    await E.touchUser(env, r.result.user); await saveConn(env, r.result);
    c = { id: r.result.id, uid: r.result.user.id, enabled: r.result.is_enabled, rights: JSON.stringify(r.result.rights || {}) };
  }
  if (!c.enabled || (m.from.id !== c.uid && m.from.id !== m.chat.id)) return;
  if (m.from.id === c.uid && parse(m.text) && JSON.parse(c.rights || '{}').can_reply) await dotCommand(env, c, m);
  const f = await E.pairFlame(env, c.uid, m.chat.id);
  if (!f) return;
  if (!c.seen || Date.now() - c.seen > 6e5) await env.DB.prepare('UPDATE biz SET seen=? WHERE id=?').bind(Date.now(), c.id).run();
  await E.seenMsg(env, f, E.local(m.date * 1000, f.tz).day, 'b' + c.uid);
  await E.mark(env, f, m.from.id, m.date * 1000, 'business');
}
/* Команда превращается в ответ прямо в переписке; если изменить сообщение нельзя, ответ уходит следом */
async function dotCommand(env, c, m) {
  if (!await claim(env, c.uid, m.chat.id, m.date, m.text)) return;
  const r = await run(env, c.uid, m.chat.id, m.text, m.date); if (!r) return;
  const base = { business_connection_id: c.id, chat_id: m.chat.id, text: r.text, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: r.label, url: r.url }]] } };
  /* Премиум-эмодзи в чужом чате разрешены не всем, поэтому рядом всегда есть обычный вариант */
  const { map } = await emojis(env), nice = { ...base, text: paint(esc(r.text), map), parse_mode: 'HTML' }, id = { message_id: m.message_id };
  for (const [method, body] of [...(nice.text.includes('<tg-emoji') ? [['editMessageText', { ...nice, ...id }]] : []), ['editMessageText', { ...base, ...id }], ['sendMessage', base]]) if ((await tg(env, method, body)).ok) return;
}
