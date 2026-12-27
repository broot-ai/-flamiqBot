import { L as $t, T as $T } from './lang.js';
import { tg, say, once, emojis, app, days } from './tg.js';
import * as E from './engine.js';
import * as M from './msgs.js';
/* То, что видно вне приложения: живой эмодзи-статус, папка, огонёк в описании, поздравление в полночь.
   Всё выключено, пока человек не включит сам */

/* ---- живой эмодзи-статус: по самому долгому огоньку. Ставит бот с разрешения человека, вход в аккаунт не нужен ---- */
export const EVENING = 1080; /* с 18:00 по времени огонька */
export async function wantStatus(env, uid, now = Date.now()) {
  const f = await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active' ORDER BY streak DESC, created LIMIT 1").bind(uid).first(); if (!f) return '';
  const t = E.local(now, f.tz); if (!f.streak || f.last_day < t.day - 2) return 'ice';
  return f.last_day < t.day && t.min >= EVENING ? 'kidsad' : 'kid';
}
const putStatus = (env, uid, id) => tg(env, 'setUserEmojiStatus', { user_id: uid, emoji_status_custom_emoji_id: id });
export async function syncStatus(env, u, first) {
  const k = await wantStatus(env, u.id); if (!first && k === (u.live_k ?? null)) return null;
  const { pack } = await emojis(env), id = k ? pack.ids?.[k] : ''; if (id == null) return first ? $t('Набор эмодзи ещё создаётся. Попробуйте через пару минут.') : null;
  const r = await putStatus(env, u.id, id);
  if (r.ok) { await env.DB.prepare('UPDATE users SET live=1, live_k=? WHERE id=?').bind(k, u.id).run(); return null; }
  const d = String(r.description || ''), prem = /premium/i.test(d), no = prem || r.error_code === 403 || /permission|access|denied/i.test(d);
  if (no || first) await env.DB.prepare('UPDATE users SET live=0, live_k=NULL WHERE id=?').bind(u.id).run();
  const why = prem ? $t('Для эмодзи-статуса нужен Telegram Premium.') : no ? $t('Telegram не разрешает боту менять ваш статус. Включите ещё раз и нажмите «Разрешить».') : $t('Telegram не поставил статус. Попробуйте позже.');
  if (no && !first) await say(env, u.id, () => [$t('Живой эмодзи-статус выключился. ') + $T(why), [[app(env, $t('Открыть профиль'), '?tab=me')]]]);
  if (!no) console.warn('status', r.error_code, d); return why;
}
export async function setStatus(env, me, on) {
  if (on) return syncStatus(env, me, true);
  await env.DB.prepare('UPDATE users SET live=0, live_k=NULL WHERE id=?').bind(me.id).run(); if (me.live) await putStatus(env, me.id, ''); return null;
}
export async function liveCron(env) {
  for (const u of (await env.DB.prepare('SELECT * FROM users WHERE live=1').all()).results) await syncStatus(env, u).catch(e => console.warn('status', e.message));
}

/* ---- огонёк в описании: друг разрешает точный текст, отозвать можно в любой момент ---- */
export const bioLine = (n, label) => $t`🔥 ${days(n)} с ${label}`;
export const cleanLabel = s => String(s || '').replace(/[\p{C}·<>@/]/gu, ' ').replace(/\s+/g, ' ').trim();
export const bioOf = (env, uid) => env.DB.prepare('SELECT * FROM bios WHERE uid=?').bind(uid).first();
const nudge = async (env, uid) => { const u = await E.getUser(env, uid); if (u?.ub_on) await (await import('./userbot.js')).ubCall(env, uid, 'bio').catch(e => console.warn('bio', e.message)); };
export async function askBio(env, me, fid, label) {
  const f = await E.myFlame(env, String(fid || ''), me.id); if (!f || !f.streak) return $t('Выберите друга, с которым горит огонёк.');
  label = cleanLabel(label); if (!label || [...label].length > 24) return $t('Впишите имя друга, до 24 символов.'); const peer = E.other(f, me.id), day = Math.floor(Date.now() / 864e5);
  let free = false; for (let i = 0; i < 2 && !free; i++) free = await once(env, me.id, `bio:${peer}:${day}:${i}`); if (!free) return $t('Сегодня вы уже спрашивали дважды. Попробуйте завтра.');
  const ts = Date.now(); await env.DB.prepare('INSERT INTO bios(uid,peer,flame,label,ok,ts) VALUES(?1,?2,?3,?4,0,?5) ON CONFLICT(uid) DO UPDATE SET peer=?2, flame=?3, label=?4, ok=0, ts=?5').bind(me.id, peer, f.id, label, ts).run();
  await nudge(env, me.id); /* прежний текст, если был, убираем */
  const line = bioLine(f.streak, label); await say(env, peer, () => [M.bioAsk((...x) => app(env, ...x), me.first_name, line, me.id, ts.toString(36))]); return null;
}
/* Ответ друга. ts — отметка запроса: старая кнопка не разрешит новый текст */
export async function answerBio(env, me, uid, ok, ts) {
  const r = await env.DB.prepare('SELECT * FROM bios WHERE uid=? AND peer=?').bind(uid, me.id).first(); if (!r || (ts && r.ts.toString(36) !== ts)) return null;
  if (ok) await env.DB.prepare('UPDATE bios SET ok=1 WHERE uid=? AND ts=?').bind(uid, r.ts).run(); else await env.DB.prepare('DELETE FROM bios WHERE uid=? AND ts=?').bind(uid, r.ts).run();
  if (!!r.ok !== ok || !ok) { await nudge(env, uid); if (ok || !r.ok) await say(env, uid, () => [M.bioAnswer((...x) => app(env, ...x), me.first_name, ok)]); } return r;
}
export async function dropBio(env, uid) { await env.DB.prepare('DELETE FROM bios WHERE uid=?').bind(uid).run(); await nudge(env, uid); }

/* ---- поздравление: полночь с 31 декабря на 1 января по часам отправителя ---- */
export function newYear(tz, now = Date.now()) {
  const d = new Date(E.local(now, tz).day * 864e5), g = Date.UTC(d.getUTCFullYear() + 1, 0, 1), t = E.local(g, tz), at = g - ((t.day * 1440 + t.min) * 6e4 - g);
  return { at, open: d.getUTCMonth() === 11 && at - now > 3 * 6e4 };
}
export async function greet(env, me, text, ids) {
  if (!me.ub_on) return $t('Сначала войдите в аккаунт.'); const { at, open } = newYear(me.tz); if (!open) return $t('Запланировать можно с 1 по 31 декабря.');
  text = String(text || '').replace(/\r/g, '').trim(); if (!text) return $t('Напишите поздравление.'); if (text.length > 1000) return $t('Слишком длинно: до 1000 символов.');
  const list = []; for (const id of [...new Set(Array.isArray(ids) ? ids.map(String) : [])].slice(0, 30)) { const f = await E.myFlame(env, id, me.id); if (f) { const p = await E.getUser(env, E.other(f, me.id)); if (p) list.push({ peer: p.id, name: p.first_name || $t('друг') }); } }
  if (!list.length) return $t('Выберите, кого поздравить.');
  const r = await (await import('./userbot.js')).ubCall(env, me.id, 'greet', { text, list, at }); if (r.fail) return r.fail;
  await env.DB.prepare('UPDATE users SET greet_at=?, greet_n=? WHERE id=?').bind(at, r.sent, me.id).run(); return { sent: r.sent, missed: r.missed };
}
export async function ungreet(env, me) {
  const r = await (await import('./userbot.js')).ubCall(env, me.id, 'ungreet'); if (r.fail) return r.fail;
  await env.DB.prepare('UPDATE users SET greet_at=NULL, greet_n=0 WHERE id=?').bind(me.id).run(); return null;
}

/* Что показать в профиле */
export async function extras(env, me) {
  const b = await env.DB.prepare('SELECT b.*, u.first_name name FROM bios b JOIN users u ON u.id=b.peer WHERE b.uid=?').bind(me.id).first(), ny = newYear(me.tz);
  const asks = (await env.DB.prepare('SELECT b.uid, b.label, b.ok, b.ts, u.first_name name, f.streak FROM bios b JOIN users u ON u.id=b.uid JOIN flames f ON f.id=b.flame WHERE b.peer=? ORDER BY b.ok, b.ts DESC').bind(me.id).all()).results;
  return { live: !!me.live, folder: !!me.folder, bio: b && { name: b.name, label: b.label, ok: !!b.ok, flame: b.flame }, asks: asks.map(a => ({ uid: a.uid, name: a.name, ok: !!a.ok, ts: a.ts.toString(36), line: bioLine(a.streak, a.label) })), greet: me.greet_at > Date.now() ? { n: me.greet_n } : null, ny };
}
