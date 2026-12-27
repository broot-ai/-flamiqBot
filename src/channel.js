import { L as $t } from './lang.js';
import { tg, esc } from './tg.js';
import { meta, botInfo } from './bot.js';
import { isAdmin as admins } from './userbot.js';
/* Канал Seriychik. Обязательную подписку включает только владелец; проверить подписку Telegram даёт, если бот — администратор канала */
const LINK = 'https://t.me/+ZcAPeDtwB5FkYjMy';
const read = async env => ({ link: LINK, id: null, title: null, must: false, ...JSON.parse(await meta(env, 'channel') || '{}') });
const put = (env, c) => env.DB.prepare("INSERT INTO meta(k,v) VALUES('channel',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify(c)).run();
export const channel = read;
const passed = new Map(), isIn = m => ['creator', 'administrator', 'member'].includes(m?.status) || m?.status === 'restricted' && !!m.is_member;
const isAdmin = async (env, id) => { const b = await botInfo(env); const r = await tg(env, 'getChatMember', { chat_id: id, user_id: b.id || Number(env.BOT_TOKEN.split(':')[0]) }); return r.ok && r.result.status === 'administrator'; };

/* Нужно ли просить подписку. Если проверить нельзя, пропускаем: сбой канала не должен закрывать приложение всем */
export async function gate(env, uid, fresh) {
  if (admins(env, uid)) return null;
  const c = await read(env); if (!c.must || !c.id) return null;
  const k = c.id + ':' + uid; if (!fresh && passed.get(k) > Date.now()) return null;
  const r = await tg(env, 'getChatMember', { chat_id: c.id, user_id: uid });
  /* Участника нет — это отказ, остальные ошибки — сбой проверки */
  if (!r.ok ? !/user not found|PARTICIPANT|USER_ID_INVALID/i.test(r.description || '') : isIn(r.result)) { if (r.ok) { if (passed.size > 5000) passed.clear(); passed.set(k, Date.now() + 6e5); } return null; }
  passed.delete(k); return c;
}
export const gateMsg = (c, back = '') => ({ c: [$t('<h3>Подпишитесь на канал Seriychik</h3>'), $t('<p>После этого всё откроется, а ваши огоньки останутся на месте.</p>'), [[{ text: $t('Открыть канал'), url: c.link, style: 'primary' }], [{ text: $t('Я подписался'), callback_data: ('sub:' + back).slice(0, 64), style: 'success' }]], $t('<footer>Я сделал бота для вас полностью бесплатным. Оплатить его можно простой подпиской на канал ❤️</footer>')] });

/* Канал запоминаем, когда владелец делает бота администратором. Уже подключённый канал сам не меняется:
   бота могут добавить и в другие. Чтобы сменить, владелец пересылает боту пост из нового */
const isLogs = (env, id) => String(id) === String(env.LOGS || '');
export async function onChannel(env, u) {
  if (isLogs(env, u.chat.id)) return false; const c = await read(env), st = u.new_chat_member.status;
  if (st === 'administrator' && String(u.from?.id) === env.ADMIN_ID && (!c.id || c.id === u.chat.id)) { await put(env, { ...c, id: u.chat.id, title: u.chat.title || '' }); return true; }
  if (c.id === u.chat.id && st !== 'administrator') await put(env, { ...c, id: null, must: false });
  return false;
}
/* Запасной путь: владелец переслал боту пост из канала */
export async function fromPost(env, chat) {
  if (isLogs(env, chat.id) || !await isAdmin(env, chat.id)) return false;
  await put(env, { ...await read(env), id: chat.id, title: chat.title || '' }); return true;
}
export async function channelAdmin(env, must) {
  let c = await read(env), error = null;
  if (c.id && !await isAdmin(env, c.id)) { c = { ...c, id: null, must: false }; await put(env, c); }
  if (must === true && !c.id) error = $t('Сначала сделайте бота администратором канала.');
  else if (typeof must === 'boolean' && must !== c.must) { c.must = must; await put(env, c); }
  return { ready: !!c.id, title: c.title, must: c.must, link: c.link, add: `https://t.me/${(await botInfo(env)).username}?startchannel&admin=invite_users`, error };
}
export const okMsg = title => $t`✅ <b>Канал подключён</b>\n\n${esc(title)}\n\nОбязательная подписка пока выключена. Включить можно в админке.`;
