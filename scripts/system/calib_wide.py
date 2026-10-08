"""Calibrates a ZOOMED-OUT FireAnt photo (candles 1.5–4 px apart) against known daily bars.

  ../video-factory/.venv/bin/python scripts/system/calib_wide.py '<json spec>'

spec: img, bars (json [{t, h, l, c}], oldest first, ending at the chart's last candle), out, colors [[r,g,b], …],
      paneFrac [x0, y0, x1, y1] (photo fractions), optional blank [[fx0, fy0, fx1, fy1], …], tol (45).

scripts/review/calib_auto.py finds candle COLUMNS and their median spacing. Zoomed out four notches or more, neighbouring
candles touch, so the columns merge and the spacing it measures is wrong (SHB 8 notches out, 2026-10-07: 137 "candles"
at 6.2 px, residual 26 px). This one reads the chart by its extremes instead, the way an eye does:

  y   TradingView scales the price pane to the visible highs and lows, so the topmost candle pixel is the highest high
      in view and the bottommost the lowest low: two points, a straight line y = a + b·price.
  x   the right-most candle column is the last bar; the column holding the topmost pixel is the bar with that high and the
      one holding the bottommost pixel the bar with that low. Each N (how many bars are in view) predicts both columns;
      the N whose two predictions land closest wins, and d = the spacing it implies.

With `ma` (the photo's .ma.json from scripts/review/fireant_ma.py) both maps come from FireAnt's own moving averages
instead — the better source whenever a peak hides under the legend rows (SHB 8 notches out: the 19,17 top of 8/2025 sits
under "MA Cross … 50 200"): y from the two price-scale tags FireAnt prints for MA50 and MA200 (value ↔ pixel row), x from
the two MA curves, which run across the whole pane — the (d, last_x) whose SMA50/SMA200 of the bars best match the
curves' traced pixels. The extremes stay as a cross-check.

Rows that are candle-coloured across most of the pane (FireAnt's dotted last-price line) are removed first. The result
is checked bar by bar — predicted high against the topmost candle pixel near its column — and written in calib_auto's
shape (first_bar, last_bar, n, d, last_x, a, b, res_med, res_p90, size, pane), so x = last_x − d·(n−1−i), y = a + b·p.
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

spec = json.loads(sys.argv[1])
pil = Image.open(spec['img']).convert('RGB')
W, H = pil.size
if spec.get('blank'):
    d = ImageDraw.Draw(pil)
    for fx0, fy0, fx1, fy1 in spec['blank']:
        d.rectangle([int(fx0 * W), int(fy0 * H), int(fx1 * W), int(fy1 * H)], fill=(21, 23, 31))
im = np.asarray(pil).astype(int)
tol = spec.get('tol', 45)
mask = np.zeros((H, W), bool)
for c in spec['colors']:
    mask |= np.abs(im - np.array(c)).sum(axis=2) < tol
fx0, fy0, fx1, fy1 = spec['paneFrac']
x0, y0, x1, y1 = int(fx0 * W), int(fy0 * H), int(fx1 * W), int(fy1 * H)
pane = mask[y0:y1, x0:x1].copy()
# FireAnt's dotted last-price line runs across the whole pane in the candle colour of the last session
rowfill = pane.mean(axis=1)
pane[rowfill > 0.25, :] = False
cols = np.where(pane.any(axis=0))[0]
if len(cols) < 50:
    sys.exit('too few candle columns — wrong pane or colours')
tops = np.full(pane.shape[1], np.nan)
bots = np.full(pane.shape[1], np.nan)
for x in cols:
    ys = np.where(pane[:, x])[0]
    tops[x], bots[x] = ys.min(), ys.max()
x_last = cols.max() + x0
x_first = cols.min() + x0
gtop = np.nanmin(tops); gbot = np.nanmax(bots)
x_top = np.mean(np.where(tops == gtop)[0]) + x0
x_bot = np.mean(np.where(bots == gbot)[0]) + x0
y_top = gtop + y0; y_bot = gbot + y0

bars = json.load(open(spec['bars']))
closes = np.array([b['c'] for b in bars], float)
def sma(p):
    out = np.full(len(closes), np.nan)
    cs = np.cumsum(np.insert(closes, 0, 0))
    out[p - 1:] = (cs[p:] - cs[:-p]) / p
    return out
ma_fit = None
if spec.get('ma'):
    M = json.load(open(spec['ma']))['ma']
    tags = [(m['tag']['y'], m['value']) for m in M.values() if m.get('tag') and m.get('value') is not None]
    if len(tags) >= 2:
        (ya, va), (yb, vb) = tags[:2]
        bm = (ya - yb) / (va - vb)
        am = ya - bm * va
        series = {50: sma(50), 200: sma(200)}
        pts = []
        for key, m in M.items():
            p = int(key[2:])
            for fx, fy in (m.get('path') or []):
                pts.append((fx * W, (fy * H - am) / bm, series[p]))
        if len(pts) > 20:
            best_ma = None
            last_n = len(bars) - 1
            for lx in np.arange(x_last - 4, x_last + 4.01, 0.5):
                for dd in np.arange(1.2, 8.0, 0.01):
                    err = 0.0; k = 0
                    for x, v, ser in pts:
                        fi = last_n - (lx - x) / dd
                        i0 = int(np.floor(fi))
                        if i0 < 0 or i0 + 1 > last_n or np.isnan(ser[i0]):
                            continue
                        pv = ser[i0] + (ser[i0 + 1] - ser[i0]) * (fi - i0)
                        err += (pv - v) ** 2; k += 1
                    if k > 20 and (best_ma is None or err / k < best_ma[0]):
                        best_ma = (err / k, lx, dd)
            if best_ma:
                ma_fit = {'a': am, 'b': bm, 'last_x': best_ma[1], 'd': best_ma[2], 'rmse': float(np.sqrt(best_ma[0]))}
best = None
for n in range(60, min(len(bars), 900)):
    vis = bars[-n:]
    hi = [b['h'] for b in vis]; lo = [b['l'] for b in vis]
    ih = int(np.argmax(hi)); il = int(np.argmin(lo))
    if ih == n - 1 or il == n - 1:
        continue
    d1 = (x_last - x_top) / (n - 1 - ih)
    d2 = (x_last - x_bot) / (n - 1 - il)
    first = x_last - ((d1 + d2) / 2) * (n - 1)
    err = abs(d1 - d2) * n + abs(first - x_first)
    if best is None or err < best[0]:
        best = (err, n, (d1 + d2) / 2, max(hi), min(lo))
err, n, dd, ph, pl = best
b = (y_top - y_bot) / (ph - pl)
a = y_top - b * ph
if ma_fit:
    a, b, x_last, dd = ma_fit['a'], ma_fit['b'], ma_fit['last_x'], ma_fit['d']
    n = int(round((x_last - x_first) / dd)) + 1
if n > len(bars):
    print(f'warning: {n} candles in view but only {len(bars)} bars given — first_bar is the first bar given, not the first shown',
          file=sys.stderr)
vis = bars[-n:]
res = []
for i, bar in enumerate(vis):
    x = x_last - dd * (n - 1 - i)
    c0, c1 = int(round(x - x0 - dd / 2)), int(round(x - x0 + dd / 2))
    seg = tops[max(0, c0):max(0, c1) + 1]
    if np.isnan(seg).all():
        continue
    res.append(abs((np.nanmin(seg) + y0) - (a + b * bar['h'])))
res = np.array(res)
out = {
    'img': spec['img'], 'first_bar': vis[0]['t'], 'last_bar': vis[-1]['t'], 'n': n, 'd': dd, 'last_x': float(x_last),
    'a': float(a), 'b': float(b), 'res_med': float(np.median(res)), 'res_p90': float(np.percentile(res, 90)),
    'matched': int(len(res)), 'size': [W, H], 'pane': [x0, y0, x1, y1], 'method': ('FireAnt MA tags + curves' if ma_fit else 'extremes') + ' (scripts/system/calib_wide.py)', **({'maFit': ma_fit} if ma_fit else {}),
    'anchors': {'top': [float(x_top), float(y_top), ph], 'bottom': [float(x_bot), float(y_bot), pl], 'xFirstColumn': float(x_first)},
}
json.dump(out, open(spec['out'], 'w'), indent=1)
print(json.dumps(out))
