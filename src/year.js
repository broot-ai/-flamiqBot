import { L as $t } from './lang.js';
import * as E from './engine.js';
import bigInt from 'big-integer';
/* Итоги года. Из истории берём только дату, направление и вид сообщения. Тексты не читаем и никуда не пишем.
   Готовый отчёт лежит зашифрованным рядом с сессией человека и отдаётся только ему */
export const CHATS = 12, PER_CHAT = 12000, STEP = 90;
/* Раздел открыт с 10 декабря по 31 января. В январе показываем прошедший год */
export function season(now = Date.now()) { const d = new Date(now), m = d.getUTCMonth(), y = d.getUTCFullYear(); return m === 11 && d.getUTCDate() >= 10 ? y : m === 0 ? y - 1 : null; }
export const start = y => Date.UTC(y, 0, 1) / 864e5;
export const blank = () => ({ me: 0, voice: 0, circle: 0, photo: 0, h: Array(24).fill(0), heat: Array(366).fill(0) });
export const chat = () => ({ n: 0, d: {} });
export function kindOf(m) {
  if (m.fwdFrom) return null; const a = m.media?.document?.attributes || [], has = (n, t) => a.some(x => x.className === n && (!t || t(x)));
  return has('DocumentAttributeVideo', x => x.roundMessage) ? 'circle' : has('DocumentAttributeAudio', x => x.voice) ? 'voice' : m.media?.className === 'MessageMediaPhoto' ? 'photo' : null;
}
/* false — сообщение уже из прошлого года, дальше можно не листать */
export function add(st, c, m, y, tz) {
  const t = E.local(m.date * 1000, tz), i = t.day - start(y); if (i < 0) return false; if (i >= 366 || new Date(t.day * 864e5).getUTCFullYear() !== y || m.action) return true;
  const k = kindOf(m); c.n++; st.heat[i]++; if (k) st[k]++; if (m.out) { st.me++; st.h[Math.floor(t.min / 60)]++; } c.d[i] = (c.d[i] || 0) | (m.out ? 1 : 2); return true;
}
/* Дней подряд, когда написали оба */
export function longest(d) { let b = 0, n = 0, p = -9; for (const i of Object.keys(d).map(Number).sort((a, b) => a - b)) { if (d[i] !== 3) continue; n = i === p + 1 ? n + 1 : 1; p = i; if (n > b) b = n; } return b; }
export function finish(y, st, list) {
  const top = list.filter(c => c.n > 0).sort((a, b) => b.n - a.n).map(c => ({ id: c.id, name: c.name, n: c.n, plus: !!c.plus, days: Object.keys(c.d).length, run: longest(c.d) })), r = top.reduce((a, c) => c.run > (a?.run || 1) ? c : a, null);
  let peak = 0; st.heat.forEach((v, i) => { if (v > st.heat[peak]) peak = i; }); const seen = st.heat.reduce((a, v) => a + v, 0), n = top.reduce((a, c) => a + c.n, 0);
  /* В очень длинных чатах просмотрена часть сообщений: свои и чужие делим в той же доле */
  return { year: y, ts: Date.now(), n, me: seen ? Math.round(st.me / seen * n) : 0, plus: top.some(c => c.plus), part: n > seen || top.some(c => c.plus), chats: top.length, days: st.heat.filter(Boolean).length, heat: st.heat, h: st.h, voice: st.voice, circle: st.circle, photo: st.photo, peak: { day: peak, n: st.heat[peak] }, run: r && { n: r.run, name: r.name }, top: top.slice(0, 5) };
}
/* Кого считаем: самые частые собеседники по версии Telegram и друзья по огонькам */
export async function people(c, Api, uid, flames) {
  const out = new Map(), put = u => { const id = Number(u?.id); if (!id || id === uid || id === 777000 || u.bot || u.deleted || u.self || out.has(id) || !u.accessHash || out.size >= CHATS) return; out.set(id, { id, h: String(u.accessHash), name: (E.compose(u.firstName, u.lastName, '')[0] || $t('Друг')).slice(0, 40), user: u.username || u.usernames?.find(x => x.active)?.username || null, ...chat() }); };
  try { const r = await c.invoke(new Api.contacts.GetTopPeers({ correspondents: true, offset: 0, limit: 10, hash: bigInt.zero })), us = new Map((r.users || []).map(u => [Number(u.id), u])); for (const x of r.categories?.[0]?.peers || []) put(us.get(Number(x.peer?.userId))); } catch (e) { if (/AUTH|SESSION/.test(String(e?.errorMessage))) throw e; }
  if (out.size < 5) for (const x of await c.getDialogs({ limit: 60 })) if (x.isUser) put(x.entity);
  for (const id of flames) if (!out.has(id) && out.size < CHATS) try { put(await c.getEntity(id)); } catch {}
  return [...out.values()];
}
export const peerOf = (Api, x) => new Api.InputPeerUser({ userId: bigInt(x.id), accessHash: bigInt(x.h) });
/* Точное число сообщений с начала года без перелистывания. Telegram отдаёт его не всегда */
export async function exact(c, Api, x, y) { try { const r = await c.invoke(new Api.messages.GetHistory({ peer: peerOf(Api, x), offsetId: 0, offsetDate: Date.UTC(y, 0, 1) / 1000, addOffset: 0, limit: 1, maxId: 0, minId: 0, hash: bigInt.zero })); return r.offsetIdOffset > x.n && r.offsetIdOffset <= r.count ? r.offsetIdOffset : null; } catch { return null; } }
/* С кем человек и так общается каждый день: сколько из последних 14 дней писали оба. Берём только даты */
export const SPAN = 14;
export async function close(c, Api, uid, tz, pause, open = () => {}) {
  const l = await people(c, Api, uid, []), today = E.local(Date.now(), tz).day, out = []; open(l.slice(0, 10).map(x => x.id));
  for (const x of l.slice(0, 10)) {
    const d = {}; let cur = 0, more = true, dense = false;
    for (let k = 0; k < 3 && more; k++) { const m = await c.getMessages(peerOf(Api, x), { limit: 100, offsetId: cur }); for (const y of m) { if (!y.date || y.action) continue; const i = today - E.local(y.date * 1000, tz).day; if (i >= SPAN) { more = false; break; } d[i] = (d[i] || 0) | (y.out ? 1 : 2); } if (m.length < 100) more = false; cur = m.at(-1)?.id || 0; if (!cur) more = false; await new Promise(r => setTimeout(r, pause)); }
    /* За 300 сообщений не дошли до конца срока: переписка очень плотная, считаем по просмотренным дням */
    const seen = Object.keys(d).map(Number), both = seen.filter(i => d[i] === 3).length; if (more) dense = both >= Math.max(1, Math.max(...seen));
    if (dense || both >= 3) out.push({ id: x.id, name: x.name, user: x.user, days: both, daily: dense || both >= 11 });
  }
  return out.sort((a, b) => b.daily - a.daily || b.days - a.days).slice(0, 6);
}
/* То, что знает сам бот: доступно и тем, кто не вошёл в аккаунт */
export async function own(env, me) {
  const f = await env.DB.prepare("SELECT COUNT(*) n, MAX(best) b FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(me.id).first(), t = await env.DB.prepare("SELECT COUNT(*) n FROM gifts WHERE peer=? AND uid<>peer AND tree=1 AND status='sent' AND hidden=0").bind(me.id).first();
  return { flames: f.n, best: f.b || 0, toys: t.n };
}
