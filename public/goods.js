import { L as $t } from './lang.js';
/* Что продают в городе: ключ, лавка, имя, цена в звёздах, подпись. Один список на игру, сервер и админку. Модели — в city/js/toys.js */
export const GOODS = [
  ['espresso', 'cafe', $t('Эспрессо'), 1, $t('Минута быстрого бега')],
  ['latte', 'cafe', $t('Латте с огоньком'), 2, $t('Две минуты быстрого бега')],
  ['cocoa', 'cafe', $t('Какао с зефиром'), 2, $t('Две минуты быстрого бега')],
  ['frappe', 'cafe', $t('Ледяной фраппе'), 3, $t('Три минуты быстрого бега')],
  ['pizza', 'food', $t('Пицца «Четыре огня»'), 3, $t('Три минуты быстрого бега')],
  ['ramen', 'food', $t('Рамен'), 4, $t('Четыре минуты быстрого бега')],
  ['steak', 'food', $t('Стейк с кукурузой'), 5, $t('Пять минут быстрого бега')],
  ['cake', 'food', $t('Торт с фейерверком'), 5, $t('Салют над городом')],
  ['daisy', 'flower', $t('Ромашки'), 3, $t('Можно подарить игроку')],
  ['tulip', 'flower', $t('Тюльпаны'), 5, $t('Можно подарить игроку')],
  ['sunflower', 'flower', $t('Подсолнухи'), 10, $t('Можно подарить игроку')],
  ['rose', 'flower', $t('Красные розы'), 25, $t('Можно подарить игроку')],
  ['popcorn', 'film', $t('Попкорн'), 1, $t('К любому фильму')]
];
export const GOOD = Object.fromEntries(GOODS.map(([k, shop, n, stars, t]) => [k, { k, shop, n, stars, t }]));
export const isGood = k => typeof k === 'string' && Object.hasOwn(GOOD, k), isFlower = k => isGood(k) && GOOD[k].shop === 'flower';
export const BOOST = { espresso: 60, latte: 120, cocoa: 120, frappe: 180, pizza: 180, ramen: 240, steak: 300, cake: 60, popcorn: 30 };
