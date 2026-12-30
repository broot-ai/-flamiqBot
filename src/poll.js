import { L as $t, speak } from './lang.js';
/* Опрос «Откуда вы о нас узнали?»: уходит через обычную рассылку, голос — одно нажатие. Администраторы видят только числа, без имён */
import { tg, rid, esc } from './tg.js';
import * as Mail from './mail.js';
const ID = 'src', META = 'poll:' + ID;
/* Ключ — часть кнопки, менять нельзя: по нему посчитаны голоса */
const OPT = [['story', () => $t('У друга в сторис'), '👥'], ['tgch', () => $t('Telegram-каналы'), '📢'], ['insta', () => 'Instagram', '📸'], ['tiktok', () => 'TikTok', '🎵'], ['other', () => $t('Другое'), '💬']];
const ask = () => $t('<b>Откуда вы о нас узнали?</b> 👋\n\nВыберите один ответ, это одно нажатие. Так мы поймём, где нас чаще находят.');
const get = async (env, k) => JSON.parse((await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v || '{}'), put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, JSON.stringify(v)).run();
const body = other => ({ text: ask(), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [...OPT.filter(([k]) => k !== 'other' || other).map(([k, t, e]) => [{ text: `${e} ${t()}`, callback_data: `pl:${ID}:${k}` }]), [{ text: $t('Не присылать такое'), callback_data: 'nm:1' }]] } });
/* Проба себе. Всем потом уйдёт ровно это письмо, каждому на его языке */
export async function draft(env, uid, other) {
  const b = speak('ru', () => body(other)), tr = Object.fromEntries(['en', 'de', 'fr'].map(l => [l, speak(l, () => body(other))])), r = await tg(env, 'sendMessage', { chat_id: uid, ...b });
  if (!r.ok) return { error: r.error_code === 403 ? $t('Сначала откройте чат с ботом и нажмите «Запустить».') : $t('Telegram не принял сообщение: ') + esc(String(r.description || '').slice(0, 140)) };
  const id = rid(12); await env.DB.batch([env.DB.prepare("DELETE FROM mailings WHERE uid=? AND status='draft'").bind(uid), env.DB.prepare('INSERT INTO mailings(id,uid,method,body,title,created) VALUES(?,?,?,?,?,?)').bind(id, uid, 'sendMessage', JSON.stringify({ ...b, tr }), 'Опрос: откуда вы о нас узнали?', Date.now())]);
  await put(env, META, { mail: id, other: !!other }); return {};
}
export async function send(env, uid) { const m = await get(env, META); if (!m.mail) return { error: $t('Сначала отправьте письмо себе.') }; return Mail.start(env, uid, m.mail, 'all'); }
export async function stop(env) { const m = await get(env, META); if (m.mail) await Mail.stop(env, m.mail); return {}; }
export async function state(env) {
  const m = await get(env, META), s = m.mail && await env.DB.prepare('SELECT status, total, sent, failed, created FROM mailings WHERE id=?').bind(m.mail).first(), by = Object.fromEntries((await env.DB.prepare('SELECT a, COUNT(*) n FROM pollv WHERE poll=? GROUP BY a').bind(ID).all()).results.map(x => [x.a, x.n]));
  const list = OPT.filter(([k]) => k !== 'other' || m.other || by[k]).map(([k, t, e]) => ({ k, t: t(), e, n: by[k] || 0 })); return { people: (await Mail.mailState(env)).people, mail: s || null, other: !!m.other, list, votes: list.reduce((a, x) => a + x.n, 0) };
}
/* Голос. Второе нажатие меняет ответ, а не добавляет новый */
export async function vote(env, uid, data, msg) {
  const [, id, a] = String(data).split(':'), o = id === ID && OPT.find(x => x[0] === a); if (!o) return null;
  await env.DB.prepare('INSERT INTO pollv(poll,uid,a,ts) VALUES(?1,?2,?3,?4) ON CONFLICT(poll,uid) DO UPDATE SET a=?3, ts=?4').bind(ID, uid, a, Date.now()).run();
  const kb = msg?.reply_markup?.inline_keyboard?.map(r => r.map(b => { const k = b.callback_data?.startsWith('pl:') && OPT.find(x => b.callback_data === `pl:${ID}:${x[0]}`); return k ? { text: `${k[0] === a ? '✅' : k[2]} ${k[1]()}`, callback_data: b.callback_data } : b; }));
  if (kb) await tg(env, 'editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: kb } }); return $t`Спасибо! Ваш ответ: ${o[1]()}`;
}
