import * as E from './engine.js';
import { days, once } from './tg.js';
import { botInfo, inviteUrl, appUrl, profileUrl } from './bot.js';

/* Команды через точку: работают в личных чатах у тех, кто подключил Business Mode или userbot */
export const LIST = [['огонь', 'наша серия и кто сегодня писал'], ['стат', 'дни, сообщения, рекорд'], ['лёд', 'сколько осталось до заморозки'], ['зови', 'приглашение держать огонёк'], ['профиль', 'моя карточка Seriychik'], ['приложение', 'ссылка на приложение'], ['огоньки', 'сколько у меня огоньков'], ['награды', 'мои награды'], ['как', 'как это работает'], ['пинг', 'проверка связи'], ['команды', 'этот список']];
const ALIAS = { лед: 'лёд', серия: 'огонь', статистика: 'стат', помощь: 'команды', ссылка: 'приложение', приложения: 'приложение' };
export function parse(text) {
  const m = /^\.([а-яё]+)$/i.exec(String(text || '').trim()); if (!m) return null;
  const c = m[1].toLowerCase(), k = ALIAS[c] || c; return LIST.some(x => x[0] === k) ? k : null;
}
/* Если подключены оба режима, на одну команду отвечает только один */
export const claim = (env, uid, peer, date, text) => once(env, uid, `cmd:${peer}:${date}:${parse(text)}`);
export const msgs = n => { const a = n % 10, b = n % 100; return n.toLocaleString('ru-RU') + ' ' + (a === 1 && b !== 11 ? 'сообщение' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'сообщения' : 'сообщений'); };
const left = m => (m >= 60 ? Math.floor(m / 60) + ' ч ' : '') + m % 60 + ' мин';

export async function run(env, uid, peer, text, date) {
  const cmd = parse(text), me = await E.getUser(env, uid), b = await botInfo(env); if (!cmd || !me) return null;
  const open = { label: 'Открыть Seriychik', url: appUrl(b) }, invite = { label: '🔥 Зажечь огонёк', url: inviteUrl(b.username, me) };
  let f = await E.pairFlame(env, uid, peer);
  const none = { text: '🔥 Давай держать огонёк: пишем друг другу каждый день, и он растёт.', ...invite };
  if (['огонь', 'стат', 'лёд'].includes(cmd)) {
    if (!f) return none;
    f = (await E.mark(env, f, uid, date * 1000, 'command')).flame;
    const t = E.local(Date.now(), f.tz), done = f.last_day >= t.day, was = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, t.day).all()).results.map(x => x.uid);
    if (cmd === 'огонь') return { text: f.streak ? `🔥 Наш огонёк горит ${days(f.streak)}\n${done ? 'Сегодня оба на месте.' : was.includes(peer) ? 'Ты уже здесь.' : `Жду твоё сообщение, осталось ${left(1440 - t.min)}.`}` : '🧊 Наш огонёк погас. Напиши мне, и лёд растает.', ...open };
    if (cmd === 'лёд' && !f.streak) return { text: '🧊 Мы уже во льду. Напиши мне, и лёд растает.', ...open };
    if (cmd === 'лёд') return { text: done ? '🔥 Сегодня не замёрзнем: день засчитан.' : `🧊 До заморозки ${left(1440 - t.min)}. ${was.includes(peer) ? '' : 'Нужно твоё сообщение.'}`.trim(), ...open };
    const s = await E.stats(env, f);
    return { text: `📊 Мы и огонёк\n\n🔥 Серия: ${days(f.streak)}\n🏆 Рекорд: ${days(f.best)}${s.msgs ? '\n💬 ' + msgs(s.msgs) : ''}${s.days ? '\n📅 Общаемся ' + days(s.days) : ''}`, ...open };
  }
  if (cmd === 'зови') return f ? { text: `🔥 У нас уже есть огонёк: ${days(f.streak)}`, ...open } : none;
  if (cmd === 'профиль') return { text: `👤 ${me.first_name} в Seriychik`, label: 'Открыть профиль', url: await profileUrl(env, me) };
  if (cmd === 'приложение') return { text: '🔥 Seriychik — огонёк на двоих', ...open };
  if (cmd === 'огоньки') { const r = await env.DB.prepare("SELECT COUNT(*) c, MAX(streak) m FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(uid).first(); return { text: r.c ? `🔥 Горит огоньков: ${r.c}\nСамый долгий: ${days(r.m)}` : '🔥 Пока ни одного огонька. Зажжём?', ...(r.c ? open : invite) }; }
  if (cmd === 'награды') { const l = (await env.DB.prepare('SELECT n FROM awards WHERE uid=? ORDER BY n').bind(uid).all()).results; return { text: l.length ? `🏆 Мои награды: ${l.map(x => x.n).join(', ')} дней` : '🏆 Первая награда ждёт на 3 дне', ...open }; }
  if (cmd === 'как') return { text: '🔥 Пишем друг другу каждый день, и огонёк горит. Замолчали — он сереет и гаснет, а наши профили замерзают 🧊', label: 'Посмотреть, как это работает', url: appUrl(b, 'how') };
  if (cmd === 'пинг') return { text: '🔥 Seriychik на связи', ...open };
  return { text: 'Команды Seriychik\n\n' + LIST.map(([k, d]) => `.${k} — ${d}`).join('\n'), ...open };
}
