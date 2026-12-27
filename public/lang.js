/* Языки. L`…` — перевод текста с подстановками, T('…') — перевод готовой строки. Ключ словаря — русский текст.
   Словари: public/lang/en.js, de.js, fr.js, собирает их node scripts/lang.mjs */
export const LANGS = { ru: 'Русский', en: 'English', de: 'Deutsch', fr: 'Français' };
/* В браузере язык один на всю страницу, на сервере свой у каждого запроса: src/lang.js подменяет выбор */
const own = { lang: globalThis.LANG in LANGS ? globalThis.LANG : 'ru', dict: globalThis.DICT || {} };
let pick = () => own; export const setPick = f => { pick = f; };
export const lang = () => pick().lang, locale = () => ({ ru: 'ru-RU', en: 'en-GB', de: 'de-DE', fr: 'fr-FR' })[lang()];
/* Число и слово: русские три формы, в остальных языках две (вторая и третья совпадают) */
export const form = (n, a, b, c) => { if (lang() !== 'ru') return Math.abs(n) === 1 || lang() === 'fr' && Math.abs(n) < 2 ? a : c; const x = Math.abs(n) % 10, y = Math.abs(n) % 100; return x === 1 && y !== 11 ? a : x > 1 && x < 5 && (y < 12 || y > 14) ? b : c; };

const CYR = /[а-яё]/i, INLINE = /^<\/?(?:b|i|em|strong|br|a|code|u|s|q|small|kbd|wbr)\b/i, ATTR = /\b(aria-label|alt|title|placeholder|content|data-t|label)="([^"]*[а-яё][^"]*)"/gi;
/* Режет строку на куски: разметка остаётся, тексты между тегами идут в словарь целой фразой вместе с <b> и ссылками внутри */
export function cut(s) {
  const out = [], put = (x, t) => { if (x) { const l = out[out.length - 1]; if (!t && l && !l.t) l.x += x; else out.push({ x, t }); } };
  const flush = seg => {
    if (!CYR.test(seg.replace(/<[^<>]*>/g, ''))) { tags(seg); return; }
    let [, a, m, z] = /^((?:\s|<[^<>]*>)*)([\s\S]*?)((?:\s|<[^<>]*>)*)$/.exec(seg);
    if (/<\/?(?!br)[a-z]/i.test(m)) { /* внутри есть разметка: вернём ей пару снаружи */ [, a, m, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(seg); }
    if (/<[^<>]*(?:aria-label|alt|title|placeholder)="/.test(m) || /<[^<>]*class="[^"]*\{/.test(m) && 0) { /* редкий случай: переводим как есть */ }
    tags(a); put(m, 1); tags(z);
  };
  const tags = x => { let i = 0; for (const m of x.matchAll(ATTR)) { const p = m.index + m[1].length + 2; put(x.slice(i, p)); put(m[2], 1); i = p + m[2].length; } put(x.slice(i)); };
  let seg = ''; for (const p of s.split(/(<[^<>]*>)/)) { if (p[0] === '<' && p.endsWith('>') && !INLINE.test(p)) { flush(seg); seg = ''; tags(p); } else seg += p; } flush(seg);
  return out;
}
/* Метки подстановок внутри куска нумеруем с нуля, чтобы ключ не зависел от соседей */
export const norm = x => { const ids = []; const k = x.replace(/\u0001(\d+)\u0002/g, (_, n) => { let i = ids.indexOf(n); if (i < 0) i = ids.push(n) - 1; return `{${i}}`; }); return { k, ids }; };
const memo = new Map();
function build(key) {
  const { lang: l, dict } = pick(), id = l + key; let r = memo.get(id); if (r) return r;
  const s = cut(key).map(p => { if (!p.t) return p.x; const { k, ids } = norm(p.x), v = dict[k]; return v === undefined ? p.x : v.replace(/\{(\d)\}/g, (_, i) => ids[i] === undefined ? _ : `\u0001${ids[i]}\u0002`); }).join('');
  r = s.split(/\u0001(\d+)\u0002/); if (memo.size > 6000) memo.clear(); memo.set(id, r); return r;
}
export function L(s, ...v) {
  const str = typeof s === 'string'; if (pick().lang === 'ru') return str ? s : s.reduce((a, x, i) => a + v[i - 1] + x);
  const r = build(str ? s : s.reduce((a, x, i) => a + `\u0001${i - 1}\u0002` + x)); if (r.length === 1) return r[0];
  let o = r[0]; for (let i = 1; i < r.length; i += 2) o += v[r[i]] + r[i + 1]; return o;
}
/* Готовая строка с сервера: ищем её целиком, а если в ней были подстановки — по образцу */
let pats; export function T(x) {
  const { lang: l, dict } = pick(); if (l === 'ru' || typeof x !== 'string' || !CYR.test(x)) return x; if (dict[x] !== undefined) return dict[x];
  if (pats?.l !== l) pats = { l, a: Object.keys(dict).filter(k => /\{0\}/.test(k) && k.replace(/\{\d\}/g, '').replace(/[^а-яё]/gi, '').length > 3).sort((a, b) => b.length - a.length).map(k => [new RegExp('^' + k.split(/\{\d\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]*?)') + '$'), k]) };
  for (const [re, k] of pats.a) { const m = re.exec(x); if (m) { const o = [...k.matchAll(/\{(\d)\}/g)].map(q => q[1]); return dict[k].replace(/\{(\d)\}/g, (_, i) => T(m[1 + o.indexOf(i)] ?? '')); } }
  return L(x);
}
/* Готовая разметка страницы: переводим один раз, до того как на ней что-то ожило */
export const page = (...ids) => { document.documentElement.lang = lang(); if (lang() !== 'ru') for (const i of ids) { const e = document.querySelector(i); if (e) e.innerHTML = L(e.innerHTML); } };
/* Тексты внутри данных (названия вещей, игр, мест) */
export const deep = (o, seen = new Set()) => { if (!o || typeof o !== 'object' || seen.has(o)) return o; seen.add(o); for (const k of Object.keys(o)) if (typeof o[k] === 'string') { const t = T(o[k]); if (t !== o[k]) o[k] = t; } else deep(o[k], seen); return o; };
