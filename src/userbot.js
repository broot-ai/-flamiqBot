import { L as $t, T as $T, form, speakTo } from './lang.js';
import { hmac, say, once } from './tg.js';
import { act } from './points.js';
import * as E from './engine.js';
import * as Y from './year.js';
import { bioLine } from './live.js';
import { yearDone } from './msgs.js'; import * as YearUse from './yearuse.js';
import { appUrl, botInfo } from './bot.js';
import { claim, parse, run } from './commands.js';
import { socketClass } from './sock.js';
import { guard } from './guard.js';
import * as Shield from './shield.js';
import bigInt from 'big-integer';
import { line, welcome } from './line.js';

/* Владелец на постоянной связи (работают команды в чате), остальные — короткими заходами раз в 15 минут:
   постоянное соединение стоит около 4 $ в месяц за человека, заходы — в десятки раз меньше */
const BEAT = 45e3, SYNC = 10 * 6e4, VISIT = 15 * 6e4;
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const isOwner = (env, uid) => String(uid) === String(env.ADMIN_ID);
/* Администратор видит админку. Оплаты, ключи входа и подключение канала остаются у владельца */
export const isAdmin = (env, uid) => isOwner(env, uid) || String(env.ADMINS || '').split(',').some(x => x.trim() && x.trim() === String(uid));
/* api_id и api_hash приложения: владелец вводит один раз, дальше они общие для всех */
const boxKey = async env => crypto.subtle.importKey('raw', await hmac(env.BOT_TOKEN, 'flamiq-userbot-v1'), 'AES-GCM', false, ['encrypt', 'decrypt']);
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function lock(env, x) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await boxKey(env), new TextEncoder().encode(JSON.stringify(x))))); }
export async function unlock(env, s) { try { const [iv, d] = String(s).split('.').map(unb64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await boxKey(env), d))); } catch { return null; } }
export async function saveApi(env, api) {
  await env.DB.prepare("INSERT INTO meta(k,v) VALUES('api',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(await lock(env, api)).run();
}
export async function getApi(env) {
  const r = await env.DB.prepare("SELECT v FROM meta WHERE k='api'").first(); if (!r) return null;
  return unlock(env, r.v);
}
/* uid и op ставим последними: данные не могут подменить, чей это аккаунт */
export const ubCall = async (env, uid, op, data = {}) => (await env.USERBOT.get(env.USERBOT.idFromName(String(uid))).fetch('https://ub/', { method: 'POST', body: JSON.stringify({ ...data, uid, op }) })).json();

export async function loadLib() {
  const [{ TelegramClient, Api }, { StringSession }, { NewMessage }, { computeCheck }, { Logger, LogLevel }] = await Promise.all([import('telegram'), import('telegram/sessions/StringSession.js'), import('telegram/events/index.js'), import('telegram/Password.js'), import('telegram/extensions/Logger.js')]);
  return { TelegramClient, Api, StringSession, NewMessage, computeCheck, logger: new Logger(LogLevel.NONE), Socket: await socketClass() };
}
const ERR = {
  API_ID_INVALID: 'Неверный api_id или api_hash. Проверьте их на my.telegram.org.', PHONE_NUMBER_INVALID: 'Неверный номер. Введите его с кодом страны, например +7…', PHONE_NUMBER_BANNED: 'Этот номер заблокирован в Telegram.',
  PHONE_NUMBER_FLOOD: 'Слишком много попыток входа. Подождите сутки.', PHONE_CODE_INVALID: 'Код не подошёл. Проверьте цифры.', PHONE_CODE_EMPTY: 'Введите код.', PHONE_CODE_EXPIRED: 'Код устарел. Начните вход заново.', PASSWORD_HASH_INVALID: 'Пароль не подошёл.', PHONE_NUMBER_UNOCCUPIED: 'На этот номер нет аккаунта Telegram.'
};
ERR.SEND_CODE_UNAVAILABLE = $t('Telegram больше не шлёт код на этот номер. Войдите по QR-коду или попробуйте через сутки.'); ERR.AUTH_TOKEN_EXPIRED = $t('QR-код устарел. Откройте вход заново.');
/* Куда ушёл код: Telegram решает сам, выбрать способ приложение не может */
const viaOf = t => { const k = String(t?.className || ''); return /App$/.test(k) ? 'app' : /SetUpEmail/.test(k) ? 'setup' : /Email/.test(k) ? 'email' : /Fragment/.test(k) ? 'fragment' : /Missed/.test(k) ? 'missed' : /Call/.test(k) ? 'call' : 'sms'; };
const human = e => { const m = String(e?.errorMessage || e?.message || e); return $T(ERR[m]) || (e?.seconds ? $t`Telegram просит подождать ${Math.ceil(e.seconds / 60)} мин.` : $t('Telegram ответил ошибкой: ') + m.slice(0, 120)); };
const DEAD = /AUTH_KEY|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED/;

/* Один объект на аккаунт: держит соединение с Telegram и просыпается раз в 45 секунд */
export class Userbot {
  constructor(state, env) { this.st = state.storage; this.env = env.BOT_TOKEN ? Object.create(env, { BOT_TOKEN: { value: env.BOT_TOKEN.trim() } }) : env; this.lib = null; this.peers = new Map(); this.seen = new Set(); this.lastSync = 0; this.load = loadLib; this.pause = 3000; }

  /* Сессия лежит только в зашифрованном виде (AES-GCM, ключ выводится из токена бота) */
  async key() { return this._k ||= await boxKey(this.env); }
  live() { return isOwner(this.env, this.d.uid); }
  /* Аккаунт Серийчика с включёнными звонками тоже на постоянной связи: иначе звонок не увидеть */
  stay() { return this.live() || !!this.d.calls; }
  /* Соединение закрывается, как только им никто не пользуется */
  async using(f) { this.busy = (this.busy || 0) + 1; try { return await f(); } finally { if (!--this.busy && !this.qr && !(this.stay() && this.d.stage === 'on')) await this.drop(); } }
  async save() { await this.seal('box', this.d); }
  async seal(k, v) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    await this.st.put(k, { iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.key(), new TextEncoder().encode(JSON.stringify(v)))) });
  }
  async unseal(k) { const b = await this.st.get(k); if (!b) return null; try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv }, await this.key(), b.data))); } catch { return null; } }
  async open() {
    if (this.d) return this.d;
    const b = await this.st.get('box'); this.d = { stage: 'none' };
    if (b) try { this.d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv }, await this.key(), b.data))); } catch { this.d.error = $t('Токен бота сменился, войдите заново.'); }
    return this.d;
  }
  view() { const d = this.d; return { next: d.next || null, stage: d.stage, phone: d.phone ? d.phone.slice(0, 2) + ' ••• ' + d.phone.slice(-2) : null, via: d.via || (d.viaApp ? 'app' : 'sms'), len: d.len || 0, seen: d.seen || null, tagged: d.tagged || 0, skipped: d.skipped || [], pinned: d.pinned || null, live: this.live(), error: d.error || null }; }

  /* Всё, что программа пишет человеку, — на его языке */
  own(fn) { return speakTo(this.env, this.d?.uid || 0, fn); }
  async fetch(req) {
    const b = await req.json();
    /* Команды идут строго по очереди */
    const run = () => speakTo(this.env, b.uid, async () => {
      await this.open(); this.d.uid = b.uid;
      try {
        const r = b.op === 'status' ? null : b.op === 'shield' ? { ...(b.do === 'view' ? null : await this.using(() => Shield.op(this, b))), shield: await Shield.view(this) } : b.op === 'year' ? await this.opYear(b) : b.op === 'yearpic' ? { pic: (await this.unseal(b.k === 'c' ? 'cpics' : 'ypics'))?.[b.i] || null } : b.op === 'wake' ? await this.opWake() : b.op === 'phone' ? await this.opPhone(b) : await this.using(() => this[{ close: 'opClose', qr: 'opQr', resend: 'opResend', start: 'opStart', code: 'opCode', password: 'opPassword', sync: 'opSync', add: 'opAdd', restyle: 'opRestyle', wake: 'opWake', name: 'opName', logout: 'opLogout', pin: 'opPin', bio: 'opBio', folder: 'opFolder', greet: 'opGreet', ungreet: 'opUngreet', poke: 'opPoke', soul: 'opSoul', calls: 'opCalls' }[b.op]](b));
        return Response.json({ ...this.view(), ...r });
      } catch (e) { console.warn('userbot', b.op, e?.errorMessage || e?.message); return Response.json({ ...this.view(), fail: human(e) }); }
    });
    if (['name', 'status', 'wake', 'phone', 'year', 'yearpic'].includes(b.op) || b.op === 'shield' && b.do === 'view') return run();
    const p = (this.q || Promise.resolve()).then(run); this.q = p.catch(() => {}); return p;
  }

  async client() {
    if (this.c?.connected) return this.c;
    if (this.opening) return this.opening;
    return this.opening = (async () => {
      const L = this.lib ||= await this.load();
      try { this.c?.destroy?.().catch(() => {}); } catch {}
      const c = new L.TelegramClient(new L.StringSession(this.d.session || ''), this.d.apiId, this.d.apiHash, { networkSocket: L.Socket, useWSS: false, connectionRetries: 3, requestRetries: 3, timeout: 15, autoReconnect: true, floodSleepThreshold: 20, deviceModel: 'Seriychik', systemVersion: 'Cloudflare', appVersion: '1.0', langCode: 'ru', systemLangCode: 'ru', baseLogger: L.logger });
      guard(c, n => { console.warn('userbot guard', n); this.tick('guard:' + n); }, id => this.peers.has(id) || !!this.yearIds?.has(id) || !!this.closeIds?.has(id), h => h !== '0' && h === this.kicking, (id, text) => !!this.poking && this.poking.peer === id && this.poking.text === text && (this.peers.has(id) || !!this.souling && this.souling === id), id => !!this.souling && (!id || this.souling === id), () => !!this.d.calls && !!this.phone, id => !!this.d.calls && !!this.dialing && this.dialing === id);
      if (!await c.connect()) throw new Error($t('Нет соединения с Telegram'));
      this.c = c;
      if (this.d.stage === 'on' && this.live()) { c.addEventHandler(e => { if (e?.className === 'UpdateNewAuthorization') this.own(() => Shield.check(this, c, true)).catch(x => console.warn('shield', x?.message)); }); c.addEventHandler(e => this.own(() => this.onMessage(e.message)).catch(x => console.warn('userbot msg', x?.message)), new L.NewMessage({})); await c.getMe(); }
      else if (this.d.stage === 'on' && this.d.calls) { c.addEventHandler(e => { this.pq = (this.pq || Promise.resolve()).then(() => this.onPhone(e)).catch(x => console.warn('phone', x?.errorMessage || x?.message)); }); await c.getMe(); }
      return c;
    })().finally(() => { this.opening = null; });
  }
  async drop() { const c = this.c; this.c = null; try { await c?.destroy(); } catch {} }

  /* ---- вход ---- */
  /* Сколько раз в час можно начинать вход */
  async gate(uid, k, max) {
    if (this.live()) return null; const n = (await this.env.DB.prepare('SELECT COUNT(*) n FROM users WHERE ub_on=1').first()).n; if (n >= Number(this.env.UB_LIMIT || 100)) return $t('Все места заняты. Попробуйте позже.');
    const h = Math.floor(Date.now() / 36e5); for (let i = 0; i < max; i++) if (await once(this.env, uid, `${k}:${h}:${i}`)) return null; return k === 'login' ? $t('Слишком много попыток. Попробуйте через час или войдите по QR-коду.') : $t('Слишком много попыток. Попробуйте через час.');
  }
  /* Счётчики без имён и номеров: каким путём Telegram отправил код и дошёл ли человек до конца */
  async tick(k) { await this.env.DB.prepare('INSERT INTO meta(k,v) VALUES(?1,1) ON CONFLICT(k) DO UPDATE SET v=CAST(v AS INTEGER)+1').bind('ub:' + k).run().catch(() => {}); }
  /* Код не пришёл: просим следующий способ, если Telegram его предложил, иначе запрашиваем заново */
  async opResend(b) {
    if (this.d.stage !== 'code') return { fail: $t('Начните вход заново.') }; const left = 60 - Math.floor((Date.now() - (this.d.sent || 0)) / 1000); if (left > 0) return { fail: $t`Подождите ещё ${left} с. Код может прийти с задержкой.` };
    const no = await this.gate(b.uid, 'resend', 4); if (no) return { fail: no }; const c = await this.client(), { Api } = this.lib; await this.tick('resend');
    const r = await c.invoke(this.d.next ? new Api.auth.ResendCode({ phoneNumber: this.d.phone, phoneCodeHash: this.d.hash }) : new Api.auth.SendCode({ phoneNumber: this.d.phone, apiId: this.d.apiId, apiHash: this.d.apiHash, settings: new Api.CodeSettings({}) }));
    if (!r.phoneCodeHash) return { fail: ERR.SEND_CODE_UNAVAILABLE }; await this.sent(c, r); return { again: true };
  }
  async sent(c, r) {
    const via = viaOf(r.type), next = r.nextType ? viaOf({ className: r.nextType.className.replace('CodeType', 'SentCodeType') }) : null; await this.tick(`sent:${via}:${next || $t('нет')}`);
    Object.assign(this.d, { stage: 'code', hash: r.phoneCodeHash, via, next, sent: Date.now(), len: Number(r.type?.length) || 0, session: c.session.save() }); await this.save(); await this.st.setAlarm(Date.now() + 15 * 6e4);
  }
  /* Вход по QR-коду: кода не нужно, человек подтверждает вход в самом Telegram. Приложение спрашивает раз в 3 секунды */
  async opQr(b) {
    if (this.d.stage === 'on' || (this.d.stage === 'password' && !b.fresh)) return;
    const pin = b.pin === true;
    if (!this.qr) {
      const api = await getApi(this.env); if (!api) return { fail: $t('Вход пока не открыт: владелец ещё не настроил его.') }; const no = await this.gate(b.uid, 'qr', 10); if (no) return { fail: no };
      await this.drop(); this.d = { uid: b.uid, stage: 'none', apiId: api.apiId, apiHash: api.apiHash, byQr: true, pin }; const c = await this.client(), q = this.qr = { exp: 0 }; await this.tick('qr'); c.addEventHandler(u => { if (u?.className === 'UpdateLoginToken') q.hit = true; });
    }
    await this.st.setAlarm(Date.now() + 9e4); const q = this.qr;
    if (q.hit || q.exp < Date.now() + 3000) {
      q.hit = false; const { Api } = this.lib; let r;
      try {
        const c = await this.client(); r = await c.invoke(new Api.auth.ExportLoginToken({ apiId: this.d.apiId, apiHash: this.d.apiHash, exceptIds: [] }));
        if (r.className === 'auth.LoginTokenMigrateTo') { await c._switchDC(r.dcId); r = await c.invoke(new Api.auth.ImportLoginToken({ token: r.token })); }
      } catch (e) {
        if (e?.errorMessage === 'SESSION_PASSWORD_NEEDED') { this.qr = null; this.d.stage = 'password'; this.d.session = this.c.session.save(); await this.save(); await this.st.setAlarm(Date.now() + 15 * 6e4); return; }
        this.qr = null; throw e;
      }
      if (r.className === 'auth.LoginTokenSuccess') { this.qr = null; return this.signedIn(); }
      q.url = 'tg://login?token=' + b64(new Uint8Array(r.token)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); q.exp = r.expires * 1000;
    }
    return { stage: 'qr', url: q.url };
  }
  async opStart(b) {
    if (this.d.stage === 'on') return;
    const phone = '+' + String(b.phone || '').replace(/\D/g, ''), own = this.live() && b.api_id;
    const api = own ? { apiId: Number(b.api_id), apiHash: String(b.api_hash || '').trim() } : await getApi(this.env);
    if (!api) return { fail: $t('Вход пока не открыт: владелец ещё не настроил его.') };
    const { apiId, apiHash } = api;
    if (!Number.isInteger(apiId) || apiId <= 0 || !/^[a-f0-9]{32}$/i.test(apiHash)) return { fail: ERR.API_ID_INVALID };
    if (phone.length < 9) return { fail: ERR.PHONE_NUMBER_INVALID };
    const no = await this.gate(b.uid, 'login', 3); if (no) return { fail: no }; this.qr = null;
    await this.drop(); this.d = { uid: b.uid, stage: 'none', apiId, apiHash, phone, pin: b.pin === true };
    const c = await this.client(), { Api } = this.lib, ask = () => c.invoke(new Api.auth.SendCode({ phoneNumber: phone, apiId, apiHash, settings: new Api.CodeSettings({}) }));
    const r = await ask().catch(e => { if (e?.errorMessage === 'AUTH_RESTART') return ask(); throw e; });
    if (!r.phoneCodeHash) return { fail: $t('Telegram не прислал код. Попробуйте позже.') };
    if (own) await saveApi(this.env, { apiId, apiHash }); /* Telegram принял ключи — открываем вход всем */
    if (viaOf(r.type) === 'setup') { await this.tick('sent:setup'); return { fail: $t('Telegram просит сначала добавить почту для входа и код не отправил. Войдите по QR-коду.') }; }
    /* Длину кода Telegram сообщает сам: бывает 5 и 6 цифр */
    await this.sent(c, r);
  }
  async opCode(b) {
    if (this.d.stage !== 'code') return { fail: $t('Начните вход заново.') };
    const c = await this.client(), { Api } = this.lib;
    try {
      const r = await c.invoke(new Api.auth.SignIn({ phoneNumber: this.d.phone, phoneCodeHash: this.d.hash, phoneCode: String(b.code || '').replace(/\D/g, '') }));
      if (!r.user) return { fail: ERR.PHONE_NUMBER_UNOCCUPIED };
    } catch (e) { if (e?.errorMessage !== 'SESSION_PASSWORD_NEEDED') throw e; this.d.stage = 'password'; this.d.session = c.session.save(); await this.save(); return; }
    return this.signedIn();
  }
  async opPassword(b) {
    if (this.d.stage !== 'password') return { fail: $t('Начните вход заново.') };
    const c = await this.client(), { Api, computeCheck } = this.lib;
    await c.invoke(new Api.auth.CheckPassword({ password: await computeCheck(await c.invoke(new Api.account.GetPassword()), String(b.password || '')) }));
    return this.signedIn();
  }
  async signedIn() {
    const c = this.c, { Api } = this.lib, me = await c.getMe();
    if (Number(me.id) !== this.d.uid) { await c.invoke(new Api.auth.LogOut()).catch(() => {}); await this.wipe(); await this.tick($t('чужой')); const own = (await E.getUser(this.env, this.d.uid))?.first_name; return { fail: $t`Это другой аккаунт. Вход подтвердил «${String(me.firstName || $t('без имени')).slice(0, 40)}», а нужен «${own || $t('тот, из которого открыли бота')}». Ничего не подключено, лишний вход закрыт.` }; }
    await this.tick('ok:' + (this.d.byQr ? 'qr' : this.d.via || $t('код'))); this.d = { uid: this.d.uid, stage: 'on', apiId: this.d.apiId, apiHash: this.d.apiHash, phone: this.d.phone, session: c.session.save(), seen: Date.now(), ...(this.d.pin && { pin: true }) }; await this.save();
    await this.env.DB.prepare('UPDATE users SET ub_on=1 WHERE id=?').bind(this.d.uid).run();
    await this.drop(); this.lastSync = 0; await this.st.setAlarm(Date.now() + 500);
  }
  async wipe(error) { this.qr = null; await this.drop(); this.y = null; const uid = this.d.uid; this.d = { uid, stage: 'none', error }; await this.st.deleteAll(); await this.st.deleteAlarm(); await this.env.DB.prepare('UPDATE users SET ub_on=0 WHERE id=?').bind(uid).run(); }
  async opLogout(b) {
    /* force ставит только сервер, когда владелец закрывает доступ */
    if (!b?.force && this.d.stage === 'on' && this.d.sh?.on) return { fail: $t('Сначала выключите защиту аккаунта: Профиль, «Защита аккаунта». Понадобится ваш код защиты.') };
    if (this.d.stage === 'on') try { const c = await this.client(); await this.tagAll(c, true); await this.extras(c, true); const m = await E.getUser(this.env, this.d.uid); if (m?.show_name && !await E.bizOf(this.env, this.d.uid)) { await this.opName({ tag: '' }); await this.env.DB.prepare('UPDATE users SET show_name=0, name_tag=NULL WHERE id=?').bind(this.d.uid).run(); } await c.invoke(new this.lib.Api.auth.LogOut()); } catch (e) { console.warn('userbot logout', e?.message); }
    await this.wipe();
  }

  /* ---- работа ---- */
  async alarm() { await this.open(); return this.own(() => this.beat()); }
  async beat() {
    if (this.qr) { this.qr = null; await this.drop(); }
    if (this.d.stage !== 'on') { if (this.d.stage !== 'none') await this.wipe(); return; } /* незаконченный вход стираем через 15 минут */
    await this.st.setAlarm(Date.now() + (this.stay() ? BEAT : this.d.sh?.on ? Shield.CHECK : VISIT + Math.random() * 6e4));
    await this.shareApi(); await this.note('старт');
    let t; const stop = new Promise((_, no) => { t = setTimeout(() => no(new Error($t('Проверка зависла'))), 4 * 6e4); });
    await this.using(() => Promise.race([this.work(), stop])).catch(async e => { await this.note('сбой: ' + e.message); await this.drop(); }).finally(() => clearTimeout(t));
  }
  /* Служебная отметка о ходе проверки: без имён, номеров и ключей */
  async note(s) { if (this.live()) await this.env.DB.prepare("INSERT INTO meta(k,v) VALUES('ubnote',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(new Date().toISOString() + ' ' + s.slice(0, 200)).run(); }
  async report(s) { if (this.live()) await this.env.DB.prepare("INSERT INTO meta(k,v) VALUES('ubsync',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(new Date().toISOString() + ' ' + s).run(); }
  async shareApi() { if (this.live() && this.d.apiId && !await getApi(this.env)) await saveApi(this.env, { apiId: this.d.apiId, apiHash: this.d.apiHash }); }
  /* Планировщик будит тех, кто давно не проверялся */
  async opWake() { if (this.d.stage === 'on') { const a = await this.st.getAlarm(); if (!a || a < Date.now() - 6e4) await this.st.setAlarm(Date.now() + 500); await this.shareApi(); await this.note('разбужен, будильник ' + (a ? Math.round((a - Date.now()) / 1000) + ' с' : 'не стоял')); } }
  async work() {
    try {
      const c = await this.client(); await Shield.check(this, c);
      /* При включённой защите заходим чаще, но сообщения смотрим как у всех: раз в 15 минут */
      if (this.d.sh?.on && !this.live() && !this.full && Date.now() - (this.d.seen || 0) < VISIT - 3e4 && !(this.y ??= await this.unseal('year') || {}).job) return; this.full = false;
      await this.note('связь есть, v2'); await this.loadPeers(); if (this.d.quiet !== 'ok' && (this.d.quiet | 0) < 5) await this.quietSelf(c); if (this.d.pin) { delete this.d.pin; await this.save(); await this.pinBot(c); } if (await this.yearRun(c)) return;
      if (!this.stay() || Date.now() - this.lastSync > SYNC) { this.lastSync = Date.now(); await this.warm(c); await this.count(c); await this.totals(c); await this.note('сообщения проверены'); await this.tagAll(c); await this.extras(c); await this.env.DB.prepare('UPDATE users SET ub_seen=? WHERE id=?').bind(Date.now(), this.d.uid).run(); await this.report('имён ' + this.d.tagged + (this.miss ? ', счётчик: ' + this.miss : '')); this.miss = null; this.d.seen = Date.now(); delete this.d.error; this.d.session = c.session.save(); await this.save(); }
    } catch (e) {
      const m = String(e?.errorMessage || e?.message);
      console.warn('userbot alarm', m); await this.note('ошибка: ' + m);
      if (DEAD.test(m)) { const uid = this.d.uid, told = await Shield.died(this); await this.wipe($t('Telegram завершил сеанс. Войдите заново.')); if (!told) await say(this.env, uid, () => [$t('Огонёк у имён друзей выключился: Telegram завершил сеанс. Включить снова можно в профиле.')]); }
      else { this.d.error = human(e); await this.drop(); this.lastSync = Date.now() - SYNC + 2 * 6e4; }
    }
  }
  /* ---- итоги года: считаем порциями в фоне, место сохраняем, чтобы продолжить после перерыва ---- */
  async opYear(b) {
    this.y ??= await this.unseal('year') || {}; const y = Y.season(); this.asked = Date.now(); if (this.d.stage !== 'on') return { year: { state: 'none' } };
    if (b.go && y && !this.y.job && !(this.y.data?.year === y && Date.now() - this.y.data.ts < 36e5)) { this.y = { data: this.y.data, job: { y, tz: b.tz, i: 0, cur: 0, st: Y.blank() } }; await this.seal('year', this.y); await this.st.setAlarm(Date.now() + 100); }
    const j = this.y.job, pct = !j ? 100 : !j.q ? 2 : Math.min(99, Math.round((j.i + (j.part || 0)) / j.q.length * 96) + 3);
    /* Работа встала из-за перезапуска: будим */
    if (j) { const a = await this.st.getAlarm(); if (!this.yearing && (!a || a > Date.now() + 9e4)) await this.st.setAlarm(Date.now() + 100); }
    const { top, ...d } = this.y.data || {}; return { year: { state: j ? 'run' : this.y.data?.year === y ? 'done' : 'none', pct, wait: j?.wait > Date.now(), error: this.y.error || null, ...(top && this.y.data.year === y && { data: { ...d, top: top.map(({ id, ...t }) => t) } }) } };
  }
  /* true — ещё не закончили, обычную проверку откладываем */
  async yearRun(c) {
    this.y ??= await this.unseal('year') || {}; const j = this.y.job; if (!j) return false; if (j.wait > Date.now()) { await this.st.setAlarm(j.wait + 500); return true; }
    const { Api } = this.lib, from = Y.start(j.y), span = Math.max(1, Date.now() / 864e5 - from); this.yearing = true; let n = 0;
    try {
      if (!j.q) { j.q = await Y.people(c, Api, this.d.uid, this.peers.keys()); await this.note('итоги: чатов ' + j.q.length); await this.seal('year', this.y); }
      this.yearIds = new Set(j.q.map(x => x.id)); /* замок открывает эти чаты, пока идёт подсчёт */
      while (j.i < j.q.length && n < Y.STEP) {
        const x = j.q[j.i]; let l; n++;
        try { l = await c.getMessages(Y.peerOf(Api, x), { limit: 100, offsetId: j.cur }); } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m) || /FLOOD|connect|timeout|соедин/i.test(m)) throw e; l = []; }
        let more = l.length > 0; for (const m of l) if (m.date && !Y.add(j.st, x, m, j.y, j.tz)) { more = false; break; }
        const last = l[l.length - 1]; if (more && (!last.id || last.id === j.cur)) more = false;
        if (more && x.n >= Y.PER_CHAT) { more = false; const e = await Y.exact(c, Api, x, j.y); if (e) x.n = e; else x.plus = true; }
        if (more) { j.cur = last.id; j.part = Math.min(.95, (Date.now() / 1000 - (last.date || 0)) / 86400 / span); } else { j.i++; j.cur = 0; j.part = 0; }
        if (n % 8 === 0) await this.seal('year', this.y); await sleep(this.pause / 6);
      }
      if (j.i < j.q.length) { await this.seal('year', this.y); await this.note(`итоги: чат ${j.i + 1} из ${j.q.length}`); await this.st.setAlarm(Date.now() + 300); return true; }
      const data = Y.finish(j.y, j.st, j.q); await this.yearPics(c, data.top.map(t => j.q.find(x => x.id === t.id)));
      this.y = { data }; await this.seal('year', this.y); await this.note('итоги готовы, чатов ' + data.chats); await YearUse.done(this.env, this.d.uid, j.y).catch(e => console.warn('yearuse', e.message));
      /* Пишем, только если человек закрыл приложение и сам не увидит */
      if (data.n && Date.now() - (this.asked || 0) > 9e3) await say(this.env, this.d.uid, yearDone(j.y, appUrl(await botInfo(this.env), 'ry_' + await E.slugOf(this.env, await E.getUser(this.env, this.d.uid))))).catch(() => {});
      return false;
    } catch (e) {
      const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e;
      await this.note('итоги, сбой: ' + m);
      if ((j.fail = (j.fail || 0) + 1) > 8) { this.y = { data: this.y.data, error: $t('Telegram не отдал историю. Попробуйте позже.') }; await this.seal('year', this.y); return false; }
      j.wait = Date.now() + Math.min(600, Math.max(8, Number(e?.seconds) + 2 || 8)) * 1000; await this.seal('year', this.y); await this.drop(); await this.st.setAlarm(j.wait + 500); return true;
    } finally { this.yearing = false; this.yearIds = null; }
  }
  async yearPics(c, l, key = 'ypics') {
    const out = []; for (const x of l) { let t; try { const b = await Promise.race([c.downloadProfilePhoto(key === 'cpics' ? x : await c.getEntity(Y.peerOf(this.lib.Api, x)), { isBig: key !== 'cpics' }), new Promise(r => { t = setTimeout(r, 12e3); })]); out.push(b?.length > 200 && b.length < 25e4 ? b64(b) : null); } catch { out.push(null); } finally { clearTimeout(t); } }
    await this.seal(key, out);
  }
  /* Список близких считаем раз в полдня. Лежит зашифрованным, видит его только сам человек */
  async opClose(b) {
    if (this.d.stage !== 'on') return { close: null }; let r = await this.unseal('close');
    if (!r || Date.now() - r.ts > 432e5) { const c = await this.client(), l = await Y.close(c, this.lib.Api, this.d.uid, b.tz, this.pause / 20, ids => { this.closeIds = new Set(ids); }).finally(() => { this.closeIds = null; }); r = { ts: Date.now(), l }; await this.yearPics(c, await Promise.all(l.map(x => c.getEntity(x.id).catch(() => null))), 'cpics'); await this.seal('close', r); }
    await this.loadPeers(); return { close: { ts: r.ts, l: r.l.map(({ id, ...x }, i) => ({ i, ...x, has: this.peers.has(id) })).filter(x => !x.has).slice(0, 5) } };
  }
  /* В «Устройствах» у нашего сеанса выключаем приём звонков и секретных чатов: Серийчику они не нужны.
     hash 0 — только этот самый сеанс, другие устройства человека не трогаем. Не вышло — ещё до четырёх раз */
  async quietSelf(c) {
    const { Api } = this.lib;
    try {
      await c.invoke(new Api.account.ChangeAuthorizationSettings({ hash: 0, encryptedRequestsDisabled: true, callRequestsDisabled: !this.d.calls }));
      const me = (await c.invoke(new Api.account.GetAuthorizations())).authorizations.find(a => a.current);
      if (!!me?.callRequestsDisabled === !!this.d.calls || !me?.encryptedRequestsDisabled) throw new Error($t('не применилось')); this.d.quiet = 'ok';
    } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e; console.warn('userbot quiet', m); this.d.quiet = (this.d.quiet | 0) + 1; await this.tick('quiet:' + m.slice(0, 40)); }
    if (this.d.quiet === 'ok') await this.tick('quiet:ok'); await this.save();
  }
  /* Закрепляет чат с ботом вверху списка. Только если человек оставил переключатель при входе или сам нажал кнопку.
     Чужие закрепления не трогаем: кончились места — так и говорим */
  async pinBot(c) {
    const { Api } = this.lib;
    try {
      const bot = JSON.parse((await this.env.DB.prepare("SELECT v FROM meta WHERE k='bot'").first())?.v || '{}').username; if (!bot) throw new Error($t('нет имени бота'));
      await c.invoke(new Api.messages.ToggleDialogPin({ pinned: true, peer: new Api.InputDialogPeer({ peer: await c.getInputEntity(bot) }) })); this.d.pinned = 'ok';
    } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e; console.warn('userbot pin', m); this.d.pinned = m === 'PINNED_DIALOGS_TOO_MUCH' ? 'full' : 'fail'; }
    await this.tick('pin:' + this.d.pinned); await this.save();
  }
  /* ---- папка, описание, поздравление ---- */
  async extras(c, off) {
    const me = await E.getUser(this.env, this.d.uid);
    for (const f of [() => this.folderSync(c, !off && !!me?.folder), () => this.bioSync(c, off)]) try { await f(); } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e; console.warn('userbot extras', m); }
    if (off) await this.env.DB.batch(['UPDATE users SET folder=0, greet_at=NULL, greet_n=0 WHERE id=?', 'DELETE FROM bios WHERE uid=?'].map(s => this.env.DB.prepare(s).bind(this.d.uid)));
  }
  lit() { return [...this.peers].filter(([, f]) => f.streak > 0 && f.last_day >= E.local(Date.now(), f.tz).day - 2); }
  /* Папка «Огоньки»: наши в ней только друзья с живой серией. Чаты, которые человек добавил сам, не трогаем.
     Удалил папку в Telegram — не создаём заново, а выключаем */
  async folderSync(c, on, fresh) {
    const d = this.d, { Api } = this.lib; if (!on && !d.folder) return; await this.loadPeers();
    const ids = on ? this.lit().map(([id]) => id).sort((x, y) => x - y) : [], sig = ids.join(); if (on && !fresh && d.folder?.sig === sig) return;
    const r = await c.invoke(new Api.messages.GetDialogFilters()), all = (r.filters || r || []); let cur = d.folder && all.find(x => x.id === d.folder.id && x.className === 'DialogFilter');
    /* После повторного входа узнаём свою прежнюю папку, чтобы не завести вторую */
    if (!cur && !d.folder && on) { cur = all.find(x => x.className === 'DialogFilter' && /^(Огоньки|Flames|Flammen|Flammes) 🔥$/.test(x.title?.text ?? x.title)); if (cur) d.folder = { id: cur.id, mine: ids }; }
    if (d.folder && !cur) { d.folder = null; if (!fresh) { if (on) await this.env.DB.prepare('UPDATE users SET folder=0 WHERE id=?').bind(d.uid).run(); await this.save(); return; } }
    const pid = p => Number(p.userId || 0), mine = new Set(d.folder?.mine || []), foreign = p => !mine.has(pid(p));
    const rest = cur ? cur.includePeers.filter(foreign) : [], pins = cur ? cur.pinnedPeers.filter(p => foreign(p) || ids.includes(pid(p))) : [], have = new Set([...rest, ...pins].map(pid)), add = [], got = [];
    for (const id of ids) { if (have.has(id)) { if (mine.has(id)) got.push(id); continue; } try { add.push(await c.getInputEntity(id)); got.push(id); } catch (e) { console.warn('userbot folder', e?.message); } }
    const id = cur ? cur.id : [...Array(254)].map((_, i) => i + 2).find(i => !all.some(x => x.id === i));
    if (!rest.length && !pins.length && !add.length) { if (cur) await c.invoke(new Api.messages.UpdateDialogFilter({ id })); d.folder = null; await this.save(); return { empty: true }; }
    const f = cur || new Api.DialogFilter({ id, title: new Api.TextWithEntities({ text: $t('Огоньки 🔥'), entities: [] }), pinnedPeers: [], includePeers: [], excludePeers: [] }); f.includePeers = [...rest, ...add]; f.pinnedPeers = pins;
    await c.invoke(new Api.messages.UpdateDialogFilter({ id, filter: f })); d.folder = on ? { id, sig, mine: got } : null; await this.save();
  }
  async opFolder(b) {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; const c = await this.client(), on = !!(await E.getUser(this.env, this.d.uid))?.folder; await this.warm(c);
    try { return await this.folderSync(c, on, b.fresh); } catch (e) { const m = String(e?.errorMessage || e?.message); if (/TOO_MUCH|TOO_MANY/.test(m)) return { fail: $t('В Telegram закончились места для папок. Удалите одну и попробуйте ещё раз.') }; throw e; }
  }
  /* Огонёк в описании: меняем только свой кусок. Убрал его человек руками — считаем, что выключил */
  async bioSync(c, off) {
    const d = this.d, { Api } = this.lib, r = off ? null : await this.env.DB.prepare("SELECT b.label, b.ts, f.streak, f.last_day, f.tz FROM bios b JOIN flames f ON f.id=b.flame AND f.status='active' WHERE b.uid=? AND b.ok=1").bind(d.uid).first();
    const line = r && r.streak > 0 && r.last_day >= E.local(Date.now(), r.tz).day - 2 ? bioLine(r.streak, r.label) : '', old = d.bio || ''; if (line === old) return;
    const about = (await c.invoke(new Api.users.GetFullUser({ id: 'me' }))).fullUser?.about || '';
    if (old && !about.includes(old)) { d.bio = null; if (r) await this.env.DB.prepare('DELETE FROM bios WHERE uid=? AND ts=?').bind(d.uid, r.ts).run(); await this.save(); return { gone: true }; }
    const base = old ? about.replace(about.includes(' · ' + old) ? ' · ' + old : old, '').trim() : about.replace(/(^|\s*·\s*)🔥 \d+ (?:(?:день|дня|дней) с|days? with|Tage? mit|jours? avec) [^·]{1,24}$/u, '').trim(), next = line ? (base ? base + ' · ' : '') + line : base, max = (await c.getMe())?.premium ? 140 : 70;
    const over = line ? next.length - max : 0; if (over > 0) { if (old) { await c.invoke(new Api.account.UpdateProfile({ about: base })); d.bio = null; await this.save(); } return { over }; }
    await c.invoke(new Api.account.UpdateProfile({ about: next })); d.bio = line || null; await this.save();
  }
  async opBio() {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; const r = await this.bioSync(await this.client());
    if (r?.over) { await say(this.env, this.d.uid, $t`Огонёк не поместился в описание: сократите его на ${r.over} ${form(r.over, $t('символ'), $t('символа'), $t('символов'))}. Потом он встанет сам.`); } return {};
  }
  /* Поздравление кладём в «Отложенные» самого Telegram: он и отправит. Текст у себя не храним, только номера сообщений */
  async opGreet(b) {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; if (this.d.greet?.at > Date.now()) return { fail: $t('Поздравление уже запланировано. Сначала отмените его.') };
    const c = await this.client(); await this.warm(c); const l = [], missed = []; let stop = null;
    for (const x of b.list) {
      try { const m = await c.sendMessage(await c.getInputEntity(x.peer), { message: b.text.replace(/\{(имя|name)\}/g, () => x.name), schedule: Math.floor(b.at / 1000), parseMode: false, linkPreview: false }); l.push([x.peer, m?.id || 0]); this.d.greet = { at: b.at, l }; await this.save(); }
      catch (e) { if (DEAD.test(String(e?.errorMessage))) throw e; console.warn('userbot greet', e?.errorMessage || e?.message); missed.push(x.name); if (e?.seconds || /FLOOD/.test(String(e?.errorMessage))) { stop = human(e); break; } }
      await sleep(this.pause / 6);
    }
    return l.length ? { sent: l.length, missed: missed.slice(0, 10) } : { fail: stop || $t('Не нашли чаты с этими друзьями. Напишите им и попробуйте ещё раз.') };
  }
  /* Кнопки «Написать другу» и «Напомнить другу»: одна готовая фраза одному другу с огоньком. Замок закрывается сразу после неё */
  async opPoke(b) {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; await this.loadPeers(); if (!this.peers.has(b.peer)) return { fail: $t('Огонёк не найден или завершён.') };
    const c = await this.client(); await this.warm(c); const to = await c.getInputEntity(b.peer); let m;
    this.poking = { peer: b.peer, text: b.text }; try { m = await c.sendMessage(to, { message: b.text, parseMode: false, linkPreview: false }); } finally { this.poking = null; }
    await this.mark(b.peer, true, m?.date || Math.floor(Date.now() / 1000)); return { poked: true };
  }
  /* Аккаунт Серийчика: «в сети», реакция на сообщение и «выбирает стикер». Зовёт только soul.js, замок открыт на один чат и на время этой команды */
  async opSoul(b) {
    if (this.d.stage !== 'on') return { fail: 'off' }; const s = JSON.parse((await this.env.DB.prepare("SELECT v FROM meta WHERE k='soul'").first())?.v || '{}'); if (!s.uid || s.uid !== this.d.uid || !(b.peer > 0 || b.find)) return { fail: 'not soul' };
    /* Найти человека по @имени: только люди, не боты и не каналы */
    if (b.find) { const c = await this.client(); try { const r = await c.invoke(new this.lib.Api.contacts.ResolveUsername({ username: String(b.find) })), p = r.peer?.className === 'PeerUser' && r.users?.find(x => String(x.id) === String(r.peer.userId)); return p && !p.bot && !p.deleted ? { found: Number(p.id) } : { fail: 'NOBODY' }; } catch (e) { const m = String(e?.errorMessage || e?.message); return { fail: /USERNAME_(?:NOT_OCCUPIED|INVALID)/.test(m) ? 'NOBODY' : m.slice(0, 80) }; } }
    const c = await this.client(), { Api } = this.lib; this.souling = b.peer;
    try {
      await c.invoke(new Api.account.UpdateStatus({ offline: false })); if (!b.react && !b.pick && !b.say) return { did: true };
      let to; try { to = await c.getInputEntity(b.peer); } catch { if (b.name) await c.invoke(new Api.contacts.ResolveUsername({ username: b.name })); else await c.getDialogs({ limit: 40 }); to = await c.getInputEntity(b.peer); }
      if (b.react) await c.invoke(new Api.messages.SendReaction({ peer: to, msgId: b.mid, reaction: [new Api.ReactionEmoji({ emoticon: b.react })] })).catch(e => { if (DEAD.test(String(e?.errorMessage))) throw e; console.warn('soul react', e?.errorMessage || e?.message); });
      if (b.pick) await c.invoke(new Api.messages.SetTyping({ peer: to, action: new Api.SendMessageChooseStickerAction() })); 
      /* Обещанное напоминание человеку, который сам писал Серийчику больше суток назад: одно сообщение, текст пришёл из soul.js */
      if (b.say) { this.poking = { peer: b.peer, text: b.say }; try { const m = await c.sendMessage(to, { message: b.say, parseMode: false, linkPreview: false }); return { did: true, mid: m?.id || 0 }; } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e; return { fail: m.slice(0, 80) }; } } return { did: true };
    } finally { this.souling = this.poking = null; }
  }
  /* ---- звонки: только аккаунт Серийчика ---- */
  async mine() { const s = JSON.parse((await this.env.DB.prepare("SELECT v FROM meta WHERE k='soul'").first())?.v || '{}'); return !!s.uid && s.uid === this.d.uid; }
  /* При входе мы выключили звонки у своего сеанса. Здесь включаем обратно */
  async opCalls(b) {
    if (this.d.stage !== 'on' || !await this.mine()) return { fail: 'not soul' }; this.d.calls = b.on === true; await this.save(); await this.drop(); const c = await this.client();
    await c.invoke(new this.lib.Api.account.ChangeAuthorizationSettings({ hash: bigInt(0), encryptedRequestsDisabled: true, callRequestsDisabled: !this.d.calls })); await this.st.setAlarm(Date.now() + 1000); return { calls: this.d.calls };
  }
  async onPhone(e) {
    const n = e?.className; if (n !== 'UpdatePhoneCall' && n !== 'UpdatePhoneCallSignalingData') return; const b = u => Buffer.from(u).toString('base64');
    if (n === 'UpdatePhoneCallSignalingData') { if (this.phone && String(e.phoneCallId) === this.phone.id) await line(this.env, { op: 'sig', id: this.phone.id, d: b(e.data) }); return; }
    const p = e.phoneCall, id = String(p.id), { Api } = this.lib, c = this.c;
    if (p.className === 'PhoneCallRequested') {
      const from = Number(p.adminId); if (from === this.d.uid || !await this.mine() || !await welcome(this.env, from)) return; /* остальным просто идут гудки, как раньше */
      if (this.phone && Date.now() - this.phone.at < 9e4) return; this.phone = { id, hash: String(p.accessHash), from, at: Date.now() };
      const peer = new Api.InputPhoneCall({ id: p.id, accessHash: p.accessHash }); await c.invoke(new Api.phone.ReceivedCall({ peer }));
      const dh = await c.invoke(new Api.messages.GetDhConfig({ version: 0, randomLength: 256 })), r = await line(this.env, { op: 'ring', id, uid: from, me: this.d.uid, init: { gah: b(p.gAHash), g: dh.g, p: b(dh.p), random: b(dh.random) } }); if (!r.ok) this.phone = null; return;
    }
    if (!this.phone || this.phone.id !== id) return;
    if (p.className === 'PhoneCallAccepted') return this.phone.out && line(this.env, { op: 'taken', id, gb: b(p.gB) });
    if (p.className === 'PhoneCall' && !this.phone.out) return line(this.env, { op: 'go', id, go: { ga: b(p.gAOrB), fp: String(p.keyFingerprint), ...this.route(p) } });
    if (p.className === 'PhoneCallDiscarded') { this.phone = null; return line(this.env, { op: 'end', id }); }
  }
  route(p) { const b = u => Buffer.from(u).toString('base64'); if (p.accessHash) this.phone.hash = String(p.accessHash);
      const servers = p.connections.map(s => s.className === 'PhoneConnectionWebrtc' ? { id: String(s.id), ip: s.ip, ip6: s.ipv6, port: s.port, user: s.username, pass: s.password, turn: !!s.turn, stun: !!s.stun } : { id: String(s.id), ip: s.ip, ip6: s.ipv6, port: s.port, turn: true, stun: false, tcp: !!s.tcp, tag: b(s.peerTag) });
      return { servers, versions: p.protocol.libraryVersions, p2p: !!p.p2pAllowed, custom: p.customParameters?.data || null }; }
  async opPhone(b) {
    if (b.do === 'keys' || b.do === 'call') {
      if (!this.d.calls || !await this.mine()) return { fail: 'not soul' }; if (this.phone && Date.now() - this.phone.at < 9e4) return { fail: 'BUSY' }; const c = await this.client(), { Api } = this.lib, to = Number(b.to);
      if (b.do === 'keys') { this.phone = { id: '', at: Date.now() - 6e4 }; try { const dh = await c.invoke(new Api.messages.GetDhConfig({ version: 0, randomLength: 256 })), b6 = u => Buffer.from(u).toString('base64'); return { init: { g: dh.g, p: b6(dh.p), random: b6(dh.random) } }; } finally { this.phone = null; } }
      if (!await welcome(this.env, to)) return { fail: 'SHUT' }; this.dialing = to;
      try {
        let p; try { p = await c.getInputEntity(to); } catch { await this.warm(c); p = await c.getInputEntity(to); }
        const r = await c.invoke(new Api.phone.RequestCall({ userId: new Api.InputUser({ userId: p.userId, accessHash: p.accessHash }), randomId: Math.floor(Math.random() * 2 ** 31), gAHash: Buffer.from(b.gah, 'base64'), protocol: this.proto(b.protocol) })), q = r.phoneCall;
        this.phone = { id: String(q.id), hash: String(q.accessHash), from: to, out: true, at: Date.now(), protocol: b.protocol }; return { id: this.phone.id };
      } catch (e) { return { fail: String(e?.errorMessage || e?.message || e).slice(0, 120) }; } finally { this.dialing = null; }
    }
    const h = this.phone; if (!this.d.calls || !h || h.id !== b.id) return { fail: 'нет звонка' }; const c = await this.client(), { Api } = this.lib, peer = new Api.InputPhoneCall({ id: bigInt(h.id), accessHash: bigInt(h.hash) }), u = x => Buffer.from(x, 'base64');
    if (b.do === 'sig') await c.invoke(new Api.phone.SendSignalingData({ peer, data: u(b.d) }));
    if (b.do === 'accept') await c.invoke(new Api.phone.AcceptCall({ peer, gB: u(b.gb), protocol: this.proto(b.protocol) }));
    if (b.do === 'confirm') { if (!h.out) return { fail: 'нет звонка' }; const r = await c.invoke(new Api.phone.ConfirmCall({ peer, gA: u(b.ga), keyFingerprint: bigInt(b.fp), protocol: this.proto(h.protocol) })); if (r.phoneCall?.className !== 'PhoneCall') return { fail: 'звонок уже закончился' }; return { go: this.route(r.phoneCall) }; }
    if (b.do === 'hang') { try { await c.invoke(new Api.phone.DiscardCall({ peer, duration: b.sec | 0, reason: b.sec ? new Api.PhoneCallDiscardReasonHangup() : h.out ? new Api.PhoneCallDiscardReasonMissed() : new Api.PhoneCallDiscardReasonBusy(), connectionId: bigInt(0) })); } finally { this.phone = null; } }
    return { did: true };
  }
  proto(q) { return new this.lib.Api.PhoneCallProtocol({ udpP2p: q.p2p, udpReflector: q.reflector, minLayer: q.min, maxLayer: q.max, libraryVersions: q.versions }); }
  async opUngreet() {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; const g = this.d.greet; if (!g) return {}; const c = await this.client(), { Api } = this.lib, left = []; await this.warm(c);
    if (g.at > Date.now()) for (const [peer, id] of g.l) { try { if (!id) throw new Error($t('нет номера')); await c.invoke(new Api.messages.DeleteScheduledMessages({ peer: await c.getInputEntity(peer), id: [id] })); } catch (e) { const m = String(e?.errorMessage || e?.message); if (DEAD.test(m)) throw e; if (!/MESSAGE_ID_INVALID/.test(m)) left.push([peer, id]); } await sleep(this.pause / 10); }
    this.d.greet = left.length ? { at: g.at, l: left } : null; await this.save(); if (left.length) return { fail: $t`Не удалось отменить: ${left.length}. Удалите их в Telegram: чат с другом, «Отложенные сообщения».` };
  }
  async opPin() {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; await this.pinBot(await this.client());
    if (this.d.pinned !== 'ok') return { fail: this.d.pinned === 'full' ? $t('В Telegram закончились места для закреплённых чатов. Открепите один и попробуйте ещё раз.') : $t('Закрепить не получилось. Попробуйте позже.') };
  }
  async opSync() { if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') }; const c = await this.client(); await this.loadPeers(); await this.warm(c); await this.count(c); await this.totals(c); await this.tagAll(c); this.lastSync = this.d.seen = Date.now(); await this.save(); }
  /* После входа библиотека ещё не знает чатов: без этого друзья не из контактов не находятся */
  async warm(c) { if (this.warmed === c) return; try { await c.getDialogs({ limit: 200 }); this.warmed = c; } catch (e) { if (DEAD.test(String(e?.errorMessage))) throw e; } }
  /* Друзей с огоньком добавляем в контакты только по просьбе человека: иначе Telegram не даёт подписать имя */
  /* Новый вид огонька разойдётся по контактам сразу, не дожидаясь очередной проверки */
  async opRestyle() { if (this.d.stage === 'on') { this.lastSync = 0; this.full = true; await this.st.setAlarm(Date.now() + 300); } }
  async opAdd() {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') };
    const c = await this.client(); await this.loadPeers(); await this.warm(c); const { Api } = this.lib, r = await c.invoke(new Api.contacts.GetContacts({ hash: bigInt.zero })), have = new Set((r.users || []).map(u => Number(u.id))); let n = 0;
    for (const peer of this.peers.keys()) if (!have.has(peer) && n < 10) try { const u = await c.getEntity(peer); await c.invoke(new Api.contacts.AddContact({ id: u, firstName: u.firstName || $t('Друг'), lastName: u.lastName || '', phone: '', addPhonePrivacyException: false })); n++; await sleep(this.pause / 3); } catch (e) { console.warn('userbot add', e?.errorMessage || e?.message); }
    await this.tagAll(c); await this.save(); if (!n) return { fail: $t('Не нашли чат с другом. Напишите ему и попробуйте ещё раз.') };
  }
  async loadPeers() {
    const l = (await this.env.DB.prepare("SELECT * FROM flames WHERE (a=?1 OR b=?1) AND status='active'").bind(this.d.uid).all()).results;
    this.peers = new Map(l.map(f => [E.other(f, this.d.uid), f])); if (this.seen.size > 500) this.seen.clear();
  }
  /* Засчитывает только факт: кто и когда. Текст никуда не пишется */
  async mark(peer, out, date) {
    const f = this.peers.get(peer); if (!f) return;
    const k = peer + (out ? '>' : '<') + E.local(date * 1000, f.tz).day; if (this.seen.has(k)) return;
    const r = await E.mark(this.env, f, out ? this.d.uid : peer, date * 1000, 'userbot'); this.seen.add(k);
    if (r.completed) { await this.loadPeers(); this.lastSync = Math.min(this.lastSync, Date.now() - SYNC + 5000); }
  }
  async onMessage(m) {
    const peer = m.peerId?.userId && Number(m.peerId.userId);
    if (m.out && peer && parse(m.message)) await this.command(m, peer);
    if (peer && !m.offline && !m.viaBusinessBotId) await this.mark(peer, !!m.out, m.date);
  }
  async command(m, peer) {
    /* Если подключён и Business Mode, отвечает он: у него есть кнопки */
    const b = await E.bizOf(this.env, this.d.uid); if (b && JSON.parse(b.rights || '{}').can_reply) return;
    if (!await claim(this.env, this.d.uid, peer, m.date, m.message)) return;
    const r = await run(this.env, this.d.uid, peer, m.message, m.date);
    if (r) await this.c.editMessage(m.peerId, { message: m.id, text: `${r.text}

${r.label}: ${r.url}`, linkPreview: false, parseMode: false }); /* без разметки: имя друга не должно превратиться в ссылку */
  }
  /* Задания: считаем только вид сообщения. Помним последний номер, чтобы не посчитать дважды */
  async tally(peer, f, l) {
    const cur = this.d.cur ||= {}, last = cur[peer] || 0, today = E.local(Date.now(), f.tz).day, sum = { me: {}, peer: {} }, at = {};
    for (const m of l) {
      if (!m.date || m.id <= last || m.offline || m.viaBusinessBotId || E.local(m.date * 1000, f.tz).day !== today) continue;
      const w = m.out ? 'me' : 'peer', d = m.media?.document, a = d?.attributes || [], has = (n, t) => a.some(x => x.className === n && (!t || t(x)));
      const k = m.fwdFrom ? null : has('DocumentAttributeVideo', x => x.roundMessage) ? 'circle' : has('DocumentAttributeAudio') ? (has('DocumentAttributeAudio', x => x.voice) ? 'voice' : 'song') : m.media?.className === 'MessageMediaPhoto' ? 'photo' : null;
      sum[w].msg = (sum[w].msg || 0) + 1; if (k) sum[w][k] = (sum[w][k] || 0) + 1;
      const min = E.local(m.date * 1000, f.tz).min; if (min >= 300 && min < 600) at[w] = m.date; /* для «Доброго утра» */
    }
    const top = Math.max(last, ...l.map(m => m.id || 0)); if (top > last) { cur[peer] = top; await this.save(); }
    for (const w of ['me', 'peer']) if (sum[w].msg) await act(this.env, f, w === 'me' ? this.d.uid : peer, sum[w], at[w] ? at[w] * 1000 : Date.now(), 'u' + this.d.uid);
  }
  /* Сколько всего сообщений в чате и когда было первое: Telegram отдаёт это сам, тексты не читаем */
  async totals(c) {
    for (const [peer, f] of this.peers) {
      try {
        const e = await c.getInputEntity(peer), l = await c.getMessages(e, { limit: 100 }); await this.tally(peer, f, l); let since = f.tg_since;
        if (!since) since = ((await c.getMessages(e, { limit: 1, reverse: true }))[0]?.date || 0) * 1000 || null;
        if (l.total && (l.total !== f.tg_total || since !== f.tg_since)) await this.env.DB.prepare('UPDATE flames SET tg_total=?, tg_since=? WHERE id=?').bind(l.total, since, f.id).run();
      } catch (x) { if (DEAD.test(String(x?.errorMessage))) throw x; this.miss = String(x?.errorMessage || x?.message).slice(0, 80); }
      await sleep(this.pause / 6);
    }
  }
  /* Подстраховка: добираем сегодняшние сообщения, если соединение прерывалось */
  async count(c) {
    for (const [peer, f] of this.peers) {
      const today = E.local(Date.now(), f.tz).day; if (f.last_day >= today) continue;
      try { for (const m of [...await c.getMessages(await c.getInputEntity(peer), { limit: 100 })].reverse()) if (m.date && !m.offline && !m.viaBusinessBotId && E.local(m.date * 1000, f.tz).day >= today - 1 && E.local(m.date * 1000, f.tz).day > f.last_day) await this.mark(peer, !!m.out, m.date); } catch (e) { if (DEAD.test(String(e?.errorMessage))) throw e; }
      await sleep(this.pause / 6);
    }
  }
  /* «Аня» -> «Аня 🔥¹²» у контактов. Видит только владелец аккаунта */
  async tagAll(c, clear) {
    await this.loadPeers(); const { Api } = this.lib, r = await c.invoke(new Api.contacts.GetContacts({ hash: bigInt.zero })), have = new Set(), me = await E.getUser(this.env, this.d.uid), mine = this.d.mine ||= {}; let tagged = 0;
    for (const u of r.users || []) {
      const id = Number(u.id), f = this.peers.get(id); if (f) have.add(id);
      /* Чужие подписи не трогаем: снимаем огонёк только там, где ставили его сами */
      if (id === this.d.uid || (!f && !mine[id])) continue;
      const n = clear || !f ? 0 : f.last_day >= E.local(Date.now(), f.tz).day - 1 ? f.streak : 0; if (n) tagged++;
      const first = u.firstName || '', last = u.lastName || '', [nf, nl] = E.compose(first, last, n ? E.tagOf(n, me?.tag_num) : '', me?.tag_pos);
      if (n) mine[id] = 1; else delete mine[id];
      if (first === nf && last === nl) continue;
      await c.invoke(new Api.contacts.AddContact({ id: u, firstName: nf, lastName: nl, phone: u.phone || '', addPhonePrivacyException: false })); await sleep(this.pause);
    }
    const names = []; for (const id of this.peers.keys()) if (!have.has(id)) names.push((await E.getUser(this.env, id))?.first_name || $t('Без имени'));
    this.d.tagged = tagged; this.d.skipped = names.slice(0, 10);
  }
  /* Огонёк рядом с собственным именем, если Business Mode не подключён */
  async opName(b) {
    if (this.d.stage !== 'on') return { fail: $t('Сначала войдите.') };
    const c = await this.client(), me = await c.getMe(), [nf, nl] = E.compose(me.firstName, me.lastName, b.tag || '', b.pos, 'Seriychik');
    if (me.firstName !== nf || (me.lastName || '') !== nl) await c.invoke(new this.lib.Api.account.UpdateProfile({ firstName: nf, lastName: nl }));
    return { done: true };
  }
}
