"""Студия Серийчика: голос, говорящие кружочки, разбор чужих видео.
Работает в отдельном контейнере без выхода в интернет. Ничего не хранит и не пишет в журнал ни текст, ни звук."""
import base64, glob, io, json, os, re, subprocess, tempfile, threading, wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

VOICE = os.environ.get('VOICE', '/voice/ru_RU-dmitri-medium.onnx')
FACES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces')
UP = 1.36            # насколько голос выше обычного: так звучит маленький огонёк
FPS = 30
LOCK = threading.Lock()
_voice = None

def voice():
    global _voice
    if _voice is None: _voice = PiperVoice.load(VOICE)
    return _voice

def run(args, data=None, t=60):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', *args], input=data, capture_output=True, timeout=t)
    if p.returncode: raise RuntimeError('ffmpeg ' + p.stderr.decode(errors='ignore')[-200:])
    return p.stdout

def speak(text):
    """Текст → звук 48 кГц моно. Говорим медленнее, потом поднимаем тон: темп остаётся живым"""
    b = io.BytesIO()
    with LOCK, wave.open(b, 'wb') as w: voice().synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=1.22, noise_scale=.75, noise_w_scale=.9))
    with wave.open(io.BytesIO(b.getvalue())) as w: rate = w.getframerate()
    raw = run(['-i', 'pipe:0', '-af', f'asetrate={int(rate * UP)},aresample=48000,highpass=f=110,equalizer=f=3200:t=h:w=1800:g=3,acompressor=threshold=-18dB:ratio=3:attack=6:release=90,alimiter=limit=0.9,adelay=120,apad=pad_dur=0.25', '-f', 's16le', '-ac', '1', '-ar', '48000', 'pipe:1'], b.getvalue())
    x = np.frombuffer(raw, np.int16); top = np.abs(x).max() or 1
    return (x * min(4, 29000 / top)).astype(np.int16)

def ogg(x):
    return run(['-f', 's16le', '-ar', '48000', '-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', '40k', '-application', 'voip', '-f', 'ogg', 'pipe:1'], x.tobytes())

def bars(x, n=100):
    """Рисунок волны для голосового: сто столбиков по пять бит"""
    v = np.array([np.sqrt((c.astype(float) ** 2).mean()) if len(c) else 0 for c in np.array_split(x, n)]); v = np.clip(v / (v.max() or 1) * 31, 0, 31).astype(int)
    bits = ''.join(format(i, '05b')[::-1] for i in v); return bytes(int(bits[i:i + 8].ljust(8, '0')[::-1], 2) for i in range(0, len(bits), 8))

def mouths(x, n):
    """Насколько открыт рот в каждом кадре: 0 закрыт … 3 широко"""
    k = 48000 // FPS; e = np.array([np.sqrt((x[i * k:(i + 1) * k].astype(float) ** 2).mean()) if len(x[i * k:(i + 1) * k]) else 0 for i in range(n)])
    e = e / (np.percentile(e, 95) or 1); m = np.digitize(e, [.10, .38, .72])
    for i in range(1, n):      # рот не прыгает через состояние
        if abs(int(m[i]) - int(m[i - 1])) > 2: m[i] = m[i - 1] + (2 if m[i] > m[i - 1] else -2)
    return m

_scene = {}

def scene(k):
    """Место съёмки: круг из кадров и отдельно губы для каждого кадра. В памяти держим одно последнее"""
    names = sorted(os.listdir(FACES))
    if k not in names: k = names[0]
    if k not in _scene:
        d = os.path.join(FACES, k); p = json.load(open(d + '/pos.json')); w, h, n = p['w'], p['h'], p['n']
        raw = lambda f, W, H: np.frombuffer(run(['-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']), np.uint8).reshape(-1, H, W, 3)
        e = lambda s: np.clip(np.minimum(np.arange(s), np.arange(s)[::-1]) / 7, 0, 1); m = (e(h)[:, None] * e(w)[None, :])[..., None].astype(np.float32)
        _scene.clear(); _scene[k] = (raw(d + '/base.mp4', 400, 400)[:n], raw(d + '/mouth.mp4', w * 3, h)[:n], p, m)
    return _scene[k]

def note(x, k):
    with LOCK: base, lips, p, mask = scene(k)
    n = min(FPS * 59, int(np.ceil(len(x) / 48000 * FPS))); m = mouths(x, n); N, w, h = len(base), p['w'], p['h']; at = int(abs(int(x[::997].astype(np.int64).sum()))) % N   # каждый раз начинаем с другого места круга
    with tempfile.TemporaryDirectory() as t:
        with open(t + '/a.raw', 'wb') as f: f.write(x.tobytes())
        e = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '400x400', '-framerate', str(FPS), '-i', 'pipe:0', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', t + '/a.raw', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart', '-y', t + '/o.mp4'], stdin=subprocess.PIPE)
        for i in range(n):
            f = (at + i) % N; q = base[f]
            if m[i]:
                q = q.copy(); a, b = p['at'][f]; s = q[b:b + h, a:a + w]; l = lips[f][:, (m[i] - 1) * w:m[i] * w]; q[b:b + h, a:a + w] = (s * (1 - mask) + l * mask).astype(np.uint8)
            e.stdin.write(q.tobytes())
        e.stdin.close()
        if e.wait(90): raise RuntimeError('ffmpeg note')
        return open(t + '/o.mp4', 'rb').read(), n / FPS

def look(data):
    """Чужое видео: три кадра и звук. Файл удаляется сразу"""
    with tempfile.TemporaryDirectory() as t:
        with open(t + '/v', 'wb') as f: f.write(data)
        p = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', t + '/v'], capture_output=True, timeout=20)
        try: s = float(p.stdout or 0)
        except ValueError: s = 0
        out = []
        for q in ([.15, .5, .85] if s > 2 else [.3]):
            try: out.append(base64.b64encode(run(['-ss', f'{s * q:.2f}', '-i', t + '/v', '-frames:v', '1', '-vf', "scale='min(640,iw)':-2", '-q:v', '5', '-f', 'mjpeg', 'pipe:1'], t=30)).decode())
            except Exception: pass
        try: a = base64.b64encode(run(['-i', t + '/v', '-t', '60', '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', '-f', 'mp3', 'pipe:1'], t=40)).decode()
        except Exception: a = ''
        return {'sec': s, 'frames': [x for x in out if x], 'audio': a}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body): b = json.dumps(body).encode(); self.send_response(code); self.send_header('content-type', 'application/json'); self.send_header('content-length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self): self.send(200, {'ok': True, 'scenes': sorted(os.listdir(FACES))})
    def do_POST(self):
        n = int(self.headers.get('content-length') or 0)
        if n > 21_000_000: return self.send(413, {'error': 'big'})
        try:
            data = self.rfile.read(n)
            if self.path == '/look': return self.send(200, look(data))
            b = json.loads(data); text = re.sub(r'\s+', ' ', str(b.get('text', ''))).strip()[:600]
            if not re.search(r'\w', text): return self.send(400, {'error': 'text'})
            x = speak(text); r = {'sec': round(len(x) / 48000, 2)}
            if self.path == '/note': v, s = note(x, b.get('scene')); r.update(sec=round(s, 2), mp4=base64.b64encode(v).decode())
            else: r.update(ogg=base64.b64encode(ogg(x)).decode(), wave=base64.b64encode(bars(x)).decode())
            self.send(200, r)
        except Exception as e: self.send(500, {'error': type(e).__name__ + ' ' + str(e)[:160]})

if __name__ == '__main__':
    threading.Thread(target=voice, daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0', int(os.environ.get('PORT', 8080))), H).serve_forever()
