/* Телефон Серийчика в городе: кто кому звонит и кто при этом кого слышит.
   Звонят только друзьям по огоньку. Без громкой связи собеседника слышит один звонящий. С громкой его слышат все, кто стоит рядом,
   а он слышит их, как в обычной жизни */
export const RING = 30e3, LOUD = 12, HEARS = 8;
export class Phones {
  constructor(city) { this.c = city; }
  pal(p, o) { return p.pa.includes(o.uid) || o.pa.includes(p.uid); }
  /* Что видят остальные: телефон в руке, селфи, разговор. w — чей голос идёт из динамика */
  seen(p) { const k = p.call; return k?.st === 'on' ? { m: k.loud ? 5 : 4, ...(k.loud && { w: k.w }) } : p.ph || null; }
  show(p) { this.c.keep(p); this.c.all({ t: 'ph', id: p.id, p: this.seen(p) }, p); }
  tell(p, why) { const k = p.call; this.c.send(p, k ? { t: 'call', st: k.st, w: k.w, at: k.at, loud: k.loud ? 1 : 0 } : { t: 'call', st: 0, why }); }
  op(p, [, op, a, b], now) {
    const c = this.c, k = p.call, o = k && c.P.get(k.w);
    if (op === 'st') { const m = Number.isInteger(a) && a > 0 && a < 4 ? a : 0, s = Number.isInteger(b) && b > 0 && b < 9 ? b : 0, q = m ? { m, ...(s && { s }) } : null; if (JSON.stringify(q) === JSON.stringify(p.ph || null)) return; p.ph = q; if (k?.st !== 'on') this.show(p); else c.keep(p); return; }
    if (op === 'ring') {
      const x = c.P.get(a); if (!x || x === p) return this.tell(p, 'gone'); if (k) return; if (p.mute > now) return c.note(p, 'Вам закрыли чат, поэтому звонить пока нельзя.'); if (!this.pal(p, x)) return c.note(p, 'Звонить можно только друзьям по огоньку.');
      /* отказали или не ответили: сразу названивать нельзя */ if (now - (p.rt || 0) < 2500 || (p.rno ||= {})[x.uid] > now) return this.tell(p, 'later'); p.rt = now; if (x.call) return this.tell(p, 'busy');
      p.call = { w: x.id, st: 'out', at: now }; x.call = { w: p.id, st: 'in', at: now }; c.keep(p); c.keep(x); this.tell(p); this.tell(x); return;
    }
    if (!k || !o) return; if (op === 'yes' && k.st === 'in') { if (p.mute > now) return this.end(p, 'no'); for (const x of [p, o]) { x.call.st = 'on'; x.call.at = now; this.tell(x); this.show(x); } return; }
    if (op === 'no' && k.st === 'in') { (o.rno ||= {})[p.uid] = now + 20e3; return this.end(p, 'no'); }
    if (op === 'end') return this.end(p, k.st === 'out' ? 'miss' : 'end');
    if (op === 'loud' && k.st === 'on') { const v = a ? 1 : 0; if (v === (k.loud || 0)) return; k.loud = v; this.tell(p); this.show(p); c.send(o, { t: 'loud', on: v }); this.cut(); }
  }
  end(p, why) { const k = p.call, o = k && this.c.P.get(k.w); if (!k) return; p.call = null; this.tell(p, why); if (this.c.P.get(p.id) === p) this.show(p); if (o?.call?.w === p.id) { o.call = null; this.tell(o, why); this.show(o); } this.cut(); }
  /* Разговор кончился или выключили громкую: лишних сразу перестаём передавать */
  cut() { const v = this.c.voice; v.swept = 0; const r = v.tick(this.c.now()).catch(e => console.warn('city', e.message)); this.c.ctx.waitUntil?.(r); }
  gone(p) { if (p.call) this.end(p, 'gone'); }
  tick(now) { for (const p of this.c.P.values()) if (p.call?.st === 'out' && now - p.call.at > RING) { (p.rno ||= {})[this.c.P.get(p.call.w)?.uid] = now + 8e3; this.end(p, 'miss'); } }
  get ringing() { for (const p of this.c.P.values()) if (p.call && p.call.st !== 'on') return true; return false; }
  /* Слышит ли p голос o через телефон, свой или чужой */
  link(p, o, more = 0) {
    if (p.call?.st === 'on' && p.call.w === o.id) return true; const near = (a, b, r) => a.p && b.p && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < r + more && Math.abs(a.p[1] - b.p[1]) < 6;
    for (const x of this.c.P.values()) if (x !== p && x.call?.st === 'on' && x.call.loud && x.call.w === o.id && near(p, x, LOUD)) return true;
    if (p.call?.st === 'on') { const x = this.c.P.get(p.call.w); if (x?.call?.loud && x !== o && near(o, x, HEARS)) return true; } return false;
  }
}
