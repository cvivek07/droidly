const assert = require('assert');
const R = require('../assets/readiness.js');
const index = require('../assets/roadmap-index.json');
const DAY = 86400000;
const mk = (o) => Object.assign({ v: 1, owner: null, goals: null, ratings: {}, marks: {}, plan: null }, o);
const now = new Date(2026, 9, 18, 10, 0, 0);
let pass = 0; const t = (n, f) => { f(); pass++; console.log('ok -', n); };

t('empty state: readiness is 0 and not measured, plan fills the daily budget', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60, date: null } });
  const r = R.readiness(index, s); assert.equal(r.measured, false); assert.equal(r.score, 0); assert.equal(r.attempted, 0);
  const p = R.buildPlan(index, s, { today: now }); assert.equal(p.days.length, 7);
  p.days.forEach(d => { assert(d.minutes <= 60 + 0, 'over budget ' + d.minutes); assert(d.minutes >= 45, 'underfilled ' + d.minutes); });
});
t('no task is scheduled twice across the week', () => {
  const s = mk({ goals: { level: '5+', company: 'product', minutes: 120, date: null } });
  const ids = R.buildPlan(index, s, { today: now }).days.flatMap(d => d.tasks.map(x => x.id));
  assert.equal(new Set(ids).size, ids.length);
});
t('weak topic gets more tasks than a strong one', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 }, ratings: { coroutines: { v: 'new', t: 1 }, kotlin: { v: 'strong', t: 1 } } });
  const c = {}; R.buildPlan(index, s, { today: now }).days.forEach(d => d.tasks.forEach(x => c[x.topic] = (c[x.topic] || 0) + 1));
  assert((c.coroutines || 0) > (c.kotlin || 0), JSON.stringify(c));
});
t('marks move mastery: 8 got-it answers push a "new" topic up', () => {
  const marks = {}; for (let i = 1; i <= 8; i++) marks['kotlin:' + i] = { s: 'got_it', b: false, t: 1 };
  const s = mk({ ratings: { kotlin: { v: 'new', t: 1 } }, marks });
  assert(R.topicStats(index, s).kotlin.mastery >= 75);
  const s2 = mk({ ratings: { kotlin: { v: 'new', t: 1 } } }); assert.equal(R.topicStats(index, s2).kotlin.mastery, 20);
});
t('revisit items return after a day, not before', () => {
  const m = { 'kotlin:3': { s: 'revisit', b: false, t: now.getTime() - 100 } };
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 }, marks: m });
  const p = R.buildPlan(index, s, { today: now });
  assert(!p.days[0].tasks.some(x => x.type === 'revision'), 'due too early');
  assert(p.days[1].tasks.some(x => x.id === 'kotlin:3' && x.type === 'revision'), 'not due on day 2');
});
t('interview in 3 days compresses the plan; past date gives a note', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60, date: R.ymd(new Date(2026, 9, 21)) } });
  const p = R.buildPlan(index, s, { today: now }); assert.equal(p.days.length, 3); assert(p.note);
  const s2 = mk({ goals: { level: '2-5', company: 'product', minutes: 60, date: '2026-10-01' } });
  assert.equal(R.buildPlan(index, s2, { today: now }).days.length, 1);
});
t('system design: scheduled for 5+ with >=45 min, never for 0-2 or 30 min', () => {
  const sd = (g) => R.buildPlan(index, mk({ goals: g }), { today: now }).days.flatMap(d => d.tasks).filter(x => x.type === 'sysdesign').length;
  assert(sd({ level: '5+', company: 'product', minutes: 120 }) >= 2);
  assert.equal(sd({ level: '0-2', company: 'product', minutes: 120 }), 0);
  assert.equal(sd({ level: '5+', company: 'product', minutes: 30 }), 0);
});
t('carry keeps already-done tasks and does not re-pick them', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 } });
  const carry = [{ id: 'kotlin:1', type: 'study', topic: 'kotlin', title: 'x', diff: 'easy', min: 4, href: '/' }];
  const p = R.buildPlan(index, s, { today: now, carry });
  assert.equal(p.days[0].tasks[0].id, 'kotlin:1');
  assert.equal(p.days.flatMap(d => d.tasks).filter(x => x.id === 'kotlin:1').length, 1);
});
t('deterministic', () => {
  const s = mk({ goals: { level: '2-5', company: 'startup', minutes: 60 } });
  assert.deepEqual(R.buildPlan(index, s, { today: now }), R.buildPlan(index, s, { today: now }));
});

/* ---------- mastery v2: difficulty-aware, level-aware, honest about evidence ---------- */
const itemsOf = (topic, d) => index.topics[topic].items.filter(x => x.d === d);
const markAll = (items, st) => { const m = {}; items.forEach(x => { m[x.id] = { s: st, b: false, t: 1 }; }); return m; };

t('mastery: hard answers count for more than easy ones at a senior target', () => {
  const g = { level: '5+', company: 'product', minutes: 60 };
  const easy = mk({ goals: g, marks: markAll(itemsOf('coroutines', 'easy').slice(0, 4), 'got_it') });
  const hard = mk({ goals: g, marks: markAll(itemsOf('coroutines', 'hard').slice(0, 4), 'got_it') });
  assert(R.topicStats(index, hard).coroutines.mastery > R.topicStats(index, easy).coroutines.mastery);
});
t('mastery: the same hard answers prove more for 5+ than for 0-2', () => {
  const s = mk({ marks: markAll(itemsOf('coroutines', 'hard').slice(0, 4), 'got_it') });
  const senior = R.topicStats(index, s, { level: '5+' }).coroutines.mastery;
  const junior = R.topicStats(index, s, { level: '0-2' }).coroutines.mastery;
  assert(senior > junior, senior + ' vs ' + junior);
});
t('mastery: evidence basis is reported honestly', () => {
  const med = itemsOf('coroutines', 'medium');
  const b = (n) => R.topicStats(index, mk({ marks: markAll(med.slice(0, n), 'got_it') })).coroutines.basis;
  assert.equal(R.topicStats(index, mk()).coroutines.basis, 'Rating only');
  assert.equal(b(2), 'Early signal'); assert.equal(b(5), 'Building'); assert.equal(b(9), 'Solid');
});
t('mastery: per-difficulty breakdown, coverage and core-left are exposed', () => {
  const st = R.topicStats(index, mk({ marks: markAll(itemsOf('kotlin', 'hard').slice(0, 3), 'revisit') })).kotlin;
  assert.equal(st.byDifficulty.hard.revisit, 3); assert.equal(st.byDifficulty.hard.total, itemsOf('kotlin', 'hard').length);
  assert.equal(st.attempted, 3); assert.equal(st.coverage, Math.round(100 * 3 / st.total)); assert(st.unmarkedCore > 0);
});
t('readiness by level: five levels, target flagged, senior bar is higher when system design is untouched', () => {
  // Every topic but system design finished: all questions done and a quiz's worth of right answers.
  const marks = {}, results = {};
  R.TOPIC_ORDER.filter(tid => tid !== 'sysdesign').forEach(tid => {
    index.topics[tid].items.forEach(it => marks[it.id] = { s: 'got_it', b: false, t: 1 });
    for (let i = 0; i < 5; i++) results[tid + 'q' + i] = { topic: tid, d: 'medium', c: true, k: 'think', t: 1 };
  });
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 }, marks, diag: { results, written: {}, runs: [], last: 1 } });
  const by = R.readinessByLevel(index, s);
  assert.deepEqual(by.map(x => x.level), ['0-2', '2-5', '5+', 'staff', 'architect']);
  assert.deepEqual(by.map(x => x.isTarget), [false, true, false, false, false]);
  assert(by[2].score > by[4].score, 'architect bar is higher still: ' + JSON.stringify(by));
  assert.equal(by[0].score, Math.round(by[0].score));
  assert(by[0].score > by[2].score, JSON.stringify(by));
  assert.equal(by[1].score, R.readiness(index, s).score);
});
t('readiness is earned: ratings alone give 0, answers raise it, wrong answers raise it less', () => {
  const ratings = {}; R.TOPIC_ORDER.forEach(tid => ratings[tid] = { v: 'strong', t: 1 });
  const g = { level: '2-5', company: 'product', minutes: 60 };
  assert.equal(R.readiness(index, mk({ goals: g, ratings })).score, 0);
  const res = (c) => { const o = {}; index.topics.kotlin.items.slice(0, 6).forEach((it, i) => o['k' + i] = { topic: 'kotlin', d: it.d, c: c, k: 'think', ref: it.id, t: 1 }); return o; };
  const right = R.readiness(index, mk({ goals: g, diag: { results: res(true), written: {}, runs: [], last: 1 } }));
  const wrong = R.readiness(index, mk({ goals: g, diag: { results: res(false), written: {}, runs: [], last: 1 } }));
  assert(right.measured && right.score > 0, JSON.stringify(right.score));
  assert.equal(wrong.score, 0); assert.equal(right.measuredTopics, 1);
  const few = R.readiness(index, mk({ goals: g, diag: { results: { a: { topic: 'kotlin', d: 'easy', c: true, k: 'think', t: 1 } }, written: {}, runs: [], last: 1 } }));
  assert.equal(few.measured, false);
});
t('path order: a missed topic moves up, a right answer moves its topic down, labels come from answers', () => {
  const g = { level: '2-5', company: 'product', minutes: 60 };
  const it = (tid) => index.topics[tid].items[0];
  const results = { a: { topic: 'coroutines', d: it('coroutines').d, c: true, k: 'think', ref: it('coroutines').id, t: 1 },
                    b: { topic: 'kotlin', d: it('kotlin').d, c: false, k: 'think', ref: it('kotlin').id, t: 1 } };
  const s = mk({ goals: g, diag: { results, written: {}, runs: [], last: 1 } });
  const ids = R.buildPath(index, s).path.map(e => e.id);
  assert.equal(ids[0], 'kotlin', ids.join(','));
  assert(ids.indexOf('coroutines') > ids.indexOf('android'), ids.join(','));
  const st = R.topicStats(index, s);
  assert.equal(st.coroutines.label, 'Strong'); assert.equal(st.kotlin.label, 'Weak area'); assert.equal(st.android.label, 'Not assessed');
});
t('readiness = 40% questions done + 60% quiz score: ticks are coverage, quiz answers are knowledge', () => {
  const g = { level: 'staff', company: 'product', minutes: 60 };
  const r0 = R.readiness(index, mk({ goals: g }));
  assert.equal(r0.score, 0); assert.equal(r0.measured, false);
  const allArch = {}; index.topics.architecture.items.forEach(it => allArch[it.id] = { s: 'got_it', b: false, t: 1 });
  const r1 = R.readiness(index, mk({ goals: g, marks: allArch }));
  assert(r1.measured, 'ticked questions give a first score'); assert(r1.score >= 4 && r1.score <= 6, 'architecture at staff + product is about 4-5 points: ' + r1.score);
  assert.equal(r1.completedTopics, 0, 'questions alone do not complete a topic');
  assert.equal(r1.knowledgeScore, 0); assert(r1.coverageScore > 0);
  const marks = {}; index.topics.kotlin.items.slice(0, 5).forEach(it => marks[it.id] = { s: 'got_it', b: false, t: 1 });
  const r2 = R.readiness(index, mk({ goals: g, marks }));
  assert.equal(r2.knowledgeScore, 0, 'ticks do not count as knowledge'); assert(r2.coverageScore > 0, 'ticks count as coverage');
  const results = {}; index.topics.architecture.items.slice(0, 10).forEach((it, i) => results['a' + i] = { topic: 'architecture', d: 'hard', c: true, k: 'think', t: 1 });
  const r3 = R.readiness(index, mk({ goals: g, marks: allArch, diag: { results, written: {}, runs: [], last: 1 } }));
  assert(r3.score > r1.score && r3.knowledgeScore > 0, 'right answers add the knowledge part');
  assert.equal(r3.completedTopics, 1, 'all questions done + a finished quiz completes the topic');
});
t('readiness: unknown role falls back to the default weights', () => {
  assert.deepEqual(R.weightsFor({ level: '2-5', company: 'product', role: 'nope' }), R.weightsFor({ level: '2-5', company: 'product', role: 'android' }));
});
t('skills to improve: ranked, excludes strong topics, respects the limit', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 }, ratings: { kotlin: { v: 'strong', t: 1 }, coroutines: { v: 'new', t: 1 } } });
  const list = R.skillsToImprove(index, s, { limit: 4 });
  assert.equal(list.length, 4);
  assert(!list.some(x => x.topic === 'kotlin'), 'strong topic listed');
  for (let i = 1; i < list.length; i++) assert(list[i - 1].priority >= list[i].priority, 'not sorted');
  assert(R.skillsToImprove(index, s, { limit: 2 }).length === 2);
  list.forEach(x => { assert(x.reasons.length >= 1 && x.reasons.length <= 2); assert(x.next && x.next.href && x.next.title); });
});
t('skills to improve: next question skips what is already marked', () => {
  const s = mk({ goals: { level: '2-5', company: 'product', minutes: 60 }, ratings: { coroutines: { v: 'new', t: 1 } } });
  const before = R.skillsToImprove(index, s, { limit: 13 }).find(x => x.topic === 'coroutines').next;
  s.marks[before.id] = { s: 'got_it', b: false, t: 1 };
  const after = R.skillsToImprove(index, s, { limit: 13 }).find(x => x.topic === 'coroutines').next;
  assert.notEqual(before.id, after.id);
});
t('skills to improve: "no hard questions" reason only for levels that expect them', () => {
  const marks = markAll(itemsOf('coroutines', 'easy').slice(0, 2), 'got_it');
  const reasonsAt = (level) => R.skillsToImprove(index, mk({ goals: { level, company: 'product', minutes: 60 }, ratings: { coroutines: { v: 'new', t: 1 } }, marks }), { limit: 13 })
    .find(x => x.topic === 'coroutines').reasons.join(' ');
  assert(/No hard questions/.test(reasonsAt('2-5')) && /No hard questions/.test(reasonsAt('5+')));
  assert(!/No hard questions/.test(reasonsAt('0-2')));
});
t('skills to improve: system design is flagged for senior targets, with its own walkthrough as the next step', () => {
  const top = R.skillsToImprove(index, mk({ goals: { level: '5+', company: 'product', minutes: 60 } }), { limit: 1 })[0];
  assert.equal(top.topic, 'sysdesign'); assert(top.next.href.startsWith('/sysdesign_'));
});
t('skills to improve: deterministic', () => {
  const s = mk({ goals: { level: '5+', company: 'startup', minutes: 90 }, ratings: { di: { v: 'shaky', t: 1 } } });
  assert.deepEqual(R.skillsToImprove(index, s), R.skillsToImprove(index, s));
});
t('store: toggle semantics + sync merge (newer wins, local-only pushed)', async () => {});
console.log(pass + ' passed');

// async store tests with a fake backend
(async () => {
  const mem = {}; const ls = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  R.configure({ storage: ls, getSession: async () => ({ token: 'tok', uid: 'u1' }) });
  R._setState(mk());
  R.setMark('kotlin:1', { s: 'got_it' }); assert.equal(R.get().marks['kotlin:1'].s, 'got_it');
  R.setMark('kotlin:1', { s: 'got_it' }); assert(!R.get().marks['kotlin:1'], 'second click should clear');
  R.setMark('kotlin:2', { b: true }); assert(R.get().marks['kotlin:2'].b);
  const calls = [];
  global.fetch = async (url, o) => { calls.push([o.method, url.split('/rest/v1/')[1], o.body]); const u = url.split('/rest/v1/')[1];
    const body = o.method === 'GET' ? (u.startsWith('question_marks') ? [{ question_id: 'kotlin:9', status: 'revisit', bookmarked: false, updated_at: new Date(Date.now() + 1000).toISOString() },
      { question_id: 'kotlin:2', status: null, bookmarked: false, updated_at: new Date(Date.now() - 99999).toISOString() }] : []) : null;
    return { ok: true, json: async () => body, text: async () => '' }; };
  const r = await R.sync();
  assert(r.ok); assert.equal(R.get().marks['kotlin:9'].s, 'revisit', 'remote-only row adopted');
  assert(R.get().marks['kotlin:2'].b, 'newer local row kept');
  assert(calls.some(c => c[0] === 'POST' && c[1].startsWith('question_marks') && c[2].includes('kotlin:2')), 'newer local pushed');
  R._setState(Object.assign(mk(), { owner: 'someone-else', marks: { 'x:1': { s: 'got_it', t: 1 } } })); await R.sync();
  assert(!R.get().marks['x:1'], 'other account data purged'); console.log('store tests ok');
  // reset roadmap: clears plan data locally and on the account; question marks only when asked
  R._setState(Object.assign(mk({ goals: { level: '2-5', company: 'product', minutes: 60, t: 5 } }), { owner: 'u1', plan: { at: 1 },
    marks: { 'kotlin:1': { s: 'got_it', t: 1 }, 'kotlin:2': { b: true, t: 1 } }, ratings: { di: { v: 'shaky', t: 1 } } }));
  calls.length = 0;
  let rr = await R.resetRoadmap({ marks: false });
  assert(rr.ok && !R.get().goals && !R.get().plan && !Object.keys(R.get().ratings).length, 'plan data cleared');
  assert.equal(Object.keys(R.get().marks).length, 2, 'marks kept');
  const dels = calls.filter(c => c[0] === 'DELETE').map(c => c[1].split('?')[0]).sort();
  assert.deepEqual(dels, ['diag_answers', 'diag_runs', 'topic_progress', 'topic_ratings', 'user_goals', 'user_jd', 'user_plan'], 'account rows deleted: ' + dels);
  assert(calls.every(c => c[0] !== 'DELETE' || c[1].includes('user_id=eq.u1')), 'only this user');
  calls.length = 0;
  rr = await R.resetRoadmap({ marks: true });
  assert(!Object.keys(R.get().marks).length, 'marks cleared'); assert(calls.some(c => c[0] === 'DELETE' && c[1].startsWith('question_marks?user_id=eq.u1')));
  console.log('reset tests ok');
})().catch(e => { console.error(e); process.exit(1); });
