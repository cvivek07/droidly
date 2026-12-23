/* Lesson code blocks, editor style (pages opt in with body class "code-v2"; on: concept_compose).
   Each .code-block gets a dark header with the macOS window dots, its file name or title, the language and a
   Copy button, line numbers in a gutter, and blocks longer than 18 lines are folded to 14 with "Show all". */
(function () {
  if (!document.body.classList.contains('code-v2')) return;
  var FOLD = 14;
  var COPY = '<svg class="ic ic-16" aria-hidden="true"><use href="/assets/icons.svg#copy"/></svg>';
  var CHECK = '<svg class="ic ic-16" aria-hidden="true"><use href="/assets/icons.svg#check"/></svg>';
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function lang(t) {
    if (/^\s*<\?xml|<[A-Za-z.]+[\s\S]*android:/m.test(t)) return 'XML';
    if (/^\s*(plugins|dependencies|android)\s*\{/m.test(t) && !/\bfun\b/.test(t)) return 'Gradle';
    return 'Kotlin';
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:absolute;left:-9999px';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } finally { ta.remove(); }
    });
  }
  function track(n, p) { try { if (typeof gtag === 'function') gtag('event', n, p || {}); } catch (e) { /* ignore */ } }

  document.querySelectorAll('.content .code-block').forEach(function (block) {
    var wrap = block.closest('.code-wrap');
    if (!wrap) { wrap = el('div', 'code-wrap'); block.parentNode.insertBefore(wrap, block); wrap.appendChild(block); }
    if (wrap.classList.contains('cb2')) return;
    wrap.classList.add('cb2');
    var label = wrap.querySelector('.code-label'), title = label ? label.textContent.trim() : '';
    var text = block.textContent.replace(/^\n/, '').replace(/\s+$/, ''), n = text.split('\n').length;

    // header: dots · file name and/or title · language · Copy
    var file = '', desc = title, m = /^([\w.\-]+\.(?:kts?|xml|gradle|java|json|toml|pro))(?:\s*[—:\-]\s*(.*))?$/.exec(title);
    if (m) { file = m[1]; desc = m[2] || ''; }
    var head = el('div', 'cb2-head');
    var dots = el('span', 'cb2-dots'); dots.setAttribute('aria-hidden', 'true'); dots.innerHTML = '<i></i><i></i><i></i>'; head.appendChild(dots);
    if (file) { var f = el('span', 'cb2-file'); f.textContent = file; head.appendChild(f); }
    if (desc) { var d = el('span', 'cb2-desc'); d.textContent = desc; head.appendChild(d); }
    var lg = el('span', 'cb2-lang'); lg.textContent = lang(text); head.appendChild(lg);
    var btn = el('button', 'cb2-copy'); btn.type = 'button'; btn.innerHTML = COPY + '<span>Copy</span>'; btn.setAttribute('aria-label', 'Copy code');
    btn.onclick = function () {
      copyText(text).then(function () {
        btn.innerHTML = CHECK + '<span>Copied</span>'; btn.classList.add('ok'); track('code_copied', { page: location.pathname });
        setTimeout(function () { btn.innerHTML = COPY + '<span>Copy</span>'; btn.classList.remove('ok'); }, 1600);
      }, function () { btn.querySelector('span').textContent = 'Press Ctrl+C'; });
    };
    head.appendChild(btn);
    if (label) label.replaceWith(head); else wrap.insertBefore(head, block);

    // body: line numbers + code
    var body = el('div', 'cb2-body'), gut = el('div', 'cb2-gut');
    gut.setAttribute('aria-hidden', 'true');
    var nums = []; for (var k = 1; k <= n; k++) nums.push(k); gut.textContent = nums.join('\n');
    block.parentNode.insertBefore(body, block); body.appendChild(gut); body.appendChild(block);

    // fold long blocks
    if (n > FOLD + 4) {
      wrap.classList.add('cb2-folded');
      var more = el('button', 'cb2-more'); more.type = 'button'; more.setAttribute('aria-expanded', 'false');
      var label2 = function (open) { more.innerHTML = (open ? 'Show less' : 'Show all ' + n + ' lines') + '<svg class="ic ic-16" aria-hidden="true"><use href="/assets/icons.svg#chevron-' + (open ? 'up' : 'down') + '"/></svg>'; };
      label2(false);
      more.onclick = function () {
        var open = wrap.classList.toggle('cb2-folded') === false;
        more.setAttribute('aria-expanded', open); label2(open);
        if (!open) wrap.scrollIntoView({ block: 'nearest' });
      };
      wrap.appendChild(more);
    }
  });
})();
