#!/usr/bin/env python3
"""Rebuild the header and frame of the system design chapters and concept lessons on the Untitled UI
"Blog post" layout (centred header, cover, 720px column), using assets/article.css.
- Moves the title block out of the old two-column grid into a centred page header with badges
- Adds a cover panel (topic icon + what the chapter covers) and an author block at the end
- Turns the old div headings (.sec-h1/.sec-h2) into real h2/h3
- Adds a "Contents" list for narrow screens and a slot for the like/comment bar
- Removes emoji from the page (the design system uses icons, not emoji)
Usage: python3 tools/apply_article.py   (idempotent: pages already done are skipped)"""
import glob, html, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON = {
    'sysdesign_chat_hi_style': 'message-circle', 'sysdesign_instafeed': 'image', 'sysdesign_payment': 'credit-card',
    'sysdesign_ecommerce': 'shopping-cart', 'sysdesign_ridesharing': 'navigation', 'sysdesign_videostreaming': 'film',
    'sysdesign_mapslocation': 'map-pin', 'sysdesign_offlinenews': 'wifi-off', 'sysdesign_pushnotif': 'bell',
    'sysdesign_filedownload': 'download-cloud', 'sysdesign_imageloader': 'image', 'sysdesign_networkingsdk': 'globe',
    'sysdesign_analyticsdk': 'bar-chart-2',
    'concept_kotlin': 'code', 'concept_coroutines': 'git-branch', 'concept_android_fundamentals': 'smartphone',
    'concept_compose': 'layout', 'concept_mvvm': 'layers', 'concept_di': 'package', 'concept_room': 'database',
    'concept_networking': 'wifi', 'concept_recyclerview': 'list', 'concept_workmanager': 'clock',
}
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF\uFE0F\u200D]')

def ic(name, size=20):
    return f'<svg class="ic{"" if size == 20 else " ic-" + str(size)}" aria-hidden="true"><use href="/assets/icons.svg#{name}"/></svg>'

def text(h):
    return ' '.join(EMOJI.sub('', html.unescape(re.sub(r'<[^>]+>', '', h))).split())

def strip_emoji(h):
    """Emoji out of markup, outside <svg> diagrams; code comments keep a plain check or cross."""
    parts = re.split(r'(<svg[\s\S]*?</svg>)', h)
    out = []
    for i, p in enumerate(parts):
        if i % 2 == 0:
            p = p.replace('✅', '✓').replace('❌', '✗').replace('&#x2705;', '✓').replace('&#x274C;', '✗')
            p = re.sub(r'&#x(1F[0-9A-Fa-f]{3}|2[67][0-9A-Fa-f]{2}|2B[0-9A-Fa-f]{2}|23[0-9A-Fa-f]{2}|FE0F|200D);', '', p)
            p = re.sub(r'(?<=>)\s*' + EMOJI.pattern + r'+\s*', '', p)
            p = EMOJI.sub('', p)
        out.append(p)
    return ''.join(out)

def badge(label, cls='', icon=None):
    return f'<span class="ar-badge{" " + cls if cls else ""}">{ic(icon, 16) if icon else ""}{html.escape(label)}</span>'

def build(path):
    s = open(path, encoding='utf-8').read()
    if 'class="ar-head"' in s:
        return False
    page = os.path.basename(path)[:-5]
    sd = page.startswith('sysdesign_')
    m = re.search(r'<main class="content">', s)
    head_end = re.search(r'(<div class="article-meta-row">[\s\S]*?</div>\s*</div>|<div class="article-meta-strip">[\s\S]*?</div>\s*</div>)', s[m.end():])
    block = s[m.end():m.end() + head_end.end()]
    title = re.search(r'<h1 class="article-title">([\s\S]*?)</h1>', block).group(1).strip()
    desc = re.search(r'<p class="article-(?:desc|subtitle)">([\s\S]*?)</p>', block).group(1).strip()
    badges = []
    if sd:
        diff = text(re.search(r'<span class="tag tag-(?:hard|medium)">([\s\S]*?)</span>', block).group(1))
        upd = text(re.search(r'<span class="tag tag-new">([\s\S]*?)</span>', block).group(1))
        pills = [text(x) for x in re.findall(r'<div class="meta-pill">([\s\S]*?)</div>', block)]
        sub = f'System design · {upd}'
        cls = 'hard' if 'Hard' in diff else 'medium'
        badges.append(badge(diff, 'd ' + cls))
        for p in pills:
            if 'read' in p: badges.append(badge(p, '', 'clock'))
            elif 'interview' in p: badges.append(badge(p, '', 'mic'))
            else: badges.append(badge(p, 'brand', 'target'))
        # what the chapter goes deep on: the deep-dive entries of the table of contents
        toc = s[s.find('<aside class="sidebar">'):]
        items = re.findall(r'<li class="toc-item( sub)?"><a href="#([^"]+)"[^>]*>([\s\S]*?)</a>', toc)
        chips, on = [], False
        for subcls, _, t in items:
            t = text(t)
            if not subcls: on = t.lower().startswith('step 4')
            elif on: chips.append(re.sub(r'^\d+\.\d+\s*', '', t))
        kicker = 'Deep dives in this chapter'
    else:
        metas = [text(x) for x in re.findall(r'<span class="eyebrow-meta">([\s\S]*?)</span>', block)]
        read = next((x for x in metas if 'read' in x), '')
        level = next((x for x in metas if 'read' not in x), '')
        sub = 'Concept lesson'
        if read: badges.append(badge(read, '', 'clock'))
        if level: badges.append(badge(level, 'brand', 'target'))
        # the lesson's main sections, from its table of contents
        toc = s[s.find('<aside class="sidebar">'):]
        chips = [text(t) for t in re.findall(r'<li class="toc-item"><a href="#[^"]+"[^>]*>([\s\S]*?)</a>', toc)]
        chips = [c for c in chips if c.lower() not in ('gotchas', 'architecture connection', 'summary', 'interview questions')]
        kicker = 'In this lesson'
    chips = [c for c in chips if c][:8]
    header = (f'<header class="ar-head"><span class="ar-sub">{html.escape(sub)}</span>'
              f'<h1 class="article-title">{title}</h1><p class="ar-desc">{desc}</p>'
              f'<div class="ar-badges">{"".join(badges)}</div></header>\n'
              f'<div class="ar-cover" aria-hidden="true"><div class="ar-cover-in"><span class="ar-cover-ic">{ic(ICON.get(page, "book-open"))}</span>'
              f'<span class="ar-cover-k">{kicker}</span><div class="ar-cover-chips">{"".join("<span>" + html.escape(c) + "</span>" for c in chips)}</div></div></div>\n')
    # contents for narrow screens (no ids, so the sidebar keeps its own)
    toc_list = re.search(r'<ul class="toc-list"[^>]*>([\s\S]*?)</ul>', s).group(1)
    toc_m = re.sub(r'\s(id|class)="(?!toc-item)[^"]*"', '', toc_list).replace('class="toc-item sub"', 'class="sub"').replace('class="toc-item"', '')
    lead = (f'\n<div class="ar-slot"></div>\n<details class="ar-toc-m"><summary>Contents{ic("chevron-down")}</summary><ul>{toc_m}</ul></details>\n')
    author = ('\n<div class="ar-author"><span class="ar-av">VC<img src="/assets/founder.jpg" alt="" width="56" height="56" loading="lazy" onerror="this.remove()"></span>'
              '<div><b>Vivek Choudhary</b><span>Android engineer, founder of Droidly</span></div>'
              f'<a href="https://www.linkedin.com/in/vivek-choudhary-4686b477" target="_blank" rel="noopener">{ic("linkedin", 16)}LinkedIn</a></div>\n')
    s = s[:m.end()] + lead + s[m.end() + head_end.end():]
    page_div = s.rfind('<div class="page">', 0, m.start())
    s = s[:page_div] + header + s[page_div:]
    end = s.find('</main>')
    s = s[:end] + author + s[end:]
    # real headings
    s = re.sub(r'<div class="sec-h1"([^>]*)>([\s\S]*?)</div>', r'<h2 class="sec-h1"\1>\2</h2>', s)
    s = re.sub(r'<div class="sec-h2([^"]*)"([^>]*)>([\s\S]*?)</div>', r'<h3 class="sec-h2\1"\2>\3</h3>', s)
    # body class, stylesheet
    b = re.search(r'<body([^>]*)>', s)
    attrs = b.group(1)
    attrs = re.sub(r'class="', 'class="ar ar-%s ' % ('sd' if sd else 'co'), attrs, count=1) if 'class="' in attrs else attrs + ' class="ar ar-%s"' % ('sd' if sd else 'co')
    s = s[:b.start()] + f'<body{attrs}>' + s[b.end():]
    if '/assets/article.css' not in s:
        i = s.lower().rindex('</head>')
        s = s[:i] + '<link rel="stylesheet" href="/assets/article.css"/>\n' + s[i:]
    # emoji out of the body
    bi = s.find('<body')
    s = s[:bi] + strip_emoji(s[bi:])
    open(path, 'w', encoding='utf-8').write(s)
    return True

if __name__ == '__main__':
    pages = sorted(glob.glob(os.path.join(ROOT, 'sysdesign_*.html'))) + sorted(glob.glob(os.path.join(ROOT, 'concept_*.html')))
    done = [os.path.basename(p) for p in pages if build(p)]
    print('updated %d of %d pages' % (len(done), len(pages)))


# ---------- Minimal variant: the kit's second free blog post frame (node 1639:286198) ----------
# Centred header with plain tags, no cover, one 720px column, author row at the end with the like/comment
# buttons where the kit has its share buttons, and diagrams set in Inter.
MINIMAL = [os.path.basename(p)[:-5] for p in sorted(glob.glob(os.path.join(ROOT, 'sysdesign_*.html')) + glob.glob(os.path.join(ROOT, 'concept_*.html')))]

def minimal(path):
    s = open(path, encoding='utf-8').read()
    if ' ar-min' in re.search(r'<body[^>]*>', s).group(0):
        s2 = re.sub(r'(<text[^>]*>)([^<]*)(</text>)', lambda m: m.group(1) + ' '.join(EMOJI.sub('', m.group(2)).split()) + m.group(3), s)
        if s2 != s: open(path, 'w', encoding='utf-8').write(s2)
        return False
    s = re.sub(r'<div class="ar-cover"[\s\S]*?</div></div></div>\n?', '', s, count=1)
    # plain tags (the kit's sm badges: no border, no icon)
    m = re.search(r'<div class="ar-badges">([\s\S]*?)</div></header>', s)
    labels = [text(x) for x in re.findall(r'<span class="ar-badge[^"]*">([\s\S]*?)</span>', m.group(1))]
    colours = ['brand', 'blue', 'pink', 'orange']
    tags = ''.join(f'<span class="ar-tag {colours[i % 4]}">{html.escape(l)}</span>' for i, l in enumerate(labels))
    s = s[:m.start()] + f'<div class="ar-badges">{tags}</div></header>' + s[m.end():]
    # like / comment buttons move into the author row
    s = s.replace('\n<div class="ar-slot"></div>\n', '\n', 1)
    s = s.replace('LinkedIn</a></div>\n', 'LinkedIn</a><div class="ar-slot"></div></div>\n', 1)
    # diagrams in Inter
    s = re.sub(r'font-family="(?:Caveat|\'?Patrick Hand|Plus Jakarta Sans)[^"]*"', 'font-family="DM Sans, system-ui, sans-serif"', s)
    s = s.replace("font-family: 'Patrick Hand', 'Comic Sans MS', cursive;", "font-family: 'DM Sans', system-ui, sans-serif;")
    # no emoji inside diagram labels either
    s = re.sub(r'(<text[^>]*>)([^<]*)(</text>)', lambda m: m.group(1) + ' '.join(EMOJI.sub('', m.group(2)).split()) + m.group(3), s)
    b = re.search(r'<body([^>]*)>', s)
    s = s[:b.start()] + '<body' + b.group(1).replace('class="ar ', 'class="ar ar-min ', 1) + '>' + s[b.end():]
    open(path, 'w', encoding='utf-8').write(s)
    return True

if __name__ == '__main__':
    done = [p for p in MINIMAL if minimal(os.path.join(ROOT, p + '.html'))]
    print('minimal layout:', done)
    import subprocess, sys
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'version_assets.py')], check=True)
