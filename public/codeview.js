/* Шторка с кодом замка: подсветка, номера строк и разбор простыми словами.
   Сам код приходит из guard.txt — это копия src/guard.js, их совпадение проверяет тест */
const h = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* Порядок важен: комментарий, ключ в кавычках, строка, регулярное выражение, слово, число */
const RE = /(\/\*[\s\S]*?\*\/)|('[^'\n]*')(?=\s*:)|('[^'\n]*'|`[^`]*`)|(\/(?![*\/ ])(?:\\.|\[[^\]\n]*\]|[^\/\n\\])+\/[a-z]*)|\b(export|const|function|return|if|for|of|typeof|new|continue)\b|\b(\d[\d.e]*)\b|([A-Za-z_$][\w$]*)(?=\()/g, CL = ['', 'hl-c', 'hl-k', 'hl-s', 'hl-x', 'hl-w', 'hl-n', 'hl-f'];
export function paint(src) {
  const out = ['']; let at = 0;
  const put = (t, c) => t.split('\n').forEach((x, i) => { if (i) out.push(''); if (x) out[out.length - 1] += c ? `<i class="${c}">${h(x)}</i>` : h(x); });
  for (const m of src.matchAll(RE)) { put(src.slice(at, m.index)); put(m[0], CL[m.findIndex((x, i) => i && x !== undefined)]); at = m.index + m[0].length; }
  put(src.slice(at)); return out;
}
/* [где это в коде, заголовок, простыми словами]. Место ищем по кусочку строки */
export const PARTS = [
  ['export const ALLOWED', 'Список разрешённого', 'Это главный список. Каналов, пересылки, удаления чатов и звёзд в списке нет.'],
  ["'auth.SendCode'", 'Вход', 'Прислать код, принять код или пароль, показать QR. Нужно один раз, когда вы входите сами.'],
  ["'auth.ExportAuthorization'", 'Переход между серверами', 'У Telegram несколько серверов. Эти два запроса переносят вход на нужный. В аккаунте ничего не меняется.'],
  ["'auth.LogOut'", 'Выход', 'Завершает только сеанс Серийчика. Ваш телефон и другие устройства остаются в аккаунте.'],
  ["'account.ChangeAuthorizationSettings'", 'Звонки и секретные чаты', 'Выключает их для Серийчика. Условие === \'0\' значит «только свой сеанс», чужие трогать нельзя.'],
  ["'account.ResetAuthorization'", 'Выгнать чужой вход', 'Работает, только если вы включили «Защиту аккаунта». kick пропускает один-единственный сеанс: тот, который вы не признали своим. Нажать «Выгнать» можете вы, а если разрешили, и выбранный друг.'],
  ["'contacts.AddContact'", 'Огонёк у имени друга', 'Меняет имя контакта в вашей книге: «Аня» становится «Аня 🔥12». Видите это только вы.'],
  ["'account.UpdateProfile'", 'Ваше имя и описание', 'Ставит огонёк у вашего имени или в описании. Работает, только если вы сами включили.'],
  ["'messages.ToggleDialogPin'", 'Закрепить и папка', 'Закрепляет бота в чатах и собирает папку «Огоньки». Тоже только по вашему переключателю.'],
  ["'messages.SendMessage'", 'Сообщение по вашей кнопке', 'Сам написать никому нельзя. Когда вы нажали «Написать другу» или «Напомнить другу», poke пропускает одно сообщение: готовую фразу, которая видна под кнопкой, и только другу с огоньком. Ещё можно положить в «Отложенные» поздравление, текст которого написали вы. Аккаунт самого Серийчика пишет тому, кому его попросили написать; ваш аккаунт в этом не участвует.'],
  ["'messages.EditMessage'", 'Команды с точкой', 'Вы пишете .огонь, и ваше сообщение превращается в ответ.'],
  ["'messages.SendReaction'", 'Аккаунт самого Серийчика', 'Реакция, «в сети» и «выбирает стикер». me открыт только у аккаунта Серийчика и только в чате, где он сейчас отвечает. У вас это не работает.'],
  ["'phone.ReceivedCall'", 'Звонки Серийчика', 'Работают только у аккаунта самого Серийчика. Он снимает трубку, когда звонят ему, и перезванивает тому, кто сам написал «позвони мне»: dial открыт только на этого человека. С вашего аккаунта позвонить нельзя.'],
  ['export const READ', 'Что можно смотреть', 'Второй список. Эти запросы только показывают данные и ничего не меняют. Сообщения — только из чатов с огоньком. Скачать можно лишь аватарки: фото и голосовые из чатов закрыты.'],
  ['export function may', 'Проверка', 'Берёт имя запроса и ищет его в двух списках. Нашла — «можно», не нашла — «нельзя».'],
  ['const DOT', 'Ластик', 'Стирает текст, ссылки и вложения в каждом сообщении. От вложения остаётся только вид: фото, голосовое или кружок. Не трогает одну вещь — вашу собственную команду вроде .огонь.'],
  ['export function guard', 'Сам замок', 'Встаёт между Серийчиком и Telegram. Разрешённый ответ сначала проходит через ластик. Запретный запрос не уходит вовсе, вместо него ошибка «Серийчику это запрещено».'],
  ['export function eraseBot', 'Ластик для «Серия растёт сама»', 'Там сообщения приходят боту. С ними то же самое: текст и подписи стираются сразу.']
];
/* Путь сообщения. Строки взяты из рабочих файлов слово в слово, за этим следит тест */
export const PATH = [
  ['src/guard.js', `  if (typeof m.message === 'string' && !(m.out && DOT.test(m.message))) m.message = '';`, 'Ластик', 'm.message — это текст сообщения. Здесь он заменяется на пустоту. Условие после «!» оставляет одно исключение: сообщение отправили вы (m.out), и это команда вроде .огонь.'],
  ['src/guard.js', `if (may(r, chat, kick, poke, me, line, dial)) return wipe(await go.call(c, r, ...a));`, 'Где он стоит', 'Через эту строку идёт каждый запрос к Telegram. wipe запускает ластик на ответе, и только потом ответ получает остальная программа.'],
  ['src/guard.js', `  'messages.GetHistory': (r, chat) => chat(Number(r.peer?.userId)),`, 'Только чаты с огоньком', 'Сообщения можно запросить только из разрешённого чата. Остальные закрыты, в том числе чат Telegram с кодами входа.'],
  ['src/userbot.js', `if (m.date && !m.offline && !m.viaBusinessBotId && E.local(m.date * 1000, f.tz).day >= today - 1 && E.local(m.date * 1000, f.tz).day > f.last_day) await this.mark(peer, !!m.out, m.date);`, 'Кто и когда', 'Так засчитывается день. Дальше уходят три вещи: чат, кто написал (m.out) и дата (m.date).'],
  ['src/engine.js', `'INSERT OR IGNORE INTO activity(flame,day,uid,src,ts) VALUES(?,?,?,?,?)'`, 'Запись в базу', 'Пять полей: какой огонёк, какой день, кто написал, откуда узнали и время. Поля для текста нет.']
];
const COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="3"/><path d="M15 9V5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5"/></svg>', OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.500 5.500 5.500L20 7"/></svg>';
/* Какие строки к какому пункту относятся: от его места до следующего пункта, без пустых строк и чужих пояснений */
export function spans(lines) {
  const at = PARTS.map(([a]) => lines.findIndex(l => l.includes(a)));
  return at.map((a, i) => { let to = i + 1 < at.length ? at[i + 1] : lines.length; if (!i) to = a + 1; while (to - 1 > a && /^\s*(\/\*.*\*\/|\};?|)\s*$/.test(lines[to - 1]) && i < at.length - 1) to--; return [a, to]; });
}
export function codeSheet(src, v = 'parts') {
  src = src.trim(); const L = paint(src), sp = spans(src.split('\n')), own = i => sp.findIndex(([a, b]) => i >= a && i < b);
  const line = (x, i) => { const k = own(i); return `<div class="cdl${k < 0 ? '' : ' cdh'}"${k < 0 ? '' : ` data-p="${k}"`}><s>${i + 1}</s><code>${x || ' '}</code></div>`; };
  return `<h2 class="mid big">Код Серийчика</h2>
  <div class="cdg" role="tablist">${[['msg', 'Сообщения'], ['parts', 'Запреты'], ['code', 'Весь код']].map(([k, t]) => `<button role="tab" aria-selected="${k === v}" data-v="${k}">${t}</button>`).join('')}</div>
  <div class="cdp" data-t="msg"${v === 'msg' ? '' : ' hidden'}><p>Путь сообщения от Telegram до базы. Текст пропадает на первом же шаге.</p>${PATH.map(([f, c, t, d]) => `<section><h3>${t}</h3><p>${h(d)}</p><div class="cdb cdm"><small>${f}</small>${paint(c.replace(/^ {2}/gm, '')).map(x => `<span class="cdl one"><code>${x}</code></span>`).join('')}</div></section>`).join('')}</div>
  <div class="cdp" data-t="parts"${v === 'parts' ? '' : ' hidden'}><p>Каждый запрос к Telegram сверяется с этими списками. Чего в них нет, того программа сделать не может.</p>${PARTS.map(([, t, d], k) => `<section><h3>${t}</h3><p>${h(d)}</p><button class="cdb cdm" data-go="${k}" aria-label="Показать в коде: ${t}">${L.slice(sp[k][0], Math.min(sp[k][1], sp[k][0] + 3)).map((x, i) => `<span class="cdl"><s>${sp[k][0] + i + 1}</s><code>${x}</code></span>`).join('')}</button></section>`).join('')}</div>
  <div class="cdb cdf" data-t="code"${v === 'code' ? '' : ' hidden'}><div class="cdt"><span>guard.js</span><button data-copy>Копировать${COPY}</button></div><p class="cdn">Нажмите на строку, и я объясню её</p><div class="cdc">${L.map(line).join('')}</div></div>
  <button class="btn" data-a="close">Назад</button><button class="link wide" data-a="ghguard">Сверить с кодом на GitHub</button>`;
}
export function wire(root, src, hap, copy) {
  const $ = s => root.querySelector(s), full = $('.cdf'), tip = $('.cdn'); src = src.trim();
  const view = v => { root.querySelectorAll('[data-t]').forEach(e => { e.hidden = e.dataset.t !== v; }); root.querySelectorAll('.cdg button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); };
  const pick = k => { full.querySelectorAll('.cdl').forEach(e => e.classList.toggle('cdo', e.dataset.p === String(k))); tip.innerHTML = `<b>${PARTS[k][1]}.</b> ${h(PARTS[k][2])}`; tip.classList.add('cdo'); };
  root.addEventListener('click', e => {
    const v = e.target.closest('[data-v]'), g = e.target.closest('[data-go]'), l = e.target.closest('.cdf .cdh'), c = e.target.closest('[data-copy]');
    if (v) { hap(); view(v.dataset.v); } else if (g) { hap(); view('code'); pick(+g.dataset.go); full.querySelector('.cdl.cdo').scrollIntoView({ block: 'center' }); } else if (l) { hap(); pick(+l.dataset.p); }
    else if (c) { copy(src, 'Код скопирован'); c.innerHTML = 'Скопировано' + OK; setTimeout(() => { c.innerHTML = 'Копировать' + COPY; }, 2000); }
  });
}
