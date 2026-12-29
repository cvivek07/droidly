/*!
 * Adds "Done / Save / Copy link" to every question on questions.html and supports
 * deep links like /questions.html?topic=kotlin&q=12 (used by the Roadmap).
 * Question ids are "<topic>:<Q number as printed on the card>", e.g. kotlin:12.
 */
(function () {
  'use strict';
  if (!window.Readiness) return;
  var R = window.Readiness;
  R.load();

  var css = document.createElement('style');
  css.textContent =
    '.rd-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:18px;padding-top:14px;border-top:1px dashed rgba(15,17,23,.12)}' +
    '.rd-btn{font:600 13px/1 inherit;font-family:inherit;padding:8px 14px;border-radius:100px;border:1px solid rgba(15,17,23,.14);background:#fff;color:#374151;cursor:pointer;transition:all .15s}' +
    '.rd-btn:hover{border-color:#3d7a4f;color:#2e6040}' +
    '.rd-btn[aria-pressed=true].rd-got{background:#3d7a4f;border-color:#3d7a4f;color:#fff}' +
    '.rd-btn[aria-pressed=true].rd-rev{background:#b45309;border-color:#b45309;color:#fff}' +
    '.rd-btn[aria-pressed=true].rd-save{background:#e8f2ec;border-color:#3d7a4f;color:#2e6040}' +
    '.rd-link{margin-left:auto;font-size:13px;font-weight:600;color:#3d7a4f;text-decoration:none}' +
    '.rd-hint{flex-basis:100%;font-size:12px;color:#6b7280}' +
    '.rd-side{display:flex;gap:8px;align-items:center;margin-left:auto;flex:none}' +
    '.rd-ic{width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(15,17,23,.12);background:#fff;color:#c4c9d2;display:grid;place-items:center;cursor:pointer;padding:0;transition:all .15s}' +
    '.rd-ic:hover{border-color:#3d7a4f;color:#3d7a4f}.rd-ic.rd-ic-save:hover{border-color:#e6b25c;color:#d99a2b}' +
    '.rd-ic-done[aria-pressed=true]{background:#3d7a4f;border-color:#3d7a4f;color:#fff}' +
    '.rd-ic-save[aria-pressed=true]{background:#fef3c7;border-color:#f1c76b;color:#e0a21c}' +
    '.rd-toast{position:fixed;left:50%;bottom:84px;z-index:1000;transform:translate(-50%,8px);padding:10px 18px;border-radius:10px;background:#1f3a2d;color:#fff;font:600 14px/20px inherit;font-family:inherit;white-space:nowrap;box-shadow:0 8px 24px rgba(15,17,23,.25);pointer-events:none;opacity:0;visibility:hidden;transition:opacity .18s,transform .18s,visibility .18s}.rd-toast.on{opacity:1;visibility:visible;transform:translate(-50%,0)}' +
    '.rd-chip{font-size:11px;font-weight:700;padding:2px 8px;border-radius:100px;margin-left:6px}' +
    '.rd-chip.got{background:#e8f2ec;color:#2e6040}.rd-chip.rev{background:#fef3c7;color:#92400e}.rd-chip.save{background:#eef2ff;color:#3730a3}';
  document.head.appendChild(css);

  var cards = {};      // id -> { card, bar, chip }
  var signedIn = null; // null = unknown
  var loadFailed = false; // signed in but the saved progress could not be loaded
  var knownCbs = [];   // actions waiting for the sign-in check to finish

  function idFor(card, topic) {
    var n = card.querySelector('.q-number');
    var num = n && /Q(\d+)/.exec(n.textContent);
    return num ? topic + ':' + num[1] : null;
  }

  function paint(id) {
    var c = cards[id]; if (!c) return;
    var m = R.get().marks[id] || {};
    c.btns.got.setAttribute('aria-pressed', !!m.s);
    c.btns.got.title = m.s ? 'Done' : 'Mark as done'; c.btns.got.setAttribute('aria-label', c.btns.got.title);
    c.btns.save.setAttribute('aria-pressed', !!m.b);
    c.btns.save.title = m.b ? 'Saved' : 'Save to revisit later'; c.btns.save.setAttribute('aria-label', c.btns.save.title);
    // a saved bookmark is filled by CSS ([aria-pressed=true] svg{fill:currentColor})
    var lbl = c.btns.save.querySelector('.rd-lbl'); if (lbl) lbl.textContent = m.b ? 'Saved' : 'Save';
    var html = '';
    if (m.s === 'revisit') html += '<span class="rd-chip rev">Revisit</span>';
    c.chip.innerHTML = html;
  }

  // Marks are saved to the user's account, so a signed-out visitor is asked to sign in instead of marking.
  // A tap made while signed out is remembered (in memory, and in the address bar so it survives the Google
  // sign-in redirect) and carried out once the person is signed in, so they do not have to tap again.
  var pending = null;
  function setPending(kind, id) {
    pending = { kind: kind, id: id };
    try { var u = new URL(location.href); u.searchParams.set('do', kind + ':' + id); history.replaceState(history.state, '', u); } catch (e) { /* ignore */ }
  }
  function clearPending() {
    pending = null;
    try { var u = new URL(location.href); if (u.searchParams.has('do')) { u.searchParams.delete('do'); history.replaceState(history.state, '', u); } } catch (e) { /* ignore */ }
  }
  function pendingFromUrl() {
    try { var d = new URL(location.href).searchParams.get('do'); var m = d && /^(done|save):([a-z0-9_]+:\w+)$/i.exec(d); return m ? { kind: m[1], id: m[2] } : null; } catch (e) { return null; }
  }
  function runPending() {
    var p = pending || pendingFromUrl(); if (!p) return;
    clearPending();
    var m = R.get().marks[p.id] || {};
    if (p.kind === 'done' && !m.s) R.setMark(p.id, { s: 'got_it' });
    if (p.kind === 'save' && !m.b) R.setMark(p.id, { b: true });
    var c = cards[p.id]; if (c) { c.card.classList.add('open'); bringIntoView(c.card); }
    try { window.gtag && gtag('event', 'marks_pending_done', { kind: p.kind }); } catch (e) { /* ignore */ }
  }
  function afterSync(first) {
    if (signedIn) runPending();
    else if (first && !loadFailed) clearPending();   // a stale tap from an earlier visit
  }
  function gate(id, action, kind) {
    return function () {
      var run = function () {
        if (signedIn) return action();
        if (!loadFailed && kind) setPending(kind, id);
        var c = cards[id];
        if (loadFailed) { if (c) { c.hint.textContent = 'Could not load your saved progress. Refresh the page to try again.'; c.hint.style.display = ''; c.card.classList.add('open'); } }
        else if (typeof window.openAuthModal === 'function') { window.DroidlySignupSource = 'questions_' + kind; window.openAuthModal('signup'); }
        else if (c) { c.hint.style.display = ''; c.card.classList.add('open'); }
        try { window.gtag && gtag('event', 'marks_gate_shown', { kind: kind || '' }); } catch (e) { /* ignore */ }
      };
      if (signedIn === null) knownCbs.push(run); else run();
    };
  }
  function icoBtn(cls, path, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'rd-ic ' + cls; b.setAttribute('aria-pressed', 'false');
    // Feather icons (the "dr" Figma set). The bookmark is inline so it can be filled once saved; the rest come from the shared sprite.
    b.innerHTML = path === 'done' ? '<svg class="ic ic-done" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path class="tk" d="M8 12.4l2.8 2.8L16.2 9.6"/></svg>' : path === 'bookmark' ? '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>' : '<svg class="ic" width="18" height="18" aria-hidden="true"><use href="/assets/icons.svg#' + path + '"/></svg>';
    b.addEventListener('click', function (e) { e.stopPropagation(); onClick(); });
    return b;
  }
  function btn(label, cls, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'rd-btn ' + cls; b.textContent = label; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function (e) { e.stopPropagation(); onClick(); });
    return b;
  }

  // Copy link: a link that opens this question with its answer (/kotlin-interview-questions#q3). No sign-in needed.
  function linkTo(id) {
    var p = id.split(':'), u = (window.TOPIC_URL || {})[p[0]];
    return 'https://droidly.io' + (u ? u + '#q' + p[1] : '/questions?topic=' + p[0] + '&q=' + p[1]);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } finally { ta.remove(); }
    });
  }
  var toast = null, toastTimer = 0;
  function showToast(text) {
    if (!toast) { toast = document.createElement('div'); toast.className = 'rd-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); void toast.offsetWidth; }
    toast.textContent = text; toast.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove('on'); }, 2000);
  }
  function linkBtn(id) {
    var b = icoBtn('rd-ic-link', 'link', function () {
      var url = linkTo(id);
      copyText(url).then(function () {
        showToast('Link copied');
        try { window.gtag && gtag('event', 'question_link_copy', { question: id }); } catch (e) { /* ignore */ }
      }, function () { window.prompt('Copy this link', url); });
    });
    b.removeAttribute('aria-pressed'); b.title = 'Copy link to this question'; b.setAttribute('aria-label', 'Copy link to this question');
    b.addEventListener('keydown', function (e) { e.stopPropagation(); });   // the row under it opens on Enter and Space
    return b;
  }

  function enhance() {
    document.querySelectorAll('.topic-section').forEach(function (sec) {
      var topic = (sec.id || '').replace('topic-', '');
      if (!topic || topic === 'sysdesign') return;
      sec.querySelectorAll('.q-card').forEach(function (card) {
        var id = idFor(card, topic); if (!id || cards[id]) return;
        var inner = card.querySelector('.q-answer-inner'); var meta = card.querySelector('.q-meta');
        if (!inner || !meta) return;
        var bar = document.createElement('div'); bar.className = 'rd-bar';
        var got = icoBtn('rd-ic-done', 'done', gate(id, function () { var m = R.get().marks[id]; R.setMark(id, { s: m && m.s ? m.s : 'got_it' }); }, 'done'));
        var save = icoBtn('rd-ic-save', 'bookmark', gate(id, function () { var m = R.get().marks[id]; R.setMark(id, { b: !(m && m.b) }); }, 'save'));
        var right = card.querySelector('.q-right'), tools = card.querySelector('.qa-tools');
        if (right && tools) {                       // redesigned page: Done and Save at the right end of the row
          right.appendChild(got); right.appendChild(save); right.appendChild(linkBtn(id));
        } else {
          var side = document.createElement('div'); side.className = 'rd-side'; side.appendChild(got); side.appendChild(save); side.appendChild(linkBtn(id));
          meta.appendChild(side);
        }
        var link = document.createElement('a'); link.className = 'rd-link'; link.href = '/roadmap.html'; link.textContent = 'Your roadmap ›';
        var hint = document.createElement('div'); hint.className = 'rd-hint'; hint.style.display = 'none';
        hint.innerHTML = 'Sign in to save your progress and build your plan. <a href="#" class="rd-signin" style="color:#3d7a4f;font-weight:600">Sign in</a>';
        hint.querySelector('.rd-signin').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); window.DroidlySignupSource = 'questions_hint'; if (typeof window.openAuthModal === 'function') window.openAuthModal('signup'); else location.href = '/?auth=signin&return=questions'; });
        bar.appendChild(link); bar.appendChild(hint);
        inner.appendChild(bar);
        var chip = document.createElement('span'); chip.className = 'rd-chips'; meta.appendChild(chip);
        cards[id] = { card: card, topic: topic, btns: { got: got, save: save }, chip: chip, hint: hint };
        paint(id);
      });
    });
  }

  // Floating "up next" pill: shows today's progress and the next task; pulses with a one-tap link after a mark.
  var pill = null, pillDismissed = false, lastMarks = -1;
  function pillCss() {
    var c = document.createElement('style');
    c.textContent = '.rd-pill{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:900;max-width:min(560px,calc(100vw - 32px));display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px;border-radius:100px;background:#0f1117;color:#fff;font:600 13px/1.3 inherit;font-family:inherit;box-shadow:0 8px 24px rgba(15,17,23,.25)}' +
      '.rd-pill[hidden]{display:none}.rd-pill span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.rd-pill a{flex:none;background:#3d7a4f;color:#fff;text-decoration:none;padding:7px 14px;border-radius:100px}' +
      '.rd-pill button{flex:none;background:none;border:0;color:#9ca3af;font-size:18px;line-height:1;cursor:pointer;padding:0 4px}' +
      '.rd-pill.pop{animation:rdpop .5s}@keyframes rdpop{50%{transform:translateX(-50%) scale(1.04)}}';
    document.head.appendChild(c);
  }
  function paintPill(afterMark) {
    if (!signedIn || pillDismissed) { if (pill) pill.hidden = true; return; }
    var n = R.nudgeFor(R.get());
    if (n.kind === 'start') { if (pill) pill.hidden = true; return; }
    if (!pill) {
      pillCss();
      pill = document.createElement('div'); pill.className = 'rd-pill'; pill.setAttribute('role', 'status');
      pill.innerHTML = '<span></span><a></a><button type="button" aria-label="Dismiss">\u00d7</button>';
      pill.querySelector('button').addEventListener('click', function () { pillDismissed = true; pill.hidden = true; });
      document.body.appendChild(pill);
    }
    pill.querySelector('span').textContent = (afterMark ? '\u2713 Saved. ' : '') + n.headline + (n.kind === 'continue' || n.kind === 'start_topic' ? ' \u00b7 ' + n.detail : '');
    var a = pill.querySelector('a'); a.textContent = n.cta + ' \u203a'; a.href = n.href;
    pill.hidden = false;
    if (afterMark) { pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop'); }
  }
  function paintAll() {
    Object.keys(cards).forEach(paint);
    var cnt = Object.keys(R.get().marks || {}).length;
    paintPill(lastMarks >= 0 && cnt > lastMarks);
    lastMarks = cnt;
  }

  function deepLink() {
    var p = new URLSearchParams(location.search); var q = p.get('q'), topic = p.get('topic');
    var h = /^#q(\d+)$/.exec(location.hash);                       // a topic page: /kotlin-interview-questions#q3
    if (h && window.DROIDLY_TOPIC) { q = h[1]; topic = window.DROIDLY_TOPIC; }
    if (!q || !topic) return;
    var c = cards[topic + ':' + q]; if (!c) return;
    if (typeof window.switchTopic === 'function') { try { window.switchTopic(topic); } catch (e) { /* paywall may intercept */ } }
    c.card.classList.add('open');
    bringIntoView(c.card);
  }
  // Scroll the card's top just below the sticky bars, once its answer has expanded. Cards above it can still
  // change height while they render (content-visibility), so check again a moment later and correct if needed.
  function topOffset() {
    var h = 0;
    document.querySelectorAll('nav, .tabs-wrapper, .content-toolbar').forEach(function (el) {
      var cs = getComputedStyle(el), r = el.getBoundingClientRect();
      if (!r.height) return;                                           // hidden on this screen size
      var bottom = cs.position === 'fixed' && r.top <= 1 ? r.bottom
        : cs.position === 'sticky' ? (parseFloat(cs.top) || 0) + r.height : 0;   // where it sits once stuck
      if (bottom > h) h = bottom;
    });
    return h + 12;
  }
  function bringIntoView(card) {
    function go(smooth) { window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - topOffset(), behavior: smooth ? 'smooth' : 'auto' }); }
    setTimeout(function () { go(true); }, 400);
    setTimeout(function () { var t = card.getBoundingClientRect().top; if (t < 0 || t > window.innerHeight * 0.4) go(false); }, 1400);
  }

  function start() {
    enhance();
    R.onChange(paintAll);
    function resync() { return R.sync().then(function (r) { signedIn = !!(r && r.ok); loadFailed = !!(r && !r.ok && r.reason !== 'signed-out'); lastMarks = Object.keys(R.get().marks || {}).length; paintAll(); var cbs = knownCbs; knownCbs = []; cbs.forEach(function (f) { f(); }); afterSync(false); }); }
    window.addEventListener('droidly:signed-in', function () { setTimeout(resync, 400); });
    R.sync().then(function (r) { signedIn = !!(r && r.ok); loadFailed = !!(r && !r.ok && r.reason !== 'signed-out'); lastMarks = Object.keys(R.get().marks || {}).length; paintAll(); var cbs = knownCbs; knownCbs = []; cbs.forEach(function (f) { f(); }); afterSync(true); });
    // a shared link to another question, opened while this topic page is already open
    window.addEventListener('hashchange', function () { if (window.DROIDLY_TOPIC && /^#q\d+$/.test(location.hash)) deepLink(); });
    // questions.html builds its own UI on load; deep-link after it settles.
    if (document.readyState === 'complete') setTimeout(deepLink, 300);
    else window.addEventListener('load', function () { setTimeout(deepLink, 300); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
