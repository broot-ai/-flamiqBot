/* Общие правила города: их одинаково читают игра и сервер */
export const CLASSIC = ['cap', 'shades', 'kicks', 'phones', 'scarf', 'pack', 'helmet', 'tophat', 'cape', 'coat', 'ring', 'pirate', 'skates', 'varsity', 'wings', 'crown'];
/* Тайники второй части. Последние три не лежат в городе: их дают за дело вдвоём */
export const HIDDEN = ['santa', 'chef', 'bowtie', 'ninja', 'medal', 'snorkel', 'nightcap', 'fins', 'propeller', 'aviator', 'halo', 'viking', 'jet', 'goldhood', 'laurel', 'twin'];
export const ITEMS = [...CLASSIC, ...HIDDEN], VARSITY = 40, GRANTED = ['goldhood', 'laurel', 'twin'];
export const SLOT = { cap: 'head', shades: 'face', kicks: 'feet', phones: 'ears', scarf: 'neck', pack: 'back', helmet: 'head', tophat: 'head', cape: 'back', coat: 'body', ring: 'waist', pirate: 'head', skates: 'feet', varsity: 'body', wings: 'back', crown: 'head', santa: 'head', chef: 'head', bowtie: 'neck', ninja: 'face', medal: 'neck', snorkel: 'face', nightcap: 'head', fins: 'feet', propeller: 'head', aviator: 'face', halo: 'head', viking: 'head', jet: 'back', goldhood: 'body', laurel: 'head', twin: 'neck' };
export const FIRE = ['fire', 'gold', 'red', 'pink', 'violet', 'blue', 'mint', 'green'];
/* Внешность героя. Это бесплатно и с самого начала; золотое пламя — награда за первые 16 вещей */
export const HOODS = { graphite: '#403c40', white: '#e9e5dc', red: '#c43a30', orange: '#e0762a', yellow: '#e0b02e', green: '#3f8a52', mint: '#4fb8a8', blue: '#2f6cb8', night: '#25324f', violet: '#7450b8', pink: '#e07aa4', brown: '#7a4e34' };
export const ICONS = { fire: 'Огонёк', heart: 'Сердце', star: 'Звезда', bolt: 'Молния', smile: 'Улыбка', crown: 'Корона', moon: 'Луна', none: 'Без рисунка' };
export const EYES = { std: 'Обычные', cool: 'Крутой', love: 'Влюблённый', five: 'Звёздный', wow: 'Удивлённый', angry: 'Сердитый', sleep: 'Сонный', yes: 'Подмигивает' };
export const SIZES = { s: ['Малыш', .86], m: ['Обычный', 1], l: ['Большой', 1.13] };
export const cleanStyle = c => { const o = {}; if (c && typeof c === 'object') for (const [k, L, d] of [['h', HOODS, 'graphite'], ['i', ICONS, 'fire'], ['e', EYES, 'std'], ['z', SIZES, 'm']]) if (typeof c[k] === 'string' && Object.hasOwn(L, c[k]) && c[k] !== d) o[k] = c[k]; return o; };
/* Стикеры: первые десять есть у всех, остальные открываются за искры */
export const EMO = [['hi', 'Привет'], ['lol', 'Ха-ха'], ['love', 'Люблю'], ['wow', 'Ого'], ['cry', 'Плачу'], ['angry', 'Злюсь'], ['yes', 'Да'], ['no', 'Нет'], ['come', 'За мной'], ['five', 'Дай пять'], ['cool', 'Круто', 25], ['dance', 'Танцую', 25], ['sleep', 'Сплю', 25], ['think', 'Думаю', 25], ['scared', 'Страшно', 25], ['party', 'Ура', 25]];
export const FREE = EMO.filter(e => !e[2]).map(e => e[0]);
export const QUICK = ['Привет!', 'Кто со мной?', 'Садись в машину', 'Жду на площади', 'Помоги найти вещь', 'Спасибо!', 'Давай в прятки', 'Мне пора'];
/* Раунды */
export const GAMES = {
  race: { n: 'Гонка', d: 'Бегите по кольцам. Кто первым пройдёт все, тот победил.', min: 1, sec: 110 },
  rain: { n: 'Дождь искр', d: 'Искры падают с неба. Соберите больше всех.', min: 1, sec: 70 },
  torch: { n: 'Вечный огонь', d: 'Схватите факел и не отдавайте. Догнали и коснулись — факел ваш.', min: 2, sec: 90 },
  hide: { n: 'Прятки', d: 'Прячьтесь и превращайтесь в предметы. Водящий ищет, кто тут живой.', min: 2, sec: 120 }
};
export const ORDER = ['race', 'hide', 'rain', 'torch'];
export const ZONES = [{ n: 'Площадь', x: 0, z: 0, r: 46 }, { n: 'Парк', x: 52, z: 26, r: 50 }, { n: 'Рынок', x: -52, z: 52, r: 46 }, { n: 'Коттеджи', x: -104, z: -52, r: 46 }, { n: 'Пляж', x: 104, z: 104, r: 46 }, { n: 'Стройка', x: -104, z: -104, r: 44 }, { n: 'Луна-парк', x: 26, z: -208, r: 46 }, { n: 'Старый город', x: -234, z: 26, r: 48 }];
/* Кольца стоят на улицах: оси улиц через 52 м: 26, 78, 130 и дальше на север и запад до -338 */
export const RACES = [
  { n: 'Вокруг площади', p: [[-22, 24], [22, 26], [26, 0], [26, -24], [52, -26], [78, -26], [78, 0], [78, 24], [52, 78], [26, 78], [0, 78], [-26, 78], [-26, 52], [-26, 26]] },
  { n: 'Через вокзал', p: [[-26, 30], [-26, 52], [-26, 78], [-52, 78], [-78, 78], [-78, 52], [-78, 26], [-52, 26], [-26, 26], [-26, 0], [-26, -26], [0, -26], [26, -26], [26, 0], [26, 24]] },
  { n: 'Северный круг', p: [[-24, -26], [-52, -26], [-78, -26], [-78, -52], [-78, -78], [-52, -78], [-26, -78], [0, -78], [26, -78], [52, -78], [78, -78], [78, -52], [78, -26], [52, -26], [26, -26]] },
  { n: 'К морю', p: [[30, 26], [52, 78], [78, 78], [78, 104], [78, 128], [104, 130], [128, 128], [130, 104], [130, 78], [104, 78], [78, 78], [78, 52], [78, 26], [52, -26], [26, -26]] },
  { n: 'Через весь остров', p: [[-26, -100], [-26, -130], [-26, -182], [-78, -182], [-130, -182], [-182, -182], [-182, -130], [-182, -78], [-182, -26], [-182, 26], [-130, 26], [-78, 26], [-26, 26]] }
];
export const RING = 4.6;
/* Во что можно превратиться в прятках */
export const MASKS = [['cone', 'Конус'], ['box', 'Коробка'], ['hydrant', 'Гидрант'], ['bush', 'Куст'], ['bin', 'Урна'], ['pot', 'Цветок в горшке'], ['ball', 'Мяч'], ['chair', 'Стул']];
/* Задания дня: три из списка, каждое по 20 искр */
export const QUESTS = { play: ['Сыграйте в двух играх города', 2], win: ['Победите в одной игре', 1], five: ['Дайте пять двум игрокам', 2], ride: ['Прокатитесь вдвоём в одной машине', 1], visit: ['Побывайте в восьми кварталах', 8], emo: ['Покажите пять эмоций рядом с другими', 5], spark: ['Соберите десять искр', 10], rain: ['Поймайте 15 искр в «Дожде искр»', 15] };
const SOLO = ['play', 'visit', 'rain', 'spark'], TEAM = ['win', 'five', 'ride', 'emo'];
export const questsOf = day => [SOLO[day % 4], SOLO[(day + 1 + (day / 4 | 0) % 3) % 4], TEAM[(day * 3) % 4]].filter((x, i, a) => a.indexOf(x) === i);
export const PAY = 20, PLATES = [[-17.5, 0], [17.5, 0]];
export const cityDay = t => Math.floor((t / 36e5 + 3) / 24), cityHour = t => (t / 32000 + 8) % 24;
