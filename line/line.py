"""Телефон Серийчика. Держит один звонок Telegram: шлёт звук Серийчика, слушает собеседника и отдаёт готовые фразы.
Работает в отдельном контейнере. Ключей входа сюда не передают: только одноразовый ключ этого звонка.
Звук нигде не сохраняется и не пишется в журнал: фраза лежит в памяти, пока её не распознают."""
import asyncio, base64, collections, io, json, os, socket, struct, time, wave
from aiohttp import web, WSMsgType
import webrtcvad
from ntgcalls import (NTgCalls, MediaDescription, AudioDescription, MediaSource, StreamMode, StreamDevice, FrameData, VideoRotation, DhConfig, RTCServer)

b64 = lambda b: base64.b64encode(bytes(b)).decode()
un = base64.b64decode
OUT, IN = 48000, 16000
CHUNK = OUT // 100 * 2              # 10 мс нашего звука
SILENCE = bytes(CHUNK)
HUSH, LONG = 55, 1500               # 0,55 с тишины — фраза закончена; 15 с — самая длинная фраза

class Ear:
    """Делит звук собеседника на фразы"""
    def __init__(self, event, playing):
        self.vad = webrtcvad.Vad(2); self.event = event; self.playing = playing
        self.last = collections.deque(maxlen=30); self.pre = collections.deque(maxlen=35); self.buf = None; self.voiced = self.quiet = 0
    def feed(self, f):
        if len(f) != 320: return
        v = self.vad.is_speech(f, IN); self.last.append(v)
        if self.buf is None:
            self.pre.append(f); need = 24 if self.playing() else 12      # чтобы перебить Серийчика, говорить надо увереннее
            if sum(self.last) >= need:
                self.buf = list(self.pre); self.voiced = sum(self.last); self.quiet = 0; self.event({'t': 'start'})
            return
        self.buf.append(f); self.voiced += v; self.quiet = 0 if v else self.quiet + 1
        if self.quiet >= HUSH or len(self.buf) >= LONG:
            b, n = self.buf, self.voiced; self.buf = None; self.last.clear(); self.pre.clear()
            if n < 18: return self.event({'t': 'noise'})
            o = io.BytesIO()
            with wave.open(o, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(IN); w.writeframes(b''.join(b))
            self.event({'t': 'heard', 'wav': b64(o.getvalue()), 'sec': round(len(b) / 100, 1)})

class Call:
    def __init__(self, ws):
        self.ws = ws; self.loop = asyncio.get_running_loop(); self.q = asyncio.Queue(); self.rt = NTgCalls(); self.id = 1
        self.play = bytearray(); self.on = False; self.dead = False; self.tasks = []; self.sig = []; self.linked = False
        self.ear = Ear(self.out, lambda: len(self.play) > 0)
        self.rt.on_signaling_data(lambda c, d: self.out({'t': 'sig', 'd': b64(d)}))
        self.rt.on_connection_change(lambda c, i: self.loop.call_soon_threadsafe(self.state, i.state.name))
        self.rt.on_frames(self.frames)
        self.tasks.append(asyncio.create_task(self.pump()))
    def out(self, x): self.loop.call_soon_threadsafe(self.q.put_nowait, x)
    async def pump(self):
        while True: await self.ws.send_str(json.dumps(await self.q.get()))
    def frames(self, c, mode, dev, l):
        if mode == StreamMode.PLAYBACK and self.on:
            for f in l: self.loop.call_soon_threadsafe(self.ear.feed, bytes(f.data))
    def state(self, s):
        self.out({'t': 'state', 's': s})
        if s == 'CONNECTED' and not self.on: self.on = True; self.tasks.append(asyncio.create_task(self.speak()))
    async def init(self, m):
        d = lambda r: MediaDescription(microphone=AudioDescription(MediaSource.EXTERNAL, r, 1, '', True), speaker=None, camera=None, screen=None)
        await self.rt.create_p2p_call(self.id)
        await self.rt.set_stream_sources(self.id, StreamMode.CAPTURE, d(OUT)); await self.rt.set_stream_sources(self.id, StreamMode.PLAYBACK, d(IN))
        # gah пришёл — звонят нам, отвечаем своим gb. Его нет — звоним мы: отдаём отпечаток своего ключа
        own = not m.get('gah'); key = await self.rt.init_exchange(self.id, DhConfig(m['g'], un(m['p']), un(m['random'])), None if own else un(m['gah'])); p = NTgCalls.get_protocol()
        self.out({'t': 'gah' if own else 'gb', 'gah' if own else 'gb': b64(key), 'protocol': {'min': p.min_layer, 'max': p.max_layer, 'p2p': p.udp_p2p, 'reflector': p.udp_reflector, 'versions': p.library_versions}})
    async def taken(self, m):
        """Собеседник снял трубку: считаем общий ключ и отдаём свою половину"""
        a = await self.rt.exchange_keys(self.id, un(m['gb']), 0); self.out({'t': 'ga', 'ga': b64(a.g_a_or_b), 'fp': str(a.key_fingerprint)})
    async def go(self, m):
        if m.get('ga'): await self.rt.exchange_keys(self.id, un(m['ga']), int(m['fp']))
        l = [RTCServer(int(s['id']), s['ip'], s.get('ip6') or '', s['port'], s.get('user'), s.get('pass'), bool(s.get('turn')), bool(s.get('stun')), bool(s.get('tcp')), un(s['tag']) if s.get('tag') else None) for s in m['servers']]
        await self.rt.connect_p2p(self.id, l, m['versions'], bool(m.get('p2p')), m.get('custom')); self.linked = True
        for d in self.sig: await self.signal(d)
        self.sig = []
    async def signal(self, d):
        if not self.linked: return self.sig.append(d)
        await self.rt.send_signaling_data(self.id, un(d))
    async def speak(self):
        """Ровно 100 кусочков звука в секунду: речь, а когда говорить нечего — тишина"""
        t = time.monotonic(); was = False; f = FrameData(0, VideoRotation.VIDEO_ROTATION_0, 0, 0)
        while not self.dead:
            c = SILENCE
            if self.play:
                c = bytes(self.play[:CHUNK]).ljust(CHUNK, b'\0'); del self.play[:CHUNK]; was = True
            elif was: was = False; self.out({'t': 'done'})
            try: await self.rt.send_external_frame(self.id, StreamDevice.MICROPHONE, c, f)
            except Exception as e: self.out({'t': 'state', 's': 'FAILED', 'e': type(e).__name__}); return
            t += .01; w = t - time.monotonic()
            if w > 0: await asyncio.sleep(w)
            elif w < -.5: t = time.monotonic()
    async def close(self):
        self.dead = True
        for x in self.tasks: x.cancel()
        try: await self.rt.stop(self.id)
        except Exception: pass

busy = None
async def ws(req):
    global busy
    s = web.WebSocketResponse(max_msg_size=8 << 20, heartbeat=20); await s.prepare(req)
    if busy: await busy.close()
    c = busy = Call(s)
    try:
        async for m in s:
            if m.type == WSMsgType.BINARY: c.play += m.data; continue
            if m.type != WSMsgType.TEXT: break
            x = json.loads(m.data); k = x['t']
            try:
                if k == 'init': await c.init(x)
                elif k == 'taken': await c.taken(x)
                elif k == 'go': await c.go(x)
                elif k == 'sig': await c.signal(x['d'])
                elif k == 'cut': c.play.clear()
                elif k == 'bye': break
            except Exception as e: c.out({'t': 'err', 'at': k, 'e': (type(e).__name__ + ' ' + str(e))[:160]})
    finally:
        await c.close()
        if busy is c: busy = None
    return s

def stun(host, port):
    """Пропускает ли сеть UDP: обычный вопрос «какой у меня адрес»"""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(3); t = time.time()
    try: s.sendto(struct.pack('!HHI', 1, 0, 0x2112A442) + os.urandom(12), (host, port)); return {'ok': len(s.recvfrom(500)[0]) > 0, 'ms': round((time.time() - t) * 1000)}
    except Exception as e: return {'ok': False, 'e': type(e).__name__ + ' ' + str(e)[:60]}
    finally: s.close()
async def net(req): return web.json_response({h: await asyncio.to_thread(stun, h, p) for h, p in (('stun.cloudflare.com', 3478), ('stun.l.google.com', 19302), ('stun1.l.google.com', 3478))})

app = web.Application(); app.add_routes([web.get('/', lambda r: web.json_response({'ok': True, 'busy': bool(busy)})), web.get('/ws', ws), web.post('/net', net)])
if __name__ == '__main__': web.run_app(app, host='0.0.0.0', port=int(os.environ.get('PORT', 8080)), print=None, access_log=None)
