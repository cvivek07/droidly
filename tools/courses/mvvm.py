"""Short course: MVVM and app architecture for interviews (built by tools/build_courses.py). Block format: see coroutines.py."""

COURSE = {
    'id': 'mvvm',
    'slug': 'mvvm-architecture',
    'name': 'MVVM and App Architecture',
    'short': 'MVVM',
    'title': 'MVVM and Android Architecture Course for Interviews',
    'desc': 'A free short course on MVVM for Android interviews: layers, ViewModel, UI state, one-off events, repositories, use cases, MVI and testing.',
    'h1': 'MVVM and App Architecture',
    'intro': 'Ten short lessons on how a modern Android app is structured: the layers, the ViewModel, UI state, one-off events, the repository as the single source of truth, use cases, MVVM vs MVI, and testing. Animations show how data and events move, and every lesson ends with a quick check.',
    'level': 'SDE 1 to SDE 3',
    'cover': '/assets/img/home/course-mvvm.webp',
    'scenes_js': 'course-anim-mvvm.js',
    'final': {'topics': {'architecture': 6}, 'code': '6 code challenges on architecture'},
    'practice': ('/android-architecture-interview-questions', 'Practise architecture questions'),
    'topic_name': 'Android architecture',
    'more': [('/concept_mvvm', 'The full MVVM lesson'), ('/android-architecture-interview-questions', 'Android architecture interview questions'), ('/hilt-dagger-interview-questions', 'Hilt and Dagger interview questions')],
    'outcomes': [
        'Explain the UI, domain and data layers and how dependencies point',
        'Use a ViewModel correctly: scope, lifecycle and what it must not hold',
        'Model screen state as one immutable UiState in a StateFlow',
        'Handle one-off events without losing or repeating them',
        'Build an offline-first repository and test a ViewModel',
    ],
    'questions': [
        'Why MVVM? What problem does it solve?',
        'Why must a ViewModel not hold a Context or a View?',
        'How do you handle navigation and snackbar events?',
        'What is a single source of truth?',
        'When do you need a use case?',
        'MVVM vs MVI vs MVP?',
    ],
    'lessons': [],
}

def lesson(**k): COURSE['lessons'].append(k)

# ------------------------------------------------------------------ 1
lesson(id='why', slug='why-architecture', title='Why app architecture matters', min=4,
  sum='The "god Activity" problem, and what separating concerns buys you.',
  body=[
    ('p', 'Most apps start with one Activity that does everything: it calls the API, parses the response, writes to the database and updates views. It works for a week. Then it breaks on rotation, nobody can test it, and every change touches the same 1,500-line file.'),
    ('scene', 'god-activity'),
    ('p', 'Architecture is about **separation of concerns**: each class has one job, and depends only on what it needs. On Android this also means keeping logic out of classes the system creates and destroys whenever it likes, such as Activities and Fragments.'),
    ('h', 'What you get'),
    ('list', [
        '**Survives the lifecycle.** Data lives in a ViewModel and repository, not in an Activity that rotation destroys.',
        '**Testable.** Logic in plain Kotlin classes can be unit tested without a device.',
        '**Changeable.** Swapping Retrofit for Ktor, or Views for Compose, touches one layer.',
        '**Team-friendly.** People can work on different layers and features without colliding.',
    ]),
    ('h', 'MVVM in one sentence'),
    ('p', 'The **View** (Activity, Fragment or composable) shows state and forwards user actions. The **ViewModel** holds the screen\'s state and logic, and survives configuration changes. The **Model** (repositories and data sources) owns the data. The View observes the ViewModel; the ViewModel never references the View.'),
    ('note', 'interview', 'Do not oversell it',
     'Architecture has a cost: more files and indirection. A good answer says you add layers where they pay off (shared logic, testing, offline support), and keep tiny screens simple. Interviewers like that more than "always use Clean Architecture".'),
  ],
  takeaways=[
    'Keep logic out of Activities and Fragments.',
    'View shows state, ViewModel holds it, Model owns data.',
    'Add layers where they pay off, not by default.',
  ],
  checks=[
    dict(id='m-why-1', kind='predict', diff='easy',
         q='The user rotates the phone while this screen is loading. What happens?',
         code='''class OrdersActivity : AppCompatActivity() {
    private var orders: List<Order> = emptyList()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycleScope.launch { orders = api.fetchOrders(); render(orders) }
    }
}''',
         options=['The request is cancelled with the old Activity and a new one starts; the work is done twice',
                  'The request carries on and updates the new Activity',
                  'The orders are kept in the field across the rotation',
                  'It crashes because the Activity is gone'], answer=0,
         why='Rotation destroys the Activity, which cancels its lifecycleScope and throws away the field. The new Activity starts the request again. Loading in a ViewModel keeps one request running across the rotation.'),
    dict(id='m-why-2', kind='predict', diff='easy',
         q='In MVVM, which direction do the references go?',
         code='''// View: Activity / Fragment / composable
// ViewModel
// Model: repositories and data sources''',
         options=['View → ViewModel → Model; the ViewModel never references the View',
                  'ViewModel → View → Model',
                  'Model → ViewModel → View',
                  'Each layer references the other two'], answer=0,
         why='The View observes the ViewModel and calls its functions, and the ViewModel calls the repositories. Keeping the ViewModel free of View references is what lets it outlive the View and be tested alone.'),
  ])

# ------------------------------------------------------------------ 2
lesson(id='layers', slug='layers', title='The layers: UI, domain, data', min=5,
  sum='What goes in each layer, and why dependencies point one way.',
  body=[
    ('p', 'Google\'s guide to app architecture describes three layers. Each one depends only on the layer below it.'),
    ('table', ['Layer', 'Contains', 'Knows about'], [
        ['UI', 'Activities, Fragments, composables, ViewModels', 'Domain (or data)'],
        ['Domain (optional)', 'Use cases: reusable business logic', 'Data'],
        ['Data', 'Repositories and data sources (Room, Retrofit, DataStore)', 'Nothing above it'],
    ]),
    ('scene', 'layers'),
    ('h', 'Repositories hide where data comes from'),
    ('code', '''class ArticleRepository @Inject constructor(
    private val api: ArticleApi,         // remote data source
    private val dao: ArticleDao,         // local data source
) {
    fun observeArticles(): Flow<List<Article>> = dao.observeAll().map { rows -> rows.map { it.toModel() } }

    suspend fun refresh() {
        val fresh = api.articles()
        dao.replaceAll(fresh.map { it.toEntity() })
    }
}''', 'The ViewModel never sees ArticleApi or ArticleDao'),
    ('p', 'The repository exposes app models (`Article`), not network DTOs or Room entities. Mapping at the boundary means a backend rename or a database migration does not ripple into the UI.'),
    ('h', 'Modules follow the layers'),
    ('p', 'In larger apps each feature has its own Gradle modules (for example `:feature:orders`, `:core:data`, `:core:network`). Module boundaries make the dependency rules enforceable: the UI module simply cannot import a Room DAO.'),
    ('note', 'trap', 'Android in the domain layer',
     'Use cases and domain models should be plain Kotlin. Passing a Context, reading R.string resources or returning a Bitmap there ties business logic to Android and makes it hard to test or share with KMM.'),
  ],
  takeaways=[
    'UI, optional domain, data: each depends only on the layer below.',
    'Repositories hide data sources and map to app models.',
    'Keep the domain layer free of Android types.',
  ],
  checks=[
    dict(id='m-lay-1', kind='bug', diff='medium',
         q='Which line breaks the layering?',
         code='''class OrderViewModel @Inject constructor(
    private val repo: OrderRepository,
    private val dao: OrderDao,
) : ViewModel() {
    val orders = repo.observeOrders().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
    fun delete(id: Long) = viewModelScope.launch { dao.deleteById(id) }
}''',
         answer=3,
         fix='''class OrderViewModel @Inject constructor(
    private val repo: OrderRepository,          // no DAO here
) : ViewModel() {
    fun delete(id: Long) = viewModelScope.launch { repo.delete(id) }   // the repository owns writes
}''',
         why='The ViewModel reaches past the repository into the database. Now there are two places that change orders, and the repository can no longer keep the cache, the server and the database consistent. Route every read and write through the repository.'),
    dict(id='m-lay-2', kind='predict', diff='easy',
         q='Why does the repository map OrderDto (network) and OrderEntity (Room) to an Order model?',
         code='''data class OrderDto(val order_id: String, val total_cents: Long)
@Entity data class OrderEntity(@PrimaryKey val id: String, val totalCents: Long)
data class Order(val id: String, val total: Money)''',
         options=['So changes in the API or the database schema do not leak into the UI and domain code',
                  'Because Room cannot store data classes from Retrofit',
                  'Because mapping makes the app faster',
                  'It is only needed for KMM'], answer=0,
         why='Each layer gets a model shaped for it. If the backend renames a field or the database adds a column, only the mapping changes. The cost is a few mapping functions, which is usually worth it.'),
  ])

# ------------------------------------------------------------------ 3
lesson(id='viewmodel', slug='viewmodel-in-depth', title='The ViewModel in depth', min=6,
  sum='Its lifecycle and scope, viewModelScope, and what it must never hold.',
  body=[
    ('p', 'A ViewModel is kept in a `ViewModelStore` owned by a `ViewModelStoreOwner`: an Activity, a Fragment, or a navigation back stack entry. It survives configuration changes and is cleared (`onCleared()`) when its owner is finished for good.'),
    ('scene', 'vm-scope'),
    ('table', ['Get it with', 'Scope', 'Shared by'], [
        ['by viewModels()', 'This Fragment or Activity', 'Only this screen'],
        ['by activityViewModels()', 'The host Activity', 'Every Fragment in it'],
        ['hiltViewModel() in a NavHost destination', 'That back stack entry', 'This destination'],
        ['hiltViewModel(navController.getBackStackEntry("checkout"))', 'A nested nav graph', 'Every screen in the flow'],
    ]),
    ('h', 'What a ViewModel must not hold'),
    ('p', 'A ViewModel outlives the Activity and its views. Holding an Activity Context, a View, a Fragment or a Lifecycle in it leaks them after rotation. If you need resources, pass ids up to the UI, or inject the application Context into a repository.'),
    ('h', 'viewModelScope'),
    ('code', '''@HiltViewModel
class ProfileViewModel @Inject constructor(
    private val repo: ProfileRepository,
    private val saved: SavedStateHandle,
) : ViewModel() {
    private val userId: String = checkNotNull(saved["userId"])   // nav argument

    val ui: StateFlow<ProfileUi> = repo.observe(userId)
        .map { ProfileUi.Ready(it) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ProfileUi.Loading)
}''', 'Constructor injection, nav arguments from SavedStateHandle, work in viewModelScope'),
    ('p', '`viewModelScope` is cancelled in `onCleared()`, so work started there stops when the user leaves for good, but not on rotation. Work that must outlive the screen belongs in an application scope or WorkManager.'),
    ('note', 'interview', 'How does a ViewModel survive rotation?',
     'The Activity passes its ViewModelStore to the new instance through the non-configuration instance mechanism during a configuration change, so by viewModels() finds the same ViewModel. On a real finish, the store is cleared and onCleared runs. Process death clears everything, which is why SavedStateHandle exists.'),
  ],
  takeaways=[
    'The owner decides the ViewModel\'s scope and lifetime.',
    'Never hold an Activity, Context, View or Fragment in a ViewModel.',
    'viewModelScope is cancelled in onCleared, not on rotation.',
  ],
  checks=[
    dict(id='m-vm-1', kind='bug', diff='easy',
         q='Which line leaks the Activity after a rotation?',
         code='''class ScannerViewModel(
    private val activity: Activity,
    private val repo: ScanRepository,
) : ViewModel() {
    fun onScan(code: String) = viewModelScope.launch { repo.save(code) }
}''',
         answer=2,
         fix='''class ScannerViewModel(private val repo: ScanRepository) : ViewModel()
// UI work that needs the Activity stays in the Activity''',
         why='The ViewModel lives longer than the Activity, so after a rotation it still references the old, destroyed Activity and everything it holds. Keep Android UI types out of the ViewModel.'),
    dict(id='m-vm-2', kind='predict', diff='medium',
         q='Two Fragments in the same Activity both use this. Do they get the same instance?',
         code='''class CartFragment : Fragment() {
    private val vm: CartViewModel by viewModels()
}
class SummaryFragment : Fragment() {
    private val vm: CartViewModel by viewModels()
}''',
         options=['No: by viewModels() is scoped to each Fragment. Use by activityViewModels() (or a nav graph scope) to share one',
                  'Yes: ViewModels are singletons',
                  'Yes, because they are in the same Activity',
                  'Only after a rotation'], answer=0,
         why='by viewModels() uses the Fragment itself as the ViewModelStoreOwner, so each Fragment gets its own CartViewModel. Sharing needs a common owner: the Activity, or a navigation graph entry for a flow.'),
  ])

# ------------------------------------------------------------------ 4
lesson(id='state', slug='ui-state', title='Modelling UI state', min=5,
  sum='One immutable UiState, exposed as a StateFlow, updated in one place.',
  body=[
    ('p', 'A screen is easiest to reason about when its whole state is **one immutable object**. The ViewModel holds it in a `MutableStateFlow`, exposes it read-only, and replaces it with a new copy on every change.'),
    ('scene', 'ui-state'),
    ('code', '''data class SearchUi(
    val query: String = "",
    val results: List<Result> = emptyList(),
    val loading: Boolean = false,
    val error: String? = null,
)

class SearchViewModel(private val repo: SearchRepository) : ViewModel() {
    private val _ui = MutableStateFlow(SearchUi())
    val ui: StateFlow<SearchUi> = _ui.asStateFlow()

    fun onQueryChange(q: String) {
        _ui.update { it.copy(query = q, loading = true, error = null) }
        viewModelScope.launch {
            runCatching { repo.search(q) }
                .onSuccess { r -> _ui.update { it.copy(results = r, loading = false) } }
                .onFailure { e -> if (e is CancellationException) throw e; _ui.update { it.copy(loading = false, error = "Could not search") } }
        }
    }
}''', 'Read-only outside, atomic update() inside'),
    ('h', 'Data class or sealed interface?'),
    ('p', 'Use a **sealed interface** when the states really exclude each other (`Loading`, `Ready(data)`, `Error(message)`). Use a **data class** when parts coexist, like showing old results while a refresh is loading. Many screens use a data class with a sealed field inside.'),
    ('h', 'Collect with the lifecycle'),
    ('code', '''// Compose
val ui by viewModel.ui.collectAsStateWithLifecycle()

// Views
viewLifecycleOwner.lifecycleScope.launch {
    viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) { viewModel.ui.collect(::render) }
}''', 'Stop collecting in the background'),
    ('note', 'trap', 'Several independent flows',
     'Exposing isLoading, items and error as three separate StateFlows lets the UI render combinations that should never exist, such as loading and error at once. One state object, or combine() into one, keeps them consistent.'),
  ],
  takeaways=[
    'One immutable UiState per screen, exposed as a read-only StateFlow.',
    'Update it with _ui.update { it.copy(...) }.',
    'Collect with collectAsStateWithLifecycle or repeatOnLifecycle.',
  ],
  checks=[
    dict(id='m-st-1', kind='bug', diff='easy',
         q='Which line lets any screen change the state directly?',
         code='''class CartViewModel : ViewModel() {
    val ui = MutableStateFlow(CartUi())

    fun add(item: Item) = ui.update { it.copy(items = it.items + item) }
}''',
         answer=2,
         fix='''private val _ui = MutableStateFlow(CartUi())
val ui: StateFlow<CartUi> = _ui.asStateFlow()''',
         why='A public MutableStateFlow lets the UI write state too, so there is no longer one place where changes happen. Keep the mutable flow private and expose a read-only StateFlow.'),
    dict(id='m-st-2', kind='predict', diff='medium',
         q='Two coroutines call these at the same moment on different threads. Which version can lose an update?',
         code='''// A
_ui.value = _ui.value.copy(count = _ui.value.count + 1)

// B
_ui.update { it.copy(count = it.count + 1) }''',
         options=['A: read and write are separate steps, so one increment can overwrite the other', 'B', 'Both', 'Neither: StateFlow is thread-safe'], answer=0,
         why='Setting value is safe, but read, copy, write is three steps, and two threads can both read the old value. update {} retries with compareAndSet until it wins, so no change is lost.'),
  ])

# ------------------------------------------------------------------ 5
lesson(id='events', slug='one-off-events', title='Events and one-off effects', min=5,
  sum='User events up, and navigation or snackbars without losing or repeating them.',
  body=[
    ('p', 'Two kinds of events cross the View and ViewModel boundary. **User events** go up as plain function calls: `viewModel.onSaveClicked()`. **One-off effects** come down: navigate after saving, show a snackbar. The second kind is where bugs hide.'),
    ('scene', 'one-off'),
    ('table', ['Approach', 'Rotation', 'No one listening', 'Notes'], [
        ['LiveData or StateFlow holding the event', 'Replays it: navigates twice', 'Kept', 'The classic bug'],
        ['SharedFlow(replay = 0)', 'Fine', 'Lost', 'Events emitted in the background vanish'],
        ['Channel + receiveAsFlow()', 'Fine', 'Buffered until collected', 'Common and practical'],
        ['Event as state, consumed by the UI', 'Fine', 'Kept', 'Google\'s recommended approach'],
    ]),
    ('h', 'Event as state'),
    ('code', '''data class CheckoutUi(
    val placing: Boolean = false,
    val placedOrderId: String? = null,     // the UI navigates when this is set
)

// ViewModel
fun onOrderNavigated() = _ui.update { it.copy(placedOrderId = null) }

// Compose
LaunchedEffect(ui.placedOrderId) {
    ui.placedOrderId?.let { id -> onNavigateToOrder(id); viewModel.onOrderNavigated() }
}''', 'The UI acts, then tells the ViewModel it handled it'),
    ('h', 'Channel'),
    ('code', '''private val _effects = Channel<CheckoutEffect>(Channel.BUFFERED)
val effects = _effects.receiveAsFlow()

fun onPlaced(id: String) = viewModelScope.launch { _effects.send(CheckoutEffect.OpenOrder(id)) }''', 'Each effect is delivered once, to one collector'),
    ('note', 'interview', 'Which would you pick?',
     'Say the trade-off. Event as state survives anything and is easy to test, at the cost of a "consumed" call. A Channel is less code, but an effect can still be lost if it is received just as the collector stops, so collect it with the lifecycle and on the main dispatcher.'),
  ],
  takeaways=[
    'User events: plain functions on the ViewModel.',
    'Do not keep one-off effects in LiveData or StateFlow.',
    'Use event-as-state or a Channel, collected with the lifecycle.',
  ],
  checks=[
    dict(id='m-ev-1', kind='predict', diff='medium',
         q='After saving, the screen navigates to the receipt. The user goes back to this screen and rotates. What happens?',
         code='''val navigateToReceipt = MutableLiveData<Boolean>()

fun onSaved() { navigateToReceipt.value = true }

// Fragment
viewModel.navigateToReceipt.observe(viewLifecycleOwner) { if (it) findNavController().navigate(R.id.receipt) }''',
         options=['It navigates to the receipt again: LiveData replays its last value to the new observer',
                  'Nothing: the event was already used',
                  'It crashes with IllegalStateException',
                  'It navigates only if the user taps Save again'], answer=0,
         why='LiveData keeps its latest value and gives it to every new observer. After rotation the new view observes, gets true, and navigates again. Clear the event once handled, or use a Channel.'),
    dict(id='m-ev-2', kind='predict', diff='medium',
         q='The ViewModel finishes an upload while the app is in the background and nobody is collecting. What does the user see when they return?',
         code='''private val _toast = MutableSharedFlow<String>()
val toast = _toast.asSharedFlow()

fun onUploadDone() = viewModelScope.launch { _toast.emit("Upload complete") }''',
         options=['No toast: a SharedFlow with no replay drops events when there are no collectors', 'The toast, as soon as they return', 'Two toasts', 'The app crashes'], answer=0,
         why='With replay = 0 and no subscribers, emit returns immediately and the value is gone. A Channel would buffer it until the UI collects again, and event-as-state would keep it in the UiState.'),
  ])

# ------------------------------------------------------------------ 6
lesson(id='repo', slug='repository-and-single-source-of-truth', title='Repository and single source of truth', min=6,
  sum='Offline-first data: the database as the source of truth, the network as a refresh.',
  body=[
    ('p', 'A **single source of truth** (SSOT) means there is exactly one owner of each piece of data, and everyone else reads from it. In an offline-first app that owner is the local database.'),
    ('scene', 'ssot'),
    ('code', '''class FeedRepository @Inject constructor(
    private val api: FeedApi,
    private val dao: FeedDao,
    @IoDispatcher private val io: CoroutineDispatcher,
) {
    // The UI only ever reads this
    val feed: Flow<List<Post>> = dao.observeFeed().map { it.map(PostEntity::toModel) }

    // The network only ever writes to the database
    suspend fun refresh() = withContext(io) {
        val posts = api.feed()
        dao.upsertAll(posts.map(PostDto::toEntity))
    }
}''', 'Reads come from Room; refresh writes into Room'),
    ('list', [
        'The screen shows cached data instantly, then updates when the refresh lands.',
        'Offline, the app still works with what it has.',
        'An edit anywhere (another screen, a background sync) appears everywhere, because everything observes the same table.',
    ]),
    ('h', 'Writes'),
    ('p', 'For edits, write to the database first so the UI updates at once, then sync to the server, often with WorkManager so it survives the app closing. Mark rows as pending until the server confirms, and decide what wins on conflict.'),
    ('h', 'Caching without a database'),
    ('p', 'Not every app needs Room. An in-memory cache in a singleton repository (with a `Mutex` around refreshes) is a valid SSOT for data that is cheap to fetch again, like a config. The rule is the same: one owner, everyone observes it.'),
    ('note', 'interview', 'Designing offline-first',
     'Walk through: Room is the source of truth, the UI observes Flows from DAOs, refresh writes network results into Room, local edits are queued and synced by WorkManager with backoff, and conflicts are resolved by a rule such as server wins or last write wins.'),
  ],
  takeaways=[
    'One owner per piece of data; everyone observes it.',
    'Offline-first: the UI reads Room; the network only writes to it.',
    'Write locally first, then sync reliably.',
  ],
  checks=[
    dict(id='m-repo-1', kind='fix', diff='medium',
         q='After editing a post title on the detail screen, the feed still shows the old title until a manual refresh. The feed reads from the network on each load. Which change fixes it at the root?',
         code='''class FeedViewModel(private val api: FeedApi) : ViewModel() {
    val feed = flow { emit(api.feed()) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())
}''',
         options=['Make Room the source of truth: the feed observes a DAO Flow through the repository, and both refresh and edits write to the database',
                  'Call api.feed() again in onResume',
                  'Pass the edited post back with the Fragment Result API and patch the list',
                  'Use a shared ViewModel between the two screens'], answer=0,
         why='Two screens hold two copies of the data, and nothing connects them. With one source of truth that both screens observe, the edit updates the table and the feed sees it immediately. The other options patch one case and leave the duplication.'),
    dict(id='m-repo-2', kind='predict', diff='easy',
         q='The device is offline when the user opens the feed. What does this repository show?',
         code='''val feed: Flow<List<Post>> = dao.observeFeed().map { it.map(PostEntity::toModel) }

suspend fun refresh() {
    val posts = api.feed()          // throws IOException offline
    dao.upsertAll(posts.map(PostDto::toEntity))
}''',
         options=['The posts already cached in Room; the refresh fails and can show an error, but the list stays', 'An empty list', 'A crash', 'A loading spinner forever'], answer=0,
         why='The UI observes the database, which still has the last synced posts. The failed refresh only means nothing new arrives; the ViewModel can catch it and show a "you are offline" message on top of the cached list.'),
  ])

# ------------------------------------------------------------------ 7
lesson(id='usecases', slug='use-cases-and-the-domain-layer', title='Use cases and the domain layer', min=4,
  sum='When a use case pays off, and how to keep it small.',
  body=[
    ('p', 'A **use case** (or interactor) is a small class with one job, usually one public `operator fun invoke`. It holds business logic that more than one ViewModel needs, or that combines several repositories.'),
    ('code', '''class GetCartTotalUseCase @Inject constructor(
    private val cart: CartRepository,
    private val promos: PromoRepository,
) {
    operator fun invoke(): Flow<Money> =
        combine(cart.items, promos.active) { items, promo -> promo.apply(items.sumOf { it.price * it.qty }) }
}

// In two different ViewModels
val total = getCartTotal().stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), Money.ZERO)''', 'One rule, one place, used by the cart and the checkout'),
    ('h', 'When to add one'),
    ('list', [
        '**Yes:** logic shared by several screens, logic that combines repositories, rules you want to test in isolation.',
        '**No:** a use case that only calls one repository function with the same arguments. That is a pass-through file that adds nothing.',
    ]),
    ('p', 'Use cases are plain Kotlin and should not know about Android or the UI. Make them main-safe (switch dispatchers inside, or rely on main-safe repositories) so any ViewModel can call them.'),
    ('note', 'trap', 'Duplicated rules',
     'If the cart screen and the checkout screen each compute the total in their own ViewModel, the two numbers drift apart the first time someone changes one. That is exactly the case a use case is for.'),
  ],
  takeaways=[
    'A use case does one thing, usually through invoke().',
    'Add one for shared or combining logic, not as a pass-through.',
    'Keep it plain Kotlin and main-safe.',
  ],
  checks=[
    dict(id='m-uc-1', kind='predict', diff='easy',
         q='Is this use case worth having?',
         code='''class GetUserUseCase @Inject constructor(private val repo: UserRepository) {
    suspend operator fun invoke(id: String): User = repo.getUser(id)
}''',
         options=['Usually not: it only forwards one call, so it adds a file and no logic', 'Yes: every repository call needs a use case', 'Yes: it makes the call faster', 'No: use cases cannot be suspend functions'], answer=0,
         why='A use case earns its place by holding logic: combining sources, applying rules, being shared. A pure pass-through only adds indirection. Some teams still require them for consistency, which is a valid team choice, but say why.'),
    dict(id='m-uc-2', kind='predict', diff='medium',
         q='Where should the rule "orders over ₹500 ship free" live, if the cart, checkout and order summary all show shipping?',
         code='''// CartViewModel, CheckoutViewModel and SummaryViewModel each compute shipping today''',
         options=['In one use case (or domain model function) used by all three', 'In each ViewModel, kept in sync by code review', 'In the composable that shows the price', 'In the Retrofit interface'], answer=0,
         why='A business rule needed by several screens belongs in one place below the UI layer, where it can be tested once. The server should usually enforce it too, but the app needs one source for what it shows.'),
  ])

# ------------------------------------------------------------------ 8
lesson(id='patterns', slug='mvvm-mvi-mvp', title='MVVM vs MVI vs MVP', min=5,
  sum='How the three patterns differ, and how to answer "which would you use?"',
  body=[
    ('p', 'All three separate the UI from logic. They differ in who talks to whom, and how state changes.'),
    ('table', ['', 'MVP', 'MVVM', 'MVI'], [
        ['Logic lives in', 'Presenter', 'ViewModel', 'ViewModel (or a store)'],
        ['Talks to the view by', 'Calling a View interface', 'Exposing observable state', 'Exposing one state'],
        ['View reference', 'Yes, attach and detach', 'No', 'No'],
        ['Input', 'Method calls', 'Method calls', 'Intents (actions) as a sealed type'],
        ['State changes', 'Anywhere', 'Anywhere in the ViewModel', 'Only in a reducer: (state, action) to state'],
    ]),
    ('scene', 'mvi'),
    ('code', '''sealed interface CounterAction { data object Inc : CounterAction; data object Reset : CounterAction }

class CounterViewModel : ViewModel() {
    private val _state = MutableStateFlow(CounterState())
    val state = _state.asStateFlow()

    fun dispatch(action: CounterAction) = _state.update { reduce(it, action) }

    private fun reduce(s: CounterState, a: CounterAction) = when (a) {
        CounterAction.Inc -> s.copy(count = s.count + 1)
        CounterAction.Reset -> CounterState()
    }
}''', 'MVI: every change goes through one pure reducer'),
    ('h', 'What most teams actually do'),
    ('p', 'Modern Android MVVM with a single UiState, unidirectional data flow and functions for events is already close to MVI. Full MVI (every action a class, a pure reducer, side effects as separate outputs) pays off on complex screens with many interacting inputs, and costs boilerplate on simple ones.'),
    ('note', 'interview', 'Which would you use?',
     'MVVM with a single immutable state and unidirectional flow as the default, because it is what Jetpack supports out of the box. MVI style for complex screens where a reducer makes state changes easier to follow and test. MVP mainly in older codebases, because the presenter has to manage the view\'s lifecycle by hand.'),
  ],
  takeaways=[
    'MVP calls a View interface; MVVM and MVI expose state.',
    'MVI funnels every change through one reducer.',
    'Modern MVVM with a single UiState is close to MVI.',
  ],
  checks=[
    dict(id='m-pat-1', kind='predict', diff='medium',
         q='What is the main lifecycle problem MVP has that MVVM avoids?',
         code='''class LoginPresenter(private var view: LoginView?) {
    fun onLogin(u: String, p: String) = scope.launch {
        val ok = repo.login(u, p)
        view?.showResult(ok)
    }
    fun detach() { view = null }
}''',
         options=['The presenter holds the view, so you must attach and detach it by hand, or the result goes to a dead view or leaks it',
                  'Presenters cannot call suspend functions',
                  'MVP cannot be unit tested',
                  'MVP needs Compose'], answer=0,
         why='The presenter references the view directly. Rotation or leaving the screen means detaching, reattaching and re-sending state yourself. A ViewModel exposes state that the new view simply collects.'),
    dict(id='m-pat-2', kind='predict', diff='easy',
         q='In MVI, where can the state change?',
         code='''fun dispatch(action: Action) = _state.update { reduce(it, action) }''',
         options=['Only in the reducer, from the current state and an action', 'Anywhere in the ViewModel', 'In the composable', 'In the repository'], answer=0,
         why='MVI routes every change through one function that takes the old state and an action and returns the new state. That makes changes easy to trace and to test with plain inputs and outputs.'),
  ])

# ------------------------------------------------------------------ 9
lesson(id='testing', slug='testing-viewmodels', title='Testing ViewModels', min=5,
  sum='Fakes, test dispatchers, runTest and Turbine.',
  body=[
    ('p', 'A ViewModel that depends on interfaces and exposes a StateFlow is easy to test on the JVM, with no emulator.'),
    ('code', '''class FakeSearchRepository : SearchRepository {
    var results = listOf<Result>()
    var fail = false
    override suspend fun search(q: String): List<Result> { if (fail) throw IOException(); return results }
}

class SearchViewModelTest {
    @get:Rule val main = MainDispatcherRule()        // Dispatchers.setMain(StandardTestDispatcher())
    private val repo = FakeSearchRepository()

    @Test fun `shows results`() = runTest {
        repo.results = listOf(Result("Kotlin"))
        val vm = SearchViewModel(repo)
        vm.ui.test {                                  // Turbine
            assertEquals(SearchUi(), awaitItem())
            vm.onQueryChange("kot")
            assertTrue(awaitItem().loading)
            assertEquals(listOf(Result("Kotlin")), awaitItem().results)
        }
    }
}''', 'A fake, a main dispatcher rule, runTest and Turbine'),
    ('h', 'The pieces'),
    ('list', [
        '**Fakes over mocks** for repositories: a small in-memory class is easier to read and keeps behaviour realistic.',
        '**Dispatchers.setMain** with a test dispatcher, because viewModelScope runs on Dispatchers.Main, which does not exist in a JVM test.',
        '**runTest** skips delay() by advancing virtual time, so tests with timeouts and debounce run instantly.',
        '**Inject dispatchers** used in repositories, so tests can pass the test dispatcher.',
        '**Turbine** (`flow.test { awaitItem() }`) to assert each emission of a StateFlow in order.',
    ]),
    ('note', 'trap', 'Tests that pass by accident',
     'StateFlow is conflated: if two updates happen without the test collector getting a turn, it only sees the last one. With StandardTestDispatcher, call advanceUntilIdle() or use Turbine with care, and assert on the final state when intermediate states do not matter.'),
  ],
  takeaways=[
    'Test ViewModels on the JVM with fakes.',
    'Replace Dispatchers.Main and use runTest for virtual time.',
    'Turbine asserts Flow emissions in order.',
  ],
  checks=[
    dict(id='m-test-1', kind='predict', diff='medium',
         q='This JVM unit test fails before reaching the assertion. Why?',
         code='''@Test fun loadsProfile() = runTest {
    val vm = ProfileViewModel(FakeProfileRepository())   // launches in viewModelScope in init
    assertEquals("Asha", vm.ui.value.name)
}''',
         options=['viewModelScope uses Dispatchers.Main, which is missing in JVM tests; set a test main dispatcher with Dispatchers.setMain',
                  'runTest cannot create ViewModels',
                  'FakeProfileRepository must be a mock',
                  'StateFlow cannot be read in tests'], answer=0,
         why='A JVM unit test has no Android main looper, so launching on Dispatchers.Main throws. A test rule that calls Dispatchers.setMain(StandardTestDispatcher()) fixes it; then advance the dispatcher (advanceUntilIdle) so the work started in init runs before the assertion.'),
    dict(id='m-test-2', kind='predict', diff='easy',
         q='The ViewModel debounces the query for 300 ms. How long does this test take to run?',
         code='''@Test fun debounces() = runTest {
    vm.onQueryChange("k"); vm.onQueryChange("ko"); vm.onQueryChange("kot")
    advanceTimeBy(301)
    assertEquals(1, repo.searchCount)
}''',
         options=['Almost no time: runTest uses virtual time', 'About 300 ms', 'About 900 ms', 'It never finishes'], answer=0,
         why='Inside runTest, delay() and debounce use a virtual clock controlled by the test scheduler. advanceTimeBy moves it forward instantly, so time-based logic is tested without waiting. This only works if the code under test uses the test dispatcher.'),
  ])

# ------------------------------------------------------------------ 10
lesson(id='final', slug='interview-check', title='Interview check', min=10, final=True,
  sum='Interview-style code challenges and a scenario on Android architecture.',
  body=[
    ('p', 'Six code challenges and one interview scenario on architecture, from the Droidly challenge bank. Each answer shows why, and your score is saved with the course.'),
  ],
  takeaways=[], checks=[])
