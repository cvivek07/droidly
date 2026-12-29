/* Homepage: the companies in two rows that slide slowly on their own, the second row the other way. They stop while the
   pointer or keyboard focus is on them and carry on after. Without this script, or when the device asks for less motion,
   the rows are plain and scroll by hand. */
(function () {
  'use strict';
  var box = document.getElementById('hmCompanies'); if (!box) return;
  box.addEventListener('click', function (e) { var a = e.target.closest('.hm-co'); if (a) try { gtag('event', 'home_company', { c: a.dataset.c }); } catch (x) { /* ignore */ } });
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var SPEED = 28;                                                   // pixels a second
  var tracks = [].slice.call(box.querySelectorAll('.hm-co-track')), own = tracks.map(function (t) { return [].slice.call(t.children); });
  function build() {
    tracks.forEach(function (t, r) {
      [].slice.call(t.querySelectorAll('[aria-hidden="true"].hm-co')).forEach(function (c) { c.remove(); });
      var gap = parseFloat(getComputedStyle(t).columnGap) || 0;
      var w = own[r].reduce(function (s, c) { return s + c.offsetWidth + gap; }, 0); if (!w) return;
      for (var i = Math.ceil(box.clientWidth / w); i > 0; i--) own[r].forEach(function (c) {      // copies fill the row, so the loop has no gap
        var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; t.appendChild(k);
      });
      t.style.setProperty('--w', -w + 'px'); t.style.animationDuration = Math.round(w / SPEED) + 's';
    });
  }
  build(); box.classList.add('go');
  var t, width = box.clientWidth;
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { if (box.clientWidth !== width) { width = box.clientWidth; build(); } }, 200); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { box.classList.toggle('off', !es[es.length - 1].isIntersecting); }).observe(box);
})();
