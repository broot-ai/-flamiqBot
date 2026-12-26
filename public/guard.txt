/* ЗАМОК СЕРИЙЧИКА
   Через этот файл проходит каждый запрос Серийчика к Telegram от имени вошедшего человека.
   Смотреть (Get…) можно, чтобы посчитать дни. Менять можно только то, что перечислено ниже.
   Всё остальное не отправляется вовсе: подписаться на канал, вступить в группу, написать кому-то сейчас,
   переслать, удалить чат, отметить прочитанным, сменить пароль, потратить звёзды, закрыть чужие сеансы. */
export const ALLOWED = {
  /* вход и выход */
  'auth.SendCode': 1, 'auth.ResendCode': 1, 'auth.SignIn': 1, 'auth.CheckPassword': 1, 'auth.ExportLoginToken': 1, 'auth.ImportLoginToken': 1,
  'auth.ExportAuthorization': 1, 'auth.ImportAuthorization': 1, /* служебное: переход на другой сервер Telegram */
  'auth.LogOut': 1, /* завершает только сеанс Серийчика */
  'account.ChangeAuthorizationSettings': r => String(r.hash ?? 0) === '0', /* выключить звонки и секретные чаты у своего сеанса */
  /* огонёк у имён: имя контакта в вашей телефонной книге Telegram */
  'contacts.AddContact': 1,
  /* только если человек сам включил: огонёк у своего имени и в описании */
  'account.UpdateProfile': 1,
  /* только если человек сам включил: закрепить бота, папка «Огоньки» */
  'messages.ToggleDialogPin': 1, 'messages.UpdateDialogFilter': 1,
  /* только если человек сам написал текст: поздравление в «Отложенные» на полночь и его отмена */
  'messages.SendMessage': r => r.scheduleDate > Date.now() / 1000, 'messages.DeleteScheduledMessages': 1,
  /* команда вроде .огонь превращается в ответ: правится сообщение, которое человек написал сам */
  'messages.EditMessage': 1
};
/* Запросы, которые ничего не меняют. GetBotCallbackAnswer — это нажатие кнопки у бота, поэтому нельзя */
const LOOK = /^(\w+\.)?(Get|Resolve)\w*$/, NOT = /BotCallbackAnswer|TmpPassword|PasswordSettings/;
export function may(r) {
  const n = String(r?.className || ''), a = Object.hasOwn(ALLOWED, n) && ALLOWED[n];
  return typeof a === 'function' ? !!a(r) : !!a || LOOK.test(n) && !NOT.test(n);
}
/* Ставится сразу после создания подключения, до первого запроса */
export function guard(c, blocked = () => {}) {
  for (const k of ['invoke', 'invokeWithSender']) {
    const go = c[k]; if (typeof go !== 'function') continue;
    c[k] = function (r, ...a) { if (may(r)) return go.call(c, r, ...a); const n = String(r?.className); blocked(n); return Promise.reject(new Error('Серийчику это запрещено: ' + n)); };
  }
  return c;
}
