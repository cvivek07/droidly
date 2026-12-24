/* Ready-made sets (Top 50, Top 20): answers open and close in place like the Questions page, a topic filter,
   and "Practise one by one": one question at a time, say the answer out loud, open the model answer, then
   "I knew it" or "Revisit later". At the end: the score and the list to revisit. Nothing is stored. */
(function () {
  var main = document.querySelector('main.st'); if (!main) return;
  var list = main.querySelector('.st-list'); if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.st-q'));
  var chips = [].slice.call(main.querySelectorAll('.st-chip[data-f]'));
  var player = main.querySelector('.st-player'), done = main.querySelector('.st-done');
  var filter = '', playing = false;
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) {} }
  function setName() { var h = main.querySelector('.st-hero h1'); return h ? h.textContent : ''; }
  function head(q) { return q.querySelector('.st-q-h'); }
  function setOpen(q, on, scroll) {
    q.classList.toggle('open', on);
    head(q).setAttribute('aria-expanded', String(on));
    if (on && scroll) setTimeout(function () { q.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
  }
  function visible() { return cards.filter(function (q) { return !q.hidden; }); }

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      filter = c.dataset.f;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      cards.forEach(function (q) { q.hidden = !!filter && q.dataset.t !== filter; });
      track('set_filter', { set: setName(), topic: filter || 'all' });
    });
  });

  /* ---------- practise one by one ---------- */
  var queue = [], at = 0, knew = 0, again = [];
  function $(sel) { return player.querySelector(sel); }
  function show() {
    cards.forEach(function (q) { q.classList.remove('cur'); setOpen(q, false); });
    var q = queue[at]; if (!q) return finish();
    q.classList.add('cur');
    $('[data-st-i]').textContent = at + 1; $('[data-st-n]').textContent = queue.length;
    $('[data-st-k]').textContent = knew; $('[data-st-r]').textContent = again.length;
    $('[data-st-bar]').style.width = Math.round(100 * at / queue.length) + '%';
    var top = player.getBoundingClientRect().top + window.scrollY - 88;
    if (Math.abs(window.scrollY - top) > 4) window.scrollTo({ top: top, behavior: 'smooth' });
    var s = q.querySelector('.st-show'); if (s) s.focus({ preventScroll: true });
  }
  function start(only) {
    queue = only || visible(); if (!queue.length) return;
    at = 0; knew = 0; again = []; playing = true;
    main.classList.add('st-play'); player.hidden = false; done.hidden = true;
    show();
    track('set_practice_start', { set: setName(), n: queue.length, retry: !!only });
  }
  function stop() {
    playing = false; main.classList.remove('st-play'); player.hidden = true; done.hidden = true;
    cards.forEach(function (q) { q.classList.remove('cur'); });
  }
  function judge(v) {
    var q = queue[at]; if (!q) return;
    if (v) knew++; else again.push(q);
    at++; show();
  }
  function finish() {
    cards.forEach(function (q) { q.classList.remove('cur'); });
    player.hidden = true;
    var n = queue.length, pct = Math.round(100 * knew / n);
    var msg = pct >= 80 ? 'Strong. Keep these warm with Daily practice.' : pct >= 50 ? 'A good base. Go over the ones to revisit, then run them again.' : 'Worth another pass: read the answers for the ones to revisit, then try again.';
    done.innerHTML = '<h3>You knew ' + knew + ' of ' + n + '</h3><p>' + msg + '</p>' +
      '<div class="st-done-n"><div><b>' + knew + '</b><span>knew it</span></div><div><b>' + again.length + '</b><span>to revisit</span></div><div><b>' + pct + '%</b><span>of this round</span></div></div>' +
      (again.length ? '<ul>' + again.map(function (q) { return '<li><a href="#' + q.id + '" data-jump="' + q.id + '">' + q.querySelector('.st-qq').textContent.replace(/</g, '&lt;') + '</a></li>'; }).join('') + '</ul>' : '') +
      '<div class="st-acts">' + (again.length ? '<button type="button" class="st-btn st-btn-p" data-st-again>Practise the ' + again.length + ' to revisit</button>' : '') +
      '<a class="st-btn st-btn-g" href="/practice">Daily practice</a><button type="button" class="st-btn st-btn-g" data-st-list>Back to the list</button></div>';
    done.hidden = false;
    track('set_practice_finish', { set: setName(), n: n, knew: knew });
    done.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  main.addEventListener('click', function (e) {
    var t = e.target.closest('button,a'); if (!t || !main.contains(t)) return;
    var q = t.closest('.st-q');
    if (t.hasAttribute('data-st-play')) { e.preventDefault(); start(); }
    else if (t.hasAttribute('data-st-exit') || t.hasAttribute('data-st-list')) stop();
    else if (t.hasAttribute('data-st-again')) start(again.slice());
    else if (t.dataset.jump) { stop(); var c = document.getElementById(t.dataset.jump); if (c) setOpen(c, true); }
    else if (t.classList.contains('st-q-h')) {
      var on = !q.classList.contains('open'); setOpen(q, on, on);
      if (on) track('set_answer_open', { set: setName(), topic: q.dataset.t });
    }
    else if (t.classList.contains('st-show')) setOpen(q, true, false);
    else if (t.dataset.v != null && playing) judge(t.dataset.v === '1');
    else if (t.classList.contains('st-next')) {
      var vis = visible(), nx = vis[vis.indexOf(q) + 1];
      setOpen(q, false);
      if (nx) { setTimeout(function () { setOpen(nx, true); nx.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 200); track('set_next'); }
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!playing || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var q = queue[at]; if (!q) return;
    if (e.key === 'Escape') stop();
    else if (!q.classList.contains('open') && (e.key === ' ' || e.key === 'Enter') && e.target.tagName !== 'BUTTON') { e.preventDefault(); setOpen(q, true); }
    else if (q.classList.contains('open') && (e.key === 'k' || e.key === 'K')) judge(true);
    else if (q.classList.contains('open') && (e.key === 'r' || e.key === 'R')) judge(false);
  });
  // a link to #q-12 opens that answer
  var h = location.hash.match(/^#q-(\d+)$/); if (h) { var c = document.getElementById('q-' + h[1]); if (c) setOpen(c, true); }
})();
