#!/usr/bin/env python3
"""Search and social tags for the hand-written pages (the topic, level and machine coding pages get theirs from
their own build scripts). Run from the repo root after editing a page's head:  python3 tools/seo_meta.py
Sets the title and description below (search results cut titles at about 60 characters and descriptions at
about 160), and adds what is missing: Open Graph and Twitter tags with /assets/og-image.png, JSON-LD
(Article for lessons, WebPage for the rest) and noindex on pages that should stay out of search. Idempotent."""
import glob, html, json, os, re, subprocess, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://droidly.io'
IMG = SITE + '/assets/og-image.png'
AUTHOR = {'@type': 'Person', 'name': 'Vivek Choudhary', 'url': 'https://www.linkedin.com/in/vivek-choudhary-4686b477'}
PUB = {'@type': 'Organization', 'name': 'Droidly', 'url': SITE + '/', 'logo': {'@type': 'ImageObject', 'url': SITE + '/assets/logo.png'}}
SD = 'Android System Design'

META = {   # page: (title, description); None keeps what the page has
 'questions.html': ('600+ Android Interview Questions and Answers 2026 | Droidly', None),
 'practice.html': ('Daily Android Interview Practice | Droidly', None),
 'machine_coding.html': ('Android Machine Coding Practice in Kotlin | Droidly',
   'Practise Android machine coding rounds in Kotlin: LRU cache, rate limiter, event bus and more, with an in-browser editor, automatic tests and a timer.'),
 'mock_interview.html': ('1:1 Mock Android Interview with an Engineer | Droidly',
   'Book a 1:1 mock Android interview with an experienced Android engineer and get honest feedback on Kotlin, coroutines, Jetpack Compose and system design.'),
 'privacy.html': ('Privacy Policy: How Droidly Handles Your Data', None),
 'terms.html': ('Terms and Conditions for Using Droidly', None),
 'refund.html': ('Refund and Cancellation Policy | Droidly', None),
 'concept_di.html': ('Dependency Injection and Hilt: Android Concepts | Droidly', None),
 'concept_networking.html': ('Android Networking: OkHttp, Interceptors and Retrofit',
   'How OkHttp and Retrofit work on Android: application vs network interceptors, caching, token refresh with Authenticator and error handling, with examples.'),
 'concept_recyclerview.html': ('RecyclerView in Android: ViewHolder, DiffUtil, ListAdapter',
   'How RecyclerView works: Adapter, ViewHolder, LayoutManager, DiffUtil and ListAdapter, RecyclerView vs ListView, and performance fixes, with examples.'),
 'concept_coroutines.html': (None,
   'Kotlin coroutines for Android: suspend functions, scopes, structured concurrency, dispatchers, launch vs async, cancellation, exceptions and Flow.'),
 'concept_workmanager.html': (None,
   'When to use WorkManager vs coroutines, AlarmManager and JobScheduler: periodic work and the 15-minute minimum, constraints, chaining and expedited work.'),
 'sysdesign_analyticsdk.html': (f'Design an Analytics SDK: {SD} | Droidly',
   'Android system design walkthrough for an analytics SDK: event capture, buffering, offline storage, batched delivery with WorkManager, sessions and consent.'),
 'sysdesign_chat_hi_style.html': (f'Design a Chat App: {SD} | Droidly',
   'Design a WhatsApp-style chat app for Android: WebSocket connection, reliable sending, sync, Room storage, delivery receipts, push, media and encryption.'),
 'sysdesign_ecommerce.html': (f'Design an E-commerce App: {SD} | Droidly',
   'Design a shopping app like Flipkart or Amazon on Android: server-driven home, search and filters, fast product grids, a synced cart, stock and flash sales.'),
 'sysdesign_filedownload.html': (f'Design a Download Manager: {SD} | Droidly',
   'Design an Android file download manager: HTTP range requests, resumable downloads, Android 14 data transfer jobs, checksums, progress and scoped storage.'),
 'sysdesign_imageloader.html': (f'Design an Image Loading Library: {SD}',
   'Design an image loading library like Coil or Glide: request pipeline, sampled decoding, memory and disk caches, bitmap reuse and memory pressure.'),
 'sysdesign_instafeed.html': (f'Design an Instagram Feed: {SD} | Droidly',
   'Design an Instagram-style feed on Android: Paging 3 with Room, smooth scrolling, image loading, video autoplay, optimistic likes, freshness and memory.'),
 'sysdesign_mapslocation.html': (f'Design a Maps App: {SD} | Droidly',
   'Design a Google Maps-style Android app: vector tiles and caching, fused location and battery, routing and ETA, turn-by-turn navigation and offline maps.'),
 'sysdesign_networkingsdk.html': (f'Design a Networking SDK: {SD} | Droidly',
   'Design an Android networking SDK on OkHttp and Retrofit: result types, interceptor order, token refresh, retries, idempotency, caching and pinning.'),
 'sysdesign_offlinenews.html': (f'Design an Offline-First News App: {SD}',
   'Design an offline-first news app on Android: delta sync, Room as the source of truth, WorkManager limits, storage budgets, saved articles and offline search.'),
 'sysdesign_payment.html': (f'Design a Payment System: {SD} | Droidly',
   'Design checkout and payments for Android with UPI, cards and a wallet: idempotency, double charges, UPI intents, tokenisation, pending payments and refunds.'),
 'sysdesign_pushnotif.html': (f'Design Push Notifications: {SD} | Droidly',
   'Design a push notification system with FCM: tokens, data vs notification messages, priority and TTL, channels, the Android 13 permission and deep links.'),
 'sysdesign_ridesharing.html': (f'Design a Ride-Sharing App: {SD} | Droidly',
   'Design the rider app for Ola or Uber on Android: quotes and booking, live updates over WebSocket and FCM, a trip state machine, driver markers and alerts.'),
 'sysdesign_videostreaming.html': (f'Design a Video Streaming App: {SD}',
   'Design a video streaming app on Android with Media3 ExoPlayer: HLS and DASH, startup time, adaptive bitrate, DRM, background playback, PiP and downloads.'),
}
NOINDEX = {'premium.html', 'explainer_coroutines.html', 'explainer_flow.html', 'explainer_recomposition.html', 'profile.html'}
ARTICLE = re.compile(r'^(concept_|sysdesign_|accuracy)')
GENERATED = re.compile(r'-interview-questions\.html$|^machine-coding/')     # their build scripts own their heads

def a(s): return html.escape(s, quote=True)
def get(s, pat):
    m = re.search(pat, s, re.S); return html.unescape(m.group(1).strip()) if m else ''
def modified(rel):
    try:
        d = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', rel], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        return d or datetime.date.today().isoformat()
    except Exception:
        return datetime.date.today().isoformat()

changed = []
pages = sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, '*.html')))
for rel in pages:
    if GENERATED.search(rel): continue
    p = os.path.join(ROOT, rel); s = o = open(p, encoding='utf-8').read()
    title, desc = META.get(rel, (None, None))
    if title:
        assert len(title) <= 60, (rel, title)
        s = re.sub(r'<title>.*?</title>', '<title>' + html.escape(title, quote=False) + '</title>', s, count=1, flags=re.S)
        s = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m: m.group(1) + a(title) + m.group(2), s, count=1)
    if desc:
        assert len(desc) <= 160, (rel, desc)
        s = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + a(desc) + m.group(2), s, count=1)
        s = re.sub(r'(<meta property="og:description" content=")[^"]*(")', lambda m: m.group(1) + a(desc) + m.group(2), s, count=1)
    t, d = get(s, r'<title>(.*?)</title>'), get(s, r'<meta name="description" content="(.*?)"')
    url = get(s, r'<link rel="canonical" href="(.*?)"') or SITE + '/' + rel[:-5]
    add = []
    if rel in NOINDEX:
        if not re.search(r'<meta name="robots"', s): add.append('<meta name="robots" content="noindex"/>')
    else:
        if 'property="og:title"' not in s:
            add += [f'<meta property="og:type" content="{"article" if ARTICLE.search(rel) else "website"}"/>',
                    f'<meta property="og:url" content="{a(url)}"/>', f'<meta property="og:title" content="{a(t)}"/>',
                    f'<meta property="og:description" content="{a(d)}"/>', '<meta property="og:site_name" content="Droidly"/>']
        if 'property="og:image"' not in s:
            add += [f'<meta property="og:image" content="{IMG}"/>', '<meta property="og:image:width" content="1200"/>',
                    '<meta property="og:image:height" content="630"/>']
        if 'name="twitter:card"' not in s: add.append('<meta name="twitter:card" content="summary_large_image"/>')
        if 'application/ld+json' not in s:
            name = re.sub(r'\s*\|\s*Droidly$', '', t)
            if ARTICLE.search(rel):
                section = SD if rel.startswith('sysdesign_') else 'Android concepts' if rel.startswith('concept_') else None
                crumbs = [('Droidly', SITE + '/')] + ([(section, SITE + ('/android-system-design-interview-questions' if section == SD else '/questions'))] if section else []) + [(name, url)]
                ld = [{'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
                        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(crumbs)]},
                      {'@context': 'https://schema.org', '@type': 'Article', 'headline': name, 'description': d, 'image': IMG,
                       'mainEntityOfPage': url, 'dateModified': modified(rel), 'author': AUTHOR, 'publisher': PUB}]
            else:
                ld = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': name, 'description': d, 'url': url,
                      'isPartOf': {'@type': 'WebSite', 'name': 'Droidly', 'url': SITE + '/'}}
            add.append('<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>')
    if add:
        m = re.search(r'<meta name="description"[^>]*>', s) or re.search(r'</title>', s)
        ind = re.search(r'\n([ \t]*)<title>', s); ind = ind.group(1) if ind else ''
        s = s[:m.end()] + ''.join('\n' + ind + x for x in add) + s[m.end():]
    if s != o:
        open(p, 'w', encoding='utf-8').write(s); changed.append(rel)
print('updated', len(changed), 'pages:', ' '.join(changed))
