#!/usr/bin/env python3
"""Step 2 of the vox handwriting set: glyph ink (render.mjs) -> pen strokes in writing order -> src/vox/glyphs.json.

    python scripts/vox/glyphs/build.py [--in=out/vox-glyphs] [--out=src/vox/glyphs.json] [--debug=<dir>]

Per glyph: threshold the ink, skeletonize, build a graph of the skeleton (endpoints, junctions, the pixel paths
between them), prune spurs whose ink the pen covers anyway, join pieces that run on smoothly through a junction,
then order the strokes the way a hand writes: the base letter first (its big parts left to right, crossbars and
dots after the body), then the vowel mark (^, breve, the horn), the tone mark, and the dot below last. Composed
Vietnamese letters reuse their base letter's strokes, so every 'a' is written the same way; only the marks are
traced from the composed glyph. `w` is the pen width that covers >= 99% of the ink (2.3 x the ink's largest
inscribed radius, grown if needed).

--debug writes sheet.png (every glyph, strokes coloured first = blue ... last = red, a dot at each start),
coverage.txt and strip.png (four test lines written at 25/50/75/100 %).
"""
import json
import math
import os
import sys
import unicodedata

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage.morphology import skeletonize

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
NB8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]

ARGS = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
SRC = os.path.join(ROOT, ARGS.get('in', 'out/vox-glyphs'))
OUT = os.path.join(ROOT, ARGS.get('out', 'src/vox/glyphs.json'))
DEBUG = ARGS.get('debug')

PEN_K = 2.3          # pen width = PEN_K x the largest inscribed radius of the glyph's ink
COVER = 0.99         # share of ink pixels the pen must cover
RDP_EPS = 2.2        # px at size 1000

VOWEL_MARKS = {'̂': 'circumflex', '̆': 'breve', '̛': 'horn'}
TONE_MARKS = {'́': 'acute', '̀': 'grave', '̉': 'hook', '̃': 'tilde'}
DOT_BELOW = '̣'

# Per-character hints for the base letters, applied after the automatic order.
#   start: 'bl' | 'tl' | 'tr' | 'br' -> the (single) open stroke starts at that end
#   order: 'longest-first' -> the longest stroke first, the rest keep their order
#   split: 'tl' / 'bl' -> cut strokes at a sharp corner near the glyph's top-left / bottom-left (B D P R: the stem
#          is its own stroke, the bowl starts at the top)
#   loop: True -> a stroke that comes back through its own start (q g 9: loop, then the stem) is cut there
#   ends: {i: mode} -> stroke i (after ordering) starts at that end ('left', 'top', 'bl', ...)
HINTS = {
    'N': {'start': 'bl'},
    '$': {'order': 'longest-first'},
    'B': {'split': ['tl', 'bl']},
    'D': {'split': ['tl']},
    'Đ': {'split': ['tl']},
    'P': {'split': ['tl']},
    'R': {'split': ['tl']},
    'a': {'loop': True},
    'q': {'loop': True},
    'g': {'loop': True},
    '9': {'loop': True},
    'r': {'ends': {1: 'left'}},
    '1': {'ends': {0: 'left'}},
}


def corner_turns(pts, arm):
    """Turn angle (degrees) at every point, measured between points `arm` px before and after it."""
    cum = [0.0]
    for a, b in zip(pts, pts[1:]):
        cum.append(cum[-1] + math.dist(a, b))
    out = []
    j0 = 0
    for i, p in enumerate(pts):
        a = next((pts[j] for j in range(i, -1, -1) if cum[i] - cum[j] >= arm), None)
        b = next((pts[j] for j in range(i, len(pts)) if cum[j] - cum[i] >= arm), None)
        if a is None or b is None:
            out.append(0.0)
            continue
        d1 = (p[0] - a[0], p[1] - a[1])
        d2 = (b[0] - p[0], b[1] - p[1])
        n1, n2 = math.hypot(*d1) or 1, math.hypot(*d2) or 1
        c = (d1[0] * d2[0] + d1[1] * d2[1]) / (n1 * n2)
        out.append(math.degrees(math.acos(max(-1, min(1, c)))))
    return out


def split_corners(strokes, where, box, arm):
    X0, Y0, X1, Y1 = box
    W, H = X1 - X0, Y1 - Y0
    out = []
    for pts, closed in strokes:
        if closed:
            pts = orient_closed(pts)
        tv = corner_turns(pts, arm)
        cuts = []
        for zone in where:
            best = None
            for i, (p, t) in enumerate(zip(pts, tv)):
                if t < 35 or p[0] > X0 + 0.3 * W:
                    continue
                if zone == 'tl' and p[1] > Y0 + 0.25 * H:
                    continue
                if zone == 'bl' and p[1] < Y1 - 0.25 * H:
                    continue
                if best is None or t > best[1]:
                    best = (i, t)
            if best:
                cuts.append(best[0])
        cuts = sorted(set(cuts))
        if not cuts:
            out.append((pts, closed))
            continue
        if closed:
            k = cuts[0]
            pts = pts[k:-1] + pts[:k + 1]
            cuts = [c - k if c >= k else c - k + len(pts) - 1 for c in cuts[1:]]
            closed = False
        prev = 0
        for c in cuts + [len(pts) - 1]:
            if c - prev >= 2:
                out.append((pts[prev:c + 1], False))
            prev = c
    return out


def split_loop(items):
    out = []
    for it in items:
        pts = it['pts']
        j = next((j for j in range(8, len(pts)) if math.dist(pts[j], pts[0]) < 2.5), None)
        if it['closed'] or j is None or j >= len(pts) - 3:
            out.append(it)
            continue
        loop = orient_closed(pts[:j + 1])
        out.append(dict(it, pts=loop, closed=True))
        out.append(dict(it, pts=orient_open(pts[j:]), closed=False))
    return out


# ---------------------------------------------------------------- small geometry helpers

def plen(p):
    return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


def rdp(pts, eps):
    if len(pts) < 3:
        return list(pts)
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    ab = b - a
    n = float(np.hypot(*ab))
    P = np.array(pts, float)
    if n < 1e-9:
        d = np.hypot(P[:, 0] - a[0], P[:, 1] - a[1])
    else:
        d = np.abs(ab[0] * (P[:, 1] - a[1]) - ab[1] * (P[:, 0] - a[0])) / n
    i = int(np.argmax(d))
    if d[i] > eps:
        return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]


def smooth(pts, k=3, closed=False):
    """Moving average over +-k points (ends pinned unless closed): takes the staircase out of skeleton pixels."""
    if len(pts) < 2 * k + 2:
        return list(pts)
    P = np.array(pts, float)
    out = P.copy()
    n = len(P)
    for i in range(n):
        if closed:
            idx = [(i + j) % n for j in range(-k, k + 1)]
        else:
            r = min(k, i, n - 1 - i)
            idx = list(range(i - r, i + r + 1))
        out[i] = P[idx].mean(axis=0)
    return [tuple(p) for p in out]


def away_dir(path, at_start, skip, reach):
    """Unit vector pointing away from the path's start (or end), measured from `skip` to `skip + reach` along it."""
    pts = path if at_start else path[::-1]
    acc = 0.0
    p_a = None
    p_b = None
    for a, b in zip(pts, pts[1:]):
        acc += math.dist(a, b)
        if p_a is None and acc >= skip:
            p_a = b
        if acc >= skip + reach:
            p_b = b
            break
    if p_a is None:
        p_a = pts[0]
    if p_b is None:
        p_b = pts[-1]
    if math.dist(p_a, p_b) < 1e-6:
        p_a = pts[0]
    dx, dy = p_b[0] - p_a[0], p_b[1] - p_a[1]
    n = math.hypot(dx, dy) or 1.0
    return dx / n, dy / n


def turn(da, db):
    """Turn (degrees) of a line that arrives along -da's reverse ... i.e. comes in against da and leaves along db."""
    c = -(da[0] * db[0] + da[1] * db[1])
    return math.degrees(math.acos(max(-1.0, min(1.0, c))))


def signed_area(pts):
    s = 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        s += x0 * y1 - x1 * y0
    return s / 2


# ---------------------------------------------------------------- skeleton -> graph -> strokes

def skeleton_graph(mask):
    """Skeleton of a mask as clusters (endpoints / junctions) and edges (pixel paths between clusters)."""
    sk = skeletonize(mask)
    ys, xs = np.nonzero(sk)
    on = set(zip(ys.tolist(), xs.tolist()))
    nb = {p: [(p[0] + dy, p[1] + dx) for dy, dx in NB8 if (p[0] + dy, p[1] + dx) in on] for p in on}
    nodes = {p for p in on if len(nb[p]) != 2}
    cid = {}
    clusters = []
    for p in sorted(nodes):
        if p in cid:
            continue
        cid[p] = len(clusters)
        stack, mem = [p], []
        while stack:
            q = stack.pop()
            mem.append(q)
            for r in nb[q]:
                if r in nodes and r not in cid:
                    cid[r] = len(clusters)
                    stack.append(r)
        clusters.append(mem)
    centers = [(float(np.mean([q[1] for q in m])), float(np.mean([q[0] for q in m]))) for m in clusters]
    edges = []
    used = set()
    for ci, mem in enumerate(clusters):
        for p in mem:
            for q in nb[p]:
                if q in nodes or q in used:
                    continue
                path = [p, q]
                used.add(q)
                prev, cur = p, q
                end = None
                while True:
                    nxt = [r for r in nb[cur] if r != prev and r not in used and r not in path[-3:]]
                    hit = [r for r in nb[cur] if r in nodes and r != p] or [r for r in nb[cur] if r in nodes and len(path) > 3]
                    if hit:
                        end = hit[0]
                        path.append(end)
                        break
                    if not nxt:
                        break
                    prev, cur = cur, nxt[0]
                    used.add(cur)
                    path.append(cur)
                if end is None:
                    continue
                pts = [centers[ci]] + [(x, y) for y, x in path[1:-1]] + [centers[cid[end]]]
                edges.append({'a': ci, 'b': cid[end], 'pts': pts})
    # pure cycles (no node on them)
    rest = on - nodes - used
    loops = []
    while rest:
        s = rest.pop()
        path = [s]
        prev, cur = None, s
        while True:
            nxt = [r for r in nb[cur] if r != prev and r in rest]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
            rest.discard(cur)
            path.append(cur)
        if len(path) > 6:
            loops.append([(x, y) for y, x in path])
    # pairs of adjacent node clusters joined directly (rare): connect them
    return centers, edges, loops


def simplify_graph(centers, edges, dt, pen_half):
    """Prune spurs the pen covers anyway, then merge edges through clusters of degree 2."""
    def degree():
        d = {}
        for e in edges:
            d[e['a']] = d.get(e['a'], 0) + 1
            d[e['b']] = d.get(e['b'], 0) + 1
        return d

    def dtat(p):
        y = min(dt.shape[0] - 1, max(0, int(round(p[1]))))
        x = min(dt.shape[1] - 1, max(0, int(round(p[0]))))
        return float(dt[y, x])

    changed = True
    while changed:
        changed = False
        deg = degree()
        # prune: an edge from an endpoint (deg 1) to a junction (deg >= 3) whose ink lies inside the pen disc at the
        # junction; shortest first, one per junction per round
        cand = []
        for k, e in enumerate(edges):
            for end, other in (('a', 'b'), ('b', 'a')):
                if deg.get(e[end], 0) == 1 and deg.get(e[other], 0) >= 3 and e['a'] != e['b']:
                    J = centers[e[other]]
                    reach = max(math.dist(p, J) + dtat(p) for p in e['pts'])
                    if reach <= 0.97 * pen_half:
                        cand.append((plen(e['pts']), k, e[other]))
        cand.sort()
        seen_j = set()
        drop = set()
        for L, k, j in cand:
            if j in seen_j:
                continue
            seen_j.add(j)
            drop.add(k)
        if drop:
            edges[:] = [e for k, e in enumerate(edges) if k not in drop]
            changed = True
            continue
        # contract a short edge between two junctions: an X crossing comes out of the skeleton as two Y junctions
        deg = degree()
        short = []
        for k, e in enumerate(edges):
            a, b = e['a'], e['b']
            if a != b and deg.get(a, 0) >= 3 and deg.get(b, 0) >= 3:
                L = plen(e['pts'])
                if L < 1.6 * max(dtat(centers[a]), dtat(centers[b])):
                    short.append((L, k))
        if short:
            L, k = min(short)
            e = edges[k]
            a, b = e['a'], e['b']
            mid = ((centers[a][0] + centers[b][0]) / 2, (centers[a][1] + centers[b][1]) / 2)
            centers[a] = mid
            rest = [x for i, x in enumerate(edges) if i != k]
            for x in rest:
                if x['a'] == b:
                    x['a'] = a
                if x['b'] == b:
                    x['b'] = a
                if x['a'] == a:
                    x['pts'] = [mid] + x['pts'][1:]
                if x['b'] == a:
                    x['pts'] = x['pts'][:-1] + [mid]
            edges[:] = rest
            changed = True
            continue
        # merge through degree-2 clusters
        deg = degree()
        for c, dg in deg.items():
            if dg != 2:
                continue
            inc = [k for k, e in enumerate(edges) if e['a'] == c or e['b'] == c]
            if len(inc) != 2:
                continue            # a loop edge a == b == c: leave it
            e1, e2 = edges[inc[0]], edges[inc[1]]
            p1 = e1['pts'] if e1['b'] == c else e1['pts'][::-1]
            s1 = e1['a'] if e1['b'] == c else e1['b']
            p2 = e2['pts'] if e2['a'] == c else e2['pts'][::-1]
            s2 = e2['b'] if e2['a'] == c else e2['a']
            ne = {'a': s1, 'b': s2, 'pts': p1 + p2[1:]}
            edges[:] = [e for k, e in enumerate(edges) if k not in inc] + [ne]
            changed = True
            break
    return edges


def join_edges(centers, edges, dt, smooth_max=50.0, corner_max=100.0):
    """Chain edges through junctions where the line runs on (turn < smooth_max), then pair the two last free ends
    of a junction when they make a corner (k's arm and leg). Returns strokes as (pts, closed)."""
    def dtat(p):
        y = min(dt.shape[0] - 1, max(0, int(round(p[1]))))
        x = min(dt.shape[1] - 1, max(0, int(round(p[0]))))
        return float(dt[y, x])

    ends = {}
    for k, e in enumerate(edges):
        ends.setdefault(e['a'], []).append((k, 0))
        ends.setdefault(e['b'], []).append((k, 1))
    cdeg = {c: len(v) for c, v in ends.items()}

    def deg_end(e, side):
        # degree of the cluster at the OTHER end of edge e seen from `side`
        return cdeg[e['b'] if side == 0 else e['a']]

    tail_edges = set()
    tail_at = {}
    pair = {}
    for c, lst in ends.items():
        if len(lst) < 3:
            continue
        r = max(4.0, dtat(centers[c]))
        dirs = {}
        for (k, side) in lst:
            dirs[(k, side)] = away_dir(edges[k]['pts'], side == 0, 0.7 * r, 1.6 * r)
        cand = []
        for i in range(len(lst)):
            for j in range(i + 1, len(lst)):
                a, b = lst[i], lst[j]
                if a[0] == b[0]:
                    continue        # both ends of one loop edge
                cand.append((turn(dirs[a], dirs[b]), a, b))
        cand.sort()
        used = set()
        for t, a, b in cand:
            if t > smooth_max:
                break
            if a in used or b in used:
                continue
            used |= {a, b}
            pair[a], pair[b] = b, a
        free = [e for e in lst if e not in used]
        if len(lst) == 3:
            # a pen overshoot at a corner (the point of a V or a <): a short tail pointing away from both arms
            tails = [e for e in lst if deg_end(edges[e[0]], e[1]) == 1 and plen(edges[e[0]]['pts']) < 2.4 * r]
            if len(tails) == 1:
                t_ = tails[0]
                arms = [e for e in lst if e != t_]
                if arms[0][0] != arms[1][0] and all(
                        math.degrees(math.acos(max(-1, min(1, dirs[t_][0] * dirs[a_][0] + dirs[t_][1] * dirs[a_][1])))) > 105
                        for a_ in arms) and turn(dirs[arms[0]], dirs[arms[1]]) <= 165:
                    for e_ in lst:
                        pair.pop(e_, None)
                    pair[arms[0]], pair[arms[1]] = arms[1], arms[0]
                    tail_edges.add(t_[0])
                    te = edges[t_[0]]['pts']
                    tail_at[c] = te if t_[1] == 0 else te[::-1]      # from the corner out to the tip
                    continue
        if len(free) == 2 and free[0][0] != free[1][0]:
            t = turn(dirs[free[0]], dirs[free[1]])
            if t <= corner_max:
                pair[free[0]], pair[free[1]] = free[1], free[0]
    strokes = []
    done = set()
    for k in range(len(edges)):
        if k in done:
            continue
        # walk back to a free end
        cur, side = k, 0
        seen = {k}
        cyc = False
        while (cur, side) in pair:
            j, sj = pair[(cur, side)]
            if j in seen:
                cyc = True
                break
            seen.add(j)
            cur, side = j, 1 - sj
        chain = []
        start = (cur, side)
        cur, entry = start
        closed = False
        while True:
            if cur in done:
                closed = True
                break
            done.add(cur)
            p = edges[cur]['pts'] if entry == 0 else edges[cur]['pts'][::-1]
            chain += p if not chain else p[1:]
            out = (cur, 1 - entry)
            if out not in pair:
                break
            j, sj = pair[out]
            if j in done:
                closed = j == start[0]
                break
            cl = edges[cur]['b'] if entry == 0 else edges[cur]['a']
            if cl in tail_at:            # the overshoot at the corner: out to its tip and back
                tp = tail_at[cl]
                chain += tp[1:] + tp[::-1][1:]
            cur, entry = j, sj
        closed = closed or (cyc and math.dist(chain[0], chain[-1]) < 3)
        if k in tail_edges and len(seen) == 1:
            continue                    # the overshoot tail itself: the pen at the corner covers it
        strokes.append((chain, closed))
    return strokes


def trace_component(mask, dt, pen_half):
    """One connected ink component -> list of (pts, closed) in crop pixel coords (unordered)."""
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    sub = mask[max(0, y0 - 2):y1 + 2, max(0, x0 - 2):x1 + 2]
    oy, ox = max(0, y0 - 2), max(0, x0 - 2)
    sdt = ndi.distance_transform_edt(sub)
    rm = float(sdt.max())
    h, w = y1 - y0, x1 - x0
    # a dot: compact and not much bigger than its own inscribed circle
    if max(h, w) <= 2.9 * rm:
        cy, cx = ndi.center_of_mass(sub)
        d = max(2.0, 0.3 * rm)
        return [([(cx + ox - d, cy + oy + 0.3 * d), (cx + ox + d, cy + oy - 0.3 * d)], False)], True
    centers, edges, loops = skeleton_graph(sub)
    edges = simplify_graph(centers, edges, sdt, pen_half)
    strokes = join_edges(centers, edges, sdt)
    strokes += [(lp + [lp[0]], True) for lp in loops]
    out = []
    for pts, closed in strokes:
        if closed and math.dist(pts[0], pts[-1]) > 3:
            closed = False
        out.append(([(x + ox, y + oy) for x, y in pts], closed))
    # drop crumbs (junction leftovers) when something bigger exists
    if len(out) > 1:
        big = max(plen(p) for p, _ in out)
        out = [(p, c) for p, c in out if plen(p) >= min(0.5 * rm, 0.2 * big)]
    return out, False


# ---------------------------------------------------------------- writing order

def bbox(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def orient_open(pts, mode='auto'):
    """Pick the end a writer starts from."""
    a, b = pts[0], pts[-1]
    x0, y0, x1, y1 = bbox(pts)
    size = max(x1 - x0, y1 - y0, 1.0)
    if mode == 'left':
        first = a if a[0] <= b[0] else b
    elif mode == 'top':
        first = a if a[1] <= b[1] else b
    elif mode in ('bl', 'tl', 'tr', 'br'):
        # the end furthest toward the named corner
        sx = -1 if mode[1] == 'l' else 1
        sy = -1 if mode[0] == 't' else 1
        first = a if sx * a[0] + sy * a[1] >= sx * b[0] + sy * b[1] else b
    else:
        if abs(a[1] - b[1]) > 0.3 * size:
            first = a if a[1] < b[1] else b
        else:
            first = a if a[0] <= b[0] else b
    return pts if first is a else pts[::-1]


def orient_closed(pts):
    """A closed stroke starts at its top and runs counter-clockwise on screen."""
    pts = pts[:-1] if math.dist(pts[0], pts[-1]) < 3 else pts[:]
    if signed_area(pts) > 0:          # y down: positive = clockwise on screen
        pts = pts[::-1]
    k = min(range(len(pts)), key=lambda i: pts[i][1] - 0.15 * pts[i][0])
    pts = pts[k:] + pts[:k]
    return pts + [pts[0]]


def is_bar(pts):
    x0, y0, x1, y1 = bbox(pts)
    L = plen(pts)
    chord = math.dist(pts[0], pts[-1])
    ang = abs(math.degrees(math.atan2(pts[-1][1] - pts[0][1], pts[-1][0] - pts[0][0])))
    ang = min(ang, 180 - ang)
    return L > 0 and chord / L > 0.9 and ang < 22


def order_component(strokes):
    """Order the strokes of one connected part: body strokes left to right (top first when they share a column),
    crossbars (straight horizontal strokes below the part's top) after them, top to bottom."""
    if not strokes:
        return []
    allp = [p for s, _ in strokes for p in s]
    X0, Y0, X1, Y1 = bbox(allp)
    W, H = max(1.0, X1 - X0), max(1.0, Y1 - Y0)
    items = []
    for pts, closed in strokes:
        pts = orient_closed(pts) if closed else orient_open(pts)
        bx0, by0, bx1, by1 = bbox(pts)
        cx = float(np.mean([p[0] for p in pts]))
        my = float(np.mean([p[1] for p in pts]))
        late_bar = (not closed) and len(strokes) > 1 and is_bar(pts) and my > Y0 + 0.12 * H
        items.append({'pts': pts, 'closed': closed, 'cx': cx, 'top': by0, 'my': my, 'bar': late_bar, 'sx': pts[0][0]})
    body = [i for i in items if not i['bar']]
    bars = sorted([i for i in items if i['bar']], key=lambda i: i['my'])

    def before(a, b):
        if abs(a['cx'] - b['cx']) > 0.15 * W:
            return a['cx'] < b['cx']
        if abs(a['top'] - b['top']) > 0.08 * H:
            return a['top'] < b['top']
        return a['sx'] < b['sx']

    out = []
    for it in body:
        k = len(out)
        while k > 0 and before(it, out[k - 1]):
            k -= 1
        out.insert(k, it)
    return out + bars


def merge_touching(items):
    """Consecutive strokes where one ends exactly where the next starts and the line runs on: one stroke."""
    out = []
    for it in items:
        if out and not out[-1]['closed'] and not it['closed']:
            a, b = out[-1]['pts'], it['pts']
            if math.dist(a[-1], b[0]) < 3 and len(a) > 2 and len(b) > 2:
                da = away_dir(a, False, 2, 25)
                db = away_dir(b, True, 2, 25)
                if turn(da, db) < 60:
                    out[-1] = dict(out[-1], pts=a + b[1:])
                    continue
        out.append(it)
    return out


def comp_before(a, b):
    """Order of separate parts of a base character: x first, top first when they share a column."""
    ax0, ay0, ax1, ay1 = a['box']
    bx0, by0, bx1, by1 = b['box']
    ov = min(ax1, bx1) - max(ax0, bx0)
    if ov > 0.5 * min(ax1 - ax0, bx1 - bx0):
        return (ay0 + ay1) < (by0 + by1)
    return (ax0 + ax1) < (bx0 + bx1)


# ---------------------------------------------------------------- per glyph

class Glyphs:
    def __init__(self, src):
        self.src = src
        self.m = json.load(open(os.path.join(src, 'metrics.json')))
        self.cache = {}
        self.strokes = {}

    def ink(self, ch):
        """(alpha array, x0, y0) — crop of the glyph and its top-left relative to the pen position."""
        if ch not in self.cache:
            g = self.m['glyphs'][ch]
            if 'png' not in g:
                self.cache[ch] = None
            else:
                a = np.asarray(Image.open(os.path.join(self.src, g['png'])).split()[-1], dtype=np.float32) / 255.0
                self.cache[ch] = (a, g['x0'], g['y0'])
        return self.cache[ch]

    def components(self, mask):
        lab, n = ndi.label(mask, structure=np.ones((3, 3)))
        comps = []
        for i, sl in enumerate(ndi.find_objects(lab), 1):
            cm = lab == i
            if cm.sum() < 40:
                continue
            ys, xs = np.nonzero(cm)
            comps.append({'mask': cm, 'box': (xs.min(), ys.min(), xs.max(), ys.max()), 'area': int(cm.sum()),
                          'cy': float(ys.mean()), 'cx': float(xs.mean())})
        return comps

    def trace_parts(self, comps, dt, pen_half, ch):
        """Trace each part, order the strokes inside it; return parts with their ordered items."""
        hint = HINTS.get(ch, {})
        for c in comps:
            strokes, dot = trace_component(c['mask'], dt, pen_half)
            c['dot'] = dot
            if hint.get('split') and not dot:
                ys, xs = np.nonzero(c['mask'])
                strokes = split_corners(strokes, hint['split'], (xs.min(), ys.min(), xs.max(), ys.max()),
                                        1.3 * float(dt[c['mask']].max()))
            items = order_component(strokes)
            if hint.get('loop'):
                items = split_loop(items)
            items = merge_touching(items)
            c['items'] = items
        return comps

    def base_strokes(self, ch):
        """Ordered strokes (glyph coords: pen origin, y down) of a character traced on its own."""
        if ch in self.strokes:
            return self.strokes[ch]
        r = self.ink(ch)
        if r is None:
            self.strokes[ch] = []
            return []
        A, X0, Y0 = r
        mask = A >= 0.5
        dt = ndi.distance_transform_edt(mask)
        pen_half = PEN_K * float(dt.max()) / 2
        comps = self.trace_parts(self.components(mask), dt, pen_half, ch)
        if comps:
            amax = max(c['area'] for c in comps)
            major = [c for c in comps if c['area'] >= 0.25 * amax and not (c['dot'] and len(comps) > 1 and c['area'] < 0.6 * amax)]
            minor = [c for c in comps if not any(c is mj for mj in major)]
            ordered = []
            for c in major:
                k = len(ordered)
                while k > 0 and comp_before(c, ordered[k - 1]):
                    k -= 1
                ordered.insert(k, c)
            minor.sort(key=lambda c: (round(c['cy'] / 120), c['cx']))
            comps = ordered + minor
        items = [it for c in comps for it in c['items']]
        hint = HINTS.get(ch, {})
        if hint.get('start') and len(items) == 1 and not items[0]['closed']:
            items[0]['pts'] = orient_open(items[0]['pts'], hint['start'])
        if hint.get('order') == 'longest-first':
            k = max(range(len(items)), key=lambda i: plen(items[i]['pts']))
            items = [items[k]] + items[:k] + items[k + 1:]
        for i, mode in hint.get('ends', {}).items():
            if i < len(items) and not items[i]['closed']:
                items[i]['pts'] = orient_open(items[i]['pts'], mode)
        res = [[(x + X0, y + Y0) for x, y in it['pts']] for it in items]
        self.strokes[ch] = res
        return res

    def composed_strokes(self, ch):
        """Vietnamese letter = base letter's strokes + the marks traced from this glyph, in writing order."""
        nfd = unicodedata.normalize('NFD', ch)
        base, marks = nfd[0], nfd[1:]
        A, X0, Y0 = self.ink(ch)
        mask = A >= 0.5
        dt = ndi.distance_transform_edt(mask)
        pen_half = PEN_K * float(dt.max()) / 2
        H, W = mask.shape
        # the base glyph in this glyph's frame
        cands = [base] + (['ı'] if base == 'i' else [])
        best = None
        for b in cands:
            rb = self.ink(b)
            Ab, bx0, by0 = rb
            mb = np.zeros_like(mask)
            dx, dy = bx0 - X0, by0 - Y0
            hb, wb = Ab.shape
            ys0, xs0 = max(0, dy), max(0, dx)
            ys1, xs1 = min(H, dy + hb), min(W, dx + wb)
            mb[ys0:ys1, xs0:xs1] = (Ab >= 0.5)[ys0 - dy:ys1 - dy, xs0 - dx:xs1 - dx]
            inside = (mb & ndi.binary_dilation(mask, iterations=2)).sum() / max(1, (Ab >= 0.5).sum())
            if inside > 0.985:
                best = (b, mb)
                break
        if best is None:
            return None, 'base not found'
        bch, mb = best
        rest = mask & ~ndi.binary_dilation(mb, iterations=3)
        rest = ndi.binary_opening(rest, iterations=2)
        comps = [c for c in self.components(rest) if c['area'] >= 300]
        vowel = [VOWEL_MARKS[m] for m in marks if m in VOWEL_MARKS]
        tone = [TONE_MARKS[m] for m in marks if m in TONE_MARKS]
        dot = DOT_BELOW in marks
        base_y = -Y0                     # baseline row in crop coords
        from_base = ndi.distance_transform_edt(~mb)
        above = []
        for c in comps:
            if c['cy'] > base_y - 20 and dot:
                c['role'] = 'dot'
            elif 'horn' in vowel and float(from_base[c['mask']].min()) <= 8 and \
                    not any(r.get('role') == 'horn' for r in comps if r is not c):
                c['role'] = 'horn'       # the horn is cut off the base letter, so it touches it
            else:
                above.append(c)
        # among the marks above: with a circumflex/breve and a tone mark, the lower one is the vowel mark
        vm = [v for v in vowel if v != 'horn']
        if vm and tone and len(above) >= 2:
            above.sort(key=lambda c: -c['cy'])
            above[0]['role'] = vm[0]
            for c in above[1:]:
                c['role'] = tone[0]
        else:
            for c in above:
                c['role'] = vm[0] if vm else (tone[0] if tone else 'mark')
        rank = {'circumflex': 1, 'breve': 1, 'horn': 1, 'acute': 2, 'grave': 2, 'hook': 2, 'tilde': 2, 'mark': 2, 'dot': 3}
        comps.sort(key=lambda c: (rank.get(c['role'], 2), -c['cy']))
        out = [list(s) for s in self.base_strokes(bch)]
        notes = []
        for c in comps:
            strokes, isdot = trace_component(c['mask'], dt, pen_half)
            items = order_component(strokes)
            role = c['role']
            for it in items:
                pts = it['pts']
                if not it['closed'] and not isdot:
                    if role in ('circumflex', 'breve', 'tilde'):
                        pts = orient_open(pts, 'left')
                    elif role in ('acute', 'grave', 'hook'):
                        pts = orient_open(pts, 'top')
                    elif role == 'horn':
                        # start at the end that touches the base letter
                        ea = from_base[min(H - 1, int(pts[0][1])), min(W - 1, int(pts[0][0]))]
                        eb = from_base[min(H - 1, int(pts[-1][1])), min(W - 1, int(pts[-1][0]))]
                        if eb < ea:
                            pts = pts[::-1]
                out.append([(x + X0, y + Y0) for x, y in pts])
            notes.append(role)
        return out, notes


def pen_cover(A, X0, Y0, strokes, w):
    """Share of ink pixels covered by the strokes drawn with width w, round caps and joins."""
    H, W = A.shape
    ink = A >= 0.5
    if not ink.any():
        return 1.0
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    r = w / 2
    for s in strokes:
        pts = [(x - X0, y - Y0) for x, y in s]
        if len(pts) >= 2:
            d.line(pts, fill=255, width=max(1, int(round(w))))
        for x, y in pts:
            d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    cov = np.asarray(im) > 127
    return float((cov & ink).sum()) / float(ink.sum())


def finish(strokes):
    """Smooth the pixel paths and simplify them (Douglas-Peucker)."""
    out = []
    for s in strokes:
        closed = len(s) > 4 and math.dist(s[0], s[-1]) < 3
        p = smooth(s, 7, closed=closed) if len(s) > 16 else s
        if closed:
            p = list(p[:-1]) + [p[0]]
        q = rdp(list(p), RDP_EPS)
        if len(q) < 2:
            q = [s[0], s[-1]]
        out.append([[round(x, 1), round(y, 1)] for x, y in q])
    return out


def main():
    G = Glyphs(SRC)
    m = G.m
    chars = []
    for c in m['set']:
        if c not in chars:
            chars.append(c)
    doc = {'font': m['font'], 'size': m['size'], 'ascent': m['ascent'], 'descent': m['descent'], 'glyphs': {}}
    report = []
    for ch in chars:
        g = m['glyphs'][ch]
        r = G.ink(ch)
        if r is None:
            doc['glyphs'][ch] = {'adv': round(g['adv'], 1), 'w': 0, 'strokes': []}
            continue
        A, X0, Y0 = r
        nfd = unicodedata.normalize('NFD', ch)
        note = ''
        if len(nfd) > 1 and ch not in ('đ', 'Đ'):
            strokes, note = G.composed_strokes(ch)
            if strokes is None:
                strokes = G.base_strokes(ch)
                note = 'traced whole (' + note + ')'
        else:
            strokes = G.base_strokes(ch)
        strokes = finish(strokes)
        dt = ndi.distance_transform_edt(A >= 0.5)
        w = PEN_K * float(dt.max())
        cov = pen_cover(A, X0, Y0, strokes, w)
        grown = 0
        while cov < COVER and grown < 40:
            w *= 1.04
            grown += 1
            cov = pen_cover(A, X0, Y0, strokes, w)
        doc['glyphs'][ch] = {'adv': round(g['adv'], 1), 'w': round(w, 1), 'strokes': [{'pts': s} for s in strokes]}
        report.append((ch, len(strokes), cov, w, grown, note))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as f:
        json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
    n = [r[1] for r in report]
    low = [r for r in report if r[2] < COVER]
    print(f'{len(doc["glyphs"])} glyphs -> {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) // 1024} KB); '
          f'strokes per glyph {min(n)}..{max(n)}; coverage min {min(r[2] for r in report):.4f}; below {COVER}: '
          f'{"".join(r[0] for r in low) or "none"}; grown: {"".join(r[0] for r in report if r[4]) or "none"}')
    if DEBUG:
        os.makedirs(DEBUG, exist_ok=True)
        with open(os.path.join(DEBUG, 'coverage.txt'), 'w') as f:
            for ch, k, cov, w, grown, note in report:
                f.write(f'{ch}\tU+{ord(ch):04X}\tstrokes={k}\tcover={cov:.4f}\tw={w:.1f}\tgrown={grown}\t{note}\n')
        import debug_views
        debug_views.sheet(G, doc, chars, os.path.join(DEBUG, 'sheet.png'))
        debug_views.strip(G, doc, os.path.join(DEBUG, 'strip.png'))


if __name__ == '__main__':
    main()
