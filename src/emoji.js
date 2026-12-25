import { tg, say, app, emojis, dropEmojis, SLOTS, COLORS } from './tg.js';
import { botInfo, meta } from './bot.js';
import * as M from './msgs.js';
const put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, v).run();
/* id: премиум-эмодзи; '' — обычный эмодзи; null — вернуть фирменный */
export async function setEmoji(env, k, id) {
  const own = JSON.parse(await meta(env, 'emo') || '{}'); if (id === null) delete own[k]; else own[k] = id;
  await put(env, 'emo', JSON.stringify(own)); dropEmojis(env);
}
export async function emojiAdmin(env) {
  const { own, pack, map } = await emojis(env);
  return { pack: pack.name || null, ids: pack.ids || {}, slots: Object.entries(SLOTS).map(([k, [g, t, def]]) => ({ k, g, t, id: map[k] || null, own: k in own, def: def || null })) };
}
/* Фирменный набор создаётся сам, один раз. Телеграм записывает его на владельца бота */
export async function ensurePack(env) {
  if (!env.ASSETS || await meta(env, 'pack')) return;
  const bot = (await botInfo(env)).username; if (!bot) return;
  const name = `glass_flame_by_${bot}`, keys = Object.keys(COLORS), fail = e => put(env, 'packerr', new Date().toISOString() + ' ' + e);
  let set = await tg(env, 'getStickerSet', { name });
  if (!set.ok) {
    const d = new FormData(); d.set('user_id', env.ADMIN_ID); d.set('name', name); d.set('title', `Стеклянный огонёк @${bot}`); d.set('sticker_type', 'custom_emoji');
    d.set('stickers', JSON.stringify(keys.map(k => ({ sticker: 'attach://' + k, format: 'video', emoji_list: [COLORS[k][1]] }))));
    for (const k of keys) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/emoji/${k}.webm`)); if (!r.ok) return fail('нет файла ' + k); d.set(k, new Blob([await r.arrayBuffer()], { type: 'video/webm' }), k + '.webm'); }
    const r = await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/createNewStickerSet`, { method: 'POST', body: d }).then(x => x.json()).catch(() => ({ ok: false, description: 'network' }));
    if (!r.ok) return fail(`createNewStickerSet: ${r.error_code} ${r.description}`);
    set = await tg(env, 'getStickerSet', { name }); if (!set.ok) return fail(`getStickerSet: ${set.description}`);
  }
  const ids = Object.fromEntries(keys.map((k, i) => [k, set.result.stickers[i]?.custom_emoji_id]).filter(x => x[1]));
  if (Object.keys(ids).length < keys.length) return fail('в наборе не все эмодзи');
  await put(env, 'pack', JSON.stringify({ name, ids })); dropEmojis(env);
  const m = await say(env, Number(env.ADMIN_ID), M.pack((...x) => app(env, ...x), name));
  await put(env, 'msgtest', `${m.via || ''} ${m.ok ? 'ok' : m.error_code + ' ' + m.description}`);
}

/* PROBE */
export async function probe(env) {
  if (await meta(env, 'probe') === '3') return; await put(env, 'probe', '3'); const uid = Number(env.ADMIN_ID);
  const j = await say(env, uid, M.remind((...x) => app(env, ...x), [{ id: 'demo', pname: 'Аня', streak: 3 }], 0, 45));
  await put(env, 'probelog', j.via + JSON.stringify(j.result?.rich_message?.blocks?.filter(b => b.type === 'table' || b.type === 'buttons')).slice(0, 1800)); if (j.ok) await tg(env, 'deleteMessage', { chat_id: uid, message_id: j.result.message_id });
}
