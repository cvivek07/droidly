/* Company pages: the page holds a short answer; the full one with code (assets/answers/<topic>.json, shared with the
   question pages) takes its place when a question opens. If it can't load, the short answer and its link stay.
   Also from Droidly members (assets/community.js): "I was asked this", how many were asked each question here, other
   questions they tagged for this company, and the interview experiences they shared. */
(function () {
  'use strict';
  var main = document.querySelector('main.cp'); if (!main) return;
  var slug = main.dataset.company || '', files = {};
  function all(s) { return [].slice.call(main.querySelectorAll(s)); }
  function answers(t) {
    return files[t] || (files[t] = fetch('/assets/answers/' + t + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d.answers || {}; }).catch(function (e) { delete files[t]; throw e; }));
  }
  function fill(q) {
    var box = q.querySelector('.cp-ans'), id = q.dataset.id; if (!box || box.dataset.full) return;
    answers(q.dataset.t).then(function (a) { if (a[id] && !box.dataset.full) { box.dataset.full = '1'; box.innerHTML = a[id]; } }).catch(function () {});
  }
  var list = main.querySelector('.st-list');
  if (list) {
    all('.st-q.open').forEach(fill);
    new MutationObserver(function (l) { l.forEach(function (m) { if (m.target.classList.contains('st-q') && m.target.classList.contains('open')) fill(m.target); }); })
      .observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  function members() {
    var C = window.DroidlyCommunity;
    C.counts().then(function (l) {
      var here = {}, box = main.querySelector('#cpMembers');
      all('.cp-members').forEach(function (e) { e.remove(); }); all('.st-q').forEach(function (q) { here[q.dataset.id] = q; });
      var rest = l.filter(function (x) {
        if (x.slug !== slug) return false;
        var q = here[x.q]; if (!q) return true;
        var p = document.createElement('p'); p.className = 'cp-members';
        p.textContent = x.n + (x.n === 1 ? ' Droidly member was' : ' Droidly members were') + ' asked this here' + (x.month ? ', latest ' + C.month(x.month) : '');
        q.querySelector('.cp-asked').appendChild(p);
      });
      if (!rest.length) { box.hidden = true; return; }
      return fetch('/assets/roadmap-index.json').then(function (r) { return r.json(); }).then(function (d) {
        var title = {}, urls = JSON.parse(main.dataset.topics);
        Object.keys(d.topics).forEach(function (t) { d.topics[t].items.forEach(function (i) { title[i.id] = i.q; }); });
        rest = rest.filter(function (x) { return title[x.q]; }); box.hidden = !rest.length;
        box.querySelector('ul').innerHTML = rest.map(function (x) {
          var p = x.q.split(':'), u = p[0] === 'sysdesign' ? '/sysdesign_' + p[1] : urls[p[0]] + '#q' + p[1];
          return '<li><a class="cp-q" href="' + C.esc(u) + '">' + C.esc(title[x.q]) + '</a><span class="cp-m">' + C.month(x.month) + '</span></li>';
        }).join('');
      });
    }).catch(function () { /* the page works without them */ });
  }
  function community() {
    var C = window.DroidlyCommunity;
    all('.st-q').forEach(function (q) {
      q.querySelector('.st-next').insertAdjacentElement('beforebegin', C.button(q.dataset.id, q.querySelector('.st-qq').textContent, main.dataset.name));
    });
    if (slug) { members(); window.addEventListener('droidly:question-tagged', members); }
    Promise.all([C.open('company_experiences', { p_slug: slug || null }), C.companies()]).then(function (r) {
      var l = r[0];
      var box = main.querySelector('#cpShared'); if (!box || !l.length) return;
      box.hidden = false; box.querySelector('.cm-xps').innerHTML = l.map(function (x) { return C.experience(x, !slug); }).join('');
    }).catch(function () { /* the page works without them */ });
  }
  if (window.DroidlyCommunity) community(); else window.addEventListener('droidly:community', community, { once: true });
})();
