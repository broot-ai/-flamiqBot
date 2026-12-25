/* Анимированные подарки Telegram. Играют, когда видны, и ещё раз по касанию */
let lib; const files = new Map(), live = new WeakMap(), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const player = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/lottie.js'; s.onload = () => ok(window.lottie); s.onerror = () => { lib = null; no(new Error('player')); }; document.head.append(s); });
const file = id => { if (!files.has(id)) files.set(id, fetch('/g/' + id).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(e => { files.delete(id); throw e; })); return files.get(id); };
async function mount(el, loop) {
  const { id, kind, e } = el.dataset; if (live.has(el)) return live.get(el);
  const p = (async () => {
    if (kind === 'webm') { const v = document.createElement('video'); v.muted = v.playsInline = true; v.loop = loop; v.src = '/g/' + id; el.replaceChildren(v); return { play: () => { v.currentTime = 0; v.play().catch(() => {}); }, stop: () => v.pause() }; }
    if (kind === 'webp') { const m = new Image(); m.src = '/g/' + id; m.alt = ''; el.replaceChildren(m); return { play() {}, stop() {} }; }
    const [L, t] = await Promise.all([player(), file(id)]); if (!el.isConnected) return null; el.replaceChildren();
    const a = L.loadAnimation({ container: el, renderer: 'svg', loop, autoplay: false, animationData: JSON.parse(t), rendererSettings: { progressiveLoad: true } }); a.goToAndStop(0, true);
    return { play: () => { if (!calm) a.goToAndPlay(0, true); }, stop: () => a.pause(), kill: () => a.destroy() };
  })().catch(() => { live.delete(el); el.textContent = e; return null; });
  live.set(el, p); return p;
}
const eye = new IntersectionObserver(l => l.forEach(async x => { const a = x.isIntersecting ? await mount(x.target, false) : await live.get(x.target); if (x.isIntersecting) a?.play(); else a?.stop(); }), { threshold: .4 });
let shown = [];
export function showGifts(box) { stopGifts(); shown = [...box.querySelectorAll('.gan')]; shown.forEach(e => eye.observe(e)); }
export function stopGifts() { shown.forEach(async e => { eye.unobserve(e); (await live.get(e))?.kill?.(); }); shown = []; }
export const loopGift = async el => (await mount(el, true))?.play();
/* Неподвижная картинка подарка: рисуем анимацию один раз и дальше показываем как обычное изображение */
const stills = new Map();
export const still = (id, kind) => { if (!stills.has(id)) stills.set(id, (async () => {
  if (kind === 'webp') return '/g/' + id; if (kind === 'webm') return null;
  const [L, t] = await Promise.all([player(), file(id)]), box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-999px;top:0;width:256px;height:256px'; document.body.append(box);
  try { const a = L.loadAnimation({ container: box, renderer: 'svg', loop: false, autoplay: false, animationData: JSON.parse(t) }); a.goToAndStop(Math.floor(a.totalFrames * .72), true); const v = box.querySelector('svg'); v.setAttribute('width', 256); v.setAttribute('height', 256); v.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(v)], { type: 'image/svg+xml' })), m = new Image(); m.src = u; await m.decode();
    /* В растр: десятки одинаковых игрушек не должны каждый раз рисовать вектор */
    const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(m, 0, 0, 256, 256); a.destroy(); URL.revokeObjectURL(u); const b = await new Promise(r => c.toBlob(r, 'image/png')); return b ? URL.createObjectURL(b) : null; } finally { box.remove(); }
})().catch(() => { stills.delete(id); return null; })); return stills.get(id); };
