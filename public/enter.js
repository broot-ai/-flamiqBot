/* Ссылка на розыгрыш сразу открывает его страницу, не загружая приложение. ?home — человек сам вернулся в приложение */
if (!new URLSearchParams(location.search).has('home') && window.Telegram?.WebApp?.initDataUnsafe?.start_param === 'premium') location.replace('/premium' + location.hash);
