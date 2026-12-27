import { L as $t, T as $T, form, locale, lang } from './lang.js';
import * as E from './engine.js';
import { days, once } from './tg.js';
import { botInfo, inviteUrl, appUrl, profileUrl } from './bot.js';

/* Команды через точку: работают в личных чатах у тех, кто подключил Business Mode или userbot */
export const LIST = [['огонь', 'наша серия и кто сегодня писал'], ['стат', 'дни, сообщения, рекорд'], ['лёд', 'сколько осталось до заморозки'], ['зови', 'приглашение держать огонёк'], ['профиль', 'моя карточка Seriychik'], ['приложение', 'ссылка на приложение'], ['огоньки', 'сколько у меня огоньков'], ['награды', 'мои награды'], ['как', 'как это работает'], ['пинг', 'проверка связи'], ['команды', 'этот список']];
/* Команды на всех языках понимаем всегда, какой бы язык ни был выбран: .огонь = .fire = .feuer = .feu */
export const WORDS = { огонь: ['fire', 'feuer', 'feu'], стат: ['stats', 'stat', 'stat'], лёд: ['ice', 'eis', 'glace'], зови: ['invite', 'einladen', 'inviter'], профиль: ['profile', 'profil', 'profil'], приложение: ['app', 'app', 'app'], огоньки: ['flames', 'flammen', 'flammes'], награды: ['awards', 'preise', 'prix'], как: ['how', 'wie', 'comment'], пинг: ['ping', 'ping', 'ping'], команды: ['commands', 'befehle', 'commandes'] };
export const list = () => { const i = ['en', 'de', 'fr'].indexOf(lang()); return LIST.map(([k, d]) => [i < 0 ? k : WORDS[k][i], $T(d)]); };
const ALIAS = { лед: 'лёд', серия: 'огонь', статистика: 'стат', помощь: 'команды', ссылка: 'приложение', приложения: 'приложение', help: 'команды', ...Object.fromEntries(Object.entries(WORDS).flatMap(([k, l]) => l.map(w => [w, k]))) };
export function parse(text) {
  const m = /^\.([а-яёa-z]+)$/i.exec(String(text || '').trim()); if (!m) return null;
  const c = m[1].toLowerCase(), k = Object.hasOwn(ALIAS, c) ? ALIAS[c] : c; return LIST.some(x => x[0] === k) ? k : null;
}
/* Если подключены оба режима, на одну команду отвечает только один */
export const claim = (env, uid, peer, date, text) => once(env, uid, `cmd:${peer}:${date}:${parse(text)}`);
export const msgs = n => { const a = n % 10, b = n % 100; return n.toLocaleString(locale()) + ' ' + (form(n, $t('сообщение'), $t('сообщения'), $t('сообщений'))); };
const left = m => (m >= 60 ? Math.floor(m / 60) + $t(' ч ') : '') + m % 60 + $t(' мин');

export async function run(env, uid, peer, text, date) {
  const cmd = parse(text), me = await E.getUser(env, uid), b = await botInfo(env); if (!cmd || !me) return null;
  const open = { label: $t('Открыть Seriychik'), url: appUrl(b) }, invite = { label: $t('🔥 Зажечь огонёк'), url: inviteUrl(b.username, me) };
  let f = await E.pairFlame(env, uid, peer);
  const none = { text: $t('🔥 Давай держать огонёк: пишем друг другу каждый день, и он растёт.'), ...invite };
  if (['огонь', 'стат', 'лёд'].includes(cmd)) {
    if (!f) return none;
    f = (await E.mark(env, f, uid, date * 1000, 'command')).flame;
    const t = E.local(Date.now(), f.tz), done = f.last_day >= t.day, was = (await env.DB.prepare('SELECT uid FROM activity WHERE flame=? AND day=?').bind(f.id, t.day).all()).results.map(x => x.uid);
    if (cmd === 'огонь') return { text: f.streak ? $t`🔥 Наш огонёк горит ${days(f.streak)}\n${done ? $t('Сегодня оба на месте.') : was.includes(peer) ? $t('Ты уже здесь.') : $t`Жду твоё сообщение, осталось ${left(1440 - t.min)}.`}` : $t('🧊 Наш огонёк погас. Напиши мне, и лёд растает.'), ...open };
    if (cmd === 'лёд' && !f.streak) return { text: $t('🧊 Мы уже во льду. Напиши мне, и лёд растает.'), ...open };
    if (cmd === 'лёд') return { text: done ? $t('🔥 Сегодня не замёрзнем: день засчитан.') : $t`🧊 До заморозки ${left(1440 - t.min)}. ${was.includes(peer) ? '' : $t('Нужно твоё сообщение.')}`.trim(), ...open };
    const s = await E.stats(env, f);
    return { text: $t`📊 Мы и огонёк\n\n🔥 Серия: ${days(f.streak)}\n🏆 Рекорд: ${days(f.best)}${s.msgs ? '\n💬 ' + msgs(s.msgs) : ''}${s.days ? $t('\n📅 Общаемся ') + days(s.days) : ''}`, ...open };
  }
  if (cmd === 'зови') return f ? { text: $t`🔥 У нас уже есть огонёк: ${days(f.streak)}`, ...open } : none;
  if (cmd === 'профиль') return { text: $t`👤 ${me.first_name} в Seriychik`, label: $t('Открыть профиль'), url: await profileUrl(env, me) };
  if (cmd === 'приложение') return { text: $t('🔥 Seriychik — огонёк на двоих'), ...open };
  if (cmd === 'огоньки') { const r = await env.DB.prepare("SELECT COUNT(*) c, MAX(streak) m FROM flames WHERE (a=?1 OR b=?1) AND status='active' AND streak>0").bind(uid).first(); return { text: r.c ? $t`🔥 Горит огоньков: ${r.c}\nСамый долгий: ${days(r.m)}` : $t('🔥 Пока ни одного огонька. Зажжём?'), ...(r.c ? open : invite) }; }
  if (cmd === 'награды') { const l = (await env.DB.prepare('SELECT n FROM awards WHERE uid=? ORDER BY n').bind(uid).all()).results; return { text: l.length ? $t`🏆 Мои награды: ${l.map(x => x.n).join(', ')} дней` : $t('🏆 Первая награда ждёт на 3 дне'), ...open }; }
  if (cmd === 'как') return { text: $t('🔥 Пишем друг другу каждый день, и огонёк горит. Замолчали — он сереет и гаснет, а наши профили замерзают 🧊'), label: $t('Посмотреть, как это работает'), url: appUrl(b, 'how') };
  if (cmd === 'пинг') return { text: $t('🔥 Seriychik на связи'), ...open };
  return { text: $t('Команды Seriychik\n\n') + list().map(([k, d]) => `.${k} — ${d}`).join('\n'), ...open };
}
