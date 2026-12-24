"""Short course: Jetpack Compose for interviews (built by tools/build_courses.py). Block format: see coroutines.py."""

COURSE = {
    'id': 'compose',
    'slug': 'jetpack-compose',
    'name': 'Jetpack Compose',
    'short': 'Jetpack Compose',
    'title': 'Jetpack Compose Course for Android Interviews',
    'desc': 'A free short course on Jetpack Compose for interviews: recomposition, the three phases, state and remember, hoisting, stability, side effects and lazy lists.',
    'h1': 'Jetpack Compose',
    'intro': 'Ten short lessons on how Compose works underneath: recomposition and its three phases, state, hoisting, stability and skipping, side effects, performance, lazy lists and modifiers. Animations show what re-runs and why, and every lesson ends with a quick check.',
    'level': 'SDE 1 to SDE 3',
    'cover': '/assets/img/home/course-compose.webp',
    'scenes_js': 'course-anim-compose.js',
    'final': {'topics': {'compose': 6}, 'code': '6 code challenges on Compose'},
    'practice': ('/jetpack-compose-interview-questions', 'Practise Compose questions'),
    'topic_name': 'Jetpack Compose',
    'more': [('/concept_compose', 'The full Jetpack Compose lesson'), ('/jetpack-compose-interview-questions', 'Jetpack Compose interview questions')],
    'outcomes': [
        'Explain recomposition and the composition, layout and drawing phases',
        'Choose between remember, rememberSaveable and ViewModel state',
        'Hoist state and keep composables stateless',
        'Explain stability, skipping and strong skipping mode',
        'Use side effects, derivedStateOf and lazy lists correctly',
    ],
    'questions': [
        'What is recomposition, and what triggers it?',
        'remember vs rememberSaveable?',
        'What is state hoisting?',
        'What makes a parameter stable?',
        'LaunchedEffect vs rememberCoroutineScope?',
        'When do you need derivedStateOf?',
    ],
    'lessons': [],
}

def lesson(**k): COURSE['lessons'].append(k)

# ------------------------------------------------------------------ 1
lesson(id='thinking', slug='thinking-in-compose', title='Thinking in Compose', min=4,
  sum='UI as a function of state, and what a composable function really is.',
  body=[
    ('p', 'With Views you build a tree once and then **change** it: `textView.text = ...`, `button.isEnabled = ...`. With Compose you **describe** the UI for the current state, and when the state changes, Compose calls your function again to get the new description.'),
    ('scene', 'declarative'),
    ('code', '''@Composable
fun Counter() {
    var count by remember { mutableIntStateOf(0) }
    Button(onClick = { count++ }) {
        Text("Clicked $count times")
    }
}''', 'The state changes; the function describes the result'),
    ('h', 'What a composable function is'),
    ('p', 'A function marked `@Composable` emits UI into the composition instead of returning a view. The Compose compiler plugin rewrites it so the runtime can track which state each part reads, and call only those parts again. That re-run is **recomposition**.'),
    ('h', 'Rules that follow from it'),
    ('list', [
        'Composables can run **often**, as often as every frame during an animation, so they must be fast.',
        'They can be **skipped** when their inputs did not change, and may run in any order, so they must not depend on side effects.',
        'Never start a network call, write to a database or change a variable outside the function directly in the body. Lesson 6 shows the right tools.',
    ]),
    ('note', 'interview', 'Why declarative?',
     'There is one place that decides what the screen looks like for a given state, instead of many places that each patch a view. Bugs where the UI and the data disagree mostly disappear, and the same function is easy to preview and test.'),
  ],
  takeaways=[
    'You describe the UI for a state; Compose updates it when the state changes.',
    'Recomposition calls composables again, only where state was read.',
    'Composables must be fast and free of side effects.',
  ],
  checks=[
    dict(id='p-think-1', kind='predict', diff='easy',
         q='The user taps the button 3 times. What does the text show?',
         code='''@Composable
fun Counter() {
    var count = 0
    Button(onClick = { count++ }) {
        Text("Clicked $count times")
    }
}''',
         options=['Clicked 0 times', 'Clicked 3 times', 'Clicked 1 times', 'It does not compile'], answer=0,
         why='count is a plain local variable, not state. Changing it does not tell Compose anything, so nothing recomposes and the text keeps saying 0. Even if something else recomposed, the variable would start at 0 again.'),
    dict(id='p-think-2', kind='predict', diff='easy',
         q='Which statement about composable functions is true?',
         code='''@Composable
fun Greeting(name: String) {
    Text("Hello, $name")
}''',
         options=['They can run often and be skipped, so they should have no side effects',
                  'They run once, when the screen is first shown',
                  'They always run on a background thread',
                  'They always run in the order they appear in the code'], answer=0,
         why='Compose may call a composable on every recomposition, skip it when its inputs did not change, and does not promise an order. Code with side effects in the body would run an unpredictable number of times.'),
  ])

# ------------------------------------------------------------------ 2
lesson(id='phases', slug='recomposition-and-phases', title='Recomposition and the three phases', min=5,
  sum='Composition, layout and drawing, and how where you read state decides what re-runs.',
  body=[
    ('p', 'Compose turns state into pixels in three phases: **composition** (run composables, decide what to show), **layout** (measure and place each element) and **drawing** (paint it). It tracks which phase read each piece of state.'),
    ('scene', 'phases'),
    ('p', 'So the place where you read state matters. Read it in a composable body and a change re-runs composition, then layout and drawing. Read it inside a lambda that runs in a later phase and composition is skipped.'),
    ('code', '''// Recomposes on every animation frame: offset(x) reads the value in composition
Box(Modifier.offset(x = offsetX.value.dp))

// Only layout re-runs: the lambda reads the value in the layout phase
Box(Modifier.offset { IntOffset(offsetX.value.roundToInt(), 0) })

// Only drawing re-runs
Box(Modifier.drawBehind { drawRect(color.value) })''', 'Defer reads to the latest phase that needs them'),
    ('h', 'Recomposition is scoped and skippable'),
    ('p', 'When state changes, Compose recomposes the smallest scopes that read it, not the whole screen. Inside a scope, a child composable whose parameters did not change can be **skipped** (lesson 5 explains when). Recomposition can also be cancelled and restarted if state changes again before it finishes.'),
    ('note', 'tip', 'See it happen',
     'Layout Inspector in Android Studio shows recomposition and skip counts for each composable. It is the fastest way to find a part of the screen that recomposes more than it should.'),
    ('note', 'interview', 'What triggers recomposition?',
     'A change to a State object (mutableStateOf, a collected StateFlow, an animation value) that was read during composition, or new parameters from a parent that recomposed. Changing a plain variable or a mutable list in place does not.'),
  ],
  takeaways=[
    'Three phases: composition, layout, drawing.',
    'A state change re-runs the phase that read it, and the ones after.',
    'Read fast-changing values in layout or draw lambdas.',
  ],
  checks=[
    dict(id='p-phase-1', kind='fix', diff='medium',
         q='This dragged card recomposes on every frame of the drag. Which change keeps the drag out of composition?',
         code='''var offsetX by remember { mutableFloatStateOf(0f) }
Card(
    Modifier
        .offset(x = offsetX.dp)
        .pointerInput(Unit) {
            detectHorizontalDragGestures { _, dx -> offsetX += dx }
        }
)''',
         options=['Use Modifier.offset { IntOffset(offsetX.roundToInt(), 0) } so the value is read in the layout phase',
                  'Wrap the Card in key(offsetX) { }',
                  'Store offsetX in a ViewModel',
                  'Use remember(offsetX) around the Card'], answer=0,
         why='offset(x = ...) reads the state while composing, so every change recomposes. The lambda version is read during layout, so a drag only re-runs layout and drawing. The other options keep the read in composition, or recreate the Card.'),
    dict(id='p-phase-2', kind='predict', diff='medium',
         q='color is an animated state that changes every frame. Which phases run again on each change?',
         code='''val color by animateColorAsState(if (selected) Green else Gray)
Box(
    Modifier
        .size(48.dp)
        .drawBehind { drawCircle(color) }
)''',
         options=['Only drawing', 'Composition, layout and drawing', 'Layout and drawing', 'None: animations run outside Compose'], answer=0,
         why='Because color is delegated with by, it is read where it is used: inside drawBehind, which runs in the drawing phase. So only drawing re-runs on each frame, and the Box does not recompose.'),
  ])

# ------------------------------------------------------------------ 3
lesson(id='state', slug='state-and-remember', title='State, remember and rememberSaveable', min=5,
  sum='Observable state, keeping it across recompositions, and across rotation.',
  body=[
    ('p', 'Compose recomposes when a **State** object it read changes. `mutableStateOf(value)` creates one; reading `.value` (or using `by`) during composition subscribes to it.'),
    ('p', 'But a composable runs again and again, so a state created in the body would be recreated each time. `remember { }` stores a value in the composition and hands back the same object on every recomposition.'),
    ('scene', 'remember'),
    ('table', ['', 'Survives recomposition', 'Survives rotation and process death', 'Lost when'], [
        ['remember', 'Yes', 'No', 'The composable leaves the composition, or the Activity is recreated'],
        ['rememberSaveable', 'Yes', 'Yes (saved in a Bundle)', 'The screen is removed for good'],
        ['ViewModel state', 'Yes', 'Rotation yes; process death only with SavedStateHandle', 'The ViewModel is cleared'],
    ]),
    ('code', '''var query by rememberSaveable { mutableStateOf("") }          // UI element state
val ui by viewModel.ui.collectAsStateWithLifecycle()              // screen state from the ViewModel
val expanded = remember(item.id) { mutableStateOf(false) }         // reset when the key changes''', 'Three common shapes'),
    ('h', 'Collections need observable types'),
    ('p', 'Changing a `MutableList` inside a state does not change the state object, so nothing recomposes. Either assign a new list (`items = items + newItem`) or use `mutableStateListOf()` / `mutableStateMapOf()`, which notify Compose themselves.'),
    ('note', 'trap', 'remember with keys',
     '`remember(key) { }` recomputes when the key changes. Forgetting the key keeps a stale value: a detail screen reused for another user still shows the first user\'s data.'),
  ],
  takeaways=[
    'State must be a State object to trigger recomposition.',
    'remember survives recomposition; rememberSaveable also survives recreation.',
    'Use immutable updates or snapshot collections for lists.',
  ],
  checks=[
    dict(id='p-state-1', kind='predict', diff='medium',
         q='The user taps Add three times. What does the list show?',
         code='''@Composable
fun Tags() {
    val tags = remember { mutableStateOf(mutableListOf<String>()) }
    Column {
        Button(onClick = { tags.value.add("tag ${tags.value.size}") }) { Text("Add") }
        tags.value.forEach { Text(it) }
    }
}''',
         options=['Nothing new: the list changed but the state object did not', 'Three tags', 'Only the first tag', 'It crashes with ConcurrentModificationException'], answer=0,
         why='add() mutates the list in place. The State still holds the same list object, so Compose is not told anything changed. Use mutableStateListOf(), or assign a new list: tags.value = tags.value + "tag".'),
    dict(id='p-state-2', kind='predict', diff='medium',
         q='A screen in Navigation Compose keeps its query in rememberSaveable. The user opens a detail screen and presses Back. What is in the search box?',
         code='''@Composable
fun SearchScreen(onOpen: (Long) -> Unit) {
    var query by rememberSaveable { mutableStateOf("") }
    SearchBar(query, onQueryChange = { query = it })
    // ...
}''',
         options=['The query the user typed: it was saved while the screen was on the back stack', 'An empty box: the screen left the composition', 'The query, but only if the phone was not rotated', 'The last detail screen\'s title'], answer=0,
         why='Navigation Compose saves the state of destinations on the back stack, so rememberSaveable values come back when the user returns. A plain remember would start from scratch, because the screen left the composition.'),
  ])

# ------------------------------------------------------------------ 4
lesson(id='hoisting', slug='state-hoisting', title='State hoisting and one-way data flow', min=5,
  sum='Stateless composables, a single source of truth, and events that flow up.',
  body=[
    ('p', '**State hoisting** means moving state up to the caller and replacing it with two parameters: the **value** to show and a **lambda** to call when the user wants to change it. The composable becomes stateless.'),
    ('code', '''@Composable
fun QuantityPicker(quantity: Int, onQuantityChange: (Int) -> Unit) {
    Row {
        IconButton(onClick = { onQuantityChange(quantity - 1) }) { Icon(Icons.Default.Remove, null) }
        Text("$quantity")
        IconButton(onClick = { onQuantityChange(quantity + 1) }) { Icon(Icons.Default.Add, null) }
    }
}''', 'Stateless: shows a value, reports changes'),
    ('scene', 'udf'),
    ('h', 'Where should state live?'),
    ('list', [
        'As low as possible, but high enough that every composable that reads or changes it is below it.',
        'UI element state (is this menu open?) can stay in the composable or a plain state holder class.',
        'Screen state and business logic go in a ViewModel, exposed as a StateFlow and collected with `collectAsStateWithLifecycle()`.',
    ]),
    ('code', '''@Composable
fun CartRoute(viewModel: CartViewModel = hiltViewModel()) {
    val ui by viewModel.ui.collectAsStateWithLifecycle()
    CartScreen(ui = ui, onQuantityChange = viewModel::setQuantity)
}''', 'Only the top-level route knows about the ViewModel'),
    ('note', 'interview', 'Why not pass the ViewModel down?',
     'A child that takes the whole ViewModel can change anything, cannot be previewed without one, and is tied to one screen. Passing plain values and lambdas keeps each piece reusable and testable, and makes the data flow obvious: state down, events up.'),
  ],
  takeaways=[
    'Hoist state into a value and an onChange lambda.',
    'One source of truth; state flows down, events flow up.',
    'Only the route talks to the ViewModel.',
  ],
  checks=[
    dict(id='p-hoist-1', kind='bug', diff='easy',
         q='The user cannot type anything into this field. Which line is wrong?',
         code='''@Composable
fun NameField(name: String, onNameChange: (String) -> Unit) {
    TextField(
        value = name,
        onValueChange = { },
        label = { Text("Name") }
    )
}''',
         answer=5,
         fix='''onValueChange = onNameChange,''',
         why='TextField is stateless: it shows value and reports keystrokes through onValueChange. Ignoring them means the value never changes, so every keystroke is thrown away. Pass the event up to whoever owns the state.'),
    dict(id='p-hoist-2', kind='predict', diff='easy',
         q='What is the main reason to make QuantityPicker take quantity and onQuantityChange instead of holding its own state?',
         code='''@Composable
fun QuantityPicker(quantity: Int, onQuantityChange: (Int) -> Unit)''',
         options=['The caller owns the value, so there is one source of truth and the picker is easy to reuse, preview and test',
                  'Stateless composables never recompose',
                  'It is required for the code to compile',
                  'It makes the picker survive process death on its own'], answer=0,
         why='Hoisting gives the state one owner that can also validate it, save it or share it, and leaves the picker as a pure function of its inputs. Stateless composables still recompose when their inputs change.'),
  ])

# ------------------------------------------------------------------ 5
lesson(id='stability', slug='stability-and-skipping', title='Stability and skipping', min=6,
  sum='When Compose can skip a composable, stable types, and strong skipping mode.',
  body=[
    ('p', 'When a parent recomposes, Compose can **skip** a child whose parameters are unchanged. To trust that "unchanged" check, it needs to know the type is **stable**: its public properties cannot change without Compose being told.'),
    ('scene', 'skipping'),
    ('table', ['Stable', 'Not stable by default'], [
        ['Primitives, String, function types', 'List, Set, Map (interfaces that may be mutable)'],
        ['data classes with only val properties of stable types', 'Classes with var properties'],
        ['Types marked @Immutable or @Stable', 'Classes from modules not built with the Compose compiler'],
        ['kotlinx immutable collections (ImmutableList)', 'Java types and most third-party models'],
    ]),
    ('h', 'Strong skipping mode'),
    ('p', 'Since Kotlin 2.0.20 the Compose compiler enables **strong skipping** by default. Composables with unstable parameters can be skipped too: unstable parameters are compared by **instance** (`===`), stable ones with `equals`. Lambdas inside composables are remembered automatically.'),
    ('p', 'So the question becomes: does the parent pass the **same instance** each time? Creating a new list, a new lambda capturing unstable values, or a new object in the parent\'s body defeats skipping.'),
    ('code', '''@Composable
fun ProductScreen(product: Product, tags: List<String>) {
    val visibleTags = remember(tags) { tags.filter { it.isNotBlank() } }   // same instance until tags change
    Tags(visibleTags)
}''', 'Remember derived values so children get the same instance'),
    ('note', 'tip', 'Measure before you fix',
     'Turn on Compose compiler reports to see which parameters are unstable, and check recomposition counts in Layout Inspector. Fix the hot paths, not every class.'),
    ('note', 'interview', 'What does @Stable promise?',
     'That equals is consistent for the same instance, and that any change to a public property notifies Compose (usually because it is backed by snapshot state). @Immutable is the stronger promise that nothing changes after construction. Lying about either causes UI that does not update.'),
  ],
  takeaways=[
    'Unchanged, stable parameters let Compose skip a child.',
    'Strong skipping compares unstable parameters by instance.',
    'Do not create new lists or objects in a parent\'s body for its children.',
  ],
  checks=[
    dict(id='p-stab-1', kind='predict', diff='hard',
         q='Strong skipping is on (Kotlin 2.0.20+). ProductScreen recomposes because its own counter changed; product and tags did not change. What happens to Tags?',
         code='''@Composable
fun ProductScreen(product: Product, tags: List<String>) {
    var views by remember { mutableIntStateOf(0) }
    Text("Seen $views times")
    Tags(tags.filter { it.isNotBlank() })
}''',
         options=['Tags recomposes: filter() returns a new List instance every time',
                  'Tags is skipped: the contents are the same',
                  'Tags is skipped because strong skipping skips everything',
                  'It does not compile: List is unstable'], answer=0,
         why='List is unstable, so with strong skipping it is compared by instance. filter() builds a new list on every recomposition, so the instance is always different and Tags always recomposes. remember(tags) { tags.filter { ... } } keeps the same instance.'),
    dict(id='p-stab-2', kind='predict', diff='medium',
         q='Which of these parameter types does the Compose compiler treat as stable?',
         code='''data class A(val name: String, val price: Int)
data class B(var name: String)
data class C(val tags: List<String>)
class D(val ids: MutableList<Long>)''',
         options=['A only', 'A and C', 'A, B and C', 'All four'], answer=0,
         why='A has only val properties of stable types. B has a var, C holds a List (an interface that might be mutable) and D holds a MutableList, so the compiler cannot prove they never change. Mark C @Immutable, or use ImmutableList, if it really is immutable.'),
  ])

# ------------------------------------------------------------------ 6
lesson(id='effects', slug='side-effects', title='Side effects', min=6,
  sum='LaunchedEffect, DisposableEffect, rememberCoroutineScope and friends.',
  body=[
    ('p', 'A **side effect** is anything that escapes the composable: a network call, a listener registration, analytics. Composables run at unpredictable times, so effects go through APIs that tie them to the composition lifecycle.'),
    ('scene', 'effects'),
    ('table', ['API', 'Use it for'], [
        ['LaunchedEffect(key)', 'Suspend work tied to being on screen; restarts when the key changes'],
        ['rememberCoroutineScope()', 'Starting a coroutine from a callback, like a click'],
        ['DisposableEffect(key)', 'Register something and unregister it in onDispose'],
        ['SideEffect', 'Publishing Compose state to non-Compose code after each successful recomposition'],
        ['rememberUpdatedState(value)', 'Reading the latest value inside a long-running effect without restarting it'],
        ['produceState / snapshotFlow', 'Turning outside data into State, or State into a Flow'],
    ]),
    ('code', '''@Composable
fun LocationBadge(client: LocationClient) {
    var location by remember { mutableStateOf<Location?>(null) }
    DisposableEffect(client) {
        val listener = LocationListener { location = it }
        client.addListener(listener)
        onDispose { client.removeListener(listener) }
    }
    Text(location?.toString() ?: "Locating…")
}''', 'Register on enter, unregister on leave'),
    ('h', 'Keys decide restarts'),
    ('p', 'Pass as keys everything the effect depends on that should restart it. `LaunchedEffect(Unit)` runs once per time the composable enters the composition, so it will keep using the values it captured. For values that change but should not restart the effect, use `rememberUpdatedState`.'),
    ('code', '''@Composable
fun Splash(onTimeout: () -> Unit) {
    val currentOnTimeout by rememberUpdatedState(onTimeout)
    LaunchedEffect(Unit) {
        delay(2_000)
        currentOnTimeout()      // the latest lambda, not the first one
    }
}''', 'Run once, but call the newest callback'),
    ('note', 'interview', 'LaunchedEffect vs rememberCoroutineScope',
     'LaunchedEffect starts by itself when the composable enters (or its key changes) and is cancelled when it leaves. rememberCoroutineScope gives you a scope to launch from event handlers, like scrolling to the top when a button is clicked; its coroutines are cancelled when the composable leaves.'),
  ],
  takeaways=[
    'Never run side effects directly in a composable body.',
    'Keys restart an effect; leaving the composition cancels it.',
    'Use rememberUpdatedState for values a long effect should not restart on.',
  ],
  checks=[
    dict(id='p-eff-1', kind='predict', diff='hard',
         q='During the 3 seconds, the parent recomposes and passes a new onTimeout. Which lambda is called?',
         code='''@Composable
fun Banner(onTimeout: () -> Unit) {
    LaunchedEffect(Unit) {
        delay(3_000)
        onTimeout()
    }
}''',
         options=['The first onTimeout, captured when the effect started', 'The newest onTimeout', 'Both, one after the other', 'Neither: the effect restarts on recomposition'], answer=0,
         why='The key Unit never changes, so the effect is not restarted, and its coroutine still holds the lambda it captured at the start. Wrap it with rememberUpdatedState to call the latest one.'),
    dict(id='p-eff-2', kind='bug', diff='medium',
         q='This adds a new listener on every recomposition and never removes any. Which line is the problem?',
         code='''@Composable
fun BatteryBadge(monitor: BatteryMonitor) {
    var level by remember { mutableIntStateOf(100) }
    monitor.addListener { level = it }
    Text("$level%")
}''',
         answer=4,
         fix='''DisposableEffect(monitor) {
    val listener = BatteryListener { level = it }
    monitor.addListener(listener)
    onDispose { monitor.removeListener(listener) }
}''',
         why='Code in a composable body runs on every recomposition, and each new level recomposes, so listeners pile up and leak. DisposableEffect registers once per monitor and removes the listener when the composable leaves.'),
  ])

# ------------------------------------------------------------------ 7
lesson(id='derived', slug='derived-state-and-performance', title='derivedStateOf and performance', min=5,
  sum='Recomposing less: derived state, remember for expensive work, and avoiding backwards writes.',
  body=[
    ('p', 'Most Compose performance problems come from doing work in composition that should be done less often, or reading state in a place that recomposes more than it needs to.'),
    ('h', 'derivedStateOf'),
    ('p', 'Use it when a state changes **more often** than the result you need from it. The classic case is the scroll position: it changes constantly, but "should the button show?" changes rarely.'),
    ('scene', 'derived'),
    ('code', '''val listState = rememberLazyListState()
val showScrollToTop by remember {
    derivedStateOf { listState.firstVisibleItemIndex > 0 }
}''', 'Recompose when the answer changes, not on every scroll'),
    ('p', 'Do not use it when the result changes as often as the input: `derivedStateOf { "$first $last" }` only adds overhead. Use `remember(first, last) { }` for that.'),
    ('h', 'Expensive work: remember with keys'),
    ('code', '''val sorted = remember(contacts, sortOrder) {
    contacts.sortedWith(sortOrder.comparator)    // only when the inputs change
}''', 'Not on every recomposition'),
    ('h', 'Avoid backwards writes'),
    ('p', 'Writing to a state that was already read in the same composition invalidates it immediately, so Compose recomposes, writes again, and loops. Change state only in callbacks and effects.'),
    ('note', 'tip', 'Profile a release build',
     'Debug builds run Compose much slower. Judge performance in a release build with R8, add Baseline Profiles, and look at frame timing with Macrobenchmark or the JankStats library.'),
  ],
  takeaways=[
    'derivedStateOf: when the input changes more often than the result.',
    'remember(keys) for expensive calculations.',
    'Never write to state you just read in composition.',
  ],
  checks=[
    dict(id='p-der-1', kind='fix', diff='medium',
         q='This screen recomposes on every scroll step, even though the FAB only appears or disappears at the top. Which change fixes it?',
         code='''val listState = rememberLazyListState()
val showFab = listState.firstVisibleItemIndex > 0
Scaffold(floatingActionButton = { if (showFab) ScrollToTopFab(listState) }) {
    LazyColumn(state = listState) { /* ... */ }
}''',
         options=['val showFab by remember { derivedStateOf { listState.firstVisibleItemIndex > 0 } }',
                  'val showFab = remember { listState.firstVisibleItemIndex > 0 }',
                  'Move showFab into a LaunchedEffect',
                  'val showFab = remember(listState) { listState.firstVisibleItemIndex > 0 }'], answer=0,
         why='Reading firstVisibleItemIndex in the body subscribes the screen to every change of the index. derivedStateOf only notifies when the boolean flips. A plain remember computes it once and never updates.'),
    dict(id='p-der-2', kind='predict', diff='medium',
         q='What happens when this composable is shown?',
         code='''@Composable
fun SeenBadge() {
    var count by remember { mutableIntStateOf(0) }
    Text("Seen $count times")
    count++
}''',
         options=['It recomposes over and over: a backwards write', 'It shows "Seen 1 times" and stops', 'It shows "Seen 0 times" and stops', 'It throws IllegalStateException'], answer=0,
         why='The Text reads count, then the body writes to it, which invalidates the scope that just read it. Compose recomposes, writes again, and so on, every frame. Change state in callbacks or effects, not in the body.'),
  ])

# ------------------------------------------------------------------ 8
lesson(id='lazy', slug='lazy-lists', title='Lazy lists', min=5,
  sum='How LazyColumn works, keys, content types, and the nesting mistake.',
  body=[
    ('p', '`LazyColumn` and `LazyRow` are Compose\'s RecyclerView. They compose only the items that are visible (plus a few prefetched), and reuse the slots of items that scroll away.'),
    ('scene', 'lazy'),
    ('code', '''LazyColumn {
    items(
        items = products,
        key = { it.id },                    // identity: state follows the item
        contentType = { it.type }           // reuse slots between items of the same type
    ) { product ->
        ProductRow(product, Modifier.animateItem())
    }
}''', 'Keys and content types'),
    ('h', 'Why keys matter'),
    ('p', 'Without a key, an item\'s position is its identity. Insert at the top or re-sort, and remembered state (an expanded row, a text field) stays at the old position and ends up on a different item. With `key = { it.id }` it moves with the item, and `animateItem()` can animate the move.'),
    ('h', 'Do not nest scrolling in the same direction'),
    ('p', 'A `LazyColumn` inside a `Column` with `verticalScroll` gets an infinite height constraint and throws. Put the header and footer inside the LazyColumn as `item { }` instead.'),
    ('note', 'interview', 'LazyColumn vs Column with verticalScroll',
     'A scrolling Column composes and lays out every child up front, which is fine for a short form. LazyColumn composes only what is visible, so it is the choice for long or unbounded lists.'),
  ],
  takeaways=[
    'Lazy lists compose only visible items and reuse slots.',
    'Use stable keys so state and animations follow the item.',
    'Headers go inside the LazyColumn, not around it.',
  ],
  checks=[
    dict(id='p-lazy-1', kind='bug', diff='medium',
         q='This crashes with "Vertically scrollable component was measured with an infinity maximum height constraints". Which line should change?',
         code='''@Composable
fun ShopScreen(products: List<Product>) {
    Column(Modifier.verticalScroll(rememberScrollState())) {
        Header()
        LazyColumn {
            items(products, key = { it.id }) { ProductRow(it) }
        }
    }
}''',
         answer=3,
         fix='''LazyColumn {
    item { Header() }
    items(products, key = { it.id }) { ProductRow(it) }
}''',
         why='verticalScroll lets its children be as tall as they want, so the LazyColumn inside it has no height limit and cannot decide what is visible. Make the header the first item of the LazyColumn.'),
    dict(id='p-lazy-2', kind='predict', diff='easy',
         q='A LazyColumn has 10,000 products and the screen fits about 8 rows. Roughly how many ProductRow composables exist while the user is not scrolling?',
         code='''LazyColumn {
    items(products, key = { it.id }) { ProductRow(it) }
}''',
         options=['About 8 to 10: the visible rows plus a few prefetched', '10,000', 'Exactly 1', 'It depends on available memory'], answer=0,
         why='Lazy lists compose only what is on screen, plus a small number of items prefetched in the scroll direction. That is why a long list stays cheap.'),
  ])

# ------------------------------------------------------------------ 9
lesson(id='layout', slug='modifiers-and-layout', title='Modifiers and layout', min=5,
  sum='Why modifier order matters, and how Compose measures in a single pass.',
  body=[
    ('p', 'A modifier chain is applied **from the outside in**: each modifier wraps everything that comes after it. So the same modifiers in a different order give a different result.'),
    ('scene', 'modifiers'),
    ('code', '''Text(
    "Buy now",
    Modifier
        .clickable { onBuy() }     // the whole area, padding included, is tappable
        .padding(16.dp)
        .background(Green)         // only behind the text
)''', 'Read it top to bottom as outside to inside'),
    ('h', 'Constraints down, sizes up'),
    ('p', 'Layout works in one pass. A parent gives each child **constraints** (a minimum and maximum width and height), the child measures itself within them and reports a **size**, and the parent places it. Each element is measured only once, which keeps deep trees fast. Intrinsic measurements (`Modifier.height(IntrinsicSize.Min)`) are the exception, for cases like making two siblings the same height.'),
    ('code', '''@Composable
fun Overlap(content: @Composable () -> Unit) {
    Layout(content) { measurables, constraints ->
        val placeables = measurables.map { it.measure(constraints) }
        layout(constraints.maxWidth, placeables.maxOf { it.height }) {
            placeables.forEachIndexed { i, p -> p.placeRelative(x = i * 24.dp.roundToPx(), y = 0) }
        }
    }
}''', 'A custom layout: measure each child once, then place'),
    ('note', 'interview', 'Pass a Modifier parameter',
     'Reusable composables should take modifier: Modifier = Modifier as their first optional parameter and apply it to their root. Then callers control size, padding and placement without the component guessing.'),
  ],
  takeaways=[
    'Modifiers apply outside in; order changes the result.',
    'Constraints flow down, sizes flow up, in one pass.',
    'Expose a modifier parameter on reusable composables.',
  ],
  checks=[
    dict(id='p-lay-1', kind='predict', diff='easy',
         q='What does this draw?',
         code='''Box(
    Modifier
        .size(100.dp)
        .background(Color.Red)
        .padding(20.dp)
        .background(Color.Blue)
)''',
         options=['A 100 dp red square with a 60 dp blue square in the middle', 'A 100 dp blue square', 'A 140 dp red square with a 100 dp blue square', 'A 60 dp red square inside a blue one'], answer=0,
         why='Outside in: the box is 100 dp, red fills all of it, padding takes 20 dp from each side, and blue fills the remaining 60 dp.'),
    dict(id='p-lay-2', kind='predict', diff='easy',
         q='Which row has the larger tappable area?',
         code='''// Row 1
Row(Modifier.clickable { open() }.padding(16.dp)) { Text("Settings") }

// Row 2
Row(Modifier.padding(16.dp).clickable { open() }) { Text("Settings") }''',
         options=['Row 1: clickable wraps the padding too', 'Row 2', 'They are the same', 'Neither is clickable'], answer=0,
         why='In row 1, clickable comes first, so it wraps the padding and the whole area responds. In row 2, the padding is outside clickable, so only the inner part does. For touch targets, put clickable before padding.'),
  ])

# ------------------------------------------------------------------ 10
lesson(id='final', slug='interview-check', title='Interview check', min=10, final=True,
  sum='Interview-style code challenges and a scenario on Jetpack Compose.',
  body=[
    ('p', 'Six code challenges and one interview scenario on Jetpack Compose, from the Droidly challenge bank. Each answer shows why, and your score is saved with the course.'),
  ],
  takeaways=[], checks=[])
