"""Article: what 62 Android system design questions from candidate reports have in common. The counts come from the review sheet
"Android system design questions by company" (30 Dec 2026), the same rows as #asked on the system design page. The wallpaper
design is our own answer, not a reported one."""

ALL = '/android-system-design-interview-questions#asked'
ARTICLE = {
    'slug': 'android-system-design-questions-asked',
    'title': '62 Android System Design Questions Candidates Were Asked, and What They Have in Common',
    'seo_title': '62 Android System Design Questions Candidates Were Asked',
    'desc': 'What 32 companies, including Meta, Google and Uber, asked in Android system design interviews: the common topics, five patterns and one question worked through.',
    'summary': 'We collected public interview reports from 32 companies. Here is what comes up most, five patterns worth preparing for, and one of Meta\'s questions worked through.',
    'category': 'System design',
    'level': 'SDE 2 and up',
    'published': '2026-12-30',
    'icon': 'layers',
    'tldr': [
        '**Maps, rides and location** came up most: 11 of 62 questions, from 6 companies. Feeds and app architecture follow with 7 each.',
        'Many questions come straight from **the company\'s own app**. Pick three of its features and practise those first.',
        '**Sync and offline** hide inside ordinary-sounding questions, and some questions take away the library you were about to name.',
        'Only **4 of 62** had nothing to do with Android, such as a URL shortener.',
    ],
    'body': [
        ('p', 'Most system design advice is written for backend engineers. You read about sharding and load balancers, then someone asks you to design an app that changes the wallpaper when the phone turns on.'),
        ('p', 'That\'s a real one. Two people reported versions of it from Meta\'s Android interviews, in July 2025 and March 2026.'),
        ('p', 'To see what Android engineers actually get asked, we collected public interview reports from LeetCode, Glassdoor, Medium and a few other sites. That gave us 62 system design questions from 32 companies. 36 of them were reported since 2024.'),

        ('h', 'What gets asked most'),
        ('p', 'These topics came up at least four times:'),
        ('table', ['Topic', 'Questions', 'Companies'], [
            ['Maps, rides and location', '11', '6'], ['Feeds, lists and images', '7', '6'],
            ['App architecture and flows, such as login or a screen the server controls', '7', '6'],
            ['Shopping, ordering and booking', '5', '5'], ['Offline and sync', '4', '4'], ['SDKs and libraries', '4', '4'],
            ['General design with nothing Android in it', '4', '4'], ['Open-ended, such as "design a screen"', '4', '3']]),
        ('p', 'Chat, the classic practice question, came up 3 times.'),
        ('p', 'Uber alone accounts for 8 of the 62, which pushes maps and rides to the top. Even so, Grab, Lyft, Delhivery, PhonePe and Life360 asked something in that group too.'),

        ('h', 'The question often comes from the company\'s own app'),
        ('p', 'Uber asked for the architecture of its rider app. Lyft asked for a feature that shows drivers where demand is highest. DoorDash asked for in-app ordering, Nykaa for a cart with filters and real-time updates, and Delhivery for live location sharing.'),
        ('p', 'Before an interview, open the company\'s app and pick three features you\'d find hard to build. Practise those first.'),

        ('h', 'Sync hides inside ordinary questions'),
        ('p', 'Seven of the questions mention sync, offline use or bad networks outright. PhonePe asked for a utility that syncs contacts with the backend, including one user with several devices. Google asked for an app that controls the colors of a neon logo, with several people using it at once.'),
        ('p', 'Neither sounds like an "offline-first" question. Both come down to the same thing: who owns the truth when two devices disagree?'),

        ('h', 'They take your tools away'),
        ('p', 'Some questions remove the library you were about to name:'),
        ('list', ['**ZebPay:** load hundreds of images without a third-party library.', '**Walmart:** build MVVM without LiveData or Flow.',
                  '**Google:** design a stopwatch without libraries or Android classes.', '**Uber:** find the closest points of interest without a spatial database.']),
        ('p', 'If your answer to image loading is "I\'d use Coil", be ready for "and if you couldn\'t?"'),

        ('h', 'You may be designing for other developers'),
        ('p', 'CRED asked for an analytics SDK, and Flipkart for an event logging library. Uber asked for an SDK with a search bar that suggests places. Spotify asked for a secure disk cache that all its client apps could share.'),
        ('p', 'Here the public API is the design. Talk about how an app sets it up, what happens on failure, threading, app size, and how you\'d ship a breaking change.'),

        ('h', 'Some have nothing to do with Android'),
        ('p', 'Urban Company asked for a URL shortener, PayPal for a parking lot, Paytm for a lift, and ixigo for YouTube\'s recommendations. That\'s only 4 of 62, so spend an evening on it, not a month.'),

        ('h', 'One question worked through: the wallpaper app'),
        ('p', '**The question, in our words:** design an app that changes the user\'s wallpaper to one of their Facebook photos when they turn on their phone.'),
        ('p', 'One candidate said that prompt was all they got, with no mock-ups. The first job is to ask questions.'),
        ('p', '**What does "turn on" mean?** If it means a restart, the app can listen for `BOOT_COMPLETED`. If it means the screen lighting up, that\'s a different design, because an app can\'t receive `ACTION_SCREEN_ON` through its manifest. It would need a running process. Let\'s say it means a restart.'),
        ('p', '**The obvious design** is to download a photo when the phone starts and set it. It\'s also fragile. The network may not be ready, a broadcast receiver has to finish within seconds, and the user is waiting for their phone.'),
        ('p', '**A better design prepares before the restart:**'),
        ('diagram', 'flow', [('Fetch ahead', 'On Wi-Fi, while charging'), ('Save to disk', 'Scaled to the screen'), ('Phone restarts', 'The app gets a broadcast'), ('Set the next photo', 'No network needed'), ('Refill', 'When few are left')]),
        ('p', 'A WorkManager job fetches a page of photos, picks a few, scales them and saves them. A small table tracks each photo\'s ID, file path and when it was last used. At restart, the receiver only hands over to a short job:'),
        ('code', 'class BootReceiver : BroadcastReceiver() {\n    override fun onReceive(context: Context, intent: Intent) {\n        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return\n        val work = OneTimeWorkRequestBuilder<SetWallpaperWorker>().build()\n        WorkManager.getInstance(context)\n            .enqueueUniqueWork("set-wallpaper", ExistingWorkPolicy.KEEP, work)\n    }\n}\n\n@HiltWorker\nclass SetWallpaperWorker @AssistedInject constructor(\n    @Assisted context: Context,\n    @Assisted params: WorkerParameters,\n    private val photos: SavedPhotos,\n) : CoroutineWorker(context, params) {\n\n    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {\n        // Nothing saved: keep the current wallpaper\n        val photo = photos.next() ?: return@withContext Result.success()\n        photo.file.inputStream().use { image ->\n            WallpaperManager.getInstance(applicationContext).setStream(image)\n        }\n        photos.markUsed(photo.id)\n        Result.success()\n    }\n}', 'BootReceiver.kt'),
        ('p', 'The app also needs the `RECEIVE_BOOT_COMPLETED` and `SET_WALLPAPER` permissions. **Then come the follow-ups**, which is where the discussion gets interesting:'),
        ('list', ['The user deletes a photo on Facebook. How soon must it leave the phone?', 'The user logs out. Saved photos have to be deleted too.',
                  'The user sets their own wallpaper. Should the app replace it at the next restart?',
                  'The app was force-stopped. It won\'t get the broadcast until the user opens it again.',
                  'There are no saved photos left. Keep the current wallpaper and don\'t show an error.']),
        ('p', 'There\'s no scale problem here and hardly any UI. It tests whether you know how Android treats an app that isn\'t on screen.'),

        ('h', 'If you have two weeks'),
        ('table', ['Days', 'Practise', 'Why'], [
            ['1–3', '[A feed with images](/sysdesign_instafeed)', 'Pagination, caching and memory come back in many other questions'],
            ['4–6', '[Something offline that syncs](/sysdesign_offlinenews)', 'You have to decide what happens when two changes conflict'],
            ['7–9', '[Live location or ride tracking](/sysdesign_ridesharing)', 'Battery and background limits are the hard part'],
            ['10–11', '[One small SDK](/sysdesign_analyticsdk)', 'Start with its public API'],
            ['12–14', 'Three features from the company\'s own app', 'Talk each one through out loud, 45 minutes at a time']]),

        ('h', 'What this data can\'t tell you'),
        ('p', 'These are questions people chose to post, so big, well-known companies show up more. Uber has 8 questions here, and many companies have just one. Some go back to 2015. Each question is in our own words, and we couldn\'t confirm what happened in any interview. Use the list to choose what to practise, not to predict your round.'),
        ('p', f'[See all 62 questions]({ALL}), grouped by topic, each with a link to the original report. Were you asked something that isn\'t there? [Share your interview](/share-interview-experience).'),
    ],
    'interview': {
        'intro': 'The prompt is often one sentence. How you open matters as much as the design you end up with.',
        'qa': [
            ('What should you do first when the prompt is vague?', 'Ask what the main user flow is, whether the app must work offline, and whether you are designing only the client or the API too. Then say back the scope in two sentences before you draw anything.'),
            ('How do you choose what to go deep on?', 'Pick the two or three parts that make this app different from any other. For a feed that is pagination and images. For ride tracking it is location, battery and state. Say why you picked them.'),
            ('What do you say when they ask how you would test it?', 'Name the riskiest behaviour first, such as the app being killed halfway through a sync, and explain how you would reproduce it. Then mention what you would measure in production.'),
        ],
        'links': [(ALL, 'All 62 questions, by topic'), ('/company-wise-android-interview-questions', 'Android interview questions by company')],
    },
    'faq': [
        ('Do Android interviews ask backend system design questions?', 'Sometimes, but rarely in these reports. 4 of the 62 questions had nothing Android in them, such as a URL shortener or a parking lot. Most asked for a mobile app, a feature or an SDK.'),
        ('Which system design question should I practise first?', 'A feed with images. Pagination, caching and memory show up again in shopping, search and chat questions, so the work carries over.'),
        ('Is there a system design round for junior Android roles?', 'It is less common in these reports, but it happens. Three of the 62 questions came from SDE 1 candidates, at Indus OS, ShareChat and Zomato.'),
    ],
    'sources': [
        ('Meta E4 Android interview report, LeetCode', 'https://leetcode.com/discuss/post/7637770/meta-e4-rejected-android-by-hai265-8q4k/'),
        ('Meta Android Engineer interview reports, Glassdoor', 'https://www.glassdoor.co.in/Interview/Meta-Android-Engineer-Interview-Questions-EI_IE40772.0,4_KO5,21.htm'),
        ('Broadcasts overview, Android Developers', 'https://developer.android.com/develop/background-work/background-tasks/broadcasts'),
        ('Android 15 behavior changes: package stopped state, Android Developers', 'https://developer.android.com/about/versions/15/behavior-changes-all'),
        ('Intent reference: ACTION_SCREEN_ON, Android Developers', 'https://developer.android.com/reference/android/content/Intent#ACTION_SCREEN_ON'),
    ],
}
