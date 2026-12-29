import { star } from '../../star.js';
import { L as $t } from '../../lang.js';
/* Окно оплаты Telegram всегда вертикальное, а игра лежит на боку. На время оплаты поверх игры встаёт вертикальный экран с покупкой, потом игра возвращается.
   ask — получить счёт, img, n, price — что покупаем. Возвращает [счёт, ответ Telegram] */
export async function pay(WA, ask, { img, n, price }) {
  let e = null; if (document.getElementById('g').dataset.rot) {
    e = document.createElement('div'); e.id = 'pay'; e.innerHTML = `<img alt=""><b></b><span>${star('st')}${Number(price) || ''}</span><p>${$t('Поверните телефон вертикально')}</p>`; e.querySelector('img').src = img; e.querySelector('b').textContent = n; document.body.append(e); void e.offsetWidth; e.classList.add('on');
  }
  try { const o = await ask(); return [o, await new Promise(r => WA.openInvoice(o.link, r))]; } finally { if (e) { e.classList.remove('on'); setTimeout(() => e.remove(), 260); } }
}
