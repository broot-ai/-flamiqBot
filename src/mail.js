/* Рассылка: картинка, текст и кнопки на выбор. Сначала письмо приходит самому владельцу, и всем уходит ровно оно */
import { tg, say, esc, rid, buttons, paint, emojis } from './tg.js';
const PART = 40, LOCK = 12e4, WHO = 'blocked=0 AND notify=1';
const PLACES = { app: '', gifts: '?tab=gifts', tree: '?tab=tree', awards: '?tab=awards' };
/* **жирный**, __курсив__, [текст](https://ссылка) */
export const markup = s => esc(s).replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]{1,500})\)/g, '<a href="$2">$1</a>').replace(/\*\*(\S(?:[\s\S]*?\S)?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(>])__(\S(?:[\s\S]*?\S)?)__(?=$|[\s.,!?:;)<])/g, '$1<i>$2</i>');
const bare = s => s.replace(/\[([^\]\n]{1,200})\]\(https?:\/\/[^\s)]{1,500}\)/g, '$1').replace(/\*\*|__/g, '');
export function link(s) {
  s = String(s || '').trim(); if (/^@\w{4,32}$/.test(s)) s = 'https://t.me/' + s.slice(1); else if (s && !/^[a-z][a-z\d+.-]*:/i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); return ['https:', 'http:', 'tg:'].includes(u.protocol) && (u.protocol === 'tg:' || u.hostname.includes('.')) && s.length <= 1000 ? s : null; } catch { return null; }
}
/* Проверяем письмо и собираем варианты: с премиум-эмодзи и запасной без них */
function build(env, map, { text, btns, pic }) {
  text = String(text || '').trim(); const n = bare(text).length, max = pic ? 1024 : 4096;
  if (!text && !pic) return { error: 'Добавьте текст или картинку.' };
  if (n > max) return { error: `Текст длиннее на ${n - max} знаков. ${pic ? 'С картинкой' : 'Без картинки'} можно до ${max}.` };
  const rows = []; for (const b of (Array.isArray(btns) ? btns : []).slice(0, 6)) {
    const t = String(b?.t || '').trim().slice(0, 60); if (!t) return { error: 'Напишите текст на каждой кнопке.' };
    if (b.to === 'url') { const u = link(b.url); if (!u) return { error: `Проверьте ссылку у кнопки «${t}».` }; rows.push([{ text: t, url: u, style: rows.length ? undefined : 'primary' }]); }
    else if (b.to in PLACES) rows.push([{ text: t, web_app: { url: env.PUBLIC_URL + '/' + PLACES[b.to] }, style: rows.length ? undefined : 'primary' }]); else return { error: 'Выберите, куда ведёт кнопка.' };
  }
  const html = markup(text), v = m => ({ ...(pic ? { caption: paint(html, m || {}) } : { text: paint(html, m || {}), link_preview_options: { is_disabled: true } }), parse_mode: 'HTML', ...(rows.length && { reply_markup: buttons(rows, m) }) });
  return { title: bare(text).slice(0, 80) || 'Картинка', tries: [...(Object.keys(map).length ? [map] : []), null].map(v) };
}
async function photo(env, uid, body, bytes) {
  const d = new FormData(); d.set('chat_id', String(uid)); for (const [k, v] of Object.entries(body)) d.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  d.set('photo', new Blob([bytes], { type: 'image/jpeg' }), 'p.jpg');
  return fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/sendPhoto`, { method: 'POST', body: d }).then(r => r.json()).catch(() => ({ ok: false, error_code: 0, description: 'network' }));
}
/* Проба: письмо приходит владельцу и запоминается ровно в том виде, в каком дошло */
export async function draft(env, uid, x) {
  let pic = null; if (x.pic) { try { pic = Uint8Array.from(atob(String(x.pic).replace(/^data:image\/jpeg;base64,/, '')), c => c.charCodeAt(0)); } catch {} if (!pic?.length || pic.length > 5e6 || pic[0] !== 0xff || pic[1] !== 0xd8) return { error: 'Картинка не подошла. Выберите другую.' }; }
  const m = build(env, (await emojis(env)).map, { ...x, pic }); if (m.error) return m;
  let r, body; for (body of m.tries) { r = pic ? await photo(env, uid, body, pic) : await tg(env, 'sendMessage', { chat_id: uid, ...body }); if (r.ok || r.error_code !== 400) break; }
  if (!r.ok) return { error: r.error_code === 403 ? 'Сначала откройте чат с ботом и нажмите «Запустить».' : 'Telegram не принял сообщение: ' + String(r.description || '').slice(0, 140) };
  if (pic) { const f = r.result.photo?.at(-1)?.file_id; if (!f) return { error: 'Telegram не сохранил картинку. Попробуйте ещё раз.' }; body = { photo: f, ...body }; }
  const id = rid(12); await env.DB.batch([env.DB.prepare("DELETE FROM mailings WHERE uid=? AND status='draft'").bind(uid), env.DB.prepare('INSERT INTO mailings(id,uid,method,body,title,created) VALUES(?,?,?,?,?,?)').bind(id, uid, pic ? 'sendPhoto' : 'sendMessage', JSON.stringify(body), m.title, Date.now())]);
  return { id };
}
export const mailState = async env => ({ people: (await env.DB.prepare(`SELECT COUNT(*) n FROM users WHERE ${WHO}`).first()).n, list: (await env.DB.prepare("SELECT id, title, status, total, sent, failed, created FROM mailings WHERE status<>'draft' ORDER BY created DESC LIMIT 5").all()).results });
export async function start(env, uid, id) {
  if (await env.DB.prepare("SELECT 1 FROM mailings WHERE status='sending'").first()) return { error: 'Дождитесь конца прошлой рассылки.' };
  const r = await env.DB.prepare(`UPDATE mailings SET status='sending', created=?, total=(SELECT COUNT(*) FROM users WHERE ${WHO}) WHERE id=? AND uid=? AND status='draft'`).bind(Date.now(), String(id || ''), uid).run();
  return r.meta.changes ? {} : { error: 'Сначала отправьте письмо себе.' };
}
export const stop = (env, id) => env.DB.prepare("UPDATE mailings SET status='stopped', done=? WHERE id=? AND status='sending'").bind(Date.now(), String(id || '')).run();
/* Одна порция. Место в списке сдвигаем до отправки: при сбое кто-то может не получить письмо, но никто не получит его дважды */
export async function step(env) {
  const db = env.DB, now = Date.now(), m = await db.prepare("SELECT * FROM mailings WHERE status='sending' LIMIT 1").first(); if (!m) return;
  if (!(await db.prepare("UPDATE mailings SET lock=? WHERE id=? AND status='sending' AND lock<? AND cursor=?").bind(now + LOCK, m.id, now, m.cursor).run()).meta.changes) return;
  const l = (await db.prepare(`SELECT id FROM users WHERE ${WHO} AND id>? ORDER BY id LIMIT ${PART}`).bind(m.cursor).all()).results.map(x => x.id), body = JSON.parse(m.body), gone = [];
  if (l.length) await db.prepare('UPDATE mailings SET cursor=? WHERE id=?').bind(l.at(-1), m.id).run();
  let sent = 0, failed = 0, cur = l.at(-1) ?? m.cursor, wait = 0;
  for (let i = 0; i < l.length; i++) {
    const r = await tg(env, m.method, { chat_id: l[i], ...body });
    if (r.ok) sent++; else if (r.error_code === 429) { cur = i ? l[i - 1] : m.cursor; wait = Math.min(3600, r.parameters?.retry_after || 60) * 1000; break; } else { failed++; if (r.error_code === 403) gone.push(l[i]); }
    if (i < l.length - 1) await new Promise(f => setTimeout(f, 40));
  }
  const end = !wait && l.length < PART;
  await db.batch([db.prepare(`UPDATE mailings SET sent=sent+?, failed=failed+?, cursor=?, lock=?${end ? ", done=?, status=CASE status WHEN 'sending' THEN 'done' ELSE status END" : ''} WHERE id=?`).bind(sent, failed, cur, wait ? Date.now() + wait : 0, ...(end ? [Date.now()] : []), m.id),
    ...(gone.length ? [db.prepare(`UPDATE users SET blocked=1 WHERE id IN (${gone.map(() => '?').join()})`).bind(...gone)] : [])]);
  if (end) { const f = await db.prepare('SELECT status, sent, failed FROM mailings WHERE id=?').bind(m.id).first(); if (f.status === 'done') await say(env, m.uid, `✅ <b>Рассылка закончена</b>\n\nДошло: ${f.sent}\nНе дошло: ${f.failed}`); }
}
