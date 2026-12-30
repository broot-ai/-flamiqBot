import { L as $t, form, locale } from './lang.js';
/* Админка, опрос «Откуда вы о нас узнали?»: итоги и отправка */
export async function pollAdm({ root, call, esc, isOpen, owner, run, hap, toast, sheet, closeSheet }) {
  let D, tm, other = null; const num = n => n.toLocaleString(locale()), pc = n => D.votes ? Math.round(100 * n / D.votes) : 0, ppl = n => `${num(n)} ${form(n, $t('человеку'), $t('людям'), $t('людям'))}`;
  const draw = () => {
    const m = D.mail, live = m && m.status !== 'draft', top = Math.max(1, ...D.list.map(x => x.n)); if (other === null) other = D.other;
    root.innerHTML = `<h1 class="mid">${$t('Опрос')}</h1><p class="mid dim">${$t('Откуда вы о нас узнали?')}</p>
    <div class="tiles gti"><div><b>${num(D.votes)}</b><span class="dim small">${form(D.votes, $t('голос'), $t('голоса'), $t('голосов'))}</span></div><div><b>${live ? num(m.sent) : '—'}</b><span class="dim small">${$t('получили')}</span></div><div><b>${live && m.sent ? Math.round(100 * D.votes / m.sent) + '%' : '—'}</b><span class="dim small">${$t('ответили')}</span></div></div>
    <h2>${$t('Итоги')}</h2><div class="box pad">${[...D.list].sort((a, b) => b.n - a.n).map(x => `<div class="plr"><div><span>${x.e} ${esc(x.t)}</span><b>${pc(x.n)}%<span class="dim">${num(x.n)}</span></b></div><i><i style="width:${(100 * x.n / top).toFixed(1)}%"></i></i></div>`).join('')}</div>
    <p class="dim small">${$t('Один человек, один голос. Ответ можно поменять. Кто как ответил, здесь не видно.')}</p>
    ${!owner ? '' : live && m.status === 'sending' ? `<h2>${$t('Отправка')}</h2><p class="mid">${$t`Идёт: ${num(m.sent + m.failed)} из ${num(m.total)}`}</p><button class="btn alt" data-pl="stop">${$t('Остановить')}</button>` : live ? `<h2>${$t('Отправка')}</h2><p class="mid dim">${m.status === 'done' ? $t`Отправлено. Дошло: ${num(m.sent)}, не дошло: ${num(m.failed)}.` : $t`Остановлено. Успели получить: ${num(m.sent)}.`}</p>` :
    `<h2>${$t('Отправка')}</h2><div class="box"><button class="row" role="switch" aria-checked="${other}" data-pl="other"><span class="t"><b>${$t('Добавить ответ «Другое»')}</b><span class="dim small" style="display:block">${$t('Для тех, кто узнал иначе: например, друг позвал в чате')}</span></span><span class="sw"></span></button></div><button class="btn${m ? ' alt' : ''}" data-pl="test">${m ? $t('Прислать мне ещё раз') : $t('Сначала прислать мне')}</button>${m ? `<button class="btn" data-pl="ask"${other !== D.other ? ' disabled' : ''}>${$t`Отправить ${ppl(D.people)}`}</button>` : ''}`}`;
  };
  const load = async () => { clearTimeout(tm); try { const d = await call('admin/poll'); if (!isOpen()) return; D = d; draw(); } catch (e) { if (!D && isOpen()) root.innerHTML = `<div class="empty"><p class="dim">${esc(e.message)}</p></div>`; } if (isOpen()) tm = setTimeout(load, D?.mail?.status === 'sending' ? 4000 : 15000); };
  const act = (b, op, x) => run(b, async () => { D = await call('admin/poll', { op, ...x }); if (!isOpen()) return; closeSheet(); draw(); hap('ok'); if (op === 'test') toast($t('Прислал вам в чат с ботом')); clearTimeout(tm); tm = setTimeout(load, 4000); });
  root.innerHTML = '<div class="sk"></div>'; await load();
  root.onclick = e => {
    if (!isOpen()) { root.onclick = null; return; } const b = e.target.closest('[data-pl]'), k = b?.dataset.pl; if (!b || b.disabled) return;
    if (k === 'other') { hap(); other = !other; draw(); } if (k === 'test') act(b, 'test', { other }); if (k === 'stop') act(b, 'stop');
    if (k === 'ask') { hap(); sheet(`<h2 class="mid big">${$t`Отправить ${ppl(D.people)}?`}</h2><p class="mid">${$t('Опрос получат все, кому бот может написать. Отменить отправленное не получится.')}</p><button class="btn" data-plgo>${$t('Отправить')}</button><button class="btn alt" data-a="close">${$t('Пока нет')}</button>`); const g = document.querySelector('[data-plgo]'); g.onclick = () => act(g, 'send'); }
  };
}
