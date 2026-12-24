/* Ready-made sets (Top 50, Top 20): topic filter and "Practise one by one" (24 Dec 2026).
   One question at a time: say the answer out loud, show the model answer, then "I knew it" or "Revisit later".
   At the end: the score and the list to revisit, which you can practise again. Nothing is stored. */
(function () {
  var main = document.querySelector('main.st'); if (!main) return;
  var list = main.querySelector('.st-list'); if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.st-q'));
  var chips = [].slice.call(main.querySelectorAll('.st-chip[data-f]'));
  var player = main.querySelector('.st-player'), done = main.querySelector('.st-done');
  var filter = '';
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) {} }
  function setName() { var h = main.querySelector('.st-hero h1'); return h ? h.textContent : ''; }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      filter = c.dataset.f;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      cards.forEach(function (q) { q.hidden = !!filter && q.dataset.t !== filter; });
      track('set_filter', { set: setName(), topic: filter || 'all' });
    });
  });

  var queue = [], at = 0, knew = 0, again = [];
  function $(sel) { return player.querySelector(sel); }
  function show() {
    cards.forEach(function (q) { q.classList.remove('cur'); });
    var q = queue[at]; if (!q) return finish();
    q.classList.add('cur');
    var d = q.querySelector('details'); if (d) d.open = false;
    q.querySelector('.st-judge').hidden = true;
    $('[data-st-i]').textContent = at + 1; $('[data-st-n]').textContent = queue.length;
    $('[data-st-k]').textContent = knew; $('[data-st-r]').textContent = again.length;
    $('[data-st-bar]').style.width = Math.round(100 * at / queue.length) + '%';
    var top = player.getBoundingClientRect().top + window.scrollY - 88;
    if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top: top, behavior: 'smooth' });
    var s = q.querySelector('summary'); if (s) s.focus({ preventScroll: true });
  }
  function start(only) {
    queue = only || cards.filter(function (q) { return !q.hidden; });
    if (!queue.length) return;
    at = 0; knew = 0; again = [];
    main.classList.add('st-play'); player.hidden = false; done.hidden = true;
    show();
    track('set_practice_start', { set: setName(), n: queue.length, retry: !!only });
  }
  function stop() {
    main.classList.remove('st-play'); player.hidden = true; done.hidden = true;
    cards.forEach(function (q) { q.classList.remove('cur'); q.querySelector('.st-judge').hidden = true; });
  }
  function judge(v) {
    var q = queue[at]; if (!q) return;
    if (v) knew++; else again.push(q);
    at++; show();
  }
  function finish() {
    cards.forEach(function (q) { q.classList.remove('cur'); });
    $('[data-st-bar]').style.width = '100%';
    $('[data-st-k]').textContent = knew; $('[data-st-r]').textContent = again.length;
    var n = queue.length, pct = Math.round(100 * knew / n);
    var msg = pct >= 80 ? 'Strong. Keep these warm with Daily practice.' : pct >= 50 ? 'A good base. Go over the ones to revisit, then run them again.' : 'Worth another pass: read the full answers for the ones to revisit, then try again.';
    done.innerHTML = '<h3>You knew ' + knew + ' of ' + n + '</h3><p>' + msg + '</p>' +
      '<div class="st-done-n"><div><b>' + knew + '</b><span>knew it</span></div><div><b>' + again.length + '</b><span>to revisit</span></div><div><b>' + pct + '%</b><span>of this round</span></div></div>' +
      (again.length ? '<ul>' + again.map(function (q) { return '<li><a href="#' + q.id + '" data-jump="' + q.id + '">' + q.querySelector('h3').textContent.replace(/</g, '&lt;') + '</a></li>'; }).join('') + '</ul>' : '') +
      '<div class="st-acts">' + (again.length ? '<button type="button" class="st-btn st-btn-p" data-st-again>Practise the ' + again.length + ' to revisit</button>' : '') +
      '<a class="st-btn st-btn-g" href="/practice">Daily practice</a><button type="button" class="st-btn st-btn-g" data-st-list>Back to the list</button></div>';
    done.hidden = false; player.hidden = true;
    track('set_practice_finish', { set: setName(), n: n, knew: knew });
    done.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  main.addEventListener('click', function (e) {
    var t = e.target.closest('button,a'); if (!t) return;
    if (t.hasAttribute('data-st-play')) { e.preventDefault(); start(); }
    else if (t.hasAttribute('data-st-exit') || t.hasAttribute('data-st-list')) { stop(); }
    else if (t.hasAttribute('data-st-again')) { start(again.slice()); }
    else if (t.dataset.v != null && main.classList.contains('st-play')) { judge(t.dataset.v === '1'); }
    else if (t.dataset.jump) { stop(); }
  });
  list.addEventListener('toggle', function (e) {
    var d = e.target; if (d.tagName !== 'DETAILS' || !d.open) return;
    var q = d.closest('.st-q');
    if (main.classList.contains('st-play') && q.classList.contains('cur')) {
      q.querySelector('.st-judge').hidden = false;
      var b = q.querySelector('.st-judge button'); if (b) b.focus({ preventScroll: true });
    } else track('set_answer_open', { set: setName(), topic: q.dataset.t });
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!main.classList.contains('st-play') || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var q = queue[at]; if (!q) return;
    var d = q.querySelector('details');
    if (e.key === 'Escape') { stop(); }
    else if (!d.open && (e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') { e.preventDefault(); d.open = true; }
    else if (d.open && (e.key === 'k' || e.key === 'K')) judge(true);
    else if (d.open && (e.key === 'r' || e.key === 'R')) judge(false);
  });
})();
