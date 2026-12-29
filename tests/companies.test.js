// Company tags data (assets/company-questions.json): every tag points at a real question, company and source.
const fs = require('fs'), path = require('path'), assert = require('assert');
const read = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', f), 'utf8'));
const D = read('company-questions.json'), bank = read('roadmap-index.json').topics;
const ids = new Set(Object.values(bank).flatMap(t => t.items.map(i => i.id))), companies = new Set(D.companies.map(c => c.id));
const checkRow = x => { assert(x.a && x.a.length > 3); assert(D.sources[x.s], 'source'); assert(['q', 'topic', 'code', 'design'].includes(x.k)); };
D.sources.forEach(s => assert(/^https:\/\//.test(s.url), s.url));
Object.entries(D.q).forEach(([id, l]) => { assert(ids.has(id), id); l.forEach(x => { checkRow(x); assert(companies.has(x.c), x.c); }); });
Object.entries(D.more).forEach(([c, l]) => { assert(companies.has(c), c); l.forEach(x => { checkRow(x); if (x.like) assert(ids.has(x.like) && D.likes[x.like], x.like); }); });
D.companies.forEach(c => {
  assert.strictEqual(c.n, Object.values(D.q).filter(l => l.some(x => x.c === c.id)).length, c.name);
  assert.strictEqual(c.more, (D.more[c.id] || []).length, c.name);
});
console.log('companies.test.js: ok');
