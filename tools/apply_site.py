#!/usr/bin/env python3
"""Apply the Untitled UI site styling to Droidly pages (all but the homepage, premium and explainers).
Usage: apply_site.py <site root> [files...]   (idempotent)"""
import os, re, sys

ROOT = sys.argv[1]
FILES = sys.argv[2:]
NO_FOOTER = {'questions.html', 'machine_coding.html'}
APP = {'questions.html','roadmap.html','practice.html','profile.html','machine_coding.html'}
LEGAL = {'accuracy.html', 'privacy.html', 'terms.html', 'refund.html'}

COLS = [
  ('Practise', [('/questions','Question bank'),('/roadmap','Roadmap'),('/practice','Daily practice'),('/machine-coding/','Machine coding'),('/mock_interview','Mock interview')]),
  ('Topics', [('/kotlin-interview-questions','Kotlin'),('/kotlin-coroutines-interview-questions','Coroutines'),('/jetpack-compose-interview-questions','Jetpack Compose'),('/android-architecture-interview-questions','Architecture'),('/hilt-dagger-interview-questions','Hilt and Dagger'),('/android-performance-interview-questions','Performance')]),
  ('Concepts', [('/concept_kotlin','Kotlin'),('/concept_coroutines','Coroutines and Flow'),('/concept_compose','Jetpack Compose'),('/concept_mvvm','MVVM'),('/concept_room','Room and SQLite'),('/concept_workmanager','WorkManager')]),
  ('Interviews', [('/android-system-design-interview-questions','System design'),('/android-developer-behavioral-interview-questions','Behavioral'),('/android-interview-questions-for-freshers','Freshers'),('/android-interview-questions-for-experienced','Experienced'),('/senior-android-interview-questions','Senior'),('/company-wise-android-interview-questions','By company')]),
  ('Droidly', [('/#how-it-works','How it works'),('/accuracy','How we check answers'),('mailto:support@droidly.io','Contact support')]),
  ('Legal', [('/terms','Terms'),('/privacy','Privacy'),('/refund','Refunds')]),
]
FOOTER = ('<footer class="uui-footer">\n  <div class="uui-wrap">\n    <div class="uui-footer-cols">\n'
  + ''.join('      <div class="uui-footer-col"><h4>%s</h4><ul>%s</ul></div>\n' % (h, ''.join('<li><a href="%s">%s</a></li>' % l for l in links)) for h, links in COLS)
  + '    </div>\n    <div class="uui-footer-bottom">\n      <a href="/" class="uui-flogo"><img src="/assets/logo.png" alt="Droidly" width="32" height="32"/>Droidly</a>\n'
  + '      <p>© 2025–26 Droidly. Built for Android engineers.</p>\n    </div>\n  </div>\n</footer>')
HEAD = ('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>\n'
        '<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet"/>\n'
        '<link rel="stylesheet" href="/assets/uui-tokens.css"/>\n'
        '<link rel="stylesheet" href="/assets/uui-site.css"/>\n')

WORDMARK = ('<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&text=Droidly&display=swap" rel="stylesheet"/>\n'
            '<link rel="stylesheet" href="/assets/wordmark.css"/>\n')

for rel in FILES:
    p = os.path.join(ROOT, rel)
    s = open(p, encoding='utf-8').read()
    o = s
    name = os.path.basename(rel)
    if '/assets/uui-site.css' not in s:
        i = s.lower().rindex('</head>')
        s = s[:i] + HEAD + s[i:]
    if '/assets/wordmark.css' not in s:
        # the Droidly wordmark font and style (assets/wordmark.css), the same on every page
        i = s.lower().rindex('</head>')
        s = s[:i] + WORDMARK + s[i:]
    if '/assets/uui-tokens.css' not in s:
        # design tokens (type scale, spacing, colours, icons) go before the site styles
        s = re.sub(r'(<link rel="stylesheet" href="/assets/uui-site\.css[^"]*"\s*/?>)', '<link rel="stylesheet" href="/assets/uui-tokens.css"/>\n\\1', s, count=1)
    m = re.search(r'<body([^>]*)>', s)
    attrs = m.group(1)
    if 'uui-site' not in attrs:
        if re.search(r'class="', attrs):
            na = re.sub(r'class="', 'class="uui-site ', attrs, count=1)
        else:
            na = attrs + ' class="uui-site"'
        s = s[:m.start()] + '<body%s>' % na + s[m.end():]
    if name in APP and 'uui-app' not in re.search(r'<body[^>]*>', s).group(0):
        s = s.replace('class="uui-site', 'class="uui-site uui-app', 1)
    if name in LEGAL and 'site-nav.js' not in s:
        i = s.lower().rindex('</body>')
        s = s[:i] + '<script src="/assets/site-nav.js" defer></script>\n' + s[i:]
    if 'class="uui-footer"' not in s and name not in NO_FOOTER:
        # replace the page's own footer (the last top-level <footer>) or add one before </body>
        fm = list(re.finditer(r'<footer[\s>][\s\S]*?</footer>', s))
        if fm:
            f = fm[-1]
            s = s[:f.start()] + FOOTER + s[f.end():]
        else:
            i = s.lower().rindex('</body>')
            s = s[:i] + FOOTER + '\n' + s[i:]
    if s != o:
        open(p, 'w', encoding='utf-8').write(s)
        print('updated', rel)
    else:
        print('same   ', rel)
