import { L as $t } from './lang.js';
/* Статистика: сколько людей пришло за час, за сутки и за всё время, откуда и кто их привёл.
   Полная — у администраторов, по секретной ссылке — только числа и имена без фото, username и ID */
import { tg, rid } from './tg.js';
import { appUrl, botInfo, meta } from './bot.js';
const H = 36e5, D = 864e5, MSK = 3 * H;
/* Кто привёл: сначала рекламная ссылка, потом приглашение в огонёк. Каждый человек засчитан один раз */
const people = async all => {
  const [U, R, F] = await Promise.all([all('SELECT id, created ts, blocked FROM users ORDER BY created'), all('SELECT uid, by FROM refs'), all('SELECT a, b, inviter FROM flames WHERE fresh=1 AND inviter IS NOT NULL ORDER BY created DESC')]);
  const ads = new Map(R.map(r => [r.uid, r.by])), inv = new Map(F.map(f => [f.inviter === f.a ? f.b : f.a, f.inviter]));
  return U.map(u => ({ ...u, by: ads.get(u.id) ?? inv.get(u.id) ?? null, src: ads.has(u.id) ? 0 : inv.has(u.id) ? 1 : 2 }));
};
/* Первый заход человека в этом часу и в этом дне. Вызывается до обновления users.seen */
export const beat = (env, uid, now) => [['h', Math.floor(now / H), Math.floor(now / H) * H], ['d', Math.floor((now + MSK) / D), Math.floor((now + MSK) / D) * D - MSK]].map(([k, t, from]) => env.DB.prepare('INSERT INTO pulse(k,t,n) SELECT ?1,?2,1 WHERE COALESCE((SELECT seen FROM users WHERE id=?3),0)<?4 ON CONFLICT(k,t) DO UPDATE SET n=n+1').bind(k, t, uid, from));
export async function statsKey(env, op) {
  if (op === 'off') await env.DB.prepare("DELETE FROM meta WHERE k='stats'").run();
  if (op === 'new') await env.DB.prepare("INSERT INTO meta(k,v) VALUES('stats',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(rid(20)).run();
  const k = await meta(env, 'stats'); return { link: k ? appUrl(await botInfo(env), 'st_' + k) : null };
}
export const mayGuest = async (env, k) => typeof k === 'string' && k.length === 20 && k === await meta(env, 'stats');
/* Коротко, для карточки в админке */
export async function brief(env, now = Date.now()) {
  const ts = (await env.DB.prepare('SELECT created ts FROM users ORDER BY created').all()).results.map(x => x.ts), n = 28, a = ts[0] || now, w = Math.max(1, (now - a) / n), line = Array.from({ length: n + 1 }, (_, i) => 0); let j = 0;
  for (let i = 0; i <= n; i++) { while (j < ts.length && ts[j] <= a + w * i) j++; line[i] = j; }
  return { users: ts.length, day: ts.filter(t => t > now - D).length, hour: ts.filter(t => t > now - H).length, line };
}
export async function view(env, full, off, now = Date.now()) {
  const all = async (s, ...v) => (await env.DB.prepare(s).bind(...v).all()).results, shift = -Math.max(-840, Math.min(840, Math.round(Number(off)) || 0)) * 6e4;
  const [P, F, A, V, one] = await Promise.all([people(all), all('SELECT created ts FROM flames ORDER BY created'), all('SELECT ts, uid FROM activity ORDER BY ts'), all('SELECT k, t, n FROM pulse ORDER BY t'),
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM users WHERE seen>?1) s1, (SELECT COUNT(*) FROM users WHERE seen>?2) s24, (SELECT COUNT(*) FROM users WHERE seen>?3) s7, (SELECT COUNT(*) FROM users WHERE blocked=1) blocked, (SELECT COUNT(*) FROM flames WHERE status='active' AND streak>0) burning, (SELECT COUNT(*) FROM flames WHERE status='active' AND streak=0) frozen, (SELECT COALESCE(MAX(streak),0) FROM flames WHERE status='active') longest,
      (SELECT COUNT(DISTINCT uid) FROM biz WHERE enabled=1) biz, (SELECT COUNT(*) FROM users WHERE ub_on=1) ub, (SELECT COUNT(*) FROM gifts WHERE status='sent' AND tree=0) gifts, (SELECT COUNT(*) FROM gifts WHERE status='sent' AND tree=1) toys, (SELECT COUNT(*) FROM toygifts WHERE uid IS NOT NULL) given`).bind(now - H, now - D, now - 7 * D).first()]);
  const t0 = P[0]?.ts ?? now, dayOf = t => Math.floor((t + shift) / D), d0 = dayOf(t0), days = Math.min(400, dayOf(now) - d0 + 1), first = dayOf(now) - days + 1;
  /* Границы столбиков. Час и сутки отсчитываются от этой минуты назад, поэтому сумма столбиков равна числу сверху */
  const EDGE = { hour: Array.from({ length: 13 }, (_, i) => now - H + i * 3e5), day: Array.from({ length: 25 }, (_, i) => now - D + i * H), all: Array.from({ length: days + 1 }, (_, i) => (first + i) * D - shift) };
  const bin = (e, t) => { if (t <= e[0] && t !== e[0] || t > e.at(-1)) return -1; let a = 0, b = e.length - 1; while (b - a > 1) { const m = a + b >> 1; e[m] <= t ? a = m : b = m; } return a; };
  const count = (e, l, f = () => 0, n = 1) => { const o = Array.from({ length: n }, () => Array(e.length - 1).fill(0)); for (const x of l) { const i = bin(e, x.ts); if (i >= 0) o[f(x)][i]++; } return o; };
  const uniq = (e, l) => { const o = Array.from({ length: e.length - 1 }, () => new Set()); for (const x of l) { const i = bin(e, x.ts); if (i >= 0) o[i].add(x.uid); } return o.map(s => s.size); };
  const grow = e => { let j = 0; return e.map(t => { while (j < P.length && P[j].ts <= t) j++; return j; }); }, ids = [...new Set(P.map(p => p.by).filter(Boolean))];
  const names = new Map((await all('SELECT id, first_name name, username FROM users WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids))).map(u => [u.id, u]));
  const top = from => { const m = new Map(); for (const p of P) if (p.by && p.ts > from) { const x = m.get(p.by) || { ads: 0, inv: 0, left: 0 }; p.src ? x.inv++ : x.ads++; if (p.blocked) x.left++; m.set(p.by, x); } return [...m].map(([id, x]) => ({ ...(full ? { id, username: names.get(id)?.username } : {}), name: names.get(id)?.name || '?', n: x.ads + x.inv, ...x })).sort((a, b) => b.n - a.n || b.ads - a.ads).slice(0, 50); };
  const span = (w, from) => { const inn = (l, a, b) => l.filter(x => x.ts > a && x.ts <= b), u = (a, b) => new Set(inn(A, a, b).map(x => x.uid)).size, back = w && t0 <= now - 2 * w; return { fresh: [inn(P, from, now).length, back ? inn(P, from - w, from).length : null], flames: [inn(F, from, now).length, back ? inn(F, from - w, from).length : null], act: [u(from, now), back ? u(from - w, from) : null], top: top(from) }; };
  const pack = (k, w) => { const e = EDGE[k]; return { ...span(w, w ? now - w : -1), edge: e, src: count(e, P, x => x.src, 3), flame: count(e, F)[0], uids: uniq(e, A) }; };
  /* Плавная линия роста за всё время: по часам, а когда дней станет много — по дням */
  const N = Math.min(240, Math.max(24, Math.ceil((now - t0) / H))), G = Array.from({ length: N + 1 }, (_, i) => t0 + (now - t0) * i / N), hour = { ...pack('hour', H), seen: one.s1 }, day = { ...pack('day', D), seen: one.s24 }, whole = { ...pack('all', 0), seen: P.length };
  hour.grow = [hour.edge, grow(hour.edge)]; day.grow = [day.edge, grow(day.edge)]; whole.grow = [G, grow(G)];
  const vh = V.filter(v => v.k === 'h' && v.t * H > now - 25 * H), vd = V.filter(v => v.k === 'd'); day.visits = [vh.map(v => v.t * H), vh.map(v => v.n)]; whole.visits = [vd.map(v => v.t * D - MSK), vd.map(v => v.n)];
  const { s1, s24, ...rest } = one, stars = full ? await tg(env, 'getMyStarBalance') : null; return { now, since: t0, users: P.length, hour, day, all: whole, more: { ...rest, ...(stars?.ok && { stars: stars.result.amount ?? 0 }) }, full: !!full };
}
