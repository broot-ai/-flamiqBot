/* «Итоги года» для админки: кто открыл, посчитал и поделился. Сами итоги (с кем и сколько человек писал) сюда не попадают */
import { say, app, esc } from './tg.js'; import { getUser } from './engine.js';
const COL = ['opened', 'done', 'story', 'sent', 'saved'], PER = 30;
const get = async (env, k) => (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v;
export const noteOn = async env => await get(env, 'ynote') !== '0';
export const setNote = (env, on) => env.DB.prepare("INSERT INTO meta(k,v) VALUES('ynote',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(on ? '1' : '0').run();
/* Первая отметка каждого вида остаётся навсегда. true — это случилось впервые */
export async function hit(env, uid, y, what, ts = Date.now()) {
  if (!COL.includes(what) || !y) return false;
  const old = await env.DB.prepare(`SELECT ${what} v FROM yearuse WHERE uid=? AND y=?`).bind(uid, y).first(); if (old?.v && what !== 'story') return false;
  await env.DB.prepare(`INSERT INTO yearuse(uid,y,${what},last,stories) VALUES(?1,?2,?3,?3,?4) ON CONFLICT(uid,y) DO UPDATE SET ${what}=COALESCE(${what},?3), stories=stories+?4, last=MAX(last,?3)`).bind(uid, y, ts, what === 'story' ? 1 : 0).run();
  return !old?.v;
}
/* Итоги готовы. Владельцу пишем один раз про каждого */
export async function done(env, uid, y) {
  if (!await hit(env, uid, y, 'done')) return; const own = Number(env.ADMIN_ID); if (!own || own === uid || !await noteOn(env)) return; const [o, me] = await Promise.all([getUser(env, own), getUser(env, uid)]); if (!o || o.blocked || !me) return;
  const n = (await env.DB.prepare('SELECT COUNT(done) n FROM yearuse WHERE y=?').bind(y).first()).n;
  await say(env, own, `<b>Новые итоги года</b> ✨\n\n<a href="tg://user?id=${uid}">${esc(me.first_name || 'Без имени')}</a>${me.username ? ` (@${esc(me.username)})` : ''} посчитал(а) свои итоги ${y}.\n\nВсего людей: ${n}`,
    [[...(me.username ? [{ text: 'Профиль в Telegram', url: `https://t.me/${me.username}` }] : []), app(env, 'Все итоги', '?admin=year')]]);
}
/* Кто посчитал итоги до появления раздела: один раз спрашиваем у подключённых аккаунтов, есть ли готовые. Содержимое не берём */
export async function back(env, y, ask) {
  if (await get(env, 'yearback')) return; await env.DB.prepare("INSERT INTO meta(k,v) VALUES('yearback','1') ON CONFLICT(k) DO NOTHING").run();
  for (const { id } of (await env.DB.prepare('SELECT id FROM users WHERE ub_on=1 LIMIT 200').all()).results) try { const r = (await ask(id)).year; if (r?.state === 'done') await hit(env, id, y, 'done', Number(r.data?.ts) || Date.now()); } catch (e) { console.warn('yearback', e.message); }
}
export async function board(env, y, q) {
  const page = Math.max(0, Math.min(1000, Number(q.get('page')) || 0)), f = { done: 'y.done IS NOT NULL', story: 'y.story IS NOT NULL', opened: 'y.done IS NULL' }[q.get('f')] || '1=1';
  const n = await env.DB.prepare('SELECT COUNT(*) opened, COUNT(done) done, COUNT(story) story, COALESCE(SUM(sent IS NOT NULL OR saved IS NOT NULL),0) kept, COALESCE(SUM(stories),0) stories FROM yearuse WHERE y=?').bind(y).first();
  const rows = (await env.DB.prepare(`SELECT y.*, u.first_name name, u.username, u.ub_on FROM yearuse y JOIN users u ON u.id=y.uid WHERE y.y=? AND ${f} ORDER BY y.last DESC, y.uid LIMIT ${PER + 1} OFFSET ${page * PER}`).bind(y).all()).results;
  return { y, n, rows: rows.slice(0, PER).map(({ uid, y: _, last, ...r }) => ({ id: uid, ...r })), more: rows.length > PER, on: await noteOn(env) };
}
