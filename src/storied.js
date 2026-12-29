import { say, app, once, esc } from './tg.js';
import { getUser } from './engine.js';
import * as Use from './yearuse.js'; import { season } from './year.js';
/* Кто-то открыл публикацию сторис с нашей картинкой: пишем владельцу. Опубликовал ли человек её, Telegram не сообщает.
   Саму картинку и имена друзей не отправляем: только кто и какой раздел */
const KIND = { fire: 'Огонёк', tree: 'Ёлка', year: 'Итоги года', ad: 'Рекламная картинка' }, PAUSE = 10 * 6e4;
const get = async (env, k) => (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v;
export const noteOn = async env => await get(env, 'stnote') !== '0';
export const setNote = (env, on) => env.DB.prepare("INSERT INTO meta(k,v) VALUES('stnote',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(on ? '1' : '0').run();
export async function storied(env, me, kind) {
  if (!Object.hasOwn(KIND, kind)) return; if (!await once(env, me.id, `st:${kind}:${Math.floor(Date.now() / PAUSE)}`)) return;
  if (kind === 'year') await Use.hit(env, me.id, season(), 'story'); let few = false; for (let i = 0; i < 12 && !few; i++) few = await once(env, me.id, `stn:${Math.floor(Date.now() / 864e5)}:${i}`); if (!few) return; /* не больше 12 сообщений владельцу в сутки с человека */
  await env.DB.prepare("INSERT INTO meta(k,v) VALUES('stories',1) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1").run();
  const own = Number(env.ADMIN_ID); if (!own || !await (kind === 'year' ? Use : { noteOn }).noteOn(env)) return; const o = await getUser(env, own); if (!o || o.blocked) return;
  const n = await get(env, 'stories'), name = esc(me.first_name || 'Без имени');
  await say(env, own, `<b>Новая сторис: ${KIND[kind]}</b> 📸\n\n<a href="tg://user?id=${me.id}">${name}</a>${me.username ? ` (@${esc(me.username)})` : ''} открывает публикацию из приложения.\n\nВсего сторис: ${n}`,
    [[...(me.username ? [{ text: 'Профиль в Telegram', url: `https://t.me/${me.username}` }] : []), app(env, 'В админке', '?admin=u' + me.id)], ...(kind === 'year' ? [[app(env, 'Все итоги', '?admin=year')]] : [])]);
}
