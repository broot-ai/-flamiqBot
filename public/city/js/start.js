import { L as $t, page } from '../../lang.js';
page('#g', '#turn');
/* Запуск: если телефон не умеет 3D или файл не догрузился, говорим об этом словами, а не чёрным экраном */
const g = document.querySelector('#g'), stop = t => { g.style.cssText = 'width:100%;height:100%'; const T = document.querySelector('#title'); T.classList.add('ready'); document.querySelector('#tx').textContent = t; const b = document.querySelector('#go'), app = window.Telegram?.WebApp?.initData; b.disabled = false; b.textContent = app ? $t('Вернуться в приложение') : $t('Попробовать ещё раз'); b.onclick = () => app ? location.href = '/?home&go=city' : location.reload(); };
let gl; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { }
if (!gl) stop($t('Это устройство не умеет показывать 3D (WebGL 2). Обновите Telegram и систему или откройте игру на другом телефоне.'));
else { gl.getExtension('WEBGL_lose_context')?.loseContext(); g.style.cssText = 'width:100%;height:100%'; import('./main.js').catch(e => { console.error(e); stop($t('Город не загрузился. Проверьте интернет и попробуйте ещё раз.')); }); }
/* Просьба повернуть телефон. Когда её показывать, решают стили: сенсорный экран стоит вертикально */
const T2 = document.querySelector('#turn'), ios = /iPhone|iPad/.test(navigator.userAgent);
/* Айфон внутри Telegram: игра ложится на бок сама, окно остаётся вертикальным */
try { const A = window.Telegram?.WebApp; if (ios && A?.initData && A.isVersionAtLeast?.('8.0') && A.lockOrientation) { document.body.classList.add('rot'); /* закрываем поворот сразу, пока телефон стоит прямо: в горизонтальном окне Telegram оставляет рамку */ if (innerHeight > innerWidth) A.lockOrientation(); T2.querySelector('b').textContent = $t('Поставьте телефон прямо'); T2.querySelector('p').textContent = $t('Всего на секунду: игра займёт весь экран, без рамки по краям. Потом снова поверните.'); T2.querySelector('button').onclick = () => document.body.classList.add('wide'); } } catch { } T2.querySelector('small').textContent = document.body.classList.contains('rot') ? '' : ios ? $t('Не поворачивается? Откройте Пункт управления и выключите замок со стрелкой.') : $t('Не поворачивается? Включите автоповорот в шторке телефона.');

/* На весь экран */
try { const A = window.Telegram?.WebApp; if (A?.isVersionAtLeast?.('8.0') && matchMedia('(pointer:coarse)').matches && !A.isFullscreen) A.requestFullscreen(); A?.expand?.(); } catch { }
