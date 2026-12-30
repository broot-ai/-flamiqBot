import { L as $t, lang, locale } from './lang.js';
/* Страница «Рассказать о Серийчике»: заработок на роликах, картинки, гифки, стримерам, тексты */
import { KIT, REEL, TEXTS } from './prdata.js';
export function make({ root, S, call, esc, sheet, closeSheet, run, copy, toast, hap, can, isPrem, tg, inp, tile, ARR, isOpen, watch }) {
  let D = null, tab = 'earn'; const $ = s => document.querySelector(s), num = n => Math.round(n).toLocaleString(locale()), find = k => k === 'reel' ? REEL : KIT.find(x => x.k === k), name = x => x === REEL ? 'reel-' + lang() : x.k;
  /* Айфон не всегда берёт видео по частям, поэтому ролик скачиваем целиком и играем из памяти */
  const blobs = {}, video = async (v, src) => { try { v.src = blobs[src] ||= URL.createObjectURL(await (await fetch(src)).blob()); v.muted = true; await v.play(); } catch {} };
  const TABS = () => [...(D.clips.on || D.clips.list.length ? [['earn', $t('Заработать')]] : []), ['pic', $t('Картинки')], ['gif', $t('Гифки')], ['live', $t('Стримерам')], ['text', $t('Тексты')]];
  const st = c => ({ new: $t('Ждёт проверки'), ok: $t`К выплате ${num(c.sum) + ' ₽'}`, paid: $t`Выплачено ${num(c.sum) + ' ₽'}`, no: $t('Не засчитан') })[c.st];
  const row = (b, d) => `<div class="row"><span class="t"><b>${b}</b><span class="dim small wrap">${d}</span></span></div>`;
  function earn() {
    const c = D.clips, top = n => c.cap ? Math.min(c.cap, n) : n, sum = v => { const a = top(v / 1e4 * c.lo), b = top(v / 1e4 * c.hi); return a === b ? `${num(a)} ₽` : `${num(a)}–${num(b)} ₽`; };
    return $t`<div class="prph"><video id="prv" muted loop playsinline autoplay aria-label="Ролики про Серийчика в телефоне"></video><img src="/prkit/frame.webp" alt=""></div>
    <h2 class="mid big">Снимай про Серийчика</h2><p class="dim mid">Выложите ролик в TikTok и получите от ${num(c.lo)} до ${num(c.hi)} ₽ за каждые 10 000 просмотров.</p>
    ${c.on ? $t('<button class="btn" data-a="prclip">Прислать ролик</button>') : $t('<p class="mid">Сейчас новые ролики не принимаем.</p>')}${c.on ? $t('<button class="btn alt" data-a="prsend" data-k="reel">Рассказать друзьям</button>') : ''}
    ${c.list.length ? $t`<h2>Мои ролики</h2><div class="box">${c.list.map(x => row(st(x), `${x.views ? $t`Просмотров: ${num(x.views)}` + '<br>' : ''}${x.why ? esc(x.why) + '<br>' : ''}${esc(x.url.replace(/^https:\/\/(www\.)?/, ''))}`)).join('')}</div>` : ''}
    <h2>Сколько выйдет</h2><div class="box">${[1e4, 5e4, 1e5, 1e6].map(v => $t`<div class="row"><span class="t">${num(v)} просмотров</span><b>${sum(v)}</b></div>`).join('')}</div><p class="dim small mid">Считаем каждые полные 10 000 просмотров. Точную ставку называем после проверки.${c.cap ? $t` За один ролик платим не больше ${num(c.cap) + ' ₽'}.` : ''}</p>
    <h2>Как это работает</h2><div class="box">${row($t('1. Снимите ролик'), $t('Покажите, что умеет Серийчик: огонёк с другом, ёлку, карту уровней.'))}${row($t('2. Выложите в TikTok'), $t('В описании напишите @SeriychikApp и включите пометку TikTok о рекламе.'))}${row($t('3. Дождитесь просмотров'), $t('Нужно хотя бы 10 000. Ролик проверяем один раз, поэтому присылайте, когда просмотры почти перестали расти.'))}${row($t('4. Пришлите ссылку'), $t('Бот напишет, засчитан ли ролик и сколько к выплате. Потом договоримся в Telegram, куда перевести деньги.'))}</div>
    <h2>Накрутка</h2><div class="box pad"><b class="prno">За накрутку не платим ничего</b><p class="dim">Каждый ролик проверяем специальными сервисами. Нашли накрутку: выплата 0 ₽, даже если часть просмотров настоящая.</p><ul class="chk no"><li>Купленные просмотры, лайки и подписчики</li><li>Боты и программы</li><li>Обмен просмотрами в чатах</li></ul></div>
    <h2>Чтобы ролик засчитали</h2><div class="box pad"><ul class="chk"><li>Вы сняли или смонтировали его сами</li><li>Понятно, что он про Серийчика</li><li>Аккаунт открыт, ролик видят все</li><li>Нет чужих переписок и фото без разрешения</li><li>Ролик не удалён до выплаты</li></ul></div>
    <p class="dim small mid">Коды из SMS, пароли и данные карты мы здесь не просим.</p>`;
  }
  const cell = x => `<button data-a="pritem" data-k="${x.k}"${x.w > x.h * 3 ? ' class="prwide"' : ''}><span class="pim${x.g === 'live' ? ' prck' : ''}" style="aspect-ratio:${x.w}/${x.h}"><img src="/prkit/${name(x)}-s.webp" alt="" loading="lazy"></span><b>${esc(x.n)}</b><span class="dim small">${x.f.map(f => f.toUpperCase()).join(', ')}, ${x.w}×${x.h}</span></button>`;
  const ru = () => lang() === 'ru' ? '' : $t('<p class="dim small mid">Надписи на картинках на русском языке.</p>');
  const grid = (l, d) => `<p class="dim mid">${d}</p>${ru()}<div class="pgr">${l.map(cell).join('')}</div>`;
  const body = { earn, pic: () => grid(KIT.filter(x => x.g === 'pic'), $t('Для постов, сторис и обложек. Можно отправить прямо в Telegram или скачать.')), gif: () => grid([...(D.clips.on ? [REEL] : []), ...KIT.filter(x => x.g === 'gif')], $t('Отправьте другу, в чат или канал. Под гифкой будет кнопка с вашей ссылкой.')),
    live: () => grid(KIT.filter(x => x.g === 'live'), $t('Плашки, стикеры и рамки с прозрачным фоном, экраны для паузы. Подходят для OBS и Streamlabs.')) + $t`<h2>Как поставить в OBS</h2><div class="box">${row($t('Плашка, стикер, рамка'), $t('Источники, затем «+» и «Изображение». Выберите PNG или GIF и перетащите в нужное место.'))}${row($t('Экран с движением'), $t('Источники, затем «+» и «Источник медиа». Выберите MP4 и включите «Повтор».'))}</div>`,
    text: () => $t('<p class="dim mid">Нажмите на текст, чтобы скопировать. Где есть ссылка, она ваша личная.</p>') + TEXTS.map(([g, l], i) => `<h2>${g}</h2><div class="box">${l.map((t, j) => $t`<div class="prt"><button data-a="prcopy" data-k="${i}-${j}">${esc(fill(t)).replace(/\n/g, '<br>')}</button><button class="chip" data-a="prtext" data-k="${i}-${j}">Отправить</button></div>`).join('')}</div>`).join('') };
  const fill = t => t.replaceAll('{ссылка}', D.link), text = k => { const [i, j] = k.split('-'); return fill(TEXTS[i][1][j]); };
  function draw() {
    const T = TABS(); if (!T.some(x => x[0] === tab)) tab = 'pic';
    root.innerHTML = `<h1 class="mid">${$t('Рассказать о Серийчике')}</h1><div class="pch" role="tablist">${T.map(([k, n]) => `<button role="tab" data-a="prtab" data-k="${k}" aria-selected="${k === tab}">${n}</button>`).join('')}</div>${body[tab]()}${tab === 'earn' ? '' : $t`<h2>Ваша ссылка</h2><div class="box"><button class="row" data-a="copyurl" data-k="${esc(D.link)}">${tile('link')}<span class="t">Скопировать ссылку</span></button><div class="row"><span class="t">Новых людей по вашей ссылке</span><b>${D.came}</b></div></div>`}`;
    const v = $('#prv'); if (v) video(v, `/prkit/feed${lang() === 'ru' ? '' : '-' + lang()}.mp4`); $('.pch [aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); watch();
  }
  async function page() { if (!D) root.innerHTML = '<div class="sk"></div>'; else draw(); try { D = await call('pr'); } catch (e) { if (isOpen() && !e.gate) root.innerHTML = $t`<div class="empty"><h1>Страница не открылась</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-a="tab" data-k="home">В приложение</button></div>`; return; } if (isOpen()) draw(); }
  function item(x) {
    const n = name(x), F = { png: $t('картинку PNG'), jpg: $t('картинку JPG'), gif: $t('гифку GIF'), mp4: $t('видео MP4') }, gif = x.f.includes('gif');
    sheet($t`<h2 class="mid big">${esc(x.n)}</h2><div class="prbig${x.g === 'live' ? ' prck' : ''}" style="aspect-ratio:${x.w}/${x.h};${x.h > x.w ? 'width:52%' : ''}">${x.f.includes('mp4') ? `<video id="prb" muted loop playsinline poster="/prkit/${n}.jpg"></video>` : `<img src="/prkit/${n}.${gif ? 'gif' : 'png'}" alt="">`}</div><p class="dim small mid">${x.w}×${x.h}</p>
      ${x.send ? $t`<button class="btn" data-a="prsend" data-k="${x.k}">Отправить в Telegram</button>` : ''}${x.st ? $t`<button class="btn alt" data-a="prstory" data-k="${x.k}">Выложить в сторис</button>` : ''}${x.f.map((f, i) => `<button class="btn${x.send || i ? ' alt' : ''}" data-a="prsave" data-k="${n}.${f}">${$t`Скачать ${F[f]}`}</button>`).join('')}${x.c ? $t`<button class="btn alt" data-a="prcap" data-k="${x.k}">Скопировать подпись</button>` : ''}`);
    const v = $('#prb'); if (v) video(v, `/prkit/${n}.mp4`);
  }
  const acts = {
    prpage: b => { hap(); tab = b.dataset.k || 'pic'; acts.prgo(); }, prtab: b => { hap(); tab = b.dataset.k; draw(); scrollTo(0, 0); }, pritem: b => { hap(); item(find(b.dataset.k)); },
    prsend: b => run(b, async () => { if (!can('8.0') || !tg.shareMessage) throw new Error($t('Обновите Telegram, чтобы отправлять посты с кнопкой.')); const r = await call('pr', { k: b.dataset.k }); tg.shareMessage(r.id, ok => { if (ok) { hap('ok'); closeSheet(); toast($t('Отправлено')); } }); }),
    prstory: b => run(b, async () => { if (!can('7.8') || !tg.shareToStory) throw new Error($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); const x = find(b.dataset.k), p = isPrem(); tg.shareToStory(`${location.origin}/prkit/${x.k}.jpg`, { text: x.c + (p ? '' : ' ' + D.link), ...(p && { widget_link: { url: D.link, name: $t('Зажечь огонёк') } }) }); }),
    prsave: b => { hap(); const f = b.dataset.k, url = `${location.origin}/s/pr/${f}`; if (can('8.0') && tg.downloadFile) tg.downloadFile({ url, file_name: 'seriychik-' + f }); else if (tg?.openLink) tg.openLink(url); else window.open(url); },
    prcap: b => { hap(); const x = find(b.dataset.k); copy(`${x.c}\n\n${D.link}${x.to ? '-' + x.to : ''}`, $t('Текст скопирован')); }, prcopy: b => { hap(); copy(text(b.dataset.k), $t('Текст скопирован')); },
    prtext: b => { hap(); const t = text(b.dataset.k), has = t.includes(D.link), u = 'https://t.me/share/url?url=' + encodeURIComponent(D.link) + '&text=' + encodeURIComponent((has ? t.replace(D.link, '').replace(/[:\s]+$/, '') : t).trim()); tg?.openTelegramLink ? tg.openTelegramLink(u) : window.open(u); },
    prclip: () => { hap(); sheet($t`<h2 class="mid big">Прислать ролик</h2><p class="dim mid">В TikTok нажмите «Поделиться», потом «Скопировать ссылку».</p>${inp('clip', $t('Ссылка на ролик'), 'type="url" inputmode="url" maxlength="500" placeholder="https://www.tiktok.com/…"')}<button class="btn" data-a="prclipgo">Отправить на проверку</button>`); },
    prclipgo: b => run(b, async () => { const url = $('#sheet [name=clip]').value.trim(); if (!url) throw new Error($t('Вставьте ссылку на ролик.')); D.clips = await call('clips', { url }); closeSheet(); hap('ok'); toast($t('Ролик отправлен на проверку')); if (isOpen()) draw(); })
  };
  return { page, acts, set: k => { tab = k; } };
}
