/* Фазы светофоров без картинки: их считают одинаково и телефон, и сервер */
import { open } from './land.js';
const CYCLE = 18;
/* Светофор стоит там, где сходятся хотя бы три улицы, через один перекрёсток */
export const lit = (i, j) => (i + j) % 2 === 0 && [0, 1, 2, 3].filter(d => open(i, j, d)).length > 2;
/* 0 красный, 1 жёлтый, 2 зелёный для едущих в сторону d; t — секунды */
export function phase(i, j, d, t) { let q = ((t + (i * 5 + j * 3 + 45) % 9 * 2) % CYCLE + CYCLE) % CYCLE; if (d % 2) q = (q + CYCLE / 2) % CYCLE; return q < 6.8 ? 2 : q < 8.3 ? 1 : 0; }
