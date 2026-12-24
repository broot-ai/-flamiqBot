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
export async function say(env, uid, text, rows) {
  const j = await tg(env, 'sendMessage', { chat_id: uid, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(rows && { reply_markup: { inline_keyboard: rows } }) });
  if (j.error_code === 403) await env.DB.prepare('UPDATE users SET blocked=1 WHERE id=?').bind(uid).run();
  return j;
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
