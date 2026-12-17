#!/usr/bin/env python3
"""Add a content hash to every /assets/*.css and /assets/*.js link in the site's pages
(e.g. /assets/article.css?v=1a2b3c4d), so browsers fetch the new file as soon as it changes instead of
using a cached copy for up to 10 minutes. Run before every commit that changes a stylesheet or script.
Idempotent: only rewrites a link when the file's content changed."""
import glob, hashlib, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = re.compile(r'''((?:href|src)=["'])(/?assets/[\w./-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(["'])''')
cache = {}
def ver(path):
    if path not in cache:
        f = os.path.join(ROOT, path.lstrip('/'))
        cache[path] = hashlib.md5(open(f, 'rb').read()).hexdigest()[:8] if os.path.exists(f) else None
    return cache[path]
changed = 0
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
