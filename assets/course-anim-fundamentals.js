/* Android fundamentals course: animations (24 Dec 2026). Registers scenes with DroidlyAnim (course-anim.js). */
(function () {
  'use strict';
  var A = window.DroidlyAnim; if (!A) return;
  var h = A.h, R = h.R, T = h.T, L = h.L, G = h.G, node = h.node, esc = h.esc, W = h.W, S = A.scenes;
  // a chip drawn at (0,0) and placed with t, so it can move
  function chip(id, w, text, cls) { return G(id, R(null, 0, 0, w, 34, 'ca-cr', 17) + T(id + 't', w / 2, 22, esc(text), 'ca-ct2', 'middle'), 'ca-c' + (cls ? ' ' + cls : '')); }
  function box(id, x, y, w, hh, text, sid) { return G(id, R(null, x, y, w, hh, 'ca-cr', 12) + T(id + 't', x + w / 2, y + hh / 2 + (sid ? -3 : 5), esc(text), 'ca-ct2', 'middle') + (sid ? T(sid, x + w / 2, y + hh / 2 + 16, '', 'ca-ns', 'middle') : ''), 'ca-c'); }

  /* 1. The main thread's loop */
  (function () {
    var Q = [[170, 62], [262, 62], [354, 62]], IN = [33, 62], OUT = [33, 150];
    S['looper'] = {
      vb: [W, 158],
      svg: T(null, 16, 24, 'Main thread', 'ca-lbl') + T(null, 170, 24, 'MessageQueue', 'ca-lbl') +
        R('tb', 16, 44, 130, 70, 'ca-threadbox', 14) + R(null, 160, 44, 300, 70, 'ca-lane', 14) +
        T('st', 16, 140, '', 'ca-sub') +
        chip('a', 84, 'draw frame') + chip('b', 84, 'onClick') + chip('c', 84, 'draw frame') + chip('e', 84, 'draw frame') + chip('f', 84, 'draw frame') + chip('d', 84, 'post { }'),
      init: { a: { t: Q[0] }, b: { t: Q[1] }, c: { t: Q[2] }, e: { t: [446, 62], o: 0 }, f: { t: [446, 62], o: 0 }, d: { t: [446, 62], o: 0 }, st: { x: 'waiting for the next message' }, tb: { k: '' } },
      steps: [
        { c: 'The main thread runs a loop: take the next message from the MessageQueue, handle it, take the next. Drawing a frame is one message.', s: { a: { t: IN }, b: { t: Q[0] }, c: { t: Q[1] }, st: { x: 'handling: draw frame' }, tb: { k: 'on' } } },
        { c: 'A click handler that takes 2 seconds holds the loop. Frames that should have been drawn pile up in the queue, and the app freezes.', s: { a: { t: OUT, o: 0 }, b: { t: IN, k: 'bad' }, bt: { x: 'onClick: 2 s' }, c: { t: Q[0], k: 'warn' }, e: { t: Q[1], o: 1, k: 'warn', d: 400 }, f: { t: Q[2], o: 1, k: 'warn', d: 800 }, st: { x: 'busy for 2 s: no frames drawn' }, tb: { k: 'bad' } } },
        { c: 'Only when it finishes do the waiting frames run, too late to look smooth. Keep each message short and move slow work off the main thread.', s: { b: { t: OUT, o: 0 }, c: { t: IN, k: '' }, e: { t: Q[0], k: '' }, f: { t: Q[1], k: '' }, st: { x: 'handling: draw frame' }, tb: { k: 'on' } } },
        { c: 'Handler.post { } and View.post { } add a message to the end of this queue. It runs after everything already waiting, never in the middle of your code.', s: { d: { t: Q[2], o: 1, k: 'run' } } }
      ]
    };
  })();

  /* 2. Activity lifecycle */
  (function () {
    var rows = [['Resumed', 'in front, gets input'], ['Started', 'visible'], ['Created', 'not visible'], ['Destroyed', 'gone']];
    var svg = '', y, i;
    for (i = 0; i < 4; i++) { y = i * 62; svg += R('r' + i, 0, y, 250, 54, 'ca-lane', 12) + T(null, 16, y + 24, rows[i][0], 'ca-lbl') + T(null, 16, y + 43, rows[i][1], 'ca-sub'); }
    svg += R(null, 268, 0, 192, 240, 'ca-card', 12) + T(null, 284, 26, 'Callbacks', 'ca-lbl');
    for (i = 0; i < 3; i++) svg += T('l' + i, 284, 60 + i * 28, '', 'ca-mono');
    svg += G('tok', R(null, 0, 0, 96, 34, 'ca-tok', 17) + T(null, 48, 22, 'Activity', 'ca-tw', 'middle'));
    function at(row) { return [142, row * 62 + 10]; }
    function log(a, b, c) { return { l0: { x: a || '' }, l1: { x: b || '' }, l2: { x: c || '' } }; }
    function step(c, row, lg) { return { c: c, s: Object.assign({ tok: { t: at(row) } }, lg) }; }
    S['lifecycle'] = {
      vb: [W, 240],
      svg: svg,
      init: Object.assign({ tok: { t: at(2), o: 1 } }, log()),
      steps: [
        step('The user opens the app. The Activity is created, becomes visible, then comes to the front.', 0, log('onCreate()', 'onStart()', 'onResume()')),
        step('The user presses Home. It loses focus, then is no longer visible. It stays in memory, stopped.', 2, log('onPause()', 'onStop()')),
        step('The user comes back. onCreate does not run again: the same instance restarts.', 0, log('onRestart()', 'onStart()', 'onResume()')),
        step('A dialog-themed Activity opens on top. Ours is still visible behind it, so it only pauses.', 1, log('onPause()')),
        step('The dialog closes and ours is in front again.', 0, log('onResume()')),
        step('The user presses Back on it (not the root of the task): it is finished and destroyed.', 3, log('onPause()', 'onStop()', 'onDestroy()'))
      ]
    };
  })();

  /* 3. Rotation and process death */
  S['rotation'] = {
    vb: [W, 262],
    svg: R('pr', 0, 0, W, 196, 'ca-proc', 16) + T('prt', 16, 26, '', 'ca-lbl') +
      box('ac', 16, 46, 200, 62, '', 'acs') + box('vm', 244, 46, 200, 62, 'ViewModel', 'vms') +
      L('lk', 216, 77, 244, 77, 'ca-edge') + T(null, 16, 140, 'Data lives in the ViewModel.', 'ca-sub') + T(null, 16, 160, 'Small UI state goes in saved state.', 'ca-sub') +
      box('bd', 110, 210, 240, 50, 'Saved state (kept by the system)', 'bds'),
    init: { prt: { x: 'App process' }, pr: { k: '' }, act: { x: 'Activity #1' }, acs: { x: 'showing the cart' }, ac: { k: 'run' }, vm: { k: 'run' }, vms: { x: 'cart = 3 items' }, bds: { x: 'query = "shoes"' }, bd: { k: '' }, lk: { o: 1 } },
    steps: [
      { c: 'Activity #1 shows a cart loaded by its ViewModel. The search query is also written to saved state.', s: {} },
      { c: 'The user rotates the phone. This is a configuration change: Activity #1 is destroyed.', s: { ac: { k: 'off' }, acs: { x: 'destroyed' }, lk: { o: 0.2 } } },
      { c: 'Activity #2 is created and gets the same ViewModel instance back. The cart is still there; nothing is reloaded.', s: { ac: { k: 'run' }, act: { x: 'Activity #2' }, acs: { x: 'same ViewModel' }, lk: { o: 1 } } },
      { c: 'Later the app is in the background and the system kills the process to free memory. The Activity and the ViewModel are gone.', s: { pr: { k: 'bad' }, prt: { x: 'Process killed' }, ac: { k: 'off', o: 0.35 }, vm: { k: 'off', o: 0.35 }, acs: { x: 'gone' }, vms: { x: 'gone' }, lk: { o: 0 }, bd: { k: 'run' } } },
      { c: 'The user comes back: a new process, Activity #3 and a new, empty ViewModel. Only saved state survived, so the query comes back and the cart is loaded again.', s: { pr: { k: '' }, prt: { x: 'New process' }, ac: { k: 'run', o: 1 }, act: { x: 'Activity #3' }, acs: { x: 'restored query: "shoes"' }, vm: { k: 'warn', o: 1 }, vms: { x: 'new: loads the cart again' }, lk: { o: 1 } } }
    ]
  };

  /* 4. Fragment vs its view */
  (function () {
    function bar(id, x, y, w, cls) { return R(id, x, y, w, 24, 'ca-bar ' + cls, 6); }
    S['fragment-view'] = {
      vb: [W, 250],
      svg: T(null, 0, 30, 'Fragment', 'ca-lbl') + T(null, 0, 76, 'Its view', 'ca-lbl') +
        T(null, 0, 150, 'observe(this)', 'ca-mono') + T(null, 0, 196, 'observe(', 'ca-mono') + T(null, 0, 214, 'viewLifecycleOwner)', 'ca-mono') +
        bar('fa', 168, 14, 110, 'ca-sf') + bar('fb', 278, 14, 60, 'ca-gf') + bar('fc', 338, 14, 110, 'ca-sf') +
        bar('v1', 168, 60, 110, 'ca-sf') + bar('v2', 338, 60, 110, 'ca-sf') +
        T('bs', 308, 108, 'on back stack', 'ca-sub', 'middle') +
        bar('o1', 168, 134, 280, 'ca-pf') + R('o1w', 278, 134, 60, 24, 'ca-warnbar', 6) + bar('o2', 338, 162, 110, 'ca-badf') +
        bar('w1', 168, 188, 110, 'ca-sf') + bar('w2', 338, 188, 110, 'ca-sf') +
        T('dup', 448, 244, '', 'ca-badt', 'end'),
      init: { fa: { w: 0.001 }, fb: { w: 0.001 }, fc: { w: 0.001 }, v1: { w: 0.001 }, v2: { w: 0.001 }, o1: { w: 0.001 }, o1w: { o: 0 }, o2: { w: 0.001 }, w1: { w: 0.001 }, w2: { w: 0.001 }, bs: { o: 0 }, dup: { x: '' } },
      steps: [
        { c: 'A Fragment is added and creates its view. Two observers are registered in onViewCreated: one with this (the Fragment), one with viewLifecycleOwner.', s: { fa: { w: 1 }, v1: { w: 1 }, o1: { w: 110 / 280 }, w1: { w: 1 } } },
        { c: 'Another Fragment replaces it, with addToBackStack. The view is destroyed (onDestroyView), but the Fragment stays alive on the back stack. The this-observer is still active and points at a view that is gone.', s: { fb: { w: 1 }, bs: { o: 1 }, o1: { w: 170 / 280 }, o1w: { o: 1 } } },
        { c: 'The user presses Back: a new view is created and onViewCreated registers another this-observer. Now every update runs twice. The viewLifecycleOwner one ended with the old view, so there is exactly one.', s: { fc: { w: 1 }, v2: { w: 1 }, o1: { w: 1 }, o2: { w: 1 }, w2: { w: 1 }, dup: { x: '2 observers on the same Fragment' } } }
      ]
    };
  })();

  /* 5. Tasks and the back stack */
  (function () {
    function slot(i) { return [110, 196 - i * 50]; }
    function card(id, text) { return G(id, R(null, 0, 0, 240, 42, 'ca-cr', 10) + T(id + 't', 120, 27, esc(text), 'ca-ct2', 'middle'), 'ca-c'); }
    S['backstack'] = {
      vb: [W, 250],
      svg: R(null, 96, 0, 268, 250, 'ca-lane', 16) + T(null, 110, 22, 'Task back stack', 'ca-lbl') + T(null, 350, 22, 'top', 'ca-sub', 'end') +
        card('a', 'A  (launcher)') + card('b', 'B') + card('c', 'C') + card('c2', 'C  (second instance)') +
        G('nb', R(null, 368, 0, 92, 28, 'ca-cr', 14) + T(null, 414, 19, 'onNewIntent', 'ca-ct2 ca-small', 'middle'), 'ca-c is-run'),
      init: { a: { t: slot(0) }, b: { t: slot(1), o: 0 }, c: { t: slot(2), o: 0 }, c2: { t: [110, 0], o: 0 }, nb: { o: 0, t: [0, 146] } },
      steps: [
        { c: 'A opens B, and B opens C. With the default launch mode each startActivity pushes a new instance on the task\'s back stack.', s: { b: { o: 1 }, c: { o: 1, d: 300 } } },
        { c: 'C starts C again. In standard mode that is a second instance on top, even though one already exists.', s: { c2: { t: slot(3), o: 1 } } },
        { c: 'Back finishes the top Activity and shows the one below it.', s: { c2: { t: [110, -10], o: 0 } } },
        { c: 'C starts B with FLAG_ACTIVITY_CLEAR_TOP and FLAG_ACTIVITY_SINGLE_TOP: everything above B is finished and the existing B gets the new Intent in onNewIntent().', s: { c: { o: 0, k: 'off' }, b: { k: 'run' }, nb: { o: 1, d: 400 } } }
      ]
    };
  })();

  /* 6. Background work that must finish */
  (function () {
    var cols = [[150, 'tap Upload'], [230, 'Home'], [310, 'process killed'], [400, 'later']];
    var svg = cols.map(function (c) { return L(null, c[0], 30, c[0], 228, 'ca-grid') + T(null, c[0], 18, c[1], 'ca-sub', 'middle'); }).join('');
    svg += T(null, 0, 76, 'Thread in', 'ca-lbl') + T(null, 0, 94, 'the app', 'ca-lbl') + T(null, 0, 174, 'WorkManager', 'ca-lbl') +
      R('t1', 150, 66, 160, 30, 'ca-bar ca-sf', 8) + G('tx', R(null, 300, 58, 20, 46, 'ca-bad', 4) + T(null, 316, 128, 'upload lost', 'ca-badt', 'end')) +
      G('wq', R(null, 150, 160, 160, 30, 'ca-ghost', 8) + T(null, 230, 180, 'saved, waiting', 'ca-gt', 'middle')) +
      R('w1', 330, 160, 110, 30, 'ca-bar ca-sf', 8) + T('wd', 385, 212, '', 'ca-good ca-strong', 'middle');
    S['background-work'] = {
      vb: [W, 230],
      svg: svg,
      init: { t1: { w: 0.001 }, tx: { o: 0 }, wq: { o: 0 }, w1: { w: 0.001 }, wd: { x: '' } },
      steps: [
        { c: 'The user taps Upload. One version starts a plain thread or coroutine in the app; the other enqueues a WorkManager request, which is saved to a database.', s: { t1: { w: 0.5 }, wq: { o: 1 } } },
        { c: 'The user presses Home. The app is in the background, and the thread keeps going for now.', s: { t1: { w: 1 } } },
        { c: 'The system kills the process to free memory. The thread dies with it: the upload is lost. The WorkManager request is still saved.', s: { tx: { o: 1 } } },
        { c: 'Later, when its constraints are met (say, on Wi-Fi), WorkManager starts the worker in a new process, even after a reboot, and retries with backoff if it fails.', s: { w1: { w: 1 }, wd: { x: 'done' } } }
      ]
    };
  })();

  /* 7. Process priority and the low memory killer */
  (function () {
    var rows = [['Foreground', 'the app in front'], ['Visible', 'behind a dialog'], ['Service', 'music, foreground service'], ['Cached', 'Maps, left 5 min ago'], ['Cached', 'a game, left 2 h ago']];
    var svg = '', i;
    for (i = 0; i < 5; i++) svg += G('r' + i, R(null, 0, i * 48, 340, 40, 'ca-cr', 10) + T(null, 14, i * 48 + 26, rows[i][0], 'ca-ct2 ca-left') + T('r' + i + 's', 120, i * 48 + 26, rows[i][1], 'ca-sub'), 'ca-c');
    svg += T(null, 360, 22, 'kept', 'ca-sub') + T(null, 360, 226, 'killed first', 'ca-sub') + '<path d="M372 34 V 206" class="ca-edge" marker-end="url(#ca-ah)"/>' +
      T(null, 0, 266, 'Free memory', 'ca-sub') + R(null, 96, 254, 364, 14, 'ca-gauge', 7) + R('mem', 96, 254, 364, 14, 'ca-bar ca-gfill', 7);
    S['process-priority'] = {
      vb: [W, 272],
      svg: svg,
      init: { r0: { k: 'run' }, r1: { k: 'run' }, r2: { k: 'run' }, r3: { k: '' }, r4: { k: '' }, mem: { w: 0.6, k: '' } },
      steps: [
        { c: 'Android ranks every process by how much the user would notice it dying. What is in front or visible is kept; cached apps the user left are the first to go.', s: {} },
        { c: 'Memory runs low. The low memory killer ends the least important process first: the game cached 2 hours ago.', s: { mem: { w: 0.12, k: 'low' }, r4: { k: 'off', d: 500 }, r4s: { x: 'killed' } } },
        { c: 'Still not enough, so Maps goes too. No callback runs at this point: the process is simply ended.', s: { mem: { w: 0.35, k: '' }, r3: { k: 'off', d: 300 }, r3s: { x: 'killed' } } },
        { c: 'When the user opens Maps again, Android starts a new process and recreates the last Activity with its saved state. Static fields and singletons start empty.', s: { r3: { k: 'warn' }, r3s: { x: 'new process, saved state back' } } }
      ]
    };
  })();

  /* 8. A memory leak */
  S['leak'] = {
    vb: [W, 230],
    svg: node('n0', 0, 20, 140, 'companion', '') + node('n1', 160, 20, 140, 'listener', '') + node('n2', 320, 20, 140, 'Activity', '') +
      '<path data-a="e1" d="M140 48 H156" class="ca-edge" marker-end="url(#ca-ah)"/><path data-a="e2" d="M300 48 H316" class="ca-edge" marker-end="url(#ca-ah)"/>' +
      L('e3', 390, 76, 390, 120, 'ca-edge') + node('n3', 300, 120, 160, 'views, bitmaps', '') +
      T(null, 0, 112, 'GC root: lives as', 'ca-sub') + T(null, 0, 130, 'long as the process', 'ca-sub') +
      T('cnt', 0, 214, '', 'ca-badt'),
    init: { n0: { k: 'run' }, n0s: { x: 'static' }, n1: { k: 'run' }, n1s: { x: 'registered' }, n2: { k: 'run' }, n2s: { x: 'on screen' }, n3: { k: 'run' }, n3s: { x: 'about 8 MB' }, e1: { o: 1 }, e2: { o: 1 }, e3: { o: 1 }, cnt: { x: '' } },
    steps: [
      { c: 'A singleton (a companion object, a GC root) keeps a listener, and the listener references the Activity.', s: {} },
      { c: 'The user rotates or leaves. The Activity is destroyed, but it is still reachable from the GC root, so the garbage collector cannot free it, or the views and bitmaps it holds.', s: { n2: { k: 'bad' }, n2s: { x: 'destroyed, still held' }, n3: { k: 'bad' }, n3s: { x: 'about 8 MB, retained' } } },
      { c: 'Each rotation leaks another copy. A few of them and the app runs out of memory.', s: { cnt: { x: '3 rotations: about 24 MB that can never be freed' } } },
      { c: 'The fix: unregister the listener when the lifecycle ends (or hold an application context, or a lifecycle-aware observer). Nothing reaches the Activity any more, so it is collected.', s: { e2: { o: 0 }, n1s: { x: 'unregistered' }, n2: { k: 'off', o: 0.35 }, n2s: { x: 'collected' }, n3: { k: 'off', o: 0.35 }, n3s: { x: 'freed' }, e3: { o: 0.2 }, cnt: { x: '' } } }
    ]
  };
})();
