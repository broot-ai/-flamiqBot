import { L as $t, form, speakTo } from './lang.js';
import widths from './widths.js';
import { tg, say, esc, app, emojis, paint, buttons } from './tg.js';
import * as E from './engine.js';
import { getApi } from './userbot.js';

/* Фото профиля из Telegram: Response или null */
export async function userPhoto(env, uid) {
  const r = await tg(env, 'getUserProfilePhotos', { user_id: uid, limit: 1 }), sizes = r.ok && r.result.photos?.[0]; if (!sizes?.length) return null;
  const s = sizes.find(x => x.width >= 300) || sizes.at(-1), g = await tg(env, 'getFile', { file_id: s.file_id }); if (!g.ok) return null;
  const i = await fetch(`${env.TG_API || 'https://api.telegram.org'}/file/bot${env.BOT_TOKEN}/${g.result.file_path}`).catch(() => null); return i?.ok ? i : null;
}
const wide = s => [...s].reduce((a, c) => a + (widths[c] || .6), 0);
/* В шрифте нет эмодзи и редких символов: убираем их, а если от имени ничего не осталось, берём username */
export function nice(name, username) {
  const clean = s => [...String(s || '')].filter(c => widths[c]).join('').replace(/\s+/g, ' ').trim();
  let n = clean(name); if (!/[\p{L}\p{N}]/u.test(n)) n = clean(username) || $t('Ваш друг');
  if (wide(n) > 9) { const a = [...n]; while (wide(a.join('')) > 8.5) a.pop(); n = a.join('').trim() + '…'; } return n;
}
const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };

export function picture({ name, streak, photo, fire }) {
  const x = 292, w = wide(name) * 50, fx = x + w + 44, num = String(streak), nw = wide(num) * 33, cx = fx + (46 + nw) / 2 + 2, rx = (46 + nw) / 2 + 30, ex = cx + rx + 12;
  const row = (y, a, b) => `<circle cx="205" cy="${y}" r="50" fill="#342b2d"/><rect x="292" y="${y - 34}" width="${a}" height="26" rx="13" fill="#3a3032"/><rect x="292" y="${y + 12}" width="${b}" height="20" rx="10" fill="#2f2729"/>`;
  return $t`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1200 900" font-family="Inter">
<defs><radialGradient id="g" cx=".5" cy=".56" r=".62"><stop offset="0" stop-color="#7a3014"/><stop offset=".55" stop-color="#341c17"/><stop offset="1" stop-color="#171315"/></radialGradient><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#6b2f17"/><stop offset="1" stop-color="#3a2320"/></linearGradient><clipPath id="c"><circle cx="205" cy="528" r="60"/></clipPath></defs>
<rect width="1200" height="900" fill="url(#g)"/>
<text x="600" y="128" font-size="88" font-weight="800" fill="#fff4ea" text-anchor="middle">Хотите так же?</text>
<text x="600" y="194" font-size="37" font-weight="500" fill="#d9bfb2" text-anchor="middle">Огонёк рядом с именем друга в списке чатов</text>
<rect x="90" y="262" width="1020" height="520" rx="48" fill="#211a1c"/>${row(354, 250, 430)}${row(700, 310, 520)}
<rect x="112" y="438" width="976" height="180" rx="38" fill="url(#r)"/>
<circle cx="205" cy="528" r="67" fill="#ff7a2f"/>${photo ? `<image x="145" y="468" width="120" height="120" clip-path="url(#c)" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/jpeg;base64,${photo}"/>` : `<circle cx="205" cy="528" r="60" fill="#4a3a38"/><text x="205" y="550" font-size="62" font-weight="800" fill="#fff4ea" text-anchor="middle">${esc([...name][0].toUpperCase())}</text>`}
<text x="${x}" y="520" font-size="50" font-weight="800" fill="#ffffff">${esc(name)}</text><image x="${fx}" y="474" width="42" height="52" xlink:href="data:image/png;base64,${fire}"/><text x="${fx + 47}" y="501" font-size="33" font-weight="800" fill="#ffb27a">${num}</text>
<text x="${x}" y="578" font-size="34" font-weight="500" fill="#dcc3b6">Сегодня вы оба на месте</text>
<ellipse cx="${cx}" cy="501" rx="${rx}" ry="42" fill="none" stroke="#ffd23d" stroke-width="7"/>
<path d="M ${Math.min(1010, ex + 210)} 300 C ${Math.min(1050, ex + 250)} 420, ${ex + 130} 480, ${ex + 14} 497" fill="none" stroke="#ffd23d" stroke-width="11" stroke-linecap="round"/><path d="M ${ex + 50} 462 L ${ex + 10} 498 L ${ex + 58} 522" fill="none" stroke="#ffd23d" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
<text x="600" y="848" font-size="36" font-weight="500" fill="#d9bfb2" text-anchor="middle">Видите только вы. Включается за минуту.</text></svg>`;
}
let engine;
export async function draw(env, svg) {
  const file = async p => { const r = await env.ASSETS.fetch(new Request(env.PUBLIC_URL + p)); if (!r.ok) throw new Error(p); return new Uint8Array(await r.arrayBuffer()); };
  engine ||= (async () => { const [m, w] = await Promise.all([import('@resvg/resvg-wasm'), import('@resvg/resvg-wasm/index_bg.wasm')]); await m.initWasm(w.default); return { Resvg: m.Resvg, fonts: await Promise.all([500, 800].map(k => file(`/inter-${k}.ttf`))) }; })().catch(e => { engine = null; throw e; });
  const { Resvg, fonts } = await engine, r = new Resvg(svg, { font: { fontBuffers: fonts, defaultFontFamily: 'Inter', loadSystemFonts: false }, fitTo: { mode: 'width', value: 1200 } });
  try { const i = r.render(); try { return i.asPng(); } finally { i.free(); } } finally { r.free(); }
}
export async function promoImage(env, peer, streak) {
  const [ph, fire] = await Promise.all([userPhoto(env, peer.id), env.ASSETS.fetch(new Request(env.PUBLIC_URL + '/emoji-fire.png'))]);
  return draw(env, picture({ name: nice(peer.first_name, peer.username), streak, photo: ph && b64(await ph.arrayBuffer()), fire: b64(await fire.arrayBuffer()) }));
}
/* После первого огонька показываем, как он выглядит у имени друга. Один раз на человека */
export const sendPromo = (env, uid, f) => speakTo(env, uid, () => offerNames(env, uid, f));
async function offerNames(env, uid, f) {
  const me = await E.getUser(env, uid), peer = await E.getUser(env, E.other(f, uid));
  if (!me || !peer || me.blocked || me.ub_on || me.ub_skip || me.promo || !await getApi(env)) return;
  if (!(await env.DB.prepare('UPDATE users SET promo=? WHERE id=? AND promo IS NULL').bind(Date.now(), uid).run()).meta.changes) return;
  const caption = $t`🔥 <b>Хотите видеть огонёк рядом с именем друга?</b>\n\nВ списке чатов будет «${esc(peer.first_name)} ${E.tagOf(f.streak)}», а число обновится само. Для этого нужно один раз войти в свой аккаунт в приложении.`;
  const rows = [[app(env, $t('🔥 Включить'), '?ub=1')], [{ text: $t('Не интересно'), callback_data: 'nopromo' }]];
  try {
    const img = new Blob([await promoImage(env, peer, f.streak)], { type: 'image/png' }), { map } = await emojis(env);
    for (const m of Object.keys(map).length ? [map, {}] : [{}]) {
    const d = new FormData(); d.set('chat_id', String(uid)); d.set('caption', paint(caption, m)); d.set('parse_mode', 'HTML'); d.set('reply_markup', JSON.stringify(buttons(rows, m))); d.set('photo', img, 'seriychik.png');
    const r = await (await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/sendPhoto`, { method: 'POST', body: d })).json(); if (r.ok || r.error_code === 403) return; console.warn('promo', r.description);
    }
  } catch (e) { console.warn('promo', e.message); }
  await say(env, uid, caption, rows);
}

/* Картинка в шапке сообщения: огонёк и число дней. Имён на ней нет, поэтому адрес открытый */
const KIND = { lit: ['orange', '#7a3014', '#ff7a2f'], cup: ['gold', '#6d4a0c', '#ffc22e'], ice: ['blue', '#1c4668', '#5fb4e0'], ash: ['ash', '#3f383a', '#a99d98'] };
export async function banner(env, k, n) {
  const [img, glow, c] = KIND[k], r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/emoji/${img}.png`)); if (!r.ok) throw new Error(img);
  const a = n % 10, h = n % 100, w = form(n, $t('день'), $t('дня'), $t('дней')), sub = { lit: $t(' вместе'), cup: $t(' без пропусков'), ice: $t(', и огонёк погас'), ash: '' }[k];
  const text = n ? `<text x="520" y="262" font-size="210" font-weight="800" fill="#fff4ea" letter-spacing="-6">${n}</text><text x="528" y="336" font-size="50" font-weight="500" fill="#e9d3c5">${w}${sub}</text>` : `<text x="520" y="205" font-size="88" font-weight="800" fill="#fff4ea">${k === 'ash' ? $t('Нужны двое') : $t('Огонёк')}</text><text x="520" y="${k === 'ash' ? 275 : 300}" font-size="${k === 'ash' ? 46 : 88}" font-weight="${k === 'ash' ? 500 : 800}" fill="${k === 'ash' ? '#cfc2bb' : '#fff4ea'}">${k === 'ash' ? $t('чтобы зажечь огонёк') : $t('на двоих')}</text>`;
  return draw(env, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1200 440" font-family="Inter"><defs><radialGradient id="g" cx=".22" cy=".5" r=".75"><stop offset="0" stop-color="${glow}"/><stop offset="1" stop-color="#171315"/></radialGradient></defs><rect width="1200" height="440" fill="url(#g)"/><image x="80" y="30" width="380" height="380" xlink:href="data:image/png;base64,${b64(await r.arrayBuffer())}"/>${text}<rect x="0" y="432" width="1200" height="8" fill="${c}"/></svg>`);
}
