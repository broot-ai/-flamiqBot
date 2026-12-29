/* Очередь одного собеседника. На каждого человека свой объект: его сообщения обрабатываются строго по порядку, а чужие ему не мешают.
   Человек пишет частями — ждём паузу и отвечаем на всё сразу. Пока ответ готовится, новые сообщения копятся и не ломают разговор */
import { lock, unlock } from './userbot.js';
import * as Soul from './soul.js';
const GAP = 2600, MOST = 11000, TRIES = 3;
export class Talk {
  constructor(ctx, env) { this.st = ctx.storage; this.env = env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env; }
  async fetch(req) {
    const { uid, cid, m } = await req.json(), k = 'q:' + String(m.message_id).padStart(12, '0'); if (await this.st.get('done') >= m.message_id || await this.st.get(k)) return new Response('dup'); /* Telegram иногда присылает одно и то же дважды */
    await this.st.put({ [k]: { at: Date.now(), x: await lock(this.env, { cid, m }) }, uid }); const l = [...(await this.st.list({ prefix: 'q:' })).values()], from = Math.min(...l.map(x => x.at)), long = m.voice || m.photo || m.video_note ? 1200 : 0;
    if (!this.busy) await this.st.setAlarm(Math.min(Date.now() + GAP + long, from + MOST)); return new Response('ok');
  }
  async alarm() {
    const q = await this.st.list({ prefix: 'q:' }), uid = await this.st.get('uid'); if (!q.size || !uid) return; this.busy = true; const keys = [...q.keys()].slice(0, 10), tries = (await this.st.get('tries') || 0) + 1;
    /* Владелец пишет этому человеку сам: ждём, пока он закончит. На что он уже ответил, второй раз не отвечаем */
    const wait = await Soul.paused(this.env, uid); if (wait) { this.busy = false; await this.st.put('held', 1); return this.st.setAlarm(Date.now() + wait + 1000); }
    if (await this.st.get('held')) { await this.st.delete('held'); const mine = await Soul.lastMine(this.env, uid), old = keys.filter(k => q.get(k).at < mine); if (old.length) { await this.st.delete(old); keys.splice(0, keys.length, ...keys.filter(k => !old.includes(k))); await this.st.put('done', Number(old.at(-1).slice(2))); if (!keys.length) { this.busy = false; return; } } }
    const clear = async () => { await this.st.delete(keys); await this.st.put({ done: Number(keys.at(-1).slice(2)), tries: 0 }); }; let gone = false; const commit = async () => { if (!gone) { gone = true; await clear(); } };
    try {
      await this.st.put('tries', tries); if (tries > TRIES) { await Soul.log(this.env, 'reply', { ok: 0, info: 'три попытки не удались' }); await commit(); } else {
        const l = []; for (const k of keys) { const x = await unlock(this.env, q.get(k).x); if (x) l.push(x); } if (l.length) await Soul.handle(this.env, uid, l.at(-1).cid, l.map(x => x.m), commit); await commit(); }
    } catch (e) { await Soul.log(this.env, 'reply', { ok: 0, info: (gone ? 'после отправки: ' : `попытка ${tries}: `) + String(e?.message || e) }); }
    finally { this.busy = false; if ((await this.st.list({ prefix: 'q:', limit: 1 })).size) await this.st.setAlarm(Date.now() + (gone ? 1500 : 4000 * tries)); else await this.st.delete('uid'); }
  }
}
