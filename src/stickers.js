import { L as $t } from './lang.js';
import { tg, say, app } from './tg.js';
import { botInfo, meta } from './bot.js';
import * as M from './msgs.js';
/* Набор анимированных стикеров. Порядок — порядок в наборе; файлы лежат в public/stickers */
export const STICKERS = [['free3', '🔥'], ['ice3', '🧊'], ['free7', '💛'], ['ice7', '🧊'], ['free14', '🩷'], ['ice14', '🧊'], ['free30', '❤️'], ['ice30', '🧊'], ['free50', '🤍'], ['ice50', '🧊'], ['free100', '💙'], ['ice100', '🧊'], ['free200', '💚'], ['ice200', '🧊'], ['free365', '💜'], ['ice365', '🧊'], ['bare', '❄️'], ['ash', '😢']];
const PART = 6; /* файлы тяжёлые, поэтому добавляем частями: следующая часть через минуту */
const put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, v).run();
export const stickers = async env => { const n = await meta(env, 'stk'); return n ? { name: n, url: 'https://t.me/addstickers/' + n } : null; };
async function send(env, method, fields, files) {
  const d = new FormData(); for (const [k, v] of Object.entries(fields)) d.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const k of files) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/stickers/${k}.webm`)); if (!r.ok) return { ok: false, description: $t('нет файла ') + k }; d.set(k, new Blob([await r.arrayBuffer()], { type: 'video/webm' }), k + '.webm'); }
  return fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', body: d }).then(x => x.json()).catch(() => ({ ok: false, description: 'network' }));
}
export async function ensureStickers(env) {
  if (!env.ASSETS || await meta(env, 'stk')) return;
  const err = await meta(env, 'stkerr'); if (err && Date.now() - Date.parse(err.split(' ')[0]) < 10 * 6e4) return;
  const bot = (await botInfo(env)).username; if (!bot) return;
  const name = `flames_by_${bot}`, fail = r => put(env, 'stkerr', new Date(Date.now()).toISOString() + ' ' + (r.error_code || '') + ' ' + r.description), one = ([k, e]) => ({ sticker: 'attach://' + k, format: 'video', emoji_list: [e] });
  const set = await tg(env, 'getStickerSet', { name });
  if (!set.ok) {
    if (!/STICKERSET_INVALID|not found/i.test(set.description || '')) return fail(set);
    const l = STICKERS.slice(0, PART), r = await send(env, 'createNewStickerSet', { user_id: env.ADMIN_ID, name, title: $t`Огоньки и лёд @${bot}`, sticker_type: 'regular', stickers: l.map(one) }, l.map(x => x[0]));
    return r.ok ? undefined : fail(r);
  }
  /* Сколько уже в наборе — столько и пропускаем: сбой посередине не даст дублей */
  const n = set.result.stickers.length;
  for (const x of STICKERS.slice(n, n + PART)) { const r = await send(env, 'addStickerToSet', { user_id: env.ADMIN_ID, name, sticker: one(x) }, [x[0]]); if (!r.ok) return fail(r); }
  if (n < STICKERS.length) return;
  await put(env, 'stk', name); await put(env, 'stkfile', set.result.stickers[0].file_id);
  await say(env, Number(env.ADMIN_ID), () => [M.stickers((...x) => app(env, ...x), 'https://t.me/addstickers/' + name)]);
}
/* Команда /stickers: сам стикер и ссылка на набор */
export async function showStickers(env, uid) {
  const s = await stickers(env); if (!s) return say(env, uid, () => [$t('Набор стикеров ещё собирается. Загляните через несколько минут.')]);
  await tg(env, 'sendSticker', { chat_id: uid, sticker: await meta(env, 'stkfile') });
  return say(env, uid, () => [M.stickers((...x) => app(env, ...x), s.url)]);
}
