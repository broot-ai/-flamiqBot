/* Видео по частям: айфон просит ролик кусками и без них не играет. Файл не держим в памяти, лишнее пропускаем */
export async function film(env, req, name) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || ''), url = `${env.PUBLIC_URL}/film/${name}.mp4`;
  const r = await env.ASSETS.fetch(new Request(url, { headers: range ? { range: range[0] } : {} })); if (!r.ok) return new Response('no', { status: 404 });
  const h = new Headers({ 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' });
  for (const k of ['content-length', 'content-range', 'etag']) if (r.headers.has(k)) h.set(k, r.headers.get(k));
  const size = SIZES[name]; if (r.status === 206 || !range) { if (!range) h.set('content-length', String(size)); return new Response(r.body, { status: r.status, headers: h }); }
  const a = Number(range[1]), b = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1); if (a > b) { await r.body?.cancel(); return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } }); }
  h.set('content-range', `bytes ${a}-${b}/${size}`); h.set('content-length', String(b - a + 1)); const from = r.body.getReader(); let at = 0;
  const cut = new ReadableStream({ async pull(c) { for (;;) { const { done, value } = await from.read(); if (done) return c.close(); const s = at, e = at += value.length; if (e <= a) continue; c.enqueue(value.subarray(Math.max(0, a - s), Math.min(value.length, b + 1 - s))); if (e > b) { c.close(); await from.cancel(); } return; } }, cancel: () => from.cancel() });
  return new Response(globalThis.FixedLengthStream ? cut.pipeThrough(new FixedLengthStream(b - a + 1)) : cut, { status: 206, headers: h });
}
export const SIZES = { gorod: 14202064 };
