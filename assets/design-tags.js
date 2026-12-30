/*! Droidly: which companies asked for the design on this page (sysdesign_*.html). Data: "designs" in assets/company-questions.json,
    built by tools/build_companies.py. The same rules as the questions (assets/company-tags.js): signed out, the logos are blurred
    without their names, with a small Sign in button. "same" is this design, the rest are questions close to it. */
(function () {
  'use strict';
  var id = (location.pathname.match(/sysdesign_(\w+)/) || [])[1], head = document.querySelector('.ar-badges'), refs = document.getElementById('references');
  if (!id || !head || !refs) return;
  var OUT = '<svg class="ct-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  var LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var BY = {}, rows, line, box, was;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function signedIn() { try { var j = JSON.parse(localStorage.getItem('sb-dquheflcmcppldrnckzf-auth-token') || 'null'); return !!(j && j.user); } catch (e) { return false; } }
  function button(where, cls, label) {
    var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = LOCK + 'Sign in'; b.setAttribute('aria-label', label);
    b.addEventListener('click', function () { try { if (typeof gtag === 'function') gtag('event', 'asked_at_sign_in', { on: where }); } catch (e) { /* ignore */ } if (window.openAuthModal) window.openAuthModal('signin'); });
    return b;
  }
  function plural(n) { return n === 1 ? 'company' : n + ' companies'; }
  function logo(c, open) { return c.logo ? '<img class="co-l" src="' + esc(c.logo) + '" alt="' + (open ? esc(c.name) + '" title="' + esc(c.name) : '') + '" decoding="async">' : open ? '<span class="co-n">' + esc(c.name) + '</span>' : '<i></i>'; }
  function cards(l) {
    return '<ul class="ct-list">' + l.map(function (x) {
      var c = BY[x.c], img = c.logo ? '<img class="co-i" src="' + esc(c.logo) + '" alt="" width="18" height="18" loading="lazy" decoding="async">' : '';
      return '<li><div class="ct-l1">' + img + (c.url ? '<a href="' + esc(c.url) + '">' + esc(c.name) + '</a>' : '<b>' + esc(c.name) + '</b>') + '<span>' + esc(x.role) + '</span></div><div class="ct-l2">' + esc(x.a) + '</div>' +
        '<div class="ct-l3">' + (x.d ? esc(x.d) + ' · ' : '') + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener nofollow">' + esc(x.site) + OUT + '</a>' : esc(x.site)) + '</div></li>';
    }).join('') + '</ul>';
  }
  function paint() {
    was = signedIn();
    var same = rows.filter(function (x) { return x.same; }), close = rows.filter(function (x) { return !x.same; }), seen = {};
    var cos = same.filter(function (x) { return !seen[x.c] && (seen[x.c] = 1); }).map(function (x) { return BY[x.c]; }), all = {}; rows.forEach(function (x) { all[x.c] = 1; });
    line.hidden = !cos.length;
    line.innerHTML = 'Asked at ' + (was ? cos.map(function (c) { return logo(c, true); }).join(' ') : '<span class="ct-blur" aria-hidden="true">' + cos.map(function (c) { return logo(c); }).join('') + '</span>');
    if (!was) line.appendChild(button('design', 'ct-in', 'Sign in to see the ' + plural(cos.length) + ' that asked this'));
    box.innerHTML = '<h2 class="sec-h1">Asked in interviews</h2>';
    if (was) {
      if (same.length) box.insertAdjacentHTML('beforeend', '<section class="ct-box"><h3 class="ct-h">Where candidates were asked this</h3>' + cards(same) + '</section>');
      if (close.length) box.insertAdjacentHTML('beforeend', '<section class="ct-box"><h3 class="ct-h">Similar questions</h3>' + cards(close) + '</section>');
      return;
    }
    var n = Object.keys(all).length;
    box.insertAdjacentHTML('beforeend', '<section class="ct-box ct-locked"><div class="ct-lockw"><div class="ct-list" aria-hidden="true">' + new Array(Math.min(rows.length, 3) + 1).join('<div class="ct-ph"><i></i><i></i><i></i></div>') +
      '</div><div class="ct-over"><p>See which ' + plural(n) + ' asked this or something close, for what role and when.</p></div></div></section>');
    box.querySelector('.ct-over').appendChild(button('design_list', 'ct-in ct-in-b', 'Sign in to see where candidates were asked this'));
  }
  fetch('/assets/company-questions.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    rows = (d.designs || {})[id]; if (!rows || !rows.length) return;
    d.companies.forEach(function (c) { BY[c.id] = c; });
    line = document.createElement('div'); line.className = 'da-line'; head.appendChild(line);
    box = document.createElement('div'); box.className = 'da'; box.id = 'asked'; refs.parentNode.insertBefore(box, refs);
    paint();
    window.addEventListener('storage', function () { if (signedIn() !== was) paint(); });       // signed in or out in another tab
    if (window.DroidlyDb && window.DroidlyDb.auth) window.DroidlyDb.auth.onAuthStateChange(function () { setTimeout(function () { if (signedIn() !== was) paint(); }, 50); });
  }).catch(function () { /* the walkthrough works without it */ });
})();
