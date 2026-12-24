/* RecyclerView course: animations (24 Dec 2026). Registers scenes with DroidlyAnim (course-anim.js). */
(function () {
  'use strict';
  var A = window.DroidlyAnim; if (!A) return;
  var h = A.h, R = h.R, T = h.T, L = h.L, G = h.G, esc = h.esc, W = h.W, S = A.scenes;
  // a row drawn at (0,0), placed with t
  function row(id, w, label, sub) {
    return G(id, R(null, 0, 0, w, 42, 'ca-cr', 10) + T(id + 'a', 12, 18, esc(label), 'ca-ns ca-left') + T(id + 't', 12, 34, esc(sub || ''), 'ca-ct2 ca-small ca-left'), 'ca-c');
  }
  var VIEW = '<rect x="10" y="36" width="216" height="208" rx="18" class="ca-viewport"/>';

  /* 1. Recycling */
  (function () {
    var slot = function (i) { return [18, 44 + i * 50]; }, POOL = [258, 124], OUT = [18, -14];
    S['recycle'] = {
      vb: [W, 252],
      svg: T(null, 10, 22, 'Screen', 'ca-lbl') + VIEW +
        R(null, 256, 92, 204, 96, 'ca-lane', 14) + T(null, 270, 112, 'RecycledViewPool', 'ca-lbl') +
        row('v1', 200, 'ViewHolder 1', '') + row('v2', 200, 'ViewHolder 2', '') + row('v3', 200, 'ViewHolder 3', '') + row('v4', 200, 'ViewHolder 4', '') + row('v5', 200, 'ViewHolder 5', '') +
        T(null, 256, 214, 'onCreateViewHolder', 'ca-sub') + T('nc', 456, 214, '', 'ca-ct2', 'end') + T(null, 256, 238, 'onBindViewHolder', 'ca-sub') + T('nb', 456, 238, '', 'ca-ct2', 'end'),
      init: { v1: { t: slot(0), k: 'run' }, v2: { t: slot(1), k: 'run' }, v3: { t: slot(2), k: 'run' }, v4: { t: slot(3), k: 'run' }, v5: { t: [18, 248], o: 0, k: 'run' },
        v1t: { x: 'Item 1' }, v2t: { x: 'Item 2' }, v3t: { x: 'Item 3' }, v4t: { x: 'Item 4' }, v5t: { x: 'Item 5' }, nc: { x: '4' }, nb: { x: '4' } },
      steps: [
        { c: 'Four rows fit on screen, so four ViewHolders are created and bound: one inflation each.', s: {} },
        { c: 'The user scrolls. Item 1 leaves the screen and its ViewHolder goes to the pool, without its data. A fifth ViewHolder is created for item 5.', s: { v1: { t: POOL, k: '' }, v1t: { x: '(no data)' }, v2: { t: slot(0) }, v3: { t: slot(1) }, v4: { t: slot(2) }, v5: { t: slot(3), o: 1 }, nc: { x: '5' }, nb: { x: '5' } } },
        { c: 'Item 6 needs a row. Nothing new is inflated: ViewHolder 1 comes out of the pool and is bound to item 6. Item 2\'s ViewHolder goes into the pool.', s: { v1: { t: slot(3), k: 'run' }, v1t: { x: 'Item 6' }, v2: { t: POOL, k: '' }, v2t: { x: '(no data)' }, v3: { t: slot(0) }, v4: { t: slot(1) }, v5: { t: slot(2) }, nb: { x: '6' } } },
        { c: 'Keep scrolling through 1,000 items and only bind keeps counting. That is why onBindViewHolder must be cheap.', s: { nc: { x: '5' }, nb: { x: '1,000' }, v1t: { x: 'Item 998' }, v3t: { x: 'Item 995' }, v4t: { x: 'Item 996' }, v5t: { x: 'Item 997' } } }
      ]
    };
  })();

  /* 3. DiffUtil vs notifyDataSetChanged */
  (function () {
    var s = function (i) { return [120, 40 + i * 54]; };
    function r(id, l) { return G(id, R(null, 0, 0, 220, 44, 'ca-cr', 10) + T(id + 't', 110, 28, l, 'ca-ct2', 'middle'), 'ca-c'); }
    S['diffutil'] = {
      vb: [W, 244],
      svg: T('mode', 0, 22, '', 'ca-mono ca-strong') + r('ra', 'Item A') + r('rb', 'Item B') + r('rc', 'Item C') + r('rd', 'Item D') + T('ops', 230, 226, '', 'ca-sub', 'middle'),
      init: { mode: { x: 'old list: [A, B, C]' }, ra: { t: s(0), k: '' }, rb: { t: s(1), k: '', o: 1 }, rc: { t: s(2), k: '' }, rd: { t: [120, 166], o: 0, k: '' }, rat: { x: 'Item A' }, rbt: { x: 'Item B' }, rct: { x: 'Item C' }, ops: { x: '' } },
      steps: [
        { c: 'The list shows A, B and C. The new list is A, C, D: B was removed and D added.', s: {} },
        { c: 'With notifyDataSetChanged, RecyclerView does not know what changed. Every visible row is rebound at once and nothing animates.', s: { mode: { x: 'notifyDataSetChanged()' }, ra: { k: 'warn' }, rb: { k: 'warn' }, rc: { k: 'warn' }, rbt: { x: 'Item C' }, rct: { x: 'Item D' }, ops: { x: 'rebind 3 rows, no animation' } } },
        { c: 'Start again from A, B, C, this time with ListAdapter and DiffUtil.', s: { mode: { x: 'submitList([A, C, D])' }, ra: { k: '' }, rb: { k: '' }, rc: { k: '' }, rbt: { x: 'Item B' }, rct: { x: 'Item C' }, ops: { x: '' } } },
        { c: 'DiffUtil works out the exact changes in the background: remove B, insert D. A and C are not even rebound; RecyclerView animates the two changes.', s: { rb: { t: [60, 94], o: 0, k: 'bad' }, rc: { t: s(1), k: 'run' }, rd: { t: s(2), o: 1, k: 'run', d: 400 }, ops: { x: 'notifyItemRemoved(1), notifyItemInserted(2)' } } }
      ]
    };
  })();

  /* 4. View types and their pools */
  (function () {
    var slot = function (i) { return [18, 44 + i * 50]; };
    S['viewtypes'] = {
      vb: [W, 252],
      svg: T(null, 10, 22, 'Screen', 'ca-lbl') + VIEW +
        R(null, 256, 36, 204, 92, 'ca-lane', 14) + T(null, 270, 58, 'Pool: Post', 'ca-lbl') +
        R(null, 256, 148, 204, 92, 'ca-lane', 14) + T(null, 270, 170, 'Pool: Ad', 'ca-lbl') +
        row('p1', 200, 'Post', 'Kotlin 2.1 is out') + row('a1', 200, 'Ad', 'Sponsored') + row('p2', 200, 'Post', 'Compose tips') + row('p3', 200, 'Post', 'Room 3') + row('a2', 200, 'Ad', 'Sponsored'),
      init: { p1: { t: slot(0), k: 'run' }, a1: { t: slot(1), k: 'warn' }, p2: { t: slot(2), k: 'run' }, p3: { t: slot(3), k: 'run' }, a2: { t: [18, 250], o: 0, k: 'warn' } },
      steps: [
        { c: 'A feed mixes posts and ads. Each kind of row is a view type with its own layout and ViewHolder.', s: {} },
        { c: 'The first post and the ad scroll off. Each ViewHolder goes to the pool for its own type.', s: { p1: { t: [270, 76], k: '' }, p1t: { x: '(no data)' }, a1: { t: [270, 188], k: '' }, a1t: { x: '(no data)' }, p2: { t: slot(0) }, p3: { t: slot(1) } } },
        { c: 'A new post row takes a ViewHolder from the Post pool, and a new ad row takes one from the Ad pool. A post view is never handed to an ad.', s: { p1: { t: slot(2), k: 'run' }, p1t: { x: 'Hilt in 5 minutes' }, a1: { t: slot(3), k: 'warn' }, a1t: { x: 'Sponsored' } } }
      ]
    };
  })();

  /* 5. Nested carousels and a shared pool */
  (function () {
    function card(id) { return G(id, R(null, 0, 0, 84, 52, 'ca-cr', 10) + T(id + 't', 42, 32, '', 'ca-ct2 ca-small', 'middle'), 'ca-c'); }
    var cards = '', i, init = {};
    for (i = 0; i < 4; i++) { cards += card('a' + i) + card('b' + i); init['a' + i] = { t: [100 + i * 90, 48], k: 'run' }; init['b' + i] = { t: [100 + i * 90, 150], o: 0, k: '' }; init['a' + i + 't'] = { x: 'new' }; init['b' + i + 't'] = { x: '' }; }
    function row2(k, txt, o) { var s = {}; for (var j = 0; j < 4; j++) { s['b' + j] = { o: o == null ? 1 : o, k: k, d: j * 120 }; s['b' + j + 't'] = { x: txt }; } return s; }
    S['nested-pool'] = {
      vb: [W, 250],
      svg: T('mode', 0, 20, '', 'ca-mono ca-strong') +
        R('ra', 0, 36, W, 76, 'ca-lane', 14) + T(null, 14, 70, 'Carousel 1', 'ca-lbl') + R('rb', 0, 138, W, 76, 'ca-lane', 14) + T(null, 14, 172, 'Carousel 2', 'ca-lbl') +
        cards + T(null, 0, 242, 'Card ViewHolders created:', 'ca-sub') + T('cc', 200, 242, '', 'ca-ct2'),
      init: Object.assign({ mode: { x: 'Each carousel has its own pool' }, cc: { x: '4' }, ra: { o: 1 } }, init),
      steps: [
        { c: 'A vertical list of horizontal carousels. Carousel 1 is on screen with 4 card ViewHolders.', s: {} },
        { c: 'Carousel 1 scrolls away and carousel 2 comes in. With a pool per carousel, its cards cannot use carousel 1\'s views, so 4 more are created during the scroll.', s: Object.assign(row2('warn', 'new'), { ra: { o: 0.4 }, cc: { x: '8, and growing' } }) },
        { c: 'Now with one RecycledViewPool shared by every inner list: the cards from carousel 1 are reused for carousel 2. Nothing new is inflated.', s: Object.assign(row2('run', 'reused'), { mode: { x: 'setRecycledViewPool(sharedPool)' }, cc: { x: '4' } }) },
        { c: 'Add initialPrefetchItemCount on the inner LayoutManager, and those cards are bound in idle time before carousel 2 is visible.', s: Object.assign(row2('run', 'prefetched'), { mode: { x: 'initialPrefetchItemCount = 4' } }) }
      ]
    };
  })();

  /* 6. The checkbox bug */
  (function () {
    var slot = function (i) { return [18, 44 + i * 50]; };
    function task(id, l) { return G(id, R(null, 0, 0, 200, 42, 'ca-cr', 10) + R(id + 'b', 12, 11, 20, 20, 'ca-box', 5) + T(id + 't', 44, 26, l, 'ca-ct2 ca-left'), 'ca-c'); }
    S['stale-state'] = {
      vb: [W, 252],
      svg: T(null, 10, 22, 'Screen', 'ca-lbl') + VIEW + task('t1', 'Task 1') + task('t2', 'Task 2') + task('t3', 'Task 3') + task('t4', 'Task 4') +
        R(null, 256, 36, 204, 208, 'ca-lane', 14) + T(null, 270, 60, 'Model', 'ca-lbl') + T('m1', 270, 90, 'Task 1: done = false', 'ca-mono') + T(null, 270, 116, 'Task 5: done = false', 'ca-mono') + T('note', 270, 230, '', 'ca-badt'),
      init: { t1: { t: slot(0), k: '' }, t2: { t: slot(1) }, t3: { t: slot(2) }, t4: { t: slot(3) }, t1b: { k: '' }, t1t: { x: 'Task 1' }, m1: { x: 'Task 1: done = false' }, note: { x: '' } },
      steps: [
        { c: 'The user ticks Task 1. The CheckBox view is now checked, but the code only changed the view.', s: { t1b: { k: 'on' } } },
        { c: 'They scroll. Task 1\'s ViewHolder is reused for Task 5. Bind sets the title but not the checkbox, so Task 5 looks done.', s: { t1: { t: slot(3), k: 'bad' }, t1t: { x: 'Task 5' }, t2: { t: slot(0) }, t3: { t: slot(1) }, t4: { t: slot(2) }, note: { x: 'Task 5 shows as done' } } },
        { c: 'The fix: keep done in the model, update it through the ViewModel, and set isChecked from the model in every bind. Task 5 is unchecked, and Task 1 stays done when it comes back.', s: { t1: { k: '' }, t1b: { k: '' }, m1: { x: 'Task 1: done = true' }, note: { x: '' } } }
      ]
    };
  })();

  /* 7. Paging */
  (function () {
    var x0 = 20, px = 4.2;   // 100 items across 420 px
    S['paging'] = {
      vb: [W, 214],
      svg: T(null, 0, 22, 'Loaded items', 'ca-lbl') + R(null, x0, 40, 420, 34, 'ca-gauge', 8) +
        R('p1', x0, 40, 20 * px, 34, 'ca-bar ca-sf', 8) + R('p2', x0 + 20 * px, 40, 20 * px, 34, 'ca-bar ca-sf', 0) + R('p3', x0 + 40 * px, 40, 20 * px, 34, 'ca-bar ca-badf', 0) +
        G('me', '<path d="M0 0 L8 -12 L-8 -12 Z" class="ca-ahp"/>' + T(null, 0, 20, 'user', 'ca-sub', 'middle')) +
        G('pf', R(null, 0, 36, 5 * px, 42, 'ca-padarea', 4)) +
        T('st', 0, 140, '', 'ca-ct2 ca-left') + T('st2', 0, 164, '', 'ca-sub') +
        G('rt', R(null, 300, 120, 120, 34, 'ca-tok', 17) + T(null, 360, 142, 'Retry', 'ca-tw', 'middle')),
      init: { p1: { w: 1 }, p2: { w: 0.001 }, p3: { w: 0.001, o: 0 }, me: { t: [x0 + 2 * px, 96] }, pf: { t: [x0 + 15 * px, 0], o: 0 }, st: { x: 'Page 1 loaded: items 1 to 20' }, st2: { x: 'prefetchDistance = 5' }, rt: { o: 0 } },
      steps: [
        { c: 'Paging loads the first page of 20 items. The user is at the top.', s: {} },
        { c: 'The user scrolls to item 15, within 5 items of the end of what is loaded (the yellow zone). Paging starts loading page 2 now.', s: { me: { t: [x0 + 15 * px, 96] }, pf: { o: 1 }, st: { x: 'Loading page 2…' } } },
        { c: 'Page 2 arrives before the user reaches item 20, so they never see a spinner.', s: { p2: { w: 1 }, me: { t: [x0 + 22 * px, 96] }, pf: { t: [x0 + 35 * px, 0] }, st: { x: 'Page 2 loaded: items 21 to 40' } } },
        { c: 'Page 3 fails because the network drops. A load-state footer shows the error with Retry, and adapter.retry() loads it again.', s: { me: { t: [x0 + 36 * px, 96] }, p3: { w: 1, o: 1 }, st: { x: 'Page 3 failed' }, st2: { x: 'LoadState.Error in the footer' }, rt: { o: 1 } } }
      ]
    };
  })();
})();
