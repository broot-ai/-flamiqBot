import { L as $t } from './lang.js';
import { album } from './album.js';
/* Вкладка «Игра»: город ещё строится, поэтому здесь трейлер и рассказ. Сама игра открывается из админки и по ссылке */
const I = {
  city: ['#ff7a2f', '<path fill-rule="evenodd" d="M4 21V4.500C4 3.700 4.700 3 5.500 3h6c.8 0 1.500.7 1.500 1.500V21ZM6.300 6v2h1.600V6Zm2.900 0v2h1.600V6Zm-2.900 4v2h1.600v-2Zm2.900 0v2h1.600v-2Zm-2.900 4v2h1.600v-2Zm2.900 0v2h1.600v-2ZM14.500 21V9.500h4c.8 0 1.500.7 1.500 1.500v10Zm1.800-8.500v2h1.600v-2Zm0 4v2h1.600v-2Z"/>'],
  car: ['#0a84ff', '<path d="M5.200 6.500C5.500 5.600 6.300 5 7.200 5h9.600c.9 0 1.700.6 2 1.500L20.500 11c.6.300 1 .9 1 1.600V18a1 1 0 0 1-1 1h-1.500a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H3.500a1 1 0 0 1-1-1v-5.400c0-.7.4-1.300 1-1.600ZM7 7.200 5.900 10.500h12.200L17 7.200Z"/>'],
  find: ['#af52de', '<circle cx="10.500" cy="10.500" r="6" fill="none" stroke="#fff" stroke-width="2.600"/><path d="m15 15 5.500 5.500" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'],
  pals: ['#34c759', '<circle cx="8.500" cy="8.500" r="3.700"/><circle cx="16.500" cy="9.500" r="3"/><path d="M1.500 19.500c0-3.600 3-6 7-6s7 2.400 7 6ZM17 19.500h5.500c0-3.400-2.500-5.400-6-5.400"/>']
};
const row = (k, t, d) => `<div class="row"><span class="tile" style="background:${I[k][0]}"><svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true">${I[k][1]}</svg></span><span class="t wrap"><b>${t}</b><span class="dim small wrap">${d}</span></span></div>`;
export function soonPage(root, x) {
  root.innerHTML = (x?.top || '') + $t`<div class="trl"><video src="/s/film/gorod.mp4" poster="/film/gorod.webp" preload="none" playsinline></video><button><span><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600c0 .8.9 1.300 1.600.8l10.200-6.800c.6-.4.6-1.200 0-1.600L9.600 4.400C8.900 3.900 8 4.400 8 5.200Z"/></svg>Смотреть трейлер</span></button></div>
  <h1 class="mid">Город ещё строится</h1><p class="mid dim">Мы делаем игру, в которой Серийчики живут в большом городе. Пока достраиваем улицы, посмотрите трейлер.</p><section class="alb"></section>
  <h2>Что вас ждёт</h2><div class="box">${row('city', $t('Большой город'), $t('Дома, метро, поезда, зоопарк и берег моря'))}${row('car', $t('Машины и транспорт'), $t('Садитесь за руль или катайтесь на поезде и метро'))}${row('find', $t('Вещи Серийчика'), $t('Их разнёс ветер. Нужно найти все'))}${row('pals', $t('Прогулки с друзьями'), $t('Видите друг друга, болтаете и играете вместе'))}</div>
  <button class="btn gap" data-a="help" data-k="channel">Узнать об открытии первым</button><p class="dim small mid">Когда город откроется, мы напишем в канале.</p>`;
  if (x) album(root.querySelector('.alb'), x); const v = root.querySelector('.trl video'), b = root.querySelector('.trl button');
  b.addEventListener('click', () => { b.hidden = true; v.controls = true; v.play().catch(() => { b.hidden = false; v.controls = false; }); });
  v.addEventListener('ended', () => { v.controls = false; b.hidden = false; v.load(); }); v.addEventListener('error', () => { b.hidden = false; v.controls = false; });
}
