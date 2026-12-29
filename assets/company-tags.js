/*!
 * Droidly company tags: which companies a question was reported at, and a view of one company's questions.
 * Loaded by questions-ui.js on the Questions page and every topic page. Data: assets/company-questions.json,
 * built by tools/build_companies.py from the review sheet.
 *  - "Reported at Razorpay, Swiggy" under a question, with the wording, date and source inside the answer
 *  - a Company filter next to the other filters; it opens /questions?company=<id>
 *  - the company view: that company's questions from every topic, then its coding, design and other questions
 */
(function () {
  'use strict';
  var UI = window.QuestionsUI; if (!UI) return;
  var HUB = !window.DROIDLY_TOPIC, D = null, BY = {}, current = '', baseTitle = document.title;
  var CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var OUT = '<svg class="ct-out" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) { /* ignore */ } }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function keep(url) { return window.DROIDLY_COMPANIES_PREVIEW ? url + (url.indexOf('?') < 0 ? '?' : '&') + 'preview=companies' : url; }
  function href(c) { return keep('/questions' + (c ? '?company=' + c : '')); }
  function questionHref(id) {
    var p = id.split(':');
    return p[0] === 'sysdesign' ? '/sysdesign_' + p[1] : keep(UI.href(p[0])) + '#q' + p[1];
  }
  function listed() { return D.companies.filter(function (c) { return c.listed; }); }
  function source(x) {
    var s = D.sources[x.s];
    return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener nofollow">' + esc(s.site) + OUT + '</a>';
  }

  /* ---------- tags on a question ---------- */
  function companiesOf(id) {                                     // each company once, newest report first
    var seen = {};
    return (D.q[id] || []).filter(function (x) { return !seen[x.c] && (seen[x.c] = 1); }).map(function (x) { return BY[x.c]; });
  }
  function tagText(id) {
    var l = companiesOf(id);
    if (current) l.sort(function (a, b) { return (b.id === current) - (a.id === current); });   // the open company leads
    var names = l.slice(0, 3).map(function (c) { return c.name; });
    return 'Reported at ' + names.join(', ') + (l.length > 3 ? ' +' + (l.length - 3) : '');
  }
  function tagCards() {
    UI.cards().forEach(function (card) {
      var id = UI.id(card); if (!D.q[id]) return;
      var t = $('.ct-tag', card), head = $('.q-card-header', card);
      if (!t) {
        t = el('div', 'ct-tag'); head.appendChild(t); card.classList.add('has-ct');
        var foot = $('.qa-foot', card), box = details(id);
        if (foot) foot.parentNode.insertBefore(box, foot); else $('.q-answer-inner', card).appendChild(box);
      }
      t.textContent = tagText(id);
    });
  }
  function details(id) {
    var box = el('section', 'ct-box'); box.setAttribute('data-tts-skip', '');
    box.innerHTML = '<h4 class="ct-h">Where candidates were asked this</h4><ul class="ct-list">' + D.q[id].map(function (x) {
      var c = BY[x.c], name = c.listed ? '<a href="' + esc(href(c.id)) + '" data-company="' + c.id + '">' + esc(c.name) + '</a>' : '<b>' + esc(c.name) + '</b>';
      return '<li><div class="ct-l1">' + name + '<span>' + esc(D.sources[x.s].role) + '</span></div>' +
        '<div class="ct-l2">' + (x.k === 'topic' ? 'Topic: ' : '') + esc(x.a) + '</div>' +
        '<div class="ct-l3">' + (x.d ? esc(x.d) + ' · ' : '') + source(x) + '</div></li>';
    }).join('') + '</ul>';
    return box;
  }

  /* ---------- the Company filter ---------- */
  var btn, pop;
  function menu() {
    var chips = $('.qf-chips'), qf = $('.qf'); if (!chips || btn) return;
    btn = el('button', 'qf-chip ct-btn', '<span class="qf-l">Company</span>' + CHEV); btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'ctPop');
    chips.insertBefore(btn, chips.children[1] || null);
    pop = el('div', 'ct-pop'); pop.id = 'ctPop'; pop.hidden = true;
    qf.classList.add('has-ct'); qf.appendChild(pop);
    btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(pop.hidden); });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target)) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { toggle(false); btn.focus(); } });
    pop.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault(); var l = $$('a', pop), i = l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
      (l[i] || l[e.key === 'ArrowDown' ? 0 : l.length - 1]).focus();
    });
  }
  function paintMenu() {
    if (!btn) return;
    pop.innerHTML = (current ? '<a class="ct-all" href="' + esc(href('')) + '" data-company="">All companies</a>' : '') + listed().map(function (c) {
      return '<a href="' + esc(href(c.id)) + '" data-company="' + c.id + '"' + (c.id === current ? ' aria-current="true"' : '') + '><span>' + esc(c.name) + '</span><i>' + (c.n + c.more) + '</i></a>';
    }).join('');
    btn.classList.toggle('ct-on', !!current);
    $('.qf-l', btn).textContent = current ? BY[current].name : 'Company';
  }
  function toggle(on) {
    pop.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (!on) return;
    var qf = pop.parentNode.getBoundingClientRect(), b = btn.getBoundingClientRect();
    pop.style.top = (b.bottom - qf.top + 8) + 'px';
    pop.style.left = Math.max(0, Math.min(b.left - qf.left, qf.width - pop.offsetWidth)) + 'px';
    var a = $('[aria-current]', pop) || $('a', pop); if (a) a.focus({ preventScroll: true });
    track('company_menu_open');
  }

  /* ---------- the company view (only on /questions, which holds every topic) ---------- */
  function head(c) {
    var ids = Object.keys(D.q).filter(function (i) { return D.q[i].some(function (x) { return x.c === c.id; }); });
    var h = el('header', 'cv-head');
    h.innerHTML = '<div class="cv-crumb" role="navigation" aria-label="Breadcrumb"><a href="' + esc(href('')) + '" data-company="">Android interview questions</a><span aria-hidden="true">›</span><b>' + esc(c.name) + '</b></div>' +
      '<h1 class="cv-t">' + esc(c.name) + ' Android interview questions</h1>' +
      '<p class="cv-p">' + plural(c.n + c.more, 'question') + ' from ' + plural(c.reports, 'interview report') + ' that candidates shared online' + (c.latest ? ', the latest from ' + esc(c.latest.replace(/^About /, 'about ')) : '') +
        '. Your interview may differ. Droidly is not connected to ' + esc(c.name) + '.</p>' +
      (c.n ? '<div class="cv-prog"><div class="qt-bar"><i></i></div><span class="cv-count"></span></div>' : '');
    h._ids = ids; return h;
  }
  function moreRow(x) {
    var like = x.like ? '<a class="cv-like" href="' + esc(questionHref(x.like)) + '">' + (x.same ? 'Read the Droidly answer' : 'Similar on Droidly: ' + esc(D.likes[x.like])) + '</a>' : '';
    return '<li><p class="cv-q">' + esc(x.a) + '</p>' + like + '<span class="cv-m">' + (x.d ? esc(x.d) + ' · ' : '') + source(x) + '</span></li>';
  }
  function more(c) {
    var l = D.more[c.id] || [], box = el('div', 'cv-more');
    [['code', 'Coding rounds', '<a class="cv-go" href="/machine_coding">Practise machine coding</a>'],
     ['design', 'System design rounds', '<a class="cv-go" href="' + esc(UI.href('sysdesign')) + '">Read system designs</a>'],
     ['q', 'Other questions reported', '']].forEach(function (g) {
      var r = l.filter(function (x) { return x.k === g[0]; }); if (!r.length) return;
      box.appendChild(el('section', 'cv-sec', '<div class="cv-sh"><h2>' + g[1] + '</h2>' + g[2] + '</div><ul class="cv-list">' + r.map(moreRow).join('') + '</ul>'));
    });
    return box;
  }
  function paintProgress() {
    var h = $('.cv-head'), n = h && $('.cv-count', h); if (!n) return;
    var done = UI.cards().filter(function (k) { return h._ids.indexOf(UI.id(k)) >= 0 && UI.isDone(k); }).length, all = h._ids.length;
    n.innerHTML = '<b>' + done + '</b> of ' + all + ' answers done'; $('.qt-bar i', h).style.width = Math.round(100 * done / all) + '%';
  }
  function show(id, scroll) {
    var c = BY[id], content = $('.content'); if (c && !c.listed) c = null;
    current = c ? c.id : '';
    $$('.cv-head,.cv-more').forEach(function (e) { e.remove(); });
    document.body.classList.toggle('cv-on', !!c);
    if (c) {
      var h = head(c), set = {}; h._ids.forEach(function (i) { set[i] = 1; });
      content.insertBefore(h, content.firstChild);
      content.appendChild(more(c));
      document.body.classList.toggle('cv-none', !h._ids.length);
      UI.scope(set, c.name);
      document.title = c.name + ' Android interview questions | Droidly';
      track('company_view', { company: c.id });
    } else { UI.scope(null); document.title = baseTitle; }
    $$('.q-card.open').forEach(function (k) { k.classList.remove('open'); });
    paintMenu(); tagCards(); paintProgress();
    if (scroll) window.scrollTo({ top: 0 });
  }
  function fromUrl() { return new URLSearchParams(location.search).get('company') || ''; }

  // company links change the view in place on /questions and open /questions from a topic page
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-company]'); if (!a) return;
    e.stopPropagation();
    if (!HUB || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); if (pop) toggle(false);
    history.pushState(null, '', a.getAttribute('href')); show(a.dataset.company, true);
  }, true);

  fetch('/assets/company-questions.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d; D.companies.forEach(function (c) { BY[c.id] = c; });
    menu(); paintMenu(); tagCards();
    if (HUB) {
      if (fromUrl()) show(fromUrl(), false);
      window.addEventListener('popstate', function () { if (fromUrl() !== current) show(fromUrl(), true); });
      var r = window.Readiness, sub = function () { r = window.Readiness; if (r && r.onChange) r.onChange(function () { setTimeout(paintProgress, 0); }); };
      if (document.readyState === 'complete') sub(); else window.addEventListener('load', sub);
    }
  }).catch(function () { track('company_data_failed'); /* the questions still work without company tags */ });
})();
