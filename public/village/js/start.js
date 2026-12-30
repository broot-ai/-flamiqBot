import { L as $t } from '../../lang.js';
/* Если телефон не умеет 3D или файл не догрузился, говорим об этом словами */
const stop = t => { document.querySelector('#title').classList.add('bad'); document.querySelector('#tx').textContent = t; const b = document.querySelector('#go'), app = window.Telegram?.WebApp?.initData; b.disabled = false; b.textContent = app ? $t('Вернуться в приложение') : $t('Попробовать ещё раз'); b.onclick = () => app ? location.href = '/?home' + location.hash : location.reload(); };
let gl; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { }
if (!gl) stop($t('Это устройство не умеет показывать 3D (WebGL 2). Обновите Telegram и систему или откройте игру на другом телефоне.')); else { gl.getExtension('WEBGL_lose_context')?.loseContext(); import('./main.js').catch(e => { console.error(e); stop($t('Деревня не загрузилась. Проверьте интернет и попробуйте ещё раз.')); }); }
