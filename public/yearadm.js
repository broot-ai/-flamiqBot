import { L as $t, form } from './lang.js';
/* Админка: кто открыл «Итоги года», посчитал их и поделился. Самих итогов здесь нет */
let F = 'all';
export async function yearAdm({ root, call, esc, isOpen, face, who, when, watch, hap, run, toast }) {
  const TABS = [['all', $t('Все')], ['done', $t('Посчитали')], ['story', $t('Сторис')], ['opened', $t('Не посчитали')]]; let page = 0, D, n = 0;
  const line = x => [x.done ? $t`Посчитал(а) ${when(x.done)}` : x.ub_on ? $t('Открыл(а), но не посчитал(а)') : $t('Открыл(а), но не вошёл в аккаунт'), x.story && (x.stories > 1 ? $t`сторис ${x.stories} ${form(x.stories, $t('раз'), $t('раза'), $t('раз'))}` : $t`сторис ${when(x.story)}`), x.sent && $t('отправил(а) в чат'), x.saved && $t('скачал(а)')].filter(Boolean).join(', ');
  const rows = l => l.map(x => `<button class="row" data-a="person" data-k="${x.id}">${face(x.id, x.name)}<span class="t"><b>${who(x.name, x.username)}</b><span class="dim small wrap">${line(x)}</span></span><span class="n">${x.story ? '📸' : x.done ? '✨' : ''}</span></button>`).join('');
  const load = async p => { const my = ++n, d = await call(`admin/year?f=${F}&page=${p}`); return my === n && isOpen() ? d : null; };
  const more = d => d.more ? $t('<button class="btn alt" data-ym="1">Показать ещё</button>') : '';
  const fill = d => { root.querySelector('#yl').innerHTML = d.rows.length ? `<div class="box">${rows(d.rows)}</div>${more(d)}` : $t('<p class="dim mid">Пока никого.</p>'); watch(); };
  const tabs = () => { root.querySelector('#yt').innerHTML = TABS.map(([k, t]) => `<button data-yf="${k}" aria-selected="${k === F}">${t}</button>`).join(''); };
  root.innerHTML = '<div class="sk"></div>'; try { D = await load(0); } catch (e) { if (isOpen()) root.innerHTML = `<div class="empty"><p class="dim">${esc(e.message)}</p></div>`; return; } if (!D) return;
  const c = D.n, tog = () => D.owner ? $t`<div class="box"><button class="row" role="switch" aria-checked="${D.on}" data-yn="1"><span class="t">Сообщать об итогах<span class="dim small wrap">Бот напишет, когда кто-то посчитал итоги или делает с ними сторис</span></span><span class="sw"></span></button></div>` : '';
  root.innerHTML = $t`<h1 class="mid">Итоги ${D.y}</h1><div class="box ovw">${[[$t('Открыли раздел'), c.opened], [$t('Посчитали итоги'), c.done], [$t('Поделились в сторис'), c.story], [$t('Скачали или отправили'), c.kept]].map(([t, v]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div><div id="yn">${tog()}</div><div class="tpls" id="yt"></div><div id="yl"></div><p class="dim small mid">Telegram не сообщает, опубликовал ли человек сторис: видно только, что он открыл публикацию. Сами итоги и имена друзей здесь не видны. Кто открыл раздел, скачал или отправил, считается с 29 декабря 2026.</p>`;
  tabs(); fill(D);
  root.onclick = e => {
    if (!isOpen()) { root.onclick = null; return; } const f = e.target.closest('[data-yf]'), m = e.target.closest('[data-ym]'), t = e.target.closest('[data-yn]');
    if (f && f.dataset.yf !== F) { hap(); F = f.dataset.yf; page = 0; tabs(); load(0).then(d => d && fill(d)).catch(x => toast(x.message)); }
    if (m) run(m, async () => { const d = await load(page + 1); if (!d) return; page++; root.querySelector('#yl .box').insertAdjacentHTML('beforeend', rows(d.rows)); m.remove(); root.querySelector('#yl').insertAdjacentHTML('beforeend', more(d)); watch(); });
    if (t) run(t, async () => { const d = await call('admin/year', { on: !D.on }); D.on = d.on; hap('ok'); root.querySelector('#yn').innerHTML = tog(); toast(D.on ? $t('Включено') : $t('Выключено')); });
  };
}
