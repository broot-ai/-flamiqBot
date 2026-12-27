import { L as $t, T as $T, dates } from './lang.js';
import { art } from './art.js';
import { tg, say, esc, app } from './tg.js';
import { meta, botInfo, appUrl } from './bot.js';
import { channel } from './channel.js';
import { isAdmin, isOwner } from './userbot.js';
import { markup } from './mail.js';
import { raffleText, raffleDay } from '../public/zov.js';
/* Розыгрыш Telegram Premium. Условия два: подписка на канал и хотя бы один горящий огонёк с другом. Каждый голос за канал добавляет шансы.
   Перед выбором победителей подписка, огонёк и голоса каждого проверяются заново. Организаторы не участвуют */
export const RID = 'premium-2026', PRIZES = 3, MONTHS = 3, VOTE = 2;
export const CHAN = 'https://t.me/TvoySeriychik', BOOST = 'https://t.me/boost/TvoySeriychik';
const KEY = 'raffle:' + RID, END = Date.UTC(2027, 0, 9, 17), PART = 15;
const load = async env => { const raw = await meta(env, KEY); return { raw, c: { end: END, done: 0, ...JSON.parse(raw || '{}') } }; };
/* Пишем, только если настройки за это время никто не поменял: два расписания не выберут победителей дважды */
async function save(env, raw, c) {
  const v = JSON.stringify(c), r = raw == null ? await env.DB.prepare('INSERT OR IGNORE INTO meta(k,v) VALUES(?,?)').bind(KEY, v).run() : await env.DB.prepare('UPDATE meta SET v=? WHERE k=? AND v=?').bind(v, KEY, raw).run();
  return r.meta.changes === 1;
}
export const chances = boosts => 1 + VOTE * Math.max(0, boosts || 0);

/* true — подписан, false — нет, null — Telegram не ответил */
async function subscribed(env, id, uid) {
  const r = await tg(env, 'getChatMember', { chat_id: id, user_id: uid });
  if (r.ok) return ['creator', 'administrator', 'member'].includes(r.result.status) || r.result.status === 'restricted' && !!r.result.is_member;
  return /user not found|PARTICIPANT|USER_ID_INVALID/i.test(r.description || '') ? false : null;
}
async function votes(env, id, uid) {
  const r = await tg(env, 'getUserChatBoosts', { chat_id: id, user_id: uid }); if (!r.ok) { console.warn('boosts', r.error_code, r.description); return null; }
  const now = Date.now() / 1000; return (r.result.boosts || []).filter(b => !b.expiration_date || b.expiration_date > now).length;
}
/* 2 — есть горящий огонёк, 1 — огонёк есть, но ещё не горит или погас, 0 — нет ни одного */
async function flame(env, uid) { const r = await env.DB.prepare("SELECT COUNT(*) n, COALESCE(MAX(streak),0) s FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).first(); return r.s > 0 ? 2 : r.n ? 1 : 0; }
const mine = (env, uid) => env.DB.prepare('SELECT * FROM raffle WHERE rid=? AND uid=?').bind(RID, uid).first();
const count = env => env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(1+?*boosts),0) w FROM raffle WHERE rid=? AND ok=1').bind(VOTE, RID).first();

export async function state(env, me) {
  const { c } = await load(env), ch = await channel(env), org = isAdmin(env, me.id), row = await mine(env, me.id), over = c.done > 0 || Date.now() >= c.end;
  const [sub, b] = ch.id && !over ? await Promise.all([subscribed(env, ch.id, me.id), votes(env, ch.id, me.id)]) : [null, null];
  if (row && b != null && b !== row.boosts && !over) await env.DB.prepare('UPDATE raffle SET boosts=? WHERE rid=? AND uid=?').bind(b, RID, me.id).run();
  const boosts = b ?? row?.boosts ?? 0, all = await count(env), url = appUrl(await botInfo(env), 'premium');
  const won = c.done ? (await env.DB.prepare('SELECT r.uid, r.place, u.first_name name FROM raffle r LEFT JOIN users u ON u.id=r.uid WHERE r.rid=? AND r.place IS NOT NULL ORDER BY r.place').bind(RID).all()).results : [];
  return { end: c.end, over, done: !!c.done, prizes: PRIZES, months: MONTHS, vote: VOTE, title: ch.title || $t('Канал Seriychik'), chan: CHAN, boost: BOOST, sub, flame: await flame(env, me.id), boosts, joined: !!row, org, chances: chances(boosts), people: all.n, tickets: all.w,
    share: 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent($t`Разыгрывают ${PRIZES} Telegram Premium на ${MONTHS} месяца 🎁 Участвуй тоже`), winners: won.map(w => ({ place: w.place, name: w.name || $t('Участник'), me: w.uid === me.id })),
    ...(org && { admin: { owner: isOwner(env, me.id), votes: ch.id ? b != null : false, list: (await env.DB.prepare('SELECT r.uid id, r.boosts, r.place, u.first_name name, u.username FROM raffle r LEFT JOIN users u ON u.id=r.uid WHERE r.rid=? ORDER BY r.place IS NULL, r.place, r.ts DESC LIMIT 200').bind(RID).all()).results } }) };
}
export async function join(env, me) {
  const { c } = await load(env); if (c.done || Date.now() >= c.end) return $t('Розыгрыш уже закончился.'); if (isAdmin(env, me.id)) return $t('Организаторы в розыгрыше не участвуют.');
  const ch = await channel(env); if (!ch.id) return $t('Розыгрыш ещё готовится. Загляните позже.');
  const s = await subscribed(env, ch.id, me.id); if (s === null) return $t('Telegram не ответил. Попробуйте ещё раз.'); if (!s) return $t('Сначала подпишитесь на канал.');
  const f = await flame(env, me.id); if (f < 2) return f ? $t('Ваш огонёк пока не горит. Напишите сегодня друг другу, и он загорится.') : $t('Нужен хотя бы один огонёк. Зажгите его с другом.');
  await env.DB.prepare('INSERT OR IGNORE INTO raffle(rid,uid,ts,boosts) VALUES(?,?,?,?)').bind(RID, me.id, Date.now(), await votes(env, ch.id, me.id) || 0).run(); return null;
}
/* Карточка «Позвать»: гифка, текст и кнопка в розыгрыш. Человек сам выбирает, кому её отправить */
export async function card(env, me) {
  const { c } = await load(env), over = c.done || Date.now() >= c.end, at = `${env.PUBLIC_URL}/${art('prem/share')}`;
  const caption = over ? $t`<b>Розыгрыш ${PRIZES} Telegram Premium</b> 🎁\n\nПосмотрите, кто выиграл.` : markup(dates($T(raffleText(raffleDay(c.end)))));
  const save = async file => tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result: { ...file, id: 'raffle', caption, parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: over ? $t('Смотреть итоги') : $t('🎁 Участвовать'), url: appUrl(await botInfo(env), 'premium') }]] } } });
  /* Гифку Telegram не принял — отправим её первый кадр картинкой */
  let r = await save({ type: 'mpeg4_gif', mpeg4_url: at + '.mp4?4', mpeg4_width: 720, mpeg4_height: 720, mpeg4_duration: 6, thumbnail_url: at + '-s.jpg?4', thumbnail_mime_type: 'image/jpeg' }); if (!r.ok) r = await save({ type: 'photo', photo_url: at + '.jpg?4', thumbnail_url: at + '-s.jpg?4', photo_width: 720, photo_height: 720 });
  return r.ok ? { id: r.result.id } : null;
}
/* Владелец меняет время итогов. now — подвести их сейчас */
export const endsAt = async env => { const { c } = await load(env); return c.done || Date.now() >= c.end ? 0 : c.end; };
export async function setEnd(env, end, now) {
  const { raw, c } = await load(env); if (c.done) return $t('Итоги уже подведены.'); if (Date.now() >= c.end) return $t('Победителей уже выбирают.');
  end = now ? Date.now() : Number(end); if (!now && (!Number.isFinite(end) || end < Date.now() + 10 * 6e4 || end > Date.now() + 90 * 864e5)) return $t('Выберите время не раньше чем через 10 минут и не позже чем через 90 дней.');
  return await save(env, raw, { ...c, end }) ? null : $t('Не сохранилось. Попробуйте ещё раз.');
}
/* Честный жребий: случайное число от системы, без перекоса от деления */
function dice(n) { const top = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; }
export function pick(list, n, roll = dice) {
  const pool = list.map(x => ({ ...x, w: chances(x.boosts) })), out = [];
  while (out.length < n && pool.length) { let r = roll(pool.reduce((a, x) => a + x.w, 0)), i = 0; while (r >= pool[i].w) r -= pool[i++].w; out.push(...pool.splice(i, 1)); }
  return out;
}
/* Раз в минуту. После конца сначала проверяем всех порциями, потом выбираем */
export async function draw(env) {
  const { raw, c } = await load(env); if (c.done) return; const ch = await channel(env);
  /* Один раз проверяем, что Telegram отдаёт боту подписку и голоса */
  if (ch.id && !await meta(env, 'raffle:probe')) { const id = Number(env.ADMIN_ID), a = await tg(env, 'getChatMember', { chat_id: ch.id, user_id: id }), b = await tg(env, 'getUserChatBoosts', { chat_id: ch.id, user_id: id }); await env.DB.prepare("INSERT OR IGNORE INTO meta(k,v) VALUES('raffle:probe',?)").bind([a, b].map(r => r.ok ? 'ok' : r.description || $t('нет ответа')).join(' | ')).run(); }
  if (Date.now() < c.end) return;
  const l = (await env.DB.prepare('SELECT * FROM raffle WHERE rid=? AND chk=0 ORDER BY tries, ts LIMIT ?').bind(RID, PART).all()).results;
  if (l.length) {
    for (const x of l) {
      const s = ch.id ? await subscribed(env, ch.id, x.uid) : null, b = s ? await votes(env, ch.id, x.uid) : null;
      /* Telegram молчит: пробуем ещё, после пятого раза верим последней удачной проверке */
      if ((s === null || s && b === null) && x.tries < 4) { await env.DB.prepare('UPDATE raffle SET tries=tries+1 WHERE rid=? AND uid=?').bind(RID, x.uid).run(); continue; }
      await env.DB.prepare('UPDATE raffle SET chk=1, ok=?, boosts=? WHERE rid=? AND uid=?').bind(s === false || isAdmin(env, x.uid) || await flame(env, x.uid) < 2 ? 0 : 1, b ?? x.boosts, RID, x.uid).run();
    }
    return;
  }
  const win = pick((await env.DB.prepare('SELECT uid, boosts FROM raffle WHERE rid=? AND ok=1').bind(RID).all()).results, PRIZES);
  if (!await save(env, raw, { ...c, done: Date.now() })) return;
  for (const [i, w] of win.entries()) await env.DB.prepare('UPDATE raffle SET place=? WHERE rid=? AND uid=?').bind(i + 1, RID, w.uid).run();
  const A = app(env, $t('Открыть итоги'), 'premium'), rows = [];
  for (const [i, w] of win.entries()) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(w.uid).first(), r = await say(env, w.uid, () => [$t`<b>Вы выиграли Telegram Premium на ${MONTHS} месяца!</b> 🎉\n\nОрганизатор подарит его вам в Telegram. Ничего платить и никуда вводить данные не нужно.`, [[A]]]);
    rows.push($t`${i + 1}. <a href="tg://user?id=${w.uid}">${esc(u?.first_name || $t('Участник'))}</a>${u?.username ? ` @${esc(u.username)}` : ''}, шансов: ${w.w}${r.ok ? '' : $t(' (сообщение не дошло)')}`);
  }
  await say(env, Number(env.ADMIN_ID), () => [win.length ? $t`<b>Розыгрыш закончился, победители выбраны</b> 🎁\n\n${rows.join('\n')}\n\nОткройте профиль каждого и подарите Telegram Premium на ${MONTHS} месяца.` : $t('<b>Розыгрыш закончился</b>\n\nНи одного участника с подпиской на канал и горящим огоньком.'), [[A]]]);
}
