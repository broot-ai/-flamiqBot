/* Голос рядом в городе. Звук идёт через Cloudflare Realtime: телефон отправляет его туда, а слушают только те, кто стоит близко.
   Здесь решаем, кого кому можно слышать. Сам звук через этот код не проходит, не записывается и нигде не хранится */
export const HEAR = 32, LOSE = 46, MAX = 8;
/* Потолок на месяц в секундах прослушивания: около 800 ГБ из бесплатной тысячи. Дальше голос отдыхает, чтобы не пришёл счёт */
export const MONTH = 36000 * 3600;
const BASE = 'https://rtc.live.cloudflare.com/v1', month = t => 'voice:' + new Date(t).toISOString().slice(0, 7);
export const ready = env => !!(env.VOICE_ID && env.VOICE_KEY);
export async function sfu(env, path, method = 'POST', body) {
  const r = await fetch(`${env.VOICE_API || BASE}/apps/${encodeURIComponent(env.VOICE_ID.trim())}${path}`, { method, headers: { authorization: 'Bearer ' + env.VOICE_KEY.trim(), ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || j.errorCode) throw new Error('voice ' + r.status + ' ' + String(j.errorCode || '').slice(0, 40)); return j;
}
/* Запасная дорога для голоса: у части людей сеть, VPN или оператор не пропускает звонки напрямую, тогда звук идёт через TURN на обычном порту 443.
   Нужны секреты TURN_ID и TURN_KEY, без них остаётся только прямая связь */
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }], TTL = 4 * 3600;
export async function ice(env) {
  if (!env.TURN_ID || !env.TURN_KEY) return STUN;
  const r = await fetch(`${env.VOICE_API || BASE}/turn/keys/${encodeURIComponent(env.TURN_ID.trim())}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: 'Bearer ' + env.TURN_KEY.trim(), 'content-type': 'application/json' }, body: JSON.stringify({ ttl: TTL }) }).catch(() => null), j = await r?.json().catch(() => null);
  if (!r?.ok || !Array.isArray(j?.iceServers)) { console.warn('turn', r?.status); return STUN; } return j.iceServers;
}
let lit = { at: 0, ok: false }; export async function lane(env, now = Date.now()) { if (!env.TURN_ID || !env.TURN_KEY) return false; if (now - lit.at > 6e5) lit = { at: now, ok: (await ice(env)) !== STUN }; return lit.ok; }
/* Считаем, сколько раз и почему микрофон не включился. Без имён и номеров: только причина, вид телефона и день */
export const WHY = ['ok', 'deny', 'busy', 'none', 'old', 'net', 'srv', 'odd'], KIND = ['ios', 'android', 'desk', 'web'];
/* Подходят ли ключи: проверяем не чаще раза в десять минут */
let seen = { at: 0, ok: false }; export async function alive(env, now = Date.now()) { if (!ready(env)) return false; if (now - seen.at > 6e5) { seen = { at: now, ok: false }; try { seen.ok = !!(await sfu(env, '/sessions/new')).sessionId; } catch (e) { console.warn(e.message); } } return seen.ok; }
/* Только звук: видео и передача данных через нас не пройдут */
export const sound = s => typeof s === 'string' && s.length < 14000 && s.startsWith('v=0') && /^m=audio /m.test(s) && !/^m=(?!audio )/m.test(s);
const no = (error, status = 400) => Response.json({ error }, { status });
export class Voice {
  constructor(city) { this.c = city; this.L = {}; this.at = 0; this.sum = 0; }
  get env() { return this.c.env; }
  load(s) { if (!s) return; this.L = s.L || {}; this.at = s.at || 0; this.sum = s.sum || 0; for (const id in this.L) if (!this.c.P.has(+id)) delete this.L[id]; }
  save() { return this.c.ctx.storage.put('voice', { L: this.L, at: this.at, sum: this.sum }); }
  of(id) { return this.L[id] ||= { pub: null, sub: null, tr: {} }; }
  get list() { return Object.keys(this.L).filter(id => this.L[id].pub).map(Number); }
  /* Можно ли p слышать o: рядом, у того включён микрофон, и в прятках водящий не слышит спрятавшихся */
  may(p, o, r = HEAR) { if (!o || o === p || !this.L[o.id]?.pub || o.mute > this.c.now()) return false; if (this.c.phones.link(p, o, r > HEAR ? 4 : 0)) return true; if (!p.p || !o.p) return false; const R = this.c.round; if (R?.k === 'hide' && (R.st === 'set' || R.st === 'play') && R.who.has(p.id) && R.who.get(p.id).role !== R.who.get(o.id)?.role) return false; return Math.hypot(p.p[0] - o.p[0], p.p[2] - o.p[2]) < r && Math.abs(p.p[1] - o.p[1]) < 14; }
  async op(uid, b) {
    const c = this.c, now = c.now(), p = [...c.P.values()].find(x => x.uid === uid); if (!p) return no('Сначала войдите в общий город.', 409); if (!ready(this.env)) return no('Голос пока не подключён.', 503);
    p.vb = Math.min(30, (p.vb ?? 30) + (now - (p.vt || now)) / 1500); p.vt = now; if (--p.vb < 0) return no('Слишком часто. Подождите немного.', 429); const e = this.of(p.id);
    if (b.op === 'ice') return Response.json({ ice: await ice(this.env) });
    if (b.op === 'why') { if (!WHY.includes(b.w) || !KIND.includes(b.k)) return no('Не понял запрос.'); await this.env.DB.prepare('INSERT INTO pulse(k,t,n) VALUES(?1,?2,1) ON CONFLICT(k,t) DO UPDATE SET n=n+1').bind(`mic:${b.w}:${b.k}`, Math.floor(now / 864e5)).run(); return Response.json({ ok: 1 }); }
    try {
      if (b.op === 'pub') {
        if (p.mute > now) return no(`Вам закрыли чат ещё на ${Math.ceil((p.mute - now) / 6e4)} мин. Микрофон тоже.`, 403); if (!sound(b.sdp) || !/^\d{1,3}$/.test(b.mid)) return no('Не вышло включить микрофон.'); if (await this.over()) return no('Голосовой чат отдыхает до начала месяца.', 503);
        await this.close(p); const s = (await sfu(this.env, '/sessions/new')).sessionId, r = await sfu(this.env, `/sessions/${s}/tracks/new`, 'POST', { sessionDescription: { type: 'offer', sdp: b.sdp }, tracks: [{ location: 'local', mid: b.mid, trackName: 'mic' }] }); if (r.tracks?.[0]?.errorCode) throw new Error('voice pub');
        /* пока ждали ответ, человек мог уйти или получить запрет */ if (c.P.get(p.id) !== p || p.mute > c.now()) return no('Не вышло включить микрофон.'); Object.assign(e, { pub: s, mid: b.mid }); this.L[p.id] = e; await this.save(); return Response.json({ sdp: r.sessionDescription.sdp });
      }
      /* Микрофон подключился: теперь о нём узнают остальные */
      if (b.op === 'on') { if (e.pub) c.all({ t: 'vo', id: p.id, on: 1 }); return Response.json({ ok: 1 }); }
      if (b.op === 'off') { await this.close(p); return Response.json({ ok: 1 }); }
      if (b.op === 'sub') {
        const have = new Set(b.fresh ? [] : Object.values(e.tr)), L = [...new Set(Array.isArray(b.ids) ? b.ids.slice(0, MAX) : [])].map(i => c.P.get(i)).filter(o => o && !have.has(o.id) && this.may(p, o)).sort((a, b) => (b.id === p.call?.w) - (a.id === p.call?.w)).slice(0, MAX - have.size); if (!L.length) return Response.json({ tracks: [] }); if (await this.over()) return no('Голосовой чат отдыхает до начала месяца.', 503); await this.count();
        if (!e.sub || b.fresh) { e.sub = (await sfu(this.env, '/sessions/new')).sessionId; e.tr = {}; }
        const r = await sfu(this.env, `/sessions/${e.sub}/tracks/new`, 'POST', { tracks: L.map(o => ({ location: 'remote', sessionId: this.L[o.id].pub, trackName: 'mic' })) }), out = []; (r.tracks || []).forEach((t, i) => { if (t.errorCode || t.mid === undefined) return; const o = L.find(o => this.L[o.id]?.pub === t.sessionId) || L[i]; e.tr[t.mid] = o.id; out.push({ id: o.id, mid: t.mid }); });
        if (c.P.get(p.id) !== p) return no('ушёл'); this.L[p.id] = e; await this.save(); return Response.json({ tracks: out, sdp: r.requiresImmediateRenegotiation ? r.sessionDescription.sdp : null });
      }
      if (b.op === 'ans') { if (!e.sub || !sound(b.sdp)) return no('Нет такого звонка.'); await sfu(this.env, `/sessions/${e.sub}/renegotiate`, 'PUT', { sessionDescription: { type: 'answer', sdp: b.sdp } }); return Response.json({ ok: 1 }); }
      if (b.op === 'unsub') { await this.count(); await this.cut(e, (Array.isArray(b.mids) ? b.mids : []).filter(m => m in e.tr)); await this.save(); return Response.json({ ok: 1 }); }
      return no('Не понял запрос.');
    } catch (x) { console.warn('city', x.message); return Response.json({ error: 'Голос не отвечает. Попробуйте ещё раз.', again: 1 }, { status: 502 }); }
  }
  /* Перестать передавать дорожки слушателю */
  async cut(e, mids) { if (!mids.length || !e.sub) return; for (const m of mids) delete e.tr[m]; await sfu(this.env, `/sessions/${e.sub}/tracks/close`, 'PUT', { tracks: mids.map(mid => ({ mid })), force: true }).catch(x => console.warn('city', x.message)); }
  /* Выключить микрофон человека */
  async close(p) { const e = this.L[p.id]; if (!e?.pub) return; await this.count(); const s = e.pub; e.pub = null; for (const k in this.L) for (const m in this.L[k].tr) if (this.L[k].tr[m] === p.id) delete this.L[k].tr[m]; this.c.all({ t: 'vo', id: p.id, on: 0 }); await this.save(); await sfu(this.env, `/sessions/${s}/tracks/close`, 'PUT', { tracks: [{ mid: e.mid }], force: true }).catch(x => console.warn('city', x.message)); }
  /* Человек вышел из города: снимаем и его микрофон, и всё, что он слушал */
  async gone(p) { const e = this.L[p.id]; if (!e) return; delete this.L[p.id]; for (const k in this.L) for (const m in this.L[k].tr) if (this.L[k].tr[m] === p.id) delete this.L[k].tr[m]; await this.save(); if (!ready(this.env)) return; const q = []; if (e.pub) q.push(sfu(this.env, `/sessions/${e.pub}/tracks/close`, 'PUT', { tracks: [{ mid: e.mid }], force: true }).catch(() => {})); q.push(this.cut(e, Object.keys(e.tr))); await Promise.all(q); }
  /* Раз в три секунды: кто отошёл, того больше не слышно, даже если приложение подделали */
  async tick(now) { if (now - (this.swept || 0) < 3000) return; this.swept = now; for (const id in this.L) { const e = this.L[id], p = this.c.P.get(+id); if (!p) continue; const far = Object.keys(e.tr).filter(m => !this.may(p, this.c.P.get(e.tr[m]), LOSE)); if (!far.length) continue; await this.count(); this.c.send(p, { t: 'vd', mids: far }); await this.cut(e, far); await this.save(); } if (Object.values(this.L).some(e => Object.keys(e.tr).length) && now - (this.paid || 0) > 6e4) { this.paid = now; await this.count(); await this.save(); } }
  /* Сколько секунд слушали: копим в базе по месяцам */
  async count() { const now = this.c.now(), n = Object.values(this.L).reduce((a, e) => a + Object.keys(e.tr).length, 0); if (n && this.at) this.sum += n * (now - this.at) / 1000; this.at = now; if (this.sum < 60) return; const v = Math.round(this.sum); this.sum = 0; const r = await this.env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+?2 RETURNING v').bind(month(now), String(v)).first(); this.used = Number(r?.v || 0); this.usedAt = now; }
  async over() { const now = this.c.now(); if (!this.usedAt || now - this.usedAt > 6e4) { this.used = Number((await this.env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(month(now)).first())?.v || 0); this.usedAt = now; } return this.used > MONTH; }
}
/* Запрос из игры попадает в ту комнату, где человек сейчас гуляет */
export async function voice(env, uid, b) { const r = await env.DB.prepare('SELECT room FROM city WHERE uid=?').bind(uid).first(); if (!r?.room) return no('Сначала войдите в общий город.', 409); return env.CITY.get(env.CITY.idFromName(r.room)).fetch(new Request('https://city/voice', { method: 'POST', headers: { 'x-uid': String(uid) }, body: JSON.stringify(b) })); }
