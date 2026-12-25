/* Droidly AI mock interviewer (24-25 Dec 2026): setup, the interview room, the scorecard and history.
   Two modes: 'ai' (the AI interviewer asks and follows up) and 'self' (self-review: answer on the clock, compare with the
   model answer, rate yourself), used when no AI is switched on, today's AI interviews are booked up, or the AI is busy.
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
  var STYLES = [['product', 'Product company'], ['startup', 'Startup'], ['bigtech', 'Big tech']];
  var CRIT = [['correctness', 'Correctness'], ['depth', 'Depth'], ['tradeoffs', 'Trade-offs'], ['communication', 'Communication']];
  var LEARN = { android: ['/courses/android-fundamentals/', 'Android Fundamentals course'], coroutines: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'], flows: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'],
    compose: ['/courses/jetpack-compose/', 'Jetpack Compose course'], architecture: ['/courses/mvvm-architecture/', 'MVVM and Architecture course'] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function fmt(s) { return esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/\n/g, '<br>') + '</p>'; }).join(''); }
  function track(e, p) { try { gtag('event', e, p || {}); } catch (x) { /* no analytics */ } }
  var state = { topic: 'mixed', level: 'SDE 2', style: 'product', answer: 'voice', voice: true, sess: null, auth: null, busy: false, timer: null, history: [], why: '', reveal: -1, kept: '' };
  var cfg = { ai: true, providers: [] };
  var RATE = [['got', 'Nailed it'], ['partly', 'Partly'], ['missed', 'Missed it']];
  var RATED = { got: 'Nailed it', partly: 'Partly', missed: 'Missed it', skipped: 'Skipped' };
  var WHY = {
    no_ai: 'Self-review round. The AI interviewer is switched off right now, so you answer each question on the clock, then compare with the model answer and rate yourself.',
    cap: 'Today\'s AI interviews are fully booked, so this round is self-review: answer each question on the clock, then compare with the model answer and rate yourself.',
    busy: 'The AI interviewer is busy, so the rest of this round is self-review: answer, compare with the model answer and rate yourself.',
    score: 'AI feedback isn\'t available right now, so score this round yourself: compare each answer with the model answer and rate it.',
    '': 'Self-review round: answer each question, then compare with the model answer and rate yourself.'
  };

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
  // A sign-in token can look valid here but be refused by the server (session ended or rotated in another tab):
  // refresh it once through Supabase and try again before giving up.
  function refreshed() {
    return (window.supabase && window.supabase.createClient ? Promise.resolve() : loadJs('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))
      .then(function () { var c = window.DroidlyDb || (window.DroidlyDb = window.supabase.createClient(SB_URL, SB_ANON)); return c.auth.refreshSession(); })
      .then(function (r) { var s = r && r.data && r.data.session; return s ? { token: s.access_token, uid: s.user.id } : null; })
      .catch(function () { return null; });
  }
  function call(action, extra, retried) {
    return (retried ? refreshed() : session()).then(function (a) {
      if (!a) { var e = new Error('signin'); e.code = 'signin'; throw e; }
      return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.token, apikey: SB_ANON }, body: JSON.stringify(Object.assign({ action: action }, extra || {})) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) { var e = new Error(b.error || 'failed'); e.code = b.error || 'failed'; e.body = b; throw e; } return b; }); });
    }).catch(function (e) {
      if (e.code === 'signin' && !retried) return call(action, extra, true);
      throw e;
    });
  }
  function history() {
    return session().then(function (a) {
      if (!a) return [];
      return fetch(SB_URL + '/rest/v1/mock_sessions?select=id,day,started_at,status,mode,level,topics,questions,scorecard&order=started_at.desc&limit=20',
        { headers: { apikey: SB_ANON, Authorization: 'Bearer ' + a.token } }).then(function (r) { return r.ok ? r.json() : []; });
    }).catch(function () { return []; });
  }
  function todayIST() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
  function minutesLeft(s) { return (s.minutes || 15) - (Date.now() - new Date(s.started_at).getTime()) / 60000; }

  /* ---------- voice typing: speak the answer, the box fills in as you talk ----------
     Uses the browser's own speech recognition (Chrome, Edge, Safari; not Firefox). Nothing is recorded or stored by
     Droidly: only the text lands in the answer box, where it can be edited before sending. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var MIC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/></svg>';
  var dict = { rec: null, on: false, ta: null, btn: null, base: '', final: '' };
  function speechLang() {
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return 'en-IN';
    var l = navigator.language || 'en-US'; return /^en/i.test(l) ? l : 'en-US';
  }
  function micHtml() { return SR ? '<button type="button" class="ai-mic" data-mic aria-pressed="false" title="Speak your answer">' + MIC + '<span>Speak</span></button>' : ''; }
  function micState(on, msg) {
    var b = dict.btn; if (!b) return;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    b.querySelector('span').innerHTML = on ? '<i class="ai-ml">Listening… tap to stop</i><i class="ai-ms">Stop</i>' : 'Speak';
    var bar = b.closest('.ai-cbar'), m = bar && bar.parentNode.querySelector('.ai-micmsg');
    if (msg) { if (!m && bar) { m = document.createElement('p'); m.className = 'ai-micmsg'; bar.parentNode.insertBefore(m, bar.nextSibling); } if (m) m.textContent = msg; }
    else if (m) m.remove();
  }
  function joinText(a, b) { b = String(b || '').replace(/^\s+/, ''); if (!b) return a; return a + (a && !/\s$/.test(a) ? ' ' : '') + b; }
  function dictStart(ta, btn) {
    if (!SR || !ta) return;
    dictStop();
    var rec = new SR();
    rec.lang = speechLang(); rec.continuous = true; rec.interimResults = true;
    dict = { rec: rec, on: true, ta: ta, btn: btn, base: ta.value, final: '' };
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) { var r = e.results[i]; if (r.isFinal) dict.final += r[0].transcript + ' '; else interim += r[0].transcript; }
      ta.value = joinText(dict.base, dict.final + interim).slice(0, 3000);
      ta.dispatchEvent(new Event('input'));                    // not trusted: the base text stays as it was
      ta.scrollTop = ta.scrollHeight;
      autoArm();
    };
    rec.onerror = function (e) {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      var msg = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it for droidly.io in your browser\'s site settings, then tap Speak again.'
        : e.error === 'network' ? 'Voice typing needs an internet connection. You can still type your answer.'
        : 'Voice typing stopped. Tap Speak to try again, or type your answer.';
      dict.on = false; micState(false, msg); track('ai_voice_error', { error: e.error });
    };
    rec.onend = function () {                                  // browsers stop after a pause; keep listening until tapped
      if (dict.rec !== rec) return;
      if (dict.on) { dict.base = ta.value; dict.final = ''; try { rec.start(); return; } catch (x) { /* fall through */ } }
      dict.on = false; micState(false);
    };
    try { rec.start(); micState(true); ta.focus({ preventScroll: true }); track('ai_voice_start'); } catch (x) { dict.on = false; micState(false, 'Voice typing could not start. You can still type your answer.'); }
  }
  function dictStop() {
    var r = dict.rec; dict.on = false; if (typeof autoCancel === 'function' && talk) autoCancel(); face('');
    if (r) { try { r.stop(); } catch (x) { /* already stopped */ } }
    micState(false); dict = { rec: null, on: false, ta: null, btn: dict.btn, base: '', final: '' };
  }
  // typing by hand while listening: keep what was typed and add new speech after it
  document.addEventListener('input', function (e) { if (e.isTrusted && dict.on && e.target === dict.ta) { dict.base = e.target.value; dict.final = ''; autoCancel(); } }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) dictStop(); });

  /* ---------- voice conversation: the interviewer speaks, then listens; your answer is sent when you pause ---------- */
  var TTS = window.speechSynthesis, AUTO_MS = 3500;
  function canTalk() { return !!(SR && TTS && window.SpeechSynthesisUtterance); }
  var talk = { voiceObj: null, timer: null, until: 0, tick: null };
  function pickVoice() {
    if (talk.voiceObj || !TTS) return talk.voiceObj;
    var vs = TTS.getVoices() || [], want = speechLang();
    talk.voiceObj = vs.filter(function (v) { return v.lang === want; })[0] || vs.filter(function (v) { return /^en-(IN|GB)/.test(v.lang); })[0] ||
      vs.filter(function (v) { return /^en/.test(v.lang) && /Google|Natural|Samantha|Daniel/i.test(v.name); })[0] || vs.filter(function (v) { return /^en/.test(v.lang); })[0] || null;
    return talk.voiceObj;
  }
  if (TTS && TTS.addEventListener) TTS.addEventListener('voiceschanged', function () { talk.voiceObj = null; pickVoice(); });
  function face(mode) { var f = $('#aiFace'); if (!f) return; f.classList.toggle('speaking', mode === 'speaking'); f.classList.toggle('listening', mode === 'listening'); }
  function sayable(text) {
    return String(text || '').replace(/`([^`]+)`/g, '$1').replace(/```[\s\S]*?```/g, ' (code example on screen) ').replace(/\s+/g, ' ').trim();
  }
  // Speak the interviewer's message (in sentence-sized pieces: long utterances get cut off in some browsers).
  function speak(text, done) {
    if (!TTS || !state.voice) { if (done) done(); return; }
    shush(); dictStop();
    var parts = sayable(text).match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || [];
    if (!parts.length) { if (done) done(); return; }
    var i = 0, v = pickVoice();
    face('speaking');
    (function next() {
      if (!state.voice) { face(''); return; }
      if (i >= parts.length) { face(''); if (done) done(); return; }
      var u = new SpeechSynthesisUtterance(parts[i++].trim());
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = speechLang();
      u.rate = 1.02; u.onend = next; u.onerror = function () { face(''); if (done) done(); };
      TTS.speak(u);
    })();
  }
  function shush() { if (TTS) { try { TTS.cancel(); } catch (e) { /* ignore */ } } face(''); }
  // After the interviewer speaks: listen, and send once the candidate pauses.
  function listenForAnswer() {
    if (!state.voice || state.answer !== 'voice' || state.busy || !state.sess || state.sess.mode === 'self' || state.sess.status !== 'active') return;
    var ta = $('#aiInput'), mic = $('#aiComposer [data-mic]');
    if (!ta || !mic || $('#aiComposer').hidden) return;
    dictStart(ta, mic); dict.auto = true; face('listening');
  }
  function autoArm() {                                         // called on every bit of speech
    if (!dict.auto || !dict.ta || !dict.ta.value.trim()) return;
    talk.until = Date.now() + AUTO_MS;
    if (!talk.tick) talk.tick = setInterval(autoTick, 250);
    autoTick();
  }
  function autoTick() {
    var box = $('#aiAuto'); if (!box) return;
    if (!dict.auto || !dict.on) { autoCancel(); return; }
    var left = Math.max(0, talk.until - Date.now());
    box.hidden = false;
    box.innerHTML = '<i style="width:' + Math.round(100 - left / AUTO_MS * 100) + '%"></i><span>' + (left > 0 ? 'Sending when you pause · tap Stop to keep editing' : 'Sending…') + '</span>';
    if (left <= 0) { autoCancel(); send(false); }
  }
  function autoCancel() { clearInterval(talk.tick); talk.tick = null; var box = $('#aiAuto'); if (box) { box.hidden = true; box.innerHTML = ''; } if (dict) dict.auto = false; }

  /* ---------- views ---------- */
  function show(id) { ['aiSetup', 'aiRoom', 'aiCard'].forEach(function (x) { $('#' + x).hidden = x !== id; }); window.scrollTo(0, 0); }
  function chips(host, list, cur, key) {
    host.innerHTML = list.map(function (x) { var v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return '<button type="button" class="ai-chip' + (v === cur ? ' on' : '') + '" data-v="' + esc(v) + '" aria-pressed="' + (v === cur) + '">' + esc(l) + '</button>'; }).join('');
    host.onclick = function (e) { var b = e.target.closest('.ai-chip'); if (!b) return; state[key] = b.dataset.v; chips(host, list, state[key], key); };
  }
  function notice(html, kind) { var n = $('#aiNotice'); n.innerHTML = html; n.className = 'ai-notice' + (kind ? ' ' + kind : ''); n.hidden = !html; }

  function loadConfig() {
    return call('config').then(function (c) {
      cfg = c || cfg;
      var f = $('#aiFine'), base = 'Answer in your own words, as you would out loud. Your answers are saved in your account so you can see your feedback later. Don\'t include personal or confidential company details.';
      if (cfg.ai && cfg.providers.length) base += ' To run the interview, your answers are sent to ' + cfg.providers.join(' or ') + (cfg.providers.indexOf('Mistral') >= 0 ? ', whose free plan may use them to improve its models.' : '.');
      if (SR) base += ' Voice typing uses your browser\'s speech recognition, which may send the audio to its maker (Google in Chrome, Apple in Safari) to turn it into text. Droidly only keeps the text.';
      if (f) f.textContent = base;
      if (cfg.perDay === 0) { var hp = $('.ai-hero p'); if (hp) hp.textContent = hp.textContent.replace(/,? one interview a day\.?/, '.'); }
    }).catch(function () { /* keep the defaults */ });
  }
  function renderSetup() {
    chips($('#aiTopics'), TOPICS, state.topic, 'topic');
    chips($('#aiLevels'), LEVELS, state.level, 'level');
    chips($('#aiStyles'), STYLES, state.style, 'style');
    if (canTalk()) { $('#aiModeField').hidden = false; chips($('#aiModes'), [['voice', 'Voice'], ['text', 'Typing']], state.answer, 'answer'); }
    else state.answer = 'text';
    var go = $('#aiStart');
    notice('');
    if (!state.auth) { go.textContent = 'Log in to start'; go.dataset.mode = 'login'; renderHistory(); return; }
    var h = state.history, today = todayIST();
    var running = h.filter(function (s) { return s.day === today && s.status !== 'done' && s.status !== 'failed' && (s.mode === 'self' || s.status === 'scoring' || minutesLeft({ started_at: s.started_at, minutes: 15 }) > -5); })[0];
    var used = cfg.unlimited ? null : h.filter(function (s) { return s.day === today && s.status !== 'failed'; })[0];   // no daily limit for the owner
    if (running) { go.textContent = 'Resume your interview'; go.dataset.mode = 'resume'; go.dataset.id = running.id; }
    else if (used) {
      go.textContent = 'Next interview unlocks tomorrow'; go.dataset.mode = 'limit';
      notice('You\'ve had today\'s interview. ' + (used.scorecard ? '<button type="button" class="ai-link" data-open="' + used.id + '">See today\'s scorecard</button>' : '') + ' A new one unlocks at midnight (India time).', 'info');
    } else {
      go.textContent = cfg.ai ? 'Start the interview' : 'Start the self-review round'; go.dataset.mode = 'start';
      if (!cfg.ai) notice('The AI interviewer is switched off right now. You can still practise: answer 3 questions on the clock, then compare each with the model answer and rate yourself.', 'info');
    }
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
    el.innerHTML = (role === 'interviewer' ? '<span class="ai-av" aria-hidden="true">' + esc(initials()) + '</span>' : '') + '<div class="ai-b">' + (text === '(skipped)' ? '<p><em>Skipped</em></p>' : fmt(text)) + '</div>';
    log.appendChild(el); el.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return el;
  }
  function typing(on) {
    var t = $('#aiTyping'); if (on && !t) { t = bubble('interviewer', '…', 'typing'); t.id = 'aiTyping'; t.querySelector('.ai-b').innerHTML = '<span class="ai-dots"><i></i><i></i><i></i></span>'; }
    if (!on && t) t.remove();
  }
  function initials() { var p = state.sess && state.sess.persona; return p && p.name ? p.name.slice(0, 1).toUpperCase() : 'AI'; }
  function progress() {
    var s = state.sess, p = s.persona, ph = s.mode === 'self' ? 'questions' : (s.phase || 'questions');
    var step = ph === 'warmup' ? 'Introductions' : ph === 'closing' ? 'Your questions' : 'Question ' + Math.min(s.q_index + 1, s.total) + ' of ' + s.total;
    var what = (NAME[(s.topics || ['mixed'])[0]] || 'Mixed') + ' · ' + (s.level || '');
    $('#aiTopicLbl').innerHTML = p && p.name && s.mode !== 'self' ? esc(p.name) + '<span class="ai-qmeta"> · ' + esc(p.title || 'Interviewer') + '</span>' : esc(what);
    $('#aiQn').innerHTML = esc(step) + (p && s.mode !== 'self' ? '<span class="ai-qmeta"> · ' + esc(what) + '</span>' : '');
    $('#aiFaceIn').textContent = s.mode === 'self' ? '✓' : initials();
    $('#aiFace').hidden = false;
    var sk = $('#aiSkip'); if (sk) sk.textContent = ph === 'warmup' ? 'Skip the intro' : ph === 'closing' ? 'No questions, finish' : 'Skip this question';
  }
  function tick() {
    var s = state.sess; if (!s) return;
    var left = Math.max(0, minutesLeft(s) * 60), m = Math.floor(left / 60), sec = Math.floor(left % 60);
    var el = $('#aiTimer'); el.textContent = m + ':' + (sec < 10 ? '0' : '') + sec; el.classList.toggle('low', left < 120);
    if (left <= 0 && !state.busy && s.status === 'active') {
      clearInterval(state.timer);
      if (s.mode === 'self') { if ($('#aiSelfInput')) renderSelf(); return; }   // self-review: rating can go on after the clock
      bubble('interviewer', 'We are out of time, so let\'s stop here. Let me put your feedback together.'); finish();
    }
  }
  function enterRoom(s, why) {
    if (s.mode === 'self') { enterSelf(s, why); return; }
    state.sess = s; show('aiRoom'); $('#aiSelf').hidden = true; $('#aiLog').hidden = false; $('#aiLog').innerHTML = ''; $('#aiComposer').hidden = false; $('#aiScoring').hidden = true; $('#aiScoring').innerHTML = scoringHtml;
    (s.turns || []).forEach(function (t) { bubble(t.role, t.content); });
    progress(); clearInterval(state.timer); state.timer = setInterval(tick, 1000); tick();
    var ta = $('#aiInput'); ta.value = ''; ta.focus({ preventScroll: true }); count();
    $('#aiVoice').hidden = !canTalk(); voiceBtn();
    if (s.status === 'scoring') { finish(); return; }
    var lastT = (s.turns || []).filter(function (t) { return t.role === 'interviewer'; }).pop();
    if (lastT && state.answer === 'voice') speak(lastT.content, listenForAnswer);
  }
  var SPK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z"/>';
  function voiceBtn() { var b = $('#aiVoice'); if (!b) return;
    b.innerHTML = SPK + (state.voice ? '<path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>' : '<path d="M22 9l-6 6M16 9l6 6"/></svg>') + '<span>' + (state.voice ? 'Voice on' : 'Voice off') + '</span>';
    b.setAttribute('aria-label', state.voice ? 'Interviewer voice on' : 'Interviewer voice off'); b.setAttribute('aria-pressed', String(state.voice)); b.classList.toggle('off', !state.voice); }
  function count() { var n = $('#aiInput').value.length; $('#aiCount').textContent = n > 2400 ? n + ' / 3000' : ''; $('#aiSend').disabled = !$('#aiInput').value.trim() || state.busy; }
  function send(skip) {
    if (state.busy || !state.sess) return;
    dictStop();
    var ta = $('#aiInput'), text = ta.value.trim();
    if (!skip && !text) return;
    state.busy = true; count();
    var mine = bubble('candidate', skip ? '(skipped)' : text); ta.value = ''; count(); typing(true);
    call(skip ? 'skip' : 'reply', skip ? { session: state.sess.id } : { session: state.sess.id, text: text }).then(function (r) {
      typing(false); bubble('interviewer', r.reply); state.sess.q_index = r.q_index; if (r.phase) state.sess.phase = r.phase; progress(); state.busy = false; count();
      if (r.done) { state.sess.status = 'scoring'; speak(r.reply); finish(); } else { ta.focus({ preventScroll: true }); speak(r.reply, listenForAnswer); }
    }).catch(function (e) {
      typing(false); state.busy = false; count();
      if (e.code === 'time_up' || e.code === 'over') { finish(); return; }
      if (e.code === 'busy') {                       // nothing was saved: offer to send again or carry on as self-review
        mine.remove(); state.kept = skip ? '' : text;
        var b = bubble('interviewer', 'The AI interviewer is busy right now and could not reply.', 'err');
        b.querySelector('.ai-b').insertAdjacentHTML('beforeend', '<p class="ai-row"><button type="button" class="ai-link" data-retry>Try again</button><button type="button" class="ai-link" data-toself="busy">Switch to self-review</button></p>');
        if (!skip) { ta.value = text; count(); }
        track('ai_interview_busy', { at: 'reply' });
        return;
      }
      bubble('interviewer', 'Sorry, that did not go through. Please send your answer again.', 'err');
      if (!skip) { ta.value = text; count(); }
    });
  }
  function finish() {
    if (!state.sess) return;
    dictStop();
    clearInterval(state.timer); state.busy = true; $('#aiComposer').hidden = true; $('#aiSelf').hidden = true; $('#aiScoring').hidden = false; $('#aiScoring').innerHTML = scoringHtml;
    var id = state.sess.id, tries = 0;
    (function go() {
      call('finish', { session: id }).then(function (r) {
        state.busy = false; track('ai_interview_finish', { overall: r.scorecard.overall });
        return history().then(function (h) { state.history = h; openCard(id, r.scorecard); });
      }).catch(function (e) {
        if (e && e.code === 'busy') {
          state.busy = false; track('ai_interview_busy', { at: 'finish' });
          $('#aiScoring').innerHTML = '<p>AI feedback isn\'t available right now.</p><p class="ai-row"><button type="button" class="ai-link" id="aiRetry">Try again</button><button type="button" class="ai-link" data-toself="score">Score it yourself</button></p>';
          $('#aiRetry').onclick = function () { $('#aiScoring').innerHTML = scoringHtml; tries = 0; state.busy = true; go(); };
          return;
        }
        if (++tries < 3) { setTimeout(go, 2500); return; }
        state.busy = false; $('#aiScoring').innerHTML = '<p>The feedback could not be written just now. <button type="button" class="ai-link" id="aiRetry">Try again</button></p>';
        $('#aiRetry').onclick = function () { $('#aiScoring').innerHTML = scoringHtml; tries = 0; go(); };
      });
    })();
  }
  var scoringHtml = '';

  /* ---------- self-review ---------- */
  function switchToSelf(why) {
    if (!state.sess || state.busy) return;
    state.busy = true;
    var id = state.sess.id, kept = state.kept; state.kept = '';
    call('self', { session: id })
      .then(function () { return kept ? call('answer', { session: id, text: kept }).catch(function () { return null; }) : null; })
      .then(function () { return call('state', { session: id }); })
      .then(function (r) { state.busy = false; track('ai_interview_self', { why: why }); enterSelf(r.session, why); })
      .catch(function () { state.busy = false; });
  }
  function enterSelf(s, why) {
    state.sess = s; state.why = why != null ? why : state.why; state.reveal = -1; show('aiRoom');
    $('#aiLog').hidden = true; $('#aiComposer').hidden = true; $('#aiScoring').hidden = true; $('#aiSelf').hidden = false;
    progress(); clearInterval(state.timer); state.timer = setInterval(tick, 1000); tick();
    if (s.status === 'scoring') { finish(); return; }
    renderSelf();
  }
  function myAnswer(s, i) {
    return (s.turns || []).filter(function (t) { return t.role === 'candidate' && t.q_index === i && t.content !== '(skipped)'; }).map(function (t) { return t.content; });
  }
  function renderSelf() {
    dictStop();
    var s = state.sess, i = s.q_index, q = s.questions[i], box = $('#aiSelf');
    var mine = myAnswer(s, i), up = minutesLeft(s) <= 0, open = mine.length || state.reveal === i;
    var h = '<p class="ai-why">' + esc(WHY[state.why] || WHY['']) + '</p>' +
      '<div class="ai-sq"><small>Question ' + (i + 1) + ' of ' + s.total + ' · ' + esc(NAME[q.topic] || q.topic) + '</small><h2>' + esc(q.q) + '</h2></div>';
    if (open) {
      h += '<div class="ai-mine"><b>Your answer</b>' + (mine.length ? mine.map(fmt).join('') : '<p><em>You didn\'t answer this one.</em></p>') + '</div>' +
        '<div class="ai-modelbox"><b>Model answer</b><div class="ai-model" id="aiSelfModel"><span class="ai-dots"><i></i><i></i><i></i></span></div></div>' +
        (mine.length ? '<div class="ai-rate"><b>How close was your answer?</b><div class="ai-row">' + RATE.map(function (r) { return '<button type="button" class="cr-btn ghost ai-rb" data-rate="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div></div>'
          : '<div class="ai-row end"><button type="button" class="cr-btn" data-rate="skipped">' + (i + 1 < s.total ? 'Next question' : 'See my scorecard') + '</button></div>');
    } else if (up) {
      h += '<p class="ai-up">Time is up for answering.</p><div class="ai-row end"><button type="button" class="cr-btn ghost" data-reveal>Show the model answer</button></div>';
    } else {
      h += '<textarea id="aiSelfInput" rows="6" maxlength="3000" placeholder="Type your answer, as you would say it out loud…" aria-label="Your answer"></textarea>' +
        '<div class="ai-cbar"><button type="button" class="ai-link" data-reveal>Skip, show the model answer</button>' + micHtml() + '<span class="ai-count"></span><button type="button" class="cr-btn" id="aiSelfSend">Check my answer</button></div>';
    }
    box.innerHTML = h;
    if (open) answerFor(q.id, q.topic).then(function (a) { var m = $('#aiSelfModel'); if (m) m.innerHTML = a || '<p>No model answer for this one.</p>'; });
    var inp = $('#aiSelfInput'); if (inp) inp.focus({ preventScroll: true });
    progress();
  }
  function selfAnswer() {
    dictStop();
    var inp = $('#aiSelfInput'), text = inp ? inp.value.trim() : '';
    if (!text) { if (inp) { inp.focus(); inp.placeholder = 'Write something first, or skip to see the model answer.'; } return; }
    if (state.busy) return; state.busy = true;
    var s = state.sess, i = s.q_index;
    call('answer', { session: s.id, text: text }).then(function () {
      state.busy = false; (s.turns = s.turns || []).push({ role: 'candidate', q_index: i, content: text }); renderSelf();
    }).catch(function (e) {
      state.busy = false;
      if (e.code === 'time_up') { state.reveal = i; renderSelf(); return; }
      notice('');
    });
  }
  function selfRate(rating) {
    if (state.busy) return; state.busy = true;
    var s = state.sess;
    call(rating === 'skipped' ? 'skip' : 'rate', rating === 'skipped' ? { session: s.id } : { session: s.id, rating: rating }).then(function (r) {
      state.busy = false; s.ratings = s.ratings || {}; s.ratings[s.q_index] = rating; state.reveal = -1;
      if (r.done) { s.status = 'scoring'; finish(); return; }
      s.q_index = r.q_index; renderSelf(); window.scrollTo({ top: 0, behavior: 'smooth' });
    }).catch(function () { state.busy = false; });
  }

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
      (card.criteria ? '<div class="ai-crit">' + CRIT.map(function (c) { var v = card.criteria[c[0]] || { score: 1, note: '' }; return '<div class="ai-cr"><div class="ai-crh"><b>' + c[1] + '</b><span>' + v.score + ' / 5</span></div><i class="ai-meter"><i style="width:' + (v.score * 20) + '%"></i></i><p>' + esc(v.note) + '</p></div>'; }).join('') + '</div>' : '<p class="ai-why">Self-review round: these scores come from your own ratings.</p>') +
      '<h3 class="ai-h3">Question by question</h3>' +
      card.questions.map(function (q, i) {
        return '<details class="ai-q"' + (i === 0 ? ' open' : '') + '><summary><span class="ai-qs s' + q.score + '">' + q.score + '/5</span><span class="ai-qt"><small>Question ' + (i + 1) + ' · ' + esc(NAME[q.topic] || q.topic) + '</small>' + esc(q.q) + '</span></summary>' +
          (q.rating ? '<div class="ai-ql"><b>You rated this</b><p>' + esc(RATED[q.rating] || q.rating) + '</p></div>' : '') +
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
    if (e.target.closest('#aiBack')) { shush(); show('aiSetup'); renderSetup(); return; }
    var ts = e.target.closest('[data-toself]'); if (ts) { switchToSelf(ts.dataset.toself); return; }
    if (e.target.closest('[data-retry]')) { var eb = e.target.closest('.ai-msg'); if (eb) eb.remove(); state.kept = ''; send(false); return; }
    if (e.target.closest('#aiSelfSend')) { selfAnswer(); return; }
    var mic = e.target.closest('[data-mic]');
    if (mic) { if (dict.on && dict.btn === mic) dictStop(); else dictStart(mic.closest('.ai-composer, .ai-self').querySelector('textarea'), mic); return; }
    if (e.target.closest('[data-reveal]')) { state.reveal = state.sess.q_index; renderSelf(); return; }
    var rb = e.target.closest('[data-rate]'); if (rb) { selfRate(rb.dataset.rate); return; }
  });

  /* ---------- wiring ---------- */
  function start() {
    var go = $('#aiStart'), mode = go.dataset.mode;
    if (mode === 'login') { var b = $('.snav-auth .btn-nav'); if (b) b.click(); return; }
    if (mode === 'limit' || state.busy) return;
    state.voice = state.answer === 'voice' && canTalk();         // typing mode: the interviewer writes, it doesn't talk
    if (state.voice) { try { TTS.speak(new SpeechSynthesisUtterance('')); } catch (e) { /* unlock speech on this tap */ } }
    state.busy = true; go.disabled = true; var label = go.textContent; go.textContent = 'Starting…';
    var p = mode === 'resume' ? call('state', { session: go.dataset.id }) : call('start', { topic: state.topic, level: state.level, style: state.style });
    p.then(function (r) { state.busy = false; go.disabled = false; go.textContent = label; if (!r.resumed && mode !== 'resume') track('ai_interview_start', { topic: state.topic, level: state.level, style: state.style, answer: state.answer }); enterRoom(r.session, r.why || ''); })
      .catch(function (e) {
        state.busy = false; go.disabled = false; go.textContent = label;
        if (e.code === 'limit') { history().then(function (h) { state.history = h; renderSetup(); }); return; }
        if (e.code === 'signin') { state.auth = null; renderSetup(); return; }
        notice('Something went wrong starting the interview. Please try again.', 'err');
      });
  }
  function init() {
    scoringHtml = $('#aiScoring').innerHTML;
    if (SR) { var send0 = $('#aiSend'); send0.insertAdjacentHTML('beforebegin', micHtml()); }
    $('#aiStart').addEventListener('click', start);
    $('#aiSend').addEventListener('click', function () { send(false); });
    $('#aiSkip').addEventListener('click', function () { send(true); });
    // ending early needs a second tap, so a stray tap does not end the interview
    var endBtn = $('#aiEnd'), armed = null;
    endBtn.addEventListener('click', function () {
      if (state.busy) return;
      if (!armed) { endBtn.textContent = 'Tap again to end'; endBtn.classList.add('armed'); armed = setTimeout(function () { armed = null; endBtn.textContent = 'End'; endBtn.classList.remove('armed'); }, 3000); return; }
      clearTimeout(armed); armed = null; endBtn.textContent = 'End'; endBtn.classList.remove('armed'); shush();
      bubble('interviewer', 'Okay, let\'s stop here. Let me put your feedback together.'); finish();
    });
    $('#aiVoice').addEventListener('click', function () {
      state.voice = !state.voice; voiceBtn();
      if (!state.voice) { shush(); dictStop(); } track('ai_voice_toggle', { on: state.voice });
    });
    var ta = $('#aiInput');
    ta.addEventListener('input', function () { count(); ta.style.height = 'auto'; ta.style.height = Math.min(260, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false); } });
    session().then(function (a) { state.auth = a; return a ? Promise.all([history(), loadConfig()]).then(function (x) { return x[0]; }) : []; }).then(function (h) { state.history = h; renderSetup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && document.activeElement && document.activeElement.id === 'aiSelfInput') { e.preventDefault(); selfAnswer(); } });
    window.addEventListener('droidly:signed-in', function () { session().then(function (a) { state.auth = a; return history(); }).then(function (h) { state.history = h; renderSetup(); }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
