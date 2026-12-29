/* Company pages: the page holds a short answer; the full one with code (assets/answers/<topic>.json, shared with the
   question pages) takes its place when a question opens. If it can't load, the short answer and its link stay. */
(function () {
  var files = {};
  function answers(t) {
    return files[t] || (files[t] = fetch('/assets/answers/' + t + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d.answers || {}; }).catch(function (e) { delete files[t]; throw e; }));
  }
  function fill(q) {
    var box = q.querySelector('.cp-ans'), id = q.dataset.id; if (!box || box.dataset.full) return;
    answers(q.dataset.t).then(function (a) { if (a[id] && !box.dataset.full) { box.dataset.full = '1'; box.innerHTML = a[id]; } }).catch(function () {});
  }
  var list = document.querySelector('.cp .st-list'); if (!list) return;
  [].forEach.call(list.querySelectorAll('.st-q.open'), fill);
  new MutationObserver(function (l) { l.forEach(function (m) { if (m.target.classList.contains('st-q') && m.target.classList.contains('open')) fill(m.target); }); })
    .observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });
})();
