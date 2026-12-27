import { L as $t, T as $T } from './lang.js';
/* Кофейня, ресторан, цветы и попкорн: цены, счёт в звёздах, выдача, подарок другому игроку */
import { tg, rid } from './tg.js';
import { GOODS, GOOD, isGood, isFlower } from '../public/goods.js';
import { price, MAX } from './shop.js';
const FRESH = 864e5, KEY = k => 'good:' + k;
/* all — для владельца: вместе со скрытым и ценой по умолчанию */
export async function list(env, all) { const by = new Map((await env.DB.prepare("SELECT id, price, off FROM shop WHERE id LIKE 'good:%'").all()).results.map(x => [x.id, x])); return GOODS.map(([k, , name, base]) => { const x = by.get(KEY(k)); return { k, stars: x?.price || base, off: !!x?.off, base, name }; }).filter(x => all || !x.off).map(x => all ? x : { k: x.k, stars: x.stars }); }
export const own = async (env, uid) => Object.fromEntries((await env.DB.prepare('SELECT k, n FROM city_goods WHERE uid=? AND n>0').bind(uid).all()).results.filter(x => isGood(x.k)).map(x => [x.k, x.n]));
export async function state(env, uid) { const g = (await env.DB.prepare('SELECT k, n, ts FROM city_gifts WHERE uid=? ORDER BY ts DESC LIMIT 12').bind(uid).all()).results; return { own: await own(env, uid), list: await list(env), got: g.filter(x => isGood(x.k)).map(x => ({ k: x.k, n: x.n })) }; }
/* Забрать одну штуку. Списание одним запросом: дважды одно и то же не съесть и не подарить */
export const take = async (env, uid, k) => isGood(k) && (await env.DB.prepare('UPDATE city_goods SET n=n-1 WHERE uid=? AND k=? AND n>0').bind(uid, k).run()).meta.changes === 1;
export async function give(env, from, to, k, name) {
  if (!isFlower(k) || from === to || !await take(env, from, k)) return false;
  await env.DB.prepare('INSERT INTO city_gifts(id,uid,k,n,ts) VALUES(?,?,?,?,?)').bind(rid(12), to, k, String(name).slice(0, 40), Date.now()).run(); return true;
}
export async function setPrice(env, { id, price: p, off }) {
  const k = String(id || '').slice(5), n = price(p); if (!isGood(k)) return { error: $t('Такого товара нет.') }; if (!n) return { error: $t`Цена — целое число от 1 до ${MAX}.` };
  await env.DB.prepare('INSERT INTO shop(id,price,off,created) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET price=?2, off=?3').bind(KEY(k), n, off ? 1 : 0, Date.now()).run(); return {};
}
const get = (env, id) => env.DB.prepare('SELECT * FROM goodbuys WHERE id=?').bind(id).first();
export const status = async (env, uid, id) => { const o = await get(env, id); return o?.uid === uid ? o.status : null; };
export async function order(env, me, k, stars) {
  const g = isGood(k) && (await list(env)).find(x => x.k === k); if (!g) return { error: $t('Это сейчас не продаётся.') }; if (stars && stars !== g.stars) return { error: $t('Цена изменилась. Откройте меню заново.') };
  const now = Date.now(); if ((await env.DB.prepare('SELECT COUNT(*) n FROM goodbuys WHERE uid=? AND created>?').bind(me.id, now - 36e5).first()).n >= 60) return { error: $t('Слишком много попыток. Попробуйте через час.') };
  const id = rid(16); await env.DB.prepare('INSERT INTO goodbuys(id,uid,k,stars,created,updated) VALUES(?,?,?,?,?,?)').bind(id, me.id, k, g.stars, now, now).run();
  return { id, bill: { title: $T(GOOD[k].n), description: $t('Покупка в городе Серийчика. Живёт только внутри игры.'), payload: KEY(id), currency: 'XTR', prices: [{ label: $T(GOOD[k].n), amount: g.stars }] } };
}
export const isEat = k => isGood(k) && !isFlower(k);
export const isBill = p => String(p || '').startsWith('good:');
export async function preCheckout(env, q) {
  const o = await get(env, String(q.invoice_payload).slice(5)), no = t => tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: false, error_message: t });
  if (!o || o.uid !== q.from.id || q.currency !== 'XTR' || q.total_amount !== o.stars) return no($t('Счёт не найден. Создайте его заново в игре.'));
  if (o.status !== 'new' || Date.now() - o.created > FRESH) return no($t('Этот счёт уже использован или устарел. Откройте меню ещё раз.'));
  if (!(await list(env)).some(x => x.k === o.k)) return no($t('Это сейчас не продаётся.'));
  return tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: true });
}
export async function onPaid(env, m) {
  const s = m.successful_payment, id = String(s.invoice_payload).slice(5), charge = s.telegram_payment_charge_id, o = await get(env, id), now = Date.now();
  if (o && o.uid === m.from.id) {
    /* Telegram может прислать одно событие дважды: выдаём один раз и лишнего не возвращаем */
    if (o.charge === charge && o.status === 'sent') return;
    if (o.status === 'new') await env.DB.prepare("UPDATE goodbuys SET status='paid', charge=?, updated=? WHERE id=? AND status='new'").bind(charge, now, id).run();
    const p = await get(env, id);
    if (p.charge === charge && p.status === 'paid') { await env.DB.batch([env.DB.prepare("INSERT INTO city_goods(uid,k,n) SELECT uid, k, 1 FROM goodbuys WHERE id=? AND status='paid' ON CONFLICT(uid,k) DO UPDATE SET n=n+1").bind(id), env.DB.prepare("UPDATE goodbuys SET status='sent', updated=? WHERE id=? AND status='paid'").bind(now, id)]); return; }
    if (p.charge === charge && p.status === 'sent') return;
  }
  /* Оплата без товара: звёзды возвращаем */
  const r = await tg(env, 'refundStarPayment', { user_id: m.from.id, telegram_payment_charge_id: charge });
  if (!r.ok && !/ALREADY_REFUNDED/i.test(r.description || '')) throw new Error('refund: ' + r.description);
}
