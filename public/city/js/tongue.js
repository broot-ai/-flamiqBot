/* Перевод данных игры при запуске: вещи, игры, места, стикеры. Сами данные остаются русскими, их читает и сервер */
import { deep } from '../../lang.js';
import * as P from './play.js';
import { NAMES } from './names.js';
import { NAMES as PLACES } from './land.js';
import { STOPS } from './rail.js';
import { WEAR } from './wear.js';
for (const x of [P.ICONS, P.EYES, P.SIZES, P.EMO, P.GAMES, P.RACES, P.MASKS, P.QUESTS, NAMES, PLACES, STOPS, WEAR]) deep(x);
