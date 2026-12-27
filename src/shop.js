import { L as $t } from './lang.js';
/* Витрина ёлки: обычные подарки со своей ценой и коллекционные. Всё это игрушки: висят на ёлке, в профиль не приходят */
import { catalog } from './gifts.js';
export const MAX = 10000; const NFT = /^[A-Za-z]{3,40}-\d{1,7}$/;
const rows = async env => (await env.DB.prepare('SELECT * FROM shop ORDER BY created').all()).results;
export const price = v => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= MAX ? n : null; };
/* all — для админки: вместе со скрытыми и теми, что ещё загружаются */
export async function shop(env, all) {
  const [l, r] = await Promise.all([catalog(env), rows(env)]), by = new Map(r.map(x => [x.id, x]));
  return [...r.filter(x => x.nft && (all || x.ready && !x.off)).map(x => ({ id: x.id, stars: x.price, e: '🎁', kind: 'json', nft: 1, name: x.name, ...(all && { off: !!x.off, ready: !!x.ready }) })),
    ...l.map(({ file, left, ...g }) => { const x = by.get(g.id); return { ...g, stars: x?.price || g.stars, ...(all && { off: !!x?.off, ready: true, base: g.stars }) }; }).filter((g) => all || !by.get(g.id)?.off)];
}
export async function setToy(env, { id, price: p, off }) {
  id = String(id || ''); const n = price(p); if (!n) return { error: $t`Цена — целое число от 1 до ${MAX}.` };
  if (!(await shop(env, true)).some(x => x.id === id)) return { error: $t('Такого подарка уже нет.') };
  await env.DB.prepare('INSERT INTO shop(id,price,off,created) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET price=?2, off=?3').bind(id, n, off ? 1 : 0, Date.now()).run(); return {};
}
export async function addToy(env, { link, price: p }) {
  const id = /(?:nft\/|slug=|^)([A-Za-z]{3,40}-\d{1,7})(?:[/?#].*)?$/.exec(String(link || '').trim())?.[1], n = price(p);
  if (!id) return { error: $t('Нужна ссылка на коллекционный подарок, например t.me/nft/SnowGlobe-7.') }; if (!n) return { error: $t`Цена — целое число от 1 до ${MAX}.` };
  if (await env.DB.prepare('SELECT 1 FROM shop WHERE id=?').bind(id).first()) return { error: $t('Этот подарок уже есть в списке.') };
  const err = await load(env, id); if (err) return { error: err };
  await env.DB.prepare('INSERT INTO shop(id,price,nft,name,ready,created) VALUES(?,?,1,?,1,?)').bind(id, n, id.replace(/-\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2'), Date.now()).run(); return {};
}
/* Файл оставляем: купленные игрушки продолжают висеть */
export const dropToy = (env, id) => env.DB.prepare('DELETE FROM shop WHERE id=? AND nft=1').bind(String(id || '')).run();
/* Анимацию модели Telegram сам показывает на открытой странице t.me/nft. Берём один раз и храним у себя */
const HOST = /(^|\.)(telegram\.org|t\.me|telesco\.pe|cdn-telegram\.org|fragment\.com)$/;
export async function load(env, id) {
  if (!NFT.test(id)) return $t('Неверная ссылка.'); if (await env.DB.prepare('SELECT 1 FROM gift_files WHERE id=?').bind(id).first()) return null;
  const no = $t('Telegram сейчас не показал этот подарок. Проверьте ссылку или попробуйте через несколько минут.');
  try {
    const h = await (await fetch(`${env.NFT_PAGE || 'https://t.me/nft/'}${id}`, { headers: { 'accept-language': 'en' } })).text();
    const tag = (h.match(/<source\b[^>]*>/g) || []).find(x => x.includes('application/x-tgsticker')), src = (/srcset="([^"]+)"/.exec(tag || '')?.[1] || '').replace(/&amp;/g, '&'); if (!src) return no;
    const u = new URL(src, 'https://t.me/'); if (u.protocol !== 'https:' || !HOST.test(u.hostname)) return no;
    const r = await fetch(u.href); if (!r.ok) return no; let d = new Uint8Array(await r.arrayBuffer());
    if (d[0] === 0x1f && d[1] === 0x8b) d = new Uint8Array(await new Response(new Response(d).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const j = JSON.parse(new TextDecoder().decode(d)); if (!Array.isArray(j.layers) || !j.w) return no; if (d.length >= 19e5) return $t('Анимация слишком тяжёлая. Выберите другой подарок.');
    await env.DB.prepare("INSERT OR IGNORE INTO gift_files(id,type,data) VALUES(?,'application/json',?)").bind(id, d).run(); return null;
  } catch (e) { console.warn('nft', id, e.message); return no; }
}
/* По одному за раз и с паузами: частые запросы Telegram не любит */
export async function loadNext(env) {
  const x = await env.DB.prepare('SELECT id, tries FROM shop WHERE nft=1 AND ready=0 AND next<? ORDER BY next, created LIMIT 1').bind(Date.now()).first(); if (!x) return;
  const err = await load(env, x.id); await env.DB.prepare('UPDATE shop SET ready=?, tries=tries+1, next=? WHERE id=?').bind(err ? 0 : 1, Date.now() + Math.min(360, 5 * 2 ** x.tries) * 6e4, x.id).run();
}
