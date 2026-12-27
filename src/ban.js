import { L as $t, T as $T } from './lang.js';
/* Блокировка: владелец закрывает человеку доступ к сервису и может вернуть его.
   Огоньки не гаснут, а встают на паузу: серия у друга не пропадает */
import { tg, say, app, esc, days } from './tg.js';
import * as E from './engine.js';
import * as L from './live.js';
import { ubCall, isAdmin } from './userbot.js';
export const CLOSED = $t('Владелец закрыл вам доступ.');
export const banned = async (env, uid) => !!await env.DB.prepare('SELECT 1 FROM bans WHERE uid=?').bind(uid).first();
const quiet = async (t, p) => { try { return await p; } catch (e) { console.warn('ban', t, e.message); } };
const home = (env, f) => [[app(env, $t('Открыть Серийчика'), f ? '?f=' + f.id : '')]];

export async function ban(env, uid) {
  const u = await E.getUser(env, uid); if (!u) return $t('Человек не найден.'); if (isAdmin(env, uid)) return $t('Владельца и администраторов заблокировать нельзя.');
  const now = Date.now(), r = await env.DB.prepare('INSERT OR IGNORE INTO bans(uid,ts) VALUES(?,?)').bind(uid, now).run(); if (!r.meta.changes) return $t('Этот человек уже заблокирован.');
  /* Держать чужой вход в Telegram у того, кому закрыли доступ, нельзя: выходим и убираем огонёк у имени */
  const had = u.ub_on; if (had) await quiet('logout', ubCall(env, uid, 'logout', { force: true }));
  if (u.live) await quiet('live', L.setStatus(env, u, false));
  for (const x of (await env.DB.prepare('SELECT uid FROM bios WHERE peer=?').bind(uid).all()).results) await quiet('bio', L.dropBio(env, x.uid));
  if (u.name_tag) { await env.DB.prepare('UPDATE users SET show_name=0 WHERE id=?').bind(uid).run(); await quiet('name', E.syncName(env, uid, true)); }
  const fs = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).all()).results;
  await env.DB.batch([env.DB.prepare("UPDATE flames SET status='paused', ended=?2 WHERE (a=?1 OR b=?1) AND status='active'").bind(uid, now), env.DB.prepare('DELETE FROM raffle WHERE uid=? AND place IS NULL').bind(uid), env.DB.prepare('UPDATE biz SET enabled=0 WHERE uid=?').bind(uid)]);
  await quiet('say', say(env, uid, () => [$t`<b>Владелец закрыл вам доступ</b> 🚫\n\nСерийчик для вас больше не работает.${fs.length ? $t(' Ваши огоньки на паузе, друзья об этом узнают.') : ''}${had ? $t('\n\nИз вашего аккаунта Telegram Серийчик вышел.') : ''}`]));
  /* С этой минуты бот ему не пишет: ни напоминаний, ни рассылок */
  await env.DB.prepare('UPDATE users SET blocked=1 WHERE id=?').bind(uid).run();
  for (const f of fs) {
    const p = await E.getUser(env, E.other(f, uid)); if (!p) continue;
    await quiet('name', E.syncName(env, p.id)); if (p.ub_on) await quiet('tags', ubCall(env, p.id, 'restyle'));
    if (!p.blocked) await quiet('friend', say(env, p.id, () => [$t`<b>${esc(u.first_name)}: доступ закрыт</b> 🚫\n\nВладелец заблокировал этого пользователя в сервисе. ${f.streak ? $t`Ваш огонёк на паузе, серия ${days(f.streak)} не сгорит.` : $t('Ваш огонёк на паузе.')} Если доступ вернут, он продолжится с того же места.`, home(env)]));
  }
  return null;
}

export async function unban(env, uid) {
  const b = await env.DB.prepare('DELETE FROM bans WHERE uid=? RETURNING ts').bind(uid).first(); if (!b) return $t('Этот человек не заблокирован.');
  const u = await E.getUser(env, uid); if (!u) return null; const now = Date.now(), back = [];
  await env.DB.prepare('UPDATE users SET blocked=0 WHERE id=?').bind(uid).run();
  for (const f of (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='paused'").bind(uid).all()).results) {
    /* Друг тоже под блокировкой: огонёк ждёт и его */
    if (await banned(env, E.other(f, uid))) continue;
    /* Дни паузы не считаются пропущенными */
    const skip = E.local(now, f.tz).day - E.local(f.ended || b.ts, f.tz).day;
    const r = await env.DB.prepare("UPDATE OR IGNORE flames SET status='active', ended=NULL, last_day=last_day+? WHERE id=? AND status='paused'").bind(Math.max(0, skip), f.id).run(); if (r.meta.changes) back.push(f);
  }
  for (const x of (await env.DB.prepare('SELECT id FROM biz WHERE uid=?').bind(uid).all()).results) { const r = await tg(env, 'getBusinessConnection', { business_connection_id: x.id }); if (r.ok) await env.DB.prepare('UPDATE biz SET enabled=? WHERE id=?').bind(r.result.is_enabled ? 1 : 0, x.id).run(); }
  await quiet('say', say(env, uid, () => [$t`<b>Доступ снова открыт</b> 🔥\n\nСерийчик снова работает для вас.${back.length ? $t(' Огоньки продолжаются с того же места.') : ''}`, home(env)]));
  for (const f of back) {
    const p = await E.getUser(env, E.other(f, uid)); if (!p) continue;
    await quiet('name', E.syncName(env, p.id)); if (p.ub_on) await quiet('tags', ubCall(env, p.id, 'restyle'));
    if (!p.blocked) await quiet('friend', say(env, p.id, () => [$t`<b>${esc(u.first_name)} снова в Серийчике</b> 🔥\n\nДоступ вернули. ${f.streak ? $t`Серия ${days(f.streak)} цела` : $t('Огонёк на месте')}, напишите друг другу сегодня.`, home(env, f)]));
  }
  return null;
}

/* Сообщения боту от того, кому закрыли доступ. true — ответили, дальше не идём */
export async function refused(env, up) {
  const q = up.callback_query, m = up.message, who = (q || up.inline_query || up.pre_checkout_query || up.business_connection)?.from || up.business_connection?.user || (m?.chat.type === 'private' ? m.from : null);
  if (!who || who.is_bot || !await banned(env, who.id)) return false;
  if (q) await tg(env, 'answerCallbackQuery', { callback_query_id: q.id, text: $T(CLOSED), show_alert: true });
  else if (up.inline_query) await tg(env, 'answerInlineQuery', { inline_query_id: up.inline_query.id, results: [], is_personal: true, cache_time: 10 });
  else if (up.pre_checkout_query) await tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: up.pre_checkout_query.id, ok: false, error_message: $T(CLOSED) });
  else if (m) {
    /* Возврат звёзд и условия Telegram требует показывать всем, кто платил */
    if (m.successful_payment || m.refunded_payment || /^\/(paysupport|terms|privacy)\b/.test(m.text || '')) return false;
    await tg(env, 'sendMessage', { chat_id: who.id, text: $t('<b>Владелец закрыл вам доступ</b> 🚫'), parse_mode: 'HTML' });
  }
  return true;
}
