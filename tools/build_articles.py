#!/usr/bin/env python3
"""Build the Articles section: /articles/ (the hub) and one page per article in tools/articles/<name>.py.
No author name on the pages (only the homepage names V); the schema keeps the author for Google.
Articles are practical, production-focused write-ups (Baseline Profiles, debugging a production crash...),
each with a TL;DR, Kotlin code, diagrams, an "In the interview" box, an FAQ and its sources.
Text blocks reuse the course markup (assets/course.css); the article frame is assets/article-pages.css.
Usage: python3 tools/build_articles.py   (then commit articles/ and sitemap.xml)"""
import datetime, html, importlib.util, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://droidly.io'
ARTICLES = ['design_patterns', 'singleton_pattern', 'factory_pattern', 'builder_pattern', 'adapter_decorator', 'observer_pattern', 'strategy_state', 'okhttp_interceptors', 'repository_pattern', 'sd_questions', 'fix_anr', 'solid_principles', 'debugging_android_studio', 'baseline_profiles']
SKIP = {'shots'}   # helper modules in tools/articles, not articles            # newest first
TODAY = datetime.date.today().isoformat()
AUTHOR = {'name': 'Vivek Choudhary', 'role': 'Android engineer, founder of Droidly',
          'url': 'https://www.linkedin.com/in/vivek-choudhary-4686b477'}


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


C = load(os.path.join(ROOT, 'tools', 'build_courses.py'), 'build_courses')   # esc, md, hl, block, crumbs
SHOTS = load(os.path.join(ROOT, 'tools', 'articles', 'shots.py'), 'shots').SHOTS   # drawn Android Studio panels
esc, hl, plain_md = C.esc, C.hl, C.md


def md(s):
    """The course markup, plus [links](/to-our-own-pages)"""
    return re.sub(r'\[([^\]]+)\]\((/[^)\s]*)\)', r'<a href="\2">\1</a>', plain_md(s))


C.md = md      # C.block uses it too


def ic(name, cls='ic'):
    return f'<svg class="{cls}" aria-hidden="true"><use href="/assets/icons.svg#{name}"/></svg>'


def slugify(t):
    return re.sub(r'[^a-z0-9]+', '-', t.lower()).strip('-')


def minutes(A):
    words = []
    for b in A['body']:
        for x in b[1:]:
            if isinstance(x, str): words += re.sub(r'<[^>]+>', ' ', x).split()
            elif isinstance(x, list): words += ' '.join(map(str, x)).split()
    words += ' '.join(A['tldr']).split()
    return max(3, round(len(words) / 220))


# ---------------------------------------------------------------- diagrams (HTML, no images)
def diagram(kind, data=None):
    if kind == 'timeline':
        return ('<figure class="ax-fig ax-tl" aria-label="Without a profile, code is interpreted until a background compile days later. With a Baseline Profile, key code is compiled at install.">'
                '<div class="ax-tl-row"><span class="ax-tl-l">Without a profile</span><div class="ax-tl-track">'
                '<span class="ax-tl-pin">Install</span><span class="ax-tl-seg slow">Interpreted and JIT: slow first launches</span>'
                '<span class="ax-tl-seg wait">Idle and charging: background compile</span><span class="ax-tl-seg fast">Fast</span></div></div>'
                '<div class="ax-tl-row"><span class="ax-tl-l">With a Baseline Profile</span><div class="ax-tl-track">'
                '<span class="ax-tl-pin">Install</span><span class="ax-tl-seg fast wide">Key journeys compiled at install: fast from the first launch</span></div></div>'
                '<figcaption>Every release resets the top row. The profile skips the slow part.</figcaption></figure>')
    if kind == 'bars':
        rows = [('No compilation', 324.8, 'slow'), ('Full compilation', 315.0, 'mid'), ('Partial, no profile', 312.0, 'mid'), ('Baseline Profile', 229.0, 'fast')]
        top = max(r[1] for r in rows)
        bars = ''.join(f'<div class="ax-bar"><span class="ax-bar-l">{esc(n)}</span><span class="ax-bar-t"><i class="{c}" style="width:{v / top * 100:.1f}%"></i></span><b>{v:g} ms</b></div>' for n, v, c in rows)
        return ('<figure class="ax-fig ax-bars" aria-label="Time to initial display: no compilation 324.8 ms, full 315 ms, partial 312 ms, Baseline Profile 229 ms">'
                f'<div class="ax-fig-h">Time to initial display, lower is better</div>{bars}'
                '<figcaption>Google\'s measurement of the Now in Android sample on a Pixel 7, from the Android docs.</figcaption></figure>')
    if kind == 'flow':
        steps = ''.join(f'<li><span class="ax-fl-n">{i + 1}</span><b>{esc(t)}</b><small>{esc(s)}</small></li>' for i, (t, s) in enumerate(data))
        return f'<figure class="ax-fig ax-flow" aria-label="{esc(", then ".join(t for t, _ in data))}"><ol>{steps}</ol></figure>'
    raise ValueError(kind)


def block(b):
    if b[0] == 'h':
        return f'<h2 id="{slugify(b[1])}">{md(b[1])}</h2>'
    if b[0] == 'shot':
        return SHOTS[b[1]]()
    if b[0] == 'diagram':
        return diagram(b[1], b[2] if len(b) > 2 else None)
    if b[0] == 'code' and len(b) > 3 and b[3] == 'text':
        return f'<figure class="cr-code"><figcaption class="cr-code-h"><span>{esc(b[2])}</span><span>Text</span></figcaption><pre><code>{esc(b[1])}</code></pre></figure>'
    if b[0] == 'code' and '.gradle.kts' in (b[2] if len(b) > 2 else ''):
        return C.block(b).replace('<span>Kotlin</span>', '<span>Gradle Kotlin DSL</span>', 1)
    return C.block(b)


def head(title, desc, path, ld, og_type='article'):
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<link rel="icon" type="image/x-icon" href="/favicon.ico"/>
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"/>
<meta name="theme-color" content="#1e3d2e"/>
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}"/>
<link rel="canonical" href="{url}"/>
<meta property="og:type" content="{og_type}"/>
<meta property="og:url" content="{url}"/>
<meta property="og:title" content="{esc(title)}"/>
<meta property="og:description" content="{esc(desc)}"/>
<meta property="og:image" content="{SITE}/assets/og-image.png"/>
<meta property="og:site_name" content="Droidly"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="{esc(title)}"/>
<meta name="twitter:description" content="{esc(desc)}"/>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet"/>
<link rel="stylesheet" href="/assets/topic-pages.css"/>
<link rel="stylesheet" href="/assets/course.css"/>
<link rel="stylesheet" href="/assets/article-pages.css"/>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-61G11MD574"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','G-61G11MD574');</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body class="cr-page ax-page">
<nav class="tp-nav"><a href="/" class="tp-logo"><img src="/assets/logo.png" alt="Droidly" width="32" height="32"/>Droidly</a>
<div class="tp-links"><a href="/questions">Questions</a><a href="/roadmap">Roadmap</a><a href="/practice">Practice</a></div>
<a class="tp-cta" href="/roadmap">Get my plan</a></nav>
"""


def avatar():
    return '<span class="ax-av">VC<img src="/assets/founder.jpg" alt="" width="40" height="40" loading="lazy" onerror="this.remove()"></span>'


def nice_date(d):
    return datetime.date.fromisoformat(d).strftime('%-d %b %Y')


def article_page(A, others):
    path = f'/articles/{A["slug"]}'
    mins = minutes(A)
    heads = [b[1] for b in A['body'] if b[0] == 'h']
    ld = [C.crumbs([('Droidly', '/'), ('Articles', '/articles/'), (A['title'], path)]),
          {'@context': 'https://schema.org', '@type': 'TechArticle', 'headline': A['title'], 'description': A['desc'],
           'url': SITE + path, 'mainEntityOfPage': SITE + path, 'datePublished': A['published'], 'dateModified': A.get('updated', A['published']),
           'author': {'@type': 'Person', 'name': AUTHOR['name'], 'url': AUTHOR['url'], 'jobTitle': 'Android engineer'},
           'publisher': {'@type': 'Organization', 'name': 'Droidly', 'logo': {'@type': 'ImageObject', 'url': SITE + '/assets/logo.png'}},
           'proficiencyLevel': 'Expert' if 'SDE 3' in A['level'] else 'Intermediate', 'timeRequired': f'PT{mins}M', 'inLanguage': 'en',
           'isAccessibleForFree': True, 'about': A['category']},
          {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
              {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in A['faq']]}]
    title = A.get('seo_title', A['title'])
    assert len(title) <= 65 and len(A['desc']) <= 160, (len(title), len(A['desc']))
    toc = ''.join(f'<li><a href="#{slugify(h)}">{esc(h)}</a></li>' for h in heads)
    tldr = '<ul>' + ''.join(f'<li>{md(t)}</li>' for t in A['tldr']) + '</ul>'
    body = ''.join(block(b) for b in A['body'])
    I = A['interview']
    iv = (f'<section class="ax-iv" id="in-the-interview"><div class="ax-iv-h">{ic("message-circle")}<h2>In the interview</h2></div><p>{md(I["intro"])}</p>'
          + ''.join(f'<details><summary>{esc(q)}</summary><p>{md(a)}</p></details>' for q, a in I['qa'])
          + '<div class="ax-iv-links">' + ''.join(f'<a href="{u}">{esc(t)}{ic("arrow-right")}</a>' for u, t in I['links']) + '</div></section>')
    faq = ('<section class="ax-faq" id="faq"><h2>FAQ</h2>' + ''.join(f'<details><summary>{esc(q)}</summary><p>{md(a)}</p></details>' for q, a in A['faq']) + '</section>')
    src = ('<section class="ax-src"><h2>Sources</h2><ol>' + ''.join(f'<li><a href="{esc(u)}" target="_blank" rel="noopener">{esc(t)}</a></li>' for t, u in A['sources']) + '</ol></section>')
    author = (f'<aside class="ax-author">{avatar()}<div><b>{AUTHOR["name"]}</b><span>{AUTHOR["role"]}</span></div>'
              f'<a href="{AUTHOR["url"]}" target="_blank" rel="noopener">{ic("linkedin")}LinkedIn</a></aside>')
    more = ''
    if others:
        more = ('<section class="ax-more"><h2>More articles</h2><div class="ax-grid">' + ''.join(card(o) for o in others[:3]) + '</div></section>')
    return head(title, A['desc'], path, ld) + f"""<header class="ax-hero"><div class="ax-hero-in">
<nav class="tp-crumb" aria-label="Breadcrumb"><a href="/">Droidly</a>{ic('chevron-right', 'ic ic-16')}<a href="/articles/">Articles</a>{ic('chevron-right', 'ic ic-16')}<span aria-current="page">{esc(A['category'])}</span></nav>
<div class="ax-tags"><span class="ax-tag">{ic(A['icon'])}{esc(A['category'])}</span><span class="ax-tag ghost">{esc(A['level'])}</span></div>
<h1>{esc(A['title'])}</h1>
<p class="ax-sum">{md(A['summary'])}</p>
<div class="ax-meta"><span>{nice_date(A['published'])}</span><i></i><span>{mins} min read</span></div>
</div></header>
<main class="ax-main" id="top">
<section class="ax-tldr"><h2>TL;DR</h2>{tldr}</section>
<details class="ax-toc"><summary>In this article</summary><ol>{toc}<li><a href="#in-the-interview">In the interview</a></li><li><a href="#faq">FAQ</a></li></ol></details>
<article class="cr-body ax-body">{body}</article>
{iv}{faq}{src}
</main>
{more}
<script src="/assets/article-pages.js" defer></script>
<script src="/assets/site-nav.js" defer></script>
</body>
</html>
"""


def card(A):
    return (f'<a class="ax-card" href="/articles/{A["slug"]}" data-cat="{esc(A["category"])}">'
            f'<span class="ax-card-top"><span class="ax-tag">{ic(A["icon"])}{esc(A["category"])}</span><span class="ax-card-lv">{esc(A["level"])}</span></span>'
            f'<b>{esc(A["title"])}</b><small>{esc(A["summary"])}</small>'
            f'<span class="ax-card-ft">{nice_date(A["published"])} · {minutes(A)} min read<span class="ax-card-go">Read{ic("arrow-right")}</span></span></a>')


def hub(all_):
    path = '/articles/'
    title = 'Android Engineering Articles: Performance, Production, Architecture'
    desc = 'Practical Android articles from production work: performance, debugging, architecture and SDK design, with Kotlin code and what interviewers ask about each.'
    ld = [C.crumbs([('Droidly', '/'), ('Articles', path)]),
          {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Droidly articles', 'description': desc, 'url': SITE + path,
           'hasPart': [{'@type': 'TechArticle', 'headline': A['title'], 'url': f'{SITE}/articles/{A["slug"]}', 'datePublished': A['published']} for A in all_]}]
    assert len(title) <= 70 and len(desc) <= 160
    cats = sorted({A['category'] for A in all_})
    chips = ('<div class="ax-chips" role="tablist" aria-label="Article topics" hidden><button type="button" class="on" data-cat="">All</button>'
             + ''.join(f'<button type="button" data-cat="{esc(c)}">{esc(c)}</button>' for c in cats) + '</div>') if len(cats) > 1 else ''
    return head(title, desc, path, ld, 'website') + f"""<header class="ax-hero ax-hub"><div class="ax-hero-in">
<nav class="tp-crumb" aria-label="Breadcrumb"><a href="/">Droidly</a>{ic('chevron-right', 'ic ic-16')}<span aria-current="page">Articles</span></nav>
<h1>Articles</h1>
<p class="ax-sum">How things work in real Android apps, beyond the interview answer: performance, production issues, architecture and SDK design. Each one ends with what interviewers ask about it.</p>
</div></header>
<main class="ax-main ax-hub-main" id="top">
{chips}<div class="ax-grid ax-list">{''.join(card(A) for A in all_)}</div>
</main>
<script src="/assets/article-pages.js" defer></script>
<script src="/assets/site-nav.js" defer></script>
</body>
</html>
"""


if __name__ == '__main__':
    arts = [load(os.path.join(ROOT, 'tools', 'articles', n + '.py'), n).ARTICLE for n in ARTICLES]
    out = os.path.join(ROOT, 'articles'); os.makedirs(out, exist_ok=True)
    made = []
    for A in arts:
        p = f'articles/{A["slug"]}.html'
        open(os.path.join(ROOT, p), 'w', encoding='utf-8').write(article_page(A, [o for o in arts if o is not A]))
        made.append(p); print(f'  {p}  ({minutes(A)} min read)')
    open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(hub(arts)); made.append('articles/index.html')
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'apply_site.py'), ROOT] + made, check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'version_assets.py')], check=True)
