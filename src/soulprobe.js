/* Проверка на живом сервере, без переписки с людьми: задание кладут в базу, ответ появляется там же. Собеседник выдуманный, никому ничего не отправляется */
import { speak } from './lang.js';
import * as Soul from './soul.js'; import * as Mind from './soulmind.js'; import * as Studio from './soulstudio.js'; import * as Eyes from './souleyes.js';
export async function probe(env) {
  const r = await env.DB.prepare("SELECT v FROM meta WHERE k='soul:ask'").first(); if (!r) return; await env.DB.prepare("DELETE FROM meta WHERE k='soul:ask'").run(); const b = JSON.parse(r.v), out = {}, t = () => Date.now(), tryIt = async (k, f) => { const a = t(); try { out[k] = { ...await f(), ms: t() - a }; } catch (e) { out[k] = { err: String(e?.message || e).slice(0, 200), ms: t() - a }; } };
  await speak('ru', async () => {
    const s = await Soul.soul(env), h = []; if (b.talk) { out.talk = []; for (const q of b.talk.slice(0, 12)) { const a = t(); h.push({ role: 'user', content: q }); const { x } = await Soul.context(env, s, -1, q, 'ru', b.one || null), d = await Mind.decide(env, s, x, h.slice(-12)); if (d?.text) h.push({ role: 'assistant', content: d.text }); else h.pop(); out.talk.push({ q, d, ms: t() - a }); } }
    if (b.page) await tryIt('page', async () => await Eyes.page(b.page)); if (b.see) await tryIt('see', async () => { const f = await env.ASSETS.fetch(new Request(env.PUBLIC_URL + b.see)); return { t: await Eyes.see(env, [new Uint8Array(await f.arrayBuffer())], 'Это картинка') }; });
    if (b.voice && env.STUDIO) { const go = (p, body) => env.STUDIO.get(env.STUDIO.idFromName('main')).fetch('https://studio' + p, { method: 'POST', body }).then(x => x.json()); await tryIt('voice', async () => { const o = await go('/voice', JSON.stringify({ text: b.voice })); return { err: o.error, sec: o.sec, size: o.ogg?.length, heard: o.ogg && await Eyes.hear(env, o.ogg, o.sec) }; }); await tryIt('note', async () => { const o = await go('/note', JSON.stringify({ text: b.voice, scene: 'snow' })); if (!o.mp4) return { err: o.error }; const l = await go('/look', Buffer.from(o.mp4, 'base64')); return { sec: o.sec, size: o.mp4.length, frames: l.frames?.length, heard: l.audio && await Eyes.hear(env, l.audio, l.sec) }; }); }
  });
  await env.DB.prepare("INSERT INTO meta(k,v) VALUES('soul:out',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify(out)).run();
}
