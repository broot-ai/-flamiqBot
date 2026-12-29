import { tg, say, app, dropEmojis, KIDS } from './tg.js';
import { botInfo, meta } from './bot.js';
import { L as $t } from './lang.js';
import * as M from './msgs.js';
/* Серийчики дополняют готовые наборы. Если Telegram не даёт менять старый набор, собираем для них отдельный */
export const KID_STICKERS = [['kid', '🔥'], ['kidhi', '👋'], ['kidlove', '🥰'], ['kidparty', '🎉'], ['kidtalk', '🥺'], ['kidsad', '😢'], ['kidsleep', '😴'], ['kidgold', '💛'], ['kidred', '❤️'], ['kidpink', '🩷'], ['kidviolet', '💜'], ['kidblue', '💙'], ['kidmint', '🩵'], ['kidgreen', '💚'], ['kidburg', '🍒'], ['kidhood', '🔥']];
const PART = 5, put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, JSON.stringify(v)).run();
async function send(env, method, dir, fields, files, ext = 'webm') {
  const d = new FormData(); for (const [k, v] of Object.entries(fields)) d.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const k of files) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/${dir}/${k}.${ext}`)); if (!r.ok) return { ok: false, description: 'нет файла ' + k }; d.set(k, new Blob([await r.arrayBuffer()], { type: ext === 'tgs' ? 'application/x-tgsticker' : 'video/webm' }), `${k}.${ext}`); }
  return fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', body: d }).then(x => x.json()).catch(() => ({ ok: false, description: 'network' }));
}
/* st: name — набор, base — сколько в нём было до нас, n — сколько уже добавили. Возвращает готовый список новых или null */
async function grow(env, key, { main, alt, dir, list, type, title, ext }) {
  const st = JSON.parse(await meta(env, key) || '{}'); if (st.done && st.n >= list.length) return null; const more = !!st.done; /* набор уже готов, но появился новый цвет */
  if (st.err && Date.now() - st.at < 10 * 6e4) return null;
  const save = x => put(env, key, Object.assign(st, x)), fail = r => save({ err: `${r.error_code || ''} ${r.description}`.trim(), at: Date.now() }).then(() => null), one = ([k, e]) => ({ sticker: 'attach://' + k, format: ext === 'tgs' ? 'animated' : 'video', emoji_list: [e] });
  if (!st.name) { const s = await tg(env, 'getStickerSet', { name: main }); if (!s.ok) return fail(s); await save({ name: main, base: s.result.stickers.length, n: 0 }); }
  if (st.name !== main && !st.made) {
    const l = list.slice(0, PART), r = await send(env, 'createNewStickerSet', dir, { user_id: env.ADMIN_ID, name: st.name, title, sticker_type: type, stickers: l.map(one) }, l.map(x => x[0]), ext);
    if (!r.ok && !/occupied/i.test(r.description || '')) return fail(r); await save({ made: true, n: l.length, err: null }); return null;
  }
  const now = await tg(env, 'getStickerSet', { name: st.name }); if (!now.ok) return fail(now);
  /* Telegram отдаёт набор с задержкой, поэтому верим большему из двух счётчиков */
  st.n = Math.max(st.n, now.result.stickers.length - st.base);
  for (const x of list.slice(st.n, st.n + PART)) {
    const r = await send(env, 'addStickerToSet', dir, { user_id: env.ADMIN_ID, name: st.name, sticker: one(x) }, [x[0]], ext);
    if (!r.ok) { if (r.error_code === 400 && !st.n && st.name === main) { await save({ name: alt, base: 0, n: 0, why: r.description }); return null; } return fail(r); }
    await save({ n: st.n + 1, err: null });
  }
  if (st.n < list.length) return null;
  const all = (await tg(env, 'getStickerSet', { name: st.name })).result?.stickers.slice(st.base) || []; if (all.length < list.length) return null; /* набор ещё не обновился */
  return { st, all, save, more, own: st.name !== main };
}
/* Отдельный набор: Серийчик в худи во весь квадрат. Рисунок векторный, поэтому чёткий при любом увеличении */
export const HOODS = [['fire', '🔥'], ['blue', '💙'], ['gold', '💛'], ['red', '❤️'], ['pink', '🩷'], ['violet', '💜'], ['mint', '🩵'], ['green', '💚'], ['burg', '🍒']];
/* Белый силуэт огонька: просто форма, без стекла и цвета */
export const WHITE = [['white', '🤍']];
export async function ensureHoods(env) {
  if (!env.ASSETS) return; const bot = (await botInfo(env)).username; if (!bot) return;
  for (const [key, name, list, title] of [['hoodemo', 'seriychik_hood', HOODS, 'Серийчик в худи'], ['whiteemo', 'seriychik_white', WHITE, 'Белый огонёк']]) {
    if (!await meta(env, key)) await put(env, key, { name: `${name}_by_${bot}`, base: 0, n: 0 });
    const r = await grow(env, key, { dir: 'hood', list, type: 'custom_emoji', title: `${title} @${bot}`, ext: 'tgs' }); if (r) await r.save({ done: true });
  }
}
/* Эмоции Серийчика: отдельный набор, им же отвечает аккаунт Серийчика (soul.js). Порядок — порядок в наборе */
export const MOODS = [['hi', '👋'], ['hug', '🤗'], ['lol', '😂'], ['love', '😍'], ['kiss', '😘'], ['shy', '☺️'], ['plead', '🥺'], ['wow', '😱'], ['cry', '😭'], ['angry', '😡'], ['yes', '👌'], ['no', '🙅'], ['think', '🤔'], ['cool', '😎'], ['five', '🤩'], ['hundred', '💯'], ['come', '👉'], ['dance', '🕺'], ['party', '🎉'], ['cocoa', '☕'], ['morning', '☀️'], ['sleep', '😴'], ['scared', '😨'], ['santa', '🎅']];
export async function ensureMoods(env) {
  if (!env.ASSETS) return; const bot = (await botInfo(env)).username; if (!bot) return; if (!await meta(env, 'moodstk')) await put(env, 'moodstk', { name: `seriychik_mood_by_${bot}`, base: 0, n: 0 });
  const r = await grow(env, 'moodstk', { dir: 'mood', list: MOODS, type: 'regular', title: `Серийчик: эмоции @${bot}` }); if (!r) return; await r.save({ done: true });
  await say(env, Number(env.ADMIN_ID), () => $t`<b>Новые стикеры Серийчика готовы</b> 🔥\n\nВ наборе ${MOODS.length} эмоции, все двигаются.`, [[{ text: $t('Добавить стикеры'), url: 'https://t.me/addstickers/' + r.st.name }]]);
}
/* Бота переименовали: заголовки наборов и имя должны совпадать с новым. Адреса наборов Telegram менять не даёт */
export async function ensureNames(env) {
  const bot = (await botInfo(env)).username, stk = await meta(env, 'stk'), pack = JSON.parse(await meta(env, 'pack') || 'null'); if (!bot || !stk || !pack || await meta(env, 'named') === JSON.stringify(bot)) return;
  const at = Number(await meta(env, 'namedat')) || 0; if (Date.now() - at < 36e5) return; await put(env, 'namedat', Date.now());
  const r = [await tg(env, 'setStickerSetTitle', { name: stk, title: `Серийчик @${bot}` }), await tg(env, 'setStickerSetTitle', { name: pack.name, title: `Серийчик @${bot}` })];
  const n = await tg(env, 'getMyName'); if (n.ok && /flamiq/i.test(n.result.name || '')) r.push(await tg(env, 'setMyName', { name: n.result.name.replace(/flamiq/gi, 'Seriychik') }));
  if (r.every(x => x.ok)) await put(env, 'named', bot); else await put(env, 'namederr', r.map(x => x.description || 'ok').join(' | '));
}
export async function ensureKids(env) {
  if (!env.ASSETS) return; const bot = (await botInfo(env)).username, main = await meta(env, 'stk'), pack = JSON.parse(await meta(env, 'pack') || 'null'); if (!bot || !main || !pack) return;
  const e = await grow(env, 'kidemo', { main: pack.name, alt: `seriychik_emoji_by_${bot}`, dir: 'emoji', list: Object.entries(KIDS).map(([k, v]) => [k, v[1]]), type: 'custom_emoji', title: `Серийчик @${bot}` });
  if (e) { Object.keys(KIDS).forEach((k, i) => { pack.ids[k] = e.all[i].custom_emoji_id; }); if (e.own) pack.kids = e.st.name; await put(env, 'pack', pack); dropEmojis(env); await e.save({ done: true }); }
  const s = await grow(env, 'kidstk', { main, alt: `seriychik_by_${bot}`, dir: 'stickers', list: KID_STICKERS, type: 'regular', title: `Серийчик @${bot}` });
  /* Новый цвет встаёт сразу за остальными Серийчиками, старые не трогаем */
  if (s?.more) { await tg(env, 'setStickerPositionInSet', { sticker: s.all.at(-1).file_id, position: KID_STICKERS.length - 1 }); await s.save({ done: true }); }
  else if (s) {
    await env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind('stkfile', s.all[0].file_id).run(); await s.save({ done: true });
    /* Новые ставим в начало набора, с последнего к первому */
    if (!s.own) for (const x of s.all.slice(0, KID_STICKERS.length).reverse()) await tg(env, 'setStickerPositionInSet', { sticker: x.file_id, position: 0 });
  }
  if (e && !e.more || s && !s.more) { const a = JSON.parse(await meta(env, 'kidemo') || '{}'), b = JSON.parse(await meta(env, 'kidstk') || '{}'); if (a.done && b.done) await say(env, Number(env.ADMIN_ID), () => [M.kids((...x) => app(env, ...x), b.name, a.name)]); }
}
