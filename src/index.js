import { hookSecret, same } from './tg.js';
import { cron } from './engine.js';
import { ensureSetup, onUpdate, botInfo } from './bot.js';
import { api, userbot } from './api.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/tg' && req.method === 'POST') {
        if (!env.BOT_TOKEN || !same(await hookSecret(env), req.headers.get('x-telegram-bot-api-secret-token'))) return new Response('no', { status: 403 });
        await onUpdate(env, await req.json());
        return new Response('ok');
      }
      if (url.pathname.startsWith('/api/')) return await api(env, req, url);
      if (url.pathname.startsWith('/ub/')) return await userbot(env, req, url);
      if (url.pathname === '/health') {
        const b = await botInfo(env);
        return Response.json({ ok: !!env.BOT_TOKEN && !!b.username, token: !!env.BOT_TOKEN, bot: b.username || null, business_mode: !!b.biz, inline_mode: !!b.inline });
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(url.pathname, e.stack || e.message);
      return Response.json({ error: 'Сбой на сервере. Попробуйте ещё раз.' }, { status: 500 });
    }
  },
  async scheduled(ev, env) {
    const min = Math.floor(ev.scheduledTime / 6e4);
    if (await ensureSetup(env, min % 10 === 0) && min % 5 === 0) await cron(env);
  }
};
