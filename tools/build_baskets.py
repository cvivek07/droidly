#!/usr/bin/env python3
"""Build the ready-made question sets ("baskets"): Top 50 and Top 20 Android interview questions, and the Top 5
Android system design questions. Each is a static page with short answers and links to the full answers.

The order uses the same score as the roadmap (assets/readiness.js questionScore), at the SDE 2 level:
  +100 most asked (the admin marks in a topic that has any, else the bank's Most Asked tag), +0..10 level fit,
  +5 Scenario tag, +5 2025-26 tag. No topic may take more than its fair share, so every set stays broad.
Usage:  python3 tools/build_baskets.py [most-asked.json]
  most-asked.json: the admin marks, a JSON list of question ids (export of question_meta where most_asked).
Re-run after marking questions (or after editing questions), then commit the pages."""
import json, math, os, sys, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_topic_pages import (ROOT, TOPICS, SD_DESC, SD_SLUG, FOOT, esc, ic, crumb, head, ld_for, byline,
                               more_topics, short_answer, load)

LEVEL_FIT = {'easy': 4, 'medium': 10, 'hard': 6}          # SDE 2, as in readiness.js LEVEL_FIT['2-5']
TECH = ['coroutines', 'compose', 'flows', 'android', 'kotlin', 'performance', 'architecture', 'di', 'networking', 'storage',
        'buildtools']                    # plan order, without HR and system design
# System design: admin marks first, then how often each design comes up in Android interviews.
SD_POPULAR = ['chat_hi_style', 'instafeed', 'imageloader', 'offlinenews', 'videostreaming', 'payment', 'pushnotif',
              'filedownload', 'networkingsdk', 'analyticsdk', 'ecommerce', 'ridesharing', 'mapslocation']

def most(it, admin):
    """The "Most asked" label: the admin stars decide in a topic that has any (as on the Questions page filter);
    a topic with no stars keeps the bank's tag."""
    topic = it['id'].split(':')[0]
    if any(a.split(':')[0] == topic for a in admin):
        return it['id'] in admin
    return bool(it.get('m'))


def score(it, admin):
    """Order inside a topic: most asked (+100, see most()), then level fit and the Scenario / 2025-26 tags."""
    return (100 if most(it, admin) else 0) + LEVEL_FIT.get(it['d'], 10) + \
           (5 if it.get('sc') else 0) + (5 if it.get('r') else 0)

def pick(idx, admin, n):
    """Most asked first, taking turns across topics (each topic's best, then each topic's second best, ...),
    then the rest the same way; at most ceil(1.6 * n / topics) per topic."""
    cap = math.ceil(1.6 * n / len(TECH))
    pool = []
    for o, tid in enumerate(TECH):
        ranked = sorted(enumerate(idx['topics'][tid]['items']), key=lambda x: (-score(x[1], admin), x[0]))
        for rank, (i, it) in enumerate(ranked):
            pool.append((0 if most(it, admin) else 1, rank, o, tid, it))
    pool.sort(key=lambda x: x[:3])
    out, per = [], {}
    for _, _, _, tid, it in pool:
        if per.get(tid, 0) >= cap: continue
        out.append((tid, it)); per[tid] = per.get(tid, 0) + 1
        if len(out) == n: break
    return out

SETS = [
 {'slug': 'top-50-android-interview-questions', 'n': 50, 'name': 'Top 50 questions', 'h1': 'Top 50 Android Interview Questions',
  'title': 'Top 50 Android Interview Questions and Answers | Droidly',
  'desc': 'The 50 Android interview questions asked most often, across Kotlin, coroutines, Compose, architecture and more, with short answers and full Kotlin code.',
  'intro': 'If you only have time for one list, make it this one. These are the questions that come up most often in Android interviews, ranked and spread across every core topic, from Kotlin and coroutines to Compose, architecture and performance. Each has a short answer here and a full answer with code one click away.',
  'card': 'The most asked questions across every core topic.'},
 {'slug': 'top-20-android-interview-questions', 'n': 20, 'name': 'Top 20 questions', 'h1': 'Top 20 Android Interview Questions',
  'title': 'Top 20 Android Interview Questions and Answers | Droidly',
  'desc': 'The 20 Android interview questions you should be able to answer cold, with short answers and full Kotlin code. Ideal for a last revision before the interview.',
  'intro': 'The short list for the night before your interview: the 20 questions that come up most often. If you can answer every one of these clearly, with an example from your own work, you have covered the core of most Android interviews.',
  'card': 'A last revision before the interview.'},
]
SD_SET = {'slug': 'top-5-android-system-design-interview-questions', 'n': 5, 'name': 'Top 5 system designs',
  'h1': 'Top 5 Android System Design Interview Questions',
  'title': 'Top 5 Android System Design Interview Questions | Droidly',
  'desc': 'The five Android system design questions asked most often, from a chat app to an image loader, each with a full walkthrough of the client design.',
  'intro': 'These five designs come up in Android system design rounds more than any others. Each links to a full walkthrough: requirements, the client architecture, data flow, offline behaviour, performance and the follow-up questions interviewers ask.',
  'card': 'Full walkthroughs of the designs asked most.'}

import sets_ui as SU

CHEV = '<svg class="st-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'

def page(S, picked, data, admin):
    """Each question opens in place with its full answer (as on the Questions page)."""
    items, by, most_n = [], {}, 0
    for i, (tid, it) in enumerate(picked, 1):
        a = next((q['a'] for q in data[tid]['qs'] if q['n'] == it['n']), '')
        m = most(it, admin); most_n += m
        by[tid] = by.get(tid, 0) + 1
        chips = (f'<span class="st-t">{esc(data[tid]["name"])}</span><span class="st-d {it["d"]}">{it["d"].capitalize()}</span>'
                 + (f'<span class="st-m">{ic("star", 12)}Most asked</span>' if m else ''))
        items.append(f'<li class="st-q" data-t="{tid}" id="q-{i}">'
                     f'<h3 class="st-qh"><button type="button" class="st-q-h" aria-expanded="false" aria-controls="a-{i}">'
                     f'<span class="st-num">{i}</span><span class="st-q-t"><span class="st-qq">{esc(it["q"])}</span><span class="st-chips">{chips}</span></span>{CHEV}</button></h3>'
                     f'<p class="st-hint">{ic("mic", 16)}Say your answer out loud first, then open the model answer.'
                     f'<button type="button" class="st-btn st-btn-p st-show">{ic("eye", 16)}Show answer</button></p>'
                     f'<div class="st-a" id="a-{i}" role="region"><div class="st-a-in"><div class="st-a-b"><span class="st-a-l">Answer</span>{a}'
                     f'<div class="st-a-f"><span class="st-judge"><button type="button" class="st-btn st-btn-p" data-v="1">{ic("check", 16)}I knew it</button>'
                     f'<button type="button" class="st-btn st-btn-g" data-v="0">{ic("rotate-ccw", 16)}Revisit later</button></span>'
                     f'<button type="button" class="st-next">Next question<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>'
                     f'</div></div></div></li>')
    chips = ''.join(f'<button type="button" class="st-chip" data-f="{t}" aria-pressed="false">{esc(data[t]["name"])} <span>{by[t]}</span></button>' for t in TECH if t in by)
    bar = (f'<div class="st-bar"><div class="st-filter" role="group" aria-label="Show topic"><button type="button" class="st-chip" data-f="" aria-pressed="true">All <span>{S["n"]}</span></button>{chips}</div></div>')
    acts = (f'<button type="button" class="st-btn st-btn-w" data-st-play>{ic("play")}Practise one by one</button>'
            f'<a class="st-btn st-btn-o" href="/roadmap">Get a plan for your level</a>')
    top = SU.hero('Ready-made set', S['h1'], S['intro'], [(S['n'], 'questions'), (len(by), 'topics'), (most_n, 'most asked')], acts)
    body = (f'<div class="st-player" hidden aria-live="polite"><div class="st-player-t"><b>Question <span data-st-i>1</span> of <span data-st-n>{S["n"]}</span></b>'
            f'<span class="st-score"><span>{ic("check", 16)}<b data-st-k>0</b> knew</span><span>{ic("rotate-ccw", 16)}<b data-st-r>0</b> to revisit</span></span>'
            f'<button type="button" class="st-x" data-st-exit>Exit</button></div><span class="st-track"><i data-st-bar></i></span></div>'
            f'<section class="st-sec">{bar}<ol class="st-list">{"".join(items)}</ol>'
            f'<div class="st-done" hidden></div></section>')
    return wrap(S, top, body)

def sd_page(S, data, admin):
    items = data['sysdesign']['items']
    order = sorted(items, key=lambda it: (0 if it['id'] in admin else 1, SD_POPULAR.index(it['id'].split(':')[1]) if it['id'].split(':')[1] in SD_POPULAR else 99))[:S['n']]
    acts = (f'<a class="st-btn st-btn-w" href="{esc(order[0]["href"])}">{ic("book-open")}Start with {esc(order[0]["q"])}</a>'
            f'<a class="st-btn st-btn-o" href="/{SD_SLUG}">All 13 designs</a>')
    top = SU.hero('Ready-made set', S['h1'], S['intro'], [(S['n'], 'designs'), ('45–60 min', 'each, like the real round'), ('Diagrams', 'in every walkthrough')], acts)
    body = (f'<section class="st-sec"><h2 class="st-h2">The {S["n"]} designs <span>most asked first</span></h2>{SU.sd_grid([it["href"] for it in order])}'
            f'<p class="st-all"><a href="/{SD_SLUG}">All 13 Android system design walkthroughs{ic("arrow-right", 16)}</a></p></section>')
    return wrap(S, top, body)

def wrap(S, top, body):
    title, desc = S['title'], S['desc']
    assert len(title) <= 60 and len(desc) <= 160, (S['slug'], len(title), len(desc))
    ld = ld_for(title, desc, S['slug'], S['h1'])
    out = head(title, desc, S['slug'], ld) + f"""<main class="st" id="top">
{crumb(S['name'])}
{top}
{SU.sets_nav(SETS + [SD_SET], S['slug'])}
{body}
{more_topics(S['slug'])}
</main>
""" + FOOT
    return SU.add_assets(out)

if __name__ == '__main__':
    admin = set(json.load(open(sys.argv[1]))) if len(sys.argv) > 1 else set()
    idx = json.load(open(os.path.join(ROOT, 'assets/roadmap-index.json'), encoding='utf-8'))
    data = load()
    made = []
    for S in SETS:
        picked = pick(idx, admin, S['n'])
        open(os.path.join(ROOT, S['slug'] + '.html'), 'w', encoding='utf-8').write(page(S, picked, data, admin)); made.append(S['slug'])
        print(S['slug'], len(picked), {t: sum(1 for x, _ in picked if x == t) for t in TECH})
    open(os.path.join(ROOT, SD_SET['slug'] + '.html'), 'w', encoding='utf-8').write(sd_page(SD_SET, data, admin)); made.append(SD_SET['slug'])
    # the system design hub uses the same layout
    import build_topic_pages as BT
    slug, out, _, _ = BT.sysdesign_page(data['sysdesign'])
    open(os.path.join(ROOT, slug + '.html'), 'w', encoding='utf-8').write(out); made.append(slug)
    # No cards on the Questions page for now (V, 23 Dec): the pages are linked from the sitemap only,
    # until they get a better home.
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'apply_site.py'), ROOT] + [s + '.html' for s in made], check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'version_assets.py')], check=True)
