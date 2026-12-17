#!/usr/bin/env python3
"""Replace emoji in question answers with the design system's icons or plain text (Untitled UI: no emoji in UI).
- "💡 Interview Tip" label -> award icon + "Interview tip"
- ✅ / ❌ in code comments -> ✓ / ✗ (plain text glyphs that take the code colour)
- ⚠️ -> "Warning:"; decorative emoji removed
Runs on assets/answers/*.json and questions.html. Idempotent."""
import glob, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TIP = '<div class="tip-label"><svg class="ic ic-16" aria-hidden="true"><use href="/assets/icons.svg#award"/></svg>Interview tip</div>'
def fix(s):
    s = s.replace('<div class="tip-label">💡 Interview Tip</div>', TIP)
    s = s.replace('<div class=\\"tip-label\\">💡 Interview Tip</div>', TIP.replace('"', '\\"'))
    s = s.replace('✅', '✓').replace('❌', '✗')
    s = re.sub(r'⚠️?\s*', 'Warning: ', s)
    for e in ('😱', '🐛', '💥'):
        s = s.replace(e + ' ', '').replace(' ' + e, '').replace(e, '')
    return s
n = 0
for p in sorted(glob.glob(os.path.join(ROOT, 'assets/answers/*.json'))) + [os.path.join(ROOT, 'questions.html')]:
    s = open(p, encoding='utf-8').read(); o = fix(s)
    if o != s: open(p, 'w', encoding='utf-8').write(o); n += 1; print('updated', os.path.relpath(p, ROOT))
print(n, 'files')
