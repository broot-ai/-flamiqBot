/* Новая запись в журнал обновлений: node scripts/news.mjs '{"t":"Заголовок","d":"Коротко","new":["…"],"fix":["…"],"up":["…"],"sec":["…"],"go":"premium"}'
   Без аргумента обновляет отпечаток кода у последней записи (если правили то же самое изменение до выкладки) */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const R = new URL('../', import.meta.url), F = new URL('src/newslist.js', R), SKIP = ['src/newslist.js', 'public/code.html'];
const walk = d => readdirSync(new URL(d, R), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]);
export function version() { const h = createHash('sha256'); for (const f of [...walk('src/'), ...walk('public/'), ...walk('migrations/'), 'wrangler.jsonc'].filter(f => !SKIP.includes(f)).sort()) h.update(f + '\0').update(readFileSync(new URL(f, R))); return h.digest('hex').slice(0, 10); }
if (process.argv[1]?.endsWith('news.mjs')) {
  const { NEWS } = await import(F), x = process.argv[2] ? JSON.parse(process.argv[2]) : NEWS.pop(); if (!x?.t) throw new Error('Нужен заголовок t'); x.v = version(); NEWS.push(x);
  writeFileSync(F, `/* Записи для канала «SERVER LOGS», новые внизу. Не правьте руками: node scripts/news.mjs */\nexport const NEWS = [\n${NEWS.map(n => '  ' + JSON.stringify(n)).join(',\n')}\n];\n`); console.log('№' + NEWS.length, x.v);
}
