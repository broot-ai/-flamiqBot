/* Общий город: другие игроки, имена над головой, чат, стикеры, машины на двоих и игры города */
import { known } from './toys.js';
import * as THREE from './three.js';
import { Hero, FIRES } from './hero.js';
import { putOn, takeOff } from './wear.js';
import { hill } from './hill.js';
import { seen } from './warp.js';
import { geom } from './props.js';
import { Sound } from './sound.js';
import { EMO, FREE, QUICK, GAMES, RACES, MASKS, RING, SLOT, HIDDEN, cityHour } from './play.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const WA = window.Telegram?.WebApp, INIT = WA?.initData || '';
export const FLAME = '<svg class="fl" viewBox="60 0 392 512"><path fill="#ff7a1a" d="M245.800 510.500C150.300 499.800 81.600 429.400 74.800 347.100C70.700 297.800 80.300 266.700 120.300 199.400C134 176.400 142.800 154.800 145 138.500C146.300 128.900 148.200 128.600 155 137.400C182.600 172.800 195.800 213.600 189.600 244.700C187.600 255.100 185.400 261.200 178.500 276.300C171.800 290.900 168.900 299.600 167.300 309.900C157.700 371.900 226.900 411.500 269.700 368.500C284.700 353.400 289.200 341 289.200 314.600C289.200 285.600 284.900 271.700 261.200 224C213.300 101.300 233.200 43.400 288 7.100C302.300-2.400 301.600-3.400 301.700 25.800C301.800 69.400 308.200 86.600 350 156C373.500 191.600 378.700 191.600 380.100 177.900C382.300 147.800 388.800 128.300 391.500 143.500C420 217.300 440.400 294.800 440.400 342.900C412 447.200 351.300 500.700 245.800 510.500Z"/><path fill="#ffd23a" d="M256 470c-60 0-96-40-96-86 0-34 20-52 40-70 8 40 60 60 90 20 14-20 14-40 8-66 34 34 54 72 54 112 0 52-40 90-96 90z"/></svg>';
export const api = async (path, body) => { const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-init-data': INIT, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Сбой на сервере. Попробуйте ещё раз.'), j); return j; };
export const sticker = (k, c = '') => { const i = EMO.findIndex(e => e[0] === k); return `<i class="stk ${c}" style="background-position:${i % 4 * 33.3334}% ${(i >> 2) * 33.3334}%"></i>`; };
const hap = t => { try { t === 'ok' ? WA.HapticFeedback.notificationOccurred('success') : WA.HapticFeedback.impactOccurred(t || 'light'); } catch { } };

export class Town {
  /* c: всё, что нужно от игры */
  constructor(c) {
    this.c = c; this.on = false; this.P = new Map(); this.id = 0; this.pals = new Set(); this.hide = new Set(); this.msgs = []; this.unread = 0; this.tab = 'all'; this.round = null; this.emo = []; this.skew = 0; this.sendT = 0; this.last = ''; this.sparkQ = []; this.quests = []; this.wins = 0; this.tags = document.createElement('div'); this.tags.id = 'tags'; $('#g').insertBefore(this.tags, $('#mini')); this.v = new THREE.Vector3(); this.world(); this.ui();
  }
  get time() { return Date.now() + this.skew; } get hour() { return cityHour(this.time); }
  say(m) { if (this.on && this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  /* ---------- связь ---------- */
  async join(anon) { this.anon = anon; const r = await api('city/enter', { anon }); if (r.closed) throw new Error(r.closed); this.you = r.you; return this.open(r.ticket); }
  open(ticket) {
    return new Promise((ok, no) => {
      const ws = this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/city/ws', ['seriychik', ticket]); let up = false; const t = setTimeout(() => { if (!up) { ws.close(); no(new Error('Город не отвечает. Попробуйте ещё раз.')); } }, 12000);
      ws.onmessage = e => { this.heard = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (Array.isArray(m)) { this.moves(m); return; } if (m.t === 'hello') { up = true; clearTimeout(t); this.hello(m); ok(); return; } this.got(m); };
      ws.onclose = () => { clearTimeout(t); if (this.ws !== ws) return; if (!up) { no(new Error('Не вышло войти в общий город. Попробуйте ещё раз.')); return; } this.lost(); }; clearInterval(this.png); this.heard = Date.now(); this.png = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); /* телефон мог молча потерять связь: проверяем, слышно ли город */ if (this.on && Date.now() - this.heard > 34000) this.drop(ws); }, 15000);
    });
  }
  drop(ws) { if (this.ws !== ws) return; this.ws = null; try { ws.onclose = null; ws.close(); } catch { } this.lost(); }
  /* Вернулись в Telegram: сразу проверяем связь */
  wake() { const ws = this.ws; if (this.left || !ws) return; if (ws.readyState !== 1) { if (this.on) this.drop(ws); return; } const t = Date.now(); ws.send('ping'); setTimeout(() => { if (this.ws === ws && this.on && this.heard < t) this.drop(ws); }, 4500); }
  async lost() { this.on = false; this.clear(); this.c.online(false); if (this.left) return; this.c.toast('Связь пропала. Подключаемся'); for (let i = 0; ; i++) { const w = [600, 1500, 3000, 6000, 10000][i] || 20000; await new Promise(r => setTimeout(r, w)); if (this.on || this.left) return; try { await this.join(this.anon); this.c.toast('Вы снова в общем городе'); return; } catch (e) { if (e.shut) { location.reload(); return; } this.why = e.message; if (i === 4) this.c.toast('Пока вы одни: ' + e.message); } } }
  leave() { this.left = true; this.ws?.close(); }
  clear() { for (const p of this.P.values()) this.gone(p); this.P.clear(); this.setRound(null); for (const k of this.c.parked) k.net = null; $('#g').classList.remove('net'); }
  hello(m) {
    this.on = true; this.left = false; this.id = m.id; this.skew = m.time - Date.now(); this.pals = new Set(m.pals); this.emo = m.emo; this.adm = m.adm; this.mute = m.mute; this.wins = m.wins; this.quests = m.quests; this.last = ''; for (const p of m.players) this.add(p); for (const i in m.cars) this.car(+i, m.cars[i]); this.msgs = m.chat.map(x => ({ ...x, old: 1 })); $('#g').classList.add('net'); this.c.sync(m); this.c.online(true); this.setRound(m.round); this.line(); this.count(); this.selfTag();
    this.nearSpawn = 1; const L = [...this.P.values()], pal = L.find(p => this.pals.has(p.id)); if (L.length) setTimeout(() => { if (this.on) this.meet(pal || L[0], L.length); }, 3000); else setTimeout(() => { if (this.on && !this.P.size) this.c.toast('Сейчас вы здесь первый. Позовите друга через кнопку чата'); }, 3500);
  }
  /* Кто уже в городе и быстрый путь к нему: остров большой */
  meet(p, n) { if (!this.P.has(p.id) || this.mine) return; const e = $('#mt'); e.innerHTML = `<span>${this.pals.has(p.id) ? 'Ваш друг по огоньку в городе' : n > 1 ? `В городе ещё ${n}. Ближе всех` : 'В городе с вами'}: <b>${esc(p.n)}</b></span><button data-go="${p.id}">Перейти к нему</button><button data-go="0" aria-label="Закрыть">Позже</button>`; e.hidden = false; clearTimeout(this.mtT); this.mtT = setTimeout(() => { e.hidden = true; }, 14000); }
  jump(id) { const p = this.P.get(id); $('#mt').hidden = true; if (!p) { this.c.toast('Этот игрок уже ушёл'); return; } if (!p.here) { this.c.toast('Он ещё входит. Попробуйте через пару секунд'); return; } if (this.mine && this.round.st !== 'wait') { this.c.toast('Сначала доиграйте'); return; } if (p.mode === 7 || p.y > 4 && p.mode !== 0) { this.goal = { id }; this.c.toast('Он сейчас в пути. Стрелка на карте покажет, где он'); return; } const a = p.yaw, x = p.x + Math.sin(a) * 1.7, z = p.z + Math.cos(a) * 1.7, bad = this.c.P.stuck({ x, y: p.y, z }); this.c.teleport(bad ? p.x : x, p.y + .1, bad ? p.z : z, a + Math.PI, .75); this.say(['e', 'hi']); }
  got(m) {
    const p = this.P.get(m.id), who = m.id === this.id ? 'Вы' : p?.n;
    switch (m.t) {
      case 'j': this.add(m.p); this.sys(`${m.p.n} теперь в городе`); this.count(); break;
      case 'pal': this.pals.add(m.id); if (p) this.meet(p, 1); this.retag(p); Sound.ding(); break;
      case 'l': if (p) { this.gone(p); this.P.delete(m.id); this.count(); } break;
      case 'c': this.chat(m); break;
      case 'e': this.emote(m.id, m.k); break;
      case 'ate': this.c.market().ate(m.k, m.own); break;
      case 'inv': this.c.market().inv(m.own); break;
      case 'gave': this.c.market().gave(m); break;
      case 'w': if (p) { p.w = m.w; this.dress(p); } break;
      case 'k': this.car(m.i, m.c); if (m.no) this.c.kickCar(m.i); break;
      case 'five': this.five(m); break;
      case 'found': this.sys(`${m.n} находит вещь. Уже ${m.c} из 32`, 1); break;
      case 'item': this.c.gift(m.id); break;
      case 'back': this.c.back(m.id); break;
      case '$': this.c.money(m.m, m.n); break;
      case 'emo': this.emo = m.l; this.c.toast('Новый стикер ваш'); Sound.item(); this.emoGrid(); break;
      case 'q': this.quests = m.q; $('#todo b').textContent = m.q.filter(q => !q.ok).length || ''; break;
      case 'done': this.c.toast(`Задание выполнено: ${m.s}. +${m.pay} искр`); Sound.item(); hap('ok'); break;
      case 'no': this.c.toast(m.s); if ($('#cp').classList.contains('on')) this.err(m.s); break;
      case 'bye': this.left = true; this.c.toast(m.s); break;
      case 'mute': this.mute = m.till; if (m.till) this.c.toast('Администратор закрыл вам чат'); break;
      case 'plate': if (m.id === this.id) this.c.toast('Плита нажата. Нужен второй человек на другой плите'); else this.sys(`${who} стоит на плите у площади и ждёт пару`, 1); break;
      case 'open': this.c.burst(0, 3, 0, 90, 8); Sound.item(); this.sys('Памятник открылся: двое нашли золотое худи', 1); break;
      case 'r': if (m.off) this.c.toast(m.off); this.setRound(m.r); break;
      case 'rs': if (this.round) { for (const [i, pts, role] of m.s) { const w = this.round.who.find(w => w[0] === i); if (w) { w[1] = pts; w[2] = role; } } this.score(); } break;
      case 'cp': if (this.round) { this.round.cp = m.n; Sound.ding(); hap(); const c = RACES[this.round.race].p[m.n - 1]; this.c.burst(c[0], 1.6, c[1], 24, 4); this.rings(); } break;
      case 'fin': this.c.toast(m.id === this.id ? `Финиш! Место: ${m.pl}, время ${(m.ms / 1000).toFixed(1)} с` : `${who} на финише, место ${m.pl}`); if (m.id === this.id) Sound.item(); break;
      case 'rg': if (this.round?.drops) { const d = this.round.D[m.i]; if (d) this.c.burst(d.x, d.y + .6, d.z, 9, 3); if (m.id === this.id) { Sound.spark(this.gotN = (this.gotN || 0) + 1); hap(); } this.round.D[m.i] = m.d ? { x: m.d[0], y: m.d[1], z: m.d[2], f: 1 } : null; } break;
      case 'tor': if (this.round) { this.round.hold = m.hold; if (m.tor) this.round.tor = m.tor; if (m.hold) { this.c.toast(m.hold === this.id ? 'Факел у вас! Убегайте' : m.from === this.id ? 'Факел забрали. Догоняйте' : `Факел несёт ${this.P.get(m.hold)?.n || 'кто-то'}`); m.hold === this.id ? Sound.item() : Sound.ding(); } } break;
      case 'as': if (m.id === this.id) this.mask(m.k, 1); else if (p) { p.as = m.k; this.shape(p); } break;
      case 'miss': this.c.toast('Мимо: это просто предмет'); Sound.no(); break;
      case 'caught': { const by = m.by === this.id ? 'Вы' : this.P.get(m.by)?.n; this.c.toast(m.id === this.id ? 'Вас нашли! Теперь вы водите' : `${by} ${m.by === this.id ? 'нашли' : 'находит'}: ${who}`); Sound.item(); const q = m.id === this.id ? this.c.me : p; if (q) this.c.burst(q.x, q.y + 1, q.z, 40, 5); this.role(); break; }
      case 'beep': for (const i of m.l) { const q = i === this.id ? this.c.me : this.P.get(i); if (!q) continue; const d = Math.hypot(q.x - this.c.me.x, q.z - this.c.me.z); if (d < 26) Sound.tone(880, .12, .10 * (1 - d / 28), 'triangle', 1200); this.c.burst(q.x, q.y + 1.2, q.z, 5, 1.5); } break;
    }
  }
  /* ---------- отправка своих движений: только когда есть что сказать ---------- */
  tick(dt) {
    if (!this.on) { this.tagPos(dt); return; } const { me, S } = this.c, now = performance.now(), s = this.c.state(); this.sendT -= dt;
    if (this.sendT <= 0) { const m = ['p', +me.x.toFixed(2), +me.y.toFixed(2), +me.z.toFixed(2), +wrap(me.yaw).toFixed(2), ...s], k = m.join(); if (k !== this.last && (this.last === '' || Math.hypot(me.x - this.lx, me.y - this.ly, me.z - this.lz) > .03 || s.join() !== this.ls || Math.abs(wrap(me.yaw - this.lw)) > .05)) { this.say(m); this.last = k; this.lx = me.x; this.ly = me.y; this.lz = me.z; this.ls = s.join(); this.lw = me.yaw; } this.sendT = .2; }
    if (this.sparkQ.length && (now > this.sparkAt || this.sparkQ.length > 9)) { this.say(['s', this.sparkQ.splice(0, 12)]); this.sparkAt = now + 1200; } void S;
    this.people(dt); this.play(dt); this.tagPos(dt);
  }

  /* ---------- люди ---------- */
  add(p) { const q = { id: p.id, n: p.n, b: p.b, w: p.w, a: p.a, as: p.as, x: 0, y: -50, z: 0, yaw: 0, mode: 0, ex: 0, ex2: 0, t: 1, v: 0, st: { fwd: 0, side: 0, acc: 0, ground: true, vy: 0, turn: 0, mode: 'walk', look: 0 } }; if (p.p) { [q.x, q.y, q.z, q.yaw, q.mode, q.ex, q.ex2] = p.p; q.here = 1; } q.f = q.to = [q.x, q.y, q.z, q.yaw]; this.P.set(p.id, q); q.tag = this.mkTag(q); if (q.as) this.shape(q); return q; }
  gone(p) { p.tag?.remove(); if (p.h) this.c.scene.remove(p.h.root); if (p.box) this.c.scene.remove(p.box); }
  moves(m) { for (const [id, x, y, z, yaw, mode, ex, ex2] of m.slice(1)) { const p = this.P.get(id); if (!p) continue; const far = !p.here || Math.hypot(x - p.x, z - p.z) > 14; p.f = far ? [x, y, z, yaw] : [p.x, p.y, p.z, p.yaw]; p.to = [x, y, z, yaw]; if (far) { [p.x, p.y, p.z, p.yaw] = p.to; } p.t = 0; p.here = 1; p.mode = mode; p.ex = ex; p.ex2 = ex2; } }
  dress(p) { const h = p.h; if (!h) return; for (const s of ['head', 'face', 'ears', 'neck', 'back', 'body', 'waist', 'feet']) { const w = p.w?.on?.[s]; if (w && SLOT[w] ? h.on[s]?.userData.id !== w : h.on[s]) { if (w && SLOT[w]) putOn(h, w); else takeOff(h, s); } } h.setFire(FIRES[p.w?.fire] ? p.w.fire : 'fire'); h.setStyle(p.w?.c); h.setToy(known(p.w?.h) ? p.w.h : known(p.w?.t) ? p.w.t : null); h.root.traverse(o => { o.frustumCulled = false; }); }
  /* Во что превратился */
  shape(p) { if (p.box) { this.c.scene.remove(p.box); p.box = null; } if (p.as) { p.box = this.prop(p.as); this.c.scene.add(p.box); } }
  prop(k) { const T = { cone: ['construction-cone', .7], box: ['containers-box-medium', .72], hydrant: ['firehydrant', .85], bush: ['monstera', 1.3], bin: ['outdoor-bin', 1.05], pot: ['snake-plant', 1.0], chair: ['desk-chair', 1.05] }[k]; let m; if (!T) m = new THREE.Mesh(new THREE.SphereGeometry(.36, 20, 14).translate(0, .36, 0), new THREE.MeshStandardMaterial({ color: '#e8452e', roughness: .5 })); else { const g = geom(T[0]); g.computeBoundingBox(); const b = g.boundingBox, s = T[1] / (b.max.y - b.min.y); m = new THREE.Mesh(g, this.pm ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 })); m.scale.setScalar(s); m.userData.dy = -b.min.y * s; } m.castShadow = true; const o = new THREE.Group(); m.position.y = m.userData.dy || 0; o.add(m); return o; }
  people(dt) {
    const { cam, parked, trains, blobs, scene, CH } = this.c, near = [];
    for (const p of this.P.values()) {
      if (!p.here) continue; p.t += dt / .24; const k = Math.min(1.25, p.t), ox = p.x, oz = p.z, oy = p.y, oyaw = p.yaw; p.x = lerp(p.f[0], p.to[0], k); p.y = lerp(p.f[1], p.to[1], Math.min(1, k)); p.z = lerp(p.f[2], p.to[2], k); p.yaw = p.f[3] + wrap(p.to[3] - p.f[3]) * Math.min(1, k); if (p.t > 2.2) p.v *= Math.exp(-8 * dt); else p.v = lerp(p.v, Math.min(18, Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, .004)), .25); p.vy = lerp(p.vy || 0, (p.y - oy) / Math.max(dt, .004), .3); p.tu = lerp(p.tu || 0, wrap(p.yaw - oyaw) / Math.max(dt, .004), .2);
      let sc = 1, sit = 0; const c = p.mode === 5 || p.mode === 6 ? parked[p.ex | 0] : null;
      if (c) { if (p.mode === 5) { const s = Math.sin(p.yaw), co = Math.cos(p.yaw), lx = .38, lz = c.ty === 'van' ? .7 : -.16; c.roll += Math.hypot(p.x - ox, p.z - oz) / .34; c.x = p.x - (co * lx + s * lz); c.z = p.z - (-s * lx + co * lz); c.y = p.y - CH[c.ty] + .45; c.yaw = p.yaw; c.st = lerp(c.st, clamp(p.ex2, -1, 1), .2); this.c.setBox(c); } else { const s = Math.sin(c.yaw), co = Math.cos(c.yaw), lx = -.38, lz = c.ty === 'van' ? .7 : -.16; p.x = c.x + co * lx + s * lz; p.z = c.z - s * lx + co * lz; p.y = c.y + CH[c.ty] - .45; p.yaw = c.yaw; } sc = .52; sit = 1; }
      if (p.mode === 7) { const k2 = trains.L[p.ex | 0]?.cars[p.ex2 | 0]; if (k2) { const s = Math.sin(k2.yaw), co = Math.cos(k2.yaw), lx = p.id % 2 ? .98 : -.98, lz = -3 + p.id % 5 * 1.5; p.x = k2.x + co * lx + s * lz; p.z = k2.z - s * lx + co * lz; p.y = 7.14; p.yaw = k2.yaw; } sc = .95; sit = 1; }
      p.d = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); p.sc = sc; p.sit = sit; near.push(p);
    }
    near.sort((a, b) => a.d - b.d); near.forEach((p, i) => {
      const see = p.d < 70 && i < 12 && !p.as; if (see && !p.h) { p.h = new Hero({ lod: 1, seed: p.id }); scene.add(p.h.root); this.dress(p); } if (p.h) p.h.root.visible = see; if (p.box) { p.box.position.set(p.x, p.y, p.z); p.box.rotation.y = p.yaw; p.box.visible = p.d < 90; } if (!see) return;
      const s = p.st, m = p.mode; s.fwd = p.sit ? 0 : p.v; s.acc = 0; s.vy = p.vy; s.turn = p.sit ? 0 : p.tu; s.ground = m !== 8 && m !== 2; s.mode = ['walk', 'skate', 'glide', 'swim', 'sit', 'drive', 'sit', 'sit', 'walk'][m]; s.steer = m === 5 ? -p.ex2 : 0; const h = p.h; h.root.position.set(p.x, p.y - (m === 4 ? .2 : 0), p.z); h.root.rotation.y = p.yaw; h.root.scale.setScalar(p.sc); h.update(dt, s); if (!p.sit && m !== 3) blobs.add(p.x, p.y, p.z, 1.15, 1.15);
    });
  }
  nearest(r) { const { me } = this.c; let b = null, d = r; for (const p of this.P.values()) { const q = Math.hypot(p.x - me.x, p.z - me.z); if (p.here && q < d && Math.abs(p.y - me.y) < 2) { d = q; b = p; } } return b; }

  /* ---------- машины ---------- */
  car(i, c) { const k = this.c.parked[i]; if (!k) return; k.net = c; if (c.x !== undefined && c.d !== this.id && !(c.d && this.P.get(c.d)?.mode === 5)) { k.x = c.x; k.z = c.z; k.yaw = c.yaw; k.y = c.y || 0; this.c.setBox(k); } this.c.carState(i, c); }

  /* ---------- имена, облачка, стикеры ---------- */
  mkTag(p) { const e = document.createElement('div'); e.className = 'tag'; e.innerHTML = '<div class="up"></div><button class="nm"></button>'; e.querySelector('.nm').onclick = () => { if (p.id !== this.id) this.card(p.id); }; this.tags.append(e); p.tag = e; this.retag(p); return e; }
  retag(p) { if (!p?.tag) return; p.tag.classList.toggle('pal', this.pals.has(p.id)); p.tag.querySelector('.nm').innerHTML = `<span>${esc(p.n)}</span>${p.b ? `<b>${FLAME}${p.b}</b>` : ''}`; }
  selfTag() { const m = this.c.me; m.id = this.id; m.n = this.you.name; m.b = this.you.best; if (!m.tag) this.mkTag(m); else this.retag(m); m.tag.classList.add('self'); }
  tagPos(dt) {
    const { cam, me, P, scr } = this.c, [W, H] = scr(), hideAll = this.round?.k === 'hide' && this.round.st !== 'wait' && this.round.st !== 'end' && this.mine; this.rayT = (this.rayT || 0) - dt; const ray = this.rayT < 0; if (ray) this.rayT = .3;
    for (const p of [...this.P.values(), ...(me.tag ? [me] : [])]) {
      const e = p.tag, self = p === me; if (!e) continue; let ok = this.on && (self || p.here && p.d < 60 && !p.as); if (ok && self && (me.as || !this.c.shown())) ok = false; if (ok && !self && hideAll && this.role2(p.id) === 'hide') ok = false;
      const top = p.sit || p.mode === 5 || self && this.c.state()[0] >= 5 ? p.mode === 6 ? 1.5 : 1.05 : 2.02, v = this.v; if (ok) { const w = seen(p.x, p.z); v.set(w.x, (p.y + top + hill(p.x, p.z)) * w.s, w.z); v.project(this.c.eye); ok = v.z < 1 && Math.abs(v.x) < 1.15 && v.y > -1.1 && v.y < 1.2; }
      if (ok && !self && ray) { const dx = p.x - cam.position.x, dy = p.y + 1.6 + hill(p.x, p.z) - cam.position.y, dz = p.z - cam.position.z, d = Math.hypot(dx, dy, dz); p.wall = d > 3 && P.ray(cam.position.x, cam.position.y - hill(cam.position.x, cam.position.z), cam.position.z, dx / d, dy / d, dz / d, d - 1) < d - 1.2; } if (ok && p.wall) ok = false;
      ok = !!ok; if (e.hidden === ok) e.hidden = !ok; if (!ok) continue; const s = self ? .9 : clamp(11 / Math.max(6, p.d), .58, 1); e.style.transform = `translate(${((v.x * .5 + .5) * W).toFixed(1)}px,${((.5 - v.y * .5) * H).toFixed(1)}px) translate(-50%,-100%) scale(${s.toFixed(3)})`; e.style.zIndex = self ? 900 : 1000 - Math.round(p.d * 10);
      if (p.upT && (p.upT -= dt) <= 0) { p.upT = 0; e.firstElementChild.innerHTML = ''; }
    }
  }
  over(p, html, sec) { if (!p?.tag) return; p.tag.firstElementChild.innerHTML = html; p.upT = sec; }
  emote(id, k) { const p = id === this.id ? this.c.me : this.P.get(id); if (!p) return; const h = id === this.id ? this.c.hero : p.h; h?.emote(k, 3.4); this.over(p, sticker(k, 'pops'), 3.4); if (p.d === undefined || p.d < 25) ({ lol: () => { for (let i = 0; i < 4; i++) Sound.tone(520 - i * 50, .09, .08, 'triangle', 620, i * .1); }, love: () => Sound.tone(660, .4, .08, 'sine', 990), cry: () => Sound.tone(520, .6, .07, 'sine', 260), angry: () => Sound.tone(140, .3, .10, 'sawtooth', 90), party: () => Sound.item(), five: () => Sound.tone(700, .1, .1, 'triangle', 1100) }[k] || (() => Sound.tone(600, .12, .08, 'triangle', 840)))(); }
  five(m) { const [a, b] = [m.a, m.b].map(i => i === this.id ? this.c.me : this.P.get(i)); if (!a || !b) return; const pal = m.a === this.id && this.pals.has(m.b) || m.b === this.id && this.pals.has(m.a); this.c.burst((a.x + b.x) / 2, a.y + 1.7, (a.z + b.z) / 2, pal ? 90 : 40, pal ? 8 : 5); Sound.puff(1600, .08, .4, .7); Sound.item(); if (m.a === this.id || m.b === this.id) { hap('ok'); this.c.toast(pal ? 'Дали пять другу по огоньку!' : 'Дали пять!'); } }

  /* ---------- чат ---------- */
  chat(m) { if (this.hide.has(m.id)) return; this.msgs.push(m); if (this.msgs.length > 80) this.msgs.shift(); const p = m.id === this.id ? this.c.me : this.P.get(m.id); this.over(p, `<div class="bub">${esc(m.x)}</div>`, clamp(2.5 + m.x.length * .07, 3, 9)); const open = $('#cp').classList.contains('on'); if (!open && m.id !== this.id) { this.unread++; this.count(); } if (m.id !== this.id) { Sound.tone(980, .05, .04, 'triangle'); if (this.you?.name && m.x.toLowerCase().includes(this.you.name.toLowerCase())) { hap('ok'); Sound.ding(); } } this.line(m); if (open) this.draw(1); }
  sys(x, keep) { const m = { sys: 1, x, at: this.time }; if (keep) { this.msgs.push(m); if ($('#cp').classList.contains('on')) this.draw(1); } this.line(m); }
  /* Последние строки поверх игры: гаснут сами */
  line(m) { const l = $('#log'); if (!m) { l.innerHTML = ''; return; } const e = document.createElement('p'); e.innerHTML = m.sys ? `<i>${esc(m.x)}</i>` : `<b style="color:${this.hue(m.n)}">${esc(m.n)}</b>${m.near ? ' рядом' : ''} ${esc(m.x)}`; l.append(e); while (l.children.length > 4) l.firstChild.remove(); setTimeout(() => { e.classList.add('off'); setTimeout(() => e.remove(), 600); }, m.sys ? 5000 : 11000); }
  hue(n) { let h = 0; for (const c of n) h = h * 31 + c.charCodeAt(0) | 0; return ['#ffb35a', '#ff8fa8', '#8fd0ff', '#9be08a', '#d7b0ff', '#7fe0d4', '#ffd76a'][Math.abs(h) % 7]; }
  count() { const b = $('#talk b'); b.textContent = this.unread ? Math.min(99, this.unread) : ''; b.hidden = !this.unread; $('#cp .n').textContent = this.P.size + 1; }
  err(s) { const e = $('#cp .er'); e.textContent = s; clearTimeout(this.et); this.et = setTimeout(() => { e.textContent = ''; }, 4000); }
  draw(stick) {
    const l = $('#cp .ls'), end = l.scrollHeight - l.scrollTop - l.clientHeight < 60; $('#cp').dataset.tab = this.tab; $('#cp').querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === this.tab));
    if (this.tab === 'who') { l.innerHTML = [...this.P.values()].sort((a, b) => this.pals.has(b.id) - this.pals.has(a.id) || a.d - b.d).map(p => `<button class="pr" data-p="${p.id}"><span><b>${esc(p.n)}</b>${this.pals.has(p.id) ? '<small>ваш друг по огоньку</small>' : ''}</span>${p.b ? `<em>${FLAME}${p.b}</em>` : ''}<i>${p.here ? Math.round(Math.hypot(p.x - this.c.me.x, p.z - this.c.me.z)) + ' м' : ''}</i></button>`).join('') || '<p class="em">Сейчас вы здесь одни. Позовите друга, вдвоём открываются новые вещи.</p>'; l.insertAdjacentHTML('beforeend', '<button class="cal" data-inv="1">Позвать друга в город</button>'); return; }
    const M = this.msgs.filter(m => this.tab === 'near' ? m.near : 1); l.innerHTML = M.map(m => m.sys ? `<p class="sy">${esc(m.x)}</p>` : `<div class="ms${m.id === this.id && !m.old ? ' me' : ''}"><button data-p="${m.id}" style="color:${this.hue(m.n)}">${esc(m.n)}${m.a ? '<u>админ</u>' : ''}</button>${m.near && this.tab !== 'near' ? '<small>рядом</small>' : ''}<p>${esc(m.x)}</p></div>`).join('') || `<p class="em">${this.tab === 'near' ? 'Это услышат только те, кто стоит рядом с вами.' : 'Поздоровайтесь первым. Чат видят все, кто сейчас в городе.'}</p>`; if (stick && end || !stick) l.scrollTop = 1e6;
  }
  openChat(v = true) { const c = $('#cp'), rot = $('#g').dataset.rot; $('#g').classList.toggle('chat', v); if (v) { (rot ? document.body : $('#g')).append(c); c.classList.toggle('tall', !!rot); this.unread = 0; this.count(); this.draw(); this.c.still(); void c.offsetWidth; c.classList.add('on'); } else { c.classList.remove('on', 'type'); $('#cp input').blur(); } this.fitChat(); }
  fitChat() { const c = $('#cp'), v = window.visualViewport; if (!v) return; const tall = c.classList.contains('tall'); c.style.height = tall ? v.height + 'px' : ''; c.style.top = tall ? v.offsetTop + 'px' : ''; /* Клавиатура закрыла низ: список сжимаем до видимой части. Высоту игры берём у неё самой: Telegram мог уже уменьшить окно */
    const H = $('#g').clientHeight, kb = !tall && this.kbd && H - v.height > 60 ? Math.max(0, H - v.height - v.offsetTop) : 0; if (!tall) c.style.top = this.kbd && v.offsetTop > 1 ? v.offsetTop + 'px' : ''; c.style.paddingBottom = kb ? kb + 'px' : ''; if (c.classList.contains('on')) $('#cp .ls').scrollTop = 1e6; }
  post(t) { t = t.trim(); if (!t) return; if (this.mute > this.time) { this.err(`Чат закрыт ещё на ${Math.ceil((this.mute - this.time) / 6e4)} мин.`); return; } if (!this.on) { this.err('Нет связи с городом.'); return; } this.say(['c', t.slice(0, 140), this.tab === 'near' ? 1 : 0]); $('#cp input').value = ''; }
  card(id) {
    const p = this.P.get(id); if (!p) { this.c.toast('Этот игрок уже ушёл'); return; } this.openChat(false); const d = Math.round(Math.hypot(p.x - this.c.me.x, p.z - this.c.me.z)); const box = this.c.panel(`<h2>${esc(p.n)}</h2><p class="lead">${p.b ? `Самая большая серия: ${FLAME}<b class="bs">${p.b}</b>. ` : 'Огонёк ещё не зажёг. '}До него ${d} м.${this.pals.has(id) ? ' Это ваш друг по огоньку.' : ''}</p><div class="act2"><button data-x="fl">Подарить цветы</button><button data-x="tp">Перейти к нему</button><button data-x="go">Показать дорогу</button><button data-x="hi">Поздороваться</button><button data-x="re">Написать</button><button data-x="hide">${this.hide.has(id) ? 'Вернуть сообщения' : 'Скрыть сообщения'}</button><button data-x="rep" class="bad">Пожаловаться</button>${this.adm ? '<button data-x="mute" class="bad">Закрыть чат на час</button><button data-x="kick" class="bad">Вывести из города</button>' : ''}</div>`, 'pc'); let sure = 0;
    box.querySelector('.act2').onclick = e => { const b = e.target.closest('button'), x = b?.dataset.x; if (!x) return; if ((x === 'rep' || x === 'kick') && !sure) { sure = 1; b.textContent = x === 'rep' ? 'Точно пожаловаться?' : 'Точно вывести?'; return; } this.c.close(); if (x === 'fl') this.c.market().open('flower', p); if (x === 'tp') this.jump(id); if (x === 'go') { this.goal = { id }; this.c.toast('Стрелка на карте покажет, где он'); } if (x === 'hi') this.say(['e', 'hi']); if (x === 're') { this.tab = 'all'; this.openChat(); const i = $('#cp input'); i.value = p.n + ', '; i.focus(); } if (x === 'hide') { this.hide.has(id) ? this.hide.delete(id) : this.hide.add(id); this.msgs = this.msgs.filter(m => !this.hide.has(m.id)); } if (x === 'rep') { this.hide.add(id); this.msgs = this.msgs.filter(m => m.id !== id); this.say(['x', id]); } if (x === 'mute' || x === 'kick') this.say(['z', x, id]); };
  }
  invite() { const u = 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/SeriychikApp?startapp=go_city') + '&text=' + encodeURIComponent('Я в городе Серийчика. Заходи, вдвоём открываются вещи, которые одному не достать 🔥'); try { WA.openTelegramLink(u); } catch { window.open(u); } }

  /* ---------- окно стикеров ---------- */
  emoGrid() { $('#eg').innerHTML = EMO.map(([k, n, cost]) => { const own = !cost || this.emo.includes(k); return `<button data-k="${k}" class="${own ? '' : 'lk'}" aria-label="${n}">${sticker(k)}${own ? '' : `<b>${cost}</b>`}</button>`; }).join(''); }
  useEmo(k) { const e = EMO.find(e => e[0] === k), own = !e[2] || this.emo.includes(k); if (!own) { if (this.ask !== k) { this.ask = k; this.c.toast(`«${e[1]}» стоит ${e[2]} искр. Нажмите ещё раз, чтобы открыть`); return; } this.ask = null; this.c.buy(k, e[2]); return; } $('#eg').hidden = true; if (this.on) this.say(['e', k]); else { this.c.hero.emote(k, 3.4); } }

  /* ---------- кнопки ---------- */
  ui() {
    const cp = $('#cp'); $('#talk').onclick = () => this.openChat(!cp.classList.contains('on')); cp.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { this.tab = b.dataset.t; this.draw(); } if (b.dataset.p) this.card(+b.dataset.p); if (b.dataset.q) this.post(b.dataset.q); if (b.dataset.inv) this.invite(); if (b.classList.contains('cl')) this.openChat(false); }); cp.querySelector('.qk').innerHTML = QUICK.map(q => `<button data-q="${q}">${q}</button>`).join('');
    const f = cp.querySelector('form'), i = cp.querySelector('input'); f.onsubmit = e => { e.preventDefault(); this.post(i.value); }; i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.openChat(false); }); i.addEventListener('keyup', e => e.stopPropagation()); /* Пока набирают текст, игра не меняет размер и страница не ездит: поле ввода стоит сверху, клавиатура его не закрывает */
    const home = () => { if (scrollX || scrollY) scrollTo(0, 0); }; i.addEventListener('focus', () => { this.kbd = true; cp.classList.add('type'); home(); this.fitChat(); for (const t of [60, 250, 500]) setTimeout(() => { home(); this.fitChat(); }, t); });
    i.addEventListener('blur', () => { this.kbd = false; this.kbdT = performance.now() + 2500; cp.classList.remove('type'); home(); this.fitChat(); setTimeout(home, 300); }); addEventListener('scroll', home); cp.querySelector('.ls').addEventListener('click', e => { if (this.kbd && !e.target.closest('button')) i.blur(); });
    /* Кнопка отправки и быстрые ответы не прячут клавиатуру */ for (const e of cp.querySelectorAll('form button, .qk')) e.addEventListener('pointerdown', e => { if (this.kbd) e.preventDefault(); });
    window.visualViewport?.addEventListener('resize', () => this.fitChat()); window.visualViewport?.addEventListener('scroll', () => this.fitChat());
    addEventListener('keydown', e => { if (e.code === 'KeyT' && this.on && !e.repeat && !cp.classList.contains('on') && document.activeElement?.tagName !== 'INPUT' && this.c.free()) { e.preventDefault(); this.openChat(); i.focus(); } });
    $('#mt').onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; +b.dataset.go ? this.jump(+b.dataset.go) : $('#mt').hidden = true; }; document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); }); addEventListener('online', () => this.wake()); $('#emo').onclick = () => { const g = $('#eg'); g.hidden = !g.hidden; this.emoGrid(); }; $('#eg').onclick = e => { const b = e.target.closest('[data-k]'); if (b) this.useEmo(b.dataset.k); }; $('#rd').onclick = e => { const b = e.target.closest('[data-j]'); if (b) { this.say(['r', b.dataset.j === '1' ? 1 : 0]); hap(); } }; $('#mk').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { this.say(['a', b.dataset.m === '0' ? 0 : b.dataset.m]); hap(); } }; $('#todo').onclick = () => this.board();
  }
  board() { const Q = this.quests; this.c.panel(`<h2>Дела на сегодня</h2><p class="lead">Каждое дело приносит 20 искр. Новые появятся в полночь по Москве.</p><ul class="qs">${Q.map(q => `<li class="${q.ok ? 'ok' : ''}"><span>${esc(q.t)}</span><b>${q.ok ? 'Готово' : `${q.n} из ${q.of}`}</b><i style="width:${q.n / q.of * 100}%"></i></li>`).join('')}</ul><h3>Игры города</h3><ul class="gm">${Object.entries(GAMES).map(([k, g]) => `<li><b>${g.n}</b> ${g.d}${g.min > 1 ? ' Нужны хотя бы двое.' : ''}</li>`).join('')}</ul><p class="keys">Игра начинается примерно раз в минуту. Сверху появится полоска с кнопкой «Участвую». Побед у вас: ${this.wins}.</p><button class="big" data-inv="1">Позвать друга</button>`, 'td').querySelector('.big').onclick = () => this.invite(); }

  /* ---------- игры города ---------- */
  get mine() { return this.round?.who.some(w => w[0] === this.id); }
  role2(id) { return this.round?.who.find(w => w[0] === id)?.[2]; }
  world() {
    const s = this.c.scene, B = o => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, ...o }); this.rg = [0, 1].map(i => { const g = new THREE.Group(), m = B({ color: i ? '#ffd76a' : '#ff8a1e', opacity: i ? .35 : .95, side: 2 }); g.add(new THREE.Mesh(new THREE.TorusGeometry(RING - .6, i ? .10 : .20, 10, 48), m)); if (!i) g.add(new THREE.Mesh(new THREE.CircleGeometry(RING - .7, 40), B({ color: '#ffb84a', opacity: .16, side: 2 }))); g.visible = false; g.traverse(o => { o.frustumCulled = false; }); s.add(g); return g; });
    this.dm = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.34, 0).scale(.8, 1.3, .8), new THREE.MeshBasicMaterial({ color: '#ffc62e', toneMapped: false }), 20); this.dm.frustumCulled = false; this.dm.count = 0; s.add(this.dm); this.do = new THREE.Object3D(); this.beam = new THREE.InstancedMesh(new THREE.CylinderGeometry(.10, .30, 9, 10, 1, true).translate(0, 4.5, 0), B({ color: '#ffd76a', opacity: .28, side: 2, blending: THREE.AdditiveBlending }), 20); this.beam.frustumCulled = false; this.beam.count = 0; s.add(this.beam);
    const t = this.tor = new THREE.Group(), wd = new THREE.MeshStandardMaterial({ color: '#6b4128', roughness: .7 }); t.add(new THREE.Mesh(new THREE.CylinderGeometry(.07, .04, .8, 12), wd)); const go = new THREE.Mesh(new THREE.CylinderGeometry(.13, .09, .16, 14), new THREE.MeshStandardMaterial({ color: '#ffc93a', metalness: .7, roughness: .3 })); go.position.y = .42; t.add(go); const fl = this.fl = new THREE.Mesh(new THREE.SphereGeometry(.18, 14, 10).scale(1, 1.7, 1).translate(0, .28, 0), new THREE.MeshBasicMaterial({ color: '#ff9a2a', toneMapped: false })); fl.position.y = .46; t.add(fl); t.scale.setScalar(1.5); t.visible = false; s.add(t);
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 72, 1, true).translate(0, 2.5, 0), B({ color: '#ffb24a', opacity: .13, side: 2 })); this.wall.visible = false; this.wall.frustumCulled = false; s.add(this.wall);
  }
  setRound(r) {
    const old = this.round, was = old && old.k === r?.k && old.at0 === (r && (r.st === 'wait' ? r.at : old.at0)); this.round = r; if (r) { r.at0 = was ? old.at0 : r.at; r.D = (r.drops || []).reduce((a, d) => { a[d[0]] = { x: d[1], y: d[2], z: d[3], f: 1 }; return a; }, []); r.cp = r.who.find(w => w[0] === this.id)?.[3] || 0; }
    const st = r?.st || '', pre = old?.st || ''; if (st === 'set' && pre === 'wait' && this.mine) { const w = r.who.find(w => w[0] === this.id); if (w[5]) this.c.teleport(...w[5]); this.role(); Sound.ding(); } if (st === 'play' && pre !== 'play') { this.gotN = 0; if (this.mine) { Sound.item(); this.c.blind(false); if (r.k === 'hide') this.role(); else this.c.place('Вперёд!'); } } if (st === 'end' && pre !== 'end') this.results(); if (!r || st === 'end') { this.c.blind(false); if (this.c.me.as) this.mask(0); }
    $('#mk').hidden = !(r?.k === 'hide' && (st === 'set' || st === 'play') && this.role2(this.id) === 'hide'); if (!$('#mk').hidden) $('#mk').innerHTML = MASKS.map(([k, n]) => `<button data-m="${k}" class="${this.c.me.as === k ? 'on' : ''}">${n}</button>`).join('') + '<button data-m="0">Собой</button>'; this.wall.visible = !!r && ['torch', 'hide'].includes(r.k) && (st === 'set' || st === 'play'); if (this.wall.visible) { this.wall.position.set(r.z.x, 0, r.z.z); this.wall.scale.set(r.z.r, 1, r.z.r); } this.rings(); this.bar();
  }
  role() { const r = this.role2(this.id); if (this.round?.k !== 'hide') return; $('#mk').hidden = r !== 'hide'; this.c.place(r === 'seek' ? 'Вы водите' : 'Прячьтесь!'); }
  mask(k, quiet) { const me = this.c.me; me.as = k || 0; if (me.box) { this.c.scene.remove(me.box); me.box = null; } if (k) { me.box = this.prop(k); this.c.scene.add(me.box); } $('#mk').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === String(k))); if (k && quiet) { Sound.ui(); this.c.burst(me.x, me.y + .6, me.z, 12, 2); } }
  rings() { const r = this.round, on = r?.k === 'race' && (r.st === 'set' || r.st === 'play') && this.mine, L = on ? RACES[r.race].p : []; this.rg.forEach((g, i) => { const c = L[r?.cp + i]; g.visible = !!c; if (!c) return; const q = L[r.cp + i - 1] || L[r.cp + i + 1] || c, s = L[r.cp + i - 1] ? 1 : -1; g.position.set(c[0], 2.6, c[1]); g.rotation.y = Math.atan2((c[0] - q[0]) * s, (c[1] - q[1]) * s); }); }
  /* Куда идти: показывает карта */
  points() { const r = this.round, o = []; if (this.goal) { const p = this.P.get(this.goal.id); if (!p || Math.hypot(p.x - this.c.me.x, p.z - this.c.me.z) < 4) this.goal = null; else o.push({ x: p.x, z: p.z, seen: 1, k: '#3fb0ff' }); } if (!r) return o; if (r.k === 'race' && this.mine && r.st !== 'end') { const c = RACES[r.race].p[r.cp]; if (c) o.push({ x: c[0], z: c[1], seen: 1, k: '#ffd23a' }); } if (r.st === 'wait') o.push(r.k === 'race' ? { x: RACES[r.race].p[0][0], z: RACES[r.race].p[0][1], seen: 1, k: '#ffd23a' } : { x: r.z.x, z: r.z.z, seen: 1, k: '#ffd23a' }); if (r.k === 'torch' && r.st === 'play') { const h = r.hold && r.hold !== this.id && this.P.get(r.hold); if (h) o.push({ x: h.x, z: h.z, seen: 1, k: '#ffd23a' }); else if (!r.hold) o.push({ x: r.tor[0], z: r.tor[2], seen: 1, k: '#ffd23a' }); } if (r.k === 'rain' && r.st === 'play' && this.mine) for (const d of r.D) if (d) o.push({ x: d.x, z: d.z, seen: 1, k: '#ffd23a', in: 1 }); return o; }
  get frozen() { const r = this.round; return !!r && this.mine && r.st === 'set' && (r.k !== 'hide' || this.role2(this.id) === 'seek'); }
  get slow() { return this.round?.k === 'torch' && this.round.hold === this.id ? .9 : 1; }
  /* Кнопка действия для водящего */
  action() { return this.round?.k === 'hide' && this.round.st === 'play' && this.role2(this.id) === 'seek' ? 'Проверить' : ''; }
  hit() { this.say(['h']); this.c.hero.play('grab', .7); }
  play(dt) {
    const r = this.round, T = performance.now() / 1000, { me } = this.c; if (me.box) { me.box.position.set(me.x, me.y, me.z); me.box.rotation.y = me.yaw; } let n = 0; if (r?.k === 'rain' && r.st === 'play') for (const d of r.D) { if (!d) continue; d.h = d.f ? 22 : d.h; d.f = 0; d.h = Math.max(0, d.h - dt * 26); const o = this.do; o.position.set(d.x, d.y + .75 + d.h + .12 * Math.sin(T * 3 + d.x), d.z); o.rotation.set(0, T * 2.4 + d.z, 0); o.scale.setScalar(1); o.updateMatrix(); this.dm.setMatrixAt(n, o.matrix); o.position.y = d.y; o.updateMatrix(); this.beam.setMatrixAt(n++, o.matrix); } this.dm.count = this.beam.count = n; this.dm.visible = this.beam.visible = n > 0; if (n) this.dm.instanceMatrix.needsUpdate = this.beam.instanceMatrix.needsUpdate = true;
    const t = this.tor; t.visible = r?.k === 'torch' && (r.st === 'play' || r.st === 'set'); if (t.visible) { const h = r.hold === this.id ? me : this.P.get(r.hold); if (h) t.position.set(h.x + Math.sin(h.yaw + 1.2) * .5, h.y + 1.65, h.z + Math.cos(h.yaw + 1.2) * .5); else t.position.set(r.tor[0], r.tor[1] + .7 + .1 * Math.sin(T * 3), r.tor[2]); t.rotation.y = T; this.fl.scale.set(1 + .1 * Math.sin(T * 21), 1 + .2 * Math.sin(T * 17), 1 + .1 * Math.cos(T * 19)); if (Math.random() < dt * 24) this.c.bits.add(t.position.x, t.position.y + .9, t.position.z, 0, 1.6, 0, .7, .13, '#ffb03a', { a: 1.4 }); }
    if (this.rg[0].visible) this.rg[0].children[0].rotation.z = T; if (r && this.wall.visible && this.mine && Math.hypot(me.x - r.z.x, me.z - r.z.z) > r.z.r && (this.outT = (this.outT || 0) - dt) < 0) { this.outT = 3; this.c.toast(r.k === 'torch' ? 'Вернитесь в круг: факел за ним гаснет' : 'Вернитесь в круг игры'); } if ((this.barT = (this.barT || 0) - dt) < 0) { this.barT = .25; this.bar(); }
  }
  bar() {
    const e = $('#rd'), r = this.round; if (!r || !this.on) { e.hidden = true; return; } const s = Math.max(0, Math.ceil((r.at - this.time) / 1000)), g = GAMES[r.k], mine = this.mine; let h = '';
    if (r.st === 'wait') h = `<div><b>${g.n}</b><span>${r.k === 'race' ? RACES[r.race].n : r.z.n}, начало через ${s} с${r.who.length ? `, идут: ${r.who.length}` : ''}</span></div><button data-j="${mine ? 0 : 1}" class="${mine ? 'yes' : ''}">${mine ? 'Я в игре' : 'Участвую'}</button>`;
    if (r.st === 'set') { const seek = this.role2(this.id) === 'seek'; if (mine && r.k === 'hide' && seek) this.c.blind(`Вы водите. Остальные прячутся: ${s}`); h = `<div><b>${mine ? r.k === 'hide' ? 'Прячьтесь' : 'Приготовьтесь' : g.n}</b><span>${s} с</span></div>`; if (mine && r.k !== 'hide' && s !== this.cd && s < 4 && s) { this.cd = s; this.c.place(String(s)); Sound.tone(520, .12, .12, 'triangle'); } }
    if (r.st === 'play') { const L = [...r.who].sort((a, b) => b[1] - a[1]), i = L.findIndex(w => w[0] === this.id), me = L[i]; h = `<div><b>${mine ? r.k === 'race' ? `Кольцо ${Math.min(r.cp + 1, RACES[r.race].p.length)} из ${RACES[r.race].p.length}` : r.k === 'hide' ? me[2] === 'seek' ? `Осталось найти: ${L.filter(w => w[2] === 'hide').length}` : 'Вас ещё не нашли' : r.k === 'torch' ? r.hold === this.id ? 'Бегите!' : 'Отберите факел' : `Поймано: ${me[1]}` : g.n}</b><span>${s} с${mine && L.length > 1 && r.k !== 'hide' ? `, вы ${i + 1}-й из ${L.length}` : ''}</span></div>`; }
    if (r.st === 'end') h = `<div><b>${g.n}: итоги</b><span>Следующая игра скоро</span></div>`; if (this.barH !== h) { this.barH = h; e.innerHTML = h; } e.hidden = false; e.dataset.st = r.st;
  }
  score() { this.bar(); }
  results() { const r = this.round; if (!r?.res?.length || !this.mine) return; const me = r.res.find(x => x[0] === this.id); if (me?.[3] === 1 && r.res.length > 1) { this.wins++; this.c.salute(); this.c.hero.emote('party', 4); } const unit = x => r.k === 'race' ? x[5] ? (x[5] / 1000).toFixed(1) + ' с' : 'не добежал' : r.k === 'hide' ? x[2] >= 100 ? 'не найден' : x[2] + ' очк.' : r.k === 'torch' ? x[2] + ' с' : x[2] + ' искр'; const e = $('#rs'); e.innerHTML = `<b>${me?.[3] === 1 && r.res.length > 1 ? 'Победа!' : GAMES[r.k].n}</b>${r.res.slice(0, 5).map(x => `<p class="${x[0] === this.id ? 'me' : ''}"><i>${x[3]}</i><span>${esc(x[1])}</span><em>${unit(x)}</em><u>${x[4] ? '+' + x[4] : ''}</u></p>`).join('')}`; e.hidden = false; clearTimeout(this.rt); this.rt = setTimeout(() => { e.hidden = true; }, 9000); }
}
void HIDDEN; void FREE;
