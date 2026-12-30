/* Звонок Серийчику. Один объект на весь сервис: одна линия, один собеседник.
   Аккаунт (userbot.js) передаёт сюда только одноразовые ключи звонка, сам вход остаётся у него.
   Цепочка: контейнер line услышал фразу → распознали → ИИ придумал ответ → студия сказала → контейнер проиграл.
   Звук не записываем и не храним. Слова разговора лежат там же, где переписка с Серийчиком: зашифрованы, семь дней */
import * as Soul from './soul.js'; import * as Mind from './soulmind.js'; import * as Mem from './soulmem.js'; import { hear } from './souleyes.js';
import { VOICE } from './soulstudio.js';
import { ubCall, isAdmin } from './userbot.js'; import { speak as speakIn } from './lang.js';
const PORT = 8080, IDLE = 2 * 6e4; export const MAX = 5 * 6e4, DAY_MAX = 30 * 6e4;
const HELLO = 'Алло! Это Серийчик, слушаю тебя.', HELLO2 = 'Алло! Это Серийчик. Звоню, как договаривались!', BYE = 'Ой, мне пора, пламя садится. Напиши мне в чат, договорим!', QUIET = 'Алло, ты тут? Что-то тебя не слышно.', SORRY = 'Прости, я прослушал. Повтори, пожалуйста?';
const PART = /^\W*(?:(?:ну|ладно|всё|все|давай|окей|хорошо|спасибо|серийчик)\W+)*(?:пока(?:-пока)?|до свидания|до завтра|до встречи|спокойной ночи|bye)\W*(?:серийчик)?\W*$/i;
/* Первую фразу говорим сразу, остальное догоняет: так ответ начинается быстрее */
export const split = t => { const l = String(t).replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*\s*/g) || [], o = []; for (const x of l) { const y = x.trim(); if (!y) continue; if (o.length && o.at(-1).length < 14) o[o.length - 1] += ' ' + y; else o.push(y); } return o; };
export class Line {
  constructor(ctx, env) { this.ctx = ctx; this.st = ctx.storage; this.env = env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env; this.out = Promise.resolve(); const c = ctx.container; if (c?.running) ctx.blockConcurrencyWhile(async () => { await c.setInactivityTimeout?.(IDLE); }); }
  async up() {
    const c = this.ctx.container; if (!c) throw new Error('нет контейнера'); if (!c.running) c.start({ enableInternet: true }); await c.setInactivityTimeout?.(IDLE); let e;
    for (let i = 0; i < 100; i++) { try { const r = await c.getTcpPort(PORT).fetch('http://line/', { signal: AbortSignal.timeout(1500) }); await r.body?.cancel(); if (r.ok) return c.getTcpPort(PORT); } catch (x) { e = x; } await new Promise(r => setTimeout(r, 250)); } throw e || new Error('не запустился');
  }
  async fetch(req) {
    const b = await req.json(); try {
      if (b.op === 'net') return Response.json(await (await (await this.up()).fetch('http://line/net', { method: 'POST' })).json());
      if (b.op === 'ring') { if (this.call) return Response.json({ busy: true }); const p = this.ring(b); this.ctx.waitUntil?.(p); return Response.json({ ok: true }); }
      if (b.op === 'dial') return Response.json(this.call ? { error: 'BUSY' } : await this.dial(b));
      const k = this.call; if (!k || k.id !== b.id) return Response.json({ gone: true }); if (b.op === 'taken') k.ws?.send(JSON.stringify({ t: 'taken', gb: b.gb }));
      if (b.op === 'go') k.ws?.send(JSON.stringify({ t: 'go', ...b.go })); else if (b.op === 'sig') { if (k.ws) k.ws.send(JSON.stringify({ t: 'sig', d: b.d })); else k.sig.push(b.d); } else if (b.op === 'end') await this.end('положил трубку', false);
      return Response.json({ ok: true });
    } catch (e) { return Response.json({ error: String(e?.message || e).slice(0, 160) }); }
  }
  /* Команды аккаунту идут по очереди: Telegram важен порядок */
  ub(x) { const k = this.call; return this.out = this.out.then(() => ubCall(this.env, k.me, 'phone', { id: k.id, ...x })).then(r => { if (r?.fail) throw new Error('аккаунт: ' + r.fail); return r; }).catch(e => { console.warn('line ub', e?.message); if (x.do === 'accept') throw e; }); }
  async ring(b) {
    const k = this.call = { id: b.id, uid: b.uid, me: b.me, sig: [], h: [], said: '', turn: 0, t0: Date.now(), last: Date.now(), n: 0 };
    try {
      /* Пока идут гудки, будим обе программы: снимем трубку, когда Серийчик готов говорить */
      const [port] = await Promise.all([this.up(), this.prepare(k)]); if (this.call !== k) return;
      await this.wire(k, port, b.init);
    } catch (e) { if (this.call === k) await this.end(String(e?.message || e)); }
  }
  async wire(k, port, init) {
      const r = await port.fetch('http://line/ws', { headers: { Upgrade: 'websocket' } }); if (!r.webSocket) throw new Error('нет связи с телефоном'); const ws = k.ws = r.webSocket; ws.accept(); ws.addEventListener('message', e => this.on(k, JSON.parse(e.data)).catch(x => console.warn('line', x?.message))); ws.addEventListener('close', () => { if (this.call === k) this.end('телефон отключился'); });
      ws.send(JSON.stringify({ t: 'init', ...init })); for (const d of k.sig) ws.send(JSON.stringify({ t: 'sig', d })); k.sig = []; await this.st.setAlarm(Date.now() + 15e3);
  }
  /* Звоним сами, но только тому, кто сейчас об этом попросил (soul.js). Гудки идут, когда Серийчик уже готов говорить. Отвечаем, дошёл ли звонок до Telegram */
  async dial(b) {
    const k = this.call = { id: '', out: true, uid: b.uid, me: b.me, sig: [], h: [], said: '', turn: 0, t0: Date.now(), last: Date.now(), n: 0 }; let done; const rang = new Promise(f => { done = f; }); k.rang = done;
    try { const [port, net] = await Promise.all([this.up(), ubCall(this.env, k.me, 'phone', { do: 'keys' }), this.prepare(k)]); if (net?.fail || !net?.init) throw new Error(net?.fail || 'нет ключей'); if (this.call !== k) return { error: 'GONE' }; await this.wire(k, port, net.init); }
    catch (e) { await this.end(String(e?.message || e)); }
    return Promise.race([rang, new Promise(f => setTimeout(() => f({ error: 'TIMEOUT' }), 45e3))]);
  }
  async prepare(k) {
    const s = await Soul.soul(this.env); k.who = s.who || VOICE; k.s = s; const one = await this.env.DB.prepare('SELECT * FROM soulone WHERE uid=?').bind(k.uid).first();
    await speakIn('ru', async () => { const c = await Soul.context(this.env, s, k.uid, 'звонок', 'ru', one); k.x = c.x; k.names = c.F.names; });
    [k.hello] = await Promise.all([this.voice(k, k.out ? HELLO2 : HELLO)]);
  }
  async voice(k, text) { const r = await (await this.env.STUDIO.get(this.env.STUDIO.idFromName('main')).fetch('https://studio/pcm', { method: 'POST', body: JSON.stringify({ text, who: k.who }), signal: AbortSignal.timeout(60000) })).json(); if (!r.pcm) throw new Error('голос: ' + (r.error || 'нет')); return Buffer.from(r.pcm, 'base64'); }
  play(k, pcm) { for (let i = 0; i < pcm.length; i += 65536) k.ws.send(pcm.subarray(i, i + 65536)); k.last = Date.now() + pcm.length / 96; }
  async on(k, m) {
    if (this.call !== k) return;
    if (m.t === 'gb') return this.ub({ do: 'accept', gb: m.gb, protocol: m.protocol }).catch(e => this.end(String(e?.message)));
    if (m.t === 'gah') { const r = await ubCall(this.env, k.me, 'phone', { do: 'call', uid: k.uid, gah: m.gah, protocol: m.protocol }).catch(e => ({ fail: String(e?.message || e) })); if (!r?.id) { k.rang({ error: r?.fail || 'нет ответа' }); return this.end('не дозвонился: ' + (r?.fail || 'нет ответа'), false); } if (this.call !== k) { return ubCall(this.env, k.me, 'phone', { id: r.id, do: 'hang', sec: 0 }).catch(() => {}); } k.id = r.id; k.t0 = Date.now(); return k.rang({ ok: true }); }
    if (m.t === 'ga') { const r = await ubCall(this.env, k.me, 'phone', { id: k.id, do: 'confirm', ga: m.ga, fp: m.fp, protocol: m.protocol }).catch(e => ({ fail: String(e?.message || e) })); if (this.call !== k) return; if (!r?.go) return this.end('не соединил: ' + (r?.fail || 'нет ответа')); return k.ws.send(JSON.stringify({ t: 'go', ...r.go })); }
    if (m.t === 'sig') return this.ub({ do: 'sig', d: m.d });
    if (m.t === 'err') return this.end(m.at + ': ' + m.e);
    if (m.t === 'state') { if (m.s === 'CONNECTED' && !k.on) { k.on = Date.now(); this.play(k, k.hello); k.h.push({ role: 'assistant', content: k.out ? HELLO2 : HELLO }); } else if (['FAILED', 'TIMEOUT', 'CLOSED'].includes(m.s)) return this.end('связь: ' + m.s + (m.e ? ' ' + m.e : '')); return; }
    if (m.t === 'start') { k.turn++; k.talk = true; k.last = Date.now(); k.ws.send('{"t":"cut"}'); return; } /* собеседник заговорил: замолкаем и слушаем */
    if (m.t === 'noise') { k.talk = false; if (k.said) return this.answer(k); return; }
    if (m.t === 'heard') { k.talk = false; k.last = Date.now(); return this.answer(k, m); }
  }
  async answer(k, m) {
    const turn = ++k.turn, t0 = Date.now(), old = () => this.call !== k || k.turn !== turn; let q = '';
    if (m) { q = await hear(this.env, m.wav, m.sec); if (this.call !== k) return; if (q) k.said += (k.said ? ' ' : '') + q; } const t1 = Date.now(); if (old()) return; /* договаривает: ответим на всё сразу */
    const all = k.said.trim(); if (!all) { if (m?.sec > 1.2 && !k.sorry) { k.sorry = true; this.play(k, await this.voice(k, SORRY)); } return; }
    k.said = ''; k.sorry = false; k.h.push({ role: 'user', content: all }); await this.save(k, 0, all);
    const a = await speakIn('ru', () => Mind.phone(this.env, k.s, k.x, k.h.slice(-14), all)), t2 = Date.now(); if (old()) { k.said = all; k.h.pop(); return; }
    const text = a ? Mem.fill(a.t, k.names) : 'Ой, задумался. О чём мы?', l = split(text); let t3 = 0; const said = [];
    for (const [i, x] of l.entries()) { const p = await this.voice(k, x); if (old()) break; this.play(k, p); said.push(x); if (!i) t3 = Date.now(); }
    if (said.length) { k.h.push({ role: 'assistant', content: said.join(' ') }); await this.save(k, 1, said.join(' ')); k.n++; await Soul.log(this.env, 'call:turn', { ms: t3 - t0, info: `слух ${t1 - t0}, ум ${t2 - t1}, голос ${t3 - t2}` }); }
    if (PART.test(all) && !old()) { k.bye = k.last + 800; await this.st.setAlarm(k.bye); }
  }
  save(k, me, t) { return Soul.keep(this.env, k.uid, -Date.now(), me, me ? t : '(по телефону) ' + t); }
  /* Сторож: тишина, предел времени, прощание */
  async alarm() {
    const k = this.call, now = Date.now(); if (!k) return; if (k.bye && now >= k.bye - 50) return this.end('попрощались', true, true); if (!k.on && now - k.t0 > 7e4) return this.end('не соединилось');
    if (k.on && now - k.on > MAX) { if (!k.over) { k.over = true; k.turn++; this.play(k, await this.voice(k, BYE).catch(() => Buffer.alloc(0))); k.bye = k.last + 500; } }
    else if (k.on && !k.talk && now - k.last > 45e3) return this.end('тишина', true, true); else if (k.on && !k.talk && now - k.last > 18e3 && !k.asked) { k.asked = true; const l = k.last; this.play(k, await this.voice(k, QUIET)); k.last = l; } if (now - k.last < 18e3) k.asked = false;
    await this.st.setAlarm(k.bye ? Math.max(now + 100, k.bye) : now + 5e3);
  }
  async end(why, tell = true, ok = false) {
    const k = this.call; if (!k) return; k.rang?.({ error: why }); const sec = k.on ? Math.round((Date.now() - k.on) / 1000) : 0; if (tell && k.id) await this.ub({ do: 'hang', sec }).catch(() => {}); this.call = null; try { k.ws?.send('{"t":"bye"}'); k.ws?.close(); } catch {}
    await this.st.deleteAlarm(); if (sec) await spent(this.env, sec); await Soul.log(this.env, 'call', { ok: ok || !tell ? 1 : 0, ms: sec * 1000, info: `${k.out ? 'звонил сам, ' : ''}${why}; ответов ${k.n}` });
  }
}
const today = () => Math.floor(Date.now() / 864e5);
const spent = (env, sec) => env.DB.prepare("INSERT INTO pulse(k,t,n) VALUES('soulcall',?1,?2) ON CONFLICT(k,t) DO UPDATE SET n=n+?2").bind(today(), sec).run();
export const line = async (env, x) => (await env.LINE.get(env.LINE.idFromName('main')).fetch('https://line/', { method: 'POST', body: JSON.stringify(x) })).json();
/* Кому Серийчик снимает трубку. Пока идёт проба — только администраторам */
export async function welcome(env, uid) { if (!env.LINE || !env.STUDIO) return false; const s = await Soul.soul(env); if (!s.on || !s.calls || !isAdmin(env, uid)) return false; return ((await env.DB.prepare("SELECT n FROM pulse WHERE k='soulcall' AND t=?").bind(today()).first())?.n || 0) * 1000 < DAY_MAX; }
/* «Позвони мне»: набираем того, кто это написал. Больше ниоткуда позвонить нельзя */
export async function callBack(env, uid, me) { if (!await welcome(env, uid)) return { error: 'SHUT' }; return line(env, { op: 'dial', uid, me }).catch(e => ({ error: String(e?.message || e) })); }
