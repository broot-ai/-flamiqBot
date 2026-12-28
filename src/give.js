import { L as $t } from './lang.js';
/* Игрушки в подарок: администратор дарит человеку или делает одноразовую ссылку. Без звёзд и без очков */
import { tg, say, rid, app } from './tg.js';
import * as M from './msgs.js';
import * as E from './engine.js';
import * as Toys from './toys.js';
import { botInfo, appUrl } from './bot.js';
import { isToy } from '../public/toylist.js';
export const isCode = c => typeof c === 'string' && /^[A-Za-z0-9]{20}$/.test(c);
const LIVE = 500, row = (env, c) => env.DB.prepare('SELECT * FROM toygifts WHERE code=?').bind(c).first(), has = (env, uid, k) => env.DB.prepare('SELECT 1 FROM toys WHERE uid=? AND k=?').bind(uid, k).first();
const url = async (env, c) => appUrl(await botInfo(env), 'gift_' + c);
export async function list(env) {
  const l = (await env.DB.prepare('SELECT g.*, u.first_name name, u.username, f.first_name fname FROM toygifts g LEFT JOIN users u ON u.id=g.uid LEFT JOIN users f ON f.id=g.fo ORDER BY g.created DESC, g.code LIMIT 200').all()).results;
  return { list: await Promise.all(l.map(async g => ({ code: g.code, k: g.k, wish: g.wish, off: !!g.off, created: g.created, took: g.took, fo: g.fo, fname: g.fname, who: g.uid ? { id: g.uid, name: g.name, username: g.username } : null, link: await url(env, g.code) }))) };
}
export async function make(env, me, { k, n, wish, to }) {
  if (!isToy(k)) return { error: $t('Такой игрушки нет.') }; const w = String(wish ?? '').replace(/\s+/g, ' ').trim().slice(0, 140), now = Date.now();
  if ((await env.DB.prepare('SELECT COUNT(*) n FROM toygifts WHERE uid IS NULL AND off=0').first()).n >= LIVE) return { error: $t('Слишком много ссылок ждут хозяев. Отключите лишние.') };
  const add = (c, fo) => env.DB.prepare('INSERT INTO toygifts(code,k,wish,fo,by,created) VALUES(?,?,?,?,?,?)').bind(c, k, w, fo, me.id, now);
  if (to !== undefined) {
    const u = await E.getUser(env, Number(to) || 0); if (!u) return { error: $t('Такого человека нет в Seriychik.') };
    if (await has(env, u.id, k)) return { error: $t('У этого человека уже есть такая игрушка.') };
    if (await env.DB.prepare('SELECT 1 FROM toygifts WHERE fo=? AND k=? AND uid IS NULL AND off=0').bind(u.id, k).first()) return { error: $t('Такой подарок уже ждёт этого человека.') };
    const c = rid(20); await add(c, u.id).run(); const r = await say(env, u.id, () => [M.toyGift((...x) => app(env, ...x), c, w)]).catch(() => null); return { sent: !!r?.ok, made: [] };
  }
  const q = Math.max(1, Math.min(20, Math.floor(Number(n)) || 1)), codes = Array.from({ length: q }, () => rid(20)); await env.DB.batch(codes.map(c => add(c, null))); return { made: await Promise.all(codes.map(c => url(env, c))) };
}
export const drop = (env, c) => env.DB.prepare('UPDATE toygifts SET off=1 WHERE code=? AND uid IS NULL').bind(String(c)).run();
/* Подарок лично для человека, который он ещё не открыл */
export const waiting = async (env, uid) => (await env.DB.prepare('SELECT code FROM toygifts WHERE fo=? AND uid IS NULL AND off=0 AND NOT EXISTS(SELECT 1 FROM toys t WHERE t.uid=toygifts.fo AND t.k=toygifts.k) ORDER BY created LIMIT 1').bind(uid).first())?.code || null;
/* Что внутри, до открытия не говорим */
export async function peek(env, uid, c) {
  const g = isCode(c) && await row(env, c); if (!g) return { state: 'none' };
  if (g.uid === uid) return { state: 'mine', k: g.k, wish: g.wish }; if (g.uid) return { state: 'taken' }; if (g.off || (g.fo && g.fo !== uid)) return { state: 'none' };
  if (await has(env, uid, g.k)) return { state: 'have', k: g.k }; return { state: 'new', wish: g.wish };
}
/* Одна ссылка — один подарок: забирает только тот, чья запись прошла первой */
export async function take(env, uid, c) {
  if (!isCode(c)) return { state: 'none' }; const now = Date.now();
  const [r] = await env.DB.batch([env.DB.prepare('UPDATE toygifts SET uid=?1, took=?2 WHERE code=?3 AND uid IS NULL AND off=0 AND (fo IS NULL OR fo=?1) AND NOT EXISTS(SELECT 1 FROM toys WHERE toys.uid=?1 AND toys.k=toygifts.k)').bind(uid, now, c),
    env.DB.prepare('INSERT OR IGNORE INTO toys(uid,k,ts,worn) SELECT uid, k, ?2, 0 FROM toygifts WHERE code=?3 AND uid=?1 AND took=?2').bind(uid, now, c)]);
  const s = await peek(env, uid, c); if (r.meta.changes === 1 && !(await Toys.mine(env, uid)).on) await Toys.wear(env, uid, s.k); return { ...s, toys: await Toys.mine(env, uid) };
}
/* Готовое сообщение с картинкой и кнопкой: администратор сам выбирает, кому его отправить */
export async function card(env, me, c) {
  const g = isCode(c) && await row(env, c); if (!g || g.uid || g.off || g.fo) return { error: $t('Эта ссылка больше не действует.') }; const pic = env.PUBLIC_URL + '/toy/gift.jpg';
  const r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result: { type: 'photo', id: 'g-' + c, photo_url: pic, thumbnail_url: pic, photo_width: 1200, photo_height: 900, caption: $t('Вам подарок от Серийчика 🎁 Откройте коробку и заберите игрушку. Она достанется только одному.'), reply_markup: { inline_keyboard: [[{ text: $t('🎁 Открыть подарок'), url: await url(env, c) }]] } } });
  return r.ok ? { id: r.result.id } : { error: $t('Telegram не принял карточку. Попробуйте ещё раз.') };
}

