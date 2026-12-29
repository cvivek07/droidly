/*!
 * Droidly questions page: layout and behaviour for the redesign.
 * Runs before question-marks.js and voice-questions.js and gives them slots:
 *   .q-right   (in each card header)  -> the Done check
 *   .qa-tools  (in each answer)       -> Listen and Save
 * Adds: search across all topics, filter chips, topic progress with Continue, phone topic chips,
 *       code folding with Copy, and an answer footer with Mark done / Next question.
 * The question content itself is not changed. Answers load when a card opens (see QAnswers below).
 */
(function () {
  'use strict';
  var TOPICS = [['android', 'Android'], ['kotlin', 'Kotlin'], ['compose', 'Compose'], ['coroutines', 'Coroutines'], ['flows', 'Kotlin Flows'],
    ['architecture', 'Architecture'], ['di', 'Dependency Injection'], ['networking', 'Networking'], ['storage', 'Data Storage'],
    ['buildtools', 'Build Tools'], ['performance', 'Performance'], ['hr', 'HR & Behavioural'], ['sysdesign', 'System Design']];
  var NAME = {}; TOPICS.forEach(function (t) { NAME[t[0]] = t[1]; });
  // Every topic has its own page (/kotlin-interview-questions ...). window.TOPIC_URL and window.QTOTALS come from the
  // page head (tools/build_topic_pages.py); window.DROIDLY_TOPIC is set on a topic page, unset on /questions.
  var URLS = window.TOPIC_URL || {}, PAGE_TOPIC = window.DROIDLY_TOPIC || '';
  function topicHref(t) { return URLS[t] || '/questions'; }
  var FOLD_LINES = 14;
  // ids: when set (company view, assets/company-tags.js), only these questions show, from every topic at once
  var state = { q: '', f: 'all', ids: null, idsName: '' };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) { /* ignore */ } }
  function R() { return window.Readiness; }
  function marks() { var r = R(); return (r && r.get && r.get().marks) || {}; }
  function activeTopic() { var s = $('.topic-section.active'); return s ? s.id.replace('topic-', '') : (PAGE_TOPIC || 'android'); }
  function oneTopic() { return $$('.topic-section').length === 1; }
  function qCards(sec) { return $$('.q-card', sec); }
  function qid(card) { return card.dataset.qid; }
  function isDone(card) { var m = marks()[qid(card)]; return !!(m && m.s); }
  function isSaved(card) { var m = marks()[qid(card)]; return !!(m && m.b); }
  var CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var TICK = '<svg class="ic ic-done" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path class="tk" d="M8 12.4l2.8 2.8L16.2 9.6"/></svg>';

  /* ---------- 1. cards: slots, code folding, footer ---------- */
  function prepareCards() {
    $$('.topic-section').forEach(function (sec) {
      var topic = sec.id.replace('topic-', ''); if (topic === 'sysdesign') return;
      qCards(sec).forEach(function (card) {
        if (card.dataset.qui) return; card.dataset.qui = '1';
        var num = card.querySelector('.q-number'), m = num && /Q(\d+)/.exec(num.textContent);
        card.dataset.qid = m ? topic + ':' + m[1] : '';
        card.dataset.n = m ? m[1] : '';
        var d = card.querySelector('.q-diff'); card.dataset.diff = d ? (/(easy|medium|hard)/.exec(d.className) || [, ''])[1] : '';
        var tag = card.querySelector('.q-tag'); card.dataset.tagMost = card.dataset.most = tag && /most asked/i.test(tag.textContent) ? '1' : '';
        var qt = card.querySelector('.q-text'); card.dataset.search = (qt ? qt.textContent : '').toLowerCase() + ' ' + (tag ? tag.textContent.toLowerCase() : '');

        var head = card.querySelector('.q-card-header');
        var tog = card.querySelector('.q-toggle'); if (tog) tog.remove();
        if (head && !head.querySelector('.q-right')) head.appendChild(el('div', 'q-right'));

        var inner = card.querySelector('.q-answer-inner'); if (!inner) return;
        var label = inner.querySelector('.answer-label');
        var bar = el('div', 'qa-bar');
        var lab = el('span', 'qa-label', 'Answer');
        var tools = el('div', 'qa-tools'); tools.setAttribute('data-tts-skip', ''); bar.appendChild(lab); bar.appendChild(tools);
        if (label) label.replaceWith(bar); else inner.insertBefore(bar, inner.firstChild);

        decorateCode(inner);

        var foot = el('div', 'qa-foot');
        var done = el('button', 'qa-done', TICK + '<span>Mark done</span>'); done.type = 'button';
        done.addEventListener('click', function (e) {
          e.stopPropagation();
          var b = card.querySelector('.rd-ic-done'); if (b) b.click();
          track('question_mark_done_footer');
        });
        var next = el('button', 'qa-next', '<span>Next question</span>' + CHEV); next.type = 'button';
        next.addEventListener('click', function (e) { e.stopPropagation(); goNext(card); });
        foot.appendChild(done); foot.appendChild(next);
        inner.appendChild(foot);
      });
    });
  }
  function decorateCode(root) {
    $$('pre.code-block', root).forEach(function (pre) {
      if (pre.parentElement.classList.contains('qcode')) return;
      var wrap = el('div', 'qcode'); wrap.setAttribute('data-tts-code', ''); pre.parentNode.insertBefore(wrap, pre);
      var top = el('div', 'qcode-bar', '<span>Kotlin</span>'); top.setAttribute('data-tts-skip', '');
      if (/^\s*</.test(pre.textContent) && !/fun |val |class /.test(pre.textContent)) top.firstChild.textContent = 'Code';
      var copy = el('button', 'qcode-copy', 'Copy'); copy.type = 'button';
      copy.addEventListener('click', function (e) {
        e.stopPropagation();
        try { navigator.clipboard.writeText(pre.textContent).then(function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 1500); }); } catch (x) { /* ignore */ }
        track('question_code_copy');
      });
      top.appendChild(copy); wrap.appendChild(top); wrap.appendChild(pre);
      var lines = pre.textContent.replace(/\n+$/, '').split('\n').length;
      if (lines > FOLD_LINES + 4) {
        wrap.classList.add('folded');
        var more = el('button', 'qcode-more', 'Show full code (' + (lines - FOLD_LINES) + ' more lines) ▾'); more.type = 'button';
        more.addEventListener('click', function (e) {
          e.stopPropagation();
          var open = wrap.classList.toggle('folded');
          more.textContent = open ? 'Show full code (' + (lines - FOLD_LINES) + ' more lines) ▾' : 'Show less ▴';
          if (open) wrap.scrollIntoView({ block: 'nearest' });
        });
        wrap.appendChild(more);
      }
    });
  }

  /* ---------- answers load when opened ----------
     The page holds only the questions. Each answer sits in assets/answers/<topic>.json (shared with the topic
     pages, Daily practice and the roadmap) and is put into its card's .qa-body when the card opens. The topic
     on screen is fetched in the background after load, so opening is instant. window.QAnswers lets
     voice-questions.js wait for a topic before reading it aloud. */
  var QA = (function () {
    var cache = {}, pending = {};
    function topicOf(card) { var s = card.closest('.topic-section'); return s ? s.id.replace('topic-', '') : ''; }
    function get(t, attempt) {
      return fetch('/assets/answers/' + t + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .catch(function (e) {
          if (attempt >= 2) throw e;
          return new Promise(function (res) { setTimeout(res, 700 * (attempt + 1)); }).then(function () { return get(t, attempt + 1); });
        });
    }
    function load(t) {
      if (cache[t]) return Promise.resolve(cache[t]);
      if (!pending[t]) pending[t] = get(t, 0).then(function (d) { cache[t] = d.answers || {}; return cache[t]; },
        function (e) { delete pending[t]; track('answers_load_failed', { topic: t }); throw e; });
      return pending[t];
    }
    function body(card) { return card.querySelector('.qa-body[data-a]'); }
    function fill(card) {                               // true when the answer is in place
      var b = body(card); if (!b) return true;
      var a = cache[topicOf(card)], h = a && a[b.getAttribute('data-a')];
      if (h == null) return false;
      b.innerHTML = h; b.removeAttribute('data-a'); b.classList.remove('qa-wait', 'qa-err');
      decorateCode(b);
      return true;
    }
    function ensure(card) {
      if (fill(card)) return Promise.resolve();
      var b = body(card), t = topicOf(card);
      if (!b.classList.contains('qa-wait')) {
        b.classList.add('qa-wait'); b.classList.remove('qa-err');
        b.setAttribute('data-fb', b.getAttribute('data-fb') || b.innerHTML);
        b.innerHTML = '<span class="qa-sk"></span><span class="qa-sk"></span><span class="qa-sk qa-sk-s"></span>';
      }
      return load(t).then(function () { fill(card); }, function () {
        b.classList.remove('qa-wait'); b.classList.add('qa-err');
        b.innerHTML = '<p class="qa-errmsg">This answer didn\'t load. <button type="button" class="qa-retry">Try again</button></p>' + b.getAttribute('data-fb');
        var r = b.querySelector('.qa-retry');
        r.addEventListener('click', function (e) { e.stopPropagation(); ensure(card); });
      });
    }
    function ready(t) { return load(t).then(function () {
      $$('#topic-' + t + ' .q-card.open').forEach(fill);
    }); }
    function has(t) { return !!cache[t]; }
    return { ensure: ensure, fill: fill, ready: ready, load: load, has: has, topicOf: topicOf };
  })();
  window.QAnswers = QA;
  function watchOpen() {
    $$('.q-card.open').forEach(QA.ensure);
    if (!window.MutationObserver) return;
    new MutationObserver(function (list) {
      list.forEach(function (m) { var c = m.target; if (c.classList && c.classList.contains('q-card') && c.classList.contains('open')) QA.ensure(c); });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  function preload() {
    var go = function () { var t = activeTopic(); if (t !== 'sysdesign' && $('#topic-' + t + ' .qa-body[data-a]')) QA.load(t).catch(function () {}); };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2500 }); else setTimeout(go, 800);
  }
  function visibleCards(sec) { return qCards(sec).filter(function (c) { return !c.classList.contains('qf-hide'); }); }
  function openCard(card) {
    if (!card) return;
    card.classList.add('open');
    setTimeout(function () {
      var y = card.getBoundingClientRect().top + window.scrollY - stickyOffset();
      window.scrollTo({ top: y, behavior: 'smooth' });
    }, 60);
  }
  function stickyOffset() { var t = $('#contentToolbar'); return 72 + (t ? t.offsetHeight : 0) + 10; }
  function goNext(card) {
    var sec = card.closest('.topic-section'), list = state.ids ? visibleCards(document) : visibleCards(sec), i = list.indexOf(card), nx = list[i + 1];
    card.classList.remove('open');
    if (nx) { openCard(nx); track('question_next'); }
    else { var t = sec.querySelector('.qt-prog'); (t || sec).scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }

  /* ---------- 1b. problem table: each topic's questions in one table (#, Question, Difficulty, Done and Save) ---------- */
  function prepareTables() {
    $$('.topic-section').forEach(function (sec) {
      if (sec.id === 'topic-sysdesign' || sec.querySelector('.qtable')) return;
      var cards = $$(':scope > .q-card', sec); if (!cards.length) return;
      var t = el('div', 'qtable');
      t.innerHTML = '<div class="qth" aria-hidden="true"><span>#</span><span>Question</span><span>Difficulty</span><span class="qth-act"><i>Done</i><i>Save</i></span></div>';
      cards[0].parentNode.insertBefore(t, cards[0]);
      cards.forEach(function (c) { t.appendChild(c); });
    });
  }
  // The search and filter bar sits under the open topic's heading. It moves only when the topic changes,
  // never while someone is typing in it.
  function placeToolbar() {
    var tb = $('#contentToolbar'), sec = $('.topic-section.active'); if (!tb || !sec) return;
    if (tb.contains(document.activeElement) && tb.parentNode === sec) return;
    var h = sec.querySelector('.topic-header');
    if (h && h.nextSibling !== tb) sec.insertBefore(tb, h.nextSibling);
    else if (!h && sec.firstChild !== tb) sec.insertBefore(tb, sec.firstChild);
  }

  /* ---------- 2. topic headers: progress + continue ---------- */
  function prepareHeaders() {
    $$('.topic-section').forEach(function (sec) {
      var topic = sec.id.replace('topic-', ''), h = sec.querySelector('.topic-header'); if (!h || h.dataset.qui) return;
      h.dataset.qui = '1';
      if (topic === 'sysdesign') return;
      var row = el('div', 'qt-row');
      var prog = el('div', 'qt-prog', '<div class="qt-bar"><i></i></div><span class="qt-count"></span>');
      var cont = el('button', 'qt-continue', ''); cont.type = 'button';
      cont.addEventListener('click', function () {
        var c = firstUndone(sec); if (!c) return;
        clearFilters(); openCard(c); track('question_continue', { topic: topic });
      });
      row.appendChild(prog); row.appendChild(cont);
      h.appendChild(row);
    });
  }
  // the company view (assets/company-tags.js) uses these
  window.QuestionsUI = {
    scope: function (ids, name) { state.ids = ids; state.idsName = name || ''; state.f = 'all'; state.q = '';
      var inp = $('#qfSearch'), c = $('.qf-clear'); if (c) c.hidden = true;
      if (inp) { inp.value = ''; inp.dataset.ph = inp.dataset.ph || inp.placeholder; inp.placeholder = ids ? 'Search ' + state.idsName + ' questions' : inp.dataset.ph; }
      refresh();
    },
    cards: function () { return $$('.topic-section .q-card').filter(qid); },
    id: qid, isDone: isDone, open: openCard, href: topicHref
  };
  function firstUndone(sec) { var l = qCards(sec); for (var i = 0; i < l.length; i++) if (!isDone(l[i])) return l[i]; return null; }
  function counts(topic) {
    var sec = document.getElementById('topic-' + topic);
    if (!sec) {                                     // another topic's page: totals from the head, done from the account's marks
      var m = marks(), done = 0, tot = (window.QTOTALS || {})[topic] || 0;
      if (topic !== 'sysdesign') Object.keys(m).forEach(function (k) { if (k.indexOf(topic + ':') === 0 && m[k].s) done++; });
      return { done: done, total: tot };
    }
    var l = qCards(sec); if (topic === 'sysdesign') return { done: 0, total: $$('.sd-card', sec).length };
    return { done: l.filter(isDone).length, total: l.length };
  }

  /* ---------- 3. toolbar: search + chips; phone topic chips ---------- */
  var FILTERS = [['all', 'All'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['most', 'Most asked'], ['notdone', 'Not done'], ['saved', 'Saved']];
  function prepareToolbar() {
    var tb = $('#contentToolbar'); if (!tb || tb.dataset.qui) return; tb.dataset.qui = '1';
    var box = el('div', 'qf');
    box.innerHTML = '<label class="qf-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input type="search" id="qfSearch" placeholder="' + (oneTopic() ? 'Search these ' + qCards($('.topic-section')).length + ' questions' : 'Search 600+ questions') + '" aria-label="Search questions" autocomplete="off"><button type="button" class="qf-clear" aria-label="Clear search" hidden>×</button></label>' +
      '<div class="qf-chips" role="toolbar" aria-label="Filter questions">' + FILTERS.map(function (f) {
        return '<button type="button" class="qf-chip" data-f="' + f[0] + '" aria-pressed="' + (f[0] === 'all') + '"><span class="qf-l">' + f[1] + '</span><span class="qf-n"></span></button>';
      }).join('') + '</div><div class="qf-status" aria-live="polite"></div>';
    tb.appendChild(box);
    var inp = $('#qfSearch', box), clr = $('.qf-clear', box), t = 0;
    inp.addEventListener('input', function () {
      clearTimeout(t); clr.hidden = !inp.value;
      t = setTimeout(function () { state.q = inp.value.trim().toLowerCase(); apply(); if (state.q.length > 2) track('question_search'); }, 140);
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { inp.value = ''; clr.hidden = true; state.q = ''; apply(); } });
    clr.addEventListener('click', function () { inp.value = ''; clr.hidden = true; state.q = ''; apply(); inp.focus(); });
    $$('.qf-chip', box).forEach(function (b) {
      b.addEventListener('click', function () { state.f = b.dataset.f; apply(); track('question_filter', { f: state.f }); });
    });

    // phones: a "Topics" bar in the sticky toolbar opens a drawer with every topic (like the courses)
    if (!$('.qm-bar')) {
      var bar = el('div', 'qm-bar');
      bar.innerHTML = '<button type="button" class="qm-open" aria-controls="qmDrawer" aria-expanded="false">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Topics</button>' +
        '<span class="qm-cur"></span><span class="qm-cnt"></span>';
      tb.insertBefore(bar, tb.firstChild);
      var dr = el('aside', 'qm-drawer'); dr.id = 'qmDrawer'; dr.setAttribute('aria-label', 'Topics');
      dr.innerHTML = '<div class="qm-dh"><div><b>Topics</b><small class="qm-total"></small></div>' +
        '<button type="button" class="qm-x" aria-label="Close topics"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
        topicList();
      document.body.appendChild(dr);
      var scrim = el('div', 'qm-scrim'); document.body.appendChild(scrim);
      var openD = function (on) {
        document.body.classList.toggle('qm-drawer-open', on);
        $('.qm-open', bar).setAttribute('aria-expanded', String(on));
        if (on) { var a = $('.qm-t.on', dr) || $('.qm-t', dr); if (a) { a.focus({ preventScroll: true }); a.scrollIntoView({ block: 'nearest' }); } track('question_topics_drawer'); }
      };
      $('.qm-open', bar).addEventListener('click', function () { openD(true); });
      $('.qm-x', dr).addEventListener('click', function () { openD(false); });
      scrim.addEventListener('click', function () { openD(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('qm-drawer-open')) openD(false); });
    }
    sideList();
  }
  // the topic list used by the phone drawer and the desktop sidebar (same look as the course lessons list)
  function topicList() {
    return '<ol class="qm-list">' + TOPICS.map(function (x, i) {
      return '<li><a class="qm-t" href="' + topicHref(x[0]) + '" data-t="' + x[0] + '"><span class="qm-n"><span>' + (i + 1) + '</span>' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></span>' +
        '<span class="qm-tb"><b>' + x[1] + '</b><small></small><i class="qm-p"><i></i></i></span></a></li>';
    }).join('') + '</ol>';
  }
  function sideList() {
    var side = $('#sidebar'); if (!side || $('.qm-side', side)) return;
    var w = el('div', 'qm-side');
    w.innerHTML = '<div class="qm-dh"><div><b>Topics</b><small class="qm-total"></small></div></div>' + topicList();
    side.classList.add('qm-sided'); side.appendChild(w);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.qm-t'); if (!b) return;
    if (document.body.classList.contains('qm-drawer-open')) { document.body.classList.remove('qm-drawer-open'); var o = $('.qm-open'); if (o) o.setAttribute('aria-expanded', 'false'); }
    if (b.dataset.t === PAGE_TOPIC) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }   // already here
    track('question_topic_open', { topic: b.dataset.t });                                       // the link opens that topic's page
  });
  function clearFilters() {
    state.f = 'all'; state.q = '';
    var inp = $('#qfSearch'); if (inp) inp.value = '';
    var c = $('.qf-clear'); if (c) c.hidden = true;
    apply();
  }
  function passes(card) {
    var f = state.f;
    if (state.ids && !state.ids[qid(card)]) return false;
    if (f === 'easy' || f === 'medium' || f === 'hard') { if (card.dataset.diff !== f) return false; }
    else if (f === 'most') { if (!card.dataset.most) return false; }
    else if (f === 'notdone') { if (isDone(card)) return false; }
    else if (f === 'saved') { if (!isSaved(card)) return false; }
    if (state.q) {
      var words = state.q.split(/\s+/);
      for (var i = 0; i < words.length; i++) if (card.dataset.search.indexOf(words[i]) < 0) return false;
    }
    return true;
  }
  function apply() {
    placeToolbar();
    var content = $('.content'), searching = !!(state.q || state.ids), shown = 0;
    if (content) content.classList.toggle('qf-searching', searching);
    $$('.qf-chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === state.f)); });
    var act = activeTopic();
    $$('.topic-section').forEach(function (sec) {
      var topic = sec.id.replace('topic-', ''), any = 0;
      if (topic === 'sysdesign') { sec.classList.toggle('qf-has', false); return; }
      var inScope = searching || topic === act;
      qCards(sec).forEach(function (c) {
        var ok = !inScope || passes(c);
        c.classList.toggle('qf-hide', !ok);
        if (ok && inScope) any++;
      });
      sec.classList.toggle('qf-has', searching && any > 0);
      if (!sec.querySelector('.qf-sec-label')) {
        var lab = el('div', 'qf-sec-label', NAME[topic] || topic);
        var hdr = sec.querySelector('.topic-header'); sec.insertBefore(lab, hdr ? hdr.nextSibling : sec.firstChild);
      }
      if (inScope) shown += any;
    });
    // how many questions each filter would show in the open topic
    var asec = document.getElementById('topic-' + act);
    if (asec && act !== 'sysdesign') {
      var keep = state.f, all = state.ids ? $$('.topic-section .q-card') : qCards(asec), q = state.q, count = !searching || !!(state.ids && !q); state.q = '';
      $$('.qf-chip').forEach(function (b) {
        state.f = b.dataset.f;
        var n = all.filter(passes).length, sp = b.querySelector('.qf-n');
        if (sp) sp.textContent = count ? n : '';
      });
      state.f = keep; state.q = q;
    }
    emptySaved(!searching && state.f === 'saved' && !shown, act);
    var st = $('.qf-status');
    if (st) {
      if (state.ids && !state.q) st.textContent = shown || state.f === 'all' ? '' : 'No ' + state.idsName + ' questions match this filter.';
      else if (searching) st.textContent = shown ? shown + ' question' + (shown > 1 ? 's' : '') + ' match "' + state.q + '"' + (state.ids ? ' in ' + state.idsName + ' questions' : oneTopic() ? '' : ' across all topics') : 'No questions match "' + state.q + '". Try another word.';
      else if (state.f !== 'all') st.textContent = shown || state.f === 'saved' ? '' : (state.f === 'notdone' ? 'Everything in this topic is done. Nice work.' : 'No questions match this filter.');
      else st.textContent = '';
    }
  }

  /* Saved filter with nothing saved: a picture in the question area instead of a line of text. Signed-out visitors
     get a sign-in button, because saving needs an account. */
  var EMPTY_ART = '<svg class="qf-empty-art" width="168" height="128" viewBox="0 0 168 128" fill="none" aria-hidden="true">' +
    '<circle cx="84" cy="66" r="58" fill="#eef6f1"/>' +
    '<circle cx="28" cy="30" r="4" fill="#b5d8c1"/><circle cx="146" cy="40" r="3" fill="#86bd9b"/><circle cx="140" cy="104" r="5" fill="#d9ecdf"/>' +
    '<rect x="42" y="40" width="76" height="60" rx="10" fill="#fff" stroke="#b5d8c1" stroke-width="1.5" transform="rotate(-7 80 70)"/>' +
    '<rect x="48" y="34" width="76" height="62" rx="10" fill="#fff" stroke="#86bd9b" stroke-width="1.5"/>' +
    '<rect x="60" y="50" width="34" height="6" rx="3" fill="#b5d8c1"/><rect x="60" y="63" width="50" height="5" rx="2.5" fill="#e4efe8"/>' +
    '<rect x="60" y="74" width="42" height="5" rx="2.5" fill="#e4efe8"/><rect x="60" y="85" width="26" height="5" rx="2.5" fill="#e4efe8"/>' +
    '<path d="M104 26h18v30l-9-7-9 7z" fill="#3a7d55"/><path d="M104 26h18v6h-18z" fill="#2e6040"/>' +
    '</svg>';
  var G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.7 2.2-8.5 2.2-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  function signedIn() {
    var r = R(); if (r && r.get && r.get().owner) return true;
    try { return !!localStorage.getItem('sb-dquheflcmcppldrnckzf-auth-token'); } catch (e) { return false; }   // the Supabase session, before the first sync
  }
  function emptySaved(on, topic) {
    var box = $('.qf-empty');
    if (!on) { if (box) box.remove(); return; }
    var sec = document.getElementById('topic-' + topic); if (!sec) return;
    var signed = signedIn(), kind = signed ? 'in' : 'out';
    if (box && box.parentNode === sec && box.dataset.kind === kind) return;
    if (box) box.remove();
    var name = NAME[topic] || 'this topic';
    box = el('div', 'qf-empty', EMPTY_ART +
      '<h3 class="qf-empty-t">No saved questions yet</h3>' +
      (signed
        ? '<p class="qf-empty-p">Tap <b>Save</b> on any ' + name + ' answer and it will show up here, so you can revise it before your interview.</p>' +
          '<div class="qf-empty-a"><button type="button" class="qf-empty-btn pri" data-a="all">Browse all questions</button></div>'
        : '<p class="qf-empty-p">Sign in to save questions and find them here on any device.</p>' +
          '<div class="qf-empty-a"><button type="button" class="qf-empty-btn g" data-a="google">' + G_ICON + 'Continue with Google</button>' +
          '<button type="button" class="qf-empty-btn link" data-a="email">Sign up with email</button></div>'));
    box.dataset.kind = kind;
    box.setAttribute('role', 'status');
    var first = sec.querySelector('.q-card'), host = first;   // goes just before the question list (which hides itself when empty)
    while (host && host.parentNode !== sec) host = host.parentNode;
    if (host) sec.insertBefore(box, host); else sec.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.dataset.a;
      if (a === 'all') { state.f = 'all'; apply(); track('saved_empty_click', { action: 'browse' }); return; }
      track('saved_empty_click', { action: a });
      window.DroidlySignupSource = 'questions_saved';
      if (a === 'google' && typeof window.handleGoogleAuth === 'function') window.handleGoogleAuth();
      else if (typeof window.openAuthModal === 'function') window.openAuthModal('signup');
      else location.href = '/?auth=signin&return=questions';
    });
    track('saved_empty_shown', { signed_in: signed ? 1 : 0 });
  }

  /* ---------- 4. progress everywhere ---------- */
  function refresh() {
    sideList();
    var tDone = 0, tAll = 0;
    TOPICS.forEach(function (x) {
      var c = counts(x[0]), label = x[0] === 'sysdesign' ? c.total + ' designs' : c.done + '/' + c.total;
      var nav = document.getElementById('tnav-' + x[0]);
      if (nav) {
        var s = nav.querySelector('.topic-nav-count');
        if (!s) { s = el('span', 'topic-nav-count'); var lock = nav.querySelector('.topic-nav-lock'); nav.insertBefore(s, lock); }
        s.textContent = label;
      }
      $$('.qm-t[data-t="' + x[0] + '"]').forEach(function (it) {
        $('small', it).textContent = x[0] === 'sysdesign' ? label : c.done + ' of ' + c.total + ' done';
        $('.qm-p i', it).style.width = (x[0] !== 'sysdesign' && c.total ? Math.round(100 * c.done / c.total) : 0) + '%';
        it.classList.toggle('done', x[0] !== 'sysdesign' && c.total > 0 && c.done >= c.total);
      });
      if (x[0] !== 'sysdesign') { tDone += c.done; tAll += c.total; }
      var sec = document.getElementById('topic-' + x[0]); if (!sec || x[0] === 'sysdesign') return;
      var bar = sec.querySelector('.qt-bar i'), cnt = sec.querySelector('.qt-count'), cont = sec.querySelector('.qt-continue');
      if (bar) bar.style.width = (c.total ? Math.round(100 * c.done / c.total) : 0) + '%';
      if (cnt) cnt.innerHTML = '<b>' + c.done + '</b> of ' + c.total + ' done';
      if (cont) {
        var f = firstUndone(sec);
        cont.hidden = !f;
        if (f) cont.innerHTML = (c.done ? 'Continue at Q' : 'Start at Q') + f.dataset.n + ' ' + CHEV;
      }
      qCards(sec).forEach(function (card) {
        var d = isDone(card), b = card.querySelector('.qa-done');
        card.classList.toggle('qd-done', d);
        if (b) { b.classList.toggle('on', d); b.querySelector('span').textContent = d ? 'Done' : 'Mark done'; }
      });
    });
    var act = activeTopic(), ac = counts(act);
    $$('.qm-t').forEach(function (b) { var on = !state.ids && b.dataset.t === act; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    var cur = $('.qm-cur'); if (cur) cur.textContent = state.ids ? state.idsName : NAME[act] || act;
    var cnt = $('.qm-cnt'); if (cnt) cnt.textContent = act === 'sysdesign' || state.ids ? '' : ac.done + '/' + ac.total;
    $$('.qm-total').forEach(function (t) { t.textContent = tDone + ' of ' + tAll + ' questions done'; });
    apply();
  }

  /* ---------- wiring ---------- */
  function wrapSwitch() {
    if (typeof window.switchTopic !== 'function' || window.switchTopic._qui) return;
    var orig = window.switchTopic;
    var wrapped = function (t, e) {
      if (URLS[t] && t !== PAGE_TOPIC) { location.href = topicHref(t); return; }   // each topic lives on its own page
      var r = orig.apply(this, arguments);
      state.f = 'all'; state.q = ''; var inp = $('#qfSearch'); if (inp) inp.value = ''; var c = $('.qf-clear'); if (c) c.hidden = true;
      apply(); refresh(); preload();
      window.scrollTo({ top: 0 });
      return r;
    };
    wrapped._qui = true; window.switchTopic = wrapped;
  }
  function moveFooters() { $$('.qa-foot').forEach(function (f) { f.parentNode.appendChild(f); }); }
  // "Listen to this topic" goes next to "Start at Qn", on the right of the heading
  function moveListen() {
    $$('.topic-header').forEach(function (h) {
      var b = h.querySelector(':scope > .tts-topic'), row = h.querySelector('.qt-row'), go = row && row.querySelector('.qt-continue');
      if (b && row) row.insertBefore(b, go);
    });
  }

  /* "Most asked" filter: in a topic where the admin has starred questions (question_meta, the same marks that put
     them first in every roadmap), the stars decide; a topic with no stars yet keeps the built-in tag. */
  function markMost() {
    var r = R(), changed = false; if (!r || !r.isMostAsked) return false;
    $$('.topic-section').forEach(function (sec) {
      var l = qCards(sec), starred = l.some(function (c) { return r.isMostAsked(c.dataset.qid); });
      l.forEach(function (c) {
        var v = starred ? (r.isMostAsked(c.dataset.qid) ? '1' : '') : (c.dataset.tagMost || '');
        if (c.dataset.most !== v) { c.dataset.most = v; changed = true; }
      });
    });
    return changed;
  }

  // Company tags and the company view. Off for visitors until COMPANIES_LIVE is true; ?preview=companies shows it.
  var COMPANIES_LIVE = false;
  function companies() {
    if (!COMPANIES_LIVE && new URLSearchParams(location.search).get('preview') !== 'companies') return;
    window.DROIDLY_COMPANIES_PREVIEW = !COMPANIES_LIVE;
    var c = el('link'); c.rel = 'stylesheet'; c.href = '/assets/company-tags.css?v=3e3a2bcf'; document.head.appendChild(c);
    var s = el('script'); s.src = '/assets/company-tags.js?v=857a5e59'; document.head.appendChild(s);
  }

  prepareCards(); prepareTables(); prepareHeaders(); prepareToolbar(); wrapSwitch(); apply(); watchOpen();
  document.documentElement.classList.remove('q-loading');   // table built: swap the shimmer for the real list
  companies();
  function late() {
    preload(); wrapSwitch(); moveFooters(); moveListen(); refresh(); apply();
    var r = R(); if (r && r.onChange && !late._sub) { late._sub = true; r.onChange(function () { setTimeout(function () { refresh(); if (markMost()) apply(); }, 0); }); }
    if (r && r.loadMostAsked) r.loadMostAsked().then(function () { if (markMost()) apply(); });
  }
  if (document.readyState === 'complete') late(); else window.addEventListener('load', late);
  document.addEventListener('DOMContentLoaded', function () { refresh(); });
})();
