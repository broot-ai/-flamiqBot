import * as Photos from './photos.js';
import { L as $t, T as $T, guess, turn, isLang, langOf, speak, pickOf } from './lang.js';
import { art } from './art.js';
import { setLook } from './look.js';
import * as City from './city.js'; import * as Vil from './village.js'; import { voice } from './voice.js';
import * as Raffle from './raffle.js';
import { checkInit, tooMany, take, rid, once, say, esc, days, tg, emojis, SLOTS, COLORS, KIDS } from './tg.js';
import * as E from './engine.js';
import * as M from './msgs.js'; import { phrase } from './poke.js';
import { getApi, isAdmin, isOwner, ubCall } from './userbot.js';
import * as Mail from './mail.js';
import * as Shop from './shop.js';
import * as Ads from './ads.js';
import * as Clips from './clips.js';
import * as Pr from './pr.js';
import { sendPromo, userPhoto } from './promo.js';
import { admin } from './admin.js';
import * as Ban from './ban.js';
import { emojiAdmin, setEmoji } from './emoji.js';
import { board } from './points.js';
import * as G from './gifts.js';
import * as Toys from './toys.js'; import * as Contact from './contact.js'; import * as Poll from './poll.js'; import * as Give from './give.js'; import * as Stats from './stats.js'; import * as AI from './ai.js';
import * as Goods from './goods.js';
import { stickers } from './stickers.js';
import * as Year from './year.js';
import * as L from './live.js';
import * as Grow from './grow.js';
import { okNum } from '../public/nums.js';
import { noteOn, setNote, storied } from './storied.js'; import * as YearUse from './yearuse.js'; import * as Soul from './soul.js';
import { tree, trees, moveToy, treeUrl, takeOff, toyGiver, spot } from './tree.js';
import { gate, channel, channelAdmin } from './channel.js';
import { flamesMsg, appUrl, profileUrl, botInfo, inviteUrl, shareUrl, checkin, menuFor } from './bot.js';

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const bad = (m, s = 400) => json({ error: m }, s);

async function view(env, f, uid, p) {
  const t = E.local(Date.now(), f.tz);
  if (E.due(f, t)) f = await E.settle(env, f, t.day);
  p ||= await E.getUser(env, E.other(f, uid));
  const act = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, t.day).all()).results.map(x => x.uid);
  /* Серия прервалась: когда, какой была и кто в тот день молчал */
  let lost = null;
  if (!f.streak) {
    const e = await env.DB.prepare("SELECT day, n FROM events WHERE flame=? AND kind='lost' ORDER BY day DESC LIMIT 1").bind(f.id).first();
    if (e) { const was = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, e.day).all()).results.map(x => x.uid); lost = { n: e.n, days: t.day - e.day, me: was.includes(uid), peer: was.includes(p?.id) }; }
  }
  const st = await E.stats(env, f);
  /* Считает ли сообщения кто-то из двоих: тогда отмечаться руками не нужно */
  const auto = !!(await env.DB.prepare('SELECT EXISTS(SELECT 1 FROM users WHERE id IN (?1,?2) AND ub_on=1) OR EXISTS(SELECT 1 FROM biz WHERE uid IN (?1,?2) AND enabled=1) x').bind(f.a, f.b).first()).x;
  const v = { id: f.id, wear: f.wear || null, bg: f.bg || null, y26: !!f.y26, y27: !!f.y27, toy: f.toy || null, ghost: !f.notoy, skin: f.skin, hue: f.hue, title: f.title || '', auto, lost, msgs: st.msgs, talk: st.days, name: p?.first_name || $t('Друг'), username: p?.username, streak: f.streak, best: f.best, freezes: f.freezes, me: act.includes(uid), peer: act.includes(p?.id), left: 1440 - t.min, today: t.day, tz: f.tz, created: f.created };
  if (auto && !(v.me && v.peer)) v.say = speak(pickOf(p), () => phrase(v)); /* на языке друга: читать будет он */ return v;
}
async function state(env, me) {
  const rows = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(me.id).all()).results;
  const flames = await Promise.all(rows.map(f => view(env, f, me.id)));
  /* Сверху те, что ждут вас, затем самые долгие */
  flames.sort((x, y) => (x.me - y.me) || (y.streak - x.streak));
  const b = await botInfo(env), c = await E.bizOf(env, me.id), rights = JSON.parse(c?.rights || '{}');
  const awards = (await env.DB.prepare('SELECT n, ts FROM awards WHERE uid=?').bind(me.id).all()).results;
  const { pack } = await emojis(env);
  return {
    pack: pack.ids ? { name: pack.name, kids: pack.kids || null, list: Object.entries({ ...COLORS, ...KIDS }).filter(([k]) => pack.ids[k]).map(([k, [t]]) => ({ k, t: $T(t), id: pack.ids[k] })) } : null,
    year: Year.season(), stickers: await stickers(env), points: await board(env, me), channel: (await channel(env)).link, bot: b.username, app: appUrl(b), profile: await profileUrl(env, me), web: `${env.PUBLIC_URL}/u/${await E.slugOf(env, me)}`, flames, awards, link: inviteUrl(b.username, me), share: shareUrl(b.username, me),
    city: await City.cityMini(env, me.id), village: await Vil.mini(env, me.id), toys: await Toys.mine(env, me.id), gift: await Give.waiting(env, me.id), x: await L.extras(env, me), gifts: await Grow.unlocks(env, me.id), top: await Grow.longest(env, me.id), y27: Grow.Y27 * 864e5,
    me: { lang: isLang(me.lang) ? me.lang : null, name: me.first_name, tz: me.tz, tz_set: !!me.tz_set, remind: !!me.remind, remind_hour: me.remind_hour, notify: !!me.notify, show_name: !!me.show_name, name_tag: me.name_tag, tag_pos: me.tag_pos, tag_num: me.tag_num, ui: me.ui_set && me.ui === 'own' ? 'own' : 'tg', /* тема Telegram у всех, прежнюю человек включает сам в профиле */ ub_on: !!me.ub_on, ub_skip: !!me.ub_skip, ub_ready: !!await getApi(env), owner: isOwner(env, me.id), admin: isAdmin(env, me.id) },
    biz: { available: !!b.biz, on: !!c, can_name: !!rights.can_edit_name, can_reply: !!rights.can_reply, seen: c?.seen || null }
  };
}

/* Картинку рисуем после ответа, чтобы человек не ждал */
export const both = async (env, f) => { for (const u of [f.a, f.b]) await sendPromo(env, u, f).catch(e => console.warn('promo', e.message)); };
export async function api(env, req, url, later = p => p) {
  const u = await checkInit(env, req.headers.get('x-init-data'));
  if (u) turn(await langOf(env, u.id) || guess(u.language_code));
  if (!u) return bad($t('Откройте приложение заново из бота.'), 401);
  if (tooMany(u.id)) return bad($t('Слишком много запросов. Подождите минуту.'), 429);
  /* Закрыт доступ: можно только удалить свои данные */
  if (await Ban.banned(env, u.id) && !(url.pathname === '/api/delete' && req.method === 'POST')) return json({ error: $T(Ban.CLOSED), ban: true }, 403);
  let me = await E.touchUser(env, u, u.allows_write_to_pm);
  const read = async (max = 65536) => { const d = await take(req, max); try { const x = JSON.parse(new TextDecoder().decode(d)); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { return {}; } };
  const path = url.pathname.slice(5), post = req.method === 'POST'; if (u.start) { await Ads.came(env, me, u.start); if (path === 'me' || path.startsWith('city')) await City.welcome(env, me.id, u.start); if (path === 'me' || path.startsWith('village')) await Vil.welcome(env, me.id, u.start); }
  if (path === 'admin/stories' && isOwner(env, me.id)) { if (post) await setNote(env, (await read()).on === true); return json({ on: await noteOn(env) }); }
  if (path === 'admin/channel' && isAdmin(env, me.id)) { const r = await channelAdmin(env, post ? (await read()).must : undefined); return r.error ? bad(r.error) : json(r); }
  /* Язык выбирают до всего остального, даже до подписки на канал */
  if (path === 'lang') { if (post) { const l = (await read(256)).lang; if (!isLang(l)) return bad('lang'); await env.DB.prepare('UPDATE users SET lang=? WHERE id=?').bind(l, me.id).run(); if (l !== (me.lang || 'ru')) later(menuFor(env, me.id, l)); return json({ lang: l }); } return json({ lang: isLang(me.lang) ? me.lang : null }); }
  /* У розыгрыша своя проверка подписки */
  if (path === 'raffle') {
    if (post) { const b = await read(); if (b.op === 'card') { const r = await Raffle.card(env, me); return r ? json(r) : bad($t('Telegram не принял карточку. Попробуйте ещё раз.')); } const own = isOwner(env, me.id); if (b.op !== 'join' && !own) return bad($t('Это может только владелец.'), 403); const e = b.op === 'join' ? await Raffle.join(env, me) : await Raffle.setEnd(env, b.end, b.op === 'now'); if (e) return bad(e); }
    return json(await Raffle.state(env, me));
  }
  /* Удалить свои данные можно и без подписки */
  if (path !== 'delete') { const g = await gate(env, me.id, url.searchParams.has('fresh')); if (g) return json({ error: $t('Подпишитесь на канал Seriychik.'), gate: g.link }, 403); }
  if (path === 'ai' && post) return json(await AI.ask(env, me, await read(16384)));
  if (path === 'ai/human' && post) { const r = await AI.toHuman(env, me, (await read(8192)).q); return r.error ? bad(r.error) : json(r); }
  /* Фото из города: снимать можно в игре, смотреть и удалять свои — всегда */
  if (path === 'photos' && !post) return json({ list: await Photos.list(env, me.id), max: Photos.MAX, city: await City.allowed(env, me.id) });
  if (path === 'photos/del' && post) return json({ ok: await Photos.del(env, me.id, (await read(256)).id) });
  if (path === 'photo' && post) { if (!await City.allowed(env, me.id)) return json({ error: $T(City.SHUT), shut: true }, 403); const r = await Photos.add(env, me.id, await take(req, Photos.SIZE)); return r.error ? bad(r.error) : json(r); }
  /* Город Серийчика */
  if ((path === 'city' || path.startsWith('city/')) && !await City.allowed(env, me.id)) return json({ error: $T(City.SHUT), shut: true }, 403);
  if (path === 'village' || path.startsWith('village/')) {
    if (!await Vil.allowed(env, me.id)) return json({ error: $T(Vil.SHUT), shut: true }, 403); const op = path.slice(8), b = post ? await read(2048) : {}, out = r => r.error ? json({ ...r, error: $T(r.error) }, 400) : json(r);
    if (!post) return path === 'village' ? json({ list: await Vil.list(env, Number(url.searchParams.get('v')) || 1, me.id) }) : bad('no', 404);
    if (op === 'enter') return json(await Vil.enter(env, me, b)); if (op === 'coin') return out(await Vil.coin(env, me.id, b.i)); if (op === 'job') return out(await Vil.job(env, me.id, b.op)); if (op === 'buy') return out(await Vil.buy(env, me, b.v, b.h)); if (op === 'sell') return out(await Vil.sell(env, me)); if (op === 'home') return out(await Vil.home(env, me, b)); return bad('no', 404);
  }
  if (path === 'city') return json(await City.cityState(env, me));
  if (path === 'city/enter' && post) return json(await City.enter(env, me, await read(4096)));
  if (path === 'city/voice' && post) { const r = await voice(env, me.id, await read(16384)); const j = await r.json(); return json(j.error ? { error: $T(j.error), ...(j.again && { again: 1 }) } : j, r.status); }
  if (path === 'city/solo' && post) { const r = await City.solo(env, me, await read(4096)); return r.error ? bad(r.error) : json(r); }
  if (path === 'admin/emoji' && isAdmin(env, me.id)) {
    if (post) {
      const { k, v } = await read(), { pack } = await emojis(env); if (!SLOTS[k]) return bad($t('Нет такого эмодзи.'));
      if (v === 'plain') await setEmoji(env, k, ''); else if (v === 'brand') await setEmoji(env, k, null); else if (pack.ids?.[v]) await setEmoji(env, k, pack.ids[v]); else return bad($t('Нет такого варианта.'));
    }
    return json(await emojiAdmin(env));
  }
  if (path === 'admin/emojitest' && post && isAdmin(env, me.id)) {
    const A = (text, path = '') => ({ text, web_app: { url: env.PUBLIC_URL + '/' + path } }), demo = { id: 'demo', streak: 7, best: 12, freezes: 2 };
    let r; for (const m of [await flamesMsg(env, me), M.award(A, $t('Аня'), demo), M.remind(A, [{ id: 'demo', pname: $t('Аня'), streak: 12 }, { id: 'demo', pname: $t('Мурад'), streak: 5 }], 0, 225), M.lost(A, $t('Аня'), demo)]) r = await say(env, me.id, m);
    return r.ok ? json({ ok: true }) : bad($t('Не отправилось: ') + r.description);
  }
  if (path === 'admin/city' && isAdmin(env, me.id)) { if (post && !isOwner(env, me.id)) return bad($t('Сменить или закрыть ссылку может только владелец.'), 403); return json(await City.cityLink(env, post ? (await read()).op : undefined)); }
  if (path === 'admin/village' && isAdmin(env, me.id)) { if (post && !isOwner(env, me.id)) return bad($t('Сменить или закрыть ссылку может только владелец.'), 403); return json(await Vil.link(env, post ? (await read()).op : undefined)); }
  if (path === 'pr') { if (!post) return json(await Pr.state(env, me)); const r = await Pr.card(env, me, (await read(256)).k); return r.error ? bad(r.error) : json(r); }
  if (path === 'clips') { if (!post) return json(await Clips.mine(env, me.id)); const r = await Clips.add(env, me, (await read(2048)).url); return r.error ? bad(r.error) : json(r); }
  if (path === 'admin/clips' && isAdmin(env, me.id)) { if (!post) return json(await Clips.admin(env)); if (!isOwner(env, me.id)) return bad($t('Решать по выплатам может только владелец.'), 403); const r = await Clips.decide(env, await read(4096)); return r.error ? bad(r.error) : json(r); }
  if (path === 'admin/ads' && isAdmin(env, me.id)) { if (post && !isOwner(env, me.id)) return bad($t('Сменить ссылку может только владелец.'), 403); return json(await Ads.adsAdmin(env, post)); }
  /* Цены и витрина ёлки: деньги, поэтому тоже только владелец */
  if (path === 'admin/stat' && isAdmin(env, me.id)) return json(url.searchParams.has('brief') ? await Stats.brief(env) : await Stats.view(env, true, url.searchParams.get('o')));
  /* Ссылку на статистику видят администраторы, а меняет и закрывает только владелец */
  if (path === 'admin/statlink' && isAdmin(env, me.id)) { const op = post ? (await read(256)).op : undefined; if (op && !isOwner(env, me.id)) return bad($t('Сменить или закрыть ссылку может только владелец.'), 403); return json(await Stats.statsKey(env, op)); }
  if (path === 'admin/give' && isAdmin(env, me.id)) {
    if (!post) return json(await Give.list(env)); const x = await read(8192); if (x.op === 'card') { const r = await Give.card(env, me, x.code); return r.error ? bad(r.error) : json(r); }
    const r = x.op === 'make' ? await Give.make(env, me, x) : x.op === 'off' ? (await Give.drop(env, x.code), {}) : { error: $t('Нет такого адреса.') }; return r.error ? bad(r.error) : json({ ...r, ...await Give.list(env) });
  }
  if (path === 'admin/soul') { const r = await Soul.admin(env, me, post ? await read() : null, (await botInfo(env)).username); return r.error ? bad(r.error, r.s) : json(r); }
  if (path.startsWith('admin/toys')) {
    if (!isOwner(env, me.id)) return bad($t('Нет такого адреса.'), 404);
    if (post) { const x = await read(), f = { set: (e, x) => (Goods.isBill(x.id) ? Goods.setPrice : Toys.isBill(x.id) ? Toys.setPrice : Shop.setToy)(e, x), add: Shop.addToy, del: (e, x) => Shop.dropToy(e, x.id) }[path.slice(11)]; if (!f) return bad($t('Нет такого адреса.'), 404); const r = await f(env, x); if (r?.error) return bad(r.error); }
    return json({ list: await Shop.shop(env, true), kids: await Toys.list(env, true), goods: await Goods.list(env, true) });
  }
  /* Рассылка уходит всем от имени бота, поэтому она только у владельца */
  if (path === 'admin/poll' && isAdmin(env, me.id)) {
    if (post) { if (!isOwner(env, me.id)) return bad($t('Отправить опрос может только владелец.'), 403); const b = await read(256), r = b.op === 'test' ? await Poll.draft(env, me.id, b.other === true) : b.op === 'send' ? await Poll.send(env, me.id) : b.op === 'stop' ? await Poll.stop(env) : { error: $t('Нет такого адреса.') }; if (r.error) return bad(r.error); if (b.op === 'send') later(Mail.step(env).catch(e => console.warn('mail', e.message))); }
    return json(await Poll.state(env));
  }
  if (path.startsWith('admin/mail')) {
    if (!isOwner(env, me.id)) return bad($t('Нет такого адреса.'), 404); const state = async () => json({ ...await Mail.mailState(env), raffle: await Raffle.endsAt(env) }); if (!post) return state();
    const x = await read(8e6), op = path.slice(11); let r = {};
    if (op === 'test') { r = await Mail.draft(env, me.id, x); return r.error ? bad(r.error) : json(r); }
    if (op === 'send') { r = await Mail.start(env, me.id, x.id, x.seg); if (r.error) return bad(r.error); later(Mail.step(env).catch(e => console.warn('mail', e.message))); }
    else if (op === 'stop') await Mail.stop(env, x.id); else return bad($t('Нет такого адреса.'), 404);
    return state();
  }
  if (path === 'admin/year') {
    if (!isAdmin(env, me.id)) return bad($t('Нет такого адреса.'), 404); if (post) { if (!isOwner(env, me.id)) return bad($t('Нет такого адреса.'), 404); await YearUse.setNote(env, (await read()).on === true); }
    const y = Year.season() || 2026; if (!post) later(YearUse.back(env, y, id => ubCall(env, id, 'year'))); return json({ ...await YearUse.board(env, y, url.searchParams), owner: isOwner(env, me.id) });
  }
  if (path === 'admin/reach' && post && isAdmin(env, me.id)) { const b = await read(256), r = await (b.op === 'ask' ? Contact.ask : Contact.send)(env, me, Number(b.id) || 0); return r.error ? bad(r.error) : json(r); }
  if (path === 'admin/ban' && post) { if (!isOwner(env, me.id)) return bad($t('Закрыть доступ может только владелец.'), 403); const b = await read(), e = await (b.on === true ? Ban.ban : Ban.unban)(env, Number(b.id) || 0); return e ? bad(e) : json({ ok: true }); }
  if (path.startsWith('admin/')) return isAdmin(env, me.id) && !post ? admin(env, path.slice(6), url.searchParams, json, bad) : bad($t('Нет такого адреса.'), 404);
  if (!post) {
    if (path === 'me') return json(await state(env, me));
    if (path === 'tree') { const x = await tree(env, me, url.searchParams.get('p')); return x ? json(x) : bad($t('Ёлка не найдена. Возможно, хозяин сменил ссылку.'), 404); }
    /* Итоги года: отчёт и фото собеседников видит только сам человек */
    if (path === 'year') { const y = Year.season(); if (!y) return bad($t('Итоги года откроются в декабре.'), 404); const r = me.ub_on ? (await ubCall(env, me.id, 'year')).year : null, b = await botInfo(env); later(YearUse.hit(env, me.id, y, 'opened').then(() => r?.state === 'done' && YearUse.hit(env, me.id, y, 'done', Number(r.data?.ts) || Date.now())).catch(e => console.warn('yearuse', e.message))); return json({ year: y, on: !!me.ub_on, state: 'none', ...r, own: await Year.own(env, me), link: appUrl(b, 'ry_' + await E.slugOf(env, me)) }); }
    if (path === 'yearpic') { const p = me.ub_on ? (await ubCall(env, me.id, 'yearpic', { k: url.searchParams.get('k') === 'c' ? 'c' : 'y', i: Math.max(0, Math.min(5, Number(url.searchParams.get('i')) || 0)) })).pic : null; return p ? new Response(Uint8Array.from(atob(p), c => c.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' } }) : new Response(null, { status: 204 }); }
    if (path === 'close') { if (!me.ub_on) return json({ on: false, list: [] }); const r = await ubCall(env, me.id, 'close', { tz: me.tz }); return r.fail ? bad(r.fail) : json({ on: true, ts: r.close?.ts, list: r.close?.l || [] }); }
    if (path === 'trees') return json(await trees(env, me));
    if (path === 'ads') { const x = await Ads.panel(env, me, url.searchParams.get('k')); return x ? json(x) : bad($t('Ссылка на панель больше не действует.'), 404); }
    if (path === 'toys') return json({ list: await Shop.shop(env) });
    if (path === 'goods') return json(await Goods.state(env, me.id));
    if (path === 'goodstatus') { const s = await Goods.status(env, me.id, url.searchParams.get('o') || ''); return s ? json({ status: s }) : bad($t('Заказ не найден.'), 404); }
    if (path === 'stat') return await Stats.mayGuest(env, url.searchParams.get('k')) ? json(await Stats.view(env, false, url.searchParams.get('o'))) : bad($t('Ссылка на статистику больше не действует.'), 404);
    if (path === 'toygift') return json(await Give.peek(env, me.id, url.searchParams.get('c')));
    if (path === 'toyshop') { const id = url.searchParams.get('id'); if (!id) return json(await Toys.state(env, me.id)); const s = await Toys.shared(env, me.id, id); return s ? json(s) : bad($t('Огонёк не найден или завершён.'), 404); }
    if (path === 'toystatus') { const s = await Toys.status(env, me.id, url.searchParams.get('o') || ''); return s ? json({ status: s }) : bad($t('Заказ не найден.'), 404); }
    if (path === 'gifts') return json({ list: (await G.catalog(env)).map(({ file, ...g }) => g) });
    if (path === 'giftstatus') { const o = await G.getGift(env, url.searchParams.get('o') || ''); return o?.uid === me.id ? json({ status: o.status }) : bad($t('Заказ не найден.'), 404); }
    if (path === 'flame') {
      let f = await E.myFlame(env, url.searchParams.get('id'), me.id);
      if (!f) return bad($t('Огонёк не найден или завершён.'), 404);
      const v = await view(env, f, me.id), from = v.today - 34;
      const act = (await env.DB.prepare('SELECT day, uid FROM activity WHERE flame=? AND day>=?').bind(f.id, from).all()).results;
      const ev = (await env.DB.prepare("SELECT day, kind, n FROM events WHERE flame=? AND day>=?").bind(f.id, from).all()).results;
      const cal = {};
      for (const a of act) (cal[a.day] ||= {})[a.uid === me.id ? 'me' : 'peer'] = 1;
      for (const e of ev) (cal[e.day] ||= {})[e.kind] = e.n;
      return json({ ...v, cal });
    }
    /* Фото берём у Telegram на лету и не храним. Видят его только двое участников огонька */
    if (path === 'photo') {
      let who; const slug = url.searchParams.get('p');
      if (url.searchParams.get('t')) who = await toyGiver(env, url.searchParams.get('t'));
      else if (url.searchParams.get('u') && isAdmin(env, me.id)) who = Number(url.searchParams.get('u'));
      else if (slug) who = (await E.bySlug(env, slug))?.id;
      else { const f = await E.myFlame(env, url.searchParams.get('id'), me.id); who = f && (url.searchParams.get('who') === 'me' ? me.id : E.other(f, me.id)); }
      if (!who) return bad($t('Огонёк не найден.'), 404);
      const i = await userPhoto(env, who);
      return i ? new Response(i.body, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=3600' } }) : new Response(null, { status: 204, headers: { 'cache-control': 'private, max-age=600' } });
    }
    if (path === 'profile') {
      const u = await E.bySlug(env, url.searchParams.get('p')); if (!u) return bad($t('Профиль не найден. Возможно, владелец сменил ссылку.'), 404);
      const s = await env.DB.prepare("SELECT COUNT(*) c, MAX(streak) m, MAX(best) b FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(u.id).first(), mine = u.id !== me.id && await E.pairFlame(env, u.id, me.id);
      const aw = (await env.DB.prepare('SELECT n FROM awards WHERE uid=? ORDER BY n').bind(u.id).all()).results.map(x => x.n);
      return json({ name: u.first_name, self: u.id === me.id, flames: s.c, longest: s.m || 0, awards: aw, flame: mine?.id || null });
    }
    if (path === 'invite') {
      const o = await E.byLink(env, url.searchParams.get('t'));
      if (o && o.id !== me.id) await Grow.openedOne(env, o.id, me.id);
      return o && o.id !== me.id ? json({ name: o.first_name, fresh: await Grow.isNew(env, me) }) : bad($t('Эта ссылка не действует.'), 404);
    }
    return bad($t('Нет такого адреса.'), 404);
  }
  /* Карточка для сторис: картинка живёт 7 дней по случайной ссылке */
  if (path === 'card') {
    const d = await take(req, 15e5);
    if (!d || d.length < 1000 || d[0] !== 0xff || d[1] !== 0xd8 || d[2] !== 0xff) return bad($t('Картинка не подошла.'));
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM cards WHERE uid=? AND ts>?').bind(me.id, Date.now() - 864e5).first();
    if (n.n >= 25) return bad($t('Сегодня создано слишком много карточек. Попробуйте завтра.'));
    const id = rid(20); await env.DB.prepare('INSERT INTO cards(id,uid,data,ts) VALUES(?,?,?,?)').bind(id, me.id, d, Date.now()).run();
    /* Храним только последние карточки человека, чтобы картинками нельзя было забить базу */
    await env.DB.prepare('DELETE FROM cards WHERE uid=?1 AND id NOT IN (SELECT id FROM cards WHERE uid=?1 ORDER BY ts DESC, rowid DESC LIMIT 12)').bind(me.id).run();
    return json({ id, url: `${env.PUBLIC_URL}/s/${id}.jpg` });
  }
  const body = await read();
  const flame = () => E.myFlame(env, String(body.id || ''), me.id);
  switch (path) {
    case 'checkin': { const f = await flame(); if (!f) return bad($t('Огонёк не найден или завершён.'), 404); const r = await checkin(env, f, me); return json({ ...(await view(env, r.flame, me.id)), done: r.done }); }
    case 'gift': {
      const f = await flame(); if (!f) return bad($t('Огонёк не найден или завершён.'), 404);
      const o = await G.order(env, me, f, String(body.gift || ''), body.text); if (o.error) return bad(o.error);
      /* Старый Telegram не открывает счёт внутри приложения: присылаем его в чат с ботом */
      const r = body.chat ? await tg(env, 'sendInvoice', { chat_id: me.id, ...o.bill }) : await tg(env, 'createInvoiceLink', o.bill);
      return r.ok ? json({ id: o.id, ...(!body.chat && { link: r.result }) }) : bad($t('Telegram не создал счёт. Попробуйте ещё раз.'));
    }
    /* Покупки в городе: пока он открыт только администраторам, покупать могут тоже только они */
    case 'goodbuy': {
      if (!await City.allowed(env, me.id)) return bad($T(City.SHUT), 403); const o = await Goods.order(env, me, body.k, Number(body.stars) || 0); if (o.error) return bad(o.error);
      const r = await tg(env, 'createInvoiceLink', o.bill); return r.ok ? json({ id: o.id, link: r.result }) : bad($t('Telegram не создал счёт. Попробуйте ещё раз.'));
    }
    case 'gooduse': return Goods.isEat(body.k) && await Goods.take(env, me.id, body.k) ? json({ own: await Goods.own(env, me.id) }) : bad($t('Этого у вас сейчас нет.'));
    case 'toybuy': {
      const f = body.id === undefined ? null : await flame(); if (f === undefined || (body.id !== undefined && !f)) return bad($t('Огонёк не найден или завершён.'), 404);
      const o = await Toys.order(env, me, body.k, Number(body.stars) || 0, !!body.chat, f?.id || null); if (o.error) return bad(o.error);
      const r = body.chat ? await tg(env, 'sendInvoice', { chat_id: me.id, ...o.bill }) : await tg(env, 'createInvoiceLink', o.bill);
      return r.ok ? json({ id: o.id, ...(!body.chat && { link: r.result }) }) : bad($t('Telegram не создал счёт. Попробуйте ещё раз.'));
    }
    case 'toytake': return json(await Give.take(env, me.id, body.c));
    case 'toyput': case 'toyback': case 'toyghost': { const id = String(body.id || ''), r = path === 'toyput' ? await Toys.place(env, me.id, id, body.k ?? null) : path === 'toyback' ? await Toys.takeBack(env, me.id, id, body.k) : await Toys.ghost(env, me.id, id, body.on === true); return !r ? bad($t('Огонёк не найден или завершён.'), 404) : r.error ? bad(r.error) : json(r); }
    case 'toyon': { const r = await Toys.wear(env, me.id, body.k ?? null); return r.error ? bad(r.error) : json(r); }
    case 'hang': {
      const peer = await E.bySlug(env, body.p); if (!peer) return bad($t('Ёлка не найдена. Возможно, хозяин сменил ссылку.'), 404);
      const o = await G.order(env, me, null, String(body.gift || ''), body.text, { peer, anon: body.anon === true, stars: Number(body.stars) || 0, ...spot(body.a, body.y) }); if (o.error) return bad(o.error);
      const r = body.chat ? await tg(env, 'sendInvoice', { chat_id: me.id, ...o.bill }) : await tg(env, 'createInvoiceLink', o.bill);
      return r.ok ? json({ id: o.id, ...(!body.chat && { link: r.result }) }) : bad($t('Telegram не создал счёт. Попробуйте ещё раз.'));
    }
    case 'takeoff': return await takeOff(env, me.id, String(body.id || '')) ? json({ ok: true }) : bad($t('Игрушка не найдена.'), 404);
    case 'year': { if (!Year.season()) return bad($t('Итоги года откроются в декабре.'), 404); if (!me.ub_on) return bad($t('Сначала войдите в аккаунт.')); const r = await ubCall(env, me.id, 'year', { go: true, tz: me.tz }); /* сразу после обновления userbot ещё минуту может работать на старом коде */ if (!r.year) return /is not a function|intermediate/.test(r.fail || '') || !r.fail ? json({ state: 'old' }) : bad(r.fail); return r.fail ? bad(r.fail) : json(r.year); }
    /* Приглашение с картинкой и кнопкой: человек сам выбирает, в какие чаты его отправить */
    case 'invitecard': {
      const b = await botInfo(env), ny = body.k === 'y27' && Date.now() < (Grow.Y27 + 1) * 864e5, pic = `${env.PUBLIC_URL}/${art(ny ? 'msg/inv27' : 'half')}.jpg`, r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, result: { type: 'photo', id: 'inv', photo_url: pic, thumbnail_url: pic, photo_width: 1280, photo_height: 960, caption: ny ? $t('Зажжём огонёк на двоих? 🔥\n\n1 января отметимся оба и получим редкий знак «Первый огонёк 2027»') : $t('Моя половина огонька горит 🔥 А твоя погасла. Зажжём?'), reply_markup: { inline_keyboard: [[{ text: ny ? $t('🔥 Зажечь вместе') : $t('🔥 Зажечь вторую половину'), url: inviteUrl(b.username, me) }]] } } });
      return r.ok ? json({ id: r.result.id }) : bad($t('Telegram не принял приглашение. Отправьте ссылку.'));
    }
    case 'invsent': await Grow.sentOne(env, me.id); return json({ ok: true });
    case 'storied': if (body.k === 'yearsend' || body.k === 'yearsave') { later(YearUse.hit(env, me.id, Year.season(), body.k === 'yearsend' ? 'sent' : 'saved').catch(e => console.warn('yearuse', e.message))); return json({ ok: true }); } later(storied(env, me, String(body.k || '')).catch(e => console.warn('storied', e.message))); return json({ ok: true });
    case 'movetoy': return await moveToy(env, me.id, String(body.id || ''), body.a, body.y) ? json({ ok: true }) : bad($t('Эту игрушку перевесить нельзя.'), 404);
    /* Сообщение другу от имени человека: уходит, только когда он сам нажал кнопку, и не чаще раза в день */
    case 'poke': {
      const f = await flame(); if (!f) return bad($t('Огонёк не найден или завершён.'), 404); if (!me.ub_on) return bad($t('Сначала войдите в аккаунт.'));
      const peer = E.other(f, me.id), v = await view(env, f, me.id); if (v.me && v.peer) return json(v); if (body.say !== v.say) return json({ ...v, fresh: true }); /* уходит ровно то, что человек видел под кнопкой */ const k = `${v.me ? 'pr' : 'pk'}:${f.id}:${v.today}`; if (!await once(env, me.id, k)) return v.me ? bad($t('Сегодня вы уже напоминали.')) : json({ ...v, open: true });
      const r = await ubCall(env, me.id, 'poke', { peer, text: v.say }).catch(() => ({}));
      if (!r.poked) { await env.DB.prepare('DELETE FROM sent WHERE uid=? AND k=?').bind(me.id, k).run(); return json({ ...v, open: true }); }
      return json({ ...await view(env, await E.getFlame(env, f.id), me.id), sent: true });
    }
    case 'nudge': {
      const f = await flame(); if (!f) return bad($t('Огонёк не найден или завершён.'), 404);
      const p = await E.getUser(env, E.other(f, me.id)), v = await view(env, f, me.id, p);
      if (v.peer) return bad($t('Второй уже отметился.'));
      if (p.blocked) return bad($t('Друг остановил бота. Напишите ему лично.'));
      if (!await once(env, p.id, `nd:${f.id}:${v.today}`)) return bad($t('Сегодня вы уже напоминали.'));
      await say(env, p.id, () => [M.nudge(me.first_name, f, v)]);
      return json({ ok: true });
    }
    case 'look': { const f = await flame(); if (!f) return bad($t('Огонёк не найден или завершён.'), 404); const r = await setLook(env, me, f, body); return r.error ? bad(r.error) : json({ ...(await view(env, r.flame, me.id)), same: !!r.same }); }
    case 'adsend': { const r = await Ads.prepare(env, me, body); return r.error ? bad(r.error) : json(r); }
    case 'sendcard': {
      const c = await env.DB.prepare('SELECT id FROM cards WHERE id=? AND uid=?').bind(String(body.card || ''), me.id).first(); if (!c) return bad($t('Карточка устарела. Создайте её заново.'), 404);
      const u = `${env.PUBLIC_URL}/s/${c.id}.jpg`, b = await botInfo(env), yr = body.year === true && Year.season();
      const r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result: { type: 'photo', id: c.id, photo_url: u, thumbnail_url: u, photo_width: 1080, photo_height: 1920, ...(yr && { caption: $t`Мои итоги ${yr} 🔥` }), ...(body.tree && { caption: $t('Моя ёлка 🎄 Повесьте на неё подарок') }), reply_markup: { inline_keyboard: [[yr ? { text: $t('🔥 Узнать свои итоги'), url: appUrl(b, 'ry_' + await E.slugOf(env, me)) } : body.tree ? { text: $t('🎄 Повесить подарок'), url: await treeUrl(env, me) } : { text: $t('🔥 Зажечь свой огонёк'), url: inviteUrl(b.username, me) }]] } } });
      return r.ok ? json({ id: r.result.id }) : bad($t('Telegram не принял карточку. Попробуйте «Скачать».'));
    }
    case 'ask': {
      const u = await E.bySlug(env, body.p); if (!u || u.id === me.id) return bad($t('Профиль не найден.'), 404);
      if (await E.pairFlame(env, u.id, me.id)) return bad($t('У вас уже есть общий огонёк.'));
      if (u.blocked) return bad($t('Этот человек остановил бота.'));
      if (!await once(env, u.id, 'rq:' + me.id)) return bad($t('Вы уже отправляли запрос. Дождитесь ответа.'));
      await say(env, u.id, () => [M.request(me)]);
      return json({ ok: true });
    }
    case 'slug': await env.DB.prepare('UPDATE users SET slug=? WHERE id=?').bind(rid(10), me.id).run(); me = await E.getUser(env, me.id); return json(await state(env, me));
    case 'end': { const f = await flame(); if (f) await E.endFlame(env, f, me.id); return json(await state(env, me)); }
    case 'accept': {
      const o = await E.byLink(env, body.t); if (!o) return bad($t('Эта ссылка не действует.'), 404);
      const r = await E.accept(env, me, o); if (r.error) return bad(r.error);
      if (!r.dup) later(both(env, r.flame)); return json({ id: r.flame.id, gift: !!r.gift });
    }
    case 'link': me = await E.newLink(env, me.id); return json(await state(env, me));
    case 'settings': {
      const set = [], val = [];
      for (const k of ['remind', 'notify', 'show_name', 'ub_skip', 'tree_pub']) if (typeof body[k] === 'boolean') { set.push(k + '=?'); val.push(body[k] ? 1 : 0); }
      if (Number.isInteger(body.remind_hour) && body.remind_hour >= 0 && body.remind_hour < 24) { set.push('remind_hour=?'); val.push(body.remind_hour); }
      if (body.tz && E.validTz(body.tz)) { set.push('tz=?', 'tz_set=1'); val.push(body.tz); }
      if (['tg', 'own'].includes(body.ui)) { set.push('ui=?', 'ui_set=1'); val.push(body.ui); }
      const style = ['end', 'start'].includes(body.tag_pos) && okNum(body.tag_num);
      if (style) { set.push('tag_pos=?', 'tag_num=?'); val.push(body.tag_pos, body.tag_num); }
      if (!set.length) return bad($t('Нечего менять.'));
      await env.DB.prepare(`UPDATE users SET ${set.join(',')} WHERE id=?`).bind(...val, me.id).run();
      let name;
      if (typeof body.show_name === 'boolean') {
        name = await E.syncName(env, me.id, true);
        if (name !== 'ok') await env.DB.prepare('UPDATE users SET show_name=? WHERE id=?').bind(me.show_name, me.id).run();
      }
      if (style) { if (me.ub_on) await ubCall(env, me.id, 'restyle').catch(() => {}); if (me.show_name) await E.syncName(env, me.id, true); }
      const st = await state(env, await E.getUser(env, me.id));
      if (name && name !== 'ok') st.warn = { noconn: $t('Сначала включите «Серия растёт сама» или «У имён друзей».'), noright: $t('Разрешите боту менять имя: Настройки Telegram, «Автоматизация чатов».'), fail: $t('Telegram не дал сменить имя. Попробуйте позже.') }[name];
      return json(st);
    }
    case 'proof': return json(await E.proof(env, me));
    case 'devices': { if (!await once(env, me.id, 'devices:' + Math.floor(Date.now() / 6e4))) return json({}); let r = await say(env, me.id, M.devices()); if (!r.ok && r.error_code !== 403) r = await say(env, me.id, M.devices(true)); return r.ok ? json({}) : bad($t('Не получилось написать вам. Откройте Настройки Telegram, раздел «Устройства».')); }
    case 'live': { const e = await L.setStatus(env, me, body.on === true); return e ? bad(e) : json(await state(env, await E.getUser(env, me.id))); }
    case 'folder': {
      if (!me.ub_on) return bad($t('Сначала войдите в аккаунт.')); const on = body.on === true; await env.DB.prepare('UPDATE users SET folder=? WHERE id=?').bind(on ? 1 : 0, me.id).run();
      const r = await ubCall(env, me.id, 'folder', { fresh: on }); if (r.fail) { await env.DB.prepare('UPDATE users SET folder=? WHERE id=?').bind(me.folder, me.id).run(); return bad(r.fail); }
      return json({ ...await state(env, await E.getUser(env, me.id)), empty: !!r.empty });
    }
    case 'bio': { if (!me.ub_on) return bad($t('Сначала войдите в аккаунт.')); if (body.off) await L.dropBio(env, me.id); else { const e = await L.askBio(env, me, body.id, body.label); if (e) return bad(e); } return json(await state(env, await E.getUser(env, me.id))); }
    case 'bioanswer': { if (!await L.answerBio(env, me, Number(body.uid) || 0, body.ok === true, String(body.ts || '-'))) return bad($t('Этот запрос уже не действует.')); return json(await state(env, await E.getUser(env, me.id))); }
    case 'greet': { const r = body.off ? await L.ungreet(env, me) : await L.greet(env, me, body.text, body.ids); if (typeof r === 'string') return bad(r); return json({ ...await state(env, await E.getUser(env, me.id)), done: r }); }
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
      if (!['status', 'qr', 'resend', 'start', 'code', 'password', 'sync', 'add', 'pin', 'logout'].includes(body.op)) return bad($t('Неизвестное действие.'));
      const r = await ubCall(env, me.id, body.op, { api_id: body.api_id, api_hash: body.api_hash, phone: body.phone, code: body.code, password: body.password, fresh: body.fresh === true, pin: body.pin === true });
      return r.fail ? bad(r.fail) : json(r);
    }
    case 'shield': {
      if (!me.ub_on) return json({ stage: 'none' }); if (!['view', 'on', 'check', 'kick', 'test', 'forgot', 'keep', 'nowin', 'auto', 'mine', 'window', 'friend', 'fk', 'off'].includes(body.do)) return bad($t('Неизвестное действие.'));
      const r = await ubCall(env, me.id, 'shield', { do: body.do, pin: String(body.pin || '').slice(0, 12), id: body.id == null ? null : String(body.id).slice(0, 40), on: body.on === true, auto: body.auto === true, tz: me.tz }); return r.fail ? bad(r.fail) : json(r.shield || { stage: 'none' });
    }
    case 'delete': {
      /* Включена защита — без её кода данные не удалить: иначе это сделал бы взломщик */
      if (me.ub_on) { const r = await ubCall(env, me.id, 'logout'); if (r.fail) return bad(r.fail); }
      if (me.live) await L.setStatus(env, me, false); for (const r of (await env.DB.prepare('SELECT uid FROM bios WHERE peer=?').bind(me.id).all()).results) await L.dropBio(env, r.uid);
      await Photos.wipe(env, me.id); await env.DB.prepare('DELETE FROM raffle WHERE uid=?').bind(me.id).run();
      if (me.name_tag) { await env.DB.prepare('UPDATE users SET show_name=0 WHERE id=?').bind(me.id).run(); await E.syncName(env, me.id, true); }
      const fs = (await env.DB.prepare('SELECT * FROM flames WHERE a=?1 OR b=?1').bind(me.id).all()).results;
      for (const f of fs) {
        if (f.status === 'active') await E.endFlame(env, f, me.id);
        await env.DB.batch(['DELETE FROM activity WHERE flame=?', 'DELETE FROM counts WHERE flame=?', 'DELETE FROM events WHERE flame=?', 'DELETE FROM flametoys WHERE flame=?', 'DELETE FROM flames WHERE id=?'].map(s => env.DB.prepare(s).bind(f.id)));
      }
      await env.DB.batch(['DELETE FROM soulmsg WHERE uid=?', 'DELETE FROM soulone WHERE uid=?', 'DELETE FROM soulmem WHERE uid=?', 'DELETE FROM soultask WHERE uid=?', 'DELETE FROM awards WHERE uid=?', 'DELETE FROM yearuse WHERE uid=?', 'DELETE FROM city_pass WHERE uid=?', 'DELETE FROM village WHERE uid=?', 'DELETE FROM srcs WHERE uid=?', 'DELETE FROM passes WHERE uid=?1 OR peer=?1', 'DELETE FROM passask WHERE uid=?', 'DELETE FROM pollv WHERE uid=?', "UPDATE clips SET uid=0, url='', why='' WHERE uid=?", 'DELETE FROM village_pass WHERE uid=?', 'DELETE FROM city_goods WHERE uid=?', 'DELETE FROM city_gifts WHERE uid=?', 'DELETE FROM unlocks WHERE uid=?', 'DELETE FROM invsent WHERE uid=?', 'DELETE FROM invopen WHERE uid=?1 OR peer=?1', 'DELETE FROM bios WHERE uid=?1 OR peer=?1', 'DELETE FROM refs WHERE uid=?1 OR by=?1', 'DELETE FROM points WHERE uid=?', 'DELETE FROM acts WHERE uid=?', "UPDATE gifts SET text='' WHERE uid=?", 'DELETE FROM cards WHERE uid=?', 'DELETE FROM city WHERE uid=?', 'DELETE FROM toys WHERE uid=?', 'DELETE FROM flametoys WHERE uid=?', 'DELETE FROM aiday WHERE uid=?', 'DELETE FROM asks WHERE uid=?', 'DELETE FROM toygifts WHERE uid=?1 OR fo=?1', 'DELETE FROM biz WHERE uid=?', "DELETE FROM sent WHERE uid=? AND k NOT LIKE 'login:%' AND k NOT LIKE 'resend:%' AND k NOT LIKE 'qr:%' AND k NOT LIKE 'pair:%'", 'DELETE FROM users WHERE id=?'].map(s => env.DB.prepare(s).bind(me.id)));
      return json({ ok: true });
    }
  }
  return bad($t('Нет такого адреса.'), 404);
}
