/* Сокет Cloudflare в том виде, которого ждёт GramJS */
export async function socketClass() {
  const { connect } = await import('cloudflare:sockets');
  return class CfSocket {
    constructor() { this.buf = Buffer.alloc(0); this.closed = true; this.wake = null; }
    async connect(port, ip) {
      this.buf = Buffer.alloc(0); this.sock = connect({ hostname: ip, port }, { secureTransport: 'off', allowHalfOpen: false });
      let t; await Promise.race([this.sock.opened, new Promise((_, no) => { t = setTimeout(() => no(new Error('Telegram не ответил')), 10000); })]).finally(() => clearTimeout(t));
      this.closed = false; this.w = this.sock.writable.getWriter(); this.pump(this.sock); return this;
    }
    async pump(sock) {
      const r = sock.readable.getReader();
      try { for (;;) { const { value, done } = await r.read(); if (done || this.sock !== sock) break; this.buf = this.buf.length ? Buffer.concat([this.buf, value]) : Buffer.from(value); this.wake?.(); } } catch {}
      if (this.sock === sock) { this.closed = true; this.wake?.(); }
    }
    async wait() { while (!this.buf.length) { if (this.closed) throw new Error('NetSocket was closed'); await new Promise(r => { this.wake = r; }); this.wake = null; } }
    async read(n) { await this.wait(); const x = this.buf.subarray(0, n); this.buf = this.buf.subarray(n); return x; }
    async readExactly(n) { const a = []; while (n > 0) { const x = await this.read(n); a.push(x); n -= x.length; } return Buffer.concat(a); }
    async readAll() { await this.wait(); const x = this.buf; this.buf = Buffer.alloc(0); return x; }
    write(d) { if (this.closed) throw new Error('NetSocket was closed'); this.w.write(d).catch(() => { this.closed = true; this.wake?.(); }); }
    async close() { this.closed = true; this.wake?.(); try { await this.sock?.close(); } catch {} }
    toString() { return 'CfSocket'; }
  };
}
