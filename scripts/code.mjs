/* Собирает public/code.html: серверный код одной страницей, чтобы его мог прочитать любой человек или ИИ.
   Запуск: node scripts/code.mjs. Тест следит, чтобы страница совпадала с кодом */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const R = new URL('../', import.meta.url), rd = f => readFileSync(new URL(f, R), 'utf8'), h = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), RAW = 'https://raw.githubusercontent.com/broot-ai/-flamiqBot/main/';
const FULL = [['src/guard.js', 'Замок и ластик: какие запросы к Telegram разрешены, что стирается из ответа'], ['src/userbot.js', 'Вход в аккаунт, сеанс, шифрование, проверка чатов'], ['src/year.js', '«Итоги года» и список близких'], ['src/commands.js', 'Команды с точкой'], ['src/points.js', 'Счётчики сообщений по видам'], ['src/soul.js', 'Аккаунт Серийчика: путь сообщения и ответ'], ['src/soulmem.js', 'Что Серийчик помнит о человеке, чего не помнит никогда и как всё стереть'], ['src/soulplan.js', 'Когда Серийчик пишет первым'], ['src/souleyes.js', 'Фото, видео, голосовые и ссылки, которые прислали Серийчику'], ['src/engine.js', 'Огоньки и запись отметок в базу'], ['src/admin.js', 'Админка: что видит владелец'], ['src/live.js', 'Описание профиля, поздравления, эмодзи-статус']];
export function page() {
  const all = readdirSync(new URL('src', R)).filter(f => f.endsWith('.js')).map(f => 'src/' + f), sql = readdirSync(new URL('migrations', R)).filter(f => f.endsWith('.sql')).sort().map(f => 'migrations/' + f), rest = [...all.filter(f => !FULL.some(x => x[0] === f)), 'wrangler.jsonc', 'test/flow.test.mjs'], a = f => `<li><a href="${RAW + f}">${f}</a></li>`;
  const code = (f, d) => `<h2 id="${f}">${f}</h2>\n<p>${d}. <a href="${RAW + f}">Этот же файл на GitHub</a></p>\n<pre>${h(rd(f).replace(/\n$/, '')).split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n')}</pre>`;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Код Seriychik</title>
<style>body{margin:0 auto;max-width:1000px;padding:24px 16px 60px;background:#101114;color:#dfe2e8;font:17px/1.5 system-ui,sans-serif}a{color:#74b9ff}pre{background:#1a1c21;border-radius:16px;padding:14px;font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}h2{margin-top:40px}</style></head><body>
<h1>Код Seriychik</h1>
<p>Серверный код Telegram-бота @SeriychikApp. Здесь файлы, которые работают с аккаунтом и сообщениями, целиком и с номерами строк. Остальные файлы по ссылкам ниже. Репозиторий: <a href="https://github.com/broot-ai/-flamiqBot">github.com/broot-ai/-flamiqBot</a>.</p>
<h2>Как это устроено</h2>
<ul>
<li>Вход в аккаунт работает на сервере Cloudflare, у каждого человека свой Durable Object. Сеанс хранится зашифрованным (AES-GCM), ключ получается из секрета BOT_TOKEN. Секрет есть у владельца.</li>
<li>Исключение одно: аккаунт самого Серийчика. Кто пишет ему, разговаривает с ИИ. Этот разговор хранится зашифрованным 7 дней, а важное о человеке — пока он не напишет «забудь меня» (src/soul.js, src/soulmem.js). Чаты людей между собой туда не попадают.</li>
<li>Telegram отдаёт сообщения на сервер вместе с текстом. Все запросы идут через guard() в src/guard.js: он пропускает только запросы из списков ALLOWED и READ, а wipe() стирает текст и вложения из ответа до того, как его получит остальной код.</li>
<li>Базу описывают миграции в конце страницы.</li>
<li>Чего код доказать не может: владелец сервера технически способен его изменить, а совпадение этой страницы с работающим сервером снаружи не проверить.</li>
</ul>
<h2>Файлы на этой странице</h2><ul>${FULL.map(([f, d]) => `<li><a href="#${f}">${f}</a>: ${d}</li>`).join('')}<li><a href="#migrations">migrations</a>: таблицы базы данных</li></ul>
<h2>Остальные файлы</h2><ul>${rest.map(a).join('')}</ul>
${FULL.map(x => code(...x)).join('\n')}
<h2 id="migrations">migrations</h2>
<pre>${sql.map(f => `-- ${f}\n${h(rd(f).trim())}`).join('\n\n')}</pre>
</body></html>
`;
}
if (process.argv[1]?.endsWith('code.mjs')) writeFileSync(new URL('public/code.html', R), page());
