import { L as $t } from './lang.js';
import { tg, say, rid, esc, app, tell } from './tg.js';
import * as E from './engine.js';
import * as M from './msgs.js';
import { give } from './points.js';
import { meta } from './bot.js';
import { shop } from './shop.js';
/* Два вида покупки. Подарок другу: человек платит звёздами боту, бот тут же отправляет настоящий подарок Telegram.
   Игрушка на ёлку (tree=1): висит только на ёлке в Seriychik, звёзды остаются на балансе бота, в профиль ничего не уходит.
   Заказ идёт по шагам: new → paid → sending → sent. Не вышло — refund → refunded.
   Если Telegram не ответил, подарок мог уйти: статус check, решает владелец, второй раз сами не шлём и звёзды не возвращаем. */
const LIVE = 30 * 6e4, FRESH = 864e5;
const set = (env, id, from, to) => env.DB.prepare('UPDATE gifts SET status=?, updated=? WHERE id=? AND status=?').bind(to, Date.now(), id, from).run().then(r => r.meta.changes === 1);
export const getGift = (env, id) => env.DB.prepare('SELECT * FROM gifts WHERE id=?').bind(id).first();

export async function catalog(env, fresh) {
  const c = JSON.parse(await meta(env, 'gifts') || 'null'); if (c && !fresh && Date.now() - c.at < LIVE) return c.l;
  const r = await tg(env, 'getAvailableGifts'); if (!r.ok) return c?.l || [];
  /* Подарки только для Premium и распроданные не показываем */
  const l = (r.result.gifts || []).filter(g => !g.is_premium && g.remaining_count !== 0 && g.personal_remaining_count !== 0)
    .map(g => ({ id: g.id, stars: g.star_count, e: g.sticker?.emoji || '🎁', file: g.sticker?.file_id, kind: g.sticker?.is_animated ? 'json' : g.sticker?.is_video ? 'webm' : 'webp', ...(g.total_count && { left: g.remaining_count }) }));
  await env.DB.prepare("INSERT INTO meta(k,v) VALUES('gifts',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify({ at: Date.now(), l })).run();
  return l;
}
/* Анимация подарка. Прямую ссылку Telegram отдавать нельзя: в ней токен бота */
export async function giftFile(env, id) {
  const hit = await env.DB.prepare('SELECT type, data FROM gift_files WHERE id=?').bind(id).first(); if (hit) return { type: hit.type, data: new Uint8Array(hit.data) };
  const g = (await catalog(env)).find(x => x.id === id); if (!g?.file) return null;
  const f = await tg(env, 'getFile', { file_id: g.file }); if (!f.ok) return null;
  const r = await fetch(`${env.TG_API || 'https://api.telegram.org'}/file/bot${env.BOT_TOKEN}/${f.result.file_path}`).catch(() => null); if (!r?.ok) return null;
  /* .tgs — это сжатый Lottie: распаковываем здесь, чтобы открывалось в любой версии Telegram */
  const body = g.kind === 'json' ? r.body.pipeThrough(new DecompressionStream('gzip')) : r.body, data = new Uint8Array(await new Response(body).arrayBuffer());
  const type = { json: 'application/json', webm: 'video/webm', webp: 'image/webp' }[g.kind];
  if (data.length < 19e5) await env.DB.prepare('INSERT OR IGNORE INTO gift_files(id,type,data) VALUES(?,?,?)').bind(id, type, data).run();
  return { type, data };
}

/* t — игрушка на ёлку: { peer, a, y, anon }. Тогда общий огонёк не нужен */
export async function order(env, me, f, gift, text = '', t = null) {
  const g = (await (t ? shop(env) : catalog(env))).find(x => x.id === gift); if (!g) return { error: $t('Этот подарок закончился. Выберите другой.') };
  if (t?.stars && t.stars !== g.stars) return { error: $t('Цена изменилась. Откройте ёлку заново.') };
  const p = t ? t.peer : await E.getUser(env, E.other(f, me.id)); if (!p) return { error: $t('Друг удалил аккаунт в Seriychik.') };
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM gifts WHERE uid=? AND created>?').bind(me.id, Date.now() - 36e5).first(); if (n.n >= 40) return { error: $t('Слишком много попыток. Попробуйте через час.') };
  const id = rid(16), now = Date.now(); text = [...String(text || '').replace(/\s+/g, ' ').trim()].slice(0, 80).join('');
  await env.DB.prepare('INSERT INTO gifts(id,uid,peer,flame,gift,stars,text,created,updated,tree,anon,a,y,e,kind) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, me.id, p.id, f?.id || '', g.id, g.stars, text, now, now, t ? 1 : 0, t?.anon ? 1 : 0, t?.a ?? null, t?.y ?? null, g.e, g.kind).run();
  const to = p.first_name || $t('друга'), bonus = p.id === me.id ? '' : $t` Вам +${g.stars} к очкам наград.`, bill = t ? { title: $t('Игрушка на ёлку'), description: $t`${g.e} Повиснет на ёлке: ${to}. Висит только на ёлке, в профиле Telegram не отображается.${bonus}`.slice(0, 255), payload: 'gift:' + id, currency: 'XTR', prices: [{ label: $t('Игрушка ') + g.e, amount: g.stars }] } : { title: $t('Подарок для друга'), description: $t`${g.e} Получит ${to}.${bonus} Не дойдёт — звёзды вернутся.`.slice(0, 255), payload: 'gift:' + id, currency: 'XTR', prices: [{ label: $t('Подарок ') + g.e, amount: g.stars }] };
  return { id, bill };
}
/* Последняя проверка перед оплатой: Telegram ждёт ответа 10 секунд */
export async function preCheckout(env, q) {
  const o = await getGift(env, String(q.invoice_payload).replace('gift:', '')), no = t => tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: false, error_message: t });
  if (!o || o.uid !== q.from.id || q.currency !== 'XTR' || q.total_amount !== o.stars) return no($t('Счёт не найден. Создайте его заново в приложении.'));
  if (o.status !== 'new' || Date.now() - o.created > FRESH) return no($t('Этот счёт уже использован или устарел. Выберите подарок ещё раз.'));
  if (o.tree) return await E.getUser(env, o.peer) ? tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: true }) : no($t('Хозяин ёлки удалил аккаунт.'));
  const g = (await catalog(env, true)).find(x => x.id === o.gift); if (!g || g.stars !== o.stars) return no($t('Подарок закончился или сменил цену. Выберите другой.'));
  return tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: true });
}
export async function onPaid(env, m) {
  const s = m.successful_payment, id = String(s.invoice_payload).replace('gift:', ''), charge = s.telegram_payment_charge_id;
  const o = await getGift(env, id);
  if (o && o.uid === m.from.id) {
    const r = await env.DB.prepare("UPDATE gifts SET status='paid', charge=?, updated=? WHERE id=? AND status='new'").bind(charge, Date.now(), id).run();
    if (r.meta.changes || o.charge === charge) return deliver(env, id);
  }
  /* Счёт оплатили второй раз: лишнее возвращаем */
  const r = await tg(env, 'refundStarPayment', { user_id: m.from.id, telegram_payment_charge_id: charge });
  if (!r.ok && !/ALREADY_REFUNDED/i.test(r.description || '')) throw new Error('refund: ' + r.description);
}
/* Игрушка просто появляется на ёлке: Telegram-подарок не покупаем */
async function hang(env, o) {
  const p = await E.getUser(env, o.peer); if (!p) return await set(env, o.id, 'paid', 'refund') && refund(env, o.id);
  if (o.uid !== o.peer) await give(env, o.uid, 'g:' + o.id, o.stars); if (!await set(env, o.id, 'paid', 'sent') || o.uid === o.peer) return;
  const A = (...x) => app(env, ...x); if (!p.blocked) await say(env, p.id, async () => [M.toyHung(A, o.anon ? $t('Тайный друг') : (await E.getUser(env, o.uid))?.first_name, o)]);
  return say(env, o.uid, () => [M.toySent(A, p.first_name, o)]);
}
const cut = s => [...s].slice(0, 128).join('');
export async function deliver(env, id) {
  const o = await getGift(env, id); if (o?.tree) return o.status === 'paid' ? hang(env, o) : undefined;
  if (!await set(env, id, 'paid', 'sending')) return;
  const me = await E.getUser(env, o.uid), name = [...(me?.first_name || $t('Друг'))].slice(0, 40).join('');
  const r = await tg(env, 'sendGift', { user_id: o.peer, gift_id: o.gift, text: cut(o.text ? `${name}: ${o.text}` : $t`От ${name} 🔥`) }), A = (...x) => app(env, ...x);
  if (r.ok) {
    await set(env, id, 'sending', 'sent'); if (o.uid !== o.peer) await give(env, o.uid, 'g:' + id, o.stars);
    return say(env, o.uid, async () => [M.giftSent(A, (await E.getUser(env, o.peer))?.first_name, o.stars)]);
  }
  if (r.error_code === 429) return set(env, id, 'sending', 'paid');
  if (!r.error_code || r.error_code >= 500) return doubt(env, id);
  await set(env, id, 'sending', 'refund'); if (/BALANCE_TOO_LOW|not enough/i.test(r.description || '')) await tell(env, () => [$t('<b>Подарок не ушёл: на балансе бота мало звёзд</b>\n\nПокупателю звёзды возвращаются.')]);
  return refund(env, id);
}
async function doubt(env, id) {
  if (!await set(env, id, 'sending', 'check')) return; const o = await getGift(env, id);
  const card = async () => M.giftDoubt(o, (await E.getUser(env, o.uid))?.first_name, (await E.getUser(env, o.peer))?.first_name), own = Number(env.ADMIN_ID);
  await say(env, own, async () => [await card()]);
  await tell(env, async () => { const m = await card(); return [{ c: m.c.filter(x => !Array.isArray(x)) }]; }, undefined, own); /* администраторы видят, но деньгами распоряжается владелец: у них без кнопок */
}
/* Решение владельца по спорному заказу */
export async function settleGift(env, id, ok) {
  if (ok) { if (!await set(env, id, 'check', 'sent')) return false; const o = await getGift(env, id); if (o.uid !== o.peer) await give(env, o.uid, 'g:' + id, o.stars); return true; }
  if (!await set(env, id, 'check', 'refund')) return false; await refund(env, id); return true;
}
async function refund(env, id) {
  const o = await getGift(env, id), r = await tg(env, 'refundStarPayment', { user_id: o.uid, telegram_payment_charge_id: o.charge });
  if (!r.ok && !/ALREADY_REFUNDED/i.test(r.description || '')) return; /* повторит расписание */
  if (await set(env, id, 'refund', 'refunded')) await say(env, o.uid, async () => [M.giftBack((...x) => app(env, ...x), (await E.getUser(env, o.peer))?.first_name, o.stars)]);
}
export async function giftCron(env) {
  const now = Date.now(), l = async (s, t) => (await env.DB.prepare('SELECT id FROM gifts WHERE status=? AND updated<? LIMIT 20').bind(s, now - t).all()).results;
  for (const x of await l('paid', 6e4)) await deliver(env, x.id);
  for (const x of await l('sending', 5 * 6e4)) await doubt(env, x.id);
  for (const x of await l('refund', 6e4)) await refund(env, x.id);
  await env.DB.prepare("DELETE FROM gifts WHERE status='new' AND created<?").bind(now - 3 * FRESH).run();
}
