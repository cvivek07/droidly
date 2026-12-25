/*! Droidly homepage, Why Droidly bento: the Daily practice tile counts down to tomorrow's set,
 * which starts at local midnight (the date Daily practice uses). */
(function () {
  'use strict';
  var t = document.getElementById('wbTimer'); if (!t) return;
  var b = t.querySelectorAll('b');
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var d = new Date(), m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    var s = Math.max(0, Math.floor((m - d) / 1000));
    b[0].textContent = pad(Math.floor(s / 3600)); b[1].textContent = pad(Math.floor(s % 3600 / 60)); b[2].textContent = pad(s % 60);
  }
  tick(); setInterval(tick, 1000);
})();
