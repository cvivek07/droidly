const assert = require('assert');
const R = require('../assets/readiness.js');
const index = require('../assets/roadmap-index.json');
const now = new Date(2026, 9, 20, 10, 0, 0);
const mk = (o) => Object.assign({ v: 1, owner: 'u1', goals: { level: '2-5', company: 'product', minutes: 60, date: null, t: 1 }, ratings: {}, marks: {}, topics: {}, plan: null, jd: null, diag: { results: {}, written: {}, runs: [], last: 0 } }, o);
let pass = 0; const t = (n, f) => { f(); pass++; console.log('ok -', n); };
const withPath = (o) => { const s = mk(o); s.plan = R.buildPath(index, s, now); return s; };
const mark = (s, ids, at) => ids.forEach(id => { s.marks[id] = { s: 'got_it', b: false, t: at == null ? now.getTime() - 1000 : at }; });

t('no goal: invites to build a plan', () => { assert.equal(R.nudgeFor(mk({ goals: null }), now).kind, 'start'); });
t('no path yet (or an old day-by-day plan): says the roadmap is ready', () => {
  assert.equal(R.nudgeFor(mk(), now).kind, 'plan_ready');
  assert.equal(R.nudgeFor(mk({ plan: { on: '2026-10-19', days: [{ tasks: [] }] } }), now).kind, 'plan_ready');
});
t('path: every topic once, always in the fixed PLAN_ORDER, each with steps', () => {
  const s = withPath({ ratings: { coroutines: { v: 'new', t: 1 }, kotlin: { v: 'strong', t: 1 } } }), ids = s.plan.path.map(x => x.id);
  assert.equal(new Set(ids).size, Object.keys(index.topics).length);
  assert.deepStrictEqual(ids, R.PLAN_ORDER, 'ratings do not change the order');
  s.plan.path.forEach(e => { assert.equal(e.steps.length, index.topics[e.id].items.length, e.id + ': every question is in the plan'); assert(e.min > 0); });
  assert.deepStrictEqual(JSON.stringify(R.buildPath(index, s, now).path), JSON.stringify(s.plan.path), 'deterministic');
});
t('nothing done: names the first topic and links to it', () => {
  const s = withPath(), n = R.nudgeFor(s, now), first = s.plan.path[0];
  assert.equal(n.kind, 'start_topic'); assert(n.headline.includes(first.name)); assert.equal(n.href, '/roadmap#topic/' + first.id);
  assert.equal(n.stats.topicsTotal, s.plan.path.length); assert.equal(n.stats.nextTitle, first.name);
});
t('partly done: continues the topic being worked on, with steps and time left', () => {
  const s = withPath(), p1 = s.plan.path[1];
  mark(s, p1.steps.slice(0, 2));
  const n = R.nudgeFor(s, now);
  assert.equal(n.kind, 'continue'); assert(n.headline.includes(p1.name)); assert.equal(n.href, '/roadmap#topic/' + p1.id);
  assert(n.detail.startsWith('2 of ' + p1.steps.length + ' steps done')); assert.equal(n.stats.done, 2);
  const pp = R.pathProgress(s); assert.equal(pp.items[1].status, 'in_progress'); assert.equal(pp.items[0].status, 'not_started');
});
const quiz = (s, tid, right) => { for (let i = 0; i < 5; i++) s.diag.results[tid + 'q' + i] = { topic: tid, d: 'medium', c: i < right, k: 'think', t: 1 }; };
t('a topic completes when every question is done and its quiz is finished (any score)', () => {
  const s = withPath(), path = s.plan.path;
  mark(s, path[0].steps);            // every question done, quiz not taken
  assert.equal(R.pathProgress(s).items[0].status, 'in_progress');
  quiz(s, path[0].id, 1);            // quiz finished, low score still completes it
  const pp = R.pathProgress(s); assert.equal(pp.items[0].status, 'completed'); assert.equal(pp.current.id, path[1].id); assert.equal(pp.items[1].status, 'next');
  assert.equal(pp.completed, 1);
  quiz(s, path[2].id, 5);            // quiz alone does not complete a topic
  assert.equal(R.pathProgress(s).completed, 1);
  mark(s, path[2].steps); assert.equal(R.pathProgress(s).completed, 2);   // out of order is fine
  // 80% of its questions is enough; dropping below that re-opens the topic
  const st0 = path[0].steps, need = R.needDone(st0.length);
  st0.slice(0, st0.length - need).forEach(id => delete s.marks[id]);
  assert.equal(R.pathProgress(s).items[0].status, 'completed', 'exactly 80% still complete');
  delete s.marks[st0[st0.length - 1]];
  assert.equal(R.pathProgress(s).items[0].status, 'in_progress');
});
t('all topics complete: points to Daily practice (the skill check is gone)', () => {
  const s = withPath(); s.plan.path.forEach(e => { mark(s, e.steps); quiz(s, e.id, 3); });
  const n = R.nudgeFor(s, now);
  assert.equal(n.kind, 'done'); assert.equal(n.href, '/practice');
});
t('interview within two weeks is mentioned; further away is not', () => {
  assert(R.nudgeFor(withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2026-10-27', t: 1 } }), now).headline.startsWith('7 days to your interview · '));
  assert(!/interview/.test(R.nudgeFor(withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2026-12-27', t: 1 } }), now).headline));
  assert(R.nudgeFor(withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2026-10-20', t: 1 } }), now).headline.startsWith('Interview day'));
});
t('away 3+ days: welcome back, pointing at the topic to pick up', () => {
  const s = withPath(), p = s.plan.path[0];
  mark(s, p.steps.slice(0, 3), now.getTime() - 5 * 86400000);
  const n = R.nudgeFor(s, now);
  assert.equal(n.kind, 'welcome_back'); assert.equal(n.href, '/roadmap#topic/' + p.id); assert(n.detail.includes(p.name));
  mark(s, p.steps.slice(0, 3), now.getTime() - 86400000); assert.equal(R.nudgeFor(s, now).kind, 'continue');
});
t('the order never changes: not for level, company, completed topics, answers or a job description', () => {
  const s = withPath();
  [s.plan.path[4], s.plan.path[2]].forEach(e => { mark(s, e.steps); quiz(s, e.id, 1); });
  for (const level of ['0-2', '2-5', '5+', 'staff', 'architect']) for (const company of ['product', 'startup', 'service']) {
    s.goals = Object.assign({}, s.goals, { level, company }); s.jd = { text: 'compose performance', t: 1 };
    assert.deepStrictEqual(R.buildPath(index, s, now).path.map(x => x.id), R.PLAN_ORDER, level + '/' + company);
  }
  // an old saved plan in another order is shown in the fixed order
  s.plan.path = s.plan.path.slice().reverse();
  assert.deepStrictEqual(R.pathProgress(s).items.map(x => x.id), R.PLAN_ORDER);
});
console.log(pass + ' passed');

// Question scores: admin "most asked" marks first, then the bank's star tag, level fit and tags; the date never re-orders.
t('scores: admin most-asked first, then star tag, then level fit', () => {
  const k = index.topics.kotlin, easy = { id: 'x:1', d: 'easy' }, hard = { id: 'x:2', d: 'hard' };
  assert(R.questionScore(hard, '5+') > R.questionScore(easy, '5+'), 'seniors: hard before easy');
  assert(R.questionScore(easy, '0-2') > R.questionScore(hard, '0-2'), 'freshers: easy before hard');
  const starred = { id: 'x:3', d: 'easy', m: 1 };
  assert(R.questionScore(starred, '5+') > R.questionScore(hard, '5+'), 'star tag outweighs level fit');
  const last = R.stepsFor(k, '2-5').slice(-1)[0];
  R.setMostAsked([last.id]);
  assert.equal(R.stepsFor(k, '2-5')[0].id, last.id, 'an admin mark moves a question to the top');
  assert(R.isMostAsked(last.id));
  R.setMostAsked([]); assert.equal(R.isMostAsked(last.id), false);
});
t('scores: once a topic has admin marks, the bank tag stops counting there', () => {
  const k = index.topics.kotlin, plain = k.items.find(it => !it.m), tagged = { id: 'kotlin:999', d: plain.d, m: 1 };
  assert(R.questionScore(tagged, '2-5') > R.questionScore(plain, '2-5'), 'no marks yet: the tag counts');
  R.setMostAsked([plain.id]);
  assert(R.questionScore(plain, '2-5') > R.questionScore(tagged, '2-5'), 'the mark wins');
  assert.equal(R.questionScore(tagged, '2-5') < 100, true, 'the tag alone no longer lifts it');
  assert(R.questionScore({ id: 'android:1', d: 'medium', m: 1 }, '2-5') >= 100, 'other topics keep their tag');
  R.setMostAsked([]);
});
t('scores: the interview date does not change the order', () => {
  const a = withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2026-10-21', t: 1 } }).plan.path;
  const b = withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2027-06-01', t: 1 } }).plan.path;
  assert.deepStrictEqual(a.map(e => e.steps.join()), b.map(e => e.steps.join()));
});
console.log('scoring tests ok');

// One plan: when time is short, each topic keeps only the questions that fit (R.focusFor via pathProgress).
const dated = (days) => withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: R.ymd(new Date(2026, 9, 20 + days)), t: 1 } });
const counts = (pp) => pp.items.reduce((o, x) => { o[x.id] = x.total; return o; }, {});
t('fit: plenty of time or no date = every question, as before', () => {
  [dated(60), withPath({})].forEach(s => { const pp = R.pathProgress(s, now); assert.equal(pp.focus, null);
    pp.items.forEach(x => assert.equal(x.total, index.topics[x.id].items.length)); });
});
t('interview today = top 10 of every topic; tomorrow = top 20', () => {
  [[0, 10, 'today'], [1, 20, 'tomorrow']].forEach(([d, n, mode]) => {
    const s = dated(d), pp = R.pathProgress(s, now); assert.equal(pp.focus.mode, mode);
    pp.items.forEach(x => {
      const all = s.plan.path.find(e => e.id === x.id).steps;
      assert.deepStrictEqual(x.steps, all.slice(0, n), x.id + ': the top of the topic'); assert.equal(x.allTotal, all.length);
    });
  });
});
t('2 days, too much left: 60 questions shared by topic rank; bottom topics little or none', () => {
  const pp = R.pathProgress(dated(2), now), c = counts(pp), sum = Object.values(c).reduce((a, b) => a + b, 0);
  assert.equal(pp.focus.mode, 'short'); assert.equal(sum, 60, JSON.stringify(c));
  assert(c[R.PLAN_ORDER[0]] >= 8, JSON.stringify(c)); assert(c[R.PLAN_ORDER[12]] <= 1, JSON.stringify(c));
  R.PLAN_ORDER.forEach((tid, k) => { if (k) assert(c[tid] <= c[R.PLAN_ORDER[k - 1]] + 1, 'by rank ' + JSON.stringify(c)); });
  assert.equal(pp.current.id, R.PLAN_ORDER[0]);
});
t('short: ticking today does not change the set; finished earlier are kept without using up the days', () => {
  const s = dated(3), a = R.pathProgress(s, now), top = a.items[0];
  mark(s, top.steps.slice(0, 5));                                        // today
  const b = R.pathProgress(s, now); assert.deepStrictEqual(counts(b), counts(a)); assert.equal(b.items[0].done, 5);
  const s2 = dated(3); mark(s2, top.steps.slice(0, 5), now.getTime() - 3 * 86400000);   // earlier days
  const c = R.pathProgress(s2, now), sum = (pp) => pp.items.reduce((n, x) => n + x.total, 0);
  assert.equal(sum(c), sum(a) + 5, 'five more fit, the earlier five stay ticked');
});
t('a topic left out for now is never "next"', () => {
  const s = dated(1); s.goals.date = R.ymd(new Date(2026, 9, 22));      // 2 days
  const pp = R.pathProgress(s, now), zero = pp.items.filter(x => !x.total);
  zero.forEach(x => assert.notEqual(pp.current.id, x.id));
});
console.log('focus tests ok');
