/* Рост: приглашение «половинка огонька», рожки за нового друга, знаки «Горит с 2026» и «Первый огонёк 2027», счётчики для админки */
export const GIFT = 'horns', NEW = 48 * 36e5; /* новым считаем того, кто пришёл в бот не раньше двух суток назад и ещё ни с кем не держал огонёк */
export const Y27 = Date.UTC(2027, 0, 1) / 864e5; /* первый день 2027 года по часам огонька */
const day = () => Math.floor(Date.now() / 864e5);
export const unlocked = async (env, uid, k) => !!await env.DB.prepare('SELECT 1 x FROM unlocks WHERE uid=? AND k=?').bind(uid, k).first();
export const unlocks = async (env, uid) => (await env.DB.prepare('SELECT k FROM unlocks WHERE uid=?').bind(uid).all()).results.map(x => x.k);
export const isNew = async (env, u) => Date.now() - u.created < NEW && !await env.DB.prepare('SELECT 1 x FROM flames WHERE a=?1 OR b=?1 LIMIT 1').bind(u.id).first();
/* Рожки обоим. Второй раз тот же человек их не получит, но друг получит */
export async function reward(env, f, uids) {
  const r = await env.DB.batch(uids.map(u => env.DB.prepare('INSERT OR IGNORE INTO unlocks(uid,k,flame,ts) VALUES(?,?,?,?)').bind(u, GIFT, f, Date.now()))); return uids.filter((_, i) => r[i].meta.changes);
}
export const sentOne = (env, uid) => env.DB.prepare('INSERT INTO invsent(uid,day,n) VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=MIN(n+1,200)').bind(uid, day()).run();
export const openedOne = (env, uid, peer) => env.DB.prepare('INSERT OR IGNORE INTO invopen(uid,peer,ts) VALUES(?,?,?)').bind(uid, peer, Date.now()).run();
/* ---- админка, раздел «Рост» ---- */
export async function report(env) {
  const all = async (s, ...v) => (await env.DB.prepare(s).bind(...v).all()).results, one = async (s, ...v) => (await env.DB.prepare(s).bind(...v).first()), t = day(), d7 = t - 6;
  const s = await one(`SELECT (SELECT COALESCE(SUM(n),0) FROM invsent) sent, (SELECT COUNT(*) FROM invopen) opened, (SELECT COUNT(*) FROM flames WHERE inviter IS NOT NULL) lit, (SELECT COUNT(*) FROM flames WHERE fresh=1) fresh, (SELECT COUNT(*) FROM unlocks WHERE k='${GIFT}') horns,
    (SELECT COUNT(*) FROM flames WHERE wear='${GIFT}' AND status='active') worn, (SELECT COUNT(*) FROM flames WHERE y26=1) y26, (SELECT COUNT(*) FROM flames WHERE y26=1 AND status='active' AND streak>0) y26on, (SELECT COUNT(*) FROM flames WHERE y27=1) y27, (SELECT COUNT(*) FROM flames WHERE y27=1 AND NOT EXISTS(SELECT 1 FROM events e WHERE e.flame=flames.id AND e.kind='day' AND e.day<${Y27})) y27new,
    (SELECT COUNT(*) FROM users u WHERE blocked=0 AND NOT EXISTS(SELECT 1 FROM flames WHERE (a=u.id OR b=u.id) AND status='active')) alone`);
  const by = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [d7 + i, { day: d7 + i, sent: 0, opened: 0, lit: 0, fresh: 0 }])), put = (k, l) => l.forEach(x => { if (by[x.d]) by[x.d][k] = x.n; });
  put('sent', await all('SELECT day d, SUM(n) n FROM invsent WHERE day>=? GROUP BY day', d7)); put('opened', await all('SELECT CAST(ts/86400000 AS INTEGER) d, COUNT(*) n FROM invopen WHERE ts>=? GROUP BY 1', d7 * 864e5));
  put('lit', await all('SELECT CAST(created/86400000 AS INTEGER) d, COUNT(*) n FROM flames WHERE inviter IS NOT NULL AND created>=? GROUP BY 1', d7 * 864e5)); put('fresh', await all('SELECT CAST(created/86400000 AS INTEGER) d, COUNT(*) n FROM flames WHERE fresh=1 AND created>=? GROUP BY 1', d7 * 864e5));
  return { ...s, end: Y27 * 864e5, days: Object.values(by).reverse(),
    top: await all('SELECT u.id, u.first_name name, u.username, COUNT(*) lit, SUM(f.fresh) fresh, COALESCE((SELECT SUM(n) FROM invsent WHERE uid=u.id),0) sent FROM flames f JOIN users u ON u.id=f.inviter GROUP BY u.id ORDER BY fresh DESC, lit DESC LIMIT 20'),
    gifts: await all(`SELECT u.id, u.first_name name, u.username, x.ts FROM unlocks x JOIN users u ON u.id=x.uid WHERE x.k='${GIFT}' ORDER BY x.ts DESC LIMIT 20`),
    marks: await all('SELECT f.id, f.streak, f.best, f.status, f.created, a.id aid, a.first_name aname, a.username auser, b.id bid, b.first_name bname, b.username buser FROM flames f LEFT JOIN users a ON a.id=f.a LEFT JOIN users b ON b.id=f.b WHERE f.y26=1 ORDER BY f.created DESC LIMIT 8'),
    alones: await all("SELECT id, first_name name, username, created FROM users u WHERE blocked=0 AND NOT EXISTS(SELECT 1 FROM flames WHERE (a=u.id OR b=u.id) AND status='active') ORDER BY created DESC LIMIT 30") };
}
/* Самая длинная серия человека за всё время: по ней дают премиальный значок */
export const longest = async (env, uid) => (await env.DB.prepare('SELECT MAX(best) m FROM flames WHERE a=?1 OR b=?1').bind(uid).first())?.m || 0;
