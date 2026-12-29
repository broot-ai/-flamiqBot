import { lang } from './lang.js';
/* Картинки с надписями на языке человека: public/l/<язык>. Чего там нет, заменяем похожей картинкой, где надпись переведена */
const SWAP = { 'gif/family': 'msg/more', 'gif/talk': 'msg/chat', 'gif/days': 'msg/brag', 'gif/first': 'msg/first', 'gif/sad': 'msg/lonely', 'gif/save': 'gif/hcold', 'gif/colors': 'promo/kcolors', 'gif/wear': 'promo/kparty', 'gif/walk': 'msg/map3d', 'gif/tree': 'promo/tree' };
const SAME = ['gif/worlds'];
export const art = (m, l = lang()) => l === 'ru' || SAME.includes(m) ? m : `l/${l}/${SWAP[m] || m}`;
/* Картинку заменили, а имя прежнее: Telegram помнит старую по адресу, поэтому меняем адрес */
const NEW = { 'msg/year': 2, 'msg/y27': 2 };
export const ver = m => NEW[m] ? '?v=' + NEW[m] : '';
export const swap = m => lang() === 'ru' ? m : SWAP[m] || m;
export const cover = (m, l = lang()) => l === 'ru' || SAME.includes(m) ? `post/${m.replace('/', '-')}.jpg` : `l/${l}/post/${(SWAP[m] || m).replace('/', '-')}.jpg`;
