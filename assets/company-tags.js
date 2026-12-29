/*!
 * Droidly company tags on the Questions page and every topic page (loaded by questions-ui.js).
 * Data: assets/company-questions.json, built by tools/build_companies.py from the review sheet.
 *  - "Asked at" and the company logos under a question; the names, wording, role, date and source are inside the answer
 *  - signed out: the logos are blurred with a small Sign in button, and the answer shows placeholder cards. Company pages
 *    and the menu stay open to everyone: they bring people in from Google
 *  - tags from Droidly members (assets/community.js) join the same line and list
 *  - a Company menu next to the filters: every company's own page (/razorpay-android-interview-questions)
 */
(function () {
  'use strict';
  var UI = window.QuestionsUI; if (!UI) return;
  var D = null, U = {}, BY = {}, btn, pop, was;
  var CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var OUT = '<svg class="ct-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) { /* ignore */ } }

  function mark(c) { return c && c.logo ? '<img class="co-i" src="' + esc(c.logo) + '" alt="" width="18" height="18" loading="lazy" decoding="async">' : ''; }
  function tile(c) { return c.logo ? '<span class="co-t has"><img src="' + esc(c.logo) + '" alt="" loading="lazy" decoding="async"></span>' : '<span class="co-t" aria-hidden="true">' + esc(c.name.charAt(0)) + '</span>'; }

  var LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  function signedIn() { try { var j = JSON.parse(localStorage.getItem('sb-dquheflcmcppldrnckzf-auth-token') || 'null'); return !!(j && j.user); } catch (e) { return false; } }
  function signInButton(where, cls, label) {
    var b = el('button', cls, LOCK + 'Sign in'); b.type = 'button'; b.setAttribute('aria-label', label);
    b.addEventListener('keydown', function (e) { e.stopPropagation(); });          // the row under it opens on Enter and Space
    b.addEventListener('click', function (e) {
      e.stopPropagation(); track('asked_at_sign_in', { on: where });
      if (window.DroidlyCommunity) window.DroidlyCommunity.signIn('asked_at'); else if (window.openAuthModal) window.openAuthModal('signin');
    });
    return b;
  }

  /* ---------- tags on a question ---------- */
  function companiesFor(id) {                                    // each company once, newest report first
    var seen = {}; return (D.q[id] || []).map(function (x) { return BY[x.c]; }).concat((U[id] || []).map(function (x) { return BY[x.slug] || { name: x.company }; }))
      .filter(function (c) { return !seen[c.name] && (seen[c.name] = 1); });
  }
  function tagText(id) {
    var l = companiesFor(id);
    return 'Asked at ' + l.slice(0, 3).map(function (c) { return c.logo ? '<img class="co-l" src="' + esc(c.logo) + '" alt="' + esc(c.name) + '" title="' + esc(c.name) + '" loading="lazy" decoding="async">' : '<span class="co-n">' + esc(c.name) + '</span>'; }).join(' ') + (l.length > 3 ? ' <span>+' + (l.length - 3) + '</span>' : '');
  }
  function details(id) {
    var box = el('section', 'ct-box'); box.setAttribute('data-tts-skip', '');
    box.innerHTML = '<h4 class="ct-h">Where candidates were asked this</h4><ul class="ct-list">' + (D.q[id] || []).map(function (x) {
      var c = BY[x.c], s = D.sources[x.s];
      return '<li><div class="ct-l1">' + mark(c) + (c.url ? '<a href="' + esc(c.url) + '">' + esc(c.name) + '</a>' : '<b>' + esc(c.name) + '</b>') + '<span>' + esc(s.role) + '</span></div>' +
        '<div class="ct-l2">' + (x.k === 'topic' ? 'Topic: ' : '') + esc(x.a) + '</div>' +
        '<div class="ct-l3">' + (x.d ? esc(x.d) + ' · ' : '') + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener nofollow">' + esc(s.site) + OUT + '</a>' : esc(s.site)) + '</div></li>';
    }).join('') + (U[id] || []).map(function (x) {
      var c = BY[x.slug];
      return '<li><div class="ct-l1">' + mark(c) + (c && c.url ? '<a href="' + esc(c.url) + '">' + esc(x.company) + '</a>' : '<b>' + esc(x.company) + '</b>') + '</div>' +
        '<div class="ct-l3">' + x.n + (x.n === 1 ? ' Droidly member was' : ' Droidly members were') + ' asked this' + (x.month ? ' · ' + window.DroidlyCommunity.month(x.month) : '') + '</div></li>';
    }).join('') + '</ul>';
    return box;
  }
  // signed out: blurred logos without their names, so nothing is in the page that the reader can't see
  function lockedTag(t, id) {
    var l = companiesFor(id), n = l.length;
    t.innerHTML = 'Asked at <span class="ct-blur" aria-hidden="true">' + l.slice(0, 3).map(function (c) { return c.logo ? '<img class="co-l" src="' + esc(c.logo) + '" alt="" loading="lazy" decoding="async">' : '<i></i>'; }).join('') + '</span>' + (n > 3 ? '<span>+' + (n - 3) + '</span>' : '');
    t.appendChild(signInButton('question', 'ct-in', 'Sign in to see the ' + (n === 1 ? 'company' : n + ' companies') + ' that asked this'));
  }
  function lockedDetails(id) {
    var n = companiesFor(id).length, box = el('section', 'ct-box ct-locked'); box.setAttribute('data-tts-skip', '');
    box.innerHTML = '<h4 class="ct-h">Where candidates were asked this</h4><div class="ct-lockw"><div class="ct-list" aria-hidden="true">' + new Array(Math.min(n, 3) + 1).join('<div class="ct-ph"><i></i><i></i><i></i></div>') +
      '</div><div class="ct-over"><p>See which ' + (n === 1 ? 'company' : n + ' companies') + ' asked this, for what role and when.</p></div></div>';
    $('.ct-over', box).appendChild(signInButton('answer', 'ct-in ct-in-b', 'Sign in to see where candidates were asked this'));
    return box;
  }
  function tagCards() {
    was = signedIn();
    UI.cards().forEach(function (card) {
      var id = UI.id(card), foot = $('.qa-foot', card), has = !!(D.q[id] || U[id]);
      $$('.ct-tag,.ct-box', card).forEach(function (e) { e.remove(); });
      card.classList.toggle('has-ct', has); if (!has) return;
      var t = el('div', 'ct-tag'); if (was) t.innerHTML = tagText(id); else lockedTag(t, id); $('.q-card-header', card).appendChild(t);
      var box = was ? details(id) : lockedDetails(id);
      if (foot) foot.parentNode.insertBefore(box, foot); else $('.q-answer-inner', card).appendChild(box);
    });
  }

  // members' tags: { question: [{ slug, company, n, month }] }, most people first
  function members() {
    window.DroidlyCommunity.counts().then(function (l) {
      U = {}; l.sort(function (a, b) { return b.n - a.n; }).forEach(function (x) { (U[x.q] = U[x.q] || []).push(x); });
      tagCards();
    }).catch(function () { /* the tags from the sheet still show */ });
  }
  function community() {
    UI.cards().forEach(function (card) {
      var foot = $('.qa-foot', card), done = foot && $('.qa-done', foot); if (!done || $('.cm-tag', foot)) return;
      done.insertAdjacentElement('afterend', window.DroidlyCommunity.button(UI.id(card), $('.q-text', card).textContent));
    });
    members(); window.addEventListener('droidly:question-tagged', members);
  }

  /* ---------- the Company menu ---------- */
  function menu() {
    var chips = $('.qf-chips'), qf = $('.qf'); if (!chips || btn) return;
    btn = el('button', 'qf-chip ct-btn', '<span class="qf-l">Company</span>' + CHEV); btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'ctPop');
    chips.insertBefore(btn, chips.children[1] || null);
    pop = el('div', 'ct-pop', '<a class="ct-all" href="' + D.hub + '"><span class="co-t" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg></span><span>All companies</span></a>' + D.companies.filter(function (c) { return c.url; }).map(function (c) {
      return '<a href="' + esc(c.url) + '">' + tile(c) + '<span>' + esc(c.name) + '</span><i>' + c.total + '</i></a>';
    }).join(''));
    pop.id = 'ctPop'; pop.hidden = true; qf.classList.add('has-ct'); qf.appendChild(pop);
    btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(pop.hidden, !e.detail); });   // detail 0: opened with the keyboard
    btn.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); toggle(true, true); } });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target)) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { toggle(false); btn.focus(); } });
    pop.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a) track('company_open', { page: a.getAttribute('href') }); });
    pop.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault(); var l = $$('a', pop), i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
      (l[i] || l[e.key === 'ArrowDown' ? 0 : l.length - 1]).focus();
    });
  }
  function toggle(on, keys) {
    pop.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (!on) return;
    var qf = pop.parentNode.getBoundingClientRect(), b = btn.getBoundingClientRect();
    pop.style.top = (b.bottom - qf.top + 8) + 'px';
    pop.style.left = Math.max(0, Math.min(b.left - qf.left, qf.width - pop.offsetWidth)) + 'px';
    if (keys) $('a', pop).focus({ preventScroll: true });
    track('company_menu_open');
  }

  fetch('/assets/company-questions.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d; D.companies.forEach(function (c) { BY[c.id] = c; });
    menu(); tagCards();
    // signed in or out on this page (dialog, One Tap, or back from Google): show or blur the companies again
    var check = function () { if (signedIn() !== was) tagCards(); };
    window.addEventListener('droidly:signed-in', function () { setTimeout(check, 50); });
    if (window.DroidlyDb && window.DroidlyDb.auth) window.DroidlyDb.auth.onAuthStateChange(function () { setTimeout(check, 50); });
    if (window.DroidlyCommunity) community(); else window.addEventListener('droidly:community', community, { once: true });
  }).catch(function () { track('company_data_failed'); /* the questions still work without company tags */ });
})();
