import { L as $t, speak, guess, langOf } from './lang.js';
/* Аккаунт Серийчика: отдельный аккаунт Telegram, за который отвечает ИИ. Отвечает через «Автоматизацию чатов», а если в аккаунт ещё и вошли через приложение, ставит реакции и бывает «в сети» (userbot.js, opSoul).
   Работает только для одного аккаунта, который сам открыл одноразовую ссылку владельца. Переписку остальных людей этот файл не видит.
   Путь сообщения: talk → очередь человека (soultalk.js) → глаза и уши (souleyes.js) → память (soulmem.js) → решение (soulmind.js) → отправка здесь → журнал без текстов.
   Разговор хранится зашифрованным семь дней, важное о человеке — пока он не скажет «забудь меня». Имена, username и ID в ИИ не уходят */
import { tg, say, rid, esc } from './tg.js';
import { lock, unlock, isAdmin, isOwner, ubCall } from './userbot.js';
import { banned } from './ban.js';
import { SECRET, toHuman } from './ai.js';
import { MOODS } from './kids.js';
import * as Mem from './soulmem.js'; import * as Mind from './soulmind.js'; import * as Mood from './soulmood.js'; import * as Studio from './soulstudio.js';
import { perceive } from './souleyes.js';
import { later as plan } from './soulplan.js';
import { callBack, welcome } from './line.js'; import * as Pass from './soulpass.js';
export const { shape, dress, AIS } = Mind;
const LAST = 24, ONE_DAY = 150, ALL_DAY = 4000, PAUSE = 2 * 6e4;
const get = async (env, k) => (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v, put = (env, k, v) => env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2').bind(k, v).run();
const day = (now = Date.now()) => Math.floor(now / 864e5), sleep = (env, ms) => env.FAST ? null : new Promise(r => setTimeout(r, ms));
export const soul = async env => JSON.parse(await get(env, 'soul') || '{}');
export const save = (env, s) => put(env, 'soul', JSON.stringify(s));
/* Журнал: что сделал, чем думал, сколько занял, получилось ли. Ни текста, ни имени, ни номера человека здесь нет */
export const log = (env, act, { by = null, ms = 0, ok = 1, info = null } = {}) => env.DB.prepare('INSERT INTO soullog(ts,act,by,ms,ok,info) VALUES(?,?,?,?,?,?)').bind(Date.now(), act, by, Math.round(ms), ok ? 1 : 0, info && String(info).replace(/bot\d+:[\w-]+/g, 'bot').slice(0, 160)).run().catch(() => {});
export const keep = async (env, uid, mid, me, t) => (await env.DB.prepare('INSERT OR IGNORE INTO soulmsg(uid,mid,me,data,ts) VALUES(?,?,?,?,?)').bind(uid, mid, me, await lock(env, { t }), Date.now()).run()).meta.changes;
const row = (env, uid) => env.DB.prepare('SELECT * FROM soulone WHERE uid=?').bind(uid).first();
const CRISIS = /покончить с собой|суицид|самоуби|не хочу (?:больше )?жить|уб(?:ить|ью) себя|хочу умереть|режу себя|kill myself|suicid|want to die|don'?t want to live|hurt myself|mich umbringen|selbstmord|nicht mehr leben|will sterben|me tuer|envie de mourir|plus envie de vivre/i;
const FORGET = /^\W*(?:серийчик\W+)?(?:забудь|сотри|удали)\s+(?:меня|вс[её]|вс[её] (?:обо мне|про меня)|нашу переписку|мои данные|память обо мне)\W*(?:пожалуйста)?\W*$|^\W*(?:forget (?:me|everything)|vergiss mich|oublie[- ]moi)\W*$/i, HUSH = /не пиши (?:мне )?(?:первым|сам|больше)|не беспокой|don'?t (?:text|message) me first/i, OPEN = /(?:пиши|можешь писать) (?:мне )?(?:первым|сам)/i;

/* Пришло сообщение в аккаунт Серийчика. c — подключение, m — сообщение вместе с текстом */
/* Сколько ещё ждать, пока владелец пишет сам. Долгая тишина (две программы болтают друг с другом) сюда не относится: там отвечать не надо */
export async function paused(env, uid) { const n = ((await row(env, uid))?.hush || 0) - Date.now(); return n > 0 && n <= PAUSE ? n : 0; }
export const lastMine = async (env, uid) => (await env.DB.prepare('SELECT MAX(ts) n FROM soulmsg WHERE uid=? AND me=1').bind(uid).first())?.n || 0;
/* Автоматизацию могли переподключить, и номер подключения сменился: берём то, что работает сейчас */
const linkNow = (env, uid) => env.DB.prepare('SELECT * FROM biz WHERE uid=? AND enabled=1 ORDER BY updated DESC LIMIT 1').bind(uid).first();
export async function talk(env, s, c, m) {
  const uid = m.chat.id; if (uid <= 0 || uid === 777000 || m.from.is_bot || uid === c.uid || await banned(env, uid)) return; /* служебный чат Telegram с кодами входа не читаем никогда */
  if (m.from.id === c.uid) { const o = await row(env, uid); if (Date.now() - (o?.wrote || 0) < 9e4) return; /* это его же напоминание, отправленное через вход */
    /* Владелец сам пишет с этого аккаунта: ИИ ждёт две минуты после его последнего слова, а потом отвечает на то, что осталось без ответа (soultalk.js) */
    await env.DB.prepare('INSERT INTO soulone(uid,hush) VALUES(?1,?2) ON CONFLICT(uid) DO UPDATE SET hush=?2').bind(uid, Date.now() + PAUSE).run(); if (m.text && !SECRET.test(m.text)) await keep(env, uid, m.message_id, 1, m.text.slice(0, 800)); return; }
  if (!s.on || !JSON.parse(c.rights || '{}').can_reply) return;
  if (env.TALK) return env.TALK.get(env.TALK.idFromName('u' + uid)).fetch('https://talk/', { method: 'POST', body: JSON.stringify({ uid, cid: c.id, m }) });
  return handle(env, uid, c.id, [m]);
}
/* Отправка: всё, что уходит человеку, идёт отсюда. raw — текст с метками вместо имён: в таком виде он остаётся в памяти разговора */
function sender(env, c, uid, names = {}) {
  const B = { business_connection_id: c.id, chat_id: uid }, note = async (r, raw) => { if (r.ok) await keep(env, uid, r.result?.message_id || -Date.now(), 1, raw); return r; };
  return { B, typing: (action = 'typing') => tg(env, 'sendChatAction', { ...B, action }).catch(() => {}),
    text: async (raw, url) => note(await tg(env, 'sendMessage', { ...B, text: Mem.fill(raw, names) + (url ? '\n' + url : ''), ...(url ? {} : { link_preview_options: { is_disabled: true } }) }), raw),
    /* Оформленный ответ Telegram пускает только с аккаунта с Premium. Без него тот же текст уходит обычным видом, а пробуем снова через 6 часов */
    card: async (raw, url) => {
      const d = Mind.dress(Mem.fill(raw, names) + (url ? '\n' + url : '')); let r = null; if (Date.now() - (Number(await get(env, 'soulrich')) || 0) > 6 * 36e5) { r = await tg(env, 'sendRichMessage', { ...B, rich_message: { html: d.html } }); if (!r.ok) { await put(env, 'soulrich', String(Date.now())); await put(env, 'soulrichwhy', String(r.description || '').slice(0, 160)); } else if (await get(env, 'soulrichwhy')) await put(env, 'soulrichwhy', ''); }
      return note(r?.ok ? r : await tg(env, 'sendMessage', { ...B, text: d.plain, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }), raw);
    },
    voice: async raw => note(await Studio.voice(env, B, Mem.fill(raw, names)), '(сказал голосом) ' + raw), talking: async (raw, scene) => note(await Studio.talking(env, B, Mem.fill(raw, names), scene), '(сказал в кружочке) ' + raw), mute: async k => note(await Studio.mute(env, B, k), `(прислал кружочек, где ${Studio.NOTES[k]})`),
    sticker: async k => { const st = JSON.parse(await get(env, 'moodstk') || '{}'), i = MOODS.findIndex(x => x[0] === k); if (!st.name || i < 0) return { ok: false }; const f = (await tg(env, 'getStickerSet', { name: st.name })).result?.stickers?.[i]?.file_id; return f ? note(await tg(env, 'sendSticker', { ...B, sticker: f }), `(прислал стикер ${MOODS[i][1]})`) : { ok: false }; } };
}
/* История для ИИ: реплики подряд склеены, большие паузы видны */
async function history(env, uid) {
  const rows = (await env.DB.prepare('SELECT me, data, ts FROM soulmsg WHERE uid=? AND ts>? ORDER BY id DESC LIMIT ?').bind(uid, Date.now() - Mem.KEEP, LAST).all()).results.reverse(), h = [], own = []; let was = 0;
  /* Как именно он ответил (голос, кружок, стикер), пишем не в его реплики, а перед следующим сообщением человека: из своих реплик ИИ копирует пометки в ответ */
  let how = ''; for (const r of rows) { const raw = (await unlock(env, r.data))?.t; if (!raw) continue; const role = r.me ? 'assistant' : 'user', gap = was && r.ts - was > 5 * 36e5 ? `прошло ${Math.round((r.ts - was) / 36e5)} ч` : '', z = h.at(-1); was = r.ts; let x = raw;
    if (r.me) { const m = /^\((сказал голосом|сказал в кружочке|прислал [^()\n]*)\)\s*/.exec(raw); if (m) how = m[1]; x = raw.replace(Mind.NOTE, '').trim(); own.push(x || raw); if (!x) continue; } else { const s = [how && 'перед этим ты ' + how, gap].filter(Boolean).join(', '); how = ''; if (s) x = `(${s}) ` + raw; }
    if (z?.role === role) z.content += '\n' + x; else h.push({ role, content: x }); } while (h[0]?.role === 'assistant') h.shift(); return { h, own };
}
const offset = (tz, now = Date.now()) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(now / 6e4) * 6e4; } catch { return 3 * 36e5; } };
/* Всё, что Серийчик знает к этой минуте об одном человеке и о своём сервисе */
export async function context(env, s, uid, q, code, one) {
  const F = await Mem.flames(env, uid), have = await Mem.all(env, uid), all = /помни(?:шь|те)|знаешь обо мне|знаешь про меня|remember|weißt du noch|souviens/i.test(q), [mem, K, mood] = [all ? have.slice(0, 60) : await Mem.recall(env, uid, q, have), await Mind.knowledge(env, q, F), await Mood.mood(env)];
  const want = Mind.wants(q), acts = JSON.parse(one?.acts || '[]'), ru = code === 'ru', studio = ru && s.voice !== false && await Studio.alive(env), can = Mind.allow(acts, want), off = offset(F.me?.tz || 'Europe/Moscow'), place = Studio.pick(acts, new Date(Date.now() + off).getUTCHours(), Math.floor(Date.now() / 24e5) + Math.abs(uid) % 7);
  return { F, have, acts, want, place, x: { code, place: Studio.PLACES[place], about: s.about, mood: Mood.line(mood, one?.feel), bond: Mem.bond(one)[1], mem: Mem.lines(mem), flames: F.text, hint: Mem.mentioned(F, q).join(', '), K: K.text, risky: K.risky, safe: K.safe, off, call: await welcome(env, uid), can: { ...can, voice: can.voice && studio, talk: can.talk && studio } } };
}
/* Ответ одному человеку на всё, что он успел написать. commit вызывается прямо перед отправкой: после него повтора не будет, поэтому дважды одно и то же не уйдёт */
export async function handle(env, uid, cid, ms, commit = null) {
  const t0 = Date.now(), s = await soul(env), c = await linkNow(env, s.uid), rights = JSON.parse(c?.rights || '{}'); if (!s.on || !c?.enabled || c.uid !== s.uid || !rights.can_reply) return commit?.();
  const code = await langOf(env, uid) || guess(ms.at(-1).from?.language_code);
  return speak(code, async () => {
    const S0 = sender(env, c, uid), one0 = await row(env, uid), quiet = one0?.hush > Date.now(), rest = await Mind.rest(env, s) && !quiet, got = [];
    for (const m of ms) {
      if (SECRET.test(m.text || m.caption || '')) { await commit?.(); await S0.text($t('Ой, похоже на код или пароль. Такое никому не присылай, даже мне. Лучше удали это сообщение.')); await log(env, 'secret'); continue; }
      const t = await perceive(env, m, rest); if (!t) continue; const n = await keep(env, uid, m.message_id, 0, t); if (n || commit) got.push({ m, t });
    }
    if (!got.length) return commit?.(); const q = got.map(x => x.t).join('\n'), now = Date.now();
    const one = await env.DB.prepare('INSERT INTO soulone(uid,day,n,first,seen,total,days) VALUES(?1,?2,1,?3,?3,?4,1) ON CONFLICT(uid) DO UPDATE SET n=CASE WHEN day=?2 THEN n+1 ELSE 1 END, days=days+CASE WHEN day=?2 AND days>0 THEN 0 ELSE 1 END, day=?2, first=CASE WHEN first=0 THEN ?3 ELSE first END, seen=?3, total=total+?4 RETURNING *').bind(uid, day(), now, got.length).first();
    if (quiet) { await commit?.(); return; }
    if (CRISIS.test(q)) { await commit?.(); await log(env, 'care'); return S0.text($t('Мне очень жаль, что тебе так тяжело, и хорошо, что ты это написал. Я всего лишь огонёк, за меня отвечает ИИ, и живого человека не заменю. Пожалуйста, прямо сейчас позвони или напиши тому, кому доверяешь. Если тебе грозит опасность, звони 112.')); }
    if (FORGET.test(q)) { await commit?.(); await Mem.wipe(env, uid); await log(env, 'forget'); return tg(env, 'sendMessage', { ...S0.B, text: $t('Готово: я всё о тебе забыл, и наш разговор тоже. Можем познакомиться заново.') }); }
    if (HUSH.test(q)) await env.DB.prepare('UPDATE soulone SET auto=0 WHERE uid=?').bind(uid).run(); else if (OPEN.test(q)) await env.DB.prepare('UPDATE soulone SET auto=1 WHERE uid=?').bind(uid).run();
    if (one.n > ONE_DAY) { await commit?.(); return one.n === ONE_DAY + 1 ? S0.text($t('Я сегодня наболтался и почти догорел. Давай завтра!')) : null; }
    /* Похоже на переписку двух программ: больше 25 сообщений за 5 минут. Замолкаем на 20 минут */
    if ((await env.DB.prepare('SELECT COUNT(*) n FROM soulmsg WHERE uid=? AND me=0 AND ts>?').bind(uid, now - 3e5).first()).n > 25) { await commit?.(); await env.DB.prepare('UPDATE soulone SET hush=? WHERE uid=?').bind(now + 12e5, uid).run(); return log(env, 'loop', { ok: 0 }); }
    if (((await env.DB.prepare("SELECT n FROM pulse WHERE k='soul' AND t=?").bind(day()).first())?.n || 0) >= ALL_DAY) return commit?.();
    if (rights.can_read_messages) await tg(env, 'readBusinessMessage', { ...S0.B, message_id: got.at(-1).m.message_id });
    /* «Позвони мне»: звоним сразу, без раздумий ИИ. Номер телефона не нужен, это звонок внутри Telegram */
    if (Mind.ring(q) && await welcome(env, uid)) {
      await commit?.(); await S0.text($t('Сейчас наберу, бери трубку!')); const r = await callBack(env, uid, s.uid); await log(env, 'ring', { ok: r.ok ? 1 : 0, info: r.error || '' }); if (r.ok) return;
      return S0.text(/PRIVACY|PARTICIPANT_VERSION/.test(r.error) ? $t('Telegram не дал мне дозвониться: у тебя закрыты звонки. Открой Настройки, «Конфиденциальность», «Звонки» и добавь меня в исключения. Или позвони мне сам, я отвечу.') : /BUSY/.test(r.error) ? $t('Я сейчас говорю по другому звонку. Напиши «позвони мне» через пару минут.') : $t('Не получилось дозвониться. Позвони мне сам, я сниму трубку.'));
    }
    if (Pass.COMPLAIN.test(q) && await Pass.complain(env, uid)) { await commit?.(); return S0.text($t('Спасибо, что сказал. Команда разберётся, а через меня тебе больше никто не напишет.')); }
    /* Просит больше не писать */ if (Pass.STOP.test(q) && await env.DB.prepare('SELECT 1 x FROM passes WHERE peer=? AND uid>0').bind(uid).first()) { await commit?.(); await Pass.stop(env, uid); return S0.text($t('Понял, больше никто через меня тебе не напишет.')); }
    /* «Напиши @имя …»: пишет сам, а если нельзя — готовит ссылку */
    const er = Pass.errand(q), said = er ? null : Pass.choice(q) && await env.DB.prepare('SELECT 1 x FROM passask WHERE uid=?').bind(uid).first(); let r = null;
    if (er) { await S0.typing(); await commit?.(); r = await Pass.pass(env, s, uid, er); } else if (said) { r = await Pass.answer(env, s, uid, q); if (r) await commit?.(); }
    if (r) {
      await log(env, 'pass', { info: r.ask ? 'спросил' : r.sent ? (r.cold ? 'написал незнакомому' : r.anon ? 'передал анонимно' : 'передал') : r.link ? 'дал ссылку: ' + r.why : 'не стал' }); if (!r.link) return S0.text(r.text);
      const o = await tg(env, 'sendMessage', { ...S0.B, text: `${esc(r.text)}\n\n<a href="${esc(r.link)}">${$t`Открыть чат с @${esc(r.to)}`}</a>`, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); if (o.ok) await keep(env, uid, o.result?.message_id || -Date.now(), 1, r.text); return o;
    }
    const C = await context(env, s, uid, q, code, one), { x, F, acts, want } = C, S = sender(env, c, uid, F.names), { h, own } = await history(env, uid); if (/\?|^\[голос/.test(q) || q.length > 25) await S.typing();
    /* Прямую просьбу о кружочке или голосовом выполняем, а не обсуждаем */
    const please = want.note ? x.can.talk ? '(Он просит кружочек. Запиши: note "talk", в text — живые слова в камеру, 1–3 предложения.)' : '(Он просит кружочек. Говорящий сейчас не получится, пришли без слов: note из списка.)' : want.voice && x.can.voice ? '(Он просит голосовое. Поставь voice true, в text — что скажешь вслух.)' : ''; if (please && h.length) h.at(-1).content += '\n' + please;
    /* Первое сообщение от него — одно и короткое, без правил и вступлений */
    if (!one.met && h.length) h.at(-1).content += '\n(Вы только познакомились. Ответь одним коротким сообщением, одной-двумя фразами, по сути. Не рассказывай о себе и ничего не объясняй.)';
    let d = await Mind.decide(env, s, x, h);
    /* Молчать можно только на «ок», «ахах» и смайлик. На всё остальное человек ждёт ответа */
    const tiny = one.met && Mind.tiny(q); if (d && !tiny && !d.text && !d.note && !d.help) d = await Mind.decide(env, s, x, [...h.slice(0, -1), { role: 'user', content: h.at(-1).content + '\n(Не молчи: ответь ему текстом, коротко.)' }]) || d; if (d && !tiny && d.text) d.do = 'reply'; if (d && tiny && d.do === 'silent') { d.do = 'react'; d.text = ''; d.react ||= '❤'; }
    if (please && d && (Mind.CANT.test(d.text) || !d.text)) { d = await Mind.decide(env, s, x, [...h.slice(0, -1), { role: 'user', content: h.at(-1).content + '\n(Не отказывайся: ты это умеешь. Просто скажи что-нибудь живое.)' }]); if (d && Mind.CANT.test(d.text)) { d.text = ''; d.note = 'dance'; } }
    if (d && want.note && x.can.talk && d.text && d.note !== 'dance') { d.note = 'talk'; d.do = 'reply'; } if (d && want.voice && !want.note && x.can.voice && d.text) { d.voice = true; d.do = 'reply'; }
    /* Ответил слово в слово как раньше: просим ещё раз, а если опять — молчим */
    const same = t => { const n = v => v.toLowerCase().replace(/[^a-zа-яё0-9]/gi, ''); return n(t).length > 7 && own.slice(-10).some(o => n(o) === n(t)); };
    if (d?.text && same(d.text)) { d = await Mind.decide(env, s, x, [...h.slice(0, -1), { role: 'user', content: h.at(-1).content + '\n(Ты уже говорил точно такую фразу. Ответь по-другому.)' }]); if (d?.text && same(d.text)) { d.text = ''; if (!d.react && !d.note && !d.sticker) d.do = 'silent'; } }
    await commit?.();
    if (!d) { await log(env, 'reply', { ok: 0, ms: Date.now() - t0, info: await Mind.rest(env, s) ? 'ИИ не ответил' : 'кончился лимит ИИ на сегодня' }); return await get(env, 'soulout:' + uid) === String(day()) ? null : (await put(env, 'soulout:' + uid, String(day())), S.text($t('Я сегодня наболтался и почти догорел. Давай завтра!'))); }
    /* Поддержка: пересылаем только то, что человек сам попросил передать, обоим администраторам. ИИ сказал «передал», но не передал — передаём за него */
    if (!d.help && /(?:передал|отправил|переслал|передам)[^.!?]{0,40}(?:команд|поддержк|разработ|админ)/i.test(d.text)) d.help = q.replace(/\[голосовое\] /g, '').slice(0, 900);
    if (d.help) { const files = got.flatMap(({ m }) => m.photo ? [['photo', m.photo.at(-1).file_id]] : ['video', 'voice', 'document', 'video_note', 'animation'].filter(k => m[k]).map(k => [k, m[k].file_id])), f = got.at(-1).m.from, r = await toHuman(env, { id: uid, first_name: f.first_name || F.me?.first_name || '', username: f.username || null }, d.help, 'soul', files); d.text = r.ok ? $t('Передал команде вместе с твоим именем. Ответят прямо сюда, в этот чат.') : r.error; d.do = 'reply'; d.voice = false; d.note = null; d.link = null; d.sticker = null; await log(env, 'help', { ok: r.ok, info: r.error }); }
    /* То, что он персонаж с ИИ, человек узнаёт сразу, но одной фразой в том же сообщении */
    const loud = d.voice || d.note === 'talk' || !!d.help; if (!one.met && !loud && d.text && !/(?:^|[^а-яёa-z])(?:ИИ|AI|KI|IA)(?![а-яёa-z])/i.test(d.text)) { d.text = d.text.trim().replace(/\n{2,}/g, '\n').replace(/([а-яёa-z0-9}])$/i, '$1.') + ' ' + $t('Думать мне, кстати, помогает ИИ 🔥'); d.sticker = null; }
    const go = S => act(env, s, S, d, { x, F, acts, want, uid, q, last: got.at(-1).m.message_id, place: d.place || C.place }); let done = await go(S);
    /* Подключение сменилось прямо во время ответа: ждём новое до минуты и отправляем туда */
    for (let i = 0; i < 6 && !done.acts.length && /CONNECTION/.test(done.err || ''); i++) { await sleep(env, 1e4); const n = await linkNow(env, s.uid); if (n && n.id !== c.id) { done = await go(sender(env, n, uid, F.names)); break; } } await env.DB.prepare("INSERT INTO pulse(k,t,n) VALUES('soul',?1,1) ON CONFLICT(k,t) DO UPDATE SET n=n+1").bind(day()).run();
    await env.DB.prepare('UPDATE soulone SET acts=?1, feel=CASE WHEN ?2 IS NULL THEN feel ELSE ?2 END WHERE uid=?3').bind(JSON.stringify([...acts, ...done.acts].slice(-20)), d.feel && d.feel !== 'calm' ? d.feel + '|' + now : null, uid).run();
    await log(env, done.acts.length ? done.acts.map(a => a.split(':')[0]).join('+') : 'silent', { by: d.by, ms: Date.now() - t0, ok: !done.err, info: done.err });
    if (d.feel) await Mood.feel(env, d.feel).catch(() => {}); if (d.forget.length) await Mem.unlearn(env, uid, d.forget, C.have); if (d.mem.length) await Mem.learn(env, uid, d.mem, 'chat', C.have); if (d.remind) await plan(env, uid, d.remind, x.off);
    if (!one.met && !loud && done.acts.length) await env.DB.prepare('UPDATE soulone SET met=?2 WHERE uid=?1').bind(uid, now).run();
  });
}
/* Решение → действия. Здесь последнее слово за программой: нельзя сейчас стикер — значит, его не будет */
async function act(env, s, S, d, { x, F, acts, want, uid, q, last, place }) {
  const out = [], ub = env.USERBOT && F && (await env.DB.prepare('SELECT ub_on FROM users WHERE id=?').bind(s.uid).first())?.ub_on, asked = /\?\s*$/.test(q), can = Mind.allow(acts, want); let err = null, text = Mind.shape(d.text), had = text.l.join('').length > 0;
  if (d.do === 'silent' && !(asked && had)) return { acts: out }; const react = d.react && can.react ? d.react : null, only = d.do === 'react' && !asked; if (only && (react && ub || !had)) had = false;
  if (ub) { const u = ubCall(env, s.uid, 'soul', { peer: uid, mid: last, react, pick: !had && !!d.sticker }).catch(() => ({ fail: 'ub' })), r = await Promise.race([u, new Promise(r => setTimeout(r, env.FAST ? 50 : 8000))]); if (react && r?.did) out.push('r'); else if (r?.fail) err = 'юзербот: ' + r.fail; }
  const url = d.link ? await linkOf(env, d.link) : null, joined = text.l.join('\n'), short = joined.length <= 420 && !text.card; let sent = false;
  if (had && d.note === 'talk' && x.can.talk && short) { await S.typing('record_video_note'); const r = await S.talking(joined, place); if (r.ok) { out.push('n:' + place); sent = true; } else err = 'кружок: ' + r.description; }
  else if (had && d.voice && x.can.voice && short) { await S.typing('record_voice'); const r = await S.voice(joined); if (r.ok) { out.push('v'); sent = true; } else err = 'голос: ' + r.description; }
  if (sent && url) await S.text($t('Держи:'), url);
  if (had && !sent) { if (text.card) { const r = await S.card(joined, url); if (r.ok) out.push('t'); else err = r.description; } else for (const [i, l] of text.l.entries()) { if (i || l.length > 60) await S.typing(); await sleep(env, Math.min(3200, 350 + l.length * 28)); const r = await S.text(l, i === text.l.length - 1 ? url : null); if (!r.ok) { err = r.description; break; } if (!i) out.push('t'); } }
  if (d.note && d.note !== 'talk' && x.can.note) { const r = await S.mute(d.note); if (r.ok) out.push('n:' + d.note); else err = 'кружок: ' + r.description; }
  else if (d.sticker && can.sticker && Mind.fresh(acts, d.sticker) && !(asked && !had) && d.feel !== 'care') { const r = await S.sticker(d.sticker).catch(() => ({ ok: false })); if (r.ok) out.push('s:' + d.sticker); }
  return { acts: out, err };
}
async function linkOf(env, k) {
  const { botInfo, appUrl } = await import('./bot.js'), b = await botInfo(env), go = { app: '', invite: 'invite', gifts: 'gifts', awards: 'awards', tree: 'tree', year: 'year', remind: 'remind', shield: 'shield', biz: 'biz', ub: 'ub', help: 'ai' };
  if (k in go) return appUrl(b, go[k]); if (k === 'channel') { const { channel } = await import('./channel.js'); return (await channel(env)).link; } if (k === 'stickers') { const st = JSON.parse(await get(env, 'moodstk') || '{}'); return st.name ? 'https://t.me/addstickers/' + st.name : null; } return k === 'code' ? env.PUBLIC_URL + '/code.html' : null;
}
/* Серийчик пишет первым: обещанное напоминание, «как прошло?», круглый огонёк, Новый год. Возвращает, получилось ли */
export async function begin(env, uid, kind, why) {
  const s = await soul(env), c = s.uid && await env.DB.prepare('SELECT * FROM biz WHERE uid=? AND enabled=1 ORDER BY updated DESC LIMIT 1').bind(s.uid).first(), one = await row(env, uid), t0 = Date.now(); if (!s.on || !c || !one || !JSON.parse(c.rights || '{}').can_reply || await banned(env, uid)) return { drop: true };
  const code = await langOf(env, uid) || 'ru'; return speak(code, async () => {
    const { x, F } = await context(env, s, uid, why, code, one), { h } = await history(env, uid), tail = h.slice(-6).map(m => (m.role === 'user' ? 'Он: ' : 'Ты: ') + m.content.slice(0, 200)).join('\n'), a = await Mind.write(env, s, x, `Сейчас ты пишешь этому человеку сам. Повод: ${why}\n${tail ? 'Конец прошлого разговора:\n' + tail + '\n' : ''}Напиши одно короткое сообщение (1–2 предложения) по этому поводу, живо и по-своему, без извинений и без просьбы ответить.`); const raw = a && Mind.shape(a.t).l.join('\n').slice(0, 500) || (kind === 'remind' ? $t`Ты просил напомнить: ${why.replace(/^.*?«|»[^»]*$/g, '')}` : null); if (!raw) return { ok: false };
    const S = sender(env, c, uid, F.names); let ok = false, err = null; await env.DB.prepare('UPDATE soulone SET wrote=? WHERE uid=?').bind(Date.now(), uid).run();
    /* Бот от имени аккаунта может писать только в чаты, где человек писал за последние сутки. Старше — только обещанное, через вход в аккаунт */
    if (Date.now() - one.seen < 23.5 * 36e5) { const r = await S.text(raw); ok = r.ok; err = r.description; }
    else if ((kind === 'remind' || kind === 'ask') && env.USERBOT) { const r = await ubCall(env, s.uid, 'soul', { peer: uid, say: Mem.fill(raw, F.names) }).catch(e => ({ fail: e.message })); ok = !!r.did; err = r.fail; if (ok) await keep(env, uid, r.mid || -Date.now(), 1, raw); } else return { drop: true };
    await log(env, 'first:' + kind, { by: a?.by, ms: Date.now() - t0, ok, info: err }); return { ok };
  });
}
/* Ответ команды человеку, который написал в поддержку через Серийчика */
export async function team(env, uid, text) {
  const s = await soul(env), c = s.uid && await env.DB.prepare('SELECT * FROM biz WHERE uid=? AND enabled=1 ORDER BY updated DESC LIMIT 1').bind(s.uid).first(); if (!c) return false; const code = await langOf(env, uid) || 'ru';
  return speak(code, async () => { const t = $t('Ответ команды Seriychik') + ':\n\n' + text; await env.DB.prepare('UPDATE soulone SET wrote=? WHERE uid=?').bind(Date.now(), uid).run(); let ok = (await sender(env, c, uid).text(t)).ok; if (!ok && env.USERBOT) { const r = await ubCall(env, s.uid, 'soul', { peer: uid, say: t }).catch(() => ({})); ok = !!r.did; if (ok) await keep(env, uid, r.mid || -Date.now(), 1, t); } await log(env, 'team', { ok }); return ok; });
}
/* Чужой аккаунт так не привязать: ссылку получает владелец, открывает её сам аккаунт Серийчика, действует час и один раз */
export async function bind(env, me, code, bot) {
  const s = await soul(env); if (!s.code || s.code !== code || Date.now() - s.codeTs > 36e5) return say(env, me.id, $t('Ссылка не подошла или устарела. Возьмите новую в админке.'));
  if (isAdmin(env, me.id)) return say(env, me.id, $t('Это ваш личный аккаунт. Откройте ссылку с аккаунта Серийчика.'));
  if (await env.DB.prepare("SELECT 1 x FROM flames WHERE (a=?1 OR b=?1) AND status='active' LIMIT 1").bind(me.id).first()) return say(env, me.id, $t('У этого аккаунта горит огонёк, значит, им пользуется человек. Нужен отдельный аккаунт.'));
  await save(env, { ...s, uid: me.id, name: me.first_name, username: me.username || null, code: null, on: true }); await env.DB.prepare('UPDATE users SET remind=0, notify=0, nomail=1 WHERE id=?').bind(me.id).run();
  await say(env, me.id, $t`<b>Аккаунт Серийчика привязан</b> 🔥\n\nОстался один шаг, здесь, в этом аккаунте:\n1. Telegram → «Настройки» → «Автоматизация чатов»\n2. Вставьте <code>@${esc(bot)}</code>\n3. Доступ: все личные чаты\n4. Разрешите отвечать на сообщения и отмечать их прочитанными\n\nПосле этого Серийчик начнёт отвечать сам.`);
  return say(env, Number(env.ADMIN_ID), $t`Аккаунт Серийчика привязан: <b>${esc(me.first_name)}</b>${me.username ? ' @' + esc(me.username) : ''}`);
}
export const forget = env => env.DB.batch([['DELETE FROM soulmsg WHERE ts<?', Mem.KEEP], ['DELETE FROM soullog WHERE ts<?', 14 * 864e5], ['DELETE FROM soultask WHERE done=1 AND at<?', 14 * 864e5], ['DELETE FROM passes WHERE uid>0 AND ts<?', 90 * 864e5], ['DELETE FROM passask WHERE ts<?', 30 * 6e4]].map(([q, t]) => env.DB.prepare(q).bind(Date.now() - t)));
/* Человек удаляет аккаунт в приложении: память Серийчика о нём уходит тоже */
export const TABLES = ['soulmsg', 'soulone', 'soulmem', 'soultask'];
/* Админка, только владелец. Ключ обратно не показываем, переписку и память людей тоже */
/* Звонки: аккаунт переходит на постоянную связь и разрешает своему сеансу принимать звонки */
export async function calls(env, s, on) { if (!env.LINE || !s.uid) return { error: $t('Телефон не подключён.') }; const r = await ubCall(env, s.uid, 'calls', { on }).catch(() => null); return r && !r.fail && !!r.calls === on ? r : { error: $t('Аккаунт Серийчика не ответил. Проверьте, что вход в него включён.') }; }
export async function admin(env, me, post, bot) {
  if (!isOwner(env, me.id)) return { error: $t('Нет такого адреса.'), s: 404 }; let s = await soul(env), extra = {};
  if (post) {
    const { op } = post, set = async x => { s = { ...s, ...x }; await save(env, s); };
    if (op === 'link') { await set({ code: rid(20), codeTs: Date.now() }); extra.link = `https://t.me/${bot}?start=soul_${s.code}`; }
    else if (['on', 'voice', 'first', 'bio'].includes(op)) await set({ [op]: post.on === true });
    else if (op === 'calls') { const r = await calls(env, s, post.on === true); if (r.error) return r; await set({ calls: post.on === true }); }
    else if (op === 'who') { if (Studio.VOICES.includes(post.who)) await set({ who: post.who }); }
    else if (op === 'cap') await set({ cap: [0, 5, 15].includes(post.cap) ? post.cap : 0 });
    else if (op === 'about') await set({ about: String(post.about || '').trim().slice(0, 1500) });
    else if (op === 'drop') { await set({ uid: null, name: null, username: null, on: false, code: null }); await env.DB.batch(TABLES.map(x => env.DB.prepare('DELETE FROM ' + x))); }
    else if (op === 'free') { await set({ by: null, model: null }); await env.DB.prepare("DELETE FROM meta WHERE k IN ('soulkey','soulerr')").run(); }
    else if (op === 'key') { const by = post.by, key = String(post.key || '').trim(); if (!Object.hasOwn(AIS, by) || key.length < 15 || key.length > 400 || /\s/.test(key)) return { error: $t('Вставьте ключ целиком.') }; const r = await models(by, key); if (r.error) return r; if (!r.list.length) return { error: $t('Ключ принят, но моделей для разговора у него нет.') }; await put(env, 'soulkey', await lock(env, { by, key })); await set({ by, model: r.list.includes(s.model) ? s.model : null }); await put(env, 'soulerr', ''); extra.models = r.list; }
    else if (op === 'models' || op === 'model') { const k = await unlock(env, await get(env, 'soulkey') || ''); if (!k || k.by !== s.by) return { error: $t('Сначала вставьте ключ.') }; const r = await models(k.by, k.key); if (r.error) return r; if (op === 'model') { if (!r.list.includes(post.model)) return { error: $t('Такой модели нет в списке.') }; await set({ model: post.model }); await put(env, 'soulerr', ''); } extra.models = r.list; }
    else if (op === 'try') { const q = String(post.q || '').trim().slice(0, 500); if (!q) return { error: $t('Напишите что-нибудь Серийчику.') }; const h = (Array.isArray(post.h) ? post.h : []).slice(-10).filter(x => x && typeof x.t === 'string' && x.t).map(x => ({ role: x.r === 'u' ? 'user' : 'assistant', content: x.t.slice(0, 500) })); while (h[0]?.role === 'assistant') h.shift();
      const { x, F } = await context(env, s, me.id, q, 'ru', await row(env, me.id)), d = await Mind.decide(env, s, x, [...h, { role: 'user', content: q }]); if (!d) return { error: $t('ИИ сейчас не отвечает. Попробуйте ещё раз.') }; const o = Mind.shape(d.text); Object.assign(extra, { say: d.do === 'silent' ? '' : Mem.fill(o.l.join('\n').replace(/^#+ /gm, '').replace(/\*\*/g, ''), F.names), mood: d.sticker, react: d.react, voice: d.voice, note: d.note, silent: d.do === 'silent', by: d.by }); }
    else return { error: $t('Нет такого адреса.') };
  }
  const c = s.uid ? await env.DB.prepare('SELECT enabled, rights FROM biz WHERE uid=? ORDER BY updated DESC LIMIT 1').bind(s.uid).first() : null, d0 = day() * 864e5, R = JSON.parse(c?.rights || '{}');
  const n = await env.DB.prepare("SELECT (SELECT n FROM pulse WHERE k='soul' AND t=?1) today, (SELECT COUNT(*) FROM soulone WHERE met>0) people, (SELECT COUNT(*) FROM soulmem) mem, (SELECT COUNT(*) FROM soultask WHERE done=0) tasks").bind(day()).first(), acts = {}; for (const r of (await env.DB.prepare('SELECT act, ok FROM soullog WHERE ts>=?').bind(d0).all()).results) { for (const a of r.act.split('+')) acts[a] = (acts[a] || 0) + 1; if (!r.ok) acts.bad = (acts.bad || 0) + 1; }
  const ub = s.uid ? !!(await env.DB.prepare('SELECT ub_on FROM users WHERE id=?').bind(s.uid).first())?.ub_on : false, stk = JSON.parse(await get(env, 'moodstk') || '{}'), st = JSON.parse(await get(env, 'soulstudio') || '{}');
  return { ub, rich: await get(env, 'soulrichwhy') || '', stk: stk.done ? 'https://t.me/addstickers/' + stk.name : null, stkn: stk.n || 0, uid: s.uid || null, name: s.name || '', username: s.username || null, on: !!s.on, voice: s.voice !== false, who: s.who || Studio.VOICE, calls: !!s.calls, canCall: !!env.LINE, first: s.first !== false, bio: !!s.bio, canBio: !!R.can_edit_bio, cap: s.cap || 0, live: !!c?.enabled, reply: !!(c?.enabled && R.can_reply), about: s.about || '', by: s.by || null, model: s.model || null, err: await get(env, 'soulerr') || '', ais: Object.entries(AIS).map(([k, x]) => ({ k, t: x.t })), today: n.today || 0, people: n.people, mem: n.mem, tasks: n.tasks, acts, used: Math.round(await Mind.used(env)), max: Mind.CAPS[s.cap] || Mind.CAPS[0], studio: env.STUDIO ? st.err ? 'bad' : st.ts ? 'ok' : 'new' : 'none', sterr: st.err || '', log: (await env.DB.prepare('SELECT ts,act,by,ms,ok,info FROM soullog ORDER BY id DESC LIMIT 25').all()).results, bot, ...extra };
}
const SKIP = /embed|audio|realtime|image|tts|transcri|instruct|search|vision-|live|veo|imagen|codex|moderation/i;
async function models(by, key) {
  const A = AIS[by], r = await fetch(A.u + '/models', { headers: { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!r) return { error: $t('Сервис ИИ не ответил. Попробуйте ещё раз.') }; if (!r.ok) return { error: r.status === 401 || r.status === 403 || r.status === 400 ? $t('Ключ не подошёл. Проверьте, что скопировали его целиком.') : $t`Сервис ИИ ответил ошибкой ${r.status}.` };
  const d = await r.json().catch(() => ({})); return { list: [...new Set((d.data || []).map(x => String(x.id).replace(/^models\//, '')))].filter(x => A.re.test(x) && !SKIP.test(x)).sort().slice(0, 80) };
}
