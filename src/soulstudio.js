/* Студия: голос и говорящие кружочки (папка studio, отдельный контейнер без интернета). Через этот класс к нему обращается только Серийчик.
   Нет контейнера или он не ответил — Серийчик отвечает текстом, а немые кружочки берёт из готовых файлов */
import { tg } from './tg.js';
const PORT = 8080, IDLE = 3 * 6e4;
export class Studio {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; const c = ctx.container; if (c?.running) ctx.blockConcurrencyWhile(async () => { await c.setInactivityTimeout?.(IDLE); }); }
  async ready() {
    const c = this.ctx.container; if (!c) throw new Error('нет контейнера'); if (!c.running) c.start({ enableInternet: false }); await c.setInactivityTimeout?.(IDLE); let e;
    for (let i = 0; i < 120; i++) { try { const r = await c.getTcpPort(PORT).fetch('http://studio/', { signal: AbortSignal.timeout(1500) }); await r.body?.cancel(); if (r.ok) return; } catch (x) { e = x; } await new Promise(r => setTimeout(r, 300)); } throw e || new Error('не запустился');
  }
  async fetch(req) { const u = new URL(req.url); try { await (this.up ||= this.ready().finally(() => { this.up = null; })); return await this.ctx.container.getTcpPort(PORT).fetch('http://studio' + u.pathname, { method: 'POST', body: await req.arrayBuffer() }); } catch (e) { return Response.json({ error: String(e?.message || e).slice(0, 160) }, { status: 503 }); } }
}
async function call(env, path, body) {
  if (!env.STUDIO) return null; const t = Date.now(), r = await env.STUDIO.get(env.STUDIO.idFromName('main')).fetch('https://studio' + path, { method: 'POST', body, signal: AbortSignal.timeout(75000) }), o = await r.json(); await mark(env, r.ok ? '' : o.error || String(r.status), Date.now() - t); return r.ok ? o : null;
}
const mark = (env, err, ms) => env.DB.prepare("INSERT INTO meta(k,v) VALUES('soulstudio',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify({ err, ms, ts: Date.now() })).run();
/* Последняя попытка сорвалась меньше 10 минут назад — не мучаем контейнер и человека ожиданием */
export async function alive(env) { if (!env.STUDIO) return false; const s = JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='soulstudio'").first())?.v || '{}'); return !s.err || Date.now() - s.ts > 6e5; }
export const look = (env, bytes) => call(env, '/look', bytes);
/* Каким голосом говорить: выбор в админке, образцы лежат в public/voice */
export const VOICES = ['1', '2', '3', '4'], VOICE = '2';
const who = async env => JSON.parse((await env.DB.prepare("SELECT v FROM meta WHERE k='soul'").first())?.v || '{}').who || VOICE;
const clean = t => String(t).replace(/\*\*|[#>`_~]/g, '').replace(/https?:\/\/\S+|@\w+/g, '').replace(/[\p{Extended_Pictographic}\u200d\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
async function upload(env, method, B, field, bytes, name, type, more = {}) { const d = new FormData(); for (const [k, v] of Object.entries({ ...B, ...more })) d.set(k, String(v)); d.set(field, new Blob([bytes], { type }), name); return fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', body: d }).then(r => r.json()).catch(() => ({ ok: false, description: 'network' })); }
export async function voice(env, B, text) { const t = clean(text), o = t && await call(env, '/voice', JSON.stringify({ text: t, who: await who(env) })).catch(() => null); return o?.ogg ? upload(env, 'sendVoice', B, 'voice', Buffer.from(o.ogg, 'base64'), 'seriychik.ogg', 'audio/ogg', { duration: Math.round(o.sec) }) : { ok: false, description: 'studio' }; }
export async function talking(env, B, text, scene) { const t = clean(text), o = t && await call(env, '/note', JSON.stringify({ text: t, scene, who: await who(env) })).catch(() => null); return o?.mp4 ? upload(env, 'sendVideoNote', B, 'video_note', Buffer.from(o.mp4, 'base64'), 'seriychik.mp4', 'video/mp4', { duration: Math.round(o.sec), length: 400 }) : { ok: false, description: 'studio' }; }
/* Где Серийчик снимает говорящий кружочек. Место меняется по времени суток и не повторяется четыре кружочка подряд */
export const PLACES = { sofa: 'дома на диване у камина', walk: 'идёшь по вечерней улице, идёт снег', cafe: 'сидишь в кафе за столиком, перед тобой кофе и круассан', roof: 'сидишь на крыше, закат над городом', tree: 'на площади у большой ёлки, в новогодней шапке', car: 'едешь по городу в фиолетовом кабриолете', bed: 'в кровати, в ночном колпаке, за окном луна', kitchen: 'на кухне в поварском колпаке, рядом торт и кексы', park: 'на лавочке в зимнем парке, рядом снеговик' };
const DAYTIME = { night: ['bed', 'sofa', 'bed', 'kitchen', 'roof'], day: ['walk', 'cafe', 'park', 'car', 'kitchen', 'sofa'], evening: ['roof', 'tree', 'sofa', 'walk', 'cafe', 'kitchen'] };
export function pick(acts, hour, seed, now = Date.now()) { const was = acts.filter(a => a.startsWith('n:')).slice(-4).map(a => a.slice(2)), d = new Date(now), ny = d.getUTCMonth() === 11 || d.getUTCMonth() === 0 && d.getUTCDate() < 16, all = [...DAYTIME[hour >= 23 || hour < 7 ? 'night' : hour >= 17 ? 'evening' : 'day'], ...Object.keys(PLACES)].filter(p => (ny || p !== 'tree') && !was.includes(p)), near = all.slice(0, Math.max(1, Math.min(all.length, 3))); return near[seed % near.length]; }
/* Готовые кружочки без слов. Первый раз отправляем файлом, дальше — по номеру, который дал Telegram */
export const NOTES = { hug: 'обнимает', lol: 'хохочет', dance: 'танцует', cocoa: 'пьёт какао', santa: 'в новогодней шапке', party: 'празднует', love: 'с глазами-сердечками', sleep: 'засыпает' };
export async function mute(env, B, k) {
  if (!Object.hasOwn(NOTES, k)) return { ok: false, description: 'нет такого' }; const key = 'soulnote:' + k, id = (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(key).first())?.v;
  if (id) { const r = await tg(env, 'sendVideoNote', { ...B, video_note: id }); if (r.ok) return r; } if (!env.ASSETS) return { ok: false, description: 'нет файлов' };
  const f = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/note/${k}.mp4`)); if (!f.ok) return { ok: false, description: 'нет файла' }; const r = await upload(env, 'sendVideoNote', B, 'video_note', await f.arrayBuffer(), k + '.mp4', 'video/mp4', { length: 480 }), n = r.result?.video_note?.file_id;
  if (r.ok && n) await env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(key, n).run(); return r;
}
