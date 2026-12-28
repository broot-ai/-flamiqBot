/* Общий мир: всё, что движется само, считается от часов города. Поэтому у всех игроков оно в одном и том же месте */
const PI = Math.PI, hyp = Math.hypot, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* Случайное число, одинаковое у всех */
export const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/* Место касания внутри элемента. Игра может лежать на боку, тогда оси меняются местами: [x, y, ширина, высота] */
/* Как лежит игра в окне: 0 — обычно, 1 — верхом вправо, -1 — верхом влево */
export const turned = () => ({ 1: 1, 2: -1 })[document.querySelector('#g')?.dataset.rot] || 0;
export const spot = (e, el) => { const r = el.getBoundingClientRect(); const q = turned(); return q ? q < 0 ? [r.bottom - e.clientY, e.clientX - r.left, r.height, r.width] : [e.clientY - r.top, r.right - e.clientX, r.height, r.width] : [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
export const side = e => { const q = turned(); return q ? e.clientY * q : e.clientX; };
/* Маршрут по кругу: точки, скорость, стоянки. at(t) — где быть в момент t */
export function route(P, v, wait, seed = 0) {
  const n = P.length, L = P.map((p, i) => { const q = P[(i + 1) % n], d = hyp(q[0] - p[0], q[1] - p[1]); return { p, q, d, w: wait[0] + hash(seed, i) * wait[1], t: d / v, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]) }; }), C = L.reduce((a, l) => a + l.w + l.t, 0) || 1, off = hash(seed, 99) * C;
  return t => { let u = ((t + off) % C + C) % C; for (const l of L) { if (u < l.w) return [l.p[0], l.p[1], 0, l.yaw]; u -= l.w; if (u < l.t) { const k = u / (l.t || 1); return [l.p[0] + (l.q[0] - l.p[0]) * k, l.p[1] + (l.q[1] - l.p[1]) * k, v, l.yaw]; } u -= l.t; } return [L[0].p[0], L[0].p[1], 0, L[0].yaw]; };
}
/* Идти за своим местом в маршруте. Кого задержали, тот потом догоняет, и у всех снова одинаково. Возвращает скорость */
export function follow(o, g, dt, top, turn = 4) {
  const dx = g[0] - o.x, dz = g[1] - o.z, d = hyp(dx, dz); if (d > 30) { o.x = g[0]; o.z = g[1]; o.yaw = g[3]; return g[2]; }
  if (d < .02 + g[2] * dt * 1.5) { o.x = g[0]; o.z = g[1]; if (g[2]) o.yaw += wrap(g[3] - o.yaw) * Math.min(1, dt * turn); return g[2]; }
  const v = Math.min(top, g[2] + d * 1.2 + .25); o.yaw += wrap(Math.atan2(dx, dz) - o.yaw) * Math.min(1, dt * turn); const s = Math.min(d, v * dt); o.x += dx / d * s; o.z += dz / d * s; return v;
}
void PI; void clamp;
