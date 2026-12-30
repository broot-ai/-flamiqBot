/* Страница для авторов роликов. Суммы и решения приходят с сервера, здесь только показ */
const tg = window.Telegram?.WebApp, $ = s => document.querySelector(s), inside = !!tg?.initData, BOT = 'https://t.me/SeriychikApp?startapp=go_tiktok';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), num = n => Math.round(n).toLocaleString('ru-RU');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
try { tg.ready(); if (inside) { tg.expand(); tg.disableVerticalSwipes?.(); if (['ios', 'android'].includes(tg.platform) && tg.isVersionAtLeast('8.0')) tg.requestFullscreen(); tg.setHeaderColor('#ff6a1f'); tg.setBackgroundColor('#ffffff'); tg.setBottomBarColor?.('#ffffff'); tg.BackButton.show(); tg.BackButton.onClick(() => { location.href = '/?home' + location.hash; }); } } catch {}
const hap = k => { try { k ? tg.HapticFeedback.notificationOccurred(k) : tg.HapticFeedback.impactOccurred('light'); } catch {} };
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.className = 'on'; clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 3000); };

/* ---- лента в телефоне ---- */
const CLIPS = [
  [4, 'Пройди карту уровней', 'Новые миры и наряды за дни подряд'],
  [2, 'Поговори с Серийчиком', 'Он отвечает текстом, голосом и кружочками'],
  [3, 'Наряди ёлку друга', 'Повесь игрушку и напиши поздравление'],
  [1, 'Не дай огоньку погаснуть', 'Время 23:41, а вы ещё не написали другу'],
  [6, 'Придумай ему имя', 'Перекрась огонёк и посмотри, что скажет друг'],
  [5, 'Собери огоньки со всеми', 'Сравните, у кого серия длиннее']
];
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 21S2.500 15.400 2.500 8.900A5.200 5.200 0 0 1 7.700 3.600c1.800 0 3.300.900 4.300 2.300 1-1.400 2.500-2.300 4.300-2.300a5.200 5.200 0 0 1 5.200 5.300C21.500 15.400 12 21 12 21z"/></svg>', SHARE = '<svg viewBox="0 0 24 24"><path d="M13.500 4.200v4.300C6.500 9.300 3.300 13.700 2.300 19.500c2.700-3.700 6.200-5.300 11.200-5.300v4.500L22 11.400 13.500 4.200z"/></svg>';
const feed = $('#feed'), V = i => feed.children[i].querySelector('video'); let cur = -1, loud = false, seen = true, touch = 0;
feed.innerHTML = CLIPS.map(([k, t, d], i) => `<div class="clip" style="background-image:url(/tiktok/v/${k}.webp)"><video muted playsinline preload="none" poster="/tiktok/v/${k}.webp" data-src="/tiktok/v/${k}.mp4" aria-label="${t}"></video><div class="cap"><b>${t}</b>${d}</div><div class="act"><button class="like" aria-pressed="false" aria-label="Нравится">${HEART}</button><button class="share" aria-label="Поделиться страницей">${SHARE}</button></div><i class="run"></i></div>`).join('');
/* Safari иногда не берёт видео по частям: тогда скачиваем ролик целиком и включаем из памяти */
const whole = async (v, i) => { if (v.dataset.w) return; v.dataset.w = 1; try { const r = await fetch(v.dataset.src); if (!r.ok) return; v.src = URL.createObjectURL(await r.blob()); if (i === cur) play(); } catch {} };
const load = i => { const v = V(i); if (!v.src) { v.onerror = () => whole(v, i); v.src = v.dataset.src; v.preload = 'auto'; } return v; };
const play = () => { const v = load(cur); v.muted = !loud; if (seen && !document.hidden) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); };
function show(i) { if (i === cur) return; if (cur >= 0) V(cur).pause(); cur = i; V(i).currentTime = 0; play(); setTimeout(() => { if (cur === i) load((i + 1) % CLIPS.length); }, 1200); }
const slide = (i, soft = !calm) => feed.scrollTo({ top: i * feed.clientHeight, behavior: soft ? 'smooth' : 'instant' });
feed.addEventListener('scroll', () => { const i = Math.round(feed.scrollTop / feed.clientHeight); if (i !== cur && CLIPS[i]) show(i); }, { passive: true });
for (const e of ['touchstart', 'wheel', 'keydown']) feed.addEventListener(e, () => { touch = Date.now(); }, { passive: true });
/* Сама листает, пока человек не взялся пальцем: тогда ролик идёт до конца */
const next = () => { if (seen && !document.hidden) slide((cur + 1) % CLIPS.length, cur < CLIPS.length - 1 && !calm); };
CLIPS.forEach((_, i) => { const v = V(i), run = feed.children[i].querySelector('.run'); v.onended = () => { if (i === cur) { if (calm) v.play(); else next(); } }; v.ontimeupdate = () => { const max = touch || loud || calm ? v.duration : Math.min(7, v.duration); run.style.transform = `scaleX(${Math.min(1, v.currentTime / max) || 0})`; if (i === cur && v.currentTime >= max && !v.ended && !calm) next(); }; });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (cur < 0) return; if (seen) play(); else V(cur).pause(); }, { threshold: .15 }).observe($('#phone'));
document.addEventListener('visibilitychange', () => { if (cur >= 0) document.hidden ? V(cur).pause() : play(); });
$('#mute').onclick = () => { loud = !loud; hap(); $('#mute').textContent = loud ? 'Убрать звук' : 'Включить звук'; play(); };
feed.onclick = e => {
  const b = e.target.closest('button'); if (!b) { const v = V(cur); touch = Date.now(); return v.paused ? play() : v.pause(); } hap();
  if (b.className === 'like') return b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
  const u = 'https://t.me/share/url?url=' + encodeURIComponent(BOT) + '&text=' + encodeURIComponent('Снимай про Серийчика в TikTok и получай деньги за просмотры'); if (inside) tg.openTelegramLink(u); else open(u, '_blank', 'noopener');
};
show(0);
$('#ideas').innerHTML = CLIPS.map(([k, t, d], i) => `<button data-i="${i}"><img src="/tiktok/v/${k}.webp" alt="" loading="lazy" width="172" height="270">${t}<span>${d}</span></button>`).join('');
$('#ideas').onclick = e => { const b = e.target.closest('button'); if (!b) return; hap(); touch = Date.now(); slide(+b.dataset.i, false); $('#phone').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); };

/* ---- сколько выйдет ---- */
let R = { on: true, lo: 100, hi: 400, cap: 0 };
const range = $('#views'), views = () => { const n = 1e4 * 500 ** (range.value / 100), s = n < 1e5 ? 1e4 : n < 1e6 ? 5e4 : 1e5; return Math.max(1e4, Math.round(n / s) * s); };
function count() { const n = views(), k = Math.floor(n / 1e4), top = x => R.cap ? Math.min(R.cap, x) : x, a = top(k * R.lo), b = top(k * R.hi); $('#sum').textContent = a === b ? `${num(a)} ₽` : `${num(a)}–${num(b)} ₽`; $('#vn').textContent = num(n); range.style.setProperty('--v', range.value + '%'); range.setAttribute('aria-valuetext', num(n) + ' просмотров'); }
function rules() { document.querySelectorAll('.lo').forEach(e => { e.textContent = num(R.lo); }); document.querySelectorAll('.hi').forEach(e => { e.textContent = num(R.hi); }); $('#cap').textContent = R.cap ? ` За один ролик платим не больше ${num(R.cap)} ₽.` : ''; count(); }
range.oninput = count; rules();

/* ---- форма ---- */
async function call(url) {
  let r; try { r = await fetch('/api/clips' + (inside ? '' : '/rules'), { method: url === undefined ? 'GET' : 'POST', headers: { 'x-init-data': tg?.initData || '', 'content-type': 'application/json' }, body: url === undefined ? undefined : JSON.stringify({ url }) }); } catch { throw new Error('Нет связи. Проверьте интернет и попробуйте ещё раз.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Сбой на сервере. Попробуйте ещё раз.'), { gate: j.gate }); return j;
}
const ST = c => c.st === 'ok' ? `Засчитан, к выплате ${num(c.sum)} ₽` : c.st === 'paid' ? `Выплачено ${num(c.sum)} ₽` : c.st === 'no' ? 'Не засчитан' : 'Ждёт проверки';
function form(msg = '') {
  const box = $('#form'), old = $('#url')?.value || '', list = R.list?.length ? `<ul class="my">${R.list.map(c => `<li><b>${ST(c)}</b>${c.views ? `<span>Просмотров: ${num(c.views)}</span>` : ''}${c.why ? `<span>${esc(c.why)}</span>` : ''}<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.url.replace('https://www.', ''))}</a></li>`).join('')}</ul>` : '';
  box.innerHTML = (!R.on ? '<p>Сейчас новые ролики не принимаем. Загляните позже.</p>' : inside ? `<label for="url">Ссылка на ролик</label><input id="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://www.tiktok.com/…" maxlength="500"><button class="go" id="add">Отправить на проверку</button>${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ''}` : `<p>Ролик присылают через Telegram: так мы знаем, кому платить.</p><a class="go" href="${BOT}">Открыть в Telegram</a>`) + list;
  if ($('#url')) $('#url').value = old;
}
$('#form').onclick = async e => {
  if (e.target.id !== 'add') return; const b = e.target, v = $('#url').value.trim(); if (!v) { form('Вставьте ссылку на ролик из TikTok.'); return $('#url').focus(); }
  b.disabled = true; b.textContent = 'Отправляем…';
  try { R = await call(v); $('#url').value = ''; form(); hap('success'); toast('Ролик отправлен на проверку'); } catch (x) { form(x.message); hap('error'); }
};
form(); call().then(r => { R = r; rules(); form(); }).catch(e => { if (inside) form(e.message); });
$('#cta').onclick = () => { hap(); $('#send').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
/* Кнопка внизу не закрывает телефон и форму */
const near = { phone: true, send: false }, dock = new IntersectionObserver(l => { for (const e of l) near[e.target.id] = e.isIntersecting; $('#dock').classList.toggle('off', near.phone || near.send); }, { threshold: .12 });
dock.observe($('#phone')); dock.observe($('#send'));
