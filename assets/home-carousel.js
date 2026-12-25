/*! Droidly homepage: the short courses as a looping carousel. One course in the spotlight, one on each side.
 * Swipe, tap a side card, use the arrows, the dots or the arrow keys. It moves on by itself every 5 seconds; any move starts
 * the 5 seconds again. It waits while a finger is on it, while keyboard focus is in it, while it is off screen or the tab
 * is hidden, and it does not move by itself when the device asks for reduced motion.
 * Without this script the grid stays. */
(function () {
  'use strict';
  var list = document.getElementById('hmCourses'), dotsEl = document.getElementById('hmCourseDots');
  if (!list || !dotsEl) return;
  var sec = list.closest('.hm-courses'), cards = Array.prototype.slice.call(list.querySelectorAll('.hm-set'));
  var n = cards.length; if (n < 3) return;
  var idx = 0, x0 = null, y0 = 0, swiped = false;

  dotsEl.innerHTML = cards.map(function (c, k) {
    var t = (c.querySelector('.hm-set-b b') || {}).textContent || ('course ' + (k + 1));
    return '<button type="button" data-k="' + k + '" aria-label="Go to ' + t.replace(/"/g, '') + '"><span></span></button>';
  }).join('') + '<span class="hm-car-pos" aria-live="polite"></span>';
  var dots = Array.prototype.slice.call(dotsEl.querySelectorAll('button')), pos = dotsEl.querySelector('.hm-car-pos');
  sec.classList.add('car-on');

  function rel(k) { var d = ((k - idx) % n + n) % n; return d > n / 2 ? d - n : d; }
  function layout() {
    var phone = window.innerWidth <= 767;
    var w = phone ? Math.min(270, window.innerWidth - 120) : Math.min(500, list.clientWidth * 0.46);
    var side = phone ? 0.82 : 0.8, space = phone ? 12 : 32;
    var gap = w / 2 + (w * side) / 2 + space;          // side cards sit clear of the spotlight card
    list.style.setProperty('--car-w', w + 'px');
    cards.forEach(function (el, k) {
      var d = rel(k), a = Math.abs(d);
      var s = a === 0 ? 1 : a === 1 ? side : 0.7;
      el.style.transform = 'translate(calc(-50% + ' + (d * gap) + 'px), -50%) scale(' + s + ')';
      el.style.opacity = a === 0 ? 1 : a === 1 ? (phone ? 0.6 : 0.55) : 0;
      el.style.zIndex = 10 - a;
      el.style.pointerEvents = a > 1 ? 'none' : 'auto';
      el.classList.toggle('on', a === 0);
      el.setAttribute('aria-hidden', a === 0 ? 'false' : 'true');
      el.tabIndex = a === 0 ? 0 : -1;
      el.draggable = false;
    });
    var h = 0; cards.forEach(function (c) { h = Math.max(h, c.offsetHeight); });
    list.style.setProperty('--car-h', (h + 24) + 'px');
    dots.forEach(function (b, k) { b.classList.toggle('on', k === idx); b.setAttribute('aria-current', k === idx ? 'true' : 'false'); });
    pos.textContent = (idx + 1) + ' of ' + n;
  }
  function move(by, auto) {
    idx = ((idx + by) % n + n) % n; layout(); arm();
    if (!auto) { try { gtag('event', 'home_course_carousel', { c: idx + 1 }); } catch (e) {} }
  }

  // auto scroll every 5 seconds; any move starts the 5 seconds again
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timer = 0, focus = false, touching = false, seen = true;
  function arm() {
    clearTimeout(timer);
    if (still || focus || touching || !seen || document.hidden) return;
    timer = setTimeout(function () { move(1, true); }, 5000);
  }
  // only keyboard focus pauses it; a tap or click on an arrow or dot never stops the auto scroll
  sec.addEventListener('focusin', function (e) {
    var kb = false; try { kb = e.target.matches(':focus-visible'); } catch (x) {}
    if (kb) { focus = true; arm(); }
  });
  sec.addEventListener('focusout', function (e) { if (!sec.contains(e.relatedTarget)) { focus = false; arm(); } });
  document.addEventListener('visibilitychange', arm);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; arm(); }, { threshold: 0.3 }).observe(list);
  }

  sec.querySelectorAll('.hm-car-btn').forEach(function (b) { b.addEventListener('click', function () { move(+b.getAttribute('data-car')); }); });
  dots.forEach(function (b) { b.addEventListener('click', function () { move(+b.getAttribute('data-k') - idx); }); });

  list.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; swiped = false; if (e.pointerType !== 'mouse') { touching = true; arm(); } });
  list.addEventListener('pointerup', function (e) {
    if (touching) { touching = false; arm(); }
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; move(dx < 0 ? 1 : -1); }
  });
  list.addEventListener('pointercancel', function () { x0 = null; if (touching) { touching = false; arm(); } });
  // a side card moves into the spotlight instead of opening; a swipe never opens a course
  list.addEventListener('click', function (e) {
    var c = e.target.closest('.hm-set'); if (!c) return;
    if (swiped) { e.preventDefault(); swiped = false; return; }
    var d = rel(cards.indexOf(c));
    if (d !== 0) { e.preventDefault(); move(d); }
  }, true);
  list.addEventListener('dragstart', function (e) { e.preventDefault(); });
  sec.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
  });

  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(layout, 100); });
  cards.forEach(function (c) { var im = c.querySelector('img'); if (im) { im.loading = 'eager'; if (!im.complete) im.addEventListener('load', layout); } });
  layout(); arm();
})();
