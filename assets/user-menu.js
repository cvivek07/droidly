/*!
 * Droidly account menu: the Untitled UI account dropdown (Figma kit, Dropdowns → account menu).
 * Header with avatar and email, grouped items with 16px line icons (Feather, /assets/icons.svg), dividers between
 * groups and "Log out" at the bottom. Same on every page. The page's own email element and Sign out element are
 * reused as they are, so the page's scripts keep updating and handling them.
 */
(function () {
  'use strict';
  var KEY = 'sb-dquheflcmcppldrnckzf-auth-token';
  var GROUPS = [
    [['user', 'View profile', '/profile'], ['calendar', 'Daily practice', '/practice'], ['map', 'My roadmap', '/roadmap'], ['bookmark', 'Saved questions', '/roadmap#saved']],
    [['book-open', 'Question bank', '/questions'], ['code', 'Machine coding', '/machine_coding'], ['video', 'Mock interview', '/mock_interview']],
    [['help-circle', 'Support', 'mailto:support@droidly.io']]
  ];
  function ic(name) { return '<svg class="udm-ic" aria-hidden="true"><use href="/assets/icons.svg#' + name + '"/></svg>'; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent = [
    '.user-dropdown.udm{width:240px !important;min-width:240px !important;padding:0 !important;background:#fff !important;border:1px solid #e5e5e5 !important;border-radius:12px !important;box-shadow:0 4px 6px -2px rgba(0,0,0,.03),0 12px 16px -4px rgba(0,0,0,.08) !important;overflow:hidden;font-family:Inter,system-ui,sans-serif !important;cursor:default}',
    '.user-dropdown.udm .udm-head{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #e5e5e5}',
    '.user-dropdown.udm .udm-avw{position:relative;flex:none;width:40px;height:40px}',
    '.user-dropdown.udm .udm-av{width:40px;height:40px;border-radius:9999px;overflow:hidden;display:grid;place-items:center;background:#eef6f1;color:#254f35;font-size:14px;line-height:20px;font-weight:600;box-shadow:0 0 0 1px rgba(0,0,0,.08) inset}',
    '.user-dropdown.udm .udm-av img{width:100%;height:100%;object-fit:cover;display:block}',
    '.user-dropdown.udm .udm-dot{position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:9999px;background:#22c55e;box-shadow:0 0 0 1.5px #fff}',
    '.user-dropdown.udm .udm-who{min-width:0;display:flex;flex-direction:column}',
    '.user-dropdown.udm .udm-name{font-size:14px;line-height:20px;font-weight:600;color:#404040;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.user-dropdown.udm .user-dropdown-email{padding:0 !important;margin:0 !important;border:0 !important;font-size:14px !important;line-height:20px !important;font-weight:400 !important;color:#525252 !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;word-break:normal !important;background:none !important}',
    '.user-dropdown.udm .udm-group{padding:4px 6px;border-bottom:1px solid #e5e5e5}',
    '.user-dropdown.udm .udm-group:last-child{border-bottom:0}',
    '.user-dropdown.udm .udm-item{display:flex !important;align-items:center;gap:12px;margin:2px 0;padding:9px 10px !important;border-radius:6px !important;font-size:14px !important;line-height:20px !important;font-weight:500 !important;color:#404040 !important;text-decoration:none !important;background:none !important;cursor:pointer;border:0 !important}',
    '.user-dropdown.udm .udm-item:hover,.user-dropdown.udm .udm-item:focus-visible{background:#fafafa !important;color:#262626 !important;outline:none}',
    '.user-dropdown.udm .udm-item[aria-current="page"]{background:#fafafa !important}',
    '.user-dropdown.udm .udm-ic{width:16px;height:16px;flex:none;color:#737373;fill:none;stroke:currentColor}',
    // opens and closes only by clicking the name/arrow (or outside), never on hover
    '.udm-host{cursor:pointer;user-select:none}',
    '.udm-host:not(.open) .user-dropdown.udm{display:none !important}',
    '.udm-host.open .user-dropdown.udm{display:block !important;opacity:1 !important;visibility:visible !important;pointer-events:auto !important;transform:none !important}',
    // same chevron as the Browse menu
    '.udm-host .nav-caret{display:inline-block;width:20px;height:20px;font-size:0 !important;color:#a3a3a3;background:currentColor;transition:transform .2s;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/20px no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M6 9l6 6 6-6%27/%3E%3C/svg%3E") center/20px no-repeat}',
    '.udm-host.open .nav-caret{transform:rotate(180deg)}'
  ].join('');
  document.head.appendChild(css);

  function here(href) {
    var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    var h = href.split('#'), hh = h[1] || '';
    return p === h[0] && location.hash.replace(/^#/, '') === hh;
  }
  // Google sometimes gives names in capitals ("VIVEK CHOUDHARY"): show them as "Vivek Choudhary"
  function nameCase(n) {
    n = String(n || '').trim();
    return /[a-z]/.test(n) ? n : n.toLowerCase().replace(/(^|[\s'-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  function fixNames() {
    // the header shows the same full name on every page (some pages cut it to the first word)
    var u = session(), md = (u && u.user_metadata) || {}, full = nameCase(md.full_name || md.name || '');
    document.querySelectorAll('.nav-user-name, #navUserName, #navName').forEach(function (el) {
      var t = el.textContent, f = t.trim() && full ? full : nameCase(t); if (t && f !== t) el.textContent = f;
    });
    // same initials in the header avatar on every page ("VC", not "V")
    document.querySelectorAll('.nav-user').forEach(function (u) {
      var nm = u.querySelector('.nav-user-name, #navUserName, #navName'), av = u.querySelector('.nav-avatar');
      if (!nm || !av || av.querySelector('img')) return;
      var i = nm.textContent.trim().split(/\s+/).filter(Boolean).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
      if (i && av.textContent !== i) av.textContent = i;
      navPhoto(av);
    });
  }
  // the account's photo (Google sign-in gives one) in the header avatar; the initials stay when there is none or it fails to load
  var badPic = {};
  function navPhoto(av) {
    var u = session(), m = (u && u.user_metadata) || {}, pic = m.avatar_url || m.picture || '';
    if (!/^https:\/\//.test(pic) || badPic[pic] || av.querySelector('img') || av.dataset.picLoading === pic) return;
    av.dataset.picLoading = pic;
    var img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
    img.onload = function () { delete av.dataset.picLoading; if (!av.querySelector('img')) { av.textContent = ''; av.appendChild(img); av.classList.add('has-photo'); } };
    img.onerror = function () { delete av.dataset.picLoading; badPic[pic] = 1; };
    img.src = pic;
  }
  (function () {   // photo styles, here so they reach every page that loads this script
    var st = document.createElement('style');
    st.textContent = '.nav-avatar.has-photo{overflow:hidden;padding:0 !important;background:#e3ece5 !important}' +
      '.nav-avatar.has-photo img{display:block;width:100%;height:100%;object-fit:cover;border-radius:50%}';
    (document.head || document.documentElement).appendChild(st);
  })();
  function session() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.user ? j.user : null; } catch (e) { return null; } }

  function fillHead(dd) {
    var u = session(), m = (u && u.user_metadata) || {};
    var nav = dd.closest('.nav-user, #navUserMenu, [id*="UserMenu"], [id*="navUser"]') || dd.parentNode;
    var emailEl = dd.querySelector('.user-dropdown-email');
    var email = (emailEl && emailEl.textContent.trim()) || (u && u.email) || '';
    if (emailEl && !emailEl.textContent.trim() && email) emailEl.textContent = email;
    var name = (m.full_name || m.name || (email ? email.split('@')[0] : '') || '').trim();
    var initials = name.split(/\s+/).filter(Boolean).map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase() || '?';
    var pic = m.avatar_url || m.picture || '';
    dd.querySelector('.udm-name').textContent = nameCase(name) || 'Your account';
    dd.querySelector('.udm-av').innerHTML = esc(initials) + (/^https:\/\//.test(pic) ? '' : '');
    if (/^https:\/\//.test(pic)) {
      var img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onload = function () { var av = dd.querySelector('.udm-av'); av.textContent = ''; av.appendChild(img); };
      img.src = pic;
    }
    return nav;
  }

  function enhance(dd) {
    if (dd.classList.contains('udm')) return;
    var out = dd.querySelector('.user-dropdown-item.danger');
    var emailEl = dd.querySelector('.user-dropdown-email');
    dd.querySelectorAll('.user-dropdown-item').forEach(function (n) { if (n !== out) n.remove(); });

    var head = document.createElement('div'); head.className = 'udm-head';
    head.innerHTML = '<span class="udm-avw"><span class="udm-av" aria-hidden="true">?</span><i class="udm-dot" aria-hidden="true"></i></span><div class="udm-who"><span class="udm-name"></span></div>';
    if (emailEl) head.querySelector('.udm-who').appendChild(emailEl);
    dd.insertBefore(head, dd.firstChild);

    GROUPS.forEach(function (g) {
      var box = document.createElement('div'); box.className = 'udm-group';
      g.forEach(function (it) {
        var a = document.createElement('a');
        a.className = 'user-dropdown-item udm-item'; a.href = it[2];
        a.innerHTML = ic(it[0]) + '<span>' + it[1] + '</span>';
        if (here(it[2])) a.setAttribute('aria-current', 'page');
        box.appendChild(a);
      });
      dd.appendChild(box);
    });
    if (out) {
      var last = document.createElement('div'); last.className = 'udm-group';
      last.appendChild(out);
      dd.appendChild(last);
      out.classList.add('udm-item');
      out.innerHTML = ic('log-out') + '<span>Log out</span>';
      if (!out.hasAttribute('tabindex')) out.setAttribute('tabindex', '0');
      out.setAttribute('role', 'button');
      out.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); out.click(); } });
    }
    dd.classList.add('udm');
    fillHead(dd);
    var host = dd.parentElement; host.classList.add('udm-host'); host.classList.remove('open');
    host.setAttribute('aria-haspopup', 'menu'); host.setAttribute('aria-expanded', 'false');
    dd.addEventListener('click', function (e) { if (!e.target.closest('a, .udm-item')) e.stopPropagation(); });
  }

  function closeAll(except) {
    document.querySelectorAll('.udm-host.open').forEach(function (h) { if (h !== except) { h.classList.remove('open'); h.setAttribute('aria-expanded', 'false'); } });
  }
  // One click handler for every page, run before the page's own: the name/arrow toggles the menu,
  // a click anywhere else closes it. Clicks inside the menu (links, Log out) go through as normal.
  document.addEventListener('click', function (e) {
    var host = e.target.closest && e.target.closest('.udm-host');
    if (host && e.target.closest('.user-dropdown')) return;
    if (host) {
      e.stopPropagation(); e.preventDefault();
      var open = !host.classList.contains('open');
      closeAll(host);
      host.classList.toggle('open', open); host.setAttribute('aria-expanded', String(open));
      if (open) fillHead(host.querySelector('.user-dropdown'));
      return;
    }
    closeAll();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
    var host = e.target.closest && e.target.closest('.udm-host');
    if (host && e.target === host && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); host.click(); }
  });

  function run() {
    document.querySelectorAll('.user-dropdown').forEach(enhance);
    fixNames();
    document.querySelectorAll('.nav-user-name, #navUserName, #navName, .nav-avatar').forEach(function (el) {
      new MutationObserver(fixNames).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

/*!
 * Sign-up / login tracking for Google Analytics, for every sign-in method (Google, One Tap and email).
 * Reads the session Supabase saves for this site (the only thing the site keeps in the browser) instead of hooking
 * the page's client, because pages create their client before this deferred script runs.
 * Reports once per page:
 *   sign_up - first sign-in of a brand-new account (signed in within 2 min of the account being created or confirmed)
 *   login   - any other fresh sign-in
 * "Fresh" = the sign-in happened while this page was open, or at most 15 s before it loaded (the landing page of a
 * Google redirect). Opening another page later does not count it again.
 * Both carry method, page and source: the prompt that led to it (window.DroidlySignupSource, set by the prompt in-page,
 * or ?su= carried through the Google redirect), e.g. questions_mark, save_prompt, roadmap, practice; 'other' if unknown.
 */
(function () {
  'use strict';
  var KEY = 'sb-dquheflcmcppldrnckzf-auth-token', loadedAt = Date.now() - ((window.performance && performance.now && performance.now()) || 0);
  var sent = false, timer = null, ticks = 0;
  // ?su=<source> comes back from Google sign-in (see auth-dialog.js); read it once and take it out of the address bar
  var suParam = null;
  try {
    var q = new URL(location.href); suParam = q.searchParams.get('su');
    if (suParam !== null) { suParam = suParam.replace(/[^a-z0-9_]/g, '').slice(0, 40) || null; q.searchParams.delete('su'); history.replaceState(history.state, '', q.pathname + q.search + q.hash); }
  } catch (e) { /* old browser */ }
  function ms(t) { var n = t ? Date.parse(t) : NaN; return isNaN(n) ? null : n; }
  function current() { try { var j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.user ? j.user : null; } catch (e) { return null; } }
  function check() {
    if (sent) return;
    var u = current(), last = u && ms(u.last_sign_in_at);
    if (!u || last === null || last < loadedAt - 15000) return;
    sent = true; clearInterval(timer);
    var born = ms(u.email_confirmed_at) || ms(u.created_at);
    var method = (u.app_metadata && u.app_metadata.provider) || 'email';
    // Where it came from: the prompt that started it (set in-page, or carried through the Google redirect as ?su=)
    var source = window.DroidlySignupSource || suParam || 'other';
    try { if (typeof gtag === 'function') gtag('event', born !== null && Math.abs(last - born) < 120000 ? 'sign_up' : 'login', { method: method, source: source, page: location.pathname }); } catch (e) { /* never break the page */ }
  }
  window.DroidlyTrackSignIn = check;   // called right after an in-page sign-in (One Tap, email)
  check();
  // A sign-in can happen at any time on the page (dialog, One Tap, Google redirect finishing): look every 1.5 s.
  timer = setInterval(function () { check(); if (++ticks > 2400) clearInterval(timer); }, 1500);
})();
