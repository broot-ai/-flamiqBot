/* Настроение Серийчика: модель поведения персонажа, не «настоящие чувства». Меняется от разговоров и времени суток, само возвращается к спокойному */
const get = async (env, k) => (await env.DB.prepare('SELECT v FROM meta WHERE k=?').bind(k).first())?.v, HALF = 90 * 6e4;
export const FEELS = { joy: 'радость', curious: 'любопытство', wow: 'удивление', calm: 'спокойствие', annoyed: 'раздражение', excited: 'воодушевление', tired: 'усталость', shy: 'смущение', care: 'сопереживание' };
const STYLE = { joy: 'пиши живее и веселее', curious: 'можешь спросить что-то интересное', wow: 'можно коротко удивиться', calm: 'спокойно и ровно', annoyed: 'чуть язвительнее и короче, но без грубости', excited: 'энергично, можно развить тему', tired: 'коротко и лениво', shy: 'немного неловко и мило', care: 'мягко и внимательно, без шуток' };
export async function mood(env, now = Date.now()) {
  const m = JSON.parse(await get(env, 'soulmood') || '{}'), k = .5 ** ((now - (m.ts || 0)) / HALF), v = {}; for (const f of Object.keys(FEELS)) v[f] = (m.v?.[f] || 0) * k; const h = new Date(now + 3 * 36e5).getUTCHours(); if (h >= 23 || h < 7) v.tired += .5; v.calm += .35; return v;
}
export const top = v => Object.entries(v).sort((a, b) => b[1] - a[1])[0][0];
export async function feel(env, f, now = Date.now()) { if (!Object.hasOwn(FEELS, f)) return; const v = await mood(env, now); v.calm -= .35; v[f] = Math.min(1.5, Math.max(0, v[f]) + .4); await env.DB.prepare("INSERT INTO meta(k,v) VALUES('soulmood',?1) ON CONFLICT(k) DO UPDATE SET v=?1").bind(JSON.stringify({ ts: now, v: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.round(Math.max(0, x) * 100) / 100])) })).run(); }
/* own — что вызвал именно этот человек, действует два часа */
export const line = (v, own, now = Date.now()) => { const [f, ts] = String(own || '').split('|'), mine = Object.hasOwn(FEELS, f) && now - Number(ts) < 72e5 ? f : null, t = top(v); return `Сейчас у тебя ${FEELS[t]}: ${STYLE[t]}.${mine && mine !== t ? ` К этому человеку сейчас ${FEELS[mine]}: ${STYLE[mine]}.` : ''} Вслух о настроении не объявляй.`; };
