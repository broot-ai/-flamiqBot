/* Запуск: если телефон не умеет 3D или файл не догрузился, говорим об этом словами, а не чёрным экраном */
const g = document.querySelector('#g'), stop = t => { g.style.cssText = 'width:100%;height:100%'; const T = document.querySelector('#title'); T.classList.add('ready'); document.querySelector('#tx').textContent = t; const b = document.querySelector('#go'), app = window.Telegram?.WebApp?.initData; b.disabled = false; b.textContent = app ? 'Вернуться в приложение' : 'Попробовать ещё раз'; b.onclick = () => app ? location.href = '/?home&go=city' : location.reload(); };
let gl; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { }
if (!gl) stop('Это устройство не умеет показывать 3D (WebGL 2). Обновите Telegram и систему или откройте игру на другом телефоне.');
else { gl.getExtension('WEBGL_lose_context')?.loseContext(); g.style.cssText = 'width:100%;height:100%'; import('./main.js').catch(e => { console.error(e); stop('Город не загрузился. Проверьте интернет и попробуйте ещё раз.'); }); }
/* Просьба повернуть телефон. Когда её показывать, решают стили: сенсорный экран стоит вертикально */
const T2 = document.querySelector('#turn'), ios = /iPhone|iPad/.test(navigator.userAgent); T2.querySelector('small').textContent = ios ? 'Не поворачивается? Откройте Пункт управления и выключите замок со стрелкой.' : 'Не поворачивается? Включите автоповорот в шторке телефона.';

/* Telegram на айфоне считает размер окна в вертикальном положении и после поворота оставляет поля по краям. После каждого поворота просим пересчитать:
   на миг выходим из полного экрана и возвращаемся. Если поля всё равно видны, пробуем ещё, но не больше трёх раз */
const A = window.Telegram?.WebApp; try { if (A?.isVersionAtLeast?.('8.0') && matchMedia('(pointer:coarse)').matches) {
  const land = () => innerWidth > innerHeight, gap = () => ios ? Math.max(screen.width, screen.height) - Math.max(innerWidth, innerHeight) : 0; let was = false, busy = 0, tries = 0;
  const full = () => { try { if (!A.isFullscreen) A.requestFullscreen(); A.expand(); } catch { } };
  const redo = () => { if (busy || !land()) return; busy = 1; const back = () => { if (busy !== 1 || A.isFullscreen) return; busy = 2; A.offEvent('fullscreenChanged', back); setTimeout(full, 120); setTimeout(() => { full(); busy = 0; }, 1300); }; if (!A.isFullscreen) return back(); A.onEvent('fullscreenChanged', back); A.exitFullscreen(); setTimeout(() => { if (busy === 1) { A.offEvent('fullscreenChanged', back); busy = 0; full(); } }, 1500); };
  full(); setInterval(() => { const l = land(); if (l && !was) { tries = 0; if (ios) setTimeout(redo, 650); } was = l; }, 300);
  setInterval(() => { const g = gap(); if (land() && !busy && g > 2 && g < 80 && tries < 3 && document.activeElement?.tagName !== 'INPUT') { tries++; redo(); } }, 4000);
} } catch { }
