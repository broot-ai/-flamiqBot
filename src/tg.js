import { L as $t, form, lang, speakTo } from './lang.js';
const enc = new TextEncoder();
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(msg));
}
export const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export function same(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
/* Секрет вебхука выводится из токена: отдельно его хранить не нужно */
export const hookSecret = async env => hex(await hmac(env.BOT_TOKEN, 'flamiq-webhook-v1'));
export const rid = (n = 16) => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < n) for (const x of crypto.getRandomValues(new Uint8Array(n * 2))) if (x < 224 && s.length < n) s += abc[x % 56];
  return s;
};
export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const days = n => n + ' ' + form(n, $t('день'), $t('дня'), $t('дней'));

export async function tg(env, method, body = {}) {
  for (let i = 0; ; i++) {
    let r; try { r = await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { console.warn('telegram', method, 'нет связи'); return { ok: false, error_code: 0, description: 'network' }; }
    const j = await r.json().catch(() => ({ ok: false, error_code: r.status, description: 'bad response' }));
    const wait = j.parameters?.retry_after;
    if (j.ok || i > 0 || !wait || wait > 5) {
      if (!j.ok) console.warn('telegram', method, j.error_code, j.description);
      return j;
    }
    await new Promise(f => setTimeout(f, wait * 1000));
  }
}
/* ---- эмодзи в сообщениях: владелец меняет любой на свой премиум-эмодзи, иначе берём фирменный из набора ---- */
export const SLOTS = { fire: ['🔥', 'Огонёк', 'orange'], ice: ['🧊', 'Лёд', 'ice'], snow: ['❄️', 'Заморозка'], time: ['⏳', 'Время выходит', 'ash'], cup: ['🏆', 'Награда', 'gold'], hello: ['👋', 'Привет'], ok: ['✅', 'Готово'] };
export const COLORS = { orange: ['Огонь', '🔥'], gold: ['Золото', '🔥'], white: ['Жемчуг', '🔥'], blue: ['Синий', '🔥'], green: ['Изумруд', '🔥'], violet: ['Аметист', '🔥'], ash: ['Пепел', '🔥'], ice: ['Во льду', '🧊'] };
/* Серийчики: их добавляет в набор kids.js, порядок — порядок в наборе */
export const KIDS = { kid: ['Серийчик', '🔥'], kidlove: ['Влюблён', '🥰'], kidsad: ['Грустит', '😢'], kidsleep: ['Спит', '😴'], kidgold: ['Золотой', '💛'], kidred: ['Алый', '❤️'], kidpink: ['Розовый', '🩷'], kidviolet: ['Лиловый', '💜'], kidblue: ['Синий', '💙'], kidmint: ['Мятный', '🩵'], kidgreen: ['Зелёный', '💚'], kidburg: ['Бургунди', '🍒'], kidhood: ['В худи', '🔥'], pink: ['Розовый огонёк', '🩷'] };
const cache = new WeakMap();
export async function emojis(env) {
  const c = cache.get(env.DB); if (c && Date.now() - c.at >= 0 && Date.now() - c.at < 30000) return c;
  const rows = (await env.DB.prepare("SELECT k, v FROM meta WHERE k IN ('emo','pack')").all()).results, get = k => JSON.parse(rows.find(r => r.k === k)?.v || '{}'), own = get('emo'), pack = get('pack'), map = {};
  for (const [k, [, , def]] of Object.entries(SLOTS)) { const id = own[k] ?? pack.ids?.[def]; if (id) map[k] = id; }
  const r = { at: Date.now(), own, pack, map }; cache.set(env.DB, r); return r;
}
export const dropEmojis = env => cache.delete(env.DB);
const GL = new RegExp(Object.values(SLOTS).map(s => s[0]).join('|'), 'g'), slotOf = g => Object.keys(SLOTS).find(k => SLOTS[k][0] === g);
export const paint = (html, map) => html.replace(GL, g => map[slotOf(g)] ? `<tg-emoji emoji-id="${map[slotOf(g)]}">${g}</tg-emoji>` : g);
/* Кнопки под сообщением: премиум-эмодзи стоит значком слева. Без map убираем и цвет: это запасной вид */
export const buttons = (rows, map) => rows && ({ inline_keyboard: rows.map(r => r.map(({ style, ...b }) => {
  if (!map) return b; const o = style && style !== 'link' ? { ...b, style } : b, k = Object.keys(SLOTS).find(x => map[x] && b.text.startsWith(SLOTS[x][0] + ' '));
  return k ? { ...o, text: b.text.slice(SLOTS[k][0].length + 1), icon_custom_emoji_id: map[k] } : o; })) });
/* Те же кнопки внутри Rich Message */
const inner = rows => rows.map(r => `<tg-button-row>${r.map(b => { const [t, a, v] = b.callback_data ? ['callback_data', 'data', b.callback_data] : b.web_app ? ['web_app', 'url', b.web_app.url] : b.copy_text ? ['copy_text', 'text', b.copy_text.text] : ['url', 'url', b.url]; return `<tg-button type="${t}" ${a}="${esc(v)}"${b.style ? ` style="${b.style}"` : ''}>${esc(b.text)}</tg-button>`; }).join('')}</tg-button-row>`).join('');
/* Rich Message → обычный текст: таблица становится строками «имя: значение», разделы раскрываются */
export function basic(html) {
  return html.replace(/<tg-button.*?<\/tg-button>/g, '').replace(/<tr><th.*?<\/tr>/g, '').replace(/<h3>(.*?)<\/h3>/g, '<b>$1</b>\n\n').replace(/<(?:caption|summary)>(.*?)<\/(?:caption|summary)>/g, '<b>$1</b>\n')
    .replace(/<tr>(.*?)<\/tr>/g, (_, r) => { const c = [...r.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(x => x[1]).filter(Boolean); return `${c[0]}${c.length > 1 ? (c[0].startsWith('<code') ? ' ' : ': ') + c.slice(1).join(', ') : ''}\n`; })
    .replace(/<ol>(.*?)<\/ol>/g, (_, l) => [...l.matchAll(/<li>(.*?)<\/li>/g)].map((x, i) => `${i + 1}. ${x[1]}\n`).join('') + '\n').replace(/<footer>(.*?)<\/footer>/g, '<i>$1</i>').replace(/<\/(p|table|details|blockquote)>/g, '\n\n').replace(/<\/?(p|table|details|tr|td|blockquote)\b[^>]*>/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

/* Обычная разметка → Rich Message: заголовок, абзацы, список шагов и таблица «имя: значение» */
export function rich(text) {
  return text.split('\n\n').map((block, i) => {
    const l = block.split('\n').filter(Boolean);
    if (!i && /^(\S+ )?<b>.*<\/b>( \S+)?$/.test(l[0])) return `<h3>${l[0].replace(/<\/?b>/g, '')}</h3>` + (l.length > 1 ? rich('\n\n' + l.slice(1).join('\n')) : '');
    if (l.length && l.every(x => /^\d+\. /.test(x))) return `<ol>${l.map(x => `<li>${x.replace(/^\d+\. /, '')}</li>`).join('')}</ol>`;
    const pair = l.map(x => /^(<code>.*?<\/code>) (.+)$/.exec(x) || /^(.{1,64}): (\+?\d.{0,24}|включён|выключен.*)$/.exec(x));
    if (l.length > 1 && pair.every(Boolean)) return `<table bordered striped>${pair.map(p => `<tr><td>${p[1]}</td><td>${p[1].startsWith('<code') ? p[2] : `<b>${p[2]}</b>`}</td></tr>`).join('')}</table>`;
    return l.map(x => `<p>${x}</p>`).join('');
  }).join('');
}

/* Чего этот сервер Telegram не умеет, час не пробуем */
const off = {}; export const resetOff = () => { for (const k in off) delete off[k]; };
/* С 13.11.2026 Telegram не даёт обычным ботам слать карточки (WIDGET_NOT_ALLOWED). Когда вернёт, они пойдут сами */
const missing = j => j.error_code === 404 || /WIDGET_NOT_ALLOWED|method not found|unknown method/i.test(j.description || '');
async function chain(env, tries) {
  let j; for (const [method, body] of tries) {
    if (off[method] > Date.now()) continue;
    j = await tg(env, method, body); if (j.ok) return { ...j, via: method };
    if (missing(j)) off[method] = Date.now() + 36e5;
    /* Пробуем проще, только если Telegram не принял оформление. Связь, лимиты и блокировка от этого не лечатся */
    else if (j.error_code !== 400 || /chat not found|deactivated|not modified/i.test(j.description || '')) break;
  }
  return j;
}
/* Все виды одного сообщения, от самого красивого к простому. m — из msgs.js или обычный текст с rows */
async function forms(env, m, rows) {
  const { map } = await emojis(env), o = typeof m === 'object';
  const text = o ? basic(m.c.filter(x => typeof x === 'string').join('')) : m; if (o) rows = [...(m.alt || []), ...m.c.filter(Array.isArray).flat()];
  const kb = x => ({ reply_markup: buttons(rows || [], x) }), html = o ? m.c.map(x => typeof x === 'string' ? x : inner(x)).join('') : rich(text), pic = o && m.img ? `<img src="${env.PUBLIC_URL}/${m.img.includes('.') ? m.img : `b/${m.img}${lang() === 'ru' ? '' : '-' + lang()}.png`}"/>` : '';
  const full = o ? {} : kb(map), r = x => ({ rich_message: { html: x } });
  return { map, kb, text, rich: [...(pic ? [{ ...r(pic + paint(html, map)), ...full }] : []), { ...r(paint(html, map)), ...full }, { ...r(o ? rich(text) : html), ...kb() }],
    plain: [...(Object.keys(map).length ? [map] : []), null].map(x => ({ text: paint(text, x || {}), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...kb(x) })) };
}
/* Живая карточка (bubble.js) → Rich Message → обычный текст */
/* Служебные уведомления: владелец и администраторы получают одно и то же. skip — кому не пишем (про него самого).
   Один не получил — остальным всё равно уходит */
export const crew = env => [...new Set([env.ADMIN_ID, ...String(env.ADMINS || '').split(',')].map(Number).filter(Boolean))];
export async function tell(env, m, rows, skip) {
  for (const id of crew(env)) if (id !== skip) try { const u = await env.DB.prepare('SELECT blocked FROM users WHERE id=?').bind(id).first(); if (u && !u.blocked) await say(env, id, m, rows); } catch (e) { console.warn('tell', e.message); }
}
export async function say(env, uid, m, rows) {
  if (typeof m === 'function') return speakTo(env, uid, async () => { [m, rows] = await m(); return say(env, uid, m, rows); });
  const f = await forms(env, m, rows), tries = [];
  if (m.card) { const { bubble } = await import('./bubble.js'); tries.push(['sendWidget', { html: bubble(m.card), caption: paint(f.text, f.map), parse_mode: 'HTML', ...f.kb(f.map) }]); }
  tries.push(...f.rich.map(x => ['sendRichMessage', x]), ...f.plain.map(x => ['sendMessage', x]));
  const j = await chain(env, tries.map(([k, x]) => [k, { chat_id: uid, ...x }]));
  /* Человек закрыл ссылку на профиль: Telegram не берёт всё сообщение, шлём без этой кнопки */
  if (!j?.ok && rows?.flat().some(b => b.url?.startsWith('tg://user')) && /PRIVACY|BUTTON_USER/i.test(j?.description || '')) return say(env, uid, m, rows.map(r => r.filter(b => !b.url?.startsWith('tg://user'))).filter(r => r.length));
  if (j.error_code === 403) await env.DB.prepare('UPDATE users SET blocked=1 WHERE id=?').bind(uid).run();
  return j;
}
/* Сообщение с огнём на весь экран: эффект Telegram, работает в личном чате. Не принял эффект — шлём без него */
const FIRE = '5104841245755180586';
export async function sayFire(env, uid, text, rows) { const { plain } = await forms(env, text, rows); for (const x of plain) { const r = await tg(env, 'sendMessage', { chat_id: uid, ...x, message_effect_id: FIRE }); if (r.ok) return r; if (r.error_code !== 400) break; } return say(env, uid, text, rows); }
/* Меняем сообщение на месте. Не вышло (например, это была карточка) — шлём новое и убираем старое */
export async function edit(env, msg, m, rows) {
  if (!msg) return;
  const f = await forms(env, m, rows), at = { chat_id: msg.chat.id, message_id: msg.message_id };
  const j = await chain(env, [...f.rich.map(x => ({ reply_markup: { inline_keyboard: [] }, ...x })), ...f.plain].map(x => ['editMessageText', { ...at, ...x }]));
  if (j?.ok || /not modified/i.test(j?.description || '')) return j;
  const n = await say(env, msg.chat.id, m, rows); if (n.ok) await tg(env, 'deleteMessage', at); return n;
}
/* Одно и то же уведомление уходит один раз */
export async function once(env, uid, key) {
  return (await env.DB.prepare('INSERT OR IGNORE INTO sent(uid,k,ts) VALUES(?,?,?)').bind(uid, key, Date.now()).run()).meta.changes === 1;
}
export const app = (env, text, path = '') => ({ text, web_app: { url: env.PUBLIC_URL + '/' + path } });

/* Не больше стольких запросов в минуту с одного аккаунта. Счётчик живёт в памяти: это защита от заваливания, а не точный учёт */
const RATE = 240, hits = new Map();
export function tooMany(uid, now = Date.now()) {
  const m = Math.floor(now / 6e4), h = hits.get(uid); if (h?.m === m) return ++h.n > RATE;
  if (hits.size > 5000) hits.clear(); hits.set(uid, { m, n: 1 }); return false;
}
/* Читает тело запроса не дальше разрешённого размера. null — слишком большое */
export async function take(req, max) {
  if (Number(req.headers.get('content-length')) > max) return null; if (!req.body) return new Uint8Array();
  const r = req.body.getReader(), l = []; let n = 0;
  for (;;) { const { value, done } = await r.read(); if (done) break; n += value.length; if (n > max) { await r.cancel().catch(() => {}); return null; } l.push(value); }
  const d = new Uint8Array(n); let i = 0; for (const x of l) { d.set(x, i); i += x.length; } return d;
}
export async function checkInit(env, raw) {
  if (!raw || raw.length > 8192 || !env.BOT_TOKEN) return null;
  const p = new URLSearchParams(raw), hash = p.get('hash'), keys = [...p.keys()];
  /* Повтор поля или перенос строки внутри значения дали бы собрать другую строку с той же подписью */
  if (new Set(keys).size !== keys.length || [...p].some(x => /[\n\r]/.test(x[0] + x[1]))) return null; p.delete('hash');
  const str = [...p].map(([k, v]) => k + '=' + v).sort().join('\n');
  const good = hex(await hmac(await hmac('WebAppData', env.BOT_TOKEN), str));
  if (!same(good, hash)) return null;
  const age = Date.now() / 1000 - Number(p.get('auth_date') || NaN); if (!(age < 86400 && age > -300)) return null;
  try { const u = JSON.parse(p.get('user')); return Number.isSafeInteger(u?.id) ? { ...u, start: p.get('start_param') } : null; } catch { return null; }
}
