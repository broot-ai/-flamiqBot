/* Фото из города. Картинка лежит в хранилище под случайным именем, список знает только хозяин */
import { rid } from './tg.js';
import { L as $t } from './lang.js';
export const MAX = 60, SIZE = 9e5, DAY = 80, ROOM = 9e9;
const url = (env, id) => `${env.PUBLIC_URL}/s/foto/${id}.jpg`;
/* Размер снимка читаем из самого файла, а не со слов телефона */
export function sizeOf(d) { if (!d || d.length < 1000 || d[0] !== 0xff || d[1] !== 0xd8 || d[2] !== 0xff) return null; for (let i = 2; i + 9 < d.length;) { if (d[i] !== 0xff) return null; const m = d[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { const h = d[i + 5] << 8 | d[i + 6], w = d[i + 7] << 8 | d[i + 8]; return w >= 200 && h >= 200 && w <= 2400 && h <= 2400 ? [w, h] : null; } i += 2 + (d[i + 2] << 8 | d[i + 3]); } return null; }
export async function list(env, uid) { return (await env.DB.prepare('SELECT id,ts,w,h FROM photos WHERE uid=? ORDER BY ts DESC, rowid DESC').bind(uid).all()).results.map(p => ({ ...p, url: url(env, p.id) })); }
export async function add(env, uid, d) {
  if (!env.PHOTOS) return { error: $t('Альбом пока не подключён.') }; const s = sizeOf(d); if (!s) return { error: $t('Картинка не подошла.') };
  const now = Date.now(), q = await env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(ts>?2),0) d FROM photos WHERE uid=?1').bind(uid, now - 864e5).first(), all = await env.DB.prepare('SELECT COALESCE(SUM(size),0) s FROM photos').first();
  if (q.n >= MAX) return { error: $t`В альбоме уже ${MAX} фото. Удалите старые, и снова можно снимать.`, full: true }; if (q.d >= DAY) return { error: $t('Сегодня снято слишком много. Попробуйте завтра.') }; if (all.s > ROOM) return { error: $t('Место для фото закончилось. Мы уже знаем и скоро добавим.') };
  const id = rid(24); await env.PHOTOS.put(id, d, { httpMetadata: { contentType: 'image/jpeg' } }); await env.DB.prepare('INSERT INTO photos(id,uid,ts,w,h,size) VALUES(?,?,?,?,?,?)').bind(id, uid, now, s[0], s[1], d.length).run();
  return { photo: { id, ts: now, w: s[0], h: s[1], url: url(env, id) }, left: MAX - q.n - 1 };
}
export async function del(env, uid, id) { const r = await env.DB.prepare('DELETE FROM photos WHERE id=? AND uid=? RETURNING id').bind(String(id || ''), uid).first(); if (r) await env.PHOTOS?.delete(r.id); return !!r; }
/* Человек удаляет свои данные: вместе с ними уходят и снимки */
export async function wipe(env, uid) { const L = (await env.DB.prepare('DELETE FROM photos WHERE uid=? RETURNING id').bind(uid).all()).results.map(p => p.id); if (L.length) await env.PHOTOS?.delete(L); return L.length; }
export async function file(env, id, dl) {
  const o = await env.PHOTOS?.get(id); if (!o) return null;
  return new Response(o.body, { headers: { 'content-type': 'image/jpeg', 'content-length': String(o.size), 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'", 'access-control-allow-origin': 'https://web.telegram.org', ...(dl && { 'content-disposition': 'attachment; filename="seriychik-foto.jpg"' }) } });
}
