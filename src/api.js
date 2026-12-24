import { checkInit, sha, rid, once, say, esc, days, tg } from './tg.js';
import * as E from './engine.js';
import { ubAllowed, ubCall } from './userbot.js';
import { botInfo, inviteUrl, shareUrl, checkin } from './bot.js';

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const bad = (m, s = 400) => json({ error: m }, s);

async function view(env, f, uid, p) {
  const t = E.local(Date.now(), f.tz);
  if (f.last_day < t.day - 1) f = await E.settle(env, f, t.day);
  p ||= await E.getUser(env, E.other(f, uid));
  const act = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, t.day).all()).results.map(x => x.uid);
  return { id: f.id, name: p?.first_name || 'Друг', username: p?.username, streak: f.streak, best: f.best, freezes: f.freezes, me: act.includes(uid), peer: act.includes(p?.id), left: 1440 - t.min, today: t.day, tz: f.tz, created: f.created };
}
async function state(env, me) {
  const rows = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(me.id).all()).results;
  const flames = await Promise.all(rows.map(f => view(env, f, me.id)));
  /* Сверху те, что ждут вас, затем самые долгие */
  flames.sort((x, y) => (x.me - y.me) || (y.streak - x.streak));
  const b = await botInfo(env), c = await E.bizOf(env, me.id), rights = JSON.parse(c?.rights || '{}');
  const awards = (await env.DB.prepare('SELECT n, ts FROM awards WHERE uid=?').bind(me.id).all()).results;
  return {
    bot: b.username, flames, awards, link: inviteUrl(b.username, me), share: shareUrl(b.username, me),
    me: { name: me.first_name, tz: me.tz, tz_set: !!me.tz_set, remind: !!me.remind, remind_hour: me.remind_hour, notify: !!me.notify, show_name: !!me.show_name, name_tag: me.name_tag, ub: !!me.ub_hash, ub_server: ubAllowed(env, me.id), ub_on: !!me.ub_on, ub_seen: me.ub_seen },
    biz: { available: !!b.biz, on: !!c, can_name: !!rights.can_edit_name, seen: c?.seen || null }
  };
}

export async function api(env, req, url) {
  const u = await checkInit(env, req.headers.get('x-init-data'));
  if (!u) return bad('Откройте приложение заново из бота.', 401);
  let me = await E.touchUser(env, u);
  const path = url.pathname.slice(5), post = req.method === 'POST';
  if (!post) {
    if (path === 'me') return json(await state(env, me));
    if (path === 'flame') {
      let f = await E.myFlame(env, url.searchParams.get('id'), me.id);
      if (!f) return bad('Огонёк не найден или завершён.', 404);
      const v = await view(env, f, me.id), from = v.today - 34;
      const act = (await env.DB.prepare('SELECT day, uid FROM activity WHERE flame=? AND day>=?').bind(f.id, from).all()).results;
      const ev = (await env.DB.prepare("SELECT day, kind, n FROM events WHERE flame=? AND day>=?").bind(f.id, from).all()).results;
      const cal = {};
      for (const a of act) (cal[a.day] ||= {})[a.uid === me.id ? 'me' : 'peer'] = 1;
      for (const e of ev) (cal[e.day] ||= {})[e.kind] = e.n;
      return json({ ...v, cal });
    }
    if (path === 'invite') {
      const o = await E.byLink(env, url.searchParams.get('t'));
      return o && o.id !== me.id ? json({ name: o.first_name }) : bad('Эта ссылка не действует.', 404);
    }
    return bad('Нет такого адреса.', 404);
  }
  const body = await req.json().catch(() => ({}));
  const flame = () => E.myFlame(env, String(body.id || ''), me.id);
  switch (path) {
    case 'checkin': { const f = await flame(); if (!f) return bad('Огонёк не найден или завершён.', 404); const r = await checkin(env, f, me); return json({ ...(await view(env, r.flame, me.id)), done: r.done }); }
    case 'nudge': {
      const f = await flame(); if (!f) return bad('Огонёк не найден или завершён.', 404);
      const p = await E.getUser(env, E.other(f, me.id)), v = await view(env, f, me.id, p);
      if (v.peer) return bad('Второй уже отметился.');
      if (p.blocked) return bad('Друг остановил бота. Напишите ему лично.');
      if (!await once(env, p.id, `nd:${f.id}:${v.today}`)) return bad('Сегодня вы уже напоминали.');
      await say(env, p.id, `👋 <b>${esc(me.first_name)} ждёт вас</b>\n\n${v.streak ? 'На кону ' + days(v.streak) + '.' : 'Отметьтесь, чтобы начать серию.'}`, [[{ text: '🔥 Отметиться', callback_data: 'ck:' + f.id }]]);
      return json({ ok: true });
    }
    case 'end': { const f = await flame(); if (f) await E.endFlame(env, f, me.id); return json(await state(env, me)); }
    case 'accept': {
      const o = await E.byLink(env, body.t); if (!o) return bad('Эта ссылка не действует.', 404);
      const r = await E.accept(env, me, o); return r.error ? bad(r.error) : json({ id: r.flame.id });
    }
    case 'link': me = await E.newLink(env, me.id); return json(await state(env, me));
    case 'settings': {
      const set = [], val = [];
      for (const k of ['remind', 'notify', 'show_name']) if (typeof body[k] === 'boolean') { set.push(k + '=?'); val.push(body[k] ? 1 : 0); }
      if (Number.isInteger(body.remind_hour) && body.remind_hour >= 0 && body.remind_hour < 24) { set.push('remind_hour=?'); val.push(body.remind_hour); }
      if (body.tz && E.validTz(body.tz)) { set.push('tz=?', 'tz_set=1'); val.push(body.tz); }
      if (!set.length) return bad('Нечего менять.');
      await env.DB.prepare(`UPDATE users SET ${set.join(',')} WHERE id=?`).bind(...val, me.id).run();
      let name;
      if (typeof body.show_name === 'boolean') {
        name = await E.syncName(env, me.id, true);
        if (name !== 'ok') await env.DB.prepare('UPDATE users SET show_name=? WHERE id=?').bind(me.show_name, me.id).run();
      }
      const st = await state(env, await E.getUser(env, me.id));
      if (name && name !== 'ok') st.warn = { noconn: 'Сначала подключите аккаунт или войдите в userbot.', noright: 'Разрешите боту менять имя в настройках автоматизации чатов.', fail: 'Telegram не дал сменить имя. Попробуйте позже.' }[name];
      return json(st);
    }
    case 'bizcheck': {
      const c = await env.DB.prepare('SELECT * FROM biz WHERE uid=? ORDER BY updated DESC LIMIT 1').bind(me.id).first();
      if (c) {
        const r = await tg(env, 'getBusinessConnection', { business_connection_id: c.id });
        if (r.ok) await env.DB.prepare('UPDATE biz SET enabled=?, rights=?, updated=? WHERE id=?').bind(r.result.is_enabled ? 1 : 0, JSON.stringify(r.result.rights || {}), Date.now(), c.id).run();
        else if (r.error_code === 400) await env.DB.prepare('UPDATE biz SET enabled=0 WHERE id=?').bind(c.id).run();
      }
      return json(await state(env, me));
    }
    case 'ub': {
      if (!ubAllowed(env, me.id)) return bad('Вход через сервер открыт только владельцу.', 403);
      if (!['status', 'start', 'code', 'password', 'sync', 'logout'].includes(body.op)) return bad('Неизвестное действие.');
      const r = await ubCall(env, me.id, body.op, { api_id: body.api_id, api_hash: body.api_hash, phone: body.phone, code: body.code, password: body.password });
      return r.fail ? bad(r.fail) : json(r);
    }
    case 'ubkey': {
      if (body.off) { await env.DB.prepare('UPDATE users SET ub_hash=NULL, ub_seen=NULL WHERE id=?').bind(me.id).run(); return json({ ok: true }); }
      const key = 'flq_' + rid(40);
      await env.DB.prepare('UPDATE users SET ub_hash=?, ub_seen=NULL WHERE id=?').bind(await sha(key), me.id).run();
      return json({ key });
    }
    case 'delete': {
      if (me.ub_on) await ubCall(env, me.id, 'logout');
      if (me.name_tag) { await env.DB.prepare('UPDATE users SET show_name=0 WHERE id=?').bind(me.id).run(); await E.syncName(env, me.id, true); }
      const fs = (await env.DB.prepare('SELECT * FROM flames WHERE a=?1 OR b=?1').bind(me.id).all()).results;
      for (const f of fs) {
        if (f.status === 'active') await E.endFlame(env, f, me.id);
        await env.DB.batch(['DELETE FROM activity WHERE flame=?', 'DELETE FROM events WHERE flame=?', 'DELETE FROM flames WHERE id=?'].map(s => env.DB.prepare(s).bind(f.id)));
      }
      await env.DB.batch(['DELETE FROM awards WHERE uid=?', 'DELETE FROM biz WHERE uid=?', 'DELETE FROM sent WHERE uid=?', 'DELETE FROM users WHERE id=?'].map(s => env.DB.prepare(s).bind(me.id)));
      return json({ ok: true });
    }
  }
  return bad('Нет такого адреса.', 404);
}

/* Для userbot на компьютере пользователя: только его собственные огоньки и только его собственная активность */
export async function userbot(env, req, url) {
  const key = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const me = /^flq_[A-Za-z0-9]{40}$/.test(key) ? await env.DB.prepare('SELECT * FROM users WHERE ub_hash=?').bind(await sha(key)).first() : null;
  if (!me) return bad('Ключ не подходит. Создайте новый в профиле.', 401);
  if (url.pathname === '/ub/flames' && req.method === 'GET') {
    await env.DB.prepare('UPDATE users SET ub_seen=? WHERE id=?').bind(Date.now(), me.id).run();
    const l = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(me.id).all()).results;
    return json({ uid: me.id, flames: l.map(f => ({ peer: E.other(f, me.id), streak: f.last_day >= E.local(Date.now(), f.tz).day - 1 ? f.streak : 0 })) });
  }
  if (url.pathname === '/ub/sent' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!Number.isSafeInteger(b.peer) || !Number.isSafeInteger(b.date)) return bad('Неверные данные.');
    const f = await E.pairFlame(env, me.id, b.peer);
    if (f) await E.mark(env, f, me.id, b.date * 1000, 'userbot');
    return json({ ok: true });
  }
  return bad('Нет такого адреса.', 404);
}
