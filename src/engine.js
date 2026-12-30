import { L as $t, guess } from './lang.js';
import * as Grow from './grow.js';
import { ANY, DEF, flameOf } from '../public/nums.js';
import { rid, say, once, esc, days, app, tg } from './tg.js';
import * as M from './msgs.js';
import { give, DAY } from './points.js';
import { giftCron } from './gifts.js';
import { beat } from './stats.js';

export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];
export const MAX_FREEZES = 2, MAX_FLAMES = 50;
const LINK_LIFE = 30 * 864e5;

const fmts = new Map();
export function validTz(tz) { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return typeof tz === 'string' && tz.length < 64; } catch { return false; } }
/* Номер календарного дня и минута суток в нужном часовом поясе */
export function local(ts, tz) {
  let f = fmts.get(tz);
  if (!f) fmts.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  const p = {}; for (const x of f.formatToParts(ts)) p[x.type] = +x.value;
  return { day: Date.UTC(p.year, p.month - 1, p.day) / 864e5, min: p.hour * 60 + p.minute };
}

export const getUser = (env, id) => env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
export async function touchUser(env, u, alive) {
  const now = Date.now();
  await env.DB.batch([...beat(env, u.id, now), env.DB.prepare(`INSERT INTO users(id,first_name,username,link,link_exp,created,seen,tag_num,code) VALUES(?1,?2,?3,?4,?5,?6,?6,'${DEF}',?7)
    ON CONFLICT(id) DO UPDATE SET first_name=?2, username=?3, seen=?6${alive ? ', blocked=0' : ''}`)
    .bind(u.id, (stripTag(u.first_name) || u.username || $t('Без имени')).slice(0, 64), u.username || null, rid(16), now + LINK_LIFE, now, guess(u.language_code))]);
  let me = await getUser(env, u.id);
  if (me.link_exp < now) me = await newLink(env, u.id);
  return me;
}
export async function newLink(env, uid) {
  await env.DB.prepare('UPDATE users SET link=?, link_exp=? WHERE id=?').bind(rid(16), Date.now() + LINK_LIFE, uid).run();
  return getUser(env, uid);
}
export const byLink = (env, t) => /^[A-Za-z0-9]{16}$/.test(t || '') ? env.DB.prepare('SELECT * FROM users WHERE link=? AND link_exp>? AND id NOT IN (SELECT uid FROM bans)').bind(t, Date.now()).first() : null;

export const getFlame = (env, id) => env.DB.prepare('SELECT * FROM flames WHERE id=?').bind(id).first();
export async function myFlame(env, id, uid) {
  const f = await getFlame(env, id);
  return f && f.status === 'active' && (f.a === uid || f.b === uid) ? f : null;
}
export const pairFlame = (env, x, y) => env.DB.prepare("SELECT * FROM flames WHERE a=? AND b=? AND status='active'").bind(Math.min(x, y), Math.max(x, y)).first();
export const other = (f, uid) => f.a === uid ? f.b : f.a;

/* last_day — последний закрытый день: засчитанный, замороженный или потерянный.
   Поэтому засчитать день D можно только из состояния last_day = D-1, и ровно один раз. */
export async function settle(env, f, today) {
  const miss = today - 1 - f.last_day;
  if (miss <= 0) return f;
  const saved = f.streak > 0 && f.freezes >= miss, lost = f.streak > 0 && !saved;
  const r = await env.DB.prepare('UPDATE flames SET last_day=?, streak=?, freezes=? WHERE id=? AND last_day=?')
    .bind(today - 1, saved ? f.streak : 0, saved ? f.freezes - miss : f.freezes, f.id, f.last_day).run();
  if (r.meta.changes) {
    const ins = env.DB.prepare('INSERT OR IGNORE INTO events(flame,day,kind,n,ts) VALUES(?,?,?,?,?)');
    if (saved) await env.DB.batch(Array.from({ length: miss }, (_, i) => ins.bind(f.id, f.last_day + 1 + i, 'frozen', f.streak, Date.now())));
    if (lost) await ins.bind(f.id, today - 1, 'lost', f.streak, Date.now()).run();
    const A = (...x) => app(env, ...x);
    if (saved || lost) for (const uid of [f.a, f.b]) {
      const me = await getUser(env, uid), p = await getUser(env, other(f, uid));
      if (me && !me.blocked && (me.notify || me.remind)) await say(env, uid, () => [saved ? M.frozen(A, p?.first_name, f, f.freezes - miss) : M.lost(A, p?.first_name, f)]);
      if (lost) await syncName(env, uid);
    }
  }
  return advance(env, await getFlame(env, f.id), today);
}

/* Первые 30 минут после полуночи вчерашний день ещё открыт: вечерние сообщения могут прийти с задержкой */
export const GRACE = 30;
export const due = (f, t) => f.last_day < t.day - (t.min < GRACE ? 2 : 1);
/* Закрывает подряд все дни, где отметились оба */
async function advance(env, f, today) {
  for (let day = f.last_day + 1; day <= today; day++) {
    const up = await env.DB.prepare(`UPDATE flames SET streak=streak+1, best=MAX(best,streak+1), last_day=?1,
        freezes=CASE WHEN (streak+1)%7=0 THEN MIN(${MAX_FREEZES},freezes+1) ELSE freezes END
      WHERE id=?2 AND status='active' AND last_day=?1-1 AND (SELECT COUNT(*) FROM activity WHERE flame=?2 AND day=?1)=2`).bind(day, f.id).run();
    if (!up.meta.changes) break;
    f = await getFlame(env, f.id); await onDay(env, f, day);
  }
  return f;
}
/* Возвращает {ok, first, completed, flame}. Повторный вызов безопасен. */
export async function mark(env, f, uid, ts, src) {
  const t = local(Date.now(), f.tz), today = t.day, day = local(ts, f.tz).day;
  if (day > today || day < today - 1) return { ok: false, flame: f };
  f = due(f, t) ? await settle(env, f, today) : await getFlame(env, f.id);
  if (!f || f.status !== 'active' || day <= f.last_day) return { ok: day === today, first: false, completed: false, flame: f };
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO activity(flame,day,uid,src,ts) VALUES(?,?,?,?,?)').bind(f.id, day, uid, src, ts).run(), was = f.last_day;
  f = await advance(env, f, today);
  return { ok: true, first: ins.meta.changes === 1, completed: was < day && f.last_day >= day, flame: f };
}

async function onDay(env, f, day) {
  await env.DB.prepare('INSERT OR IGNORE INTO events(flame,day,kind,n,ts) VALUES(?,?,?,?,?)').bind(f.id, day, 'day', f.streak, Date.now()).run();
  if (day < Grow.Y27 && !f.y26) await env.DB.prepare('UPDATE flames SET y26=1 WHERE id=?').bind(f.id).run();
  if (day === Grow.Y27 && !f.y27) await env.DB.prepare('UPDATE flames SET y27=1 WHERE id=?').bind(f.id).run(); /* «Первый огонёк 2027»: оба отметились именно 1 января */
  for (const uid of [f.a, f.b]) await give(env, uid, `d:${f.a}:${f.b}:${day}`, DAY); /* по паре, а не по огоньку: завершить и зажечь заново ради очков нельзя */
  if (MILESTONES.includes(f.streak)) {
    const ins = env.DB.prepare('INSERT OR IGNORE INTO awards(uid,n,flame,ts) VALUES(?,?,?,?)');
    await env.DB.batch([f.a, f.b].map(u => ins.bind(u, f.streak, f.id, Date.now())));
    for (const uid of [f.a, f.b]) {
      const me = await getUser(env, uid), p = await getUser(env, other(f, uid));
      if (me && !me.blocked && await once(env, uid, `ms:${f.id}:${day}`))
        await say(env, uid, () => [M.award((...x) => app(env, ...x), p?.first_name, f)]);
    }
  }
  for (const uid of [f.a, f.b]) await syncName(env, uid);
}

/* Сообщения считают разные наблюдатели (Business одного, Business другого), поэтому за день берём максимум, а не сумму.
   Если вошёл userbot, Telegram сам отдаёт точное число сообщений и дату первого */
export const seenMsg = (env, f, day, obs) => env.DB.prepare('INSERT INTO counts(flame,day,obs,n) VALUES(?,?,?,1) ON CONFLICT(flame,day,obs) DO UPDATE SET n=n+1').bind(f.id, day, obs).run();
/* «Проверьте на своём чате»: всё, что записано за последний день самого свежего огонька. Текста здесь нет, потому что его нет в базе */
export async function proof(env, me) {
  const l = await env.DB.prepare("SELECT v.flame, v.day FROM activity v JOIN flames f ON f.id=v.flame WHERE (f.a=?1 OR f.b=?1) AND f.status='active' ORDER BY v.day DESC, v.ts DESC LIMIT 1").bind(me.id).first(); if (!l) return { rows: [] };
  const f = await getFlame(env, l.flame), peer = await getUser(env, other(f, me.id)), A = (await env.DB.prepare('SELECT uid, ts FROM activity WHERE flame=? AND day=?').bind(f.id, l.day).all()).results, K = (await env.DB.prepare('SELECT uid, kind, MAX(n) n FROM acts WHERE flame=? AND day=? GROUP BY uid, kind').bind(f.id, l.day).all()).results;
  return { day: l.day, today: l.day === local(Date.now(), f.tz).day, rows: [me.id, peer?.id].filter(Boolean).map(id => ({ name: id === me.id ? null : peer.first_name || $t('Друг'), ts: A.find(x => x.uid === id)?.ts || null, n: Object.fromEntries(K.filter(x => x.uid === id && x.kind !== 'early').map(x => [x.kind, x.n])) })) };
}
export async function stats(env, f) {
  const c = await env.DB.prepare('SELECT SUM(m) n FROM (SELECT MAX(n) m FROM counts WHERE flame=? GROUP BY day)').bind(f.id).first();
  return { msgs: f.tg_total || c?.n || 0, days: Math.max(1, Math.floor((Date.now() - (f.tg_since || f.created)) / 864e5) + 1), exact: !!f.tg_total };
}
export async function slugOf(env, u) {
  if (u.slug) return u.slug; const s = rid(10);
  await env.DB.prepare('UPDATE users SET slug=? WHERE id=? AND slug IS NULL').bind(s, u.id).run(); return (await getUser(env, u.id)).slug;
}
export const bySlug = (env, s) => /^[A-Za-z0-9]{10}$/.test(s || '') ? env.DB.prepare('SELECT * FROM users WHERE slug=? AND id NOT IN (SELECT uid FROM bans)').bind(s).first() : null;

/* lit — сразу после того, как огонёк появился в базе: человек видит ответ, пока считается первый день и меняются имена */
export async function accept(env, me, owner, lit) {
  if (owner.id === me.id) return { error: $t('Это ваша собственная ссылка. Отправьте её другу.') };
  const old = await pairFlame(env, me.id, owner.id);
  if (old) return { flame: old, dup: true };
  for (const id of [me.id, owner.id]) {
    const c = await env.DB.prepare("SELECT COUNT(*) c FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(id).first();
    if (c.c >= MAX_FLAMES) return { error: $t`Больше ${MAX_FLAMES} огоньков одновременно вести нельзя.` };
  }
  /* Зажечь заново с тем же человеком — не чаще трёх раз в сутки: каждый раз ему приходит сообщение */
  const d0 = Math.floor(Date.now() / 864e5), pk = `pair:${Math.min(me.id, owner.id)}:${Math.max(me.id, owner.id)}:${d0}`; let free = false; for (let i = 0; i < 3 && !free; i++) free = await once(env, me.id, `${pk}:${i}`);
  if (!free) return { error: $t('С этим человеком сегодня уже зажигали огонёк несколько раз. Попробуйте завтра.') };
  const fresh = await Grow.isNew(env, me);
  const id = rid(12), now = Date.now(), today = local(now, owner.tz).day;
  const r = await env.DB.prepare('INSERT OR IGNORE INTO flames(id,a,b,tz,last_day,created,inviter,fresh) VALUES(?,?,?,?,?,?,?,?)')
    .bind(id, Math.min(me.id, owner.id), Math.max(me.id, owner.id), owner.tz, today - 1, now, owner.id, fresh ? 1 : 0).run();
  let f = await pairFlame(env, me.id, owner.id);
  if (!r.meta.changes) return { flame: f, dup: true };
  if (lit) try { await lit(f); } catch (e) { console.warn('lit', e.message); }
  /* Приглашение и согласие — взаимное действие, это первый день серии */
  await mark(env, f, owner.id, now, 'start');
  f = (await mark(env, f, me.id, now, 'start')).flame;
  const got = fresh ? await Grow.reward(env, f.id, [me.id, owner.id]) : [];
  await say(env, owner.id, () => [M.lit((...x) => app(env, ...x), me.first_name, f, true, got.includes(owner.id))]);
  return { flame: f, gift: got.includes(me.id) };
}
export async function endFlame(env, f, uid) {
  const r = await env.DB.prepare("UPDATE flames SET status='ended', ended=? WHERE id=? AND status='active'").bind(Date.now(), f.id).run();
  if (!r.meta.changes) return;
  /* Огонёк завершён: каждая общая игрушка возвращается на полку к тому, кто её поставил */
  await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO toys(uid,k,ts,worn) SELECT uid, k, ts, 0 FROM flametoys WHERE flame=?').bind(f.id), env.DB.prepare('DELETE FROM flametoys WHERE flame=?').bind(f.id), env.DB.prepare('UPDATE flames SET toy=NULL WHERE id=?').bind(f.id)]);
  await env.DB.prepare('DELETE FROM bios WHERE flame=?').bind(f.id).run();
  const me = await getUser(env, uid), p = await getUser(env, other(f, uid));
  if (p && !p.blocked) await say(env, p.id, () => [M.ended((...x) => app(env, ...x), me?.first_name, f)]);
  await syncName(env, f.a); await syncName(env, f.b);
}

/* ---- огонёк рядом с именем ---- */
const DIG = ANY, TAIL = new RegExp(`\\s*🔥\\s?${DIG}\\s*$`, 'u'), HEAD = new RegExp(`^\\s*🔥\\s?${DIG}\\s*`, 'u');
export const stripTag = s => String(s || '').replace(TAIL, '').replace(HEAD, '').trim();
/* Вид огонька выбирает сам человек: место в имени и цифры */
export const tagOf = flameOf;
const cut = (s, n) => [...s].slice(0, n).join('');
/* Чистые имя и фамилия + огонёк -> [имя, фамилия] */
export function compose(first, last, tag, pos, none = $t('Друг')) {
  const f = stripTag(first) || none, l = stripTag(last);
  if (!tag) return [f, l]; if (pos === 'start') return [tag + ' ' + cut(f, 52), l]; return [f, l ? cut(l, 52) + ' ' + tag : tag];
}
export const bizOf = (env, uid) => env.DB.prepare('SELECT * FROM biz WHERE uid=? AND enabled=1 ORDER BY updated DESC LIMIT 1').bind(uid).first();
/* 'ok' | 'off' | 'noconn' | 'noright' | 'fail' */
export async function syncName(env, uid, force) {
  const me = await getUser(env, uid);
  if (!me || (!me.show_name && !me.name_tag && !force)) return 'off';
  const top = await env.DB.prepare("SELECT MAX(streak) n FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).first();
  const tag = me.show_name && top?.n > 0 ? tagOf(top.n, me.tag_num) : '';
  if ((me.name_tag || '') === tag && !force) return 'ok';
  const c = await bizOf(env, uid);
  const viaUserbot = async () => {
    const r = await (await import('./userbot.js')).ubCall(env, uid, 'name', { tag, pos: me.tag_pos });
    if (!r.done) return 'fail';
    await env.DB.prepare('UPDATE users SET name_tag=? WHERE id=?').bind(tag || null, uid).run(); return 'ok';
  };
  if (!c) return me.ub_on ? viaUserbot() : 'noconn';
  const cur = await tg(env, 'getBusinessConnection', { business_connection_id: c.id });
  if (!cur.ok) return 'fail';
  if (!cur.result.rights?.can_edit_name) return me.ub_on ? viaUserbot() : 'noright';
  const u = cur.result.user, first = u.first_name || '', last = u.last_name || '', [nf, nl] = compose(first, last, tag, me.tag_pos, 'Seriychik');
  if (first !== nf || last !== nl) {
    const r = await tg(env, 'setBusinessAccountName', { business_connection_id: c.id, first_name: nf, last_name: nl });
    if (!r.ok) return 'fail';
  }
  await env.DB.prepare('UPDATE users SET name_tag=? WHERE id=?').bind(tag || null, uid).run();
  return 'ok';
}

/* Последний шанс: за 2 часа до полуночи огонька пишем тем, кто сегодня молчал. Не чаще раза в день, не ночью
   и не следом за обычным напоминанием */
const LAST = [1320, 1380];
async function lastChance(env, now) {
  const db = env.DB, per = new Map(), tzs = (await db.prepare("SELECT DISTINCT tz FROM flames WHERE status='active' AND streak>0").all()).results;
  for (const { tz } of tzs) {
    const t = local(now, tz); if (t.min < LAST[0] || t.min >= LAST[1]) continue;
    const rows = (await db.prepare(`SELECT f.id, f.streak, u.id uid, u.tz utz, p.id pid, p.first_name pname, p.username,
      EXISTS(SELECT 1 FROM activity x WHERE x.flame=f.id AND x.day=?2 AND x.uid=p.id) peer,
      (u.ub_on OR p.ub_on OR EXISTS(SELECT 1 FROM biz b WHERE b.uid IN (u.id,p.id) AND b.enabled=1)) auto
      FROM flames f JOIN users u ON u.id IN (f.a,f.b) JOIN users p ON p.id=CASE WHEN f.a=u.id THEN f.b ELSE f.a END
      WHERE f.status='active' AND f.streak>0 AND f.tz=?1 AND f.last_day<?2 AND u.remind=1 AND u.blocked=0
      AND NOT EXISTS(SELECT 1 FROM activity x WHERE x.flame=f.id AND x.day=?2 AND x.uid=u.id)
      AND NOT EXISTS(SELECT 1 FROM sent s WHERE s.uid=u.id AND (s.k='last:'||?2 OR (s.k LIKE 'rem:%' AND s.ts>?3))) LIMIT 1000`).bind(tz, t.day, now - 54e5).all()).results;
    for (const r of rows) { const h = local(now, r.utz).min / 60; if (h >= 1 && h < 8) continue; const x = per.get(r.uid) || per.set(r.uid, { day: t.day, left: 1440 - t.min, l: [] }).get(r.uid); x.l.push({ id: r.id, pname: r.pname || $t('Друг'), username: r.username, streak: r.streak, both: !r.peer, auto: !!r.auto }); }
  }
  for (const [uid, x] of per) { if (!await once(env, uid, 'last:' + x.day)) continue; x.l.sort((a, b) => a.both - b.both || b.streak - a.streak); await say(env, uid, () => [M.lastCall((...a) => app(env, ...a), x.l.slice(0, 6), Math.max(0, x.l.length - 6), x.left, x.day)]); }
}
/* ---- по расписанию ---- */
export async function cron(env) {
  const now = Date.now(), db = env.DB;
  const tzs = (await db.prepare("SELECT DISTINCT tz FROM flames WHERE status='active' AND streak>0").all()).results;
  for (const { tz } of tzs) {
    const t = local(now, tz);
    const due = (await db.prepare("SELECT * FROM flames WHERE status='active' AND tz=? AND last_day<? AND streak>0 LIMIT 200").bind(tz, t.day - (t.min < GRACE ? 2 : 1)).all()).results;
    for (const f of due) try { await settle(env, f, t.day); } catch (e) { console.error('settle', f.id, e.message); }
  }
  const utz = (await db.prepare('SELECT DISTINCT tz FROM users WHERE remind=1 AND blocked=0').all()).results;
  for (const { tz } of utz) {
    const h = Math.floor(local(now, tz).min / 60);
    const rows = (await db.prepare(`SELECT f.*, u.id uid, p.first_name pname FROM users u JOIN flames f ON (f.a=u.id OR f.b=u.id) AND f.status='active' AND f.streak>0
      JOIN users p ON p.id=CASE WHEN f.a=u.id THEN f.b ELSE f.a END WHERE u.tz=? AND u.remind=1 AND u.blocked=0 AND u.remind_hour=? LIMIT 2000`).bind(tz, h).all()).results;
    const per = new Map();
    for (const r of rows) {
      const t = local(now, r.tz);
      if (r.last_day >= t.day) continue;
      if (await db.prepare('SELECT 1 x FROM activity WHERE flame=? AND day=? AND uid=?').bind(r.id, t.day, r.uid).first()) continue;
      if (!per.has(r.uid)) per.set(r.uid, []);
      per.get(r.uid).push({ ...r, left: 1440 - t.min, day: t.day });
    }
    for (const [uid, l] of per) {
      if (!await once(env, uid, 'rem:' + local(now, tz).day)) continue;
      l.sort((x, y) => y.streak - x.streak);
      const top = l.slice(0, 8);
      await say(env, uid, () => [M.remind((...x) => app(env, ...x), top, Math.max(0, l.length - 8), l[0].left)]);
    }
  }
  await lastChance(env, now).catch(e => console.error('last', e.message));
  await (await import('./live.js')).liveCron(env).catch(e => console.error('live', e.message));
  await giftCron(env).catch(e => console.error('gifts', e.message));
  if (env.USERBOT) {
    const late = (await db.prepare('SELECT id FROM users WHERE ub_on=1 AND COALESCE(ub_seen,0)<? LIMIT 50').bind(now - 40 * 6e4).all()).results;
    if (late.length) { const { ubCall } = await import('./userbot.js'); for (const u of late) await ubCall(env, u.id, 'wake').catch(e => console.warn('wake', e.message)); }
  }
  await db.batch([db.prepare('DELETE FROM updates WHERE ts<?').bind(now - 3 * 864e5), db.prepare('DELETE FROM sent WHERE ts<?').bind(now - 14 * 864e5), db.prepare("DELETE FROM sent WHERE ts<? AND (k LIKE 'login:%' OR k LIKE 'resend:%' OR k LIKE 'qr:%' OR k LIKE 'pair:%')").bind(now - 2 * 864e5), db.prepare('DELETE FROM acts WHERE day<?').bind(Math.floor(now / 864e5) - 7), db.prepare('DELETE FROM cards WHERE ts<?').bind(now - 7 * 864e5)]);
}
