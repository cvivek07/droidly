#!/usr/bin/env python3
"""Add likes, saves, 'mark as read' and the discussion thread to every system design and concept page.
Idempotent: safe to run again after regenerating pages."""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = '<link rel="stylesheet" href="/assets/discuss.css">'
pages = sorted(glob.glob(os.path.join(ROOT, 'sysdesign_*.html')) + glob.glob(os.path.join(ROOT, 'concept_*.html')))
changed = 0
for f in pages:
    pid = os.path.basename(f)[:-5]
    s = open(f, encoding='utf-8').read(); o = s
    if '/assets/discuss.css' not in s:
        s = s.replace('</head>', CSS + '\n</head>', 1)
    tag = '<script src="/assets/discuss.js" data-page="%s" defer></script>' % pid
    s = re.sub(r'\n?<script src="/assets/discuss\.js[^"]*"[^>]*></script>', '', s)
    if '<script src="/assets/site-nav.js" defer></script>' in s:
        s = s.replace('<script src="/assets/site-nav.js" defer></script>', '<script src="/assets/site-nav.js" defer></script>\n' + tag, 1)
    else:
        s = s.replace('</body>', tag + '\n</body>', 1)
    if s != o:
        open(f, 'w', encoding='utf-8').write(s); changed += 1
print('pages: %d, changed: %d' % (len(pages), changed))
