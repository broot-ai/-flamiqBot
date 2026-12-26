import { esc, say } from './tg.js';
import { meta } from './bot.js';
import { NEWS } from './newslist.js';
/* Журнал обновлений: каждое изменение сервера уходит оформленным сообщением в канал «SERVER LOGS» (env.LOGS).
   Записи лежат в newslist.js, их добавляет scripts/news.mjs. Тест не пропустит изменённый код без новой записи */
const KIND = { new: '✨ Новое', fix: '🔧 Исправлено', up: '⚡ Улучшено', sec: '🛡 Безопасность' };
export function card(n, x, now = Date.now()) {
  const at = new Date(now).toLocaleString('ru', { timeZone: 'Asia/Yekaterinburg', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), l = Object.keys(KIND).filter(k => x[k]?.length);
  return { c: [`<h3>${esc(x.t)}</h3>`, x.d ? `<p>${esc(x.d)}</p>` : '', /* Список спрятан под разворот: в ленте видно заголовок, вид изменения и таблицу */
    ...l.map(k => `<details><summary><b>${KIND[k]}</b></summary><ol>${x[k].map(i => `<li>${esc(i)}</li>`).join('')}</ol></details>`),
    `<table bordered striped><tr><td align="left">Обновление</td><td align="right"><b>№${n}</b></td></tr><tr><td align="left">На сервере с</td><td align="right">${at}</td></tr><tr><td align="left">Версия кода</td><td align="right"><code>${esc(x.v)}</code></td></tr></table>`,
    [[...(x.go ? [{ text: 'Открыть', url: 'https://t.me/SeriychikApp?startapp=' + x.go, style: 'primary' }] : []), { text: 'Код на GitHub', url: 'https://github.com/broot-ai/-flamiqBot/commits/main' }]]].filter(Boolean) };
}
const put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, String(v)).run();
/* Раз в минуту: одно неотправленное обновление. Номер занимаем до отправки, чтобы не прислать дважды */
export async function news(env, list = NEWS, now = Date.now()) {
  if (!env.LOGS) return; const n = Number(await meta(env, 'news') || 0); if (n >= list.length) return;
  const err = JSON.parse(await meta(env, 'news:err') || 'null'); if (err && now - err.at < 10 * 6e4) return;
  if (!n) await env.DB.prepare("INSERT OR IGNORE INTO meta(k,v) VALUES('news','0')").run();
  if ((await env.DB.prepare("UPDATE meta SET v=? WHERE k='news' AND v=?").bind(String(n + 1), String(n)).run()).meta.changes !== 1) return;
  const r = await say(env, Number(env.LOGS), card(n + 1, list[n], now)).catch(e => ({ ok: false, description: e.message }));
  if (r?.ok) { await env.DB.prepare("DELETE FROM meta WHERE k='news:err'").run(); await put(env, 'news:via', r.via); return; }
  await put(env, 'news', n); await put(env, 'news:err', JSON.stringify({ at: now, why: String(r?.description || 'нет ответа').slice(0, 200) }));
}
