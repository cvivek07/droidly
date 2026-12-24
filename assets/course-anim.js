/* Droidly course animations (24 Dec 2026). Step-through SVG scenes with captions, used by the short courses.
   This file has the engine and the Coroutines scenes; other courses add theirs from course-anim-<course>.js
   through DroidlyAnim.scenes, using the drawing helpers in DroidlyAnim.h.

   Markup: <figure class="ca" data-scene="main-thread"></figure>   (course.js calls DroidlyAnim.mountAll())
   A scene is { vb:[w,h], svg:'<...>', init:{ id:{...} }, steps:[{ c:'caption', s:{ id:{...} } }] }.
   Animated elements carry data-a="id". Props: t:[x,y] translate, w: scaleX (bars), o: opacity, k: state class,
   x: text, d: transition delay in ms. The state at step i is init plus steps 0..i, so stepping back works.
   Plays once when it scrolls into view (not with reduced motion); the controls pause it. */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function A(id) { return id ? ' data-a="' + id + '"' : ''; }
  function R(id, x, y, w, h, cls, rx) { return '<rect' + A(id) + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 10 : rx) + '" class="' + (cls || '') + '"/>'; }
  function T(id, x, y, s, cls, anchor) { return '<text' + A(id) + ' x="' + x + '" y="' + y + '" class="' + (cls || '') + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + s + '</text>'; }
  function L(id, x1, y1, x2, y2, cls) { return '<line' + A(id) + ' x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (cls || '') + '"/>'; }
  function G(id, inner, cls) { return '<g' + A(id) + (cls ? ' class="' + cls + '"' : '') + '>' + inner + '</g>'; }
  function node(id, x, y, w, label, status, cls) {
    return G(id, R(null, x, y, w, 56, 'ca-node', 12) + T(null, x + w / 2, y + 25, esc(label), 'ca-nt', 'middle') + T(id + 's', x + w / 2, y + 45, esc(status || ''), 'ca-ns', 'middle'), 'ca-n' + (cls ? ' ' + cls : ''));
  }
  function pill(id, x, y, w, text) { return G(id, R(null, x, y, w, 32, 'ca-pill', 16) + T(id + 't', x + w / 2, y + 21, esc(text), 'ca-pt', 'middle'), 'ca-p'); }
  var MONO = function (s) { return '<tspan class="ca-m">' + esc(s) + '</tspan>'; };

  var S = {};
  var W = 460;   // every scene is drawn 460 wide, so text stays readable on a phone (about 0.8x) and on desktop (about 1.1x)

  /* 1. Why coroutines: frames on the main thread */
  (function () {
    var f = '', i, init = {}, ok = {}, drop = {}, okFast = {};
    for (i = 0; i < 10; i++) {
      f += R('f' + i, 16 + i * 42, 46, 34, 30, 'ca-fr', 7);
      init['f' + i] = { k: '', d: 0 }; ok['f' + i] = { k: 'ok', d: i * 70 }; okFast['f' + i] = { k: 'ok', d: 0 };
      drop['f' + i] = (i >= 1 && i <= 8) ? { k: 'drop', d: (i - 1) * 80 } : { k: 'ok', d: 0 };
    }
    S['main-thread'] = {
      vb: [W, 250],
      svg: R(null, 0, 0, W, 130, 'ca-lane', 14) + T(null, 16, 30, 'Main thread', 'ca-lbl') + T(null, 118, 30, 'draws every frame', 'ca-sub') + f +
        G('blk', R(null, 58, 88, 328, 30, 'ca-bad', 8) + T(null, 222, 108, 'fetchUser(): blocks for 2 s', 'ca-tw', 'middle')) +
        G('bg', R(null, 0, 144, W, 106, 'ca-lane', 14) + T(null, 16, 174, 'IO thread', 'ca-lbl') + T(null, 100, 174, 'waits on the network', 'ca-sub') +
          R(null, 16, 194, 350, 36, 'ca-io', 8) + T(null, 191, 217, 'api.user(): waiting for the response', 'ca-td', 'middle')) +
        G('back', '<path d="M370 212 C 420 212, 411 140, 411 82" class="ca-arrow" marker-end="url(#ca-ah)"/>' + T(null, 402, 138, 'resumes', 'ca-sub', 'end')),
      init: Object.assign({}, init, { blk: { o: 0 }, bg: { o: 0 }, back: { o: 0 } }),
      steps: [
        { c: 'The main thread draws a frame about every 16 ms. Each square is one frame.', s: ok },
        { c: 'Run a blocking call on it and no frames are drawn until it returns. The screen freezes, and after 5 seconds Android can show an ANR dialog.', s: Object.assign({}, drop, { blk: { o: 1 } }) },
        { c: 'With a coroutine the call suspends instead. The waiting happens off the main thread, so frames keep coming.', s: Object.assign({}, okFast, { blk: { o: 0 }, bg: { o: 1 } }) },
        { c: 'When the response arrives, the coroutine resumes on the main thread and updates the UI in the next frame.', s: Object.assign({}, okFast, { back: { o: 1 }, f9: { k: 'hi', d: 500 } }) }
      ]
    };
  })();

  /* 2. suspend: the continuation */
  S['suspend'] = {
    vb: [W, 312],
    svg: R(null, 0, 0, W, 178, 'ca-codebg', 14) + T(null, 18, 24, 'Kotlin', 'ca-codeh') +
      R('hl', 8, 37, W - 16, 24, 'ca-hl', 6) +
      T(null, 18, 54, '<tspan class="ca-ck">suspend fun</tspan> loadProfile(id: <tspan class="ca-ct">String</tspan>) {', 'ca-code') +
      T(null, 18, 80, '    <tspan class="ca-ck">val</tspan> user = api.user(id)', 'ca-code') +
      T(null, 18, 106, '    <tspan class="ca-ck">val</tspan> posts = api.posts(user)', 'ca-code') +
      T(null, 18, 132, '    show(user, posts)', 'ca-code') +
      T(null, 18, 158, '}', 'ca-code') +
      R(null, 0, 192, 222, 118, 'ca-card', 14) + T(null, 16, 220, 'Main thread', 'ca-lbl') + T('th', 16, 250, '', 'ca-tx') + T('th2', 16, 274, '', 'ca-sub') +
      G('cont', R(null, 238, 192, 222, 118, 'ca-card ca-contbox', 14) + T(null, 254, 220, 'Continuation', 'ca-lbl') +
        T('c1', 254, 246, '', 'ca-mono') + T(null, 254, 268, 'id = "42"', 'ca-mono') + T('c3', 254, 290, '', 'ca-mono')),
    init: { hl: { t: [0, 26] }, th: { x: 'Running loadProfile()' }, th2: { x: 'calls api.user(id)' }, cont: { o: 0.3, k: '' }, c1: { x: 'label = 0' }, c3: { x: 'user = (waiting)' } },
    steps: [
      { c: 'The coroutine runs loadProfile() on the main thread until it reaches api.user(id), a suspend call.', s: {} },
      { c: 'api.user() suspends. Where to resume (label 1) and the locals still needed are saved in a Continuation, and the thread is released.', s: { th: { x: 'Free' }, th2: { x: 'drawing frames, handling taps' }, cont: { o: 1, k: 'on' }, c1: { x: 'label = 1' } } },
      { c: 'The response arrives and the continuation is resumed: execution continues right after api.user(), with its locals restored.', s: { hl: { t: [0, 52] }, th: { x: 'Back in loadProfile()' }, th2: { x: 'calls api.posts(user)' }, cont: { o: 1, k: '' }, c3: { x: 'user = User(42)' } } },
      { c: 'api.posts() suspends too. This time label 2 is saved, together with user.', s: { th: { x: 'Free' }, th2: { x: 'drawing frames, handling taps' }, cont: { o: 1, k: 'on' }, c1: { x: 'label = 2' } } },
      { c: 'The posts arrive, the function resumes at label 2 and finishes. No thread was blocked while it waited.', s: { hl: { t: [0, 78] }, th: { x: 'Back in loadProfile()' }, th2: { x: 'show(user, posts)' }, cont: { o: 0.3, k: '' } } }
    ]
  };

  /* 3. async: sequential vs parallel */
  (function () {
    var x0 = 96, px = 160, grid = '', i;
    for (i = 0; i <= 4; i++) grid += L(null, x0 + i * px / 2, 8, x0 + i * px / 2, 190, 'ca-grid') + T(null, x0 + i * px / 2, 212, (i / 2) + ' s', 'ca-sub', 'middle');
    function bar(id, x, y, label, cls) { return R(id, x, y, px, 30, 'ca-bar ' + cls, 8) + T(id + 'l', x + 10, y + 20, label, 'ca-tw'); }
    S['async'] = {
      vb: [W, 220],
      svg: grid + T(null, 0, 30, 'One after', 'ca-lbl') + T(null, 0, 48, 'the other', 'ca-lbl') +
        bar('sa', x0, 18, 'api.user()', 'ca-pf') + bar('sb', x0 + px, 18, 'api.posts()', 'ca-pf') + T('st', x0 + 2 * px + 10, 41, '2 s', 'ca-big') +
        R('sbox', x0 - 6, 10, 2 * px + 12, 46, 'ca-warnbox', 10) +
        T(null, 0, 120, 'With async', 'ca-lbl') +
        bar('pa', x0, 96, 'api.user()', 'ca-sf') + bar('pb', x0, 134, 'api.posts()', 'ca-sf') +
        G('aw', L(null, x0 + px, 88, x0 + px, 172, 'ca-mark') + T(null, x0 + px + 8, 186, 'await()', 'ca-mono')) +
        T('pt', x0 + px + 16, 128, '1 s', 'ca-big ca-good'),
      init: { sa: { w: 0.001 }, sb: { w: 0.001 }, sal: { o: 0 }, sbl: { o: 0 }, st: { o: 0 }, pa: { w: 0.001 }, pb: { w: 0.001 }, pal: { o: 0 }, pbl: { o: 0 }, aw: { o: 0 }, pt: { o: 0 }, sbox: { o: 0 } },
      steps: [
        { c: 'Two independent calls, one after the other: the second starts only when the first is done. About 2 seconds in total.', s: { sa: { w: 1 }, sal: { o: 1, d: 400 }, sb: { w: 1, d: 700 }, sbl: { o: 1, d: 1100 }, st: { o: 1, d: 1300 } } },
        { c: 'async starts both calls at once. Each one returns a Deferred: a result that will be ready later.', s: { pa: { w: 1 }, pb: { w: 1 }, pal: { o: 1, d: 400 }, pbl: { o: 1, d: 400 } } },
        { c: 'await() suspends until the result is ready. Both calls ran together, so the total is the slowest one: about 1 second.', s: { aw: { o: 1 }, pt: { o: 1, d: 300 } } },
        { c: 'Careful: async { }.await() on one line is the first row again. Start every async first, then await them.', s: { sbox: { o: 1 } } }
      ]
    };
  })();

  /* 4. Dispatchers and withContext */
  (function () {
    function lane2(y, label, sub) { return R(null, 0, y, W, 84, 'ca-lane', 14) + T(null, 16, y + 36, label, 'ca-lbl') + T(null, 16, y + 56, sub, 'ca-sub'); }
    function ghost(id, x, y, t) { return G(id, R(null, x, y, 130, 34, 'ca-ghost', 17) + T(null, x + 65, y + 22, t, 'ca-gt', 'middle')); }
    S['dispatchers'] = {
      vb: [W, 268],
      svg: lane2(0, 'Main', 'the UI, one thread') + lane2(92, 'IO', 'files, network, DB') + lane2(184, 'Default', 'CPU work, 1 per core') +
        ghost('g1', 150, 25, 'launch { }') + ghost('g2', 215, 117, 'read the file') + ghost('g3', 280, 209, 'sort 50k rows') +
        '<path data-a="p1" d="M215 59 C 215 90, 280 86, 280 117" class="ca-trail"/>' +
        '<path data-a="p2" d="M280 151 C 280 182, 345 178, 345 209" class="ca-trail"/>' +
        '<path data-a="p3" d="M410 226 C 452 222, 444 110, 392 60" class="ca-trail"/>' +
        G('tok', R(null, 0, 0, 130, 34, 'ca-tok', 17) + T('tokt', 65, 22, '', 'ca-tw', 'middle')),
      init: { tok: { t: [150, 25] }, tokt: { x: 'launch { }' }, p1: { o: 0 }, p2: { o: 0 }, p3: { o: 0 }, g1: { o: 0 }, g2: { o: 0 }, g3: { o: 0 } },
      steps: [
        { c: 'viewModelScope.launch { } starts the coroutine on Dispatchers.Main.', s: {} },
        { c: 'withContext(Dispatchers.IO) { } suspends the coroutine and runs the block on an IO thread. The main thread is free meanwhile.', s: { tok: { t: [215, 117] }, tokt: { x: 'read the file' }, p1: { o: 1 }, g1: { o: 1, d: 300 } } },
        { c: 'withContext(Dispatchers.Default) { } for CPU work such as parsing and sorting. Default has one thread per core.', s: { tok: { t: [280, 209] }, tokt: { x: 'sort 50k rows' }, p2: { o: 1 }, g2: { o: 1, d: 300 } } },
        { c: 'Each withContext returns its result, and the coroutine is back on Main to update the UI. The code still reads top to bottom.', s: { tok: { t: [320, 25] }, tokt: { x: 'show the result' }, p3: { o: 1 }, g3: { o: 1, d: 300 } } }
      ]
    };
  })();

  /* 5. Structured concurrency: the job tree */
  S['tree'] = {
    vb: [W, 278],
    svg: L('e1', 230, 56, 107, 110, 'ca-edge') + L('e2', 230, 56, 352, 110, 'ca-edge') + L('e3', 107, 166, 107, 220, 'ca-edge') +
      node('n0', 130, 0, 200, 'viewModelScope', '') + node('n1', 0, 110, 215, 'launch { feed() }', '') + node('n2', 245, 110, 215, 'launch { stories() }', '') +
      node('n3', 0, 220, 215, 'async { ads() }', '') + node('ng', 245, 220, 215, 'GlobalScope.launch { }', '', 'ca-dash'),
    init: { n0: { k: 'run' }, n0s: { x: 'active' }, n1: { o: 0, k: '' }, n2: { o: 0, k: '' }, n3: { o: 0, k: '' }, ng: { o: 0, k: '' }, e1: { o: 0 }, e2: { o: 0 }, e3: { o: 0 }, n1s: { x: 'running' }, n2s: { x: 'running' }, n3s: { x: 'running' }, ngs: { x: 'no parent' } },
    steps: [
      { c: 'viewModelScope is the parent. Every coroutine launched in it becomes a child of its Job.', s: {} },
      { c: 'Two launches, feed and stories: both are children of viewModelScope.', s: { n1: { o: 1, k: 'run' }, n2: { o: 1, k: 'run', d: 150 }, e1: { o: 1 }, e2: { o: 1, d: 150 } } },
      { c: 'Children can start children. feed is not complete until ads is, and the scope waits for all of them.', s: { n3: { o: 1, k: 'run' }, e3: { o: 1 } } },
      { c: 'A coroutine in GlobalScope has no parent. Nothing in this tree knows it exists.', s: { ng: { o: 1, k: 'run' } } },
      { c: 'The user leaves the screen: onCleared() cancels viewModelScope, and cancellation flows down to every child. The GlobalScope coroutine keeps running. That is a leak.', s: { n0: { k: 'off' }, n0s: { x: 'cancelled' }, n1: { k: 'off', d: 350 }, n2: { k: 'off', d: 350 }, n1s: { x: 'cancelled' }, n2s: { x: 'cancelled' }, n3: { k: 'off', d: 700 }, n3s: { x: 'cancelled' }, ng: { k: 'bad', d: 1000 }, ngs: { x: 'still running' } } }
    ]
  };

  /* 6. Cancellation is cooperative */
  (function () {
    function card(p, y, code) {
      return R(null, 0, y, W, 108, 'ca-lane', 14) + T(null, 16, y + 32, esc(code), 'ca-mono ca-strong') + T(p + 'c', 16, y + 78, '', 'ca-sub') +
        pill(p + 'k', 138, y + 58, 96, 'cancel()') +
        '<circle data-a="' + p + 's" cx="268" cy="' + (y + 73) + '" r="10" class="ca-spin"/>' +
        G(p + 'p', R(null, 292, y + 56, 152, 34, 'ca-stat', 17) + T(p + 'pt', 368, y + 78, '', 'ca-st', 'middle'), 'ca-sp');
    }
    S['cancel'] = {
      vb: [W, 230],
      svg: card('a', 0, 'while (true) { work() }') + card('b', 122, 'while (isActive) { work() }'),
      init: { ac: { x: 'loops: 120' }, bc: { x: 'loops: 120' }, ak: { o: 0 }, bk: { o: 0 }, as: { k: 'on', o: 1 }, bs: { k: 'on', o: 1 }, ap: { k: 'run' }, bp: { k: 'run' }, apt: { x: 'running' }, bpt: { x: 'running' } },
      steps: [
        { c: 'Two coroutines run a CPU loop on Dispatchers.Default. Both are running.', s: {} },
        { c: 'job.cancel() is called on both. It does not stop a thread: it only marks each Job as cancelling.', s: { ak: { o: 1 }, bk: { o: 1 }, ac: { x: 'loops: 140' }, bc: { x: 'loops: 140' } } },
        { c: 'B checks isActive, sees the flag and stops. A never checks, so it keeps using the CPU for a result nobody will read.', s: { ac: { x: 'loops: 480' }, bc: { x: 'loops: 141' }, ap: { k: 'bad' }, apt: { x: 'still running' }, bp: { k: 'off' }, bpt: { x: 'stopped' }, bs: { k: '', o: 0 } } },
        { c: 'delay(), yield() and withContext() check for you. Plain CPU loops need isActive, ensureActive() or yield().', s: { ac: { x: 'loops: 900' } } }
      ]
    };
  })();

  /* 7. Exceptions: Job vs SupervisorJob */
  S['exceptions'] = {
    vb: [W, 230],
    svg: T('mode', 0, 18, '', 'ca-mono ca-strong') +
      L('e1', 230, 90, 70, 170, 'ca-edge') + L('e2', 230, 90, 230, 170, 'ca-edge') + L('e3', 230, 90, 390, 170, 'ca-edge') +
      '<path data-a="up" d="M246 168 L246 98" class="ca-arrow ca-arrow-bad" marker-end="url(#ca-ahb)"/>' +
      node('n0', 150, 34, 160, 'scope', '') + node('c1', 0, 170, 140, 'launch { A }', '') + node('c2', 160, 170, 140, 'launch { B }', '') + node('c3', 320, 170, 140, 'launch { C }', ''),
    init: { mode: { x: 'CoroutineScope(Job())' }, n0: { k: 'run' }, c1: { k: 'run' }, c2: { k: 'run' }, c3: { k: 'run' }, n0s: { x: 'active' }, c1s: { x: 'running' }, c2s: { x: 'running' }, c3s: { x: 'running' }, up: { o: 0 } },
    steps: [
      { c: 'A scope with a regular Job and three children, all running.', s: {} },
      { c: 'Child B throws an exception.', s: { c2: { k: 'bad' }, c2s: { x: 'threw IOException' } } },
      { c: 'With a regular Job the failure goes up. The parent cancels A and C, then fails itself. One error took down the whole scope.', s: { up: { o: 1 }, n0: { k: 'bad', d: 300 }, n0s: { x: 'failed' }, c1: { k: 'off', d: 700 }, c3: { k: 'off', d: 700 }, c1s: { x: 'cancelled' }, c3s: { x: 'cancelled' } } },
      { c: 'The same tree with a SupervisorJob, which is what viewModelScope uses.', s: { mode: { x: 'CoroutineScope(SupervisorJob())' }, up: { o: 0 }, n0: { k: 'run', d: 0 }, c1: { k: 'run', d: 0 }, c2: { k: 'run' }, c3: { k: 'run', d: 0 }, n0s: { x: 'active' }, c1s: { x: 'running' }, c2s: { x: 'running' }, c3s: { x: 'running' } } },
      { c: 'Now B fails alone: A and C keep running and the scope can still start new work. B\'s error goes to a CoroutineExceptionHandler if there is one, otherwise the app crashes, so still catch it inside B.', s: { c2: { k: 'bad' }, c2s: { x: 'threw IOException' } } }
    ]
  };

  /* 8. Flow: a cold pipeline, top to bottom */
  (function () {
    function stage(y, label) { return R(null, 0, y, 250, 48, 'ca-card', 12) + T(null, 125, y + 30, esc(label), 'ca-mono', 'middle'); }
    function val(id) { return G(id, '<circle r="19" class="ca-val"/>' + T(id + 't', 0, 5, '', 'ca-vt', 'middle'), 'ca-v'); }
    var X = 300, P = { p: [X, 24], m: [X, 94], f: [X, 164], c1: [362, 234], c2: [414, 234] };
    S['flow'] = {
      vb: [W, 278],
      svg: G('cb', R(null, 0, 210, 250, 48, 'ca-card ca-collect', 12)) + stage(0, 'flow { emit(…) }') + stage(70, 'map { it * 10 }') + stage(140, 'filter { it != 20 }') +
        T(null, 125, 240, 'collect { }', 'ca-mono', 'middle') +
        '<path d="M125 49 V67" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M125 119 V137" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M125 189 V207" class="ca-edge" marker-end="url(#ca-ah)"/>' +
        L(null, X, 24, X, 234, 'ca-track') + T('ps', W, 30, '', 'ca-sub', 'end') + T(null, 388, 274, 'collected', 'ca-sub', 'middle') +
        val('v1') + val('v2') + val('v3'),
      init: { ps: { x: 'idle' }, cb: { k: '' }, v1: { o: 0, t: P.p }, v2: { o: 0, t: P.p }, v3: { o: 0, t: P.p }, v1t: { x: '1' }, v2t: { x: '2' }, v3t: { x: '3' } },
      steps: [
        { c: 'Building flow { }.map { }.filter { } runs nothing. A flow is cold: the producer waits until someone collects.', s: {} },
        { c: 'collect() starts the producer, and it emits 1.', s: { ps: { x: 'running' }, cb: { k: 'on' }, v1: { o: 1 } } },
        { c: 'map turns 1 into 10. Each value goes through the whole chain before the next one is emitted.', s: { v1: { t: P.m }, v1t: { x: '10' } } },
        { c: '10 passes the filter and reaches collect { }. The producer emits 2.', s: { v1: { t: P.c1 }, v2: { o: 1 } } },
        { c: 'map turns 2 into 20, which fails the filter and is dropped. The producer emits 3.', s: { v2: { t: P.f, o: 0.25, k: 'drop' }, v2t: { x: '20' }, v3: { o: 1, d: 500 } } },
        { c: '3 becomes 30 and arrives. The producer finishes and collect() returns. Collect again and everything runs again from the start.', s: { v3: { t: P.c2, d: 0 }, v3t: { x: '30' }, v2: { o: 0 }, ps: { x: 'finished' } } }
      ]
    };
  })();

  /* 9. Hot flows: StateFlow vs SharedFlow, one above the other */
  (function () {
    function panel(p, y, title) {
      return G(p, R(null, 0, y, W, 196, 'ca-lane', 14) + T(null, 16, y + 28, title, 'ca-lbl') +
        R(null, 16, y + 42, 428, 44, 'ca-card', 10) + T(p + 'v', 230, y + 70, '', 'ca-mono', 'middle') +
        L(p + 'la', 120, y + 86, 120, y + 118, 'ca-edge') + L(p + 'lb', 340, y + 86, 340, y + 118, 'ca-edge ca-dashl') +
        G(p + 'A', R(null, 16, y + 118, 208, 62, 'ca-node', 12) + T(null, 120, y + 144, 'Collector A', 'ca-nt', 'middle') + T(p + 'At', 120, y + 166, '', 'ca-ns', 'middle'), 'ca-n') +
        G(p + 'B', R(null, 236, y + 118, 208, 62, 'ca-node', 12) + T(null, 340, y + 144, 'Collector B', 'ca-nt', 'middle') + T(p + 'Bt', 340, y + 166, '', 'ca-ns', 'middle'), 'ca-n'));
    }
    S['hot'] = {
      vb: [W, 408],
      svg: panel('l', 0, 'StateFlow') + panel('r', 212, 'SharedFlow (replay = 0)'),
      init: { l: { o: 1 }, r: { o: 0.35 }, lv: { x: 'value = Loading', k: '' }, lA: { k: 'run' }, lAt: { x: 'got Loading' }, lB: { k: 'wait' }, lBt: { x: 'not collecting yet' }, llb: { o: 0 },
        rv: { x: 'stores nothing', k: '' }, rA: { k: 'run' }, rAt: { x: 'collecting' }, rB: { k: 'wait' }, rBt: { x: 'not collecting yet' }, rlb: { o: 0 } },
      steps: [
        { c: 'StateFlow always holds a value. Collector A is collecting and got the current one: Loading.', s: {} },
        { c: 'The value changes to Ready, and A receives it.', s: { lv: { x: 'value = Ready', k: 'flash' }, lAt: { x: 'got Ready' } } },
        { c: 'B starts collecting later and gets the current value, Ready, straight away. That is why UI state lives in a StateFlow.', s: { lB: { k: 'run' }, lBt: { x: 'got Ready' }, llb: { o: 1 }, lv: { k: '' } } },
        { c: 'A SharedFlow with no replay stores nothing. A is collecting when ShowToast is emitted, so A gets it.', s: { l: { o: 0.35 }, r: { o: 1 }, rv: { x: 'emit(ShowToast)', k: 'flash' }, rAt: { x: 'got ShowToast' } } },
        { c: 'B subscribes after the event and gets nothing. Fine for broadcasts, risky for one-off events you must not lose.', s: { rB: { k: 'bad' }, rBt: { x: 'got nothing' }, rlb: { o: 1 }, rv: { k: '' } } }
      ]
    };
  })();

  var DEFS = '<defs><marker id="ca-ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="ca-ahp"/></marker>' +
    '<marker id="ca-ahb" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" class="ca-ahpb"/></marker></defs>';
  var ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M8 5.5v13l10.5-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/></svg>'
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function stateAt(sc, i) {
    var st = {}, k;
    function merge(src) { for (k in src) st[k] = Object.assign({}, st[k] || {}, src[k]); }
    merge(sc.init || {});
    for (var j = 0; j <= i; j++) merge(sc.steps[j].s || {});
    return st;
  }
  function apply(fig, sc, i) {
    var st = stateAt(sc, i);
    fig.querySelectorAll('[data-a]').forEach(function (el) {
      var p = st[el.getAttribute('data-a')] || {};
      if (el._base == null) { el._base = el.getAttribute('class') || ''; el._text = el.textContent; }
      var tr = '';
      if (p.t) tr += 'translate(' + p.t[0] + 'px,' + p.t[1] + 'px)';
      if (p.w != null) tr += ' scaleX(' + p.w + ')';
      el.style.transform = tr;
      el.style.opacity = p.o == null ? '' : p.o;
      el.style.transitionDelay = (p.d || 0) + 'ms';
      el.setAttribute('class', (el._base + ' ' + (p.k ? 'is-' + p.k : '')).trim());
      if (p.x != null && el.textContent !== p.x) el.textContent = p.x;
    });
  }

  function mount(fig) {
    var sc = S[fig.getAttribute('data-scene')]; if (!sc || fig._ca) return; fig._ca = 1;
    var n = sc.steps.length, i = 0, timer = null, playing = false, started = false;
    var title = fig.getAttribute('data-title') || 'Animation';
    fig.innerHTML = '<div class="ca-stage"><svg viewBox="0 0 ' + sc.vb[0] + ' ' + sc.vb[1] + '" role="img" aria-label="' + esc(title) + '">' + DEFS + sc.svg + '</svg></div>' +
      '<div class="ca-foot"><p class="ca-cap" aria-live="polite"></p><div class="ca-ctl">' +
      '<button type="button" class="ca-b" data-c="back" aria-label="Previous step">' + ICON.back + '</button>' +
      '<button type="button" class="ca-b ca-main" data-c="play" aria-label="Play">' + ICON.play + '</button>' +
      '<button type="button" class="ca-b" data-c="next" aria-label="Next step">' + ICON.next + '</button>' +
      '<span class="ca-dots" aria-hidden="true">' + sc.steps.map(function (_, k) { return '<i data-k="' + k + '"></i>'; }).join('') + '</span>' +
      '<span class="ca-num"></span></div></div>';
    var cap = fig.querySelector('.ca-cap'), main = fig.querySelector('.ca-main'), num = fig.querySelector('.ca-num');
    function paint() {
      apply(fig, sc, i);
      cap.textContent = sc.steps[i].c;
      num.textContent = (i + 1) + ' / ' + n;
      fig.querySelectorAll('.ca-dots i').forEach(function (d, k) { d.className = k < i ? 'past' : k === i ? 'on' : ''; });
      fig.querySelector('[data-c=back]').disabled = i === 0;
      fig.querySelector('[data-c=next]').disabled = i === n - 1;
      var end = i === n - 1 && !playing;
      main.innerHTML = playing ? ICON.pause : end ? ICON.replay : ICON.play;
      main.setAttribute('aria-label', playing ? 'Pause' : end ? 'Replay' : 'Play');
      fig.classList.toggle('is-playing', playing);
    }
    function dwell() { return Math.max(2600, Math.min(6500, sc.steps[i].c.length * 48)); }
    function tick() {
      clearTimeout(timer);
      if (!playing) return;
      timer = setTimeout(function () {
        if (i < n - 1) { i++; paint(); tick(); } else { playing = false; paint(); }
      }, dwell());
    }
    function play() { if (i === n - 1) { i = 0; } playing = true; paint(); tick(); }
    function stop() { playing = false; clearTimeout(timer); paint(); }
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('.ca-b, .ca-dots i'); if (!b) return;
      started = true;
      if (b.dataset.k != null) { stop(); i = +b.dataset.k; paint(); return; }
      var c = b.dataset.c;
      if (c === 'play') { playing ? stop() : play(); }
      else if (c === 'back' && i > 0) { stop(); i--; paint(); }
      else if (c === 'next' && i < n - 1) { stop(); i++; paint(); }
      try { gtag('event', 'course_anim', { scene: fig.getAttribute('data-scene'), action: c || 'dot' }); } catch (er) { /* no analytics */ }
    });
    fig.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') e.stopPropagation(); });
    paint();
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting && en.intersectionRatio >= 0.6 && !started) { started = true; play(); }
        else if (!en.isIntersecting && playing) stop();
      });
    }, { threshold: [0, 0.6] });
    io.observe(fig);
  }
  function mountAll(root) { (root || document).querySelectorAll('figure.ca[data-scene]').forEach(mount); }
  window.DroidlyAnim = { mount: mount, mountAll: mountAll, scenes: S, h: { R: R, T: T, L: L, G: G, node: node, pill: pill, esc: esc, W: W } };
})();
