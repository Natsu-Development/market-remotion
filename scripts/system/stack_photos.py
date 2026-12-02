#!/usr/bin/env python3
"""
Stacks calibrated FireAnt photos on ONE time axis for a trading-system scene — part 1's VN-Index/PET and VN-Index/MSB
pairs (user 2026-10-12: "PET with VNindex an MSB with VNindex as corresponding FTD and pivot break range"). Every row is
the same window of sessions cut from that symbol's photo (scripts/system/shots.mjs + its .calib.json), and those photos
all draw a session 6 px wide, so a date sits at the same x in every row; prices are scaled per row. A row may keep
FireAnt's volume bars (`volume: true`): the foot of the price pane, drawn as a strip under the candles. The marks and
the camera are given in dates and prices per row, like place.mjs, and written as the scene's visual.

  python3 scripts/system/stack_photos.py timing timing-evidence-5

Spec: content/system/<name>.marks.json → stacks.<sceneId> (place.mjs reads only `scenes`, so it leaves the scene alone):
  out      file name under public/shots/system/<name>/ (png + .json sidecar)
  from/to  the session window, inclusive
  size     [w, h] of the composite (the panel's 1.42 ratio), gap = px between rows
  rows     [{photo: "<part>/<photo>", volume?: true}]  — public/shots/system/<part>/<photo>.png / .calib.json / .bars.json
  marks    vline {date} (every row) · hline {row, price} · circle {row, date, price, r?} ·
           label {row, date, price, text, anchor?} or {x, y, text} · ftd / dd {row, date} (the house block arrows) ·
           box {row, from, to, low, high} · vol {row, date} (a box on that session's volume bar, read off the photo) ·
           line / arrow {row, from: [date, price], to: [date, price]} (part 3's breakout runs, 2026-10-14)
           — with accent, beat, until, label as ImagePanel takes them; price may be "high" / "low" / "close"
  shots    {beat, wide: true, move} · {beat, row, from, to, move, pad?} (that row's window, zoom fitted 1–2.8) ·
           {beat, x, y, zoom, move} as is
"""
import json
import os
import sys
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIVIDER = (0x2a, 0x2f, 0x3b)
ARROW, GAP = 0.03, 0.006           # block arrow length and its gap off the wick, fractions of the composite height
VOLUME_BAND = 0.3                  # FireAnt's volume overlay: the foot of the price pane (rules shots.fireantStock)
VOLUME_SHARE = 0.26                # of a row, when the row keeps its volume bars
MAX_ZOOM = 2.8
r4 = lambda v: round(v, 4)


def load(rel):
    with open(os.path.join(ROOT, rel)) as f:
        return json.load(f)


def background(img, pane):
    """The commonest colour of the price pane: the chart's own background."""
    px, counts = img.load(), {}
    for yy in range(int(pane[1]) + 4, int(pane[3]) - 4, 7):
        for xx in range(int(pane[0]) + 4, int(pane[2]) - 4, 7):
            counts[px[xx, yy]] = counts.get(px[xx, yy], 0) + 1
    return max(counts, key=counts.get)


def main(name, scene_id):
    spec = load(f'content/system/{name}.marks.json')['stacks'][scene_id]
    W, H = spec.get('size', [2000, 1408])
    gap = spec.get('gap', 12)
    n_rows = len(spec['rows'])
    row_h = (H - gap * (n_rows - 1)) / n_rows
    canvas = Image.new('RGB', (W, H), DIVIDER)
    rows, sources = [], []
    for k, r in enumerate(spec['rows']):
        base = f"public/shots/system/{r['photo']}"
        calib = load(f'{base}.calib.json')
        bars = [b for b in load(f'{base}.bars.json') if b['t'] <= calib['last_bar']][-calib['n']:]
        if bars[0]['t'] != calib['first_bar']:
            sys.exit(f"{r['photo']}: bars start {bars[0]['t']}, calibration {calib['first_bar']}")
        idx = {b['t']: i for i, b in enumerate(bars)}
        # a weekend or holiday: the next session shown (place.mjs `at`)
        at = lambda date, bs=bars, ix=idx: ix[date] if date in ix else next(i for i, b in enumerate(bs) if b['t'] >= date)
        X = lambda date, c=calib, at=at: c['last_x'] - c['d'] * (c['n'] - 1 - at(date))
        Y = lambda price, c=calib: c['a'] + c['b'] * price
        win = [b for b in bars if spec['from'] <= b['t'] <= spec['to']]
        if not win:
            sys.exit(f"{r['photo']}: no sessions in {spec['from']} → {spec['to']}")
        hi, lo = max(b['h'] for b in win), min(b['l'] for b in win)
        pad = (hi - lo) * 0.09
        x0, x1 = X(win[0]['t']) - calib['d'] * 0.9, X(win[-1]['t']) + calib['d'] * 0.9
        # inside the price pane: above it is FireAnt's OHLC row, whose descenders showed as specks over PET's top
        pane = calib.get('pane', [0, 0, 10 ** 6, 10 ** 6])
        vy0, vy1 = pane[3] - VOLUME_BAND * (pane[3] - pane[1]), pane[3] - 1
        y0 = max(Y(hi + pad), pane[1] + 3)
        y1 = min(Y(lo - pad), (vy0 - 2) if r.get('volume') else pane[3] - 2)
        img = Image.open(os.path.join(ROOT, f'{base}.png')).convert('RGB')
        # FireAnt's legend rows and collapse button (calib `blank`, fractions x0 y0 x1 y1) painted in the chart's own
        # background where the window reaches them (PET's "MA Cross … 41.20 32.86" tail under its October top)
        bg = background(img, pane)
        iw, ih = img.size
        draw = ImageDraw.Draw(img)
        for bx0, by0, bx1, by1 in calib.get('blank', []):
            draw.rectangle([bx0 * iw, by0 * ih, bx1 * iw, by1 * ih], fill=bg)
        top = round(k * (row_h + gap))
        h = round(row_h) if k < n_rows - 1 else H - top
        ph = round(h * (1 - VOLUME_SHARE)) - 1 if r.get('volume') else h
        canvas.paste(img.crop((round(x0), round(y0), round(x1), round(y1))).resize((W, ph), Image.LANCZOS), (0, top))
        vtop = vh = None
        if r.get('volume'):
            vtop, vh = top + ph + 2, h - ph - 2
            canvas.paste(img.crop((round(x0), round(vy0), round(x1), round(vy1))).resize((W, vh), Image.LANCZOS), (0, vtop))
        rows.append({'top': top, 'h': h, 'ph': ph, 'x0': x0, 'x1': x1, 'y0': y0, 'y1': y1, 'X': X, 'Y': Y, 'bars': bars,
                     'at': at, 'vy0': vy0, 'vy1': vy1, 'vtop': vtop, 'vh': vh, 'img': img, 'bg': bg, 'd': calib['d']})
        side = load(f'{base}.json') if os.path.exists(os.path.join(ROOT, f'{base}.json')) else {}
        sources.append({'photo': f"shots/system/{r['photo']}.png", 'symbol': side.get('symbol'), 'capturedAt': side.get('capturedAt'),
                        'url': side.get('url'), 'crop_px': [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)],
                        'volume_px': [round(vy0, 1), round(vy1, 1)] if r.get('volume') else None,
                        'prices': [lo, hi], 'sessions': [win[0]['t'], win[-1]['t'], len(win)]})

    # one time axis: the same session window and bar width in every row, so a date's x agrees across rows
    xs = [(rw['X'](spec['to']) - rw['x0']) / (rw['x1'] - rw['x0']) for rw in rows]
    if max(xs) - min(xs) > 0.004:
        sys.exit(f'rows disagree on the x of {spec["to"]}: {xs}')

    def fx(row, date):
        rw = rows[row]
        return (rw['X'](date) - rw['x0']) / (rw['x1'] - rw['x0'])

    def price_of(row, price, date):
        rw = rows[row]
        return rw['bars'][rw['at'](date)][{'high': 'h', 'low': 'l', 'close': 'c'}[price]] if isinstance(price, str) else price

    def fy(row, price, date=None):
        rw = rows[row]
        return (rw['top'] + (rw['Y'](price_of(row, price, date)) - rw['y0']) / (rw['y1'] - rw['y0']) * rw['ph']) / H

    def volume_bar(row, date):
        """The session's volume bar as FireAnt drew it: from the foot of the pane up while the pixels are not background."""
        rw = rows[row]
        px, x = rw['img'].load(), round(rw['X'](date))
        far = lambda c: sum(abs(a - b) for a, b in zip(c, rw['bg'])) > 40
        y = int(rw['vy1']) - 1
        while y > rw['vy0'] and (far(px[x, y]) or far(px[x, y - 1])):
            y -= 1
        return y, rw['vy1']

    def fvol(row, y):
        rw = rows[row]
        return (rw['vtop'] + (y - rw['vy0']) / (rw['vy1'] - rw['vy0']) * rw['vh']) / H

    keep = lambda m: {k: m[k] for k in ('label', 'accent', 'beat', 'until', 'anchor', 'size', 'weight', 'style', 'labelSide') if k in m}
    ann = []
    for m in spec.get('marks', []):
        kind = m['kind']
        if kind == 'vline':
            ann.append({'kind': 'vline', 'x': r4(fx(0, m['date'])), **keep(m)})
        elif kind == 'hline':
            ann.append({'kind': 'hline', 'y': r4(fy(m['row'], m['price'])), **keep(m)})
        elif kind == 'circle':
            ann.append({'kind': 'circle', 'x': r4(fx(m['row'], m['date'])), 'y': r4(fy(m['row'], m['price'], m['date'])), 'r': m.get('r', 0.012), **keep(m)})
        elif kind == 'label':
            x = m['x'] if 'x' in m else fx(m['row'], m['date'])
            if 'y' in m:
                y = m['y']
            elif 'volume' in m:   # inside the row's volume strip, `volume` = 0 (its top) … 1 (its foot)
                rw = rows[m['row']]
                y = fvol(m['row'], rw['vy0'] + m['volume'] * (rw['vy1'] - rw['vy0']))
            else:
                y = fy(m['row'], m['price'], m.get('date'))
            ann.append({'kind': 'label', 'x': r4(x), 'y': r4(y), 'text': m['text'], **keep(m)})
        elif kind in ('ftd', 'dd'):
            x = r4(fx(m['row'], m['date']))
            if kind == 'ftd':
                tip = fy(m['row'], 'low', m['date']) + GAP
                ann.append({'kind': 'arrow', 'style': 'block', 'from': [x, r4(tip + ARROW)], 'to': [x, r4(tip)], 'accent': 'up', **keep(m)})
            else:
                tip = fy(m['row'], 'high', m['date']) - GAP
                ann.append({'kind': 'arrow', 'style': 'block', 'from': [x, r4(tip - ARROW)], 'to': [x, r4(tip)], 'accent': 'down', **keep(m)})
        elif kind == 'box':
            rw = rows[m['row']]
            half = rw['d'] / 2 / (rw['x1'] - rw['x0'])
            bx0, bx1 = fx(m['row'], m['from']) - half, fx(m['row'], m['to']) + half
            ya, yb = fy(m['row'], m['high'], m['from']), fy(m['row'], m['low'], m['from'])
            ann.append({'kind': 'box', 'x': r4(bx0), 'y': r4(min(ya, yb) - 0.006), 'w': r4(bx1 - bx0), 'h': r4(abs(yb - ya) + 0.012), **keep(m)})
        elif kind in ('line', 'arrow'):
            (d0, p0), (d1, p1) = m['from'], m['to']
            ann.append({'kind': kind, 'from': [r4(fx(m['row'], d0)), r4(fy(m['row'], p0, d0))],
                        'to': [r4(fx(m['row'], d1)), r4(fy(m['row'], p1, d1))], **keep(m)})
        elif kind == 'vol':
            rw = rows[m['row']]
            if rw['vtop'] is None:
                sys.exit(f'{scene_id}: a vol mark on row {m["row"]}, which keeps no volume bars')
            ya, yb = volume_bar(m['row'], m['date'])
            half = (rw['d'] / 2 + 2) / (rw['x1'] - rw['x0'])
            x = fx(m['row'], m['date'])
            y_top, y_bot = fvol(m['row'], ya - 2), fvol(m['row'], yb)
            ann.append({'kind': 'box', 'x': r4(x - half), 'y': r4(y_top), 'w': r4(2 * half), 'h': r4(y_bot - y_top), 'weight': m.get('weight', 1.5), **keep(m)})
        else:
            sys.exit(f'{scene_id}: mark kind "{kind}" is not handled for a stack')

    shots = []
    for sh in spec.get('shots', []):
        if sh.get('wide'):
            shots.append({'beat': sh['beat'], 'x': 0.5, 'y': 0.5, 'zoom': 1, 'move': sh['move']})
            continue
        if 'zoom' in sh:          # as is: a frame that keeps both rows of a pair in view
            shots.append({'beat': sh['beat'], 'x': sh['x'], 'y': sh['y'], 'zoom': sh['zoom'], 'move': sh['move']})
            continue
        rw = rows[sh['row']]
        a, b = fx(sh['row'], sh['from']), fx(sh['row'], sh['to'])
        t, u = rw['top'] / H, (rw['top'] + rw['h']) / H
        pad = 1 + sh.get('pad', 0.12)
        z = max(1, min(MAX_ZOOM, 1 / ((b - a) * pad), 1 / ((u - t) * pad)))
        # keep the window inside the photo: a frame of 1/z centred where it fits
        cx = min(max((a + b) / 2, 0.5 / z), 1 - 0.5 / z)
        cy = min(max((t + u) / 2, 0.5 / z), 1 - 0.5 / z)
        shots.append({'beat': sh['beat'], 'x': r4(cx), 'y': r4(cy), 'zoom': round(z, 2), 'move': sh['move']})

    out = f"public/shots/system/{name}/{spec['out']}"
    canvas.save(os.path.join(ROOT, f'{out}.png'))
    with open(os.path.join(ROOT, f'{out}.json'), 'w') as f:
        json.dump({'composite': 'stack', 'by': 'scripts/system/stack_photos.py', 'scene': scene_id, 'window': [spec['from'], spec['to']],
                   'size': [W, H], 'rows': sources,
                   'note': 'Each row is the same session window cut from a FireAnt photo taken by scripts/system/shots.mjs; '
                           'legend rows painted in the chart background; prices scaled per row; a volume strip is the foot '
                           'of that photo\'s price pane.'}, f, ensure_ascii=False, indent=1)
    visual = {'src': f"shots/system/{name}/{spec['out']}.png", 'crop': {'x': 0, 'y': 0, 'w': 1, 'h': 1}, 'masks': [],
              'annotations': ann, 'shots': shots}
    json.dump(visual, sys.stdout, ensure_ascii=False)
    print()


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit('usage: python3 scripts/system/stack_photos.py <name> <sceneId>')
    main(sys.argv[1], sys.argv[2])
