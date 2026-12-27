/* Что продают в городе: ключ, лавка, имя, цена в звёздах, подпись. Один список на игру, сервер и админку. Модели — в city/js/toys.js */
export const GOODS = [
  ['espresso', 'cafe', 'Эспрессо', 1, 'Минута быстрого бега'],
  ['latte', 'cafe', 'Латте с огоньком', 2, 'Две минуты быстрого бега'],
  ['cocoa', 'cafe', 'Какао с зефиром', 2, 'Две минуты быстрого бега'],
  ['frappe', 'cafe', 'Ледяной фраппе', 3, 'Три минуты быстрого бега'],
  ['pizza', 'food', 'Пицца «Четыре огня»', 3, 'Три минуты быстрого бега'],
  ['ramen', 'food', 'Рамен', 4, 'Четыре минуты быстрого бега'],
  ['steak', 'food', 'Стейк с кукурузой', 5, 'Пять минут быстрого бега'],
  ['cake', 'food', 'Торт с фейерверком', 5, 'Салют над городом'],
  ['daisy', 'flower', 'Ромашки', 3, 'Можно подарить игроку'],
  ['tulip', 'flower', 'Тюльпаны', 5, 'Можно подарить игроку'],
  ['sunflower', 'flower', 'Подсолнухи', 10, 'Можно подарить игроку'],
  ['rose', 'flower', 'Красные розы', 25, 'Можно подарить игроку'],
  ['popcorn', 'film', 'Попкорн', 1, 'К любому фильму']
];
export const GOOD = Object.fromEntries(GOODS.map(([k, shop, n, stars, t]) => [k, { k, shop, n, stars, t }]));
export const isGood = k => typeof k === 'string' && Object.hasOwn(GOOD, k), isFlower = k => isGood(k) && GOOD[k].shop === 'flower';
export const BOOST = { espresso: 60, latte: 120, cocoa: 120, frappe: 180, pizza: 180, ramen: 240, steak: 300, cake: 60, popcorn: 30 };
