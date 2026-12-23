#!/usr/bin/env python3
# Pone la misma revisión (APP_REVISION de js/state.js) en index.html, sw.js y CONTEXTO_FINANZAS.md, y recalcula las huellas CSP de los scripts en línea.
import base64, hashlib, re
from pathlib import Path

def rd(p): return Path(p).read_text(encoding='utf-8')
def put(p, old, new):
    if new != old: Path(p).write_text(new, encoding='utf-8'); print(p, 'actualizado')
    else: print(p, 'ya estaba al día')

state_js = rd('js/state.js')
v = re.search(r"APP_VERSION\s*=\s*'(v\d+)'", state_js).group(1)
rev = re.search(r"APP_REVISION\s*=\s*(\d+)", state_js).group(1)
w = re.search(r"W_VERSION\s*=\s*'(w\d+)'", rd('worker.js')).group(1)

html = rd('index.html')
new = re.sub(r'((?:href="css/app\.css|src="js/[\w-]+\.js))(?:\?v=\d+)?"', rf'\1?v={rev}"', html)
hashes = ["'sha256-" + base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode() + "'" for s in re.findall(r'<script>(.*?)</script>', new, re.S)]
new = re.sub(r"script-src 'self'[^;]*;", lambda m: "script-src 'self' " + ' '.join(hashes) + ';', new, count=1)
put('index.html', html, new)

sw = rd('sw.js')
put('sw.js', sw, re.sub(r"CACHE = 'finanzas-v\d+-\d+'", f"CACHE = 'finanzas-{v}-{rev}'", sw, count=1))

ctx = rd('CONTEXTO_FINANZAS.md')
put('CONTEXTO_FINANZAS.md', ctx, re.sub(r'\*\*Versión actual: v\d+\*\* · revisión \d+ · Worker \*\*w\d+\*\*', f'**Versión actual: {v}** · revisión {rev} · Worker **{w}**', ctx, count=1))
print('Versión:', v, 'rev', rev, w)