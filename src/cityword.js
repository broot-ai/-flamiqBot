/* Чат города общий, поэтому сервер убирает ссылки, номера и мат. Тексты никуда не записываются */
const LAT = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у', '0': 'о', '3': 'з', '4': 'ч', '6': 'б', '@': 'а', ё: 'е' };
const B = '(?<![а-я])', RU = [`${B}(?:на|по|о|от|за|ни|до|а|аху|раз)?ху[йеяиюё][а-я]*`, `[а-я]*пизд[а-я]*`, `${B}(?:за|на|вы|по|про|у|до|от|разъ?|съ?|въ?|объ?|при|пере|недо|долбо)?еб(?:а|у|л|н|ы|и|о[ншлм]|е[тшмн]|ё)[а-я]*`, `${B}бля(?:д[а-я]*|т[ьи]?)?(?![а-я])`, `${B}му(?:дак|дил|доз)[а-я]*`, `${B}пид[оа]р[а-я]*`, `${B}ган?дон[а-я]*`, `${B}шлюх[а-я]*`, `${B}сук(?:а|и|е|у|ин)(?![а-я])`, `${B}чурк[а-я]*`, `${B}хач(?:и|ей|а)?(?![а-я])`, `${B}залуп[а-я]*`].map(s => new RegExp(s, 'g'));
const EN = /\b(?:f+u+c+k\w*|sh[i1]t\w*|b[i1]tch\w*|n[i1]gg\w*|cunt\w*|whore\w*|faggot\w*)/gi;
export const plain = (s, n) => [...String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Co}\p{Cn}\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim();
export function mask(s) {
  const low = [...s.toLowerCase()], seen = low.map(c => LAT[c] || c).join(''), mix = /[а-я]/.test(s.toLowerCase()); let out = [...s];
  if (low.length === out.length) for (const [t, on] of [[low.map(c => c === 'ё' ? 'е' : c).join(''), true], [seen, mix]]) if (on && [...t].length === out.length) for (const r of RU) for (const m of t.matchAll(r)) { const a = [...t.slice(0, m.index)].length, n = [...m[0]].length; for (let i = a + 1; i < a + n; i++) out[i] = '•'; }
  return out.join('').replace(EN, m => m[0] + '•'.repeat(m.length - 1));
}
const LINK = /https?:|www\.|\bt\.me\b|telegram\.me|(?<![\p{L}\d])[\p{L}\d-]{2,}\s?[.•·]\s?(?:ru|com|net|org|me|io|xyz|рф|su|info|link|site|shop|online|app|top|club|pro|dev)(?![\p{L}])/iu, PHONE = /(?:\d[\s().+-]*){9,}/;
/* Возвращает чистый текст или причину отказа */
export function check(raw, names = []) {
  const s = plain(raw, 140); if (!s) return { no: '' };
  if (LINK.test(s)) return { no: 'Ссылки в общем чате не отправляются.' }; if (PHONE.test(s)) return { no: 'Не пишите номера телефонов и карт в общий чат.' };
  const has = new Set(names.map(n => n.toLowerCase()));
  return { s: mask(s.replace(/@(\w{3,32})/g, (m, n) => has.has(n.toLowerCase()) ? m : n)) };
}
