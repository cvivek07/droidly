/*!
 * Droidly profile stats (LeetCode-style, private to the signed-in user):
 * solved counts by difficulty, a one-year activity heatmap with streaks, badges and per-topic progress.
 * Pure rendering: profile.html passes in data it already loads from Supabase.
 *   DroidlyStats.html({ marks, pdays, coding, index, diagRuns, today })
 */
(function (root) {
  'use strict';

  var DIFFS = ['easy', 'medium', 'hard'];
  var DLABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  /* ---------- numbers ---------- */
  function compute(o) {
    var marks = o.marks || {}, index = (o.index && o.index.topics) || {}, today = o.today || ymd(new Date());
    var byId = {}, topics = [];
    Object.keys(index).forEach(function (tid) {
      var t = index[tid], items = t.items || [];
      var row = { id: tid, name: t.name, total: items.length, solved: 0 };
      items.forEach(function (it) { byId[it.id] = { d: it.d, topic: tid }; });
      topics.push(row);
    });
    var tmap = {}; topics.forEach(function (t) { tmap[t.id] = t; });

    var diff = { easy: { solved: 0, total: 0 }, medium: { solved: 0, total: 0 }, hard: { solved: 0, total: 0 } };
    Object.keys(byId).forEach(function (id) { var d = byId[id].d; if (diff[d]) diff[d].total++; });
    var solved = 0, revisit = 0, saved = 0;
    var perDay = {};   // ymd -> { q: {questionId:1}, c: n }
    function day(k) { return perDay[k] || (perDay[k] = { q: {}, c: 0 }); }

    Object.keys(marks).forEach(function (id) {
      var m = marks[id]; if (m && m.b) saved++; if (!m || !m.s) return;
      if (m.s === 'got_it') {
        solved++;
        var meta = byId[id];
        if (meta) { if (diff[meta.d]) diff[meta.d].solved++; if (tmap[meta.topic]) tmap[meta.topic].solved++; }
      } else if (m.s === 'revisit') revisit++;
      if (m.t) day(ymd(new Date(m.t))).q[id] = 1;
    });
    (o.pdays || []).forEach(function (r) {
      if (!r || !r.day || !r.results) return;
      Object.keys(r.results).forEach(function (id) { day(r.day).q[id] = 1; });
    });
    var codingSolved = 0;
    (o.coding || []).forEach(function (r) {
      codingSolved++;
      if (r && r.solved_at) day(ymd(new Date(r.solved_at))).c++;
    });

    // one year, aligned so the last column ends on today (weeks start on Sunday)
    var start = addDays(today, -364), sd = parse(start);
    start = addDays(start, -sd.getDay());
    var counts = {}, total = 0, active = 0, maxStreak = 0, run = 0;
    for (var k = start; k <= today; k = addDays(k, 1)) {
      var e = perDay[k], n = e ? Object.keys(e.q).length + e.c : 0;
      counts[k] = n; total += n;
      if (n) { active++; run++; if (run > maxStreak) maxStreak = run; } else run = 0;
    }
    var cur = 0, c = counts[today] ? today : addDays(today, -1);
    while (counts[c]) { cur++; c = addDays(c, -1); }

    var allTotal = Object.keys(byId).length;
    var topicsDone = topics.filter(function (t) { return t.total && t.solved >= t.total; }).length;
    var mcTotal = (root.MC_PROBLEMS || []).length;
    var runs = o.diagRuns || [];
    return { solved: solved, revisit: revisit, saved: saved, allTotal: allTotal, diff: diff, topics: topics, topicsDone: topicsDone,
      start: start, today: today, counts: counts, yearTotal: total, active: active, maxStreak: maxStreak, curStreak: cur,
      codingSolved: codingSolved, mcTotal: mcTotal, assessed: runs.filter(function (r) { return /^a-/.test(r.id || '') && r.n; }).length };
  }

  /* ---------- solved ring ---------- */
  function solvedCard(s) {
    var R = 54, C = 2 * Math.PI * R, pct = s.allTotal ? s.solved / s.allTotal : 0;
    var ring = '<svg class="ps-ring" width="136" height="136" viewBox="0 0 136 136" aria-hidden="true">' +
      '<circle cx="68" cy="68" r="' + R + '" fill="none" stroke="#e5e5e5" stroke-width="10"/>' +
      '<circle cx="68" cy="68" r="' + R + '" fill="none" stroke="#2e6040" stroke-width="10" stroke-linecap="round" ' +
      'stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 68 68)"/></svg>';
    var bars = DIFFS.map(function (d) {
      var x = s.diff[d], p = x.total ? Math.round(100 * x.solved / x.total) : 0;
      return '<div class="ps-diff ps-' + d + '"><div class="ps-diff-h"><span>' + DLABEL[d] + '</span><b>' + x.solved + '<small> / ' + x.total + '</small></b></div>' +
        '<div class="ps-bar"><i style="width:' + p + '%"></i></div></div>';
    }).join('');
    return '<section class="ps-card ps-solved" aria-label="Questions solved"><h2>Solved</h2><div class="ps-solved-in">' +
      '<div class="ps-ringwrap">' + ring + '<div class="ps-ringtxt"><b>' + s.solved + '</b><span>of ' + s.allTotal + '</span></div></div>' +
      '<div class="ps-diffs">' + bars + '</div></div>' +
      '<div class="ps-mini"><a href="/questions"><b>' + s.revisit + '</b><span>to revisit</span></a><a href="/roadmap#saved"><b>' + s.saved + '</b><span>saved</span></a></div>' +
      '<p class="ps-foot">A question counts as solved when you mark it "Got it".</p></section>';
  }

  /* ---------- badges ---------- */
  var B = function (p) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };
  var ICON = {
    first: B('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/>'),
    count: B('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
    hard: B('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
    topic: B('<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'),
    streak: B('<path d="M12 2c1 3.5 5 5.6 5 10.5A5 5 0 0 1 12 22a5 5 0 0 1-5-5.2c0-2.2 1.1-3.6 2.3-4.8.2 1.6 1 2.7 2.2 3.1C11 12 10.3 6 12 2z"/>'),
    code: B('<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>'),
    check: B('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>')
  };
  function badgeList(s) {
    var hardSolved = s.diff.hard.solved;
    var list = [
      { id: 'first', icon: 'first', name: 'First answer', desc: 'Mark your first question "Got it"', have: s.solved, need: 1 },
      { id: 'q50', icon: 'count', name: '50 solved', desc: 'Solve 50 questions', have: s.solved, need: 50 },
      { id: 'q100', icon: 'count', name: '100 solved', desc: 'Solve 100 questions', have: s.solved, need: 100 },
      { id: 'q250', icon: 'count', name: '250 solved', desc: 'Solve 250 questions', have: s.solved, need: 250 },
      { id: 'hard25', icon: 'hard', name: 'Hard 25', desc: 'Solve 25 hard questions', have: hardSolved, need: 25 },
      { id: 'topic1', icon: 'topic', name: 'Topic finished', desc: 'Solve every question in one topic', have: s.topicsDone, need: 1 },
      { id: 'streak7', icon: 'streak', name: '7-day streak', desc: 'Be active 7 days in a row', have: s.maxStreak, need: 7 },
      { id: 'streak30', icon: 'streak', name: '30-day streak', desc: 'Be active 30 days in a row', have: s.maxStreak, need: 30 },
      { id: 'code1', icon: 'code', name: 'First problem', desc: 'Solve a machine coding problem', have: s.codingSolved, need: 1 },
      { id: 'check', icon: 'check', name: 'First assessment', desc: 'Finish a topic assessment', have: s.assessed, need: 1 }
    ];
    if (s.mcTotal) list.splice(9, 0, { id: 'codeall', icon: 'code', name: 'All problems', desc: 'Solve every machine coding problem', have: s.codingSolved, need: s.mcTotal });
    return list;
  }
  function badgesCard(s) {
    var list = badgeList(s), earned = list.filter(function (b) { return b.have >= b.need; }).length;
    return '<section class="ps-card ps-badges" aria-label="Badges"><div class="ps-h"><h2>Badges</h2><span class="ps-count">' + earned + ' of ' + list.length + '</span></div>' +
      '<ul class="ps-blist">' + list.map(function (b) {
        var got = b.have >= b.need, p = Math.min(100, Math.round(100 * b.have / b.need));
        return '<li class="' + (got ? 'got' : 'locked') + '" title="' + esc(b.desc) + '"><span class="ps-bic">' + ICON[b.icon] + '</span>' +
          '<span class="ps-bt"><b>' + esc(b.name) + '</b><small>' + (got ? 'Earned' : Math.min(b.have, b.need) + ' / ' + b.need) + '</small>' +
          (got ? '' : '<span class="ps-bbar"><i style="width:' + p + '%"></i></span>') + '</span></li>';
      }).join('') + '</ul></section>';
  }

  /* ---------- heatmap ---------- */
  function level(n) { return n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4; }
  function heatCard(s) {
    var cells = '', months = '', col = 0, lastMon = -1;
    for (var k = s.start; k <= s.today; k = addDays(k, 7)) {
      var d0 = parse(k), m = d0.getMonth();
      // label a month at the first week that starts in it
      if (m !== lastMon && d0.getDate() <= 7) { months += '<span style="grid-column:' + (col + 1) + '">' + MON[m] + '</span>'; lastMon = m; }
      var week = '';
      for (var i = 0; i < 7; i++) {
        var day = addDays(k, i);
        if (day > s.today) { week += '<i class="ps-x"></i>'; continue; }
        var n = s.counts[day] || 0, dd = parse(day);
        week += '<i class="l' + level(n) + '" title="' + esc((n ? plural(n, 'question') : 'No activity') + ' on ' + dd.getDate() + ' ' + MON[dd.getMonth()] + ' ' + dd.getFullYear()) + '"></i>';
      }
      cells += '<div class="ps-wk">' + week + '</div>';
      col++;
    }
    return '<section class="ps-card ps-heat" aria-label="Activity in the past year">' +
      '<div class="ps-h"><h2><b>' + s.yearTotal + '</b> ' + (s.yearTotal === 1 ? 'answer' : 'answers') + ' in the past year</h2>' +
      '</div>' +
      '<div class="ps-scroll"><div class="ps-grid"><div class="ps-months" style="grid-template-columns:repeat(' + col + ',14px)">' + months + '</div>' +
      '<div class="ps-weeks">' + cells + '</div></div></div>' +
      '<div class="ps-legend"><span>Less</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>' +
      '<p class="ps-foot">Counts questions you marked or practised, and machine coding problems you solved, by the day you did them.</p></section>';
  }

  /* ---------- streak ---------- */
  function streakCard(s) {
    var row = function (k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; };
    return '<section class="ps-card ps-streak" aria-label="Activity streak"><h2>Activity streak</h2>' +
      '<div class="ps-big"><span class="ps-fl' + (s.curStreak ? ' on' : '') + '">' + ICON.streak + '</span><div><b>' + s.curStreak + '</b><span>' + (s.curStreak === 1 ? 'day' : 'days') + ' in a row</span></div></div>' +
      '<dl class="ps-sl">' + row('Longest streak', plural(s.maxStreak, 'day')) + row('Active days, past year', s.active) +
      (s.mcTotal ? row('Machine coding solved', s.codingSolved + ' / ' + s.mcTotal) : '') + '</dl>' +
      '<p class="ps-foot">' + (s.curStreak && !s.counts[s.today] ? 'Answer one question today to keep it going. ' : '') + 'A day counts when you mark, practise or solve at least one question.</p></section>';
  }

  /* ---------- topics ---------- */
  function topicsCard(s) {
    var rows = s.topics.filter(function (t) { return t.total; }).map(function (t) {
      var p = Math.round(100 * t.solved / t.total);
      return '<li><span class="ps-tn">' + esc(t.name) + '</span><span class="ps-bar"><i style="width:' + p + '%"></i></span><span class="ps-tc">' + t.solved + ' / ' + t.total + '</span></li>';
    }).join('');
    return '<section class="ps-card ps-topics" aria-label="Solved by topic"><div class="ps-h"><h2>By topic</h2><a class="ps-link" href="/questions">Open questions</a></div><ul>' + rows + '</ul></section>';
  }

  function html(o) {
    var s = compute(o);
    return '<div class="ps"><div class="ps-row">' + solvedCard(s) + streakCard(s) + '</div>' + heatCard(s) + badgesCard(s) + topicsCard(s) + '</div>';
  }

  /* Call after the HTML is in the page: shows the latest weeks first when the heatmap scrolls (phones). */
  function mount(el) {
    var sc = (el || document).querySelector('.ps-scroll');
    if (sc) sc.scrollLeft = sc.scrollWidth;
  }

  root.DroidlyStats = { html: html, compute: compute, mount: mount };
})(window);
