"""Article: Adapter and Decorator. The logging counts and the `by` result come from a real run.
Every Kotlin block compiles: see tests/article-code/check.py."""

ARTICLE = {
    'slug': 'adapter-decorator-pattern-android',
    'title': 'Adapter and Decorator Patterns in Android: Two Wrappers, Two Different Jobs',
    'seo_title': 'Adapter vs Decorator Pattern in Android, in Kotlin',
    'desc': 'Adapter and Decorator in Kotlin: turn an SDK callback into a Flow, add caching to a repository with by, and avoid the delegation trap that skips your cache.',
    'summary': 'Both patterns wrap an object, which is why people mix them up. One changes the shape, the other adds a job. Here they are side by side, with a trap in `by` worth knowing.',
    'category': 'Design patterns',
    'level': 'SDE 2 and up',
    'published': '2027-01-02',
    'icon': 'package',
    'tldr': [
        '**Adapter** changes the **shape**: it makes one type fit where another is expected.',
        '**Decorator** keeps the shape and adds a **job**: caching, logging, retry.',
        'Put an adapter around every third-party SDK, so only one file in your app knows about it.',
        'Kotlin\'s `by` writes the boring part of a decorator. Be careful: the wrapped object **does not call your overrides**.',
        'With decorators, **order matters**. Logging outside a cache and inside it give different results.',
    ],
    'body': [
        ('h', 'Two wrappers, and how to tell them apart'),
        ('p', 'In code both look the same: a class that holds another object and forwards calls to it. The difference is why it is there.'),
        ('table', ['', 'Adapter', 'Decorator'],
         [['Changes the interface?', '**Yes.** That is the point', '**No.** Same in, same out'],
          ['Adds behaviour?', 'No, it only translates', 'Yes'],
          ['Can you stack several?', 'Rarely', 'Often'],
          ['You write it because', 'Two types do not fit', 'You want more without editing the original'],
          ['Everyday example', 'A travel plug', 'A phone case']]),
        ('p', 'A quick test: could the caller use the original object instead? If yes, the wrapper is a decorator. If it would not compile, it is an adapter.'),

        ('h', 'Adapter: make an SDK fit your app'),
        ('p', 'You add a location SDK. It talks in callbacks. Your app talks in `Flow`. Without an adapter, the SDK\'s types slowly spread through ViewModels, tests and screens, and changing the provider later means touching all of them.'),
        ('code', '// What your app wants\ninterface LocationSource {\n    fun locations(): Flow<Place>\n}\n\n// The only file that knows about the SDK\nclass VendorLocationAdapter(\n    private val sdk: VendorLocationSdk,\n) : LocationSource {\n\n    override fun locations(): Flow<Place> = callbackFlow {\n        val listener = VendorListener { lat, lng -> trySend(Place(lat, lng)) }\n        sdk.start(listener)\n        awaitClose { sdk.stop(listener) }     // runs when the collector leaves\n    }\n}', 'Callbacks in, Flow out'),
        ('p', 'For an SDK call that answers once, use `suspendCancellableCoroutine` in the same way.'),
        ('code', 'class VendorPaymentAdapter(private val sdk: VendorPaymentSdk) : PaymentGateway {\n\n    override suspend fun charge(amount: Int): Receipt =\n        suspendCancellableCoroutine { cont ->\n            val call = sdk.pay(amount, object : VendorPaymentCallback {\n                override fun onPaid(id: String) = cont.resume(Receipt(id))\n                override fun onFailed(reason: String) =\n                    cont.resumeWithException(PaymentException(reason))\n            })\n            cont.invokeOnCancellation { call.cancel() }\n        }\n}', 'A one-time callback becomes a suspend function'),
        ('p', 'Notice that the SDK\'s error is translated too. If the vendor\'s own exception gets out, your app depends on the SDK again.'),
        ('note', 'tip', 'This is also how you make it testable', 'Your ViewModel sees only `PaymentGateway`. In a test you pass a fake in three lines, with no SDK and no mocking library.'),

        ('h', 'RecyclerView.Adapter is the same idea'),
        ('p', 'RecyclerView knows how to show and recycle views. It knows nothing about your `List<Order>`. The adapter sits between them and translates: how many items, what a row looks like, and how to put an order into it.'),
        ('p', 'So if an interviewer asks why it is called an adapter, that is the answer: it makes your data fit an interface RecyclerView already understands. The `ViewHolder` inside it is something else, a holder that keeps view references so they are not looked up again for each row.'),

        ('h', 'Decorator: add a job without editing the class'),
        ('p', 'You have a repository that loads products from the network, and now you want caching. You could add a map to it. Then logging, then retry, and soon it has four jobs.'),
        ('p', 'A decorator keeps each job in its own class. They all share one interface, so callers never notice.'),
        ('code', 'interface ProductRepository {\n    suspend fun product(id: String): Product\n    suspend fun search(text: String): List<Product>\n}\n\nclass CachedProducts(\n    private val real: ProductRepository,\n) : ProductRepository by real {             // search() is forwarded for you\n\n    private val cache = ConcurrentHashMap<String, Product>()\n\n    override suspend fun product(id: String): Product =\n        cache[id] ?: real.product(id).also { cache[id] = it }\n}\n\nclass LoggedProducts(\n    private val real: ProductRepository,\n    private val log: (String) -> Unit,\n) : ProductRepository by real {\n\n    override suspend fun product(id: String): Product {\n        log("product $id")\n        return real.product(id)\n    }\n}', 'Two small decorators'),
        ('p', 'The `by real` part is Kotlin\'s delegation. It creates every function you did not override and forwards it. In Java you would write each of those by hand.'),

        ('h', 'Order matters'),
        ('p', 'You can stack decorators in any order, and the order changes what happens. Here the same product is requested three times:'),
        ('table', ['How they are stacked', 'Lines logged', 'What the log tells you'],
         [['`LoggedProducts(CachedProducts(network))`', '**3**', 'Every request the app makes'],
          ['`CachedProducts(LoggedProducts(network))`', '**1**', 'Only the calls that reach the network']]),
        ('p', 'Neither is wrong. Decide which question you want the log to answer. The same thinking applies to retry and cache, and to the order of OkHttp interceptors.'),

        ('h', 'The trap in Kotlin\'s by'),
        ('p', 'This one can sit in production for months. Say the repository also has a function that loads several products by calling `product()` for each one:'),
        ('code', 'interface ProductRepository {\n    suspend fun product(id: String): Product\n    suspend fun products(ids: List<String>): List<Product>\n}\n\nclass NetworkProducts(private val api: ProductApi) : ProductRepository {\n    override suspend fun product(id: String) = api.load(id)\n    override suspend fun products(ids: List<String>) = ids.map { product(it) }\n}', 'products() calls product() inside'),
        ('p', 'You wrap it in a caching decorator that overrides only `product()`, and ask for the same product three times through `products()`. You would expect one network call. In a test run there were **three**.'),
        ('p', 'The reason: `by` forwards `products()` to the wrapped object, and that object calls **its own** `product()`. It does not know your decorator exists. The Kotlin docs point this out as well.'),
        ('p', 'The fix is to override that function too, so it goes through the cache:'),
        ('code', 'class CachedProducts(\n    private val real: ProductRepository,\n) : ProductRepository by real {\n\n    private val cache = ConcurrentHashMap<String, Product>()\n\n    override suspend fun product(id: String): Product =\n        cache[id] ?: real.product(id).also { cache[id] = it }\n\n    override suspend fun products(ids: List<String>): List<Product> =\n        ids.map { product(it) }          // now this is our product()\n}', 'Fixed: both paths use the cache'),

        ('h', 'Putting it together with Hilt'),
        ('p', 'The stack belongs in one place, your Hilt module. Screens keep asking for a `ProductRepository`, and you can add or remove a layer without touching them.'),
        ('code', '@Module\n@InstallIn(SingletonComponent::class)\nobject ProductModule {\n\n    @Provides\n    @Singleton      // the cache must be shared, so keep one instance\n    fun products(api: ProductApi): ProductRepository =\n        CachedProducts(LoggedProducts(NetworkProducts(api), ::println))\n}', 'One line describes the whole stack'),

        ('h', 'Where Android already uses them'),
        ('list', [
            '**Adapter:** RecyclerView adapters, Retrofit converters that turn JSON into your classes, Retrofit call adapters.',
            '**Decorator:** `ContextWrapper`, which `Activity` extends, and Java streams such as `BufferedInputStream`.',
            '**Close relative:** `Modifier` in Compose. Each call adds one thing around the element, and order matters there too.',
        ]),

        ('h', 'When not to use them'),
        ('list', [
            '**You own both sides.** Do not write an adapter between two of your own classes. Change one of them.',
            '**The extra job is always needed.** If nobody will ever use the version without it, put it in the class.',
            '**More than three layers.** Stack traces get long and nobody knows which layer changed the result. Combine some of them.',
        ]),
        ('p', 'The other patterns you will meet are in [Design patterns in Android](/articles/design-patterns-android).'),
    ],
    'interview': {
        'intro': 'A question about the adapter pattern through RecyclerView and ViewHolder is reported at [Walmart](/walmart-android-interview-questions). In senior rounds it is more often a design question: "How would you add caching here without changing this class?"',
        'qa': [
            ('What is the difference between Adapter and Decorator?', 'An adapter changes the interface so two types fit. A decorator keeps the interface and adds behaviour. If callers could use the wrapped object directly, the wrapper is a decorator.'),
            ('Why is it called RecyclerView.Adapter?', 'It adapts your list of data to the interface RecyclerView understands: item count, creating a row, and filling a row.'),
            ('How would you add caching to a repository without changing it?', 'Write a class with the same interface that takes the real one, checks a map first and calls the real one on a miss. Swap it in where the repository is provided.'),
            ('What does by do in Kotlin?', 'For a class, it creates all interface functions you did not override and forwards them to the given object. The wrapped object still calls its own functions, not your overrides.'),
            ('What is the difference between Decorator and inheritance?', 'Inheritance fixes the choice when you write the code, and combining features needs one subclass per combination. Decorators are combined at runtime, in any order.'),
            ('What is the difference between Decorator and Proxy?', 'The code can look the same. A decorator adds features. A proxy controls access to the object, for example by creating it late or checking permission first. Retrofit creates your API interface as a dynamic proxy.'),
        ],
        'links': [('/machine-coding/in-memory-cache-with-ttl', 'Machine coding: in-memory cache with TTL'), ('/android-networking-interview-questions', 'Networking interview questions'), ('/articles/design-patterns-android', 'All 10 patterns')],
    },
    'faq': [
        ('Is an OkHttp interceptor a decorator?', 'It has the same feel, because it adds behaviour around a call. It is usually described as Chain of Responsibility, since each interceptor decides whether to pass the request on.'),
        ('Is the repository pattern an adapter?', 'Partly. A repository often translates network models into your own, which is adapter work. Its main job is to be one simple entry point to the data, which is closer to a facade.'),
        ('Should I wrap every library?', 'Wrap the ones that are hard to fake in tests or that you may replace, such as payments, analytics, maps and location. There is no need to wrap coroutines or Compose.'),
        ('Can a decorator have its own functions?', 'Yes, such as clear() on a caching one. Only code that holds the decorator type can call them, so keep them rare.'),
    ],
    'sources': [
        ('Delegation, Kotlin docs', 'https://kotlinlang.org/docs/delegation.html'),
        ('callbackFlow, kotlinx.coroutines API', 'https://kotlinlang.org/api/kotlinx.coroutines/kotlinx-coroutines-core/kotlinx.coroutines.flow/callback-flow.html'),
        ('Create dynamic lists with RecyclerView, Android Developers', 'https://developer.android.com/develop/ui/views/layout/recyclerview'),
        ('ContextWrapper, Android reference', 'https://developer.android.com/reference/android/content/ContextWrapper'),
        ('Interceptors, OkHttp docs', 'https://square.github.io/okhttp/features/interceptors/'),
    ],
}
