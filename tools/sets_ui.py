"""Shared markup for the ready-made sets (Top 50, Top 20, Top 5 system designs) and the Android system design hub,
in the site's own design (assets/sets.css, assets/sets.js): a dark header band like Daily practice and the roadmap,
question cards with the answer behind "Show answer", a "Practise one by one" mode, and the system design cards
from the Questions page (questions.html, #topic-sysdesign)."""
import html, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = '<link rel="stylesheet" href="/assets/sets.css"/>\n<script src="/assets/sets.js" defer></script>\n'


def esc(s): return html.escape(str(s), quote=True)


def ic(name, size=20):
    cls = 'ic' + ('' if size == 20 else f' ic-{size}')
    return f'<svg class="{cls}" aria-hidden="true"><use href="/assets/icons.svg#{name}"/></svg>'


def add_assets(page):
    """Put the set styles and script in <head> (after the topic page stylesheet, so they win)."""
    i = page.lower().index('</head>')
    return page[:i] + ASSETS + page[i:]


def hero(kicker, h1, intro, stats, acts):
    st = ''.join(f'<div><b>{esc(v)}</b><span>{esc(k)}</span></div>' for v, k in stats)
    return (f'<section class="st-hero"><div class="st-tags"><span class="st-pill">{esc(kicker)}</span></div>'
            f'<h1>{esc(h1)}</h1><p class="st-intro">{esc(intro)}</p>'
            f'<div class="st-stats">{st}</div><div class="st-acts">{acts}</div></section>')


def sets_nav(sets, current):
    return ('<nav class="st-sets" aria-label="Question sets">' +
            ''.join(f'<a href="/{s["slug"]}"{" aria-current=page" if s["slug"] == current else ""}>{esc(s["name"])}</a>' for s in sets) +
            '</nav>')


_SD = None
def sd_cards_data():
    """The system design cards as they are on the Questions page, keyed by href."""
    global _SD
    if _SD is None:
        t = open(os.path.join(ROOT, 'questions.html'), encoding='utf-8').read()
        _SD = {}
        for m in re.finditer(r'<a class="sd-card" href="([^"]+)">(.*?)</a>', t, re.S):
            _SD[m.group(1)] = m.group(2)
    return _SD


def sd_grid(hrefs, numbered=True):
    data = sd_cards_data()
    out = []
    for i, h in enumerate(hrefs, 1):
        inner = data.get(h)
        if not inner:
            continue
        if numbered:
            inner = re.sub(r'(<span class="sdx-n" aria-hidden="true">)\d+(</span>)', lambda m: f'{m.group(1)}{i:02d}{m.group(2)}', inner, count=1)
        out.append(f'<a class="sd-card" href="{esc(h)}">{inner}</a>')
    return '<div class="st-sds">' + ''.join(out) + '</div>'
