/* Lessons and system design chapters: tap a diagram to see it full screen on phones (24 Dec 2026). */
(function () {
  var mq = window.matchMedia('(max-width: 767px)');
  var items = [];

  function vbw(svg) {
    var v = (svg.getAttribute('viewBox') || '').split(/[\s,]+/);
    return v.length === 4 ? parseFloat(v[2]) : svg.getBoundingClientRect().width;
  }
  function visibleSvg(host) {
    var all = host.querySelectorAll('svg');
    for (var i = 0; i < all.length; i++) if (all[i].getClientRects().length && vbw(all[i]) >= 600) return all[i];
    return null;
  }
  function caption(host) {
    var c = host.querySelector('.wb-title, .diagram-caption, figcaption');
    return c ? c.textContent.replace(/\s+/g, ' ').trim() : 'Diagram';
  }

  function open(host) {
    var svg = visibleSvg(host);
    if (!svg) return;
    var z = document.createElement('div');
    z.className = 'ls-zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true');
    var bar = document.createElement('div'); bar.className = 'ls-zoom-bar';
    var t = document.createElement('span'); t.textContent = caption(host);
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ls-zoom-x'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u00d7';
    bar.appendChild(t); bar.appendChild(x);
    var body = document.createElement('div'); body.className = 'ls-zoom-body';
    var copy = svg.cloneNode(true);
    copy.removeAttribute('width'); copy.removeAttribute('style');
    copy.style.width = Math.max(760, vbw(svg)) + 'px';
    body.appendChild(copy);
    z.appendChild(bar); z.appendChild(body);
    document.body.appendChild(z);
    document.documentElement.classList.add('ls-noscroll');
    function close() {
      z.remove(); document.documentElement.classList.remove('ls-noscroll');
      document.removeEventListener('keydown', key); host.focus && host.focus({ preventScroll: true });
    }
    function key(e) { if (e.key === 'Escape') close(); }
    x.addEventListener('click', close);
    document.addEventListener('keydown', key);
    x.focus();
    try { if (typeof gtag === 'function') gtag('event', 'diagram_zoom', { page: location.pathname }); } catch (e) {}
  }

  function setup() {
    var hosts = document.querySelectorAll('.content .wb-wrap, .content figure.diagram-wrap');
    for (var i = 0; i < hosts.length; i++) {
      var h = hosts[i];
      var pad = h.querySelector('.dg-pad') || h;
      if (pad.querySelector('.ls-zoom-hint')) continue;
      var hint = document.createElement('span');
      hint.className = 'ls-zoom-hint'; hint.textContent = 'Tap to zoom'; hint.setAttribute('aria-hidden', 'true');
      pad.appendChild(hint);
      items.push({ host: h, pad: pad, hint: hint });
      (function (host) {
        host.addEventListener('click', function (e) {
          if (!mq.matches || e.target.closest('a,button')) return;
          if (!visibleSvg(host)) return;
          open(host);
        });
      })(h);
    }
    sync();
  }
  function sync() {
    items.forEach(function (it) {
      var on = mq.matches && !!visibleSvg(it.host);
      it.pad.classList.toggle('ls-zoomable', on);
      it.hint.hidden = !on;
      it.host.classList.toggle('ls-zoomable-host', on);
      if (on) { it.host.setAttribute('tabindex', '0'); it.host.setAttribute('aria-label', 'Open diagram full screen: ' + caption(it.host)); }
      else { it.host.removeAttribute('tabindex'); it.host.removeAttribute('aria-label'); }
    });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('ls-zoomable-host')) { e.preventDefault(); open(e.target); }
  });
  if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
