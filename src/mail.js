import { L as $t, T as $T, speak, langOf, dates } from './lang.js';
import { art, ver } from './art.js';
/* Рассылка: картинка, текст и кнопки на выбор. Сначала письмо приходит самому владельцу, и всем уходит ровно оно */
import { tg, say, esc, rid, buttons, paint, emojis, days } from './tg.js';
import { KEYS, placeQuery } from '../public/places.js';
import { GIFS } from '../public/zov.js';
import { MEDIA } from './posts.js';
const PART = 40, LOCK = 12e4, REST = 20 * 36e5, BASE = 'blocked=0 AND notify=1 AND nomail=0';
const PLACES = Object.fromEntries(KEYS.map(k => [k, placeQuery(k)]));
/* Кому пишем. Кто получал письмо за последние 20 часов, в категорию не попадает: иначе человек из двух категорий получит два подряд */
const ANY = 'EXISTS(SELECT 1 FROM flames f WHERE f.a=users.id OR f.b=users.id)', LIT = "EXISTS(SELECT 1 FROM flames f WHERE (f.a=users.id OR f.b=users.id) AND f.status='active' AND f.streak>0)";
const SEG = { never: `NOT ${ANY}`, lost: `${ANY} AND NOT ${LIT}`, lit: LIT, noub: `${LIT} AND ub_on=0 AND NOT EXISTS(SELECT 1 FROM biz WHERE uid=users.id AND enabled=1)` };
/* «+» в конце: писать и тем, кому уже писали за последние 20 часов. Так решает владелец переключателем */
export function who(seg, now = Date.now()) {
  seg = String(seg || 'all'); const any = seg.endsWith('+'); if (any) seg = seg.slice(0, -1); if (seg === 'all') return BASE; const a = /^away:(\d{1,2})$/.exec(seg), w = a ? `COALESCE(seen,created)<${now - Math.max(1, +a[1]) * 864e5}` : Object.hasOwn(SEG, seg) ? SEG[seg] : null;
  return w && `${BASE}${any ? '' : ` AND mailed<${now - REST}`} AND ${w}`;
}
/* {имя}, {друг}, {серия}: у каждого свои */
const NAMES = /\{(имя|друг|серия)\}/, NAMES_ALL = /\{(имя|друг|серия)\}/g;
async function fill(env, uid, all) {
  const { tr, ...plain } = all, l = await langOf(env, uid), body = tr?.[l] ? { ...plain, ...tr[l] } : plain; return speak(l, () => names(env, uid, body));
}
async function names(env, uid, body) {
  const k = 'caption' in body ? 'caption' : 'text', s = body[k]; if (!s || !NAMES.test(s)) return body;
  const u = await env.DB.prepare('SELECT first_name FROM users WHERE id=?').bind(uid).first(), f = await env.DB.prepare("SELECT f.streak, f.best, p.first_name name FROM flames f JOIN users p ON p.id=CASE WHEN f.a=?1 THEN f.b ELSE f.a END WHERE f.a=?1 OR f.b=?1 ORDER BY f.status='active' DESC, f.streak DESC, f.best DESC LIMIT 1").bind(uid).first();
  const v = { имя: u?.first_name || $t('Друг'), друг: f?.name || $t('Друг'), серия: days(f?.streak || f?.best || 1) }, cut = x => [...x].slice(0, 32).join(''); return { ...body, [k]: s.replace(/\{(имя|друг|серия)\}/g, (_, n) => esc(cut(v[n]))) };
}
export const quit = (env, uid, off) => env.DB.prepare('UPDATE users SET nomail=? WHERE id=?').bind(off ? 1 : 0, uid).run();
const quitRow = () => ({ text: $t('Не присылать такое'), callback_data: 'nm:1' });
/* **жирный**, __курсив__, [текст](https://ссылка) */
export const markup = s => esc(s).replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]{1,500})\)/g, '<a href="$2">$1</a>').replace(/\*\*(\S(?:[\s\S]*?\S)?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(>])__(\S(?:[\s\S]*?\S)?)__(?=$|[\s.,!?:;)<])/g, '$1<i>$2</i>');
const bare = s => s.replace(/\[([^\]\n]{1,200})\]\(https?:\/\/[^\s)]{1,500}\)/g, '$1').replace(/\*\*|__/g, '');
export function link(s) {
  s = String(s || '').trim(); if (/^@\w{4,32}$/.test(s)) s = 'https://t.me/' + s.slice(1); else if (s && !/^[a-z][a-z\d+.-]*:/i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); return ['https:', 'http:', 'tg:'].includes(u.protocol) && (u.protocol === 'tg:' || u.hostname.includes('.')) && s.length <= 1000 ? s : null; } catch { return null; }
}
/* Проверяем письмо и собираем варианты: с премиум-эмодзи и запасной без них */
function build(env, map, { text, btns, pic }) {
  text = String(text || '').trim(); const n = bare(text).length, max = (pic ? 1024 : 4096) - (NAMES.test(text) ? 90 : 0);
  if (!text && !pic) return { error: $t('Добавьте текст или картинку.') };
  if (n > max) return { error: $t`Текст длиннее на ${n - max} знаков. ${pic ? $t('С картинкой') : $t('Без картинки')} можно до ${max}.` }; const open = text.match(/\{[^}\n]{0,20}\}/g)?.find(x => !NAMES.test(x)); if (open) return { error: $t`Не знаю подстановку ${open}. Есть {имя}, {друг} и {серия}.` };
  const rows = []; for (const b of (Array.isArray(btns) ? btns : []).slice(0, 6)) {
    const t = String(b?.t || '').trim().slice(0, 60); if (!t) return { error: $t('Напишите текст на каждой кнопке.') };
    if (b.to === 'url') { const u = link(b.url); if (!u) return { error: $t`Проверьте ссылку у кнопки «${t}».` }; rows.push([{ text: t, url: u, style: rows.length ? undefined : 'primary' }]); }
    else if (Object.hasOwn(PLACES, b.to)) rows.push([{ text: t, web_app: { url: env.PUBLIC_URL + '/' + PLACES[b.to] }, style: rows.length ? undefined : 'primary' }]); else return { error: $t('Выберите, куда ведёт кнопка.') };
  }
  rows.push([quitRow()]); const html = markup(text), v = m => ({ ...(pic ? { caption: paint(html, m || {}) } : { text: paint(html, m || {}), link_preview_options: { is_disabled: true } }), parse_mode: 'HTML', reply_markup: buttons(rows, m) });
  return { title: bare(text).slice(0, 80) || $t('Картинка'), tries: [...(Object.keys(map).length ? [map] : []), null].map(v) };
}
async function photo(env, uid, body, bytes) {
  const d = new FormData(); d.set('chat_id', String(uid)); for (const [k, v] of Object.entries(body)) d.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  d.set('photo', new Blob([bytes], { type: 'image/jpeg' }), 'p.jpg');
  return fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/sendPhoto`, { method: 'POST', body: d }).then(r => r.json()).catch(() => ({ ok: false, error_code: 0, description: 'network' }));
}
/* Готовая картинка или гифка с надписью на языке получателя */
const pictures = (env, l, x, gif) => gif ? { animation: `${env.PUBLIC_URL}/${art(x.gif === 'year' || x.gif === 'reel' ? 'gif/' + x.gif : 'prem/share', l)}.mp4` } : Object.hasOwn(MEDIA, 'msg/' + x.p) ? { photo: `${env.PUBLIC_URL}/${art('msg/' + x.p, l)}.jpg${ver('msg/' + x.p)}` } : {};
/* Проба: письмо приходит владельцу и запоминается ровно в том виде, в каком дошло */
export async function draft(env, uid, x) {
  /* Гифка только из своего набора, по названию */
  const gif = Object.hasOwn(GIFS, String(x.gif || '')) ? env.PUBLIC_URL + GIFS[x.gif] : null;
  let pic = null; if (x.pic && !gif) { try { pic = Uint8Array.from(atob(String(x.pic).replace(/^data:image\/jpeg;base64,/, '')), c => c.charCodeAt(0)); } catch {} if (!pic?.length || pic.length > 5e6 || pic[0] !== 0xff || pic[1] !== 0xd8) return { error: $t('Картинка не подошла. Выберите другую.') }; }
  const { map } = await emojis(env), m = speak('ru', () => build(env, map, { ...x, pic: pic || gif })); if (m.error) return m;
  /* Готовое сообщение из набора есть на четырёх языках, каждый получит на своём. Свой текст уходит как написан */
  const mine = String(x.text || '').trim(), tr = {}; for (const l of ['en', 'de', 'fr']) speak(l, () => { const t = dates($T(mine)); if (t !== mine && !/[а-яё]/i.test(t.replace(NAMES_ALL, ''))) tr[l] = build(env, map, { text: t, btns: (Array.isArray(x.btns) ? x.btns : []).map(b => ({ ...b, t: $T(b?.t) })), pic: pic || gif }).tries.map(v => ({ ...v, ...pictures(env, l, x, gif) })); });
  m.tries = m.tries.map((b, i) => ({ ...b, tr: Object.fromEntries(Object.entries(tr).filter(([, v]) => v).map(([l, v]) => [l, v[i]])) }));
  let r, body; for (body of m.tries) { const mine = await fill(env, uid, body); delete mine.photo; delete mine.animation; r = gif ? await tg(env, 'sendAnimation', { chat_id: uid, animation: gif, ...mine }) : pic ? await photo(env, uid, mine, pic) : await tg(env, 'sendMessage', { chat_id: uid, ...mine }); if (r.ok || r.error_code !== 400) break; }
  if (!r.ok) return { error: r.error_code === 403 ? $t('Сначала откройте чат с ботом и нажмите «Запустить».') : $t('Telegram не принял сообщение: ') + String(r.description || '').slice(0, 140) };
  if (pic) { const f = r.result.photo?.at(-1)?.file_id; if (!f) return { error: $t('Telegram не сохранил картинку. Попробуйте ещё раз.') }; body = { photo: f, ...body }; }
  if (gif) { const f = (r.result.animation || r.result.document)?.file_id; if (!f) return { error: $t('Telegram не сохранил гифку. Попробуйте ещё раз.') }; body = { animation: f, ...body }; }
  const id = rid(12); await env.DB.batch([env.DB.prepare("DELETE FROM mailings WHERE uid=? AND status='draft'").bind(uid), env.DB.prepare('INSERT INTO mailings(id,uid,method,body,title,created) VALUES(?,?,?,?,?,?)').bind(id, uid, gif ? 'sendAnimation' : pic ? 'sendPhoto' : 'sendMessage', JSON.stringify(body), m.title, Date.now())]);
  return { id };
}
export const mailState = async env => ({ people: (await env.DB.prepare(`SELECT COUNT(*) n FROM users WHERE ${BASE}`).first()).n, segs: await env.DB.prepare('SELECT ' + ['all', 'never', 'lost', 'lit', 'noub', 'away:2', 'away:3', 'away:7', 'away:14'].flatMap(k => k === 'all' ? k : [k, k + '+']).map(k => `COALESCE(SUM(${who(k)}),0) "${k}"`).join() + ', COALESCE(SUM(nomail),0) quit FROM users').first(), list: (await env.DB.prepare("SELECT id, title, seg, status, total, sent, failed, created FROM mailings WHERE status<>'draft' ORDER BY created DESC LIMIT 5").all()).results });
export async function start(env, uid, id, seg) {
  const w = who(seg); if (!w) return { error: $t('Выберите, кому отправить.') }; if (!await env.DB.prepare(`SELECT 1 FROM users WHERE ${w} LIMIT 1`).first()) return { error: $t('В этой категории сейчас некому писать.') };
  if (await env.DB.prepare("SELECT 1 FROM mailings WHERE status='sending'").first()) return { error: $t('Дождитесь конца прошлой рассылки.') };
  const r = await env.DB.prepare(`UPDATE mailings SET status='sending', created=?, seg=?, total=(SELECT COUNT(*) FROM users WHERE ${w}) WHERE id=? AND uid=? AND status='draft'`).bind(Date.now(), String(seg || 'all'), String(id || ''), uid).run();
  return r.meta.changes ? {} : { error: $t('Сначала отправьте письмо себе.') };
}
export const stop = (env, id) => env.DB.prepare("UPDATE mailings SET status='stopped', done=? WHERE id=? AND status='sending'").bind(Date.now(), String(id || '')).run();
/* Одна порция. Место в списке сдвигаем до отправки: при сбое кто-то может не получить письмо, но никто не получит его дважды */
export async function step(env) {
  const db = env.DB, now = Date.now(), m = await db.prepare("SELECT * FROM mailings WHERE status='sending' LIMIT 1").first(); if (!m) return;
  if (!(await db.prepare("UPDATE mailings SET lock=? WHERE id=? AND status='sending' AND lock<? AND cursor=?").bind(now + LOCK, m.id, now, m.cursor).run()).meta.changes) return;
  const l = (await db.prepare(`SELECT id FROM users WHERE ${who(m.seg, m.created) || '0'} AND id>? ORDER BY id LIMIT ${PART}`).bind(m.cursor).all()).results.map(x => x.id), body = JSON.parse(m.body), gone = [], ok = [];
  if (l.length) await db.prepare('UPDATE mailings SET cursor=? WHERE id=?').bind(l.at(-1), m.id).run();
  let sent = 0, failed = 0, cur = l.at(-1) ?? m.cursor, wait = 0;
  for (let i = 0; i < l.length; i++) {
    const r = await tg(env, m.method, { chat_id: l[i], ...await fill(env, l[i], body) });
    if (r.ok) { sent++; ok.push(l[i]); } else if (r.error_code === 429) { cur = i ? l[i - 1] : m.cursor; wait = Math.min(3600, r.parameters?.retry_after || 60) * 1000; break; } else { failed++; if (r.error_code === 403) gone.push(l[i]); }
    if (i < l.length - 1) await new Promise(f => setTimeout(f, 40));
  }
  const end = !wait && l.length < PART;
  await db.batch([db.prepare(`UPDATE mailings SET sent=sent+?, failed=failed+?, cursor=?, lock=?${end ? ", done=?, status=CASE status WHEN 'sending' THEN 'done' ELSE status END" : ''} WHERE id=?`).bind(sent, failed, cur, wait ? Date.now() + wait : 0, ...(end ? [Date.now()] : []), m.id),
    ...(ok.length ? [db.prepare(`UPDATE users SET mailed=? WHERE id IN (${ok.map(() => '?').join()})`).bind(now, ...ok)] : []), ...(gone.length ? [db.prepare(`UPDATE users SET blocked=1 WHERE id IN (${gone.map(() => '?').join()})`).bind(...gone)] : [])]);
  if (end) { const f = await db.prepare('SELECT status, sent, failed FROM mailings WHERE id=?').bind(m.id).first(); if (f.status === 'done') await say(env, m.uid, () => [$t`✅ <b>Рассылка закончена</b>\n\nДошло: ${f.sent}\nНе дошло: ${f.failed}`]); }
}
