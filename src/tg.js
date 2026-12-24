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
export const days = n => { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'день' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'дня' : 'дней'); };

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
/* На кнопке премиум-эмодзи стоит отдельным значком слева */
export const buttons = (rows, map) => rows && ({ inline_keyboard: rows.map(r => r.map(b => { const k = Object.keys(SLOTS).find(x => map[x] && b.text.startsWith(SLOTS[x][0] + ' ')); return k ? { ...b, text: b.text.slice(SLOTS[k][0].length + 1), icon_custom_emoji_id: map[k] } : b; })) });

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
const missing = j => j.error_code === 404 || /method not found|unknown method/i.test(j.description || '');
async function chain(env, tries) {
  let j; for (const [method, body] of tries) {
    if (off[method] > Date.now()) continue;
    j = await tg(env, method, body); if (j.ok) return { ...j, via: method };
    /* Почему карточка не ушла: видно в базе, без текста и получателя */
    if (method === 'sendWidget') await env.DB.prepare("INSERT INTO meta(k,v) VALUES('widgeterr',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(`${new Date().toISOString()} ${j.error_code} ${j.description}`).run();
    if (missing(j)) off[method] = Date.now() + 36e5;
    /* Пробуем проще, только если Telegram не принял оформление. Связь, лимиты и блокировка от этого не лечатся */
    else if (j.error_code !== 400 || /chat not found|deactivated|not modified/i.test(j.description || '')) break;
  }
  return j;
}
const plain = (text, rows, map) => ({ text: paint(text, map), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(rows && { reply_markup: buttons(rows, map) }) });
/* Живая карточка → Rich Message → обычный текст. card описан в bubble.js */
export async function say(env, uid, text, rows, card) {
  const { map } = await emojis(env), some = Object.keys(map).length, kb = m => rows && { reply_markup: buttons(rows, m) }, tries = [];
  if (card) { const { bubble } = await import('./bubble.js'); tries.push(['sendWidget', { chat_id: uid, html: bubble(card), caption: paint(text, map), parse_mode: 'HTML', ...kb(map) }]); }
  tries.push(['sendRichMessage', { chat_id: uid, rich_message: { html: paint(rich(text), map) }, ...kb(map) }]);
  if (some) tries.push(['sendRichMessage', { chat_id: uid, rich_message: { html: rich(text) }, ...kb({}) }], ['sendMessage', { chat_id: uid, ...plain(text, rows, map) }]);
  tries.push(['sendMessage', { chat_id: uid, ...plain(text, rows, {}) }]);
  const j = await chain(env, tries);
  if (j.error_code === 403) await env.DB.prepare('UPDATE users SET blocked=1 WHERE id=?').bind(uid).run();
  return j;
}
/* Меняем сообщение на месте. Карточку так не изменить: шлём новое и убираем старое */
export async function edit(env, msg, text, rows = [], card) {
  if (!msg) return;
  const { map } = await emojis(env), at = { chat_id: msg.chat.id, message_id: msg.message_id };
  if (!card) {
    const j = await chain(env, [['editMessageText', { ...at, rich_message: { html: paint(rich(text), map) }, reply_markup: buttons(rows, map) }], ['editMessageText', { ...at, ...plain(text, rows, {}) }]]);
    if (j?.ok || /not modified/i.test(j?.description || '')) return j;
  }
  const j = await say(env, msg.chat.id, text, rows, card); if (j.ok) await tg(env, 'deleteMessage', at); return j;
}
/* Одно и то же уведомление уходит один раз */
export async function once(env, uid, key) {
  return (await env.DB.prepare('INSERT OR IGNORE INTO sent(uid,k,ts) VALUES(?,?,?)').bind(uid, key, Date.now()).run()).meta.changes === 1;
}
export const app = (env, text, path = '') => ({ text, web_app: { url: env.PUBLIC_URL + '/' + path } });

export async function checkInit(env, raw) {
  if (!raw || raw.length > 8192 || !env.BOT_TOKEN) return null;
  const p = new URLSearchParams(raw), hash = p.get('hash'); p.delete('hash');
  const str = [...p].map(([k, v]) => k + '=' + v).sort().join('\n');
  const good = hex(await hmac(await hmac('WebAppData', env.BOT_TOKEN), str));
  if (!same(good, hash)) return null;
  if (Math.abs(Date.now() / 1000 - Number(p.get('auth_date'))) > 86400) return null;
  try { const u = JSON.parse(p.get('user')); return Number.isSafeInteger(u?.id) ? u : null; } catch { return null; }
}
