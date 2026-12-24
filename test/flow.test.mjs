import test from 'node:test'; import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs';
import worker from '../src/index.js'; import * as E from '../src/engine.js'; import { hmac, hex, hookSecret } from '../src/tg.js'; import { ensureSetup } from '../src/bot.js';

function d1() {
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...a).changes) } }) });
  return { prepare: s => st(s), batch: async l => { const r = []; for (const x of l) r.push(await x.run()); return r; }, raw: db };
}
const real = Date.now; let clock;
const at = s => { clock = Date.parse(s); Date.now = () => clock; };
function mk() {
  const calls = [], conn = { id: 'C1', user: { id: 1, first_name: 'Аня', last_name: 'Ким' }, is_enabled: true, rights: { can_edit_name: true } };
  globalThis.fetch = async (u, o) => { const m = String(u).split('/').pop(), b = JSON.parse(o.body); calls.push([m, b]);
    let result = true; if (m === 'getMe') result = { username: 'testbot', can_connect_to_business: true }; if (m === 'getBusinessConnection') result = structuredClone(conn);
    if (m === 'setBusinessAccountName') { conn.user.first_name = b.first_name; conn.user.last_name = b.last_name; } return Response.json({ ok: true, result }); };
  const env = { DB: d1(), BOT_TOKEN: '1:T', PUBLIC_URL: 'https://x.test', ADMIN_ID: '1', APP_NAME: 'F' }; let uid = 0;
  const hook = async (up, id) => (await worker.fetch(new Request('https://x.test/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await hookSecret(env) }, body: JSON.stringify({ update_id: id ?? ++uid, ...up }) }), env)).status;
  const api = async (id, path, body, name = 'U' + id) => { const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: name }) });
    p.set('hash', hex(await hmac(await hmac('WebAppData', env.BOT_TOKEN), [...p].map(([k, v]) => k + '=' + v).sort().join('\n'))));
    const r = await worker.fetch(new Request('https://x.test/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-init-data': p.toString() }, body: body && JSON.stringify(body) }), env); return { s: r.status, ...(await r.json()) }; };
  const pair = async () => { await ensureSetup(env); const a = await api(1, 'me'); const t = a.link.split('i_')[1]; return (await api(2, 'accept', { t })).id; };
  const biz = (from, chat, extra = {}) => hook({ business_message: { business_connection_id: 'C1', from: { id: from }, chat: { id: chat, type: 'private' }, date: Math.floor(clock / 1000), text: 'секрет', ...extra } });
  return { env, calls, conn, hook, api, pair, biz, f: id => E.getFlame(env, id) };
}
test('подпись, вебхук и чужой доступ', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair();
  const r = await worker.fetch(new Request('https://x.test/api/me', { headers: { 'x-init-data': 'user=%7B%22id%22%3A1%7D&hash=aa' } }), t.env); assert.equal(r.status, 401);
  assert.equal((await worker.fetch(new Request('https://x.test/tg', { method: 'POST', body: '{}' }), t.env)).status, 403);
  assert.equal((await t.api(3, 'flame?id=' + id)).s, 404); assert.equal((await t.api(3, 'checkin', { id })).s, 404);
});
test('создание: первый день, без дублей и самоприглашения', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); assert.equal((await t.f(id)).streak, 1); assert.equal(await t.pair(), id);
  const a = await t.api(1, 'me'); assert.equal((await t.api(1, 'accept', { t: a.link.split('i_')[1] })).s, 400);
  await t.api(1, 'link', {}); assert.equal((await t.api(3, 'accept', { t: a.link.split('i_')[1] })).s, 404);
});
test('день засчитывается один раз и только от обоих', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); at('2026-12-26T10:00:00Z');
  await t.api(1, 'checkin', { id }); await t.api(1, 'checkin', { id }); assert.equal((await t.f(id)).streak, 1);
  await Promise.all([t.api(2, 'checkin', { id }), t.api(2, 'checkin', { id })]); assert.equal((await t.f(id)).streak, 2);
});
test('пропуск: заморозка, затем потеря', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); at('2026-12-27T10:00:00Z'); await E.cron(t.env); let f = await t.f(id); assert.deepEqual([f.streak, f.freezes], [1, 0]);
  await E.cron(t.env); assert.equal((await t.f(id)).streak, 1);
  at('2026-12-28T10:00:00Z'); await E.cron(t.env); f = await t.f(id); assert.equal(f.streak, 0);
  await t.api(1, 'checkin', { id }); await t.api(2, 'checkin', { id }); f = await t.f(id); assert.equal(f.streak, 1);
});
test('граница дня идёт по поясу огонька, перевод часов не ломает день', async () => {
  assert.equal(E.local(Date.parse('2026-12-25T20:59:00Z'), 'Europe/Moscow').day + 1, E.local(Date.parse('2026-12-25T21:00:00Z'), 'Europe/Moscow').day);
  const B = 'Europe/Berlin', d = s => E.local(Date.parse(s), B).day; assert.equal(d('2026-03-29T21:59:00Z') - d('2026-03-28T23:00:00Z'), 0); assert.equal(d('2026-03-29T22:00:00Z') - d('2026-03-28T23:00:00Z'), 1);
});
test('Business: переписка обоих засчитывается, автоответы и повторы нет', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); await t.hook({ business_connection: t.conn }); at('2026-12-26T10:00:00Z');
  await t.biz(1, 2, { is_from_offline: true }); await t.biz(1, 2, { sender_business_bot: { id: 9 } }); await t.biz(2, 2); assert.equal((await t.f(id)).streak, 1);
  await t.biz(1, 2); await t.biz(1, 2); await t.biz(2, 2); assert.equal((await t.f(id)).streak, 2);
  const dump = ['activity', 'events', 'biz', 'users', 'updates'].map(x => JSON.stringify(t.env.DB.raw.prepare('SELECT * FROM ' + x).all())).join(); assert.ok(!dump.includes('секрет'));
});
test('огонёк в имени: ставится, растёт, снимается, имя цело', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); assert.ok((await t.api(1, 'settings', { show_name: true })).warn);
  await t.hook({ business_connection: t.conn }); await t.api(1, 'settings', { show_name: true }); assert.equal(t.conn.user.last_name, 'Ким 🔥1');
  at('2026-12-26T10:00:00Z'); await t.biz(1, 2); await t.biz(2, 2); assert.equal(t.conn.user.last_name, 'Ким 🔥2');
  await t.api(1, 'settings', { show_name: false }); assert.equal(t.conn.user.last_name, 'Ким');
  t.conn.rights = {}; assert.match((await t.api(1, 'settings', { show_name: true })).warn, /Разрешите/); assert.equal((await t.api(1, 'me')).me.show_name, false);
});
test('награды за 3 и 7 дней выдаются один раз, заморозка за неделю', async () => {
  at('2026-12-01T10:00:00Z'); const t = mk(); const id = await t.pair();
  for (let d = 2; d <= 7; d++) { at(`2026-12-0${d}T10:00:00Z`); await t.api(1, 'checkin', { id }); await t.api(2, 'checkin', { id }); }
  assert.equal((await t.f(id)).freezes, 2); assert.deepEqual((await t.api(1, 'me')).awards.map(x => x.n), [3, 7]);
});
test('напоминание приходит один раз и только тому, кто не отметился', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); at('2026-12-26T17:05:00Z'); await t.api(1, 'checkin', { id }); t.calls.length = 0;
  await E.cron(t.env); await E.cron(t.env); const m = t.calls.filter(c => c[0] === 'sendMessage'); assert.equal(m.length, 1); assert.equal(m[0][1].chat_id, 2);
});
test('команды, кнопки, inline, повтор события', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); await ensureSetup(t.env); const msg = (id, text) => ({ message: { chat: { id, type: 'private' }, from: { id, first_name: 'U' + id }, text } });
  for (const c of ['/start', '/help', '/flames', '/create', '/business', '/userbot', '/privacy', '/stats']) assert.equal(await t.hook(msg(1, c)), 200);
  const tok = (await t.api(1, 'me')).link.split('i_')[1]; await t.hook(msg(2, '/start i_' + tok), 900); const n = t.calls.length; await t.hook(msg(2, '/start i_' + tok), 900); assert.equal(t.calls.length, n);
  assert.equal(t.calls.at(-1)[1].reply_markup.inline_keyboard[0][0].callback_data, 'ac:' + tok);
  await t.hook({ callback_query: { id: 'q', from: { id: 2, first_name: 'Б' }, data: 'ac:' + tok, message: { message_id: 5, chat: { id: 2 } } } }); assert.ok(await E.pairFlame(t.env, 1, 2));
  await t.hook({ inline_query: { id: 'i', from: { id: 1, first_name: 'А' }, query: '' } }); assert.equal(t.calls.at(-1)[1].results.length, 2);
});
test('userbot: ключ видит только свои огоньки и отмечает только себя', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); const id = await t.pair(); const { key } = await t.api(1, 'ubkey', {}); at('2026-12-26T10:00:00Z');
  const ub = (p, body, k = key) => worker.fetch(new Request('https://x.test/ub/' + p, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + k }, body: body && JSON.stringify(body) }), t.env);
  assert.equal((await ub('flames', null, 'flq_x')).status, 401); assert.deepEqual((await (await ub('flames')).json()).flames, [{ peer: 2, streak: 1 }]);
  await ub('sent', { peer: 2, date: clock / 1000 }); assert.equal((await t.f(id)).streak, 1); await t.api(2, 'checkin', { id }); assert.equal((await t.f(id)).streak, 2);
});
test('удаление аккаунта стирает всё', async () => {
  at('2026-12-25T10:00:00Z'); const t = mk(); await t.pair(); await t.api(1, 'delete', {});
  for (const [q] of [['SELECT * FROM users WHERE id=1'], ['SELECT * FROM flames'], ['SELECT * FROM activity'], ['SELECT * FROM awards WHERE uid=1']]) assert.equal(t.env.DB.raw.prepare(q).all().length, 0); Date.now = real;
});
