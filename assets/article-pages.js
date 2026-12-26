/*! Droidly Articles: topic chips on the hub, and two reading events for Google Analytics
 * (article_read when 75% of the article has been scrolled past, article_link when a reader follows an
 * "In the interview" link). Nothing is stored in the browser. */
(function () {
  'use strict';
  function ev(name, p) { try { gtag('event', name, p); } catch (e) {} }
  var slug = location.pathname.replace(/^\/articles\/?/, '').replace(/\.html$/, '') || 'hub';

  // Hub: filter cards by topic
  var bar = document.querySelector('.ax-chips');
  if (bar) {
    bar.hidden = false;
    var chips = bar.querySelectorAll('button'), cards = document.querySelectorAll('.ax-list .ax-card');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var cat = b.getAttribute('data-cat');
      for (var i = 0; i < chips.length; i++) chips[i].classList.toggle('on', chips[i] === b);
      for (var j = 0; j < cards.length; j++) cards[j].hidden = !!cat && cards[j].getAttribute('data-cat') !== cat;
      ev('articles_filter', { t: cat || 'all' });
    });
  }

  // Article: 75% read, once
  var body = document.querySelector('.ax-body');
  if (body) {
    var sent = false;
    var check = function () {
      if (sent) return;
      var r = body.getBoundingClientRect();
      if (r.top + r.height * 0.75 < window.innerHeight) { sent = true; ev('article_read', { a: slug }); window.removeEventListener('scroll', check); }
    };
    window.addEventListener('scroll', check, { passive: true });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('.ax-iv-links a, .ax-card'); if (!a) return;
    ev('article_link', { a: slug, to: a.getAttribute('href') });
  });
})();
