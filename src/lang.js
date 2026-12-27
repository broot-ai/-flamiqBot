/* Язык на сервере. У каждого запроса свой: его несёт AsyncLocalStorage, поэтому два человека одновременно не путаются.
   Письмо другому человеку собираем на его языке: say(env, uid, () => [письмо, кнопки]) */
import { AsyncLocalStorage } from 'node:async_hooks';
import { LANGS, locale, setPick } from '../public/lang.js';
import en from './lang/en.js';
import de from './lang/de.js';
import fr from './lang/fr.js';
export { L, T, form, locale, lang, LANGS } from '../public/lang.js';
const DICT = { ru: {}, en, de, fr }, RU = { lang: 'ru', dict: {} }, als = new AsyncLocalStorage();
setPick(() => als.getStore() || RU);
export const isLang = l => typeof l === 'string' && Object.hasOwn(LANGS, l);
const box = l => ({ lang: isLang(l) ? l : 'ru', dict: DICT[isLang(l) ? l : 'ru'] });
/* Язык Telegram → наш. Соседям по русскому языку русский понятнее английского */
export const guess = c => { c = String(c || '').slice(0, 2).toLowerCase(); return isLang(c) ? c : !c || /^(uk|be|kk|uz|ky|tg|hy|az|ka|tt|mo|ro)$/.test(c) ? 'ru' : 'en'; };
export const speak = (l, fn) => als.run(box(l), fn);
/* Внутри speak можно уточнить язык, когда стало известно, кто пришёл */
export const turn = l => { const s = als.getStore(); if (s) Object.assign(s, box(l)); };
/* Выбранный язык, а пока не выбран — язык Telegram, с которым человек пришёл впервые. Нет человека — null */
export const pickOf = u => u ? isLang(u.lang) ? u.lang : isLang(u.code) ? u.code : 'ru' : null;
export const langOf = async (env, uid) => pickOf(await env.DB.prepare('SELECT lang, code FROM users WHERE id=?').bind(uid).first());
export const speakTo = async (env, uid, fn) => speak(await langOf(env, uid), fn);
/* «9 января» внутри готового текста → дата на нужном языке */
const MON = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
export const dates = s => s.replace(new RegExp(`(\\d{1,2}) (${MON.join('|')})`, 'g'), (_, d, m) => new Date(Date.UTC(2027, MON.indexOf(m), d)).toLocaleDateString(locale(), { day: 'numeric', month: 'long', timeZone: 'UTC' }));
