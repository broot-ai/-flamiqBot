import { L as $t } from './lang.js';
/* Ролики про Серийчика за деньги: страница /tiktok/. Ссылку присылает автор, просмотры смотрит и решает владелец.
   Сами мы ничего не платим и просмотры не меряем: только храним, что решил человек */
import { say, tell, app, esc } from './tg.js';
import { meta } from './bot.js';
export const DAY = 10, STEP = 10000;
const BASE = { on: true, lo: 100, hi: 400, cap: 0 };
export async function rules(env) { let v; try { v = JSON.parse(await meta(env, 'clips')); } catch {} return { ...BASE, ...v }; }
const rub = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ') + ' ₽';
const HOST = /^(?:www\.|m\.|vm\.|vt\.)?tiktok\.com$/, own = u => u.protocol === 'https:' && HOST.test(u.hostname) && !u.port && !u.username;
const parse = s => { try { return new URL(s); } catch { return null; } };
const full = u => { const m = /^\/@([\w.]{1,30})\/(?:video|photo)\/(\d{15,21})\/?$/.exec(u.pathname); return m && { id: m[2], url: `https://www.tiktok.com/@${m[1]}/video/${m[2]}` }; };
/* Ссылка из кнопки «Поделиться» короткая. Идём по ней только внутри tiktok.com, чтобы узнать номер ролика */
export async function clipOf(text) {
  let s = String(text || '').trim().slice(0, 500).match(/(?:https?:\/\/)?[\w.]*tiktok\.com\/\S+/i)?.[0]; if (!s) return null; if (!/^https?:/i.test(s)) s = 'https://' + s;
  let u = parse(s.replace(/^http:/i, 'https:')); if (!u || !own(u)) return null; const f = full(u); if (f) return f;
  const code = (/^v[mt]\./.test(u.hostname) ? /^\/([A-Za-z0-9]{6,16})\/?$/ : /^\/t\/([A-Za-z0-9]{6,16})\/?$/).exec(u.pathname)?.[1]; if (!code) return null;
  const short = { id: 's:' + code, url: u.origin + u.pathname };
  for (let i = 0; i < 3; i++) {
    let to; try { to = (await fetch(u.href, { redirect: 'manual', signal: AbortSignal.timeout(4000) })).headers.get('location'); } catch { break; }
    try { u = new URL(to, u); } catch { break; } if (!to || !own(u)) break; const x = full(u); if (x) return x;
  }
  return short;
}
export async function mine(env, uid) { return { ...await rules(env), list: (await env.DB.prepare('SELECT id, url, st, views, sum, why, ts FROM clips WHERE uid=? ORDER BY ts DESC LIMIT 50').bind(uid).all()).results }; }
export async function add(env, me, text) {
  if (!(await rules(env)).on) return { error: $t('Сейчас новые ролики не принимаем.') };
  if ((await env.DB.prepare('SELECT COUNT(*) n FROM clips WHERE uid=? AND ts>?').bind(me.id, Date.now() - 864e5).first()).n >= DAY) return { error: $t`Можно прислать не больше ${DAY} роликов в день.` };
  const c = await clipOf(text); if (!c) return { error: $t('Нужна ссылка на ролик в TikTok. Нажмите в TikTok «Поделиться» и «Скопировать ссылку».') };
  const r = await env.DB.prepare('INSERT OR IGNORE INTO clips(id,uid,url,ts) VALUES(?,?,?,?)').bind(c.id, me.id, c.url, Date.now()).run();
  if (!r.meta.changes) return { error: $t('Этот ролик уже прислали.') };
  await tell(env, () => [$t`<b>Новый ролик из TikTok</b>\n\n${esc(me.first_name)}${me.username ? ' @' + esc(me.username) : ''}\n${esc(c.url)}`, [[app(env, $t('Проверить'), '?go=clips')]]]);
  return mine(env, me.id);
}
export async function admin(env) {
  const list = (await env.DB.prepare("SELECT c.id, c.uid, c.url, c.st, c.views, c.sum, c.why, c.ts, u.first_name name, u.username FROM clips c LEFT JOIN users u ON u.id=c.uid WHERE c.uid>0 ORDER BY CASE c.st WHEN 'new' THEN 0 WHEN 'ok' THEN 1 ELSE 2 END, c.ts DESC LIMIT 200").all()).results;
  const s = await env.DB.prepare("SELECT COUNT(*) n, COALESCE(SUM(CASE WHEN st='ok' THEN sum END),0) due, COALESCE(SUM(CASE WHEN st='paid' THEN sum END),0) paid FROM clips").first();
  return { ...await rules(env), ...s, list };
}
const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
/* Решает только владелец. Засчитать можно новый ролик, выплатить — засчитанный */
export async function decide(env, b) {
  if (b.op === 'rules') {
    if (!int(b.lo, 1e5) || !int(b.hi, 1e5) || !int(b.cap, 1e7) || !b.lo || b.hi < b.lo) return { error: $t('Проверьте суммы: первая должна быть не больше второй.') };
    await env.DB.prepare("INSERT INTO meta(k,v) VALUES('clips',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify({ on: b.on === true, lo: b.lo, hi: b.hi, cap: b.cap })).run(); return admin(env);
  }
  const id = String(b.id || '').slice(0, 40), c = await env.DB.prepare('SELECT * FROM clips WHERE id=? AND uid>0').bind(id).first(); if (!c) return { error: $t('Этого ролика уже нет.') };
  let q, msg; const go = [[app(env, $t('Мои ролики'), '?go=tiktok')]], set = (st, from, views, sum, why) => env.DB.prepare(`UPDATE clips SET st=?, views=?, sum=?, why=?, done=? WHERE id=? AND st IN (${from})`).bind(st, views, sum, why, Date.now(), id).run();
  if (b.op === 'ok') {
    const { cap } = await rules(env); if (!int(b.views, 1e10) || b.views < STEP) return { error: $t('Просмотров должно быть не меньше 10 000.') }; if (!int(b.sum, 1e7) || !b.sum) return { error: $t('Укажите сумму в рублях.') }; if (cap && b.sum > cap) return { error: $t`За один ролик платим не больше ${rub(cap)}.` };
    q = await set('ok', "'new'", b.views, b.sum, ''); msg = () => [$t`<b>Ролик засчитан</b> 🔥\n\nПросмотров засчитали: ${b.views}. К выплате ${rub(b.sum)}. Мы напишем вам в Telegram, чтобы договориться, куда перевести деньги.\n\n${esc(c.url)}`, go];
  } else if (b.op === 'no') {
    const why = String(b.why || '').trim().slice(0, 200); q = await set('no', "'new','ok'", c.views, 0, why); msg = () => [$t`<b>Ролик не засчитан</b>\n\n${why ? esc(why) : $t('Он не подошёл под условия.')}\n\n${esc(c.url)}`, go];
  } else if (b.op === 'paid') { q = await set('paid', "'ok'", c.views, c.sum, ''); msg = () => [$t`<b>Деньги отправлены</b>\n\n${rub(c.sum)} за ролик ${esc(c.url)}`, go]; }
  if (!q) return { error: 'op' }; if (!q.meta.changes) return { error: $t('По этому ролику уже решили.') };
  await say(env, c.uid, msg).catch(e => console.warn('clip', e.message)); return admin(env);
}
