#!/usr/bin/env python3
"""Add a content hash to every /assets/*.css and /assets/*.js link (and the logo image) in the site's pages
(e.g. /assets/article.css?v=1a2b3c4d), so browsers fetch the new file as soon as it changes instead of
using a cached copy for up to 10 minutes. Run before every commit that changes a stylesheet or script.
Idempotent: only rewrites a link when the file's content changed."""
import glob, hashlib, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = re.compile(r'''((?:href|src)=["'])(/?assets/(?:[\w./-]+\.(?:css|js)|logo\.png))(?:\?v=[0-9a-f]+)?(["'])''')
# the logo inside scripts' HTML strings, e.g. auth-dialog.js: src=\"assets/logo.png\"
LOGOJS = re.compile(r'''(src=\\?["'])(/?assets/logo\.png)(?:\?v=[0-9a-f]+)?(\\?["'])''')
cache = {}
def ver(path):
    if path not in cache:
        f = os.path.join(ROOT, path.lstrip('/'))
        cache[path] = hashlib.md5(open(f, 'rb').read()).hexdigest()[:8] if os.path.exists(f) else None
    return cache[path]
changed = 0
# scripts that load other scripts (site-nav.js loads user-menu.js / auth-dialog.js on some pages): version those strings first
JSREF = re.compile(r'''(['"])(/assets/[\w./-]+\.(?:css|js|mjs|glb))(?:\?v=[0-9a-f]+)?(['"])''')
for p in sorted(glob.glob(os.path.join(ROOT, 'assets', '*.js')) + glob.glob(os.path.join(ROOT, 'assets', '*.mjs')), key=lambda x: (not x.endswith('.mjs'), x)):
    s = open(p, encoding='utf-8').read()
    o = JSREF.sub(lambda m: m.group(0) if not ver(m.group(2)) or m.group(2).endswith(os.path.basename(p)) else f'{m.group(1)}{m.group(2)}?v={ver(m.group(2))}{m.group(3)}', s)
    o = LOGOJS.sub(lambda m: f'{m.group(1)}{m.group(2)}?v={ver(m.group(2))}{m.group(3)}', o)
    if o != s:
        open(p, 'w', encoding='utf-8').write(o); cache.pop('/assets/' + os.path.basename(p), None)
pages = [p for p in glob.glob(os.path.join(ROOT, '**', '*.html'), recursive=True) if '/node_modules/' not in p and '/.git/' not in p]
for p in pages:
    s = open(p, encoding='utf-8').read()
    def sub(m):
        v = ver(m.group(2))
        return m.group(0) if not v else f'{m.group(1)}{m.group(2)}?v={v}{m.group(3)}'
    o = REF.sub(sub, s)
    if o != s:
        open(p, 'w', encoding='utf-8').write(o); changed += 1
print(f'versioned asset links in {changed} of {len(pages)} pages')
