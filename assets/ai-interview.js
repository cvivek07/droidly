/* Droidly AI mock interviewer (phase 1, 24 Dec 2026): setup, the interview room, the scorecard and history.
   Talks to the ai-interview edge function; history is read from mock_sessions (RLS: own rows). Nothing is kept in
   browser storage except Supabase's own sign-in token. */
(function () {
  'use strict';
  var SB_URL = 'https://dquheflcmcppldrnckzf.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRxdWhlZmxjbWNwcGxkcm5ja3pmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYxMjI1MDcsImV4cCI6MjA5MTY5ODUwN30.SRhP7mzqlaNzGYEec56IV348aAl66YmFv9ApBuXbN1c';
  var SB_KEY = 'sb-dquheflcmcppldrnckzf-auth-token';
  var FN = SB_URL + '/functions/v1/ai-interview';
  var TOPICS = [['mixed', 'Mixed'], ['android', 'Android fundamentals'], ['kotlin', 'Kotlin'], ['coroutines', 'Coroutines'], ['flows', 'Kotlin Flow'], ['compose', 'Jetpack Compose'],
    ['architecture', 'Architecture'], ['di', 'Dependency injection'], ['networking', 'Networking'], ['storage', 'Data storage'], ['performance', 'Performance'], ['buildtools', 'Build tools']];
  var NAME = {}; TOPICS.forEach(function (t) { NAME[t[0]] = t[1]; });
  var LEVELS = ['SDE 1', 'SDE 2', 'SDE 3', 'Staff'];
  var CRIT = [['correctness', 'Correctness'], ['depth', 'Depth'], ['tradeoffs', 'Trade-offs'], ['communication', 'Communication']];
  var LEARN = { android: ['/courses/android-fundamentals/', 'Android Fundamentals course'], coroutines: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'], flows: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'],
    compose: ['/courses/jetpack-compose/', 'Jetpack Compose course'], architecture: ['/courses/mvvm-architecture/', 'MVVM and Architecture course'] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function fmt(s) { return esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function track(e, p) { try { gtag('event', e, p || {}); } catch (x) { /* no analytics */ } }
  var state = { topic: 'mixed', level: 'SDE 2', sess: null, auth: null, busy: false, timer: null, history: [] };

  /* ---------- auth ---------- */
  function loadJs(src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }
  function session() {
    var j = null; try { j = JSON.parse(localStorage.getItem(SB_KEY) || 'null'); } catch (e) { j = null; }
    if (!j || !j.user) return Promise.resolve(null);
    if (j.access_token && (!j.expires_at || j.expires_at * 1000 > Date.now() + 60000)) return Promise.resolve({ token: j.access_token, uid: j.user.id });
    return (window.supabase && window.supabase.createClient ? Promise.resolve() : loadJs('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))
      .then(function () { var c = window.DroidlyDb || (window.DroidlyDb = window.supabase.createClient(SB_URL, SB_ANON)); return c.auth.getSession(); })
      .then(function (r) { var s = r && r.data && r.data.session; return s ? { token: s.access_token, uid: s.user.id } : null; })
      .catch(function () { return null; });
  }
  function call(action, extra) {
    return session().then(function (a) {
      if (!a) { var e = new Error('signin'); e.code = 'signin'; throw e; }
      return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.token, apikey: SB_ANON }, body: JSON.stringify(Object.assign({ action: action }, extra || {})) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) { var e = new Error(b.error || 'failed'); e.code = b.error || 'failed'; e.body = b; throw e; } return b; }); });
    });
  }
  function history() {
    return session().then(function (a) {
      if (!a) return [];
      return fetch(SB_URL + '/rest/v1/mock_sessions?select=id,day,started_at,status,level,topics,questions,scorecard&order=started_at.desc&limit=20',
        { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + a.token } }).then(function (r) { return r.ok ? r.json() : []; });
    }).catch(function () { return []; });
  }
  function todayIST() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
  function minutesLeft(s) { return (s.minutes || 15) - (Date.now() - new Date(s.started_at).getTime()) / 60000; }

  /* ---------- views ---------- */
  function show(id) { ['aiSetup', 'aiRoom', 'aiCard'].forEach(function (x) { $('#' + x).hidden = x !== id; }); window.scrollTo(0, 0); }
  function chips(host, list, cur, key) {
    host.innerHTML = list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<button type="button" class="ai-chip' + (v === cur ? ' on' : '') + '" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '">' + esc(l) + '</button>'; }).join('');
    host.onclick = function (e) { var b = e.target.closest('.ai-chip'); if (!b) return; state[key] = b.dataset.v; chips(host, list, state[key], key); };
  }
  function notice(html, kind) { var n = $('#aiNotice'); n.innerHTML = html; n.className = 'ai-notice' + (kind ? ' ' + kind : ''); n.hidden = !html; }

  function renderSetup() {
    chips($('#aiTopics'), TOPICS, state.topic, 'topic');
    chips($('#aiLevels'), LEVELS, state.level, 'level');
    var go = $('#aiStart');
    notice('');
    if (!state.auth) { go.textContent = 'Log in to start'; go.dataset.mode = 'login'; renderHistory(); return; }
    var h = state.history, today = todayIST();
    var running = h.filter(function (s) { return s.status === 'active' && minutesLeft({ started_at: s.started_at, minutes: 15 }) > -5; })[0];
    var used = h.filter(function (s) { return s.day === today && s.status !== 'failed'; })[0];
    if (running) { go.textContent = 'Resume your interview'; go.dataset.mode = 'resume'; go.dataset.id = running.id; }
    else if (used) {
      go.textContent = 'Next interview unlocks tomorrow'; go.dataset.mode = 'limit';
      notice('You\'ve had today\'s interview. ' + (used.scorecard ? '<button type="button" class="ai-link" data-open="' + used.id + '">See today\'s scorecard</button>' : '') + ' A new one unlocks at midnight (India time).', 'info');
    } else { go.textContent = 'Start the interview'; go.dataset.mode = 'start'; }
    renderHistory();
  }
  function renderHistory() {
    var done = state.history.filter(function (s) { return s.status === 'done' && s.scorecard; });
    var box = $('#aiHistory');
    if (!done.length) { box.hidden = true; return; }
    box.hidden = false;
    $('#aiHistList').innerHTML = done.map(function (s) {
      var t = (s.topics || ['mixed'])[0], d = new Date(s.started_at);
      return '<li><button type="button" data-open="' + s.id + '"><span class="ai-hs">' + s.scorecard.overall + '</span><span><b>' + esc(NAME[t] || t) + ' · ' + esc(s.level || '') + '</b><small>' +
        d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' + (s.questions || []).length + ' questions</small></span><span class="ai-hgo">View</span></button></li>';
    }).join('');
  }

  /* ---------- interview room ---------- */
  function bubble(role, text, extra) {
    var log = $('#aiLog'), el = document.createElement('div');
    el.className = 'ai-msg ' + (role === 'interviewer' ? 'them' : 'me') + (extra ? ' ' + extra : '');
    el.innerHTML = (role === 'interviewer' ? '<span class="ai-av" aria-hidden="true">AI</span>' : '') + '<div class="ai-b">' + (text === '(skipped)' ? '<p><em>Skipped</em></p>' : fmt(text)) + '</div>';
    log.appendChild(el); el.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return el;
  }
  function typing(on) {
    var t = $('#aiTyping'); if (on && !t) { t = bubble('interviewer', '…', 'typing'); t.id = 'aiTyping'; t.querySelector('.ai-b').innerHTML = '<span class="ai-dots"><i></i><i></i><i></i></span>'; }
    if (!on && t) t.remove();
  }
  function progress() {
    var s = state.sess; $('#aiQn').textContent = 'Question ' + Math.min(s.q_index + 1, s.total) + ' of ' + s.total;
    $('#aiTopicLbl').textContent = (NAME[(s.topics || ['mixed'])[0]] || 'Mixed') + ' · ' + (s.level || '');
  }
  function tick() {
    var s = state.sess; if (!s) return;
    var left = Math.max(0, minutesLeft(s) * 60), m = Math.floor(left / 60), sec = Math.floor(left % 60);
    var el = $('#aiTimer'); el.textContent = m + ':' + (sec < 10 ? '0' : '') + sec; el.classList.toggle('low', left < 120);
    if (left <= 0 && !state.busy && s.status === 'active') { clearInterval(state.timer); bubble('interviewer', 'We are out of time, so let\'s stop here. Let me put your feedback together.'); finish(); }
  }
  function enterRoom(s) {
    state.sess = s; show('aiRoom'); $('#aiLog').innerHTML = ''; $('#aiComposer').hidden = false; $('#aiScoring').hidden = true; $('#aiScoring').innerHTML = scoringHtml;
    (s.turns || []).forEach(function (t) { bubble(t.role, t.content); });
    progress(); clearInterval(state.timer); state.timer = setInterval(tick, 1000); tick();
    var ta = $('#aiInput'); ta.value = ''; ta.focus({ preventScroll: true }); count();
    if (s.status === 'scoring') finish();
  }
  function count() { var n = $('#aiInput').value.length; $('#aiCount').textContent = n > 2400 ? n + ' / 3000' : ''; $('#aiSend').disabled = !$('#aiInput').value.trim() || state.busy; }
  function send(skip) {
    if (state.busy || !state.sess) return;
    var ta = $('#aiInput'), text = ta.value.trim();
    if (!skip && !text) return;
    state.busy = true; count();
    bubble('candidate', skip ? '(skipped)' : text); ta.value = ''; count(); typing(true);
    call(skip ? 'skip' : 'reply', skip ? { session: state.sess.id } : { session: state.sess.id, text: text }).then(function (r) {
      typing(false); bubble('interviewer', r.reply); state.sess.q_index = r.q_index; progress(); state.busy = false; count();
      if (r.done) { state.sess.status = 'scoring'; finish(); } else ta.focus({ preventScroll: true });
    }).catch(function (e) {
      typing(false); state.busy = false; count();
      if (e.code === 'time_up' || e.code === 'over') { finish(); return; }
      bubble('interviewer', 'Sorry, that did not go through. Please send your answer again.', 'err');
      if (!skip) { ta.value = text; count(); }
    });
  }
  function finish() {
    if (!state.sess) return;
    clearInterval(state.timer); state.busy = true; $('#aiComposer').hidden = true; $('#aiScoring').hidden = false;
    var id = state.sess.id, tries = 0;
    (function go() {
      call('finish', { session: id }).then(function (r) {
        state.busy = false; track('ai_interview_finish', { overall: r.scorecard.overall });
        return history().then(function (h) { state.history = h; openCard(id, r.scorecard); });
      }).catch(function () {
        if (++tries < 3) { setTimeout(go, 2500); return; }
        state.busy = false; $('#aiScoring').innerHTML = '<p>The feedback could not be written just now. <button type="button" class="ai-link" id="aiRetry">Try again</button></p>';
        $('#aiRetry').onclick = function () { $('#aiScoring').innerHTML = scoringHtml; tries = 0; go(); };
      });
    })();
  }
  var scoringHtml = '';

  /* ---------- scorecard ---------- */
  var answers = {};
  function answerFor(id, topic) {
    if (answers[topic]) return Promise.resolve(answers[topic][id] || '');
    return fetch('/assets/answers/' + topic + '.json').then(function (r) { return r.json(); }).then(function (d) { answers[topic] = d.answers || {}; return answers[topic][id] || ''; }).catch(function () { return ''; });
  }
  function band(n) { return n >= 80 ? 'Interview ready' : n >= 60 ? 'Nearly there' : n >= 40 ? 'Getting there' : 'Needs work'; }
  function openCard(id, card) {
    var s = state.history.filter(function (x) { return x.id === id; })[0] || state.sess || {};
    card = card || s.scorecard; if (!card) return;
    show('aiCard');
    var topic = (s.topics || ['mixed'])[0];
    var weak = card.questions.filter(function (q) { return q.score <= 3; }).map(function (q) { return q.topic; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
    var learn = weak.map(function (t) { return LEARN[t] || [(window.Readiness && Readiness.topicUrl ? Readiness.topicUrl(t) : '/questions'), NAME[t] + ' questions']; });
    $('#aiCardBody').innerHTML =
      '<div class="ai-sum"><div class="ai-ring" style="--p:' + card.overall + '"><b>' + card.overall + '</b><small>of 100</small></div><div><span class="ai-kick">' + esc(band(card.overall)) + ' · ' + esc(NAME[topic] || 'Mixed') + ' · ' + esc(s.level || '') + '</span>' +
        '<h2>Your interview feedback</h2><p>' + esc(card.verdict) + '</p></div></div>' +
      '<div class="ai-crit">' + CRIT.map(function (c) { var v = card.criteria[c[0]] || { score: 1, note: '' }; return '<div class="ai-cr"><div class="ai-crh"><b>' + c[1] + '</b><span>' + v.score + ' / 5</span></div><i class="ai-meter"><i style="width:' + (v.score * 20) + '%"></i></i><p>' + esc(v.note) + '</p></div>'; }).join('') + '</div>' +
      '<h3 class="ai-h3">Question by question</h3>' +
      card.questions.map(function (q, i) {
        return '<details class="ai-q"' + (i === 0 ? ' open' : '') + '><summary><span class="ai-qs s' + q.score + '">' + q.score + '/5</span><span class="ai-qt"><small>Question ' + (i + 1) + ' · ' + esc(NAME[q.topic] || q.topic) + '</small>' + esc(q.q) + '</span></summary>' +
          (q.went_well.length ? '<div class="ai-ql good"><b>What went well</b><ul>' + q.went_well.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
          (q.improve.length ? '<div class="ai-ql fix"><b>What to improve</b><ul>' + q.improve.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
          '<button type="button" class="ai-link" data-model="' + esc(q.id) + '" data-topic="' + esc(q.topic) + '">Show the model answer</button><div class="ai-model" hidden></div></details>';
      }).join('') +
      (card.next_steps.length || learn.length ? '<h3 class="ai-h3">What to do next</h3><ul class="ai-next">' + card.next_steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<div class="ai-acts">' + learn.map(function (l) { return '<a class="cr-btn ghost" href="' + l[0] + '">' + esc(l[1]) + '</a>'; }).join('') + '</div>' : '') +
      '<div class="ai-acts end"><button type="button" class="cr-btn ghost" data-transcript="' + esc(id) + '">Read the transcript</button><button type="button" class="cr-btn" id="aiBack">Back to AI interviews</button></div><div id="aiTranscript" hidden></div>';
  }
  document.addEventListener('click', function (e) {
    var m = e.target.closest('[data-model]');
    if (m) {
      var box = m.nextElementSibling;
      if (!box.hidden) { box.hidden = true; m.textContent = 'Show the model answer'; return; }
      answerFor(m.dataset.model, m.dataset.topic).then(function (h) { box.innerHTML = h || '<p>No model answer for this one.</p>'; box.hidden = false; m.textContent = 'Hide the model answer'; });
      return;
    }
    var o = e.target.closest('[data-open]'); if (o) { openCard(o.dataset.open); return; }
    var tr = e.target.closest('[data-transcript]');
    if (tr) {
      var tb = $('#aiTranscript');
      if (!tb.hidden) { tb.hidden = true; return; }
      call('state', { session: tr.dataset.transcript }).then(function (r) {
        tb.innerHTML = '<h3 class="ai-h3">Transcript</h3>' + r.session.turns.map(function (t) { return '<div class="ai-tl ' + (t.role === 'interviewer' ? 'them' : 'me') + '"><b>' + (t.role === 'interviewer' ? 'Interviewer' : 'You') + '</b>' + (t.content === '(skipped)' ? '<p><em>Skipped</em></p>' : fmt(t.content)) + '</div>'; }).join('');
        tb.hidden = false; tb.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      return;
    }
    if (e.target.closest('#aiBack')) { show('aiSetup'); renderSetup(); }
  });

  /* ---------- wiring ---------- */
  function start() {
    var go = $('#aiStart'), mode = go.dataset.mode;
    if (mode === 'login') { var b = $('.snav-auth .btn-nav'); if (b) b.click(); return; }
    if (mode === 'limit' || state.busy) return;
    state.busy = true; go.disabled = true; var label = go.textContent; go.textContent = 'Starting…';
    var p = mode === 'resume' ? call('state', { session: go.dataset.id }) : call('start', { topic: state.topic, level: state.level });
    p.then(function (r) { state.busy = false; go.disabled = false; go.textContent = label; if (!r.resumed && mode !== 'resume') track('ai_interview_start', { topic: state.topic, level: state.level }); enterRoom(r.session); })
      .catch(function (e) {
        state.busy = false; go.disabled = false; go.textContent = label;
        if (e.code === 'limit') { history().then(function (h) { state.history = h; renderSetup(); }); return; }
        if (e.code === 'not_configured') { notice('The AI interviewer is being set up. Please check back soon.', 'info'); return; }
        if (e.code === 'signin') { state.auth = null; renderSetup(); return; }
        notice('Something went wrong starting the interview. Please try again.', 'err');
      });
  }
  function init() {
    scoringHtml = $('#aiScoring').innerHTML;
    $('#aiStart').addEventListener('click', start);
    $('#aiSend').addEventListener('click', function () { send(false); });
    $('#aiSkip').addEventListener('click', function () { send(true); });
    // ending early needs a second tap, so a stray tap does not end the interview
    var endBtn = $('#aiEnd'), armed = null;
    endBtn.addEventListener('click', function () {
      if (state.busy) return;
      if (!armed) { endBtn.textContent = 'Tap again to end'; endBtn.classList.add('armed'); armed = setTimeout(function () { armed = null; endBtn.textContent = 'End'; endBtn.classList.remove('armed'); }, 3000); return; }
      clearTimeout(armed); armed = null; endBtn.textContent = 'End'; endBtn.classList.remove('armed');
      bubble('interviewer', 'Okay, let\'s stop here. Let me put your feedback together.'); finish();
    });
    var ta = $('#aiInput');
    ta.addEventListener('input', function () { count(); ta.style.height = 'auto'; ta.style.height = Math.min(260, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false); } });
    session().then(function (a) { state.auth = a; return a ? history() : []; }).then(function (h) { state.history = h; renderSetup(); });
    window.addEventListener('droidly:signed-in', function () { session().then(function (a) { state.auth = a; return history(); }).then(function (h) { state.history = h; renderSetup(); }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
