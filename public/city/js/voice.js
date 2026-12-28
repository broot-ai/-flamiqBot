/* Голос рядом: микрофон включает сам человек, слышат его только те, кто стоит близко. Чем дальше, тем тише */
import { L as $t, T as $T } from '../../lang.js';
import { Sound } from './sound.js';
const $ = s => document.querySelector(s), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), IN = 27, OUT = 34, MAX = 8, KEY = 'city-voice';
const LOUD = 12, HEARS = 8, STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }], sleep = ms => new Promise(f => setTimeout(f, ms)), fail = (w, m) => Object.assign(new Error(m), { w });
/* Адреса для связи собираем не дольше секунды: сервер сам отвечает на первый же */
const gather = (pc, ms = 1000) => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, ms); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
const linked = pc => new Promise((ok, no) => { const bad = () => no(fail('net', $t('Голос не соединился. Проверьте интернет.'))), f = () => { if (pc.connectionState === 'connected') { clearTimeout(t); ok(); } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { clearTimeout(t); bad(); } }, t = setTimeout(bad, 12000); pc.addEventListener('connectionstatechange', f); f(); });
/* Речи хватает 28 кбит/с, а в тишине почти ничего не отправляем */
const thin = sdp => { const n = /a=rtpmap:(\d+) opus/i.exec(sdp)?.[1]; if (!n) return sdp; const add = 'maxaveragebitrate=28000;usedtx=1;stereo=0;useinbandfec=1', re = new RegExp(`a=fmtp:${n} [^\\r\\n]*`); return re.test(sdp) ? sdp.replace(re, `a=fmtp:${n} minptime=10;${add}`) : sdp.replace(new RegExp(`(a=rtpmap:${n} [^\\r\\n]*)`, 'i'), `$1\r\na=fmtp:${n} minptime=10;${add}`); };
export class Voice {
  constructor(town, api) { this.t = town; this.api = api; this.P = new Map(); this.q = Promise.resolve(); this.off = new Set(); this.st = 'off'; this.able = false; this.T = 0; this.lvT = 0; try { this.hear = localStorage.getItem(KEY) !== '0'; } catch { this.hear = true; } $('#mic').onclick = () => this.toggle(); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.t.call?.st === 'on' && this.st === 'off') { this.start(1); return; } if (document.hidden && this.st !== 'off') { this.stop(); this.t.c.toast($t('Микрофон выключен, пока вы не в игре')); } }); }
  call(op, b = {}) { return this.api('city/voice', { op, ...b }).catch(e => { /* srv: ответил сервер, again: сбой, а не отказ */ throw Object.assign(e.error ? e : new Error($t('Нет связи с городом.')), { srv: 1, again: !e.error || !!e.again }); }); }
  /* Адреса для связи, вместе с запасной дорогой. Они действуют четыре часа, обновляем каждые два */
  async net(relay) { if (!this.iceAt || Date.now() - this.iceAt > 72e5) try { this.ice = (await this.call('ice')).ice; this.iceAt = Date.now(); } catch { } const L = this.ice || STUN; return { iceServers: L, bundlePolicy: 'max-bundle', ...(relay && { iceTransportPolicy: 'relay' }) }; }
  get turn() { return !!this.ice?.some(x => x.credential); }
  get kind() { const p = window.Telegram?.WebApp?.platform || '', u = navigator.userAgent; return /iPhone|iPad/.test(u) || p === 'ios' ? 'ios' : /Android/.test(u) || p.startsWith('android') ? 'android' : p.startsWith('web') ? 'web' : 'desk'; }
  /* Просим микрофон. Капризным телефонам хватает второй, самой простой просьбы */
  async mic() {
    const M = navigator.mediaDevices; if (!M?.getUserMedia) throw fail('old', $t('Этот Telegram не даёт игре микрофон. Обновите приложение.')); let e; for (const a of [{ echoCancellation: true, noiseSuppression: true, autoGainControl: true }, true]) try { return await M.getUserMedia({ audio: a }); } catch (x) { e = x; if (x.name === 'NotAllowedError' || x.name === 'SecurityError') break; await sleep(500); }
    throw e.name === 'NotAllowedError' || e.name === 'SecurityError' ? fail('deny', $t('Telegram не пускает к микрофону')) : e.name === 'NotFoundError' ? fail('none', $t('Микрофон не найден')) : fail('busy', $t('Микрофон занят другой программой'));
  }
  /* Не вышло: говорим, что именно случилось и что нажать. Подсказка на три секунды тут не годится */
  help(e) { $('#toast').classList.remove('on');
    const k = this.kind, L = e.w === 'deny' ? k === 'ios' ? [$t('Откройте «Настройки» iPhone'), $t('Найдите там Telegram и включите «Микрофон»'), $t('Вернитесь и нажмите «Попробовать ещё раз». Если Telegram спросит, выберите «Разрешить»')] : k === 'android' ? [$t('Откройте настройки телефона, затем «Приложения» и Telegram'), $t('В «Разрешениях» включите «Микрофон»'), $t('Вернитесь и нажмите «Попробовать ещё раз». Если Telegram спросит, выберите «Разрешить»')] : [$t('Разрешите микрофон для Telegram в настройках компьютера или браузера'), $t('Потом нажмите «Попробовать ещё раз»')]
      : e.w === 'busy' ? [$t('Закончите звонок или запись, если они идут'), $t('Закройте другие программы, где включён микрофон'), $t('Нажмите «Попробовать ещё раз»')] : e.w === 'none' ? [$t('Подключите микрофон или наушники с микрофоном'), $t('Нажмите «Попробовать ещё раз»')] : e.w === 'old' ? [$t('Обновите Telegram в магазине приложений'), $t('Откройте игру внутри Telegram, а не в браузере')] : e.w === 'net' ? [$t('Ваша сеть не пропускает голос. Так бывает из-за VPN, рабочего Wi-Fi или оператора'), $t('Выключите VPN, а если он выключен, попробуйте включить'), $t('Смените Wi-Fi на мобильный интернет или наоборот')] : [$t('Подождите минуту и нажмите «Попробовать ещё раз»')];
    const p = this.t.c.panel($t`<h2>Микрофон не включился</h2><p class="lead">${e.message}</p><ul class="how vc">${L.map(x => `<li><div>${x}</div></li>`).join('')}</ul><button class="big">Попробовать ещё раз</button>`, 'story'); p.querySelector('.big').onclick = () => { this.t.c.close(); this.start(); };
  }
  /* Все разговоры с сервером о прослушивании идут по одному */
  queue(f) { return this.q = this.q.then(f).catch(e => { console.warn('голос', e.message); }); }
  state(s) { this.st = s; const b = $('#mic'); b.dataset.st = s === 'on' && this.mum ? 'off' : s; b.setAttribute('aria-pressed', s === 'on'); b.setAttribute('aria-label', s === 'on' ? $t('Выключить микрофон') : $t('Включить микрофон')); const m = this.t.c.me; m.vo = s === 'on'; if (m.tag) this.t.retag(m); if (s !== 'on') b.style.setProperty('--v', 0); }
  /* Вошли в город или связь восстановилась: всё начинаем заново */
  hello(list) { this.able = !!list && !!window.RTCPeerConnection; $('#mic').hidden = !this.able; this.reset(); const was = this.st !== 'off'; this.stop(true); for (const p of this.t.P.values()) { p.vo = !!list?.includes(p.id); this.t.retag(p); } if (was && this.able) this.start(); }
  reset() { this.n = (this.n || 0) + 1; for (const id of [...this.P.keys()]) this.forget(id); try { this.rx?.close(); } catch { } this.rx = null; this.fresh = true; this.busy = 0; }
  bye() { this.reset(); this.stop(true); $('#mic').hidden = true; }
  async toggle() {
    if (this.st === 'wait') return; if (this.st === 'on' && this.t.call?.st === 'on') { this.hush(!this.mum); Sound.ui(); this.state('on'); return; } if (this.st === 'on') { this.stop(); Sound.ui(); this.t.c.toast($t('Микрофон выключен')); return; }
    if (this.t.mute > this.t.time) { this.t.c.toast($t('Администратор закрыл вам чат и микрофон')); return; } let ok = 0; try { ok = localStorage.getItem(KEY + '-ok'); } catch { }
    if (ok) return this.start(); this.agree(() => this.start()); }
  /* Первый раз рассказываем, кто услышит. then — что делать после согласия */
  agree(then) { let ok = 0; try { ok = localStorage.getItem(KEY + '-ok'); } catch { } if (ok) return then(); const p = this.t.c.panel($t`<h2>Голос рядом</h2><ul class="how vc"><li><div><b>Вас слышат только те, кто близко</b>Примерно до 30 метров. Чем дальше, тем тише. Незнакомые игроки рядом тоже услышат. Если возле вас говорят по громкой связи, услышит и собеседник.</div></li><li><div><b>Разговор не записывается</b>Звук идёт через серверы Cloudflare прямо к игрокам. Мы его не слушаем и не храним.</div></li><li><div><b>Включаете и выключаете вы сами</b>Свернёте игру, и микрофон выключится.</div></li></ul><button class="big">Включить микрофон</button>`, 'story'); p.querySelector('.big').onclick = () => { try { localStorage.setItem(KEY + '-ok', '1'); } catch { } this.t.c.close(); then(); };
  }
  async start(quiet) {
    if (this.st !== 'off' || !this.able) return; Sound.start(); this.state('wait'); const k = this.k = {}; let s = null, pc = null; const live = () => { if (this.k !== k) throw Object.assign(new Error('stop'), { quiet: 1 }); };
    try {
      s = k.s = await this.mic(); live(); /* сначала напрямую, потом через запасную дорогу */
      for (let n = 0; ; n++) try {
        const relay = n > 0 && this.turn; pc = k.pc = new RTCPeerConnection(await this.net(relay)); live(); const tr = pc.addTransceiver(s.getAudioTracks()[0], { direction: 'sendonly' }); await pc.setLocalDescription(await pc.createOffer()); await gather(pc, relay ? 4000 : 1000); live(); const r = await this.call('pub', { sdp: pc.localDescription.sdp, mid: tr.mid }); live(); k.pub = 1; await pc.setRemoteDescription({ type: 'answer', sdp: thin(r.sdp) }); await linked(pc); live(); await this.call('on'); live(); break;
      } catch (e) { try { pc?.close(); } catch { } if (e.quiet || n || e.w !== 'net' && !e.again) throw e; await sleep(600); live(); }
      const A = Sound.ctx; if (A) { k.src = A.createMediaStreamSource(s); k.an = A.createAnalyser(); k.an.fftSize = 512; k.src.connect(k.an); } s.getAudioTracks()[0].onended = () => { if (this.k === k) { this.stop(); this.t.c.toast($t('Микрофон выключен')); } }; pc.addEventListener('connectionstatechange', () => { if (this.k === k && pc.connectionState === 'failed') { this.stop(); this.t.c.toast($t('Связь голоса пропала. Включите микрофон ещё раз.')); } });
      this.hush(false); this.state('on'); this.why('ok'); if (quiet) return; Sound.ding(); this.t.c.toast($t('Микрофон включён. Вас слышат те, кто рядом'));
    } catch (e) { this.drop(k); if (this.k !== k) return; this.k = null; this.state('off'); if (k.pub) this.call('off').catch(() => { }); if (e.quiet) return; Sound.no(); this.why(e.w || (e.srv ? 'srv' : 'odd')); if (quiet || e.srv && !e.again) this.t.c.toast(e.message); else { if (!e.w && !e.srv) e.message = $t('Не вышло включить микрофон.'); this.help(e); } }
  }
  why(w) { this.call('why', { w, k: this.kind }).catch(() => { }); }
  /* Молчать, не разрывая связи */
  hush(v) { this.mum = !!v; const t = this.k?.s?.getAudioTracks()[0]; if (t) t.enabled = !v; }
  drop(k) { try { k.s?.getTracks().forEach(t => { t.onended = null; t.stop(); }); k.src?.disconnect(); k.pc?.close(); } catch { } }
  stop(quiet) { const k = this.k; this.k = null; if (k) this.drop(k); if (this.st !== 'off') this.state('off'); if (k && !quiet) this.call('off').catch(() => { }); }
  /* Кто включил или выключил микрофон */
  got(m) { const p = this.t.P.get(m.id); if (!p) return; p.vo = !!m.on; this.t.retag(p); if (!m.on) this.forget(m.id); }
  cut(mids) { for (const [id, e] of this.P) if (mids.includes(e.mid)) this.forget(id); }
  forget(id) { const e = this.P.get(id); if (!e) return null; this.P.delete(id); try { e.src?.disconnect(); e.g?.disconnect(); e.t?.disconnect(); e.tg?.disconnect(); e.pan?.disconnect(); if (e.el) { e.el.pause(); e.el.srcObject = null; } } catch { } const p = this.t.P.get(id); p?.tag?.classList.remove('talk'); return e; }
  set(v) { this.hear = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { } if (!v) this.leave([...this.P.keys()]); }
  leave(ids) { const m = ids.map(i => this.forget(i)?.mid).filter(x => x !== undefined); if (m.length) this.queue(() => this.call('unsub', { mids: m })); }
  /* Откуда доносится голос p: [громкость, из телефона ли, где источник]. Сервер проверяет то же самое в src/phone.js */
  way(p) {
    const me = this.t.c.me, K = this.t.call, D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + Math.max(0, Math.abs(a.y - b.y) - 5) * 3; if (K?.st === 'on' && K.w === p.id) return [1.25, 1, null]; let b = [0, 0, p, 1e9];
    if (this.hear && !this.t.hide.has(p.id) && !this.off.has(p.id)) { if (p.here && this.t.canHear(p.id)) { const d = D(p, me); b = [d > OUT ? 0 : Math.pow(clamp(1 - (d - 2.5) / (OUT - 5), 0, 1), 1.7) * 1.35, 0, p, d]; }
      for (const x of this.t.P.values()) if (x.ph?.m === 5 && x.ph.w === p.id && x.here) { const d = D(x, me), v = d > LOUD ? 0 : Math.pow(clamp(1 - (d - 1.5) / LOUD, 0, 1), 1.4) * 1.05; if (v > b[0]) b = [v, 1, x, d]; }
      if (K?.st === 'on') { const x = this.t.P.get(K.w); if (x?.ph?.m === 5 && x !== p && p.here && x.here) { const d = D(x, p), v = d > HEARS ? 0 : .75 * clamp(1.15 - d / HEARS, 0, 1); if (v > b[0]) b = [v, 1, null, d]; } } }
    return b;
  }
  /* Раз в полсекунды смотрим, кого должно быть слышно */
  tick(dt) {
    if (!this.able || !this.t.on) return; const me = this.t.c.me, near = p => Math.hypot(p.x - me.x, p.z - me.z) + Math.max(0, Math.abs(p.y - me.y) - 5) * 2;
    if ((this.T -= dt) < 0) { this.T = .5; const L = []; for (const p of this.t.P.values()) { const e = this.P.get(p.id), [v, tel] = p.vo ? this.way(p) : [0, 0], d = near(p); if (e) { if (v <= 0) this.leave([p.id]); } else if (v > 0 && (tel || d < IN) && !(p.vw > performance.now())) L.push([tel ? tel - 2 - v : d, p.id]); } const room = MAX - this.P.size; if (L.length && room > 0 && !this.busy) this.join(L.sort((a, b) => a[0] - b[0]).slice(0, room).map(x => x[1])); }
    const A = Sound.ctx, cam = this.t.c.cam, show = (this.lvT -= dt) < 0; if (show) this.lvT = .09;
    for (const [id, e] of this.P) { const p = this.t.P.get(id); if (!p || !e.g) continue; const [v, tel, from] = this.way(p), o = from || cam.position, d = from ? near(from) : 0; e.g.gain.setTargetAtTime(tel ? 0 : v, A.currentTime, .08); e.tg.gain.setTargetAtTime(tel ? v * 1.7 : 0, A.currentTime, .08); if (e.pan) { const a = Math.atan2(o.x - cam.position.x, o.z - cam.position.z), f = Math.atan2(me.x - cam.position.x, me.z - cam.position.z); e.pan.pan.setTargetAtTime(clamp(-Math.sin(a - f), -.8, .8) * clamp(d / 6, 0, 1), A.currentTime, .1); } if (show) { const on = this.level(e) > .02; if (on) e.quiet = 0; else e.quiet = (e.quiet || 0) + 1; p.tag?.classList.toggle('talk', e.quiet < 4); } }
    if (show && this.st === 'on' && this.k?.an) { const l = this.level(this.k); $('#mic').style.setProperty('--v', clamp(l * 7, 0, 1).toFixed(2)); me.tag?.classList.toggle('talk', l > .03); }
  }
  level(e) { const b = this.buf ||= new Float32Array(512); if (e.an.getFloatTimeDomainData) e.an.getFloatTimeDomainData(b); else return 0; let s = 0; for (let i = 0; i < 512; i += 2) s += b[i] * b[i]; return Math.sqrt(s / 256); }
  join(ids) {
    this.busy = 1; const n = this.n; this.queue(async () => {
      try {
        if (n !== this.n) return; const fresh = !this.rx || ['failed', 'closed'].includes(this.rx.connectionState), want = new Map(); if (fresh) { for (const id of [...this.P.keys()]) this.forget(id); try { this.rx?.close(); } catch { } const pc = this.rx = new RTCPeerConnection(await this.net(this.rxBad && this.turn)); if (n !== this.n) { pc.close(); return; } pc.addEventListener('connectionstatechange', () => { if (this.rx !== pc) return; if (pc.connectionState === 'connected') this.rxBad = 0; if (pc.connectionState === 'failed') { /* звук не дошёл: через пару секунд соединяемся заново, уже запасной дорогой */ this.rxBad = 1; for (const id of [...this.P.keys()]) { const p = this.t.P.get(id); if (p) p.vw = performance.now() + 3000; } this.reset(); } }); pc.ontrack = e => { const w = pc.want?.get(e.transceiver.mid); if (w !== undefined && this.rx === pc) this.play(w, e.transceiver.mid, e.track); }; }
        const pc = this.rx, r = await this.call('sub', { ids, fresh: fresh ? 1 : 0 }); if (n !== this.n || this.rx !== pc) return; for (const id of ids) { const p = this.t.P.get(id); if (p && !r.tracks.some(t => t.id === id)) p.vw = performance.now() + 4000; }
        for (const t of r.tracks) want.set(t.mid, t.id); pc.want = want; if (r.sdp) { await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gather(pc); await this.call('ans', { sdp: pc.localDescription.sdp }); }
      } catch (e) { for (const id of ids) { this.forget(id); const p = this.t.P.get(id); if (p) p.vw = performance.now() + 8000; } if (n === this.n) { try { this.rx?.close(); } catch { } this.rx = null; } throw e; } finally { if (n === this.n) this.busy = 0; }
    });
  }
  play(id, mid, track) {
    this.forget(id); const s = new MediaStream([track]), el = new Audio(), e = { mid, el }; el.muted = true; el.autoplay = true; el.setAttribute('playsinline', ''); el.srcObject = s; el.play?.().catch(() => { }); /* громкость по расстоянию: на iPhone она меняется только так */
    const A = Sound.ctx; if (A) { e.src = A.createMediaStreamSource(s); e.g = A.createGain(); e.g.gain.value = 0; /* трубка: узкая полоса */ e.t = A.createBiquadFilter(); e.t.type = 'bandpass'; e.t.frequency.value = 1500; e.t.Q.value = .75; e.tg = A.createGain(); e.tg.gain.value = 0; e.src.connect(e.t); e.t.connect(e.tg); e.an = A.createAnalyser(); e.an.fftSize = 512; e.src.connect(e.an); e.src.connect(e.g); e.pan = A.createStereoPanner?.(); if (e.pan) { e.g.connect(e.pan); e.tg.connect(e.pan); e.pan.connect(Sound.voices); } else { e.g.connect(Sound.voices); e.tg.connect(Sound.voices); } } this.P.set(id, e);
  }
}
void $T;
