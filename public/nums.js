import { L as $t } from './lang.js';
/* Цифры огонька: все наборы Юникода, где есть полный ряд от 0 до 9. Общие для приложения и сервера.
   Вид хранится как ключ набора, «_» в конце — пробел между огоньком и числом: 🔥𝟮𝟬 и 🔥 𝟮𝟬 */
const row = c => Array.from({ length: 10 }, (_, i) => String.fromCodePoint(c + i));
export const NUMS = {
  bold: [row(0x1D7EC), $t('Жирные')], norm: [row(48), $t('Обычные')], sup: [[...'⁰¹²³⁴⁵⁶⁷⁸⁹'], $t('Маленькие сверху')], sub: [row(0x2080), $t('Маленькие снизу')], serif: [row(0x1D7CE), $t('Жирные с засечками')], dbl: [row(0x1D7D8), $t('Контурные')],
  thin: [row(0x1D7E2), $t('Тонкие')], mono: [row(0x1D7F6), $t('Печатная машинка')], wide: [row(0xFF10), $t('Широкие')], ring: [['⓪', ...row(0x2460).slice(0, 9)], $t('В кружках')], dark: [['⓿', ...row(0x2776).slice(0, 9)], $t('В тёмных кружках')]
};
export const DEF = 'bold';
export const okNum = k => typeof k === 'string' && Object.hasOwn(NUMS, k.replace(/_$/, ''));
export const flameOf = (n, k = DEF) => { if (!okNum(k)) k = DEF; const d = NUMS[k.replace(/_$/, '')][0]; return '🔥' + (k.endsWith('_') ? ' ' : '') + String(n).replace(/\d/g, x => d[x]); };
/* Любая цифра любого набора: чтобы снять старую подпись при смене вида */
export const ANY = '[' + Object.values(NUMS).flatMap(x => x[0]).join('') + ']+';
