// Company tags and pages (tools/build_companies.py): every tag, page and link points at something real.
const fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), text = f => fs.readFileSync(path.join(root, f), 'utf8');
const D = JSON.parse(text('assets/company-questions.json')), bank = JSON.parse(text('assets/roadmap-index.json')).topics;
const ids = new Set(Object.values(bank).flatMap(t => t.items.map(i => i.id))), by = new Map(D.companies.map(c => [c.id, c]));
const file = u => u.split('#')[0].slice(1) + '.html', sitemap = text('sitemap.xml'), home = text('index.html'), hub = text(file(D.hub));
Object.entries(D.q).forEach(([id, l]) => {
  assert(ids.has(id), id);
  l.forEach(x => { assert(x.a && by.has(x.c) && D.sources[x.s], id); const u = D.sources[x.s].url; assert(!u || /^https:\/\//.test(u), u); });
});
D.companies.filter(c => c.url).concat({ name: 'hub', url: D.hub }).forEach(c => {
  const h = text(file(c.url)), at = 'https://droidly.io' + c.url;
  assert(h.includes(`<link rel="canonical" href="${at}"/>`), c.name + ' canonical');
  assert(sitemap.includes(`<loc>${at}</loc>`), c.name + ' sitemap');
  assert.strictEqual((h.match(/<h1/g) || []).length, 1, c.name + ' h1');
  assert(!/noindex/.test(h), c.name + ' noindex');
  JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(h)[1]);
  if (c.id) assert(hub.includes(`href="${c.url}"`), c.name + ' on the hub');
  for (const [, u] of h.matchAll(/href="(\/[^"/][^"]*)"/g)) {
    if (/^\/(assets|favicon|apple)/.test(u)) continue;
    const f = u.split(/[?#]/)[0].slice(1);
    assert(fs.existsSync(path.join(root, f + '.html')) || fs.existsSync(path.join(root, f, 'index.html')), c.name + ' link ' + u);
  }
});
D.companies.forEach(c => assert(!c.logo || fs.existsSync(path.join(root, c.logo)), c.name + ' logo'));
assert(home.includes(`href="${D.hub}"`), 'homepage links to the hub');
// system design questions: on each walkthrough, and all of them by topic on the system design page
const sd = text('android-system-design-interview-questions.html'), dq = JSON.parse(text('tools/company-designs.json')), cards = text('questions.html');
Object.entries(D.designs).forEach(([id, l]) => {
  assert(ids.has('sysdesign:' + id), id);
  assert(/design-tags\.js/.test(text(`sysdesign_${id}.html`)), id + ' script');
  l.forEach(x => assert(x.a && by.has(x.c) && /^https:\/\//.test(x.url), id));
  const n = new Set(l.filter(x => x.same).map(x => x.c)).size, card = new RegExp(`href="/sysdesign_${id}">.*?</a>`, 's').exec(cards)[0];
  assert.strictEqual(+(/Asked at (\d+)/.exec(card) || [0, 0])[1], n, id + ' card');
});
const block = sd.slice(sd.indexOf('id="asked"'), sd.indexOf('st-steps'));
assert.strictEqual((block.match(/<li>/g) || []).length, dq.total); assert.strictEqual(dq.topics.reduce((a, t) => a + t.n, 0), dq.total);
for (const [, u] of block.matchAll(/href="(\/[^"#]*)/g)) assert(fs.existsSync(path.join(root, u.slice(1) + '.html')), u);
console.log('companies.test.js: ok');
