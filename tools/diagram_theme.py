"""Apply the Droidly diagram theme ("Sage flat") to every inline SVG diagram.

    python3 tools/diagram_theme.py [files...]     (default: every page with diagrams)

Two kinds of source diagram exist on the site:
  * hand-drawn rough.js output (system design chapters): each sketchy stroke is
    redrawn as a clean shape (rect, ellipse, cylinder, straight line)
  * flat SVG with Tailwind colours (concept lessons): recoloured in place

Layouts, labels and sizes are left as they are. Converted SVGs get
data-dg="sage" so running the script again changes nothing.

Theme tokens (use these for new diagrams too):
  node        fill #ffffff  stroke #d5dbd2
  emphasis    fill #eef4ef  stroke #a9c4b4   (sage-l #e3ece5 / #8fb09e for stronger)
  key         fill #2f5d46  text #ffffff
  attention   fill #f6f1e7  stroke #dcc898   text #7a5a17
  error       fill #fbefec  stroke #e2b3ab   text #a8443b
  container   fill #f7f8f5  stroke #b9c9be dashed 5 4, label #2f5d46
  connector   stroke #5b8a72 1.4px, muted #9aa39e
  text        title #1b2520, secondary #6b7570, DM Sans
  radius      10 (6 for boxes under 30px tall), border 1px
"""
import glob, math, re, sys

MARK = 'data-dg="sage"'
ROOT = __file__.rsplit('/tools/', 1)[0]

# ---------------------------------------------------------------- palette maps
def fam(groups):
    m = {}
    for out, cols in groups:
        for c in cols.split():
            m[c] = out
    return m

FILL = fam([
    ('#ffffff', '#ffffff #fff #e8eef6 #eff6ff #dbeafe #e0e7ff #f5f3ff'),
    ('#eef4ef', '#e8f2ec #dcfce7 #f0f8f2 #f0fdf4 #d5e8dc'),
    ('#e3ece5', '#cfe6d6 #bbf7d0 #86efac'),
    ('#2f5d46', '#2e6040 #1e1e2e #111827 #374151 #1f2937 #4b5563 #313244 #45475a #3d7a4f #16a34a #22c55e #4caf70'),
    ('#f6f1e7', '#fbf1dc #fef3c7 #fef9c3 #fff7ed #fffbeb #fde68a #fcd34d'),
    ('#fbefec', '#fbe9e7 #f6e3de #fee2e2 #fff5f5 #fecaca #fca5a5'),
    ('#f7f8f5', '#f9fafb #f3f4f6 #f7f6f1 #fafafa #f7f7f5'),
    ('#e6e8e1', '#e5e7eb #e0ddd5 #d1d5db #ddd #ccc'),
])
BORDER = {  # stroke of a box, keyed by its (mapped) fill
    '#ffffff': '#d5dbd2', '#eef4ef': '#a9c4b4', '#e3ece5': '#8fb09e', '#2f5d46': '#2f5d46',
    '#f6f1e7': '#dcc898', '#fbefec': '#e2b3ab', '#f7f8f5': '#d5dbd2', '#e6e8e1': '#c3cbc5',
    'none': '#c3cbc5',
}
STROKE_FAM = fam([
    ('green', '#3d7a4f #4caf70 #16a34a #22c55e #86efac #2e6040 #a6e3a1'),
    ('blue', '#2563eb #93c5fd #6366f1 #3b6ea5 #89b4fa #7c3aed #3b82f6'),
    ('amber', '#d97706 #ca8a04 #fcd34d #f97316 #855c00 #9a6b12 #f9e2af'),
    ('red', '#dc2626 #fca5a5 #b4432c #f2d9d2 #f38ba8 #ef4444'),
    ('light', '#d1d5db #e5e7eb #ddd #ccc #c9d3cc #e0ddd5'),
    ('mid', '#555 #999 #9ca3af #aaa #888 #6b7280 #6b7570 #374151 #1f2d26 #111827 #666 #777'),
])
EDGE = {'green': '#5b8a72', 'blue': '#5b8a72', 'amber': '#c9a96a', 'red': '#c0594f', 'light': '#c3cbc5', 'mid': '#5b8a72'}
TEXT = fam([
    ('#1b2520', '#374151 #111827 #1f2d26 #1e40af #3730a3 #5b21b6 #000 #000000 #222 #333 #1e1e2e'),
    ('#6b7570', '#555 #6b7280 #999 #9ca3af #aaa #888 #6b7570 #666 #777'),
    ('#cfe0d5', '#6c7086'),
    ('#2f5d46', '#2e6040 #3d7a4f #16a34a #15803d #166534'),
    ('#3f6b55', '#2563eb #6366f1 #7c3aed #3b6ea5 #1d4ed8'),
    ('#7a5a17', '#92400e #713f12 #c2410c #d97706 #ca8a04 #855c00 #9a6b12 #b45309'),
    ('#a8443b', '#991b1b #dc2626 #b4432c #b91c1c'),
    ('#ffffff', '#a6e3a1 #89b4fa #cdd6f4 #f9e2af #f38ba8 #bac2de #ffffff #fff #f3f4f6 #f9fafb'),
])

def low(c):
    return c.strip().lower()

# ---------------------------------------------------------------- helpers
NUM = re.compile(r'-?\d+(?:\.\d+)?(?:e-?\d+)?')

def attr(a, k):
    m = re.search(r'(?:^|\s)' + k + r'="([^"]*)"', a)
    return m.group(1) if m else None

def setattr_(a, k, v):
    if re.search(r'(?:^|\s)' + k + r'="', a):
        return re.sub(r'((?:^|\s)' + k + r'=")[^"]*(")', lambda m: m.group(1) + v + m.group(2), a, count=1)
    return a + ' %s="%s"' % (k, v)

def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def subpaths(d):
    out = []
    for part in re.split(r'(?=M)', d.strip()):
        part = part.strip()
        if not part:
            continue
        cmds = re.findall(r'([MLC])([^MLC]*)', part)
        pts, kinds = [], []
        for c, rest in cmds:
            n = [float(x) for x in NUM.findall(rest)]
            if c == 'M' or c == 'L':
                for i in range(0, len(n) - 1, 2):
                    pts.append((n[i], n[i + 1])); kinds.append(c)
            elif c == 'C':
                for i in range(0, len(n) - 5, 6):
                    pts.append((n[i + 4], n[i + 5])); kinds.append('C')
        out.append((pts, kinds))
    return out

def bbox(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

# ---------------------------------------------------------------- rough.js conversion
def rect_from_sides(subs):
    hs, vs = [], []
    for pts, _ in subs:
        (x0, y0), (x1, y1) = pts[0], pts[-1]
        if abs(x1 - x0) >= abs(y1 - y0):
            hs.append((y0 + y1) / 2)
        else:
            vs.append((x0 + x1) / 2)
    if len(hs) < 2 or len(vs) < 2:
        return bbox([p for s, _ in subs for p in s])
    hs.sort(); vs.sort()
    if hs[-1] - hs[0] < 8:   # open top (cylinder body): sides + bottom curve only
        vs_pts = [p for pts, _ in subs for p in pts]
        mv = len(vs) // 2
        return sum(vs[:mv]) / mv, min(p[1] for p in vs_pts), sum(vs[mv:]) / (len(vs) - mv), max(hs)
    mh, mv = len(hs) // 2, len(vs) // 2
    top = sum(hs[:mh]) / mh; bot = sum(hs[mh:]) / (len(hs) - mh)
    left = sum(vs[:mv]) / mv; right = sum(vs[mv:]) / (len(vs) - mv)
    return left, top, right, bot

def is_rough(svg):
    return bool(re.search(r'<path[^>]* d="M[\d.\-]+ [\d.\-]+ C[\d.\-]+ [\d.\-]+, ', svg))

def convert_rough(svg):
    head = re.match(r'<svg\b[^>]*>', svg).group(0)
    body = svg[len(head):-len('</svg>')]
    tokens = re.findall(r'<path\b[^>]*/>|<text\b.*?</text>|<[^>]+>|[^<]+', body, re.S)
    out = []            # list of [kind, data] ; kind 'raw' or 'shape'
    pending = None      # fill waiting for its outline

    def flush():
        nonlocal pending
        if pending:
            out.append(['shape', pending]); pending = None

    for t in tokens:
        if not t.startswith('<path'):
            if t.startswith('<text'):
                flush(); out.append(['raw', retext(t)])
            else:
                out.append(['raw', t])
            continue
        a = t[5:-2]
        d = attr(a, 'd') or ''
        stroke = low(attr(a, 'stroke') or 'none'); fill = low(attr(a, 'fill') or 'none')
        dash = attr(a, 'stroke-dasharray')
        subs = subpaths(d)
        if not subs or not subs[0][0]:
            continue
        if stroke == 'none' and fill != 'none':
            flush()
            pts = subs[0][0]; kinds = subs[0][1]
            if 'C' in kinds and len(subs) == 2:
                pending = {'t': 'ellipse', 'bb': bbox(pts), 'fill': fill, 'stroke': None}
            elif 'C' in kinds:
                pending = {'t': 'rect', 'bb': bbox(pts), 'fill': fill, 'stroke': None}
            elif len(pts) == 4:
                pending = {'t': 'rect', 'bb': bbox(pts), 'fill': fill, 'stroke': None}
            else:
                pending = {'t': 'poly', 'pts': pts, 'fill': fill, 'stroke': None}
            continue
        if stroke == 'none':
            continue
        sw = float(attr(a, 'stroke-width') or 1)
        allc = all(k[1:] and set(k[1:]) == {'C'} for _, k in subs)
        two = all(len(p) == 2 for p, _ in subs)
        def ang(pts):
            (x0, y0), (x1, y1) = pts[0], pts[-1]
            return math.degrees(math.atan2(y1 - y0, x1 - x0)) % 180
        def axis(pts):
            (x0, y0), (x1, y1) = pts[0], pts[-1]
            dx, dy = abs(x1 - x0), abs(y1 - y0)
            return min(dx, dy) <= 0.25 * max(dx, dy)
        angs = [ang(p) for p, _ in subs] if two else []
        med = sorted(angs)[len(angs) // 2] if angs else 0
        if two and len(subs) >= 10 and sum(abs(a - med) < 12 for a in angs) >= 0.8 * len(angs) and 15 < med < 165 and not (75 < med < 105):
            # hachure fill: a flat tinted area instead of stripes
            flush()
            out.append(['shape', {'t': 'hatch', 'bb': bbox([q for p, _ in subs for q in p]), 'stroke': stroke}])
            continue
        if len(subs) == 8 and two and not any(axis(p) for p, _ in subs):
            fillc = None
            if pending and pending['t'] in ('rect', 'poly'):
                fillc = pending['fill']; pending = None
            flush()
            pts = [subs[i][0][0] for i in (0, 2, 4, 6)]
            out.append(['shape', {'t': 'poly', 'pts': pts, 'fill': fillc or 'none', 'stroke': stroke, 'dash': dash}])
            continue
        if len(subs) == 8 and two:
            bb = rect_from_sides(subs)
            fillc = None
            if pending and pending['t'] == 'rect':
                pb = pending['bb']
                if abs(pb[0] - bb[0]) < 12 and abs(pb[2] - bb[2]) < 12 and abs(pb[3] - bb[3]) < 14:
                    fillc = pending['fill']; pending = None
            flush()
            out.append(['shape', {'t': 'rect', 'bb': bb, 'fill': fillc, 'stroke': stroke, 'dash': dash, 'sw': sw}])
        elif len(subs) == 2 and allc and len(subs[0][0]) >= 6:
            bb = bbox(subs[0][0])
            fillc = None
            if pending and pending['t'] == 'ellipse':
                fillc = pending['fill']; pending = None
            flush()
            out.append(['shape', {'t': 'ellipse', 'bb': bb, 'fill': fillc, 'stroke': stroke, 'dash': dash, 'sw': sw}])
        elif len(subs) == 2 and all(len(p) == 2 for p, _ in subs):
            flush()
            (a0, a1), (b0, b1) = subs[0][0], subs[1][0]
            p0 = ((a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2)
            p1 = ((a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2)
            out.append(['shape', {'t': 'line', 'p': (p0, p1), 'stroke': stroke, 'dash': dash, 'sw': sw}])
        else:
            flush()
            half = subs[:max(1, len(subs) // 2)] if len(subs) % 2 == 0 else subs
            out.append(['shape', {'t': 'curve', 'subs': half, 'd': d, 'stroke': stroke, 'dash': dash, 'sw': sw}])
    flush()

    # runs of parallel diagonal strokes are a hachure fill drawn line by line
    i = 0
    while i < len(out):
        run = []
        j = i
        while j < len(out):
            k, sh = out[j]
            if k == 'raw' and not sh.strip():
                j += 1; continue
            if k == 'shape' and sh['t'] == 'line' and not sh.get('dash'):
                (x0, y0), (x1, y1) = sh['p']
                dx, dy = abs(x1 - x0), abs(y1 - y0)
                if min(dx, dy) > 0.25 * max(dx, dy) and (not run or sh['stroke'] == run[0][1]['stroke']):
                    a = math.degrees(math.atan2(y1 - y0, x1 - x0)) % 180
                    if not run or abs(a - run[0][2]) < 12:
                        run.append((j, sh, a)); j += 1; continue
            break
        if len(run) >= 5:
            pts = [q for _, sh, _ in run for q in sh['p']]
            first = run[0][0]
            for idx, _, _ in run:
                out[idx] = ['raw', '']
            out[first] = ['shape', {'t': 'hatch', 'bb': bbox(pts), 'stroke': run[0][1]['stroke']}]
            i = j
        else:
            i += 1

    # merge cylinder body (rect) + top ellipse of the same width
    for i, (k, s) in enumerate(out):
        if k != 'shape' or s['t'] != 'ellipse':
            continue
        for j in range(i - 1, max(-1, i - 8), -1):
            k2, r = out[j]
            if k2 == 'raw' and not r.strip():
                continue
            if k2 == 'shape' and r['t'] == 'rect':
                ex0, ey0, ex1, ey1 = s['bb']; rx0, ry0, rx1, ry1 = r['bb']
                if abs(ex0 - rx0) < 8 and abs(ex1 - rx1) < 8 and ry0 - 8 < (ey0 + ey1) / 2 < ry0 + (ey1 - ey0):
                    r['t'] = 'cyl'; r['ry'] = (ey1 - ey0) / 2; r['cy'] = (ey0 + ey1) / 2
                    s['cap'] = r.get('fill')
                    s['bb'] = (rx0, ey0, rx1, ey1)
                break

    # containers are backgrounds: draw them first, biggest at the back
    def is_container(sh):
        return sh['t'] == 'rect' and sh.get('dash') and sh.get('stroke') in ('#2e6040', '#6b7570', '#c9d3cc')
    conts = [sh for k, sh in out if k == 'shape' and is_container(sh)]
    out = [it for it in out if not (it[0] == 'shape' and is_container(it[1]))]
    conts.sort(key=lambda sh: -(sh['bb'][2] - sh['bb'][0]) * (sh['bb'][3] - sh['bb'][1]))
    out = [['shape', sh] for sh in conts] + out

    parts = []
    for k, s in out:
        parts.append(s if k == 'raw' else draw(s))
    head = head.replace('<svg', '<svg ' + MARK, 1)
    return head + ''.join(parts) + '</svg>'

def box_colors(s):
    fill = FILL.get(s.get('fill') or 'none', s.get('fill') or 'none')
    src = s.get('stroke') or 'none'
    dash = s.get('dash')
    if dash and src in ('#2e6040',):                       # outer container
        return '#f7f8f5', '#b9c9be', '5 4'
    if dash and src in ('#6b7570', '#c9d3cc'):             # inner container
        return (fill if fill != 'none' else '#ffffff'), '#c9d0cb', '5 4'
    if dash:                                              # dashed node (optional / ghost)
        return (fill if fill != 'none' else '#ffffff'), '#9aa39e', '5 4'
    fam_ = STROKE_FAM.get(src)
    if fam_ == 'red':
        return (fill if fill != 'none' else '#fbefec'), '#e2b3ab', None
    if fam_ == 'amber':
        return (fill if fill != 'none' else '#f6f1e7'), '#dcc898', None
    if fam_ == 'green' and fill in ('none', '#ffffff'):
        return (fill if fill != 'none' else 'none'), '#8fb09e', None
    return fill, BORDER.get(fill, '#d5dbd2'), None

def edge_color(src):
    if src in ('#6b7570',):
        return '#9aa39e'
    return EDGE.get(STROKE_FAM.get(src, 'mid'), '#5b8a72')

def draw(s):
    t = s['t']
    if t in ('rect', 'cyl'):
        x0, y0, x1, y1 = s['bb']; w, h = x1 - x0, y1 - y0
        fill, stroke, dash = box_colors(s)
        if s.get('stroke') is None:
            stroke = 'none'
        da = ' stroke-dasharray="%s"' % dash if dash else ''
        if t == 'cyl':
            ry = max(4.0, min(s['ry'], h / 4)); cy = s['cy']
            d = 'M%s %s V%s A%s %s 0 0 0 %s %s V%s' % (f(x0), f(cy), f(y1 - ry), f(w / 2), f(ry), f(x1), f(y1 - ry), f(cy))
            return '<path d="%s Z" fill="%s" stroke="%s" stroke-width="1"%s/>' % (d, fill, stroke, da)
        rx = 10 if h >= 30 else 6
        return '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" stroke="%s" stroke-width="1"%s/>' % (
            f(x0), f(y0), f(w), f(h), rx, fill, stroke, da)
    if t == 'ellipse':
        x0, y0, x1, y1 = s['bb']
        fill, stroke, dash = box_colors(s)
        if 'cap' in s:
            capf = FILL.get(s['cap'] or 'none', '#ffffff')
            fill = capf if (s.get('fill') or 'none') == 'none' else fill
            stroke = BORDER.get(capf, '#d5dbd2') if fill == capf else stroke
        if (s.get('fill') or '') in ('#2e6040',):
            stroke = '#2f5d46'
        da = ' stroke-dasharray="%s"' % dash if dash else ''
        return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="1"%s/>' % (
            f((x0 + x1) / 2), f((y0 + y1) / 2), f((x1 - x0) / 2), f((y1 - y0) / 2), fill, stroke, da)
    if t == 'poly':
        pts = ' '.join('%s,%s' % (f(x), f(y)) for x, y in s['pts'])
        if s.get('stroke'):
            fill, stroke, dash = box_colors(s)
            da = ' stroke-dasharray="%s"' % dash if dash else ''
            return '<polygon points="%s" fill="%s" stroke="%s" stroke-width="1" stroke-linejoin="round"%s/>' % (pts, fill, stroke, da)
        fill = FILL.get(s['fill'], s['fill'])
        if s['fill'] in ('#2e6040', '#6b7570'):
            fill = '#5b8a72'
        return '<polygon points="%s" fill="%s"/>' % (pts, fill)
    if t == 'hatch':
        x0, y0, x1, y1 = s['bb']
        fam_ = STROKE_FAM.get(s['stroke'], 'mid')
        fill, stroke = {'red': ('#fbefec', '#e2b3ab'), 'amber': ('#f6f1e7', '#dcc898')}.get(fam_, ('#eef4ef', '#a9c4b4'))
        return '<rect x="%s" y="%s" width="%s" height="%s" rx="6" fill="%s" stroke="%s" stroke-width="1"/>' % (
            f(x0), f(y0), f(x1 - x0), f(y1 - y0), fill, stroke)
    col = edge_color(s['stroke'])
    da = ' stroke-dasharray="4 4"' if s.get('dash') else ''
    if t == 'line':
        (x0, y0), (x1, y1) = s['p']
        return '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="%s" stroke-width="1.4" stroke-linecap="round"%s/>' % (
            f(x0), f(y0), f(x1), f(y1), col, da)
    # curve: keep one pass of the stroke
    segs = []
    for m in re.split(r'(?=M)', s['d'].strip())[: max(1, len(s['subs']))]:
        if m.strip():
            segs.append(m.strip())
    return '<path d="%s" fill="none" stroke="%s" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"%s/>' % (
        ' '.join(segs), col, da)

def retext(t):
    m = re.match(r'<text\b([^>]*)>', t)
    a = m.group(1)
    c = attr(a, 'fill')
    if c:
        a = setattr_(a, 'fill', TEXT.get(low(c), c))
    if attr(a, 'stroke'):
        a = setattr_(a, 'stroke', '#ffffff')
    fw = attr(a, 'font-weight')
    if fw in ('700', '800', 'bold'):
        a = setattr_(a, 'font-weight', '600')
    return '<text' + a + '>' + t[m.end():]

# ---------------------------------------------------------------- flat recolour
SHAPES = ('rect', 'circle', 'ellipse', 'polygon')
LINES = ('line', 'path', 'polyline')

GRID = re.compile(r'<g\b[^>]*>(?:\s*(?:<!--.*?-->)?\s*<line\b[^>]*/>)+\s*</g>', re.S)

def drop_grid(svg):
    """Remove background grid groups (full-width or full-height guide lines)."""
    m = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg)
    W = float(m.group(1)) if m else 800
    def sub(g):
        lines = re.findall(r'<line\b([^>]*)/>', g.group(0))
        def full(a):
            try:
                x1, x2 = float(attr(a, 'x1') or 0), float(attr(a, 'x2') or 0)
                y1, y2 = float(attr(a, 'y1') or 0), float(attr(a, 'y2') or 0)
            except ValueError:
                return False
            return (abs(x2 - x1) >= 0.95 * W and y1 == y2) or (x1 == x2 and y1 == 0)
        return '' if len(lines) >= 3 and all(full(a) for a in lines) else g.group(0)
    return GRID.sub(sub, svg)

def recolor_flat(svg):
    svg = drop_grid(svg)
    out = []
    in_marker = False
    for t in re.findall(r'<[^>]+>|[^<]+', svg, re.S):
        if not t.startswith('<') or t.startswith('</') or t.startswith('<!'):
            if t.startswith('</marker'):
                in_marker = False
            out.append(t); continue
        m = re.match(r'<(\w+)', t)
        tag = m.group(1)
        if tag == 'svg':
            out.append(t.replace('<svg', '<svg ' + MARK, 1)); continue
        if tag == 'marker':
            in_marker = not t.endswith('/>')
        close = '/>' if t.endswith('/>') else '>'
        a = t[len(tag) + 1: -len(close)]
        fill = attr(a, 'fill'); stroke = attr(a, 'stroke')
        if tag in ('text', 'tspan'):
            if fill:
                a = setattr_(a, 'fill', TEXT.get(low(fill), fill))
            fw = attr(a, 'font-weight')
            if fw in ('700', '800', 'bold'):
                a = setattr_(a, 'font-weight', '600')
        elif tag == 'g':
            if stroke and low(stroke) != 'none':
                fam_ = STROKE_FAM.get(low(stroke), 'mid')
                a = setattr_(a, 'stroke', '#9aa39e' if fam_ in ('mid', 'light') else EDGE[fam_])
            if fill and low(fill) != 'none':
                a = setattr_(a, 'fill', TEXT.get(low(fill), fill))
        elif in_marker or (tag in ('polygon', 'path') and fill and low(fill) != 'none' and (not stroke or low(stroke) == 'none') and STROKE_FAM.get(low(fill)) in ('mid', 'green', 'blue')):
            # arrow heads
            col = EDGE.get(STROKE_FAM.get(low(fill or stroke or '#555'), 'mid'))
            if fill and low(fill) != 'none':
                a = setattr_(a, 'fill', col)
            if stroke and low(stroke) != 'none':
                a = setattr_(a, 'stroke', col)
        elif tag in SHAPES:
            nf = FILL.get(low(fill), fill) if fill else None
            if fill and nf == fill and low(fill) in STROKE_FAM:   # solid dots, heads, badges
                fam_ = STROKE_FAM[low(fill)]
                nf = {'mid': '#9aa39e', 'light': '#d5dbd2'}.get(fam_, EDGE[fam_])
            elif fill and nf == fill and low(fill) not in ('none', 'transparent', 'white') and not fill.startswith('url'):
                nf = '#ffffff'
            if nf:
                a = setattr_(a, 'fill', nf)
            if stroke and low(stroke) != 'none':
                fam_ = STROKE_FAM.get(low(stroke))
                if fam_ == 'red':
                    ns = '#e2b3ab'
                elif fam_ == 'amber':
                    ns = '#dcc898'
                elif nf in BORDER:
                    ns = BORDER[nf]
                elif fam_ == 'green':
                    ns = '#8fb09e'
                else:
                    ns = '#d5dbd2'
                a = setattr_(a, 'stroke', ns)
                sw = attr(a, 'stroke-width')
                if sw and float(sw) > 1:
                    a = setattr_(a, 'stroke-width', '1')
            if tag == 'rect':
                rx = attr(a, 'rx'); h = attr(a, 'height')
                try:
                    if rx and 2 <= float(rx) <= 12 and h:
                        a = setattr_(a, 'rx', '10' if float(h) >= 30 else '6')
                except ValueError:
                    pass
        elif tag in LINES:
            if stroke and low(stroke) != 'none':
                fam_ = STROKE_FAM.get(low(stroke), 'mid')
                a = setattr_(a, 'stroke', EDGE[fam_] if fam_ != 'light' else '#c3cbc5')
                sw = attr(a, 'stroke-width')
                if sw and float(sw) >= 1.5:
                    a = setattr_(a, 'stroke-width', '1.4')
            if fill and low(fill) not in ('none',):
                a = setattr_(a, 'fill', FILL.get(low(fill), fill))
        a = re.sub(r'\s(?:filter)="url\([^)]*\)"', '', a)
        out.append('<' + tag + a + close)
    return ''.join(out)

# ---------------------------------------------------------------- driver
DARK = ('#2f5d46',)

def light_on_dark(svg):
    """Text that sits on a key (dark) box must stay readable."""
    boxes = []
    for a in re.findall(r'<rect\b([^>]*)>', svg):
        if low(attr(a, 'fill') or '') in DARK:
            try:
                x, y = float(attr(a, 'x') or 0), float(attr(a, 'y') or 0)
                boxes.append((x, y, x + float(attr(a, 'width')), y + float(attr(a, 'height'))))
            except (TypeError, ValueError):
                pass
    if not boxes:
        return svg
    def fix(m):
        a = m.group(1)
        try:
            x, y = float(attr(a, 'x') or 'nan'), float(attr(a, 'y') or 'nan')
        except ValueError:
            return m.group(0)
        if 'transform=' in a or not any(b[0] <= x <= b[2] and b[1] <= y <= b[3] for b in boxes):
            return m.group(0)
        c = low(attr(a, 'fill') or '#1b2520')
        if c in ('#ffffff', '#cfe0d5'):
            return m.group(0)
        nc = '#cfe0d5' if c in ('#6b7570', '#3f6b55', '#2f5d46') else '#ffffff'
        return '<text' + setattr_(a, 'fill', nc) + '>'
    return re.sub(r'<text\b([^>]*)>', fix, svg)

def theme_svg(svg):
    if MARK in svg[:300] or '<text' not in svg:
        return svg
    return light_on_dark(convert_rough(svg) if is_rough(svg) else recolor_flat(svg))

def run(path):
    s = open(path, encoding='utf-8').read()
    n = [0]
    def sub(m):
        new = theme_svg(m.group(0))
        if new != m.group(0):
            n[0] += 1
        return new
    t = re.sub(r'<svg\b.*?</svg>', sub, s, flags=re.S)
    if t != s:
        open(path, 'w', encoding='utf-8').write(t)
    return n[0]

if __name__ == '__main__':
    files = sys.argv[1:] or sorted(glob.glob(ROOT + '/sysdesign_*.html') + glob.glob(ROOT + '/concept_*.html'))
    total = 0
    for p in files:
        k = run(p); total += k
        if k:
            print('%-40s %d diagrams' % (p.rsplit('/', 1)[-1], k))
    print('total', total)
