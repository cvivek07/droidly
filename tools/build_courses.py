#!/usr/bin/env python3
"""Build the short courses (24 Dec 2026): /courses/<slug>/ (overview) and /courses/<slug>/<lesson> pages,
from tools/courses/<name>.py. Quick checks marked run=True are compiled and run with kotlinc, and the right
option must match the real output.

Usage: KOTLINC=/path/kotlinc KXC=/path/kotlinx-coroutines-core-jvm.jar python3 tools/build_courses.py
       (without KOTLINC the run checks are skipped with a warning)"""
import html, importlib.util, json, os, random, re, subprocess, sys, tempfile, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://droidly.io'
COURSES = ['coroutines', 'fundamentals', 'compose', 'mvvm', 'recyclerview']
KOTLINC, KXC = os.environ.get('KOTLINC'), os.environ.get('KXC', '')
TODAY = datetime.date.today().isoformat()


def esc(s): return html.escape(str(s), quote=True)


def md(s):
    s = esc(s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    return re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)


KW = set('val var fun class interface object data sealed enum abstract open override private protected internal public return if else when for while in is as try catch finally throw suspend import package null true false this super by lateinit const companion init operator repeat'.split())
TOK = re.compile(r'(//[^\n]*)|("(?:\\.|[^"\\])*")|(@[A-Za-z]+)|(\b\d[\d_]*(?:\.\d+)?[Lf]?\b)|([A-Za-z_]\w*)|([\s\S])')


def hl(code):
    out = []
    for m in TOK.finditer(code):
        cm, st, an, nu, w, other = m.groups()
        if cm: out.append(f'<span class="cm">{esc(cm)}</span>')
        elif st: out.append(f'<span class="st">{esc(st)}</span>')
        elif an: out.append(f'<span class="an">{esc(an)}</span>')
        elif nu: out.append(f'<span class="nm">{esc(nu)}</span>')
        elif w: out.append(f'<span class="kw">{w}</span>' if w in KW else f'<span class="tp">{w}</span>' if w[0].isupper() else w)
        else: out.append(esc(other))
    return ''.join(out)


ICONS = {
    'interview': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    'trap': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>',
    'tip': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
}
NOTE_LABEL = {'interview': 'In the interview', 'trap': 'Common mistake', 'tip': 'Tip'}
CHEV_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>'
CHEV_R = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>'
MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>'
ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
SCENE_TITLE = {}


def block(b):
    k = b[0]
    if k == 'p': return f'<p>{md(b[1])}</p>'
    if k == 'h': return f'<h2>{md(b[1])}</h2>'
    if k == 'list': return '<ul>' + ''.join(f'<li>{md(x)}</li>' for x in b[1]) + '</ul>'
    if k == 'code':
        cap = b[2] if len(b) > 2 else ''
        return f'<figure class="cr-code"><figcaption class="cr-code-h"><span>{esc(cap)}</span><span>Kotlin</span></figcaption><pre><code>{hl(b[1])}</code></pre></figure>'
    if k == 'note':
        _, kind, title, text = b
        return f'<aside class="cr-note {kind}"><b>{ICONS[kind]}{esc(NOTE_LABEL[kind])}: {esc(title)}</b><p>{md(text)}</p></aside>'
    if k == 'table':
        head = ''.join(f'<th>{md(h)}</th>' for h in b[1])
        rows = ''.join('<tr>' + ''.join(f'<td>{md(c)}</td>' for c in r) + '</tr>' for r in b[2])
        return f'<div class="cr-table"><table><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
    if k == 'scene':
        return f'<figure class="ca" data-scene="{esc(b[1])}" data-title="Animation: {esc(SCENE_TITLE.get(b[1], b[1]))}"><noscript><p>Turn on JavaScript to play this animation.</p></noscript></figure>'
    raise ValueError(k)


# ---------------------------------------------------------------- checks
def run_kt(code):
    d = tempfile.mkdtemp(); src = os.path.join(d, 'Main.kt'); open(src, 'w').write(code)
    jar = os.path.join(d, 'm.jar'); cp = ['-cp', KXC] if KXC else []
    r = subprocess.run([KOTLINC, src, *cp, '-include-runtime', '-d', jar, '-nowarn'], capture_output=True, text=True)
    if r.returncode: raise SystemExit('compile failed:\n' + code + '\n' + r.stderr)
    r = subprocess.run(['java', '-cp', jar + (os.pathsep + KXC if KXC else ''), 'MainKt'], capture_output=True, text=True, timeout=60)
    return r.stdout.strip()


def check_item(c, course_id):
    assert c['kind'] in ('output', 'predict', 'bug', 'fix'), c['id']
    item = {'id': c['id'], 'topic': course_id, 'kind': c['kind'], 'diff': c['diff'], 'q': c['q'], 'code': c['code'], 'why': c['why']}
    if c['kind'] == 'bug':
        assert 1 <= c['answer'] <= len(c['code'].split('\n')), c['id']
        item['answer'] = c['answer']; item['fix'] = c['fix']
        return item
    if c.get('run'):
        if KOTLINC:
            got = run_kt(c['code'])
            want = c['options'][c['answer']].strip()
            if got != want: raise SystemExit(f"{c['id']}: prints {got!r}, answer says {want!r}")
        else:
            print('  (skipped running', c['id'] + ')')
    opts = list(enumerate(c['options']))
    random.Random(c['id']).shuffle(opts)
    item['options'] = [o for _, o in opts]
    item['answer'] = [i for i, _ in opts].index(c['answer'])
    return item


# ---------------------------------------------------------------- pages
def head(title, desc, path, ld, extra_css=''):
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
<meta property="og:type" content="article"/>
<meta property="og:url" content="{url}"/>
<meta property="og:title" content="{esc(title)}"/>
<meta property="og:description" content="{esc(desc)}"/>
<meta property="og:image" content="{SITE}/assets/og-image.png"/>
<meta property="og:site_name" content="Droidly"/>
<meta name="twitter:card" content="summary_large_image"/>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet"/>
<link rel="stylesheet" href="/assets/topic-pages.css"/>
<link rel="stylesheet" href="/assets/challenge-ui.css"/>
<link rel="stylesheet" href="/assets/course.css"/>
{extra_css}<script async src="https://www.googletagmanager.com/gtag/js?id=G-61G11MD574"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());gtag('config','G-61G11MD574');</script>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body class="cr-page">
<nav class="tp-nav"><a href="/" class="tp-logo"><img src="/assets/logo.png" alt="Droidly" width="32" height="32"/>Droidly</a>
<div class="tp-links"><a href="/questions">Questions</a><a href="/roadmap">Roadmap</a><a href="/practice">Practice</a></div>
<a class="tp-cta" href="/roadmap">Get my plan</a></nav>
"""


def scripts(data, C=None):
    js = json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
    extra = f'<script src="/assets/{C["scenes_js"]}" defer></script>\n' if C and C.get('scenes_js') else ''
    return (f'<script type="application/json" id="cr-data">{js}</script>\n'
            '<script src="/assets/challenge-ui.js" defer></script>\n<script src="/assets/course-anim.js" defer></script>\n' + extra +
            '<script src="/assets/course.js" defer></script>\n<script src="/assets/site-nav.js" defer></script>\n')


def crumbs(items):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(items)]}


def rail(C, cur):
    lis = []
    for i, L in enumerate(C['lessons']):
        cls = 'cr-l' + (' is-cur' if i == cur else '') + (' is-final' if L.get('final') else '')
        lis.append(f'<li><a class="{cls}" data-id="{L["id"]}" href="/courses/{C["slug"]}/{L["slug"]}"{" aria-current=page" if i == cur else ""}>'
                   f'<span class="cr-ln"><span>{i + 1}</span></span><span><b>{esc(L["title"])}</b><small>{L["min"]} min</small></span></a></li>')
    return (f'<aside class="cr-rail" id="crRail" aria-label="Lessons"><div class="cr-rail-h"><a href="/courses/{C["slug"]}/">{esc(C["name"])}</a>'
            f'<small data-done-n>{len(C["lessons"])} lessons</small></div><ol class="cr-ls">{"".join(lis)}</ol></aside><div class="cr-scrim"></div>')


def bar(C, cur):
    n = len(C['lessons'])
    prev = f'<a href="/courses/{C["slug"]}/{C["lessons"][cur - 1]["slug"]}" aria-label="Previous lesson">{CHEV_L}</a>' if cur > 0 else f'<span>{CHEV_L}</span>'
    nxt = f'<a href="/courses/{C["slug"]}/{C["lessons"][cur + 1]["slug"]}" aria-label="Next lesson">{CHEV_R}</a>' if cur < n - 1 else f'<span>{CHEV_R}</span>'
    return (f'<div class="cr-bar"><div class="cr-bar-in"><button type="button" class="cr-menu" aria-controls="crRail" aria-expanded="false">{MENU}Lessons</button>'
            f'<a class="cr-bar-c" href="/courses/{C["slug"]}/">{esc(C["name"])}</a>'
            f'<div class="cr-prog"><span class="cr-prog-t">Lesson {cur + 1} of {n}</span><span class="cr-prog-b"><i data-course style="width:{round(100 * (cur + 1) / n)}%"></i></span></div>'
            f'<div class="cr-bar-nav">{prev}{nxt}</div></div></div>')


def lesson_page(C, cur, meta):
    L = C['lessons'][cur]; n = len(C['lessons'])
    path = f'/courses/{C["slug"]}/{L["slug"]}'
    title = f'{L["title"]}: {C["short"]} course | Droidly'
    if len(title) > 60: title = f'{L["title"]} | {C["short"]} course'
    if len(title) > 60: title = f'{L["title"]} | Droidly'
    desc = f'Lesson {cur + 1} of the free {C["name"]} course for Android interviews: {L["sum"][0].lower() + L["sum"][1:]}'
    desc = desc[:157] + '…' if len(desc) > 158 else desc
    ld = [crumbs([('Droidly', '/'), (C['name'], f'/courses/{C["slug"]}/'), (L['title'], path)]),
          {'@context': 'https://schema.org', '@type': 'LearningResource', 'name': L['title'], 'description': L['sum'], 'url': SITE + path,
           'learningResourceType': 'Lesson', 'isPartOf': {'@type': 'Course', 'name': C['name'], 'url': f'{SITE}/courses/{C["slug"]}/'},
           'timeRequired': f'PT{L["min"]}M', 'inLanguage': 'en', 'isAccessibleForFree': True, 'dateModified': TODAY,
           'provider': {'@type': 'Organization', 'name': 'Droidly', 'url': SITE}}]
    checks = [check_item(c, C['id']) for c in L.get('checks', [])]
    body = ''.join(block(b) for b in L['body'])
    take = ('<section class="cr-take"><h2>Key takeaways</h2><ul>' + ''.join(f'<li>{md(t)}</li>' for t in L['takeaways']) + '</ul></section>') if L['takeaways'] else ''
    check = (f'<section class="cr-check" id="check"><div class="cr-check-h"><h2>Quick check</h2><span>{len(checks)} questions</span></div>'
             '<div class="cr-cq"><p class="cr-sum">Loading…</p></div></section>') if checks else ''
    final = ''
    if L.get('final'):
        final = ('<section class="cr-final" data-final><div class="cr-final-start"><b>What you will get</b><ul>'
                 f'<li>{esc(C["final"]["code"])}: read the code, find the bug, pick the fix</li>'
                 '<li>1 production scenario in 3 steps, the way an interviewer drills in</li>'
                 '<li>An explanation after every answer, and a score at the end</li></ul>'
                 '<button type="button" class="cr-btn" data-start>Start the interview check</button></div></section>')
    prev = (f'<a class="cr-fprev" href="/courses/{C["slug"]}/{C["lessons"][cur - 1]["slug"]}"><small>Previous</small><b>{esc(C["lessons"][cur - 1]["title"])}</b></a>'
            if cur > 0 else f'<a class="cr-fprev" href="/courses/{C["slug"]}/"><small>Back to</small><b>Course overview</b></a>')
    if cur < n - 1:
        nx = C['lessons'][cur + 1]
        nxt = f'<a class="cr-fnext" href="/courses/{C["slug"]}/{nx["slug"]}"><small>Complete and continue</small><b>{esc(nx["title"])}</b></a>'
    else:
        nxt = f'<a class="cr-fnext is-done" href="/courses/{C["slug"]}/"><small>Finished?</small><b>Back to the course</b></a>'
    pre = f'<link rel="prefetch" href="/courses/{C["slug"]}/{C["lessons"][cur + 1]["slug"]}"/>\n' if cur < n - 1 else ''
    data = {'course': {'id': C['id'], 'slug': C['slug'], 'name': C['name']}, 'lessons': meta, 'cur': cur, 'checks': checks}
    if L.get('final'): data.update(finalTopics=C['final']['topics'], practice={'href': C['practice'][0], 'label': C['practice'][1]}, topicName=C['topic_name'])
    return head(title, desc, path, ld, pre) + bar(C, cur) + f"""<div class="cr-layout">
{rail(C, cur)}
<main class="cr-main" id="top">
<header class="cr-head"><span class="cr-kick">Lesson {cur + 1}<i></i>{L["min"]} min</span><h1>{esc(L["title"])}</h1><p class="cr-sum">{md(L["sum"])}</p></header>
<article class="cr-body">{body}</article>
{final}{take}{check}
<div class="cr-save" hidden><span>Log in to save your progress and your check scores.</span><button type="button" class="cr-btn ghost" data-login>Log in</button></div>
<nav class="cr-foot" aria-label="Lesson navigation">{prev}{nxt}</nav>
<p class="cr-keys">Tip: <kbd>←</kbd> <kbd>→</kbd> move between lessons</p>
</main>
</div>
""" + scripts(data, C) + '</body>\n</html>\n'


def overview(C, meta):
    path = f'/courses/{C["slug"]}/'
    n = len(C['lessons']); mins = sum(L['min'] for L in C['lessons'])
    scenes = sum(1 for L in C['lessons'] for b in L['body'] if b[0] == 'scene')
    ld = [crumbs([('Droidly', '/'), (C['name'], path)]),
          {'@context': 'https://schema.org', '@type': 'Course', 'name': C['name'], 'description': C['desc'], 'url': SITE + path,
           'provider': {'@type': 'Organization', 'name': 'Droidly', 'sameAs': SITE},
           'isAccessibleForFree': True, 'inLanguage': 'en', 'timeRequired': f'PT{mins}M', 'educationalLevel': 'Intermediate',
           'teaches': C['outcomes'], 'offers': {'@type': 'Offer', 'price': 0, 'priceCurrency': 'USD', 'category': 'Free'},
           'hasCourseInstance': {'@type': 'CourseInstance', 'courseMode': 'Online', 'courseWorkload': f'PT{mins}M'},
           'syllabusSections': [{'@type': 'Syllabus', 'name': L['title'], 'description': L['sum'], 'timeRequired': f'PT{L["min"]}M'} for L in C['lessons']]}]
    items = ''.join(
        f'<li><a href="/courses/{C["slug"]}/{L["slug"]}" data-id="{L["id"]}"><span class="cr-ln"><span>{i + 1}</span></span>'
        f'<span><b>{esc(L["title"])}</b><small>{esc(L["sum"])}</small></span><span class="cr-min">{L["min"]} min</span></a></li>'
        for i, L in enumerate(C['lessons']))
    sep = '<svg class="ic ic-16" aria-hidden="true"><use href="/assets/icons.svg#chevron-right"/></svg>'
    data = {'course': {'id': C['id'], 'slug': C['slug'], 'name': C['name']}, 'lessons': meta, 'cur': -1, 'checks': []}
    return head(C['title'], C['desc'], path, ld) + f"""<header class="cr-hero"><div class="cr-hero-in"><div>
<nav class="tp-crumb" aria-label="Breadcrumb"><a href="/">Droidly</a>{sep}<a href="/#courses">Courses</a>{sep}<span aria-current="page">{esc(C["short"])}</span></nav>
<span class="cr-pill">Short course · Free</span>
<h1>{esc(C["h1"])}</h1>
<p>{esc(C["intro"])}</p>
<div class="cr-stats"><div><b>{n}</b><span>short lessons</span></div><div><b>{round(mins / 5) * 5} min</b><span>in total</span></div><div><b>{scenes}</b><span>animations</span></div><div><b>{C["level"]}</b><span>level</span></div></div>
<div class="cr-hero-acts"><a class="cr-btn" data-cta href="/courses/{C["slug"]}/{C["lessons"][0]["slug"]}"><span>Start the course</span>{ARROW}</a><span class="cr-hero-note" data-cta-note>Free. Log in to save your progress.</span></div>
</div><div class="cr-hero-img"><img src="{C["cover"]}" width="800" height="533" alt=""/></div></div></header>
<main class="cr-ov" id="top"><section>
<h2>Lessons</h2>
<div class="cr-ovp"><span class="cr-prog-b"><i data-course style="width:0%"></i></span><span data-done-n>{n} lessons</span></div>
<ol class="cr-ovl">{items}</ol>
</section>
<aside class="cr-side">
<div class="cr-box"><h3>You will be able to</h3><ul>{"".join(f"<li>{esc(o)}</li>" for o in C["outcomes"])}</ul></div>
<div class="cr-box qs"><h3>Interview questions it prepares you for</h3><ul>{"".join(f"<li>{esc(q)}</li>" for q in C["questions"])}</ul></div>
<div class="cr-box"><h3>Want more depth?</h3><ul>{"".join(f'<li><a href="{esc(h)}">{esc(t)}</a></li>' for h, t in C["more"])}</ul></div>
</aside></main>
""" + scripts(data, C) + '</body>\n</html>\n'


def load_course(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(ROOT, 'tools', 'courses', name + '.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m.COURSE


if __name__ == '__main__':
    made = []
    for name in COURSES:
        C = load_course(name)
        meta = [{'id': L['id'], 'slug': L['slug'], 'title': L['title'], 'min': L['min'], **({'final': True} if L.get('final') else {})} for L in C['lessons']]
        out = os.path.join(ROOT, 'courses', C['slug']); os.makedirs(out, exist_ok=True)
        assert len(C['title']) <= 60 and len(C['desc']) <= 160, (len(C['title']), len(C['desc']))
        open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(overview(C, meta)); made.append(f'courses/{C["slug"]}/index.html')
        for i, L in enumerate(C['lessons']):
            open(os.path.join(out, L['slug'] + '.html'), 'w', encoding='utf-8').write(lesson_page(C, i, meta)); made.append(f'courses/{C["slug"]}/{L["slug"]}.html')
            print(f'  {i + 1:2}. {L["slug"]}  ({len(L.get("checks", []))} checks)')
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'apply_site.py'), ROOT] + made, check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'version_assets.py')], check=True)
