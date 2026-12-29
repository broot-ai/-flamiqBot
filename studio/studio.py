"""Студия Серийчика: голос, говорящие кружочки, разбор чужих видео.
Работает в отдельном контейнере без выхода в интернет. Ничего не хранит и не пишет в журнал ни текст, ни звук."""
import base64, glob, io, json, os, re, subprocess, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import numpy as np

VOICE = os.environ.get('VOICE', '/voice')
FACES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces')
FPS = 30
LOCK = threading.Lock()
_voice = None
# Голоса на выбор: номер в модели, насколько поднять тон, темп. Темп вместе с паузами около 3,7 слога в секунду, как в спокойном разговоре
VOICES = {'1': (5, 1.18, 1.02), '2': (2, 1.10, 1.08), '3': (3, 1.0, .90), '4': (8, 1.26, .97)}

def voice():
    """Модель голоса и программа ударений. Обе грузятся один раз, при старте"""
    global _voice
    with LOCK:
        if _voice is None:
            import sherpa_onnx as so
            from silero_stress import load_accentor
            f = lambda n: os.path.join(VOICE, n)
            m = so.OfflineTtsSupertonicModelConfig(duration_predictor=f('duration_predictor.int8.onnx'), text_encoder=f('text_encoder.int8.onnx'), vector_estimator=f('vector_estimator.int8.onnx'), vocoder=f('vocoder.int8.onnx'), tts_json=f('tts.json'), unicode_indexer=f('unicode_indexer.bin'), voice_style=f('voice.bin'))
            _voice = (so, so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m, num_threads=max(1, os.cpu_count() or 1)))), load_accentor())
    return _voice

VOW = '[аеёиоуыэюя]'
# Слова, где программа ударений ошибается, и чужие слова русскими буквами
FIX = [(r'^(сер)и(йчик)', r'\1+и\2'), (r'^(замор)о(з(?:к|ок))', r'\1+о\2'), (r'^(подел)и(тесь|сь)', r'\1+и\2')]
SAY = {'telegram': 'телеграм', 'premium': 'премиум', 'seriychik': 'Серийчик', 'seriychikapp': 'Серийчик', 'ai': 'и-и', 'ии': 'и-и', 'mini': 'мини', 'app': 'апп', 'ok': 'окей', 'iphone': 'айфон'}

def words(t):
    """Цифры и латиница → русские слова: иначе голос читает их как попало"""
    from num2words import num2words
    n = lambda x: num2words(int(x), lang='ru')
    t = re.sub(r'\b([01]?\d|2[0-3]):([0-5]\d)\b', lambda m: n(m[1]) + ' ' + ('ноль-ноль' if m[2] == '00' else ('ноль ' if m[2][0] == '0' else '') + n(m[2])), t)
    t = re.sub(r'(\d+)\s*%', lambda m: m[1] + ' процентов', t); t = re.sub(r'\d{1,9}', lambda m: n(m[0]), t)
    return re.sub(r'[A-Za-z]+|\bИИ\b', lambda m: SAY.get(m[0].lower(), m[0]), t)

def stress(t, ac):
    """Ударение над каждым словом. У слов в один слог и слов с «ё» пометка не нужна"""
    def one(m):
        s = m[0]; b = s.replace('+', '')
        for a, c in FIX:
            if re.match(a, b, re.I): s = re.sub(a, c, b, flags=re.I); break
        return b if 'ё' in b.lower() or len(re.findall(VOW, b, re.I)) < 2 else re.sub(r'\+(.)', lambda q: q[1] + '\u0301', s).replace('+', '')
    return re.sub(r'[а-яё+]+', one, ac(t), flags=re.I)

def run(args, data=None, t=60):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', *args], input=data, capture_output=True, timeout=t)
    if p.returncode: raise RuntimeError('ffmpeg ' + p.stderr.decode(errors='ignore')[-200:])
    return p.stdout

def speak(text, who='2', call=False):
    """Текст → звук 48 кГц моно. Тон поднимаем, а темп возвращаем обратно: голос выше, но не торопится"""
    sid, up, pace = VOICES.get(str(who), VOICES['2']); so, tts, ac = voice()
    with LOCK:
        g = so.GenerationConfig(); g.sid = sid; g.speed = pace / up; g.num_steps = 5 if call else 8; g.extra['lang'] = 'ru'; r = tts.generate(stress(words(text), ac), g)
    raw = run(['-f', 'f32le', '-ar', str(r.sample_rate), '-ac', '1', '-i', 'pipe:0', '-af', f'asetrate={int(r.sample_rate * up)},aresample=48000,highpass=f=90,acompressor=threshold=-18dB:ratio=2:attack=8:release=120,alimiter=limit=0.9,adelay={20 if call else 120},apad=pad_dur={.12 if call else .25}', '-f', 's16le', '-ac', '1', '-ar', '48000', 'pipe:1'], np.array(r.samples, np.float32).tobytes())
    x = np.frombuffer(raw, np.int16); top = np.abs(x.astype(int)).max() or 1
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
            call = self.path == '/pcm'; x = speak(text, b.get('who'), call); r = {'sec': round(len(x) / 48000, 2)}
            if self.path == '/note': v, s = note(x, b.get('scene')); r.update(sec=round(s, 2), mp4=base64.b64encode(v).decode())
            elif call: r.update(pcm=base64.b64encode(x.tobytes()).decode())
            else: r.update(ogg=base64.b64encode(ogg(x)).decode(), wave=base64.b64encode(bars(x)).decode())
            self.send(200, r)
        except Exception as e: self.send(500, {'error': type(e).__name__ + ' ' + str(e)[:160]})

if __name__ == '__main__':
    threading.Thread(target=voice, daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0', int(os.environ.get('PORT', 8080))), H).serve_forever()
