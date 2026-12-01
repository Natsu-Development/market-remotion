#!/usr/bin/env python3
"""
Draws a price pattern's idealised shape — the VCP, Wyckoff's accumulation schematic — as a chart "photo" the reel
handles like a FireAnt shot (user 2026-10-15, part 3: "let's get a image about this pattern … explain each phase …
draw exactly the pattern geometry on its price"). The picture is the same language as the photos it is compared with:
FireAnt's dark background, its volume-bar colours, an MA50/MA200 pair when the pattern needs the trend; the pattern
itself is one plain line through its swing points. No text and no number is drawn into it: every name, phase and
arrow is a mark the scene draws on its beat (content/system/<part>.marks.json → place.mjs), so labels animate, sit on
plates and pass frame-audit like every other mark.

So place.mjs can put marks on it by "session" and "price", every schematic gets what shots.mjs gives a photo:
  <name>.png          the picture (2000 × 1408, the panel's 1.42 ratio)
  <name>.json         sidecar: what it is and who drew it (verify needs one for every image)
  <name>.calib.json   the synthetic calibration: session k sits at x = last_x − d·(n − 1 − k), price p at y = a + b·p
  <name>.bars.json    one bar per session along the line (o/c = the line, h/l = ± `band`, v = the drawn volume) — what
                      plate-room keeps plates off, and what a mark's "high"/"low"/"close" reads
  <name>.events.json  the named sessions → {date, k, price}; a mark or a shot names one as "#SC"
  <name>.ma.json      {volumeBar: {bottom}} so place.mjs's `vol` mark finds the drawn volume bars
Sessions get weekday dates from 2001-01-01: nothing shows them, they only key the bars.

  python3 scripts/system/schematic.py vcp                 every schematic of the part
  python3 scripts/system/schematic.py vcp schematic-vcp   one

Spec, content/system/<part>.marks.json → schematics.<name>:
  n           sessions;  price [lo, hi] → priceArea [y of hi, y of lo] (px);  pane [x0, y0, x1, y1] (px) — the plot,
              volume bars stand on its bottom edge and fill `volumeBand` of its height at the largest volume
  plot        [x of the first session, x of the last] (px)
  anchors     [[k, price, name?], …] — the line runs straight from one to the next (a swing point each); each is an
              event, by its name or as a<k>
  volume      [[k, v], …] — the drawn volume, linear between the points (any unit), each bar rippled ± `jitter` (0.1)
  events      {name: k} — more named sessions (phase boundaries)
  ma          optional {warmup: [[k, price], …] (k < 0: the line before the picture, for the averages only),
              lines: [{period, color}]} — simple moving averages of the line's closes
"""
import json
import math
import os
import sys
from datetime import date, timedelta
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCALE = 2                                   # drawn at twice the size, then reduced: smooth lines
BG = (23, 25, 34)                           # FireAnt's chart background (read off lpb-daily.png, 2026-10-15)
GRID = (36, 39, 50)
LINE = (201, 206, 217)
VOL_UP, VOL_DOWN = (24, 82, 82), (122, 48, 56)   # FireAnt's volume bars; saturated and dark, as place.mjs's `vol` reads them
FIRST_DAY = date(2001, 1, 1)


def load(rel):
    with open(os.path.join(ROOT, rel)) as f:
        return json.load(f)


def save(rel, data):
    with open(os.path.join(ROOT, rel), 'w') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')


def weekdays(n, start=FIRST_DAY):
    out, d = [], start
    while len(out) < n:
        if d.weekday() < 5:
            out.append(d.isoformat())
        d += timedelta(days=1)
    return out


def interp(points, k):
    """The polyline through [[k, value], …] at session k (flat beyond the ends)."""
    if k <= points[0][0]:
        return points[0][1]
    for (k0, v0), (k1, v1) in zip(points, points[1:]):
        if k0 <= k <= k1:
            return v0 + (v1 - v0) * (k - k0) / (k1 - k0)
    return points[-1][1]


def draw(part, name, spec):
    W, H = spec.get('size', [2000, 1408])
    n = spec['n']
    lo, hi = spec['price']
    y_hi, y_lo = spec['priceArea']
    b = (y_lo - y_hi) / (lo - hi)
    a = y_hi - b * hi
    x0, x1 = spec['plot']
    d = (x1 - x0) / (n - 1)
    pane = spec['pane']
    band = spec.get('volumeBand', 0.2)
    X = lambda k: x1 - d * (n - 1 - k)
    Y = lambda p: a + b * p

    anchors = [(k, p) for k, p, *_ in spec['anchors']]
    if anchors[0][0] != 0 or anchors[-1][0] != n - 1:
        sys.exit(f'{name}: anchors must run from session 0 to {n - 1}')
    path = [interp(anchors, k) for k in range(n)]
    # the drawn volume: the spec's envelope, each bar a little off it (a fixed ripple, so a redraw is identical)
    jit = spec.get('jitter', 0.1)
    vol = [max(0.0, interp(spec['volume'], k) * (1 + jit * math.sin(1.7 * k) + 0.7 * jit * math.sin(4.1 * k + 1))) for k in range(n)]
    v_max = max(vol)
    dates = weekdays(n)

    S = SCALE
    img = Image.new('RGB', (W * S, H * S), BG)
    g = ImageDraw.Draw(img)
    # a faint price grid inside the price area, like FireAnt's
    step = spec.get('gridStep', 10)
    p = (lo // step + 1) * step
    while p < hi:
        g.line([(pane[0] * S, Y(p) * S), (pane[2] * S, Y(p) * S)], fill=GRID, width=S)
        p += step
    # volume: on the pane's bottom edge, `band` of its height at the largest bar — the rule plate-room assumes
    floor = pane[3]
    for k in range(n):
        h = vol[k] / v_max * band * (pane[3] - pane[1])
        up = k == 0 or path[k] >= path[k - 1]
        g.rectangle([(X(k) - d * 0.36) * S, (floor - h) * S, (X(k) + d * 0.36) * S, floor * S], fill=VOL_UP if up else VOL_DOWN)
    # the moving averages under the line
    ma = spec.get('ma')
    if ma:
        warm = sorted(ma['warmup'])
        k_first = warm[0][0]
        closes = [interp(warm + anchors[:1], k) for k in range(k_first, 0)] + path
        for line in ma['lines']:
            per = line['period']
            pts = []
            for k in range(n):
                i = k - k_first
                if i + 1 >= per:
                    pts.append((X(k) * S, Y(sum(closes[i - per + 1:i + 1]) / per) * S))
            g.line(pts, fill=tuple(line['color']), width=int(3.2 * S), joint='curve')
    # the pattern
    g.line([(X(k) * S, Y(pv) * S) for k, pv in anchors], fill=LINE, width=int(5 * S), joint='curve')
    for k, pv in anchors:
        r = 2.4 * S
        g.ellipse([X(k) * S - r, Y(pv) * S - r, X(k) * S + r, Y(pv) * S + r], fill=LINE)
    img = img.resize((W, H), Image.LANCZOS)

    base = f'public/shots/system/{part}/{name}'
    os.makedirs(os.path.dirname(os.path.join(ROOT, base)), exist_ok=True)
    img.save(os.path.join(ROOT, base + '.png'), optimize=True)

    bars = []
    for k in range(n):
        c = path[k]
        o = path[k - 1] if k else c
        pad = spec.get('band', 0.5)
        bars.append({'t': dates[k], 'o': round(o, 4), 'h': round(max(o, c) + pad, 4), 'l': round(min(o, c) - pad, 4), 'c': round(c, 4), 'v': round(vol[k], 3)})
    save(base + '.bars.json', bars)
    events = {}
    for k, pv, *nm in spec['anchors']:
        # every swing point is callable: by its name, or as a<k> ("#a20") when it has none
        events[nm[0] if nm else f'a{k}'] = {'date': dates[k], 'k': k, 'price': pv}
    for nm, k in spec.get('events', {}).items():
        events[nm] = {'date': dates[k], 'k': k, 'price': round(path[k], 4)}
    save(base + '.events.json', events)
    save(base + '.calib.json', {
        'img': os.path.join(ROOT, base + '.png'), 'first_bar': dates[0], 'last_bar': dates[-1], 'n': n, 'd': d,
        'last_x': x1, 'a': a, 'b': b, 'res_med': 0, 'size': [W, H], 'pane': pane, 'volumeBand': band,
        'method': f'synthetic: scripts/system/schematic.py from content/system/{part}.marks.json schematics.{name}',
    })
    save(base + '.ma.json', {'volumeBar': {'bottom': round(floor / H, 4)}, 'legendRows': []})
    save(base + '.json', {
        'source': 'schematic', 'drawnBy': 'scripts/system/schematic.py', 'spec': f'content/system/{part}.marks.json#schematics.{name}',
        'what': spec.get('_comment', ''),
        'note': 'Hình minh hoạ lý tưởng của mẫu hình, không phải dữ liệu thị trường: đường giá, khối lượng và hai đường MA là tượng trưng.',
    })
    print(f'{base}.png  {n} sessions, {len(events)} events, d {d:.2f} px')


def main(part, only=None):
    specs = load(f'content/system/{part}.marks.json').get('schematics', {})
    if not specs:
        sys.exit(f'content/system/{part}.marks.json has no `schematics`')
    for name, spec in specs.items():
        if name.startswith('_') or (only and name != only):
            continue
        draw(part, name, spec)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
