/* Какие машины ездят по городу. Номер машины в потоке у всех одинаковый, поэтому вид по нему узнаёт и сервер, и каждый телефон */
export const DIM = {
  bus: { hw: 1.02, hl: 4.75, h: 2.9, s: [.93, .9, .86], max: 14 }, trolley: { hw: 1.02, hl: 4.75, h: 2.9, s: [.93, .9, .86], max: 14 }, fire: { hw: 1.12, hl: 3.55, h: 2.75, s: [.9, .9, .9], max: 19, siren: 1 }, garbage: { hw: 1.12, hl: 3.6, h: 3.1, s: [.9, .9, .9], max: 13 },
  police: { hw: .95, hl: 2.35, h: 1.6, s: [1, 1, 1], max: 22, siren: 1 }, ambulance: { hw: 1.0, hl: 2.8, h: 2.5, s: [.93, .93, .93], max: 19, siren: 1 }, truck: { hw: 1.12, hl: 2.9, h: 2.6, s: [.95, .95, .95], max: 15 }, school: { hw: 1.08, hl: 3.8, h: 2.6, s: [.94, .94, .94], max: 14 },
};
const CAR = { hw: .93, hl: 2.2 }; export const dim = ty => DIM[ty] || CAR;
const SPEC = { 2: 'bus', 4: 'police', 7: 'trolley', 9: 'garbage', 12: 'fire', 14: 'bus', 16: 'ambulance', 18: 'truck', 21: 'trolley', 24: 'school', 27: 'police', 30: 'bus', 33: 'garbage', 37: 'truck', 41: 'trolley', 45: 'ambulance', 49: 'fire', 54: 'bus' };
const TYPE = ['sedan', 'suv', 'sedan', 'van', 'sport', 'suv'], COL = ['#a51f24', '#1d3f6e', '#e4e2dc', '#f0b41c', '#2f5a44', '#1b1c1f', '#6f767c', '#c9c4b8'];
export const kindOf = n => ({ ty: SPEC[n] || TYPE[(n * 5 + 1) % 6], col: COL[(n * 3) % 8], m: n });
/* Места для машин, которые игроки забрали у водителей: номера после припаркованных */
export const OWN = 57, POOL = 24;

/* Скакуны на ранчо у зоопарка: вид, окрас, своё место. Номера общие у сервера и у всех игроков */
export const HERD = [['llama', '#ffffff', -164.4, -352.6, 2.4], ['llama', '#e9c49a', -161.2, -354.4, 2.9], ['llama', '#c79468', -164.6, -356.2, 1.9], ['llama', '#d9d4d0', -158.2, -353, 3.5], ['ram', '#ffffff', -139.6, -352.6, -2.4], ['ram', '#f0d3ae', -142.6, -354.6, -2.9], ['ram', '#ffffff', -139.4, -356.2, -1.9], ['ram', '#b9b2b0', -145.4, -353.4, -3.4]].map(([k, c, x, z, yaw]) => ({ k, c, x, z, yaw }));
/* Рост, высота спины, шаг, бег, прыжок */
export const RIDE = { llama: { sz: 1.28, back: 1.66, walk: 7.2, run: 13.4, jump: 8.6 }, ram: { sz: 1.3, back: 1.33, walk: 6.2, run: 10.8, jump: 11 } };
