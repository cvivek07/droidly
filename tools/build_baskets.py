#!/usr/bin/env python3
"""Build the ready-made question sets ("baskets"): Top 50 and Top 20 Android interview questions, and the Top 5
Android system design questions. Each is a static page with short answers and links to the full answers.

The order uses the same score as the roadmap (assets/readiness.js questionScore), at the SDE 2 level:
  +100 admin "most asked" mark (Supabase question_meta), +20 the bank's Most Asked tag, +0..10 level fit,
  +5 Scenario tag, +5 2025-26 tag. No topic may take more than its fair share, so every set stays broad.
Usage:  python3 tools/build_baskets.py [most-asked.json]
  most-asked.json: the admin marks, a JSON list of question ids (export of question_meta where most_asked).
Re-run after marking questions (or after editing questions), then commit the pages."""
import json, math, os, sys, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_topic_pages import (ROOT, TOPICS, SD_DESC, SD_SLUG, FOOT, esc, ic, crumb, head, ld_for, byline,
                               more_topics, short_answer, load)

LEVEL_FIT = {'easy': 4, 'medium': 10, 'hard': 6}          # SDE 2, as in readiness.js LEVEL_FIT['2-5']
TECH = ['kotlin', 'android', 'coroutines', 'flows', 'compose', 'architecture', 'di', 'networking', 'storage',
        'performance', 'buildtools']                    # plan order, without HR and system design
# System design: admin marks first, then how often each design comes up in Android interviews.
SD_POPULAR = ['chat_hi_style', 'instafeed', 'imageloader', 'offlinenews', 'videostreaming', 'payment', 'pushnotif',
              'filedownload', 'networkingsdk', 'analyticsdk', 'ecommerce', 'ridesharing', 'mapslocation']

def score(it, admin):
    return (100 if it['id'] in admin else 0) + (20 if it.get('m') else 0) + LEVEL_FIT.get(it['d'], 10) + \
           (5 if it.get('sc') else 0) + (5 if it.get('r') else 0)

def pick(idx, admin, n):
    """Highest scores first; equal scores alternate between topics; at most ceil(1.6 * n / topics) per topic."""
    cap = math.ceil(1.6 * n / len(TECH))
    pool = []
    for o, tid in enumerate(TECH):
        ranked = sorted(enumerate(idx['topics'][tid]['items']), key=lambda x: (-score(x[1], admin), x[0]))
        for rank, (i, it) in enumerate(ranked):
            pool.append((-score(it, admin), rank, o, tid, it))   # equal scores: each topic's best before any second-best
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

def others(current):
    return ''.join(f'<a href="/{s["slug"]}"{" aria-current=page" if s["slug"] == current else ""}>{esc(s["name"])}</a>' for s in SETS + [SD_SET])

def page(S, picked, data, admin):
    items = []
    for i, (tid, it) in enumerate(picked, 1):
        a = next((q['a'] for q in data[tid]['qs'] if q['n'] == it['n']), '')
        chips = (f'<span class="tp-t">{esc(data[tid]["name"])}</span><span class="tp-d {it["d"]}">{it["d"].capitalize()}</span>'
                 + ('<span class="tp-m">Most asked</span>' if it['id'] in admin or it.get('m') else ''))
        items.append(f'<li class="lv-q"><div class="tp-chips">{chips}</div><h3>{i}. {esc(it["q"])}</h3>'
                     f'<p>{esc(short_answer(a))}</p><a class="lv-full" href="/{TOPICS[tid][0]}#q{it["n"]}">Full answer with code{ic("arrow-right", 16)}</a></li>')
    by = {}
    for tid, _ in picked: by[tid] = by.get(tid, 0) + 1
    spread = ''.join(f'<span>{esc(data[t]["name"])} <b>{by[t]}</b></span>' for t in TECH if t in by)
    body = (f'<section class="lv-sec"><h2>The {S["n"]} questions <span>ranked</span></h2><ol class="lv-list bk-list">{"".join(items)}</ol></section>'
            f'<div class="lv-focus bk-spread"><b>By topic</b>{spread}</div>')
    return wrap(S, body)

def sd_page(S, data, admin):
    items = data['sysdesign']['items']
    order = sorted(items, key=lambda it: (0 if it['id'] in admin else 1, SD_POPULAR.index(it['id'].split(':')[1]) if it['id'].split(':')[1] in SD_POPULAR else 99))[:S['n']]
    cards = []
    for i, it in enumerate(order, 1):
        key = it['id'].split(':')[1]
        cards.append(f'<a class="tp-sd bk-sd" href="{esc(it["href"])}"><span class="bk-n">{i}</span><b>{esc(it["q"])}{ic("arrow-up-right")}</b><span>{esc(SD_DESC.get(key, ""))}</span></a>')
    body = (f'<section class="lv-sec"><h2>The {S["n"]} designs <span>with full walkthroughs</span></h2><div class="tp-sds bk-sds">{"".join(cards)}</div>'
            f'<p class="lv-all"><a href="/{SD_SLUG}">All 13 Android system design walkthroughs</a></p></section>')
    return wrap(S, body)

def wrap(S, body):
    title, desc = S['title'], S['desc']
    assert len(title) <= 60 and len(desc) <= 160, (S['slug'], len(title), len(desc))
    ld = ld_for(title, desc, S['slug'], S['h1'])
    out = head(title, desc, S['slug'], ld) + f"""<main class="tp-wrap" id="top">
{crumb(S['name'])}
<header class="tp-head"><span class="tp-sub">Ready-made set</span><h1>{esc(S['h1'])}</h1><p class="tp-intro">{esc(S['intro'])}</p>
{byline()}
<div class="lv-ladder" aria-label="Question sets">{others(S['slug'])}</div></header>
{body}
{more_topics(S['slug'])}
</main>
""" + FOOT
    return out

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
    # the cards at the top of the Questions page, between the bk-sets markers
    icons = {50: 'list', 20: 'zap', 5: 'layers'}
    cards = ''.join(f'<a class="bk-card" role="listitem" href="/{x["slug"]}"><span class="bk-ic">{ic(icons.get(x["n"], "list"))}</span>'
                    f'<span class="bk-t"><b>{esc(x["name"])}</b><small>{esc(x["card"])}</small></span>{ic("chevron-right", 16)}</a>' for x in SETS + [SD_SET])
    block = f'<!-- bk-sets -->\n    <div class="bk-sets" role="list" aria-label="Ready-made question sets">{cards}</div>\n    <!-- /bk-sets -->'
    qp = os.path.join(ROOT, 'questions.html'); q = open(qp, encoding='utf-8').read()
    if '<!-- bk-sets -->' in q:
        q = q[:q.index('<!-- bk-sets -->')] + block + q[q.index('<!-- /bk-sets -->') + len('<!-- /bk-sets -->'):]
    else:
        q = q.replace('    <!-- ANDROID DOMAIN -->', '    ' + block + '\n\n    <!-- ANDROID DOMAIN -->', 1)
    open(qp, 'w', encoding='utf-8').write(q)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'apply_site.py'), ROOT] + [s + '.html' for s in made], check=True)
    subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'version_assets.py')], check=True)
