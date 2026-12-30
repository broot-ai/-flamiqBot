import { L as $t, T as $T } from './lang.js';
/* Рекламная панель. Нигде в приложении не показывается: открывается только по секретной ссылке, саму ссылку видно в админке */
import * as E from './engine.js';
import { tg, rid } from './tg.js';
import { appUrl, botInfo, meta } from './bot.js';
import { channel } from './channel.js';
import { POSTS, GROUPS, MEDIA, isGif, live } from './posts.js';
import { art, swap, cover, ver } from './art.js';
/* go: куда попадёт новый человек. Картинки лежат в public/promo: k.jpg — под стикер Premium, k-l.jpg — с именем бота */
const F = '🔥 Зажечь огонёк', T = '🎄 Поставить ёлку';
export const ADS = [
  { k: 'hname', g: 'hood', name: 'Огонёк у имени', text: 'Огонёк рядом с именем теперь и в Telegram 🔥 Видно, сколько дней вы на связи', btn: F },
  { k: 'hbig', g: 'hood', name: 'Есть огонёк', text: 'Теперь в Telegram есть огонёк 🔥 Горит, пока вы пишете друг другу', btn: F },
  { k: 'hgrow', g: 'hood', name: 'Число растёт', text: 'Пишете друг другу, и число у имени растёт 🔥', btn: F },
  { k: 'hcold', g: 'hood', name: 'Гаснет', text: 'Замолчали, и огонёк у имени гаснет. Одно сообщение, и он снова горит 🔥', btn: F },
  { k: 'kid', g: 'kid', name: 'Знакомство', text: 'Знакомьтесь, это Серийчик 🔥 Он горит, пока вы с другом пишете друг другу каждый день', btn: F },
  { k: 'kcolors', g: 'kid', name: '8 цветов', text: 'А какого цвета ваш Серийчик? 🔥 Выберите вместе с другом', btn: F },
  { k: 'ksad', g: 'kid', name: 'Не молчи', text: 'Не молчи, Серийчик всё чувствует 🥺 Одно сообщение, и он снова горит', btn: F },
  { k: 'kname', g: 'kid', name: 'Дай имя', text: 'Как вы назовёте свой огонёк? 🔥', btn: F },
  { k: 'klove', g: 'kid', name: 'Каждый день', text: 'Кому ты пишешь каждый день? Держите серию вместе 💗', btn: F },
  { k: 'ksleep', g: 'kid', name: 'Перед сном', text: 'Перед сном напиши другу, а то огонёк погаснет в полночь 😴', btn: F },
  { k: 'kparty', g: 'kid', name: '100 дней', text: '100 дней подряд! А у вас сколько? 🎉', btn: F },
  { k: 'kswitch', g: 'kid', name: 'Горит или гаснет', text: 'Пишете — горит, молчите — гаснет 🔥', btn: F },
  { k: 'fire', g: 'fire', name: 'Сколько дней', text: 'Сколько дней подряд вы пишете друг другу? Seriychik считает сам 🔥', btn: F },
  { k: 'telegram', g: 'fire', name: 'Огоньки в Telegram', text: 'Огоньки теперь и в Telegram 🔥 Держите серию с друзьями в обычных чатах', btn: F },
  { k: 'names', g: 'fire', name: 'Список чатов', text: 'Огонёк прямо у имени друга: сразу видно, с кем ты на связи каждый день 🔥', btn: F },
  { k: 'ice', g: 'fire', name: 'Во льду', text: 'Промолчали день, и огонёк замёрз 🧊 Не дайте ему погаснуть', btn: F },
  { k: 'grow', g: 'fire', name: 'Цветные огоньки', text: 'Чем дольше дружите, тем ярче огонёк. Соберите все цвета 🔥', btn: F },
  { k: 'top', g: 'fire', name: 'Чья серия длиннее', text: 'У кого серия длиннее? Проверьте с друзьями 🔥', btn: F },
  { k: 'first', g: 'fire', name: 'Кто первый', text: 'Кто замолчит первым, тот и потушит 🔥 Рискнёте?', btn: F },
  { k: 'week', g: 'fire', name: 'Семь дней', text: 'Семь дней, и вы привыкнете писать друг другу 🔥', btn: F },
  { k: 'tree', g: 'tree', name: 'Ёлка с друзьями', text: 'Ёлка, которую наряжают друзья 🎄 Поставь свою', btn: T },
  { k: 'gifts', g: 'tree', name: 'Подарок на ёлку', text: 'Повесь другу подарок на ёлку 🎁🎄', btn: T },
  { k: 'own', g: 'tree', name: 'Своя ёлка', text: 'Поставь свою ёлку, а друзья её нарядят 🎄', btn: T },
  { k: 'secret', g: 'tree', name: 'Тайный друг', text: 'Тайный друг уже выбрал подарок 🎁 Поставь ёлку, и он его повесит', btn: T },
  { k: 'wish', g: 'tree', name: 'Поздравление', text: 'Поздравь друга на его ёлке 🎄', btn: T },
  { k: 'globe', g: 'tree', name: 'Сколько подарков', text: 'Сколько подарков соберёт твоя ёлка? 🎄', btn: T },
  { k: 'vmap', g: 'video', video: 26, name: 'Карта уровней', text: 'У Серийчика появилась карта 🗺 Пишите друг другу каждый день, открывайте миры и наряды', btn: F },
  { k: 'vkid', g: 'video', video: 24, name: 'Новый Серийчик', text: 'Новый Серийчик 🔥 Дайте ему имя, выберите цвет и не забывайте писать друг другу', btn: F },
  { k: 'vtree', g: 'video', to: 'tree', video: 19, name: 'Ёлка', text: 'Ёлка, которую наряжают друзья 🎄 Поставь свою', btn: T },
  { k: 'vfire', g: 'video', video: 24, name: 'Огонёк, синий', text: 'Пишите друг другу каждый день, и огонёк не погаснет 🔥', btn: F },
  { k: 'vred', g: 'video', video: 22, name: 'Огонёк, красный', text: 'Напиши другу. Он ответит, и загорится ваш огонёк 🔥', btn: F },
  { k: 'vsun', g: 'video', video: 22, name: 'Огонёк, яркий', text: 'Собери огоньки со всеми друзьями 🔥', btn: F },
  { k: 'vsq', g: 'video', video: 28, sq: true, name: 'Огонёк, квадрат', text: 'Огонёк на двоих: пишите друг другу каждый день, и серия растёт 🔥', btn: F }
];
/* Размер картинки на языке человека. Плакаты из promo — вертикальные */
const size = m => MEDIA[swap(m)] || [1080, 1920];
const poster = a => a.video ? 'promo/' + a.k : art('promo/' + a.k);
const isTree = a => (a.to || a.g) === 'tree';
async function token(env, fresh) {
  let t = fresh ? null : await meta(env, 'ads'); if (t) return t;
  await env.DB.prepare(`INSERT INTO meta(k,v) VALUES('ads',?1) ON CONFLICT(k) DO ${fresh ? 'UPDATE SET v=?1' : 'NOTHING'}`).bind(rid(20)).run(); return meta(env, 'ads');
}
/* Именная ссылка: строка meta «ref:zhama» → id человека. Заводит владелец */
const nick = async (env, id) => (await env.DB.prepare("SELECT k FROM meta WHERE k LIKE 'ref:%' AND v=? LIMIT 1").bind(String(id)).first())?.k.slice(4);
/* Кнопки поста. Имя того, кто зовёт, едет в каждой ссылке вместе с разделом: r_имя-раздел, поэтому новый человек засчитается, куда бы он ни нажал */
async function keys(env, me, p) {
  const main = await link(env, me), tree = await link(env, me, { g: 'tree' }), ch = (await channel(env)).link, out = [];
  for (const r of p.b) { const l = r.map(([text, to]) => { text = $T(text); if (to === 'chan') return ch && { text, url: ch }; if (to === 'share') return { text, url: 'https://t.me/share/url?url=' + encodeURIComponent(p.g === 'ny' && p.k === 'tree' ? tree : main) + '&text=' + encodeURIComponent($T(p.t).split('\n')[0].replace(/<[^>]+>/g, '')) }; return { text, url: to === 'tree' ? tree : main + (to ? '-' + to : '') }; }).filter(Boolean); if (l.length) out.push(l); } return out;
}
export const link = async (env, me, a) => { const n = await nick(env, me.id), t = a && isTree(a); return appUrl(await botInfo(env), n ? (t ? 'rt_' : '') + n : (t ? 'rt_' : 'r_') + await E.slugOf(env, me)); };
/* Ссылки для соцсетей: ?startapp=tiktok и так далее, можно и сразу в раздел: tiktok-tree */
export const SOURCES = [['tiktok', 'TikTok'], ['threads', 'Threads'], ['instagram', 'Instagram'], ['telegram', 'Telegram']];
async function fromNet(env, me, start) {
  const k = /^([a-z]{3,20})(?:-[a-z0-9]{1,12})?$/.exec(String(start || '').toLowerCase())?.[1]; if (!SOURCES.some(s => s[0] === k)) return false;
  await env.DB.prepare('INSERT OR IGNORE INTO srcs(k,uid,fresh,ts) SELECT ?1,?2,CASE WHEN ?3=1 AND NOT EXISTS(SELECT 1 FROM srcs WHERE uid=?2) THEN 1 ELSE 0 END,?4').bind(k, me.id, Date.now() - me.created <= 12e4 ? 1 : 0, Date.now()).run(); return true;
}
/* Новый человек пришёл по чьей-то рекламной ссылке: start_param подписан Telegram, подделать его нельзя */
export async function came(env, me, start) {
  if (await fromNet(env, me, start)) return;
  const m = /^(?:(r[ty]?)_)?([A-Za-z0-9]{3,20})(?:-[a-z0-9]{1,12})?$/.exec(start || ''); if (!m || Date.now() - me.created > 12e4) return;
  const id = await meta(env, 'ref:' + m[2].toLowerCase()), by = id ? await E.getUser(env, Number(id)) : m[1] && await E.bySlug(env, m[2]); if (by && by.id !== me.id) await env.DB.prepare('INSERT OR IGNORE INTO refs(uid,by,k,ts) VALUES(?,?,?,?)').bind(me.id, by.id, m[1] === 'rt' ? 'tree' : m[1] === 'ry' ? 'year' : 'fire', Date.now()).run();
}
export async function panel(env, me, k) {
  if (!k || k !== await token(env)) return null;
  const l = await link(env, me), n = (await env.DB.prepare('SELECT COUNT(*) n FROM refs WHERE by=?').bind(me.id).first()).n;
  const posts = await Promise.all(live().map(async p => ({ k: p.k, g: p.g, f: art(p.m) + (isGif(swap(p.m)) ? '.mp4' : '.jpg'), c: cover(p.m), gif: isGif(swap(p.m)), w: size(p.m)[0], h: size(p.m)[1], n: $T(p.n), t: $T(p.t), b: await keys(env, me, p) })));
  return { came: n, link: l, posts, groups: GROUPS.filter(([g]) => posts.some(p => p.g === g)).map(([g, n]) => [g, $T(n)]), list: await Promise.all(ADS.map(async a => ({ ...a, f: poster(a), name: $T(a.name), text: $T(a.text), btn: $T(a.btn), link: await link(env, me, a) }))) };
}
/* Готовое сообщение: человек сам выбирает, каким контактам и в какие чаты его отправить */
export async function prepare(env, me, { key, k, post }) {
  if (key !== await token(env)) return { error: $t('Ссылка на панель больше не действует.') };
  if (post !== undefined) {
    const p = live().find(x => x.k === post); if (!p) return { error: $t('Этой публикации больше нет.') };
    const u = `${env.PUBLIC_URL}/${art(p.m)}`, thumb = `${env.PUBLIC_URL}/${cover(p.m)}`, [w, h, d] = size(p.m), more = { caption: $T(p.t), parse_mode: 'HTML', reply_markup: { inline_keyboard: await keys(env, me, p) } };
    const result = isGif(swap(p.m)) ? { type: 'mpeg4_gif', id: 'p-' + p.k, mpeg4_url: u + '.mp4', mpeg4_width: w, mpeg4_height: h, mpeg4_duration: d, thumbnail_url: thumb, thumbnail_mime_type: 'image/jpeg', ...more } : { type: 'photo', id: 'p-' + p.k, photo_url: u + '.jpg' + ver(p.m), thumbnail_url: thumb + ver(p.m), photo_width: w, photo_height: h, ...more };
    const r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result }); return r.ok ? { id: r.result.id } : { error: $t('Telegram не принял публикацию. Попробуйте ещё раз.') };
  }
  const a = ADS.find(x => x.k === k); if (!a) return { error: $t('Такой рекламы нет.') };
  const p = `${env.PUBLIC_URL}/${poster(a)}`, kb = { reply_markup: { inline_keyboard: [[{ text: $T(a.btn), url: await link(env, me, a) }]] } };
  const result = a.video ? { type: 'video', id: a.k, video_url: p + '.mp4', mime_type: 'video/mp4', thumbnail_url: p + '.jpg', title: $T(a.name), caption: $T(a.text), video_width: 1080, video_height: a.sq ? 1080 : 1920, video_duration: a.video, ...kb } : { type: 'photo', id: a.k, photo_url: p + '-l.jpg', thumbnail_url: p + '-l.jpg', photo_width: 1080, photo_height: 1920, caption: $T(a.text), ...kb };
  const r = await tg(env, 'savePreparedInlineMessage', { user_id: me.id, allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true, result }); return r.ok ? { id: r.result.id } : { error: $t('Telegram не принял сообщение. Попробуйте ещё раз.') };
}
export async function adsAdmin(env, fresh) {
  const t = await token(env, fresh), all = async s => (await env.DB.prepare(s).all()).results;
  const bot = await botInfo(env), S = Object.fromEntries((await all('SELECT k, COUNT(*) n, SUM(fresh) f FROM srcs GROUP BY k')).map(r => [r.k, r]));
  return { nets: SOURCES.map(([k, n]) => ({ k, name: n, link: appUrl(bot, k), n: S[k]?.n || 0, f: S[k]?.f || 0 })), link: appUrl(bot, 'pr_' + t), total: (await all('SELECT COUNT(*) n FROM refs'))[0].n, top: await all('SELECT u.id, u.first_name name, u.username, COUNT(*) n FROM refs r JOIN users u ON u.id=r.by GROUP BY r.by ORDER BY n DESC, u.id LIMIT 20') };
}
