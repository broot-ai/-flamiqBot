import { L as $t, T as $T } from './lang.js';
/* «Рассказать о Серийчике»: личная ссылка, материалы и отправка в Telegram с кнопкой. Новый человек по такой ссылке засчитается тому, кто поделился */
import { tg, esc } from './tg.js';
import { link } from './ads.js';
import { rules, mine } from './clips.js';
import { art } from './art.js';
import { KIT, REEL, btnOf } from '../public/prdata.js';
export async function state(env, me) { const url = await link(env, me); return { link: url, came: (await env.DB.prepare('SELECT COUNT(*) n FROM refs WHERE by=?').bind(me.id).first()).n, clips: await mine(env, me.id) }; }
export async function card(env, me, k) {
  const x = k === 'reel' ? REEL : KIT.find(x => x.k === k && x.send); if (!x) return { error: $t('Такого шаблона нет.') };
  const at = `${env.PUBLIC_URL}/`, url = await link(env, me) + (x.to ? '-' + x.to : ''), file = x === REEL ? art('gif/reel') : 'prkit/' + x.k, still = x === REEL ? art('msg/reel') : 'prkit/' + x.k;
  let c = $T(x.c); if (x === REEL) { const r = await rules(env); if (!r.on) return { error: $t('Сейчас новые ролики не принимаем.') }; }
  const more = { id: 'pr-' + x.k, caption: esc(c), parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: $T(btnOf(x)), url }]] } };
  const result = x.d ? { type: 'mpeg4_gif', mpeg4_url: at + file + '.mp4', mpeg4_width: x.w, mpeg4_height: x.h, mpeg4_duration: x.d, thumbnail_url: at + still + '.jpg', thumbnail_mime_type: 'image/jpeg', ...more } : { type: 'photo', photo_url: at + file + '.jpg', thumbnail_url: at + file + '.jpg', photo_width: x.w, photo_height: x.h, ...more };
  const r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result }); return r.ok ? { id: r.result.id } : { error: $t('Telegram не принял сообщение. Попробуйте ещё раз.') };
}
/* Скачать файл: Telegram просит эти заголовки */
export async function file(env, path) {
  const m = /^\/s\/pr\/([a-z0-9]{2,8}(?:-(?:ru|en|de|fr))?)\.(png|jpg|gif|mp4)$/.exec(path); if (!m) return null;
  const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/prkit/${m[1]}.${m[2]}`)); if (!r.ok) return new Response('no', { status: 404 });
  const h = new Headers(r.headers); h.set('content-disposition', `attachment; filename="seriychik-${m[1]}.${m[2]}"`); h.set('access-control-allow-origin', 'https://web.telegram.org'); return new Response(r.body, { headers: h });
}
