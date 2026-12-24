"""Short course: Android fundamentals for interviews (built by tools/build_courses.py). Block format: see coroutines.py."""

COURSE = {
    'id': 'fundamentals',
    'slug': 'android-fundamentals',
    'name': 'Android Fundamentals',
    'short': 'Android Fundamentals',
    'title': 'Android Fundamentals Course for Interviews',
    'desc': 'A free short course on Android fundamentals for interviews: the main thread, lifecycles, configuration changes, the back stack, background work and leaks.',
    'h1': 'Android Fundamentals',
    'intro': 'Ten short lessons on how Android really runs your app: the main thread, Activity and Fragment lifecycles, rotation and process death, tasks, background work and memory. Animations show each moving part, and every lesson ends with a quick check.',
    'level': 'SDE 1 to SDE 3',
    'cover': '/assets/img/home/course-fundamentals.webp',
    'scenes_js': 'course-anim-fundamentals.js',
    'final': {'topics': {'android': 4, 'performance': 2}, 'code': '4 code challenges on Android and 2 on performance'},
    'practice': ('/android-fundamentals-interview-questions', 'Practise Android questions'),
    'topic_name': 'Android fundamentals',
    'more': [('/concept_android_fundamentals', 'The full Android fundamentals lesson'), ('/android-fundamentals-interview-questions', 'Android fundamentals interview questions'), ('/android-performance-interview-questions', 'Android performance interview questions')],
    'outcomes': [
        'Explain the main thread, its message loop, and what causes an ANR',
        'Walk through the Activity and Fragment lifecycles, callback by callback',
        'Keep state through rotation and process death',
        'Reason about tasks, launch modes and Intent flags',
        'Pick the right tool for background work, and find memory leaks',
    ],
    'questions': [
        'What happens when you rotate the screen?',
        'Does a ViewModel survive process death?',
        'Why use viewLifecycleOwner in a Fragment?',
        'What is the difference between singleTop and singleTask?',
        'When would you use WorkManager instead of a coroutine?',
        'How do you find and fix a memory leak?',
    ],
    'lessons': [],
}

def lesson(**k): COURSE['lessons'].append(k)

# ------------------------------------------------------------------ 1
lesson(id='runs', slug='how-an-android-app-runs', title='How an Android app runs', min=5,
  sum='Processes, the four components, and the main thread\'s message loop.',
  body=[
    ('p', 'When the user taps your icon, Android starts a **Linux process** for your app by forking Zygote, a process that already has the framework loaded. It creates your `Application`, then the Activity the user asked for. Everything runs on one thread to begin with: the **main thread**, also called the UI thread.'),
    ('h', 'The four components'),
    ('table', ['Component', 'What it is for'], [
        ['Activity', 'One screen the user interacts with'],
        ['Service', 'Work without a UI, like music playback'],
        ['BroadcastReceiver', 'Reacting to system or app events'],
        ['ContentProvider', 'Sharing data with other apps through URIs'],
    ]),
    ('p', 'You declare them in the manifest, and the **system** creates them, not you. That is why you never call `MainActivity()` yourself: you ask the system with an Intent, and it decides when to create, pause or destroy the component.'),
    ('h', 'The main thread is a loop'),
    ('p', 'The main thread runs a `Looper` that takes messages from a `MessageQueue` one at a time: draw a frame, deliver a touch, call a lifecycle callback, run something you posted with a `Handler`.'),
    ('scene', 'looper'),
    ('p', 'Because it is one loop, one slow message delays everything behind it. If the app does not respond to an input event within about 5 seconds, Android shows the "App isn\'t responding" (ANR) dialog.'),
    ('code', '''// Runs after the current message (and everything already queued)
Handler(Looper.getMainLooper()).post { showTooltip() }

// Views have the same thing, handy once the view is laid out
binding.chart.post { binding.chart.animateIn() }''', 'Posting work to the main thread'),
    ('note', 'interview', 'What happens on a cold start?',
     'The process is forked from Zygote, then Application.attachBaseContext, then every ContentProvider\'s onCreate, then Application.onCreate, then the first Activity. That is why libraries that initialise through a ContentProvider slow down startup, and why Jetpack App Startup exists.'),
  ],
  takeaways=[
    'Each app runs in its own process; the system creates its components.',
    'The main thread is one loop over a message queue.',
    'A slow message blocks frames and input, and can cause an ANR.',
  ],
  checks=[
    dict(id='f-runs-1', kind='predict', diff='medium',
         q='In what order do the three log lines appear?',
         code='''override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    Handler(Looper.getMainLooper()).post { Log.d("T", "posted") }
    Log.d("T", "onCreate")
}

override fun onResume() {
    super.onResume()
    Log.d("T", "onResume")
}''',
         options=['onCreate, onResume, posted', 'posted, onCreate, onResume', 'onCreate, posted, onResume', 'It depends on the device'], answer=0,
         why='Launching an Activity runs onCreate, onStart and onResume while handling one message on the main thread. The posted runnable is queued behind that message, so it runs after onResume.'),
    dict(id='f-runs-2', kind='predict', diff='medium',
         q='On a cold start, in what order do these run?',
         code='''class App : Application() {
    override fun onCreate() { super.onCreate(); log("Application") }
}
class InitProvider : ContentProvider() {
    override fun onCreate(): Boolean { log("Provider"); return true }
    // ...
}
class MainActivity : AppCompatActivity() {
    override fun onCreate(s: Bundle?) { super.onCreate(s); log("Activity") }
}''',
         options=['Application, Provider, Activity', 'Provider, Application, Activity', 'Activity, Application, Provider', 'Application, Activity, Provider'], answer=1,
         why='ContentProviders are created before Application.onCreate (after attachBaseContext). That is how some libraries initialise themselves without any code in your Application, and why too many of them slow startup.'),
  ])

# ------------------------------------------------------------------ 2
lesson(id='lifecycle', slug='activity-lifecycle', title='The Activity lifecycle', min=5,
  sum='Every callback, when it runs, and what belongs in each.',
  body=[
    ('p', 'An Activity moves between a few states as the user comes and goes, and Android calls a lifecycle method at each move. The states are simple once you see them as a ladder: **Created** (exists, not visible), **Started** (visible), **Resumed** (in front, receiving input).'),
    ('scene', 'lifecycle'),
    ('table', ['Callback', 'Use it for'], [
        ['onCreate', 'Set the content view, get the ViewModel, restore saved state'],
        ['onStart / onStop', 'Start and stop work that only matters while visible'],
        ['onResume / onPause', 'Camera, sensors, things that need focus; keep onPause fast'],
        ['onDestroy', 'Final cleanup; not guaranteed if the process is killed'],
    ]),
    ('h', 'Visible is not the same as in front'),
    ('p', 'When a dialog-themed or translucent Activity opens on top, yours is still **visible**, so it only gets `onPause`, not `onStop`. In multi-window mode, several apps can be visible and on Android 10+ all of them are resumed at once, so do not assume "paused" means "hidden".'),
    ('h', 'Back on the root Activity'),
    ('p', 'Since Android 12, pressing Back on the root launcher Activity of a task no longer finishes it. The task moves to the background, the Activity is only stopped, and coming back is a warm start.'),
    ('note', 'trap', 'Saving data in onDestroy',
     'onDestroy may never run: if the process is killed in the background, there is no callback at all. Save user data as it changes, or at the latest in onStop.'),
    ('note', 'interview', 'Activity A opens B. What is the order?',
     'A.onPause, then B.onCreate, B.onStart, B.onResume, then A.onStop once B covers it. A pauses first so B can start quickly, which is why onPause must be fast.'),
  ],
  takeaways=[
    'Created, Started (visible), Resumed (in front): each move has a callback.',
    'Partially covered means paused, not stopped.',
    'Do not rely on onDestroy to save anything.',
  ],
  checks=[
    dict(id='f-life-1', kind='predict', diff='easy',
         q='The user is on Activity A. A dialog-themed Activity B opens on top, and A is still visible behind it. Which callbacks run on A?',
         code='''// AndroidManifest.xml
<activity
    android:name=".RateUsActivity"
    android:theme="@style/Theme.Material3.Dialog" />''',
         options=['onPause only', 'onPause, then onStop', 'onPause, onStop, onDestroy', 'None'], answer=0,
         why='A is still visible, so it stays Started. It loses focus, which is onPause. onStop only runs when an Activity is no longer visible at all.'),
    dict(id='f-life-2', kind='predict', diff='medium',
         q='On Android 12 or later, the user presses Back on the app\'s launcher Activity, the only one in its task. The app does not handle Back itself. What happens?',
         code='''class MainActivity : AppCompatActivity() {
    // no OnBackPressedCallback, no finish()
}''',
         options=['onPause, onStop: the task moves to the background', 'onPause, onStop, onDestroy: the Activity is finished', 'Nothing: Back is ignored on the root Activity', 'The process is killed'], answer=0,
         why='Since Android 12, Back on a root launcher Activity moves the task to the back instead of finishing it. The Activity is stopped, not destroyed, so returning to the app is a warm start.'),
  ])

# ------------------------------------------------------------------ 3
lesson(id='config', slug='configuration-changes-and-state', title='Rotation, process death and saved state', min=6,
  sum='What survives a configuration change, what survives process death, and where state should live.',
  body=[
    ('p', 'A **configuration change** (rotation, dark mode, language, font size, resizing in multi-window) destroys the Activity and creates a new one, so resources for the new configuration can be loaded. **Process death** is different: your app is in the background and the system kills the whole process to free memory.'),
    ('scene', 'rotation'),
    ('table', ['Where state lives', 'Rotation', 'Process death', 'Good for'], [
        ['Fields in the Activity', 'Lost', 'Lost', 'Nothing that matters'],
        ['ViewModel', 'Kept', 'Lost', 'Loaded data, in-progress work'],
        ['Saved state (Bundle, SavedStateHandle, rememberSaveable)', 'Kept', 'Kept', 'Small UI state: ids, query, selection'],
        ['Disk (Room, DataStore)', 'Kept', 'Kept', 'Data the user would hate to lose'],
    ]),
    ('h', 'ViewModel survives rotation'),
    ('p', 'Get it with `by viewModels()` (or `hiltViewModel()` / `viewModel()` in Compose). The ViewModel is kept in a store that outlives the Activity instance during a configuration change, and is cleared only when the Activity finishes for good.'),
    ('h', 'Saved state survives process death'),
    ('code', '''class SearchViewModel(private val saved: SavedStateHandle) : ViewModel() {
    val query: StateFlow<String> = saved.getStateFlow("query", "")

    fun onQueryChange(q: String) { saved["query"] = q }   // written to the saved-state Bundle
}''', 'SavedStateHandle: saved state, inside the ViewModel'),
    ('p', 'Saved state goes through a Bundle, which has a size limit around 1 MB for the whole transaction. Store ids and small values, then reload the real data. Putting a list of objects or a bitmap in it leads to `TransactionTooLargeException`.'),
    ('note', 'tip', 'Test process death',
     'Put the app in the background, then run `adb shell am kill <package>` and reopen it from Recents. "Don\'t keep activities" in developer options is not the same thing: it destroys Activities but keeps the process and ViewModels alive.'),
    ('note', 'interview', 'Why not android:configChanges?',
     'Handling a change yourself (configChanges="orientation|screenSize") stops the recreation, but then you must update every resource by hand, and you still have to survive process death. It is a fit for things like a video player or a game, not a way to avoid saving state.'),
  ],
  takeaways=[
    'Rotation recreates the Activity; process death recreates everything.',
    'ViewModel survives rotation only; saved state survives both.',
    'Save ids and small values, not whole objects.',
  ],
  checks=[
    dict(id='f-config-1', kind='predict', diff='medium',
         q='A counter is kept as a plain field in a ViewModel and is at 5. What does the user see after (1) rotating the phone, and (2) leaving the app, the process being killed, and coming back?',
         code='''class CounterViewModel : ViewModel() {
    var count = 0
        private set
    fun increment() { count++ }
}''',
         options=['(1) 5, (2) 5', '(1) 5, (2) 0', '(1) 0, (2) 0', '(1) 0, (2) 5'], answer=1,
         why='The ViewModel survives the configuration change, so rotation keeps 5. Process death clears all memory, ViewModels included, so it starts again at 0. Keep it in SavedStateHandle to survive both.'),
    dict(id='f-config-2', kind='bug', diff='easy',
         q='The cart is reloaded from the network on every rotation. Which line is wrong?',
         code='''class CartActivity : AppCompatActivity() {
    private val viewModel = CartViewModel()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_cart)
        viewModel.load()
    }
}''',
         answer=2,
         fix='''private val viewModel: CartViewModel by viewModels()''',
         why='Calling the constructor creates a brand new object with each Activity instance, so it is not a real ViewModel at all: nothing keeps it across the rotation. by viewModels() gets the instance kept in the ViewModelStore.'),
  ])

# ------------------------------------------------------------------ 4
lesson(id='fragments', slug='fragments-and-the-view-lifecycle', title='Fragments and their view lifecycle', min=5,
  sum='Why a Fragment has two lifecycles, and the bugs that come from mixing them up.',
  body=[
    ('p', 'A Fragment has its own lifecycle, like an Activity, and its **view** has a separate, shorter one. When a Fragment is replaced and added to the back stack, its view is destroyed (`onDestroyView`) but the Fragment object stays alive, waiting for the user to come back.'),
    ('scene', 'fragment-view'),
    ('h', 'Use viewLifecycleOwner for anything that touches views'),
    ('code', '''override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
    super.onViewCreated(view, savedInstanceState)
    viewLifecycleOwner.lifecycleScope.launch {
        viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
            viewModel.items.collect { adapter.submitList(it) }
        }
    }
}''', 'Collect with the view\'s lifecycle, not the Fragment\'s'),
    ('h', 'Clear view references'),
    ('code', '''private var _binding: FeedBinding? = null
private val binding get() = _binding!!

override fun onDestroyView() {
    super.onDestroyView()
    _binding = null   // the views are gone; don't keep them alive
}''', 'The binding pattern from the Android docs'),
    ('p', 'Otherwise a Fragment on the back stack keeps a whole view hierarchy in memory that will never be shown again.'),
    ('h', 'Talking between Fragments'),
    ('p', 'Use a shared ViewModel (`by activityViewModels()`) for shared state, and the Fragment Result API (`setFragmentResult` / `setFragmentResultListener`) for one-off results like "the user picked a date". Avoid calling methods on another Fragment directly.'),
    ('note', 'trap', 'Committing after onSaveInstanceState',
     'A fragment transaction committed after the Activity has saved its state throws IllegalStateException ("Can not perform this action after onSaveInstanceState"). It usually comes from navigating in a callback that arrives late. Navigate only while the lifecycle is at least STARTED.'),
  ],
  takeaways=[
    'A Fragment can outlive its view on the back stack.',
    'Observe and collect with viewLifecycleOwner.',
    'Null out view bindings in onDestroyView.',
  ],
  checks=[
    dict(id='f-frag-1', kind='bug', diff='medium',
         q='After going to another screen and coming back, each new item is added to the list twice. Which line is wrong?',
         code='''override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
    super.onViewCreated(view, savedInstanceState)
    viewModel.items.observe(this) { items ->
        adapter.submitList(items)
        showNewItemsToast(items)
    }
}''',
         answer=3,
         fix='''viewModel.items.observe(viewLifecycleOwner) { items ->
    adapter.submitList(items)
    showNewItemsToast(items)
}''',
         why='onViewCreated runs again each time the Fragment comes back from the back stack, but observers tied to the Fragment itself are not removed when the view is destroyed. Each return adds another observer. viewLifecycleOwner removes it with the view.'),
    dict(id='f-frag-2', kind='predict', diff='medium',
         q='Fragment A is replaced by Fragment B with addToBackStack(null). Which callbacks run on A?',
         code='''supportFragmentManager.commit {
    replace(R.id.container, DetailFragment())
    addToBackStack(null)
}''',
         options=['onPause, onStop, onDestroyView', 'onPause, onStop, onDestroyView, onDestroy, onDetach', 'onPause, onStop', 'Nothing: A stays as it is'], answer=0,
         why='With addToBackStack the Fragment is kept so Back can restore it, but its view is destroyed. Without addToBackStack it would also get onDestroy and onDetach.'),
  ])

# ------------------------------------------------------------------ 5
lesson(id='intents', slug='intents-tasks-and-the-back-stack', title='Intents, tasks and the back stack', min=5,
  sum='Explicit and implicit Intents, launch modes, and the flags that change the stack.',
  body=[
    ('p', 'An **Intent** asks the system to start a component. An **explicit** Intent names the class (`Intent(this, DetailActivity::class.java)`). An **implicit** one describes an action (`ACTION_VIEW` with a URL) and the system finds an app whose intent filter matches.'),
    ('p', 'Activities live in a **task**: a back stack the user sees as one entry in Recents. Starting an Activity pushes it, Back pops it.'),
    ('scene', 'backstack'),
    ('table', ['Launch mode', 'What happens on start'], [
        ['standard', 'A new instance on top, every time'],
        ['singleTop', 'If it is already on top, reuse it (onNewIntent); otherwise a new one'],
        ['singleTask', 'One instance in its task: clear everything above it and reuse it'],
        ['singleInstance', 'One instance, alone in its own task'],
    ]),
    ('p', 'Flags on the Intent can do the same per launch: `FLAG_ACTIVITY_CLEAR_TOP`, `FLAG_ACTIVITY_SINGLE_TOP`, `FLAG_ACTIVITY_NEW_TASK` (required when starting from a non-Activity context), `FLAG_ACTIVITY_CLEAR_TASK`.'),
    ('code', '''override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)                 // getIntent() keeps the old one otherwise
    handleDeepLink(intent)
}''', 'A reused Activity gets the new Intent here, not in onCreate'),
    ('h', 'PendingIntent'),
    ('p', 'A `PendingIntent` lets another app (the notification shade, AlarmManager) launch your Intent later, with your app\'s identity. Since Android 12 you must say whether it is `FLAG_IMMUTABLE` or `FLAG_MUTABLE`; prefer immutable.'),
    ('note', 'interview', 'singleTop vs singleTask',
     'singleTop only avoids a duplicate when the Activity is already on top; anything else creates a new instance. singleTask keeps one instance in the task and clears every Activity above it, a common choice for a home screen reached from deep links.'),
  ],
  takeaways=[
    'Explicit Intents name a class; implicit ones match intent filters.',
    'Launch modes and flags decide whether you get a new instance.',
    'A reused Activity gets the Intent in onNewIntent.',
  ],
  checks=[
    dict(id='f-int-1', kind='predict', diff='medium',
         q='The back stack is A, B, C (C on top). C starts B with these flags. What is the stack afterwards?',
         code='''startActivity(
    Intent(this, B::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
)''',
         options=['A, B (the same B gets onNewIntent)', 'A, B, C, B', 'A, B (a new B is created)', 'B'], answer=0,
         why='CLEAR_TOP finishes everything above the existing B. With SINGLE_TOP the existing B is reused and receives the Intent in onNewIntent. Without SINGLE_TOP, B itself would be finished and recreated.'),
    dict(id='f-int-2', kind='predict', diff='easy',
         q='ChatActivity is singleTop and is on top of the stack. A notification opens it again. What happens?',
         code='''<activity
    android:name=".ChatActivity"
    android:launchMode="singleTop" />''',
         options=['The existing ChatActivity gets onNewIntent; no new instance', 'A second ChatActivity is pushed on top', 'The old one is destroyed and recreated', 'The whole task is cleared'], answer=0,
         why='singleTop reuses the instance only when it is already on top, which it is here. It is paused, gets onNewIntent with the new Intent, and resumes.'),
  ])

# ------------------------------------------------------------------ 6
lesson(id='background', slug='services-and-background-work', title='Services and background work', min=6,
  sum='Coroutines, WorkManager and foreground services, and when each is right.',
  body=[
    ('p', 'Android limits what apps do in the background to save battery. The right tool depends on one question: **must this work finish even if the user leaves the app, or the process dies?**'),
    ('scene', 'background-work'),
    ('table', ['Need', 'Use'], [
        ['Work for the screen the user is on', 'A coroutine in viewModelScope'],
        ['Must finish eventually, even after the app closes or the phone reboots', 'WorkManager'],
        ['Must run now, the user knows about it, and it takes a while (music, navigation, a call)', 'A foreground service with a notification'],
        ['At an exact time (an alarm clock)', 'AlarmManager exact alarms'],
    ]),
    ('h', 'WorkManager'),
    ('code', '''val upload = OneTimeWorkRequestBuilder<UploadWorker>()
    .setConstraints(Constraints(requiredNetworkType = NetworkType.CONNECTED))
    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
    .build()

WorkManager.getInstance(context)
    .enqueueUniqueWork("upload-$id", ExistingWorkPolicy.KEEP, upload)''', 'Persisted, retried, and runs when constraints are met'),
    ('p', 'Requests are saved in a database, so they survive process death and reboots. Use `setExpedited` for short, important work, and `setForeground` in a worker for long work the user should see.'),
    ('h', 'Services'),
    ('p', 'A **started** service runs until it stops itself; a **bound** service lives while clients are bound to it. Since Android 8, an app in the background cannot start a background service, and since Android 14 a foreground service must declare its type (`dataSync`, `mediaPlayback`, `location` and others) in the manifest and when it starts.'),
    ('note', 'trap', 'A service is not a thread',
     'Service callbacks run on the main thread. Doing network or disk work directly in onStartCommand freezes the app. A service only tells the system "this process is doing something"; you still need a coroutine or a thread inside it.'),
  ],
  takeaways=[
    'Screen work: viewModelScope. Must finish: WorkManager.',
    'Foreground services are for long, user-visible work, with a declared type.',
    'Services run on the main thread unless you move the work.',
  ],
  checks=[
    dict(id='f-bg-1', kind='predict', diff='medium',
         q='The user picks a 200 MB video to upload and may close the app right away. The upload must finish. Which approach is right?',
         code='''fun onVideoPicked(uri: Uri) {
    // start the upload here
}''',
         options=['Enqueue a WorkManager worker that runs as a foreground worker (setForeground) while it uploads',
                  'viewModelScope.launch { repo.upload(uri) }',
                  'GlobalScope.launch(Dispatchers.IO) { repo.upload(uri) }',
                  'Start a background Service from the Activity and upload in onStartCommand'], answer=0,
         why='viewModelScope work is cancelled when the screen goes, and GlobalScope work dies with the process. WorkManager persists the request and retries it, and running as a foreground worker shows a notification and keeps a long upload alive. A plain service uploads on the main thread and has background limits.'),
    dict(id='f-bg-2', kind='fix', diff='medium',
         q='After raising targetSdk to 34, starting this service crashes with MissingForegroundServiceTypeException. Which fix is right?',
         code='''class SyncService : Service() {
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForeground(1, buildNotification())
        scope.launch { syncAll() }
        return START_NOT_STICKY
    }
}''',
         options=['Declare android:foregroundServiceType="dataSync" on the service (plus its permission) and pass the type to startForeground',
                  'Call startService instead of startForegroundService',
                  'Remove startForeground and keep it as a background service',
                  'Lower targetSdk back to 33'], answer=0,
         why='From Android 14, every foreground service needs a type in the manifest and the matching FOREGROUND_SERVICE_<TYPE> permission, and startForeground should pass the type. Dropping to a background service or lowering targetSdk only hides the problem.'),
  ])

# ------------------------------------------------------------------ 7
lesson(id='components', slug='broadcasts-and-content-providers', title='Broadcasts and content providers', min=5,
  sum='Receivers, their limits, and sharing data and files safely.',
  body=[
    ('h', 'BroadcastReceiver'),
    ('p', 'A receiver reacts to events such as the device booting, the locale changing, or your own app\'s broadcasts. You register it in the **manifest** (it can start your app, but most implicit broadcasts are no longer delivered to manifest receivers since Android 8) or in **code** with `registerReceiver` (works only while your app is running).'),
    ('code', '''ContextCompat.registerReceiver(
    context, receiver, IntentFilter("com.example.SYNC_DONE"),
    ContextCompat.RECEIVER_NOT_EXPORTED   // required for most receivers on Android 14+
)''', 'Say whether other apps may send to it'),
    ('p', '`onReceive` runs on the main thread and must return quickly. Once it returns, the system may consider your process idle and kill it, so a thread you started there can be lost. For longer work call `goAsync()` for a few seconds, or enqueue a WorkManager job.'),
    ('h', 'ContentProvider and FileProvider'),
    ('p', 'A ContentProvider exposes data through `content://` URIs with query, insert, update and delete, with permissions on top. The most common one in apps today is **FileProvider**, for sharing a file with another app:'),
    ('code', '''val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", photoFile)
val share = Intent(Intent.ACTION_SEND).apply {
    type = "image/jpeg"
    putExtra(Intent.EXTRA_STREAM, uri)
    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
}
startActivity(Intent.createChooser(share, null))''', 'A temporary, read-only grant to the receiving app'),
    ('note', 'interview', 'Why not share a file:// URI?',
     'Since Android 7 (targetSdk 24) passing a file:// URI to another app throws FileUriExposedException. The other app may not have permission to read your files anyway. A content:// URI from FileProvider grants access to that one file, for that one Intent.'),
  ],
  takeaways=[
    'Manifest receivers get few implicit broadcasts now; register in code when you can.',
    'onReceive must be fast; hand longer work to WorkManager.',
    'Share files through FileProvider content URIs.',
  ],
  checks=[
    dict(id='f-comp-1', kind='predict', diff='medium',
         q='A manifest-registered receiver starts a thread for a network call and returns. The app has no other component running. What can happen?',
         code='''class RefreshReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        thread { api.refreshAll() }   // takes about 20 s
    }
}''',
         options=['The process can be killed once onReceive returns, and the refresh is lost',
                  'It always completes: the thread keeps the process alive',
                  'It throws NetworkOnMainThreadException',
                  'An ANR, because the receiver is still running'], answer=0,
         why='After onReceive returns, the receiver is no longer active, and a process with nothing active is a candidate to be killed. A plain thread does not change that. Use goAsync() for short work or enqueue a WorkManager request.'),
    dict(id='f-comp-2', kind='predict', diff='easy',
         q='targetSdk is 34. What happens when this runs?',
         code='''val file = File(context.filesDir, "invoice.pdf")
val intent = Intent(Intent.ACTION_VIEW).apply {
    setDataAndType(Uri.fromFile(file), "application/pdf")
}
startActivity(intent)''',
         options=['FileUriExposedException: use a FileProvider content:// URI', 'The PDF opens normally', 'SecurityException in the PDF viewer only', 'Nothing happens'], answer=0,
         why='Sharing a file:// URI outside the app is blocked from targetSdk 24. Get a content:// URI from FileProvider and add FLAG_GRANT_READ_URI_PERMISSION.'),
  ])

# ------------------------------------------------------------------ 8
lesson(id='process', slug='processes-and-memory', title='Processes and memory', min=5,
  sum='How Android decides which app to kill, and what that means for your code.',
  body=[
    ('p', 'Android does not wait for apps to exit. When memory runs low, the **low memory killer** ends processes, starting with the ones the user is least likely to notice.'),
    ('scene', 'process-priority'),
    ('table', ['Process state', 'Example', 'Killed'], [
        ['Foreground', 'The app on screen, a receiver in onReceive', 'Almost never'],
        ['Visible', 'An app behind a dialog', 'Rarely'],
        ['Service', 'A foreground service, like music', 'Under pressure'],
        ['Cached', 'Apps the user left; ordered by last use', 'First'],
    ]),
    ('h', 'What process death means for your code'),
    ('list', [
        'Static fields and singletons (your in-memory cache, the "current user" object) start empty.',
        'The task and its Activities are recreated from **saved state**, so the user lands where they left off.',
        'No callback runs when the process is killed. Write important data as it changes.',
    ]),
    ('code', '''class ProfileActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // After process death this is null, even though the user "logged in"
        val user = Session.currentUser ?: return redirectToSplash()
        render(user)
    }
}''', 'Never assume a singleton was filled by an earlier screen'),
    ('h', 'Reacting to memory pressure'),
    ('p', '`ComponentCallbacks2.onTrimMemory` tells you when the app goes to the background or memory is tight, a good time to release caches. Image libraries like Coil and Glide already do this for their caches.'),
    ('note', 'interview', 'How would you test this?',
     'Open a deep screen, background the app, run adb shell am kill <package>, then reopen from Recents. Every screen should restore or fall back gracefully, without crashing on missing singletons.'),
  ],
  takeaways=[
    'The low memory killer ends cached processes first.',
    'After process death, statics are empty but saved state is back.',
    'Save data as it changes; there is no last callback.',
  ],
  checks=[
    dict(id='f-proc-1', kind='predict', diff='medium',
         q='The user is on OrderActivity, leaves the app for an hour, and the process is killed. They reopen it from Recents. What happens?',
         code='''object Cart { var items: List<Item> = emptyList() }   // filled on the previous screen

class OrderActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        title = "Order: ${Cart.items.first().name}"
    }
}''',
         options=['OrderActivity is recreated directly, Cart is empty, and first() throws NoSuchElementException',
                  'The app restarts from the launcher Activity, so it works',
                  'Cart is restored automatically with the saved state',
                  'The title shows "Order: null"'], answer=0,
         why='Android restores the task straight to OrderActivity in a fresh process. The object Cart is created again with its default, an empty list, because nothing saved it. Keep the order id in saved state and load the items again.'),
    dict(id='f-proc-2', kind='predict', diff='easy',
         q='Memory is low. Which process does the low memory killer end first?',
         code='''// Running right now:
// 1. The app on screen
// 2. A music app playing with a foreground service
// 3. Maps, which the user left 5 minutes ago
// 4. A game the user left 2 hours ago''',
         options=['The game left 2 hours ago', 'Maps', 'The music app', 'The app on screen'], answer=0,
         why='Cached processes go first, least recently used first. The music app has a foreground service, so it ranks much higher, and the app on screen is the last to go.'),
  ])

# ------------------------------------------------------------------ 9
lesson(id='leaks', slug='memory-leaks-and-anrs', title='Memory leaks and ANRs', min=6,
  sum='What a leak really is, the usual causes, and what makes an app not respond.',
  body=[
    ('p', 'A **memory leak** on Android is an object that should be garbage collected but is still reachable from a GC root, such as a static field, a running thread or a system service. The classic case is an Activity kept alive after it was destroyed, together with every view and bitmap it holds.'),
    ('scene', 'leak'),
    ('h', 'The usual causes'),
    ('list', [
        'A static field or singleton holding an Activity, a View or an Activity Context.',
        'A listener or callback registered with a long-lived object and never unregistered.',
        'A delayed Handler message or a long-running thread or coroutine that captures the Activity.',
        'A Fragment keeping its view binding after onDestroyView.',
    ]),
    ('code', '''class ImageCache private constructor(context: Context) {
    private val appContext = context.applicationContext   // not the Activity
    companion object {
        @Volatile private var instance: ImageCache? = null
        fun get(context: Context) = instance ?: synchronized(this) {
            instance ?: ImageCache(context).also { instance = it }
        }
    }
}''', 'Singletons keep the application context, never an Activity'),
    ('p', 'Find leaks with **LeakCanary** in debug builds (it watches destroyed Activities and Fragments and shows the reference chain), and the Memory Profiler in Android Studio.'),
    ('h', 'ANRs'),
    ('p', 'An ANR happens when the main thread cannot respond in time: about 5 seconds for an input event, and limits for broadcast receivers and services too. Common causes: disk or network I/O on the main thread, a lock held by a background thread, heavy work in onCreate, or a deadlock. Turn on `StrictMode` in debug builds to catch disk and network access on the main thread early.'),
    ('note', 'interview', 'Suspending is not blocking',
     'A coroutine on the main thread that calls delay() or a Retrofit suspend function does not cause an ANR: it suspends and frees the thread. Thread.sleep(), a blocking lock or a synchronous file read on the main thread does.'),
  ],
  takeaways=[
    'A leak is a reference chain from a GC root to something that should be gone.',
    'Use the application context in long-lived objects, and unregister listeners.',
    'ANRs come from a blocked main thread, not from suspension.',
  ],
  checks=[
    dict(id='f-leak-1', kind='bug', diff='medium',
         q='Which line keeps this Activity in memory for a minute after the user leaves?',
         code='''class PromoActivity : AppCompatActivity() {
    private val handler = Handler(Looper.getMainLooper())
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handler.postDelayed({ showPromo() }, 60_000)
    }
}''',
         answer=5,
         fix='''lifecycleScope.launch {
    delay(60_000)        // cancelled when the Activity is destroyed
    showPromo()
}''',
         why='The delayed message sits in the main thread\'s queue for 60 seconds, and its lambda captures the Activity. Until it runs, the Activity cannot be collected. Remove the callbacks in onDestroy, or use lifecycleScope, which is cancelled automatically.'),
    dict(id='f-leak-2', kind='predict', diff='medium',
         q='Which of these causes an ANR if the user taps the screen while it happens?',
         code='''// a) the main thread waits 6 s for a lock held by a background thread
// b) a coroutine on the main thread calls delay(10_000)
// c) a thread on Dispatchers.IO sleeps for 30 s
// d) a Retrofit suspend call on the main thread takes 8 s''',
         options=['a only', 'a and d', 'a, b and d', 'All four'], answer=0,
         why='Only a blocks the main thread. delay() and a Retrofit suspend call suspend the coroutine and leave the thread free, and a sleeping IO thread does not touch the main thread.'),
  ])

# ------------------------------------------------------------------ 10
lesson(id='final', slug='interview-check', title='Interview check', min=10, final=True,
  sum='Interview-style code challenges and a scenario on Android fundamentals.',
  body=[
    ('p', 'Six code challenges and one interview scenario, picked from the Droidly challenge bank on Android fundamentals and performance. Retakes pick different ones. Each answer shows why, and your score is saved with the course.'),
  ],
  takeaways=[], checks=[])
