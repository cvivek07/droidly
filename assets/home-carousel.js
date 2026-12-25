/*! Droidly homepage: the short courses as a looping carousel. One course in the spotlight, one on each side.
 * Swipe, tap a side card, use the arrows, the dots or the arrow keys. No autoplay. Without this script the grid stays. */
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
    var w = phone ? Math.min(300, window.innerWidth - 90) : Math.min(520, list.clientWidth * 0.5);
    var gap = phone ? w * 0.68 : w * 0.635;
    list.style.setProperty('--car-w', w + 'px');
    cards.forEach(function (el, k) {
      var d = rel(k), a = Math.abs(d);
      var s = a === 0 ? 1 : a === 1 ? (phone ? 0.86 : 0.84) : 0.7;
      el.style.transform = 'translateX(calc(-50% + ' + (d * gap) + 'px)) scale(' + s + ')';
      el.style.opacity = a === 0 ? 1 : a === 1 ? (phone ? 0.6 : 0.55) : 0;
      el.style.zIndex = 10 - a;
      el.style.pointerEvents = a > 1 ? 'none' : 'auto';
      el.classList.toggle('on', a === 0);
      el.setAttribute('aria-hidden', a === 0 ? 'false' : 'true');
      el.tabIndex = a === 0 ? 0 : -1;
      el.draggable = false;
    });
    list.style.setProperty('--car-h', (cards[idx].offsetHeight + 12) + 'px');
    dots.forEach(function (b, k) { b.classList.toggle('on', k === idx); b.setAttribute('aria-current', k === idx ? 'true' : 'false'); });
    pos.textContent = (idx + 1) + ' of ' + n;
  }
  function move(by) {
    idx = ((idx + by) % n + n) % n; layout();
    try { gtag('event', 'home_course_carousel', { c: idx + 1 }); } catch (e) {}
  }

  sec.querySelectorAll('.hm-car-btn').forEach(function (b) { b.addEventListener('click', function () { move(+b.getAttribute('data-car')); }); });
  dots.forEach(function (b) { b.addEventListener('click', function () { move(+b.getAttribute('data-k') - idx); }); });

  list.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; swiped = false; });
  list.addEventListener('pointerup', function (e) {
    if (x0 === null) return;
    var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = true; move(dx < 0 ? 1 : -1); }
  });
  list.addEventListener('pointercancel', function () { x0 = null; });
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
  layout();
})();
