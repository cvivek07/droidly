/*!
 * Droidly interview reports from users (supabase/migrations/20261229080000_interview_reports.sql).
 *  - "I was asked this": tag a question with the company that asked it (question pages and company pages)
 *  - window.DroidlyCommunity: the calls and small helpers the share page and company pages use
 * Reading is open to everyone. Tagging and sharing need sign-in. Nothing is kept in the browser.
 */
(function () {
  'use strict';
  if (window.DroidlyCommunity) return;
  var URL_ = 'https://dquheflcmcppldrnckzf.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';
  var MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  var TAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>';

  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) { /* ignore */ } }
  function month(d) { var m = /^(\d{4})-(\d\d)/.exec(d || ''); return m ? MONTHS[+m[2] - 1] + ' ' + m[1] : ''; }
  // Loads a script once. ready() says whether it has run: a tag on the page may still be loading.
  var loading = {};
  function script(src, ready) {
    if (ready()) return Promise.resolve();
    return loading[src] || (loading[src] = new Promise(function (ok, bad) {
      var s = document.querySelector('script[src^="' + src.split('?')[0] + '"]'), add = !s; if (add) { s = el('script'); s.src = src; }
      s.addEventListener('load', ok); s.addEventListener('error', function (e) { delete loading[src]; s.remove(); bad(e); }); if (add) document.head.appendChild(s);
    }));
  }
  function signedIn() { try { var j = JSON.parse(localStorage.getItem('sb-dquheflcmcppldrnckzf-auth-token') || 'null'); return !!(j && j.user); } catch (e) { return false; } }
  function client() {
    return script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', function () { return window.supabase && window.supabase.createClient; }).then(function () { return window.__adb ? window.__adb() : (window.DroidlyDb = window.DroidlyDb || window.supabase.createClient(URL_, KEY)); });
  }
  // open(): anyone, no library needed. call(): as the signed-in person.
  function open(fn, args) {
    return fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function call(fn, args) { return client().then(function (db) { return db.rpc(fn, args || {}); }).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function errText(e) {
    var m = (e && e.message) || '';
    return /sign in|JWT/i.test(m) ? 'Please log in again, then retry.' : /^(enter|choose|check|tell|too many|that text)/.test(m) ? m.charAt(0).toUpperCase() + m.slice(1) + '.' : 'That didn\'t save. Check your connection and try again.';
  }
  function signIn(source) {
    window.DroidlySignupSource = source;
    return client().then(function () { return script('/assets/auth-dialog.js?v=895f2f61', function () { return window.openAuthModal; }); }).then(function () { window.openAuthModal('signin'); })
      .catch(function () { location.href = '/?auth=signin'; });
  }

  var names = null;                                              // [{ id, name, url }] for the company box
  function companies() { return names || (names = fetch('/assets/company-questions.json').then(function (r) { return r.json(); }).then(function (d) { d.companies.forEach(function (c) { logos[c.id] = c.logo; }); return d.companies; }).catch(function () { names = null; return []; })); }
  function companyField(id, value) {
    return '<input class="cm-in" id="' + id + '" name="company" list="' + id + 'l" maxlength="60" autocomplete="off" required placeholder="For example Swiggy" value="' + esc(value || '') + '"><datalist id="' + id + 'l"></datalist>';
  }
  var logos = {};                                                // { slug: file }, once companies() has loaded
  function mark(slug) { return logos[slug] ? '<img class="co-i" src="' + esc(logos[slug]) + '" alt="" width="18" height="18">' : ''; }
  function fillCompanies(root) {
    companies().then(function (l) { root.querySelectorAll('datalist').forEach(function (d) { d.innerHTML = l.map(function (c) { return '<option value="' + esc(c.name) + '">'; }).join(''); }); });
  }
  function monthField(id, optional) {
    var y = new Date().getFullYear(), ys = ''; for (var i = 0; i < 12; i++) ys += '<option>' + (y - i) + '</option>';
    return '<div class="cm-row"><select class="cm-in" id="' + id + '" name="m" aria-label="Month"' + (optional ? '' : ' required') + '><option value="">' + 'Month' + '</option>' +
      MONTHS.map(function (m, k) { return '<option value="' + ('0' + (k + 1)).slice(-2) + '">' + m + '</option>'; }).join('') + '</select>' +
      '<select class="cm-in" name="y" aria-label="Year"' + (optional ? '' : ' required') + '><option value="">Year</option>' + ys + '</select></div>';
  }
  function readMonth(f) { return f.m.value && f.y.value ? f.y.value + '-' + f.m.value + '-01' : null; }

  /* ---------- "I was asked this" ---------- */
  var mine = null, buttons = [];
  function loadMine() { return mine ? Promise.resolve(mine) : signedIn() ? call('my_question_tags').then(function (l) { mine = l || []; return mine; }) : Promise.resolve([]); }
  function tagsFor(q) { return (mine || []).filter(function (t) { return t.q === q; }); }
  function paint(b) {
    var l = tagsFor(b.dataset.q);
    b.classList.toggle('on', !!l.length);
    b.innerHTML = ((l.length && mark(l[0].slug)) || TAG) + '<span>' + (l.length ? 'Asked at ' + esc(l[0].company) + (l.length > 1 ? ' +' + (l.length - 1) : '') : 'I was asked this') + '</span>';
  }
  function paintAll() { buttons.forEach(paint); }
  function button(q, title, company) {
    var b = el('button', 'cm-tag'); b.type = 'button'; b.dataset.q = q; buttons.push(b); paint(b);
    b.addEventListener('click', function (e) {
      e.stopPropagation(); track('asked_open', { q: q });
      if (signedIn()) return dialog(q, title, company);
      window.addEventListener('droidly:signed-in', function () { mine = null; loadMine().then(paintAll).catch(function () {}); dialog(q, title, company); }, { once: true });
      signIn('question_asked');
    });
    return b;
  }
  var dlg = null;
  function dialog(q, title, company) {
    if (dlg) dlg.remove();
    dlg = el('dialog', 'cm-dlg'); dlg.setAttribute('aria-labelledby', 'cmT');
    dlg.innerHTML = '<form><div class="cm-dh"><h2 id="cmT">Where were you asked this?</h2><button type="button" class="cm-x" aria-label="Close">×</button></div>' +
      '<p class="cm-qt">' + esc(title) + '</p><ul class="cm-mine"></ul>' +
      '<label for="cmCo">Company</label>' + companyField('cmCo', company) + '<label for="cmMo">When (optional)</label>' + monthField('cmMo', true) +
      '<p class="cm-msg" role="status"></p><div class="cm-acts"><button type="button" class="cm-b" data-close>Cancel</button><button class="cm-b pri">Save</button></div>' +
      '<p class="cm-fine">Others see the company and month, never your name.</p></form>';
    document.body.appendChild(dlg);
    var f = dlg.querySelector('form'), msg = dlg.querySelector('.cm-msg'), save = dlg.querySelector('.pri');
    function list() {
      dlg.querySelector('.cm-mine').innerHTML = tagsFor(q).map(function (t) {
        return '<li><span>' + mark(t.slug) + esc(t.company) + (t.month ? ' · ' + month(t.month) : '') + '</span><button type="button" data-rm="' + esc(t.slug) + '">Remove</button></li>'; }).join('');
    }
    list(); loadMine().then(function () { list(); paintAll(); }).catch(function () {}); fillCompanies(dlg);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('.cm-x,[data-close]')) return dlg.close();
      var r = e.target.closest('[data-rm]'); if (!r) return;
      r.disabled = true;
      call('untag_question', { p_question: q, p_slug: r.dataset.rm }).then(function () {
        mine = mine.filter(function (t) { return !(t.q === q && t.slug === r.dataset.rm); }); list(); paintAll(); changed();
      }).catch(function (x) { r.disabled = false; msg.className = 'cm-msg bad'; msg.textContent = errText(x); });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); save.disabled = true; msg.className = 'cm-msg'; msg.textContent = '';
      var m = readMonth(f);
      Promise.all([call('tag_question', { p_question: q, p_company: f.company.value, p_month: m }), loadMine()]).then(function (r) {
        var t = r[0]; mine = [{ q: q, slug: t.slug, company: t.company, month: m }].concat((mine || []).filter(function (x) { return !(x.q === q && x.slug === t.slug); }));
        list(); paintAll(); changed(); track('asked_saved', { q: q, company: t.slug });
        f.company.value = ''; f.m.value = ''; f.y.value = ''; save.disabled = false; dlg.querySelector('[data-close]').textContent = 'Done';
        msg.className = 'cm-msg ok'; msg.textContent = t.public ? 'Saved. Thanks for helping the next person.' : 'Saved. ' + t.company + ' is new here, so we\'ll check the name before others see it.';
      }).catch(function (x) { save.disabled = false; msg.className = 'cm-msg bad'; msg.textContent = errText(x); });
    });
    dlg.showModal(); if (!company) f.company.focus();
  }
  function changed() { window.dispatchEvent(new Event('droidly:question-tagged')); }
  function counts() { return open('question_asked_counts'); }

  /* ---------- experiences ---------- */
  var OUTCOME = { offer: 'Got an offer', rejected: 'Not selected', waiting: 'Waiting to hear', withdrew: 'Withdrew', 'private': '' };
  function paras(t) { return String(t || '').split(/\n+/).filter(function (x) { return x.trim(); }).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }
  function experience(x, withCompany) {
    var qs = String(x.questions || '').split(/\n+/).map(function (s) { return s.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim(); }).filter(Boolean);
    return '<article class="cm-xp"><h3>' + (withCompany ? mark(x.slug) + esc(x.company) + ' · ' : '') + esc(x.role) + '</h3><p class="cm-meta">' + [month(x.month), OUTCOME[x.outcome], x.author ? 'by ' + esc(x.author) : ''].filter(Boolean).join(' · ') + '</p>' +
      paras(x.rounds) + (qs.length ? '<h4>Questions asked</h4><ul>' + qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' : '') + (x.tips ? '<h4>Tips</h4>' + paras(x.tips) : '') + '</article>';
  }

  window.DroidlyCommunity = { open: open, call: call, signedIn: signedIn, signIn: signIn, errText: errText, esc: esc, month: month, track: track, button: button, counts: counts,
    companyField: companyField, fillCompanies: fillCompanies, companies: companies, monthField: monthField, readMonth: readMonth, experience: experience, outcomes: OUTCOME };
  loadMine().then(function (l) { if (l.length) companies().then(paintAll); }).catch(function () { /* the buttons still work */ });
  window.dispatchEvent(new Event('droidly:community'));
})();
