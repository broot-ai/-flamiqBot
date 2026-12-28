import { L as $t } from './lang.js';
/* Фото из города во вкладке «Игра»: посмотреть, скачать, выложить в сторис, удалить */
const day = t => new Date(t).toLocaleString(document.documentElement.lang || 'ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
let D = null;
/* x: call, sheet, closeSheet, run, toast, ask, story(url, text), save(url, name), isOpen */
export async function album(box, x) {
  const draw = () => {
    if (!D.city && !D.list.length) { box.innerHTML = ''; return; }
    box.innerHTML = $t`<h2>Мои фото ${D.list.length ? `<span class="dim">${D.list.length}</span>` : ''}</h2>${D.list.length ? `<div class="fotos">${D.list.map((p, i) => `<button data-n="${i}" aria-label="${$t('Фото')}"><img src="${p.url}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div><p class="dim small mid">${$t`Место есть для ${D.max} фото. Их видите только вы, пока сами не поделитесь.`}</p>` : $t('<p class="dim">Здесь появятся снимки, которые вы сделаете в городе телефоном Серийчика.</p>')}`;
  };
  const show = i => {
    const p = D.list[i]; if (!p) { x.closeSheet(); return; } x.sheet($t`<div class="fotov"><img src="${p.url}" alt="" style="aspect-ratio:${p.w}/${p.h}"><p class="dim small mid">${day(p.ts)}</p><button class="btn" data-f="story">Выложить в сторис</button><button class="btn alt" data-f="save">Скачать</button><div class="fotor"><button class="btn alt" data-f="prev" ${i ? '' : 'disabled'}>Назад</button><button class="btn alt" data-f="next" ${i < D.list.length - 1 ? '' : 'disabled'}>Дальше</button></div><button class="btn alt red" data-f="del">Удалить фото</button></div>`);
    document.querySelector('.fotov').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = b.dataset.f; if (f === 'prev') show(i - 1); if (f === 'next') show(i + 1); if (f === 'save') x.save(p.url, 'seriychik-foto.jpg'); if (f === 'story') x.run(b, async () => x.story(p.url, $t('Гуляю по городу Серийчика 🔥'))); if (f === 'del') x.run(b, async () => { if (!await x.ask($t('Удалить это фото навсегда?'))) return; await x.call('photos/del', { id: p.id }); D.list.splice(i, 1); draw(); x.closeSheet(); x.toast($t('Фото удалено')); }); });
  };
  box.onclick = e => { const b = e.target.closest('[data-n]'); if (b) show(+b.dataset.n); };
  if (D) draw(); try { D = await x.call('photos'); } catch { return; } if (x.isOpen()) draw();
}
