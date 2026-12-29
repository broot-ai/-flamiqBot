/* Город Серийчика: общие комнаты игры. Один Durable Object — одна комната до 20 человек.
   В базе лежат только находки, искры, победы и наряд. Тексты чата живут в памяти комнаты и пропадают вместе с ней */
import { hmac, hex, same, say, esc, rid, tell } from './tg.js';
import * as E from './engine.js';
import { isAdmin, isOwner } from './userbot.js';
import * as Toys from './toys.js';
import * as Goods from './goods.js';
import { check, mask, plain } from './cityword.js';
import { World } from './world.js';
import { Voice, ready as voiceReady } from './voice.js';
import { Phones } from './phone.js';
import { OWN, HERD } from '../public/city/js/kinds.js';
import { SPOTS, SPARKS, LAND } from './citymap.js';
import { ITEMS, CLASSIC, HIDDEN, GRANTED, SLOT, FIRE, EMO, FREE, GAMES, ORDER, ZONES, RACES, RING, MASKS, QUESTS, questsOf, PAY, VARSITY, PLATES, cityDay, cityHour, cleanStyle } from '../public/city/js/play.js';

export const FULL = 20, ROOMS = 3;
/* Потолок на сутки: примерно 40% бесплатной нормы Cloudflare. Остальное всегда остаётся боту */
export const CAP = { secs: 40000, msgs: 700000 };
const J = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } }, utcDay = (t = Date.now()) => Math.floor(t / 864e5);
const TICKET = 60e3;
const sign = async (env, s) => hex(await hmac(await hmac(env.BOT_TOKEN, 'seriychik-city-v1'), s));
export async function ticket(env, uid, room, now = Date.now()) { const s = `${uid}.${room}.${now + TICKET}.${rid(8)}`; return s + '.' + await sign(env, s); }
export async function readTicket(env, t, now = Date.now()) {
  const m = /^((\d{1,16})\.(city-\d)\.(\d{13})\.[A-Za-z0-9]{8})\.([0-9a-f]{64})$/.exec(t || ''); if (!m || !same(await sign(env, m[1]), m[5]) || Number(m[4]) < now) return null; return { uid: Number(m[2]), room: m[3] };
}
/* ---------- человек ---------- */
export const best = async (env, uid) => (await env.DB.prepare("SELECT MAX(best) n FROM flames WHERE (a=?1 OR b=?1)").bind(uid).first())?.n || 0;
const lit = async (env, uid) => (await env.DB.prepare("SELECT MAX(streak) n FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).first())?.n || 0;
export async function row(env, uid, make) {
  if (make) await env.DB.prepare('INSERT OR IGNORE INTO city(uid,created) VALUES(?,?)').bind(uid, Date.now()).run();
  const r = await env.DB.prepare('SELECT * FROM city WHERE uid=?').bind(uid).first(); if (!r) return null;
  return { ...r, items: J(r.items, []).filter(i => ITEMS.includes(i)), sparks: J(r.sparks, []), emo: J(r.emo, []), look: J(r.look, {}), quest: J(r.quest, {}) };
}
/* Надеть можно только найденное */
export function cleanLook(l, items) {
  const on = {}; for (const [s, id] of Object.entries(l?.on || {})) if (SLOT[id] === s && items.includes(id)) on[s] = id;
  const all = CLASSIC.every(i => items.includes(i)), c = cleanStyle(l?.c); return { on, fire: FIRE.includes(l?.fire) && (all || l.fire !== 'gold') ? l.fire : 'fire', ...(Object.keys(c).length && { c }) };
}
export const nameOf = (u, anon) => !anon && u.username ? '@' + u.username : mask(plain(u.first_name, 20)) || 'Серийчик';
async function questState(r, now = Date.now()) { const d = cityDay(now); if (r.quest.d !== d) r.quest = { d, n: {}, paid: [] }; return r.quest; }
export const questView = q => questsOf(q.d).map(k => ({ k, t: QUESTS[k][0], n: Math.min(q.n[k] || 0, QUESTS[k][1]), of: QUESTS[k][1], ok: q.paid.includes(k) }));

/* ---------- адреса приложения ---------- */
async function rooms(env, now) { const l = (await env.DB.prepare('SELECT * FROM city_rooms WHERE ts>?').bind(now - 12e4).all()).results; return Object.fromEntries(l.map(r => [r.room, r.n])); }
async function spent(env, now) { return await env.DB.prepare('SELECT * FROM city_day WHERE day=?').bind(utcDay(now)).first() || { secs: 0, msgs: 0 }; }
async function top(env, uid) {
  const l = (await env.DB.prepare('SELECT c.uid, c.items, c.wins, c.anon, u.first_name, u.username FROM city c JOIN users u ON u.id=c.uid WHERE c.pub=1 AND c.uid NOT IN (SELECT uid FROM bans) AND c.items<>\'[]\' ORDER BY json_array_length(c.items) DESC, c.wins DESC, c.created LIMIT 10').all()).results;
  return l.map(r => ({ n: nameOf(r, r.anon), found: J(r.items, []).length, wins: r.wins, me: r.uid === uid }));
}
/* Город открыт администраторам и тем, кто пришёл по ссылке с ключом. Открыть всем — переменная CITY_OPEN = "1".
   Ключ лежит только в базе. Нет ключа — вход по ссылке выключен, и прежние гости тоже ждут */
export const isOpen = env => env.CITY_OPEN === '1', SHUT = 'Город пока открыт только по ссылке. Попросите её у друга.';
const cityKey = async env => (await env.DB.prepare("SELECT v FROM meta WHERE k='city_key'").first())?.v || null;
export const guest = async (env, uid) => !!await env.DB.prepare("SELECT 1 x FROM city_pass WHERE uid=? AND EXISTS(SELECT 1 FROM meta WHERE k='city_key')").bind(uid).first();
export const allowed = async (env, uid) => isOpen(env) || isAdmin(env, uid) || await guest(env, uid);
/* start подписан Telegram: подставить чужой ключ нельзя, его надо знать */
export async function welcome(env, uid, start) { const k = String(start || '').match(/^play_(\w{12})$/)?.[1]; if (k && k === await cityKey(env)) await env.DB.prepare('INSERT OR IGNORE INTO city_pass(uid,ts) VALUES(?,?)').bind(uid, Date.now()).run(); }
export async function cityLink(env, op) {
  if (op === 'off') await env.DB.prepare("DELETE FROM meta WHERE k='city_key'").run();
  /* Новая ссылка отзывает и прежние пропуска: все, кто вошёл по старой, заходят заново. Прогресс в таблице city остаётся */
  if (op === 'new') await env.DB.batch([env.DB.prepare("INSERT INTO meta(k,v) VALUES('city_key',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(rid(12)), env.DB.prepare('DELETE FROM city_pass')]);
  return { key: await cityKey(env), n: (await env.DB.prepare('SELECT COUNT(*) n FROM city_pass').first()).n };
}
export const cityMini = async (env, uid, now = Date.now()) => { if (!await allowed(env, uid)) return null; const all = isOpen(env); return { open: all || await guest(env, uid), key: all || !isAdmin(env, uid) ? null : await cityKey(env), found: J((await env.DB.prepare('SELECT items FROM city WHERE uid=?').bind(uid).first())?.items, []).length, online: Object.values(await rooms(env, now)).reduce((a, n) => a + n, 0) }; };
export async function cityState(env, me, now = Date.now()) {
  const r = await row(env, me.id), rs = await rooms(env, now), q = r ? await questState(r, now) : { d: cityDay(now), n: {}, paid: [] };
  /* Кто из ваших друзей по огоньку сейчас в городе */
  const pals = (await env.DB.prepare("SELECT u.first_name n FROM flames f JOIN city c ON c.uid=CASE WHEN f.a=?1 THEN f.b ELSE f.a END JOIN users u ON u.id=c.uid WHERE (f.a=?1 OR f.b=?1) AND f.status='active' AND c.room IS NOT NULL AND c.seen>?2").bind(me.id, now - 12e4).all()).results.map(x => x.n);
  return { open: isOpen(env) || !!await cityKey(env), call: isOpen(env) || isAdmin(env, me.id), items: r?.items || [], money: r?.money || 0, wins: r?.wins || 0, games: r?.games || 0, fives: r?.fives || 0, anon: !!r?.anon, been: !!r, all: ITEMS.length, classic: CLASSIC.length, quests: questView(q), online: Object.values(rs).reduce((a, n) => a + n, 0), pals, top: await top(env, me.id) };
}
export async function enter(env, me, b, now = Date.now()) {
  const r = await row(env, me.id, true), anon = b.anon === undefined ? r.anon : b.anon === true ? 1 : 0; if (anon !== r.anon) await env.DB.prepare('UPDATE city SET anon=? WHERE uid=?').bind(anon, me.id).run();
  const out = { you: { name: nameOf(me, anon), nick: me.username ? '@' + me.username : null, first: mask(plain(me.first_name, 20)), best: await best(env, me.id) }, anon: !!anon, items: r.items, sparks: r.sparks, money: r.money, emo: r.emo, look: cleanLook(r.look, r.items), wins: r.wins, first: !r.seen, toys: await Toys.state(env, me.id), goods: await Goods.state(env, me.id) };
  /* Заглянуть в прогресс можно и без выхода к людям */
  if (b.solo) return out;
  const s = await spent(env, now); if (s.secs >= CAP.secs || s.msgs >= CAP.msgs) return { ...out, closed: 'Сегодня в городе было слишком людно, и общий режим отдыхает до 5 утра по Москве. Гулять одному можно, находки сохранятся.' };
  const rs = await rooms(env, now), pal = (await env.DB.prepare("SELECT c.room FROM flames f JOIN city c ON c.uid=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE (f.a=?1 OR f.b=?1) AND f.status='active' AND c.room IS NOT NULL AND c.seen>?2 LIMIT 1").bind(me.id, now - 12e4).first())?.room;
  const own = r.room && now - (r.seen || 0) < 12e4 ? r.room : null, list = Array.from({ length: ROOMS }, (_, i) => 'city-' + (i + 1)), room = [own, pal, ...list.sort((a, z) => (rs[z] || 0) - (rs[a] || 0))].find(x => x && ((rs[x] || 0) < FULL || x === own));
  if (!room) return { ...out, closed: 'В городе сейчас нет свободных мест. Погуляйте одному и зайдите чуть позже.' };
  /* В списке лучших видны только те, кто сам вышел к людям */
  if (!r.pub) await env.DB.prepare('UPDATE city SET pub=1 WHERE uid=?').bind(me.id).run();
  return { ...out, ticket: await ticket(env, me.id, room, now) };
}
/* Находки одиночной прогулки: игра присылает их сама, поэтому принимаем не чаще, чем реально найти */
export async function solo(env, me, b, now = Date.now()) {
  const r = await row(env, me.id, true); let n = 0;
  /* Пока человек в комнате, прогресс ведёт она */
  if (r.room && now - (r.seen || 0) < 9e4) return { error: 'Вы сейчас в общем городе на другом экране.' };
  if (typeof b.item === 'string') { if (!ITEMS.includes(b.item) || GRANTED.includes(b.item) && b.item !== 'goldhood') return { error: 'Нет такой вещи.' }; if (!r.items.includes(b.item)) { if (now - (r.seen || 0) < 3000) return { error: 'Слишком быстро.' }; if (b.item === 'varsity') { if (r.money < VARSITY) return { error: 'Не хватает искр.' }; r.money -= VARSITY; } r.items.push(b.item); } }
  if (Array.isArray(b.sparks)) for (const i of b.sparks.slice(0, 12)) if (Number.isInteger(i) && i >= 0 && i < SPARKS.length && !r.sparks.includes(i)) { r.sparks.push(i); r.money++; n++; }
  if (Number.isInteger(b.arc) && b.arc > 0 && b.arc < 6) { const q = await questState(r, now); if ((q.arc || 0) < 3) { q.arc = (q.arc || 0) + 1; r.money += b.arc * 2; } }
  if (b.look) r.look = cleanLook(b.look, r.items);
  if (typeof b.buy === 'string') { const e = EMO.find(e => e[0] === b.buy); if (!e?.[2] || r.emo.includes(b.buy)) return { error: 'Этот стикер уже открыт.' }; if (r.money < e[2]) return { error: 'Не хватает искр.' }; r.money -= e[2]; r.emo.push(b.buy); }
  await env.DB.prepare('UPDATE city SET items=?, sparks=?, money=?, emo=?, look=?, seen=CASE WHEN ?6 THEN ?7 ELSE seen END, quest=?9 WHERE uid=?8').bind(JSON.stringify(r.items), JSON.stringify(r.sparks), r.money, JSON.stringify(r.emo), JSON.stringify(r.look), b.item ? 1 : 0, now, me.id, JSON.stringify(r.quest)).run();
  return { items: r.items, money: r.money, emo: r.emo };
}
/* Вход в комнату: билет выдаёт /api/city/enter, он живёт минуту. В адресе его нет, чтобы не попал в журналы */
export async function socket(env, req) {
  if (req.headers.get('upgrade') !== 'websocket') return new Response('Нужен WebSocket', { status: 426 });
  const from = req.headers.get('origin'); if (from !== new URL(env.PUBLIC_URL).origin) return new Response('no', { status: 403 });
  const [proto, t] = (req.headers.get('sec-websocket-protocol') || '').split(',').map(s => s.trim()), k = proto === 'seriychik' && await readTicket(env, t); if (!k) return new Response('Билет устарел', { status: 401 }); if (!await allowed(env, k.uid)) return new Response('no', { status: 403 });
  const h = new Headers(req.headers); h.set('x-uid', String(k.uid)); h.set('x-room', k.room); h.set('x-ticket', t.slice(-64)); return env.CITY.get(env.CITY.idFromName(k.room)).fetch(new Request('https://city/', { headers: h }));
}

/* ---------- комната ---------- */
const TICK = 200, REST = 40e3, num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, r2 = v => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const spot = a => Array.isArray(a) && a.length === 4 && a.every(v => num(v, -545, 300));
const WALK = m => m <= 4 || m === 8;
export class City {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env; this.P = new Map(); this.chat = []; this.cars = {}; this.steeds = {}; this.world = new World(this); this.voice = new Voice(this); this.phones = new Phones(this); this.round = null; this.turn = 0; this.nextAt = 0; this.used = { secs: 0, msgs: 0, at: 0 }; this.tickets = new Set(); this.pairs = new Set();
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch {}
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a?.id) this.P.set(a.id, { ...a, ws, moved: 0, seenZ: new Set(a.vz || []) }); }
    ctx.blockConcurrencyWhile?.(async () => { this.cars = await ctx.storage.get('cars2') || {}; this.steeds = await ctx.storage.get('steeds') || {}; for (const c of Object.values(this.steeds)) if (!this.P.has(c.d)) c.d = 0; this.world.load(await ctx.storage.get('world')); this.voice.load(await ctx.storage.get('voice')); for (const c of Object.values(this.cars)) { if (!this.P.has(c.d)) c.d = 0; if (!this.P.has(c.p)) c.p = 0; } });
  }
  now() { return Date.now(); }
  send(p, m) { try { p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch {} }
  all(m, but) { const s = JSON.stringify(m); for (const p of this.P.values()) if (p !== but) this.send(p, s); }
  note(p, s) { this.send(p, { t: 'no', s }); }
  keep(p) { const { ws, r, moved, seenZ, bk, said, last, ...a } = p; void r; void moved; void bk; void said; void last; /* тексты чата не храним */ try { ws.serializeAttachment({ ...a, vz: [...(seenZ || [])] }); } catch {} }
  view(p) { return { id: p.id, n: p.n, b: p.b, w: p.w, p: p.p, a: p.adm ? 1 : 0, as: p.as || 0, ...(this.phones.seen(p) && { ph: this.phones.seen(p) }) }; }
  async prog(p) { return p.r ||= await row(this.env, p.uid, true); }

  async fetch(req) {
    const uid = Number(req.headers.get('x-uid')); if (new URL(req.url).pathname === '/voice') return this.voice.op(uid, await req.json());
    const room = req.headers.get('x-room'), one = req.headers.get('x-ticket'), proto = { 'sec-websocket-protocol': 'seriychik' };
    if (this.tickets.has(one)) return new Response('Билет уже использован', { status: 401 }); this.tickets.add(one); if (this.tickets.size > 500) this.tickets = new Set([...this.tickets].slice(-100));
    this.room = room; await this.ctx.storage.put('room', room);
    const u = await E.getUser(this.env, uid), r = await row(this.env, uid, true); if (!u || await this.env.DB.prepare('SELECT 1 FROM bans WHERE uid=?').bind(uid).first()) return new Response('no', { status: 403 });
    /* С двух телефонов одновременно не играют: прежнее окно закрывается */
    for (const p of [...this.P.values()]) if (p.uid === uid) { this.send(p, { t: 'bye', s: 'Вы вошли в город на другом экране.' }); this.drop(p, 4001); }
    if (this.P.size >= FULL) return new Response('Мест нет', { status: 503 });
    const pair = new WebSocketPair(), ws = pair[1]; this.ctx.acceptWebSocket(ws);
    let id = 1; while (this.P.has(id)) id++;
    const pa = (await this.env.DB.prepare("SELECT CASE WHEN a=?1 THEN b ELSE a END x FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).all()).results.map(x => x.x);
    const p = { ws, id, uid, n: nameOf(u, r.anon), nick: !r.anon && u.username || '', b: await best(this.env, uid), s: await lit(this.env, uid), w: await this.outfit(uid, r), p: null, pa, adm: isAdmin(this.env, uid), mute: r.mute, r, moved: this.now(), seenZ: new Set(), as: 0 };
    this.P.set(id, p); this.keep(p); const q = await questState(r, this.now());
    this.send(p, { t: 'hello', id, time: this.now(), room, players: [...this.P.values()].filter(x => x !== p).map(x => this.view(x)), pals: [...this.P.values()].filter(x => pa.includes(x.uid)).map(x => x.id), cars: this.cars, steeds: this.steeds, world: this.world.view(), vo: voiceReady(this.env) ? this.voice.list : null, chat: this.chat.slice(-30), round: this.roundView(), money: r.money, items: r.items, emo: r.emo, wins: r.wins, quests: questView(q), adm: p.adm ? 1 : 0, mute: r.mute > this.now() ? r.mute : 0 });
    this.all({ t: 'j', p: this.view(p) }, p); for (const x of this.P.values()) if (x !== p && x.pa.includes(uid)) this.send(x, { t: 'pal', id });
    await this.env.DB.prepare('UPDATE city SET room=?, seen=? WHERE uid=?').bind(room, this.now(), uid).run(); await this.census(); this.start();
    return new Response(null, { status: 101, webSocket: pair[0], headers: proto });
  }
  async census() { this.room ||= await this.ctx.storage.get('room'); if (this.room) await this.env.DB.prepare('INSERT INTO city_rooms(room,n,ts) VALUES(?1,?2,?3) ON CONFLICT(room) DO UPDATE SET n=?2, ts=?3').bind(this.room, this.P.size, this.now()).run(); this.countAt = this.now(); }

  /* ---- уход ---- */
  drop(p, code = 1000) { if (this.P.get(p.id) !== p) return; this.P.delete(p.id); for (const c of Object.values(this.cars)) { if (c.d === p.id) c.d = 0; if (c.p === p.id) c.p = 0; } for (const [i, c] of Object.entries(this.steeds)) if (c.d === p.id) this.unsaddle(+i, c, p); this.phones.gone(p); this.world.left(p.id); this.left(p); const v = this.voice.gone(p).catch(e => console.warn('city', e.message)); this.ctx.waitUntil?.(v); try { p.ws.close(code); } catch {} this.all({ t: 'l', id: p.id }); }
  async webSocketClose(ws) { const p = this.of(ws); if (!p) return; await this.flush(p); this.drop(p); await this.env.DB.prepare('UPDATE city SET room=NULL, seen=? WHERE uid=?').bind(this.now(), p.uid).run(); await this.census(); await this.bill(true); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
  of(ws) { for (const p of this.P.values()) if (p.ws === ws) return p; const a = ws.deserializeAttachment?.(); return a && this.P.get(a.id)?.uid === a.uid ? this.P.get(a.id) : null; }
  async flush(p) { if (!p.r || !p.dirty) return; p.dirty = 0; const r = p.r; await this.env.DB.prepare('UPDATE city SET items=?, sparks=?, money=?, emo=?, look=?, wins=?, games=?, fives=?, quest=?, seen=? WHERE uid=?').bind(JSON.stringify(r.items), JSON.stringify(r.sparks), r.money, JSON.stringify(r.emo), JSON.stringify(r.look), r.wins, r.games, r.fives, JSON.stringify(r.quest), this.now(), p.uid).run(); }
  /* Учёт дневного расхода */
  async bill(force) { const now = this.now(), u = this.used; if (!force && now - u.at < 6e4 || !u.secs && !u.msgs) return; u.at = now; const { secs, msgs } = u; u.secs = u.msgs = 0; const r = await this.env.DB.prepare('INSERT INTO city_day(day,secs,msgs) VALUES(?1,?2,?3) ON CONFLICT(day) DO UPDATE SET secs=secs+?2, msgs=msgs+?3 RETURNING secs, msgs').bind(utcDay(now), Math.round(secs), msgs).first(); if (r && (r.secs >= CAP.secs || r.msgs >= CAP.msgs)) { this.all({ t: 'bye', s: 'На сегодня общий город закрывается. Находки сохранены, гулять можно одному.' }); for (const p of [...this.P.values()]) { await this.flush(p); this.drop(p, 4002); } } }

  /* ---- ход времени: пока кто-то двигается ---- */
  start() { if (this.timer) return; this.wokeAt = this.now(); this.nextAt = Math.max(this.nextAt, this.now() + 45e3); this.timer = setInterval(() => { this.tick().catch(e => console.warn('city', e.message)); }, TICK); }
  async stop() { clearInterval(this.timer); this.timer = null; for (const p of this.P.values()) { await this.flush(p); this.keep(p); } await this.ctx.storage.put('cars2', this.cars); await this.ctx.storage.put('steeds', this.steeds); await this.ctx.storage.put('world', this.world.save()); await this.bill(true); }
  async tick() {
    const now = this.now(); this.used.secs += TICK / 1000; let busy = false; const mv = [];
    for (const p of this.P.values()) { if (now - p.moved < REST) busy = true; if (p.up) { p.up = 0; mv.push([p.id, ...p.p]); } }
    if (mv.length) { const R = this.round, blind = R?.k === 'hide' && R.st === 'set' ? new Set([...R.who].filter(([, w]) => w.role === 'seek').map(([i]) => i)) : null, s = JSON.stringify(['m', ...mv]); for (const p of this.P.values()) if (blind?.has(p.id)) this.send(p, ['m', ...mv.filter(m => !R.who.has(m[0]) || R.who.get(m[0]).role === 'seek')]); else this.send(p, s); }
    this.world.tick(now); this.strays(now); this.phones.tick(now); if (this.phones.ringing) busy = true; await this.voice.tick(now); await this.play(now); if (this.round && this.round.st !== 'wait') busy = true;
    if (now - (this.countAt || 0) > 5e4) { await this.census(); await this.env.DB.prepare('UPDATE city SET seen=? WHERE room=? AND uid IN (SELECT value FROM json_each(?))').bind(now, this.room, JSON.stringify([...this.P.values()].map(p => p.uid))).run(); } if (now - (this.saveAt || 0) > 2e4) { this.saveAt = now; for (const p of this.P.values()) { await this.flush(p); this.keep(p); } } await this.bill();
    if (!busy || !this.P.size) await this.stop();
  }

  /* ---- сообщения ---- */
  async webSocketMessage(ws, raw) {
    const p = this.of(ws); if (!p) { try { ws.close(4003); } catch {} return; } this.used.msgs++;
    const now = this.now(); p.bk = Math.min(40, (p.bk ?? 40) + (now - (p.bt || now)) * .014); p.bt = now; if (--p.bk < 0) { if (++p.over > 200) this.drop(p, 4004); return; } p.over = 0;
    if (typeof raw !== 'string' || raw.length > 1200) return; const m = J(raw, null); if (!Array.isArray(m)) return; const f = { g: 'arcade', p: 'pos', c: 'say', e: 'emote', w: 'wear', i: 'item', s: 'spark', b: 'buy', k: 'car', r: 'join', h: 'hit', a: 'as', x: 'report', z: 'mod', d: 'duo', o: 'hold', f: 'give', M: 'steed', P: 'phone' }[m[0]], g = { v: 'prop', n: 'knock', j: 'rest', l: 'lift', u: 'fly', t: 'paint', y: 'fx', q: 'steal' }[m[0]]; if (f) await this[f](p, m, now); else if (g) this.world[g](p, m, now); if (!this.timer) this.start();
  }
  pos(p, [, x, y, z, yaw, mode, ex = 0, ex2 = 0], now) {
    if (!num(x, -545, 560) || !num(y, -6, 110) || !num(z, -545, 400) || !num(yaw, -7, 7) || !Number.isInteger(mode) || mode < 0 || mode > 9 || !num(ex, -200, 200) || !num(ex2, -200, 200)) return;
    if (mode === 9 && this.steeds[ex]?.d !== p.id) mode = 0; const q = [r2(x), r2(y), r2(z), r2(yaw), mode, r2(ex), r2(ex2)], dt = Math.min(5, (now - (p.pt || now)) / 1000); if (p.p) { const jump = dist(p.p, q); if (jump > 30 * dt + 9) p.tp = now; } else p.tp = now;
    p.p = q; p.pt = now; p.up = 1; p.moved = now;
    if (mode === 5) { const c = this.cars[ex | 0]; if (c?.d === p.id) { if (c.p && c.x !== undefined) { c.run = (c.run || 0) + Math.min(6, Math.hypot(x - c.x, z - c.z)); if (c.run > 60 && !c.told) { c.told = 1; this.quest(p, 'ride'); const o = this.P.get(c.p); if (o) this.quest(o, 'ride'); } } Object.assign(c, { x: q[0], z: q[2], y: q[1], yaw: q[3], m: 1 }); } } this.world.moved(p, now);
    const bx = Math.round(x / 52), bz = Math.round(z / 52); if (bx > -7 && bx < 3 && bz > -7 && bz < 3 && Math.abs(x - bx * 52) < 21 && Math.abs(z - bz * 52) < 21) { const k = bx + ':' + bz; if (!p.seenZ.has(k)) { p.seenZ.add(k); if (p.seenZ.size > 1) this.quest(p, 'visit'); } }
  }
  async say(p, [, raw, near], now) {
    if (p.mute > now) return this.note(p, `Вам закрыли чат ещё на ${Math.ceil((p.mute - now) / 6e4)} мин.`); const c = check(raw, [...this.P.values()].map(x => x.nick).filter(Boolean)); if (!c.s) return c.no && this.note(p, c.no);
    p.ct = (p.ct || []).filter(t => now - t < 1e4); if (p.ct.length >= 4 || now - (p.ct.at(-1) || 0) < 700) return this.note(p, 'Не так быстро. Подождите пару секунд.'); if (p.last === c.s && now - p.ct.at(-1) < 2e4) return this.note(p, 'Вы уже это написали.'); p.ct.push(now); p.last = c.s;
    const m = { t: 'c', id: p.id, n: p.n, x: c.s, at: now, ...(near && { near: 1 }), ...(p.adm && { a: 1 }) }; p.said = [...(p.said || []).slice(-2), c.s];
    if (near) { for (const x of this.P.values()) if (x === p || x.p && p.p && dist(x.p, p.p) < 30) this.send(x, m); } else { this.chat.push(m); if (this.chat.length > 40) this.chat.shift(); this.all(m); }
  }
  async emote(p, [, k], now) {
    const e = EMO.find(e => e[0] === k), r = await this.prog(p); if (!e || e[2] && !r.emo.includes(k) || now - (p.et || 0) < 700) return; p.et = now; this.all({ t: 'e', id: p.id, k });
    if (!p.p) return; const by = [...this.P.values()].filter(x => x !== p && x.p && dist(x.p, p.p) < 12); if (by.length) this.quest(p, 'emo');
    if (k !== 'five') return; p.five = now; const o = by.find(x => now - (x.five || 0) < 4500 && dist(x.p, p.p) < 3 && Math.abs(x.p[1] - p.p[1]) < 1.5); if (!o) return; p.five = o.five = 0; this.all({ t: 'five', a: p.id, b: o.id });
    const key = [p.uid, o.uid].sort().join() + ':' + cityDay(now); if (this.pairs.has(key)) return; this.pairs.add(key);
    for (const [x, y] of [[p, o], [o, p]]) { const r = await this.prog(x); r.fives++; x.dirty = 1; this.quest(x, 'five'); if (x.pa.includes(y.uid)) this.grant(x, 'twin'); }
  }
  /* Игрушку в руках комната берёт из базы: купленное не подделать */
  async outfit(uid, r, h) { const t = await Toys.worn(this.env, uid); return { ...cleanLook(r.look, r.items), ...(t && { t }), ...(h && { h }) }; }
  /* Взять купленное в руки. Еда при этом тратится, цветы — только когда их подарили */
  async hold(p, [, k]) { const r = await this.prog(p); if (k) { if (Goods.isEat(k) ? !await Goods.take(this.env, p.uid, k) : !(await Goods.own(this.env, p.uid))[k]) return this.note(p, 'Этого у вас сейчас нет.'); if (Goods.isEat(k)) this.send(p, { t: 'ate', k, own: await Goods.own(this.env, p.uid) }); } p.h = k || null; p.w = await this.outfit(p.uid, r, p.h); this.keep(p); this.all({ t: 'w', id: p.id, w: p.w }, p); }
  /* Подарить цветы тому, кто рядом */
  async give(p, [, id, k], now) {
    const o = this.P.get(id); if (!o || o === p || !p.p || !o.p) return; if (Math.hypot(p.p[0] - o.p[0], p.p[2] - o.p[2]) > 8) return this.note(p, 'Подойдите поближе.'); if (now - (p.gt || 0) < 1500) return; p.gt = now;
    if (!await Goods.give(this.env, p.uid, o.uid, k, p.n)) return this.note(p, 'Этих цветов у вас сейчас нет.'); const own = await Goods.own(this.env, p.uid);
    if (!own[k] && p.h === k) { p.h = null; p.w = await this.outfit(p.uid, await this.prog(p), null); this.keep(p); this.all({ t: 'w', id: p.id, w: p.w }, p); }
    o.h = k; o.w = await this.outfit(o.uid, await this.prog(o), k); this.keep(o); this.all({ t: 'w', id: o.id, w: o.w }, o); this.send(p, { t: 'inv', own }); this.all({ t: 'gave', a: p.id, b: o.id, k });
  }
  async wear(p, [, l]) { const r = await this.prog(p); r.look = cleanLook(l, r.items); p.w = await this.outfit(p.uid, r, p.h); p.dirty = 1; this.keep(p); this.all({ t: 'w', id: p.id, w: p.w }, p); }
  grant(p, id) { if (p.r.items.includes(id)) return false; p.r.items.push(id); p.dirty = 1; this.send(p, { t: 'item', id, n: p.r.items.length }); this.all({ t: 'found', id: p.id, n: p.n, i: id, c: p.r.items.length }, p); return true; }
  /* Вещь засчитывается, только если человек дошёл до её места */
  async item(p, [, id], now) {
    const r = await this.prog(p), s = SPOTS[id]; if (!ITEMS.includes(id) || GRANTED.includes(id) || !s || r.items.includes(id)) return; const near = p.p && Math.hypot(p.p[0] - s[0], p.p[2] - s[2]) < 6 && Math.abs(p.p[1] - s[1]) < 5;
    if (!near || now - (p.tp || 0) < 1500 || now - (p.it || 0) < 2500) return this.send(p, { t: 'back', id });
    if (id === 'nightcap') { const h = cityHour(now); if (h > 5.5 && h < 21) return this.send(p, { t: 'back', id }); }
    if (id === 'varsity') { if (r.money < VARSITY) return this.send(p, { t: 'back', id }); r.money -= VARSITY; } p.it = now; this.grant(p, id); this.money(p, 0); await this.flush(p);
  }
  async spark(p, [, l]) { const r = await this.prog(p); if (!Array.isArray(l) || !p.p) return; let n = 0; for (const i of l.slice(0, 12)) { const s = Number.isInteger(i) && SPARKS[i]; if (!s || r.sparks.includes(i) || Math.hypot(s[0] - p.p[0], s[2] - p.p[2]) > 14) continue; r.sparks.push(i); n++; } if (n) { this.money(p, n); this.quest(p, 'spark', n); } }
  /* Игровой автомат: до трёх выигрышей в день */
  async arcade(p, [, n]) { const r = await this.prog(p), q = await questState(r, this.now()); if (!Number.isInteger(n) || n < 1 || n > 5 || (q.arc || 0) >= 3 || !p.p || Math.hypot(p.p[0] - 46, p.p[2] + 104) > 16) return; q.arc = (q.arc || 0) + 1; this.money(p, n * 2); }
  money(p, n) { p.r.money += n; p.dirty = 1; this.send(p, { t: '$', m: p.r.money, n }); }
  async buy(p, [, k]) { const r = await this.prog(p), e = EMO.find(e => e[0] === k); if (!e?.[2] || r.emo.includes(k)) return; if (r.money < e[2]) return this.note(p, `Нужно ${e[2]} искр, у вас ${r.money}.`); r.emo.push(k); this.money(p, -e[2]); this.send(p, { t: 'emo', l: r.emo, k }); }
  async quest(p, k, n = 1) { const r = await this.prog(p), q = await questState(r, this.now()); if (!questsOf(q.d).includes(k)) return; const of = QUESTS[k][1]; q.n[k] = Math.min(of, (q.n[k] || 0) + n); p.dirty = 1; if (q.n[k] >= of && !q.paid.includes(k)) { q.paid.push(k); this.send(p, { t: 'done', k, s: QUESTS[k][0], pay: PAY }); this.money(p, PAY); } this.send(p, { t: 'q', q: questView(q) }); }
  /* Машины общие: один за рулём, второй рядом. seat: 1 руль, 2 место рядом, 0 выйти */
  car(p, [, i, seat, at]) {
    if (!Number.isInteger(i) || i < 0 || i > 120) return; const mine = Object.entries(this.cars).filter(([, c]) => c.d === p.id || c.p === p.id); for (const [k, c] of mine) { const wheel = c.d === p.id; if (wheel) c.d = 0; if (c.p === p.id) { c.p = 0; } c.run = 0; c.told = 0; c.at = this.now(); /* водитель вышел: запоминаем, где именно стоит машина */ if (wheel && !seat && +k === i && spot(at)) { if (at[3] < -.2) { this.world.home(k); continue; } Object.assign(c, { x: at[0], z: at[1], yaw: at[2], y: at[3], m: 0 }); } this.all({ t: 'k', i: +k, c }); }
    if (!seat || i >= OWN && !this.cars[i]) return; const c = this.cars[i] ||= { d: 0, p: 0 }, k = seat === 1 ? 'd' : 'p', busy = this.round?.who.has(p.id) && this.round.st !== 'wait'; if (c[k] && this.P.has(c[k]) || busy || seat === 2 && !c.d) return this.send(p, { t: 'k', i, c, no: 1 });
    c[k] = p.id; if (seat === 1 && spot(at)) Object.assign(c, { x: at[0], z: at[1], yaw: at[2], y: at[3], m: 0 }); c.run = 0; c.told = 0; this.all({ t: 'k', i, c });
  }
  phone(p, m, now) { this.phones.op(p, m, now); }
  /* Скакуны: сесть можно только подойдя, один скакун на одного. Оставленный где попало сам возвращается на ранчо */
  steed(p, [, i, on], now) {
    const h = HERD[i]; if (!Number.isInteger(i) || !h || !p.p) return; const c = this.steeds[i] || { d: 0, x: h.x, y: .22, z: h.z, yaw: h.yaw };
    if (!on) { if (c.d === p.id) this.unsaddle(i, c, p); return; } if (now - (p.mtAt || 0) < 400) return; p.mtAt = now;
    if (c.d && this.P.has(c.d) && c.d !== p.id || Math.hypot(c.x - p.p[0], c.z - p.p[2]) > 6 || Math.abs(c.y - p.p[1]) > 4 || this.round?.who.has(p.id) && this.round.st !== 'wait') return this.send(p, { t: 'mt', i, c: this.steeds[i] || { h: 1 }, no: 1 });
    for (const [k, o] of Object.entries(this.steeds)) if (o.d === p.id) this.unsaddle(+k, o, p); this.steeds[i] = { ...c, d: p.id }; this.all({ t: 'mt', i, c: this.steeds[i] });
  }
  unsaddle(i, c, p) { const q = p.p; Object.assign(c, { d: 0, at: this.now() }, q && { x: q[0], y: q[1], z: q[2], yaw: q[3] }); this.all({ t: 'mt', i, c }); }
  strays(now) { for (const [i, c] of Object.entries(this.steeds)) if (!c.d && now - (c.at || 0) > 45e3 && ![...this.P.values()].some(p => p.p && Math.hypot(p.p[0] - c.x, p.p[2] - c.z) < 14)) { delete this.steeds[i]; this.all({ t: 'mt', i: +i, c: { h: 1 } }); } }
  /* Плиты на площади: вещь получают двое, если стоят на разных плитах одновременно */
  async duo(p) { const on = x => PLATES.findIndex(q => x.p && Math.hypot(x.p[0] - q[0], x.p[2] - q[1]) < 1.7 && x.p[1] < 2), a = on(p); if (a < 0) return; const o = [...this.P.values()].find(x => x !== p && on(x) === 1 - a); if (!o) return this.all({ t: 'plate', id: p.id, a }); for (const x of [p, o]) { await this.prog(x); this.grant(x, 'goldhood'); await this.flush(x); } this.all({ t: 'open', a: p.id, b: o.id }); }

  /* ---- порядок ---- */
  async report(p, [, id], now) {
    const o = this.P.get(id); if (!o || o === p) return; const k = `city:rep:${o.uid}:${cityDay(now)}`; if (!(await this.env.DB.prepare('INSERT OR IGNORE INTO sent(uid,k,ts) VALUES(?,?,?)').bind(p.uid, k, now).run()).meta.changes) return this.note(p, 'Вы уже пожаловались на этого игрока сегодня.');
    this.note(p, 'Жалоба ушла администраторам. Сообщения этого игрока вы больше не увидите.'); const n = (await this.env.DB.prepare('SELECT COUNT(*) n FROM sent WHERE k=? AND ts>?').bind(k, now - 36e5).first()).n;
    if (n >= 3 && !o.adm && !(o.mute > now)) { await this.hush(o, 30); this.note(o, 'На вас пожаловались несколько игроков. Чат закрыт на 30 минут.'); }
    const t = `<b>Жалоба в городе</b> 🚨\n\nНа игрока: ${esc(o.n)}, id <code>${o.uid}</code>\nПожаловался: ${esc(p.n)}\nПоследние сообщения:\n${(o.said || []).map(s => '• ' + esc(s)).join('\n') || 'в чате не писал'}\nМикрофон: ${this.voice.L[o.id]?.pub ? 'включён' : 'выключен'}\n\nЧат ему ${n >= 3 ? 'закрыт на 30 минут' : 'открыт'}.`;
    await tell(this.env, t).catch(() => {});
  }
  async hush(o, min) { o.mute = min ? this.now() + min * 6e4 : 0; if (o.r) o.r.mute = o.mute; this.keep(o); await this.env.DB.prepare('UPDATE city SET mute=? WHERE uid=?').bind(o.mute, o.uid).run(); this.send(o, { t: 'mute', till: o.mute }); /* вместе с чатом закрывается и микрофон */ if (min) { this.phones.end(o, 'end'); await this.voice.close(o); } }
  async mod(p, [, op, id]) { if (!isAdmin(this.env, p.uid)) return; const o = this.P.get(id); if (!o || isOwner(this.env, o.uid) || o === p) return; if (op === 'mute') { await this.hush(o, o.mute > this.now() ? 0 : 60); this.note(p, o.mute ? `${o.n}: чат закрыт на час.` : `${o.n}: чат снова открыт.`); } if (op === 'kick') { this.send(o, { t: 'bye', s: 'Администратор вывел вас из города.' }); await this.hush(o, 60); await this.flush(o); this.drop(o, 4005); this.note(p, 'Игрок выведен из города, чат ему закрыт на час.'); } }

  /* ---- игры города ---- */
  roundView() { const R = this.round; if (!R) return null; return { k: R.k, st: R.st, at: R.at, z: R.z, race: R.race, lead: R.lead || 0, who: [...R.who].map(([id, w]) => [id, w.pts, w.role || 0, w.cp || 0, w.out ? 1 : 0, w.go || 0]), drops: R.drops?.map((d, i) => d ? [i, ...d] : null).filter(Boolean), tor: R.tor, hold: R.hold || 0, res: R.res }; }
  push() { this.all({ t: 'r', r: this.roundView() }); }
  async join(p, [, on]) { const R = this.round; if (!R || R.st !== 'wait') return; if (on && p.p?.[4] === 9) return this.note(p, 'Сначала слезьте со скакуна.'); if (on && p.p?.[4] >= 5 && p.p[4] <= 7) return this.note(p, 'Сначала выйдите из машины или поезда.'); if (on) R.who.set(p.id, { pts: 0 }); else R.who.delete(p.id); this.push(); }
  left(p) { const R = this.round; if (!R?.who.has(p.id)) return; if (R.hold === p.id) { R.hold = 0; R.tor = [...R.home]; } if (R.k === 'race' && R.who.get(p.id).done) { R.who.get(p.id).out = 1; return; } R.who.delete(p.id); }
  as(p, [, k]) { const R = this.round, w = R?.who.get(p.id); if (k && !(R?.k === 'hide' && R.st !== 'wait' && R.st !== 'end' && w?.role === 'hide' && MASKS.some(m => m[0] === k))) return; p.as = k || 0; this.all({ t: 'as', id: p.id, k: p.as }); }
  /* Водящий проверяет предмет перед собой */
  hit(p, m, now) { const R = this.round, w = R?.who.get(p.id); if (R?.k !== 'hide' || R.st !== 'play' || w?.role !== 'seek' || now - (w.ht || 0) < 900) return; w.ht = now; let o, d = 2.6; for (const [id, x] of R.who) if (x.role === 'hide') { const q = this.P.get(id); if (!q?.p) continue; const e = dist(q.p, p.p); if (e < d && Math.abs(q.p[1] - p.p[1]) < 2.2) { d = e; o = q; } } if (!o) return this.send(p, { t: 'miss' }); const x = R.who.get(o.id); x.role = 'seek'; x.pts = Math.round((now - R.t0) / 1000); w.pts += 20; o.as = 0; this.all({ t: 'as', id: o.id, k: 0 }); this.all({ t: 'caught', id: o.id, by: p.id }); this.push(); if (![...R.who.values()].some(x => x.role === 'hide')) this.finish(now); }
  async play(now) {
    const R = this.round;
    if (!R) { if (now < this.nextAt || !this.P.size) return; const n = this.P.size; let k; for (let i = 0; i < 4 && !k; i++) { const c = ORDER[this.turn++ % 4]; if (GAMES[c].min <= n) k = c; } const zi = Math.floor(Math.random() * ZONES.length), race = k === 'race' ? Math.floor(Math.random() * RACES.length) : undefined; this.round = { k, st: 'wait', at: now + 25e3, z: { ...ZONES[zi], i: zi }, race, who: new Map() }; this.push(); return; }
    if (R.st === 'wait' && now >= R.at) {
      for (const [id] of R.who) if (!this.P.get(id)?.p) R.who.delete(id); const n = R.who.size;
      if (n < GAMES[R.k].min) { this.round = null; this.nextAt = now + (n ? 2e4 : 75e3); this.all({ t: 'r', r: null, off: n ? 'Для этой игры нужен ещё хотя бы один игрок. Скоро будет другая.' : '' }); return; }
      const ids = [...R.who.keys()].sort(() => Math.random() - .5); R.st = 'set'; R.at = now + (R.k === 'hide' ? 25e3 : 5e3);
      if (R.k === 'hide') { const s = Math.max(1, Math.floor(n / 4)); ids.forEach((id, i) => { R.who.get(id).role = i < s ? 'seek' : 'hide'; }); } /* Где кому встать: на старте гонки рядами, в остальных играх по кругу района */
      const L = [...LAND[R.z.i]].sort((a, b) => Math.hypot(a[0] - R.z.x, a[2] - R.z.z) - Math.hypot(b[0] - R.z.x, b[2] - R.z.z)), g = R.k === 'race' && RACES[R.race].p; ids.forEach((id, i) => { const w = R.who.get(id), p = this.P.get(id); if (g) { const dx = g[1][0] - g[0][0], dz = g[1][1] - g[0][1], l = Math.hypot(dx, dz) || 1, s = (i % 4 - 1.5) * 1.5, b = 7 + (i >> 2) * 1.6; w.go = [r2(g[0][0] - dx / l * b - dz / l * s), .3, r2(g[0][1] - dz / l * b + dx / l * s), r2(Math.atan2(dx, dz))]; } else w.go = [...L[R.k === 'torch' ? 6 + i : i], 0]; if (p) p.tp = now; });
      if (R.k === 'torch') { R.tor = [...L[0]]; R.home = L[0]; } this.push(); return;
    }
    if (R.st === 'set' && now >= R.at) { R.st = 'play'; R.t0 = now; R.at = now + GAMES[R.k].sec * 1000; if (R.k === 'rain') { const l = [...LAND[R.z.i]].sort(() => Math.random() - .5); R.drops = l.slice(0, 14).map(d => [...d]); R.pool = l.slice(14); } this.push(); return; }
    if (R.st === 'play') {
      const who = [...R.who].map(([id, w]) => [id, w, this.P.get(id)]).filter(x => x[2]?.p && !x[1].out);
      if (R.k === 'race') { const L = RACES[R.race].p; for (const [id, w, p] of who) { if (w.done || !WALK(p.p[4]) || p.tp > R.t0 && now - p.tp < 5000) continue; const c = L[w.cp || 0]; if (Math.hypot(p.p[0] - c[0], p.p[2] - c[1]) < RING + .8) { w.cp = (w.cp || 0) + 1; w.pts = w.cp; if (w.cp >= L.length) { w.done = now - R.t0; w.pts = 1000 - (R.fin = (R.fin || 0) + 1); this.all({ t: 'fin', id, ms: w.done, pl: R.fin }); if (R.fin === 1) R.at = Math.min(R.at, now + 3e4); } this.send(p, { t: 'cp', n: w.cp }); this.dirtyR = 1; } } if (who.length && who.every(x => x[1].done)) return this.finish(now); }
      if (R.k === 'rain') for (const [id, w, p] of who) for (let i = 0; i < R.drops.length; i++) { const d = R.drops[i]; if (!d || !WALK(p.p[4]) || Math.hypot(d[0] - p.p[0], d[2] - p.p[2]) > 1.9 || Math.abs(d[1] - p.p[1]) > 2) continue; w.pts++; const nx = R.pool.shift(); R.drops[i] = nx || null; if (nx) R.pool.push(d); this.all({ t: 'rg', i, id, d: R.drops[i] }); this.dirtyR = 1; this.quest(p, 'rain'); }
      if (R.k === 'torch') { const h = R.hold && who.find(x => x[0] === R.hold); if (R.hold && (!h || !WALK(h[2].p[4]) || Math.hypot(h[2].p[0] - R.z.x, h[2].p[2] - R.z.z) > R.z.r + 6)) { R.hold = 0; R.tor = [...R.home]; this.all({ t: 'tor', hold: 0, tor: R.tor }); } else if (h) { h[1].ms = (h[1].ms || 0) + TICK; h[1].pts = Math.round(h[1].ms / 1000); if (now > (R.safe || 0)) { const t = who.find(x => x[0] !== R.hold && WALK(x[2].p[4]) && dist(x[2].p, h[2].p) < 1.9 && Math.abs(x[2].p[1] - h[2].p[1]) < 1.8); if (t) { R.hold = t[0]; R.safe = now + 1800; this.all({ t: 'tor', hold: t[0], from: h[0] }); } } } else { const t = who.find(x => WALK(x[2].p[4]) && dist(x[2].p, R.tor) < 2 && Math.abs(x[2].p[1] - R.tor[1]) < 2); if (t) { R.hold = t[0]; R.safe = now + 1800; this.all({ t: 'tor', hold: t[0] }); } } }
      if (R.k === 'hide') { for (const [, w] of who) if (w.role === 'hide') w.pts = Math.round((now - R.t0) / 1000); if (now - (R.beep || R.t0) > 15e3) { R.beep = now; this.all({ t: 'beep', l: who.filter(x => x[1].role === 'hide').map(x => x[0]) }); } if (!who.some(x => x[1].role === 'seek') || !who.some(x => x[1].role === 'hide')) return this.finish(now); }
      if (now - (R.sb || 0) > 1000) { R.sb = now; this.all({ t: 'rs', s: [...R.who].map(([id, w]) => [id, w.pts, w.role || 0]) }); }
      if (now >= R.at || !R.who.size) return this.finish(now);
    }
    if (R.st === 'end' && now >= R.at) { this.round = null; this.nextAt = now + 5e4; this.all({ t: 'r', r: null }); }
  }
  async finish(now) {
    const R = this.round, l = [...R.who]; if (R.k === 'hide') for (const [, w] of l) if (w.role === 'hide') w.pts += 100; l.sort((a, b) => b[1].pts - a[1].pts); const n = l.length, W = R.k === 'race' ? x => !!x.done : x => x.pts > 0; let pl = 0, last = null; R.res = [];
    l.forEach(([id, w], i) => { if (w.pts !== last) { pl = i + 1; last = w.pts; } const ok = W(w), pay = n > 1 ? (ok ? [25, 15, 10][pl - 1] || 5 : 3) : ok ? 6 : 0; w.pl = pl; R.res.push([id, this.P.get(id)?.n || 'Вышел', w.pts, pl, pay, w.done || 0]); w.pay = pay; w.win = ok && pl === 1 && n > 1; });
    R.st = 'end'; R.at = now + 12e3; for (const p of this.P.values()) if (p.as) { p.as = 0; this.all({ t: 'as', id: p.id, k: 0 }); } this.push();
    for (const [id, w] of l) { const p = this.P.get(id); if (!p) continue; const r = await this.prog(p); r.games++; if (w.pay) this.money(p, w.pay); this.quest(p, 'play'); if (w.win) { r.wins++; this.quest(p, 'win'); if (r.wins >= 3) this.grant(p, 'laurel'); } p.dirty = 1; await this.flush(p); }
  }
}
export { HIDDEN };
