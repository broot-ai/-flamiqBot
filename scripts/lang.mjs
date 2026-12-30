/* Собирает словари из scripts/words.json: { русский: [английский, немецкий, французский] }.
   src/lang — для бота и сервера, public/lang — для приложения, public/lang/city-* — для игры.
   Запуск: node scripts/lang.mjs. Покажет русские тексты, которых нет в словаре: node scripts/lang.mjs нет */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const R = new URL('..', import.meta.url).pathname, W = JSON.parse(readFileSync(R + 'scripts/words.json', 'utf8')), LS = ['en', 'de', 'fr'];
const skip = /shader|codeview|lottie|qr\.js|^lang\.js|models|skins|body|three|xmas|solid|newslist|citymap|widths/, read = (d, only) => readdirSync(R + d).filter(f => /\.(js|html)$/.test(f) && !skip.test(f) && (!only || only.test(f))).map(f => readFileSync(R + d + '/' + f, 'utf8')).join('\n');
const src = read('src'), app = read('public') + read('public/city/js', /^(names|play)\.js/), village = read('public/village/js') + read('public/village') + readFileSync(R + 'src/village.js', 'utf8') + read('src', /^api\.js/), city = read('public/city/js') + read('public/city') + read('public', /^(goods|toylist)\.js/) + read('src', /^(city|goods|toys|tg|api)\.js/);
/* Слово ищем в исходнике по самому длинному куску между подстановками */
const piece = k => k.split(/\{\d\}/).sort((a, b) => b.length - a.length)[0].replace(/\\/g, '\\\\').replace(/\n/g, '\\n'), has = (t, k) => { const p = piece(k); return t.includes(p) || t.includes(p.replace(/'/g, "\\'")); };
const lit = readFileSync(R + 'public/zov.js', 'utf8'), out = { 'src/lang/': src + lit + read('public', /^(goods|toylist|levels)\.js/), 'public/lang/': app + readFileSync(R + 'src/city.js', 'utf8'), 'public/lang/city-': city, 'public/lang/village-': village };
for (const d of ['src/lang', 'public/lang']) mkdirSync(R + d, { recursive: true });
for (const [p, text] of Object.entries(out)) { const keys = Object.keys(W).filter(k => has(text, k)); LS.forEach((l, i) => { const o = JSON.stringify(Object.fromEntries(keys.map(k => [k, W[k][i]]))).replace(/\u2028|\u2029/g, ''); writeFileSync(`${R}${p}${l}.js`, `/* Собрано: node scripts/lang.mjs */\n${p.startsWith('src') ? 'export default ' : 'window.DICT = '}${o};\n`); }); console.log(p, keys.length); }
