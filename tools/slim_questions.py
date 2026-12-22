#!/usr/bin/env python3
"""Make questions.html light: keep every question in the page, but load each answer only when it is opened.
The answers live in assets/answers/<topic>.json (the single source for answer text, also used by the topic
pages, Daily practice and the roadmap). Each card keeps an empty .qa-body that assets/questions-ui.js fills
on open; without JavaScript it links to the same answer on the topic page (e.g. /kotlin-interview-questions#q3).
Usage: python3 tools/slim_questions.py            (run from the repo root; idempotent)
To change an answer, edit assets/answers/<topic>.json, then run tools/build_topic_pages.py."""
import html, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from build_topic_pages import TOPICS                       # topic id -> (slug, title, ...)

path = os.path.join(ROOT, 'questions.html')
t = open(path, encoding='utf-8').read()
starts = [(m.group(1), m.start()) for m in re.finditer(r'<div class="topic-section[^"]*" id="topic-(\w+)"', t)]

def inner_span(s, pos):
    """(start, end) of the content inside <div class="q-answer-inner"> that begins at or after pos."""
    tag = s.index('<div class="q-answer-inner">', pos)
    i = tag + len('<div class="q-answer-inner">'); depth = 1
    for m in re.compile(r'<div\b|</div>').finditer(s, i):
        depth += 1 if m.group(0) == '<div' else -1
        if depth == 0:
            return i, m.start()
    raise ValueError('unbalanced answer')

out, last, n = [], 0, 0
for k, (tid, pos) in enumerate(starts):
    if tid == 'sysdesign':
        continue
    end = starts[k + 1][1] if k + 1 < len(starts) else len(t)
    answers = json.load(open(os.path.join(ROOT, 'assets/answers', tid + '.json'), encoding='utf-8'))['answers']
    slug, title = TOPICS[tid][0], TOPICS[tid][1]
    for m in re.finditer(r'<div class="q-card"[^>]*>(.*?)<div class="q-answer">', t[pos:end], re.S):
        num = re.search(r'q-number">Q(\d+)', m.group(1))
        if not num:
            continue
        qid = '%s:%s' % (tid, num.group(1))
        a, b = inner_span(t, pos + m.end())
        if 'class="qa-body"' in t[a:b]:
            continue                                         # already slim
        if not answers.get(qid):
            sys.exit('refusing: %s has no answer in assets/answers/%s.json (run tools/build_answers.py on the full page first)' % (qid, tid))
        body = ('\n          <div class="answer-label">Answer</div>\n          <div class="qa-body" data-a="%s">'
                '<p class="qa-fallback"><a href="/%s#q%s">Read the answer on the %s page</a></p></div>\n        '
                % (qid, slug, num.group(1), html.escape(title)))
        out.append(t[last:a]); out.append(body); last = b; n += 1
out.append(t[last:])
s = ''.join(out)
if n:
    open(path, 'w', encoding='utf-8').write(s)
print('slimmed', n, 'answers;', len(t) // 1024, 'KB ->', len(s) // 1024, 'KB')
