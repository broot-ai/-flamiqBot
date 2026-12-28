import { L as $t, locale } from './lang.js';
/* Админка: подарить игрушку человеку или сделать ссылки. Одна ссылка — один подарок */
import { TOYS, TOY } from './toylist.js';
const F = { k: 'bear', n: 1, wish: '' };
export async function givePage({ root, call, esc, to, name, isOpen, run, hap, toast, copy, sheet, closeSheet, ask, send, back }) {
  let D = null; if (!to) { root.innerHTML = '<div class="sk"></div>'; try { D = await call('admin/give'); } catch (e) { if (isOpen()) root.innerHTML = `<div class="empty"><p class="dim">${esc(e.message)}</p></div>`; return; } if (!isOpen()) return; }
  const day = t => new Date(t).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }), wait = g => !g.who && !g.off;
  const stat = g => g.who ? $t`Забрал(а) ${esc(g.who.name || '')}${g.who.username ? ' @' + esc(g.who.username) : ''}, ${day(g.took)}` : g.off ? $t('Отключена') : g.fo ? $t`Ждёт: ${esc(g.fname || '')}` : $t`Ждёт хозяина с ${day(g.created)}`;
  const draw = () => {
    root.innerHTML = $t`<h1 class="mid">${to ? $t`Подарок для ${esc(name)}` : $t('Подарить игрушку')}</h1><p class="dim mid">${to ? $t('Человек получит сообщение от бота и сам откроет коробку. Для него это бесплатно.') : $t('Одна ссылка — один подарок. Игрушку получит первый, кто откроет коробку.')}</p>
      <div class="tys gvs">${TOYS.map(([k, n]) => `<button data-gk="${k}" aria-pressed="${k === F.k}"><img src="/toy/${k}.webp" alt="" loading="lazy"><b>${esc(n)}</b></button>`).join('')}</div>
      <label class="fld gvw"><span>Пожелание, если хочется</span><input name="gwish" maxlength="140" value="${esc(F.wish)}" enterkeyhint="done"></label>
      ${to ? '' : $t`<h2>Сколько ссылок</h2><div class="seg gvn" role="radiogroup" aria-label="Сколько ссылок">${[1, 5, 10, 20].map(n => `<button role="radio" data-gn="${n}" aria-checked="${n === F.n}" aria-selected="${n === F.n}">${n}</button>`).join('')}</div>`}
      <button class="btn gap" data-gv="make">${to ? $t('Подарить') : F.n > 1 ? $t('Сделать ссылки') : $t('Сделать ссылку')}</button>
      ${to ? '' : `${$t('<p class="dim small mid">Подарить конкретному человеку можно на его странице: найдите его в админке.</p>')}${D.list.length ? `<h2>${$t('Все подарки')}</h2><div class="box">${D.list.map((g, i) => `<button class="row toyr${wait(g) ? '' : ' isoff'}" data-gi="${i}"><span class="ti"><img src="/toy/${g.k}.webp" alt=""></span><span class="t"><b>${esc(TOY[g.k]?.n || g.k)}</b><span class="dim small wrap">${stat(g)}</span></span></button>`).join('')}</div>` : ''}`}`;
  };
  const one = g => { sheet($t`<div class="bigaw"><img src="/toy/${g.k}.webp" alt=""></div><h2 class="mid big">${esc(TOY[g.k]?.n || g.k)}</h2><p class="mid dim">${stat(g)}</p>${g.wish ? `<blockquote class="wish">${esc(g.wish)}</blockquote>` : ''}${wait(g) && !g.fo ? $t`<button class="btn" data-sg="send">Отправить с картинкой</button><button class="btn alt" data-sg="copy">Скопировать ссылку</button>` : ''}${wait(g) ? $t('<button class="btn alt redt" data-sg="off">Отменить подарок</button>') : ''}`);
    const s = document.querySelector('#sheet'), on = (k, f) => s.querySelector(`[data-sg=${k}]`)?.addEventListener('click', e => { hap(); f(e.currentTarget); }); on('copy', () => copy(g.link, $t('Ссылка скопирована'))); on('send', b => send(b, g));
    on('off', async b => { if (await ask($t('Отменить подарок? Ссылка сразу перестанет работать.'))) run(b, async () => { D = await call('admin/give', { op: 'off', code: g.code }); closeSheet(); if (isOpen()) draw(); toast($t('Подарок отменён')); }); }); };
  const many = l => { sheet($t`<h2 class="mid big">Ссылок готово: ${l.length}</h2><p class="mid dim">Каждая сработает один раз. Раздайте их разным людям.</p><button class="btn" data-sg="all">Скопировать все</button>`); document.querySelector('#sheet [data-sg=all]').addEventListener('click', () => { hap(); copy(l.join('\n'), $t('Ссылки скопированы')); }); };
  draw(); root.oninput = e => { if (e.target.name === 'gwish') F.wish = e.target.value; };
  root.onclick = e => {
    if (!isOpen()) { root.onclick = root.oninput = null; return; } const q = s => e.target.closest(s), k = q('[data-gk]'), n = q('[data-gn]'), i = q('[data-gi]'), m = q('[data-gv=make]');
    if (k) { hap(); F.k = k.dataset.gk; root.querySelectorAll('[data-gk]').forEach(b => b.setAttribute('aria-pressed', b === k)); } if (n) { hap(); F.n = +n.dataset.gn; const y = scrollY; draw(); scrollTo(0, y); } if (i) { hap(); one(D.list[+i.dataset.gi]); }
    if (m) run(m, async () => { const r = await call('admin/give', { op: 'make', k: F.k, wish: F.wish, ...(to ? { to } : { n: F.n }) }); hap('ok'); F.wish = ''; if (to) { toast(r.sent ? $t('Подарок отправлен') : $t('Бот не смог написать человеку. Подарок откроется, когда он зайдёт в приложение')); return back(); } D = r; if (!isOpen()) return; draw(); r.made.length === 1 ? one(D.list.find(g => g.link === r.made[0])) : many(r.made); });
  };
}
