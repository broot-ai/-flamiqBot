import { L as $t, T as $T } from './lang.js';
import { say, app } from './tg.js';
import * as E from './engine.js';
import * as M from './msgs.js';
/* Очки. Каждое начисление — строка с уникальным ключом, поэтому дважды за одно и то же не даём.
   Очки не тратятся: набрали порог, и лёд с награды сходит. Второй путь к той же награде — серия без пропусков. */
export const COST = { 3: 20, 7: 60, 14: 150, 30: 350, 50: 700, 100: 1400, 200: 2800, 365: 5000 };
export const DAY = 5;
/* kind — что считаем, need — сколько за день, p — очки, both — нужны оба в одном чате */
export const TASKS = {
  circle: { t: $t('5 кружочков'), d: $t('Отправьте друзьям с огоньком'), kind: 'circle', need: 5, p: 3 },
  duet: { t: $t('Кружок на кружок'), d: $t('Отправьте друг другу хотя бы по одному'), kind: 'circle', need: 2, p: 3, both: true },
  voice: { t: $t('3 голосовых'), d: $t('Расскажите, как прошёл день'), kind: 'voice', need: 3, p: 2 },
  photo: { t: $t('3 фото'), d: $t('Покажите, что вокруг'), kind: 'photo', need: 3, p: 2 },
  song: { t: $t('Песня для друга'), d: $t('Отправьте трек'), kind: 'song', need: 1, p: 1 },
  early: { t: $t('Доброе утро'), d: $t('Напишите другу с 5 до 10 утра'), kind: 'early', need: 1, p: 1 },
  talk: { t: $t('50 сообщений за день'), d: $t('Вдвоём в одном чате'), kind: 'msg', need: 50, p: 3, both: true }
};
/* Пересланное не считается: задание — отправить своё */
export const kindOf = m => m.forward_origin ? null : m.video_note ? 'circle' : m.voice ? 'voice' : m.photo ? 'photo' : m.audio ? 'song' : null;

export async function give(env, uid, k, n) {
  const r = await env.DB.prepare('INSERT OR IGNORE INTO points(uid,k,n,ts) VALUES(?,?,?,?)').bind(uid, k, n, Date.now()).run();
  if (!r.meta.changes) return false;
  const sum = await total(env, uid);
  for (const [a, cost] of Object.entries(COST)) if (sum >= cost) {
    const w = await env.DB.prepare("INSERT OR IGNORE INTO awards(uid,n,flame,ts) VALUES(?,?,'',?)").bind(uid, Number(a), Date.now()).run();
    if (w.meta.changes) { const me = await E.getUser(env, uid); if (me && !me.blocked) await say(env, uid, () => [M.melted((...x) => app(env, ...x), Number(a), sum)]); }
  }
  return true;
}
export const total = async (env, uid) => (await env.DB.prepare('SELECT COALESCE(SUM(n),0) n FROM points WHERE uid=?').bind(uid).first()).n;

/* Несколько наблюдателей видят одно и то же сообщение, поэтому берём максимум, а по разным чатам складываем */
const SEEN = 'SELECT flame, kind, MAX(n) n FROM acts WHERE uid=? AND day=? GROUP BY flame, kind';
const seen = async (env, uid, day) => (await env.DB.prepare(SEEN).bind(uid, day).all()).results;
/* День для заданий — по поясу огонька: так у двоих в одном чате он общий */
export async function act(env, f, uid, kinds, ts, obs) {
  const now = E.local(Date.now(), f.tz).day, t = E.local(ts, f.tz), peer = E.other(f, uid);
  if (t.day !== now) return;
  const add = { ...kinds }; if (t.min >= 300 && t.min < 600) add.early = 1;
  const l = Object.entries(add).filter(([, n]) => n > 0); if (!l.length) return;
  await env.DB.batch(l.map(([k, n]) => env.DB.prepare('INSERT INTO acts(uid,day,kind,flame,obs,n) VALUES(?1,?2,?3,?4,?5,?6) ON CONFLICT(uid,day,kind,flame,obs) DO UPDATE SET n=n+?6').bind(uid, now, k, f.id, obs, n)));
  const mine = await seen(env, uid, now), his = add.circle || add.msg ? await seen(env, peer, now) : [];
  const n = (l, k, fl) => l.filter(x => x.kind === k && (!fl || x.flame === fl)).reduce((a, x) => a + x.n, 0);
  for (const [id, q] of Object.entries(TASKS)) {
    if (!add[q.kind]) continue; const k = `t:${id}:${now}`;
    if (!q.both) { if (n(mine, q.kind) >= q.need) await give(env, uid, k, q.p); continue; }
    const a = n(mine, q.kind, f.id), b = n(his, q.kind, f.id);
    if (a && b && (id === 'duet' || a + b >= q.need)) for (const u of [uid, peer]) await give(env, u, k, q.p);
  }
}
/* Для приложения и бота: сколько очков и что сделано сегодня */
export async function board(env, me) {
  const fl = (await env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(me.id).all()).results;
  const day = E.local(Date.now(), fl[0]?.tz || me.tz).day, mine = await seen(env, me.id, day);
  const got = new Set((await env.DB.prepare('SELECT k FROM points WHERE uid=? AND k LIKE ?').bind(me.id, 't:%:' + day).all()).results.map(x => x.k));
  const peers = new Map(); for (const f of fl) peers.set(f.id, mine.some(x => x.flame === f.id) || fl.length <= 5 ? await seen(env, E.other(f, me.id), day) : []);
  const c = (l, k, f) => l.filter(x => x.kind === k && x.flame === f).reduce((a, x) => a + x.n, 0);
  const tasks = Object.entries(TASKS).map(([id, q]) => {
    let have = q.both ? Math.max(0, ...fl.map(f => { const a = c(mine, q.kind, f.id), b = c(peers.get(f.id), q.kind, f.id); return id === 'duet' ? Math.min(a, 1) + Math.min(b, 1) : a + b; })) : mine.filter(x => x.kind === q.kind).reduce((a, x) => a + x.n, 0);
    const done = got.has(`t:${id}:${day}`); return { id, t: $T(q.t), d: $T(q.d), need: q.need, p: q.p, have: done ? q.need : Math.min(have, q.need), done };
  });
  return { total: await total(env, me.id), day: DAY, cost: COST, tasks };
}
