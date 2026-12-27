/* Язык до первой отрисовки: выбранный человеком, а пока не выбран — как в его Telegram. Словарь грузим сразу, чтобы экран не мигал русским */
{
  const L = ['ru', 'en', 'de', 'fr'], get = s => { try { return s.getItem('lang'); } catch { return null; } }, own = [get(localStorage), get(sessionStorage)].find(x => L.includes(x));
  const c = String(window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || navigator.language || '').slice(0, 2).toLowerCase();
  window.LANG_SET = !!own; window.LANG_TG = L.includes(c) ? c : !c || /^(uk|be|kk|uz|ky|tg|hy|az|ka|tt|mo|ro)$/.test(c) ? 'ru' : 'en'; window.LANG = own || window.LANG_TG; document.documentElement.lang = window.LANG;
  /* Запомнить и сказать, получилось ли: без памяти перезагружать страницу нельзя, она спросит снова */
  window.setLang = l => { try { localStorage.setItem('lang', l); } catch {} try { sessionStorage.setItem('lang', l); } catch {} return [get(localStorage), get(sessionStorage)].includes(l); };
  if (window.LANG !== 'ru') document.write(`<script src="/lang/${document.currentScript.dataset.d || ''}${window.LANG}.js"><\/script>`);
}
