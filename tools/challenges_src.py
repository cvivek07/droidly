"""Source for assets/challenges.json: code reading and debugging challenges, and interview scenarios with
follow-up steps. Used by the roadmap topic assessment (2 code challenges + 1 scenario of 3 steps = 5 graded
answers) and by Daily practice (one code challenge and one scenario a day, next to 3 open questions).

Kinds:
  output   "What does this print?"  code + options; run=True snippets are compiled and run by
           tools/build_challenges.py, which checks that the right option matches the real output.
  predict  "What happens?"  like output, for Android code that cannot run here (reasoned, not run).
  bug      "Which line ...?"  code lines; answer is the 1-based line number; fix shows the corrected code.
  fix      "Which fix is right?"  options are short fixes (may contain code).
  scenario a production problem in steps; each option has score 2 (strong), 1 (partly) or 0 (weak) and feedback;
           'next' is what the interviewer says before the following step.
"""

C = []
def ch(**k): C.append(k)

# ---------------------------------------------------------------- Kotlin
ch(id='c-kotlin-1', topic='kotlin', kind='output', diff='medium', run=True, ref='kotlin:1',
   q='What does this print?',
   code='''data class User(val name: String, val tags: MutableList<String>)

fun main() {
    val a = User("Asha", mutableListOf("android"))
    val b = a.copy()
    b.tags.add("kotlin")
    println(a.tags.size)
    println(a == b)
}''',
   options=['1\nfalse', '2\ntrue', '1\ntrue', '2\nfalse'], answer=1,
   why='copy() is shallow: a and b share the same MutableList, so adding to b.tags changes a.tags too. Data class equality compares the properties, and both point to the same list, so a == b is true.')
ch(id='c-kotlin-2', topic='kotlin', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''fun main() {
    val r = listOf(1, 2, 3, 4).asSequence()
        .map { println("map $it"); it * 2 }
        .filter { it > 4 }
        .first()
    println(r)
}''',
   options=['map 1\nmap 2\nmap 3\nmap 4\n6', 'map 1\nmap 2\nmap 3\n6', '6', 'map 3\n6'], answer=1,
   why='Sequences are lazy and process one element at a time through the whole chain. first() stops at the first match: 3 maps to 6, which passes the filter, so 4 is never mapped. With a List instead of a Sequence, all four would be mapped first.')
ch(id='c-kotlin-3', topic='kotlin', kind='bug', diff='medium',
   q='Creating a Profile crashes with UninitializedPropertyAccessException. Which line causes it?',
   code='''class Profile {
    lateinit var name: String
    val greeting = "Hi, $name"
}

val p = Profile()''',
   answer=3,
   why='Property initializers run in the constructor, in order. greeting reads name before anyone has set it, so the lateinit check throws.',
   fix='val greeting: String\n    get() = "Hi, $name"   // computed when read, after name is set')
ch(id='c-kotlin-4', topic='kotlin', kind='output', diff='easy', run=True,
   q='What does this print?',
   code='''fun len(s: String?) = s?.length ?: -1

fun main() {
    println(len(null) + len("ab"))
    val x: String? = "k"
    println(x?.let { it.uppercase() } ?: "none")
}''',
   options=['1\nK', '-1\nK', '2\nnone', '1\nk'], answer=0,
   why='len(null) is -1 (the Elvis default) and len("ab") is 2, so the sum is 1. x is not null, so let runs and returns "K"; the Elvis branch is not used.')
ch(id='s-kotlin-1', topic='kotlin', kind='scenario', diff='medium',
   title='A crash report from production',
   setup='Crash reports show NullPointerException in a Kotlin screen that reads `intent.getStringExtra("orderId")!!` and passes it to a repository. The team says "Kotlin is null safe, how is this possible?"',
   steps=[
    dict(q='What do you tell the team first?', options=[
      ('`!!` turns a nullable value into a crash. The extra can be missing (deep link, process restore, another caller), so the code should handle null explicitly.', 2, 'Right: `!!` is an explicit opt-out of null safety. Platform values like Intent extras are nullable for a reason.'),
      ('Kotlin null safety only works inside Kotlin files, so the bug must be in a Java library.', 0, 'The crash is in our own `!!`. Java interop matters, but here we asked for the crash.'),
      ('Add a try/catch around the screen so the NPE is logged instead of crashing.', 1, 'It stops the crash but hides the real problem and leaves the screen in a broken state.')]),
    dict(q='The extra is missing when the app is opened from an old notification. How do you fix the screen?', options=[
      ('Read it as `String?`, and if it is null show an error state or close the screen with a message, instead of continuing.', 2, 'Good: a missing id is a real case, so the UI has a planned answer for it.'),
      ('Default it to an empty string with `?: ""` and continue.', 0, 'The repository then looks up order "" and fails later, in a harder place to debug.'),
      ('Use `lateinit var orderId: String` and set it in onCreate.', 0, 'lateinit only moves the crash to the first read.')],
      next='Interviewer: "Other screens have the same pattern. How do you stop it coming back?"'),
    dict(q='How do you prevent this across the codebase?', options=[
      ('Typed navigation arguments (Safe Args or Navigation Compose typed routes) or a single `fromIntent()` parser that returns a nullable or sealed result, plus a lint or Detekt rule that flags `!!`.', 2, 'Strong: fix the pattern at the source and make the risky operator visible in review.'),
      ('Ask everyone to be careful with `!!` in code review.', 1, 'Helps, but without a check the pattern returns.'),
      ('Turn on `-Xno-param-assertions` so Kotlin stops adding null checks.', 0, 'That removes safety checks; it does not prevent the bug.')]),
   ])

# ---------------------------------------------------------------- Coroutines
ch(id='c-coroutines-1', topic='coroutines', kind='output', diff='easy', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    launch { delay(100); println("A") }
    launch { println("B") }
    println("C")
}''',
   options=['A\nB\nC', 'B\nC\nA', 'C\nB\nA', 'C\nA\nB'], answer=2,
   why='launch only schedules the coroutine. runBlocking keeps running its own body first, so "C" prints first. Then the second launch runs ("B"), and "A" prints after its 100 ms delay.')
ch(id='c-coroutines-2', topic='coroutines', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch {
        try {
            repeat(5) { i -> println("tick $i"); delay(100) }
        } finally {
            println("cleanup")
        }
    }
    delay(250)
    job.cancelAndJoin()
    println("done")
}''',
   options=['tick 0\ntick 1\ntick 2\ncleanup\ndone', 'tick 0\ntick 1\ntick 2\ndone', 'tick 0\ntick 1\ntick 2\ntick 3\ntick 4\ncleanup\ndone', 'tick 0\ntick 1\ncleanup\ndone'], answer=0,
   why='Ticks print at 0, 100 and 200 ms. At 250 ms the job is cancelled while suspended in delay, which throws CancellationException, so the finally block runs before cancelAndJoin returns.')
ch(id='c-coroutines-3', topic='coroutines', kind='bug', diff='easy',
   q='Which line makes this search keep running after the user leaves the screen?',
   code='''class SearchViewModel(private val repo: Repo) : ViewModel() {
    fun search(q: String) {
        GlobalScope.launch {
            val result = repo.search(q)
            _state.value = result
        }
    }
}''',
   answer=3,
   why='GlobalScope is not tied to the ViewModel, so the work is never cancelled when the screen goes away and it can update state that nobody observes.',
   fix='viewModelScope.launch {   // cancelled in onCleared()\n    _state.value = repo.search(q)\n}')
ch(id='c-coroutines-4', topic='coroutines', kind='fix', diff='hard',
   q='This function swallows cancellation, so a cancelled screen keeps working. Which fix is right?',
   code='''suspend fun refresh() {
    try {
        api.fetch()
    } catch (e: Exception) {
        log(e)
    }
}''',
   options=['catch (e: Exception) { if (e is CancellationException) throw e; log(e) }',
            'Replace try/catch with runCatching { api.fetch() }.onFailure { log(it) }',
            'Wrap the body in withContext(NonCancellable) { ... }',
            'Catch Throwable instead of Exception'], answer=0,
   why='CancellationException is how cancellation travels. Catching Exception (or using runCatching) also catches it, so the coroutine carries on. Rethrow it and handle only real errors. NonCancellable makes it worse.')
ch(id='s-coroutines-1', topic='coroutines', kind='scenario', diff='hard',
   title='The dashboard loads slowly',
   setup='A dashboard needs profile, orders and offers from three APIs. Today the ViewModel calls them one after the other: about 2.4 seconds in total.',
   steps=[
    dict(q='How do you make it faster?', options=[
      ('Start all three in parallel with async inside coroutineScope (or viewModelScope) and await them together.', 2, 'Right: independent calls should run concurrently; total time becomes the slowest call, not the sum.'),
      ('Move each call to Dispatchers.IO.', 1, 'Network calls with Retrofit already suspend without blocking; changing the dispatcher does not make sequential calls parallel.'),
      ('Use three GlobalScope.launch blocks.', 0, 'Parallel, but unstructured: nothing cancels them when the screen goes away and errors are lost.')],
      next='Interviewer: "Offers is flaky and fails about 5% of the time. Right now that fails the whole dashboard."'),
    dict(q='How should the screen behave when offers fails?', options=[
      ('Profile and orders still show. Load offers with its own error handling (supervisorScope or try/catch around that call) and show a small retry for that section.', 2, 'Good: one optional section should not take down the screen. Structured concurrency still cancels everything if the user leaves.'),
      ('Retry the whole dashboard until all three succeed.', 0, 'The user waits on the least important call.'),
      ('Catch everything at the top and show a generic error.', 1, 'Better than crashing, but it hides two good results because of one bad one.')],
      next='Interviewer: "The user pulls to refresh twice quickly. What happens?"'),
    dict(q='How do you handle repeated refreshes?', options=[
      ('Keep the refresh Job and cancel the previous one before starting a new one (or ignore taps while one is running), so old results can never overwrite new ones.', 2, 'Right: one refresh at a time, newest wins, no out-of-order state.'),
      ('Let both run; the last one to finish wins.', 0, 'The older request can finish last and overwrite newer data.'),
      ('Disable pull-to-refresh entirely.', 1, 'Avoids the race but removes a feature users expect.')]),
   ])

# ---------------------------------------------------------------- Flows
ch(id='c-flows-1', topic='flows', kind='output', diff='hard', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val state = MutableStateFlow(0)
    val job = launch { state.collect { println("got $it") } }
    delay(10)
    state.value = 1
    state.value = 1
    state.value = 2
    delay(10)
    job.cancel()
}''',
   options=['got 0\ngot 1\ngot 1\ngot 2', 'got 0\ngot 1\ngot 2', 'got 0\ngot 2', 'got 2'], answer=2,
   why='StateFlow is conflated and skips equal values. The three assignments happen without suspending, so by the time the collector runs again the value is already 2. Collectors see the latest state, not every change.')
ch(id='c-flows-2', topic='flows', kind='output', diff='easy', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

val numbers = flow {
    println("start")
    emit(1)
    emit(2)
}

fun main() = runBlocking {
    numbers.collect { println(it) }
    println(numbers.first())
}''',
   options=['start\n1\n2\n1', 'start\n1\n2\nstart\n1', '1\n2\n1', 'start\n1\n2\nstart\n1\n2'], answer=1,
   why='A flow { } builder is cold: the block runs again for every collector. first() starts it again and cancels it after the first value, so 2 is not emitted the second time.')
ch(id='c-flows-3', topic='flows', kind='bug', diff='medium',
   q='This Fragment keeps updating its UI in the background and after its view is gone. Which line is the problem?',
   code='''override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
    lifecycleScope.launch {
        viewModel.state.collect { render(it) }
    }
}''',
   answer=2,
   why='lifecycleScope follows the Fragment, which outlives its view on the back stack, and collect keeps running while the app is in the background.',
   fix='viewLifecycleOwner.lifecycleScope.launch {\n    viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {\n        viewModel.state.collect { render(it) }\n    }\n}')
ch(id='c-flows-4', topic='flows', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    flowOf(1, 2, 3)
        .map { if (it == 2) error("boom") else it }
        .catch { println("caught"); emit(-1) }
        .collect { println(it) }
}''',
   options=['1\ncaught\n-1\n3', '1\ncaught\n-1', 'caught\n-1', '1\n3'], answer=1,
   why='catch handles exceptions from upstream and can emit a fallback, but the upstream flow has already failed, so 3 never comes. catch does not resume the flow.')
ch(id='s-flows-1', topic='flows', kind='scenario', diff='hard',
   title='Search as you type',
   setup='A search screen calls the API on every keystroke. Users typing "android jetpack" fire 15 requests, and sometimes older results replace newer ones.',
   steps=[
    dict(q='How do you model the query in the ViewModel?', options=[
      ('Keep the query in a MutableStateFlow, then debounce(300), distinctUntilChanged() and flatMapLatest { repo.search(it) } into the results.', 2, 'Right: debounce cuts requests, and flatMapLatest cancels the old search when a new query arrives, so stale results can never win.'),
      ('Launch a coroutine per keystroke and cancel nothing.', 0, 'That is the current bug: 15 requests and a race.'),
      ('Use flatMapMerge so all searches run in parallel.', 0, 'Merge keeps every old search running; stale results still arrive.')],
      next='Interviewer: "Now an empty query should show recent searches, and errors should not kill the stream."'),
    dict(q='Where do you handle errors?', options=[
      ('Inside flatMapLatest, around each search: catch and emit an error state for that query, so the outer query flow keeps working.', 2, 'Good: a catch at the end would end the whole stream after the first error.'),
      ('Add one catch at the end of the chain.', 0, 'The first network error completes the flow and search stops working until the screen is recreated.'),
      ('Wrap collect in try/catch in the Fragment.', 1, 'You see the error, but the upstream flow is still finished.')],
      next='Interviewer: "How does the UI get this, and survive rotation?"'),
    dict(q='How do you expose it to the UI?', options=[
      ('stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), initial) and collect with collectAsStateWithLifecycle or repeatOnLifecycle.', 2, 'Right: one shared upstream, kept for 5 seconds across rotation, stopped in the background.'),
      ('Expose the cold flow and let each collector run its own search.', 0, 'Every collector, and every rotation, starts the pipeline again.'),
      ('shareIn with SharingStarted.Eagerly and replay = 0.', 1, 'Shared, but runs forever and new collectors miss the current results.')]),
   ])

# ---------------------------------------------------------------- Compose
ch(id='c-compose-1', topic='compose', kind='bug', diff='easy',
   q='The count goes back to 0 on every recomposition. Which line is wrong?',
   code='''@Composable
fun Counter() {
    var count by mutableStateOf(0)
    Button(onClick = { count++ }) {
        Text("Clicked $count")
    }
}''',
   answer=3,
   why='Without remember, a new state object with value 0 is created every time Counter recomposes.',
   fix='var count by remember { mutableStateOf(0) }   // or rememberSaveable to survive rotation')
ch(id='c-compose-2', topic='compose', kind='bug', diff='medium',
   q='The profile request fires again and again. Which line causes it?',
   code='''@Composable
fun ProfileScreen(vm: ProfileViewModel) {
    vm.loadProfile()
    val state by vm.state.collectAsStateWithLifecycle()
    ProfileContent(state)
}''',
   answer=3,
   why='A composable can run many times. Calling loadProfile() directly in the body runs it on every recomposition, and each new state triggers another one.',
   fix='LaunchedEffect(Unit) { vm.loadProfile() }   // or start loading in the ViewModel\'s init')
ch(id='c-compose-3', topic='compose', kind='fix', diff='medium',
   q='After the list is re-sorted, the wrong rows show as expanded. Which change fixes it?',
   code='''LazyColumn {
    items(orders) { order ->
        var expanded by remember { mutableStateOf(false) }
        OrderRow(order, expanded) { expanded = !expanded }
    }
}''',
   options=['items(orders, key = { it.id }) { ... }', 'Use rememberSaveable instead of remember', 'Replace LazyColumn with Column + verticalScroll', 'Sort the list inside the LazyColumn block'], answer=0,
   why='Without a key, remembered state is tied to the position. A stable key ties it to the item, so it moves with the order when the list changes.')
ch(id='c-compose-4', topic='compose', kind='bug', diff='medium',
   q='Opening a second user from the same screen still shows the first user. Which line is wrong?',
   code='''@Composable
fun UserScreen(userId: String, vm: UserViewModel) {
    LaunchedEffect(Unit) {
        vm.load(userId)
    }
    UserContent(vm.state.collectAsStateWithLifecycle().value)
}''',
   answer=3,
   why='The effect key is Unit, so it runs once and never again when userId changes.',
   fix='LaunchedEffect(userId) { vm.load(userId) }')
ch(id='s-compose-1', topic='compose', kind='scenario', diff='hard',
   title='A janky feed',
   setup='A Compose feed of 500 cards stutters while scrolling on mid-range phones. Each card shows an image, a title, a like button and a relative time ("5 min ago").',
   steps=[
    dict(q='Where do you start?', options=[
      ('Measure first: Layout Inspector recomposition counts and a Macrobenchmark or System Trace of scrolling, on a release build.', 2, 'Right: debug builds are much slower in Compose, and counts show which composables recompose too often.'),
      ('Add remember around every composable.', 0, 'Guessing; remember is for state and objects, not a general speed-up.'),
      ('Switch the feed back to RecyclerView.', 1, 'Can work, but it is a rewrite before you know the cause.')],
      next='Interviewer: "Recomposition counts show every visible card recomposes once a second."'),
    dict(q='What is the likely cause?', options=[
      ('Each card reads a clock state for "5 min ago" (or receives a new unstable object every tick), so the whole card recomposes. Read the time in a small child composable, or update it less often.', 2, 'Good: keep fast-changing state as low in the tree as possible, so only the text recomposes.'),
      ('The images are too large.', 1, 'Large images hurt, but they do not cause a recomposition every second.'),
      ('LazyColumn always recomposes visible items every second.', 0, 'It does not; something is changing.')],
      next='Interviewer: "Cards also recompose when the user likes one item."'),
    dict(q='How do you stop unrelated cards recomposing?', options=[
      ('Pass stable inputs: immutable UI models (or kotlinx immutable lists), stable keys in items(), and a lambda that does not capture changing state, so Compose can skip unchanged cards.', 2, 'Right: skipping depends on stable, equal parameters; keys keep item identity.'),
      ('Rebuild the whole list in the ViewModel on every like.', 0, 'That makes every card a new object, the cause of the problem.'),
      ('Wrap each card in key(Random.nextInt()) { }', 0, 'A random key destroys and recreates every card.')]),
   ])

# ---------------------------------------------------------------- Android fundamentals
ch(id='c-android-1', topic='android', kind='bug', diff='medium',
   q='This Fragment leaks its whole view hierarchy while it is on the back stack. Which line is wrong?',
   code='''class FeedFragment : Fragment(R.layout.feed) {
    private var binding: FeedBinding? = null

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        binding = FeedBinding.bind(view)
    }

    override fun onDestroy() {
        binding = null
        super.onDestroy()
    }
}''',
   answer=8,
   why='On the back stack the Fragment instance lives on, but its view is destroyed. Clearing the binding in onDestroy keeps the dead views in memory until the Fragment itself goes.',
   fix='override fun onDestroyView() {\n    binding = null\n    super.onDestroyView()\n}')
ch(id='c-android-2', topic='android', kind='predict', diff='medium',
   q='Activity A opens Activity B, which fully covers it. In what order do the callbacks run?',
   code='''// A is resumed. It calls:
startActivity(Intent(this, B::class.java))''',
   options=['A.onPause → B.onCreate → B.onStart → B.onResume → A.onStop',
            'A.onPause → A.onStop → B.onCreate → B.onStart → B.onResume',
            'B.onCreate → B.onStart → B.onResume → A.onPause → A.onStop',
            'A.onStop → B.onCreate → B.onResume'], answer=0,
   why='A is paused first, then B is created and resumed, and only when B is visible does A stop. That is why heavy work in onPause delays the next screen.')
ch(id='c-android-3', topic='android', kind='bug', diff='easy',
   q='Which line should change so this cache can never leak an Activity?',
   code='''object ImageCache {
    private lateinit var context: Context
    fun init(c: Context) { context = c }
}

// MainActivity.onCreate
ImageCache.init(this)''',
   answer=3,
   why='An object lives as long as the process. Storing whatever Context it is given keeps an Activity (and its views) alive after it is destroyed.',
   fix='fun init(c: Context) { context = c.applicationContext }')
ch(id='c-android-4', topic='android', kind='fix', diff='medium',
   q='Rotating the screen crashes with TransactionTooLargeException. What is the right fix?',
   code='''override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    outState.putParcelableArrayList("orders", ArrayList(orders))   // ~2,000 orders
}''',
   options=['Keep the list in a ViewModel (and Room); save only small state such as the query and selected id',
            'Make Order Parcelable instead of Serializable',
            'Add android:configChanges="orientation|screenSize" to stop recreation',
            'Compress the list to JSON before putting it in the Bundle'], answer=0,
   why='The saved state Bundle goes through Binder, which is limited to about 1 MB per process. Large data belongs in the ViewModel or on disk; the Bundle is for the minimum needed to rebuild the screen.')
ch(id='s-android-1', topic='android', kind='scenario', diff='hard',
   title='Lost form after a phone call',
   setup='Users fill a long checkout form, take a phone call, come back, and the form is empty. QA cannot reproduce it on their test phone.',
   steps=[
    dict(q='What is the most likely cause?', options=[
      ('The process was killed in the background (low memory). The ViewModel did not survive, and the form state was not saved in SavedStateHandle or the saved Bundle.', 2, 'Right: rotation keeps the ViewModel, process death does not. Test phones with lots of RAM rarely show it.'),
      ('The Activity was rotated during the call.', 1, 'Rotation recreates the Activity, but the ViewModel survives it.'),
      ('A bug in the phone app.', 0, 'The behaviour is ours: we did not save state for process death.')],
      next='Interviewer: "How do you reproduce it reliably?"'),
    dict(q='How do you reproduce it?', options=[
      ('Put the app in the background and run `adb shell am kill <package>` (or enable "Don\'t keep activities"), then return to it from Recents.', 2, 'Right: am kill on a backgrounded app simulates the system reclaiming it.'),
      ('Force stop the app from Settings, then open it again.', 0, 'Force stop clears the task and saved state, so it is not the same path.'),
      ('Rotate the phone ten times.', 0, 'That tests configuration changes, not process death.')],
      next='Interviewer: "Fix it. Which data goes where?"'),
    dict(q='How do you fix it?', options=[
      ('Keep field values in the ViewModel backed by SavedStateHandle (small values only), and save drafts that must not be lost, such as the address, to Room or DataStore.', 2, 'Good: small UI state in SavedStateHandle, important user input persisted on disk.'),
      ('Store the whole form object in a companion object.', 0, 'Static fields die with the process too.'),
      ('Save everything in onSaveInstanceState as a big JSON string.', 1, 'Works for small forms, but it is easy to exceed the Bundle size limit.')]),
   ])

# ---------------------------------------------------------------- Architecture
ch(id='c-architecture-1', topic='architecture', kind='bug', diff='easy',
   q='Which line breaks the ViewModel\'s job and can leak the screen?',
   code='''class CartViewModel : ViewModel() {
    var adapter: CartAdapter? = null

    fun refresh(items: List<Item>) {
        adapter?.submitList(items)
    }
}''',
   answer=2,
   why='A ViewModel outlives the Activity on rotation. Holding an adapter (which references views and Context) leaks the old screen and mixes UI code into the ViewModel.',
   fix='private val _items = MutableStateFlow<List<Item>>(emptyList())\nval items: StateFlow<List<Item>> = _items.asStateFlow()   // the UI submits it to its adapter')
ch(id='c-architecture-2', topic='architecture', kind='fix', diff='medium',
   q='After editing a price, the list still shows the old one. The repository returns network data, while edits are written to Room. What is the right fix?',
   code='''fun products(): Flow<List<Product>> = flow { emit(api.products()) }

suspend fun updatePrice(id: String, price: Int) = dao.updatePrice(id, price)''',
   options=['Make Room the single source of truth: the UI observes dao.products(); refresh and edits both write to Room',
            'After every edit, call api.products() again',
            'Keep a map of edited prices in the ViewModel and patch the list',
            'Show a loading spinner after edits'], answer=0,
   why='Two sources of truth disagree. When the UI reads from one place (Room) and every change flows into it, edits and refreshes show up automatically.')
ch(id='c-architecture-3', topic='architecture', kind='bug', diff='medium',
   q='Which line lets the UI change the state directly and break unidirectional data flow?',
   code='''class LoginViewModel : ViewModel() {
    val state = MutableStateFlow(LoginState())

    fun submit(email: String, password: String) { /* ... */ }
}''',
   answer=2,
   why='A public MutableStateFlow lets any screen write state, so changes no longer go through the ViewModel\'s functions.',
   fix='private val _state = MutableStateFlow(LoginState())\nval state: StateFlow<LoginState> = _state.asStateFlow()')
ch(id='c-architecture-4', topic='architecture', kind='fix', diff='hard',
   q='The "navigate to success" event fires again after rotation. Which approach fixes it?',
   code='''data class PayState(val loading: Boolean = false, val navigateToSuccess: Boolean = false)

// Screen
if (state.navigateToSuccess) navController.navigate("success")''',
   options=['Clear the flag through the ViewModel once the screen has navigated (state is consumed), or send it as an event through a Channel collected in repeatOnLifecycle',
            'Use a SharedFlow with replay = 1 for the event',
            'Add a 300 ms delay before navigating',
            'Move navigation into the repository'], answer=0,
   why='State is kept and re-read after rotation, so a one-off action stored as state must be marked as handled. SharedFlow with replay = 1 replays it again.')
ch(id='s-architecture-1', topic='architecture', kind='scenario', diff='hard',
   title='A 40-screen app nobody wants to touch',
   setup='Your team owns a 40-screen app in one module. Activities call Retrofit directly, builds take 6 minutes and every change breaks something else.',
   steps=[
    dict(q='What do you do first?', options=[
      ('Pick one feature, add tests around it, and move it to ViewModel + repository behind interfaces. Show the result, then repeat feature by feature.', 2, 'Right: incremental, measurable, and it never stops the product.'),
      ('Propose a full rewrite in Compose and Clean Architecture over the next quarter.', 0, 'Big-bang rewrites stall delivery and rarely finish.'),
      ('Add a DI framework everywhere first.', 1, 'Useful later, but on its own it does not separate the layers.')],
      next='Interviewer: "Product wants a new payments feature in this mess next month."'),
    dict(q='How do you build the new feature?', options=[
      ('As its own feature module with a clear API (a navigation entry and a small interface), depending only on core modules, so it never reaches into old code directly.', 2, 'Good: new code starts clean and builds faster, without waiting for the old code to be fixed.'),
      ('Inside the old module, following the existing patterns for consistency.', 0, 'Adds more code to the part you want to shrink.'),
      ('In a separate app.', 0, 'Splits the product without a real reason.')],
      next='Interviewer: "How do you show leadership this is working?"'),
    dict(q='What do you measure?', options=[
      ('Build time, crash-free rate and test coverage of the migrated features, plus how long a typical change takes to ship, before and after.', 2, 'Right: tie the architecture work to numbers the business cares about.'),
      ('Number of classes moved.', 0, 'Activity, not outcome.'),
      ('Developer happiness survey only.', 1, 'Worth having, but it does not convince on its own.')]),
   ])

# ---------------------------------------------------------------- Dependency injection
ch(id='c-di-1', topic='di', kind='bug', diff='easy',
   q='This does not compile with Hilt. Which line is wrong?',
   code='''@AndroidEntryPoint
class PlayerActivity : AppCompatActivity() {
    @Inject private lateinit var player: Player
}''',
   answer=3,
   why='Hilt (Dagger) sets injected fields from generated code, so they cannot be private.',
   fix='@Inject lateinit var player: Player')
ch(id='c-di-2', topic='di', kind='fix', diff='medium',
   q='Each ViewModel gets a new repository, so its in-memory cache is always empty. What fixes it?',
   code='''class ProductRepository @Inject constructor(private val api: Api) {
    private val cache = mutableMapOf<String, Product>()
}''',
   options=['Annotate it @Singleton (bound in SingletonComponent)', 'Annotate it @ViewModelScoped', 'Annotate it @Reusable', 'Make cache a companion object'], answer=0,
   why='Without a scope Hilt creates a new instance for every injection. @Singleton gives one instance for the app. @Reusable may still create several, and @ViewModelScoped is one per ViewModel.')
ch(id='c-di-3', topic='di', kind='bug', diff='medium',
   q='Hilt fails to build this graph. Which line is the problem?',
   code='''@Singleton
class Analytics @Inject constructor(
    @ActivityContext private val context: Context
)''',
   answer=3,
   why='A singleton lives in SingletonComponent, where there is no Activity. Even if there were, keeping it would leak the Activity.',
   fix='@ApplicationContext private val context: Context')
ch(id='c-di-4', topic='di', kind='fix', diff='medium',
   q='Hilt says "Repo cannot be provided without an @Provides-annotated method." What is the cleanest fix?',
   code='''interface Repo
class RepoImpl @Inject constructor(private val api: Api) : Repo

class HomeViewModel @Inject constructor(private val repo: Repo)''',
   options=['@Module @InstallIn(SingletonComponent::class) abstract class RepoModule { @Binds abstract fun bind(impl: RepoImpl): Repo }',
            'Add @Inject to the Repo interface',
            '@Provides fun repo(): Repo = RepoImpl(Api())',
            'Change HomeViewModel to take RepoImpl'], answer=0,
   why='Hilt can build RepoImpl, but it does not know RepoImpl is the Repo to use. @Binds tells it, without writing the construction by hand.')
ch(id='s-di-1', topic='di', kind='scenario', diff='medium',
   title='Tests that hit the real server',
   setup='UI tests for checkout are flaky because they call the real payment API. The ViewModel creates its repository with `PaymentRepo(RetrofitClient.api)`.',
   steps=[
    dict(q='What do you change first?', options=[
      ('Inject the repository (constructor injection with Hilt) behind an interface, so tests can provide a fake.', 2, 'Right: the ViewModel should not create its own dependencies.'),
      ('Add a global flag IS_TEST that makes the repository return fake data.', 0, 'Test logic leaks into production code.'),
      ('Mock Retrofit with a static mock in every test.', 1, 'Possible, but brittle and it keeps the hard-coded construction.')],
      next='Interviewer: "Now how do the UI tests swap it?"'),
    dict(q='How do UI tests use a fake?', options=[
      ('@HiltAndroidTest with @TestInstallIn (or @UninstallModules + a test module) binding a FakePaymentRepo, and HiltTestApplication in the test runner.', 2, 'Right: Hilt replaces the binding for tests only.'),
      ('Change the production module to check BuildConfig.DEBUG.', 0, 'Debug builds are not test builds; users of debug builds get fakes.'),
      ('Start a local server for every test.', 1, 'Useful for networking tests, but slower and more setup than a fake for UI tests.')],
      next='Interviewer: "The fake must also return errors for some tests."'),
    dict(q='How do you design the fake?', options=[
      ('A small FakePaymentRepo with settable results (success, declined, timeout) that each test sets up, plus a few contract tests run against both fake and real repositories.', 2, 'Good: tests stay readable, and contract tests stop the fake drifting from reality.'),
      ('Random failures in the fake, 10% of the time.', 0, 'Flaky by design.'),
      ('Copy production code into the fake.', 0, 'Then it has the same dependencies and bugs.')]),
   ])

# ---------------------------------------------------------------- Networking
ch(id='c-networking-1', topic='networking', kind='bug', diff='medium',
   q='Which line wastes a connection pool and threads on every call?',
   code='''suspend fun fetch(url: String): String {
    val client = OkHttpClient()
    val request = Request.Builder().url(url).build()
    return client.newCall(request).execute().body!!.string()
}''',
   answer=2,
   why='Every OkHttpClient has its own connection pool and thread pools. Creating one per call loses connection reuse (new TCP and TLS handshakes every time) and wastes memory.',
   fix='// one shared client for the app, injected\nclass Http @Inject constructor(private val client: OkHttpClient)')
ch(id='c-networking-2', topic='networking', kind='predict', diff='easy',
   q='The server answers 404. What does the call do?',
   code='''interface Api {
    @GET("users/{id}")
    suspend fun getUser(@Path("id") id: String): User
}

val user = api.getUser("42")''',
   options=['It throws HttpException (code 404)', 'It returns null', 'It returns an empty User', 'It returns a Response with code 404'], answer=0,
   why='When a suspend function returns the body type directly, Retrofit throws HttpException for non-2xx responses. Return Response<User> if you want to read the code yourself.')
ch(id='c-networking-3', topic='networking', kind='fix', diff='hard',
   q='The access token expires and 10 requests get 401 at once. Each one refreshes the token, and they overwrite each other. What is the right fix?',
   code='''class AuthInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val res = chain.proceed(withToken(chain.request()))
        if (res.code == 401) { tokens.refreshBlocking() }
        return res
    }
}''',
   options=['Use an Authenticator that refreshes under a lock: the first request refreshes, the others wait and retry with the new token if it changed',
            'Retry every request three times',
            'Refresh the token before every request',
            'Increase the token lifetime on the server'], answer=0,
   why='Only one refresh should run. An OkHttp Authenticator is called for 401s; a lock plus a check ("did someone already refresh?") gives single-flight refresh.')
ch(id='c-networking-4', topic='networking', kind='bug', diff='easy',
   q='In a release build, which line leaks tokens and personal data into the logs?',
   code='''val logging = HttpLoggingInterceptor().apply {
    level = HttpLoggingInterceptor.Level.BODY
}
val client = OkHttpClient.Builder()
    .addInterceptor(logging)
    .build()''',
   answer=2,
   why='BODY logs headers and bodies, including Authorization headers and user data, in every build.',
   fix='level = if (BuildConfig.DEBUG) Level.BODY else Level.NONE\nredactHeader("Authorization")')
ch(id='s-networking-1', topic='networking', kind='scenario', diff='hard',
   title='Orders fail on the metro',
   setup='Users on unstable mobile networks report "Something went wrong" when placing orders, and some get charged twice.',
   steps=[
    dict(q='What is happening with the double charges?', options=[
      ('The request reached the server but the response was lost; the app (or OkHttp retry) sent it again, and the server treated it as a new order.', 2, 'Right: on mobile, "no response" does not mean "not processed".'),
      ('The user tapped the button twice.', 1, 'Possible, and worth fixing, but it does not explain charges after a network error.'),
      ('The payment provider has a bug.', 0, 'Retries without idempotency cause this on our side.')],
      next='Interviewer: "How do you make retries safe?"'),
    dict(q='How do you make retries safe?', options=[
      ('Send an idempotency key (one per checkout attempt, kept until it succeeds). The server returns the first result for repeated keys, so retries never create a second order.', 2, 'Right: idempotent writes make retrying safe.'),
      ('Never retry POST requests.', 1, 'Avoids duplicates but leaves users stuck on bad networks.'),
      ('Add a 5-second delay before each retry.', 0, 'Delays do not stop duplicates.')],
      next='Interviewer: "And what does the user see while the network is bad?"'),
    dict(q='What should the user see?', options=[
      ('A pending state: "Confirming your order". The app checks the order status with the same key until it gets an answer, and never shows a failure it is not sure of.', 2, 'Good: honest status plus a way to find out the real result.'),
      ('"Payment failed, try again".', 0, 'Wrong when it may have succeeded; that is how the double charges happened.'),
      ('A spinner until the network returns.', 1, 'Better than a false failure, but it can spin forever with no explanation.')]),
   ])

# ---------------------------------------------------------------- Storage
ch(id='c-storage-1', topic='storage', kind='bug', diff='easy',
   q='Room throws "Cannot access database on the main thread". Which line triggers it?',
   code='''@Dao
interface NoteDao {
    @Query("SELECT * FROM notes")
    fun all(): List<Note>
}

// Activity.onCreate
val notes = db.noteDao().all()''',
   answer=8,
   why='A plain (non-suspend) DAO function runs on the calling thread, and Room refuses main-thread queries by default.',
   fix='@Query("SELECT * FROM notes")\nfun all(): Flow<List<Note>>   // or suspend fun, called from a coroutine')
ch(id='c-storage-2', topic='storage', kind='fix', diff='medium',
   q='You added a column to Note and bumped the database to version 3. Users updating from version 2 crash on launch. What is the right fix?',
   code='''@Database(entities = [Note::class], version = 3)
abstract class AppDb : RoomDatabase()''',
   options=['Add Migration(2, 3) that runs ALTER TABLE notes ADD COLUMN ... and pass it to addMigrations()',
            'Call fallbackToDestructiveMigration()',
            'Set exportSchema = false',
            'Ask users to reinstall the app'], answer=0,
   why='Room needs a path from every old version. A migration keeps the data; destructive fallback deletes it. (AutoMigration can also generate simple ones like an added column.)')
ch(id='c-storage-3', topic='storage', kind='predict', diff='easy',
   q='The UI collects dao.observeNotes(). You insert a note. What does the collector receive?',
   code='''@Query("SELECT * FROM notes ORDER BY created DESC")
fun observeNotes(): Flow<List<Note>>

dao.insert(Note(title = "New"))''',
   options=['A new emission with the full, updated list', 'Only the new note', 'Nothing until the screen is reopened', 'An exception: the Flow completes after the first list'], answer=0,
   why='Room tracks the tables a query reads and re-runs it after a write to them, so the Flow emits the whole new result.')
ch(id='c-storage-4', topic='storage', kind='bug', diff='easy',
   q='The token is never saved. Which line is wrong?',
   code='''fun saveToken(prefs: SharedPreferences, token: String) {
    prefs.edit().putString("token", token)
}''',
   answer=2,
   why='edit() returns an Editor; nothing is written until apply() or commit(). (Prefer DataStore for new code, and encrypt secrets.)',
   fix='prefs.edit().putString("token", token).apply()   // or prefs.edit { putString("token", token) }')
ch(id='s-storage-1', topic='storage', kind='scenario', diff='hard',
   title='An offline-first notes app',
   setup='A notes app must work fully offline and sync when online. Users edit the same note on a phone and a tablet.',
   steps=[
    dict(q='Where does the UI read notes from?', options=[
      ('Always from Room. Sync writes into Room; the UI observes Room Flows.', 2, 'Right: one source of truth that works offline.'),
      ('From the API when online and Room when offline.', 0, 'Two sources of truth: the UI jumps between them and edits get lost.'),
      ('From an in-memory cache in the ViewModel.', 0, 'Gone on process death and not shared between screens.')],
      next='Interviewer: "A user edits offline. How do the edits reach the server?"'),
    dict(q='How do offline edits sync?', options=[
      ('Save the edit and a pending-change row in one Room transaction, then a WorkManager job with a network constraint uploads pending changes and clears them.', 2, 'Good: nothing is lost, and sync runs even if the app is closed.'),
      ('Call the API in the ViewModel when the network returns.', 0, 'Lost if the user leaves the screen or the app is killed.'),
      ('Upload the whole database every hour.', 1, 'Works for tiny data, wasteful and conflict-prone otherwise.')],
      next='Interviewer: "Phone and tablet both changed the same note offline."'),
    dict(q='How do you handle the conflict?', options=[
      ('Keep a version (or updated-at plus device id) per note. The server detects the conflict; for notes, keep both versions and let the user pick, or merge per field.', 2, 'Right: conflicts are detected explicitly and nothing is silently lost.'),
      ('Last write wins, silently.', 1, 'Simple and sometimes acceptable, but it silently drops one user\'s edits.'),
      ('Block editing on the second device.', 0, 'Breaks the offline promise.')]),
   ])

# ---------------------------------------------------------------- Performance
ch(id='c-performance-1', topic='performance', kind='bug', diff='easy',
   q='This custom view causes jank during animation. Which line is the problem?',
   code='''class Chart(context: Context) : View(context) {
    override fun onDraw(canvas: Canvas) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        canvas.drawCircle(50f, 50f, 40f, paint)
    }
}''',
   answer=3,
   why='onDraw can run 60 to 120 times a second. Allocating there creates garbage every frame and triggers GC pauses.',
   fix='private val paint = Paint(Paint.ANTI_ALIAS_FLAG)   // created once, reused in onDraw')
ch(id='c-performance-2', topic='performance', kind='bug', diff='easy',
   q='Every update flashes the whole list and resets animations. Which line should change?',
   code='''fun update(newItems: List<Item>) {
    items = newItems
    notifyDataSetChanged()
}''',
   answer=3,
   why='notifyDataSetChanged() tells RecyclerView everything changed, so it rebinds every row and cannot animate.',
   fix='// ListAdapter with a DiffUtil.ItemCallback\nadapter.submitList(newItems)')
ch(id='c-performance-3', topic='performance', kind='predict', diff='medium',
   q='The user presses Back one second after the splash screen opens. What happens?',
   code='''class SplashActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Handler(Looper.getMainLooper()).postDelayed({
            startActivity(Intent(this, MainActivity::class.java))
        }, 3000)
    }
}''',
   options=['MainActivity still opens two seconds later, and the destroyed SplashActivity is kept in memory until then',
            'Nothing: the Handler is cancelled with the Activity',
            'The app crashes because the Activity is destroyed',
            'MainActivity opens immediately'], answer=0,
   why='The posted Runnable holds the Activity and is not tied to its lifecycle. Remove callbacks in onDestroy, use lifecycleScope with delay, or better, the SplashScreen API.')
ch(id='c-performance-4', topic='performance', kind='fix', diff='medium',
   q='Application.onCreate takes 900 ms: analytics, crash reporting, an image cache and a remote config fetch. What is the best first fix?',
   code='''class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Crash.init(this); Analytics.init(this)
        ImageCache.warmUp(this); RemoteConfig.fetchBlocking()
    }
}''',
   options=['Keep only crash reporting at startup; initialise the rest lazily or after the first frame (App Startup, background work), and add a Baseline Profile',
            'Move all four to one background thread at startup',
            'Show the splash screen for longer',
            'Increase android:largeHeap'], answer=0,
   why='Cold start pays for everything in Application.onCreate. Only what the first screen needs should run there; the rest can wait. A Baseline Profile also cuts code loading time.')
ch(id='s-performance-1', topic='performance', kind='scenario', diff='hard',
   title='Cold start got 40% slower',
   setup='After the last release, cold start went from 1.2 s to 1.7 s (P50) according to Android vitals. Nobody knows which change caused it.',
   steps=[
    dict(q='How do you find the cause?', options=[
      ('Reproduce with Macrobenchmark StartupTimingMetric on the old and new release builds, then capture a system trace (Perfetto) of the slow start and compare.', 2, 'Right: measure on release builds, compare versions, then trace to see where the time goes.'),
      ('Read the commit list and guess.', 0, 'Slow and unreliable with dozens of changes.'),
      ('Add log timestamps around onCreate in a debug build.', 1, 'Some signal, but debug builds are far slower than release and hide the real cost.')],
      next='Interviewer: "The trace shows 300 ms in a new SDK initialised from a ContentProvider."'),
    dict(q='What do you do about the SDK?', options=[
      ('Remove its auto-init ContentProvider (manifest merger or App Startup) and initialise it lazily or after the first frame, if its features allow that.', 2, 'Good: many SDKs auto-init through providers; you control when they start.'),
      ('Ask the vendor to fix it and wait.', 1, 'Worth reporting, but you can fix the timing today.'),
      ('Move the whole app start to a background thread.', 0, 'UI work must stay on the main thread.')],
      next='Interviewer: "How do you stop this happening again?"'),
    dict(q='How do you prevent regressions?', options=[
      ('Run a startup Macrobenchmark in CI on a real device or Firebase Test Lab and fail the build when it regresses past a budget; keep the Baseline Profile up to date.', 2, 'Right: an automated budget catches regressions before users do.'),
      ('Check Android vitals every month.', 1, 'Useful, but you only learn after users are affected.'),
      ('Forbid new SDKs.', 0, 'Not realistic, and slow code can come from anywhere.')]),
   ])

# ---------------------------------------------------------------- Build tools
ch(id='c-buildtools-1', topic='buildtools', kind='fix', diff='medium',
   q='The app module fails with "Cannot access class retrofit2.Retrofit". :core declares implementation(libs.retrofit) and exposes a function that returns Retrofit. What is the right fix?',
   code='''// :core
fun createRetrofit(): Retrofit = Retrofit.Builder()...build()

// :app
val retrofit = createRetrofit()''',
   options=['Use api(libs.retrofit) in :core, or better, stop exposing Retrofit and return your own interface',
            'Add implementation(libs.retrofit) to every module',
            'Use compileOnly(libs.retrofit) in :core',
            'Clean the project and rebuild'], answer=0,
   why='implementation keeps a dependency internal to the module. If its types appear in your public API, consumers need it too: use api, or hide it behind your own type.')
ch(id='c-buildtools-2', topic='buildtools', kind='fix', diff='hard',
   q='Only in release builds, users parsed with Gson have null names. What is the right fix?',
   code='''buildTypes {
    release {
        isMinifyEnabled = true
        proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
    }
}
// data class User(val name: String)  parsed with Gson''',
   options=['Keep the model fields: add @SerializedName to each field or a -keep rule for the models (or move to a codegen library like kotlinx.serialization or Moshi codegen)',
            'Set isMinifyEnabled = false for release',
            'Make name nullable',
            'Use a lateinit var for name'], answer=0,
   why='R8 renames fields, and Gson matches JSON keys by field name through reflection. Keep the names, or use a serialization library that generates code.')
ch(id='c-buildtools-3', topic='buildtools', kind='predict', diff='medium',
   q='minSdk is 24. This runs on an Android 9 (API 28) phone. What happens?',
   code='''// minSdk 24, compileSdk 35
fun thumbnail(context: Context, uri: Uri): Bitmap =
    context.contentResolver.loadThumbnail(uri, Size(96, 96), null)   // added in API 29''',
   options=['It crashes at runtime with NoSuchMethodError on loadThumbnail; lint flags the call (NewApi) at build time',
            'It compiles but silently returns null on old devices',
            'The build fails because minSdk is lower than 29',
            'Android backports the method automatically'], answer=0,
   why='Calls are checked by lint (NewApi), not by the compiler. On an older device the method does not exist, so it throws. Guard with if (Build.VERSION.SDK_INT >= 29) and a fallback.')
ch(id='c-buildtools-4', topic='buildtools', kind='fix', diff='medium',
   q='A one-line change in :core makes 40 modules recompile and takes 2 minutes. What helps most?',
   code='''// :core build.gradle.kts
dependencies {
    api(libs.retrofit); api(libs.room); api(libs.coroutines)
}
// 40 feature modules depend on :core''',
   options=['Split :core into smaller modules, use implementation instead of api where possible, and turn on the build and configuration caches',
            'Increase org.gradle.jvmargs to 8 GB',
            'Merge all modules into one',
            'Disable Kotlin incremental compilation'], answer=0,
   why='Changes to a module\'s ABI recompile everything that depends on it, and api leaks dependencies to all consumers. Smaller modules and implementation limit how much is rebuilt; caches reuse work.')
ch(id='s-buildtools-1', topic='buildtools', kind='scenario', diff='medium',
   title='The release build is broken',
   setup='Debug builds work. The release APK crashes at launch with ClassNotFoundException in a class loaded by name from a library.',
   steps=[
    dict(q='What is the most likely cause?', options=[
      ('R8 removed or renamed a class that is only used through reflection or by name, so it looked unused.', 2, 'Right: minification only happens in release, and reflection hides usages from R8.'),
      ('The debug and release signing keys differ.', 0, 'Signing does not remove classes.'),
      ('Release builds use a different minSdk.', 1, 'Possible in a custom setup, but not the usual cause of ClassNotFoundException.')],
      next='Interviewer: "How do you confirm it?"'),
    dict(q='How do you confirm it?', options=[
      ('Check R8\'s usage.txt (removed code) and mapping.txt for the class, or reproduce with minify on in a debug-like build.', 2, 'Right: R8 writes exactly what it removed and renamed.'),
      ('Add log statements everywhere.', 0, 'The class is gone before any log runs.'),
      ('Turn off minification permanently.', 1, 'Confirms it, but ships a bigger, slower app.')],
      next='Interviewer: "Fix it so it does not come back with the next library update."'),
    dict(q='How do you fix it properly?', options=[
      ('Add a narrow -keep rule for that class (or use the library\'s consumer rules), and run an automated smoke test on the minified release build in CI.', 2, 'Good: precise rule plus a check that catches it next time.'),
      ('-keep class ** { *; }', 0, 'Disables shrinking for everything.'),
      ('-dontwarn for the library.', 0, 'Hides warnings; the class is still removed.')]),
   ])

# ================================================================ more code challenges (24 Dec 2026)
# The assessment is 5 code challenges + a 3-step scenario = 8 answers, so each topic has 6 to rotate.

ch(id='c-kotlin-5', topic='kotlin', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''sealed interface Shape
data class Circle(val r: Int) : Shape
data class Square(val side: Int) : Shape

fun area(s: Shape) = when (s) {
    is Circle -> 3 * s.r * s.r
    is Square -> s.side * s.side
}

fun main() {
    val shapes = listOf(Circle(1), Square(2), Circle(2))
    println(shapes.sumOf { area(it) })
    println(shapes.groupBy { it::class.simpleName }.mapValues { it.value.size })
}''',
   options=['19\n{Circle=2, Square=1}', '19\n{Square=1, Circle=2}', '15\n{Circle=2, Square=1}', '19\n{Circle=1, Square=1, Circle=1}'], answer=0,
   why='Areas are 3, 4 and 12, which sum to 19. groupBy keeps the order in which keys first appear, so Circle comes before Square. The when needs no else branch because the sealed interface is exhaustive.')
ch(id='c-kotlin-6', topic='kotlin', kind='output', diff='hard', run=True,
   q='What does this print?',
   code='''fun main() {
    val a = "kotlin"
    val b = StringBuilder("kot").append("lin").toString()
    println(a == b)
    println(a === b)
    val x: Int? = 1000
    val y: Int? = 1000
    println(x == y)
}''',
   options=['true\nfalse\ntrue', 'true\ntrue\ntrue', 'false\nfalse\ntrue', 'true\nfalse\nfalse'], answer=0,
   why='== calls equals(), so both string and boxed Int comparisons are true. === compares references: b is a new String object built at runtime, so it is a different instance from the literal "kotlin".')

ch(id='c-coroutines-5', topic='coroutines', kind='output', diff='hard', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    try {
        coroutineScope {
            launch { delay(50); println("A") }
            launch { delay(10); throw IllegalStateException("boom") }
        }
    } catch (e: IllegalStateException) {
        println("caught ${e.message}")
    }
    println("end")
}''',
   options=['caught boom\nend', 'A\ncaught boom\nend', 'caught boom\nA\nend', 'A\nend'], answer=0,
   why='In coroutineScope a failing child cancels its siblings, so "A" never prints. coroutineScope then rethrows the exception, which the try/catch around it can handle.')
ch(id='c-coroutines-6', topic='coroutines', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*

suspend fun price(): Int { delay(100); return 40 }
suspend fun tax(): Int { delay(100); return 2 }

fun main() = runBlocking {
    val start = System.currentTimeMillis()
    val p = async { price() }
    val t = async { tax() }
    val total = p.await() + t.await()
    val took = System.currentTimeMillis() - start
    println(total)
    println(if (took < 180) "parallel" else "sequential")
}''',
   options=['42\nparallel', '42\nsequential', '40\nparallel', 'It does not compile'], answer=0,
   why='Both async blocks start immediately, so the two 100 ms delays overlap and the total takes about 100 ms. Calling price() and tax() directly one after the other would take about 200 ms.')

ch(id='c-flows-5', topic='flows', kind='output', diff='medium', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val names = flowOf("a", "b")
    val counts = flowOf(1, 2, 3)
    names.zip(counts) { n, c -> "$n$c" }.collect { println(it) }
}''',
   options=['a1\nb2', 'a1\nb2\nb3', 'a1\na2\na3\nb1\nb2\nb3', 'a3\nb3'], answer=0,
   why='zip pairs items one to one and stops when the shorter flow ends, so 3 is never used. combine would instead emit with the latest value of each flow.')
ch(id='c-flows-6', topic='flows', kind='output', diff='hard', run=True,
   q='What does this print?',
   code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val events = MutableSharedFlow<Int>()
    events.emit(1)
    val job = launch { events.collect { println("got $it") } }
    delay(10)
    events.emit(2)
    delay(10)
    job.cancel()
}''',
   options=['got 2', 'got 1\ngot 2', 'got 1', 'Nothing: emit suspends forever'], answer=0,
   why='A MutableSharedFlow with no replay drops values when nobody is collecting, so 1 is lost (emit returns at once with no subscribers). Only 2 reaches the collector. Use replay or a StateFlow if late collectors need a value.')

ch(id='c-compose-5', topic='compose', kind='bug', diff='medium',
   q='The search box loses what the user typed when the phone rotates. Which line should change?',
   code='''@Composable
fun SearchBar(onSearch: (String) -> Unit) {
    var query by remember { mutableStateOf("") }
    TextField(
        value = query,
        onValueChange = { query = it },
        trailingIcon = { IconButton(onClick = { onSearch(query) }) { Icon(Icons.Default.Search, null) } }
    )
}''',
   answer=3,
   why='remember keeps state across recompositions, but not when the Activity is recreated. rememberSaveable stores it in the saved instance state.',
   fix='var query by rememberSaveable { mutableStateOf("") }   // or keep it in the ViewModel')
ch(id='c-compose-6', topic='compose', kind='fix', diff='hard',
   q='Scrolling a list of 1,000 items is janky. Each row computes a formatted price from a list on every recomposition. What is the best fix?',
   code='''@Composable
fun CartRow(item: CartItem, rates: List<Rate>) {
    val price = formatPrice(item.amount, rates.first { it.code == item.currency })
    Text("${item.name}: $price")
}''',
   options=['Do the formatting once in the ViewModel and pass a ready UI model (or wrap it in remember(item, rates) { ... })',
            'Wrap the row in key(item.id) { }',
            'Use Column with verticalScroll instead of LazyColumn',
            'Mark CartRow with @NonRestartableComposable'], answer=0,
   why='Work in the body of a composable runs again on every recomposition. Precompute it outside the UI, or cache it with remember keyed on its inputs; also make sure the inputs are stable so unchanged rows can be skipped.')

ch(id='c-android-5', topic='android', kind='bug', diff='medium',
   q='This broadcast receiver crashes on Android 14 when the app registers it. Which line is the problem?',
   code='''class PlayerActivity : AppCompatActivity() {
    private val receiver = HeadsetReceiver()

    override fun onStart() {
        super.onStart()
        registerReceiver(receiver, IntentFilter("com.app.ACTION_PAUSE"))
    }
}''',
   answer=6,
   why='From Android 14 (target SDK 34), receivers registered at runtime for non-system broadcasts must say whether other apps can send to them, or registration throws a SecurityException.',
   fix='ContextCompat.registerReceiver(this, receiver, IntentFilter("com.app.ACTION_PAUSE"), ContextCompat.RECEIVER_NOT_EXPORTED)\n// and unregisterReceiver(receiver) in onStop()')
ch(id='c-android-6', topic='android', kind='predict', diff='medium',
   q='The user opens this screen, presses Home, and the system later kills the process. They come back from Recents. What do they see?',
   code='''class EditorActivity : AppCompatActivity() {
    private val vm: EditorViewModel by viewModels()   // holds draft text in a plain var

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.editor)
    }
}''',
   options=['The EditorActivity is recreated, but the draft in the ViewModel is gone (the EditText may restore its own text if it has an id)',
            'Exactly the state they left, because ViewModels survive process death',
            'The app restarts on the launcher screen',
            'A crash, because the ViewModel was destroyed'], answer=0,
   why='Process death destroys the ViewModel. The system recreates the Activity with its saved Bundle, so views with ids restore some state, but anything only in the ViewModel is lost unless it uses SavedStateHandle or disk.')

ch(id='c-architecture-5', topic='architecture', kind='bug', diff='medium',
   q='Which line pulls Android resources into the domain layer?',
   code='''class GetGreetingUseCase(private val repo: UserRepository) {
    operator fun invoke(context: Context): String {
        val name = repo.currentName()
        return context.getString(R.string.greeting, name)
    }
}''',
   answer=4,
   why='The domain layer now needs a Context and Android resources, so it cannot be unit-tested on the JVM and mixes UI text into business logic.',
   fix='// return data, let the UI format it\noperator fun invoke(): Greeting = Greeting(repo.currentName())\n// UI: stringResource(R.string.greeting, greeting.name)')
ch(id='c-architecture-6', topic='architecture', kind='fix', diff='medium',
   q='Two screens both need the cart total and show different numbers because each ViewModel computes it its own way. What is the right fix?',
   code='''// CartViewModel
val total = items.sumOf { it.price * it.qty }
// CheckoutViewModel
val total = items.sumOf { it.price } - discount''',
   options=['Move the rule into one place (a domain use case or the repository) that both ViewModels call',
            'Copy CartViewModel\'s formula into CheckoutViewModel',
            'Share one ViewModel between both screens with a global singleton',
            'Compute the total in the Composable that shows it'], answer=0,
   why='Business rules belong in one tested place below the UI. Both screens then read the same answer, and changing the rule changes it everywhere.')

ch(id='c-di-5', topic='di', kind='predict', diff='medium',
   q='How many instances of SessionStore exist after two screens inject it?',
   code='''@Module
@InstallIn(SingletonComponent::class)
object StoreModule {
    @Provides
    fun store(@ApplicationContext c: Context): SessionStore = SessionStore(c)
}''',
   options=['Two: @Provides without a scope annotation creates a new instance for each injection',
            'One: modules installed in SingletonComponent always create singletons',
            'One per Activity',
            'None until the first screen is destroyed'], answer=0,
   why='InstallIn decides where a binding is available, not how many times it is created. Add @Singleton to the @Provides function to get one shared instance.')
ch(id='c-di-6', topic='di', kind='bug', diff='medium',
   q='Hilt cannot create this ViewModel. Which line is missing something?',
   code='''class ProfileViewModel @Inject constructor(
    private val repo: ProfileRepository
) : ViewModel()

@AndroidEntryPoint
class ProfileFragment : Fragment() {
    private val vm: ProfileViewModel by viewModels()
}''',
   answer=1,
   why='Hilt only builds ViewModels annotated with @HiltViewModel. Without it, by viewModels() falls back to the default factory, which needs a no-argument constructor.',
   fix='@HiltViewModel\nclass ProfileViewModel @Inject constructor(\n    private val repo: ProfileRepository\n) : ViewModel()')

ch(id='c-networking-5', topic='networking', kind='fix', diff='medium',
   q='Users on slow networks wait 2 minutes before seeing an error. What should you change?',
   code='''val client = OkHttpClient.Builder()
    .build()   // default timeouts''',
   options=['Set connect, read and write timeouts (for example 10 to 20 s) and a callTimeout for the whole call, then show a retry state',
            'Increase the timeouts so slow requests can finish',
            'Retry automatically forever until it works',
            'Switch from OkHttp to HttpURLConnection'], answer=0,
   why='OkHttp has 10 second defaults per phase, but a slow body or retries can stretch a call far longer. callTimeout caps the whole call, so the UI can fail fast and offer a retry.')
ch(id='c-networking-6', topic='networking', kind='bug', diff='hard',
   q='After this interceptor runs, callers get an empty response body. Which line is the problem?',
   code='''class LogInterceptor : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val response = chain.proceed(chain.request())
        Log.d("HTTP", response.body?.string() ?: "")
        return response
    }
}''',
   answer=4,
   why='A response body is a one-shot stream. Reading it with string() consumes it, so the caller gets an empty or closed body.',
   fix='val peek = response.peekBody(1_000_000)   // copies up to 1 MB without consuming\nLog.d("HTTP", peek.string())')

ch(id='c-storage-5', topic='storage', kind='predict', diff='medium',
   q='Two writes run at the same time from different coroutines. What ends up stored?',
   code='''val Context.store by preferencesDataStore("settings")
val COUNT = intPreferencesKey("count")

suspend fun increment(ctx: Context) = ctx.store.edit { prefs ->
    prefs[COUNT] = (prefs[COUNT] ?: 0) + 1
}
// increment() called twice at once, starting from 0''',
   options=['2: DataStore runs edit blocks one at a time, as a transaction',
            '1: the second write overwrites the first',
            'An exception: concurrent edits are not allowed',
            'It depends on the thread they run on'], answer=0,
   why='DataStore serialises edit calls and each block reads the latest data, so read-modify-write updates are safe. SharedPreferences gives no such guarantee.')
ch(id='c-storage-6', topic='storage', kind='fix', diff='hard',
   q='Saving an order and its 30 line items takes 600 ms and sometimes leaves an order without items after a crash. What is the right fix?',
   code='''suspend fun save(order: Order, items: List<Item>) {
    dao.insertOrder(order)
    items.forEach { dao.insertItem(it) }
}''',
   options=['Do it in one transaction (@Transaction on a DAO method, or db.withTransaction { }) and insert the items as a list',
            'Run each insert on its own background thread',
            'Insert the items first, then the order',
            'Call dao.insertItem with a delay between each one'], answer=0,
   why='One transaction makes the writes all-or-nothing and is much faster, because SQLite commits once instead of 31 times.')

ch(id='c-performance-5', topic='performance', kind='bug', diff='medium',
   q='This screen leaks every time the user opens and closes it. Which line causes the leak?',
   code='''class MapActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        LocationTracker.listeners.add { loc -> showOnMap(loc) }
    }
}

object LocationTracker { val listeners = mutableListOf<(Location) -> Unit>() }''',
   answer=4,
   why='The lambda calls showOnMap, so it captures the Activity. A static list keeps it forever, and the listener is never removed.',
   fix='private val listener: (Location) -> Unit = { showOnMap(it) }\noverride fun onStart() { super.onStart(); LocationTracker.listeners.add(listener) }\noverride fun onStop() { LocationTracker.listeners.remove(listener); super.onStop() }')
ch(id='c-performance-6', topic='performance', kind='fix', diff='medium',
   q='A feed of 200 photos uses 900 MB and crashes with OutOfMemoryError on older phones. What is the best fix?',
   code='''val bitmap = BitmapFactory.decodeFile(photo.path)   // 4000 x 3000 photo
imageView.setImageBitmap(bitmap)   // shown at 360 x 270''',
   options=['Decode at the size it is shown (inSampleSize, or let Coil or Glide downsample and cache), and reuse memory with an LRU cache',
            'Add android:largeHeap="true"',
            'Call System.gc() after each image',
            'Convert every photo to PNG'], answer=0,
   why='A 4000 x 3000 ARGB bitmap is about 48 MB in memory, no matter how small it looks. Decoding at the display size cuts that by more than 100 times.')

ch(id='c-buildtools-5', topic='buildtools', kind='fix', diff='medium',
   q='Two modules ask for different versions of OkHttp and the build picks one silently. What keeps versions consistent across 20 modules?',
   code='''// :feature-a
implementation("com.squareup.okhttp3:okhttp:4.10.0")
// :feature-b
implementation("com.squareup.okhttp3:okhttp:4.12.0")''',
   options=['A version catalog (libs.versions.toml) used by every module, plus a BOM (okhttp-bom) where the library offers one',
            'Copy the version string into each module by hand',
            'Use the + dynamic version: okhttp:4.+',
            'Exclude OkHttp from one of the modules'], answer=0,
   why='Gradle resolves conflicts to the highest version, which can surprise you. One catalog keeps every module on the same declared version; dynamic versions make builds unreproducible.')
ch(id='c-buildtools-6', topic='buildtools', kind='predict', diff='medium',
   q='What does the debug build of this app use?',
   code='''android {
    defaultConfig { buildConfigField("String", "API_URL", "\\"https://api.app.com\\"") }
    buildTypes {
        debug { buildConfigField("String", "API_URL", "\\"https://staging.app.com\\"") }
    }
    productFlavors {
        create("demo") { dimension = "mode" }
    }
}''',
   options=['https://staging.app.com: the build type overrides the value from defaultConfig',
            'https://api.app.com: defaultConfig always wins',
            'A build error: the field is defined twice',
            'Whichever value Gradle reads last at runtime'], answer=0,
   why='Values merge from defaultConfig, then flavors, then the build type, and later ones override earlier ones. The debug build type sets its own API_URL.')

# ---------------------------------------------------------------- RecyclerView (for the RecyclerView course's interview check)
ch(id='c-recyclerview-1', topic='recyclerview', kind='bug', diff='medium',
   q='After a new item is inserted at the top with notifyItemInserted(0), tapping a row opens the wrong item. Which line is the problem?',
   code='''override fun onBindViewHolder(holder: ProductVH, position: Int) {
    val product = products[position]
    holder.title.text = product.title
    holder.itemView.setOnClickListener { onClick(products[position]) }
}''',
   answer=4,
   fix='''// in the ViewHolder's init block, once per ViewHolder
itemView.setOnClickListener {
    val pos = bindingAdapterPosition
    if (pos != RecyclerView.NO_POSITION) onClick(products[pos])
}''',
   why='The lambda captures the position from the last bind. notifyItemInserted shifts rows without rebinding them, so the captured number is now one off. Read bindingAdapterPosition when the click happens, and set the listener once in the ViewHolder instead of on every bind.')
ch(id='c-recyclerview-2', topic='recyclerview', kind='fix', diff='easy',
   q='Checking the task in row 1 also shows a checked box on row 13 after scrolling. Which fix is right?',
   code='''override fun onBindViewHolder(holder: TaskVH, position: Int) {
    val task = tasks[position]
    holder.title.text = task.title
    holder.check.setOnCheckedChangeListener { _, checked -> onToggle(task.id, checked) }
}''',
   options=['Set holder.check.setOnCheckedChangeListener(null), then holder.check.isChecked = task.done, then set the listener again, in every bind',
            'Call setIsRecyclable(false) on every ViewHolder',
            'Call notifyDataSetChanged() after every toggle',
            'Increase setItemViewCacheSize so views are not reused'],
   answer=0,
   why='Views are reused, so a CheckBox keeps whatever state it had for its last item. Every bind must set the state from the model. Clearing the listener first stops the new isChecked from firing the old item\'s callback. The other options hide the bug or kill recycling.')
ch(id='c-recyclerview-3', topic='recyclerview', kind='predict', diff='easy',
   q='One item\'s price changed and the code calls notifyDataSetChanged(). What happens?',
   code='''fun onPriceChanged(index: Int, price: Money) {
    items[index] = items[index].copy(price = price)
    adapter.notifyDataSetChanged()
}''',
   options=['Every visible row is rebound and there are no item animations; with no stable ids, all ViewHolders are treated as invalid',
            'Only the changed row is rebound, with a change animation',
            'Nothing happens until the user scrolls',
            'The RecyclerView is recreated from scratch, including its LayoutManager'],
   answer=0,
   why='notifyDataSetChanged tells RecyclerView "anything may have changed". It cannot animate or keep the work small, so it rebinds everything on screen. notifyItemChanged(index), or better ListAdapter with DiffUtil, updates just the row that changed.')
ch(id='c-recyclerview-4', topic='recyclerview', kind='fix', diff='medium',
   q='Items are added, but the list never updates. Which fix is right?',
   code='''private val current = mutableListOf<Message>()

fun onNewMessage(m: Message) {
    current.add(m)
    adapter.submitList(current)      // adapter is a ListAdapter
}''',
   options=['Submit a new list each time: adapter.submitList(current.toList()), or keep an immutable List in the ViewModel and replace it',
            'Call adapter.notifyDataSetChanged() after submitList',
            'Make the DiffUtil callback always return false',
            'Call submitList(null) before every submitList(current)'],
   answer=0,
   why='ListAdapter ignores submitList when it gets the same list instance it already has, and diffing a list that was mutated in place compares it with itself. Pass a new list. notifyDataSetChanged and submitList(null) work around it at the cost of animations and extra work.')
ch(id='c-recyclerview-5', topic='recyclerview', kind='bug', diff='medium',
   q='Editing a product\'s name makes its row disappear and reappear instead of updating in place. Which line is wrong?',
   code='''object ProductDiff : DiffUtil.ItemCallback<Product>() {
    override fun areItemsTheSame(old: Product, new: Product) = old == new
    override fun areContentsTheSame(old: Product, new: Product) = old == new
}''',
   answer=2,
   fix='''override fun areItemsTheSame(old: Product, new: Product) = old.id == new.id''',
   why='areItemsTheSame asks "is this the same item?", which is about identity, so compare ids. Comparing every field makes an edited item look like a different one, so DiffUtil removes the old row and inserts a new one. areContentsTheSame is where full equality belongs.')
ch(id='c-recyclerview-6', topic='recyclerview', kind='fix', diff='hard',
   q='A home screen has a vertical list of 20 horizontal carousels. Scrolling stutters every time a new carousel comes on screen. Which change helps most?',
   code='''class CarouselVH(val binding: RowCarouselBinding) : RecyclerView.ViewHolder(binding.root) {
    fun bind(row: Carousel) {
        binding.inner.layoutManager = LinearLayoutManager(binding.root.context, HORIZONTAL, false)
        binding.inner.adapter = CardAdapter(row.cards)
    }
}''',
   options=['Share one RecycledViewPool across the inner RecyclerViews, set the LayoutManager and adapter once in the ViewHolder, submit new data in bind, and set initialPrefetchItemCount',
            'Replace the inner RecyclerViews with LinearLayouts that inflate every card',
            'Call setHasFixedSize(false) on the outer list',
            'Disable the item animator on the outer list'],
   answer=0,
   why='Each new carousel creates its own adapter, LayoutManager and card ViewHolders from scratch, and each inner list has a private pool. A shared pool lets cards be reused across carousels, reusing the adapter avoids rebuilding it on every bind, and initialPrefetchItemCount lets the inner cards be prefetched before the row appears.')
ch(id='s-recyclerview-1', topic='recyclerview', kind='scenario', diff='hard',
   title='The chat screen jumps',
   setup='Users say the chat screen flickers and jumps when a message arrives: every bubble flashes, images reload, and the list scrolls back to the bottom while they are reading older messages.',
   steps=[
    dict(q='What do you look at first?', options=[
      ('How updates reach the adapter: if each new message calls notifyDataSetChanged, move to ListAdapter with a DiffUtil callback that compares message ids.', 2, 'Right: a full refresh rebinds every bubble and kills animations. DiffUtil turns one new message into one insert.'),
      ('Increase setItemViewCacheSize(100) so views are not rebound.', 1, 'Can hide some rebinds, but costs memory and does not fix how updates are sent.'),
      ('Replace the RecyclerView with a ScrollView and a LinearLayout.', 0, 'That builds every message at once and gets slower as the chat grows.')]),
    dict(q='Inserts are fine now, but images in other bubbles still flicker when their read receipts update. Why, and what do you do?', options=[
      ('The whole bubble is rebound for a small change. Return a payload from getChangePayload and update only the receipt in onBindViewHolder(holder, position, payloads), and let the image loader skip identical requests.', 2, 'Good: partial binds leave the image view alone, and Coil or Glide keep the same request on screen.'),
      ('Turn off the item animator so changes are instant.', 1, 'Removes the crossfade but the image is still reloaded on every receipt update.'),
      ('Load images synchronously in onBindViewHolder so they are ready before drawing.', 0, 'That blocks the main thread on every bind.')],
      next='Interviewer: "Last thing: the list jumps to the bottom while I am reading old messages."'),
    dict(q='How should new messages scroll the list?', options=[
      ('Check before submitting whether the last item is visible; submit with a commit callback and scroll to the end only if the user was already at the bottom, otherwise show a "new messages" chip.', 2, 'Strong: respects what the user is doing and scrolls only after the diff is applied.'),
      ('Always call scrollToPosition(itemCount - 1) after submitList.', 1, 'Fine for a sender\'s own message, but it yanks readers away from older messages, and may run before the diff is applied.'),
      ('Recreate the adapter for each new message so the position resets.', 0, 'Throws away all ViewHolders and the scroll position every time.')]),
   ])
