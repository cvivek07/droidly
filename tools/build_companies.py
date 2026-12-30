#!/usr/bin/env python3
"""Company tags and company pages, built from the review sheet ("Company-tagged Android interview questions").
Usage: python3 tools/build_companies.py <sheet.xlsx> <design-sheet.xlsx>      (run from the repo root; download both Claude Sheets as .xlsx)
The second sheet ("Android system design questions by company") gives each system design question its topic.

Writes
- assets/company-questions.json: "Asked at ..." tags and the Company menu on the question pages (assets/company-tags.js)
- <company>-android-interview-questions.html for every company with an interview report and MIN_PAGE or more questions
- company-wise-android-interview-questions.html: all companies, and the questions asked at the most companies
- share-interview-experience.html (the form itself is drawn by assets/share-experience.js)
- the "By company" slider on the homepage (between the companies:start and companies:end comments in index.html)
- tools/company-designs.json: the system design questions by topic, for the system design page (sysdesign_page in tools/build_topic_pages.py)
- "Asked at 3 companies" on the system design cards (questions.html and the pages that copy them) and assets/design-tags.js on the walkthroughs
- sitemap.xml
A company's logo is assets/companies/<slug>.svg, .webp or .png. Without a file, logo tiles show the company's initial and lines of text show only its name.

Rows marked Reject and interviews for React Native roles are left out, everything else is used. "In Droidly?" = Yes tags that Droidly question. "Close match" and
"New" rows are other questions, so they never tag one: the company page lists them, with a link to the similar question.
A design question on that tab is left out when a report from the same company has the same Droidly match.
The Unsourced tab holds company names from a public GitHub list, not interview reports: its rows count as questions only.
Questions are short descriptions in our own words, each linked to the page it came from."""
import collections, glob, json, os, re, subprocess, sys
import openpyxl
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_topic_pages import ROOT, SITE, TOPICS, FOOT, esc, ic, head, ld_for, load, short_answer
import sets_ui as SU

HUB = 'company-wise-android-interview-questions'
SUFFIX = '-android-interview-questions'
MIN_PAGE = 4          # fewer questions than this: listed on the hub page, no page of its own
SHARE = 'share-interview-experience'
SHOWN = 4            # company logos under a question on the hub page, then "+5"
DARK_LOGOS = {'uber', 'razorpay', 'meesho', 'paytm', 'cred', 'incred', 'expedia', 'urban-company', 'mercedes-benz', 'wipro', 'paypal', 'booking-com'}      # can't be seen on the dark hero without a white tile
MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
LONG = dict(zip(MONTHS, 'January February March April May June July August September October November December'.split()))


def when(s):
    """'Nov 2023' / 'About May 2023' -> sortable 202311; '2025' -> 202500; no date -> 0"""
    y = re.search(r'(20\d\d)', s or '')
    if not y: return 0
    m = re.search('|'.join(MONTHS), s)
    return int(y.group(1)) * 100 + (MONTHS.index(m.group(0)) + 1 if m else 0)


def long_date(s):
    return re.sub('|'.join(MONTHS), lambda m: LONG[m.group(0)], s.replace('About ', 'about '))


def plural(n, w): return f'{n} {w}' + ('' if n == 1 else 's')
def join(l): return l[0] if len(l) == 1 else ', '.join(l[:-1]) + ' and ' + l[-1]


def read(path):
    """-> rows: dict(c name, slug, a question, match, id, kind, topic, d date, role, site, url, report bool)"""
    wb = openpyxl.load_workbook(path)
    out, skipped = [], collections.Counter()
    def table(name):
        ws = wb[name]; h = [c.value for c in ws[1]]
        for r in ws.iter_rows(min_row=2):
            if r[0].value: yield {k: r[i].value for i, k in enumerate(h) if k}, (r[h.index('Source')].hyperlink.target if r[h.index('Source')].hyperlink else ''), r[0].row
    for v, url, n in table('Questions'):
        if v['Decision'] == 'Reject': skipped['rejected'] += 1; continue
        if 'React Native' in (v['Role'] or ''): skipped['not an Android role'] += 1; continue
        site = v['Source']
        if v['Evidence'] != 'Read in full': url, site = '', f'{site}, no longer listed'    # only seen in a search preview: nothing to link to
        elif not url.startswith('https://'): sys.exit(f'Questions row {n}: no source link')
        kind = {'Topic only': 'topic', 'Coding task': 'code', 'System design': 'design'}.get(v['Kind'], 'q')
        if kind == 'q' and v['Topic or round'] in ('Machine coding', 'Take-home'): kind = 'code'
        out.append(dict(c=v['Company'], a=v['Question asked'], match=v['In Droidly?'], id=v['Droidly ID'] or '', kind=kind, topic=v['Topic or round'],
                        d='' if v['Reported'] in (None, 'Not stated') else str(v['Reported']), role=v['Role'] or '', site=site, url=url, report=True))
    known = {(r['c'], r['id']) for r in out if r['id']}
    for v, url, n in table('Unsourced'):
        a = v['Question listed']
        if a.startswith('Design ') and (v['Company'], v['Droidly ID']) in known: skipped['also in a report'] += 1; continue
        out.append(dict(c=v['Company'], a=a, match=v['In Droidly?'], id=v['Droidly ID'] or '',
                        kind='design' if a.startswith('Design ') else 'code' if a.startswith('Implement ') else 'q', topic='', d='', role='', site=v['Source'], url=url, report=False))
    for r in out: r['slug'] = re.sub(r'[^a-z0-9]+', '-', r['c'].lower()).strip('-')
    return out, skipped


# ---------- pages ----------
OUT = '<svg class="cp-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>'
CHEV = '<svg class="st-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
NEXT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'


def src(r):
    s = f'<a href="{esc(r["url"])}" target="_blank" rel="noopener nofollow">{esc(r["site"])}{OUT}</a>' if r['url'] else esc(r['site'])
    return ' · '.join(x for x in (esc(r['d']), s) if x)


def q_href(qid):
    t, n = qid.split(':')
    return f'/sysdesign_{n}' if t == 'sysdesign' else f'/{TOPICS[t][0]}#q{n}'


def crumbs(*items):
    sep = ic('chevron-right', 16)
    return ('<nav class="tp-crumb" aria-label="Breadcrumb">' + sep.join(f'<a href="{h}">{esc(t)}</a>' for t, h in items[:-1]) + sep
            + f'<span aria-current="page">{esc(items[-1][0])}</span></nav>')


def logo_file(slug):
    return next((f'/assets/companies/{slug}.{ext}' for ext in ('svg', 'webp', 'png') if os.path.exists(os.path.join(ROOT, f'assets/companies/{slug}.{ext}'))), '')


def like(r, title):
    """The link from a question to Droidly's own page on it, or on something close"""
    if not r['id']: return ''
    sd = r['id'].startswith('sysdesign:')
    return f'<a class="cp-like" href="{q_href(r["id"])}">' + (('Read the walkthrough' if sd else 'Read the answer') if r['match'] == 'Yes' else f'Similar {"walkthrough" if sd else "question"}: {esc(title[r["id"]])}') + '</a>'


def tile(c, cls='co-t'):
    """The logo in a square tile; the company's name is always next to it."""
    f = logo_file(c['slug'])
    return f'<span class="{cls} has"><img src="{f}" alt="" loading="lazy" decoding="async"/></span>' if f else f'<span class="{cls}" aria-hidden="true">{esc(c["name"][0])}</span>'


def named(slug, name):
    """A company name in a line of text, with its small logo"""
    f = logo_file(slug)
    return f'<span class="co-n">{f"""<img class="co-i" src="{f}" alt="" width="18" height="18" loading="lazy" decoding="async"/>""" if f else ""}{esc(name)}</span>'


def alone(slug, name):
    """A blurred logo in a list of companies under a question. assets/company-pages.js adds the names for signed-in readers."""
    f = logo_file(slug)
    return f'<img class="co-l" data-c="{slug}" src="{f}" alt="" loading="lazy" decoding="async"/>' if f else f'<i data-c="{slug}"></i>'


def share_box(co=None):
    q = f'Interviewed at {esc(co["name"])}?' if co else 'Interviewed for an Android role?'
    return (f'<section class="st-sec cp-share"><div><h2>{q}</h2><p>Share how it went and help the next person prepare.</p></div>'
            f'<a class="cm-b pri" href="/{SHARE}{"?company=" + co["slug"] if co else ""}">Share your experience</a></section>')


def shared(title):
    return f'<section class="st-sec" id="cpShared" hidden><h2 class="st-h2">{esc(title)}</h2><div class="cm-xps"></div></section>'


def page(slug, title, desc, crumb, body, trail, items, attrs='', script='company-pages', signup=('one-tap',)):
    assert len(title) <= 60 and len(desc) <= 160, (slug, len(title), len(desc), desc)
    ld = ld_for(title, desc, slug, crumb)
    ld[0]['itemListElement'] = [{'@type': 'ListItem', 'position': i, 'name': t, 'item': SITE + h} for i, (t, h) in enumerate(trail, 1)]
    if items: ld.append({'@context': 'https://schema.org', '@type': 'ItemList', 'name': crumb, 'numberOfItems': len(items),
               'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': n, **({'url': SITE + u} if u else {})} for i, (n, u) in enumerate(items, 1)]})
    out = SU.add_assets(head(title, desc, slug, ld) + f'<main class="st cp" id="top"{attrs}>\n{body}\n</main>\n' + FOOT)
    i = out.lower().index('</head>')
    out = out[:i] + (f'<link rel="stylesheet" href="/assets/company-pages.css"/>\n<link rel="stylesheet" href="/assets/community.css"/>\n'
                      + (f'<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2" defer></script>\n' + ''.join(f'<script src="/assets/{x}.js" defer></script>\n' for x in ('auth-dialog',) + signup) if signup else '')
                      + f'<script src="/assets/community.js" defer></script>\n<script src="/assets/{script}.js" defer></script>\n') + out[i:]
    open(os.path.join(ROOT, slug + '.html'), 'w', encoding='utf-8').write(out)


def company_page(co, companies, data):
    name, rows = co['name'], co['rows']
    byq = collections.OrderedDict()
    for r in sorted((r for r in rows if r['tag']), key=lambda r: (r['kind'] == 'topic', -when(r['d']))): byq.setdefault(r['id'], []).append(r)
    cards = []
    for i, (qid, rs) in enumerate(byq.items(), 1):
        t, n = qid.split(':'); q = data[t]['qs'][int(co['pos'][qid])]
        asked = ''.join(f'<li>{"Topic: " if r["kind"] == "topic" else ""}<b>{esc(r["a"])}</b><span>{esc(r["role"]) + " · " if r["role"] else ""}{src(r)}</span></li>' for r in rs)
        cards.append(
            f'<li class="st-q" data-t="{t}" data-id="{qid}" id="q-{i}"><h3 class="st-qh"><button type="button" class="st-q-h" aria-expanded="false" aria-controls="a-{i}">'
            f'<span class="st-num">{i}</span><span class="st-q-t"><span class="st-qq">{esc(q["q"])}</span><span class="st-chips"><span class="st-t">{esc(data[t]["name"])}</span>'
            f'<span class="st-d {q["d"]}">{q["d"].capitalize()}</span></span></span>{CHEV}</button></h3>'
            f'<p class="st-hint">{ic("mic", 16)}Say your answer out loud first, then open the model answer.<button type="button" class="st-btn st-btn-p st-show">{ic("eye", 16)}Show answer</button></p>'
            f'<div class="st-a" id="a-{i}" role="region"><div class="st-a-in"><div class="st-a-b"><div class="cp-asked"><span class="st-a-l">How {esc(name)} asked it</span><ul>{asked}</ul></div>'
            f'<span class="st-a-l">Answer</span><div class="cp-ans"><p class="answer-text">{esc(short_answer(q["a"]))}</p>'
            f'<p class="cp-full"><a href="{q_href(qid)}">Read the full answer with code</a></p></div>'
            f'<div class="st-a-f"><span class="st-judge"><button type="button" class="st-btn st-btn-p" data-v="1">{ic("check", 16)}I knew it</button>'
            f'<button type="button" class="st-btn st-btn-g" data-v="0">{ic("rotate-ccw", 16)}Revisit later</button></span>'
            f'<button type="button" class="st-next">Next question{NEXT}</button></div></div></div></div></li>')
    # what the reports cover
    areas = collections.Counter(r['topic'] for r in rows if r['topic'] and r['kind'] in ('q', 'topic') and r['topic'] not in ('Machine coding', 'Take-home', 'System design', 'Discussion'))
    top = [a for a, _ in areas.most_common(3)]
    others = [r for r in rows if not r['tag']]
    groups = [(k, sorted((r for r in others if r['kind'] == k), key=lambda r: -when(r['d']))) for k in ('code', 'design', 'q', 'topic')]
    n_code, n_design = (len(l) for _, l in groups[:2])
    dates = sorted({when(r['d']): r['d'] for r in rows if when(r['d'])}.items())
    span = '' if not dates else f' ({long_date(dates[0][1])})' if len(dates) == 1 else f' between {long_date(dates[0][1])} and {long_date(dates[-1][1])}'
    h1 = f'{name} Android Interview Questions'
    rounds = [plural(n_code, 'coding task')] * bool(n_code) + [plural(n_design, 'system design question')] * bool(n_design)
    intro = (f'{len(rows)} questions and topics that candidates say came up in {name} Android interviews, collected from {plural(len(co["reports"]), "interview report")}{span}{" and a public question list" if any(not r["report"] for r in rows) else ""}. '
             + (f'All {len(rows)} are from the system design round.' if n_design == len(rows) else (f'They lean towards {join([a if a in ("Android", "Kotlin", "Compose") else a.lower() for a in top])}' if len(top) > 1 else f'Most are about {top[0]}' if top else 'They come from hands-on rounds')
             + (f', and include {join(rounds)}.' if rounds else '.')))
    stats = [(len(rows), 'questions'), (len(co['reports']), 'interview report' + 's' * (len(co['reports']) > 1))] + ([(dates[-1][1].replace('About ', ''), 'latest report')] if dates else [])
    acts = (f'<button type="button" class="st-btn st-btn-w" data-st-play>{ic("play")}Practise one by one</button><a class="st-btn st-btn-o" href="/roadmap">Get a plan for your level</a>')
    by = collections.Counter(q.split(':')[0] for q in byq)
    chips = ''.join(f'<button type="button" class="st-chip" data-f="{t}" aria-pressed="false">{esc(data[t]["name"])} <span>{n}</span></button>' for t, n in by.most_common())
    bar = f'<div class="st-bar"><div class="st-filter" role="group" aria-label="Show topic"><button type="button" class="st-chip" data-f="" aria-pressed="true">All <span>{len(byq)}</span></button>{chips}</div></div>' if len(by) > 1 else ''
    HEADS = {'code': ('Machine coding and take-home tasks', '/machine-coding/', 'Practise machine coding'), 'design': ('System design questions', '/android-system-design-interview-questions', 'Read system design walkthroughs'),
             'q': ('More questions asked', '', ''), 'topic': ('Topics to revise', '', '')}
    lists = ''
    for k, l in groups:
        if not l: continue
        t, h, go = HEADS[k]
        lis = ''.join(f'<li><p class="cp-q">{esc(r["a"])}</p>' + like(r, co['title'])
                      + f'<span class="cp-m">{src(r)}</span></li>' for r in l)
        lists += f'<section class="st-sec"><div class="cp-sh"><h2 class="st-h2">{t} <span>{len(l)}</span></h2>{f"<a class=cp-go href={h}>{go}</a>" if h else ""}</div><ul class="cp-list">{lis}</ul></section>'
    rep = collections.OrderedDict()
    for r in sorted(rows, key=lambda r: -when(r['d'])): rep.setdefault((r['role'], r['site'], r['url'], r['d'], r['report']), []).append(r)
    reps = ''.join(f'<li><p class="cp-q">{esc(k[0] or "List of questions, role not stated")}</p><span class="cp-m">{plural(len(l), "question")} · {src(l[0])}</span></li>' for k, l in rep.items())
    others_nav = ''.join(f'<a href="{c["url"]}">{tile(c)}<span>{esc(c["name"])}<small>{plural(c["total"], "question")}</small></span></a>' for c in companies if c['url'] and c is not co)
    body = (crumbs(('Droidly', '/'), ('Questions by company', '/' + HUB), (name, '')) + SU.hero(f'Asked at {name}', h1, intro, stats, acts if cards else acts[acts.index('<a'):]).replace('<div class="st-tags">', '<div class="st-tags">' + tile(co), 1)
            + f'<div class="st-player" hidden aria-live="polite"><div class="st-player-t"><b>Question <span data-st-i>1</span> of <span data-st-n>{len(byq)}</span></b>'
              f'<span class="st-score"><span>{ic("check", 16)}<b data-st-k>0</b> knew</span><span>{ic("rotate-ccw", 16)}<b data-st-r>0</b> to revisit</span></span>'
              f'<button type="button" class="st-x" data-st-exit>Exit</button></div><span class="st-track"><i data-st-bar></i></span></div>'
            + (f'<section class="st-sec"><h2 class="st-h2">{esc(name)} questions with answers <span>{len(byq)}</span></h2>{bar}<ol class="st-list">{"".join(cards)}</ol><div class="st-done" hidden></div></section>' if cards else '')
            + '<section class="st-sec" id="cpMembers" hidden><h2 class="st-h2">Also tagged by Droidly members</h2><ul class="cp-list"></ul></section>'
            + shared(f'{name} interview experiences') + lists + share_box(co)
            + f'<section class="st-sec"><h2 class="st-h2">Where these questions come from</h2><ul class="cp-list">{reps}</ul></section>'
            + f'<section class="st-sec"><h2 class="st-h2">Android interview questions at other companies</h2><nav class="cp-cos" aria-label="Other companies">{others_nav}</nav></section>')
    title = f'{name} Android Interview Questions and Answers (2026)'
    if len(title) > 60 or not cards: title = f'{name} Android Interview Questions (2026)'
    desc = f'{len(rows)} questions asked in {name} Android interviews, from candidate reports: {join([a if a in ("Android", "Kotlin", "Compose") else a.lower() for a in top]) if top else "hands-on rounds"}' + (', plus coding and design rounds' if n_code and n_design else '') + '. With answers.'
    if n_design == len(rows): desc = f'{len(rows)} system design questions asked in {name} Android interviews, from candidate reports, with walkthroughs of the same or similar designs.'
    if len(desc) > 160: desc = desc.replace(' asked in ', ' from ', 1)
    page(co['url'][1:], title, desc, h1, body, [('Droidly', '/'), ('Questions by company', '/' + HUB), (name, co['url'])],
         [(data[q.split(':')[0]]['qs'][int(co['pos'][q])]['q'], q_href(q)) for q in byq],
         ' data-company="' + co['slug'] + '" data-name="' + esc(name) + '" data-topics="' + esc(json.dumps({t: '/' + v[0] for t, v in TOPICS.items()}, separators=(',', ':'))) + '"', signup=('one-tap', 'save-prompt'))
    co['top'] = top


def hub_page(companies, tagged, title):
    paged, small = [c for c in companies if c['url']], [c for c in companies if not c['url']]
    total, reports = sum(c['total'] for c in companies), sum(len(c['reports']) for c in companies)
    cards = ''.join(f'<a class="cp-co" href="{c["url"]}"><span class="cp-co-h">{tile(c)}<span><b>{esc(c["name"])}</b><span>{plural(c["total"], "question")}</span></span></span>'
                    f'<small>{esc(", ".join(c["top"]))}</small></a>' for c in paged)
    common = sorted(((len({r['slug'] for r in rs}), qid, rs) for qid, rs in tagged.items()), key=lambda x: (-x[0], x[1]))[:12]
    size = {c['slug']: c['total'] for c in companies}
    def few(rs): return sorted({(r['slug'], r['c']) for r in rs}, key=lambda x: (not logo_file(x[0]), -size[x[0]], x[1].lower()))[:SHOWN]      # companies with a logo and the most questions first
    com = ''.join(f'<li><a class="cp-q" href="{q_href(qid)}">{esc(title[qid])}</a><span class="cp-m">{n} companies</span><span class="cp-who" data-n="{n}"><span class="ct-blur" aria-hidden="true">{"".join(alone(*x) for x in few(rs))}</span>{f"<span class=cp-plus>+{n - SHOWN}</span>" if n > SHOWN else ""}</span></li>' for n, qid, rs in common)
    rest = ''.join(f'<li><p class="cp-q">{esc(r["a"])}</p>' + like(r, title)
                   + f'<span class="cp-m">{named(c["slug"], c["name"])} · {src(r)}</span></li>' for c in small for r in c['rows'])
    h1 = 'Company-wise Android Interview Questions'
    intro = (f'What Android candidates say they were asked, sorted by company: {total} questions and topics, nearly all from {reports} interview reports at {len([c for c in companies if c["reports"]])} companies, including '
             + join([c['name'] for c in paged[:5]]) + '. Pick your company to see its questions, coding tasks and design rounds, with answers.')
    acts = f'<a class="st-btn st-btn-w" href="{paged[0]["url"]}">Start with {esc(paged[0]["name"])}</a><a class="st-btn st-btn-o" href="/questions">All 600+ questions</a>'
    # logos without a tile, so only the ones that stand out on the dark green; the rest are in "+n"
    row = [c for c in paged if c['slug'] not in DARK_LOGOS and logo_file(c['slug'])][:12]
    wall = (''.join(f'<a href="{c["url"]}"><img src="{logo_file(c["slug"])}" alt="{esc(c["name"])}" title="{esc(c["name"])}" decoding="async"/></a>' for c in row)
            + f'<a class="cp-more" href="#pick" aria-label="See all {len(paged)} companies"><span class="cp-wide">+{len(paged) - len(row)}</span><span class="cp-small">+{len(paged) - 6}</span></a>')
    body = (crumbs(('Droidly', '/'), ('Android interview questions', '/questions'), ('By company', '')) + SU.hero('By company', h1, intro, [(len(paged), 'company pages'), (total, 'questions'), (reports, 'interview reports')], acts).replace('<h1>Company-wise', '<h1><span class="cp-nb">Company-wise</span>')
            .replace('<div class="st-stats">', f'<nav class="cp-logos" aria-label="Popular companies">{wall}</nav><div class="st-stats">')
            + f'<section class="st-sec" id="pick"><h2 class="st-h2">Pick a company</h2><div class="cp-grid">{cards}</div></section>'
            + shared('Latest interview experiences') + share_box()
            + f'<section class="st-sec"><h2 class="st-h2">Questions asked at the most companies</h2><ul class="cp-list">{com}</ul></section>'
            + (f'<section class="st-sec"><h2 class="st-h2">Also asked at {esc(join([c["name"] for c in small]))}</h2><ul class="cp-list">{rest}</ul></section>' if rest else '')
            + '<section class="st-sec"><h2 class="st-h2">How we collect these</h2><p class="cp-note">Candidates shared these on public sites such as LeetCode, Medium, Glassdoor and GeeksforGeeks. A few come from a public GitHub question list. We read each report, describe the question in our own words and link to the source. '
              'Most companies have one to five reports, so treat them as examples of the style, not a list of what you will be asked. Droidly is not connected to any of these companies.</p></section>')
    page(HUB, 'Company-wise Android Interview Questions (2026)', f'Android interview questions asked at {", ".join(c["name"] for c in paged[:4])} and more: {total} questions from candidate reports, with answers and coding rounds.',
         h1, body, [('Droidly', '/'), ('Android interview questions', '/questions'), (h1, '/' + HUB)], [(c['name'] + ' Android Interview Questions', c['url']) for c in paged])


def read_topics(path):
    """-> {(company, question): topic} from the system design sheet"""
    ws = openpyxl.load_workbook(path)['Questions']; h = [c.value for c in ws[1]]; a, b, t = (h.index(x) for x in ('Company', 'Question asked', 'Topic'))
    return {(r[a], r[b]): r[t] for r in ws.iter_rows(min_row=2, values_only=True) if r[a]}


LAST = ('Open-ended app or screen', 'General design, not Android-specific')      # these topics go to the end


def designs(rows, companies, topics, title):
    """The system design questions by topic, as the system design page shows them. Company names are open there, as on the company pages: people search for them."""
    url = {c['slug']: c['url'] for c in companies}
    got = [(topics[r['c'], r['a']], r) for r in rows if (r['c'], r['a']) in topics]
    if len(got) != len(topics): sys.exit(f'Not in the company sheet: {set(topics) - {(r["c"], r["a"]) for _, r in got}}')
    by = collections.defaultdict(list)
    for t, r in got: by[t].append(r)
    def who(r): n = named(r['slug'], r['c']); return f'<a class="dq-co" href="{url[r["slug"]]}">{n}</a>' if url[r['slug']] else n
    out = [dict(topic=t.replace(', not Android-specific', ''), n=len(l), html=''.join(f'<li><p class="cp-q">{esc(r["a"])}</p>{like(r, title)}<span class="cp-m">{who(r)} · {src(r)}</span></li>' for r in sorted(l, key=lambda r: -when(r['d']))))
           for t, l in sorted(by.items(), key=lambda x: (x[0] in LAST, -len(x[1]), x[0]))]
    big = collections.Counter(r['c'] for _, r in got)
    json.dump(dict(total=len(got), companies=len(big), topics=out), open(os.path.join(ROOT, 'tools/company-designs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # who asked for each walkthrough: "Yes" is the same design, anything else is close to it
    q = collections.defaultdict(list)
    for r in sorted((r for r in rows if r['id'].startswith('sysdesign:') and r['report']), key=lambda r: (r['match'] != 'Yes', -when(r['d']))):
        q[r['id'].split(':')[1]].append(dict(c=r['slug'], a=r['a'], d=r['d'], role=r['role'], site=r['site'], url=r['url'], same=r['match'] == 'Yes'))
    return q


def design_cards(q):
    """"Asked at 3 companies" on the cards in questions.html (the other pages copy them), and the script on every walkthrough"""
    p = os.path.join(ROOT, 'questions.html'); s = open(p, encoding='utf-8').read()
    def card(m):
        n = len({x['c'] for x in q.get(m.group(1), []) if x['same']})
        label = f'{ic("briefcase")}Asked at {n} {"company" if n == 1 else "companies"}' if n else f'{ic("layers")}With diagrams'
        return re.sub(r'(<span class="sdx-meta">).*?</span>', lambda k: k.group(1) + label + '</span>', m.group(0), count=1, flags=re.S)
    s = re.sub(r'<a class="sd-card" href="/sysdesign_(\w+)">.*?</a>', card, s, flags=re.S)
    open(p, 'w', encoding='utf-8').write(s)
    for f in glob.glob(os.path.join(ROOT, 'sysdesign_*.html')):
        s = open(f, encoding='utf-8').read(); on = os.path.basename(f)[10:-5] in q
        s = re.sub(r'<link rel="stylesheet" href="/assets/(?:community|company-tags|design-tags)\.css[^>]*>\n|<script src="/assets/design-tags\.js[^>]*></script>\n', '', s)
        if on:
            i = s.index('</head>')
            s = s[:i] + ''.join(f'<link rel="stylesheet" href="/assets/{x}.css"/>\n' for x in ('community', 'company-tags', 'design-tags')) + '<script src="/assets/design-tags.js" defer></script>\n' + s[i:]
        open(f, 'w', encoding='utf-8').write(s)


def design_pages():
    """The system design page, and the cards on the Top 5 page"""
    import build_topic_pages as BT
    SU._SD = None
    slug, out, _, _ = BT.sysdesign_page(BT.load()['sysdesign'])
    open(os.path.join(ROOT, slug + '.html'), 'w', encoding='utf-8').write(out)
    p = os.path.join(ROOT, 'top-5-android-system-design-interview-questions.html'); s = open(p, encoding='utf-8').read()
    s = re.sub(r'<div class="st-sds">.*?</a></div>', lambda m: SU.sd_grid(re.findall(r'<a class="sd-card" href="([^"]+)"', m.group(0))), s, count=1, flags=re.S)
    open(p, 'w', encoding='utf-8').write(s)
    return [slug + '.html']


def share_page():
    h1 = 'Share your Android interview experience'
    intro = 'Tell the next Android engineer what your interview was like: the rounds, the questions and how it went. It takes about five minutes.'
    hero = SU.hero('Interview experiences', h1, intro, [], f'<a class="st-btn st-btn-o" href="/{HUB}">See questions by company</a>').replace('<div class="st-stats"></div>', '')
    body = (crumbs(('Droidly', '/'), ('Questions by company', '/' + HUB), ('Share your experience', '')) + hero
            + '<section class="st-sec xp" id="xp"><p class="cp-note">Loading the form. It needs JavaScript.</p></section>')
    page(SHARE, 'Share Your Android Interview Experience | Droidly', 'Interviewed for an Android role? Share the rounds, the questions and how it went. Your name stays hidden unless you choose to show it.',
         h1, body, [('Droidly', '/'), ('Questions by company', '/' + HUB), (h1, '/' + SHARE)], [], script='share-experience', signup=())


def home(companies):
    p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf-8').read()
    paged = [c for c in companies if c['url']]
    def row(l):
        return '<div class="hm-co-row"><div class="hm-co-track">' + ''.join(
            f'<a class="hm-co" href="{c["url"]}" data-c="{c["slug"]}">{tile(c, "hm-co-l")}<span class="hm-co-t"><b>{esc(c["name"])}</b><small>{plural(c["total"], "question")}</small></span></a>' for c in l) + '</div></div>'
    sec = f"""<!-- companies:start (tools/build_companies.py) -->
<section class="hm-sec hm-sec-tight" id="companies">
  <div class="hm-wrap">
    <div class="hm-sec-h">
      <div><span class="hm-kick">By company</span><h2 class="hm-h2">What companies ask in Android interviews</h2></div>
      <div class="hm-co-links"><a class="hm-link" href="/{SHARE}">Share your interview</a><a class="hm-link" href="/{HUB}">All companies<svg class="ic" aria-hidden="true"><use href="/assets/icons.svg#arrow-right"/></svg></a></div>
    </div>
  </div>
  <div class="hm-cos" id="hmCompanies">{row(paged[0::2])}{row(paged[1::2])}</div>
</section>
<!-- companies:end -->
"""
    if '<!-- companies:start' in s: s = re.sub(r'<!-- companies:start.*?<!-- companies:end -->\n', lambda m: sec, s, flags=re.S)
    else:
        at = s.index('<section class="hm-sec hm-sec-tight hm-courses" id="courses">')
        c = s.rfind('<!--', 0, at)
        if not s[s.index('-->', c) + 3:at].strip(): at = c      # keep the comment above the courses section with it
        s = s[:at] + sec + '\n' + s[at:]
    open(p, 'w', encoding='utf-8').write(s)


def main():
    if len(sys.argv) != 3: sys.exit(__doc__)
    rows, skipped = read(sys.argv[1]); topics = read_topics(sys.argv[2])
    data = load()
    title = {it['id']: it['q'] for t in json.load(open(os.path.join(ROOT, 'assets/roadmap-index.json'), encoding='utf-8'))['topics'].values() for it in t['items']}
    pos = {f'{t}:{q["n"]}': i for t, d in data.items() if t != 'sysdesign' for i, q in enumerate(d['qs'])}
    for r in rows:
        if r['id'] and r['id'] not in title: sys.exit(f'{r["id"]} is not in the question bank')
        r['tag'] = r['match'] == 'Yes' and not r['id'].startswith('sysdesign:')
    by = collections.OrderedDict()
    for r in rows: by.setdefault(r['slug'], []).append(r)
    companies = [dict(slug=s, name=l[0]['c'], rows=l, total=len(l), reports={(r['url'], r['d']) for r in l if r['report']}, pos=pos, title=title, top=[],
                      url=f'/{s}{SUFFIX}' if len(l) >= MIN_PAGE and any(r['report'] for r in l) else '') for s, l in by.items()]
    companies.sort(key=lambda c: (-c['total'], c['name'].lower()))
    tagged = collections.defaultdict(list)
    for r in rows:
        if r['tag']: tagged[r['id']].append(r)
    old = {os.path.basename(f) for f in glob.glob(os.path.join(ROOT, '*' + SUFFIX + '.html')) if 'assets/company-pages.css' in open(f, encoding='utf-8').read()}
    for c in companies:
        if c['url']: company_page(c, companies, data)
    hub_page(companies, tagged, title); share_page(); home(companies)
    asked = designs(rows, companies, topics, title); design_cards(asked); extra = design_pages()
    made = [c['url'][1:] + '.html' for c in companies if c['url']] + [HUB + '.html', SHARE + '.html']
    for f in old - set(made): os.remove(os.path.join(ROOT, f)); print('removed', f)
    # the tags on the question pages
    sources, at, q = [], {}, {}
    for qid in sorted(tagged, key=lambda i: (list(data).index(i.split(':')[0]), int(i.split(':')[1]))):
        q[qid] = []
        for r in sorted(tagged[qid], key=lambda r: -when(r['d'])):
            k = (r['role'], r['site'], r['url'])
            if k not in at: at[k] = len(sources); sources.append(dict(role=k[0], site=k[1], url=k[2]))
            q[qid].append(dict(c=r['slug'], a=r['a'], k=r['kind'], d=r['d'], s=at[k]))
    json.dump(dict(v=1, hub='/' + HUB, companies=[dict(id=c['slug'], name=c['name'], total=c['total'], url=c['url'], logo=logo_file(c['slug'])) for c in companies], sources=sources, q=q, designs=asked),
              open(os.path.join(ROOT, 'assets/company-questions.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools/apply_site.py'), ROOT] + made + extra, check=True, stdout=subprocess.DEVNULL)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools/version_assets.py')], check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools/build_sitemap.py')], check=True, cwd=ROOT)
    print(f'{len(rows)} questions, {len(companies)} companies, {len(made) - 2} company pages, {len(tagged)} Droidly questions tagged; left out {dict(skipped)}')
    for c in companies: print(f"  {c['name']}: {c['total']} questions, {len({r['id'] for r in c['rows'] if r['tag']})} with answers, {len(c['reports'])} reports {'' if c['url'] else '(no page)'}")


if __name__ == '__main__': main()
