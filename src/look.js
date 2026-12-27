import { say, app } from './tg.js';
import { getUser, other } from './engine.js';
import * as M from './msgs.js';
import { GIFTS, item } from '../public/levels.js';
import { unlocked } from './grow.js';
/* Вид общего огонька: персонаж, цвет, имя. Меняет любой из двоих, второй получает сообщение */
export const SKINS = { std: 'Стеклянный', kid: 'С глазами', hood: 'В худи' };
export const HUES = { fire: 'Огненный', gold: 'Золотой', red: 'Алый', pink: 'Розовый', violet: 'Фиолетовый', blue: 'Синий', mint: 'Бирюзовый', green: 'Зелёный', burg: 'Бургунди' };
const NAME = 20, LIMIT = 15;
/* Управляющие и невидимые символы убираем, чтобы имя не ломало сообщения */
const clean = s => [...String(s ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAME).join('').trim();
export async function setLook(env, me, f, body) {
  /* Наряд и фон открывает лучшая серия пары. Пустая строка — снять */
  const gift = body.wear && GIFTS.some(g => g.k === body.wear) && (body.wear === f.wear || await unlocked(env, me.id, body.wear));
  const own = k => { if (!(k in body)) return f[k] ?? null; if (!body[k]) return null; const l = item(body[k], k); return k === 'wear' && gift || l && f.best >= l.d ? body[k] : undefined; }, wear = own('wear'), bg = own('bg');
  if (wear === undefined || bg === undefined) return { error: 'Этот уровень ещё не открыт.' };
  /* Наряды шьём только на огонёк с глазами */
  const skin = body.wear && wear ? 'kid' : body.skin ?? f.skin, hue = body.hue ?? f.hue, title = 'title' in body ? clean(body.title) || null : f.title;
  if (!Object.hasOwn(SKINS, skin) || !Object.hasOwn(HUES, hue)) return { error: 'Такого вида нет. Обновите приложение.' };
  const diff = [title !== f.title && ['Имя', title || 'Огонёк'], skin !== f.skin && ['Персонаж', SKINS[skin]], hue !== f.hue && ['Цвет', HUES[hue]], wear !== (f.wear ?? null) && ['Наряд', wear ? item(wear, 'wear').t : 'снят'], bg !== (f.bg ?? null) && ['Фон', bg ? item(bg, 'bg').t : 'убран']].filter(Boolean);
  if (!diff.length) return { flame: f, same: true };
  /* Каждая правка — сообщение другу, поэтому число правок за сутки ограничено */
  const n = await env.DB.prepare("SELECT COUNT(*) c FROM sent WHERE uid=? AND k LIKE 'lk:%' AND ts>?").bind(me.id, Date.now() - 864e5).first();
  if (n.c >= LIMIT) return { error: 'Сегодня вы уже много раз меняли огонёк. Попробуйте завтра.' };
  await env.DB.batch([env.DB.prepare('UPDATE flames SET skin=?, hue=?, title=?, wear=?, bg=? WHERE id=?').bind(skin, hue, title, wear, bg, f.id),
    env.DB.prepare('INSERT OR IGNORE INTO sent(uid,k,ts) VALUES(?,?,?)').bind(me.id, `lk:${f.id}:${crypto.randomUUID()}`, Date.now())]);
  f = { ...f, skin, hue, title, wear, bg };
  const p = await getUser(env, other(f, me.id));
  if (p && !p.blocked) await say(env, p.id, M.look((...x) => app(env, ...x), me.first_name, f, diff));
  return { flame: f };
}
