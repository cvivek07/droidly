/* Admin only: a star on every question of the Questions page to mark it "most asked". The marks live in Supabase
   (question_meta) and put those questions first in every topic of everyone's roadmap, and in the Top question pages
   (readiness.js questionScore, tools/build_baskets.py). Nobody else sees the star: the page asks am_i_admin() and
   adds nothing for anyone who is not an admin. */
(function () {
  var URL = 'https://dquheflcmcppldrnckzf.supabase.co', KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';
  var marks = {}, token = null, started = false, banner = null;
  function rest(method, path, body, prefer) {
    var h = { apikey: KEY, Authorization: 'Bearer ' + (token || KEY), 'Content-Type': 'application/json' };
    if (prefer) h.Prefer = prefer;
    return fetch(URL + '/rest/v1/' + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error(r.status + ' ' + t); }); return r.status === 204 ? null : r.json().catch(function () { return null; }); });
  }
  function idFor(card, topic) { var n = card.querySelector('.q-number'), m = n && /Q(\d+)/.exec(n.textContent); return m ? topic + ':' + m[1] : null; }
  var STAR = '<svg class="ic" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/></svg>';
  function setBtn(b, on) {
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? 'Most asked (admin). Click to unmark.' : 'Mark as most asked (admin)';
    b.setAttribute('aria-label', b.title);
  }
  function count() {
    var by = {}; Object.keys(marks).forEach(function (id) { if (marks[id]) { var t = id.split(':')[0]; by[t] = (by[t] || 0) + 1; } });
    return by;
  }
  // the page's filter and counts follow the stars at once (questions-ui.js listens to Readiness)
  function share() { var R = window.Readiness; if (R && R.setMostAsked) R.setMostAsked(Object.keys(marks).filter(function (k) { return marks[k]; })); }
  function paintBanner() {
    if (!banner) return;
    var by = count(), total = 0; Object.keys(by).forEach(function (t) { total += by[t]; });
    banner.querySelector('b').textContent = total + ' marked most asked';
  }
  function paint() {
    document.querySelectorAll('.topic-section').forEach(function (sec) {
      var topic = (sec.id || '').replace('topic-', ''); if (!topic || topic === 'sysdesign') return;
      sec.querySelectorAll('.q-card').forEach(function (card) {
        var id = idFor(card, topic), right = card.querySelector('.q-right'); if (!id || !right || card.querySelector('.adm-star')) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'adm-star'; b.innerHTML = STAR; setBtn(b, !!marks[id]);
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var on = !marks[id]; marks[id] = on; setBtn(b, on); paintBanner(); share();
          rest('POST', 'question_meta?on_conflict=question_id', { question_id: id, most_asked: on, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal')
            .catch(function (err) { marks[id] = !on; setBtn(b, !on); paintBanner(); share(); console.warn('[admin] could not save', err.message); alert('Could not save the most-asked mark. Please try again.'); });
        });
        right.insertBefore(b, right.firstChild);
      });
    });
    var content = document.querySelector('.content');
    if (content && !banner) {
      banner = document.createElement('div'); banner.className = 'adm-banner';
      banner.innerHTML = STAR + '<span><span class="adm-tag">Admin</span> <b></b>. Star a question to put it first in every roadmap and in the Top question pages.</span>';
      content.insertBefore(banner, content.firstChild);
    }
    paintBanner();
  }
  function start(session) {
    if (started || !session) return; token = session.access_token;
    rest('POST', 'rpc/am_i_admin', {}).then(function (ok) {
      if (ok !== true) return;
      started = true;
      return rest('GET', 'question_meta?select=question_id,most_asked&limit=5000').then(function (rows) {
        (rows || []).forEach(function (r) { marks[r.question_id] = !!r.most_asked; });
        paint();
      });
    }).catch(function () { /* not signed in, not an admin or the table is not there yet */ });
  }
  function stored() {
    // the session the site's Supabase client keeps (same read as readiness.js), so no extra auth client
    try { var s = JSON.parse(localStorage.getItem('sb-dquheflcmcppldrnckzf-auth-token') || 'null');
      return s && s.access_token && (!s.expires_at || s.expires_at * 1000 > Date.now() + 15000) ? s : null; } catch (e) { return null; }
  }
  var tries = 0;
  function boot() {
    var s = stored(); if (s) return start(s);
    var db = window.DroidlyDb;
    if (db && db.auth) { db.auth.onAuthStateChange(function (ev, x) { if (x) start(x); }); return; }
    if (++tries < 20) setTimeout(boot, 500);   // signed out or the client is still loading
  }
  if (document.readyState === 'complete') boot(); else window.addEventListener('load', boot);
})();
