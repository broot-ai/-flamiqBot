/* Деревня Серийчика: отдельная карта, не связанная с городом. Дом покупают за монетки, их собирают и зарабатывают в деревне.
   Настоящие деньги и звёзды здесь не участвуют. Домов в деревне 32: когда свободных нет, открывается следующая деревня */
import { hmac, hex, same, rid } from './tg.js';
import * as E from './engine.js';
import { isAdmin } from './userbot.js';
import { mask, plain } from './cityword.js';
import { HOMES } from '../public/village/js/homes.js';

export const START = 300, COIN = 5, COINS = 30, JOBS = 10, FULL = 16, MAXV = 200, FIRE = ['fire', 'blue', 'pink', 'mint', 'gold', 'violet'], WALLS = 6, FLOORS = 4, EMO = ['hi', 'lol', 'love', 'five', 'dance', 'party', 'yes', 'no'];
export const SHUT = 'Деревня пока открыта только по ссылке. Попросите её у друга.';
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } }, BY = new Map(HOMES.map(h => [h.id, h])), dayOf = now => Math.floor((now + 108e5) / 864e5); // день меняется в полночь по Москве
/* ---------- вход: администраторы и те, кто пришёл по ссылке ---------- */
export const isOpen = env => env.VILLAGE_OPEN === '1';
const keyOf = async env => (await env.DB.prepare("SELECT v FROM meta WHERE k='village_key'").first())?.v || null;
export const guest = async (env, uid) => !!await env.DB.prepare("SELECT 1 x FROM village_pass WHERE uid=? AND EXISTS(SELECT 1 FROM meta WHERE k='village_key')").bind(uid).first();
export const allowed = async (env, uid) => isOpen(env) || isAdmin(env, uid) || await guest(env, uid);
export async function welcome(env, uid, start) { const k = String(start || '').match(/^dom_(\w{12})$/)?.[1]; if (k && k === await keyOf(env)) await env.DB.prepare('INSERT OR IGNORE INTO village_pass(uid,ts) VALUES(?,?)').bind(uid, Date.now()).run(); }
/* Новая ссылка отзывает и прежние пропуска. Дома и монеты остаются */
export async function link(env, op) {
  if (op === 'off') await env.DB.prepare("DELETE FROM meta WHERE k='village_key'").run();
  if (op === 'new') await env.DB.batch([env.DB.prepare("INSERT INTO meta(k,v) VALUES('village_key',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(rid(12)), env.DB.prepare('DELETE FROM village_pass')]);
  return { key: await keyOf(env), n: (await env.DB.prepare('SELECT COUNT(*) n FROM village_pass').first()).n };
}
export async function mini(env, uid) { if (!await allowed(env, uid)) return null; const r = await env.DB.prepare('SELECT money,v,house FROM village WHERE uid=?').bind(uid).first(), adm = isAdmin(env, uid); return { money: r?.money ?? START, house: r?.house || null, v: r?.v || null, sold: (await env.DB.prepare('SELECT COUNT(*) n FROM village WHERE house IS NOT NULL').first()).n, key: adm && !isOpen(env) ? await keyOf(env) : null }; }
/* ---------- человек ---------- */
const nameOf = u => mask(plain(u.first_name, 20)) || 'Серийчик';
export const styleOf = s => ({ fire: FIRE.includes(s?.fire) ? s.fire : 'fire', wall: Number.isInteger(s?.wall) && s.wall >= 0 && s.wall < WALLS ? s.wall : 0, floor: Number.isInteger(s?.floor) && s.floor >= 0 && s.floor < FLOORS ? s.floor : 0 });
export async function row(env, uid, now = Date.now()) {
  await env.DB.prepare('INSERT OR IGNORE INTO village(uid,money,created) VALUES(?,?,?)').bind(uid, START, now).run(); const r = await env.DB.prepare('SELECT * FROM village WHERE uid=?').bind(uid).first(), d = dayOf(now);
  if (r.day !== d) { await env.DB.prepare("UPDATE village SET day=?1, coins='[]', jobs=0 WHERE uid=?2 AND day<>?1").bind(d, uid).run(); r.day = d; r.coins = '[]'; r.jobs = 0; }
  return { ...r, coins: J(r.coins, []), style: styleOf(J(r.style, {})), job: J(r.job, null) };
}
/* Куда войти: названная деревня, своя, а иначе первая, где есть свободный дом */
async function where(env, r, want) {
  if (Number.isInteger(want) && want > 0 && want <= MAXV) return Math.min(want, await last(env)); if (r.v && r.house) return r.v;
  const full = new Map((await env.DB.prepare('SELECT v, COUNT(*) n FROM village WHERE house IS NOT NULL GROUP BY v').all()).results.map(x => [x.v, x.n])); for (let v = 1; v <= MAXV; v++) if ((full.get(v) || 0) < HOMES.length) return v; return MAXV;
}
/* Сколько деревень открыто: все заселённые и ещё одна со свободными домами */
async function last(env) { const l = (await env.DB.prepare('SELECT v, COUNT(*) n FROM village WHERE house IS NOT NULL GROUP BY v ORDER BY v').all()).results, top = l.at(-1); return !top ? 1 : l.length === top.v && l.every(x => x.n >= HOMES.length) ? Math.min(MAXV, top.v + 1) : top.v; }
const homes = async (env, v, uid) => (await env.DB.prepare('SELECT m.house h, m.uid, m.open, m.style, u.first_name FROM village m JOIN users u ON u.id=m.uid WHERE m.v=? AND m.house IS NOT NULL').bind(v).all()).results.map(x => ({ h: x.h, n: nameOf(x), open: x.open, s: styleOf(J(x.style, {})), ...(x.uid === uid && { me: 1 }) }));
const mine = r => ({ money: r.money, home: r.house ? { v: r.v, h: r.house, open: r.open } : null, style: r.style, day: r.day, coins: r.coins, job: r.job && { to: r.job.to, pay: r.job.pay, k: r.job.k }, jobs: Math.max(0, JOBS - r.jobs) });
export async function enter(env, me, b = {}, now = Date.now()) {
  const r = await row(env, me.id, now), v = await where(env, r, b.v); return { ...mine(r), name: nameOf(me), v, last: await last(env), list: await homes(env, v, me.id), ticket: await ticket(env, me.id, v, now) };
}
export async function coin(env, uid, i, now = Date.now()) {
  if (!Number.isInteger(i) || i < 0 || i >= COINS) return { error: 'Нет такой монетки.' }; const r = await row(env, uid, now); if (r.coins.includes(i)) return mine(r);
  if (now - r.last < 700) return { error: 'Слишком быстро.', soon: 1 }; const c = JSON.stringify([...r.coins, i]);
  /* прибавляем, только если за это время никто другой с того же аккаунта ничего не поменял */
  const x = await env.DB.prepare('UPDATE village SET coins=?1, money=money+?2, last=?3 WHERE uid=?4 AND coins=?5').bind(c, COIN, now, uid, JSON.stringify(r.coins)).run(); if (!x.meta.changes) return { error: 'Слишком быстро.', soon: 1 }; return mine({ ...r, coins: [...r.coins, i], money: r.money + COIN });
}
/* Доставка: отнести корзинку от фермера к дому. Быстрее, чем дойти, выполнить нельзя */
const FARM = [-60, 47], GOODS = ['milk', 'bread', 'apple', 'honey'];
export async function job(env, uid, op, now = Date.now()) {
  const r = await row(env, uid, now);
  if (op === 'take') { if (r.job) return mine(r); if (r.jobs >= JOBS) return { error: 'На сегодня корзинки закончились. Приходите завтра.' }; const L = HOMES.filter(h => h.m !== 'mush' && h.id !== r.house), h = L[Math.floor(Math.random() * L.length)], d = Math.hypot(h.x - FARM[0], h.z - FARM[1]), j = { to: h.id, pay: 20 + Math.round(d / 10) * 2, k: GOODS[Math.floor(Math.random() * GOODS.length)], at: now, min: Math.round(d / 9 * 1000) }; await env.DB.prepare('UPDATE village SET job=? WHERE uid=? AND job IS NULL').bind(JSON.stringify(j), uid).run(); return mine(await row(env, uid, now)); }
  if (op === 'drop') { await env.DB.prepare('UPDATE village SET job=NULL WHERE uid=?').bind(uid).run(); return mine({ ...r, job: null }); }
  if (op === 'done') { if (!r.job) return { error: 'У вас нет корзинки.' }; if (now - r.job.at < r.job.min) return { error: 'Слишком быстро.' }; const x = await env.DB.prepare('UPDATE village SET job=NULL, jobs=jobs+1, money=money+?1 WHERE uid=?2 AND job IS NOT NULL AND jobs<?3').bind(r.job.pay, uid, JOBS).run(); if (!x.meta.changes) return { error: 'Эта корзинка уже доставлена.' }; return { ...mine(await row(env, uid, now)), paid: r.job.pay }; }
  return { error: 'Не понял действие.' };
}
/* Покупка одной командой базы: и монеты, и свободен ли дом, проверяются в ней же */
export async function buy(env, me, v, id, now = Date.now()) {
  const h = BY.get(id); if (!h) return { error: 'Нет такого дома.' }; const r = await row(env, me.id, now); if (r.house) return { error: 'У вас уже есть дом. Сначала продайте его.' }; if (!Number.isInteger(v) || v < 1 || v > await last(env)) return { error: 'Нет такой деревни.' }; if (r.money < h.price) return { error: 'Не хватает монет.', need: h.price - r.money };
  try { const x = await env.DB.prepare('UPDATE village SET money=money-?1, v=?2, house=?3, paid=?1, bought=?4, open=1 WHERE uid=?5 AND house IS NULL AND money>=?1').bind(h.price, v, id, now, me.id).run(); if (!x.meta.changes) return { error: 'Не хватает монет.' }; }
  catch (e) { if (/UNIQUE|constraint/i.test(String(e?.message))) return { error: 'Этот дом только что купили.', taken: 1 }; throw e; }
  await shout(env, v); return { ...mine(await row(env, me.id, now)), list: await homes(env, v, me.id) };
}
/* Продажа возвращает всю цену: переехать можно без потерь */
export async function sell(env, me, now = Date.now()) { const r = await row(env, me.id, now); if (!r.house) return { error: 'У вас нет дома.' }; const x = await env.DB.prepare('UPDATE village SET money=money+paid, paid=0, v=NULL, house=NULL, bought=NULL WHERE uid=? AND house=? AND v=?').bind(me.id, r.house, r.v).run(); if (x.meta.changes) await shout(env, r.v); return { ...mine(await row(env, me.id, now)), list: await homes(env, r.v, me.id) }; }
export async function home(env, me, b) { const r = await row(env, me.id), s = styleOf({ ...r.style, ...(b.style && typeof b.style === 'object' ? b.style : {}) }), open = typeof b.open === 'boolean' ? b.open ? 1 : 0 : r.open; await env.DB.prepare('UPDATE village SET style=?, open=? WHERE uid=?').bind(JSON.stringify(s), open, me.id).run(); if (r.house) await shout(env, r.v); return mine({ ...r, style: s, open }); }
export const list = (env, v, uid) => homes(env, v, uid);
/* Сказать комнате, что дома изменились */
async function shout(env, v) { try { await env.VILLAGE.get(env.VILLAGE.idFromName('v-' + v)).fetch('https://village/homes', { method: 'POST' }); } catch {} }
/* ---------- билет в комнату ---------- */
const sign = async (env, s) => hex(await hmac(await hmac(env.BOT_TOKEN, 'seriychik-village-v1'), s));
export async function ticket(env, uid, v, now = Date.now()) { const s = `${uid}.${v}.${now + 6e4}.${rid(8)}`; return s + '.' + await sign(env, s); }
export async function readTicket(env, t, now = Date.now()) { const m = /^((\d{1,16})\.(\d{1,3})\.(\d{13})\.[A-Za-z0-9]{8})\.([0-9a-f]{64})$/.exec(t || ''); if (!m || !same(await sign(env, m[1]), m[5]) || Number(m[4]) < now) return null; return { uid: Number(m[2]), v: Number(m[3]) }; }
export async function socket(env, req) {
  if (req.headers.get('upgrade') !== 'websocket') return new Response('Нужен WebSocket', { status: 426 }); if (req.headers.get('origin') !== new URL(env.PUBLIC_URL).origin) return new Response('no', { status: 403 });
  const [proto, t] = (req.headers.get('sec-websocket-protocol') || '').split(',').map(s => s.trim()), k = proto === 'seriychik' && await readTicket(env, t); if (!k) return new Response('Билет устарел', { status: 401 }); if (!await allowed(env, k.uid)) return new Response('no', { status: 403 });
  const h = new Headers(req.headers); h.set('x-uid', String(k.uid)); h.set('x-v', String(k.v)); h.set('x-ticket', t.slice(-64)); return env.VILLAGE.get(env.VILLAGE.idFromName('v-' + k.v)).fetch(new Request('https://village/', { headers: h }));
}
/* ---------- комната: кто где стоит и какие рожицы показывает. Писать здесь нельзя, поэтому хранить нечего ---------- */
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, r2 = v => Math.round(v * 100) / 100;
export class Village {
  constructor(ctx, env) { this.ctx = ctx; this.env = env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env; this.P = new Map(); this.used = new Set(); try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch {} for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.id) this.P.set(a.id, { ...a, ws, n0: 0, t0: 0 }); } }
  now() { return Date.now(); }
  send(p, m) { try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch {} }
  all(m, but) { const s = JSON.stringify(m); for (const p of this.P.values()) if (p !== but) this.send(p, s); }
  view(p) { return { id: p.id, n: p.n, f: p.f, p: p.p }; }
  keep(p) { const { ws, n0, t0, kept, ...a } = p; void n0; void t0; void kept; try { ws.serializeAttachment(a); } catch {} }
  async fetch(req) {
    if (new URL(req.url).pathname === '/homes') { this.all({ t: 'homes' }); return new Response('ok'); }
    const uid = Number(req.headers.get('x-uid')), one = req.headers.get('x-ticket'); if (this.used.has(one)) return new Response('Билет уже использован', { status: 401 }); this.used.add(one); if (this.used.size > 300) this.used = new Set([...this.used].slice(-60));
    const u = await E.getUser(this.env, uid); if (!u || await this.env.DB.prepare('SELECT 1 FROM bans WHERE uid=?').bind(uid).first()) return new Response('no', { status: 403 });
    for (const p of [...this.P.values()]) if (p.uid === uid) { this.send(p, { t: 'bye' }); this.drop(p, 4001); }
    if (this.P.size >= FULL) return new Response('Мест нет', { status: 503 });
    const r = await row(this.env, uid), pair = new WebSocketPair(), ws = pair[1]; this.ctx.acceptWebSocket(ws); let id = 1; while (this.P.has(id)) id++;
    const p = { ws, id, uid, n: nameOf(u), f: r.style.fire, p: null, n0: 0, t0: 0 }; this.P.set(id, p); this.keep(p); this.send(p, { t: 'hello', id, players: [...this.P.values()].filter(x => x !== p).map(x => this.view(x)) }); this.all({ t: 'j', p: this.view(p) }, p);
    return new Response(null, { status: 101, webSocket: pair[0], headers: { 'sec-websocket-protocol': 'seriychik' } });
  }
  find(ws) { for (const p of this.P.values()) if (p.ws === ws) return p; return null; }
  webSocketMessage(ws, raw) {
    const p = this.find(ws); if (!p || typeof raw !== 'string' || raw.length > 200) return; const t = this.now(); if (t - p.t0 > 5000) { p.t0 = t; p.n0 = 0; } if (++p.n0 > 60) { if (p.n0 > 300) this.drop(p, 4008); return; }
    const m = J(raw, null); if (!Array.isArray(m)) return;
    /* p: x, y, z, поворот, движение, дом (0 — на улице) */
    if (m[0] === 'p' && num(m[1], -130, 130) && num(m[2], -20, 90) && num(m[3], -130, 130) && num(m[4], -7, 7) && num(m[5], 0, 9) && (m[6] === 0 || BY.has(m[6]))) { p.p = [r2(m[1]), r2(m[2]), r2(m[3]), r2(m[4]), Math.round(m[5]), m[6]]; this.all(['p', p.id, ...p.p], p); if (!p.kept || t - p.kept > 1e4) { p.kept = t; this.keep(p); } }
    if (m[0] === 'e' && EMO.includes(m[1])) this.all(['e', p.id, m[1]], p);
    if (m[0] === 'f' && FIRE.includes(m[1])) { p.f = m[1]; this.keep(p); this.all(['f', p.id, m[1]], p); }
  }
  drop(p, code = 1000) { if (!this.P.delete(p.id)) return; try { p.ws.close(code); } catch {} this.all({ t: 'l', id: p.id }); }
  webSocketClose(ws) { const p = this.find(ws); if (p) this.drop(p); }
  webSocketError(ws) { const p = this.find(ws); if (p) this.drop(p); }
}
