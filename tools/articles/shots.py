"""Drawn illustrations of Android Studio panels for articles (HTML and CSS, no images). Each looks like the
new Android Studio UI in its dark theme and carries numbered callouts explained in a legend under it.
They are illustrations, labelled as such, not screenshots. Styles: .as-* in assets/article-pages.css."""
import html, re

esc = lambda s: html.escape(str(s), quote=True)


def md(s):
    s = esc(s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    return re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)

# small line icons (24px viewBox, stroke)
P = {
    'play': '<path d="M7 5v14l11-7z" fill="currentColor" stroke="none"/>',
    'bug': '<path d="M8 7a4 4 0 0 1 8 0M7 10h10v4a5 5 0 0 1-10 0zM3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2M12 10v9"/>',
    'attach': '<path d="M8 7a4 4 0 0 1 8 0M7 10h10v4a5 5 0 0 1-10 0zM3 13h4M17 13h4M12 10v9"/><path d="M18 3l3 3-3 3M21 6h-6" stroke="#58a6ff"/>',
    'resume': '<path d="M5 5v14M10 5l10 7-10 7z"/>',
    'pause': '<path d="M8 5v14M16 5v14"/>',
    'stop': '<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none"/>',
    'over': '<path d="M4 15a8 8 0 0 1 15-4M19 5v6h-6"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
    'into': '<path d="M12 3v11M7 9l5 5 5-5"/><circle cx="12" cy="20" r="1.6" fill="currentColor"/>',
    'force': '<path d="M12 3v11M7 9l5 5 5-5"/><circle cx="12" cy="20" r="1.6" fill="currentColor"/><path d="M19 4v5" stroke="#f0883e"/>',
    'out': '<path d="M12 15V4M7 9l5-5 5 5"/><circle cx="12" cy="20" r="1.6" fill="currentColor"/>',
    'cursor': '<path d="M4 6h10M4 12h7M4 18h10"/><path d="M15 9l5 3-5 3z" fill="currentColor"/>',
    'calc': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    'mute': '<circle cx="12" cy="12" r="7"/><path d="M5 19L19 5"/>',
    'chev': '<path d="M6 9l6 6 6-6"/>',
    'search': '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>',
}


def ico(name, cls=''):
    return f'<svg class="as-i {cls}" viewBox="0 0 24 24" aria-hidden="true">{P[name]}</svg>'


def co(n):
    return f'<span class="as-co" aria-hidden="true">{n}</span>'


def frame(title, inner, legend, caption, cls=''):
    leg = ''.join(f'<li><span class="as-co">{i + 1}</span><span>{md(t)}</span></li>' for i, t in enumerate(legend))
    return (f'<figure class="as-shot {cls}"><div class="as-win" role="img" aria-label="{esc(title)}">{inner}</div>'
            f'<ol class="as-leg">{leg}</ol><figcaption>{esc(caption)} <i>Illustration of the Android Studio interface.</i></figcaption></figure>')


def code_line(n, text, *, bp=False, cur=False, inline='', mark=''):
    cls = 'as-ln' + (' cur' if cur else '')
    dot = '<i class="as-bp"></i>' if bp else ''
    iv = f'<em class="as-iv">{inline}</em>' if inline else ''
    mk = f'<span class="as-mk">{mark}</span>' if mark else ''
    return f'<div class="{cls}"><span class="as-gut">{dot}<b>{n}</b></span><code>{text}{iv}</code>{mk}</div>'


K = lambda s: f'<span class="k">{s}</span>'
F = lambda s: f'<span class="f">{s}</span>'
S = lambda s: f'<span class="s">{s}</span>'
N = lambda s: f'<span class="n">{s}</span>'
C = lambda s: f'<span class="c">{s}</span>'


def toolbar():
    inner = ('<div class="as-top"><span class="as-proj">Droidly Cart</span>'
             f'<span class="as-dd">{co(1)}<span class="as-dev"></span>Pixel 8 API 35{ico("chev")}</span>'
             f'<span class="as-dd">app{ico("chev")}</span>'
             f'<span class="as-btn run">{ico("play")}</span>'
             f'<span class="as-btn dbg">{co(2)}{ico("bug")}</span>'
             f'<span class="as-btn att">{co(3)}{ico("attach")}</span></div>'
             '<div class="as-empty">The toolbar sits at the top of the Android Studio window.</div>')
    return frame('Android Studio toolbar with the device menu, Run, Debug and Attach debugger buttons', inner,
                 ['Pick the phone or emulator to run on.', '**Debug**: builds, installs and starts the app with the debugger connected.',
                  '**Attach debugger to Android process**: connects to an app that is already running.'],
                 'The three controls you need to start debugging.', 'as-short')


def gutter():
    rows = [
        code_line(12, f'{K("fun")} {F("applyDiscount")}(percent: Int) {{', inline='percent: 20', mark=co(3)),
        code_line(13, f'    {K("val")} items = repo.items()', inline='items: size = 3'),
        code_line(14, f'    {K("val")} subtotal = items.sumOf {{ it.price * it.quantity }}', inline='subtotal: 1200'),
        code_line(15, f'    {K("val")} discount = subtotal * (percent / {N("100")})', bp=True, cur=True, mark=co(2)),
        code_line(16, '    _state.update { it.copy(total = subtotal - discount) }'),
        code_line(17, '}'),
    ]
    inner = (f'<div class="as-tabs"><span class="on">CartViewModel.kt</span><span>CartScreen.kt</span></div>'
             f'<div class="as-code">{"".join(rows)}<span class="as-pin p1">{co(1)}</span></div>')
    return frame('Editor paused on line 15, with a red breakpoint dot in the gutter and grey inline values', inner,
                 ['The **gutter**: click here to add a breakpoint. The red dot is the breakpoint.',
                  'The **blue line** is where the app is paused. It has not run yet.',
                  '**Inline values** in grey: what each variable holds right now.'],
                 'Paused on a breakpoint in the editor.')


def debug_window():
    tb = ''.join(ico(n) for n in ('resume', 'pause')) + f'<span class="as-stop">{ico("stop")}</span><span class="as-sep"></span>'
    steps = f'{co(1)}' + ''.join(ico(n) for n in ('over', 'into', 'force', 'out', 'cursor')) + f'<span class="as-sep"></span>{co(2)}{ico("calc")}{ico("mute")}'
    frames = ''.join(f'<li class="{c}">{t}</li>' for t, c in [
        ('applyDiscount:15, CartViewModel', 'on'), ('onApply:48, CartScreenKt', ''), ('invoke:52, CartScreenKt$CartScreen$1', ''),
        ('performClick:1231, ClickableNode', 'lib'), ('dispatchTouchEvent, AndroidComposeView', 'lib')])
    var = lambda n, v, t='': f'<li><span class="nm">{n}</span> = <span class="vl{" " + t if t else ""}">{v}</span></li>'
    vars_ = (var('this', '{CartViewModel@24861}', 'obj') + var('percent', '20', 'num') + var('items', '{ArrayList} size = 3', 'obj')
             + var('subtotal', '1200', 'num'))
    inner = (f'<div class="as-dbg-h"><span class="as-tab on">Debug</span><span class="as-run-name">app</span>'
             f'<span class="as-tb">{tb}{steps}</span></div>'
             f'<div class="as-dbg-b"><div class="as-pane"><div class="as-ph">{co(3)}Frames<span class="as-thr">"main"@25467 in group "main"{ico("chev")}</span></div><ul class="as-frames">{frames}</ul></div>'
             f'<div class="as-pane"><div class="as-ph">{co(4)}Variables</div>'
             f'<div class="as-eval">{ico("search")}Evaluate expression (Enter) or add a watch</div>'
             f'<ul class="as-vars">{vars_}<li class="as-watch"><span class="eye">{co(5)}</span><span class="nm">_state.value.total</span> = <span class="vl num">1200</span></li></ul></div></div>')
    return frame('The Debug tool window: toolbar, Frames on the left, Variables and a watch on the right', inner,
                 ['**Step** buttons: step over, step into, force step into, step out, run to cursor.',
                  '**Evaluate expression** and **mute breakpoints**.',
                  '**Frames**: the call stack. Click a lower frame to see the caller\'s variables. Grey frames are library code.',
                  '**Variables**: every local value at this point. Expand an object to look inside.',
                  'A **watch**: an expression that updates every time the app pauses.'],
                 'The Debug tool window, open at the bottom of Android Studio.', 'as-wide')


def evaluate():
    inner = ('<div class="as-dlg-h">Evaluate<span class="as-x"></span></div>'
             f'<div class="as-dlg-b"><div class="as-lbl">Expression:</div><div class="as-field mono">{co(1)}percent / {N("100")}</div>'
             f'<div class="as-lbl">Result:</div><div class="as-result">{co(2)}<span class="nm">result</span> = <span class="vl num">0</span></div>'
             f'<div class="as-result alt"><span class="c">// try the fix</span><br><span class="nm">subtotal * percent / 100</span> = <span class="vl num">240</span></div>'
             '<div class="as-dlg-f"><span class="as-b2">Close</span><span class="as-b2 pri">Evaluate</span></div></div>')
    return frame('Evaluate expression dialog showing percent / 100 evaluates to 0', inner,
                 ['Type any Kotlin expression that works at this line.', 'The result: `0`, because `20 / 100` is integer division. That is the bug.'],
                 'Evaluate expression (Alt+F8, or Option+F8 on macOS) runs code while the app is paused.', 'as-dlg')


def bp_settings():
    inner = ('<div class="as-dlg-h">Breakpoints<span class="as-x"></span></div><div class="as-split">'
             '<ul class="as-tree"><li class="grp">Kotlin Line Breakpoints</li><li class="on"><i class="as-bp sm"></i>CartViewModel.kt:15</li>'
             '<li class="grp">Java Exception Breakpoints</li><li><i class="as-bpx"></i>Any exception</li></ul>'
             '<div class="as-set">'
             '<label class="as-cb on">Enabled</label>'
             f'<div class="as-row">{co(1)}<label class="as-cb">Suspend:</label><label class="as-rd on">All</label><label class="as-rd">Thread</label></div>'
             f'<div class="as-row">{co(2)}<label class="as-cb on">Condition:</label></div><div class="as-field mono">subtotal &gt; {N("1000")}</div>'
             '<div class="as-sub">Log:</div><label class="as-cb">"Breakpoint hit" message</label>'
             f'<div class="as-row">{co(3)}<label class="as-cb on">Evaluate and log:</label></div><div class="as-field mono">{S(chr(34) + "subtotal=$subtotal percent=$percent" + chr(34))}</div>'
             f'<div class="as-row">{co(4)}<label class="as-cb">Pass count:</label><span class="as-field sm"></span></div>'
             '</div></div>'
             '<div class="as-console"><span class="c">Debug console</span>subtotal=1200 percent=20<br>subtotal=860 percent=10</div>')
    return frame('Breakpoint settings with Suspend off, a condition and Evaluate and log turned on', inner,
                 ['**Suspend**: untick it so the app does not stop. All pauses every thread, Thread only the one that hit it.',
                  '**Condition**: the breakpoint only fires when this is true.',
                  '**Evaluate and log**: prints this text every time the line runs. Here, a logging breakpoint.',
                  '**Pass count**: fire only on the Nth hit.'],
                 'Right-click a breakpoint, then More (Ctrl+Shift+F8, or Cmd+Shift+F8 on macOS).', 'as-dlg as-dlg-wide')


def exception_bp():
    inner = ('<div class="as-dlg-h">Breakpoints<span class="as-x"></span></div><div class="as-split">'
             f'<ul class="as-tree"><li class="add">{co(1)}+</li><li class="grp">Kotlin Line Breakpoints</li><li><i class="as-bp sm"></i>CartViewModel.kt:15</li>'
             '<li class="grp">Java Exception Breakpoints</li><li class="on"><i class="as-bpx"></i>IllegalStateException</li></ul>'
             '<div class="as-set"><label class="as-cb on">Enabled</label>'
             f'<div class="as-sub">Notifications:</div><div class="as-row">{co(2)}<label class="as-cb">Caught exception</label><label class="as-cb on">Uncaught exception</label></div>'
             f'<div class="as-row">{co(3)}<label class="as-cb on">Class filters:</label></div><div class="as-field mono">com.example.*</div></div></div>')
    return frame('Breakpoints dialog with a Java exception breakpoint for IllegalStateException', inner,
                 ['Click **+** and choose **Java Exception Breakpoints**, then type the exception class.',
                  '**Uncaught** stops on crashes. **Caught** also stops on exceptions your code handles.',
                  '**Class filters**: only stop when it is thrown from your own code.'],
                 'Run, View Breakpoints: an exception breakpoint stops where the crash begins.', 'as-dlg as-dlg-wide')


def wait_phone():
    inner = ('<div class="as-phone"><div class="as-ph-scr"><div class="as-ph-dim"></div><div class="as-ph-dlg">'
             '<b>Waiting For Debugger</b><p>Application Droidly Cart (process com.example.app) is waiting for the debugger to attach.</p>'
             '<span>Force close</span></div></div></div>')
    return frame('Phone showing the Waiting For Debugger dialog', inner,
                 ['The app stops here until you click **Attach debugger to Android process** in Android Studio.'],
                 'After "Wait for debugger" is on, the app pauses at launch.', 'as-phone-shot')


def logcat():
    rows = [
        ('09:41:02.114', 'Cart', 'D', 'applyDiscount percent=20', ''),
        ('09:41:02.118', 'OkHttp', 'I', '--&gt; GET https://api.example.com/cart', ''),
        ('09:41:02.391', 'AndroidRuntime', 'E', 'FATAL EXCEPTION: main', 'err'),
        ('', '', '', 'Caused by: java.lang.IllegalStateException: Cart is empty', 'err'),
        ('', '', '', f'    at com.example.app.cart.CartViewModel.total(<a>CartViewModel.kt:41</a>){co(3)}', 'err'),
    ]
    lines = ''.join(f'<div class="as-lc {c}"><span class="t">{t}</span><span class="g">{g}</span><span class="lv lv-{lv or "x"}">{lv}</span><span class="m">{m}</span></div>' for t, g, lv, m, c in rows)
    inner = (f'<div class="as-dbg-h"><span class="as-tab on">Logcat</span><span class="as-dd sm">{co(1)}Pixel 8 API 35{ico("chev")}</span></div>'
             f'<div class="as-q">{co(2)}{ico("search")}<span class="qk">package:</span>mine <span class="qk">level:</span>debug</div><div class="as-logs">{lines}</div>')
    return frame('Logcat window with a query field and an error stack trace with a clickable file link', inner,
                 ['The device the logs come from.', 'The **query**: `package:mine` keeps only your app. Press Ctrl+Space for suggestions.',
                  'Stack trace lines are **links**: click to jump to that line of code.'],
                 'View, Tool Windows, Logcat.', 'as-wide')


SHOTS = {'toolbar': toolbar, 'gutter': gutter, 'debug': debug_window, 'evaluate': evaluate, 'bp_settings': bp_settings,
         'exception': exception_bp, 'wait_phone': wait_phone, 'logcat': logcat}
