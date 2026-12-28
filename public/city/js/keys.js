/* Своя клавиатура для чата. Клавиатура iPhone в Telegram всегда встаёт вертикально, а игра лежит на боку.
   Эта лежит вместе с игрой, поэтому телефон при наборе не переворачивают */
import { L as $t } from '../../lang.js';
import { Sound } from './sound.js';
import { WA } from './town.js';
const L = { ru: ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'], en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], de: ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß'], fr: ['azertyuiop', 'qsdfghjklm', 'wxcvbnéèà'] }, SYM = ['1234567890', '-/:;()₽€&@', '.,?!\'"+=*#'], EMO = ['😀😂🥰😎😭😡🤔😴🤩🥳', '❤️🔥👍👎🙏👋💪🎉✨💯', '🚗🏁⚽🎁🦙🐑🐒🌲❄️☀️'], HOLD = { е: 'ё', ь: 'ъ', e: 'é', a: 'à', u: 'ù', c: 'ç', s: 'ß', o: 'ö', i: 'î' };
const S = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, cut = s => [...new Intl.Segmenter('ru', { granularity: 'grapheme' }).segment(s)].map(x => x.segment);
export class Keys {
  /* o: input, send(), done(), native() */
  constructor(box, o) {
    this.o = o; const me = document.documentElement.lang || 'ru', b = this.box = document.createElement('div'); b.className = 'kbd'; b.hidden = true; box.append(b); this.set = [...new Set(me === 'en' ? ['en', 'ru'] : [me in L ? me : 'ru', 'en'])]; this.n = 0; this.mode = 'abc'; this.up = 1; this.P = new Map();
    b.addEventListener('pointerdown', e => { const k = e.target.closest('[data-k]'); e.preventDefault(); if (!k) return; this.P.set(e.pointerId, k); k.classList.add('dn'); this.down(k, e.pointerId); }); const off = e => { const k = this.P.get(e.pointerId); this.P.delete(e.pointerId); k?.classList.remove('dn'); clearTimeout(this.ht); clearInterval(this.rt); }; for (const n of ['pointerup', 'pointercancel']) addEventListener(n, off);
  }
  show(v) { this.box.hidden = !v; if (v) { this.mode = 'abc'; this.caps(); this.draw(); } else { this.P.clear(); clearTimeout(this.ht); clearInterval(this.rt); } }
  caps() { this.up = /(^|[.!?]\s+)$/.test(this.o.input.value) ? 1 : 0; }
  draw() {
    const R = this.mode === 'abc' ? L[this.set[this.n]] : this.mode === 'sym' ? SYM : EMO, big = c => this.mode === 'abc' && this.up ? c.toUpperCase() : c, key = c => `<button type="button" data-k="${c.replace(/"/g, '&quot;')}">${big(c)}</button>`, F = (k, h, n, w, x = '') => `<button type="button" class="fn ${x}" data-k="${k}" aria-label="${n}" style="flex-grow:${w}">${h}</button>`;
    this.box.innerHTML = R.map((r, i) => `<div>${i === 2 ? this.mode === 'abc' ? F('#up', S('<path d="M12 4l8 8.500h-4.500V20h-7v-7.500H4z"/>'), $t('Заглавные'), 1.4, this.up ? 'on' : '') : '' : ''}${cut(r).map(key).join('')}${i === 2 ? F('#del', S('<path d="M9 5h11.500v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>'), $t('Стереть'), 1.4) : ''}</div>`).join('') + `<div>${F('#sym', this.mode === 'sym' ? $t('АБВ') : '123', '123', 1.3)}${F('#emo', this.mode === 'emo' ? $t('АБВ') : '😀', $t('Смайлики'), 1.1)}${F('#lang', this.set[this.n].toUpperCase(), $t('Язык'), 1.1)}${key(',')}<button type="button" class="sp" data-k=" " aria-label="${$t('Пробел')}"></button>${key('.')}${key('?')}${F('#sys', S('<rect x="7" y="3" width="10" height="18" rx="2.200"/><path d="M11 18h2"/>'), $t('Клавиатура телефона'), 1)}${F('#hide', S('<path d="M5 9l7 7 7-7"/>'), $t('Убрать клавиатуру'), 1)}${F('#go', S('<path d="M12 20V5M5.500 11.500L12 5l6.500 6.500"/>'), $t('Отправить'), 1.5, 'go')}</div>`;
  }
  down(b, id) {
    const k = b.dataset.k, i = this.o.input; try { WA?.HapticFeedback?.selectionChanged(); } catch { } if (k[0] !== '#' || k === '#') { this.put(k); const h = this.mode === 'abc' && HOLD[k]; clearTimeout(this.ht); if (h) this.ht = setTimeout(() => { if (!this.P.has(id)) return; const u = i.value.slice(-1) !== i.value.slice(-1).toLowerCase(); i.value = i.value.slice(0, -1); this.put(u ? h.toUpperCase() : h, 1); }, 380); return; }
    if (k === '#del') { const d = () => { i.value = cut(i.value).slice(0, -1).join(''); this.sync(); }; d(); clearInterval(this.rt); clearTimeout(this.ht); this.ht = setTimeout(() => { this.rt = setInterval(d, 70); }, 380); }
    if (k === '#up') { this.up = this.up ? 0 : 1; this.draw(); } if (k === '#sym') { this.mode = this.mode === 'sym' ? 'abc' : 'sym'; this.draw(); } if (k === '#emo') { this.mode = this.mode === 'emo' ? 'abc' : 'emo'; this.draw(); } if (k === '#lang') { this.n = (this.n + 1) % this.set.length; this.mode = 'abc'; this.draw(); }
    if (k === '#go') { this.o.send(); this.sync(); } if (k === '#hide') this.o.done(); if (k === '#sys') this.o.native();
  }
  put(c, raw) { const i = this.o.input; if (this.mode === 'abc' && this.up && !raw) c = c.toUpperCase(); if (i.value.length + c.length <= i.maxLength) i.value += c; else Sound.no(); this.sync(); }
  /* После первой буквы — строчные, после точки — снова заглавная. Клавиши при этом не пересоздаём: иначе теряется нажатие */
  sync() { const u = this.up; this.caps(); if (u !== this.up && this.mode === 'abc') { for (const b of this.box.querySelectorAll('[data-k]:not(.fn):not(.sp)')) b.textContent = this.up ? b.dataset.k.toUpperCase() : b.dataset.k; this.box.querySelector('[data-k="#up"]')?.classList.toggle('on', !!this.up); } this.o.show(); }
}
