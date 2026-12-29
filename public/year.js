import { L as $t } from './lang.js';
/* Страница «Итоги года»: подсчёт в фоне и лента карточек для сторис */
import { YEAR, paintYear, loadArt } from './yearstory.js';
export function yearPage(c, root) {
  const { call, esc, hap, toast, run, pic, upload, storyOut, sendOut, saveOut, isPrem, me, bot } = c;
  let live = true, R, timer, list = [], D = null, at = 0, last = ''; const done = new Map(), up = new Map(), urls = [];
  const load = async src => { const u = await pic(src); if (!u) return null; const m = new Image(); m.src = u; try { await m.decode(); return m; } catch { return null; } };
  const wait = () => { clearTimeout(timer); if (live && R.state === 'run') timer = setTimeout(async () => { try { R = await call('year'); } catch {} if (live) draw(); }, 2500); };
  async function draw() {
    if (R.state === 'run') {
      if (last !== 'run') root.innerHTML = $t`<h1 class="mid">Итоги ${R.year}</h1><div class="ywait"><img src="/year/half.webp" alt="" class="bob"><b class="ypc"></b><div class="ybar"><i></i></div><p class="dim mid ymsg"></p></div>`; last = 'run';
      root.querySelector('.ypc').textContent = R.pct + '%'; root.querySelector('.ybar i').style.width = R.pct + '%'; root.querySelector('.ymsg').textContent = R.wait ? $t('Telegram попросил сделать паузу. Скоро продолжим сами.') : $t('Считаем сообщения за год. Можно закрыть приложение: когда всё будет готово, бот напишет вам.'); return wait();
    }
    last = R.state; const x = R.data || {}, art = await loadArt(); if (!live) return;
    const past = Math.min(R.year === new Date().getFullYear() ? Math.floor((Date.now() - Date.UTC(R.year, 0, 1)) / 864e5) + 1 : 1e3, (Date.UTC(R.year + 1, 0, 1) - Date.UTC(R.year, 0, 1)) / 864e5);
    D = { n: 0, me: 0, days: 0, chats: 0, voice: 0, circle: 0, photo: 0, h: [], heat: [], top: [], ...x, ...R.own, year: R.year, past, name: me(), bot: bot(), nolink: isPrem(), art };
    if (x.top) { const im = await Promise.all(x.top.map((_, i) => load(`yearpic?i=${i}&v=${x.ts}`))); if (!live) return; D.top = x.top.map((t, i) => ({ ...t, img: im[i] })); }
    list = YEAR.filter(t => t.ok(D)); at = 0; done.clear(); up.clear(); const full = D.n > 0;
    root.innerHTML = $t`<h1 class="mid">Итоги ${R.year}</h1><div class="ydeck" tabindex="0" aria-label="Карточки">${list.map((t, i) => `<div class="ycard" data-i="${i}" aria-label="${t.name}"></div>`).join('')}</div><div class="ydots" aria-hidden="true">${list.length > 1 ? list.map(() => '<i></i>').join('') : ''}</div>
      ${full ? '' : $t`<div class="ycta"><b>${R.on ? $t('Осталось посчитать сообщения') : $t('Это ещё не всё')}</b><p class="dim small">${R.error ? esc(R.error) : R.state === 'done' ? $t('За этот год сообщений не нашлось.') : $t`Человек года, число сообщений, самая долгая серия, любимое время и ещё 5 карточек.${R.on ? '' : $t(' Для этого нужно войти в аккаунт Telegram.')}`}</p>${R.on ? $t('<button class="btn" data-z="go">Посчитать мой год</button>') : $t('<button class="btn" data-a="ub">Войти и посчитать</button>')}<p class="dim small">Берём только даты и вид сообщений. Тексты не читаем, итоги видите только вы.</p></div>`}
      <button class="btn${full ? '' : ' alt'}" data-z="story">Выложить в сторис</button><div class="two"><button class="btn alt" data-z="send">Отправить в чат</button><button class="btn alt" data-z="save">Скачать</button></div>
      ${full ? $t`<p class="dim small mid" style="margin-top:12px">Посчитаны ваши главные личные чаты: ${D.chats}.${D.part ? $t(' Там, где сообщений очень много, дни и часы взяты по последним 12 000.') : ''} На карточках есть имена и фото людей. Спросите их, если выкладываете для всех.</p><button class="link wide" data-z="go">Посчитать заново</button>` : ''}`;
    const deck = root.querySelector('.ydeck'); deck.addEventListener('scroll', () => { const w = deck.firstElementChild.offsetWidth + 14, i = Math.max(0, Math.min(list.length - 1, Math.round(deck.scrollLeft / w))); if (i !== at) { at = i; hap(); show(); } }, { passive: true });
    deck.addEventListener('click', e => { const s = e.target.closest('.ycard'); if (s && +s.dataset.i !== at) s.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); }); show();
  }
  /* Рисуем только соседние карточки и храним их сжатыми: двенадцать больших холстов телефону тяжело */
  const card = i => { const k = list[i].id; if (!done.has(k)) done.set(k, new Promise(r => paintYear(list[i], D).toBlob(b => { const u = URL.createObjectURL(b); urls.push(u); r({ b, u }); }, 'image/jpeg', .92))); return done.get(k); };
  async function show() {
    root.querySelectorAll('.ydots i').forEach((e, i) => e.classList.toggle('on', i === at)); const cs = root.querySelectorAll('.ycard');
    for (const i of [at, at + 1, at - 1, at + 2]) if (cs[i] && !cs[i].firstChild) { const l = list, { u } = await card(i); if (!live || l !== list) return; if (!cs[i].firstChild) { const m = new Image(); m.src = u; m.alt = list[i].name; m.draggable = false; cs[i].append(m); } }
  }
  const send = async () => { const k = list[at].id; if (!up.has(k)) up.set(k, await upload((await card(at)).b)); return up.get(k); };
  const acts = {
    go: b => run(b, async () => { let r = await call('year', {}); for (let i = 0; i < 30 && r.state === 'old' && live; i++) { if (!i) toast($t('Сервер обновляется, начнём через минуту')); await new Promise(f => setTimeout(f, 5000)); r = await call('year', {}); } if (!live) return; if (r.state === 'old') throw new Error($t('Сервер ещё обновляется. Попробуйте через пару минут.')); R = { ...R, ...r, data: undefined }; hap('ok'); if (R.state !== 'run') R = await call('year'); draw(); }),
    story: b => run(b, async () => storyOut(await send(), $t`Мои итоги ${R.year} 🔥`, R.link)), send: b => run(b, async () => { await sendOut(await send()); call('storied', { k: 'yearsend' }).catch(() => {}); }), save: b => run(b, async () => { await saveOut(await send()); call('storied', { k: 'yearsave' }).catch(() => {}); })
  };
  const click = e => { const b = e.target.closest('[data-z]'); if (b && !b.disabled) acts[b.dataset.z](b); }; root.addEventListener('click', click);
  root.innerHTML = '<div class="sk"></div>'; (async () => { try { R = await call('year'); if (live) await draw(); } catch (e) { if (live && !e.gate) root.innerHTML = $t`<h1 class="mid">Итоги года</h1><p class="dim mid">${esc(e.message)}</p>`; } })();
  return { end() { live = false; clearTimeout(timer); root.removeEventListener('click', click); urls.forEach(u => URL.revokeObjectURL(u)); }, back: () => false };
}
