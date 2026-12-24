"""Turns stories/*.txt into recorded chapters (docs/audio/<id>/NN.mp3), reading pages with timings
(docs/books/<id>.json) and the app's shelf (docs/library.js).

  python tools/narrate.py                 record every story that is new or changed
  python tools/narrate.py --list          print the stories that need recording, as JSON
  python tools/narrate.py --only tall     record one story
  python tools/narrate.py --shelf         only rebuild docs/library.js

The voice is Kokoro (Apache 2.0). The story format is described in STORY-FORMAT.md.
"""
import glob, hashlib, json, os, re, subprocess, sys, tempfile, time, urllib.request
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
CACHE = os.environ.get('NARRATOR_CACHE', os.path.join(tempfile.gettempdir(), 'nightstand-narrator'))
MODEL = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
SR = 24000
VOICES = dict(heart='af_heart', bella='af_bella', nicole='af_nicole', sarah='af_sarah', aoede='af_aoede', kore='af_kore', emma='bf_emma',
              isabella='bf_isabella', michael='am_michael', fenrir='am_fenrir', puck='am_puck', onyx='am_onyx', george='bm_george', fable='bm_fable', lewis='bm_lewis')
SCENES = ('deep', 'snow', 'city', 'lake', 'dawn', 'space', 'forest', 'antlers')
NUM = 'One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split()


def parse(text):
    """The same rules as Story.parse in docs/story.js."""
    head, body = {}, text.replace('\r', '').strip('\ufeff \n')
    m = re.match(r'((?:[A-Za-z ]+:.*\n+)+)-{3,}\s*\n', body + '\n')
    if m:
        for line in m[1].splitlines():
            if ':' in line:
                k, v = line.split(':', 1)
                head[k.strip().lower()] = v.strip()
        body = (body + '\n')[m.end():]
    chapters, para, part = [], [], ''

    def flush():
        if para:
            if not chapters:
                chapters.append(dict(t='', m='', b=[]))
            t = ' '.join(para).strip()
            c = chapters[-1]['b']
            v = re.fullmatch(r'\[voice:\s*(\w+)\]', t, re.I)
            if v:
                chapters[-1]['v'] = v[1]
                para.clear()
                return
            r = re.match(r'\[(knock|radio:?\s*([^\]]*))\]\s*(.*)', t, re.S | re.I)
            if r and r[1].lower() == 'knock':
                c.append(('k', '', ''))
            elif r:
                c.append(('r', r[2].strip(), r[3].strip()))
            else:
                c.append(('p', '', re.sub(r'\*\*?([^*]+)\*\*?', r'\1', t)))
            para.clear()
    for line in body.split('\n'):
        s = line.strip()
        e = re.fullmatch(r'={3,}\s*(\S.*?)\s*=*', s)
        if e:                                                   # === Episode 2: Name
            flush()
            part = e[1]
        elif re.match(r'#{1,3}\s+\S', s):
            flush()
            t, _, mark = re.sub(r'^#+\s*', '', s).partition('|')
            chapters.append(dict(t=t.strip(), m=mark.strip(), b=[], **({'g': part} if part else {})))
            part = ''
        elif re.fullmatch(r'([*~_\-]\s*){3,}', s):
            flush()
            if chapters:
                chapters[-1]['b'].append(('s', '', ''))
        elif not s:
            flush()
        else:
            para.append(s)
    flush()
    return head, [c for c in chapters if any(b[0] != 's' for b in c['b'])]


def split(t):
    s = [x.strip() for x in re.findall(r'.+?[.?!:…]["”’)]*(?=\s|$)|.+$', t, re.S) if x.strip()]
    out = []
    for x in s:
        if out and (len(out[-1]) < 60 or len(x) < 32) and len(out[-1]) + len(x) < 240:
            out[-1] += ' ' + x
        else:
            out.append(x)
    return out


def story(path):
    raw = open(path, encoding='utf-8').read()
    head, ch = parse(raw)
    return dict(id=re.sub(r'[^a-z0-9]+', '-', os.path.basename(path)[:-4].lower()).strip('-'), head=head, ch=ch, hash=hashlib.sha256(raw.replace('\r', '').encode()).hexdigest()[:16])


def book_file(id):
    return os.path.join(DOCS, 'books', id + '.json')


def needs(s):
    try:
        return json.load(open(book_file(s['id']), encoding='utf-8')).get('hash') != s['hash']
    except Exception:
        return True


_k = None


def engine():
    global _k
    if _k is None:
        import kokoro_onnx, onnxruntime as ort
        o = ort.SessionOptions()
        o.intra_op_num_threads = int(os.environ.get('NARRATOR_THREADS', '1'))
        o.inter_op_num_threads = 1
        _k = kokoro_onnx.Kokoro.from_session(ort.InferenceSession(os.path.join(CACHE, 'kokoro.onnx'), o, providers=['CPUExecutionProvider']), os.path.join(CACHE, 'voices.bin'))
    return _k


def speak(job):
    import soundfile as sf
    voice, speed, text = job
    p = os.path.join(CACHE, 'wav', hashlib.md5(f'{voice}|{speed}|{text}'.encode()).hexdigest() + '.wav')
    if not os.path.exists(p):
        a, r = engine().create(text, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us', trim=False)
        sf.write(p + '.part', a, r, format='WAV')
        os.replace(p + '.part', p)
    return p


def fetch_model():
    os.makedirs(os.path.join(CACHE, 'wav'), exist_ok=True)
    for name, src in (('kokoro.onnx', 'kokoro-v1.0.onnx'), ('voices.bin', 'voices-v1.0.bin')):
        p = os.path.join(CACHE, name)
        if not os.path.exists(p):
            print('downloading', src, flush=True)
            urllib.request.urlretrieve(MODEL + src, p + '.part')
            os.replace(p + '.part', p)


def text_only(s):
    """audio: built-in -> no recording, the app's own narrator reads it on the listener's device"""
    out = []
    for c in s['ch']:
        m, _, u = c['m'].partition(' ')
        out.append({'t': c['t'], 'm': m, **({'u': u} if u else {}), **({'v': c['v']} if c.get('v') else {}), **({'g': c['g']} if c.get('g') else {}), 'b': [[b[0], q, x] for q, b in enumerate(c['b']) for x in (split(b[2]) or [''])]})
    save(s, out)


def built_in(s):
    return s['head'].get('audio', '').lower().startswith('built')


def record(s, workers):
    import numpy as np, soundfile as sf
    from scipy.signal import butter, sosfilt
    h, id = s['head'], s['id']
    voice = VOICES.get(h.get('voice', 'heart').lower(), 'af_heart')
    pace = min(1.3, max(.7, float(h.get('pace', .95))))
    radio = {}
    for part in h.get('radio', '').split(','):
        if '=' in part:
            a, b = part.split('=', 1)
            radio[a.strip().lower()] = VOICES.get(b.strip().lower(), 'bm_george')
    lines, count = [], 0
    for n, c in enumerate(s['ch']):
        me = c['me'] = VOICES.get(c.get('v', '').lower(), voice)
        of = c['of'] = lambda b, me=me: (me, pace) if b[0] == 'p' else (radio.get(b[1].lower(), 'bm_george'), .95)
        plain = not re.match('(chapter|epilogue|prologue|interlude)', c['t'], re.I)
        count += not re.match('(epilogue|prologue|interlude)', c['t'], re.I)
        number = NUM[count - 1] if 0 < count <= 20 else count
        c['say'] = ([f'{h.get("title", id)}.'] if n == 0 else []) + ([f'Chapter {number}.'] if len(s['ch']) > 1 and plain else []) + ([c['t'] + '.'] if c['t'] else [])
        lines += [(me, pace, x) for x in c['say']]
        for b in c['b']:
            if b[0] in 'pr':
                lines += [(*of(b), x) for x in split(b[2])]
    todo = list(dict.fromkeys(lines))
    print(id, len(todo), 'lines to speak', flush=True)
    t0 = time.time()
    with Pool(workers) as pool:
        for i, _ in enumerate(pool.imap_unordered(speak, todo, chunksize=2)):
            if i % 40 == 39:
                print(f'  {id}: {i + 1}/{len(todo)} lines, {time.time() - t0:.0f}s', flush=True)

    sil = lambda x: np.zeros(int(x * SR), np.float32)

    def get(v, p, t):
        a = sf.read(speak((v, p, t)), dtype='float32')[0]
        loud = np.abs(a) > .004
        i = np.where(loud)[0]
        if not len(i):
            return a
        a = a[max(0, i[0] - 1400):i[-1] + 3200].copy()          # keep soft starts and endings
        n = min(240, len(a) // 4)
        a[:n] *= np.linspace(0, 1, n)
        a[-n:] *= np.linspace(1, 0, n)
        return a * (.1 / np.sqrt(np.mean(a[np.abs(a) > .01] ** 2)))

    def on_radio(a):
        a = sosfilt(butter(4, [380, 2900], 'band', fs=SR, output='sos'), np.concatenate([sil(.15), a, sil(.2)]))
        a = np.tanh(a * 4) / 4
        return (a * (.094 / np.sqrt(np.mean(a[np.abs(a) > .01] ** 2)))).astype(np.float32)
    knock = None
    os.makedirs(os.path.join(DOCS, 'audio', id), exist_ok=True)
    out = []
    for n, c in enumerate(s['ch']):
        buf, T, B = [sil(.5)], .5, []

        def add(a):
            nonlocal T
            buf.append(a)
            T += len(a) / SR
        t1 = T
        for i, x in enumerate(c['say']):
            add(get(c['me'], pace, x))
            add(sil(1.1 if n == 0 and i < len(c['say']) - 1 else .5))
        t2 = T
        add(sil(.8))
        for q, b in enumerate(c['b']):
            if q:
                add(sil(.4 / pace))
            if b[0] == 's':
                add(sil(1.1))
                B.append(['s', q])
            elif b[0] == 'k':
                if knock is None:
                    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(DOCS, 'sfx/knock.mp3'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
                    knock = np.frombuffer(raw, np.float32)
                a = T
                add(knock)
                B.append(['k', q, '', round(a, 2), round(T, 2)])
            else:
                for x in split(b[2]):
                    a = T
                    w = get(*c['of'](b), x)
                    add(on_radio(w) if b[0] == 'r' else w)
                    B.append([b[0], q, x, round(a, 2), round(T, 2)] + ([b[1]] if b[0] == 'r' else []))
                    add(sil(.12 / pace))
        add(sil(2.2))
        x = np.concatenate(buf)
        x = np.where(np.abs(x) > .7, np.sign(x) * (.7 + .25 * np.tanh((np.abs(x) - .7) / .25)), x)
        name = f'audio/{id}/{n + 1:02d}.mp3'
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            sf.write(f.name, x, SR, subtype='PCM_16')
            subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f.name, '-ac', '1', '-b:a', '56k', '-write_xing', '1', os.path.join(DOCS, name)], check=True)
        mark, _, unit = c['m'].partition(' ')
        out.append({'t': c['t'] or 'The story', 'm': mark or str(n + 1), **({'u': unit} if unit else {}), **({'v': c['v']} if c.get('v') else {}), 'a': name + '?v=' + s['hash'][:6], 'len': round(len(x) / SR, 1), 'h': [round(t1, 2), round(t2, 2)], 'b': B})
        print(f'  {id}: chapter {n + 1} is {len(x) / SR / 60:.1f} min', flush=True)
    save(s, out)


def save(s, ch):
    os.makedirs(os.path.join(DOCS, 'books'), exist_ok=True)
    try:
        added = json.load(open(book_file(s['id']), encoding='utf-8')).get('added')
    except Exception:
        added = None
    json.dump({'hash': s['hash'], 'added': added or int(time.time()), 'ch': ch}, open(book_file(s['id']), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def shelf():
    rows = []
    for p in glob.glob(os.path.join(ROOT, 'stories', '*.txt')):
        s = story(p)
        h = s['head']
        if not os.path.exists(book_file(s['id'])):
            continue
        b = json.load(open(book_file(s['id']), encoding='utf-8'))
        row = dict(id=s['id'], title=h.get('title', s['id'].replace('-', ' ').title()), hook=h.get('hook', ''), blurb=h.get('blurb', ''), scene=h.get('cover', 'forest').lower() if h.get('cover', '').lower() in SCENES else 'forest',
                   voice=h.get('voice', 'Heart'), **({'season': int(h.get('season', 1)), 'parts': [[n, c['g']] for n, c in enumerate(b['ch']) if c.get('g')]} if any(c.get('g') for c in b['ch']) else {}), people=h.get('people', ''), file=f'books/{s["id"]}.json?v={b["hash"][:6]}', count=len(b['ch']), mins=round(sum(c.get('len') or sum(len(x[2].split()) for x in c['b']) / 155 * 60 for c in b['ch']) / 60), added=b['added'])
        rows.append((float(h.get('order', 0)), -b['added'], row))
    rows.sort(key=lambda r: r[:2])
    with open(os.path.join(DOCS, 'library.js'), 'w', encoding='utf-8') as f:
        f.write('// Made by tools/narrate.py from the files in stories/. Edit those, not this.\nconst LIB=[\n' + ',\n'.join(json.dumps(r[2], ensure_ascii=False) for r in rows) + '\n];\n')
    print('shelf:', ', '.join(r[2]['title'] for r in rows))


def main():
    a = sys.argv[1:]
    if '--shelf' in a:
        return shelf()
    all = [story(p) for p in sorted(glob.glob(os.path.join(ROOT, 'stories', '*.txt')))]
    todo = [s for s in all if s['ch'] and (needs(s) if '--only' not in a else s['id'] == a[a.index('--only') + 1])]
    if '--list' in a:
        return print(json.dumps([s['id'] for s in todo if not built_in(s)]))
    for s in [s for s in all if s['ch'] and built_in(s) and needs(s)]:
        text_only(s)
    todo = [s for s in todo if not built_in(s)]
    if todo:
        fetch_model()
    for s in todo:
        record(s, int(os.environ.get('NARRATOR_WORKERS', os.cpu_count() or 2)))
    shelf()


if __name__ == '__main__':
    main()
