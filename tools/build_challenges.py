#!/usr/bin/env python3
"""Build assets/challenges.json from tools/challenges_src.py.
Checks every challenge, compiles and runs the snippets marked run=True with kotlinc (KOTLINC env var, plus the
kotlinx.coroutines jar in KXC) and fails if the real output is not the option marked as the answer.
Options are shuffled (seeded by id) so the right answer is not always in the same place.
Usage: KOTLINC=/path/kotlinc KXC=/path/kotlinx-coroutines-core-jvm.jar python3 tools/build_challenges.py"""
import json, os, random, re, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from challenges_src import C
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KOTLINC, KXC = os.environ.get('KOTLINC'), os.environ.get('KXC', '')

def run(code):
    d = tempfile.mkdtemp(); src = os.path.join(d, 'Main.kt'); open(src, 'w').write(code)
    jar = os.path.join(d, 'm.jar')
    cp = ['-cp', KXC] if KXC else []
    r = subprocess.run([KOTLINC, src, *cp, '-include-runtime', '-d', jar, '-nowarn'], capture_output=True, text=True)
    if r.returncode: raise SystemExit('compile failed:\n' + code + '\n' + r.stderr)
    r = subprocess.run(['java', '-cp', jar + (os.pathsep + KXC if KXC else ''), 'MainKt'], capture_output=True, text=True, timeout=60)
    return r.stdout.strip()

out, seen = [], set()
for c in C:
    assert c['id'] not in seen, c['id']; seen.add(c['id'])
    assert c['kind'] in ('output', 'predict', 'bug', 'fix', 'scenario'), c['id']
    rnd = random.Random(c['id'])
    if c['kind'] == 'scenario':
        assert len(c['steps']) == 3, c['id']
        steps = []
        for st in c['steps']:
            opts = [{'t': t, 's': s, 'fb': fb} for t, s, fb in st['options']]
            assert sorted(o['s'] for o in opts)[-1] == 2, (c['id'], st['q'])
            rnd.shuffle(opts)
            steps.append({'q': st['q'], 'options': opts, **({'next': st['next']} if st.get('next') else {})})
        out.append({k: c[k] for k in ('id', 'topic', 'kind', 'diff', 'title', 'setup')} | {'steps': steps})
        continue
    item = {k: c[k] for k in ('id', 'topic', 'kind', 'diff', 'q', 'code', 'why') if k in c}
    if c.get('ref'): item['ref'] = c['ref']
    if c['kind'] == 'bug':
        n = len(c['code'].split('\n')); assert 1 <= c['answer'] <= n, c['id']
        item['answer'] = c['answer']; item['fix'] = c['fix']
    else:
        opts = list(c['options']); right = opts[c['answer']]
        if c.get('run'):
            if not KOTLINC: raise SystemExit('set KOTLINC to check ' + c['id'])
            got = run(c['code'])
            if got != right.strip(): raise SystemExit(f"{c['id']}: real output\n{got}\n!= answer\n{right}")
            print('ran', c['id'], 'ok')
        rnd.shuffle(opts)
        item['options'] = opts; item['answer'] = opts.index(right)
    out.append(item)
by = {}
for x in out: by.setdefault(x['topic'], {}).setdefault('scenario' if x['kind'] == 'scenario' else 'code', 0); by[x['topic']]['scenario' if x['kind'] == 'scenario' else 'code'] += 1
json.dump({'version': 1, 'note': 'Built by tools/build_challenges.py from tools/challenges_src.py. Do not edit by hand.', 'items': out},
          open(os.path.join(ROOT, 'assets', 'challenges.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'challenges', by)
