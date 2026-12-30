import { L as $t, guess, speak, speakTo, turn, langOf } from './lang.js';
import { eraseBot } from './guard.js'; import * as Soul from './soul.js';
import { refused, banned } from './ban.js';
import { answerBio } from './live.js';
import { quit } from './mail.js';
import { isNew, openedOne } from './grow.js';
import { tg, say, sayFire, edit as editMsg, once, esc, days, app, sha, hookSecret, emojis, paint, SLOTS, tell } from './tg.js';
import * as E from './engine.js';
import * as AI from './ai.js';
import * as M from './msgs.js';
import { both } from './api.js';
import { list, claim, parse, run } from './commands.js';
import { setEmoji } from './emoji.js';
import { act, board, kindOf } from './points.js';
import * as G from './gifts.js';
import * as Toys from './toys.js';
import * as Goods from './goods.js';
import { showStickers } from './stickers.js';
import { treeUrl } from './tree.js';
import { isAdmin } from './userbot.js';
import { gate, gateMsg, onChannel, fromPost, okMsg } from './channel.js';

export const inviteUrl = (bot, u) => `https://t.me/${bot}?start=i_${u.link}`;
export const shareUrl = (bot, u) => 'https://t.me/share/url?url=' + encodeURIComponent(inviteUrl(bot, u)) + '&text=' + encodeURIComponent($t('Давай держать огонёк 🔥 Каждый день без пропусков'));

/* Прямая ссылка на приложение работает, если в BotFather включён Main Mini App, иначе ведём через бота */
export const appUrl = (b, p = '') => b.app ? `https://t.me/${b.username}?startapp${p ? '=' + p : ''}` : `https://t.me/${b.username}?start=${p || 'app'}`;
export const profileUrl = async (env, u) => appUrl(await botInfo(env), 'p_' + await E.slugOf(env, u));

export async function meta(env, k) { return (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v; }
const setMeta = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, v).run();
export const botInfo = async env => JSON.parse(await meta(env, 'bot') || '{}');

const SETUP = '6';
const menu = () => [['flames', $t('Мои огоньки')], ['create', $t('Позвать друга')], ['awards', $t('Очки, задания и награды')], ['tree', $t('Моя ёлка')], ['gifts', $t('Подарить другу подарок')], ['stickers', $t('Анимированные стикеры')], ['business', $t('Автоматический учёт и огонёк в имени')], ['userbot', $t('Огонёк у имён друзей')], ['commands', $t('Команды через точку в чатах')], ['privacy', $t('Какие данные хранятся')], ['help', $t('Как это работает')]].map(([command, description]) => ({ command, description }));
const menuButton = env => ({ type: 'web_app', text: $t('Огоньки'), web_app: { url: env.PUBLIC_URL + '/' } });
/* Человек выбрал язык сам: меню и кнопка в чате с ботом говорят на нём, даже если Telegram на другом */
export const menuFor = (env, uid, l) => speak(l, () => Promise.all([tg(env, 'setMyCommands', { commands: menu(), scope: { type: 'chat', chat_id: uid } }), tg(env, 'setChatMenuButton', { chat_id: uid, menu_button: menuButton(env) })]));
/* Бот сам прописывает вебхук, команды и кнопку меню, как только появляется BOT_TOKEN */
export async function ensureSetup(env, refresh) {
  if (!env.BOT_TOKEN) return false;
  const want = SETUP + ':' + (await sha(env.BOT_TOKEN + env.PUBLIC_URL)).slice(0, 16), done = await meta(env, 'setup') === want;
  if (done && !refresh) return true;
  const me = await tg(env, 'getMe'); if (!me.ok) return `getMe: ${me.error_code} ${me.description}`;
  await setMeta(env, 'bot', JSON.stringify({ username: me.result.username, biz: !!me.result.can_connect_to_business, inline: !!me.result.supports_inline_queries, app: !!me.result.has_main_web_app }));
  if (done) return true;
  const hook = await tg(env, 'setWebhook', { url: env.PUBLIC_URL + '/tg', secret_token: await hookSecret(env), max_connections: 40, allowed_updates: ['message', 'callback_query', 'inline_query', 'my_chat_member', 'business_connection', 'business_message', 'pre_checkout_query'] });
  if (!hook.ok) return `setWebhook: ${hook.error_code} ${hook.description}`;
  /* Без кода языка — для всех остальных, на русском */
  for (const l of ['ru', 'en', 'de', 'fr']) await speak(l, async () => {
    const x = l === 'ru' ? {} : { language_code: l }; await tg(env, 'setMyCommands', { commands: menu(), ...x });
    await tg(env, 'setMyShortDescription', { short_description: $t('Огонёк на двоих: держите серию каждый день'), ...x }); await tg(env, 'setMyDescription', { description: $t('Огонёк на двоих. Отмечайтесь оба каждый день, и серия растёт. Пропустили день — огонёк гаснет.'), ...x });
  });
  await speak('ru', () => tg(env, 'setChatMenuButton', { menu_button: menuButton(env) }));
  await setMeta(env, 'setup', want);
  return true;
}

export async function onUpdate(env, up, later = p => p) {
  if (up.business_message) return onBizMessage(env, up.business_message, later);
  const fresh = await env.DB.prepare('INSERT OR IGNORE INTO updates(id,ts) VALUES(?,?)').bind(up.update_id, Date.now()).run();
  if (!fresh.meta.changes) return;
  try {
    { const who = Object.values(up).find(x => x?.from || x?.user), u = who && (who.from || who.user); if (u) turn(await langOf(env, u.id) || guess(u.language_code)); }
    if (await refused(env, up)) return;
    if (up.message) await onMessage(env, up.message);
    else if (up.callback_query) await onCallback(env, up.callback_query, later);
    else if (up.pre_checkout_query) await (Goods.isBill(up.pre_checkout_query.invoice_payload) ? Goods : Toys.isBill(up.pre_checkout_query.invoice_payload) ? Toys : G).preCheckout(env, up.pre_checkout_query);
    else if (up.inline_query) await onInline(env, up.inline_query);
    else if (up.business_connection) await onBizConn(env, up.business_connection);
    else if (up.my_chat_member?.chat.type === 'channel') { if (await onChannel(env, up.my_chat_member)) await tell(env, () => [okMsg(up.my_chat_member.chat.title), [[app(env, $t('Открыть админку'), '?admin=1')]]]); }
    else if (up.my_chat_member?.chat.type === 'private') await env.DB.prepare('UPDATE users SET blocked=? WHERE id=? AND id NOT IN (SELECT uid FROM bans)').bind(up.my_chat_member.new_chat_member.status === 'kicked' ? 1 : 0, up.my_chat_member.chat.id).run();
  } catch (e) {
    /* Telegram пришлёт событие ещё раз */
    await env.DB.prepare('DELETE FROM updates WHERE id=?').bind(up.update_id).run();
    throw e;
  }
}

async function onMessage(env, m) {
  if (m.chat.type !== 'private' || !m.from || m.from.is_bot) return;
  if (m.successful_payment) return (Goods.isBill(m.successful_payment.invoice_payload) ? Goods : Toys.isBill(m.successful_payment.invoice_payload) ? Toys : G).onPaid(env, m);
  if (m.refunded_payment || m.gift || m.unique_gift) return;
  if (m.contact) return; /* номер пришёл из входа в приложении */
  const me = await E.touchUser(env, m.from, true), bot = (await botInfo(env)).username;
  if (m.forward_origin?.type === 'channel' && String(me.id) === env.ADMIN_ID) return await fromPost(env, m.forward_origin.chat) ? say(env, me.id, okMsg(m.forward_origin.chat.title), [[app(env, $t('Открыть админку'), '?admin=1')]]) : say(env, me.id, $t('Бот ещё не администратор этого канала. Добавьте его и перешлите пост снова.'));
  /* Владелец присылает премиум-эмодзи и выбирает, что им заменить */
  const own = String(me.id) === env.ADMIN_ID && !/^\//.test(m.text || '') && ((m.entities || []).find(e => e.type === 'custom_emoji')?.custom_emoji_id || m.sticker?.custom_emoji_id);
  if (own) return say(env, me.id, $t('<b>Что заменить этим эмодзи?</b>\n\nОн появится во всех сообщениях бота.'), Object.entries(SLOTS).map(([k, [g, t]]) => ({ text: `${g} ${t}`, callback_data: `em:${k}:${own}` })).reduce((a, x, i) => (i % 2 ? a.at(-1).push(x) : a.push([x]), a), []));
  const [cmd, arg] = (m.text || '').trim().split(/\s+/), c = cmd.split('@')[0];
  /* Поддержку по оплате и условия Telegram требует показывать всем, кто может платить */
  if (c === '/paysupport') return say(env, me.id, M.paySupport(env.ADMIN_ID));
  if (c === '/terms') return say(env, me.id, M.terms());
  if (await AI.fromHuman(env, m)) return;
  if (c === '/start' && /^soul_\w{20}$/.test(arg || '')) return Soul.bind(env, me, arg.slice(5), bot);
  if (c !== '/privacy') { const g = await gate(env, me.id); if (g) return say(env, me.id, gateMsg(g, c === '/start' && /^i_\w{16}$/.test(arg || '') ? arg : '')); }
  if (c === '/start' && arg?.startsWith('i_')) return showInvite(env, me, arg.slice(2));
  if (c === '/start' && arg?.startsWith('p_')) return say(env, me.id, $t('Откройте профиль в приложении.'), [[app(env, $t('Открыть профиль'), '?p=' + encodeURIComponent(arg.slice(2)))]]);
  if (c === '/start' && /^t_[A-Za-z0-9]{10}$/.test(arg || '')) return say(env, me.id, $t('Вас позвали нарядить ёлку 🎄'), [[app(env, $t('Открыть ёлку'), '?t=' + arg.slice(2))]]);
  if (c === '/start' && arg === 'how') return say(env, me.id, $t('Огонёк горит, пока вы пишете друг другу. Посмотрите, что будет, если замолчать.'), [[app(env, $t('Как это работает'), '?how=1')]]);
  const A = (...x) => app(env, ...x), share = () => shareUrl(bot, me);
  if (c === '/commands') return say(env, me.id, M.commands(A, list()));
  if (c === '/awards') return say(env, me.id, M.awardsMsg(A, await board(env, me), await mineAwards(env, me.id)));
  if (c === '/gifts') return say(env, me.id, await giftFriends(env, me));
  if (c === '/tree') { const u = await treeUrl(env, me); return say(env, me.id, M.treeMsg(A, u, 'https://t.me/share/url?url=' + encodeURIComponent(u) + '&text=' + encodeURIComponent($t('Это моя ёлка 🎄 Повесь на неё подарок')))); }
  if (c === '/stickers') return showStickers(env, me.id);
  if (c === '/create') return say(env, me.id, M.create(inviteUrl(bot, me), share()));
  if (c === '/flames') return say(env, me.id, await flamesMsg(env, me));
  if (c === '/business') return say(env, me.id, M.business(A, bot));
  if (c === '/userbot') return say(env, me.id, M.userbot(A));
  if (c === '/privacy') return say(env, me.id, M.privacy(A));
  if (c === '/stats' && isAdmin(env, me.id)) {
    const q = async (s, ...a) => (await env.DB.prepare(s).bind(...a).first()).n, d = Date.now();
    const [u, un, f, av, ac, bz, b] = [await q('SELECT COUNT(*) n FROM users'), await q('SELECT COUNT(*) n FROM users WHERE created>?', d - 864e5), await q("SELECT COUNT(*) n FROM flames WHERE status='active' AND streak>0"), await q("SELECT ROUND(AVG(streak),1) n FROM flames WHERE status='active' AND streak>0"), await q('SELECT COUNT(DISTINCT uid) n FROM activity WHERE ts>?', d - 864e5), await q('SELECT COUNT(DISTINCT uid) n FROM biz WHERE enabled=1'), await botInfo(env)];
    return say(env, me.id, M.statsMsg(A, { u, un, f, av, ac, bz, biz: b.biz, inline: b.inline }));
  }
  /* Обычный вопрос словами: отвечает Серийчик AI */
  if (m.text && c[0] !== '/') return AI.inChat(env, me, m.text);
  return say(env, me.id, M.help(A, share()));
}
/* Список огоньков: кто сегодня уже был и кнопка в строке, если вас ещё ждут */
export async function flamesMsg(env, me) {
  const rows = (await env.DB.prepare("SELECT f.*, p.first_name pname, p.id pid FROM flames f JOIN users p ON p.id=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE (f.a=?1 OR f.b=?1) AND f.status='active' ORDER BY f.streak DESC LIMIT 20").bind(me.id).all()).results;
  const l = await Promise.all(rows.map(async f => { const t = E.local(Date.now(), f.tz), was = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, t.day).all()).results.map(x => x.uid); return { id: f.id, name: f.pname || $t('Друг'), streak: f.streak, me: was.includes(me.id), peer: was.includes(f.pid), left: 1440 - t.min }; }));
  return M.flames((...x) => app(env, ...x), l, shareUrl((await botInfo(env)).username, me));
}

const mineAwards = async (env, uid) => (await env.DB.prepare('SELECT n FROM awards WHERE uid=?').bind(uid).all()).results.map(x => x.n);
/* Подарок из чата: сначала друг, потом подарок, потом счёт */
async function giftFriends(env, me) {
  const l = (await env.DB.prepare("SELECT f.id, f.streak, p.first_name name FROM flames f JOIN users p ON p.id=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE (f.a=?1 OR f.b=?1) AND f.status='active' ORDER BY f.streak DESC LIMIT 10").bind(me.id).all()).results;
  return M.giftFriends((...x) => app(env, ...x), l, shareUrl((await botInfo(env)).username, me));
}
async function showInvite(env, me, token) {
  const o = await E.byLink(env, token);
  if (!o) return say(env, me.id, $t('Эта ссылка больше не действует. Попросите друга прислать новую.'));
  if (o.id === me.id) return say(env, me.id, $t('Это ваша собственная ссылка. Отправьте её другу.'));
  const f = await E.pairFlame(env, me.id, o.id);
  if (f) return say(env, me.id, $t`У вас с ${esc(o.first_name)} уже есть огонёк: ${days(f.streak)}.`, [[app(env, $t('Открыть огонёк'), '?f=' + f.id)]]);
  await openedOne(env, o.id, me.id); return say(env, me.id, M.invite(o.first_name, token, await isNew(env, me)));
}

/* Нажали «Зажечь»: отвечаем сразу, всё остальное потом */
const fired = (env, me, peer, f, answer) => Promise.all([answer($t('Огонёк зажжён 🔥')), sayFire(env, me.id, $t`<b>Огонёк зажжён</b> 🔥\n\nТеперь вы держите его вместе: вы и ${esc(peer.first_name)}. Первый день уже засчитан.`, [[app(env, $t('🔥 Открыть огонёк'), '?f=' + f.id)]])]);
async function onCallback(env, q, later) {
  const me = await E.touchUser(env, q.from, true), d = q.data || '', msg = q.message;
  const answer = (text, alert) => tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!alert });
  const A = (...x) => app(env, ...x), edit = (m, rows) => editMsg(env, msg, m, rows);
  if (d.startsWith('sub:')) {
    if (await gate(env, me.id, true)) return answer($t('Подписки пока не видно. Откройте канал и нажмите «Подписаться».'), true);
    await answer($t('Спасибо!')); if (msg) await tg(env, 'deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id });
    return onMessage(env, { chat: { id: me.id, type: 'private' }, from: q.from, text: '/start ' + d.slice(4) });
  }
  if (d.startsWith('pl:')) { const t = await (await import('./poll.js')).vote(env, me.id, d, msg); return answer(t || $t('Эта кнопка больше не работает.'), !t); }
  /* Защита аккаунта работает и без подписки */
  if (d.startsWith('sf:')) {
    const [, uid, id] = d.split(':'), own = /^\d{1,15}$/.test(uid) && await E.pairFlame(env, me.id, Number(uid)); if (!own) return answer($t('Эта кнопка больше не работает.'), true);
    const { ubCall } = await import('./userbot.js'), r = await ubCall(env, Number(uid), 'shield', { do: 'fkick', from: me.id, id: String(id || '').slice(0, 20) }); if (r.fail) return answer(r.fail, true);
    await edit(r.test ? $t('<b>Кнопка работает</b> 🛡\n\nЭто была проверка, никого не выгнали. При настоящей тревоге чужой вход закроется.') : $t('<b>Чужой вход закрыт</b> 🛡\n\nСпасибо, что помогли. Позвоните другу: пусть сменит облачный пароль.')); return answer();
  }
  if (d.startsWith('sk:') || d === 'sh:keep') {
    const { ubCall } = await import('./userbot.js'), keep = d === 'sh:keep', r = await ubCall(env, me.id, 'shield', keep ? { do: 'keep' } : { do: 'kick', id: d.slice(3) }); if (r.fail) return answer(r.fail, true); if (r.test) { await edit($t('<b>Кнопка работает</b> 🛡\n\nЭто была проверка, никого не выгнали. При настоящей тревоге чужой вход закроется.'), [[app(env, $t('Открыть защиту'), '?go=shield')]]); return answer(); }
    await edit(keep ? $t('<b>Защита остаётся включённой</b> 🛡') : $t('<b>Чужой вход закрыт</b> 🛡\n\nТеперь смените облачный пароль: Настройки, Конфиденциальность, Облачный пароль. Никому не говорите код входа, даже «поддержке».'), [[app(env, $t('Открыть защиту'), '?go=shield')]]); return answer();
  }
  if (d !== 'no') { const g = await gate(env, me.id); if (g) { await say(env, me.id, gateMsg(g, d.startsWith('ac:') ? 'i_' + d.slice(3) : '')); return answer(); } }
  if (d === 'nopromo') { await env.DB.prepare('UPDATE users SET ub_skip=1 WHERE id=?').bind(me.id).run(); if (msg) await tg(env, 'deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id }); return answer($t('Больше не предложим. Включить можно в профиле.')); }
  if (d.startsWith('em:') && String(me.id) === env.ADMIN_ID) {
    const [, k, id] = d.split(':'); if (!SLOTS[k] || !/^\d{5,25}$/.test(id)) return answer();
    await setEmoji(env, k, id); await edit($t`${SLOTS[k][0]} <b>Эмодзи заменён</b>\n\nТеперь он стоит на месте «${SLOTS[k][1]}» во всех сообщениях бота.`, [[app(env, $t('Все эмодзи'), '?admin=emoji')]]); return answer();
  }
  if (d.startsWith('go:') && String(me.id) === env.ADMIN_ID) { const [, k, id] = d.split(':'), ok = await G.settleGift(env, id, k === 'y'); if (ok) await edit(k === 'y' ? $t('Отмечено: подарок дошёл.') : $t('Звёзды возвращаются покупателю.')); return answer(ok ? '' : $t('Уже решено')); }
  if (d.startsWith('pw:') && isAdmin(env, me.id)) { const r = await (await import('./contact.js')).ask(env, me, Number(d.slice(3)) || 0); return answer(r.error || $t('Попросили. Если человек напишет, увидите его профиль.'), true); }
  if (d === 'ps:off') { await (await import('./soulpass.js')).stop(env, me.id); if (msg) await tg(env, 'editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: (msg.reply_markup?.inline_keyboard || []).filter(r => !r.some(b => b.callback_data === d)) } }); return answer($t('Больше ничего не передам.'), true); }
  if (d === 'nm:1' || d === 'nm:0') {
    const off = d === 'nm:1'; await quit(env, me.id, off); const kb = msg?.reply_markup?.inline_keyboard?.map(r => r.map(b => b.callback_data === d ? { text: off ? $t('Присылать снова') : $t('Не присылать такое'), callback_data: off ? 'nm:0' : 'nm:1' } : b));
    if (kb) await tg(env, 'editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: kb } }); return answer(off ? $t('Больше не пришлём. Напоминания о ваших огоньках останутся.') : $t('Хорошо, будем присылать новости.'), true);
  }
  if (d.startsWith('bo:')) {
    const [, k, uid, ts] = d.split(':'), r = await answerBio(env, me, Number(uid), k === 'y', ts); if (!r) return answer($t('Этот запрос уже не действует.'), true);
    await edit(k === 'y' ? $t('<b>Вы разрешили</b> 🔥\n\nДруг может показывать ваш огонёк в своём описании.') : $t('Не разрешено. Ваш огонёк в описании друга не появится.'), k === 'y' ? [[{ text: $t('Запретить'), callback_data: `bo:n:${uid}:${ts}` }]] : []); return answer();
  }
  if (d === 'gifts') { await edit(await giftFriends(env, me)); return answer(); }
  if (d.startsWith('gf:')) {
    const f = await E.myFlame(env, d.slice(3), me.id); if (!f) return answer($t('Этот огонёк уже завершён.'), true);
    await edit(M.giftList(A, (await E.getUser(env, E.other(f, me.id)))?.first_name, f.id, await G.catalog(env))); return answer();
  }
  if (d.startsWith('gb:')) {
    const [, fid, gift] = d.split(':'), f = await E.myFlame(env, fid, me.id); if (!f) return answer($t('Этот огонёк уже завершён.'), true);
    const o = await G.order(env, me, f, gift); if (o.error) return answer(o.error, true);
    const r = await tg(env, 'sendInvoice', { chat_id: me.id, ...o.bill }); return answer(r.ok ? '' : $t('Telegram не создал счёт. Попробуйте ещё раз.'), !r.ok);
  }
  if (d === 'no') { await edit($t('Приглашение отклонено.')); return answer(); }
  if (d.startsWith('ac:')) {
    const o = await E.byLink(env, d.slice(3));
    if (!o) return answer($t('Эта ссылка больше не действует.'), true);
    const r = await E.accept(env, me, o, f => fired(env, me, o, f, answer));
    if (r.error) return answer(r.error, true);
    if (r.dup) await answer($t('Этот огонёк уже горит 🔥')); else later(both(env, r.flame));
    await edit(M.lit(A, o.first_name, r.flame, false, r.gift));
    return;
  }
  if (d.startsWith('rq:')) {
    const from = Number(d.slice(3)), asked = await env.DB.prepare('SELECT 1 x FROM sent WHERE uid=? AND k=?').bind(me.id, 'rq:' + from).first(), u = asked && await E.getUser(env, from);
    if (!u) return answer($t('Этот запрос уже не действует.'), true);
    const r = await E.accept(env, me, u, f => fired(env, me, u, f, answer)); if (r.error) return answer(r.error, true);
    if (r.dup) await answer($t('Этот огонёк уже горит 🔥')); else later(both(env, r.flame));
    await edit(M.lit(A, u.first_name, r.flame, false, r.gift));
    return;
  }
  if (d.startsWith('ck:') || d.startsWith('cl:')) {
    const f = await E.myFlame(env, d.slice(3), me.id);
    if (!f) return answer($t('Этот огонёк уже завершён.'), true);
    const r = await checkin(env, f, me);
    /* Из списка обновляем список, из одиночного сообщения — его само */
    const p = await E.getUser(env, E.other(r.flame, me.id)), min = 1440 - E.local(Date.now(), r.flame.tz).min;
    await edit(d[1] === 'l' ? await flamesMsg(env, me) : r.done ? M.dayDone(A, p?.first_name, r.flame) : M.waiting(A, p?.first_name, r.flame, min));
    return answer(r.done ? $t`День засчитан! Серия: ${days(r.flame.streak)}` : $t('Вы отметились. Теперь очередь второго.'));
  }
  return answer();
}

/* Отметка руками: сообщаем второму, один раз в день */
export async function checkin(env, f, me) {
  const r = await E.mark(env, f, me.id, Date.now(), 'manual'), today = E.local(Date.now(), f.tz).day;
  f = r.flame;
  const p = await E.getUser(env, E.other(f, me.id)), A = (...x) => app(env, ...x);
  if (r.first && p?.notify && !p.blocked && await once(env, p.id, `ck:${f.id}:${today}`)) await say(env, p.id, () => [r.completed ? M.dayDone(A, me.first_name, f) : M.friendHere(A, me.first_name, f, 1440 - E.local(Date.now(), f.tz).min)]);
  return { flame: f, done: f.last_day >= today };
}

async function onInline(env, q) {
  const me = await E.touchUser(env, q.from), bot = (await botInfo(env)).username;
  const top = await env.DB.prepare("SELECT MAX(streak) n, COUNT(*) c FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(me.id).first();
  const kb = { inline_keyboard: [[{ text: $t('🔥 Зажечь огонёк'), url: inviteUrl(bot, me) }]] };
  const art = (id, title, description, text) => ({ type: 'article', id, title, description, input_message_content: { message_text: text, parse_mode: 'HTML' }, reply_markup: kb });
  const results = [art('invite', $t('Позвать держать огонёк'), $t('Отправит приглашение в этот чат'), $t`🔥 <b>${esc(me.first_name)} зовёт вас держать огонёк</b>\n\nОтмечайтесь оба каждый день, и серия будет расти.`)];
  if (top.n) results.push(art('brag', $t`Похвастаться: ${days(top.n)}`, $t('Без имени второго участника'), $t`🔥 <b>${days(top.n)} подряд</b>\n\nСтолько горит мой самый долгий огонёк. Попробуем так же?`));
  return tg(env, 'answerInlineQuery', { inline_query_id: q.id, results, is_personal: true, cache_time: 10 });
}

/* ---- подключение к личному аккаунту ---- */
async function saveConn(env, c) {
  await env.DB.prepare('INSERT INTO biz(id,uid,enabled,rights,updated) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET enabled=?3, rights=?4, updated=?5')
    .bind(c.id, c.user.id, c.is_enabled ? 1 : 0, JSON.stringify(c.rights || {}), Date.now()).run();
}
async function onBizConn(env, c) {
  await E.touchUser(env, c.user); await saveConn(env, c);
  if (!c.is_enabled) return say(env, c.user.id, $t('Бот отключён от аккаунта. Огоньки остались, теперь отмечайтесь руками.'));
  await E.syncName(env, c.user.id);
  return say(env, c.user.id, M.connected((...x) => app(env, ...x), c.rights));
}
async function onBizMessage(env, m, later) {
  if (m.chat?.type !== 'private' || !m.from || m.is_from_offline || m.sender_business_bot) return;
  let c = await env.DB.prepare('SELECT * FROM biz WHERE id=?').bind(m.business_connection_id).first();
  if (!c) {
    const r = await tg(env, 'getBusinessConnection', { business_connection_id: m.business_connection_id });
    if (!r.ok) return;
    await E.touchUser(env, r.result.user); await saveConn(env, r.result);
    c = { id: r.result.id, uid: r.result.user.id, enabled: r.result.is_enabled, rights: JSON.stringify(r.result.rights || {}) };
  }
  if (!c.enabled || await banned(env, c.uid) || (m.from.id !== c.uid && m.from.id !== m.chat.id)) return;
  { const s = await Soul.soul(env); if (s.uid && s.uid === c.uid) return later(Soul.talk(env, s, c, m).catch(e => console.warn('soul', String(e?.message).slice(0, 120)))); } /* аккаунт самого Серийчика: с ним разговаривают, поэтому ему нужен текст. У всех остальных он стирается строкой ниже */
  eraseBot(m, m.from.id === c.uid); /* дальше текста уже нет, только своя команда вроде .огонь */
  if (m.from.id === c.uid && parse(m.text) && JSON.parse(c.rights || '{}').can_reply) await dotCommand(env, c, m);
  const f = await E.pairFlame(env, c.uid, m.chat.id);
  if (!f) return;
  if (!c.seen || Date.now() - c.seen > 6e5) await env.DB.prepare('UPDATE biz SET seen=? WHERE id=?').bind(Date.now(), c.id).run();
  await E.seenMsg(env, f, E.local(m.date * 1000, f.tz).day, 'b' + c.uid);
  await E.mark(env, f, m.from.id, m.date * 1000, 'business');
  const k = kindOf(m); await act(env, f, m.from.id, { msg: 1, ...(k && { [k]: 1 }) }, m.date * 1000, 'b' + c.uid);
}
/* Команда превращается в ответ прямо в переписке; если изменить сообщение нельзя, ответ уходит следом */
async function dotCommand(env, c, m) {
  if (!await claim(env, c.uid, m.chat.id, m.date, m.text)) return;
  const r = await speakTo(env, c.uid, () => run(env, c.uid, m.chat.id, m.text, m.date)); if (!r) return;
  const base = { business_connection_id: c.id, chat_id: m.chat.id, text: r.text, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: r.label, url: r.url }]] } };
  /* Премиум-эмодзи в чужом чате разрешены не всем, поэтому рядом всегда есть обычный вариант */
  const { map } = await emojis(env), nice = { ...base, text: paint(esc(r.text), map), parse_mode: 'HTML' }, id = { message_id: m.message_id };
  for (const [method, body] of [...(nice.text.includes('<tg-emoji') ? [['editMessageText', { ...nice, ...id }]] : []), ['editMessageText', { ...base, ...id }], ['sendMessage', base]]) if ((await tg(env, method, body)).ok) return;
}
