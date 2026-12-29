/* Награду можно взять пальцем: она вырастает и крутится, отпустили — возвращается на место.
   Движение вверх-вниз остаётся прокруткой, берём после движения вбок или короткого удержания. */
import { awardScene, badgeScene, hornScene } from './fire.js';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let L = null; /* то, что сейчас в руке */
export const letGo = () => { L?.end(); };
export const warmUp = any => { awardScene(false); if (any) awardScene(true); };

function lift(cell, e, hap) {
  letGo(); hap('medium');
  const mark = cell.dataset.mark, n = +cell.dataset.n || 0, free = cell.dataset.free === '1', img = cell.querySelector('img'), r = img.getBoundingClientRect(), size = Math.min(innerWidth * .92, innerHeight * .5, 400);
  const x0 = r.left + r.width / 2 + scrollX, y0 = r.top + r.height / 2 + scrollY, half = size / 2 + 6;
  const x1 = Math.max(half, Math.min(document.documentElement.clientWidth - half, x0)), y1 = Math.max(scrollY + half + 40, Math.min(scrollY + innerHeight - half - 70, y0));
  const box = document.createElement('div'), shade = document.createElement('div'), sc = mark ? mark === 'horns' ? hornScene() : badgeScene(mark === 'y27' ? 2027 : 2026) : awardScene(free), pic = img.cloneNode();
  shade.className = 'dusk'; box.className = 'lift'; box.style.width = box.style.height = size + 'px'; box.append(pic, sc.el); document.body.append(shade, box); img.style.visibility = 'hidden';
  sc.dye(n); sc.set(mark || free ? 1 : .55); sc.down(e);
  const s0 = r.width / size; let p = 0, v = 0, want = 1, last = performance.now(), live = true, shown = 0, off = 0;
  const me = {
    move: e => sc.drag(e),
    drop: e => { sc.drop(e); want = 0; off = performance.now(); hap('light'); },
    end: () => { live = false; box.remove(); shade.remove(); img.style.visibility = ''; if (L === me) L = null; }
  };
  const step = now => {
    if (!live) return; if (!cell.isConnected) return me.end();
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (calm) p = want; else for (let i = 0, k = Math.ceil(dt / .008); i < k; i++) { v += ((want - p) * 260 - v * 21) * dt / k; p += v * dt / k; }
    if (sc.ready() && ++shown === 4) pic.style.visibility = 'hidden'; /* живая сцена уже нарисована */
    const s = s0 + (1 - s0) * p, k = Math.min(1, Math.max(0, p));
    box.style.transform = `translate(${x0 + (x1 - x0) * k - size / 2}px,${y0 + (y1 - y0) * k - size / 2}px) scale(${s})`; shade.style.opacity = k;
    if (!want && Math.abs(p) < .004 && Math.abs(v) < .02 && (sc.rest() || now - off > 3500)) return me.end();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step); return L = me;
}
export function grabbable(cell, hap, tap) {
  let id = null, on = null, t, x, y, scrolled = false, last;
  const start = () => { clearTimeout(t); if (!on && id !== null) { on = lift(cell, last, hap); try { cell.setPointerCapture(id); } catch {} } };
  cell.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; last = e; x = e.clientX; y = e.clientY; scrolled = false; on = null; clearTimeout(t); t = setTimeout(start, 160); });
  cell.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; last = e; if (on) return on.move(e);
    const dx = Math.abs(e.clientX - x), dy = Math.abs(e.clientY - y);
    if (e.pointerType === 'mouse' ? dx + dy > 4 : dx > 6 && dx > dy) start(); else if (dy > 9) { scrolled = true; clearTimeout(t); }
  });
  const end = e => { if (e.pointerId !== id) return; id = null; clearTimeout(t); if (on) { on.drop(e); on = null; } else if (e.type === 'pointerup' && !scrolled) tap(cell); };
  for (const k of ['pointerup', 'pointercancel']) cell.addEventListener(k, end);
  /* Пока награда в руке, страница не едет */
  cell.addEventListener('touchmove', e => { const p = e.touches[0]; if ((on || Math.abs(p.clientX - x) > Math.abs(p.clientY - y)) && e.cancelable) e.preventDefault(); }, { passive: false });
  cell.addEventListener('contextmenu', e => e.preventDefault());
  cell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(cell); } });
}
