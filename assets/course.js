/* Droidly short courses (24 Dec 2026): lesson navigation, quick checks, the final interview check and progress.
   Page data: <script type="application/json" id="cr-data"> { course:{id,slug,name}, lessons:[{id,slug,title,min,final}],
   cur: lesson index (-1 on the overview), checks:[challenge items] }.
   Progress lives only in Supabase (table course_progress), for signed-in users. Signed out, nothing is kept. */
(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('cr-data').textContent);
  var C = D.course, LS = D.lessons, cur = D.cur;
  var SB_KEY = 'sb-dquheflcmcppldrnckzf-auth-token';
  var SB_URL = 'https://dquheflcmcppldrnckzf.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';
  var body = document.body, done = {}, scores = {}, signedIn = false;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function url(i) { return '/courses/' + C.slug + '/' + LS[i].slug; }
  function track(ev, p) { try { gtag('event', ev, Object.assign({ course: C.id }, p || {})); } catch (e) { /* no analytics */ } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- the bar sits right under the site header ---------- */
  function navH() { var n = $('nav.tp-nav, body > nav'); if (n) body.style.setProperty('--navh', n.offsetHeight + 'px'); }
  navH(); window.addEventListener('resize', navH); setTimeout(navH, 400);

  /* ---------- lessons drawer on narrow screens ---------- */
  function drawer(open) {
    body.classList.toggle('drawer-open', open);
    var b = $('.cr-menu'); if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { var a = $('.cr-l.is-cur') || $('.cr-l'); if (a) a.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('.cr-menu')) { drawer(!body.classList.contains('drawer-open')); return; }
    if (e.target.closest('.cr-scrim')) drawer(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && body.classList.contains('drawer-open')) { drawer(false); return; }
    if (cur < 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var t = e.target; if (t && (t.closest('input, textarea, select, [contenteditable], .xc, .ca') )) return;
    if (e.key === 'ArrowRight' && cur < LS.length - 1) location.href = url(cur + 1);
    if (e.key === 'ArrowLeft' && cur > 0) location.href = url(cur - 1);
  });

  /* ---------- session (the one thing the browser keeps is Supabase's own sign-in) ---------- */
  function loadJs(src) {
    return new Promise(function (ok, bad) {
      if (document.querySelector('script[src^="' + src.split('?')[0] + '"]') && window.supabase) return ok();
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    });
  }
  function client() { return window.DroidlyDb || (window.DroidlyDb = window.supabase.createClient(SB_URL, SB_ANON)); }
  function session() {
    var j = null; try { j = JSON.parse(localStorage.getItem(SB_KEY) || 'null'); } catch (e) { j = null; }
    if (!j || !j.user) return Promise.resolve(null);
    if (j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now() + 30000)) return Promise.resolve({ token: j.access_token, uid: j.user.id });
    return (window.supabase && window.supabase.createClient ? Promise.resolve() : loadJs('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))
      .then(function () { return client().auth.getSession(); })
      .then(function (r) { var s = r && r.data && r.data.session; return s ? { token: s.access_token, uid: s.user.id } : null; })
      .catch(function () { return null; });
  }
  function rest(method, path, sess, data, prefer) {
    var h = { apikey: SB_ANON, Authorization: 'Bearer ' + sess.token, 'Content-Type': 'application/json' };
    if (prefer) h.Prefer = prefer;
    return fetch(SB_URL + '/rest/v1/' + path, { method: method, headers: h, body: data ? JSON.stringify(data) : undefined, keepalive: method !== 'GET' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return method === 'GET' ? r.json() : null; });
  }
  function load() {
    return session().then(function (s) {
      signedIn = !!s;
      if (!s) return;
      return rest('GET', 'course_progress?select=lesson_id,completed,check_right,check_total&course_id=eq.' + encodeURIComponent(C.id), s).then(function (rows) {
        done = {}; scores = {};
        (rows || []).forEach(function (r) { if (r.completed) done[r.lesson_id] = true; if (r.check_total) scores[r.lesson_id] = [r.check_right, r.check_total]; });
      });
    }).catch(function () { /* stay as is */ }).then(paint);
  }
  function save(id, extra) {
    done[id] = true; paint();
    return session().then(function (s) {
      if (!s) return false;
      var row = Object.assign({ user_id: s.uid, course_id: C.id, lesson_id: id, completed: true, updated_at: new Date().toISOString() }, extra || {});
      return rest('POST', 'course_progress?on_conflict=user_id,course_id,lesson_id', s, row, 'resolution=merge-duplicates,return=minimal').then(function () { return true; });
    }).catch(function () { return false; });
  }

  /* ---------- progress on the page ---------- */
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  function nDone() { return LS.filter(function (l) { return done[l.id]; }).length; }
  function nextOpen() { for (var i = 0; i < LS.length; i++) if (!done[LS[i].id]) return i; return -1; }
  function paint() {
    var n = nDone(), pct = Math.round(100 * n / LS.length);
    $$('.cr-l, .cr-ovl a').forEach(function (a) {
      var id = a.getAttribute('data-id');
      a.classList.toggle('is-done', !!done[id]);
      var ln = a.querySelector('.cr-ln'); if (ln && !ln.querySelector('svg')) ln.insertAdjacentHTML('beforeend', CHECK);
    });
    $$('.cr-prog-b > i[data-course]').forEach(function (i) { i.style.width = (signedIn ? pct : cur >= 0 ? Math.round(100 * (cur + 1) / LS.length) : 0) + '%'; });
    $$('[data-done-n]').forEach(function (el) { el.textContent = signedIn ? n + ' of ' + LS.length + ' lessons done' : LS.length + ' lessons'; });
    var banner = $('.cr-save'); if (banner) banner.hidden = signedIn;
    if (cur >= 0) {
      var nb = $('.cr-fnext');
      if (nb && done[LS[cur].id] && cur < LS.length - 1) { nb.classList.add('is-done'); nb.querySelector('small').textContent = 'Done · next lesson'; }
    } else overview(n);
  }
  function overview(n) {
    var go = $('[data-cta]'), note = $('[data-cta-note]'); if (!go) return;
    var nx = nextOpen();
    $$('.cr-ovl a').forEach(function (a, i) { a.classList.toggle('is-next', signedIn && n > 0 && i === nx); });
    if (!signedIn || n === 0) { go.href = url(0); go.querySelector('span').textContent = 'Start the course'; if (note) note.textContent = signedIn ? 'Your progress is saved as you go.' : 'Free. Log in to save your progress.'; return; }
    if (nx < 0) { go.href = url(LS.length - 1); go.querySelector('span').textContent = 'Retake the interview check'; if (note) note.textContent = 'Course complete. Nice work.'; return; }
    go.href = url(nx); go.querySelector('span').textContent = 'Continue: ' + LS[nx].title; if (note) note.textContent = n + ' of ' + LS.length + ' lessons done';
  }

  /* ---------- log in from the banner ---------- */
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-login]')) return;
    var b = $('.snav-auth .btn-nav'); if (b) b.click(); else location.href = '/?auth=signin';
  });
  window.addEventListener('droidly:signed-in', function () { setTimeout(load, 300); });

  /* ---------- quick check ---------- */
  function quickCheck() {
    var host = $('.cr-cq'); if (!host || !D.checks || !D.checks.length || !window.DroidlyChallenge) return;
    var items = D.checks, i = 0, right = 0, lid = LS[cur].id;
    function result() {
      host.innerHTML = '<div class="cr-cq-done"><span class="cr-score">' + right + '/' + items.length + '</span><div><b>' +
        (right === items.length ? 'All right. You have this lesson.' : right ? 'Good. Read the explanation for the one you missed.' : 'Worth another look before you move on.') +
        '</b><p>' + (signedIn ? 'Saved with your progress.' : 'Log in to keep your progress.') + '</p></div>' +
        '<button type="button" class="cr-btn ghost" data-retry>Try again</button></div>';
    }
    function step() {
      window.DroidlyChallenge.mount(host, items[i], {
        chip: '<span class="xc-d">' + (i + 1) + ' of ' + items.length + '</span>',
        nextLabel: i < items.length - 1 ? 'Next question' : 'See my result',
        onDone: function (res, sum) {
          right += sum.right ? 1 : 0;
          if (i < items.length - 1) { i++; step(); return; }
          result(); save(lid, { check_right: right, check_total: items.length });
          track('course_check', { lesson: lid, right: right, total: items.length });
          host.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
    }
    host.addEventListener('click', function (e) { if (e.target.closest('[data-retry]')) { i = 0; right = 0; step(); } });
    var prev = scores[lid];
    if (prev) { right = prev[0]; result(); } else step();
  }

  /* ---------- final interview check ---------- */
  function finalCheck() {
    var host = $('[data-final]'); if (!host || !window.DroidlyChallenge) return;
    var lid = LS[cur].id, topics = D.finalTopics || { coroutines: 3, flows: 3 };
    function start() {
      host.innerHTML = '<p class="cr-sum">Loading the questions…</p>';
      window.DroidlyChallenge.load().then(function (all) {
        var seed = Math.floor(Date.now() / 1000), items = [];
        function rot(a, n) { var s = seed % Math.max(a.length, 1); return a.slice(s).concat(a.slice(0, s)).slice(0, n); }
        Object.keys(topics).forEach(function (t) { items = items.concat(rot(all.filter(function (x) { return x.topic === t && x.kind !== 'scenario'; }), topics[t])); });
        var sc = all.filter(function (x) { return x.kind === 'scenario' && topics[x.topic]; });
        if (sc.length) items.push(sc[seed % sc.length]);
        run(items);
      }).catch(function () { host.innerHTML = '<p class="cr-sum">Could not load the questions. Check your connection and reload the page.</p>'; });
    }
    function run(items) {
      var i = 0, pts = 0, max = 0, right = 0, total = 0;
      function frame() {
        host.innerHTML = '<div class="cr-fq-top"><span>Question ' + (i + 1) + ' of ' + items.length + '</span><span class="cr-prog-b"><i style="width:' + Math.round(100 * i / items.length) + '%"></i></span></div><div class="cr-cq" id="crFq"></div>';
        window.DroidlyChallenge.mount($('#crFq'), items[i], {
          nextLabel: i < items.length - 1 ? 'Next question' : 'See my score',
          onStep: function () { $('#crFq').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
          onDone: function (res, sum) {
            pts += sum.points; max += sum.max; right += sum.right; total += res.length;
            if (i < items.length - 1) { i++; frame(); host.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
            finish();
          }
        });
      }
      function finish() {
        var pct = max ? Math.round(100 * pts / max) : 0;
        var verdict = pct >= 80 ? 'Interview ready on ' + (D.topicName || C.name) + '. Keep it fresh with Daily practice.' : pct >= 55 ? 'A solid base. Go back to the lessons behind the ones you missed, then retake it.' : 'Worth another pass. Replay the animations in the lessons you found hardest, then retake it.';
        host.innerHTML = '<div class="cr-result"><div class="cr-kick">Interview check</div><div class="cr-big">' + pct + '%</div><p>' + esc(verdict) + '</p>' +
          '<p class="cr-hero-note" style="color:var(--muted)">' + (signedIn ? 'Saved with your course progress.' : 'Log in to save your score.') + '</p>' +
          '<div class="cr-acts"><button type="button" class="cr-btn" data-again>Retake with new questions</button><a class="cr-btn ghost" href="' + esc((D.practice || {}).href || '/questions') + '">' + esc((D.practice || {}).label || 'Practise more questions') + '</a><a class="cr-btn ghost" href="/courses/' + C.slug + '/">Back to the course</a></div></div>';
        save(lid, { check_right: pts, check_total: max });
        track('course_final', { pct: pct });
        host.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      frame();
    }
    host.addEventListener('click', function (e) { if (e.target.closest('[data-start], [data-again]')) { track('course_final_start'); start(); } });
  }

  /* ---------- finish a lesson ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.cr-fnext'); if (!b || cur < 0) return;
    e.preventDefault();
    var href = b.getAttribute('href');
    track('course_lesson_done', { lesson: LS[cur].id });
    var go = function () { location.href = href; };
    if (done[LS[cur].id]) return go();
    save(LS[cur].id).then(go, go);
    setTimeout(go, 1200);   // never hold the reader on a slow network
  });

  if (cur === 0) track('course_start');
  if (window.DroidlyAnim) window.DroidlyAnim.mountAll();
  load().then(function () { if (cur >= 0) { quickCheck(); finalCheck(); } });
})();
