"""Short course: Kotlin Coroutines and Flow for Android interviews (built by tools/build_courses.py).

Blocks in a lesson body:
  ('p', text)                      paragraph; `code` and **bold** inline
  ('h', text)                      section heading
  ('code', code[, caption])        Kotlin code block
  ('scene', id)                    animation from assets/course-anim.js
  ('note', kind, title, text)      kind: interview | trap | tip
  ('list', [items])                bullet list
  ('table', [head], [[row]...])    small table
Checks use the challenge format of tools/challenges_src.py (output / predict / bug / fix). run=True snippets are
compiled and run by the build, and the right option must match the real output.
"""

COURSE = {
    'id': 'coroutines',
    'slug': 'kotlin-coroutines',
    'name': 'Kotlin Coroutines and Flow',
    'short': 'Coroutines and Flow',
    'title': 'Kotlin Coroutines and Flow Course for Android Interviews',
    'desc': 'A free short course on Kotlin coroutines and Flow for Android interviews: suspend, scopes, dispatchers, cancellation, exceptions and StateFlow, animated.',
    'h1': 'Kotlin Coroutines and Flow',
    'intro': 'Ten short lessons that take you from "why coroutines?" to StateFlow, with animations that show what happens on each thread. Every lesson ends with a quick check, and the course ends with an interview check.',
    'level': 'SDE 1 to SDE 3',
    'cover': '/assets/img/home/course-coroutines.webp',
    'outcomes': [
        'Explain what suspend does and how a coroutine pauses without blocking a thread',
        'Pick between launch, async and withContext, and run calls in parallel',
        'Use scopes and structured concurrency so nothing leaks',
        'Cancel work correctly and handle exceptions with SupervisorJob',
        'Build Flow pipelines and choose between StateFlow, SharedFlow and Channel',
    ],
    'questions': [
        'How do coroutines work under the hood?',
        'What is the difference between launch and async?',
        'Dispatchers.IO or Dispatchers.Default?',
        'What happens to a while (true) loop when you cancel its coroutine?',
        'Why does viewModelScope use a SupervisorJob?',
        'StateFlow vs SharedFlow vs LiveData?',
    ],
    'final': {'topics': {'coroutines': 3, 'flows': 3}, 'code': '3 code challenges on coroutines and 3 on Flow'},
    'practice': ('/kotlin-coroutines-interview-questions', 'Practise coroutine questions'),
    'topic_name': 'coroutines and Flow',
    'more': [('/concept_coroutines', 'The full Coroutines and Flow lesson'), ('/kotlin-coroutines-interview-questions', 'Coroutine interview questions'), ('/kotlin-flow-interview-questions', 'Flow interview questions')],
    'lessons': [],
}

def lesson(**k): COURSE['lessons'].append(k)

# ------------------------------------------------------------------ 1
lesson(id='why', slug='why-coroutines', title='Why coroutines exist', min=4,
  sum='The main thread, frozen screens, and what a coroutine changes.',
  body=[
    ('p', 'Android draws your app on one thread, the **main thread**. To stay smooth it has about 16 ms to draw each frame. Anything slow that runs there, a network call, a large JSON parse, a database query, stops frames from being drawn.'),
    ('scene', 'main-thread'),
    ('p', 'Block the main thread for a moment and the app stutters. Block it for 5 seconds and Android shows the "App isn\'t responding" dialog (an ANR). So slow work has to wait somewhere else, and the result has to come back to the main thread to update the UI.'),
    ('h', 'How we used to do it'),
    ('list', [
        '**Threads.** Each platform thread is expensive (it reserves its own stack, often around 1 MB), and you still have to post back to the main thread to touch views.',
        '**Callbacks.** They work, but two or three dependent calls turn into nested blocks, and errors and cancellation get handled in every level.',
        '**RxJava.** Powerful, but a large API to learn for what is often "call this, then that".',
    ]),
    ('code', '''// Callbacks: each step nests inside the last
api.user(id) { user ->
    api.posts(user.id) { posts ->
        runOnUiThread { show(user, posts) }
    }
}

// Coroutine: the same steps, top to bottom
viewModelScope.launch {
    val user = api.user(id)        // waits without blocking
    val posts = api.posts(user.id)
    show(user, posts)              // back on the main thread
}''', 'The same flow with callbacks and with a coroutine'),
    ('h', 'What a coroutine is'),
    ('p', 'A coroutine is a piece of work that can **pause without blocking the thread it runs on**. While it waits for the network, the thread goes back to drawing frames and handling taps. When the response arrives, the coroutine continues from where it stopped.'),
    ('p', 'Coroutines are cheap. They are objects on the heap, not threads, so many of them can share one thread. Launching 100,000 coroutines that each wait one second is fine. Starting 100,000 threads is not.'),
    ('note', 'interview', 'Say it better than "light-weight threads"',
     'A sharper answer: "A coroutine is a suspendable computation. It runs on a thread, but when it suspends it releases the thread, so thousands of coroutines can share a few threads. The code stays sequential, and cancellation and errors follow the structure of the code."'),
  ],
  takeaways=[
    'The main thread must never wait on slow work, or the UI freezes.',
    'A coroutine suspends instead of blocking, so the thread stays free.',
    'Coroutine code reads top to bottom, unlike nested callbacks.',
  ],
  checks=[
    dict(id='k-why-1', kind='output', diff='easy', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() {
    var done = 0
    runBlocking {
        repeat(100_000) {
            launch {
                delay(1_000)
                done++
            }
        }
    }
    println(done)
}''',
         options=['100000', '0', 'It crashes with OutOfMemoryError', 'A number below 100000'], answer=0,
         why='Each coroutine is a small object, so 100,000 of them waiting one second is fine. runBlocking waits for all its children, and they all run on its one thread, so the counter is safe and ends at 100000. The whole thing takes about one second, not 100,000.'),
    dict(id='k-why-2', kind='predict', diff='easy',
         q='This runs when the user taps a button. What happens?',
         code='''button.setOnClickListener {
    val report = api.downloadReportBlocking()  // takes 6 s
    textView.text = report.title
}''',
         options=['The screen freezes for 6 seconds and Android may show an ANR dialog',
                  'The download moves to a background thread on its own',
                  'It crashes immediately with NetworkOnMainThreadException in every case',
                  'Nothing visible: the text appears after 6 seconds'], answer=0,
         why='Click listeners run on the main thread, so a 6 second blocking call stops every frame and touch. Past 5 seconds of an unanswered input event Android can show an ANR. (Real network calls on the main thread usually throw NetworkOnMainThreadException in strict mode, but any slow blocking work freezes the UI.)'),
  ])

# ------------------------------------------------------------------ 2
lesson(id='suspend', slug='suspend-functions', title='What suspend really does', min=5,
  sum='Suspension points, the Continuation, and why suspend is not "background".',
  body=[
    ('p', '`suspend` marks a function that may pause. You can call it only from a coroutine or from another suspend function. Pausing does not block the thread: the function hands the thread back and continues later.'),
    ('scene', 'suspend'),
    ('h', 'Under the hood: a state machine'),
    ('p', 'The compiler rewrites every suspend function. It adds a hidden last parameter, a `Continuation`, and splits the body at each suspension point into numbered states. The locals that are needed later are stored in the continuation. When the awaited result arrives, the continuation is resumed and the function jumps to the next state.'),
    ('code', '''// What you write
suspend fun loadProfile(id: String): Profile

// Roughly what the JVM sees
fun loadProfile(id: String, cont: Continuation<Profile>): Any?
// returns COROUTINE_SUSPENDED while it waits, or the Profile''', 'Continuation-passing style, simplified'),
    ('p', 'This is called continuation-passing style (CPS). No thread sits and waits. The "waiting" is just a continuation object stored until someone resumes it.'),
    ('h', 'Suspension points'),
    ('p', 'A coroutine can only pause where it calls another suspend function: `delay`, `await`, `withContext`, a Retrofit or Room call. Between those calls it runs like ordinary code and keeps the thread busy.'),
    ('h', 'suspend does not mean background'),
    ('p', 'Adding `suspend` does not move work off the main thread. A suspend function that does heavy CPU work or calls a blocking API still blocks whichever thread called it. Making a function safe to call from the main thread is the job of `withContext`, which comes in lesson 4.'),
    ('note', 'trap', 'A suspend modifier changes nothing here',
     '`suspend fun parse(json: String) = gson.fromJson(json, Feed::class.java)` has no suspension point. It runs on the caller\'s thread, so called from the main thread it blocks the main thread.'),
    ('h', 'Turning a callback into a suspend function'),
    ('code', '''suspend fun FusedLocationProviderClient.awaitLocation(): Location =
    suspendCancellableCoroutine { cont ->
        lastLocation
            .addOnSuccessListener { cont.resume(it) }
            .addOnFailureListener { cont.resumeWithException(it) }
    }''', 'suspendCancellableCoroutine gives you the continuation to resume'),
    ('note', 'interview', 'How do coroutines work internally?',
     'Mention three things: the compiler turns suspend functions into a state machine (CPS), the Continuation stores where to resume and the locals, and suspending returns the thread to the dispatcher instead of blocking it. Bonus: you wrap callback APIs with suspendCancellableCoroutine.'),
  ],
  takeaways=[
    'A suspend function pauses only at calls to other suspend functions.',
    'The compiler saves its progress in a Continuation, so no thread waits.',
    'suspend alone does not make code main-safe.',
  ],
  checks=[
    dict(id='k-suspend-1', kind='output', diff='medium', run=True,
         q='Both coroutines run on the same single thread. What does this print?',
         code='''import kotlinx.coroutines.*

suspend fun step(name: String) {
    println("$name start")
    delay(100)
    println("$name end")
}

fun main() = runBlocking<Unit> {
    launch { step("A") }
    launch { step("B") }
}''',
         options=['A start\nA end\nB start\nB end', 'A start\nB start\nA end\nB end', 'B start\nA start\nB end\nA end', 'A start\nB start\nB end\nA end'], answer=1,
         why='When A reaches delay() it suspends and frees the thread, so B starts right away. After 100 ms A resumes first because it was scheduled first. One thread, two coroutines, no blocking.'),
    dict(id='k-suspend-2', kind='predict', diff='medium',
         q='hash() is called from viewModelScope.launch, on the main thread. What happens?',
         code='''suspend fun hash(bytes: ByteArray): String {
    // about 300 ms of CPU work
    return sha256(bytes).toHex()
}''',
         options=['The main thread is blocked for about 300 ms',
                  'It runs on Dispatchers.Default because it is a suspend function',
                  'It runs on a new thread created for the call',
                  'It does not compile: suspend functions need a suspension point'], answer=0,
         why='suspend does not change threads. There is no suspension point and no withContext, so the work runs on the caller\'s thread, the main thread. Wrap it in withContext(Dispatchers.Default) to make it main-safe. (It compiles; the IDE only warns about a redundant suspend modifier.)'),
  ])

# ------------------------------------------------------------------ 3
lesson(id='builders', slug='launch-and-async', title='launch, async and runBlocking', min=5,
  sum='Starting coroutines, running calls in parallel, and the one builder to avoid.',
  body=[
    ('p', 'A builder starts a coroutine. Two of them do almost all the work in an app: `launch` and `async`.'),
    ('h', 'launch: start work, get a Job'),
    ('p', '`launch` starts a coroutine and returns a `Job`, a handle you can cancel or join. It has no result. Use it for work that changes state: load a screen, save a form, refresh a list.'),
    ('h', 'async: start now, read the result later'),
    ('p', '`async` returns a `Deferred<T>`. It starts right away, and `await()` suspends until the value is ready. Its real use is running independent calls **at the same time**.'),
    ('scene', 'async'),
    ('code', '''suspend fun loadDashboard(): Dashboard = coroutineScope {
    val profile = async { api.profile() }
    val orders = async { api.orders() }
    Dashboard(profile.await(), orders.await())   // about max(a, b), not a + b
}''', 'Start both, then await both'),
    ('note', 'trap', 'async that is still sequential',
     '`val a = async { one() }.await()` followed by `val b = async { two() }.await()` waits for the first call before the second one starts. Start every async first, then call await.'),
    ('h', 'runBlocking: a bridge, not a tool for apps'),
    ('p', '`runBlocking` starts a coroutine and **blocks the current thread** until it finishes. It exists for `main()` functions and scripts. On Android it would freeze the main thread, and in tests you use `runTest` instead.'),
    ('table', ['Builder', 'Returns', 'Blocks the thread?', 'Use it for'], [
        ['launch', 'Job', 'No', 'Work without a result'],
        ['async', 'Deferred<T>', 'No', 'Parallel calls that return values'],
        ['runBlocking', 'T', 'Yes', 'main() and scripts only'],
    ]),
    ('h', 'The Job lifecycle'),
    ('p', 'A Job goes from **Active** to **Completing** (its own work is done, children are still running) to **Completed**. When it is cancelled or fails it goes through **Cancelling** to **Cancelled**. `job.join()` suspends until it is finished, and `isActive`, `isCompleted` and `isCancelled` tell you where it is.'),
    ('note', 'interview', 'launch vs async',
     'launch returns a Job and has no result; async returns a Deferred and you read the result with await. They also differ in errors: an exception in launch goes to the parent right away, while async keeps it and throws it at await(). Inside a normal scope the failure still cancels the parent either way.'),
  ],
  takeaways=[
    'launch for work without a result; async for values you need, in parallel.',
    'Start every async before you await any of them.',
    'runBlocking blocks a thread: keep it out of app code.',
  ],
  checks=[
    dict(id='k-builders-1', kind='output', diff='medium', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*
import kotlin.system.measureTimeMillis

fun main() = runBlocking {
    val took = measureTimeMillis {
        val a = async { delay(300); 1 }.await()
        val b = async { delay(300); 2 }.await()
        println(a + b)
    }
    println(if (took >= 600) "about 600 ms" else "about 300 ms")
}''',
         options=['3\nabout 300 ms', '3\nabout 600 ms', 'about 300 ms\n3', '12\nabout 600 ms'], answer=1,
         why='Each await() is called right after its async starts, so the second delay only begins when the first one is over. The calls run one after the other: about 600 ms. Start both, then await, to get about 300 ms.'),
    dict(id='k-builders-2', kind='output', diff='easy', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch {
        delay(200)
        println("work")
    }
    println("started")
    job.join()
    println("joined")
}''',
         options=['work\nstarted\njoined', 'started\njoined\nwork', 'started\nwork\njoined', 'started\njoined'], answer=2,
         why='launch returns at once, so "started" prints first. join() suspends until the job is done, so "work" prints before "joined".'),
  ])

# ------------------------------------------------------------------ 4
lesson(id='dispatchers', slug='dispatchers-and-withcontext', title='Dispatchers and withContext', min=5,
  sum='Which thread a coroutine runs on, and how to switch safely.',
  body=[
    ('p', 'A **dispatcher** decides which thread or thread pool a coroutine runs on. You pick it when you launch, or switch to another one for a block of work with `withContext`.'),
    ('table', ['Dispatcher', 'Threads', 'Use it for'], [
        ['Dispatchers.Main', 'The main thread', 'Updating the UI, calling main-safe suspend functions'],
        ['Dispatchers.IO', 'A large shared pool (64 by default)', 'Blocking I/O: files, old blocking SDKs, JDBC'],
        ['Dispatchers.Default', 'One per CPU core (at least 2)', 'CPU work: parsing, sorting, diffing, images'],
        ['Dispatchers.Unconfined', 'Whatever thread resumes it', 'Rarely in apps; avoid'],
    ]),
    ('scene', 'dispatchers'),
    ('h', 'withContext switches and comes back'),
    ('p', '`withContext(dispatcher) { }` suspends the coroutine, runs the block on the other dispatcher, and returns the block\'s result back where you were. The code still reads top to bottom.'),
    ('code', '''class ReportRepository(
    private val dao: ReportDao,
    private val io: CoroutineDispatcher = Dispatchers.IO,
) {
    // main-safe: callers can use it from the main thread
    suspend fun exportCsv(file: File) = withContext(io) {
        file.bufferedWriter().use { out ->
            dao.allRows().forEach { out.appendLine(it.toCsv()) }
        }
    }
}''', 'The repository owns the switch, so every caller is safe'),
    ('p', 'Put the `withContext` inside the function that does the blocking work. Then the function is **main-safe**: anyone can call it from the main thread. Retrofit and Room suspend functions are already main-safe, so they need no wrapper.'),
    ('note', 'tip', 'Inject dispatchers',
     'Pass the dispatcher in through the constructor, as above. In tests you swap it for a test dispatcher and control time, instead of waiting on real threads.'),
    ('h', 'Main and Main.immediate'),
    ('p', '`viewModelScope` and `lifecycleScope` use `Dispatchers.Main.immediate`. If the code is already on the main thread it runs right away instead of being posted to the end of the queue, which avoids a frame of delay.'),
    ('note', 'interview', 'IO or Default?',
     'Default is sized to the CPU cores, so CPU work does not fight over too many threads. IO allows many more threads because they spend most of their time waiting. IO and Default share threads under the hood, so switching between them is often cheap. Using IO for heavy CPU work oversubscribes the cores.'),
  ],
  takeaways=[
    'Main for UI, IO for blocking I/O, Default for CPU work.',
    'withContext switches for one block and returns the result.',
    'Make functions main-safe where the blocking work happens.',
  ],
  checks=[
    dict(id='k-disp-1', kind='output', diff='easy', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    println("1")
    val r = withContext(Dispatchers.Default) {
        println("2")
        3
    }
    println(r)
    println("4")
}''',
         options=['1\n4\n2\n3', '1\n2\n4\n3', '1\n2\n3\n4', '2\n1\n3\n4'], answer=2,
         why='withContext suspends the caller until the block is done and returns its value. So the order stays sequential: 1, 2 (on a Default thread), 3, 4.'),
    dict(id='k-disp-2', kind='bug', diff='medium',
         q='Which line can freeze the screen?',
         code='''class FeedViewModel(private val repo: FeedRepo) : ViewModel() {
    fun load() = viewModelScope.launch {
        val raw = repo.download()          // Retrofit suspend call
        val items = parseHugeJson(raw)     // ~400 ms of CPU work
        _state.value = FeedState(items)
    }
}''',
         answer=4,
         fix='''val items = withContext(Dispatchers.Default) {
    parseHugeJson(raw)
}''',
         why='viewModelScope runs on the main thread. The Retrofit call is main-safe, but parsing is plain CPU work that runs wherever it is called, so it blocks the main thread for about 400 ms. Move it to Default.'),
  ])

# ------------------------------------------------------------------ 5
lesson(id='scopes', slug='scopes-and-structured-concurrency', title='Scopes and structured concurrency', min=6,
  sum='Why every coroutine has a parent, and the scopes you use on Android.',
  body=[
    ('p', 'Every coroutine runs in a **CoroutineScope**. The rule of structured concurrency is simple: **a coroutine cannot outlive the scope it was started in.**'),
    ('list', [
        'A parent is not finished until all its children are finished.',
        'Cancelling a parent cancels all its children.',
        'A child that fails cancels its parent (more in lesson 7).',
    ]),
    ('scene', 'tree'),
    ('h', 'The scopes you will use on Android'),
    ('table', ['Scope', 'Cancelled when', 'Notes'], [
        ['viewModelScope', 'The ViewModel is cleared', 'Main.immediate + SupervisorJob'],
        ['lifecycleScope', 'The Activity or Fragment is destroyed', 'Use repeatOnLifecycle to collect flows'],
        ['rememberCoroutineScope()', 'The composable leaves the composition', 'For events like a click in Compose'],
        ['coroutineScope { }', 'Its block and children finish', 'Inside suspend functions, for parallel work'],
        ['GlobalScope', 'Never', 'No parent: avoid in app code'],
    ]),
    ('h', 'CoroutineContext in one minute'),
    ('p', 'A scope holds a **CoroutineContext**: a small map of elements such as the `Job`, the dispatcher, a name and an exception handler. You combine them with `+`. A child inherits its parent\'s context but gets its own Job, linked to the parent\'s Job.'),
    ('code', '''class Player : Closeable {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    fun play(track: Track) = scope.launch { /* ... */ }

    override fun close() = scope.cancel()   // nothing outlives the player
}''', 'Your own scope for a class with a lifecycle'),
    ('note', 'trap', 'Passing a Job breaks the tree',
     '`viewModelScope.launch(Job()) { }` gives the coroutine a new parent: that Job, not the ViewModel\'s. It is no longer cancelled in onCleared(). Leave the Job out.'),
    ('h', 'Work that must finish'),
    ('p', 'Some work should finish even if the user leaves the screen, like saving a draft. Do not reach for GlobalScope. Use an application-wide scope that you inject (often called `externalScope`), or WorkManager if it must survive the process being killed.'),
    ('note', 'interview', 'Why structured concurrency?',
     'It makes leaks and lost errors hard. Work is tied to a lifecycle through its scope, cancellation flows down the tree, and errors flow up to a place that handles them. GlobalScope gives up all three.'),
  ],
  takeaways=[
    'A coroutine cannot outlive its scope; parents wait for children.',
    'Use viewModelScope, lifecycleScope and rememberCoroutineScope on Android.',
    'Avoid GlobalScope and passing a new Job() to launch.',
  ],
  checks=[
    dict(id='k-scope-1', kind='output', diff='easy', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    coroutineScope {
        launch { delay(200); println("child 1") }
        launch { delay(100); println("child 2") }
    }
    println("scope done")
}''',
         options=['scope done\nchild 2\nchild 1', 'child 1\nchild 2\nscope done', 'child 2\nchild 1\nscope done', 'child 2\nscope done\nchild 1'], answer=2,
         why='coroutineScope does not return until all its children finish. child 2 has the shorter delay, so it prints first, then child 1, then "scope done".'),
    dict(id='k-scope-2', kind='bug', diff='medium',
         q='Which line stops this upload from being cancelled with the ViewModel?',
         code='''class UploadViewModel(private val repo: Repo) : ViewModel() {
    fun upload(file: File) {
        viewModelScope.launch(Job()) {
            repo.upload(file)
            _done.value = true
        }
    }
}''',
         answer=3,
         fix='''viewModelScope.launch {   // child of viewModelScope again
    repo.upload(file)
    _done.value = true
}''',
         why='The Job passed to launch becomes the parent of the new coroutine, replacing viewModelScope\'s Job. When the ViewModel is cleared, this coroutine is not cancelled and can update state nobody observes.'),
  ])

# ------------------------------------------------------------------ 6
lesson(id='cancel', slug='cancellation', title='Cancellation', min=5,
  sum='Cooperative cancellation, CancellationException and timeouts.',
  body=[
    ('p', 'Cancellation is **cooperative**. `job.cancel()` does not stop a thread. It marks the Job as cancelling, and the code stops at the next point that checks.'),
    ('scene', 'cancel'),
    ('p', 'Every suspend function in kotlinx.coroutines checks for you: `delay`, `yield`, `withContext`, `await`, Flow\'s `emit`. A loop that only does CPU work never reaches one, so you check yourself.'),
    ('code', '''suspend fun compress(frames: List<Frame>) = withContext(Dispatchers.Default) {
    frames.map { frame ->
        ensureActive()          // throws if the coroutine was cancelled
        encoder.encode(frame)
    }
}''', 'Check once per item of work'),
    ('h', 'Cancellation is an exception'),
    ('p', 'A cancelled coroutine resumes by throwing `CancellationException`. That is why `finally` blocks run, and why you must not swallow it. `catch (e: Exception)` and `runCatching` both catch it, and the coroutine happily continues after it was cancelled.'),
    ('code', '''try {
    api.fetch()
} catch (e: CancellationException) {
    throw e                  // let cancellation through
} catch (e: IOException) {
    _state.value = UiState.Error
}''', 'Catch the errors you mean, and rethrow cancellation'),
    ('h', 'Cleanup that needs to suspend'),
    ('p', 'Inside `finally` the coroutine is already cancelled, so any suspend call there throws at once. If cleanup must suspend, for example to save to the database, wrap it in `withContext(NonCancellable) { }`.'),
    ('h', 'Timeouts'),
    ('p', '`withTimeout(5_000) { }` cancels the block after 5 seconds and throws `TimeoutCancellationException`. `withTimeoutOrNull` returns null instead, which is usually easier to handle.'),
    ('note', 'interview', 'What happens to a while (true) loop?',
     'Nothing, unless it checks. cancel() only flips the Job to cancelling. The loop has to call a suspending function, check isActive, or call ensureActive() or yield(). Then mention that CancellationException must not be swallowed.'),
  ],
  takeaways=[
    'cancel() asks; the code has to check (isActive, ensureActive(), yield()).',
    'Never swallow CancellationException; runCatching does.',
    'Suspend in finally only inside withContext(NonCancellable).',
  ],
  checks=[
    dict(id='k-cancel-1', kind='output', diff='medium', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch(Dispatchers.Default) {
        val end = System.currentTimeMillis() + 300
        var i = 0L
        while (System.currentTimeMillis() < end) { i++ }
        println("loop finished")
    }
    delay(50)
    job.cancelAndJoin()
    println("cancelled")
}''',
         options=['cancelled', 'loop finished\ncancelled', 'cancelled\nloop finished', 'It throws CancellationException'], answer=1,
         why='The loop never suspends and never checks isActive, so cancel() has no effect on it. It runs for its full 300 ms and prints "loop finished". cancelAndJoin() waits for it, then "cancelled" prints.'),
    dict(id='k-cancel-2', kind='output', diff='hard', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    val job = launch {
        try {
            delay(1_000)
        } finally {
            delay(10)
            println("saved")
        }
    }
    delay(50)
    job.cancelAndJoin()
    println("end")
}''',
         options=['saved\nend', 'end\nsaved', 'end', 'saved'], answer=2,
         why='The finally block runs, but the coroutine is already cancelled, so delay(10) throws CancellationException straight away and "saved" never prints. Wrap the cleanup in withContext(NonCancellable) to let it suspend.'),
  ])

# ------------------------------------------------------------------ 7
lesson(id='exceptions', slug='exceptions-and-supervisorjob', title='Exceptions and SupervisorJob', min=6,
  sum='Where an error goes, how SupervisorJob changes that, and where to catch.',
  body=[
    ('p', 'With a regular `Job`, a failure goes **up**. The failed child cancels its parent, the parent cancels all its other children, and the exception keeps going until it reaches the top of the scope.'),
    ('scene', 'exceptions'),
    ('h', 'SupervisorJob and supervisorScope'),
    ('p', 'Under a `SupervisorJob`, a child\'s failure does not cancel its siblings or the parent. `viewModelScope` uses one, so a failed refresh does not kill the other work on the screen. Inside a suspend function, `supervisorScope { }` does the same for its children.'),
    ('h', 'Where to catch'),
    ('list', [
        '**Inside the coroutine**, around the call that can fail. This is almost always the right place.',
        '**launch** throws to its parent straight away. An uncaught exception at the top reaches the `CoroutineExceptionHandler` if the scope has one, otherwise it crashes the app.',
        '**async** stores the exception and throws it at `await()`. In a regular scope it still cancels the parent, even if you catch around await.',
    ]),
    ('note', 'trap', 'try/catch around launch catches nothing',
     '`try { scope.launch { error("x") } } catch (e: Exception) { }` does not work. launch returns immediately; the exception happens later, inside the coroutine. Put the try/catch inside the block.'),
    ('code', '''val handler = CoroutineExceptionHandler { _, e ->
    log.e("Unhandled", e)       // last resort: report, don't recover
}

val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main + handler)''', 'A handler only works on the root of the scope'),
    ('p', 'A `CoroutineExceptionHandler` is a last-resort reporter. It works on top-level coroutines (and on direct children of a supervisor). It does nothing for async, and you cannot resume work from it.'),
    ('note', 'interview', 'Why does viewModelScope use SupervisorJob?',
     'Because the screen runs independent jobs: load the feed, refresh stories, send analytics. With a regular Job, one failed call would cancel the scope and every other job, and the ViewModel could not start new work. With SupervisorJob each launch fails on its own.'),
  ],
  takeaways=[
    'Regular Job: one failure cancels the parent and all siblings.',
    'SupervisorJob and supervisorScope keep failures isolated.',
    'Catch inside the coroutine; the handler is only a last resort.',
  ],
  checks=[
    dict(id='k-exc-1', kind='output', diff='medium', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() = runBlocking {
    val handler = CoroutineExceptionHandler { _, e ->
        println("handled ${e.message}")
    }
    supervisorScope {
        launch(handler) { delay(10); throw RuntimeException("boom") }
        launch { delay(50); println("sibling done") }
    }
    println("end")
}''',
         options=['handled boom\nend', 'handled boom\nsibling done\nend', 'sibling done\nend', 'It crashes with RuntimeException'], answer=1,
         why='In supervisorScope the failing child does not cancel its sibling. Children of a supervisor use their own handler, so "handled boom" prints, the sibling finishes, and the scope completes normally.'),
    dict(id='k-exc-2', kind='output', diff='hard', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*

fun main() {
    try {
        runBlocking {
            try {
                launch { throw IllegalStateException("x") }
            } catch (e: Exception) {
                println("inner catch")
            }
            println("after launch")
        }
    } catch (e: IllegalStateException) {
        println("outer catch")
    }
}''',
         options=['inner catch\nafter launch', 'after launch\nouter catch', 'inner catch\nouter catch', 'after launch\ninner catch'], answer=1,
         why='launch only schedules the child, so the inner try/catch has nothing to catch and "after launch" prints. Then the child runs and fails, which cancels runBlocking, and runBlocking rethrows the exception to the outer catch.'),
  ])

# ------------------------------------------------------------------ 8
lesson(id='flow', slug='flow-basics', title='Flow: values over time', min=6,
  sum='Cold flows, operators, flowOn and error handling.',
  body=[
    ('p', 'A suspend function returns one value. A `Flow` returns **many values over time**: search results as you type, a database table that changes, a location every few seconds.'),
    ('scene', 'flow'),
    ('p', 'A plain `flow { }` is **cold**. Building it runs nothing. The block runs when someone calls `collect`, and it runs again, from the start, for every collector.'),
    ('code', '''fun prices(symbol: String): Flow<Double> = flow {
    while (true) {
        emit(api.price(symbol))
        delay(5_000)
    }
}

viewModelScope.launch {
    prices("ACME")
        .map { it.roundTo(2) }
        .collect { _price.value = it }
}''', 'A producer, an operator and a collector'),
    ('h', 'Operators'),
    ('p', '**Intermediate** operators return a new Flow and run nothing yet: `map`, `filter`, `onEach`, `debounce`, `distinctUntilChanged`, `flatMapLatest`, `combine`. **Terminal** operators start the flow and suspend: `collect`, `first`, `toList`, or `launchIn(scope)`.'),
    ('code', '''val results: Flow<List<Item>> = query
    .debounce(300)                    // wait until typing pauses
    .filter { it.length >= 2 }
    .distinctUntilChanged()
    .flatMapLatest { repo.search(it) }  // cancel the old search''', 'The classic search box'),
    ('h', 'flowOn changes the producer\'s thread'),
    ('p', '`flowOn(Dispatchers.IO)` runs everything **above** it on IO, while `collect` stays where it was called. Do not call `withContext` around `emit` inside `flow { }`; Flow checks this and throws, because values must reach the collector in its own context.'),
    ('h', 'Errors'),
    ('p', '`catch { }` handles exceptions from **upstream** operators and can emit a fallback value. `retry(3)` re-collects the upstream after a failure. An exception thrown inside `collect` itself is not caught by `catch`, it goes to the coroutine.'),
    ('note', 'interview', 'Why flatMapLatest for search?',
     'Each new query cancels the search still running for the old one, so results for "ab" never overwrite results for "abc". flatMapConcat would queue them, and flatMapMerge would run them all at once and let them finish in any order.'),
  ],
  takeaways=[
    'A cold flow runs only when collected, once per collector.',
    'Intermediate operators build the chain; terminal operators run it.',
    'flowOn moves the producer; catch only covers upstream.',
  ],
  checks=[
    dict(id='k-flow-1', kind='output', diff='medium', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val f = flow {
        println("start")
        emit(1); emit(2); emit(3)
    }
    println("created")
    f.map { it * 10 }.filter { it != 20 }.collect { println(it) }
    println("first ${f.first()}")
}''',
         options=['start\ncreated\n10\n30\nfirst 1', 'created\nstart\n10\n30\nfirst 1', 'created\nstart\n10\n30\nstart\nfirst 1', 'created\nstart\n10\n20\n30\nstart\nfirst 1'], answer=2,
         why='Building the flow prints nothing, so "created" comes first. collect starts the producer: "start", then 10 and 30 (20 is filtered out). first() collects again, so the cold flow prints "start" a second time before returning 1.'),
    dict(id='k-flow-2', kind='output', diff='hard', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

@OptIn(ExperimentalCoroutinesApi::class)
fun main() = runBlocking {
    flowOf("a", "ab", "abc")
        .onEach { delay(100) }
        .flatMapLatest { q -> flow { delay(150); emit("results for $q") } }
        .collect { println(it) }
}''',
         options=['results for a\nresults for ab\nresults for abc', 'results for abc', 'results for a\nresults for abc', 'Nothing'], answer=1,
         why='A new query arrives every 100 ms, but each search takes 150 ms. flatMapLatest cancels the running search when the next query comes in, so only the last one, "abc", finishes.'),
  ])

# ------------------------------------------------------------------ 9
lesson(id='hot', slug='stateflow-and-sharedflow', title='StateFlow and SharedFlow', min=6,
  sum='Hot flows for UI state and events, and how to collect them safely.',
  body=[
    ('p', 'A **hot** flow exists whether or not anyone collects it. Collectors join the stream that is already running. Kotlin has two: `StateFlow` and `SharedFlow`.'),
    ('scene', 'hot'),
    ('table', ['', 'StateFlow', 'SharedFlow', 'LiveData'], [
        ['Initial value', 'Required', 'None', 'Optional'],
        ['New collector gets', 'The current value', 'The last `replay` values (0 by default)', 'The current value'],
        ['Equal values', 'Skipped', 'Delivered', 'Delivered'],
        ['Lifecycle-aware', 'No: collect with repeatOnLifecycle', 'No', 'Yes'],
        ['Kotlin-only, testable without Android', 'Yes', 'Yes', 'No'],
    ]),
    ('h', 'UI state with StateFlow'),
    ('code', '''class ProfileViewModel(repo: ProfileRepo) : ViewModel() {
    private val _ui = MutableStateFlow(ProfileUi(loading = true))
    val ui: StateFlow<ProfileUi> = _ui.asStateFlow()

    fun rename(name: String) = _ui.update { it.copy(name = name) }
}''', 'Expose read-only state, update it atomically'),
    ('p', 'StateFlow is **conflated**: a slow collector only sees the latest value, and setting a value equal to the current one does nothing. Make the state an immutable data class and always set a new copy. Mutating a list in place and setting it again will not emit.'),
    ('h', 'From a cold flow to state: stateIn'),
    ('code', '''val feed: StateFlow<FeedUi> = repo.observeFeed()
    .map { FeedUi(items = it) }
    .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), FeedUi())''', 'Shared by all collectors, stopped when nobody watches'),
    ('p', '`WhileSubscribed(5_000)` keeps the upstream running for 5 seconds after the last collector leaves. A rotation reconnects within that time, so the database query is not restarted, but going to the background does stop it.'),
    ('h', 'Collect with the lifecycle'),
    ('code', '''// Views
viewLifecycleOwner.lifecycleScope.launch {
    viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
        viewModel.ui.collect { render(it) }
    }
}

// Compose
val ui by viewModel.ui.collectAsStateWithLifecycle()''', 'Stop collecting in the background'),
    ('h', 'One-off events'),
    ('p', 'A `MutableSharedFlow()` with no replay drops an event when nobody is collecting, for example during a rotation. A `Channel` buffers events until they are received (`receiveAsFlow()`), which is why many apps use it for navigation and snackbars. Many teams avoid the problem by keeping the event in state and clearing it once it is shown.'),
    ('note', 'interview', 'StateFlow vs SharedFlow',
     'StateFlow is a SharedFlow with replay = 1, a required initial value and equality-based conflation: ideal for state. SharedFlow is configurable (replay, buffer, overflow) and suits broadcasts. For one-time events that must not be lost, mention Channel or modelling the event as state.'),
  ],
  takeaways=[
    'StateFlow for state: always has a value, skips duplicates.',
    'SharedFlow for broadcasts; Channel or state for events you cannot lose.',
    'Collect with repeatOnLifecycle or collectAsStateWithLifecycle.',
  ],
  checks=[
    dict(id='k-hot-1', kind='output', diff='hard', run=True,
         q='Everything runs on one thread. What does this print?',
         code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val state = MutableStateFlow(0)
    val job = launch { state.collect { println("got $it") } }
    delay(50)
    state.value = 1
    state.value = 1
    delay(50)
    state.value = 2
    state.value = 3
    delay(50)
    job.cancel()
}''',
         options=['got 0\ngot 1\ngot 1\ngot 2\ngot 3', 'got 0\ngot 1\ngot 2\ngot 3', 'got 0\ngot 1\ngot 3', 'got 1\ngot 3'], answer=2,
         why='The collector gets the initial 0. Setting 1 twice emits once, because StateFlow skips equal values. 2 and 3 are set without suspending in between, so the collector never runs while the value is 2 and only sees 3: StateFlow is conflated.'),
    dict(id='k-hot-2', kind='output', diff='medium', run=True,
         q='What does this print?',
         code='''import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*

fun main() = runBlocking {
    val events = MutableSharedFlow<String>()
    events.emit("toast")          // nobody is collecting yet
    val job = launch { events.collect { println("got $it") } }
    delay(50)
    events.emit("snackbar")
    delay(50)
    job.cancel()
    println("end")
}''',
         options=['got toast\ngot snackbar\nend', 'got snackbar\nend', 'end', 'got toast\nend'], answer=1,
         why='A SharedFlow with no replay keeps nothing. "toast" is emitted while there are no collectors, so it is dropped. The collector only receives "snackbar".'),
  ])

# ------------------------------------------------------------------ 10
lesson(id='final', slug='interview-check', title='Interview check', min=10, final=True,
  sum='Interview-style code challenges and a scenario on coroutines and Flow.',
  body=[
    ('p', 'Six code challenges and one interview scenario, picked from the Droidly challenge bank on coroutines and Flow. Retakes pick different ones. Each answer shows why, and your score is saved with the course.'),
  ],
  takeaways=[], checks=[])
