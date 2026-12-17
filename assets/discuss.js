/*!
 * Droidly discussions for articles and lessons: like, save, mark as read, real counts, and a comment thread.
 * Everything lives in Supabase (see supabase/migrations/20261217000000_discussions.sql); nothing is kept in the browser.
 * Reading is open to everyone; liking, saving and commenting need sign-in.
 * Usage: <script src="/assets/discuss.js" data-page="sysdesign_payment" defer></script>
 */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://dquheflcmcppldrnckzf.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';

  var SERIES = {
    sysdesign: { label: 'System design', items: [
      ['sysdesign_chat_hi_style', 'Design a Chat App'], ['sysdesign_instafeed', 'Design an Instagram-Style Feed'],
      ['sysdesign_payment', 'Design a Payment System'], ['sysdesign_ecommerce', 'Design an E-commerce App'],
      ['sysdesign_ridesharing', 'Design a Ride-Sharing App'], ['sysdesign_videostreaming', 'Design a Video Streaming App'],
      ['sysdesign_mapslocation', 'Design a Maps and Navigation App'], ['sysdesign_offlinenews', 'Design an Offline-First News App'],
      ['sysdesign_pushnotif', 'Design a Push Notification System'], ['sysdesign_filedownload', 'Design a File Download Manager'],
      ['sysdesign_imageloader', 'Design an Image Loading Library'], ['sysdesign_networkingsdk', 'Design a Networking SDK'],
      ['sysdesign_analyticsdk', 'Design an Analytics SDK']] },
    concept: { label: 'Concept lessons', items: [
      ['concept_kotlin', 'Kotlin: Interview Deep Dive'], ['concept_coroutines', 'Coroutines & Flow'],
      ['concept_android_fundamentals', 'Core Android Fundamentals'], ['concept_compose', 'Jetpack Compose'],
      ['concept_mvvm', 'MVVM Architecture'], ['concept_di', 'Dependency Injection & Hilt'],
      ['concept_room', 'Room & SQLite'], ['concept_networking', 'OkHttp & Networking'],
      ['concept_recyclerview', 'RecyclerView'], ['concept_workmanager', 'WorkManager, JobScheduler & AlarmManager']] }
  };

  var me = document.currentScript;
  var PAGE = (me && me.getAttribute('data-page')) || location.pathname.replace(/^\/+|\.html$|\/+$/g, '');
  if (!/^[a-z0-9_-]{2,80}$/.test(PAGE)) return;
  var main = document.querySelector('main.content') || document.querySelector('main');
  if (!main || !window.supabase || !window.supabase.createClient) return;

  var db = window.DroidlyDb || window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  var user = null, sum = null, list = [], sort = 'top', replyTo = null, editing = null, busy = false;

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(n, p) { try { window.gtag && gtag('event', n, Object.assign({ page: PAGE }, p || {})); } catch (e) { /* ignore */ } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function rpc(fn, args) {
    return db.rpc(fn, args || {}).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function errText(e) {
    var m = (e && (e.message || e.error_description)) || '';
    return /sign in/.test(m) ? 'Please log in first.' : /too many|empty|too long|characters/.test(m) ? m.charAt(0).toUpperCase() + m.slice(1) + '.' : 'Something went wrong. Please try again.';
  }
  function toast(msg) {
    var t = document.querySelector('.dz-toast') || document.body.appendChild(el('div', 'dz-toast'));
    t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function compact(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(n); }
  function ago(iso) {
    var s = Math.max(1, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'just now';
    var m = s / 60, h = m / 60, d = h / 24;
    if (m < 60) return Math.floor(m) + 'm ago';
    if (h < 24) return Math.floor(h) + 'h ago';
    if (d < 7) return Math.floor(d) + 'd ago';
    try { return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d > 300 ? 'numeric' : undefined }); } catch (e) { return ''; }
  }
  function initials(n) { return String(n || '?').split(/\s+/).filter(Boolean).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase() || '?'; }
  var TINTS = [['#d9ecdf', '#1d3f2a'], ['#e0eaff', '#2d3a8c'], ['#fdead7', '#93370d'], ['#f4ebff', '#53389e'], ['#d1fadf', '#05603a'], ['#fef0c7', '#93370d']];
  function avatar(name, url, size) {
    var h = 0; String(name).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    var t = TINTS[h % TINTS.length];
    return '<span class="dz-av" style="width:' + size + 'px;height:' + size + 'px;background:' + t[0] + ';color:' + t[1] + '">' + esc(initials(name)) +
      (url && /^https:\/\//.test(url) ? '<img src="' + esc(url) + '" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">' : '') + '</span>';
  }
  // Plain text with `code`, ```blocks```, links and line breaks. Everything is escaped first.
  function format(text) {
    var parts = String(text).split(/```/), out = '';
    parts.forEach(function (p, i) {
      if (i % 2) { out += '<pre><code>' + esc(p.replace(/^[a-z]*\n/i, '').replace(/\n$/, '')) + '</code></pre>'; return; }
      var h = esc(p).replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]])/g, '<a href="$1" rel="nofollow ugc noopener" target="_blank">$1</a>');
      h.split(/\n{2,}/).forEach(function (para) { if (para.trim()) out += '<p>' + para.trim().replace(/\n/g, '<br>') + '</p>'; });
    });
    return out;
  }
  function signIn(why) {
    track('discuss_signin_prompt', { why: why });
    if (typeof window.openAuthModal === 'function') window.openAuthModal('signin');
    else location.href = '/?auth=signin&return=' + encodeURIComponent(PAGE);
  }

  var I = {
    heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    chat: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.9-.9L3 20l1.1-4.4A8.4 8.4 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/></svg>',
    save: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    eye: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    up: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    arrow: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>'
  };

  /* ---------- page furniture ---------- */
  var anchor = main.querySelector('.article-meta-row, .article-meta-strip') || main.querySelector('.article-desc, .article-subtitle') || main.querySelector('h1');
  var bar = el('div', 'dz-bar'); bar.setAttribute('aria-label', 'Article actions'); bar.hidden = true;
  var slot = document.querySelector('.ar-slot');   // article pages: the bar sits at the top of the reading column
  if (slot) slot.appendChild(bar); else if (anchor) anchor.insertAdjacentElement('afterend', bar);

  var dock = el('div', 'dz-dock'); dock.setAttribute('aria-label', 'Article actions'); dock.hidden = true;
  document.body.appendChild(dock);

  var series = SERIES[PAGE.split('_')[0]], pos = -1;
  if (series) series.items.forEach(function (x, i) { if (x[0] === PAGE) pos = i; });

  var finish = el('section', 'dz-finish'); finish.hidden = true;
  var thread = el('section', 'dz'); thread.id = 'discussion'; thread.hidden = true;
  main.appendChild(finish); main.appendChild(thread);

  /* ---------- rendering ---------- */
  function btn(cls, icon, label, on, aria) {
    return '<button type="button" class="dz-btn ' + cls + (on ? ' on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + esc(aria || label) + '">' + icon + '<span>' + label + '</span></button>';
  }
  function renderBar() {
    if (!sum) return;
    var n = sum.comments;
    bar.innerHTML = btn('dz-like', I.heart, sum.likes ? compact(sum.likes) : 'Like', sum.liked, sum.liked ? 'Unlike' : 'Like this') +
      '<a class="dz-btn dz-go" href="#discussion">' + I.chat + '<span>' + (n ? compact(n) + (n === 1 ? ' comment' : ' comments') : 'Discuss') + '</span></a>' +
      btn('dz-save', I.save, sum.saved ? 'Saved' : 'Save', sum.saved) +
      (sum.views7 >= 10 ? '<span class="dz-stat" title="Views in the last 7 days">' + I.eye + '<span>' + compact(sum.views7) + ' views this week</span></span>' : '') +
      (sum.read ? '<span class="dz-stat dz-done">' + I.check + '<span>Read</span></span>' : '');
    dock.innerHTML = btn('dz-like', I.heart, compact(sum.likes), sum.liked, sum.liked ? 'Unlike' : 'Like this') +
      '<a class="dz-btn dz-go" href="#discussion" aria-label="Go to discussion">' + I.chat + '<span>' + compact(n) + '</span></a>' +
      btn('dz-save', I.save, '', sum.saved, sum.saved ? 'Remove from saved' : 'Save for later') +
      '<span class="dz-sep"></span><button type="button" class="dz-btn dz-top" aria-label="Back to top">' + I.up + '</button>';
    bar.hidden = false;
  }

  function renderFinish() {
    if (!sum) return;
    var next = series && pos >= 0 ? series.items[(pos + 1) % series.items.length] : null;
    finish.innerHTML = '<div class="dz-fin-l"><h3>' + (sum.read ? 'You finished this one' : 'Finished reading?') + '</h3><p>' +
      (sum.read ? 'It shows as read on your profile.' : 'Mark it as read to keep track of what you have covered.') + '</p>' +
      '<div class="dz-fin-acts">' + (sum.read
        ? '<button type="button" class="dz-pill on dz-read">' + I.check + '<span>Read</span></button><button type="button" class="dz-link dz-unread">Mark as unread</button>'
        : '<button type="button" class="dz-pill dz-read">' + I.check + '<span>Mark as read</span></button>') +
      btn('dz-like', I.heart, sum.liked ? 'Liked' : 'Like', sum.liked, sum.liked ? 'Unlike' : 'Like this') + '</div></div>' +
      (next ? '<a class="dz-next" href="/' + next[0] + '"><small>Next in ' + esc(series.label.toLowerCase()) + '</small><b>' + esc(next[1]) + '</b><span class="dz-next-ic">' + I.arrow + '</span></a>' : '');
    finish.hidden = false;
  }

  function sorted() {
    var tops = list.filter(function (c) { return !c.parent_id; });
    tops.sort(sort === 'top'
      ? function (a, b) { return (b.likes + replies(b).length) - (a.likes + replies(a).length) || (a.created_at < b.created_at ? 1 : -1); }
      : function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
    return tops;
  }
  function replies(c) { return list.filter(function (r) { return r.parent_id === c.id; }); }

  function composer(kind, id, value) {
    var ph = kind === 'reply' ? 'Write a reply' : kind === 'edit' ? '' : 'Ask a question or share how you would answer this in an interview';
    return '<form class="dz-form dz-form-' + kind + '" data-kind="' + kind + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' +
      (kind === 'new' ? avatar(user ? nameOf(user) : '?', user && avatarOf(user), 36) : '') +
      '<div class="dz-form-in"><textarea name="body" rows="' + (kind === 'new' ? 3 : 2) + '" maxlength="4000" placeholder="' + esc(ph) + '" aria-label="' + esc(ph || 'Edit comment') + '">' + esc(value || '') + '</textarea>' +
      '<div class="dz-form-f"><span class="dz-hint">Use `backticks` for code</span><span class="dz-form-b">' +
      (kind !== 'new' ? '<button type="button" class="dz-link dz-cancel">Cancel</button>' : '') +
      '<button type="submit" class="dz-post">' + (kind === 'edit' ? 'Save' : kind === 'reply' ? 'Reply' : 'Post') + '</button></span></div></div></form>';
  }

  function commentHtml(c, isReply) {
    var acts = '';
    if (!c.deleted) {
      acts += '<button type="button" class="dz-act dz-clike' + (c.liked ? ' on' : '') + '" data-id="' + c.id + '" aria-pressed="' + c.liked + '" aria-label="Like comment">' + I.heart + '<span>' + (c.likes || '') + '</span></button>';
      acts += '<button type="button" class="dz-act dz-reply" data-id="' + (isReply ? c.parent_id : c.id) + '">Reply</button>';
      if (c.mine) acts += '<button type="button" class="dz-act dz-edit" data-id="' + c.id + '">Edit</button><button type="button" class="dz-act dz-del" data-id="' + c.id + '">Delete</button>';
      else if (user) acts += '<button type="button" class="dz-act dz-report" data-id="' + c.id + '"' + (c.reported ? ' disabled' : '') + '>' + (c.reported ? 'Reported' : 'Report') + '</button>';
      if (sum && sum.admin) acts += '<button type="button" class="dz-act dz-hide" data-id="' + c.id + '" data-hidden="' + (c.hidden ? 1 : 0) + '">' + (c.hidden ? 'Unhide' : 'Hide') + '</button>';
    }
    var body = c.deleted ? '<p class="dz-gone">This comment was deleted.</p>'
      : editing === c.id ? composer('edit', c.id, c.body) : '<div class="dz-body">' + format(c.body) + '</div>';
    return '<article class="dz-c' + (isReply ? ' dz-r' : '') + (c.hidden ? ' dz-hidden' : '') + '" id="c-' + c.id + '">' +
      (c.deleted ? '<span class="dz-av dz-av-x" style="width:' + (isReply ? 28 : 36) + 'px;height:' + (isReply ? 28 : 36) + 'px"></span>' : avatar(c.author, c.avatar, isReply ? 28 : 36)) +
      '<div class="dz-c-in"><div class="dz-c-h">' + (c.deleted ? '' : '<b>' + esc(c.author) + '</b>' + (c.by_team ? '<span class="dz-team">Droidly</span>' : '')) +
      '<time datetime="' + esc(c.created_at) + '">' + ago(c.created_at) + (c.edited_at && !c.deleted ? ' · edited' : '') + '</time>' +
      (c.hidden ? '<span class="dz-flag">Hidden</span>' : '') + '</div>' + body +
      (editing === c.id ? '' : '<div class="dz-acts">' + acts + '</div>') + '</div></article>';
  }

  function renderThread() {
    if (!sum) return;
    var n = sum.comments, tops = sorted();
    var head = '<div class="dz-h"><h2>Discussion' + (n ? ' <span class="dz-n">' + n + '</span>' : '') + '</h2>' +
      (tops.length > 1 ? '<div class="dz-sort" role="group" aria-label="Sort comments"><button type="button" data-sort="top" aria-pressed="' + (sort === 'top') + '">Top</button><button type="button" data-sort="new" aria-pressed="' + (sort === 'new') + '">Newest</button></div>' : '') + '</div>' +
      '<p class="dz-sub">Stuck on something here, or answered it differently in a real interview? Ask and discuss with other Android developers.</p>';
    var form = user ? composer('new') :
      '<div class="dz-gate">' + avatar('?', null, 36) + '<div><b>Join the discussion</b><span>Log in to ask questions, reply and like comments. Reading is open to everyone.</span></div><button type="button" class="dz-post dz-login">Log in</button></div>';
    var body = tops.length ? tops.map(function (c) {
      var rs = replies(c);
      return '<div class="dz-t">' + commentHtml(c, false) +
        (rs.length || replyTo === c.id ? '<div class="dz-rs">' + rs.map(function (r) { return commentHtml(r, true); }).join('') +
          (replyTo === c.id ? composer('reply', c.id) : '') + '</div>' : '') + '</div>';
    }).join('') : '<div class="dz-empty">' + I.chat + '<b>No questions yet</b><span>Be the first to ask something about this ' + (PAGE.indexOf('sysdesign') === 0 ? 'design' : 'lesson') + '.</span></div>';
    thread.innerHTML = head + form + '<div class="dz-list">' + body + '</div>';
    thread.hidden = false;
  }

  function renderAll() { renderBar(); renderFinish(); renderThread(); }

  function nameOf(u) { var m = u.user_metadata || {}; return (m.full_name || m.name || (u.email || '').split('@')[0] || 'You').trim(); }
  function avatarOf(u) { var m = u.user_metadata || {}; return m.avatar_url || m.picture || ''; }

  /* ---------- data ---------- */
  function loadAll() {
    return Promise.all([rpc('page_summary', { p_page: PAGE }), rpc('page_comments', { p_page: PAGE })])
      .then(function (r) { sum = r[0]; list = r[1] || []; renderAll(); })
      .catch(function () { /* tables not there yet, or offline: keep the page as it is */ });
  }
  function refreshComments() {
    return Promise.all([rpc('page_summary', { p_page: PAGE }), rpc('page_comments', { p_page: PAGE })])
      .then(function (r) { sum = r[0]; list = r[1] || []; renderAll(); });
  }

  function toggle(fn, key, countKey, evt) {
    if (!user) return signIn(evt);
    if (busy) return; busy = true;
    // Show the change at once, then settle on what the server says.
    var was = sum[key]; sum[key] = !was; if (countKey) sum[countKey] += was ? -1 : 1; renderBar(); renderFinish();
    rpc(fn, { p_page: PAGE }).then(function (s) { sum = s; track(evt, { on: !was }); })
      .catch(function (e) { sum[key] = was; if (countKey) sum[countKey] += was ? 1 : -1; toast(errText(e)); })
      .then(function () { busy = false; renderBar(); renderFinish(); });
  }

  /* ---------- events ---------- */
  function onClick(e) {
    var t = e.target.closest('button, a.dz-go'); if (!t) return;
    var c = t.classList;
    if (c.contains('dz-like') && !c.contains('dz-clike')) {
      toggle('toggle_page_like', 'liked', 'likes', 'article_like');
      if (user && sum.liked) { t.classList.add('pop'); setTimeout(function () { t.classList.remove('pop'); }, 400); }
    }
    else if (c.contains('dz-save')) { toggle('toggle_page_save', 'saved', null, 'article_save'); if (user) toast(sum.saved ? 'Saved. Find it on your profile.' : 'Removed from saved'); }
    else if (c.contains('dz-read')) { if (!sum.read) setRead(true); }
    else if (c.contains('dz-unread')) setRead(false);
    else if (c.contains('dz-top')) window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (c.contains('dz-go')) { e.preventDefault(); thread.scrollIntoView({ behavior: 'smooth' }); var ta = thread.querySelector('.dz-form-new textarea'); if (ta) setTimeout(function () { ta.focus({ preventScroll: true }); }, 450); }
  }
  function setRead(v) {
    if (!user) return signIn('read');
    rpc('set_page_read', { p_page: PAGE, p_read: v }).then(function (s) { sum = s; renderBar(); renderFinish(); if (v) toast('Marked as read'); track('article_read', { on: v }); })
      .catch(function (e) { toast(errText(e)); });
  }
  bar.addEventListener('click', onClick); dock.addEventListener('click', onClick); finish.addEventListener('click', onClick);

  thread.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var c = t.classList, id = t.getAttribute('data-id');
    if (t.getAttribute('data-sort')) { sort = t.getAttribute('data-sort'); renderThread(); return; }
    if (c.contains('dz-login')) return signIn('comment');
    if (c.contains('dz-cancel')) { replyTo = null; editing = null; renderThread(); return; }
    if (c.contains('dz-reply')) {
      if (!user) return signIn('reply');
      replyTo = id; editing = null; renderThread();
      var f = thread.querySelector('.dz-form-reply textarea'); if (f) f.focus(); return;
    }
    if (c.contains('dz-edit')) { editing = id; replyTo = null; renderThread(); var g = thread.querySelector('.dz-form-edit textarea'); if (g) { g.focus(); g.setSelectionRange(g.value.length, g.value.length); } return; }
    if (c.contains('dz-clike')) {
      if (!user) return signIn('comment_like');
      var x = list.filter(function (k) { return k.id === id; })[0]; if (!x) return;
      x.liked = !x.liked; x.likes += x.liked ? 1 : -1; renderThread();
      rpc('toggle_comment_like', { p_id: id }).catch(function (err) { x.liked = !x.liked; x.likes += x.liked ? 1 : -1; renderThread(); toast(errText(err)); });
      return;
    }
    if (c.contains('dz-del')) {
      if (!window.confirm('Delete this comment? This cannot be undone.')) return;
      rpc('delete_comment', { p_id: id }).then(refreshComments).then(function () { toast('Comment deleted'); }).catch(function (err) { toast(errText(err)); });
      return;
    }
    if (c.contains('dz-report')) {
      rpc('report_comment', { p_id: id, p_reason: null }).then(function () {
        list.forEach(function (k) { if (k.id === id) k.reported = true; }); renderThread(); toast('Thanks. We will take a look.'); track('comment_report');
      }).catch(function (err) { toast(errText(err)); });
      return;
    }
    if (c.contains('dz-hide')) {
      rpc('set_comment_hidden', { p_id: id, p_hidden: t.getAttribute('data-hidden') !== '1' }).then(refreshComments).catch(function (err) { toast(errText(err)); });
    }
  });

  thread.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, kind = f.getAttribute('data-kind'), id = f.getAttribute('data-id'), ta = f.querySelector('textarea');
    var body = ta.value.trim(); if (body.length < 2) { ta.focus(); return; }
    var b = f.querySelector('.dz-post'); b.disabled = true; b.textContent = kind === 'edit' ? 'Saving' : 'Posting';
    var job = kind === 'edit' ? rpc('edit_comment', { p_id: id, p_body: body })
      : rpc('add_comment', { p_page: PAGE, p_body: body, p_parent: kind === 'reply' ? id : null });
    job.then(function (newId) {
      track(kind === 'edit' ? 'comment_edit' : kind === 'reply' ? 'comment_reply' : 'comment_post');
      replyTo = null; editing = null;
      if (kind === 'new') sort = 'new';
      return refreshComments().then(function () {
        var n = typeof newId === 'string' && document.getElementById('c-' + newId);
        if (n) { n.classList.add('dz-fresh'); n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      });
    }).catch(function (err) { toast(errText(err)); b.disabled = false; b.textContent = kind === 'edit' ? 'Save' : kind === 'reply' ? 'Reply' : 'Post'; });
  });
  // Cmd/Ctrl + Enter posts.
  thread.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.tagName === 'TEXTAREA') { e.preventDefault(); e.target.form.requestSubmit(); }
  });

  // The floating dock shows once the top action bar has scrolled away, and hides at the discussion.
  if ('IntersectionObserver' in window) {
    var barOut = false, atEnd = false;
    var upd = function () { dock.hidden = !sum; dock.classList.toggle('show', !!sum && barOut && !atEnd); };
    // Minimal article layout keeps the buttons in the author row at the end, so the dock follows the page header instead.
    var watch = document.querySelector('.ar-min .ar-head') || bar;
    new IntersectionObserver(function (es) { barOut = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; upd(); }).observe(watch);
    new IntersectionObserver(function (es) { atEnd = es[0].isIntersecting || es[0].boundingClientRect.top < 0; upd(); }, { rootMargin: '0px 0px -30% 0px' }).observe(finish);
  }

  /* ---------- start ---------- */
  db.auth.getSession().then(function (r) { user = r.data && r.data.session ? r.data.session.user : null; })
    .catch(function () { user = null; })
    .then(function () {
      loadAll().then(function () { if (sum) rpc('track_view', { p_page: PAGE }).catch(function () {}); });
      if (location.hash.indexOf('#c-') === 0 || location.hash === '#discussion') setTimeout(function () { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }, 600);
    });
  db.auth.onAuthStateChange(function (ev, session) {
    var u = session ? session.user : null;
    if ((u && u.id) === (user && user.id)) return;
    user = u; if (sum) refreshComments().catch(function () {});
  });
})();
