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

// Short plan: an exact list per day when the plan does not fit before the interview.
const dated = (days) => withPath({ goals: { level: '2-5', company: 'product', minutes: 60, date: R.ymd(new Date(2026, 9, 20 + days)), t: 1 } });
const byTopic = (ids) => ids.reduce((o, id) => { const k = id.split(':')[0]; o[k] = (o[k] || 0) + 1; return o; }, {});
t('short plan: none when the whole plan fits, or with no date', () => {
  assert.equal(R.planDays(dated(60), now), null);
  assert.equal(R.planDays(withPath({}), now), null);
});
t('short plan: 2 days = two lists of 30, top topics get the most, bottom ones little or none', () => {
  const d = R.planDays(dated(2), now);
  assert.equal(d.days, 2); assert.equal(d.lists.length, 2); assert(d.lists.every(l => l.length === 30));
  const all = d.lists[0].concat(d.lists[1]); assert.equal(new Set(all).size, 60, 'no repeats');
  const c = byTopic(all), top = R.PLAN_ORDER[0], last = R.PLAN_ORDER[R.PLAN_ORDER.length - 1];
  assert(c[top] >= 8, JSON.stringify(c)); assert((c[last] || 0) <= 1, JSON.stringify(c));
  R.PLAN_ORDER.forEach((tid, k) => { if (k) assert((c[tid] || 0) <= (c[R.PLAN_ORDER[k - 1]] || 0) + 1, 'roughly by rank ' + JSON.stringify(c)); });
});
t('short plan: interview tomorrow = top 20 of every topic today; interview today = top 10 of every topic', () => {
  const s1 = dated(1), d = R.planDays(s1, now); assert.equal(d.lists.length, 1); assert.equal(d.perTopic, 20); assert.equal(d.today, false);
  const c = byTopic(d.lists[0]);
  R.PLAN_ORDER.forEach(tid => assert.equal(c[tid], Math.min(20, index.topics[tid].items.length), tid + ' ' + JSON.stringify(c)));
  s1.plan.path.forEach(e => assert.deepStrictEqual(d.lists[0].filter(id => id.startsWith(e.id + ':')), e.steps.slice(0, 20), 'top of each topic'));
  const z = R.planDays(dated(0), now); assert.equal(z.today, true); assert.equal(z.perTopic, 10);
  R.PLAN_ORDER.forEach(tid => assert.equal(byTopic(z.lists[0])[tid], 10, tid));
  const s0 = dated(0), first = R.planDays(s0, now).lists[0];   // ticking keeps the list; done before today drops out
  mark(s0, first.slice(0, 5)); assert.deepStrictEqual(R.planDays(s0, now).lists[0], first);
  mark(s0, first.slice(0, 5), now.getTime() - 2 * 86400000);   // done on an earlier day: replaced by the next ones
  const again = R.planDays(s0, now).lists[0]; assert.equal(again.length, 130); assert(first.slice(0, 5).every(id => !again.includes(id)));
});
t('short plan: within a topic the plan order (most asked first) is kept', () => {
  const s = dated(2), d = R.planDays(s, now), top = R.PLAN_ORDER[0];
  const steps = s.plan.path.find(e => e.id === top).steps, mine = d.lists[0].concat(d.lists[1]).filter(id => id.startsWith(top + ':'));
  assert.deepStrictEqual(mine, steps.slice(0, mine.length));
});
t('short plan: ticked today stays on today; done before today drops out; tomorrow does not shift', () => {
  const s = dated(3), d0 = R.planDays(s, now);
  mark(s, d0.lists[0].slice(0, 10));                       // ticked today
  const d1 = R.planDays(s, now);
  assert.deepStrictEqual(d1.lists[0], d0.lists[0], 'today unchanged'); assert.deepStrictEqual(d1.lists[1], d0.lists[1], 'tomorrow unchanged');
  const next = new Date(2026, 9, 21, 9);                   // the next morning: 20 of today's were missed
  const d2 = R.planDays(s, next);
  assert.equal(d2.days, 2); assert.deepStrictEqual(d2.lists[0].slice(0, 20), d0.lists[0].slice(10), 'missed ones come back first');
  assert.deepStrictEqual(d2.lists[0].slice(20), d0.lists[1].slice(0, 10));
});
console.log('short plan tests ok');
