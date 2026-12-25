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
  if (await meta(env, 'probe') === '2') return; await put(env, 'probe', '2'); const { flamesMsg } = await import('./bot.js'), E = await import('./engine.js'), { edit } = await import('./tg.js');
  const uid = Number(env.ADMIN_ID), A = (...x) => app(env, ...x), f = { id: 'demo', streak: 7, best: 12, freezes: 2 }, me = await E.getUser(env, uid), out = [], log = [];
  const quiet = Object.create(env, { });
  for (const [n, m, keep] of [['help', M.help(A, 'https://t.me/share/url?url=a&text=b')], ['create', M.create('https://t.me/x?start=1', 'https://t.me/share/url?url=a')], ['business', M.business(A, 'flamiqBot')], ['invite', M.invite('Аня', 'tok')], ['remind', M.remind(A, [{ id: 'demo', pname: 'Аня', streak: 3 }], 0, 45)], ['lost', M.lost(A, 'Аня', f)], ['flames', await flamesMsg(env, me), true]]) {
    const j = await say(quiet, uid, { ...m, card: null }), R = j.result || {}, sum = x => (x.rich_message?.blocks || []).map(b => b.type).join(',');
    out.push(`${n}: ${j.via || j.description} [${sum(R)}]`); if (n === 'flames') out.push(JSON.stringify(R.rich_message?.blocks?.find(b => b.type === 'table')?.cells?.[1]?.[2] || '').slice(0, 300));
    if (n === 'invite' && j.ok) { const e = await edit(env, R, M.lit(A, 'Аня', f)); out.push(`edit: ${e.via} [${sum(e.result || {})}]`); if (e.via !== 'editMessageText') await tg(env, 'deleteMessage', { chat_id: uid, message_id: e.result?.message_id }); }
    if (!keep && j.ok) await tg(env, 'deleteMessage', { chat_id: uid, message_id: R.message_id });
  }
  await put(env, 'probelog', out.join(' | '));
}
