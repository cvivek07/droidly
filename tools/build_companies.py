#!/usr/bin/env python3
"""Build assets/company-questions.json (company tags and the company view of the question bank) from the review sheet.
Usage: python3 tools/build_companies.py <sheet.xlsx> [--approved-only]      (run from the repo root)

The sheet is the "Company-tagged Android interview questions" Claude Sheet, downloaded as .xlsx.
- A row whose Decision is Reject is never used. With --approved-only, only rows marked Approve are used.
- A row that was only seen in a search preview is never used: every published row was read on its source page.
- "In Droidly?" = Yes puts the company's tag on that Droidly question.
- "Close match" and "New" rows are not the same question, so they never tag one. The exact questions, coding tasks and
  design rounds among them are listed under the company's questions, with a link to the similar Droidly question.
Questions are short descriptions in our own words, each with a link to the page it was reported on."""
import collections, json, os, re, sys
import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
MIN_LISTED = 4        # a company with fewer reported questions still shows on those questions, but gets no view of its own


def when(s):
    """'Nov 2023' / 'About May 2023' -> sortable 202311; no date -> 0"""
    y = re.search(r'(20\d\d)', s or '')
    if not y: return 0
    m = re.search('|'.join(MONTHS), s)
    return int(y.group(1)) * 100 + (MONTHS.index(m.group(0)) + 1 if m else 0)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1: sys.exit(__doc__)
    only = '--approved-only' in sys.argv
    index = json.load(open(os.path.join(ROOT, 'assets', 'roadmap-index.json'), encoding='utf-8'))['topics']
    known = {i['id'] for t in index.values() for i in t['items']}
    ws = openpyxl.load_workbook(args[0])['Questions']
    head = [c.value for c in ws[1]]
    col = {n: head.index(n) for n in ('Company', 'Question asked', 'Decision', 'Evidence', 'In Droidly?', 'Droidly ID', 'Kind',
                                      'Topic or round', 'Reported', 'Role', 'Source')}
    src, src_at = [], {}
    q, more, reports = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(set)
    names, skipped = {}, collections.Counter()
    for row in ws.iter_rows(min_row=2):
        v = {n: row[i].value for n, i in col.items()}
        if not v['Company']: continue
        if v['Decision'] == 'Reject' or (only and v['Decision'] != 'Approve'): skipped['not approved' if only else 'rejected'] += 1; continue
        if v['Evidence'] != 'Read in full': skipped['preview only'] += 1; continue
        link = row[col['Source']].hyperlink
        url = link.target if link else ''
        if not url.startswith('https://'): sys.exit(f"Row {row[0].row}: no source link")
        slug = re.sub(r'[^a-z0-9]+', '-', v['Company'].lower()).strip('-')
        names[slug] = v['Company']
        key = (slug, v['Role'], v['Source'], url)
        if key not in src_at: src_at[key] = len(src); src.append(dict(role=v['Role'], site=v['Source'], url=url))
        date = '' if v['Reported'] in (None, 'Not stated') else str(v['Reported'])
        kind = {'Topic only': 'topic', 'Coding task': 'code', 'System design': 'design'}.get(v['Kind'], 'q')
        if kind == 'q' and v['Topic or round'] in ('Machine coding', 'Take-home'): kind = 'code'
        item = dict(a=v['Question asked'], k=kind, d=date, s=src_at[key])
        match, qid = v['In Droidly?'], v['Droidly ID'] or ''
        if qid and qid not in known: sys.exit(f"Row {row[0].row}: {qid} is not in the question bank")
        if match == 'Yes' and not qid.startswith('sysdesign:'):
            q[qid].append(dict(c=slug, **item))
        elif kind == 'topic':
            skipped['topic with no exact match'] += 1; continue
        else:
            if qid: item['like'] = qid
            if match == 'Yes': item['same'] = 1
            more[slug].append(item)
        reports[slug].add((url, date))
    newest = lambda x: -when(x['d'])
    for l in list(q.values()) + list(more.values()): l.sort(key=newest)
    ids = collections.defaultdict(set)
    for i, l in q.items():
        for x in l: ids[x['c']].add(i)
    companies = [dict(id=s, name=n, n=len(ids[s]), more=len(more[s]), reports=len(reports[s]),
                      latest=max((d for _, d in reports[s]), key=when, default=''), listed=len(ids[s]) + len(more[s]) >= MIN_LISTED)
                 for s, n in names.items() if reports[s]]
    companies.sort(key=lambda c: (-c['n'] - c['more'], c['name'].lower()))
    order = {i['id']: (list(index).index(t), i.get('n', 0)) for t in index for i in index[t]['items']}
    title = {i['id']: i['q'] for t in index.values() for i in t['items']}
    likes = {x['like']: title[x['like']] for l in more.values() for x in l if x.get('like')}
    out = dict(v=1, companies=companies, sources=src, q={i: q[i] for i in sorted(q, key=order.get)},
               more={s: more[s] for s in sorted(more) if more[s]}, likes=likes)
    path = os.path.join(ROOT, 'assets', 'company-questions.json')
    json.dump(out, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"{sum(map(len, q.values()))} reports tag {len(q)} Droidly questions; {sum(map(len, more.values()))} more listed; "
          f"{len(companies)} companies, {sum(c['listed'] for c in companies)} with a view; {os.path.getsize(path)//1024} KB; left out: {dict(skipped)}")
    for c in companies: print(f"  {c['name']}: {c['n']} tagged, {len(more[c['id']])} more, {c['reports']} reports, latest {c['latest'] or 'not stated'}")


if __name__ == '__main__': main()
