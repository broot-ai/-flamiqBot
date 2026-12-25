import * as E from './engine.js';
import { appUrl, botInfo } from './bot.js';
/* Ёлка у каждого своя. Повесить игрушку может любой, у кого есть ссылка. Игрушка живёт только на ёлке: в профиль Telegram подарок не уходит, звёзды остаются у бота */
export const treeUrl = async (env, u) => appUrl(await botInfo(env), 't_' + await E.slugOf(env, u));
export async function tree(env, me, slug) {
  const o = slug ? await E.bySlug(env, slug) : me; if (!o) return null;
  const self = o.id === me.id, rows = (await env.DB.prepare(`SELECT g.*, u.first_name name, u.username FROM gifts g LEFT JOIN users u ON u.id=g.uid WHERE g.peer=? AND g.tree=1 AND g.status='sent' AND g.hidden=0 ORDER BY g.updated DESC LIMIT 200`).bind(o.id).all()).results;
  const link = await treeUrl(env, o);
  return { name: o.first_name, self, slug: await E.slugOf(env, o), link, share: 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(self ? 'Это моя ёлка 🎄 Повесь на неё подарок' : `Ёлка: ${o.first_name} 🎄 Повесь на неё подарок`),
    /* Имя тайного друга не отдаём никому, даже хозяину. Username видит только хозяин */
    toys: rows.map(g => ({ id: g.id, gift: g.gift, kind: g.kind || 'json', e: g.e || '🎁', stars: g.stars, a: g.a, y: g.y, text: g.text, ts: g.updated, mine: g.uid === me.id, anon: !!g.anon, from: g.anon ? 'Тайный друг' : g.name || 'Друг', ...(self && !g.anon && g.username && { username: g.username }) })) };
}
/* Снять может хозяин ёлки или тот, кто повесил. Звёзды за снятую игрушку не возвращаются */
export const takeOff = async (env, uid, id) => (await env.DB.prepare('UPDATE gifts SET hidden=1 WHERE id=?1 AND tree=1 AND (peer=?2 OR uid=?2)').bind(id, uid).run()).meta.changes === 1;
export const toyGiver = async (env, id) => (await env.DB.prepare("SELECT uid FROM gifts WHERE id=? AND tree=1 AND anon=0 AND hidden=0 AND status='sent'").bind(id).first())?.uid;
export const spot = (a, y) => Number.isFinite(a) && Number.isFinite(y) ? { a: Math.atan2(Math.sin(a), Math.cos(a)), y: Math.max(-.66, Math.min(.68, y)) } : { a: Math.random() * 6.28 - 3.14, y: Math.random() - .5 };
