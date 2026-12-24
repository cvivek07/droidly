/* MVVM and App Architecture course: animations (24 Dec 2026). Registers scenes with DroidlyAnim (course-anim.js). */
(function () {
  'use strict';
  var A = window.DroidlyAnim; if (!A) return;
  var h = A.h, R = h.R, T = h.T, L = h.L, G = h.G, esc = h.esc, W = h.W, S = A.scenes;
  function chip(id, w, text, cls) { return G(id, R(null, 0, 0, w, 32, 'ca-cr', 16) + T(id + 't', w / 2, 21, esc(text), 'ca-ct2 ca-small', 'middle'), 'ca-c' + (cls ? ' ' + cls : '')); }
  function box(id, x, y, w, hh, title, sid) { return G(id, R(null, x, y, w, hh, 'ca-cr', 12) + T(id + 't', x + w / 2, y + 24, esc(title), 'ca-ct2', 'middle') + (sid ? T(sid, x + w / 2, y + hh - 14, '', 'ca-ns', 'middle') : ''), 'ca-c'); }

  /* 1. The god Activity, then split */
  (function () {
    var C = [['c1', 'UI updates'], ['c2', 'Business rules'], ['c3', 'Screen state'], ['c4', 'Retrofit calls'], ['c5', 'Room queries'], ['c6', 'JSON mapping']];
    var grid = { c1: [20, 60], c2: [168, 60], c3: [316, 60], c4: [20, 110], c5: [168, 110], c6: [316, 110] };
    var split = { c1: [8, 86], c2: [168, 86], c3: [168, 126], c4: [328, 86], c5: [328, 126], c6: [328, 166] };
    function pos(m, extra) { var s = {}; C.forEach(function (c) { s[c[0]] = Object.assign({ t: m[c[0]] }, extra || {}); }); return s; }
    S['god-activity'] = {
      vb: [W, 248],
      svg: G('big', R(null, 0, 0, W, 160, 'ca-cr', 14) + T('bigt', 16, 30, '', 'ca-lbl'), 'ca-c') +
        box('bv', 0, 46, 140, 190, 'View', 'bvs') + box('bm', 160, 46, 140, 190, 'ViewModel', 'bms') + box('br', 320, 46, 140, 190, 'Repository', 'brs') +
        C.map(function (c) { return chip(c[0], 124, c[1]); }).join('') + T('st', 0, 242, '', 'ca-sub'),
      init: Object.assign(pos(grid), { big: { o: 1, k: 'warn' }, bigt: { x: 'MainActivity.kt: 1,500 lines' }, bv: { o: 0 }, bm: { o: 0 }, br: { o: 0 }, st: { x: '' }, bvs: { x: '' }, bms: { x: '' }, brs: { x: '' } }),
      steps: [
        { c: 'One Activity does everything: it calls the API, maps JSON, queries the database, holds the screen state and updates views.', s: {} },
        { c: 'The user rotates the phone. The Activity is destroyed, and its state and the request in flight go with it. None of this logic can be unit tested either.', s: Object.assign(pos(grid, { o: 0.35 }), { big: { k: 'bad' }, bigt: { x: 'MainActivity.kt: destroyed' } }) },
        { c: 'Split by responsibility: the View only renders, the ViewModel holds state and rules, the Repository owns the data.', s: Object.assign(pos(split, { o: 1 }), { big: { o: 0 }, bv: { o: 1 }, bm: { o: 1, d: 150 }, br: { o: 1, d: 300 } }) },
        { c: 'Rotate again: only the View is recreated. The ViewModel and the repository keep running, and the ViewModel can be tested with a fake repository.', s: { bv: { k: 'warn' }, bvs: { x: 'recreated' }, bm: { k: 'run' }, bms: { x: 'kept' }, br: { k: 'run' }, brs: { x: 'kept' } } }
      ]
    };
  })();

  /* 2. Layers: requests down, data up */
  S['layers'] = {
    vb: [W, 262],
    svg: R(null, 0, 0, W, 76, 'ca-lane', 14) + T(null, 16, 32, 'UI', 'ca-lbl') + T(null, 16, 50, 'layer', 'ca-sub') +
      R(null, 0, 92, W, 76, 'ca-lane', 14) + T(null, 16, 124, 'Domain', 'ca-lbl') + T(null, 16, 142, 'optional', 'ca-sub') +
      R(null, 0, 184, W, 76, 'ca-lane', 14) + T(null, 16, 216, 'Data', 'ca-lbl') + T(null, 16, 234, 'layer', 'ca-sub') +
      G('sc', R(null, 100, 21, 120, 34, 'ca-cr', 17) + T(null, 160, 43, 'Screen', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('vm', R(null, 240, 21, 130, 34, 'ca-cr', 17) + T(null, 305, 43, 'ViewModel', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('uc', R(null, 200, 113, 150, 34, 'ca-cr', 17) + T(null, 275, 135, 'GetFeedUseCase', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('rp', R(null, 100, 205, 140, 34, 'ca-cr', 17) + T(null, 170, 227, 'FeedRepository', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('db', R(null, 260, 205, 86, 34, 'ca-cr', 17) + T(null, 303, 227, 'Room', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('api', R(null, 360, 205, 90, 34, 'ca-cr', 17) + T(null, 405, 227, 'Retrofit', 'ca-ct2 ca-small', 'middle'), 'ca-c') +
      G('tk', R(null, 0, 0, 140, 26, 'ca-tok', 13) + T('tkt', 70, 18, '', 'ca-tw ca-small', 'middle')),
    init: { tk: { o: 0, t: [104, 60] }, tkt: { x: 'refresh()' }, sc: { k: '' }, vm: { k: '' }, uc: { k: '' }, rp: { k: '' }, db: { k: '' }, api: { k: '' } },
    steps: [
      { c: 'Each layer depends only on the one below it. The UI never talks to Room or Retrofit directly.', s: {} },
      { c: 'The user pulls to refresh. The call goes down: Screen to ViewModel, ViewModel to the use case, the use case to the repository.', s: { tk: { o: 1, t: [155, 178] }, sc: { k: 'run' }, vm: { k: 'run' }, uc: { k: 'run' } } },
      { c: 'The repository fetches from Retrofit and writes the result into Room. Which data source is used is its decision alone.', s: { tk: { t: [316, 178] }, tkt: { x: 'save posts' }, rp: { k: 'run' }, api: { k: 'warn' }, db: { k: 'warn' } } },
      { c: 'Data comes back up as a Flow of app models: the ViewModel turns it into UI state and the Screen renders it.', s: { tk: { t: [236, 60] }, tkt: { x: 'Flow<List<Post>>' }, api: { k: '' }, db: { k: 'run' }, vm: { k: 'run' }, sc: { k: 'run' } } }
    ]
  };

  /* 3. ViewModel scopes */
  S['vm-scope'] = {
    vb: [W, 246],
    svg: G('act', R(null, 0, 0, W, 244, 'ca-cr', 16) + T('actt', 16, 26, '', 'ca-lbl'), 'ca-c') +
      G('fa', R(null, 16, 40, 205, 116, 'ca-cr', 12) + T('fat', 30, 64, 'CartFragment', 'ca-ct2 ca-left'), 'ca-c') +
      G('fb', R(null, 239, 40, 205, 116, 'ca-cr', 12) + T('fbt', 253, 64, 'SummaryFragment', 'ca-ct2 ca-left'), 'ca-c') +
      G('va', R(null, 28, 100, 181, 40, 'ca-cr', 10) + T('vat', 118, 125, 'CartViewModel', 'ca-ct2 ca-m', 'middle'), 'ca-c') +
      G('vb', R(null, 251, 100, 181, 40, 'ca-cr', 10) + T('vbt', 341, 125, 'SummaryViewModel', 'ca-ct2 ca-m', 'middle'), 'ca-c') +
      G('vs', R(null, 80, 176, 300, 44, 'ca-cr', 10) + T('vst', 230, 197, 'CheckoutViewModel', 'ca-ct2 ca-m', 'middle') + T(null, 230, 213, 'by activityViewModels(): shared', 'ca-ns', 'middle'), 'ca-c'),
    init: { actt: { x: 'Activity' }, act: { k: '' }, fa: { k: '' }, fb: { k: '' }, va: { k: 'run' }, vb: { k: 'run' }, vs: { k: 'run' }, vat: { x: 'CartViewModel' } },
    steps: [
      { c: 'Each Fragment\'s by viewModels() is scoped to that Fragment. A ViewModel from by activityViewModels() is scoped to the Activity and shared by both.', s: {} },
      { c: 'The phone rotates. The Activity and both Fragments are recreated, but all three ViewModels are kept and handed to the new instances.', s: { act: { k: 'warn' }, fa: { k: 'warn' }, fb: { k: 'warn' }, actt: { x: 'Activity (recreated)' } } },
      { c: 'CartFragment is removed for good. Its ViewModel is cleared (onCleared runs, viewModelScope is cancelled); the shared one stays.', s: { act: { k: '' }, fb: { k: '' }, actt: { x: 'Activity' }, fa: { k: 'off', o: 0.4 }, va: { k: 'off' }, vat: { x: 'cleared' } } },
      { c: 'The Activity finishes. Every ViewModel it owns is cleared.', s: { act: { k: 'off' }, actt: { x: 'Activity (finished)' }, fb: { k: 'off', o: 0.4 }, vb: { k: 'off' }, vs: { k: 'off', d: 300 } } }
    ]
  };

  /* 4. One UiState, updated in one place */
  S['ui-state'] = {
    vb: [W, 230],
    svg: box('vw', 0, 50, 120, 120, 'View', 'vws') + box('vmd', 148, 50, 124, 120, 'ViewModel', 'vmds') +
      G('stb', R(null, 300, 20, 160, 180, 'ca-cr', 12) + T(null, 380, 44, 'UiState', 'ca-ct2', 'middle') +
        T('s1', 314, 76, '', 'ca-mono') + T('s2', 314, 104, '', 'ca-mono') + T('s3', 314, 132, '', 'ca-mono') + T('s4', 314, 160, '', 'ca-mono'), 'ca-c') +
      '<path d="M120 92 H144" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M272 110 H296" class="ca-edge" marker-end="url(#ca-ah)"/>' +
      '<path d="M380 200 C 380 226, 60 226, 60 174" class="ca-arrow" marker-end="url(#ca-ah)"/>' +
      G('ev', R(null, 0, 0, 150, 26, 'ca-tok', 13) + T(null, 75, 18, 'onQueryChange("kot")', 'ca-tw ca-small', 'middle')),
    init: { s1: { x: 'query = ""' }, s2: { x: 'loading = false' }, s3: { x: 'results = 0' }, s4: { x: 'error = null' }, vws: { x: 'shows: empty' }, vmds: { x: '' }, ev: { o: 0, t: [0, 20] }, stb: { k: '' } },
    steps: [
      { c: 'The whole screen is one immutable UiState. The View renders whatever it holds.', s: {} },
      { c: 'The user types. The View does not change anything itself; it calls a function on the ViewModel.', s: { ev: { o: 1, t: [122, 20] } } },
      { c: 'The ViewModel replaces the state with a copy: query = "kot", loading = true. The View renders a spinner.', s: { ev: { o: 0 }, vmds: { x: '_ui.update { }' }, s1: { x: 'query = "kot"' }, s2: { x: 'loading = true' }, stb: { k: 'warn' }, vws: { x: 'shows: spinner' } } },
      { c: 'Results arrive and it copies again: loading = false, results = 12. The View cannot show a combination that is not in the state.', s: { s2: { x: 'loading = false' }, s3: { x: 'results = 12' }, stb: { k: 'run' }, vws: { x: 'shows: 12 results' }, vmds: { x: '' } } }
    ]
  };

  /* 5. One-off events */
  (function () {
    function row(p, y, code, sub) {
      return R(null, 0, y, W, 76, 'ca-lane', 14) + T(null, 16, y + 30, esc(code), 'ca-mono ca-strong') + T(null, 16, y + 52, sub, 'ca-sub') +
        G(p, R(null, 300, y + 22, 146, 32, 'ca-cr', 16) + T(p + 't', 373, y + 43, '', 'ca-ct2 ca-small', 'middle'), 'ca-c');
    }
    S['one-off'] = {
      vb: [W, 248],
      svg: row('a', 0, 'StateFlow / LiveData', 'keeps the last value') + row('b', 86, 'SharedFlow()', 'replay = 0') + row('c', 172, 'Channel(BUFFERED)', 'receiveAsFlow()'),
      init: { at: { x: '' }, bt: { x: '' }, ct: { x: '' }, a: { k: '' }, b: { k: '' }, c: { k: '' } },
      steps: [
        { c: 'After saving, the ViewModel sends "open the receipt". In all three, the screen that is collecting navigates once.', s: { at: { x: 'navigated' }, bt: { x: 'navigated' }, ct: { x: 'navigated' }, a: { k: 'run' }, b: { k: 'run' }, c: { k: 'run' } } },
        { c: 'The user comes back and rotates. The state-based version replays its last value to the new collector and navigates again.', s: { at: { x: 'navigates again' }, a: { k: 'bad' }, bt: { x: 'nothing (right)' }, ct: { x: 'nothing (right)' }, b: { k: '' }, c: { k: '' } } },
        { c: 'Later an event is sent while the app is in the background and nothing is collecting.', s: { at: { x: 'kept' }, a: { k: 'warn' }, bt: { x: 'dropped' }, b: { k: 'bad' }, ct: { x: 'buffered' }, c: { k: 'warn' } } },
        { c: 'The user returns. The Channel delivers the buffered event exactly once; the SharedFlow event is gone. Keeping events in UI state and marking them handled avoids both problems.', s: { at: { x: 'delivered, may repeat' }, bt: { x: 'never arrives' }, ct: { x: 'delivered once' }, c: { k: 'run' } } }
      ]
    };
  })();

  /* 6. Single source of truth */
  S['ssot'] = {
    vb: [W, 240],
    svg: box('net', 0, 20, 130, 78, 'Network', 'nets') + box('db', 165, 80, 130, 78, 'Room: posts', 'dbs') + box('u1', 330, 20, 130, 78, 'Feed screen', 'u1s') + box('u2', 330, 140, 130, 78, 'Detail screen', 'u2s') +
      '<path data-a="w" d="M130 64 C 150 64, 150 118, 162 118" class="ca-arrow" marker-end="url(#ca-ah)"/>' +
      '<path d="M295 110 C 312 110, 312 60, 327 60" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M295 128 C 312 128, 312 178, 327 178" class="ca-edge" marker-end="url(#ca-ah)"/>' +
      T(null, 230, 186, 'everyone observes Room', 'ca-sub', 'middle') + T('wl', 70, 130, 'refresh writes', 'ca-sub', 'middle'),
    init: { nets: { x: '' }, dbs: { x: '20 posts (cached)' }, u1s: { x: 'shows 20 posts' }, u2s: { x: 'post #7' }, w: { o: 0 }, wl: { o: 0 }, net: { k: '' }, db: { k: 'run' }, u1: { k: '' }, u2: { k: '' } },
    steps: [
      { c: 'The feed observes a Flow from Room. It shows the cached posts at once, even before the network answers.', s: {} },
      { c: 'A refresh writes the fresh posts into Room, never straight to the screen. Every observer updates by itself.', s: { w: { o: 1 }, wl: { o: 1 }, net: { k: 'run' }, nets: { x: 'returns 25 posts' }, dbs: { x: '25 posts' }, u1s: { x: 'shows 25 posts' }, u1: { k: 'run' } } },
      { c: 'Offline: the refresh fails, but the screen still shows the 25 posts from Room, with a small "offline" message.', s: { w: { o: 0.2 }, net: { k: 'bad' }, nets: { x: 'no connection' }, u1s: { x: '25 posts, offline note' }, u1: { k: 'warn' } } },
      { c: 'The user edits post #7 on the detail screen. The edit is written to Room first, so the feed shows the new title instantly; a WorkManager job syncs it later.', s: { u2: { k: 'run' }, u2s: { x: 'edited post #7' }, dbs: { x: 'post #7 updated' }, u1: { k: 'run' }, u1s: { x: 'new title shown' } } }
    ]
  };

  /* 8. MVI: one reducer */
  S['mvi'] = {
    vb: [W, 200],
    svg: box('v', 0, 60, 120, 90, 'View', 'vs') + G('rd', R(null, 165, 60, 150, 90, 'ca-cr', 12) + T(null, 240, 98, 'reduce(', 'ca-ct2 ca-m', 'middle') + T(null, 240, 118, 'state, action)', 'ca-ct2 ca-m', 'middle'), 'ca-c') +
      box('st', 360, 60, 100, 90, 'State', 'sts') +
      '<path d="M315 105 H356" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M410 150 C 410 190, 60 190, 60 154" class="ca-arrow" marker-end="url(#ca-ah)"/>' +
      G('ac', R(null, 0, 0, 96, 28, 'ca-tok', 14) + T('act', 48, 19, '', 'ca-tw ca-small', 'middle')),
    init: { sts: { x: 'count = 0' }, vs: { x: 'shows 0' }, ac: { o: 0, t: [12, 20] }, act: { x: 'Inc' }, rd: { k: '' } },
    steps: [
      { c: 'In MVI the View sends actions, and only the reducer creates a new state from the old state and an action.', s: {} },
      { c: 'The user taps +: the View dispatches Inc.', s: { ac: { o: 1, t: [192, 20] } } },
      { c: 'reduce(count = 0, Inc) returns count = 1. The new state flows back and the View renders it.', s: { ac: { o: 0 }, rd: { k: 'run' }, sts: { x: 'count = 1' }, vs: { x: 'shows 1' } } },
      { c: 'Reset works the same way. Every change can be traced to one action, and the reducer is a pure function that is easy to test.', s: { ac: { o: 1, t: [192, 20] }, act: { x: 'Reset' }, rd: { k: '' } } },
      { c: 'reduce(count = 1, Reset) returns the initial state.', s: { ac: { o: 0 }, rd: { k: 'run' }, sts: { x: 'count = 0' }, vs: { x: 'shows 0' } } }
    ]
  };
})();
