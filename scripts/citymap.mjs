/* Достаёт из города то, что должен знать сервер: где лежат вещи и искры, куда падают искры в игре. Запуск: node scripts/citymap.mjs */
import { writeFileSync } from 'node:fs';
import { buildCity, ground } from '../public/city/js/city.js'; import { Phys } from '../public/city/js/phys.js'; import { ZONES } from '../public/city/js/play.js'; import { WEAR } from '../public/city/js/wear.js';
export function make() {
  const W = buildCity(), P = new Phys(W.b), r = v => +v.toFixed(1); let q = 4242; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
  const land = ZONES.map(z => { const l = []; for (let i = 0; i < 9000 && l.length < 60; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * (z.r - 8), x = z.x + Math.cos(a) * d, y = z.z + Math.sin(a) * d; if (x > 128 || y > 128 || x < -336 || y < -336 || ground(x, y) < -.1) continue; const L = P.near(x - 2, y - 2, x + 2, y + 2), [g] = P.floor(x, y, .3, .6, .1, L); if (g > .6 || L.some(c => c.y1 > g + .3 && c.y0 < 5 && x > c.x0 - .8 && x < c.x1 + .8 && y > c.z0 - .8 && y < c.z1 + .8) || W.water.some?.(w => Math.hypot(w[0] - x, w[1] - y) < 9) || l.some(p => Math.hypot(p[0] - x, p[2] - y) < 3.2)) continue; l.push([r(x), r(g + .15), r(y)]); } return l; });
  return `/* Собрано из public/city: node scripts/citymap.mjs */\nexport const SPOTS = ${JSON.stringify(Object.fromEntries(Object.entries(W.spots).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 3).map(r)])))};\nexport const SPARKS = ${JSON.stringify(W.sparks.map(s => s.slice(0, 3).map(r)))};\nexport const LAND = ${JSON.stringify(land)};\n`;
}
/* Названия и подсказки для раздела в приложении: без них пришлось бы грузить всю игру */
export const names = () => `/* Собрано из wear.js: node scripts/citymap.mjs */\nexport const NAMES = ${JSON.stringify(Object.fromEntries(WEAR.map(w => [w.id, [w.n, w.clue, w.perk || '']])))};\n`;
if (process.argv[1]?.endsWith('citymap.mjs')) writeFileSync(new URL('../src/citymap.js', import.meta.url), make()), writeFileSync(new URL('../public/city/js/names.js', import.meta.url), names());
