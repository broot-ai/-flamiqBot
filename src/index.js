import * as Photos from './photos.js';
import { alive as voiceAlive, lane as voiceLane } from './voice.js';
import { L as $t, lang, guess, speak } from './lang.js';
import { hookSecret, same, esc } from './tg.js';
import { cron, bySlug } from './engine.js';
import { forget, soul, begin } from './soul.js'; import * as Plan from './soulplan.js'; import { probe as soulProbe } from './soulprobe.js';
export { Talk } from './soultalk.js'; export { Line } from './line.js'; export { Studio } from './soulstudio.js';
import { ensureSetup, onUpdate, botInfo, meta, profileUrl } from './bot.js';
import { api } from './api.js';
import { ensurePack } from './emoji.js';
import { ensureStickers } from './stickers.js';
import { ensureKids, ensureHoods, ensureMoods, ensureNames } from './kids.js';
import { step as sendMail } from './mail.js';
import { loadNext } from './shop.js';
import { draw } from './raffle.js';
import { news } from './news.js';
export { Userbot } from './userbot.js';
import { socket } from './city.js'; import { film, SIZES } from './film.js'; import { file as prFile } from './pr.js'; import { probe } from './ai.js';
export { City } from './city.js'; import { socket as villageSocket } from './village.js'; export { Village } from './village.js';

/* Лишние пробелы и переносы при вставке токена не должны ломать бота */
const clean = env => env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env;

/* Страница профиля */
async function profile(env, url) {
  const prof = /^\/u\/([A-Za-z0-9]{10})$/.exec(url.pathname);
    const u = prof && await bySlug(env, prof[1]); if (!u) return new Response($t('Профиль не найден'), { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const name = esc(u.first_name), to = esc(await profileUrl(env, u)), t = $t`${name} держит огонёк в Seriychik`, d = $t('Пишите друг другу каждый день, и он не погаснет');
  return new Response($t`<!doctype html><html lang="${lang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t}</title><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:image" content="${env.PUBLIC_URL}/og.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/style.css"></head><body><main class="empty"><img src="/flame-big.webp" alt="" style="width:min(70vw,300px)"><h1>${t}</h1><p class="dim">${d}</p><a class="btn" style="text-decoration:none" href="${to}">Открыть в Telegram</a></main></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'" } });
}

export default {
  async fetch(req, env, ctx) {
    const later = p => ctx?.waitUntil ? ctx.waitUntil(p) : p;
    env = clean(env);
    const url = new URL(req.url);
    try {
      if (url.pathname === '/tg' && req.method === 'POST') {
        if (!env.BOT_TOKEN || !same(await hookSecret(env), req.headers.get('x-telegram-bot-api-secret-token'))) return new Response('no', { status: 403 });
        { const up = await req.json(); await speak('ru', () => onUpdate(env, up, later)); }
        return new Response('ok');
      }
      if (url.pathname === '/api/city/ws') return await socket(env, req);
      if (url.pathname === '/api/village/ws') return await villageSocket(env, req);
      if (url.pathname.startsWith('/api/')) return await speak(guess(req.headers.get('accept-language')), () => api(env, req, url, later));
      /* «Скачать» в рекламной панели: Telegram просит эти заголовки */
      const ad = /^\/s\/promo\/([a-z]{2,12}(?:-l)?\.(?:jpg|mp4))$/.exec(url.pathname);
      if (ad) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/promo/${ad[1]}`)); if (!r.ok) return new Response($t('Нет такого файла'), { status: 404 }); const h = new Headers(r.headers); h.set('content-disposition', `attachment; filename="seriychik-${ad[1]}"`); h.set('access-control-allow-origin', 'https://web.telegram.org'); return new Response(r.body, { headers: h }); }
      /* То же для картинок на других языках */
      const lf = /^\/s\/get\/((?:l\/(?:en|de|fr)\/)?(?:(?:gif|msg|prem|promo)\/)?([a-z0-9]{2,12}(?:-l)?\.(?:jpg|mp4)))$/.exec(url.pathname);
      if (lf) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/${lf[1]}`)); if (!r.ok) return new Response($t('Нет такого файла'), { status: 404 }); const h = new Headers(r.headers); h.set('content-disposition', `attachment; filename="seriychik-${lf[2]}"`); h.set('access-control-allow-origin', 'https://web.telegram.org'); return new Response(r.body, { headers: h }); }
      /* Страница для авторов роликов живёт в приложении. Старый адрес ведёт туда же */
      if (/^\/tiktok\/?$/.test(url.pathname)) return Response.redirect('https://t.me/SeriychikApp?startapp=go_tiktok', 302);
      const kit = await prFile(env, url.pathname); if (kit) return kit;
      const mv = /^\/s\/film\/([a-z]{2,12})\.mp4$/.exec(url.pathname); if (mv && Object.hasOwn(SIZES, mv[1])) return await film(env, req, mv[1]);
      const pf = /^\/s\/post\/(?:(gif|msg|prem)-)?([a-z0-9]{2,12})\.(jpg|mp4)$/.exec(url.pathname);
      if (pf) { const r = await env.ASSETS.fetch(new Request(`${env.PUBLIC_URL}/${pf[1] ? pf[1] + '/' : ''}${pf[2]}.${pf[3]}`)); if (!r.ok) return new Response($t('Нет такого файла'), { status: 404 }); const h = new Headers(r.headers); h.set('content-disposition', `attachment; filename="seriychik-${pf[2]}.${pf[3]}"`); h.set('access-control-allow-origin', 'https://web.telegram.org'); return new Response(r.body, { headers: h }); }
      const ft = /^\/s\/foto\/([A-Za-z0-9]{24})\.jpg$/.exec(url.pathname); if (ft) return await Photos.file(env, ft[1], url.searchParams.has('dl')) || new Response($t('Этого фото уже нет'), { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      const card = /^\/s\/([A-Za-z0-9]{20})\.jpg$/.exec(url.pathname);
      if (card) {
        const r = await env.DB.prepare('SELECT data FROM cards WHERE id=?').bind(card[1]).first(); if (!r) return new Response($t('Карточка устарела'), { status: 404 });
        return new Response(new Uint8Array(r.data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': 'https://web.telegram.org', ...(url.searchParams.has('dl') && { 'content-disposition': 'attachment; filename="seriychik.jpg"' }) } });
      }
      const gift = /^\/g\/(\d{5,25}|[A-Za-z]{3,40}-\d{1,7})$/.exec(url.pathname);
      if (gift) {
        const { giftFile } = await import('./gifts.js'), x = await giftFile(env, gift[1]); if (!x) return new Response($t('Нет такого подарка'), { status: 404 });
        return new Response(x.data, { headers: { 'content-type': x.type, 'cache-control': 'public, max-age=2592000, immutable', 'x-content-type-options': 'nosniff' } });
      }
      const pic = /^\/b\/(lit|cup|ice|ash)-(\d{1,4})(?:-(en|de|fr))?\.png$/.exec(url.pathname);
      if (pic && Number(pic[2]) <= 3660) {
        const store = globalThis.caches?.default, key = new Request(env.PUBLIC_URL + url.pathname), hit = await store?.match(key); if (hit) return hit;
        const { banner } = await import('./promo.js'), res = new Response(await speak(pic[3], () => banner(env, pic[1], Number(pic[2]))), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff' } });
        if (store) later(store.put(key, res.clone())); return res;
      }
      /* Ссылка на профиль для соцсетей: карточка с превью ведёт в Telegram */
      if (url.pathname.startsWith('/u/')) return await speak(guess(req.headers.get('accept-language')), () => profile(env, url));
      if (url.pathname === '/health') {
        let error = null;
        if (env.BOT_TOKEN && !(await meta(env, 'setup'))) { const r = await ensureSetup(env); if (r !== true) error = r || $t('неизвестная ошибка'); }
        const b = await botInfo(env);
        return Response.json({ ok: !!env.BOT_TOKEN && !!b.username, token: !!env.BOT_TOKEN, bot: b.username || null, business_mode: !!b.biz, inline_mode: !!b.inline, main_app: !!b.app, voice: await voiceAlive(env), voice_backup: await voiceLane(env), error });
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(url.pathname, e.stack || e.message);
      return Response.json({ error: $t('Сбой на сервере. Попробуйте ещё раз.') }, { status: 500 });
    }
  },
  async scheduled(ev, env) {
    env = clean(env);
    const min = Math.floor(ev.scheduledTime / 6e4);
    if (await ensureSetup(env, min % 10 === 0) !== true) return;
    await ensurePack(env).catch(e => console.warn('pack', e.message));
    await ensureStickers(env).catch(e => console.warn('stickers', e.message));
    await ensureKids(env).catch(e => console.warn('kids', e.message));
    await ensureHoods(env).catch(e => console.warn('hoods', e.message));
    await ensureMoods(env).catch(e => console.warn('moods', e.message));
    await ensureNames(env).catch(e => console.warn('names', e.message));
    await sendMail(env).catch(e => console.warn('mail', e.message));
    await news(env).catch(e => console.warn('news', e.message));
    await draw(env).catch(e => console.warn('raffle', e.message));
    await loadNext(env).catch(e => console.warn('shop', e.message));
    if (min % 10 === 0) await forget(env).catch(e => console.warn('soul', e.message));
    await probe(env).catch(e => console.warn('ai', e.message));
    if (min % 5 === 0) await cron(env);
    await env.DB.prepare("INSERT INTO meta(k,v) VALUES('cronbeat',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(String(Date.now())).run();
    /* Дела Серийчика идут последними: если ИИ задумается, огоньки людей не ждут */
    const s = await soul(env).catch(() => ({})); if (s.uid && s.on) { await Plan.due(env, (...a) => begin(env, ...a)).catch(e => console.warn('plan', e.message)); if (min % 10 === 5) { await Plan.round(env, s).catch(e => console.warn('round', e.message)); await Plan.bio(env, s).catch(e => console.warn('bio', e.message)); } }
    await soulProbe(env).catch(e => console.warn('probe', e.message));
  }
};
