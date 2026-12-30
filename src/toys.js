import { L as $t, T as $T } from './lang.js';
/* Игрушки Серийчика: витрина, счёт в звёздах, выдача и та, что сейчас рядом с персонажем */
import { tg, say, rid, app } from './tg.js';
import * as M from './msgs.js';
import { TOYS, TOY, isToy } from '../public/toylist.js';
import { price, MAX } from './shop.js';
const FRESH = 864e5, KEY = k => 'toy:' + k;
const rows = async env => new Map((await env.DB.prepare("SELECT id, price, off FROM shop WHERE id LIKE 'toy:%'").all()).results.map(x => [x.id, x]));
/* all — для владельца: вместе со скрытыми и ценой по умолчанию */
export async function list(env, all) { const by = await rows(env); return TOYS.map(([k, name, , base]) => { const x = by.get(KEY(k)); return { k, stars: x?.price || base, off: !!x?.off, base, name }; }).filter(x => all || !x.off).map(x => all ? x : { k: x.k, stars: x.stars }); }
export const worn = async (env, uid) => { const k = (await env.DB.prepare('SELECT k FROM toys WHERE uid=? AND worn=1').bind(uid).first())?.k; return isToy(k) ? k : null; };
/* Общие игрушки огонька: видят только двое. Купленная на двоих остаётся в огоньке, личную с полки хозяин может забрать */
const put = (env, id, k) => env.DB.prepare('UPDATE flames SET toy=?2, notoy=0 WHERE id=?1').bind(id, k);
const hasIn = (env, id, k) => env.DB.prepare('SELECT 1 FROM flametoys WHERE flame=? AND k=?').bind(id, k).first();
const active = (env, id, uid) => env.DB.prepare("SELECT * FROM flames WHERE id=?1 AND status='active' AND (a=?2 OR b=?2)").bind(id, uid).first();
export async function shared(env, uid, id) {
  const f = await active(env, id, uid); if (!f) return null; const l = (await env.DB.prepare('SELECT k, uid, own FROM flametoys WHERE flame=? ORDER BY ts').bind(id).all()).results.filter(x => isToy(x.k)), me = await mine(env, uid);
  return { id, own: l.map(x => x.k), back: l.filter(x => x.own && x.uid === uid).map(x => x.k), on: isToy(f.toy) ? f.toy : null, ghost: !f.notoy, shelf: me.own, list: await list(env) };
}
/* k — поставить общую, личную с полки (станет общей) или null — убрать */
export async function place(env, uid, id, k) {
  if (!await active(env, id, uid)) return null; if (k === null) await env.DB.prepare('UPDATE flames SET toy=NULL WHERE id=?').bind(id).run();
  else { if (!isToy(k)) return { error: $t('Такой игрушки нет.') };
    if (!await hasIn(env, id, k)) { const now = Date.now(); const [r] = await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO flametoys(flame,k,uid,own,ts) SELECT ?1, k, uid, 1, ?4 FROM toys WHERE uid=?2 AND k=?3').bind(id, uid, k, now), env.DB.prepare('DELETE FROM toys WHERE uid=?2 AND k=?3 AND EXISTS(SELECT 1 FROM flametoys WHERE flame=?1 AND k=?3 AND uid=?2 AND own=1 AND ts=?4)').bind(id, uid, k, now)]); if (!r.meta.changes) return { error: $t('Этой игрушки у вас ещё нет.') }; }
    await put(env, id, k).run(); }
  return shared(env, uid, id);
}
/* Забрать свою личную обратно на полку */
export async function takeBack(env, uid, id, k) {
  if (!await active(env, id, uid)) return null; if (!isToy(k) || !await env.DB.prepare('SELECT 1 FROM flametoys WHERE flame=? AND k=? AND uid=? AND own=1').bind(id, k, uid).first()) return { error: $t('Эту игрушку забрать нельзя: она общая.') };
  if (await has(env, uid, k)) return { error: $t('Такая игрушка уже лежит у вас на полке.') };
  await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO toys(uid,k,ts,worn) VALUES(?,?,?,0)').bind(uid, k, Date.now()), env.DB.prepare('DELETE FROM flametoys WHERE flame=? AND k=? AND uid=? AND own=1').bind(id, k, uid), env.DB.prepare('UPDATE flames SET toy=NULL WHERE id=? AND toy=?').bind(id, k)]); return shared(env, uid, id);
}
/* «Не хотим игрушку»: силуэт прячется у обоих */
export async function ghost(env, uid, id, on) { if (!await active(env, id, uid)) return null; await env.DB.prepare('UPDATE flames SET notoy=? WHERE id=?').bind(on ? 0 : 1, id).run(); return shared(env, uid, id); }
export async function mine(env, uid) { const l = (await env.DB.prepare('SELECT k, worn FROM toys WHERE uid=? ORDER BY ts').bind(uid).all()).results.filter(x => isToy(x.k)); return { own: l.map(x => x.k), on: l.find(x => x.worn)?.k || null }; }
export const state = async (env, uid) => ({ ...await mine(env, uid), list: await list(env) });
export async function wear(env, uid, k) {
  if (k !== null && !(isToy(k) && await env.DB.prepare('SELECT 1 FROM toys WHERE uid=? AND k=?').bind(uid, k).first())) return { error: $t('Этой игрушки у вас ещё нет.') };
  await env.DB.prepare('UPDATE toys SET worn=(k=?2) WHERE uid=?1').bind(uid, k || '').run(); return mine(env, uid);
}
export async function setPrice(env, { id, price: p, off }) {
  const k = String(id || '').slice(4), n = price(p); if (!isToy(k)) return { error: $t('Такой игрушки нет.') }; if (!n) return { error: $t`Цена — целое число от 1 до ${MAX}.` };
  await env.DB.prepare('INSERT INTO shop(id,price,off,created) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET price=?2, off=?3').bind(KEY(k), n, off ? 1 : 0, Date.now()).run(); return {};
}
const get = (env, id) => env.DB.prepare('SELECT * FROM toybuys WHERE id=?').bind(id).first(), has = (env, uid, k) => env.DB.prepare('SELECT 1 FROM toys WHERE uid=? AND k=?').bind(uid, k).first();
export const status = async (env, uid, id) => { const o = await get(env, id); return o?.uid === uid ? o.status : null; };
export async function order(env, me, k, stars, chat, flame = null) {
  const g = isToy(k) && (await list(env)).find(x => x.k === k); if (!g) return { error: $t('Эту игрушку сейчас нельзя купить.') };
  if (flame ? await hasIn(env, flame, k) : await has(env, me.id, k)) return { error: $t('Эта игрушка уже ваша.') }; if (stars && stars !== g.stars) return { error: $t('Цена изменилась. Откройте магазин заново.') };
  const now = Date.now(); if ((await env.DB.prepare('SELECT COUNT(*) n FROM toybuys WHERE uid=? AND created>?').bind(me.id, now - 36e5).first()).n >= 40) return { error: $t('Слишком много попыток. Попробуйте через час.') };
  const id = rid(16); await env.DB.prepare('INSERT INTO toybuys(id,uid,k,stars,chat,created,updated,flame) VALUES(?,?,?,?,?,?,?,?)').bind(id, me.id, k, g.stars, chat ? 1 : 0, now, now, flame).run();
  return { id, bill: { title: $T(TOY[k].n), description: flame ? $t('Общая игрушка для вас и друга. Стоит рядом с Серийчиком в худи только в вашем огоньке, в профиле Telegram не отображается.') : $t('Игрушка для Серийчика в худи. Живёт только в Seriychik, в профиле Telegram не отображается.'), payload: KEY(id), currency: 'XTR', prices: [{ label: TOY[k].n, amount: g.stars }] } };
}
export const isBill = p => String(p || '').startsWith('toy:');
/* Последняя проверка перед оплатой */
export async function preCheckout(env, q) {
  const o = await get(env, String(q.invoice_payload).slice(4)), no = t => tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: false, error_message: t });
  if (!o || o.uid !== q.from.id || q.currency !== 'XTR' || q.total_amount !== o.stars) return no($t('Счёт не найден. Создайте его заново в приложении.'));
  if (o.status !== 'new' || Date.now() - o.created > FRESH) return no($t('Этот счёт уже использован или устарел. Откройте магазин ещё раз.'));
  if (o.flame && !await active(env, o.flame, o.uid)) return no($t('Этот огонёк завершён, игрушку некуда поставить.'));
  if (o.flame ? await hasIn(env, o.flame, o.k) : await has(env, o.uid, o.k)) return no($t('Эта игрушка уже ваша.'));
  if (!(await list(env)).some(x => x.k === o.k)) return no($t('Эту игрушку сейчас нельзя купить.'));
  return tg(env, 'answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: true });
}
export async function onPaid(env, m) {
  const s = m.successful_payment, id = String(s.invoice_payload).slice(4), charge = s.telegram_payment_charge_id, o = await get(env, id), now = Date.now();
  const set = (to, from) => env.DB.prepare('UPDATE toybuys SET status=?, charge=?, updated=? WHERE id=? AND status=?').bind(to, charge, now, id, from).run();
  if (o && o.uid === m.from.id) {
    /* Telegram может прислать одно событие дважды: выдаём один раз и лишнего не возвращаем */
    if (o.charge === charge && o.status === 'sent') return;
    if (o.status === 'new') await set('paid', 'new');
    const p = await get(env, id);
    if (p.charge === charge && p.status === 'paid') {
      if (o.flame) {
        /* Общая: выдаём, только если огонёк горит и такой игрушки в нём ещё нет (друг мог купить её секундой раньше) */
        await env.DB.batch([env.DB.prepare("UPDATE toybuys SET status=CASE WHEN EXISTS(SELECT 1 FROM flametoys WHERE flame=?1 AND k=?2) OR NOT EXISTS(SELECT 1 FROM flames WHERE id=?1 AND status='active') THEN 'refund' ELSE 'sent' END, updated=?3 WHERE id=?4 AND status='paid'").bind(o.flame, o.k, now, id),
          env.DB.prepare("INSERT OR IGNORE INTO flametoys(flame,k,uid,own,ts) SELECT flame, k, uid, 0, ?2 FROM toybuys WHERE id=?1 AND status='sent'").bind(id, now), env.DB.prepare("UPDATE flames SET toy=?2, notoy=0 WHERE id=?1 AND EXISTS(SELECT 1 FROM toybuys WHERE id=?3 AND status='sent')").bind(o.flame, o.k, id)]);
        if ((await get(env, id)).status === 'sent') { if (o.chat) await say(env, o.uid, () => [M.toyMine((...x) => app(env, ...x), $T(TOY[o.k].n), 1)]); return; }
      } else {
      /* Обе записи одним действием: сбой посередине не оставит ни игрушку без счёта, ни счёт без игрушки */
      await env.DB.batch([env.DB.prepare("UPDATE toybuys SET status=CASE WHEN EXISTS(SELECT 1 FROM toys WHERE uid=?1 AND k=?2) THEN 'refund' ELSE 'sent' END, updated=?3 WHERE id=?4 AND status='paid'").bind(o.uid, o.k, now, id), env.DB.prepare('INSERT OR IGNORE INTO toys(uid,k,ts,worn) VALUES(?,?,?,0)').bind(o.uid, o.k, now)]);
      if ((await get(env, id)).status === 'sent') { await wear(env, o.uid, o.k); if (o.chat) await say(env, o.uid, () => [M.toyMine((...x) => app(env, ...x), $T(TOY[o.k].n))]); return; }
      }
      /* status refund: такую игрушку успели купить по другому счёту */
    }
  }
  /* Оплата без игрушки: звёзды возвращаем */
  const r = await tg(env, 'refundStarPayment', { user_id: m.from.id, telegram_payment_charge_id: charge });
  if (!r.ok && !/ALREADY_REFUNDED/i.test(r.description || '')) throw new Error('refund: ' + r.description);
  await set('refunded', 'refund');
}
