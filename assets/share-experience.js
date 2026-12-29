/* Share an interview experience (/share-interview-experience). Signed in: the form and what you sent. Admins also get the
   review list. An experience shows on its company page only after an admin approves it. */
(function () {
  'use strict';
  var root = document.getElementById('xp'), C; if (!root) return;
  function el(c, h) { var e = document.createElement('div'); e.className = c; e.innerHTML = h; return e; }
  function wanted() {                                             // ?company=phonepe, or ?do=company-phonepe after Google sign-in
    var p = new URLSearchParams(location.search), d = /^company-([a-z0-9-]+)$/.exec(p.get('do') || ''); return p.get('company') || (d && d[1]) || '';
  }
  function start() {
    C = window.DroidlyCommunity;
    if (C.signedIn()) return form();
    root.innerHTML = '<div class="xp-card"><h2>Log in to share</h2><p>Your name stays hidden unless you choose to show it. We read every experience before it goes live.</p><div class="cm-acts"><button type="button" class="cm-b pri">Log in or sign up</button></div></div>';
    root.querySelector('button').addEventListener('click', function () {
      if (/^[a-z0-9-]+$/.test(wanted())) history.replaceState(null, '', location.pathname + '?do=company-' + wanted());
      C.signIn('share_experience');
    });
    window.addEventListener('droidly:signed-in', form, { once: true });
  }
  function form() {
    root.innerHTML = '<form class="xp-card" novalidate><h2>Your interview</h2>' +
      '<div class="xp-two"><div><label for="xpCo">Company</label>' + C.companyField('xpCo') + '</div><div><label for="xpRole">Role</label><input class="cm-in" id="xpRole" name="role" maxlength="80" required placeholder="For example SDE 2, Android"></div></div>' +
      '<label for="xpMo">When was it?</label>' + C.monthField('xpMo') +
      '<fieldset><legend>How did it go?</legend><div class="xp-outs">' + [['offer', 'Got an offer'], ['rejected', 'Not selected'], ['waiting', 'Waiting to hear'], ['withdrew', 'I withdrew'], ['private', 'Rather not say']].map(function (o) {
        return '<label><input type="radio" name="outcome" value="' + o[0] + '" required>' + o[1] + '</label>'; }).join('') + '</div></fieldset>' +
      '<label for="xpR">What happened in each round?</label><small>For example: Round 1, machine coding, 90 minutes. Build a list screen with paging.</small><textarea class="cm-in" id="xpR" name="rounds" rows="7" maxlength="6000" required></textarea>' +
      '<label for="xpQ">Which questions were you asked? (optional)</label><small>One question per line.</small><textarea class="cm-in" id="xpQ" name="questions" rows="5" maxlength="4000"></textarea>' +
      '<label for="xpT">Any tips for the next person? (optional)</label><textarea class="cm-in" id="xpT" name="tips" rows="3" maxlength="2000"></textarea>' +
      '<label class="xp-check"><input type="checkbox" name="show"><span>Show my name with this experience</span></label>' +
      '<p class="cm-msg" role="status"></p><div class="cm-acts"><button class="cm-b pri">Submit experience</button></div>' +
      '<p class="cm-fine">Leave out interviewers\' names and anything you agreed to keep private.</p></form><div class="xp-mine"></div><div class="xp-admin"></div>';
    var f = root.querySelector('form'), msg = root.querySelector('.cm-msg'), b = root.querySelector('.pri');
    C.fillCompanies(root);
    var w = wanted(); if (w) fetch('/assets/company-questions.json').then(function (r) { return r.json(); }).then(function (d) { d.companies.forEach(function (c) { if (c.id === w && !f.company.value) f.company.value = c.name; }); }).catch(function () {});
    f.addEventListener('submit', function (e) {
      e.preventDefault(); msg.className = 'cm-msg bad'; msg.textContent = '';
      var need = [[!f.company.value.trim(), 'Enter the company name.', f.company], [!f.role.value.trim(), 'Enter the role.', f.role], [!C.readMonth(f), 'Choose the month and year.', f.m],
        [!f.outcome.value, 'Choose how it went.', f.outcome[0]], [f.rounds.value.trim().length < 40, 'Tell us a little more about the rounds (40 characters or more).', f.rounds]];
      for (var i = 0; i < need.length; i++) if (need[i][0]) { msg.textContent = need[i][1]; need[i][2].focus(); return; }
      b.disabled = true;
      C.call('submit_experience', { p_company: f.company.value, p_role: f.role.value, p_month: C.readMonth(f), p_outcome: f.outcome.value, p_rounds: f.rounds.value, p_questions: f.questions.value, p_tips: f.tips.value, p_show_name: f.show.checked })
        .then(function () {
          C.track('experience_submitted');
          var done = el('xp-card', '<h2>Thank you</h2><p>We\'ll read it first, then it goes live on the company\'s page. You can follow its status below.</p><div class="cm-acts"><button type="button" class="cm-b">Share another interview</button></div>');
          done.setAttribute('role', 'status'); f.replaceWith(done); done.querySelector('button').addEventListener('click', form); done.scrollIntoView({ behavior: 'smooth', block: 'center' }); mine(); admin();
        }).catch(function (x) { b.disabled = false; msg.textContent = C.errText(x); });
    });
    mine(); admin();
  }
  var STATUS = { pending: 'Being reviewed', approved: 'Live', rejected: 'Not published' };
  function mine() {
    C.call('my_experiences').then(function (l) {
      var box = root.querySelector('.xp-mine'); if (!box) return;
      box.innerHTML = l.length ? '<section class="xp-sec"><h2 class="xp-h">What you shared</h2><ul class="xp-list">' + l.map(function (x) {
        return '<li><span>' + C.esc(x.company) + ' · ' + C.esc(x.role) + '<small>' + C.month(x.month) + ' · ' + STATUS[x.status] + '</small></span><button type="button" data-id="' + C.esc(x.id) + '">Delete</button></li>'; }).join('') + '</ul></section>' : '';
      box.onclick = function (e) {
        var b = e.target.closest('[data-id]'); if (!b) return;
        if (b.textContent === 'Delete') { b.textContent = 'Delete for good?'; setTimeout(function () { b.textContent = 'Delete'; }, 4000); return; }
        b.disabled = true; C.call('delete_experience', { p_id: b.dataset.id }).then(mine).catch(function () { b.disabled = false; });
      };
    }).catch(function () { /* the form still works */ });
  }
  function admin() {
    C.call('interview_review_queue').then(function (q) {
      var box = root.querySelector('.xp-admin'); if (!box) return;
      box.innerHTML = '<section class="xp-sec"><h2 class="xp-h">To review (only admins see this)</h2>' +
        (!q.experiences.length && !q.companies.length ? '<p class="cm-fine">Nothing is waiting.</p>' : '') +
        q.companies.map(function (c) { return '<div class="cm-xp" data-co="' + C.esc(c.slug) + '"><h3>New company, ' + c.n + (c.n === 1 ? ' tag' : ' tags') + '</h3><label for="n-' + C.esc(c.slug) + '">Name to show</label><input class="cm-in" id="n-' + C.esc(c.slug) + '" maxlength="60" value="' + C.esc(c.name) + '"><div class="cm-acts"><button type="button" class="cm-b pri" data-ok="1">Accept</button><button type="button" class="cm-b" data-ok="">Remove its tags</button></div></div>'; }).join('') +
        q.experiences.map(function (x) { return '<div data-xp="' + C.esc(x.id) + '">' + C.experience(x, true) + '<p class="cm-fine">' + (x.known ? '' : 'This company has no page yet, so it will show on the all-companies page. ') + (x.show_name ? 'Their name will show.' : 'Shown without a name.') + '</p><div class="cm-acts"><button type="button" class="cm-b pri" data-ok="1">Publish</button><button type="button" class="cm-b" data-ok="">Don\'t publish</button></div></div>'; }).join('') + '<p class="cm-msg bad" role="status"></p></section>';
      box.onclick = function (e) {
        var b = e.target.closest('[data-ok]'); if (!b) return; var co = b.closest('[data-co]'), xp = b.closest('[data-xp]'), ok = b.dataset.ok === '1'; b.disabled = true;
        (co ? C.call('review_company', { p_slug: co.dataset.co, p_name: co.querySelector('input').value, p_ok: ok }) : C.call('review_experience', { p_id: xp.dataset.xp, p_ok: ok }))
          .then(function () { admin(); mine(); }).catch(function (x) { b.disabled = false; box.querySelector('.cm-msg').textContent = C.errText(x); });
      };
    }).catch(function () { /* not an admin */ });
  }
  if (window.DroidlyCommunity) start(); else window.addEventListener('droidly:community', start, { once: true });
})();
