/* Страница выбора языка. Показываем один раз при первом входе и по кнопке в профиле.
   Её тексты нарочно не в словаре: до выбора человек должен понять её на любом языке */
import { LANGS, lang } from './lang.js';
const X = {
  ru: ['Привет!', 'Выберите язык', 'На нём будут приложение, игра и сообщения бота. Поменять можно в профиле.', 'Продолжить', 'Русский'],
  en: ['Hello!', 'Choose your language', 'It’s used in the app, the game and messages from the bot. You can change it in your profile.', 'Continue', 'English'],
  de: ['Hallo!', 'Wähle deine Sprache', 'Sie gilt für App, Spiel und Nachrichten vom Bot. Ändern kannst du sie im Profil.', 'Weiter', 'Deutsch'],
  fr: ['Bonjour !', 'Choisissez votre langue', 'Pour l’app, le jeu et les messages du bot. Vous pouvez la changer dans le profil.', 'Continuer', 'Français']
};
/* Название каждого языка на выбранном языке: вторая строка, как в настройках Telegram */
const N = { ru: ['Русский', 'Английский', 'Немецкий', 'Французский'], en: ['Russian', 'English', 'German', 'French'], de: ['Russisch', 'Englisch', 'Deutsch', 'Französisch'], fr: ['Russe', 'Anglais', 'Allemand', 'Français'] };
const KEYS = Object.keys(LANGS), TICK = '<svg class="lpt" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7"/></svg>';
/* save(язык) обещает результат. Ошибка — строка под кнопкой, выбор не теряется */
export function langPage(root, { now, save, hap }) {
  let k = now || lang(), busy = false;
  root.innerHTML = `<section class="lp"><div class="lph"><i class="lpg" aria-hidden="true"></i><img src="/lang/kid.webp" alt="" width="190" height="190"><div class="lpb" aria-hidden="true"><b></b></div></div>
  <h1></h1><p class="lpd"></p><div class="lpl" role="radiogroup">${KEYS.map(l => `<button role="radio" data-l="${l}" lang="${l}"><span><b>${LANGS[l]}</b><small></small></span>${TICK}</button>`).join('')}</div>
  <p class="lpe" role="alert"></p><div class="lpf"><button class="btn"></button></div></section>`;
  const e = root.querySelector('.lp'), $ = s => e.querySelector(s), draw = first => {
    const [hi, h, d, go] = X[k]; e.lang = k; $('h1').textContent = h; $('.lpd').textContent = d; $('.btn').textContent = go; $('.lpl').setAttribute('aria-label', h);
    const b = $('.lpb b'); b.textContent = hi; if (!first) { const w = $('.lpb'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
    e.querySelectorAll('[data-l]').forEach((x, i) => { const on = x.dataset.l === k; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; x.querySelector('small').textContent = N[k][i]; });
  };
  const pick = l => { if (l === k || busy) return; k = l; hap?.('light'); $('.lpe').textContent = ''; draw(); };
  $('.lpl').onclick = v => { const b = v.target.closest('[data-l]'); if (b) pick(b.dataset.l); };
  $('.lpl').onkeydown = v => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[v.key]; if (!d) return; v.preventDefault(); pick(KEYS[(KEYS.indexOf(k) + d + KEYS.length) % KEYS.length]); $('[aria-checked=true]').focus(); };
  $('.btn').onclick = async () => { if (busy) return; busy = true; $('.btn').disabled = true; try { await save(k); } catch (x) { $('.lpe').textContent = x.message; } busy = false; if (e.isConnected) $('.btn').disabled = false; };
  draw(1);
}
