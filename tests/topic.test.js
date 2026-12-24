// A topic cannot be completed by hand: it completes when every plan question is done and its quiz is finished.
const assert = require('assert');
const R = require('../assets/readiness.js');
const index = require('../assets/roadmap-index.json');
R.setGoals({ level: '2-5', company: 'product', minutes: 60 });
R.ensurePlan(index, true);
const e = R.get().plan.path[0], pp = () => R.pathProgress(R.get()).items[0];
R.setStatuses(Object.fromEntries(e.steps.map(id => [id, 'got_it'])));
assert.equal(pp().complete, false, 'questions alone do not complete it');
R.recordDiag([0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ id: e.id + 'x' + i, type: 'mcq', topic: e.id, d: 'medium', c: i < 2, k: 'think' })), { run: 'a-' + e.id + '-0' });
assert.equal(pp().complete, true, 'all questions + finished quiz (8 answers) completes it');
// 80% of the questions is enough; going below that re-opens it
const need = R.needDone(e.steps.length);
R.setStatuses(Object.fromEntries(e.steps.slice(need).map(id => [id, null])));
assert.equal(pp().complete, true, '80% of questions + assessment is complete');
R.setMark(e.steps[0], { s: 'got_it' });   // un-done (toggle), now below 80%
assert.equal(pp().complete, false, 'dropping below 80% re-opens it');
// a topic assessment does not re-order the plan
R.ensurePlan(index);
const order = R.get().plan.path.map(x => x.id).join();
R.recordDiag([0, 1, 2, 3, 4].map(i => ({ id: 'y' + i, type: 'mcq', topic: R.get().plan.path[3].id, d: 'medium', c: false, k: 'think' })), { run: 'a-' + R.get().plan.path[3].id + '-1' });
R.ensurePlan(index);
assert.equal(R.get().plan.path.map(x => x.id).join(), order, 'assessment answers keep the plan order');
assert(R.isAssessRun('a-kotlin-1') && !R.isAssessRun('r123'));
console.log('3 passed');
// The quiz sizes readiness.js assumes match the challenge bank: 5 code challenges + one 3-step scenario = 8 answers.
const bank = require('../assets/challenges.json').items;
Object.keys(index.topics).forEach(tid => {
  const code = bank.filter(i => i.topic === tid && i.kind !== 'scenario').length;
  const sc = bank.filter(i => i.topic === tid && i.kind === 'scenario');
  const n = (code >= 5 && sc.length ? 5 + sc[0].steps.length : 0);
  assert.equal(R.quizSize(tid), Math.min(n, R.QUIZ_FULL), 'quiz size for ' + tid);
});
console.log('quiz sizes match the challenge bank');
