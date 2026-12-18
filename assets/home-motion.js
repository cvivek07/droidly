/*! Droidly homepage motion: reveal sections as they scroll into view, count up the numbers,
 * and flatten the hero laptop as you scroll. Does nothing if the visitor prefers reduced motion. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.classList.contains('motion') || !('IntersectionObserver' in window)) return;
  var main = document.querySelector('main.lp'); if (!main) return;

  // [selector, variant, stagger step in seconds]
  var GROUPS = [
    ['.lp-logos .lp-logos-title', '', 0], ['.lp-logos .lp-logo-row a', '', .06],
    ['.lp-sec .lp-head > *', '', .08],
    ['.lp-features .lp-feature', '', .08],
    ['.lp-quote-sec .lp-center > *', 's', .07],
    ['.lp-devices .lp-desktop', 'l', 0], ['.lp-devices .lp-phone', 'r', 0],
    ['.lp-steps .lp-step', '', .12],
    ['.lp-lessons a', '', .04],
    ['.lp-faq details', '', .05], ['.lp-ask', '', 0],
    ['.lp-stats > div', '', .1], ['.lp-figure', 's', .1],
    ['.lp-cta .lp-center > *', '', .08]
  ];
  var vh = window.innerHeight;
  GROUPS.forEach(function (g) {
    var els = main.querySelectorAll(g[0]), i = 0;
    Array.prototype.forEach.call(els, function (el) {
      if (el.classList.contains('rv')) return;
      // Leave anything already on screen alone, so nothing visible blinks out.
      if (el.getBoundingClientRect().top < vh * 0.92) return;
      el.classList.add('rv'); if (g[1]) el.classList.add('rv-' + g[1]);
      el.style.setProperty('--rv-d', (Math.min(i, 8) * g[2]).toFixed(2) + 's'); i++;
    });
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
      var n = e.target.querySelector && e.target.querySelector('.lp-stats b');
      if (e.target.parentNode && e.target.parentNode.classList.contains('lp-stats')) count(e.target.querySelector('b'));
      else if (n) count(n);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  Array.prototype.forEach.call(main.querySelectorAll('.rv'), function (el) { io.observe(el); });

  // Numbers like "600+" count up from zero once.
  function count(b) {
    if (!b || b.getAttribute('data-counted')) return;
    var m = /^(\d+)(.*)$/.exec(b.textContent.trim()); if (!m) return;
    b.setAttribute('data-counted', '1');
    var to = +m[1], tail = m[2], t0 = null, dur = to > 50 ? 1400 : 900;
    b.style.minWidth = b.offsetWidth + 'px';
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      b.textContent = Math.round(to * e) + tail;
      if (p < 1) requestAnimationFrame(step);
    }
    b.textContent = '0' + tail;
    setTimeout(function () { requestAnimationFrame(step); }, 150);
  }

  // Hero laptop: tilted back at first, flat once it is well into view.
  var lap = main.querySelector('.lp-hero .lp-laptop');
  if (lap) {
    var ticking = false;
    var upd = function () {
      ticking = false;
      var r = lap.getBoundingClientRect(), h = window.innerHeight;
      // 1 when the laptop's top is at the bottom of the screen, 0 when it reaches 35% from the top
      var p = Math.max(0, Math.min(1, (r.top - h * 0.35) / (h * 0.6)));
      lap.style.setProperty('--hm-tilt', (p * 16).toFixed(2));
    };
    upd();
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    window.addEventListener('resize', upd);
  }
})();

/* The "How it works" clip plays like a GIF (muted, looping). For visitors who prefer reduced motion it stays on its first frame. */
(function () {
  var v = document.querySelector('video.lp-demo'); if (!v) return;
  try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); } } catch (e) { /* ignore */ }
})();

/* The phone's scrolling lesson waits until the phone is on screen, so visitors see it start from the top, and pauses when it leaves. */
(function () {
  var pg = document.querySelector('.lp-phone .iphone-page'); if (!pg || !('IntersectionObserver' in window)) return;
  pg.style.animationPlayState = 'paused';
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { pg.style.animationPlayState = e.isIntersecting ? 'running' : 'paused'; });
  }, { threshold: 0.4 }).observe(pg.closest('.lp-phone'));
})();
