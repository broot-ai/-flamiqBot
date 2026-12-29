/* Ссылка на розыгрыш сразу открывает его страницу, не загружая приложение. ?home — человек сам вернулся в приложение */
if (!new URLSearchParams(location.search).has('home') && window.Telegram?.WebApp?.initDataUnsafe?.start_param === 'premium') location.replace('/premium' + location.hash);

/* Оформление ставим до первой отрисовки, чтобы экран не мигал. tg — в стиле Telegram (светлое и тёмное, как в самом Telegram), own — своё тёмное */
{
  const w = window.Telegram?.WebApp, el = document.documentElement, read = () => { try { return localStorage.getItem('look'); } catch { return null; } }; let ui = read() === 'own' ? 'own' : 'tg', scene = false;
  const paint = () => {
    const t = ui === 'tg', day = t && w?.colorScheme === 'light', c = scene || !day ? '#000000' : '#efeff4';
    el.classList.toggle('tg', t); el.classList.toggle('lite', day); el.classList.toggle('nite', t && !day);
    try { w.setHeaderColor(c); w.setBackgroundColor(day ? '#efeff4' : '#000000'); w.setBottomBarColor?.(day ? '#efeff4' : '#000000'); } catch {}
  };
  window.LOOK = { get: () => ui, set: x => { ui = x === 'own' ? 'own' : 'tg'; try { localStorage.setItem('look', ui); } catch {} paint(); }, scene: x => { if (scene !== x) { scene = x; paint(); } } };
  try { w.onEvent('themeChanged', paint); } catch {} paint();
}
