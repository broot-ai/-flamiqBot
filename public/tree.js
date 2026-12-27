import { L as $t, form, locale } from './lang.js';
/* Страница ёлки: игрушки в виде подарков Telegram висят на 3D-ёлке и крутятся вместе с ней */
import { treeScene } from './fire.js';
import { showGifts, stopGifts, loopGift, still } from './anim.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, SHOW = 60;
/* Ярусы ёлки из шейдера: низ, высота, радиус. Отсюда знаем, где поверхность */
const TIER = [[.27, .53, .37], [-.03, .60, .525], [-.35, .68, .675], [-.70, .76, .82]];
const rad = y => Math.max(.05, ...TIER.map(([b, h, R]) => y >= b - .02 && y < b + h ? R * (b + h - y) / h * .97 : 0));
const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
const at = t => { const r = rad(t.y) + .035; return [Math.cos(t.a) * r, t.y, Math.sin(t.a) * r]; };
/* Свободное место: дальше всего от других игрушек. front — только на видимой стороне */
function free(list, sc, front) {
  const P = list.map(at), m = front && sc.mat ? sc.mat() : null; let best = null, top = -1;
  for (let i = 0; i < 170; i++) { const y = -.60 + 1.16 * ((i * .618) % 1), t = { a: i * 2.39996, y }, p = at(t); if (Math.random() > rad(y) / .8 + .25) continue; if (m && mul(m, [Math.cos(t.a), 0, Math.sin(t.a)])[2] < .62) continue;
    const d = Math.min(.5, ...P.map(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))); if (d > top) { top = d; best = t; } }
  return best || { a: Math.PI / 2, y: -.2 };
}
const ONLY = $t`<p class="only"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800 7 8.500h2.200L5.300 14h2.500L3.500 19.500h7V22h3v-2.500h7L16.200 14h2.500l-3.900-5.500H17z" fill="currentColor"/></svg>Подарки висят только на ёлке. В профиле Telegram они не отображаются.</p>`;
export function treePage(c, root, slug) {
  const { call, esc, inits, sheet, closeSheet, hap, toast, run, pts, STAR, gan, invoice, share, ask, tgLink } = c;
  let T = null, sc = null, G = null, ghost = null, live = true, list = [];
  const $ = s => root.querySelector(s), q = slug ? '?p=' + encodeURIComponent(slug) : '';
  const count = n => { const a = n % 10, b = n % 100; return n + ' ' + (form(n, $t('игрушка'), $t('игрушки'), $t('игрушек'))); };
  root.classList.add('yolka'); document.body.classList.add('still');
  root.innerHTML = `<canvas class="snow" aria-hidden="true"></canvas><div class="who2"></div><div class="firbox"><div class="fir"></div></div><canvas class="snow near" aria-hidden="true"></canvas><div class="ybody"></div>`;
  /* Экран стоит на месте: прокручивается только то, что помечено .pan */
  let ty = 0; const ts = e => { ty = e.touches[0].clientY; }, tm = e => { const b = e.target.closest?.('.pan'), y = e.touches[0].clientY, up = y < ty, max = b ? b.scrollHeight - b.clientHeight : 0; ty = y; if ((!b || max < 1 || (up ? b.scrollTop >= max - 1 : b.scrollTop <= 0)) && e.cancelable) e.preventDefault(); };
  root.addEventListener('touchstart', ts, { passive: true }); root.addEventListener('touchmove', tm, { passive: false });
  const unshift = () => setTimeout(() => scrollTo(0, 0), 60); root.addEventListener('focusout', unshift); /* после клавиатуры iOS оставляет экран сдвинутым */
  snow($('.snow')); snow($('.near'), true);
  const face = (cls, src, name) => `<span class="av ${cls}" data-src="${src}"><i>${esc(inits(name))}</i></span>`;
  const faces = r => r.querySelectorAll('[data-src]').forEach(async e => { const s = e.dataset.src; if (!s) return; e.removeAttribute('data-src'); const u = await c.pic(s); if (u && e.isConnected) { const m = new Image(); m.src = u; m.alt = ''; e.prepend(m); } });
  /* ---- игрушки ---- */
  async function hang() {
    const box = document.createElement('div'); box.className = 'toys'; sc.el.querySelector('.toys')?.remove(); sc.el.append(box);
    list = T.toys.slice(0, SHOW).map(t => ({ ...t, a: t.a ?? 0, y: t.y ?? 0 }));
    for (const t of list) { t.el = toyEl(t); box.append(t.el); }
    if (ghost) box.append(ghost.el);
  }
  const toyEl = t => { const e = document.createElement('div'); e.className = 'toy'; e.innerHTML = `<i></i><b>${esc(t.e)}</b>`; still(t.gift, t.kind).then(u => { if (u) e.lastElementChild.innerHTML = `<img src="${u}" alt="" draggable="false">`; }); return e; };
  const frame = (m, vy, now) => {
    const W = sc.el.clientWidth, n = list.length + (ghost ? 1 : 0), k = W * (n <= 12 ? .115 : n <= 28 ? .1 : .085);
    for (const t of ghost ? [...list, ghost] : list) {
      const nz = mul(m, [Math.cos(t.a), .12, Math.sin(t.a)])[2], v = mul(m, at(t)), s = sc.proj(v), o = Math.max(0, Math.min(1, (nz + .12) / .28)), st = t.el.style;
      if (o <= 0) { st.visibility = 'hidden'; t.x = null; continue; }
      const sw = calm ? 0 : Math.max(-24, Math.min(24, -vy * 9)) + 2.4 * Math.sin(now * 1.7 + t.a * 5); t.sw = (t.sw || 0) * .9 + sw * .1;
      const z = k * (.80 + .24 * Math.max(0, nz)) * (t === ghost && t.held ? 1.25 : 1); t.x = s[0] * W; t.yy = s[1] * W + z * .34; t.z = z;
      st.visibility = 'visible'; st.opacity = o; st.width = st.height = z.toFixed(1) + 'px'; st.zIndex = Math.round(v[2] * 100) + 200; st.transform = `translate(${(t.x - z / 2).toFixed(1)}px,${(s[1] * W - z * .16).toFixed(1)}px) rotate(${t.sw.toFixed(1)}deg)`;
    }
  };
  /* Точка на ёлке под пальцем: идём вдоль луча до поверхности */
  function pick(x, y) {
    const b = sc.el.getBoundingClientRect(), u = ((x - b.left) / b.width * 2 - 1) * sc.F, w = (1 - (y - b.top) / b.height * 2) * sc.F, m = sc.mat(), l = Math.hypot(u, w, 1), inv = p => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
    const o = inv([0, 0, sc.CAM]), d = inv([u / l, w / l, -1 / l]);
    for (let t = sc.CAM - 1.2; t < sc.CAM + .6; t += .008) { const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; if (p[1] > -.68 && p[1] < .70 && Math.hypot(p[0], p[2]) <= rad(p[1]) + .02) return { a: Math.atan2(p[2], p[0]), y: Math.max(-.66, Math.min(.68, p[1])) }; }
    return null;
  }
  /* Нажатие на игрушку. Протянули — это вращение */
  let dx, dy, dt;
  const down = e => { dx = e.clientX; dy = e.clientY; dt = e.timeStamp; }, up = e => {
    if (ghost || Math.hypot(e.clientX - dx, e.clientY - dy) > 9 || e.timeStamp - dt > 500) return; const b = sc.el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let hit = null, z = 1e9;
    for (const t of list) if (t.x != null) { const d = Math.hypot(t.x - x, t.yy - y); if (d < Math.max(24, t.z * .55) && d - (+t.el.style.zIndex) * .1 < z) { z = d - (+t.el.style.zIndex) * .1; hit = t; } } if (hit) open(hit);
  };
  function open(t) {
    hap(); sc.face(t.a); const d = new Date(t.ts).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
    sheet($t`<div class="bigaw">${gan({ id: t.gift, kind: t.kind, e: t.e }, 'big')}</div><div class="from">${t.anon ? '<span class="av"><i>?</i></span>' : face('', 'photo?t=' + t.id, t.from)}<span class="t"><span class="dim small">Подарил(а)</span><b>${esc(t.from)}</b></span></div>${t.text ? `<blockquote class="wish">${esc(t.text)}</blockquote>` : ''}<p class="dim small mid">${d}, ${t.stars} ${STAR}</p>
      ${t.username ? $t`<button class="btn" data-y="write">Написать</button>` : ''}${T.self || t.mine ? $t`<button class="btn${t.username ? ' alt' : ''}" data-y="move">Перевесить</button><button class="btn alt redt" data-y="off">Снять с ёлки</button>` : ''}<button class="btn alt" data-a="close">Закрыть</button>`);
    const s = document.querySelector('#sheet'); faces(s); loopGift(s.querySelector('.gan'));
    s.querySelector('[data-y=write]')?.addEventListener('click', () => tgLink('https://t.me/' + t.username));
    s.querySelector('[data-y=move]')?.addEventListener('click', () => { closeSheet(); move(t); });
    s.querySelector('[data-y=off]')?.addEventListener('click', async e => { if (await ask($t('Снять игрушку? Вернуть её на ёлку нельзя. Звёзды не возвращаются.'))) run(e.target, async () => { await call('takeoff', { id: t.id }); hap('ok'); closeSheet(); await load(); toast($t('Игрушка снята')); }); });
  }
  /* ---- низ страницы ---- */
  function body() {
    root.classList.remove('deco', 'mv'); document.body.classList.remove('dressing'); ghost = null; const n = T.toys.length;
    $('.who2').innerHTML = `${face('', 'photo?p=' + T.slug, T.name)}<span><h1>${T.self ? $t('Моя ёлка') : $t('Ёлка: ') + esc(T.name)}</h1><p>${n ? count(n) : T.self ? $t('Позовите друзей наряжать') : $t('Повесьте первую игрушку')}</p></span>`;
    const L = n ? $t`<button class="btn alt" data-y="list">Игрушки</button>` : '';
    $('.ybody').innerHTML = `<div class="ybtn">${T.self ? $t`<div class="two"><button class="btn" data-y="share">Позвать друзей</button><button class="btn" data-y="trees">Другие ёлки</button></div><div class="many">${L}<button class="btn alt" data-y="deco">Повесить</button><button class="btn alt" data-y="story">В сторис</button></div>` : $t`<button class="btn" data-y="deco">Повесить подарок</button><div class="many">${L}<button class="btn alt" data-y="share">Поделиться</button><button class="btn alt" data-a="tab" data-k="tree">Моя ёлка</button></div>`}</div>`;
    faces(root);
  }
  function toyList() {
    hap(); sheet(`<h2 class="mid big">${count(T.toys.length)}</h2><div class="ylist">${T.toys.map((t, i) => `<button class="row" data-i="${i}"><span class="ti" data-g="${t.gift}" data-kind="${t.kind}">${esc(t.e)}</span><span class="t"><b>${esc(t.from)}</b><span class="dim small wrap">${t.text ? esc(t.text) : new Date(t.ts).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</span></span><span class="n">${t.stars} ${STAR}</span></button>`).join('')}</div>`);
    const b = document.querySelector('#sheet .ylist'); b.addEventListener('click', e => { const x = e.target.closest('[data-i]'); if (x) open(T.toys[+x.dataset.i]); });
    b.querySelectorAll('.ti').forEach(async e => { const u = await still(e.dataset.g, e.dataset.kind); if (u) e.innerHTML = `<img src="${u}" alt="">`; });
  }
  async function deco() {
    hap(); root.classList.add('deco'); document.body.classList.add('dressing'); const box = $('.ybody'); box.innerHTML = '<div class="pan half"></div>';
    try { G ||= await c.catalog(); } catch (e) { toast(e.message); return body(); } if (!live) return;
    if (!G.length) { toast($t('Telegram сейчас не отдаёт подарки. Попробуйте позже.')); return body(); }
    ghost?.el.remove(); ghost = null;
    box.innerHTML = $t`<div class="pan half"><div class="phead"><button class="x" data-y="cancel" aria-label="Закрыть">×</button><b>Выберите игрушку</b></div>${ONLY}${[[$t('Коллекционные'), G.filter(g => g.nft)], [$t('Обычные'), G.filter(g => !g.nft)]].map(([h, l], i, a) => l.length ? `${a.every(x => x[1].length) ? `<h3 class="gh3">${h}</h3>` : ''}<div class="ggrid">${l.map(g => $t`<button data-y="pick" data-k="${g.id}" aria-label="Игрушка ${esc(g.name || g.e)}, ${g.stars} звёзд"${g.nft ? ' class="nft"' : ''}>${gan(g)}${g.name ? `<span class="gname">${esc(g.name)}</span>` : ''}<span class="price">${STAR}${g.stars}</span></button>`).join('')}</div>` : '').join('')}</div>`; showGifts(box);
  }
  /* Игрушка, которую можно тянуть пальцем */
  function float(g) {
    ghost = g; ghost.el = toyEl(ghost); ghost.el.classList.add('ghost'); sc.el.querySelector('.toys').append(ghost.el);
    let id = null; const G0 = ghost;
    ghost.el.addEventListener('pointerdown', e => { e.stopPropagation(); id = e.pointerId; ghost.el.setPointerCapture(id); G0.held = true; hap(); });
    ghost.el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const k = pick(e.clientX, e.clientY - G0.z * .75); if (k) { G0.a = k.a; G0.y = k.y; } });
    for (const k of ['pointerup', 'pointercancel']) ghost.el.addEventListener(k, e => { if (e.pointerId !== id) return; e.stopPropagation(); id = null; G0.held = false; hap(); });
  }
  function move(t) {
    if (!sc?.mat) return toast($t('На этом телефоне ёлка не крутится, перевесить не получится.'));
    hap('medium'); root.classList.add('deco', 'mv'); document.body.classList.add('dressing'); const old = list.find(x => x.id === t.id); if (old) { old.el.remove(); list = list.filter(x => x !== old); }
    float({ a: t.a ?? 0, y: t.y ?? 0, gift: t.gift, kind: t.kind, e: t.e, id: t.id }); sc.face(ghost.a);
    $('.ybody').innerHTML = $t`<div class="pan"><div class="phead"><button class="x" data-y="cancel" aria-label="Закрыть">×</button><b>Перевесьте игрушку</b></div><p class="dim small mid">Тяните её пальцем. Ёлку можно крутить.</p><button class="btn" data-y="moved">Готово</button></div>`;
  }
  async function moved() { const { id, a, y } = ghost; await call('movetoy', { id, a, y }); hap('ok'); await load(); const n = list.find(t => t.id === id); if (n) { sc.face(n.a); n.el.classList.add('pop'); } toast($t('Игрушка перевешена')); }
  function place(g) {
    hap('medium'); stopGifts(); float({ ...free(list, sc, true), gift: g.id, kind: g.kind, e: g.e });
    $('.ybody').innerHTML = $t`<div class="pan"><div class="phead"><button class="x" data-y="deco" aria-label="Назад">‹</button><b>Повесьте на ветку</b></div><p class="dim small mid">Тяните игрушку пальцем. Ёлку можно крутить.</p>
      <label class="fld"><span>Пожелание. Его увидят все, кто откроет ёлку</span><input name="wish" maxlength="80" placeholder="С Новым годом!" enterkeyhint="done"></label>
      ${T.self ? '' : $t('<button class="row anon" role="switch" aria-checked="false" data-y="anon"><span class="t">Скрыть моё имя</span><span class="sw"></span></button>')}
      <button class="btn" data-y="buy" data-k="${g.id}">Повесить за ${g.stars} ${STAR}</button><p class="dim small mid" style="margin:10px 0 0">Висит только на ёлке, в профиле не отображается.${T.self ? '' : $t` Вам +${pts(g.stars)} к наградам.`}</p></div>`;
  }
  async function buy(b) {
    const g = G.find(x => x.id === b.dataset.k), x = ghost, st = await invoice(b, chat => call('hang', { p: T.slug, gift: g.id, stars: g.stars, a: x.a, y: x.y, text: $('[name=wish]')?.value || '', anon: $('[data-y=anon]')?.getAttribute('aria-checked') === 'true', ...(chat && { chat: true }) }));
    if (st === 'cancelled') return; if (st === 'chat') { toast($t('Счёт отправлен в чат с ботом')); return body(); }
    await load(); if (st === 'sent') { hap('ok'); const n = list.find(t => t.mine && Math.abs(t.a - x.a) < .01) || list[0]; if (n) { sc.face(n.a); n.el.classList.add('pop'); } toast($t('Готово! Игрушка на ёлке')); } else if (st === 'refunded') { hap('err'); toast($t('Игрушка не повисла, звёзды вернулись')); } else toast($t('Вешаем игрушку. Скоро появится на ёлке'));
  }
  /* Ёлка для сторис с прозрачным фоном. Подарки могут висеть сзади, поэтому для картинки собираем их все на видимой стороне */
  async function portrait() {
    const S = 1040, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), l = list.slice(0, 22), turn = 0, m = sc.matAt ? sc.matAt(turn) : null, k = S * (l.length <= 6 ? .16 : l.length <= 12 ? .135 : .11);
    const shot = m && await sc.snap(S, 1, { yaw: turn }); if (shot) g.drawImage(shot, 0, 0); if (!m) return cv;
    const P = l.map(t => ({ t, r: Math.atan2(Math.sin(t.a - Math.PI / 2), Math.cos(t.a - Math.PI / 2)) * .36, y: Math.min(.5, t.y) })), gap = k / S * 2.15;
    const pos = q => sc.proj(mul(m, at({ a: q.r + Math.PI / 2, y: q.y })));
    for (let n = 0; n < 90; n++) { let moved = false; P.forEach((a, i) => P.slice(i + 1).forEach(b => { const u = pos(a), v = pos(b), dx = v[0] - u[0] || .001, dy = v[1] - u[1] || .001, d = Math.hypot(dx, dy), lack = gap / 2 - d; if (lack <= 0) return; moved = true; const w = Math.max(.12, rad((a.y + b.y) / 2)), sx = dx / d * lack / w * 1.2, sy = dy / d * lack * 1.2; a.r += sx; b.r -= sx; a.y += sy; b.y -= sy; for (const q of [a, b]) { q.r = Math.max(-1.15, Math.min(1.15, q.r)); q.y = Math.max(-.62, Math.min(.5, q.y)); } })); if (!moved) break; }
    for (const q of P.sort((a, b) => mul(m, at({ a: a.r + Math.PI / 2, y: a.y }))[2] - mul(m, at({ a: b.r + Math.PI / 2, y: b.y }))[2])) { const im = await image(q.t); if (!im) continue; const [x, y] = pos(q); g.save(); g.shadowColor = 'rgba(0,30,12,.55)'; g.shadowBlur = k * .1; g.shadowOffsetY = k * .05; g.drawImage(im, x * S - k / 2, y * S - k * .2, k, k); g.restore(); }
    return cv;
  }
  const image = async t => { const u = await still(t.gift, t.kind); if (!u) return null; const m = new Image(); m.src = u; try { await m.decode(); return m; } catch { return null; } };
  let tpl = 'night';
  async function storySheet() {
    const { TREES, paintTree } = await import('./treestory.js'), now = new Date(), left = Math.ceil((new Date(now.getFullYear() + 1, 0, 1) - now) / 864e5), prem = c.premium();
    const big = []; for (const t of T.toys) { if (big.length >= 6) break; const img = await image(t); if (img) big.push({ img, from: t.from }); }
    const d = { tree: await portrait(), flakes: sprites(), n: T.toys.length, name: T.name, bot: c.bot(), nolink: prem, left: left <= 45 ? left : 0, big }, all = TREES.filter(t => !t.ok || t.ok(d)), done = {}; if (!all.some(t => t.id === tpl)) tpl = all[0].id;
    const pic = () => done[tpl] ||= paintTree(all.find(t => t.id === tpl), d);
    sheet($t`<h2 class="mid big">Сторис с ёлкой</h2><div class="prev tprev"></div><div class="tpls" role="tablist">${all.map(t => `<button role="tab" data-t="${t.id}">${t.name}</button>`).join('')}</div><button class="btn" data-t="go">Выложить в сторис</button>${prem ? $t('<p class="dim small mid" style="margin:10px 0 0">Кнопка «Повесить подарок» встанет на пустое место.</p>') : ''}`);
    const s = document.querySelector('#sheet'), show = () => { s.querySelector('.prev').replaceChildren(pic()); s.querySelectorAll('.tpls button').forEach(b => { const on = b.dataset.t === tpl; b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); };
    s.firstElementChild.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; if (b.dataset.t === 'go') return run(b, () => c.story(pic(), T)); hap(); tpl = b.dataset.t; show(); }); show();
  }
  const acts = {
    share: () => { hap(); share(T); }, deco, cancel: () => { const back = ghost?.id; hap(); ghost?.el.remove(); stopGifts(); body(); if (back) hang(); }, moved: b => run(b, moved), trees: () => { hap(); c.trees(); }, pick: b => place(G.find(g => g.id === b.dataset.k)), list: toyList,
    anon: b => { hap(); b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); }, buy: b => run(b, () => buy(b)), story: b => run(b, storySheet)
  };
  const click = e => { const b = e.target.closest('[data-y]'); if (b && root.contains(b) && !b.disabled) acts[b.dataset.y]?.(b); }; root.addEventListener('click', click);
  async function load() { T = await call('tree' + q); if (!live) return; ghost?.el.remove(); ghost = null; if (sc) await hang(); body(); }
  (async () => {
    try { const [, s] = await Promise.all([load(), treeScene()]); if (!live) return; sc = s; $('.fir').append(sc.el); sc.onTick(sc.mat ? frame : null); sc.el.addEventListener('pointerdown', down); sc.el.addEventListener('pointerup', up); await hang(); }
    catch (e) { if (live && !e.gate) $('.ybody').innerHTML = $t`<p class="dim mid">${esc(e.message)}</p><button class="btn alt" data-a="tab" data-k="tree">Моя ёлка</button>`; }
  })();
  return { end() { live = false; root.classList.remove('deco', 'mv', 'yolka'); document.body.classList.remove('still', 'dressing'); root.removeEventListener('touchstart', ts); root.removeEventListener('touchmove', tm); root.removeEventListener('focusout', unshift); root.removeEventListener('click', click); stopGifts(); if (sc) { sc.onTick(null); sc.el.removeEventListener('pointerdown', down); sc.el.removeEventListener('pointerup', up); sc.el.querySelector('.toys')?.remove(); } }, back() { if (!root.classList.contains('deco')) return false; acts.cancel(); return true; }, busy: () => root.classList.contains('deco') };
}
/* ---- снег ---- */
/* Шестилучевые кристаллы. Рисуем каждый узор один раз, дальше только вращаем готовую картинку */
const FLAKE = [
  g => { arm(g, [[.42, .20], [.62, .26], [.82, .14]]); hex(g, .20); },
  g => { arm(g, [[.55, .30], [.78, .18]]); hex(g, .30); hex(g, .13); },
  g => { arm(g, [[.34, .14], [.50, .20], [.66, .24], [.82, .16]]); },
  g => { arm(g, [[.60, .26]]); hex(g, .38); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.arc(Math.cos(a) * .96, Math.sin(a) * .96, .055, 0, 7); g.fill(); } }];
function arm(g, tw) { for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(.95, 0); for (const [x, l] of tw) for (const q of [1, -1]) { g.moveTo(x, 0); g.lineTo(x + l * .5, q * l * .866); } g.stroke(); g.restore(); } }
function hex(g, r) { g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(Math.cos(k * Math.PI / 3) * r, Math.sin(k * Math.PI / 3) * r); g.closePath(); g.stroke(); }
let SPR;
const sprites = () => SPR ||= FLAKE.map(f => { const c = document.createElement('canvas'), R = 64; c.width = c.height = R * 2; const g = c.getContext('2d'); g.translate(R, R);
  const l = g.createRadialGradient(0, 0, 0, 0, 0, R); l.addColorStop(0, 'rgba(190,220,255,.34)'); l.addColorStop(.55, 'rgba(170,205,255,.10)'); l.addColorStop(1, 'rgba(170,205,255,0)'); g.fillStyle = l; g.fillRect(-R, -R, 2 * R, 2 * R);
  g.scale(R * .84, R * .84); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = 'rgba(150,200,255,.45)'; g.lineWidth = .15; f(g); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = .065; f(g); return c; });
/* front — редкие крупные снежинки перед ёлкой */
function snow(cv, front) {
  const g = cv.getContext('2d'), N = front ? 7 : 44, d = Math.min(devicePixelRatio || 1, 2), S = sprites(), fr = (i, k) => (i * k + (front ? .31 : 0)) % 1; let W, H;
  const F = Array.from({ length: N }, (_, i) => { const z = front ? .8 + .5 * fr(i, .4142) : Math.pow(fr(i, .6180), 1.7); return { x: fr(i, .7548777), y: fr(i, .5698403), z, r: front ? 11 + 8 * z : 1.3 + 10 * z, v: front ? .075 + .03 * fr(i, .7320) : .018 + .04 * z, w: .25 + .7 * fr(i, .3247), s: i % 2 ? 1 : -1, dot: !front && z < .16, a: front ? .5 : .35 + .6 * z }; });
  const step = now => { if (!cv.isConnected) return; const cw = Math.round(cv.clientWidth * d); if (cw !== W || Math.round(cv.clientHeight * d) !== H) { W = cv.width = cw; H = cv.height = Math.round(cv.clientHeight * d); } g.clearRect(0, 0, W, H); const t = calm ? 9 : now / 1000;
    F.forEach((f, i) => { const r = f.r * d, y = ((f.y + t * f.v) % 1) * (H + 4 * r) - 2 * r, x = f.x * W + (10 + 16 * f.z) * d * Math.sin(t * f.w + i * 1.9) + 5 * d * Math.sin(t * f.w * 2.3 + i), edge = Math.min(1, Math.max(0, (H - y) / (H * .16)));
      if (f.dot) { g.globalAlpha = f.a * edge; g.fillStyle = '#e8f1ff'; g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill(); return; }
      /* Лёгкий наклон: снежинка поворачивается к нам то плоско, то ребром */
      const tilt = .62 + .38 * Math.abs(Math.cos(t * f.w * .8 + i)); g.globalAlpha = f.a * edge * (.8 + .2 * Math.sin(t * 2 + i * 2)); g.save(); g.translate(x, y); g.rotate(f.s * t * f.w * .7 + i); g.scale(1, tilt); g.drawImage(S[i % 4], -r, -r, 2 * r, 2 * r); g.restore(); });
    if (!calm) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
