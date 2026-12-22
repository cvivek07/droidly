/*!
 * Droidly site navigation: the same top links, "Browse" menu and phone menu on every page.
 * Include once per page: <script src="/assets/site-nav.js" defer></script>
 * Also adds the Untitled UI header buttons ("Log in" + "Start free"); styles live in uui-site.css.
 * Works with each page's own <nav> markup: it fills the page's link row (.nav-center / .qn-links / .tp-links,
 * or adds one) and appends the menu. Same on every page, the homepage included.
 * To add or rename a link, change the lists below.
 */
(function () {
  'use strict';
  var nav = document.querySelector('nav.tp-nav, nav.top, body > nav');
  if (!nav || nav.querySelector('.snav-browse')) return;
  var back = nav.querySelector('.btn-back'); if (back) back.remove();   // legal pages: same header as everywhere else
  nav.classList.add('snav-bar');

  // ---- account area: the same on every page ----
  // Pages with their own sign-in code (homepage, app pages, articles) keep it. Pages without it (topic pages,
  // machine coding problems, legal pages) get the same "Log in / Start free" buttons and account menu here.
  // Signed-in state comes from the session Supabase saves for this site (the only thing kept in the browser);
  // supabase-js and the sign-in dialog load only when someone clicks "Log in" or "Log out".
  var SB_KEY = 'sb-dquheflcmcppldrnckzf-auth-token';
  var SB_URL = 'https://dquheflcmcppldrnckzf.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';
  nav.querySelectorAll('.tp-cta').forEach(function (n) { n.remove(); });
  var acct = nav.querySelector('.nav-right');
  if (!acct || !acct.querySelector('.btn-nav, .nav-user')) {
    if (!acct) { acct = document.createElement('div'); acct.className = 'nav-right'; nav.appendChild(acct); }
    acct.classList.add('snav-auth');
    acct.innerHTML =
      '<button class="btn-nav" type="button">Log in</button>' +
      '<div class="nav-user" tabindex="0" style="display:none"><div class="nav-avatar">?</div><span class="nav-user-name"></span><span class="nav-caret">▾</span>' +
      '<div class="user-dropdown"><div class="user-dropdown-email"></div><div class="user-dropdown-item danger">Log out</div></div></div>';
    var aIn = acct.querySelector('.btn-nav'), aUser = acct.querySelector('.nav-user');
    var loadJs = function (src) {
      return new Promise(function (ok, bad) {
        if (document.querySelector('script[src^="' + src.split('?')[0] + '"]')) return ok();
        var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
      });
    };
    var loadSb = function () { return window.supabase && window.supabase.createClient ? Promise.resolve() : loadJs('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'); };
    var client = function () { return window.DroidlyDb || (window.DroidlyDb = window.supabase.createClient(SB_URL, SB_ANON)); };
    var render = function () {
      var u = null; try { var j = JSON.parse(localStorage.getItem(SB_KEY) || 'null'); u = j && j.user; } catch (e) { u = null; }
      aIn.style.display = u ? 'none' : '';
      aUser.style.display = u ? 'flex' : 'none';
      if (!u) return;
      var md = u.user_metadata || {}, name = (md.full_name || md.name || (u.email || '').split('@')[0] || '').trim();
      aUser.querySelector('.nav-user-name').textContent = name;
      aUser.querySelector('.nav-avatar').textContent = (name.split(/\s+/).filter(Boolean).map(function (x) { return x[0]; }).join('').slice(0, 2) || '?').toUpperCase();
      aUser.querySelector('.user-dropdown-email').textContent = u.email || '';
      if (!window.__udmLoaded) { window.__udmLoaded = 1; loadJs('/assets/user-menu.js?v=3b158286'); }   // version kept current by tools/version_assets.py
    };
    render();
    aIn.addEventListener('click', function () {
      aIn.disabled = true;
      loadSb().then(function () { return loadJs('/assets/auth-dialog.js?v=4511b770'); })
        .then(function () { aIn.disabled = false; window.openAuthModal('signin'); })
        .catch(function () { aIn.disabled = false; location.href = '/roadmap'; });
    });
    window.addEventListener('droidly:signed-in', render);
    acct.querySelector('.danger').addEventListener('click', function () {
      loadSb().then(function () { return client().auth.signOut(); })
        .catch(function () { try { localStorage.removeItem(SB_KEY); } catch (e) { /* ignore */ } })
        .then(function () { location.reload(); });
    });
    // back from Google sign-in on one of these pages: let supabase-js read the session from the address
    if (/access_token=|[?&#]code=/.test(location.hash + location.search)) {
      loadSb().then(function () { return client().auth.getSession(); }).then(function () {
        history.replaceState(null, '', location.pathname); render();
      }).catch(function () { /* stay signed out */ });
    }
  }

  var TOP = [
    ['/questions', 'Questions', '600+ with answers', /^\/questions/],
    ['/roadmap', 'Roadmap', 'Your topic-by-topic plan', /^\/roadmap/],
    ['/practice', 'Practice', '5 questions a day from your weak topics', /^\/practice/],
    ['/machine-coding/', 'Machine coding', 'Kotlin problems with tests you can run', /^\/machine[-_]coding/]
  ];
  var TOPICS = [
    ['kotlin', 'Kotlin'], ['kotlin-coroutines', 'Coroutines'], ['kotlin-flow', 'Flow'], ['jetpack-compose', 'Jetpack Compose'],
    ['android-fundamentals', 'Android fundamentals'], ['android-architecture', 'Architecture'], ['hilt-dagger', 'Hilt and Dagger'],
    ['android-room-datastore', 'Room and DataStore'], ['android-networking', 'Networking'], ['android-performance', 'Performance'],
    ['gradle-android-build', 'Gradle and build'], ['android-system-design', 'System design'], ['android-developer-behavioral', 'Behavioral']
  ];
  var CONCEPTS = [
    ['/concept_kotlin', 'Kotlin'],
    ['/concept_coroutines', 'Coroutines and Flow'],
    ['/concept_compose', 'Jetpack Compose'],
    ['/concept_mvvm', 'MVVM'],
    ['/concept_di', 'Hilt and DI'],
    ['/concept_room', 'Room and SQLite'],
    ['/concept_networking', 'Networking'],
    ['/concept_recyclerview', 'RecyclerView'],
    ['/concept_workmanager', 'WorkManager'],
    ['/concept_android_fundamentals', 'Android fundamentals']
  ];
  var LEVELS = [
    ['/android-interview-questions-for-freshers', 'Freshers', '0–2 years'],
    ['/android-interview-questions-for-experienced', 'Experienced', '2–5 years'],
    ['/senior-android-interview-questions', 'Senior', '5+ years']
  ];

  var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function here(href) { return path === href || path === href.replace(/\/$/, ''); }

  // ---- styles (scoped to .snav-*) ----
  var css = document.createElement('style');
  css.textContent =
    '.snav-links.snav-new{display:flex;align-items:center;gap:4px}' +
    '.snav-links a.snav-a,.snav-links button.snav-a{color:#14171f;text-decoration:none;font-size:14.5px;font-weight:600;padding:8px 12px;border-radius:10px;white-space:nowrap}' +
    '.snav-links a.snav-a:hover,.snav-links button.snav-a:hover{background:rgba(61,122,79,.08);color:#2e6040}' +
    '.snav-links a.snav-on{color:#2e6040 !important;background:rgba(46,96,64,.08);border-radius:10px}' +
    '.snav-browse{background:none;border:0;font:inherit;cursor:pointer;display:inline-flex !important;align-items:center;gap:4px}' +
    '.snav-browse svg{transition:transform .2s}.snav-browse[aria-expanded="true"] svg{transform:rotate(180deg)}' +
    '.snav-burger{display:none;align-items:center;justify-content:center;width:42px;height:42px;margin-left:auto;margin-right:8px;flex:none;border:0;border-radius:12px;background:transparent;color:#0f1117;cursor:pointer}' +
    '.snav-burger:hover{background:rgba(61,122,79,.08)}' +
    '.snav-burger path{transition:transform .2s,opacity .2s;transform-origin:12px 12px}' +
    '.snav-burger[aria-expanded="true"] .l1{transform:translateY(5px) rotate(45deg)}.snav-burger[aria-expanded="true"] .l2{opacity:0}.snav-burger[aria-expanded="true"] .l3{transform:translateY(-5px) rotate(-45deg)}' +
    '.snav-panel{position:fixed;z-index:1000;background:#fff;border:1px solid #e5e5e5;border-radius:16px;box-shadow:0 12px 16px -4px rgba(0,0,0,.08),0 4px 6px -2px rgba(0,0,0,.03);overflow-y:auto;font-family:Inter,system-ui,sans-serif;text-align:left;-webkit-font-smoothing:antialiased}' +
    '.snav-panel[hidden]{display:none}' +
    '.snav-panel a{text-decoration:none}' +
    '.snav-panel .snav-ic{width:20px;height:20px;flex:none;color:#2e6040;fill:none;stroke:currentColor}' +
    '.snav-panel .snav-main{display:flex;flex-direction:column;padding:12px 12px 4px}' +
    '.snav-panel .snav-main a{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:8px;color:#171717}' +
    '.snav-panel .snav-main a b{display:block;font-size:16px;line-height:24px;font-weight:600}' +
    '.snav-panel .snav-main a small{display:block;font-size:14px;line-height:20px;color:#525252}' +
    '.snav-panel .snav-main a .snav-ic{margin-top:2px}' +
    '.snav-panel .snav-cols{display:grid;grid-template-columns:1fr;gap:8px;padding:12px}' +
    '.snav-panel .snav-col{padding:12px}' +
    '.snav-panel .snav-head{display:flex;gap:12px;align-items:flex-start;padding:0 0 12px;margin:0 0 8px;border-bottom:1px solid #f5f5f5}' +
    '.snav-panel .snav-head b{display:block;font-size:14px;line-height:20px;font-weight:600;color:#171717}' +
    '.snav-panel .snav-head small{display:block;font-size:14px;line-height:20px;color:#525252}' +
    '.snav-panel .snav-list{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;padding-left:32px}' +
    '.snav-panel .snav-list a{display:block;padding:6px 8px;margin-left:-8px;white-space:nowrap;border-radius:6px;font-size:14px;line-height:20px;font-weight:500;color:#404040}' +
    '.snav-panel .snav-list.lv{grid-template-columns:1fr}' +
    '.snav-panel .snav-list.lv a span{display:block;font-weight:400;color:#737373}' +
    '.snav-panel .snav-list a:hover,.snav-panel .snav-main a:hover{background:#fafafa;color:#171717}' +
    '.snav-panel a[aria-current="page"]{color:#254f35 !important;background:#eef6f1 !important}' +
    '.snav-panel .snav-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 24px;padding:16px 24px;background:#fafafa;border-top:1px solid #e5e5e5}' +
    '.snav-panel .snav-foot span{font-size:14px;line-height:20px;color:#525252}' +
    '.snav-panel .snav-foot a{display:inline-flex;align-items:center;gap:6px;font-size:14px;line-height:20px;font-weight:600;color:#254f35}' +
    '.snav-panel .snav-foot a .snav-ic{width:16px;height:16px}' +
    '.snav-panel .snav-foot div{display:flex;flex-wrap:wrap;gap:8px 24px}' +
    '@media (min-width:901px){.snav-panel .snav-main{display:none}.snav-panel .snav-cols{grid-template-columns:1.4fr 1.4fr .9fr;gap:0;padding:16px 12px}.snav-panel .snav-col+.snav-col{border-left:1px solid #f5f5f5}}' +
    '@media (max-width:900px){nav .snav-links{display:none !important}.snav-burger{display:inline-flex}.snav-panel{left:12px !important;right:12px;width:auto !important}.snav-panel .snav-cols{padding:0 12px 12px}.snav-panel .snav-col{padding:12px 12px 4px;border-top:1px solid #f5f5f5}}' +
    '@media (max-width:420px){.snav-panel .snav-list{grid-template-columns:1fr}}' +
    // one header for every page (Untitled UI header navigation): full width, 72px tall, logo left, links centred, account right
    'html body nav.snav-bar{height:72px !important;min-height:72px !important;max-width:none !important;width:100% !important;box-sizing:border-box !important;margin:0 !important;padding:0 40px !important;background:#fff !important;border:0 !important;border-bottom:1px solid #f5f5f5 !important;border-radius:0 !important;box-shadow:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;display:flex !important;align-items:center !important;gap:12px !important;font-family:Inter,system-ui,sans-serif}' +
    'html body nav.snav-bar::before{display:none !important}' +
    'html body nav.snav-bar .logo,html body nav.snav-bar .tp-logo{display:inline-flex !important;align-items:baseline !important;gap:10px;margin:0 !important;font-family:\'Plus Jakarta Sans\',Inter,system-ui,sans-serif !important;font-size:24px !important;font-weight:800 !important;letter-spacing:-.04em !important;color:#171717 !important;text-decoration:none !important;white-space:nowrap}' +
    'html body nav.snav-bar .logo .logo-mark{display:contents !important}html body nav.snav-bar .logo img,html body nav.snav-bar .tp-logo img{height:29px !important;width:auto !important;flex:none;position:relative;top:2px}' +
    'html body nav.snav-bar .snav-links{align-items:center !important;gap:4px !important;margin:0 !important;padding:0 !important;position:static !important;transform:none !important;left:auto !important;flex:none !important}' +
    'html body nav.snav-bar .snav-links a,html body nav.snav-bar .snav-links button{font-family:Inter,system-ui,sans-serif !important;font-size:16px !important;line-height:24px !important;font-weight:500 !important;color:#525252 !important;background:none !important;padding:8px 12px !important;border-radius:8px !important;text-decoration:none !important;white-space:nowrap;transition:background .15s,color .15s}' +
    'html body nav.snav-bar .snav-links a:hover,html body nav.snav-bar .snav-links button:hover,html body nav.snav-bar .snav-links button[aria-expanded=true]{color:#171717 !important;background:#f5f5f5 !important}' +
    'html body nav.snav-bar .snav-links a[aria-current]{color:#171717 !important;font-weight:600 !important;background:#f5f5f5 !important}' +
    'html body nav.snav-bar .snav-browse{gap:8px}html body nav.snav-bar .snav-browse svg{width:20px;height:20px;stroke-width:2;color:#a3a3a3}' +
    'html body nav.snav-bar .nav-right{display:flex !important;align-items:center !important;justify-content:flex-end;gap:12px !important;margin:0 !important}' +
    'html body nav.snav-bar .nav-user{position:relative;align-items:center;gap:8px !important;padding:0 !important;margin:0 !important;border:0 !important;background:none !important;cursor:pointer}' +
    'html body nav.snav-bar .nav-avatar{width:32px !important;height:32px !important;border-radius:50% !important;display:flex !important;align-items:center;justify-content:center;flex:none;background:#eef6f1 !important;color:#254f35 !important;font-size:14px !important;font-weight:600 !important;border:0 !important;box-shadow:0 0 0 1px #b5d8c1 inset !important;overflow:hidden}' +
    'html body nav.snav-bar .nav-user-name{font-size:14px !important;line-height:20px !important;font-weight:600 !important;color:#404040 !important;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis}' +
    'html body nav.snav-bar .snav-auth .user-dropdown{position:absolute;top:calc(100% + 10px);right:0;z-index:1001}' +
    'html body nav.snav-bar .nav-right .btn-nav{letter-spacing:normal !important;font-family:Inter,system-ui,sans-serif !important;font-size:14px !important;line-height:24px !important;font-weight:600 !important;color:#525252 !important;background:none !important;border:0 !important;box-shadow:none !important;padding:8px 14px !important;border-radius:8px !important;cursor:pointer}' +
    'html body nav.snav-bar .nav-right .btn-nav:hover{background:#fafafa !important;color:#262626 !important}' +
    'html body nav.snav-bar .nav-right .uui-start{display:inline-flex}html body nav.snav-bar .nav-right .uui-start,html body nav.snav-bar .nav-right #navStartBtn{align-items:center;font-family:Inter,system-ui,sans-serif !important;font-size:14px !important;line-height:24px !important;font-weight:600 !important;color:#fff !important;background:#2e6040;padding:8px 16px !important;border:0 !important;border-radius:8px !important;text-decoration:none;box-shadow:0 1px 2px rgba(10,13,18,.05),inset 0 -2px 0 rgba(10,13,18,.05),inset 0 0 0 1px rgba(10,13,18,.18)}' +
    'html body nav.snav-bar .nav-right .uui-start:hover,html body nav.snav-bar .nav-right #navStartBtn:hover{background:#254f35}' +
    '@media (min-width:901px){html body nav.snav-bar{display:grid !important;grid-template-columns:1fr auto 1fr;column-gap:32px !important}' +
    'html body nav.snav-bar>.logo,html body nav.snav-bar>.tp-logo{grid-column:1;justify-self:start}' +
    'html body nav.snav-bar>.snav-links{display:flex !important;grid-column:2;justify-self:center}' +
    'html body nav.snav-bar>.nav-right{grid-column:3;justify-self:end}}' +
    '@media (max-width:1200px) and (min-width:901px){html body nav.snav-bar{padding:0 24px !important;column-gap:24px !important}html body nav.snav-bar .snav-links{gap:24px !important}}' +
    '@media (max-width:900px){html body nav.snav-bar{padding:0 16px !important}html body nav.snav-bar .snav-links{display:none !important}html body nav.snav-bar .snav-burger{margin-left:auto}}' +
    '@media (max-width:480px){html body nav.snav-bar .uui-start,html body nav.snav-bar #navStartBtn{display:none !important}html body nav.snav-bar .nav-user-name{display:none}}';
  document.head.appendChild(css);

  // every account chip gets the same arrow (some pages left it out)
  nav.querySelectorAll('.nav-user').forEach(function (u) {
    if (u.querySelector('.nav-caret')) return;
    var c = document.createElement('span'); c.className = 'nav-caret'; c.textContent = '\u25BE';
    u.insertBefore(c, u.querySelector('.user-dropdown'));
  });

  // ---- top link row ----
  var box = nav.querySelector('.nav-center, .qn-links, .tp-links');
  if (!box) {
    box = document.createElement('div');
    var logo = nav.querySelector('.logo, .tp-logo');
    if (logo) logo.insertAdjacentElement('afterend', box); else nav.insertBefore(box, nav.firstChild);
    box.classList.add('snav-new');
  }
  var tpl = box.querySelector('a:not(.active):not(.on)') || box.querySelector('a');
  var cls = tpl ? tpl.className.replace(/\b(active|on)\b/g, '').trim() : 'snav-a';
  var onCls = box.querySelector('a.active') ? 'active' : box.querySelector('a.on') ? 'on' : 'snav-on';
  box.classList.add('snav-links');
  box.innerHTML = '';
  TOP.forEach(function (t) {
    var a = document.createElement('a');
    a.href = t[0]; a.textContent = t[1]; if (cls) a.className = cls;
    if (t[3].test(path)) { a.classList.add(onCls); a.setAttribute('aria-current', 'page'); }
    box.appendChild(a);
  });
  var browse = document.createElement('button');
  browse.type = 'button'; browse.className = (cls ? cls + ' ' : '') + 'snav-browse';
  browse.setAttribute('aria-expanded', 'false'); browse.setAttribute('aria-controls', 'snavPanel');
  browse.innerHTML = 'Browse <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  box.appendChild(browse);
  // Browse is a button: give it the same type as the page's own links.
  try {
    var ref = box.querySelector('a:not([aria-current])'), cs = ref && getComputedStyle(ref);
    if (cs) { browse.style.color = cs.color; browse.style.fontSize = cs.fontSize; browse.style.fontWeight = cs.fontWeight; browse.style.fontFamily = cs.fontFamily; browse.style.padding = cs.padding; }
  } catch (e) { /* keep the defaults */ }

  var burger = document.createElement('button');
  burger.type = 'button'; burger.className = 'snav-burger';
  burger.setAttribute('aria-label', 'Menu'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-controls', 'snavPanel');
  burger.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg>';
  var right = nav.querySelector('.nav-right, .tp-cta');
  if (right && right.parentNode === nav) nav.insertBefore(burger, right); else nav.appendChild(burger);

  // ---- header buttons (Untitled UI): "Log in" + green "Start free" ----
  var signIn = nav.querySelector('.btn-nav');
  if (signIn && /sign\s*in/i.test(signIn.textContent)) signIn.textContent = 'Log in';
  if (signIn && !nav.querySelector('.tp-cta, .uui-start, #navStartBtn')) {
    var start = document.createElement('a');
    start.href = '/roadmap'; start.className = 'uui-start'; start.textContent = 'Start free';
    start.addEventListener('click', function () { try { gtag('event', 'nav_start_free'); } catch (e) {} });
    signIn.insertAdjacentElement('afterend', start);
    var sync = function () { start.style.display = getComputedStyle(signIn).display === 'none' ? 'none' : ''; };
    sync(); new MutationObserver(sync).observe(signIn, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  }

  // ---- menu panel (Untitled UI mega menu: icon headings, short descriptions, grouped links) ----
  function ic(n) { return '<svg class="snav-ic" aria-hidden="true"><use href="/assets/icons.svg#' + n + '"/></svg>'; }
  function link(href, label, sub) {
    return '<a href="' + esc(href) + '"' + (here(href) ? ' aria-current="page"' : '') + '>' + esc(label) + (sub ? ' <span>' + esc(sub) + '</span>' : '') + '</a>';
  }
  function head(icon, title, sub) { return '<div class="snav-head">' + ic(icon) + '<div><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div></div>'; }
  var MAIN_IC = { '/questions': 'book-open', '/roadmap': 'map', '/practice': 'calendar', '/machine-coding/': 'code' };
  var panel = document.createElement('div');
  panel.className = 'snav-panel'; panel.id = 'snavPanel'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Browse Droidly');
  panel.innerHTML =
    '<div class="snav-main">' + TOP.map(function (t) {
      return '<a href="' + esc(t[0]) + '"' + (here(t[0]) ? ' aria-current="page"' : '') + '>' + ic(MAIN_IC[t[0]]) + '<span><b>' + esc(t[1] === 'Practice' ? 'Daily practice' : t[1]) + '</b><small>' + esc(t[2]) + '</small></span></a>';
    }).join('') + '</div>' +
    '<div class="snav-cols">' +
      '<section class="snav-col">' + head('help-circle', 'Interview questions', 'Questions with model answers, by topic') +
        '<div class="snav-list">' + TOPICS.map(function (t) { return link('/' + t[0] + '-interview-questions', t[1]); }).join('') + '</div></section>' +
      '<section class="snav-col">' + head('layers', 'Concept lessons', 'In-depth lessons with diagrams and code') +
        '<div class="snav-list">' + CONCEPTS.map(function (c) { return link(c[0], c[1]); }).join('') + '</div></section>' +
      '<section class="snav-col">' + head('trending-up', 'By experience', 'Questions picked for your level') +
        '<div class="snav-list lv">' + LEVELS.map(function (l) { return link(l[0], l[1], l[2]); }).join('') + '</div></section>' +
    '</div>' +
    '<div class="snav-foot"><span>Not sure where to start? Set your goal and get a plan.</span><div>' +
      '<a href="/mock_interview">Mock interview' + ic('arrow-right') + '</a><a href="/#how-it-works">How Droidly works' + ic('arrow-right') + '</a></div></div>';
  document.body.appendChild(panel);

  function place() {
    var r = nav.getBoundingClientRect();
    panel.style.top = Math.max(8, r.bottom + 8) + 'px';
    panel.style.maxHeight = 'calc(100vh - ' + Math.round(Math.max(8, r.bottom + 8) + 16) + 'px)';
    if (window.innerWidth > 900) {
      var w = Math.min(1120, window.innerWidth - 32);
      panel.style.width = w + 'px';
      panel.style.left = Math.round((window.innerWidth - w) / 2) + 'px';
    } else panel.style.left = '';
  }
  function set(open) {
    if (open) place();
    panel.hidden = !open;
    browse.setAttribute('aria-expanded', open); burger.setAttribute('aria-expanded', open);
  }
  [browse, burger].forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); set(panel.hidden); }); });
  panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  window.addEventListener('resize', function () { if (!panel.hidden) place(); });
  window.addEventListener('scroll', function () { if (!panel.hidden) place(); }, { passive: true });
})();
