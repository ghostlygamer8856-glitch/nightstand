"""Gives the app's scripts a new version in docs/index.html and docs/sw.js, so a browser never mixes old and new files.
Run it before every push that changes the app."""
import hashlib, os, re
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs')
h = hashlib.sha256()
for n in ('app.js', 'narrator.js', 'story.js', 'scenes.js', 'soon.js', 'voice/worker.js'):
    if os.path.exists(os.path.join(D, n)):
        h.update(open(os.path.join(D, n), 'rb').read())
i = open(os.path.join(D, 'index.html'), encoding='utf-8').read()
h.update(re.sub(r'\?v=\w+', '', i).encode())
v = h.hexdigest()[:8]
i = re.sub(r'(<script src="(?!library)[\w]+\.js)(?:\?v=\w+)?"', rf'\1?v={v}"', i)
i = re.sub(r'<script src="library\.js[^"]*"></script>', '<script src="library.js"></script>', i)
open(os.path.join(D, 'index.html'), 'w', encoding='utf-8').write(i)
s = open(os.path.join(D, 'sw.js'), encoding='utf-8').read()
s = re.sub(r"V='\w*'", f"V='{v}'", s)
open(os.path.join(D, 'sw.js'), 'w', encoding='utf-8').write(s)
print('version', v)
