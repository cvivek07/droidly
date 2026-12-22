// Un-doing a question inside a completed topic marks the topic incomplete again.
const assert = require('assert');
const R = require('../assets/readiness.js');
R.setTopicComplete('kotlin', true);
R.setMark('kotlin:1', { s: 'got_it' });
assert.strictEqual(R.get().topics.kotlin.c, true);
R.setMark('kotlin:1', { s: 'got_it' });          // second tap clears it
assert.strictEqual(R.get().topics.kotlin.c, false, 'topic should be incomplete after un-doing a question');
R.setTopicComplete('kotlin', true);
R.setMark('kotlin:2', { b: true });                // saving does not touch completion
assert.strictEqual(R.get().topics.kotlin.c, true);
R.setStatuses({ 'kotlin:3': 'got_it' });           // bulk tick (topic complete) keeps it complete
assert.strictEqual(R.get().topics.kotlin.c, true);
console.log('3 passed');
