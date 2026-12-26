/* Админка владельца: люди и огоньки. Переписку, телефоны и сессии не показывает: их здесь нет */
const PER = 30;
const PAIR = `f.id, f.streak, f.best, f.status, f.created, f.last_day, f.ended, f.tz, a.id aid, a.first_name aname, a.username auser, a.ub_on aub, EXISTS(SELECT 1 FROM biz WHERE uid=a.id AND enabled=1) abz, b.id bid, b.first_name bname, b.username buser, b.ub_on bub, EXISTS(SELECT 1 FROM biz WHERE uid=b.id AND enabled=1) bbz
  FROM flames f LEFT JOIN users a ON a.id=f.a LEFT JOIN users b ON b.id=f.b`;
/* Поиск по username, имени или ID. SQLite не знает регистр кириллицы, поэтому проверяем варианты */
function find(q, t) {
  q = String(q || '').trim().replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, '').slice(0, 64); if (!q) return null;
  const like = s => '%' + s.replace(/[\\%_]/g, '\\$&') + '%', low = q.toLowerCase(), vars = [...new Set([q, low, low[0].toUpperCase() + low.slice(1), q.toUpperCase()])];
  const sql = [`${t}.username LIKE ? ESCAPE '\\'`, ...vars.map(() => `${t}.first_name LIKE ? ESCAPE '\\'`)], val = [like(q), ...vars.map(like)];
  if (/^\d{4,}$/.test(q)) { sql.push(`${t}.id = ?`); val.push(Number(q)); }
  return { sql: '(' + sql.join(' OR ') + ')', val };
}
import { tg } from './tg.js';
import { report } from './grow.js';
import { isAdmin } from './userbot.js';
export async function admin(env, path, q, json, bad) {
  const db = env.DB, page = Math.max(0, Math.min(1000, Number(q.get('page')) || 0)), all = async (s, v = []) => (await db.prepare(s).bind(...v).all()).results;
  if (path === 'stats') {
    const d = Date.now() - 864e5, w = Date.now() - 7 * 864e5;
    const s = await db.prepare(`SELECT (SELECT COUNT(*) FROM gifts WHERE status='sent' AND tree=0) gifts, (SELECT COUNT(*) FROM gifts WHERE status='sent' AND tree=1) toys, (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM users WHERE created>?1) fresh, (SELECT COUNT(*) FROM users WHERE seen>?1) day, (SELECT COUNT(*) FROM users WHERE seen>?2) week, (SELECT COUNT(*) FROM users WHERE blocked=1) blocked,
      (SELECT COUNT(*) FROM flames WHERE status='active' AND streak>0) burning, (SELECT COUNT(*) FROM flames WHERE status='active' AND streak=0) frozen, (SELECT COALESCE(MAX(streak),0) FROM flames WHERE status='active') longest, (SELECT COUNT(DISTINCT uid) FROM biz WHERE enabled=1) biz, (SELECT COUNT(*) FROM users WHERE ub_on=1) ub`).bind(d, w).first(), r = await tg(env, 'getMyStarBalance');
    return json({ ...s, stars: r.ok ? r.result.amount ?? 0 : null });
  }
  if (path === 'grow') return json(await report(env));
  if (path === 'users') {
    const f = find(q.get('q'), 'u'), by = { new: 'u.created DESC', seen: 'COALESCE(u.seen,0) DESC', top: 'top DESC, u.created DESC', ban: 'ban DESC' }[q.get('sort')] || 'u.created DESC';
    const where = [f?.sql, q.get('sort') === 'ban' && 'u.id IN (SELECT uid FROM bans)'].filter(Boolean);
    const rows = await all(`SELECT u.id, u.first_name name, u.username, u.created, u.seen, u.blocked, u.ub_on, (SELECT ts FROM bans WHERE uid=u.id) ban, EXISTS(SELECT 1 FROM biz WHERE uid=u.id AND enabled=1) biz,
      (SELECT COUNT(*) FROM flames WHERE (a=u.id OR b=u.id) AND status='active') flames, COALESCE((SELECT MAX(streak) FROM flames WHERE (a=u.id OR b=u.id) AND status='active'),0) top
      FROM users u ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${by}, u.id LIMIT ${PER + 1} OFFSET ${page * PER}`, f?.val);
    return json({ rows: rows.slice(0, PER), more: rows.length > PER });
  }
  if (path === 'flames') {
    const a = find(q.get('q'), 'a'), b = find(q.get('q'), 'b');
    const rows = await all(`SELECT ${PAIR} WHERE f.status='active' ${a ? `AND (${a.sql} OR ${b.sql})` : ''} ORDER BY f.streak DESC, f.created DESC, f.id LIMIT ${PER + 1} OFFSET ${page * PER}`, a ? [...a.val, ...b.val] : []);
    return json({ rows: rows.slice(0, PER), more: rows.length > PER });
  }
  if (path === 'user') {
    const id = Number(q.get('id')), u = await db.prepare(`SELECT id, first_name name, username, tz, created, seen, blocked, ub_on, show_name, (SELECT ts FROM bans WHERE uid=users.id) ban, EXISTS(SELECT 1 FROM biz WHERE uid=users.id AND enabled=1) biz FROM users WHERE id=?`).bind(id).first();
    if (!u) return bad('Человек не найден. Возможно, он удалил аккаунт.', 404);
    return json({ ...u, staff: isAdmin(env, id), awards: (await all('SELECT n FROM awards WHERE uid=? ORDER BY n', [id])).map(x => x.n), flames: await all(`SELECT ${PAIR} WHERE f.a=?1 OR f.b=?1 ORDER BY f.status='active' DESC, f.streak DESC, f.created DESC LIMIT 100`, [id]) });
  }
  return bad('Нет такого адреса.', 404);
}
