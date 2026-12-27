/* Раздел «Город»: вход в игру, найденные вещи, дела на сегодня и лучшие */
import { CLASSIC, HIDDEN, ITEMS } from './city/js/play.js';
import { NAMES } from './city/js/names.js';
const FL = '<img class="tfl" src="/flame.webp" alt="">';
export const thing = (k, c = '') => { const i = ITEMS.indexOf(k); return `<i class="thg ${c}" style="background-position:${i % 8 * 14.2857}% ${(i >> 3) * 33.3334}%"></i>`; };
const men = n => { const a = n % 10, b = n % 100; return n + ' ' + (a > 1 && a < 5 && (b < 12 || b > 14) ? 'человека' : 'человек'); };
export const online = n => n ? `Сейчас там ${men(n)}` : 'Сейчас там тихо, зайдите первым';
/* Карточка на главной */
export const townCard = c => `<button class="tcard" data-a="town"><img src="/city/pic.webp" alt=""><span class="t"><b>Город Серийчика</b><span>${c.found ? `Найдено ${c.found} из ${ITEMS.length}. ` : ''}${online(c.online)}</span></span></button>`;
export async function townPage(o) {
  const { root, call, esc, isOpen } = o; root.innerHTML = '<div class="sk"></div>'; let c; try { c = await call('city'); } catch (e) { if (isOpen()) root.innerHTML = `<div class="empty"><h1>Город не открылся</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="town">Попробовать ещё раз</button></div>`; return; } if (!isOpen()) return;
  const has = k => c.items.includes(k), grid = l => `<div class="things">${l.map(k => `<button data-a="thing" data-k="${k}" class="${has(k) ? '' : 'no'}" aria-label="${has(k) ? esc(NAMES[k][0]) : 'Ещё не найдено'}">${thing(k)}<span>${has(k) ? esc(NAMES[k][0]) : 'Не найдено'}</span></button>`).join('')}</div>`;
  root.innerHTML = `<div class="tcard big"><img src="/city/pic.webp" alt="Серийчики на площади города"></div><h1 class="mid">Город Серийчика</h1><p class="mid dim">${c.pals.length ? `В городе ${c.pals.length > 1 ? 'ваши друзья' : 'ваш друг'}: ${esc(c.pals.join(', '))}` : online(c.online)}</p><button class="btn" data-a="toplay">${c.been ? 'Вернуться в город' : 'Войти в город'}</button>${c.open ? '<button class="btn alt" data-a="citycall">Позвать друга</button>' : '<p class="dim small mid">Игра на доработке. Её видят и открывают только администраторы.</p>'}
  <h2>Найдено ${c.items.length} из ${c.all}</h2><p class="dim small">Нажмите на вещь, чтобы узнать, где она была или где её искать.</p>${grid(CLASSIC)}<h2>Тайники</h2>${grid(HIDDEN)}
  <h2>Дела на сегодня</h2><div class="box">${c.quests.map(q => `<div class="row"><span class="t wrap">${esc(q.t)}</span><span class="n${q.ok ? '' : ' dim'}">${q.ok ? '✓' : `${q.n} из ${q.of}`}</span></div>`).join('')}</div>
  <h2>Ваш счёт</h2><div class="box">${[['Искры', c.money], ['Победы в играх', c.wins], ['Сыграно игр', c.games], ['Дали пять', c.fives]].map(([t, n]) => `<div class="row"><span class="t">${t}</span><span class="n">${n}</span></div>`).join('')}</div>
  ${c.top.length ? `<h2>Больше всех нашли</h2><div class="box">${c.top.map((x, i) => `<div class="row${x.me ? ' mine' : ''}"><span class="n dim">${i + 1}</span><span class="t"><b>${esc(x.n)}</b>${x.wins ? `<span class="dim small">Побед: ${x.wins}</span>` : ''}</span><span class="n">${x.found}</span></div>`).join('')}</div>` : ''}
  <p class="dim small mid">В городе другие игроки видят ваше имя, самую большую серию и наряд. Чат там общий, сервер его не записывает. Можно гулять и одному.</p>`; void FL;
}
export const thingSheet = (k, has, esc) => `<div class="thbig${has ? '' : ' no'}">${thing(k)}</div><h2 class="mid big">${has ? esc(NAMES[k][0]) : 'Ещё не найдено'}</h2><p class="mid">${esc(NAMES[k][1])}</p>${has && NAMES[k][2] ? `<p class="mid dim">${esc(NAMES[k][2])}</p>` : ''}<button class="btn" data-a="${has ? 'close' : 'toplay'}">${has ? 'Понятно' : 'Искать'}</button>`;
