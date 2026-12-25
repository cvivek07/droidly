/*! Droidly homepage: countdowns to tomorrow's Daily practice set, which starts at local midnight
 * (the date Daily practice uses). Used by the Why Droidly practice tile and the Today's practice strip. */
(function () {
  'use strict';
  var els = document.querySelectorAll('[data-countdown]'); if (!els.length) return;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    var s = Math.max(0, Math.floor((m - d) / 1000)), v = [pad(Math.floor(s / 3600)), pad(Math.floor(s % 3600 / 60)), pad(s % 60)];
    for (var i = 0; i < els.length; i++) { var b = els[i].querySelectorAll('b'); for (var j = 0; j < 3; j++) b[j].textContent = v[j]; }
  }
  tick(); setInterval(tick, 1000);
})();

/* System design tile: the diagram builds box by box once, the first time it scrolls into view. */
(function () {
  'use strict';
  var t = document.querySelector('.wb-s'); if (!t || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  t.classList.add('wb-anim');
  var io = new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { t.classList.add('wb-on'); io.disconnect(); }
  }, { threshold: 0.35 });
  io.observe(t);
})();
