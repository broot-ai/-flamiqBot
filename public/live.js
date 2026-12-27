import { L as $t, lang } from './lang.js';
/* Раздел профиля «Больше огонька»: живой эмодзи-статус, папка, огонёк в описании, поздравление в полночь */
export function live(c) {
  const { S, set, call, run, sheet, closeSheet, render, esc, inits, days, item, tog, val, eimg, ARR, toast, hap, ask, fillPhotos, tg, can, isPrem } = c;
  const lit = () => S().flames.filter(f => f.streak > 0), ava = (f, w) => `<span class="av" data-ph="${f.id}" data-who="${w}"><i>${esc(inits(w === 'me' ? S().me.name : f.name))}</i></span>`;
  /* Имя в творительном падеже: «с Аней». Угадываем простые случаи, человек поправит сам */
  const withName = n => {
    n = n.trim().split(/\s+/)[0] || $t('другом'); if (lang() !== 'ru') return n; const e = n.slice(-1), p = n.slice(0, -1), pp = p.slice(-1); if (!/^[а-яё-]+$/i.test(n)) return n;
    if (e === 'а') return p + (/[жшчщц]/.test(pp) ? 'ей' : 'ой'); if (e === 'я') return p + 'ей'; if (e === 'й' || (e === 'ь' && !/любовь/i.test(n))) return p + 'ем'; if (/любовь/i.test(n)) return n + 'ю';
    return /[бвгдзклмнпрстфх]/.test(e) ? n + 'ом' : /[жшчщц]/.test(e) ? n + 'ем' : n;
  };
  let BF = null, GT = '', GS = null;
  const TXT = [$t('С Новым годом, {имя}! Пусть наш огонёк горит весь год 🔥'), $t('{имя}, с Новым годом! Спасибо за этот год. Дальше — больше ✨'), $t('С Новым годом! Ты первый человек, кому я пишу в этом году 🎄')];
  const need = t => { sheet($t`<h2 class="mid big">${t}</h2><p class="mid">Это может сделать только сам аккаунт, поэтому нужен вход через Telegram. Он один на все такие функции.</p><button class="btn" data-a="ub">Войти в аккаунт</button><button class="btn alt" data-a="close">Не сейчас</button>`); };
  const pick = (a, on, multi) => $t`<div class="fr" role="${multi ? 'group' : 'radiogroup'}" aria-label="Друзья">${(multi ? S().flames : lit()).map(f => `<button role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on(f.id)}" data-a="${a}" data-k="${f.id}">${ava(f, 'peer')}<span class="small">${esc(f.name)}</span></button>`).join('')}</div>`;
  const about = line => $t`<div class="abt"><span class="dim small">О себе</span><span>Люблю кофе и горы · <b>${esc(line)}</b></span></div>`;

  const section = () => {
    const m = S().me, x = S().x; if (!x) return '';
    return $t`<h2>Больше огонька</h2><div class="box">
    ${item('live', $t('Живой эмодзи-статус'), 'live', '<span class="sw"></span>', { tile: eimg('kid', 'e36'), attr: ` role="switch" aria-checked="${x.live}"` })}
    ${tog('folder', $t('Папка «Огоньки»'), 'folder', x.folder, 'people')}
    ${item('bio', $t('Огонёк в описании'), 'bio', val(x.asks.some(a => !a.ok) ? $t('<b class="acc">Запрос</b>') : x.bio ? (x.bio.ok ? $t('Включён') : $t('Ждём друга')) : ''), { ic: 'me' })}
    ${item('greet', $t('Поздравить в полночь'), 'greet', val(x.greet ? $t('Готово') : x.ny.open ? '' : $t('с 1 декабря')), { ic: 'bell' })}</div>`;
  };
  function bioSheet() {
    const { x, me } = S(), l = lit();
    const asks = x.asks.length ? $t`<h3>Кто показывает вас</h3>${x.asks.map(a => `<div class="askb"><span><b>${esc(a.name)}</b><span class="dim small">${esc(a.line)}</span></span><div class="two">${a.ok ? '' : $t`<button class="btn" data-a="bioyes" data-k="${a.uid}" data-ts="${a.ts}">Разрешить</button>`}<button class="btn alt" data-a="biono" data-k="${a.uid}" data-ts="${a.ts}">${a.ok ? $t('Запретить') : $t('Не разрешать')}</button></div></div>`).join('')}` : '';
    if (x.bio) sheet($t`<h2 class="mid big">${x.bio.ok ? $t('Огонёк в описании включён') : $t('Ждём ответа')}</h2>${about($t`🔥 ${days(S().flames.find(f => f.id === x.bio.flame)?.streak || 1)} с ${x.bio.label}`)}<p class="mid">${x.bio.ok ? $t('Число дней обновляется само. Если огонёк погаснет, строка исчезнет.') : $t`Мы спросили друга (${esc(x.bio.name)}). Без согласия ничего не появится.`}</p><button class="btn alt" data-a="biooff">${x.bio.ok ? $t('Убрать из описания') : $t('Отменить запрос')}</button>${asks}<button class="link wide" data-a="close">Закрыть</button>`);
    else if (!l.length || !me.ub_on) { if (!asks) return l.length ? need($t('Огонёк в описании')) : sheet($t('<h2 class="mid big">Огонёк в описании</h2><p class="mid">Сначала зажгите огонёк с другом.</p><button class="btn" data-a="close">Понятно</button>')); sheet($t`<h2 class="mid big">Огонёк в описании</h2>${asks}${l.length ? $t('<p class="mid">Чтобы показать друга у себя, войдите в аккаунт.</p><button class="btn" data-a="ub">Войти в аккаунт</button>') : ''}<button class="link wide" data-a="close">Закрыть</button>`); }
    else { BF = l.some(f => f.id === BF) ? BF : l[0].id; const f = l.find(y => y.id === BF);
      sheet($t`<h2 class="mid big">Огонёк в описании</h2>${pick('biopick', id => id === BF)}<label class="fld"><span>С кем</span><input name="label" maxlength="24" value="${esc(withName(f.name))}" autocomplete="off"></label><div id="bpv">${about($t`🔥 ${days(f.streak)} с ${withName(f.name)}`)}</div><p class="note mid">Ваш текст в описании останется, огонёк встанет после него.</p><button class="btn" data-a="bioask">Спросить согласие друга</button>${asks}<button class="link wide" data-a="close">Закрыть</button>`);
      const i = document.querySelector('#sheet [name=label]'); i.oninput = () => { document.querySelector('#bpv').innerHTML = about($t`🔥 ${days(f.streak)} с ${i.value.trim() || '…'}`); }; }
    fillPhotos();
  }
  const first = () => S().flames.find(f => GS.has(f.id))?.name || $t('Аня'), bubble = () => `<div class="msgs"><span class="m out2 gm">${esc((GT.trim() || TXT[0]).replace(/\{(имя|name)\}/g, first))}<time>00:00</time></span></div>`;
  function draw() { const p = document.querySelector('#gpv'), b = document.querySelector('#sheet [data-a=greetgo]'); if (p) p.innerHTML = bubble(); if (b) { b.textContent = GS.size ? $t`Запланировать: ${GS.size}` : $t('Выберите друзей'); b.disabled = !GS.size; } }
  function greetSheet() {
    const { x, me, flames } = S();
    if (x.greet) return sheet($t`<h2 class="mid big">Поздравление готово 🎄</h2><p class="mid">Друзей: ${x.greet.n}. Telegram отправит его 1 января в 00:00 по вашему времени.</p><p class="note mid">Прочитать или изменить текст: чат с другом, значок календаря в поле сообщения.</p><button class="btn" data-a="close">Хорошо</button><button class="btn alt" data-a="greetoff">Отменить у всех</button>`);
    if (!x.ny.open) return sheet($t('<h2 class="mid big">Поздравить в полночь</h2><p class="mid">Откроется 1 декабря.</p><button class="btn" data-a="close">Понятно</button>'));
    if (!flames.length) return sheet($t('<h2 class="mid big">Поздравить в полночь</h2><p class="mid">Сначала зажгите огонёк с другом.</p><button class="btn" data-a="close">Понятно</button>'));
    if (!me.ub_on) return need($t('Поздравить в полночь'));
    GS ||= new Set(); GT ||= TXT[0];
    sheet($t`<h2 class="mid big">Поздравить в полночь</h2><p class="mid dim">Уйдёт от вашего имени 1 января в 00:00</p>${pick('gpick', id => GS.has(id), true)}<div class="ltext gtx"><textarea name="gt" rows="4" maxlength="1000" aria-label="Текст поздравления">${esc(GT)}</textarea></div><div class="gex">${TXT.map((t, i) => $t`<button class="chip" data-a="gtxt" data-k="${i}">Пример ${i + 1}</button>`).join('')}</div><p class="note">{имя} заменим именем друга.</p><div id="gpv"></div><button class="btn" data-a="greetgo"></button><button class="link wide" data-a="close">Закрыть</button>`);
    document.querySelector('#sheet [name=gt]').oninput = e => { GT = e.target.value; draw(); }; draw(); fillPhotos();
  }
  const upd = async (b, path, body, msg, re) => run(b, async () => { set(await call(path, body)); hap('ok'); render(); if (re) re(); else closeSheet(); if (msg) toast(msg); });
  const acts = {
    live: b => run(b, async () => {
      const on = b.getAttribute('aria-checked') !== 'true';
      if (on) {
        if (!isPrem()) throw new Error($t('Эмодзи-статус Telegram даёт только с Premium.')); if (!can('8.0') || !tg.requestEmojiStatusAccess) throw new Error($t('Обновите Telegram, чтобы включить живой статус.'));
        if (!await new Promise(r => tg.requestEmojiStatusAccess(r))) return toast($t('Без разрешения статус не поменять'));
      }
      set(await call('live', { on })); hap('ok'); render(); toast(on ? $t('Готово. Серийчик рядом с вашим именем') : $t('Выключено, значок убран'));
    }),
    folder: b => { if (!S().me.ub_on) return need($t('Папка «Огоньки»')); run(b, async () => { const on = b.getAttribute('aria-checked') !== 'true', r = await call('folder', { on }); set(r); hap('ok'); render(); toast(!on ? $t('Выключено, папка убрана') : r.empty ? $t('Папка появится, когда загорится огонёк') : $t('Готово. Папка «Огоньки» в списке чатов')); }); },
    bio: () => { hap(); bioSheet(); }, biopick: b => { hap(); BF = b.dataset.k; bioSheet(); },
    bioask: b => upd(b, 'bio', { id: BF, label: document.querySelector('#sheet [name=label]').value }, $t('Запрос отправлен другу'), bioSheet),
    biooff: b => upd(b, 'bio', { off: true }, $t('Убрали')),
    bioyes: b => upd(b, 'bioanswer', { uid: +b.dataset.k, ts: b.dataset.ts, ok: true }, $t('Разрешено'), bioSheet), biono: b => upd(b, 'bioanswer', { uid: +b.dataset.k, ts: b.dataset.ts, ok: false }, $t('Запрещено')),
    greet: () => { hap(); greetSheet(); }, gpick: b => { hap(); const k = b.dataset.k; GS.has(k) ? GS.delete(k) : GS.add(k); b.setAttribute('aria-checked', GS.has(k)); draw(); },
    gtxt: b => { hap(); GT = TXT[b.dataset.k]; document.querySelector('#sheet [name=gt]').value = GT; draw(); },
    greetgo: async b => { if (!await ask($t`Отправить от вашего имени? Друзей: ${GS.size}, 1 января в 00:00.`)) return; run(b, async () => { const r = await call('greet', { text: GT, ids: [...GS] }); set(r); hap('ok'); render(); greetSheet(); toast(r.done?.missed?.length ? $t('Не нашли чат: ') + r.done.missed.join(', ') : $t('Запланировано')); }); },
    greetoff: async b => { if (await ask($t('Отменить поздравление у всех друзей?'))) upd(b, 'greet', { off: true }, $t('Отменено')); }
  };
  return { section, acts };
}
