/* Память Серийчика о людях. У каждого своя карточка, ключ — Telegram ID. Записи одного человека никогда не попадают в разговор с другим: все запросы идут с uid=?.
   Текст записей и их «смысл» (вектор) лежат в базе только зашифрованными. «Забудь меня» стирает всё сразу */
import { lock, unlock } from './userbot.js';
import { SECRET, embed, spend } from './ai.js';
import * as E from './engine.js';
export const KINDS = ['FACT', 'PREFERENCE', 'EVENT', 'CONTEXT', 'HYPOTHESIS', 'PROMISE', 'RELATIONSHIP'], MAX = 150, KEEP = 7 * 864e5;
/* Чего не запоминаем, даже если человек сам рассказал: по этому его можно найти или навредить ему */
const NO = /(?:\+?\d[\s()-]?){9,}|парол|password|код (?:из|для|подтвержд)|паспорт|снилс|(?<![а-яё])инн(?![а-яё])|номер карт|cvv|адрес|(?:живёт|живет|живу|дом) (?:на|по) (?:ул|просп)|(?<![а-яё])улиц|квартир|подъезд|(?<![а-яё])школ|(?<![а-яё])класс[еа]?(?![а-яё])|\d\s*(?:лет|года?)(?![а-яё])|возраст|дата рожд|диагноз|болезн|болеет(?! за)|таблет|лекарств|беремен|депресс|психолог|психиатр|суицид|самоповр|режет себя|религи|мусульман|христиан|атеист|ориентаци|(?<![а-яё])гей(?![а-яё])|лесби|полити|партия|зарплат|(?<![а-яё])долг[иа]?(?![а-яё])|кредит|судим|address|passport|\bschool|diagnos|pregnan|salary|schule|krank|adresse|école|maladie/i;
export const safe = t => t.length >= 4 && !SECRET.test(t) && !NO.test(t);
const pack = v => { const m = Math.max(...v.map(Math.abs)) || 1; return Buffer.from(Int8Array.from(v, x => Math.round(x / m * 127)).buffer).toString('base64'); }, open = s => { const a = [...Buffer.from(s || '', 'base64')].map(x => x > 127 ? x - 256 : x), n = Math.hypot(...a) || 1; return a.map(x => x / n); }, dot = (a, b) => a.length === b.length ? a.reduce((s, x, i) => s + x * b[i], 0) : 0;
const vec = async (env, l) => { if (!env.AI || !l.length) return l.map(() => null); try { const v = await embed(env, l); await spend(env, .1 * l.length); return v; } catch (e) { console.warn('soul vec', String(e?.message).slice(0, 80)); return l.map(() => null); } };
export async function all(env, uid) {
  const l = []; for (const r of (await env.DB.prepare('SELECT * FROM soulmem WHERE uid=? ORDER BY ts DESC LIMIT ?').bind(uid, MAX).all()).results) { const d = await unlock(env, r.data); if (d?.t) l.push({ id: r.id, kind: r.kind, conf: r.conf, ts: r.ts, t: d.t, v: d.v ? open(d.v) : null }); } return l;
}
/* Записать новое. Похожее на старое заменяет старое, а не копится рядом */
export async function learn(env, uid, items, src = 'chat', have = null) {
  items = (Array.isArray(items) ? items : []).slice(0, 5).map(x => typeof x === 'string' ? { k: 'FACT', t: x } : x).filter(x => x && typeof x.t === 'string').map(x => ({ k: KINDS.includes(String(x.k).toUpperCase()) ? String(x.k).toUpperCase() : 'FACT', t: x.t.replace(/\s+/g, ' ').trim().slice(0, 220) })).filter(x => safe(x.t)); if (!items.length) return 0;
  have ||= await all(env, uid); const V = await vec(env, items.map(x => x.t)); let n = 0;
  for (const [i, x] of items.entries()) {
    const v = V[i], low = x.t.toLowerCase(), dup = have.find(h => h.t.toLowerCase() === low || v && h.v && dot(v, h.v) > .9), data = await lock(env, { t: x.t, ...(v && { v: pack(v) }) }), conf = x.k === 'HYPOTHESIS' ? 1 : 2;
    if (dup) await env.DB.prepare('UPDATE soulmem SET data=?, kind=?, conf=MIN(3,MAX(conf,?)+1), ts=? WHERE id=? AND uid=?').bind(data, x.k, conf, Date.now(), dup.id, uid).run();
    else { await env.DB.prepare('INSERT INTO soulmem(uid,kind,data,conf,src,ts) VALUES(?,?,?,?,?,?)').bind(uid, x.k, data, conf, src, Date.now()).run(); n++; } have.push({ id: dup?.id, t: x.t, v: v && open(pack(v)) });
  }
  if (have.length > MAX) await env.DB.prepare('DELETE FROM soulmem WHERE uid=?1 AND id NOT IN (SELECT id FROM soulmem WHERE uid=?1 ORDER BY conf DESC, ts DESC LIMIT ?2)').bind(uid, MAX).run(); return n;
}
/* Что вспомнить к этому сообщению: по смыслу, плюс самое свежее */
export async function recall(env, uid, q, have = null, n = 12) {
  have ||= await all(env, uid); if (have.length <= n + 6) return have; const [v] = await vec(env, [q.slice(0, 400)]); const s = v ? have.filter(x => x.v).map(x => [dot(v, x.v), x]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]) : []; return [...new Set([...s, ...have.slice(0, v ? 6 : 18)])];
}
/* «Больше не помни про это»: убираем самую похожую запись */
export async function unlearn(env, uid, list, have) { let n = 0; for (const t of (Array.isArray(list) ? list : []).filter(x => typeof x === 'string').slice(0, 3)) { const [v] = await vec(env, [t]), low = t.toLowerCase(), h = have.filter(x => x.id && (x.t.toLowerCase().includes(low) || v && x.v && dot(v, x.v) > .72)); for (const x of h.slice(0, 3)) n += (await env.DB.prepare('DELETE FROM soulmem WHERE id=? AND uid=?').bind(x.id, uid).run()).meta.changes; } return n; }
export const wipe = (env, uid) => env.DB.batch(['DELETE FROM soulmem WHERE uid=?', 'DELETE FROM soulmsg WHERE uid=?', 'DELETE FROM soultask WHERE uid=?', "UPDATE soulone SET acts='[]', feel=NULL, first=0, total=0, days=0, summed=0 WHERE uid=?"].map(x => env.DB.prepare(x).bind(uid)));
const when = ts => new Date(ts + 3 * 36e5).toISOString().slice(0, 10).split('-').reverse().slice(0, 2).join('.');
export const lines = l => l.map(x => `- [${x.kind}, ${when(x.ts)}${x.conf < 2 ? ', не точно' : ''}] ${x.t}`).join('\n');
/* Насколько знакомы: считаем дни общения и сообщения, ничего не выдумываем */
export function bond(o) { const d = o?.days || 0, n = o?.total || 0; return n <= 1 ? ['new', 'пишет тебе впервые, вы ещё не знакомы'] : d >= 10 && n >= 120 ? ['close', `близкий друг: общаетесь ${d} дн., ${n} сообщ.`] : d >= 3 || n >= 40 ? ['friend', `хороший знакомый: общаетесь ${d} дн., ${n} сообщ.`] : ['met', `недавно познакомились: ${d} дн., ${n} сообщ.`]; }
/* Огоньки этого человека. В ИИ уходит метка {д1} вместо имени друга и {имя} вместо имени самого человека, настоящие имена подставляет программа уже в готовый ответ */
export async function flames(env, uid) {
  const me = await E.getUser(env, uid), names = { me: me?.first_name || '' }; if (!me) return { names, text: 'Приложением ещё не пользуется: огоньков нет.', me: null, list: [] };
  const F = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active' ORDER BY streak DESC LIMIT 15").bind(uid).all()).results, all = (await env.DB.prepare("SELECT COUNT(*) n FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(uid).first()).n, now = Date.now(), list = [];
  for (const [i, f] of F.entries()) {
    const { day, min } = E.local(now, f.tz), was = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, day).all()).results.map(x => x.uid), m = was.includes(uid), p = was.some(x => x !== uid), o = await E.getUser(env, E.other(f, uid)), left = Math.floor((1440 - min) / 60), next = E.MILESTONES.find(x => x > f.streak); names['д' + (i + 1)] = o?.first_name || '';
    list.push({ i: i + 1, name: o?.first_name || '', f, m, p }); const old = f.last_day < day - 1;
    names.text = `${names.text || ''}- {д${i + 1}}: ${f.streak ? `огонёк горит ${f.streak} дн.` : 'огонёк погас'}, рекорд ${f.best}, заморозок ${f.freezes}${next && f.streak ? `, до ${next} дней осталось ${next - f.streak}` : ''}. Сегодня: ${m && p ? 'написали оба, день засчитан' : m ? 'человек написал, друг ещё нет' : p ? 'друг написал, человек ещё нет' : 'не писал никто'}${m && p || !f.streak ? '' : `, до полуночи ${left} ч`}${old && f.streak ? ', был пропуск' : ''}\n`;
  }
  const pts = (await env.DB.prepare('SELECT COALESCE(SUM(n),0) n FROM points WHERE uid=?').bind(uid).first()).n, aw = (await env.DB.prepare('SELECT COUNT(*) n FROM awards WHERE uid=?').bind(uid).first()).n, b = await E.bizOf(env, uid), text = `Огоньки горят с друзьями: ${all} (это число друзей, а не дней; вслух говори «огоньки с … друзьями»).\n${names.text || ''}Очков: ${pts}. Наград: ${aw}. «Серия растёт сама»: ${b ? 'включена через автоматизацию чатов' : me.ub_on ? 'включена через вход в аккаунт' : 'выключена'}. Вход в аккаунт (огонёк у имён друзей): ${me.ub_on ? 'есть' : 'нет'}. Напоминание в приложении: ${me.remind ? 'в ' + me.remind_hour + ':00' : 'выключено'}.`; delete names.text;
  return { names, text, me, list };
}
/* Кого из друзей с огоньком человек упомянул по имени: только подсказка-метка */
export function mentioned(F, q) { const w = q.toLowerCase().split(/[^a-zа-яё]+/i).filter(x => x.length > 2); return F.list.filter(x => { const n = x.name.toLowerCase().split(/\s/)[0], s = n.length > 3 ? n.slice(0, -1) : n; return s.length > 2 && w.some(y => y.startsWith(s) && y.length <= n.length + 3); }).map(x => `{д${x.i}}`); }
export const fill = (t, names) => String(t).replace(/\{\s*([^{}]{1,8}?)\s*\}/g, (_, k) => { k = k.toLowerCase().replace(/^d/, 'д').replace(/\s/g, ''); return k === 'имя' || k === 'name' ? names.me : /^д\d+$/.test(k) ? names[k] || 'друг' : ''; }).replace(/ +([,.!?])/g, '$1').replace(/^[,\s]+/, '').replace(/ {2,}/g, ' ');
