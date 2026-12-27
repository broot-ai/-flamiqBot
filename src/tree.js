import { L as $t } from './lang.js';
import * as E from './engine.js';
import { appUrl, botInfo } from './bot.js';
/* Ёлка у каждого своя. Повесить игрушку может любой, у кого есть ссылка. Игрушка живёт только на ёлке: в профиль Telegram подарок не уходит, звёзды остаются у бота */
export const treeUrl = async (env, u) => appUrl(await botInfo(env), 't_' + await E.slugOf(env, u));
export async function tree(env, me, slug) {
  const o = slug ? await E.bySlug(env, slug) : me; if (!o) return null;
  const self = o.id === me.id, rows = (await env.DB.prepare(`SELECT g.*, u.first_name name, u.username FROM gifts g LEFT JOIN users u ON u.id=g.uid WHERE g.peer=? AND g.tree=1 AND g.status='sent' AND g.hidden=0 ORDER BY g.updated DESC LIMIT 200`).bind(o.id).all()).results;
  const link = await treeUrl(env, o);
  return { name: o.first_name, self, slug: await E.slugOf(env, o), link, share: 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(self ? $t('Это моя ёлка 🎄 Повесь на неё подарок') : $t`Ёлка: ${o.first_name} 🎄 Повесь на неё подарок`),
    /* Имя тайного друга не отдаём никому, даже хозяину. Username видит только хозяин */
    toys: rows.map(g => ({ id: g.id, gift: g.gift, kind: g.kind || 'json', e: g.e || '🎁', stars: g.stars, a: g.a, y: g.y, text: g.text, ts: g.updated, mine: g.uid === me.id, anon: !!g.anon, from: g.anon ? $t('Тайный друг') : g.name || $t('Друг'), ...(self && !g.anon && g.username && { username: g.username }) })) };
}
/* Снять может хозяин ёлки или тот, кто повесил. Звёзды за снятую игрушку не возвращаются */
export const takeOff = async (env, uid, id) => (await env.DB.prepare('UPDATE gifts SET hidden=1 WHERE id=?1 AND tree=1 AND (peer=?2 OR uid=?2)').bind(id, uid).run()).meta.changes === 1;
/* Перевесить может хозяин ёлки (любую игрушку) или тот, кто её подарил (только свою) */
export const moveToy = async (env, uid, id, a, y) => { if (!Number.isFinite(a) || !Number.isFinite(y)) return false; const p = spot(a, y); return (await env.DB.prepare("UPDATE gifts SET a=?3, y=?4 WHERE id=?1 AND tree=1 AND status='sent' AND hidden=0 AND (peer=?2 OR uid=?2)").bind(id, uid, p.a, p.y).run()).meta.changes === 1; };
/* Ёлки других: друзья по огоньку, ёлки с вашими игрушками и те, кто сам открыл ёлку всем. Остальных не показываем */
export async function trees(env, me) {
  const cnt = "(SELECT COUNT(*) FROM gifts t WHERE t.peer=u.id AND t.tree=1 AND t.status='sent' AND t.hidden=0) n", all = async (sql, ...v) => (await env.DB.prepare(sql).bind(...v).all()).results;
  const [fr, hung, open] = await Promise.all([
    all(`SELECT u.id, u.first_name, u.slug, ${cnt} FROM flames f JOIN users u ON u.id=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE (f.a=?1 OR f.b=?1) AND f.status='active' ORDER BY n DESC LIMIT 50`, me.id),
    all(`SELECT u.id, u.first_name, u.slug, ${cnt} FROM users u WHERE u.id<>?1 AND u.id IN (SELECT peer FROM gifts WHERE uid=?1 AND tree=1 AND status='sent' AND hidden=0) AND u.id NOT IN (SELECT uid FROM bans) ORDER BY n DESC LIMIT 50`, me.id),
    all(`SELECT u.id, u.first_name, u.slug, ${cnt} FROM users u WHERE u.tree_pub=1 AND u.id<>?1 AND u.id NOT IN (SELECT uid FROM bans) ORDER BY n DESC, u.id DESC LIMIT 100`, me.id)]);
  const seen = new Set(), out = async l => { const r = []; for (const u of l) { if (seen.has(u.id)) continue; seen.add(u.id); r.push({ slug: await E.slugOf(env, u), name: u.first_name, n: u.n }); } return r; };
  return { pub: !!me.tree_pub, friends: await out(fr), hung: await out(hung), open: await out(open) };
}
export const toyGiver = async (env, id) => (await env.DB.prepare("SELECT uid FROM gifts WHERE id=? AND tree=1 AND anon=0 AND hidden=0 AND status='sent'").bind(id).first())?.uid;
export const spot = (a, y) => Number.isFinite(a) && Number.isFinite(y) ? { a: Math.atan2(Math.sin(a), Math.cos(a)), y: Math.max(-.66, Math.min(.68, y)) } : { a: Math.random() * 6.28 - 3.14, y: Math.random() - .5 };
