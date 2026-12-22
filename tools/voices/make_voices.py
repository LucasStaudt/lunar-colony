"""Gera as falas do Moonhold (src/audio/voices/*.mp3) a partir de src/ui/strings.ts e cast.json.

Uso (na raiz do projeto):
  pip install kokoro-onnx soundfile
  baixe kokoro-v1.0.onnx e voices-v1.0.bin de github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0)
  python tools/voices/make_voices.py PASTA_DO_MODELO [chave chave ...]

Sem chaves, gera so as falas novas ou cujo texto mudou. Precisa do ffmpeg.
Modelo: Kokoro v1 (Apache-2.0). O modelo nao vai no jogo.
"""
import json, re, subprocess, sys, tempfile, os
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

root = Path(__file__).resolve().parents[2]
model = Path(sys.argv[1]); only = set(sys.argv[2:])
data = json.loads((root/'tools/voices/cast.json').read_text(encoding='utf-8'))
src = (root/'src/ui/strings.ts').read_text(encoding='utf-8').replace('\r', '')
pt = src[src.index("'pt-BR': {"):]
out = root/'src/audio/voices'; out.mkdir(exist_ok=True)
manifest_path = out/'manifest.json'
manifest = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {}
k = Kokoro(str(model/'kokoro.onnx'), str(model/'voices.bin'))
rate = 24000

def raw(key):
    m = re.search(r'^\s+%s: ("(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\')' % key, pt, re.M)
    s = m.group(1)[1:-1]
    return s.replace("\\'", "'").replace('\\"', '"')

def spoken(key, text):
    if key in data['spoken']: return data['spoken'][key]
    text = re.sub(r'^[^›]{2,22}›\s*', '', text)
    text = re.sub(r'^[A-Z][\wáéíóúãõç]+( [·—]) ', '', text)
    text = text.replace('{name}?! ', 'Ei! ').replace('{name}? ', 'Ei! ')
    text = re.sub(r',? ?\{name\}(, )?', '', text)
    text = re.sub(r'[“”]', '', text).replace('…', '... ').replace('tá', 'tá').strip(' —')
    text = text.replace('pra', 'pra').replace('LUNA-1', 'Luna um').replace('LUNA-3', 'Luna três').replace('ARCA-7', 'Arca sete').replace('C-07', 'cê sete')
    text = text.replace('Houston', 'Riúston').replace('12 s ', 'doze segundos ').replace('20 s', 'vinte segundos').replace('trouxer 4', 'trouxer quatro')
    return text[:1].upper() + text[1:]

def style(mix):
    total = sum(mix.values())
    return sum(k.get_voice_style(v)*w for v, w in mix.items())/total

def say(who, text, limit, slow=1):
    c = data['cast'][who]; pitch = c.get('pitch', 1); speed = c['speed']*slow
    for _ in range(5):
        a, _sr = k.create(text, voice=style(c['mix']), speed=min(2, speed/pitch), lang='pt-br')
        # Tom e corpo da voz: reamostra e compensa na velocidade.
        a = np.interp(np.arange(0, len(a)-1, pitch), np.arange(len(a)), a)
        on = np.where(np.abs(a) > .012)[0]
        a = a[max(0, on[0]-480): on[-1]+1900]
        if not limit or len(a)/rate <= limit: break
        speed = min(1.45, speed*len(a)/rate/limit*1.02)
    return a, speed

for key, spec in data['lines'].items():
    who, medium, limit = spec[0], spec[1], (spec[2] if len(spec) > 2 else None)
    text = raw(key)
    done = (out/f'{key}.mp3').exists() and manifest.get(key, {}).get('text') == text
    if only and key not in only or not only and done: continue
    a, speed = say(who, spoken(key, text), limit, spec[3] if len(spec) > 3 else 1)
    fade = np.ones(len(a)); fade[:120] = np.linspace(0, 1, 120); fade[-900:] = np.linspace(1, 0, 900)
    with tempfile.TemporaryDirectory() as tmp:
        w = os.path.join(tmp, 'a.wav'); sf.write(w, a*fade, rate)
        # Mesma altura para todos: -18 LUFS, com compressao leve (fala por cima de musica).
        subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-af',
          'highpass=f=75,acompressor=threshold=-22dB:ratio=2.6:attack=6:release=120:makeup=2,loudnorm=I=-18:TP=-2:LRA=7,aresample=24000,apad=pad_dur=0.04',
          '-ac','1','-c:a','libmp3lame','-b:a','56k','-write_xing','1',str(out/f'{key}.mp3')], check=True)
    manifest[key] = {'who': 'guardian' if who == 'ending' else who, 'medium': medium, 'seconds': round(len(a)/rate, 2), 'text': text}
    print(f'{key:20s} {who:9s} {len(a)/rate:5.2f}s x{speed:.2f}  {spoken(key, text)[:80]}', flush=True)
for key in list(manifest):
    if key not in data['lines']: manifest.pop(key); (out/f'{key}.mp3').unlink(missing_ok=True)
manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1)+'\n', encoding='utf-8')
