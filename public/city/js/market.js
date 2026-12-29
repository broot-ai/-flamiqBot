import { L as $t } from '../../lang.js';
/* Кофейня, ресторан, цветы, попкорн: меню, оплата звёздами, то, что в руках, подарок другому игроку и кинозал */
import * as THREE from './three.js';
import { GOODS, GOOD, isGood, isFlower, BOOST } from '../../goods.js';
import { Toy } from './toys.js'; import { pay } from './pay.js';
const STAR = '<svg class="st" viewBox="0 0 24 24"><path fill="#ffc62e" d="M12 2.300l2.900 6.200 6.800.8-5 4.700 1.300 6.700L12 17.400l-6 3.300 1.300-6.700-5-4.700 6.800-.8z"/></svg>', TITLE = { cafe: $t('Кафе «Уголёк»'), food: $t('Ресторан'), flower: $t('Цветы'), film: $t('Попкорн') }, FILM = 53.7;
export class Market {
  /* c: UI, WA, api, W, scene, town, me, hero, bits, Sound, pause(v), hold(), show(), boost(сек), salute(), clock(), inside */
  constructor(c) {
    this.c = c; this.own = {}; this.list = []; this.got = []; this.hand = null; this.until = 0; this.T = [];
    /* витрина: настоящие модели на прилавке, видны вблизи */
    for (const s of c.W.shows || []) GOODS.filter(g => g[1] === s.shop).forEach(([k], i, L) => { const n = i - (L.length - 1) / 2, t = { k, x: s.x + s.dx * n, y: s.y, z: s.z + s.dz * n, ry: s.ry, s: s.shop === 'flower' ? .62 : .52 }; this.T.push(t); });
    if (c.W.film) { const f = c.W.film, m = this.screen = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.h), new THREE.MeshBasicMaterial({ color: '#0d0b10', toneMapped: false })); m.position.set(f.x, f.y, f.z); c.scene.add(m); }
  }
  set(s) { if (!s) return; this.own = s.own || {}; this.list = s.list || []; this.got = s.got || []; }
  price(k) { return this.list.find(x => x.k === k)?.stars; }
  tick(dt) {
    const { me } = this.c; for (const t of this.T) { const near = Math.hypot(t.x - me.x, t.z - me.z) < 13 && Math.abs(t.y - me.y) < 4; if (near && !t.m) { t.m = new Toy(t.k, 0, .7); t.m.root.position.set(t.x, t.y, t.z); t.m.root.rotation.y = t.ry; t.m.root.scale.setScalar(t.s); this.c.scene.add(t.m.root); } else if (!near && t.m) { this.c.scene.remove(t.m.root); t.m.dispose(); t.m = null; } }
    if (this.hand && !isFlower(this.hand) && (this.until -= dt) < 0) this.put(null);
    this.film();
  }
  /* Кино идёт по общим часам города: все в зале видят один и тот же кадр */
  film() {
    const f = this.c.W.film; if (!f) return; const { me } = this.c, near = Math.hypot(f.x - me.x, f.z - me.z) < 24; if (!near) { if (this.v && !this.v.paused) this.v.pause(); return; }
    if (!this.v) { const v = this.v = document.createElement('video'); Object.assign(v, { src: '/film/iskra.mp4', muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.onplaying = () => { if (this.tx) return; const t = this.tx = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; const m = this.screen.material; m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; }; }
    const v = this.v; if (v.paused && !(this.pt > performance.now())) { this.pt = performance.now() + 2000; v.play().catch(() => {}); } const w = this.c.clock() % FILM; if (v.readyState > 2 && Math.abs(v.currentTime - w) > 1.6 && Math.abs(v.currentTime - w) < FILM - 1.6 && !(this.st > performance.now())) { this.st = performance.now() + 4000; v.currentTime = w; }
  }
  /* Что в руках: еда на время, букет — пока не подарят */
  put(k) { this.hand = k; this.until = k && !isFlower(k) ? Math.max(40, BOOST[k] || 0) : 0; this.c.hold(); }
  async eat(k) {
    const { c } = this; if (!this.own[k]) return; if (c.town.on) { c.town.say(['o', k]); return; } try { const r = await c.api('gooduse', { k }); this.ate(k, r.own); } catch (e) { c.UI.toast(e.message); }
  }
  ate(k, own) { const { c } = this; this.own = own; this.put(k); c.hero.play('drink', 1.8); c.Sound.item(); c.boost(BOOST[k] || 30); c.UI.toast(`${GOOD[k].n}: ${k === 'cake' ? $t('смотрите на небо!') : k === 'popcorn' ? $t('приятного просмотра') : $t('бежим быстрее')}`); if (k === 'cake') c.salute(); }
  take(k) { if (this.c.town.on) this.c.town.say(['o', k]); this.put(k); }
  /* Меню лавки. to — игрок, которому выбирают цветы */
  open(shop, to = null) {
    const { c } = this, L = GOODS.filter(g => g[1] === shop); c.pause(true); c.Sound.ui(); let busy = '';
    const p = c.UI.panel(`<h2>${to ? $t('Цветы для ') + to.n.replace(/[<&]/g, '') : TITLE[shop]}</h2><p class="lead"></p><div class="tyg gds"></div><p class="er" role="alert"></p>`, 'shp', () => c.pause(false)), er = p.querySelector('.er'), G = p.querySelector('.gds');
    const draw = () => { p.querySelector('.lead').textContent = shop === 'flower' ? (to ? $t('Нажмите на букет, чтобы подарить его. Если букета нет, его можно купить.') : $t('Купите букет, подойдите к другому игроку и нажмите «Подарить».')) + (this.got.length ? $t` Вам дарили: ${this.got.length}.` : '') : $t('Оплата звёздами Telegram. Игра не закроется.'); G.innerHTML = L.map(([k, , n, , t]) => { const o = this.own[k] || 0, s = this.price(k); return s || o ? `<button data-k="${k}"${busy ? ' disabled' : ''}><img src="/good/${k}.webp" alt=""><b>${n}</b><small>${t}</small><span>${busy === k ? $t('Ждём оплату') : o && (to || shop !== 'flower') ? `${to ? $t('Подарить') : $t('Взять')}${o > 1 ? ' · ' + o : ''}` : `${STAR}${s}${o ? $t` · есть ${o}` : ''}`}</span></button>` : ''; }).join(''); }; draw();
    G.onclick = async e => {
      const k = e.target.closest('button')?.dataset.k; if (!k || busy) return; er.textContent = ''; c.Sound.ui();
      if (this.own[k] && to) { c.UI.close(); this.give(to, k); return; } if (this.own[k] && shop !== 'flower') { c.UI.close(); this.eat(k); return; }
      busy = k; draw(); try { const ok = await this.buy(k); busy = ''; if (ok) { if (to) { c.UI.close(); this.give(to, k); return; } if (shop === 'flower') { this.take(k); c.UI.toast($t('Букет у вас в руках')); if (p.isConnected && !p.hidden) draw(); } else { if (!p.hidden) c.UI.close(); this.eat(k); } return; } } catch (x) { busy = ''; er.textContent = x.message; } if (p.isConnected && !p.hidden) draw();
    };
  }
  async buy(k) {
    const { api, WA } = this.c; if (!(WA?.isVersionAtLeast?.('6.1') && WA.openInvoice)) throw new Error($t('Обновите Telegram: в этой версии нельзя платить внутри игры.'));
    const [o, how] = await pay(WA, () => api('goodbuy', { k, stars: this.price(k) }), { img: `/good/${k}.webp`, n: GOOD[k].n, price: this.price(k) }); if (how === 'cancelled') return false; if (how === 'failed') throw new Error($t('Оплата не прошла. Звёзды не списаны.'));
    for (let i = 0; i < 14; i++) { await new Promise(r => setTimeout(r, 800)); const s = (await api('goodstatus?o=' + o.id).catch(() => ({}))).status; if (s === 'sent') { this.set(await api('goods')); return true; } } throw new Error($t('Оплата прошла. Покупка появится здесь через минуту.'));
  }
  give(p, k) { const { c } = this; if (!c.town.on || !c.town.P.has(p.id)) { c.UI.toast($t('Этот игрок уже ушёл')); return; } if (Math.hypot(p.x - c.me.x, p.z - c.me.z) > 7) { this.take(k); c.UI.toast($t`Букет в руках. Подойдите к ${p.n} и нажмите «Подарить»`); return; } c.town.say(['f', p.id, k]); }
  gave(m) {
    const { c } = this, a = m.a === c.town.id ? c.me : c.town.P.get(m.a), b = m.b === c.town.id ? c.me : c.town.P.get(m.b); if (!a || !b || !isGood(m.k)) return; for (let i = 0; i < 3; i++) setTimeout(() => c.bits.burst(b.x, b.y + 1.6, b.z, 40, ['#ff5a7a', '#ffd0dd', '#ffd84a', '#ffffff'], 4, { g: 3, s: .16, l: 1.6, a: 1.2 }), i * 260); c.Sound.item();
    if (m.b === c.town.id) { this.put(m.k); this.got.unshift({ k: m.k, n: a.n }); c.hero.play('joy', 2.4); c.UI.toast($t`${a.n} дарит вам: ${GOOD[m.k].n.toLowerCase()}!`); } else if (m.a === c.town.id) { if (this.hand === m.k && !this.own[m.k]) this.put(null); c.hero.play('joy', 1.6); c.UI.toast($t`Вы подарили ${b.n}: ${GOOD[m.k].n.toLowerCase()}`); }
    c.town.sys(`${m.a === c.town.id ? $t('Вы дарите') : a.n + $t(' дарит')} ${m.b === c.town.id ? $t('вам') : b.n}: ${GOOD[m.k].n.toLowerCase()} 💐`, 1);
  }
  inv(own) { this.own = own; if (this.hand && isFlower(this.hand) && !own[this.hand]) this.put(null); }
}
