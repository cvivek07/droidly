/* Droidly challenges: code reading and debugging, and interview scenarios with follow-up steps (24 Dec 2026).
   Shared by the roadmap topic assessment and Daily practice. Items come from assets/challenges.json
   (built by tools/build_challenges.py).

   DroidlyChallenge.load()                         -> Promise<items>
   DroidlyChallenge.mount(host, item, { onDone })  renders one challenge; onDone(results, summary) when finished.
     results: graded answers for Readiness.recordDiag: { id, type:'mcq', topic, d, c, k }
       code challenge: one result (c = right). Scenario: one per step; strong = right, partly = right with
       'guess' credit (40%), weak = wrong.
     summary: { points, max, right }   (scenario points: 2 strong, 1 partly, 0 weak per step) */
(function () {
  'use strict';
  var data = null, loading = null;
  var KIND = { output: 'What does this print?', predict: 'What happens?', bug: 'Find the bug', fix: 'Pick the fix', scenario: 'Interview scenario' };
  var KW = /^(val|var|fun|class|interface|object|data|sealed|enum|abstract|open|override|private|protected|internal|public|return|if|else|when|for|while|in|is|as|try|catch|finally|throw|suspend|import|package|null|true|false|this|super|by|lateinit|const|companion|init|get|set|operator|repeat)$/;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hl(line) {
    return line.replace(/(\/\/[^\n]*)|("(?:\\.|[^"\\])*")|(@[A-Za-z]+)|(\b\d+(?:\.\d+)?[Lf]?\b)|([A-Za-z_]\w*)|([\s\S])/g, function (m, cm, st, an, nu, w) {
      if (cm) return '<i class="xc-c">' + esc(cm) + '</i>';
      if (st) return '<i class="xc-s">' + esc(st) + '</i>';
      if (an) return '<i class="xc-a">' + esc(an) + '</i>';
      if (nu) return '<i class="xc-n">' + esc(nu) + '</i>';
      if (w) return KW.test(w) ? '<i class="xc-k">' + w + '</i>' : /^[A-Z]/.test(w) ? '<i class="xc-t">' + w + '</i>' : w;
      return esc(m);
    });
  }
  function md(s) { return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>'); }
  function codeHtml(code, pick, answered, answer) {
    var lines = code.split('\n');
    return '<div class="xc-code' + (pick ? ' pick' : '') + '"><div class="xc-code-h"><span>Kotlin</span>' + (pick ? '<span>Tap the line</span>' : '') + '</div><div class="xc-lines">' +
      lines.map(function (l, i) {
        var n = i + 1, cls = 'xc-l';
        if (answered && n === answer) cls += ' right';
        else if (answered && n === answered.pick) cls += ' wrong';
        var inner = '<span class="xc-ln">' + n + '</span><span class="xc-lt">' + (hl(l) || ' ') + '</span>';
        return pick && !answered ? '<button type="button" class="' + cls + '" data-line="' + n + '">' + inner + '</button>' : '<div class="' + cls + '">' + inner + '</div>';
      }).join('') + '</div></div>';
  }
  function looksCode(s) {   // code options in a monospace font; sentences that mention code stay in the text font
    if (/^[A-Z][a-z]+ [a-z]/.test(s) || /\b[a-z]+ [a-z]+ [a-z]+ [a-z]+\b/.test(s) || (/^[A-Z][a-z]+ /.test(s) && / (to|the|a|an|with|in|of|for|and|instead|every) /.test(s))) return false;
    return /[{}()=;:@]|\n/.test(s);
  }
  function chips(item, extra) {
    var d = item.diff || 'medium';
    return '<div class="xc-chips"><span class="xc-kind">' + esc(KIND[item.kind] || 'Challenge') + '</span><span class="xc-d ' + d + '">' + d.charAt(0).toUpperCase() + d.slice(1) + '</span>' + (extra || '') + '</div>';
  }

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch('/assets/challenges.json').then(function (r) { if (!r.ok) throw new Error('challenges ' + r.status); return r.json(); })
      .then(function (j) { data = j.items; return data; }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  function mountCode(host, item, opts) {
    var st = { pick: null, done: false };
    function paint() {
      var h = '<div class="xc">' + chips(item, opts.chip) + '<h2 class="xc-q">' + md(item.q) + '</h2>';
      if (item.kind === 'bug') h += codeHtml(item.code, true, st.done ? { pick: st.pick } : null, item.answer);
      else {
        h += codeHtml(item.code, false);
        h += '<div class="xc-opts" role="radiogroup" aria-label="Answers">' + item.options.map(function (o, k) {
          var cls = 'xc-opt' + (looksCode(o) ? ' mono' : '');
          if (st.done) { if (k === item.answer) cls += ' right'; else if (k === st.pick) cls += ' wrong'; }
          else if (k === st.pick) cls += ' on';
          return '<button type="button" class="' + cls + '" role="radio" aria-checked="' + (k === st.pick) + '" data-k="' + k + '"' + (st.done ? ' disabled' : '') + '><span class="xc-key">' + 'ABCD'.charAt(k) + '</span><span class="xc-ot">' + esc(o) + '</span></button>';
        }).join('') + '</div>';
      }
      if (st.done) {
        var ok = st.pick === item.answer;
        h += '<div class="xc-fb ' + (ok ? 'ok' : 'bad') + '"><b>' + (ok ? 'Correct' : st.pick == null ? 'Here is the answer' : 'Not quite') + '</b><p>' + md(item.why) + '</p>' +
          (item.fix ? '<div class="xc-fix"><span>The fix</span><pre>' + item.fix.split('\n').map(hl).join('\n') + '</pre></div>' : '') + '</div>' +
          '<div class="xc-acts"><span></span><button type="button" class="xc-btn" data-next>' + esc(opts.nextLabel || 'Continue') + ' →</button></div>';
      } else {
        h += '<div class="xc-acts"><button type="button" class="xc-btn ghost" data-dk>I don\'t know</button><button type="button" class="xc-btn" data-check' + (st.pick == null ? ' disabled' : '') + '>' + (item.kind === 'bug' ? 'Check line' : 'Check answer') + '</button></div>';
      }
      host.innerHTML = h + '</div>';
    }
    host.onclick = function (e) {
      var t = e.target.closest('button'); if (!t || !host.contains(t)) return;
      if (t.dataset.k != null && !st.done) { st.pick = +t.dataset.k; paint(); }
      else if (t.dataset.line && !st.done) { st.pick = +t.dataset.line; host.querySelectorAll('.xc-l').forEach(function (b) { b.classList.toggle('on', +b.dataset.line === st.pick); }); var c = host.querySelector('[data-check]'); if (c) c.disabled = false; }
      else if (t.hasAttribute('data-check') && st.pick != null) { st.done = true; paint(); }
      else if (t.hasAttribute('data-dk')) { st.pick = null; st.done = true; paint(); }
      else if (t.hasAttribute('data-next')) {
        var ok = st.pick != null && st.pick === item.answer;
        opts.onDone([{ id: item.id, type: 'mcq', topic: item.topic, ref: item.ref, d: item.diff, c: ok, k: st.pick == null ? 'guess' : 'think' }], { points: ok ? 1 : 0, max: 1, right: ok ? 1 : 0 });
      }
    };
    paint();
  }

  function mountScenario(host, item, opts) {
    var st = { i: 0, picks: [], done: false };
    var LBL = { 2: ['Strong answer', 'ok'], 1: ['Partly there', 'mid'], 0: ['Weak answer', 'bad'] };
    function paint() {
      var n = item.steps.length, s = item.steps[st.i], pick = st.picks[st.i], shown = pick != null;
      var h = '<div class="xc xc-sc">' + chips(item, opts.chip) + '<h2 class="xc-q">' + esc(item.title) + '</h2><p class="xc-setup">' + md(item.setup) + '</p>' +
        '<div class="xc-steps">' + item.steps.map(function (_, k) { return '<span class="' + (k < st.i || (k === st.i && shown) ? 'done' : k === st.i ? 'cur' : '') + '"></span>'; }).join('') + '<b>Step ' + (st.i + 1) + ' of ' + n + '</b></div>';
      if (st.i > 0 && item.steps[st.i - 1].next) h += '<div class="xc-say">' + md(item.steps[st.i - 1].next) + '</div>';
      h += '<p class="xc-ask">' + md(s.q) + '</p><div class="xc-opts sc">' + s.options.map(function (o, k) {
        var cls = 'xc-opt';
        if (shown) { if (k === pick) cls += ' picked s' + o.s; else if (o.s === 2) cls += ' best'; }
        return '<button type="button" class="' + cls + '" data-k="' + k + '"' + (shown ? ' disabled' : '') + '><span class="xc-ot">' + md(o.t) + '</span>' +
          (shown && (k === pick || o.s === 2) ? '<span class="xc-ofb"><b class="' + LBL[o.s][1] + '">' + (k === pick ? LBL[o.s][0] : 'Strongest answer') + '</b>' + md(o.fb) + '</span>' : '') + '</button>';
      }).join('') + '</div>';
      if (shown) h += '<div class="xc-acts"><span></span><button type="button" class="xc-btn" data-next>' + (st.i + 1 < n ? 'Next step →' : esc(opts.nextLabel || 'Continue') + ' →') + '</button></div>';
      else h += '<p class="xc-tip">Pick what you would say in the interview. There is often more than one reasonable answer; one is strongest.</p>';
      host.innerHTML = h + '</div>';
    }
    host.onclick = function (e) {
      var t = e.target.closest('button'); if (!t || !host.contains(t)) return;
      if (t.dataset.k != null && st.picks[st.i] == null) { st.picks[st.i] = +t.dataset.k; paint(); }
      else if (t.hasAttribute('data-next')) {
        if (st.i + 1 < item.steps.length) { st.i++; paint(); if (opts.onStep) opts.onStep(); return; }
        var res = [], pts = 0, right = 0;
        item.steps.forEach(function (s, k) {
          var sc = s.options[st.picks[k]].s; pts += sc; if (sc === 2) right++;
          res.push({ id: item.id + '-' + (k + 1), type: 'mcq', topic: item.topic, ref: item.ref, d: item.diff, c: sc > 0, k: sc === 2 ? 'think' : sc === 1 ? 'guess' : 'think' });
        });
        opts.onDone(res, { points: pts, max: 2 * item.steps.length, right: right });
      }
    };
    paint();
  }

  function mount(host, item, opts) {
    opts = opts || {};
    if (item.kind === 'scenario') mountScenario(host, item, opts); else mountCode(host, item, opts);
  }

  /** A deterministic pick: n code challenges (not in `avoid`) and one scenario for a topic, rotating with seed. */
  function forTopic(items, topic, seed, avoid, n) {
    avoid = avoid || {}; n = n || 5;
    var code = items.filter(function (x) { return x.topic === topic && x.kind !== 'scenario'; });
    var sc = items.filter(function (x) { return x.topic === topic && x.kind === 'scenario'; });
    // ones answered right before go last, then rotate by attempt so retakes change
    var fresh = code.filter(function (x) { return !avoid[x.id]; }), seen = code.filter(function (x) { return avoid[x.id]; });
    var s = (seed || 0) % Math.max(fresh.length, 1);
    var picked = fresh.slice(s).concat(fresh.slice(0, s)).concat(seen).slice(0, n);
    // easier first: the scenario comes last
    return picked.concat(sc.slice(0, 1));
  }

  window.DroidlyChallenge = { load: load, mount: mount, forTopic: forTopic, KIND: KIND };
})();
