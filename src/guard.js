/* ЗАМОК СЕРИЙЧИКА
   Через этот файл проходит каждый запрос Серийчика к Telegram от имени вошедшего человека.
   Делать и смотреть можно только то, что перечислено ниже. Текст сообщений стирается на входе.
   Всё остальное не отправляется вовсе: подписаться на канал, вступить в группу, написать кому-то без вас,
   переслать, удалить чат, отметить прочитанным, сменить пароль, потратить звёзды. */
export const ALLOWED = {
  /* вход и выход */
  'auth.SendCode': 1, 'auth.ResendCode': 1, 'auth.SignIn': 1, 'auth.CheckPassword': 1, 'auth.ExportLoginToken': 1, 'auth.ImportLoginToken': 1,
  'auth.ExportAuthorization': 1, 'auth.ImportAuthorization': 1, /* служебное: переход на другой сервер Telegram */
  'auth.LogOut': 1, /* завершает только сеанс Серийчика */
  'account.ChangeAuthorizationSettings': r => String(r.hash ?? 0) === '0', /* выключить звонки и секретные чаты у своего сеанса */
  /* только если человек сам включил защиту аккаунта: закрыть один сеанс, который он не признал своим */
  'account.ResetAuthorization': (r, chat, kick) => kick(String(r.hash ?? 0)),
  /* огонёк у имён: имя контакта в вашей телефонной книге Telegram */
  'contacts.AddContact': 1,
  /* только если человек сам включил: огонёк у своего имени и в описании */
  'account.UpdateProfile': 1,
  /* только если человек сам включил: закрепить бота, папка «Огоньки» */
  'messages.ToggleDialogPin': 1, 'messages.UpdateDialogFilter': 1,
  /* поздравление в «Отложенные» на полночь, текст написал сам человек, и его отмена.
     Сразу уходит только готовая фраза другу с огоньком: poke открыт на одно сообщение, когда человек нажал «Написать другу» или «Напомнить другу».
     Аккаунт самого Серийчика (src/soul.js) так же, по одному сообщению, пишет тому, кому его попросили написать */
  'messages.SendMessage': (r, chat, kick, poke) => r.scheduleDate > Date.now() / 1000 || poke(Number(r.peer?.userId), r.message), 'messages.DeleteScheduledMessages': 1,
  /* команда вроде .огонь превращается в ответ: правится сообщение, которое человек написал сам */
  'messages.EditMessage': 1,
  /* только у аккаунта самого Серийчика (src/soul.js) и только в чате, где он сейчас отвечает: реакция, «в сети», «выбирает стикер». У вашего аккаунта этого сделать нельзя */
  'messages.SendReaction': (r, chat, kick, poke, me) => me(Number(r.peer?.userId)), 'messages.SetTyping': (r, chat, kick, poke, me) => me(Number(r.peer?.userId)), 'account.UpdateStatus': (r, chat, kick, poke, me) => me(0),
  /* звонки: только у аккаунта самого Серийчика. Набрать он может одного человека: того, кто сейчас написал ему «позвони мне». С вашего аккаунта позвонить нельзя */
  'phone.RequestCall': (r, chat, kick, poke, me, line, dial) => dial(Number(r.userId?.userId)), 'phone.ConfirmCall': (r, chat, kick, poke, me, line) => line(),
  'phone.ReceivedCall': (r, chat, kick, poke, me, line) => line(), 'phone.AcceptCall': (r, chat, kick, poke, me, line) => line(), 'phone.SendSignalingData': (r, chat, kick, poke, me, line) => line(), 'phone.DiscardCall': (r, chat, kick, poke, me, line) => line()
};
/* Что можно смотреть. Эти запросы ничего не меняют */
export const READ = {
  /* сообщения: только чаты с огоньком. Другие чаты открываются на время, когда человек сам смотрит «Итоги года» или кого позвать */
  'messages.GetHistory': (r, chat) => chat(Number(r.peer?.userId)),
  'messages.GetDialogs': 1, /* список чатов, без текста */
  /* имена контактов и кто есть кто */
  'contacts.GetContacts': 1, 'contacts.GetTopPeers': 1, 'contacts.ResolveUsername': 1, 'users.GetUsers': 1, 'users.GetFullUser': 1,
  /* только аватарки: фото, видео и голосовые из чатов скачать нельзя */
  'upload.GetFile': r => r.location?.className === 'InputPeerPhotoFileLocation',
  /* папки, список устройств, включён ли облачный пароль (сам пароль Telegram не показывает) и служебное */
  'messages.GetDialogFilters': 1, 'account.GetAuthorizations': 1, 'account.GetPassword': 1, 'help.GetConfig': 1, 'updates.GetState': 1,
  'messages.GetDhConfig': (r, chat, kick, poke, me, line) => line() /* числа для ключа звонка */
};
export function may(r, chat = () => false, kick = () => false, poke = () => false, me = () => false, line = () => false, dial = () => false) {
  const n = String(r?.className || ''), a = Object.hasOwn(ALLOWED, n) ? ALLOWED[n] : Object.hasOwn(READ, n) && READ[n];
  return typeof a === 'function' ? !!a(r, chat, kick, poke, me, line, dial) : !!a;
}
/* ЛАСТИК. Срабатывает раньше, чем ответ Telegram увидит остальная программа.
   Остаётся только ваша собственная команда: одно слово с точкой, например .огонь */
const DOT = /^\s*\.[а-яё]{2,20}\s*$/i, KIND = /^DocumentAttribute(Audio|Video)$/;
export function erase(m) {
  if (!m || typeof m !== 'object') return m;
  if (typeof m.message === 'string' && !(m.out && DOT.test(m.message))) m.message = '';
  for (const k of ['entities', 'replyMarkup', 'replyTo', 'factcheck']) if (m[k]) m[k] = undefined;
  if (m.media) { /* от вложения остаётся только вид: фото, голосовое, кружок */
    const l = m.media.document?.attributes;
    m.media = { className: m.media.className, ...(l && { document: { attributes: l.filter(x => KIND.test(x.className)).map(x => ({ className: x.className, voice: !!x.voice, roundMessage: !!x.roundMessage })) } }) };
  }
  return m;
}
export function wipe(r) {
  if (Array.isArray(r?.messages)) r.messages.forEach(erase);
  if (Array.isArray(r?.updates)) r.updates.forEach(u => erase(u?.message));
  if (r?.message && typeof r.message === 'object') erase(r.message);
  return r;
}
/* Ставится сразу после создания подключения, до первого запроса. chat отвечает, открыт ли этот чат, kick — какой сеанс закрывают прямо сейчас, poke — какое сообщение человек отправляет кнопкой, me — открыт ли чат аккаунта Серийчика, line — идёт ли сейчас его звонок, dial — кому он сейчас перезванивает */
export function guard(c, blocked = () => {}, chat, kick, poke, me, line, dial) {
  for (const k of ['invoke', 'invokeWithSender']) {
    const go = c[k]; if (typeof go !== 'function') continue;
    c[k] = async function (r, ...a) { if (may(r, chat, kick, poke, me, line, dial)) return wipe(await go.call(c, r, ...a)); const n = String(r?.className); blocked(n); throw new Error('Серийчику это запрещено: ' + n); };
  }
  const on = c.addEventHandler; if (typeof on === 'function') c.addEventHandler = (f, ...a) => on.call(c, e => f(wipe(e)), ...a);
  return c;
}
/* То же для «Серия растёт сама»: там сообщения приходят боту */
export function eraseBot(m, own) {
  if (!(own && DOT.test(m.text || ''))) delete m.text;
  for (const k of ['caption', 'entities', 'caption_entities', 'reply_to_message', 'external_reply', 'quote', 'reply_markup', 'link_preview_options', 'rich_message']) delete m[k];
  return m;
}
