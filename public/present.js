import { L as $t } from './lang.js';
/* Подарок по ссылке: коробка, из которой выпрыгивает игрушка. Коробка и игрушка живут в одной сцене */
import * as THREE from './city/js/three.js';
import { rbox } from './city/js/toys.js';
import { ToyStage } from './toystage.js';
import { TOY } from './toylist.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ease = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Box extends ToyStage {
  constructor(size) {
    super({ size, fur: 11 }); this.t = 0; this.mode = 'wait'; this.cam.position.set(0, 1.35, 4.1); this.cam.lookAt(0, .5, 0);
    const g = this.box = new THREE.Group(), lid = this.lid = new THREE.Group(), coat = new THREE.MeshStandardMaterial({ color: '#e5481d', roughness: .55 }), tape = new THREE.MeshStandardMaterial({ color: '#ffd9a0', roughness: .32 }), dark = new THREE.MeshStandardMaterial({ color: '#2a0d06', roughness: 1 });
    const put = (to, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
    put(g, rbox(.74, .56, .74, .045), coat, 0, .28); put(g, rbox(.15, .566, .752, .02), tape, 0, .28); put(g, rbox(.752, .566, .15, .02), tape, 0, .28); this.hole = put(g, new THREE.BoxGeometry(.60, .004, .60), dark, 0, .563); this.hole.visible = false;
    put(lid, rbox(.82, .16, .82, .045), coat); put(lid, rbox(.16, .168, .832, .02), tape); put(lid, rbox(.832, .168, .16, .02), tape);
    for (const s of [-1, 1]) { const l = put(lid, new THREE.TorusGeometry(.105, .034, 12, 28), tape, s * .115, .165, 0); l.scale.set(1.12, .82, 1.5); l.rotation.z = s * .42; const e = put(lid, rbox(.07, .012, .24, .006), tape, s * .09, .092, .13); e.rotation.y = s * .5; }
    const k = put(lid, new THREE.SphereGeometry(.052, 18, 14), tape, 0, .125, 0); k.scale.set(1.1, .9, 1.2); lid.position.y = .61; g.add(lid); this.scene.add(g); this.home = -.5; this.yaw = -.5;
    this.cam.fov = 29.6; this.cam.updateProjectionMatrix();
  }
  /* Свет за коробкой: им управляет стиль страницы */
  light(v) { this.li = v; this.el.parentElement?.style.setProperty('--li', v.toFixed(3)); }
  /* Коробка уже пустая: крышка лежит рядом */
  empty() { this.mode = 'empty'; this.hole.visible = true; this.lid.position.set(.12, .40, .63); this.lid.rotation.set(1.2, 0, 0); this.home = this.yaw = -.75; this.box.position.set(.12, .05, -.1); this.box.scale.setScalar(.76); this.draw(0); return this; }
  open(k, done) { this.show(k); this.toy.root.scale.setScalar(.001); this.mode = 'open'; this.t = calm ? 9 : 0; this.done = done; }
  /* Сразу игрушка, без коробки */
  ready(k) { this.show(k); this.mode = 'toy'; this.box.visible = false; this.light(.55); this.home = -.25; this.draw(0); return this; }
  draw(dt) {
    if (this.dead || !this.box) return; this.t += dt; const t = this.t, b = this.box;
    if (!this.held() && dt) { this.yaw += this.vy * dt; this.vy *= Math.exp(-dt * 3); const h = this.home + Math.round((this.yaw - this.home) / 6.2832) * 6.2832; if (Math.abs(this.vy) < .3) this.yaw += (h - this.yaw) * (1 - Math.exp(-dt * 1.6)); } b.rotation.y = this.yaw;
    if (this.mode === 'wait') { const q = calm ? 9 : t % 2.6, s = q < .7 ? Math.sin(q * 42) * Math.sin(q / .7 * 3.1416) : 0; b.rotation.z = s * .035; this.lid.position.y = .61 + Math.abs(s) * .03; this.lid.rotation.z = -s * .05; b.position.y = 0; b.scale.set(1, 1, 1); this.light(.5 + .12 * Math.sin(t * 2)); }
    if (this.mode === 'open') {
      const sq = ease(0, .28, t) - ease(.28, .42, t), up = ease(.38, .95, t), out = ease(.62, 1.05, t), j = ease(.42, .95, t); this.hole.visible = t > .36; b.rotation.z = 0; b.scale.set((1 + sq * .1) * (1 - out) + .001, (1 - sq * .2) * (1 - out) + .001, (1 + sq * .1) * (1 - out) + .001);
      this.lid.position.set(up * .55, .61 + up * 1.15 - up * up * .1, 0); this.lid.rotation.set(up * 2.2, up * 1.4, -up * 2.6); this.light(.5 + .5 * ease(.3, .55, t));
      const r = this.toy.root, over = 1 + .16 * Math.sin(j * 3.1416) * (t < .95 ? 1 : 0); r.scale.setScalar(Math.max(.001, j * over)); r.position.y = Math.sin(ease(.42, 1.15, t) * 3.1416) * .34; if (t > .44 && !this.pop) { this.pop = 1; this.onPop?.(); this.home = -.25; this.vy = 7; }
      if (t > 1.15) { this.mode = 'toy'; b.visible = false; r.position.y = 0; r.scale.setScalar(1); this.toy.bounce(3); this.done?.(); }
    }
    if (this.mode === 'toy' && this.li > .55) this.light(Math.max(.55, this.li - dt * .5)); if (this.toy) { this.toy.root.rotation.y = this.yaw; this.toy.update(calm ? 0 : dt, -this.vy * .02); } this.sh.scale.setScalar(this.mode === 'open' ? 1 : this.mode === 'toy' ? 1 : 1.12); this.R.render(this.scene, this.cam);
  }
}
/* Искры: ленивые, пока коробка ждёт, и залп, когда она открылась */
function sparks(c) {
  const x = c.getContext('2d'), D = Math.min(2, devicePixelRatio), P = [], C = ['#ff7a2f', '#ffd23d', '#ffb072', '#fff1d6', '#ff4d2e']; let W, H, last = 0; const fit = () => { W = c.width = c.clientWidth * D; H = c.height = c.clientHeight * D; }; fit();
  const f = t => { if (!c.isConnected) return; requestAnimationFrame(f); if (document.hidden || t - last < 24) return; const dt = Math.min(.05, (t - last) / 1000); last = t; if (c.clientWidth * D !== W) fit(); x.clearRect(0, 0, W, H);
    if (!calm && P.length < 26 && Math.random() < .28) P.push({ x: Math.random() * W, y: H * (.55 + Math.random() * .5), a: 0, b: -(22 + Math.random() * 34) * D, r: (1 + Math.random() * 1.8) * D, l: 0, m: 3 + Math.random() * 3, c: C[P.length % 4], s: Math.random() * 6 });
    for (let i = P.length; i--;) { const p = P[i]; p.l += dt; if (p.l > p.m) { P.splice(i, 1); continue; } if (p.g) { p.b += p.g * dt; p.a *= Math.exp(-dt * 1.3); p.b *= Math.exp(-dt * .8); } p.x += (p.a + (p.g ? 0 : Math.sin(p.l * 1.6 + p.s) * 9 * D)) * dt; p.y += p.b * dt; const k = Math.min(1, p.l * 3) * Math.min(1, (p.m - p.l) * 1.4); x.globalAlpha = k * .9; x.fillStyle = p.c; if (p.q) { x.save(); x.translate(p.x, p.y); x.rotate(p.s + p.l * p.q); x.fillRect(-p.r * 1.6, -p.r * .8 * Math.cos(p.l * 7 + p.s), p.r * 3.2, p.r * 1.6 * Math.cos(p.l * 7 + p.s)); x.restore(); } else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); } } x.globalAlpha = 1; };
  requestAnimationFrame(f); return (cx, cy) => { if (calm) return; for (let i = 0; i < 90; i++) { const a = -1.5708 + (Math.random() - .5) * 2.5, v = (190 + Math.random() * 480) * D; P.push({ x: cx * D, y: cy * D, a: Math.cos(a) * v, b: Math.sin(a) * v, g: 430 * D, r: (1.6 + Math.random() * 2.4) * D, l: 0, m: 1.6 + Math.random() * 1.7, c: C[i % 5], s: Math.random() * 6, q: i % 3 ? 4 + Math.random() * 6 : 0 }); } };
}
export async function presentPage({ root, code, call, esc, isOpen, hap, run, toast, state, go, home, share }) {
  root.innerHTML = '<div class="sk"></div>'; let d; try { d = await call('toygift?c=' + encodeURIComponent(code)); } catch (e) { if (isOpen() && !e.gate) root.innerHTML = $t`<div class="empty"><h1>Подарок не открылся</h1><p class="dim">${esc(e.message)}</p><button class="btn" data-pg="again">Попробовать ещё раз</button></div>`; root.querySelector('[data-pg]')?.addEventListener('click', () => go('gf:' + code, true)); return; } if (!isOpen()) return;
  root.innerHTML = '<canvas class="pgs" aria-hidden="true"></canvas><div class="pgb"></div><div class="pgt"></div>'; const box = root.querySelector('.pgb'), txt = root.querySelector('.pgt'), boom = sparks(root.querySelector('.pgs')); let st = null;
  const wish = w => w ? `<blockquote>${esc(w)}</blockquote>` : '', on = (k, f) => txt.querySelector(`[data-pg=${k}]`)?.addEventListener('click', e => { hap(); f(e.currentTarget); });
  const say = (h, p, b, w) => { txt.innerHTML = `<h1>${h}</h1>${wish(w)}${p ? `<p>${p}</p>` : ''}${b}`; txt.classList.remove('in'); void txt.offsetWidth; txt.classList.add('in'); on('home', home); on('shop', () => go('tshop')); };
  const has = (k, w) => { say(esc(TOY[k].n), `${esc(TOY[k].t)} ${$t('Игрушка ваша и ждёт на полке. Выберите друга, рядом с чьим огоньком она сядет: увидите её только вы двое.')}`, $t`<button class="btn" data-pg="shop">Выбрать друга</button><button class="btn alt" data-pg="home">Позже</button>`, w); };
  const still = k => { box.innerHTML = k ? `<img src="/toy/${k}.webp" alt="">` : '<img src="/toy/gift.webp" alt="">'; };
  try { st = new Box(Math.min(1200, Math.round(box.clientWidth * 1.5 * Math.min(2.5, devicePixelRatio)))); box.append(st.el); st.onLost = () => { const k = st?.toy?.k; st = null; still(k); }; } catch { still(d.k); }
  if (d.state === 'mine') { st?.ready(d.k); st?.run(); return has(d.k, d.wish); }
  if (d.state === 'have') { st?.ready(d.k); st?.run(); say($t('Такая игрушка у вас уже есть'), $t('Подарок цел. Отправьте ссылку другу, и он заберёт игрушку себе.'), $t`<button class="btn" data-pg="send">Отправить другу</button><button class="btn alt" data-pg="home">На главную</button>`); return on('send', () => share(code)); }
  const gone = s => { st?.empty(); st?.run(); say(s === 'taken' ? $t('Подарок уже забрали') : $t('Ссылка не действует'), s === 'taken' ? $t('Одна ссылка — один подарок, и кто-то успел раньше. Игрушку можно выбрать в магазине.') : $t('Проверьте ссылку или попросите новую у того, кто её прислал.'), $t`<button class="btn" data-pg="shop">Посмотреть игрушки</button><button class="btn alt" data-pg="home">На главную</button>`); };
  if (d.state !== 'new') return gone(d.state);
  st?.draw(0); st?.run(); say($t('Вам подарок'), $t('Внутри игрушка для Серийчика. Какая — узнаете, когда откроете.'), $t`<button class="btn" data-pg="open">Открыть подарок</button>`, d.wish);
  let going = false; const open = b => { if (going || !txt.querySelector('[data-pg=open]')) return; going = true; run(b, async () => { let r; try { r = await call('toytake', { c: code }); } finally { going = false; } if (r.toys) state(r.toys); if (!isOpen()) return; if (r.state === 'taken' || r.state === 'none') return gone(r.state); if (r.state === 'have') return go('gf:' + code, true);
    txt.classList.remove('in'); txt.innerHTML = ''; const q = box.getBoundingClientRect(), z = root.querySelector('.pgs').getBoundingClientRect(), pop = () => { hap('ok'); boom(q.left - z.left + q.width / 2, q.top - z.top + q.height * .5); }, end = () => { if (isOpen()) has(r.k, d.wish); }; if (st) { st.onPop = pop; st.open(r.k, end); hap('medium'); } else { still(r.k); pop(); end(); } }); };
  on('open', open); if (st) st.onTap = () => open(txt.querySelector('[data-pg=open]'));
}
