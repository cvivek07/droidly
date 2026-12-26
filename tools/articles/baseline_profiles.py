"""Article: Baseline Profiles. Every number here comes from the Android docs or the Android Developers blog
(see SOURCES). Do not add results that were not measured."""

ARTICLE = {
    'slug': 'baseline-profiles',
    'title': 'Baseline Profiles in Android: What They Do and How to Measure the Gain',
    'seo_title': 'Baseline Profiles in Android: Setup and How to Measure the Gain',
    'desc': 'What Baseline Profiles do inside ART, how to generate one with the Gradle plugin, and how to prove the startup gain with Macrobenchmark, with Kotlin code.',
    'summary': 'Why an app is slowest on its first launch after an install or update, how a Baseline Profile fixes that, and how to measure the gain so you can show a real number.',
    'category': 'Performance',
    'level': 'SDE 2 and up',
    'published': '2026-12-26',
    'icon': 'zap',
    'tldr': [
        'After an install or update, most of your code runs **interpreted and JIT-compiled** until the device compiles it in the background, often days later.',
        'A Baseline Profile is a list of the classes and methods your key journeys use. It ships inside the app, and ART compiles them **ahead of time at install**.',
        'Google reports about **30% faster code execution from the first launch**. Startup Profiles can add **about 15% more** through better DEX layout.',
        'Generate the profile with the **Baseline Profile Gradle plugin**, then prove the gain with **Macrobenchmark**, comparing `CompilationMode.None()` against a run with the profile.',
    ],
    'body': [
        ('h', 'Why the first launch is the slowest'),
        ('p', 'Your Kotlin code ships as DEX bytecode, not machine code. ART does not compile a whole app to machine code at install time, because storing and loading fully compiled apps costs too much space and time. Instead it starts by **interpreting** your code, **JIT-compiles** the parts that run often, and writes what it learned to a profile. Later, when the phone is idle and charging, a background job compiles the methods in that profile ahead of time.'),
        ('p', 'That works well after a few days of use. The problem is the window right after an install or an update: every user starts in the slow, interpreted state, and every release resets it.'),
        ('diagram', 'timeline'),
        ('p', 'Google Play already helps with **Cloud Profiles**: it collects profiles from early users of a release and sends the combined profile with later installs. But a Cloud Profile needs enough users on that exact version first, so many people install an update before one is ready. A Baseline Profile closes that gap, because you ship it inside the app yourself.'),

        ('h', 'What a Baseline Profile actually is'),
        ('p', 'It is a text file, `baseline-prof.txt`, listing the classes and methods that your important user journeys need. The build turns it into a binary profile inside the APK or app bundle. On the device, ART uses it to compile exactly those methods ahead of time at install, so they are fast on the very first run.'),
        ('p', 'Each line is a rule. A method rule starts with flags: **H** for a hot method that runs many times, **S** for a method called during startup, **P** for one called after startup. A line with only a class name means the class is loaded at startup.'),
        ('code', '# baseline-prof.txt (a few example rules)\nHSPLcom/example/app/MainActivity;->onCreate(Landroid/os/Bundle;)V\nHSPLcom/example/app/feed/FeedViewModel;-><init>(Lcom/example/app/feed/FeedRepository;)V\nSPLcom/example/app/feed/FeedRepository;->load*\nLcom/example/app/feed/FeedItem;', 'baseline-prof.txt', 'text'),
        ('p', 'You almost never write these rules by hand. You record them by running your journeys on a device, which is what the Gradle plugin does for you.'),
        ('note', 'tip', 'Libraries ship their own', 'Jetpack libraries such as Compose ship Baseline Profiles of their own, and they are merged into your app at build time. Your profile only needs to cover your own code paths.'),

        ('h', 'Baseline Profiles vs Startup Profiles'),
        ('table', ['', 'Baseline Profile', 'Startup Profile'],
         [['What it does', 'Tells ART which code to compile ahead of time on the device', 'Tells R8 how to order classes inside the DEX files at build time'],
          ['When it helps', 'Startup and any journey you record: scrolling, screen changes, login', 'Startup only'],
          ['File', '`baseline-prof.txt`', '`startup-prof.txt`'],
          ['Reported gain', 'About 30% faster code execution from the first launch', 'About 15% more on startup, more for large apps'],
          ['Needs', 'Profile Installer, AGP 8.0 or newer recommended', 'R8 with minification and optimization on in the release build']]),

        ('h', 'Set it up with the Gradle plugin'),
        ('p', 'The quickest way is the **Baseline Profile Generator** module template in Android Studio: File, New, New Module. It needs Android Studio Iguana and AGP 8.2 or newer. It creates a `:baselineprofile` test module, applies the `androidx.baselineprofile` plugin, and adds the Profile Installer dependency to your app. If you prefer to see what it does, this is the same setup by hand.'),
        ('code', 'plugins {\n    id("com.android.application")\n    id("androidx.baselineprofile")\n}\n\ndependencies {\n    // Installs the profile on devices where Play does not, from Android 7 (API 24)\n    implementation("androidx.profileinstaller:profileinstaller:1.4.1")\n    // Where the generated profile comes from\n    baselineProfile(project(":baselineprofile"))\n}', 'app/build.gradle.kts'),
        ('code', 'plugins {\n    id("com.android.test")\n    id("androidx.baselineprofile")\n}\n\nandroid {\n    targetProjectPath = ":app"\n}\n\nbaselineProfile {\n    // Generate on a Gradle Managed Device so CI gets the same result every time\n    managedDevices += "pixel6Api31"\n    useConnectedDevices = false\n}', 'baselineprofile/build.gradle.kts'),
        ('p', 'The generator is an instrumented test. `BaselineProfileRule` starts your app, runs the journey you describe, and records every class and method it touches.'),
        ('code', '@RunWith(AndroidJUnit4::class)\nclass BaselineProfileGenerator {\n\n    @get:Rule\n    val rule = BaselineProfileRule()\n\n    @Test\n    fun generate() = rule.collect(packageName = "com.example.app") {\n        // 1. Cold start until the first screen has content\n        pressHome()\n        startActivityAndWait()\n        device.wait(Until.hasObject(By.res("feed_list")), 5_000)\n\n        // 2. A key journey: scroll the feed and open an item\n        val feed = device.findObject(By.res("feed_list"))\n        feed.setGestureMargin(device.displayWidth / 5)\n        feed.fling(Direction.DOWN)\n        device.findObject(By.res("feed_item")).click()\n        device.waitForIdle()\n    }\n}', 'BaselineProfileGenerator.kt'),
        ('p', 'Run `./gradlew :app:generateBaselineProfile`. The plugin builds a non-obfuscated variant, runs the test, and copies the result to `app/src/release/generated/baselineProfiles/baseline-prof.txt`. Commit that file. The next release build includes it automatically.'),
        ('note', 'trap', 'Record the journeys users really take', 'A profile that only covers launch helps launch. If your users mostly open the app and scroll a feed, record the scroll too. Login, checkout or payment flows are worth recording if they are where people drop off.'),

        ('h', 'Measure it, or it did not happen'),
        ('p', 'The claim "Baseline Profiles make startup 30% faster" is Google\'s average. Your app will be different, so measure it with **Macrobenchmark**. Write the same cold start test twice: once with no ahead-of-time compilation, which is what a user gets right after an install without a profile, and once with your profile required.'),
        ('code', '@RunWith(AndroidJUnit4::class)\nclass StartupBenchmark {\n\n    @get:Rule\n    val rule = MacrobenchmarkRule()\n\n    // A fresh install without a profile: the worst case\n    @Test fun startupNoCompilation() = startup(CompilationMode.None())\n\n    // A fresh install with your Baseline Profile\n    @Test fun startupWithProfile() =\n        startup(CompilationMode.Partial(baselineProfileMode = BaselineProfileMode.Require))\n\n    private fun startup(mode: CompilationMode) = rule.measureRepeated(\n        packageName = "com.example.app",\n        metrics = listOf(StartupTimingMetric()),\n        compilationMode = mode,\n        iterations = 10,\n        startupMode = StartupMode.COLD,\n        setupBlock = { pressHome() }\n    ) {\n        startActivityAndWait()\n        device.wait(Until.hasObject(By.res("feed_list")), 5_000)\n    }\n}', 'StartupBenchmark.kt'),
        ('p', 'In Google\'s own example, the Now in Android sample on a Pixel 7, time to initial display went from **324.8 ms** with no compilation to **229.0 ms** with the Baseline Profile.'),
        ('diagram', 'bars'),
        ('list', [
            '**Run on a physical device.** Emulators do not show real startup costs.',
            '**Look at the median and the slow end (P90), not one run.** Use at least 10 iterations, as Google\'s example does.',
            '**Measure scrolling too.** Add `FrameTimingMetric()` to a scroll benchmark to see whether frames got faster, not just startup.',
            '**Report time to full display as well**, by calling `reportFullyDrawn()` when your real content is on screen.',
        ]),

        ('h', 'Check that it really shipped'),
        ('p', 'A Baseline Profile can fail quietly. The build still passes and the app still runs, just without the gain. Three checks catch most problems.'),
        ('list', [
            '**The file has readable names.** Open the generated `baseline-prof.txt`. If you see `La/b/c;` instead of your class names, the profile was recorded on an obfuscated build and will not match. The Gradle plugin turns obfuscation off for generation, so this mostly happens with custom setups.',
            '**The release build has R8 on.** Ship with `isMinifyEnabled = true`. Startup Profiles in particular only work when R8 optimizes the release build.',
            '**The profile was installed.** Profile Installer has a `ProfileVerifier` API that tells you, at runtime, whether a profile was installed for the current build. Logging it once from a debug screen or a release check is enough.',
        ]),
        ('code', 'lifecycleScope.launch(Dispatchers.IO) {\n    val status = ProfileVerifier.getCompilationStatusAsync().get()\n    Log.d("Profile", "result code: ${status.profileInstallResultCode}, " +\n        "compiled: ${status.isCompiledWithProfile}")\n}', 'Check the install status'),
        ('note', 'trap', 'Regenerate on every release', 'Code changes, so method names and journeys change. An old profile slowly stops matching. Run the generation task in CI before each release, the same way you run tests.'),

        ('h', 'When it is not worth much'),
        ('p', 'Baseline Profiles help most when a lot of code runs before the first screen appears, and when many users install or update often. They will not fix slow startup caused by blocking work on the main thread, a heavy `Application.onCreate`, or a network call before the first frame. Fix those first, then add a profile on top.'),
    ],
    'interview': {
        'intro': 'Performance questions for SDE 2 and above often reach Baseline Profiles through app startup. These are the follow-ups to be ready for.',
        'qa': [
            ('Why is an app slower on the first launch after an update?', 'ART starts by interpreting and JIT-compiling the new code. Ahead-of-time compilation only happens later in the background, so the first launches run slower until then.'),
            ('How is a Baseline Profile different from a Cloud Profile?', 'A Cloud Profile comes from Play after enough users ran that version. A Baseline Profile ships inside the app, so it works from the first install.'),
            ('How would you prove it helped?', 'Macrobenchmark on a real device: cold start with CompilationMode.None() against CompilationMode.Partial with the profile required, comparing the median and P90.'),
            ('What else would you check before blaming compilation?', 'Main thread work in Application.onCreate, eager dependency injection graphs, disk or network calls before the first frame, and the size of the first screen.'),
        ],
        'links': [('/android-performance-interview-questions', 'Android performance interview questions'), ('/gradle-android-build-interview-questions', 'Gradle and R8 interview questions')],
    },
    'faq': [
        ('Do Baseline Profiles work on all Android versions?', 'Play installs them from Android 9 (API 28). With the Profile Installer library they also work from Android 7 (API 24).'),
        ('Do I still need Baseline Profiles if Google Play has Cloud Profiles?', 'Yes. A Cloud Profile only arrives once enough users ran that exact version, so many people install an update before it exists. A Baseline Profile is there from the first install.'),
        ('Do Baseline Profiles make the app bigger?', 'The profile itself is a small binary file inside the APK or bundle. The compiled machine code is created on the device, not shipped with the app.'),
        ('Can a library ship a Baseline Profile?', 'Yes. Libraries include their own profile, and it is merged into the app that uses them. Jetpack Compose does this.'),
    ],
    'sources': [
        ('Baseline Profiles overview, Android Developers', 'https://developer.android.com/topic/performance/baselineprofiles/overview'),
        ('Create Baseline Profiles, Android Developers', 'https://developer.android.com/topic/performance/baselineprofiles/create-baselineprofile'),
        ('Benchmark Baseline Profiles with Macrobenchmark, Android Developers', 'https://developer.android.com/topic/performance/baselineprofiles/measure-baselineprofile'),
        ('Manually create and measure Baseline Profiles, Android Developers', 'https://developer.android.com/topic/performance/baselineprofiles/manually-create-measure'),
        ('Improving App Performance with Baseline Profiles, Android Developers Blog', 'https://android-developers.googleblog.com/2022/01/improving-app-performance-with-baseline.html'),
    ],
}
