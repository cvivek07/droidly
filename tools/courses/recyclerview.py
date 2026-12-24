"""Short course: RecyclerView for interviews (built by tools/build_courses.py). Block format: see coroutines.py."""

COURSE = {
    'id': 'recyclerview',
    'slug': 'recyclerview',
    'name': 'RecyclerView',
    'short': 'RecyclerView',
    'title': 'RecyclerView Course for Android Interviews',
    'desc': 'A free short course on RecyclerView for Android interviews: recycling, ViewHolders, DiffUtil and ListAdapter, view types, performance, paging and LazyColumn.',
    'h1': 'RecyclerView',
    'intro': 'Ten short lessons on how RecyclerView really recycles views and how to keep lists fast: ViewHolders, DiffUtil and ListAdapter, view types and ConcatAdapter, nested lists, the classic recycling bugs, paging, and how it compares to LazyColumn. Animations show views being reused, and every lesson ends with a quick check.',
    'level': 'SDE 1 to SDE 3',
    'cover': '/assets/img/home/course-recyclerview.webp',
    'scenes_js': 'course-anim-recyclerview.js',
    'final': {'topics': {'recyclerview': 6}, 'code': '6 code challenges on RecyclerView'},
    'practice': ('/android-performance-interview-questions', 'Practise performance questions'),
    'topic_name': 'RecyclerView',
    'more': [('/concept_recyclerview', 'The full RecyclerView lesson'), ('/android-performance-interview-questions', 'Android performance interview questions'), ('/android-fundamentals-interview-questions', 'Android fundamentals interview questions')],
    'outcomes': [
        'Explain how RecyclerView recycles views: scrap, cache and the pool',
        'Write fast, correct ViewHolders and click handling',
        'Update lists with DiffUtil and ListAdapter instead of notifyDataSetChanged',
        'Fix the classic recycling bugs and tune nested lists',
        'Add paging, and compare RecyclerView with LazyColumn',
    ],
    'questions': [
        'How does RecyclerView recycle views?',
        'Why is notifyDataSetChanged bad?',
        'How does DiffUtil work?',
        'Why does a checkbox show on the wrong row?',
        'How do you optimise a nested RecyclerView?',
        'RecyclerView or LazyColumn?',
    ],
    'lessons': [],
}

def lesson(**k): COURSE['lessons'].append(k)

# ------------------------------------------------------------------ 1
lesson(id='how', slug='how-recycling-works', title='How recycling works', min=5,
  sum='LayoutManager, Adapter and ViewHolder, and where a view goes when it scrolls away.',
  body=[
    ('p', 'A list of 10,000 rows cannot have 10,000 views. RecyclerView creates only enough views to fill the screen (plus a few), and when a row scrolls off, it **reuses** that view for the row coming in.'),
    ('table', ['Part', 'Job'], [
        ['LayoutManager', 'Measures and positions items, decides what is visible (Linear, Grid, StaggeredGrid)'],
        ['Adapter', 'Creates ViewHolders and binds data to them'],
        ['ViewHolder', 'Holds one item view and references to its child views'],
        ['ItemAnimator / ItemDecoration', 'Animates changes / draws dividers and spacing'],
    ]),
    ('scene', 'recycle'),
    ('h', 'Where views wait'),
    ('list', [
        '**Scrap:** views detached during a layout pass, reused immediately for the same positions.',
        '**Cache** (`setItemViewCacheSize`, default 2): views that just scrolled off, kept **with** their data. Scroll back and they come back without rebinding.',
        '**RecycledViewPool:** views kept **without** their data, grouped by view type (5 per type by default). Reusing one means `onBindViewHolder` runs again.',
    ]),
    ('p', '`onCreateViewHolder` is the expensive call (inflating layouts). `onBindViewHolder` is cheap and runs constantly while scrolling. That is why bind must be fast.'),
    ('note', 'interview', 'How does RecyclerView recycle?',
     'When an item scrolls off, its ViewHolder goes to the view cache, keyed by position, and later to the RecycledViewPool, keyed by view type. A new item first looks in scrap and the cache, then takes a ViewHolder of its type from the pool and rebinds it, and only creates a new one if the pool is empty.'),
  ],
  takeaways=[
    'Only about a screenful of views exist; they are reused.',
    'Cache keeps data (no rebind); the pool keeps empty views by type.',
    'Creating is expensive, binding is frequent: keep bind fast.',
  ],
  checks=[
    dict(id='r-how-1', kind='predict', diff='easy',
         q='A list of 5,000 items shows about 9 rows on screen. After scrolling from top to bottom once, roughly how many times has onCreateViewHolder run?',
         code='''override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RowVH {
    createCount++
    return RowVH(RowBinding.inflate(LayoutInflater.from(parent.context), parent, false))
}''',
         options=['About 10 to 15: enough to fill the screen plus a few', '5,000', 'Exactly 9', 'About 2,500'], answer=0,
         why='RecyclerView creates ViewHolders until it has enough for the screen plus the cache and prefetch, then reuses them. onBindViewHolder is what runs thousands of times.'),
    dict(id='r-how-2', kind='predict', diff='medium',
         q='The user scrolls one row down, then straight back up. Is onBindViewHolder called for the row that came back?',
         code='''recyclerView.setItemViewCacheSize(2)   // the default''',
         options=['Usually not: the row was kept in the view cache with its data, so it is reattached as is', 'Yes, always', 'Only if it has a different view type', 'Only for the first row'], answer=0,
         why='Views that just scrolled off go to the view cache, matched by position, and come back without a rebind. Only views taken from the RecycledViewPool are rebound.'),
  ])

# ------------------------------------------------------------------ 2
lesson(id='holder', slug='viewholders-done-right', title='ViewHolders done right', min=5,
  sum='Fast binds, click handling, and positions that stay correct.',
  body=[
    ('p', 'Bind runs on every scroll step, on the main thread. Treat it like a frame budget: set values, nothing else.'),
    ('code', '''class ProductVH(
    private val b: RowProductBinding,
    onClick: (Int) -> Unit,
) : RecyclerView.ViewHolder(b.root) {
    init {
        // set once per ViewHolder, read the position when the click happens
        b.root.setOnClickListener {
            val pos = bindingAdapterPosition
            if (pos != RecyclerView.NO_POSITION) onClick(pos)
        }
    }
    fun bind(p: Product) {
        b.title.text = p.title
        b.price.text = p.formattedPrice        // formatted once, in the model, not here
        b.image.load(p.imageUrl)               // Coil / Glide handle reuse and cancelling
    }
}''', 'Listeners in init, a cheap bind'),
    ('h', 'Rules for bind'),
    ('list', [
        'No inflating, no allocating lambdas or listeners, no date or currency formatting of large data, no disk or network.',
        'Set **every** view state that can differ between items, including visibility and checked state. A reused view keeps whatever its last item set.',
        'Load images with Coil or Glide, which cancel the old request when the view is reused.',
    ]),
    ('h', 'Positions'),
    ('p', '`bindingAdapterPosition` is the item\'s position in this adapter right now (use it for clicks). `absoluteAdapterPosition` is its position in the whole RecyclerView, which differs inside a ConcatAdapter. Never store the `position` parameter of onBindViewHolder for later: it goes stale when items move without a rebind.'),
    ('note', 'trap', 'Listener in onBindViewHolder',
     'Creating a click listener in every bind allocates on every scroll step, and capturing the position parameter opens the wrong item after an insert or a move. Set it once in the ViewHolder.'),
  ],
  takeaways=[
    'Bind only sets values; do work before it reaches the adapter.',
    'Set every state on every bind.',
    'Click listeners in the ViewHolder, read bindingAdapterPosition.',
  ],
  checks=[
    dict(id='r-vh-1', kind='bug', diff='medium',
         q='Some rows show the "Sold out" badge even though their product is in stock. Which line is the problem?',
         code='''fun bind(p: Product) {
    b.title.text = p.title
    b.price.text = p.formattedPrice
    if (p.soldOut) b.badge.visibility = View.VISIBLE
}''',
         answer=4,
         fix='''b.badge.isVisible = p.soldOut      // set it both ways, every time''',
         why='The badge is only ever turned on. When a view that showed a sold-out product is reused for one in stock, nothing turns the badge off. Every bind must set every state that can differ.'),
    dict(id='r-vh-2', kind='predict', diff='easy',
         q='Inside a ConcatAdapter (a header adapter, then this one), the user taps the first product. What do the two positions return?',
         code='''val header = HeaderAdapter()          // 1 item
val products = ProductAdapter()       // the tapped row is its first item
recyclerView.adapter = ConcatAdapter(header, products)
// in ProductVH: bindingAdapterPosition, absoluteAdapterPosition''',
         options=['bindingAdapterPosition = 0, absoluteAdapterPosition = 1', 'Both 0', 'Both 1', 'bindingAdapterPosition = 1, absoluteAdapterPosition = 0'], answer=0,
         why='bindingAdapterPosition is relative to the adapter that bound the item (ProductAdapter), so 0. absoluteAdapterPosition counts the header too, so 1. Use the binding position to index your own list.'),
  ])

# ------------------------------------------------------------------ 3
lesson(id='diff', slug='diffutil-and-listadapter', title='DiffUtil and ListAdapter', min=6,
  sum='Updating a list with exactly the changes, off the main thread.',
  body=[
    ('p', '`notifyDataSetChanged()` says "anything may have changed". RecyclerView has to rebind every visible row and cannot animate. The fix is to tell it **exactly** what changed: these inserted, these removed, this one moved, this one changed.'),
    ('scene', 'diffutil'),
    ('p', '**DiffUtil** computes that list of changes from the old and new lists (Myers\' diff algorithm). **ListAdapter** runs DiffUtil on a background thread for you and applies the result.'),
    ('code', '''class ProductAdapter : ListAdapter<Product, ProductVH>(Diff) {
    object Diff : DiffUtil.ItemCallback<Product>() {
        override fun areItemsTheSame(a: Product, b: Product) = a.id == b.id      // same item?
        override fun areContentsTheSame(a: Product, b: Product) = a == b          // same content?
    }
    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = ProductVH.create(parent)
    override fun onBindViewHolder(holder: ProductVH, position: Int) = holder.bind(getItem(position))
}

// in the Fragment
viewModel.products.collect { adapter.submitList(it) }''', 'Identity by id, content by equality'),
    ('h', 'Rules that make it work'),
    ('list', [
        '**Immutable lists.** Submit a new List every time. Submitting the same instance is ignored, and a list mutated in place cannot be diffed against itself.',
        '**areItemsTheSame compares ids**, never the whole object, or every edit looks like a remove and an insert.',
        '**Data classes** make areContentsTheSame a simple ==.',
    ]),
    ('h', 'Payloads for partial updates'),
    ('code', '''override fun getChangePayload(a: Product, b: Product): Any? =
    if (a.copy(likes = b.likes) == b) LikesChanged else null

override fun onBindViewHolder(holder: ProductVH, position: Int, payloads: List<Any>) {
    if (LikesChanged in payloads) holder.bindLikes(getItem(position)) else super.onBindViewHolder(holder, position, payloads)
}''', 'Only the like count is updated; the image is not touched'),
    ('note', 'interview', 'notifyItemChanged vs DiffUtil',
     'Granular notify calls work if you track every change by hand, which is error-prone. DiffUtil derives them from two lists, so the adapter only needs the new list. For very large lists, ListAdapter (or AsyncListDiffer) keeps the diff off the main thread.'),
  ],
  takeaways=[
    'notifyDataSetChanged rebinds everything and loses animations.',
    'ListAdapter + DiffUtil applies exact changes, diffing in the background.',
    'New list every time; ids in areItemsTheSame.',
  ],
  checks=[
    dict(id='r-diff-1', kind='predict', diff='medium',
         q='The old list is [A, B, C] and the new list is [A, C, D], matched by id. What does DiffUtil dispatch?',
         code='''adapter.submitList(listOf(a, b, c))
// later
adapter.submitList(listOf(a, c, d))''',
         options=['Remove B, insert D (A and C stay, with no rebind if their content is the same)', 'Change all three rows', 'notifyDataSetChanged', 'Remove all, insert all'], answer=0,
         why='DiffUtil finds the shortest edit: B is gone and D is new. A and C are the same items, and if areContentsTheSame is true they are not even rebound. RecyclerView animates just those two changes.'),
    dict(id='r-diff-2', kind='fix', diff='medium',
         q='Toggling a favourite updates the model, but the heart icon in the list does not change. Which fix is right?',
         code='''fun toggleFavourite(id: String) {
    val item = items.first { it.id == id }
    item.isFavourite = !item.isFavourite     // var in a data class
    adapter.submitList(items)
}''',
         options=['Use immutable items and lists: items = items.map { if (it.id == id) it.copy(isFavourite = !it.isFavourite) else it }, then submit the new list',
                  'Call adapter.notifyDataSetChanged() after submitList',
                  'Return false from areContentsTheSame',
                  'Clear the list with submitList(null) first'], answer=0,
         why='The item was changed in place, so the old and new lists hold the same object and are the same list. DiffUtil sees no difference. Copy the item and the list, so the diff can see what changed. The workarounds lose animations or rebind everything.'),
  ])

# ------------------------------------------------------------------ 4
lesson(id='types', slug='view-types-and-concatadapter', title='View types and ConcatAdapter', min=5,
  sum='Several kinds of row in one list, headers, footers and loading rows.',
  body=[
    ('p', 'Feeds mix rows: posts, ads, a "you are all caught up" footer. Each kind is a **view type** with its own layout and ViewHolder. RecyclerView keeps a separate pool per type, so a post view is never reused for an ad.'),
    ('scene', 'viewtypes'),
    ('code', '''sealed interface FeedRow {
    data class Post(val post: PostUi) : FeedRow
    data class Ad(val ad: AdUi) : FeedRow
    data object CaughtUp : FeedRow
}

override fun getItemViewType(position: Int) = when (getItem(position)) {
    is FeedRow.Post -> R.layout.row_post        // layout ids are handy, unique type keys
    is FeedRow.Ad -> R.layout.row_ad
    FeedRow.CaughtUp -> R.layout.row_caught_up
}''', 'A sealed type for rows, one view type each'),
    ('h', 'ConcatAdapter'),
    ('p', 'Instead of one adapter that knows about headers, items and footers, compose small adapters: `ConcatAdapter(headerAdapter, itemsAdapter, footerAdapter)`. Each one stays simple, and Paging 3 uses this for its load-state headers and footers (`withLoadStateFooter`).'),
    ('code', '''val concat = ConcatAdapter(
    ConcatAdapter.Config.Builder().setIsolateViewTypes(true).build(),
    SearchHeaderAdapter(), resultsAdapter, LoadingFooterAdapter()
)''', 'Small adapters, combined'),
    ('note', 'trap', 'Using position as the view type',
     'Returning a different view type for every position (or a random number) means no two rows can share a pool, so nothing is ever recycled. View types should describe the kind of row, and there should be few of them.'),
  ],
  takeaways=[
    'One view type per kind of row; each type has its own pool.',
    'Model rows as a sealed type.',
    'Compose headers and footers with ConcatAdapter.',
  ],
  checks=[
    dict(id='r-type-1', kind='bug', diff='medium',
         q='This list never reuses a view: onCreateViewHolder runs for every row while scrolling. Which line causes it?',
         code='''class FeedAdapter : ListAdapter<FeedRow, RecyclerView.ViewHolder>(Diff) {
    override fun getItemViewType(position: Int): Int = position
    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        if (getItem(viewType) is FeedRow.Ad) AdVH.create(parent) else PostVH.create(parent)
}''',
         answer=2,
         fix='''override fun getItemViewType(position: Int) = when (getItem(position)) {
    is FeedRow.Ad -> TYPE_AD
    else -> TYPE_POST
}''',
         why='The view type is the key for the RecycledViewPool. Returning the position makes every row its own type, so no view can ever be reused for another row. Return one constant per kind of row.'),
    dict(id='r-type-2', kind='predict', diff='easy',
         q='The pool holds 5 views per view type by default. A grid shows 30 photo tiles at once. What is likely to happen during a fast fling?',
         code='''recyclerView.layoutManager = GridLayoutManager(context, 5)
// one view type: photo tile''',
         options=['The pool overflows and ViewHolders are thrown away and created again; raise it with recycledViewPool.setMaxRecycledViews(type, 30)',
                  'Nothing: the pool grows on its own',
                  'Only 5 tiles are shown',
                  'It crashes'], answer=0,
         why='When a whole row of 5 or more tiles scrolls off at once, more than 5 ViewHolders of the same type become free, and extras beyond the pool size are discarded. Grids often need a larger pool for their main view type.'),
  ])

# ------------------------------------------------------------------ 5
lesson(id='perf', slug='recyclerview-performance', title='Performance and nested lists', min=6,
  sum='Prefetch, fixed size, shared pools for carousels, and images.',
  body=[
    ('p', 'Scrolling is smooth when each frame has little work. The work in a list is creating views, binding them, and laying them out.'),
    ('h', 'Nested carousels'),
    ('p', 'A vertical list of horizontal carousels (the classic home screen) is the hardest case. Each inner RecyclerView normally has its own pool, so every carousel that scrolls in creates its card views from scratch.'),
    ('scene', 'nested-pool'),
    ('code', '''private val sharedPool = RecyclerView.RecycledViewPool()

class CarouselVH(private val b: RowCarouselBinding, pool: RecycledViewPool) : RecyclerView.ViewHolder(b.root) {
    private val cards = CardAdapter()
    init {
        b.inner.layoutManager = LinearLayoutManager(b.root.context, RecyclerView.HORIZONTAL, false).apply {
            initialPrefetchItemCount = 4          // prefetch visible cards before the row appears
        }
        b.inner.setRecycledViewPool(pool)       // cards are reused across carousels
        b.inner.adapter = cards                 // created once, not in bind
    }
    fun bind(row: Carousel) = cards.submitList(row.cards)
}''', 'One pool for every carousel, one adapter per ViewHolder'),
    ('h', 'Other wins'),
    ('list', [
        '`setHasFixedSize(true)` when the RecyclerView\'s own size does not depend on its content, so adapter changes do not re-layout the whole parent.',
        'Flat item layouts (ConstraintLayout instead of deep nesting) measure faster.',
        'Images sized to the view, loaded with Coil or Glide, with placeholders. Do not decode full-size bitmaps for thumbnails.',
        'Use DiffUtil and payloads instead of full rebinds.',
        'Profile with the GPU rendering bars, Perfetto traces or JankStats, in a release build.',
    ]),
    ('note', 'interview', 'What is prefetch?',
     'With GapWorker, RecyclerView uses idle time between frames, while the user is scrolling, to create and bind the items that are about to appear. For nested lists, initialPrefetchItemCount tells the inner LayoutManager how many items to prefetch when its row is about to come on screen.'),
  ],
  takeaways=[
    'Share a RecycledViewPool across nested lists.',
    'Create inner adapters and LayoutManagers once, not in bind.',
    'Fixed size, flat layouts, right-sized images, DiffUtil.',
  ],
  checks=[
    dict(id='r-perf-1', kind='predict', diff='medium',
         q='What does setHasFixedSize(true) promise?',
         code='''recyclerView.setHasFixedSize(true)''',
         options=['That the RecyclerView\'s own size does not change when the adapter\'s contents change, so it can skip a full layout of its parent',
                  'That every item has the same height',
                  'That the number of items never changes',
                  'That the list cannot scroll'], answer=0,
         why='It is about the RecyclerView\'s size, not the items. If it is sized by its parent (match_parent, or a fixed dp), changes inside the adapter do not need to request a layout of the whole view hierarchy.'),
    dict(id='r-perf-2', kind='predict', diff='medium',
         q='Inner carousels share one RecycledViewPool. What must be true for that to be safe?',
         code='''innerRecyclerView.setRecycledViewPool(sharedPool)''',
         options=['All inner adapters use the same view types for the same kind of card, so a reused card fits wherever it lands',
                  'All carousels must have the same number of cards',
                  'The outer and inner lists must use the same adapter',
                  'Nothing: any adapters can share a pool'], answer=0,
         why='The pool hands out ViewHolders by view type. If two adapters used the same type number for different layouts, one would receive a ViewHolder it cannot bind. Use consistent view types across the adapters that share the pool.'),
  ])

# ------------------------------------------------------------------ 6
lesson(id='bugs', slug='recycling-bugs', title='The classic recycling bugs', min=5,
  sum='Checkboxes on the wrong row, old images, and stale positions.',
  body=[
    ('p', 'Almost every RecyclerView bug comes from one fact: **a view shows many items over its life**, and it keeps anything its last item set.'),
    ('scene', 'stale-state'),
    ('h', 'State lives in the model'),
    ('code', '''fun bind(task: TaskUi) {
    b.title.text = task.title
    b.check.setOnCheckedChangeListener(null)       // so setting isChecked does not fire the old item's callback
    b.check.isChecked = task.done                  // from the model, every bind
    b.check.setOnCheckedChangeListener { _, checked -> onToggle(task.id, checked) }
}''', 'The checkbox shows the model; the model is updated through the ViewModel'),
    ('h', 'The usual suspects'),
    ('table', ['Symptom', 'Cause', 'Fix'], [
        ['Checked box or expanded row on the wrong item', 'State kept only in the view', 'Keep it in the model and set it every bind'],
        ['An old image flashes on a new row', 'A slow request finishing on a reused view', 'Coil or Glide (they cancel on reuse); set a placeholder'],
        ['A tap opens the wrong item', 'A stored position', 'bindingAdapterPosition at click time'],
        ['A background colour sticks', 'Set only in one branch of an if', 'Set it in every branch'],
        ['The Fragment\'s views leak on the back stack', 'The RecyclerView holds the adapter, the adapter holds the Fragment', 'recyclerView.adapter = null in onDestroyView, or no Fragment references in the adapter'],
    ]),
    ('note', 'interview', 'The checkbox question',
     'This is asked a lot. Explain recycling first (a reused view keeps the checked state of its last item), then the fix (keep checked state in the data, set it in every bind, clear the listener before setting it), and mention that the toggle should go through the ViewModel so the state survives rotation.'),
  ],
  takeaways=[
    'A reused view keeps whatever its last item set.',
    'Keep UI state in the model and set every view state in bind.',
    'Let an image loader handle reuse; read positions at click time.',
  ],
  checks=[
    dict(id='r-bug-1', kind='predict', diff='easy',
         q='Images load with a plain thread and no library. The user flings fast. What can they see?',
         code='''fun bind(p: Product) {
    thread {
        val bmp = download(p.imageUrl)
        b.image.post { b.image.setImageBitmap(bmp) }
    }
}''',
         options=['Rows briefly show the wrong photo: a slow download for an old item finishes after the view was reused for a new one',
                  'Every row shows the right photo, just later',
                  'No photos at all',
                  'A crash with CalledFromWrongThreadException'], answer=0,
         why='Nothing cancels the old download when the view is rebound, so whichever request finishes last wins. Image loaders tag the request to the view and cancel it on reuse. This version also starts a thread on every bind, which is costly.'),
    dict(id='r-bug-2', kind='bug', diff='medium',
         q='Rows that were expanded once stay expanded for other items as you scroll. Which line is wrong?',
         code='''fun bind(item: FaqUi) {
    b.question.text = item.question
    b.answer.text = item.answer
    b.root.setOnClickListener { b.answer.isVisible = !b.answer.isVisible }
}''',
         answer=4,
         fix='''b.answer.isVisible = item.expanded                       // from the model
b.root.setOnClickListener { onToggle(item.id) }          // the ViewModel flips expanded and submits a new list''',
         why='The expanded state lives only in the view, so the next item bound to it inherits it. Store expanded in the item, set visibility from it in every bind, and change it through the ViewModel.'),
  ])

# ------------------------------------------------------------------ 7
lesson(id='paging', slug='paging-and-endless-lists', title='Paging and endless lists', min=5,
  sum='Loading page by page with Paging 3, and the states in between.',
  body=[
    ('p', 'Long lists from a server are loaded in pages. You can do it by hand with a scroll listener, but **Paging 3** handles the hard parts: loading ahead, retrying, deduplicating requests, and showing loading and error rows.'),
    ('scene', 'paging'),
    ('code', '''class ProductPagingSource(private val api: Api) : PagingSource<Int, Product>() {
    override suspend fun load(params: LoadParams<Int>): LoadResult<Int, Product> = try {
        val page = params.key ?: 1
        val res = api.products(page, params.loadSize)
        LoadResult.Page(res.items, prevKey = if (page == 1) null else page - 1, nextKey = if (res.items.isEmpty()) null else page + 1)
    } catch (e: IOException) {
        LoadResult.Error(e)
    }
    override fun getRefreshKey(state: PagingState<Int, Product>) =
        state.anchorPosition?.let { state.closestPageToPosition(it)?.prevKey?.plus(1) }
}

// ViewModel
val products = Pager(PagingConfig(pageSize = 20, prefetchDistance = 10)) { ProductPagingSource(api) }
    .flow.cachedIn(viewModelScope)''', 'A PagingSource, a Pager, cachedIn'),
    ('code', '''lifecycleScope.launch { viewModel.products.collectLatest(adapter::submitData) }
recyclerView.adapter = adapter.withLoadStateFooter(RetryFooterAdapter { adapter.retry() })''', 'PagingDataAdapter plus a retry footer'),
    ('list', [
        '`prefetchDistance`: how close to the end, in items, before the next page loads.',
        '`cachedIn(viewModelScope)`: keeps loaded pages across rotation so they are not fetched again.',
        '`RemoteMediator`: for offline-first paging, the network fills Room and the list pages from Room.',
        '`loadStateFlow`: show a full-screen spinner, an error with retry, or an empty state.',
    ]),
    ('note', 'trap', 'Manual paging bugs',
     'A hand-written scroll listener usually fires the next request several times while the first is still loading, and forgets errors. If you write one, guard with an isLoading flag and a hasMore flag, and expose the loading and error rows as list items.'),
  ],
  takeaways=[
    'Paging 3: PagingSource, Pager, PagingDataAdapter.',
    'cachedIn keeps pages across rotation; RemoteMediator for offline.',
    'Show load states as headers or footers.',
  ],
  checks=[
    dict(id='r-page-1', kind='predict', diff='medium',
         q='The user rotates the phone halfway through a paged list. Without cachedIn, what happens?',
         code='''val products = Pager(PagingConfig(pageSize = 20)) { ProductPagingSource(api) }.flow
// collected in the Fragment with collectLatest(adapter::submitData)''',
         options=['A new collection starts after rotation, so pages are loaded again from the start', 'The loaded pages are kept', 'The list stays empty', 'It crashes: PagingData can only be collected once'], answer=0,
         why='PagingData is not stored anywhere, so the new view\'s collection starts a fresh load. cachedIn(viewModelScope) keeps the loaded pages in the ViewModel and replays them to the new collector.'),
    dict(id='r-page-2', kind='predict', diff='easy',
         q='With these settings, when does the second page start loading?',
         code='''PagingConfig(pageSize = 20, prefetchDistance = 5)''',
         options=['When the user is within 5 items of the end of what has been loaded', 'Only when the user reaches the last item', 'Immediately, together with the first page', 'When the user taps "Load more"'], answer=0,
         why='prefetchDistance is how many items from the edge of the loaded data the list may get before Paging loads the next page, so the user rarely sees a spinner.'),
  ])

# ------------------------------------------------------------------ 8
lesson(id='touch', slug='decorations-swipe-and-animations', title='Decorations, swipe and animations', min=4,
  sum='ItemDecoration, ItemTouchHelper and ItemAnimator.',
  body=[
    ('h', 'ItemDecoration for spacing and dividers'),
    ('code', '''class SpaceDecoration(private val space: Int) : RecyclerView.ItemDecoration() {
    override fun getItemOffsets(out: Rect, view: View, parent: RecyclerView, state: RecyclerView.State) {
        val pos = parent.getChildAdapterPosition(view)
        out.top = if (pos == 0) space else 0
        out.bottom = space
    }
}''', 'Spacing that does not live in every item layout'),
    ('p', 'Decorations draw around items (`onDraw`, `onDrawOver`) and add offsets, without changing item layouts. `DividerItemDecoration` and `MaterialDividerItemDecoration` cover common dividers.'),
    ('h', 'Swipe and drag with ItemTouchHelper'),
    ('code', '''val helper = ItemTouchHelper(object : ItemTouchHelper.SimpleCallback(ItemTouchHelper.UP or ItemTouchHelper.DOWN, ItemTouchHelper.LEFT) {
    override fun onMove(rv: RecyclerView, from: ViewHolder, to: ViewHolder): Boolean {
        viewModel.move(from.bindingAdapterPosition, to.bindingAdapterPosition); return true
    }
    override fun onSwiped(vh: ViewHolder, dir: Int) = viewModel.delete(vh.bindingAdapterPosition)
})
helper.attachToRecyclerView(recyclerView)''', 'The ViewModel changes the list; DiffUtil animates it'),
    ('h', 'ItemAnimator'),
    ('p', '`DefaultItemAnimator` animates inserts, removes, moves and changes, but only when it is told what happened (granular notifies or DiffUtil). Change animations crossfade the row, which can make images flicker; payloads or `supportsChangeAnimations = false` avoid that.'),
    ('note', 'tip', 'Undo instead of confirm',
     'For swipe to delete, remove the row at once and show a Snackbar with Undo. Keep the item until the Snackbar is dismissed, then delete it for good.'),
  ],
  takeaways=[
    'ItemDecoration for spacing and dividers.',
    'ItemTouchHelper for swipe and drag; change data through the ViewModel.',
    'Animations need exact change information.',
  ],
  checks=[
    dict(id='r-touch-1', kind='predict', diff='easy',
         q='Why are there no insert or remove animations?',
         code='''fun onDelete(index: Int) {
    items.removeAt(index)
    adapter.notifyDataSetChanged()
}''',
         options=['notifyDataSetChanged gives the ItemAnimator no information about what changed', 'DefaultItemAnimator only animates moves', 'Animations need setHasFixedSize(true)', 'Animations are off by default'], answer=0,
         why='The animator can only animate changes it knows about. notifyItemRemoved(index), or a new list through ListAdapter, tells it which row went away so it can animate the gap closing.'),
    dict(id='r-touch-2', kind='predict', diff='medium',
         q='Thumbnails flash briefly whenever a row\'s like count changes. What causes the flash?',
         code='''// ListAdapter, areContentsTheSame = a == b, no getChangePayload
// liking a post updates likeCount and submits a new list''',
         options=['A change animation crossfades the old and new view and rebinds the whole row, image included', 'DiffUtil removes and reinserts the row', 'The image cache is cleared', 'The RecyclerView is recreated'], answer=0,
         why='Without a payload, a content change rebinds the full row and DefaultItemAnimator crossfades between two ViewHolders. Returning a payload from getChangePayload lets you update only the count in the same ViewHolder, with no crossfade.'),
  ])

# ------------------------------------------------------------------ 9
lesson(id='lazy', slug='recyclerview-vs-lazycolumn', title='RecyclerView vs LazyColumn', min=4,
  sum='How they compare, and mixing the two in one app.',
  body=[
    ('table', ['', 'RecyclerView', 'LazyColumn'], [
        ['Reuse', 'Recycles ViewHolders by view type', 'Composes visible items, reuses slots by contentType'],
        ['Updates', 'You send changes (DiffUtil, ListAdapter)', 'Recomposes from state; keys keep identity'],
        ['Item types', 'getItemViewType and ViewHolders', 'Any composable; contentType for reuse'],
        ['Boilerplate', 'Adapter, ViewHolder, DiffUtil, layout XML', 'A few lines in Kotlin'],
        ['Animations', 'ItemAnimator', 'Modifier.animateItem()'],
        ['Maturity', 'Very mature, every edge case solved', 'Mature now; occasional edge cases on huge lists'],
    ]),
    ('h', 'Compose inside a RecyclerView'),
    ('p', 'During a migration it is common to put a `ComposeView` inside a ViewHolder. Since RecyclerView 1.3 and Compose 1.2, the default composition strategy disposes the composition at the right time, so you can call `setContent` in bind without leaking compositions.'),
    ('code', '''class ProductComposeVH(private val composeView: ComposeView) : RecyclerView.ViewHolder(composeView) {
    fun bind(p: Product) = composeView.setContent { ProductCard(p) }
}''', 'One row type migrated to Compose'),
    ('h', 'RecyclerView inside Compose'),
    ('p', 'Wrap it in `AndroidView` when a screen moves to Compose but a complex list (with custom LayoutManagers or ItemTouchHelper flows) is not ready to move yet.'),
    ('note', 'interview', 'Which would you choose?',
     'For a new Compose screen, LazyColumn: less code, and state drives the UI. In a View-based screen, or for a list with years of tuned behaviour, RecyclerView stays a good choice. Both rely on the same ideas: stable identity (keys or ids), reuse by type, and keeping per-item work small.'),
  ],
  takeaways=[
    'Same ideas: identity, reuse by type, small per-item work.',
    'LazyColumn for new Compose screens; RecyclerView where Views stay.',
    'ComposeView in ViewHolders and AndroidView let you migrate gradually.',
  ],
  checks=[
    dict(id='r-lazy-1', kind='predict', diff='easy',
         q='What is the LazyColumn counterpart of areItemsTheSame comparing ids?',
         code='''items(products) { ProductRow(it) }''',
         options=['key = { it.id } in items()', 'contentType = { it.type }', 'remember(it) { }', 'derivedStateOf'], answer=0,
         why='A key gives each item a stable identity, so remembered state and animations follow it when the list changes, just as ids do for DiffUtil. contentType is the counterpart of view types, for reuse.'),
    dict(id='r-lazy-2', kind='predict', diff='easy',
         q='What is the LazyColumn counterpart of getItemViewType?',
         code='''items(rows, key = { it.id }, contentType = { /* ? */ }) { row -> Row(row) }''',
         options=['contentType: items of the same type can reuse each other\'s composition slots', 'key', 'Modifier.animateItem()', 'There is none'], answer=0,
         why='contentType tells the lazy list which items are similar, so their compositions can be reused for each other, like ViewHolders of the same view type.'),
  ])

# ------------------------------------------------------------------ 10
lesson(id='final', slug='interview-check', title='Interview check', min=10, final=True,
  sum='Interview-style code challenges and a scenario on RecyclerView.',
  body=[
    ('p', 'Six code challenges and one interview scenario on RecyclerView, from the Droidly challenge bank. Each answer shows why, and your score is saved with the course.'),
  ],
  takeaways=[], checks=[])
