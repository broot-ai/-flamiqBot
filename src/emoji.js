import { tg, say, app, emojis, dropEmojis, SLOTS, COLORS } from './tg.js';
import { botInfo, meta } from './bot.js';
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
  const m = await say(env, Number(env.ADMIN_ID), '🔥 <b>Фирменный набор готов</b>\n\n8 стеклянных огоньков: их можно ставить рядом с именем и в сообщения.', [[{ text: 'Добавить набор', url: 'https://t.me/addemoji/' + name }], [app(env, '🔥 Поставить рядом с именем', '?emoji=1')]], { k: 'lit', n: 'Стеклянный огонёк', w: '8 вариантов' });
  await put(env, 'msgtest', `${m.via || ''} ${m.ok ? 'ok' : m.error_code + ' ' + m.description}`);
}

/* Проверка карточки после обновления: беззвучно шлём владельцу и сразу удаляем. Нужна один раз на версию */
const PROBE = '1';
export async function probe(env) {
  if (await meta(env, 'probe') === PROBE) return; await put(env, 'probe', PROBE);
  const { bubble } = await import('./bubble.js'), full = bubble({ k: 'lit', n: 12, w: 'дней вместе' }), out = [];
  for (const [n, html] of [['full', full], ['nometa', full.replace(/<meta[^>]*>/, '')], ['nodoc', full.replace(/<!doctype html><meta[^>]*>/, '')], ['nojs', full.replace(/<script>.*<\/script>/, '')], ['nosvg', full.replace(/<svg.*<\/svg>/, '')], ['nocss', full.replace(/<style>.*<\/style>/, '')], ['min', '<p>Проверка</p>']]) {
    const r = await tg(env, 'sendWidget', { chat_id: Number(env.ADMIN_ID), html, caption: 'Проверка карточки', disable_notification: true });
    out.push(`${n}: ${r.ok ? 'ok' : r.error_code + ' ' + r.description}`); if (r.ok) { await tg(env, 'deleteMessage', { chat_id: Number(env.ADMIN_ID), message_id: r.result.message_id }); if (n === 'full') break; }
  }
  await put(env, 'probelog', out.join(' | '));
}
