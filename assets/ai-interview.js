/* Droidly AI mock interviewer (24-25 Dec 2026; video-call layout with typed answers since 28 Dec 2026): setup, the interview room, the scorecard and history.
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
  var WHO = [['Arjun', 'Arjun'], ['Priya', 'Priya']];
  var CRIT = [['correctness', 'Correctness'], ['depth', 'Depth'], ['tradeoffs', 'Trade-offs'], ['communication', 'Communication']];
  var LEARN = { android: ['/courses/android-fundamentals/', 'Android Fundamentals course'], coroutines: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'], flows: ['/courses/kotlin-coroutines/', 'Coroutines and Flow course'],
    compose: ['/courses/jetpack-compose/', 'Jetpack Compose course'], architecture: ['/courses/mvvm-architecture/', 'MVVM and Architecture course'] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function para(s) { return esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').split(/\n{2,}/).map(function (p) { return p.trim() ? '<p>' + p.trim().replace(/\n/g, '<br>') + '</p>' : ''; }).join(''); }
  // plain text with `inline code` and ``` fenced code blocks
  function fmt(s) {
    return String(s == null ? '' : s).split(/```[\w-]*[ \t]*\n?([\s\S]*?)```/).map(function (part, i) {
      return i % 2 ? '<pre class="ai-code"><code>' + esc(part.replace(/\n$/, '')) + '</code></pre>' : para(part);
    }).join('');
  }
  function track(e, p) { try { gtag('event', e, p || {}); } catch (x) { /* no analytics */ } }
  var state = { topic: 'mixed', level: 'SDE 2', style: 'product', who: 'Arjun', sess: null, used: {}, retryKind: '', auth: null, busy: false, timer: null, history: [], why: '', reveal: -1, kept: '' };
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

  /* ---------- chat: quick replies, steps, question cards, code blocks ---------- */
  var QUICK = { hint: 'Could you give me a hint?', rephrase: 'Could you rephrase the question?', idk: 'I\'m not sure about this one.' };
  var ASK = ['What does the team work on day to day?', 'How do you keep app quality high as the app grows?', 'What would a good first three months look like?'];
  function qr(k, label) { return '<button type="button" class="ai-qr" data-quick="' + k + '">' + esc(label) + '</button>'; }
  function quick() {
    var s = state.sess, box = $('#aiQuick'); if (!box) return;
    if (!s || s.mode === 'self' || s.status !== 'active' || state.busy) { box.innerHTML = ''; box.hidden = true; return; }
    var ph = s.phase || 'questions', used = state.used[s.q_index] || {}, h = '';
    if (ph === 'warmup') h = qr('skip', 'Skip the intro');
    else if (ph === 'closing') h = ASK.map(function (q) { return '<button type="button" class="ai-qr ask" data-ask="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + qr('skip', 'No questions, finish');
    else h = (used.hint ? '' : qr('hint', 'Give me a hint')) + (used.rephrase ? '' : qr('rephrase', 'Rephrase the question')) + qr('idk', 'I don\'t know this one') + qr('skip', 'Skip');
    box.innerHTML = h; box.hidden = false;
  }
  function steps() {
    var s = state.sess, box = $('#aiSteps'); if (!s || !box) return;
    var chat = s.mode !== 'self' && s.persona, list = [];
    if (chat) list.push(['warmup', 'Intro']);
    for (var i = 0; i < s.total; i++) list.push(['q' + i, 'Q' + (i + 1)]);
    if (chat) list.push(['closing', 'Your questions']);
    list.push(['score', 'Feedback']);
    var ph = s.mode === 'self' ? 'questions' : (s.phase || 'questions');
    var cur = s.status === 'scoring' || s.status === 'done' ? 'score' : ph === 'questions' ? 'q' + Math.min(s.q_index, s.total - 1) : ph;
    var at = list.map(function (x) { return x[0]; }).indexOf(cur);
    box.innerHTML = list.map(function (x, i) { return '<li class="' + (i < at ? 'done' : i === at ? 'now' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '>' + esc(x[1]) + '</li>'; }).join('');
  }
  // An interviewer message that asks one of the session's questions: show the question as a card.
  function questionCard(text) {
    var qs = (state.sess && state.sess.questions) || [];
    for (var i = 0; i < qs.length; i++) {
      var k = String(text).lastIndexOf(qs[i].q);
      if (k < 0) continue;
      var lead = text.slice(0, k).replace(/(first|next|last)( technical)? question:\s*$/i, '').trim();
      return (lead ? fmt(lead) : '') + '<div class="ai-qcard"><small>Question ' + (i + 1) + ' of ' + qs.length + ' · ' + esc(NAME[qs[i].topic] || qs[i].topic) + '</small><p>' + esc(qs[i].q) + '</p></div>' + fmt(text.slice(k + qs[i].q.length));
    }
    return null;
  }
  // Code button and Tab inside a ``` block
  function inFence(ta) { return ((ta.value.slice(0, ta.selectionStart).match(/```/g) || []).length % 2) === 1; }
  function insertAt(ta, text, caret) {
    var a = ta.selectionStart, b = ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + text + ta.value.slice(b);
    ta.selectionStart = ta.selectionEnd = a + (caret == null ? text.length : caret);
    ta.dispatchEvent(new Event('input')); ta.focus();
  }
  function codeBlock(ta) {
    var a = ta.selectionStart, b = ta.selectionEnd, sel = ta.value.slice(a, b), before = ta.value.slice(0, a);
    var pre = before && !/\n$/.test(before) ? '\n' : '';
    insertAt(ta, pre + '```kotlin\n' + sel + '\n```\n', pre.length + 10 + sel.length);
    track('ai_code_block');
  }

  /* ---------- the call: animated interviewer, browser voice with captions, your camera (never recorded) ---------- */
  var TTS = window.speechSynthesis;
  var callSt = { voice: true, cc: true, cam: null, timer: null, voiceObj: null, run: 0 };
  var FEMALE = { Priya: 1, Neha: 1, Ananya: 1, Sara: 1, Meera: 1 };
  var SKIN = ['#f1c7a5', '#e0ac84', '#c98d63', '#a86f4c', '#f3d2b8'], HAIR = ['#2b2118', '#3b2a1f', '#1d1a19', '#5a3a24', '#272320'], SHIRT = ['#2e6040', '#33506e', '#6a4a7a', '#7a5233', '#3d5a5a'];
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function avatarSvg(name) {
    var h = hash(name || 'AI'), skin = SKIN[h % 5], hair = HAIR[(h >> 3) % 5], shirt = SHIRT[(h >> 6) % 5], f = FEMALE[name];
    var back = f ? '<path d="M64 102C58 62 88 38 120 38s62 24 56 64l8 78q-64 22-128 0z" fill="' + hair + '"/>' : '';
    var top = f ? '<path d="M68 106C62 64 90 40 120 40s58 24 52 66c-10-20-30-30-52-30s-42 10-52 30z" fill="' + hair + '"/>'
      : '<path d="M70 98C66 60 92 44 120 44s54 16 50 54c-8-16-28-24-50-24s-42 8-50 24z" fill="' + hair + '"/>';
    return '<svg viewBox="0 0 240 240" class="ai-face2" role="img" aria-label="' + esc(name || 'Interviewer') + '">' + back +
      '<path d="M44 240c4-40 34-62 76-62s72 22 76 62z" fill="' + shirt + '"/>' +
      '<path d="M104 160h32v26c-6 8-26 8-32 0z" fill="' + skin + '"/>' +
      '<ellipse cx="120" cy="112" rx="50" ry="58" fill="' + skin + '"/>' +
      '<ellipse cx="70" cy="116" rx="7" ry="11" fill="' + skin + '"/><ellipse cx="170" cy="116" rx="7" ry="11" fill="' + skin + '"/>' + top +
      '<g class="ai-brows" fill="none" stroke="' + hair + '" stroke-width="4" stroke-linecap="round"><path d="M90 96q10-6 20 0"/><path d="M130 96q10-6 20 0"/></g>' +
      '<g class="ai-eyes" fill="#1e1b18"><ellipse cx="100" cy="112" rx="5" ry="6"/><ellipse cx="140" cy="112" rx="5" ry="6"/></g>' +
      '<path d="M120 120q-4 14 0 18" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="3" stroke-linecap="round"/>' +
      '<g class="ai-mouth"><path d="M104 146q16 10 32 0" fill="none" stroke="#7a3b2e" stroke-width="4" stroke-linecap="round"/><ellipse class="ai-mo" cx="120" cy="149" rx="11" ry="6" fill="#5e2a22"/></g>' +
      '</svg>';
  }
  /* Real-looking interviewers: fictional, AI-generated people listed in /assets/interviewers/index.json
     ({"sets":[{"id":"f1","g":"f"}, ...]}). A set with "vid":true has two looping clips, one "listening" and one
     "talking", crossfaded while the interviewer speaks; any other set is a still photo (<id>.jpg) with slow motion
     and a speaking glow. Without the manifest or the files, the drawn avatar is used. */
  var VIDS = null;
  function loadVids() {
    if (VIDS) return VIDS;
    VIDS = fetch('/assets/interviewers/index.json').then(function (r) { return r.ok ? r.json() : { sets: [] }; }).catch(function () { return { sets: [] }; });
    return VIDS;
  }
  function vidFor(name, sets) {
    var g = FEMALE[name] ? 'f' : 'm', pool = sets.filter(function (x) { return x.g === g; });
    if (!pool.length) return null;
    return pool[hash(name || 'AI') % pool.length];
  }
  function showPhoto(host, set, v) {
    var b = '/assets/interviewers/' + set.id, q = v ? '?v=' + v : '', img = new Image();
    img.className = 'ai-photo'; img.alt = ''; img.decoding = 'async';
    img.onload = function () { if (host.dataset.set !== set.id) return; host.innerHTML = ''; host.appendChild(img); host.insertAdjacentHTML('beforeend', '<span class="ai-eq" aria-hidden="true"><i></i><i></i><i></i></span>'); host.classList.add('has-vid', 'is-photo'); };
    host.dataset.set = set.id; img.src = b + '.jpg' + q;
  }
  function showVideo(host, set, v) {
    if (!set.vid) { showPhoto(host, set, v); return; }
    var b = '/assets/interviewers/' + set.id, q = v ? '?v=' + v : '';
    host.innerHTML = '<video class="ai-vid idle" src="' + b + '-idle.mp4' + q + '" poster="' + b + '.jpg' + q + '" muted playsinline loop autoplay preload="auto"></video>' +
      '<video class="ai-vid talk" src="' + b + '-talk.mp4' + q + '" muted playsinline loop autoplay preload="auto"></video>';
    host.classList.add('has-vid');
    var vids = host.querySelectorAll('video');
    for (var i = 0; i < vids.length; i++) vids[i].addEventListener('error', function () { host.classList.remove('has-vid'); host.innerHTML = avatarSvg(host.dataset.name); });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) for (var j = 0; j < vids.length; j++) { vids[j].removeAttribute('autoplay'); vids[j].pause(); }
  }

  /* The 3D interviewer: a talking 3D Priya (assets/ai-avatar.mjs), loaded when a call starts. Her lips follow the words
     the browser voice is saying. If WebGL or the model is not available, the photo stays. */
  var A3 = { on: false, wb: false, mpc: 62, t0: 0 };
  function avatar3d(s) {
    if (A3.on || A3.loading || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var tile = $('#aiThem'); if (!tile) return;
    var layer = $('#ai3d'); if (!layer) { layer = document.createElement('div'); layer.id = 'ai3d'; layer.className = 'ai-3dwrap'; layer.setAttribute('aria-hidden', 'true'); tile.insertBefore(layer, tile.firstChild.nextSibling); }
    A3.loading = true;
    import('/assets/ai-avatar.mjs?v=8e90057e').then(function () { return window.DroidlyAvatar.mount(layer, '/assets/interviewers/priya.glb?v=5a3658de'); })
      .then(function (ok) { A3.loading = false; if (!ok) return; A3.on = true; tile.classList.add('is-3d'); track('ai_avatar_3d', { ok: true }); })
      .catch(function () { A3.loading = false; });
  }
  function av(fn) { var a = window.DroidlyAvatar; if (A3.on && a) { try { fn(a); } catch (e) { /* the call goes on without the avatar */ } } }

  function sayable(text) {
    return String(text || '').replace(/```[\s\S]*?```/g, ' (code example in the chat) ').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();
  }
  function sentences(t) { return t.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []; }
  function pickVoice() {
    if (callSt.voiceObj || !TTS) return callSt.voiceObj;
    var vs = TTS.getVoices() || [], f = FEMALE[(state.sess && state.sess.persona && state.sess.persona.name) || ''];
    var en = vs.filter(function (v) { return /^en/i.test(v.lang); });
    var pref = en.filter(function (v) { return /^en-(IN|GB)/i.test(v.lang); }).concat(en);
    var byGender = pref.filter(function (v) { return f ? /female|woman|samantha|veena|karen|moira|tessa|zira|aria|jenny|sonia|neerja|google uk english female/i.test(v.name) : /male|man|daniel|rishi|alex|guy|ryan|thomas|google uk english male/i.test(v.name) && !/female/i.test(v.name); });
    callSt.voiceObj = byGender[0] || pref[0] || null;
    return callSt.voiceObj;
  }
  if (TTS && TTS.addEventListener) TTS.addEventListener('voiceschanged', function () { callSt.voiceObj = null; });
  function talking(on) { var t = $('#aiThem'); if (t) t.classList.toggle('talking', !!on); }
  function caption(text) { var c = $('#aiCap'); if (!c) return; c.textContent = text || ''; c.classList.toggle('on', !!text && callSt.cc); }
  function hush() { var was = $('#aiThem') && $('#aiThem').classList.contains('talking'); callSt.run++; clearTimeout(callSt.timer); if (TTS) { try { TTS.cancel(); } catch (e) { /* ignore */ } } av(function (a) { a.stop(); }); talking(false); caption(''); if (was && micSt.want) setTimeout(listen, 200); }
  // The interviewer says a message: spoken with the browser's voice (or silently, when muted), one sentence at a time, with captions.
  function say(text) {
    hush();
    if (!state.sess || state.sess.mode === 'self' || $('#aiCall').hidden) return;
    var parts = sentences(sayable(text)), i = 0, run = callSt.run, silent = false, v = callSt.voice && TTS && window.SpeechSynthesisUtterance ? pickVoice() : null;
    if (!parts.length) return;
    pauseMic(); talking(true);
    (function next() {
      if (run !== callSt.run) return;
      if (i >= parts.length) { talking(false); av(function (a) { a.look(); }); listen(); callSt.timer = setTimeout(function () { if (run === callSt.run) caption(''); }, 1600); return; }
      var p = parts[i++].trim(); caption(p);
      if (callSt.voice && !silent && TTS && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(p), started = false;
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
        var done = false, go = function () { if (done || run !== callSt.run) return; done = true; clearTimeout(callSt.timer); next(); };
        u.rate = 1.02;
        u.onstart = function () { started = true; A3.t0 = Date.now(); if (!A3.wb) av(function (a) { a.sentence(p, p.length * A3.mpc); }); };
        // browsers that report each word as it is spoken: move the lips word by word, in step with the voice
        u.onboundary = function (e) {
          if (run !== callSt.run || (e.name && e.name !== 'word')) return;
          if (!A3.wb) { A3.wb = true; av(function (a) { a.stop(); }); }
          var w = (p.slice(e.charIndex).match(/^[^\s]+/) || [''])[0];
          av(function (a) { a.word(w, Math.min(700, Math.max(140, w.length * A3.mpc))); });
        };
        u.onend = function () { if (started && !A3.wb && p.length > 12) { var mpc = (Date.now() - A3.t0) / p.length; if (mpc > 35 && mpc < 140) A3.mpc = A3.mpc * 0.6 + mpc * 0.4; } go(); };
        // the voice failed (no voices installed, blocked): keep the avatar and captions going at reading pace
        u.onerror = function (e) { if (!started && !(e && /interrupted|canceled/.test(e.error))) { silent = true; done = true; clearTimeout(callSt.timer); av(function (a) { a.sentence(p, readMs(p) - 200); }); callSt.timer = setTimeout(next, readMs(p)); } else go(); };
        callSt.timer = setTimeout(go, readMs(p) * 1.8 + 2500);   // some browsers never fire onend: carry on anyway
        try { TTS.speak(u); } catch (e) { go(); }
      } else { av(function (a) { a.sentence(p, readMs(p) - 200); }); callSt.timer = setTimeout(next, readMs(p)); }
    })();
  }
  function readMs(p) { return Math.max(1400, p.split(/\s+/).length * 330); }
  var ICON = {
    camOn: '<path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
    camOff: '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10M1 1l22 22"/>',
    volOn: '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    volOff: '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>',
    cc: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 10.5a2.5 2.5 0 1 0 0 3M17 10.5a2.5 2.5 0 1 0 0 3"/>',
    micOn: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>',
    micOff: '<path d="M1 1l22 22M9 9v1a3 3 0 0 0 5.12 2.12M15 9.34V5a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 10v-.5M19 10v.5a7 7 0 0 1-.11 1.23M12 17v4M8 21h8"/>'
  };
  function ico(path) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
  function tip(b) { if (!b) return; var t = (b.querySelector('span') || {}).textContent || ''; b.title = t; b.setAttribute('aria-label', t); }
  function ctrls() {
    micUi(); tip($('#aiMicBtn'));
    var on = !!callSt.cam, b = $('#aiCamBtn'); if (!b) return;
    b.innerHTML = ico(on ? ICON.camOn : ICON.camOff) + '<span>' + (on ? 'Camera on' : 'Camera off') + '</span>'; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('off', !on);
    var vb = $('#aiVoiceBtn'); vb.innerHTML = ico(callSt.voice ? ICON.volOn : ICON.volOff) + '<span>' + (callSt.voice ? 'Voice on' : 'Muted') + '</span>'; vb.setAttribute('aria-pressed', String(callSt.voice)); vb.classList.toggle('off', !callSt.voice);
    vb.hidden = !TTS;
    var cb = $('#aiCcBtn'); cb.innerHTML = ico(ICON.cc) + '<span>' + (callSt.cc ? 'Captions on' : 'Captions off') + '</span>'; cb.setAttribute('aria-pressed', String(callSt.cc)); cb.classList.toggle('off', !callSt.cc);
    $('#aiCap').hidden = !callSt.cc;
    tip(b); tip(vb); tip(cb);
  }
  function camOn() {
    var ph = $('#aiMePh');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { ph.querySelector('span').textContent = 'No camera here'; return; }
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false }).then(function (st) {
      if ($('#aiRoom').hidden) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
      callSt.cam = st; var v = $('#aiCam'); v.srcObject = st; $('#aiMe').classList.add('live'); ctrls(); track('ai_camera', { on: 1 });
    }).catch(function () { ph.querySelector('span').textContent = 'Camera blocked'; track('ai_camera', { on: 0, blocked: 1 }); });
  }
  function camOff() {
    if (callSt.cam) { callSt.cam.getTracks().forEach(function (t) { t.stop(); }); callSt.cam = null; }
    var v = $('#aiCam'); if (v) v.srcObject = null; var me = $('#aiMe'); if (me) me.classList.remove('live');
    var ph = $('#aiMePh'); if (ph) ph.querySelector('span').textContent = 'Camera off';
    ctrls();
  }
  /* Mic: answer by speaking, like a call. The browser's speech recognition turns speech into text in the answer box
     (Chrome, Edge, Safari; not Firefox). When you stop talking for a moment the answer is sent; typing in the box
     stops that, so you can edit and tap Send. The mic pauses while the interviewer talks and comes back on afterwards,
     so their voice is not typed into your answer. Tap the interviewer (or press Esc) to interrupt her. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var micSt = { want: false, on: false, rec: null, base: '', fin: '', auto: null, editing: false, asked: false };
  var AUTO_MS = 2300;
  // send the spoken answer after a short pause, unless the person is editing it
  function autoArm() {
    clearTimeout(micSt.auto); micSt.auto = null;
    if (!micSt.want || micSt.editing || state.busy || !$('#aiInput').value.trim()) { autoUi(false); return; }
    autoUi(true);
    micSt.auto = setTimeout(function () { micSt.auto = null; autoUi(false); if (micSt.want && !micSt.editing && !state.busy && $('#aiInput').value.trim()) { track('ai_voice_autosend'); send(false); } }, AUTO_MS);
  }
  function autoCancel() { clearTimeout(micSt.auto); micSt.auto = null; autoUi(false); }
  function autoUi(on) { var st = $('#aiMicState'); if (!st) return; st.classList.toggle('sending', !!on); if (on) { st.hidden = false; st.textContent = 'Sending when you pause · type to edit instead'; } else micUi(); }
  function speechLang() {
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return 'en-IN';
    var l = navigator.language || 'en-US'; return /^en/i.test(l) ? l : 'en-US';
  }
  function joinText(a, b) { b = String(b || '').replace(/^\s+/, ''); if (!b) return a; return a + (a && !/\s$/.test(a) ? ' ' : '') + b; }
  function micNote(msg) { var n = $('#aiMicNote'); if (!n) return; n.textContent = msg || ''; n.hidden = !msg; }
  function micUi() {
    var b = $('#aiMicBtn'); if (!b) return;
    var listening = micSt.want && micSt.on, paused = micSt.want && !micSt.on;
    b.innerHTML = ico(micSt.want ? ICON.micOn : ICON.micOff) + '<span>' + (!SR ? 'No voice here' : listening ? 'Listening' : paused ? 'Mic paused' : 'Mic off') + '</span>';
    b.setAttribute('aria-pressed', String(micSt.want)); b.classList.toggle('off', !micSt.want); b.classList.toggle('live', listening); tip(b);
    $('#aiMe').classList.toggle('speaking', listening);
    var ta = $('#aiInput'); if (ta) ta.placeholder = listening ? 'Listening… just answer out loud. It sends when you pause.' : 'Type your answer, or tap Mic to speak it…';
    var st = $('#aiMicState'); if (st && !micSt.auto) { st.hidden = !micSt.want; st.textContent = listening ? 'Listening' : 'Mic paused while the interviewer talks · tap the video to interrupt'; st.classList.toggle('live', listening); }
  }
  function listen() {                                   // start (or restart) recognition into the answer box
    if (!SR || !micSt.want || micSt.on || state.busy || $('#aiThem').classList.contains('talking')) { micUi(); return; }
    var ta = $('#aiInput'), rec = new SR();
    rec.lang = speechLang(); rec.continuous = true; rec.interimResults = true;
    micSt.rec = rec; micSt.on = true; micSt.base = ta.value; micSt.fin = ''; micSt.editing = false;
    rec.onresult = function (e) {
      if (micSt.rec !== rec) return;
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) { var r = e.results[i]; if (r.isFinal) micSt.fin += r[0].transcript + ' '; else interim += r[0].transcript; }
      ta.value = joinText(micSt.base, micSt.fin + interim).slice(0, 3000); count();
      ta.style.height = 'auto'; ta.style.height = Math.min(260, ta.scrollHeight) + 'px'; ta.scrollTop = ta.scrollHeight;
      autoArm();
      if (Date.now() - (micSt.lookAt || 0) > 2500) { micSt.lookAt = Date.now(); av(function (a) { a.look(); }); }   // she looks at you while you talk
    };
    rec.onerror = function (e) {
      if (micSt.rec !== rec || e.error === 'no-speech' || e.error === 'aborted') return;
      micSt.want = false;
      micNote(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it for droidly.io in your browser\'s site settings, then tap Mic again.'
        : e.error === 'network' ? 'Speaking needs an internet connection. You can still type your answer.' : 'The mic stopped. Tap Mic to try again, or type your answer.');
      track('ai_voice_error', { error: e.error });
    };
    rec.onend = function () {                            // browsers stop after a pause: keep listening while the mic is on
      if (micSt.rec !== rec) return;
      micSt.on = false; micSt.rec = null;
      if (micSt.want) { micSt.base = ta.value; setTimeout(listen, 150); }
      micUi();
    };
    try { rec.start(); micNote(''); } catch (x) { micSt.on = false; micSt.rec = null; }
    micUi();
  }
  function pauseMic() { autoCancel(); var r = micSt.rec; micSt.on = false; micSt.rec = null; if (r) { try { r.stop(); } catch (x) { /* already stopped */ } } micUi(); }
  function micToggle() {
    if (!SR) { micNote('Speaking your answer works in Chrome, Edge and Safari. In this browser, please type it.'); return; }
    micSt.want = !micSt.want;
    if (micSt.want) { track('ai_voice_start'); listen(); } else pauseMic();
    micUi();
  }
  // typing by hand while listening: keep what was typed and add new speech after it
  document.addEventListener('input', function (e) { if (e.isTrusted && micSt.on && e.target.id === 'aiInput') { micSt.base = e.target.value; micSt.fin = ''; micSt.editing = true; autoCancel(); } }, true);
  // interrupt the interviewer: tap her tile or press Esc while she is talking
  function interrupt() { var t = $('#aiThem'); if (t && t.classList.contains('talking')) { hush(); track('ai_interrupt'); if (!micSt.want && SR) { micSt.want = true; listen(); } } }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#aiCall').hidden) interrupt(); });

  function leaveCall() { micSt.want = false; pauseMic(); hush(); camOff(); var w = $('.ai-wrap'); if (w) w.classList.remove('wide'); var r = $('#aiRoom'); if (r) r.classList.remove('in-call'); }
  window.addEventListener('pagehide', leaveCall);
  document.addEventListener('visibilitychange', function () { if (document.hidden) hush(); });
  function setupCall(s) {
    var chat = s.mode !== 'self' && s.status === 'active';
    $('#aiCall').hidden = !chat; $('#aiRoom').classList.toggle('in-call', chat); $('.ai-wrap').classList.toggle('wide', chat);
    var end = $('#aiEnd'); (chat ? $('.ai-ctrl') : $('.ai-bar')).appendChild(end);
    if (!chat) { leaveCall(); return; }
    var p = s.persona || {}, name = p.name || 'Interviewer';
    var host = $('#aiAvatar'); host.dataset.name = name; host.dataset.set = ''; host.classList.remove('has-vid', 'is-photo'); host.innerHTML = avatarSvg(name);
    $('#aiThemName').textContent = name + (p.title ? ' · ' + p.title : '');
    loadVids().then(function (m) { var set = vidFor(name, (m && m.sets) || []); if (set && state.sess === s) showVideo(host, set, m.v); });
    $('#aiThem').classList.toggle('is-3d', A3.on && !!FEMALE[name]);
    if (FEMALE[name]) avatar3d(s);
    if (SR && !micSt.asked) { micSt.asked = true; micSt.want = true; micUi(); }
    callSt.voiceObj = null; ctrls();
    var bar = $('.ai-bar'); $('#aiRoom').style.setProperty('--barh', (bar ? bar.offsetHeight : 64) + 'px');
  }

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
      var f = $('#aiFine'), base = 'Answer in your own words, and use the Code button for code. Your answers are saved in your account so you can see your feedback later. Don\'t include personal or confidential company details.';
      if (SR) base += ' Speaking an answer uses your browser\'s speech recognition, which may send the audio to its maker (Google in Chrome, Apple in Safari) to turn it into text. Droidly keeps only the text. The mic turns on when the interview starts (tap Mic to turn it off), and a spoken answer is sent when you pause; type in the box to edit it first.';
      if (cfg.ai && cfg.providers.length) base += ' To run the interview, your answers are sent to ' + cfg.providers.join(' or ') + (cfg.providers.indexOf('Mistral') >= 0 ? ', whose free plan may use them to improve its models.' : '.');
      if (f) f.textContent = base;
      if (cfg.perDay === 0) { var hp = $('.ai-hero p'); if (hp) hp.textContent = hp.textContent.replace(/,? one interview a day\.?/, '.'); }
    }).catch(function () { /* keep the defaults */ });
  }
  function renderSetup() {
    chips($('#aiTopics'), TOPICS, state.topic, 'topic');
    chips($('#aiLevels'), LEVELS, state.level, 'level');
    chips($('#aiStyles'), STYLES, state.style, 'style');
    // Arjun is the default. Without his video clips in /assets/interviewers/index.json there is no choice, only Priya.
    loadVids().then(function (m) {
      var on = !!cfg.ai && ((m && m.sets) || []).some(function (x) { return x.g === 'm' && x.vid; });
      $('#aiWhoField').hidden = !on; if (!on) state.who = 'Priya';
      chips($('#aiWho'), WHO, state.who, 'who');
    });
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
    var body = text === '(skipped)' ? '<p><em>Skipped</em></p>' : (role === 'interviewer' && questionCard(text)) || fmt(text);
    if (role !== 'interviewer' && (text === QUICK.hint || text === QUICK.rephrase || text === QUICK.idk)) el.className += ' pill';
    el.innerHTML = (role === 'interviewer' ? '<span class="ai-av" aria-hidden="true">' + esc(initials()) + '</span>' : '') + '<div class="ai-b">' + body + '</div>';
    log.appendChild(el); el.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return el;
  }
  function typing(on) {
    var t = $('#aiTyping'), p = state.sess && state.sess.persona;
    if (on && !t) { t = bubble('interviewer', '…', 'typing'); t.id = 'aiTyping'; t.querySelector('.ai-b').innerHTML = '<span class="ai-dots"><i></i><i></i><i></i></span><span class="ai-tl">' + esc(p && p.name ? p.name + ' is typing' : 'Typing') + '</span>'; }
    if (!on && t) t.remove();
    var th = $('#aiThem'); if (th) th.classList.toggle('thinking', !!on);
  }
  function initials() { var p = state.sess && state.sess.persona; return p && p.name ? p.name.slice(0, 1).toUpperCase() : 'AI'; }
  function progress() {
    var s = state.sess, p = s.persona, ph = s.mode === 'self' ? 'questions' : (s.phase || 'questions');
    var fu = ph === 'questions' && s.mode !== 'self' && s.followups ? ' · follow-up ' + s.followups + ' of ' + (s.max_followups || 2) : '';
    var step = ph === 'warmup' ? 'Introductions' : ph === 'closing' ? 'Your questions' : 'Question ' + Math.min(s.q_index + 1, s.total) + ' of ' + s.total + fu;
    var what = (NAME[(s.topics || ['mixed'])[0]] || 'Mixed') + ' · ' + (s.level || '');
    $('#aiTopicLbl').innerHTML = p && p.name && s.mode !== 'self' ? esc(p.name) + '<span class="ai-qmeta"> · ' + esc(p.title || 'Interviewer') + '</span>' : esc(what);
    $('#aiQn').innerHTML = esc(step) + (p && s.mode !== 'self' ? '<span class="ai-qmeta"> · ' + esc(what) + '</span>' : '');
    $('#aiFaceIn').textContent = s.mode === 'self' ? '✓' : initials();
    $('#aiFace').hidden = false;
    steps(); quick();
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
    state.sess = s; state.used = {}; show('aiRoom'); $('#aiSelf').hidden = true; $('#aiLog').hidden = false; $('#aiLog').innerHTML = ''; $('#aiComposer').hidden = false; $('#aiScoring').hidden = true; $('#aiScoring').innerHTML = scoringHtml;
    (s.turns || []).forEach(function (t) { bubble(t.role, t.content); });
    progress(); clearInterval(state.timer); state.timer = setInterval(tick, 1000); tick();
    var ta = $('#aiInput'); ta.value = ''; ta.focus({ preventScroll: true }); count();
    setupCall(s);
    if (s.status === 'scoring') { finish(); return; }
    var lastT = (s.turns || []).filter(function (t) { return t.role === 'interviewer'; }).pop();
    if (lastT) say(lastT.content);
  }
  function count() { var ta = $('#aiInput'), n = ta.value.length; ta.classList.toggle('code', ta.value.indexOf('```') >= 0); $('#aiCount').textContent = n > 2400 ? n + ' / 3000' : ''; $('#aiSend').disabled = !$('#aiInput').value.trim() || state.busy; }
  // kind: a quick reply ('hint', 'rephrase', 'idk'); the answer box keeps any draft
  function send(skip, kind) {
    if (state.busy || !state.sess) return;
    if (!kind && !skip) pauseMic();
    var ta = $('#aiInput'), text = kind ? QUICK[kind] : ta.value.trim(), qi = state.sess.q_index;
    if (!skip && !text) return;
    state.busy = true; count(); quick();
    var mine = bubble('candidate', skip ? '(skipped)' : text); if (!kind) ta.value = ''; count(); typing(true);
    var body = skip ? { session: state.sess.id } : kind && kind !== 'idk' ? { session: state.sess.id, kind: kind } : { session: state.sess.id, text: text };
    if (kind) track('ai_quick_reply', { kind: kind });
    call(skip ? 'skip' : 'reply', body).then(function (r) {
      if (kind === 'hint' || kind === 'rephrase') { (state.used[qi] = state.used[qi] || {})[kind] = true; }
      typing(false); bubble('interviewer', r.reply); say(r.reply); state.sess.q_index = r.q_index; if (r.phase) state.sess.phase = r.phase;
      state.sess.followups = r.q_index !== qi ? 0 : (r.followups != null ? r.followups : state.sess.followups);
      state.busy = false; progress(); count();
      if (r.done) { state.sess.status = 'scoring'; quick(); steps(); finish(); } else ta.focus({ preventScroll: true });
    }).catch(function (e) {
      typing(false); state.busy = false; count(); quick(); listen();
      if (e.code === 'time_up' || e.code === 'over') { finish(); return; }
      if (e.code === 'busy') {                       // nothing was saved: offer to send again or carry on as self-review
        mine.remove(); state.kept = skip || kind ? '' : text; state.retryKind = kind || '';
        var b = bubble('interviewer', 'The AI interviewer is busy right now and could not reply.', 'err');
        b.querySelector('.ai-b').insertAdjacentHTML('beforeend', '<p class="ai-row"><button type="button" class="ai-link" data-retry>Try again</button><button type="button" class="ai-link" data-toself="busy">Switch to self-review</button></p>');
        if (!skip && !kind) { ta.value = text; count(); }
        track('ai_interview_busy', { at: 'reply' });
        return;
      }
      mine.remove(); bubble('interviewer', 'Sorry, that did not go through. Please try again.', 'err');
      if (!skip && !kind) { ta.value = text; count(); }
    });
  }
  function finish() {
    if (!state.sess) return;
    clearInterval(state.timer); state.busy = true; camOff(); $('#aiComposer').hidden = true; $('#aiSelf').hidden = true; $('#aiScoring').hidden = false; $('#aiScoring').innerHTML = scoringHtml;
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
    $('#aiLog').hidden = true; $('#aiComposer').hidden = true; $('#aiScoring').hidden = true; $('#aiSelf').hidden = false; setupCall(s);
    progress(); clearInterval(state.timer); state.timer = setInterval(tick, 1000); tick();
    if (s.status === 'scoring') { finish(); return; }
    renderSelf();
  }
  function myAnswer(s, i) {
    return (s.turns || []).filter(function (t) { return t.role === 'candidate' && t.q_index === i && t.content !== '(skipped)'; }).map(function (t) { return t.content; });
  }
  function renderSelf() {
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
      h += '<textarea id="aiSelfInput" rows="6" maxlength="3000" placeholder="Type your answer…" aria-label="Your answer"></textarea>' +
        '<div class="ai-cbar"><button type="button" class="ai-link" data-reveal>Skip, show the model answer</button><span class="ai-count"></span><button type="button" class="cr-btn" id="aiSelfSend">Check my answer</button></div>';
    }
    box.innerHTML = h;
    if (open) answerFor(q.id, q.topic).then(function (a) { var m = $('#aiSelfModel'); if (m) m.innerHTML = a || '<p>No model answer for this one.</p>'; });
    var inp = $('#aiSelfInput'); if (inp) inp.focus({ preventScroll: true });
    progress();
  }
  function selfAnswer() {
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
    leaveCall(); show('aiCard');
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
    if (e.target.closest('#aiBack')) { leaveCall(); show('aiSetup'); renderSetup(); return; }
    var ts = e.target.closest('[data-toself]'); if (ts) { switchToSelf(ts.dataset.toself); return; }
    if (e.target.closest('[data-retry]')) { var eb = e.target.closest('.ai-msg'); if (eb) eb.remove(); state.kept = ''; send(false, state.retryKind || undefined); return; }
    var qb = e.target.closest('[data-quick]');
    if (qb) { if (qb.dataset.quick === 'skip') send(true); else send(false, qb.dataset.quick); return; }
    var ab = e.target.closest('[data-ask]');
    if (ab) { var ta2 = $('#aiInput'); ta2.value = ab.dataset.ask; ta2.dispatchEvent(new Event('input')); ta2.focus(); ta2.selectionStart = ta2.selectionEnd = ta2.value.length; return; }
    if (e.target.closest('#aiCode')) { codeBlock($('#aiInput')); return; }
    if (e.target.closest('#aiSelfSend')) { selfAnswer(); return; }
    if (e.target.closest('[data-reveal]')) { state.reveal = state.sess.q_index; renderSelf(); return; }
    var rb = e.target.closest('[data-rate]'); if (rb) { selfRate(rb.dataset.rate); return; }
  });

  /* ---------- wiring ---------- */
  function start() {
    var go = $('#aiStart'), mode = go.dataset.mode;
    if (mode === 'login') { var b = $('.snav-auth .btn-nav'); if (b) b.click(); return; }
    if (mode === 'limit' || state.busy) return;
    if (TTS && window.SpeechSynthesisUtterance && callSt.voice) { try { TTS.speak(new SpeechSynthesisUtterance('')); } catch (e) { /* unlocks speech on this tap */ } }
    state.busy = true; go.disabled = true; var label = go.textContent; go.textContent = 'Starting…';
    var p = mode === 'resume' ? call('state', { session: go.dataset.id }) : call('start', { topic: state.topic, level: state.level, style: state.style, interviewer: state.who });
    p.then(function (r) { state.busy = false; go.disabled = false; go.textContent = label; if (!r.resumed && mode !== 'resume') track('ai_interview_start', { topic: state.topic, level: state.level, style: state.style, interviewer: state.who, answer: 'text' }); enterRoom(r.session, r.why || ''); })
      .catch(function (e) {
        state.busy = false; go.disabled = false; go.textContent = label;
        if (e.code === 'limit') { history().then(function (h) { state.history = h; renderSetup(); }); return; }
        if (e.code === 'signin') { state.auth = null; renderSetup(); return; }
        notice('Something went wrong starting the interview. Please try again.', 'err');
      });
  }
  function init() {
    scoringHtml = $('#aiScoring').innerHTML;
    $('#aiStart').addEventListener('click', start);
    $('#aiSend').addEventListener('click', function () { send(false); });
    // ending early needs a second tap, so a stray tap does not end the interview
    var endBtn = $('#aiEnd'), armed = null, endLabel = endBtn.textContent;
    endBtn.addEventListener('click', function () {
      if (state.busy) return;
      if (!armed) { endBtn.textContent = 'Tap again to end'; endBtn.classList.add('armed'); armed = setTimeout(function () { armed = null; endBtn.textContent = endLabel; endBtn.classList.remove('armed'); }, 3000); return; }
      clearTimeout(armed); armed = null; endBtn.textContent = endLabel; endBtn.classList.remove('armed'); hush();
      bubble('interviewer', 'Okay, let\'s stop here. Let me put your feedback together.'); finish();
    });
    $('#aiMicBtn').addEventListener('click', micToggle);
    $('#aiThem').addEventListener('click', interrupt);
    $('#aiCamBtn').addEventListener('click', function () { if (callSt.cam) camOff(); else camOn(); });
    $('#aiVoiceBtn').addEventListener('click', function () { callSt.voice = !callSt.voice; if (!callSt.voice && TTS) { try { TTS.cancel(); } catch (e) { /* ignore */ } } ctrls(); track('ai_voice_toggle', { on: callSt.voice }); });
    $('#aiCcBtn').addEventListener('click', function () { callSt.cc = !callSt.cc; ctrls(); var c = $('#aiCap'); c.classList.toggle('on', !!c.textContent && callSt.cc); });
    var ta = $('#aiInput');
    ta.addEventListener('input', function () { count(); ta.style.height = 'auto'; ta.style.height = Math.min(260, ta.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false); return; }
      if (e.key === 'Tab' && !e.shiftKey && inFence(ta)) { e.preventDefault(); insertAt(ta, '    '); }   // indent inside a code block
    });
    session().then(function (a) { state.auth = a; return a ? Promise.all([history(), loadConfig()]).then(function (x) { return x[0]; }) : []; }).then(function (h) { state.history = h; renderSetup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && document.activeElement && document.activeElement.id === 'aiSelfInput') { e.preventDefault(); selfAnswer(); } });
    window.addEventListener('droidly:signed-in', function () { session().then(function (a) { state.auth = a; return history(); }).then(function (h) { state.history = h; renderSetup(); }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
