/* Jetpack Compose course: animations (24 Dec 2026). Registers scenes with DroidlyAnim (course-anim.js). */
(function () {
  'use strict';
  var A = window.DroidlyAnim; if (!A) return;
  var h = A.h, R = h.R, T = h.T, L = h.L, G = h.G, node = h.node, esc = h.esc, W = h.W, S = A.scenes;
  function box(id, x, y, w, hh, text, sid, cls) { return G(id, R(null, x, y, w, hh, 'ca-cr', 12) + T(id + 't', x + w / 2, y + hh / 2 + (sid ? -3 : 5), esc(text), 'ca-ct2' + (cls ? ' ' + cls : ''), 'middle') + (sid ? T(sid, x + w / 2, y + hh / 2 + 16, '', 'ca-ns', 'middle') : ''), 'ca-c'); }
  function pillAt(id, w, text, cls) { return G(id, R(null, 0, 0, w, 32, 'ca-cr', 16) + T(id + 't', w / 2, 21, esc(text), 'ca-ct2 ca-small', 'middle'), 'ca-c' + (cls ? ' ' + cls : '')); }

  /* 1. UI is a function of state */
  S['declarative'] = {
    vb: [W, 236],
    svg: box('stt', 0, 90, 120, 56, 'count = 0', 'sts', 'ca-m') + box('fn', 160, 90, 130, 56, 'Counter(count)', 'fns', 'ca-m') +
      '<path d="M120 118 H156" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M290 118 H326" class="ca-edge" marker-end="url(#ca-ah)"/>' +
      R(null, 330, 10, 130, 216, 'ca-phone', 22) + T('ui', 395, 92, '', 'ca-ct2', 'middle') +
      G('btn', R(null, 350, 136, 90, 36, 'ca-tok', 18) + T(null, 395, 159, 'Tap me', 'ca-tw', 'middle'), 'ca-c') +
      '<path data-a="ev" d="M370 176 C 330 220, 90 220, 60 150" class="ca-arrow" marker-end="url(#ca-ah)"/>' + T('evt', 210, 222, 'onClick: count++', 'ca-mono', 'middle'),
    init: { sttt: { x: 'count = 0' }, sts: { x: 'state' }, stt: { k: '' }, fn: { k: '' }, fns: { x: 'composable' }, ui: { x: 'Clicked 0 times', k: '' }, btn: { k: '' }, ev: { o: 0 }, evt: { o: 0 } },
    steps: [
      { c: 'You do not change views. Counter reads count and describes the UI for it: a Text and a Button.', s: { fn: { k: 'run' } } },
      { c: 'The user taps the button. The click handler only changes the state: count becomes 1.', s: { fn: { k: '' }, ev: { o: 1 }, evt: { o: 1 }, stt: { k: 'warn' }, sttt: { x: 'count = 1' } } },
      { c: 'Compose sees that Counter read count, so it calls Counter again with the new value. This is recomposition.', s: { ev: { o: 0 }, evt: { o: 0 }, stt: { k: '' }, fn: { k: 'run' }, fns: { x: 'recomposing' } } },
      { c: 'The Text now says 1. The Button\'s inputs did not change, so Compose leaves it alone. No findViewById, no setText.', s: { ui: { x: 'Clicked 1 time', k: 'flash' }, fn: { k: '' }, fns: { x: 'composable' } } }
    ]
  };

  /* 2. The three phases */
  (function () {
    function ph(id, x, title, sub) { return G(id, R(null, x, 30, 140, 72, 'ca-cr', 14) + T(null, x + 70, 60, title, 'ca-ct2', 'middle') + T(null, x + 70, 82, sub, 'ca-ns', 'middle'), 'ca-c'); }
    var on = { k: 'run' }, off = { k: 'off' };
    S['phases'] = {
      vb: [W, 200],
      svg: ph('p1', 0, 'Composition', 'what to show') + ph('p2', 160, 'Layout', 'where it goes') + ph('p3', 320, 'Drawing', 'how it looks') +
        '<path d="M140 66 H156" class="ca-edge" marker-end="url(#ca-ah)"/><path d="M300 66 H316" class="ca-edge" marker-end="url(#ca-ah)"/>' +
        T(null, 0, 146, 'State read in:', 'ca-sub') + G('rd', R(null, 0, 158, W, 38, 'ca-codebg', 10) + T('rdt', 14, 183, '', 'ca-code')),
      init: { p1: { k: '' }, p2: { k: '' }, p3: { k: '' }, rd: { o: 0 }, rdt: { x: '' } },
      steps: [
        { c: 'To show a frame Compose runs three phases: composition decides what to show, layout measures and places it, drawing paints it.', s: { p1: { k: 'run' }, p2: { k: 'run', d: 300 }, p3: { k: 'run', d: 600 } } },
        { c: 'A state read in a composable\'s body: when it changes, all three phases run again for that part of the UI.', s: { p1: on, p2: on, p3: on, rd: { o: 1 }, rdt: { x: 'Text(name.value)' } } },
        { c: 'A state read inside a layout lambda, like Modifier.offset { }: composition is skipped; only layout and drawing run.', s: { p1: off, p2: on, p3: on, rdt: { x: 'Modifier.offset { IntOffset(x.value, 0) }' } } },
        { c: 'A state read inside a draw lambda, like Modifier.drawBehind { }: only drawing runs. The cheapest place for values that change every frame, such as animations.', s: { p1: off, p2: off, p3: on, rdt: { x: 'Modifier.drawBehind { drawRect(color.value) }' } } }
      ]
    };
  })();

  /* 3. remember and rememberSaveable */
  (function () {
    function row(i, code, sub) {
      var y = i * 78;
      return R(null, 0, y, W, 68, 'ca-lane', 14) + T(null, 16, y + 29, esc(code), 'ca-mono ca-strong') + T(null, 16, y + 51, sub, 'ca-sub') +
        G('v' + i, '<circle cx="420" cy="' + (y + 34) + '" r="22" class="ca-bub"/>' + T('v' + i + 't', 420, y + 40, '0', 'ca-vt2', 'middle'), 'ca-b');
    }
    S['remember'] = {
      vb: [W, 224],
      svg: row(0, 'var count = 0', 'a plain variable') + row(1, 'remember { mutableStateOf(0) }', 'kept across recompositions') + row(2, 'rememberSaveable { mutableStateOf(0) }', 'also saved to the Bundle'),
      init: { v0t: { x: '0' }, v1t: { x: '0' }, v2t: { x: '0' }, v0: { k: '' }, v1: { k: '' }, v2: { k: '' } },
      steps: [
        { c: 'Three counters, each starting at 0. They differ only in how count is stored.', s: {} },
        { c: 'The user taps each one 3 times. The plain variable is not state: changing it does not recompose, and the screen still shows 0.', s: { v0: { k: 'bad' }, v1t: { x: '3' }, v2t: { x: '3' }, v1: { k: 'run' }, v2: { k: 'run' } } },
        { c: 'Something else recomposes the screen. remember hands back the same state object, so 3 stays. A plain var would start again at 0 here anyway.', s: { v0: { k: '' } } },
        { c: 'The user rotates the phone. The Activity is recreated and remember starts again from 0. rememberSaveable restored 3 from the saved Bundle, and it would survive process death too.', s: { v1t: { x: '0' }, v1: { k: 'bad' }, v2: { k: 'run' } } }
      ]
    };
  })();

  /* 4. State down, events up */
  S['udf'] = {
    vb: [W, 272],
    svg: box('vm', 130, 0, 200, 56, 'ViewModel', 'vms') + box('sc', 130, 104, 200, 56, 'SearchScreen', 'scs') +
      box('sb', 0, 210, 210, 60, 'SearchBar', 'sbs') + box('rl', 250, 210, 210, 60, 'ResultList', 'rls') +
      L(null, 230, 56, 230, 104, 'ca-edge') + L(null, 230, 160, 105, 210, 'ca-edge') + L(null, 230, 160, 355, 210, 'ca-edge') +
      pillAt('st', 120, 'state', 'is-run') + pillAt('ev', 196, 'onQueryChange("kotl")', 'is-warn'),
    init: { vms: { x: 'query = "kot"' }, scs: { x: '' }, sbs: { x: 'shows "kot"' }, rls: { x: '8 results' }, st: { o: 0, t: [170, 60] }, ev: { o: 0, t: [8, 220] } },
    steps: [
      { c: 'The ViewModel owns the state. It flows down as plain values: SearchScreen passes the query to SearchBar and the results to ResultList.', s: { st: { o: 1, t: [170, 166] } } },
      { c: 'The user types "l". SearchBar does not change its own text; it reports the event up through the onQueryChange lambda it was given.', s: { st: { o: 0, t: [170, 166] }, ev: { o: 1, t: [132, 62] } } },
      { c: 'The ViewModel updates the state, and the new values flow down again: SearchBar shows "kotl" and the list updates.', s: { ev: { o: 0, t: [132, 62] }, vms: { x: 'query = "kotl"' }, st: { o: 1, t: [170, 166], d: 200 }, sbs: { x: 'shows "kotl"' }, rls: { x: '3 results' } } },
      { c: 'One source of truth, state down and events up. SearchBar and ResultList are stateless, so they are easy to preview, test and reuse.', s: { st: { o: 0 }, sb: { k: 'run' }, rl: { k: 'run' } } }
    ]
  };

  /* 5. Stability and skipping */
  S['skipping'] = {
    vb: [W, 244],
    svg: T('mode', 0, 18, '', 'ca-mono ca-strong') +
      L(null, 230, 90, 70, 150, 'ca-edge') + L(null, 230, 90, 230, 150, 'ca-edge') + L(null, 230, 90, 390, 150, 'ca-edge') +
      node('pa', 130, 34, 200, 'ProductScreen', '') + node('c1', 0, 150, 140, 'Header(title)', '') + node('c2', 160, 150, 140, 'Price(amount)', '') + node('c3', 320, 150, 140, 'Tags(tags)', '') +
      T('note', 0, 236, '', 'ca-sub'),
    init: { mode: { x: 'Strong skipping off' }, pa: { k: '' }, pas: { x: '' }, c1: { k: '' }, c2: { k: '' }, c3: { k: '' }, c1s: { x: 'title: String' }, c2s: { x: 'amount: Int' }, c3s: { x: 'tags: List<String>' }, note: { x: '' } },
    steps: [
      { c: 'ProductScreen recomposes because some of its own state changed. Do its children run again too?', s: { pa: { k: 'run' }, pas: { x: 'recomposing' } } },
      { c: 'Header and Price take stable types, String and Int, and the values did not change, so Compose skips them.', s: { c1: { k: 'off' }, c1s: { x: 'skipped' }, c2: { k: 'off' }, c2s: { x: 'skipped' } } },
      { c: 'Tags takes a List, an interface Compose cannot prove is immutable. Without strong skipping that makes it unstable, so Tags always recomposes.', s: { c3: { k: 'bad' }, c3s: { x: 'recomposed' } } },
      { c: 'With strong skipping, the default since Kotlin 2.0.20, unstable parameters are compared by instance. The same List object is passed, so Tags is skipped too.', s: { mode: { x: 'Strong skipping on (Kotlin 2.0.20+)' }, c3: { k: 'off' }, c3s: { x: 'skipped' } } },
      { c: 'But if ProductScreen builds tags.filter { } in its body, every recomposition creates a new List, and Tags recomposes. Remember the result, or pass an immutable type.', s: { c3: { k: 'bad' }, c3s: { x: 'recomposed again' }, note: { x: 'Tags(tags.filter { it.isNotBlank() })   // a new List every time' } } }
    ]
  };

  /* 6. LaunchedEffect and keys */
  (function () {
    var marks = [[144, 'enters'], [228, 'recomposes'], [316, 'userId = 2'], [412, 'leaves']];
    var svg = marks.map(function (m) { return L(null, m[0], 26, m[0], 196, 'ca-grid') + T(null, m[0], 16, m[1], 'ca-sub', 'middle'); }).join('');
    svg += T(null, 0, 64, 'UserScreen', 'ca-lbl') + T(null, 0, 136, 'LaunchedEffect', 'ca-lbl') + T(null, 0, 154, '(userId)', 'ca-mono') +
      R('u1', 144, 46, 172, 30, 'ca-bar ca-gf', 8) + T('u1t', 154, 66, 'userId = 1', 'ca-ct2 ca-left') + R('u2', 316, 46, 96, 30, 'ca-bar ca-gf', 8) + T('u2t', 324, 66, 'userId = 2', 'ca-ct2 ca-left') +
      R('e1', 144, 120, 172, 30, 'ca-bar ca-sf', 8) + T('e1t', 154, 140, 'load(1)', 'ca-tw') + R('x1', 312, 114, 8, 42, 'ca-bad', 3) +
      R('e2', 316, 120, 96, 30, 'ca-bar ca-sf', 8) + T('e2t', 324, 140, 'load(2)', 'ca-tw') + R('x2', 408, 114, 8, 42, 'ca-bad', 3) +
      T('dis', 412, 222, 'onDispose { } runs', 'ca-mono', 'end');
    S['effects'] = {
      vb: [W, 230],
      svg: svg,
      init: { u1: { w: 0.001 }, u1t: { o: 0 }, u2: { w: 0.001 }, u2t: { o: 0 }, e1: { w: 0.001 }, e1t: { o: 0 }, x1: { o: 0 }, e2: { w: 0.001 }, e2t: { o: 0 }, x2: { o: 0 }, dis: { o: 0 } },
      steps: [
        { c: 'UserScreen enters the composition. LaunchedEffect(userId) starts a coroutine that loads user 1.', s: { u1: { w: 0.5 }, u1t: { o: 1 }, e1: { w: 0.5 }, e1t: { o: 1 } } },
        { c: 'Something else on the screen changes and it recomposes. The key is still 1, so the effect keeps running. It is not restarted.', s: { u1: { w: 1 }, e1: { w: 1 } } },
        { c: 'userId changes to 2. The key changed, so the running coroutine is cancelled and a new one starts for user 2.', s: { x1: { o: 1 }, u2: { w: 1 }, u2t: { o: 1 }, e2: { w: 1, d: 250 }, e2t: { o: 1, d: 450 } } },
        { c: 'The user leaves the screen and it leaves the composition: the effect\'s coroutine is cancelled. A DisposableEffect would run its onDispose here.', s: { x2: { o: 1 }, dis: { o: 1, d: 300 } } }
      ]
    };
  })();

  /* 7. derivedStateOf */
  (function () {
    function row(i, code) {
      var y = 70 + i * 82;
      return R(null, 0, y, W, 72, 'ca-lane', 14) + T(null, 16, y + 28, esc(code), 'ca-mono ca-strong') +
        T('r' + i, 16, y + 54, '', 'ca-sub') + G('b' + i, R(null, 316, y + 36, 128, 26, 'ca-cr', 13) + T('b' + i + 't', 380, y + 54, '', 'ca-ct2 ca-small', 'middle'), 'ca-c');
    }
    S['derived'] = {
      vb: [W, 236],
      svg: T(null, 0, 22, 'Scroll position', 'ca-sub') + T('ix', 0, 50, '', 'ca-big') +
        row(0, 'val show = state.firstVisibleItemIndex > 0') + row(1, 'derivedStateOf { state.firstVisibleItemIndex > 0 }'),
      init: { ix: { x: 'firstVisibleItemIndex = 0' }, r0: { x: 'recompositions: 0' }, r1: { x: 'recompositions: 0' }, b0t: { x: 'button hidden' }, b1t: { x: 'button hidden' }, b0: { k: '' }, b1: { k: '' } },
      steps: [
        { c: 'A "scroll to top" button should show once the list has scrolled. Two ways to compute it.', s: {} },
        { c: 'The first item scrolls away: index 1. Both versions recompose once and show the button.', s: { ix: { x: 'firstVisibleItemIndex = 1' }, r0: { x: 'recompositions: 1' }, r1: { x: 'recompositions: 1' }, b0t: { x: 'button shown' }, b1t: { x: 'button shown' }, b0: { k: 'run' }, b1: { k: 'run' } } },
        { c: 'The user keeps scrolling to index 12. Reading the index directly recomposes on every change, though the answer stays true. derivedStateOf only notifies when its result changes.', s: { ix: { x: 'firstVisibleItemIndex = 12' }, r0: { x: 'recompositions: 12' }, b0: { k: 'bad' } } },
        { c: 'Back to the top: the result flips to false and both hide the button. 13 recompositions against 2.', s: { ix: { x: 'firstVisibleItemIndex = 0' }, r0: { x: 'recompositions: 13' }, r1: { x: 'recompositions: 2' }, b0t: { x: 'button hidden' }, b1t: { x: 'button hidden' }, b0: { k: '' }, b1: { k: '' } } }
      ]
    };
  })();

  /* 8. LazyColumn composes what is visible */
  (function () {
    var items = '', i, init = {};
    for (i = 0; i < 9; i++) { items += G('i' + i, R(null, 26, 64 + i * 44, 168, 38, 'ca-cr', 10) + T(null, 40, 88 + i * 44, 'Product ' + (i + 1), 'ca-ct2 ca-left'), 'ca-c'); }
    function vis(from, scroll) { var s = { list: { t: [0, -scroll] } }; for (var j = 0; j < 9; j++) s['i' + j] = { k: j >= from && j < from + 4 ? 'run' : j < from ? 'gone' : 'ghost' }; return s; }
    S['lazy'] = {
      vb: [W, 300],
      svg: '<defs><clipPath id="ca-lz"><rect x="0" y="0" width="230" height="300"/></clipPath></defs>' +
        '<g clip-path="url(#ca-lz)">' + G('list', items) + '</g>' +
        R(null, 14, 58, 192, 182, 'ca-viewport', 18) + T(null, 250, 36, 'The screen shows 4 rows', 'ca-lbl') +
        T(null, 250, 84, 'Composed now', 'ca-sub') + T('cn', 250, 110, '4 rows', 'ca-big') +
        T(null, 250, 160, 'List size', 'ca-sub') + T(null, 250, 190, '10,000', 'ca-big') +
        T('kn', 250, 240, '', 'ca-sub'),
      init: Object.assign(vis(0, 0), { kn: { x: '' } }),
      steps: [
        { c: 'A LazyColumn of 10,000 products only composes the rows that fit on screen (plus a few it prefetches). The rest do not exist yet.', s: vis(0, 0) },
        { c: 'The user scrolls. Rows that leave the screen are disposed and their slots reused; rows coming in are composed.', s: vis(2, 88) },
        { c: 'Scrolling further works the same way, so memory and work stay flat however long the list is.', s: Object.assign(vis(4, 176), { kn: { x: 'items(products, key = { it.id })' } }) },
        { c: 'Give each item a stable key. Then if the list is re-sorted or an item is inserted, its remembered state and animations move with the item instead of staying at a position.', s: Object.assign(vis(4, 176), { kn: { x: 'items(products, key = { it.id })' } }) }
      ]
    };
  })();

  /* 9. Modifier order */
  (function () {
    function side(p, x, l1, l2) {
      return T(p + 'a', x, 20, esc(l1), 'ca-mono') + T(p + 'b', x, 40, esc(l2), 'ca-mono') +
        R(null, x, 60, 210, 140, 'ca-outline', 6) +
        R(p + 'pad', x, 60, 210, 140, 'ca-padarea', 6) + R(p + 'bg', x + (p === 'l' ? 20 : 0), 60 + (p === 'l' ? 20 : 0), p === 'l' ? 170 : 210, p === 'l' ? 100 : 140, 'ca-green', 6) +
        T(p + 'tx', x + 105, 136, 'Text', 'ca-ct2', 'middle') + (p === 'l' ? R(p + 'tap', x + 20, 80, 170, 100, 'ca-tap', 6) : R(p + 'tap', x, 60, 210, 140, 'ca-tap', 6)) + T(p + 'tl', x + 105, 222, '', 'ca-sub', 'middle');
    }
    S['modifiers'] = {
      vb: [W, 232],
      svg: side('l', 0, 'Modifier.padding(20.dp)', '    .background(Green)') + side('r', 250, 'Modifier.background(Green)', '    .padding(20.dp)'),
      init: { lpad: { o: 0 }, rpad: { o: 0 }, lbg: { o: 0 }, rbg: { o: 0 }, ltap: { o: 0 }, rtap: { o: 0 }, ltl: { x: '' }, rtl: { x: '' } },
      steps: [
        { c: 'Two Texts with the same two modifiers in a different order. Modifiers apply from the outside in: each one wraps everything after it.', s: {} },
        { c: 'Left: padding first, so the green background is drawn inside the padding. Right: background first, so it fills the whole area and the padding is inside the green.', s: { lpad: { o: 1 }, lbg: { o: 1, d: 400 }, rbg: { o: 1 }, rpad: { o: 1, d: 400 }, ltl: { x: 'background inside the padding' }, rtl: { x: 'padding inside the background' } } },
        { c: 'The same goes for clickable. Put clickable before padding and the padding is tappable too; put it after and only the inner area is.', s: { la: { x: 'Modifier.padding(20.dp)' }, lb: { x: '    .clickable { }' }, ra: { x: 'Modifier.clickable { }' }, rb: { x: '    .padding(20.dp)' }, lbg: { o: 0 }, rbg: { o: 0 }, lpad: { o: 1 }, rpad: { o: 1 }, ltap: { o: 1 }, rtap: { o: 1 }, ltl: { x: 'tap area: inner only' }, rtl: { x: 'tap area: whole box' } } }
      ]
    };
  })();
})();
