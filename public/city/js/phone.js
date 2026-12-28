/* Телефон Серийчика: камера, альбом и звонки. Лежит справа, поверх игры, гулять он не мешает */
import * as THREE from './three.js';
import { L as $t } from '../../lang.js';
import { Sound } from './sound.js';
import { hill } from './hill.js';
import { WA, INIT, api } from './town.js';
const $ = s => document.querySelector(s), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), KEY = 'city-phone', can = v => { try { return WA?.isVersionAtLeast?.(v); } catch { return false; } }, hap = t => { try { t === 'ok' ? WA.HapticFeedback.notificationOccurred('success') : WA.HapticFeedback.impactOccurred(t || 'light'); } catch { } };
const S = (d, x = 'fill="currentColor"') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${d}</svg>`, ST = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
const IC = {
  tel: S('<path d="M7.200 3.200 9.700 7.600c.4.700.3 1.500-.3 2.100L8 11.100c1 2.100 2.800 3.900 4.900 4.900l1.400-1.400c.6-.6 1.400-.7 2.100-.3l4.400 2.500c.6.300.9 1 .7 1.600-.6 2.200-2.500 3.600-4.700 3.600C9.700 22 2 14.300 2 7.200c0-2.200 1.400-4.100 3.600-4.700.6-.2 1.300.1 1.600.7z"/>'), end: S('<path d="M12 8.500c4.200 0 7.700 1.300 9.700 3.500.6.700.7 1.600.4 2.400l-.7 1.800c-.3.800-1.100 1.200-1.900 1l-3-.7c-.8-.2-1.400-.9-1.400-1.700v-1.600a10 10 0 0 0-6.200 0v1.600c0 .8-.6 1.500-1.400 1.700l-3 .7c-.8.2-1.600-.2-1.900-1l-.7-1.800c-.3-.8-.2-1.700.4-2.400 2-2.200 5.500-3.500 9.700-3.500z"/>'),
  cam: S('<path fill-rule="evenodd" d="M8.600 4h6.800l1.500 2.200h2.600A2.500 2.500 0 0 1 22 8.700v8.800a2.500 2.500 0 0 1-2.500 2.500h-15A2.500 2.500 0 0 1 2 17.500V8.700a2.500 2.500 0 0 1 2.500-2.500h2.600zM12 8.600a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400zm0 2a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400z"/>'), pic: S('<path fill-rule="evenodd" d="M5 3.500h14A2.500 2.500 0 0 1 21.500 6v12a2.500 2.500 0 0 1-2.500 2.500H5A2.500 2.500 0 0 1 2.500 18V6A2.500 2.500 0 0 1 5 3.500zM8 7a1.900 1.900 0 1 0 0 3.800A1.900 1.900 0 0 0 8 7zm-3 10.500h14l-5-6.700-3.600 4.600-2-2.400z"/>'), map: S('<path d="M12 2a7 7 0 0 1 7 7c0 4.700-5.100 10.900-6.500 12.500a.7.7 0 0 1-1 0C10.100 19.900 5 13.700 5 9a7 7 0 0 1 7-7zm0 4.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z" fill-rule="evenodd"/>'),
  flip: S('<path d="M20 8.500A8.500 8.500 0 0 0 5 7M4 15.500A8.500 8.500 0 0 0 19 17M5 3v4h4M19 21v-4h-4"/>', ST), turn: S('<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M2.500 9v6M21.500 9v6"/>', ST), x: S('<path d="M6 6l12 12M18 6L6 18"/>', ST), mic: S('<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/><path class="fosl" d="M4 3.500l16 17"/>', ST), loud: S('<path d="M3 9.500v5h3.500L12 19V5L6.500 9.500z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.500a8 8 0 0 1 0 11"/>', ST), save: S('<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', ST), story: S('<circle cx="12" cy="12" r="8.500" stroke-dasharray="11 3"/><path d="M12 8.500v7M8.500 12h7"/>', ST), bin: S('<path d="M4.500 6.500h15M9.500 6V4h5v2M6.500 6.500l.9 13h9.200l.9-13M10 10.500v5.500M14 10.500v5.500"/>', ST), smile: S('<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.500q3.500 3 7 0M9 9.500v.1M15 9.500v.1"/>', ST)
};
/* Позы для селфи: их видят и все вокруг */
export const POSES = ['', 'love', 'cool', 'lol', 'wow', 'five', 'party'];
export class Phone {
  /* c: всё нужное от игры */
  constructor(c) {
    this.c = c; this.open = false; this.cam = null; this.app = 'home'; this.L = null; this.call = null; let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { } this.o = { v: 0, back: 0, ...o };
    const g = $('#g'); g.insertAdjacentHTML('beforeend', `<button id="phb" class="hud" aria-label="${$t('Телефон')}"><i></i></button><section id="fo" aria-label="${$t('Телефон')}" hidden><div class="fos"></div><img src="phone.webp" alt=""></section><section id="focam" hidden><div class="fohole"><div class="forect"><i class="foflash"></i></div></div><img src="phone.webp" alt=""><div class="fozoom"></div><button class="foc" data-c="x" aria-label="${$t('Закрыть камеру')}">${IC.x}</button><button class="foc" data-c="v" aria-label="${$t('Повернуть телефон')}">${IC.turn}</button><button class="foc" data-c="pose" aria-label="${$t('Поза')}">${IC.smile}</button><button class="foc" data-c="flip" aria-label="${$t('Сменить камеру')}">${IC.flip}</button><button class="foshut" data-c="shot" aria-label="${$t('Снять')}"><i></i></button><button class="foc folast" data-c="last" aria-label="${$t('Последнее фото')}"></button></section><section id="fov" hidden></section><section id="focall" hidden></section>`);
    $('#phb').onclick = () => { if (!this.c.free()) return; Sound.ui(); this.toggle(); }; $('#fo').onclick = e => this.tap(e); $('#focam').addEventListener('click', e => { const b = e.target.closest('[data-c],[data-z]'); if (b) this.press(b.dataset.c, b.dataset.z); }); $('#fov').onclick = e => this.act(e); $('#focall').onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.dial(b.dataset.k); };
  }
  get town() { return this.c.town; }
  keep() { try { localStorage.setItem(KEY, JSON.stringify(this.o)); } catch { } }
  /* Что видят другие: телефон в руке, селфи или съёмка */
  tell() { const m = this.cam ? this.cam.back ? 3 : 2 : this.open ? 1 : 0, s = m === 2 ? this.cam.pose : 0, k = m + ':' + s; if (k === this.was) return; this.was = k; if (this.town.on) this.town.say(['P', 'st', m, s]); }
  get tel() { return this.call?.st === 'on' ? this.call.loud ? 5 : 4 : this.cam ? this.cam.back ? 3 : 2 : this.open ? 1 : 0; }
  toggle(v = !this.open, app = 'home') { this.open = v; $('#fo').hidden = !v; $('#phb').classList.toggle('on', v); this.app = app; if (v) { this.draw(); void $('#fo').offsetWidth; $('#fo').classList.add('on'); } else $('#fo').classList.remove('on'); this.tell(); }
  hour() { const h = this.c.hour(), m = Math.floor(h % 1 * 60); return `${Math.floor(h)}:${String(m).padStart(2, '0')}`; }
  /* ---------- экран телефона ---------- */
  draw() {
    const s = $('#fo .fos'), bar = `<header><b class="fotime">${this.hour()}</b></header>`, top = t => `<nav><button data-a="home" aria-label="${$t('Назад')}">${S('<path d="M15 5l-7 7 7 7"/>', ST)}</button><b>${t}</b></nav>`; s.dataset.app = this.app; s.style.setProperty('--u', (Math.min(this.c.scr()[1], 620) / 390).toFixed(3));
    if (this.app === 'home') s.innerHTML = `${bar}<div class="fobig"><b class="fotime">${this.hour()}</b><span>${$t('Город Серийчика')}</span></div><div class="foapps">${[['calls', 'tel', $t('Звонки'), '#34c759'], ['cam', 'cam', $t('Камера'), '#5b6068'], ['photos', 'pic', $t('Фото'), '#ff8a1e'], ['map', 'map', $t('Карта'), '#0a84ff']].map(([a, i, n, c]) => `<button data-a="${a}"><i style="background:${c}">${IC[i]}</i>${n}</button>`).join('')}</div><button class="fohome" data-a="off" aria-label="${$t('Убрать телефон')}"></button>`;
    if (this.app === 'calls') { const T = this.town, me = this.c.me, L = [...T.P.values()].filter(p => T.pals.has(p.id)), no = !T.on ? $t('Вы гуляете один. Звонить можно в общем городе.') : !T.vox.able ? $t('Звонки пока недоступны.') : !L.length ? $t('Здесь появятся друзья, с которыми у вас горит огонёк, когда они зайдут в город.') : ''; s.innerHTML = `${bar}${top($t('Звонки'))}<div class="folist">${no ? `<p>${no}</p>${T.on ? `<button class="fowide" data-a="inv">${$t('Позвать друга')}</button>` : ''}` : L.map(p => `<button class="forow" data-call="${p.id}"><i>${esc([...p.n.replace('@', '')][0]?.toUpperCase() || '?')}</i><span><b>${esc(p.n)}</b><small>${p.here ? Math.round(Math.hypot(p.x - me.x, p.z - me.z)) + $t(' м') : $t('входит')}</small></span><em>${IC.tel}</em></button>`).join('')}</div><button class="fohome" data-a="off"></button>`; }
    if (this.app === 'photos') { s.innerHTML = `${bar}${top($t('Фото'))}<div class="fogrid">${this.L ? this.L.length ? this.L.map((p, i) => `<button data-i="${i}" style="background-image:url('${esc(p.url)}')" aria-label="${$t('Фото')}"></button>`).join('') : `<p>${$t('Пока пусто. Откройте камеру и снимите первое фото.')}</p>` : `<p>${$t('Загружаем')}</p>`}</div><button class="fohome" data-a="off"></button>`; if (!this.L) this.load().then(() => { if (this.open && this.app === 'photos') this.draw(); }); }
  }
  async load() { if (!INIT) { this.L = []; return; } try { this.L = (await api('photos')).list; } catch (e) { this.L = []; this.c.toast(e.message); } }
  tap(e) {
    const b = e.target.closest('button'); if (!b) return; Sound.ui(); if (b.dataset.call) { this.ring(+b.dataset.call); return; } if (b.dataset.i) { this.view(+b.dataset.i); return; }
    const a = b.dataset.a; if (a === 'off') this.toggle(false); else if (a === 'cam') this.shoot(); else if (a === 'map') { this.toggle(false); this.c.map(); } else if (a === 'inv') this.town.invite(); else { this.app = a; this.draw(); }
  }
  /* ---------- камера ---------- */
  shoot() { const no = this.c.busy(); if (no) { this.c.toast(no); return; } this.toggle(false); this.cam = { back: this.o.back, v: this.o.v, z: 1, pose: 0, t: 0 }; this.c.box.classList.add('shoot'); $('#focam').hidden = false; this.c.still(); this.c.aimAt(this.cam.back); this.lay(); this.last(); this.tell(); if (!this.L) this.load().then(() => this.last()); }
  close() { if (!this.cam) return; this.cam = null; this.c.box.classList.remove('shoot'); $('#focam').hidden = true; this.pose(0); this.c.back(); this.tell(); }
  last() { const p = this.L?.[0]; $('#focam .folast').style.backgroundImage = p ? `url('${p.url}')` : ''; }
  /* Где на экране сам телефон и кадр внутри него */
  lay() {
    const m = this.cam, [W, H] = this.c.scr(), R = 3306 / 1608, v = m.v, L = v ? H * .985 : Math.min(W * .985, H * .985 * R), s = L / R, hl = L * .963, hs = s * .874, ph = v ? hs * 16 / 9 : Math.min(hs, hl * 9 / 16), pw = v ? hs : ph * 16 / 9; m.ph = ph; m.pw = pw; const q = $('#focam').style, set = (k, x) => q.setProperty(k, x + 'px'); set('--fl', L); set('--fs', s); set('--hw', (v ? hs : hl) * 1.022); set('--hh', (v ? hl : hs) * 1.022); set('--pw', pw); set('--ph', ph); set('--rd', s * .135);
    /* колонки кнопок: сбоку от кадра */ const side = v ? s / 2 + Math.min(52, (W - s) / 4) : (pw + hl) / 4 + 2; set('--cx', side); $('#focam').dataset.v = v ? 1 : 0; $('#focam').dataset.back = m.back ? 1 : 0; const Z = m.back ? [.5, 1, 3] : [.6, 1]; $('#focam .fozoom').innerHTML = Z.map(z => `<button data-z="${z}" class="${z === m.z ? 'on' : ''}">${String(z).replace('.', ',')}×</button>`).join('');
  }
  press(k, z) {
    const m = this.cam; if (!m) return; if (z) { m.z = +z; Sound.ui(); this.lay(); return; } if (k === 'x') { Sound.ui(); this.close(); } if (k === 'v') { m.v = this.o.v = m.v ? 0 : 1; this.keep(); Sound.ui(); this.lay(); } if (k === 'flip') { m.back = this.o.back = m.back ? 0 : 1; m.z = 1; this.keep(); Sound.ui(); this.pose(0); this.c.aimAt(m.back); this.lay(); this.tell(); }
    if (k === 'pose') { this.pose((m.pose + 1) % POSES.length); Sound.ui(); this.tell(); } if (k === 'shot') this.snap(); if (k === 'last') { if (this.L?.length) this.view(0); else this.c.toast($t('Здесь появится ваше фото')); }
  }
  pose(i) { if (this.cam) this.cam.pose = i; const h = this.c.hero; if (i) h.emote(POSES[i], 1e6); else if (POSES.includes(h.act)) h.actT = Math.min(h.actT, .01); }
  /* Угол камеры, чтобы в рамке был ровно тот кадр, который снимется */
  get fov() { const m = this.cam, F = m.back ? { .5: 92, 1: 60, 3: 24 }[m.z] : { .6: 88, 1: 62 }[m.z]; return m.v ? F + (90 - F) * .22 : F * .86; }
  eye(cam, yaw, pitch) {
    const { me, P } = this.c, m = this.cam, up = this.c.lift(), H = this.c.scr()[1], f = this.fov, full = 2 * Math.atan(Math.tan(f * Math.PI / 360) * H / m.ph) * 180 / Math.PI, y0 = me.y + up, cp = Math.cos(pitch), sp = Math.sin(pitch), sx = Math.sin(yaw), sz = Math.cos(yaw), h = hill(me.x, me.z), br = .006, t = performance.now() / 1000;
    if (m.back) { const e = y0 + 1.22, d = .42; cam.position.set(me.x - sx * d, e + h + br * Math.sin(t * 1.4), me.z - sz * d); cam.lookAt(cam.position.x - sx * cp, cam.position.y - sp, cam.position.z - sz * cp); }
    else { const s = m.v ? .1 : .42, face = y0 + 1.22, d0 = m.v ? 2.5 : 2.05, D = Math.max(.75, Math.min(d0, P.ray(me.x, face, me.z, sx * cp, sp, sz * cp, d0 + .2) - .15)); /* герой чуть в стороне, чтобы было видно и друга, и город */ const ox = sz * s, oz = -sx * s; cam.position.set(me.x + sx * cp * D + ox, face + sp * D + h + br * Math.sin(t * 1.4), me.z + sz * cp * D + oz); cam.lookAt(me.x + ox, face + h + .02, me.z + oz); }
    if (Math.abs(cam.fov - full) > .05) { cam.fov = full; cam.updateProjectionMatrix(); }
  }
  async snap() {
    const m = this.cam; if (!m || this.wait) return; this.wait = 1; Sound.shutter(); hap('medium'); const f = $('#focam .foflash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); const w = m.v ? 1080 : 1920, h = m.v ? 1920 : 1080; let b = null;
    try { const c = this.c.photo(w, h, this.fov); for (const q of [.9, .8, .62]) { b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size < 88e4) break; } c.width = c.height = 1; if (!b) throw new Error($t('Не вышло снять. Попробуйте ещё раз.'));
      if (!INIT) { (this.L ||= []).unshift({ id: 0, url: URL.createObjectURL(b), w, h, ts: Date.now() }); this.last(); this.c.toast($t('Фото сохранено на этом экране')); return; }
      const r = await fetch('/api/photo', { method: 'POST', headers: { 'x-init-data': INIT, 'content-type': 'image/jpeg' }, body: b }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || $t('Сбой на сервере. Попробуйте ещё раз.')); (this.L ||= []).unshift({ ...j.photo, url: URL.createObjectURL(b), web: j.photo.url }); this.last(); hap('ok'); if (!this.told) { this.told = 1; this.c.toast($t('Фото сохранено. Оно лежит и в приложении, во вкладке «Игра»')); } else this.c.toast($t('Фото сохранено'));
    } catch (e) { Sound.no(); this.c.toast(e.message); } finally { this.wait = 0; }
  }
  /* ---------- просмотр ---------- */
  view(i) { const p = this.L?.[i], v = $('#fov'); if (!p) { v.hidden = true; return; } this.i = i; v.hidden = false; v.innerHTML = `<img src="${esc(p.url)}" alt=""><button class="foc" data-v="x" aria-label="${$t('Закрыть')}">${IC.x}</button>${i > 0 ? `<button class="foc" data-v="p" aria-label="${$t('Предыдущее')}">${S('<path d="M15 5l-7 7 7 7"/>', ST)}</button>` : ''}${i < this.L.length - 1 ? `<button class="foc" data-v="n" aria-label="${$t('Следующее')}">${S('<path d="M9 5l7 7-7 7"/>', ST)}</button>` : ''}<div class="fodo">${p.id ? `<button data-v="story">${IC.story}${$t('В сторис')}</button><button data-v="save">${IC.save}${$t('Скачать')}</button><button data-v="del">${IC.bin}${$t('Удалить')}</button>` : ''}</div>`; }
  async act(e) {
    const b = e.target.closest('[data-v]'); if (!b) return; const k = b.dataset.v, p = this.L[this.i]; Sound.ui(); if (k === 'x') { $('#fov').hidden = true; if (this.open) this.draw(); return; } if (k === 'p' || k === 'n') { this.view(this.i + (k === 'n' ? 1 : -1)); return; } const url = p.web || p.url;
    if (k === 'save') { if (can('8.0') && WA.downloadFile) WA.downloadFile({ url: url + '?dl=1', file_name: 'seriychik-foto.jpg' }); else if (WA?.openLink) WA.openLink(url + '?dl=1'); else window.open(url + '?dl=1'); }
    if (k === 'story') { if (!can('7.8') || !WA.shareToStory) { this.c.toast($t('Обновите Telegram, чтобы выкладывать сторис. Пока нажмите «Скачать».')); return; } const pr = !!WA.initDataUnsafe?.user?.is_premium, app = 'https://t.me/SeriychikApp'; WA.shareToStory(url, { text: $t('Гуляю по городу Серийчика 🔥') + (pr ? '' : ' ' + app), ...(pr && { widget_link: { url: app, name: $t('Открыть Seriychik') } }) }); }
    if (k === 'del') { if (!b.dataset.sure) { b.dataset.sure = 1; b.lastChild.textContent = $t('Точно?'); return; } try { await api('photos/del', { id: p.id }); this.L.splice(this.i, 1); this.last(); if (this.L.length) this.view(Math.min(this.i, this.L.length - 1)); else { $('#fov').hidden = true; if (this.open) this.draw(); } } catch (e) { this.c.toast(e.message); } }
  }
  /* ---------- звонки ---------- */
  ring(id) { const T = this.town, p = T.P.get(id); if (!p || !T.on) { this.c.toast($t('Этот игрок уже ушёл')); return; } if (this.call) return; if (T.mute > T.time) { this.c.toast($t('Администратор закрыл вам чат и микрофон')); return; } T.vox.agree(() => { if (this.town.on) { Sound.start(); T.say(['P', 'ring', id]); /* микрофон включаем по нажатию: iPhone иначе не разрешит */ this.micOn(); } }); }
  micOn() { const V = this.town.vox; if (V.st === 'off') { this.mine = 1; V.start(1); } else if (V.st === 'on') { this.mine = this.mine || 0; V.hush(false); } }
  micOff() { const V = this.town.vox; V.hush(false); if (this.mine) V.stop(); this.mine = 0; }
  dial(k) {
    const T = this.town; Sound.ui(); if (k === 'yes') { T.vox.agree(() => { if (!this.call) return; T.say(['P', 'yes']); this.micOn(); }); } if (k === 'no') T.say(['P', 'no']); if (k === 'end') T.say(['P', 'end']); if (k === 'loud') T.say(['P', 'loud', this.call.loud ? 0 : 1]); if (k === 'mic') { if (T.vox.st === 'off') { this.mine = 1; T.vox.start(1); } else T.vox.hush(!T.vox.mum); this.card(); }
  }
  /* Сервер сообщил, что со звонком */
  got(m) {
    const T = this.town, was = this.call; clearInterval(this.rt); const p = T.P.get(m.w);
    if (!m.st) { this.call = T.call = null; $('#focall').hidden = true; if (was || m.why === 'busy' || m.why === 'gone' || m.why === 'later') { Sound.hang(); this.micOff(); } const n = was && T.P.get(was.w)?.n || was?.n || ''; const s = { no: was?.st === 'out' ? $t`${n}: сейчас не может говорить` : '', busy: $t('Занято: он уже разговаривает'), miss: was?.st === 'in' ? $t`Пропущенный звонок: ${n}` : was?.st === 'out' ? $t('Не отвечает') : '', gone: $t('Связь прервалась: друг вышел из города'), later: $t('Подождите немного и позвоните снова'), end: was?.st === 'on' ? $t('Разговор закончен') : '' }[m.why]; if (s) this.c.toast(s); this.c.retag(); return; }
    /* от тех, кого человек скрыл, звонки не проходят */ if (m.st === 'in' && p && T.hide.has(p.id)) { T.say(['P', 'no']); return; }
    this.call = T.call = { ...m, n: p?.n || '', at: m.at }; if (m.st === 'in') { Sound.start(); const r = () => { Sound.ring(); hap('heavy'); }; r(); this.rt = setInterval(r, 2200); } if (m.st === 'out') { Sound.beep(); this.rt = setInterval(() => Sound.beep(), 3000); } if (m.st === 'on' && was?.st !== 'on') { Sound.ding(); hap('ok'); this.micOn(); this.toggle(false); } this.card(); this.c.retag();
  }
  loud(on) { this.c.toast(on ? $t('Собеседник включил громкую связь: вас слышат все, кто рядом с ним') : $t('Собеседник выключил громкую связь')); }
  card() {
    const c = this.call, e = $('#focall'); if (!c) { e.hidden = true; return; } const V = this.town.vox, mum = V.st === 'off' || V.mum, B = (k, i, n, x = '') => `<button data-k="${k}" class="${x}" aria-label="${n}"><i>${IC[i]}</i></button>`; e.hidden = false; e.dataset.st = c.st;
    e.innerHTML = `<i class="foav">${esc([...c.n.replace('@', '')][0]?.toUpperCase() || '?')}</i><div><b>${esc(c.n)}</b><span>${c.st === 'in' ? $t('Звонит вам') : c.st === 'out' ? $t('Вызываем…') : this.clock()}</span></div>${c.st === 'in' ? B('no', 'end', $t('Отклонить'), 'red') + B('yes', 'tel', $t('Ответить'), 'grn') : c.st === 'out' ? B('end', 'end', $t('Отменить'), 'red') : B('mic', 'mic', mum ? $t('Включить микрофон') : $t('Выключить микрофон'), mum ? 'mum' : 'on') + B('loud', 'loud', $t('Громкая связь'), c.loud ? 'on' : '') + B('end', 'end', $t('Завершить'), 'red')}`;
  }
  clock() { const s = Math.max(0, Math.floor((this.town.time - this.call.at) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` + (this.call.loud ? $t(' · громкая') : ''); }
  tick(dt) {
    if ((this.T = (this.T || 0) - dt) > 0) return; this.T = .5; if (this.call?.st === 'on') { const s = $('#focall span'), t = this.clock(); if (s && s.textContent !== t) s.textContent = t; const V = this.town.vox, mum = V.st === 'off' || V.mum ? 1 : 0; if (mum !== this.mu) { this.mu = mum; this.card(); } } if (this.open) { const h = this.hour(); for (const e of document.querySelectorAll('.fotime')) if (e.textContent !== h) e.textContent = h; if (this.app === 'calls' && (this.n = (this.n || 0) + 1) % 4 === 0) this.draw(); }
    if (this.cam && this.c.busy()) this.close(); if (this.cam) { const [W, H] = this.c.scr(), k = W + ':' + H; if (k !== this.sz) { this.sz = k; this.lay(); } }
  }
  /* Связь с городом пропала */
  bye() { if (this.call) this.got({ st: 0, why: 'gone' }); this.was = ''; }
}
void THREE; void clamp;
