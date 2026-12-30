import { L as $t } from './lang.js';
/* Профиль человека в Telegram для администраторов. Есть username — обычная ссылка; нет — кнопка по ID, если человек не закрыл её в настройках Telegram.
   Закрытое не обходим: можно только попросить написать самому */
import { tg, say, esc, once } from './tg.js';
import { getUser } from './engine.js';
/* Свежий username и разрешение на ссылку спрашиваем у самого Telegram */
export async function wayTo(env, u) {
  const r = await tg(env, 'getChat', { chat_id: u.id }), c = r.ok && r.result?.id ? r.result : null, name = c ? c.username || null : u.username || null;
  if (c && name !== (u.username || null)) await env.DB.prepare('UPDATE users SET username=? WHERE id=?').bind(name, u.id).run();
  if (name) return { username: name, url: `https://t.me/${name}` }; return c?.has_private_forwards ? { closed: true } : { url: `tg://user?id=${u.id}` };
}
const open = url => ({ text: 'Профиль в Telegram', url });
export async function button(env, u) { const w = await wayTo(env, u); return w.url ? [open(w.url)] : [{ text: 'Попросить написать', callback_data: 'pw:' + u.id }]; }
/* Кнопка по ID работает только в сообщении, поэтому из админки присылаем её в чат с ботом */
export async function send(env, me, uid) {
  const u = await getUser(env, uid); if (!u) return { error: $t('Такого человека нет в Seriychik.') }; const w = await wayTo(env, u); if (w.username) return { username: w.username }; if (w.closed) return { closed: true };
  const r = await tg(env, 'sendMessage', { chat_id: me.id, text: `<b>${esc(u.first_name || 'Без имени')}</b>\n\nНажмите кнопку, чтобы открыть профиль.`, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[open(w.url)]] } });
  if (r.ok) return { sent: true }; return /PRIVACY|BUTTON_USER/i.test(r.description || '') ? { closed: true } : { error: $t('Telegram не принял сообщение. Попробуйте ещё раз.') };
}
/* Просьба написать: только по нажатию администратора и не чаще раза в неделю */
export async function ask(env, me, uid) {
  const u = await getUser(env, uid); if (!u) return { error: $t('Такого человека нет в Seriychik.') }; const a = await wayTo(env, me); if (!a.username) return { error: $t('Сначала поставьте себе username в Telegram: иначе человеку некуда писать.') };
  if (u.blocked) return { error: $t('Человек остановил бота, сообщение не дойдёт.') }; if (!await once(env, u.id, 'pw:' + Math.floor(Date.now() / 6048e5))) return { error: $t('На этой неделе его уже просили.') };
  const r = await say(env, u.id, () => [$t('<b>Команда Seriychik хочет с вами связаться</b> 👋\n\nУ вас нет username, поэтому сами мы написать не можем. Если не против, напишите нам.'), [[{ text: $t('Написать'), url: `https://t.me/${a.username}` }]]]);
  return r.ok ? { asked: true } : { error: $t('Сообщение не дошло.') };
}
