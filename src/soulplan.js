/* Самостоятельность Серийчика. У каждого сообщения «первым» есть повод: обещал напомнить, хотел спросить, как прошло, круглый огонёк, Новый год.
   Правила против навязчивости: не чаще раза в 20 часов, ночью молчим, не ответили на прошлое — больше сам не пишет, «не пиши первым» — навсегда. Напоминание, о котором попросили, приходит всегда */
import { lock, unlock } from './userbot.js';
import { tg } from './tg.js';
import * as E from './engine.js'; import * as Mem from './soulmem.js'; import * as Mind from './soulmind.js'; import * as Mood from './soulmood.js';
const DAY = 864e5, hash = s => { let h = 7; for (const c of s) h = h * 31 + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); };
export async function add(env, uid, at, kind, data, k) { return (await env.DB.prepare('INSERT OR IGNORE INTO soultask(uid,at,kind,data,k) VALUES(?,?,?,?,?)').bind(uid, Math.round(at), kind, await lock(env, data), k).run()).meta.changes; }
/* Просьба из разговора: {at:'2026-12-31 18:00', what, ask}. off — сдвиг часов человека */
export async function later(env, uid, r, off) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(r.at); if (!m || r.what.length < 3 || !Mem.safe(r.what)) return 0; const at = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) - off, now = Date.now(); if (!(at > now + 3e4) || at > now + 370 * DAY) return 0;
  if ((await env.DB.prepare('SELECT COUNT(*) n FROM soultask WHERE uid=? AND done=0').bind(uid).first()).n >= 12) return 0; return add(env, uid, at, r.ask ? 'ask' : 'remind', { what: r.what }, (r.ask ? 'ask:' : 'remind:') + hash(r.what.toLowerCase()) + ':' + Math.floor(at / 36e5));
}
const WHY = { remind: d => `человек просил тебя напомнить: «${d.what}». Напомни именно об этом.`, ask: d => `раньше он рассказывал: «${d.what}». Спроси, как прошло.`, round: d => `у него с другом {д${d.i}} сегодня огонёк ${d.n} дней. Поздравь, можно пошутить.`, ny: () => 'наступил 2027 год, твой первый Новый год. Поздравь его.' };
const night = (tz, now) => { const { min } = E.local(now, tz); return min < 600 || min >= 1320; };
export async function due(env, run) {
  const now = Date.now(), l = (await env.DB.prepare('SELECT * FROM soultask WHERE done=0 AND at<=? ORDER BY at LIMIT 6').bind(now).all()).results; let n = 0;
  for (const t of l) {
    const end = () => env.DB.prepare('UPDATE soultask SET done=1 WHERE id=?').bind(t.id).run(), one = await env.DB.prepare('SELECT * FROM soulone WHERE uid=?').bind(t.uid).first(), d = await unlock(env, t.data), tz = (await E.getUser(env, t.uid))?.tz || 'Europe/Moscow'; if (!one || !d || now - t.at > 2 * DAY || !WHY[t.kind]) { await end(); continue; }
    if (t.kind !== 'remind') { if (!one.auto || one.wrote > one.seen) { await end(); continue; } if (night(tz, now) && !(t.kind === 'ny' && now - one.seen < 36e5) || now - one.wrote < 20 * 36e5 || one.hush > now) { await env.DB.prepare('UPDATE soultask SET at=? WHERE id=?').bind(now + 30 * 6e4, t.id).run(); continue; } }
    /* Занимаем дело до отправки: второй раз то же самое не уйдёт, даже если проверки наложатся */
    if ((await env.DB.prepare('UPDATE soultask SET done=1, tries=tries+1 WHERE id=? AND done=0').bind(t.id).run()).meta.changes !== 1) continue;
    const r = await run(t.uid, t.kind, WHY[t.kind](d)).catch(e => { console.warn('soul first', String(e?.message || e).slice(0, 160)); return { ok: false }; }); if (r.ok) n++; else if (!r.drop && t.tries < 2) await env.DB.prepare('UPDATE soultask SET done=0, at=? WHERE id=?').bind(now + 5 * 6e4 * (t.tries + 1), t.id).run();
  } return n;
}
/* Раз в десять минут: ищем поводы и подводим итог закончившихся разговоров */
export async function round(env, s) {
  const now = Date.now(), near = (await env.DB.prepare('SELECT * FROM soulone WHERE auto=1 AND met>0 AND seen>? LIMIT 200').bind(now - 23 * 36e5).all()).results;
  if (s.first !== false) for (const o of near) {
    const F = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>=7 LIMIT 15").bind(o.uid).all()).results.sort((a, b) => b.streak - a.streak);
    for (const [i, f] of F.entries()) if ((E.MILESTONES.includes(f.streak) || f.streak % 100 === 0) && f.last_day === E.local(now, f.tz).day) await add(env, o.uid, now + (3 + Math.random() * 40) * 6e4, 'round', { i: i + 1, n: f.streak }, `round:${f.id}:${f.streak}`);
    const tz = (await E.getUser(env, o.uid))?.tz || 'Europe/Moscow', L = E.local(now, tz); if (L.day === Date.UTC(2027, 0, 1) / DAY && L.min < 1200) await add(env, o.uid, now + Math.random() * 15 * 6e4, 'ny', {}, 'ny27');
  }
  if (!await Mind.rest(env, s)) return;
  for (const o of (await env.DB.prepare('SELECT o.*, (SELECT COUNT(*) FROM soulmsg m WHERE m.uid=o.uid AND m.me=0 AND m.ts>o.summed) k FROM soulone o WHERE o.seen<? AND o.seen>o.summed ORDER BY o.seen LIMIT 20').bind(now - 2 * 36e5).all()).results.filter(x => x.k >= 6).slice(0, 2)) {
    const l = []; for (const r of (await env.DB.prepare('SELECT me, data FROM soulmsg WHERE uid=? AND ts>? ORDER BY id DESC LIMIT 40').bind(o.uid, o.summed).all()).results.reverse()) { const x = (await unlock(env, r.data))?.t; if (x) l.push((r.me ? 'Серийчик: ' : 'Человек: ') + x.slice(0, 300)); }
    await env.DB.prepare('UPDATE soulone SET summed=? WHERE uid=?').bind(now, o.uid).run();
    const a = await Mind.write(env, s, null, `Вот разговор. Запиши одной фразой до 180 знаков, о чём говорили, от третьего лица («говорили о…»), чтобы вспомнить потом. Без здоровья, адресов, школы, возраста, паролей и чужих тайн. Если ничего важного, ответь: НЕТ.\n<разговор>\n${l.join('\n').slice(-6000)}\n</разговор>`, 120); if (a && !/^нет\b|^НЕТ/.test(a.t)) await Mem.learn(env, o.uid, [{ k: 'CONTEXT', t: a.t }], 'итог');
  }
}
/* Описание профиля меняется раз в день под настроение, только если владелец включил */
export async function bio(env, s) {
  if (!s.bio || !s.uid) return; const d = String(Math.floor((Date.now() + 3 * 36e5) / DAY)), was = (await env.DB.prepare("SELECT v FROM meta WHERE k='soulbio'").first())?.v; if (was === d) return; const c = await env.DB.prepare('SELECT * FROM biz WHERE uid=? AND enabled=1 ORDER BY updated DESC LIMIT 1').bind(s.uid).first(); if (!JSON.parse(c?.rights || '{}').can_edit_bio) return;
  await env.DB.prepare("INSERT INTO meta(k,v) VALUES('soulbio',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(d).run(); const T = { joy: 'сегодня радуюсь', curious: 'сегодня всё интересно', wow: 'сегодня удивляюсь', calm: 'пью какао на крыше', annoyed: 'сегодня немного вредный', excited: 'горю ярче обычного', tired: 'сегодня зеваю', shy: 'сегодня скромный', care: 'сегодня добрый' }[Mood.top(await Mood.mood(env))];
  const r = await tg(env, 'setBusinessAccountBio', { business_connection_id: c.id, bio: `Огонёк в худи, ${T} 🔥 Персонаж с ИИ · @SeriychikApp` }); return r.ok;
}
