#!/usr/bin/env python3
"""Line-art character (black ink on white) -> pen strokes a hand can draw, in a natural order.

    python vectorize.py in.png out_name [--height 900] [--preview]
Writes chars/<out_name>.json: {w, h, pen, strokes: [{pts, w}], fills: [{pts, holes, color}]} and, with --preview,
chars/<out_name>_preview.png (the strokes re-drawn, for comparison with the source).

1. threshold + crop; solid black areas (hair, beards, shoes) are found as what survives an opening wider than a
   pen line and kept as fills (coloured in afterwards with a scribble);
2. the remaining lines are thinned to a 1-px skeleton and traced between endpoints and junctions;
3. pieces meeting at a junction are joined where the line runs on smoothly, so the pen draws long strokes;
4. strokes are ordered top to bottom in bands, nearest first, each started from its nearer end.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from skimage.morphology import skeletonize, disk, opening, dilation, remove_small_objects
from skimage.measure import find_contours
from skimage.filters import threshold_otsu

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)            # scripts/vox/natural: the CLI's default output goes to its chars/ folder
NB = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    if math.dist(pts[0], pts[-1]) < 1e-6:
        k = max(range(len(pts)), key=lambda i: math.dist(pts[0], pts[i]))
        if k == 0:
            return pts[:1]
        return rdp(pts[:k + 1], eps)[:-1] + rdp(pts[k:], eps)
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    ab = b - a
    n = np.hypot(*ab) or 1.0
    P = np.array(pts, float)
    d = np.abs(ab[0] * (P[:, 1] - a[1]) - ab[1] * (P[:, 0] - a[0])) / n
    i = int(np.argmax(d))
    if d[i] > eps:
        return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]


def chaikin(pts, it=1):
    for _ in range(it):
        if len(pts) < 3:
            return pts
        closed = math.dist(pts[0], pts[-1]) < 1e-6
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            out.append((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]))
            out.append((0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))
        out.append(pts[-1])
        if closed:
            out[-1] = out[0]
        pts = out
    return pts


def trace(skel):
    """1-px skeleton -> pixel paths between nodes (endpoints / junction pixels) and closed loops."""
    ys, xs = np.nonzero(skel)
    on = set(zip(ys.tolist(), xs.tolist()))
    deg = {p: sum((p[0] + dy, p[1] + dx) in on for dy, dx in NB) for p in on}
    nodes = {p for p, k in deg.items() if k != 2}
    seen = set()
    polys = []

    def walk(start, nxt):
        path = [start, nxt]
        prev, cur = start, nxt
        while cur not in nodes:
            cand = [(cur[0] + dy, cur[1] + dx) for dy, dx in NB if (cur[0] + dy, cur[1] + dx) in on]
            cand = [c for c in cand if c != prev and (min(cur, c), max(cur, c)) not in seen]
            if not cand:
                break
            # prefer 4-neighbours (avoid cutting corners twice)
            cand.sort(key=lambda c: abs(c[0] - cur[0]) + abs(c[1] - cur[1]))
            seen.add((min(cur, cand[0]), max(cur, cand[0])))
            prev, cur = cur, cand[0]
            path.append(cur)
            if cur == start:
                break
        return path

    for n in sorted(nodes):
        for dy, dx in NB:
            m = (n[0] + dy, n[1] + dx)
            if m in on and (min(n, m), max(n, m)) not in seen:
                seen.add((min(n, m), max(n, m)))
                polys.append(walk(n, m))
    rest = on - {p for poly in polys for p in poly}
    while rest:
        s = rest.pop()
        nb = [(s[0] + dy, s[1] + dx) for dy, dx in NB if (s[0] + dy, s[1] + dx) in on]
        if not nb:
            continue
        loop = walk(s, nb[0])
        polys.append(loop)
        rest -= set(loop)
    return [[(x, y) for y, x in p] for p in polys], nodes


def direction(poly, at_start, reach=7.0):
    """Unit vector pointing away from the polyline's start (or end) node, measured `reach` px along it."""
    pts = poly if at_start else poly[::-1]
    p0 = pts[0]
    acc = 0.0
    q = pts[-1]
    for a, b in zip(pts, pts[1:]):
        acc += math.dist(a, b)
        if acc >= reach:
            q = b
            break
    dx, dy = q[0] - p0[0], q[1] - p0[1]
    n = math.hypot(dx, dy) or 1.0
    return dx / n, dy / n


def join_strokes(polys, max_turn=55.0, cluster=3.5):
    """Join pieces that meet at the same junction and continue smoothly (turn < max_turn degrees)."""
    # cluster nearby end points into junction nodes
    ends = []
    for i, p in enumerate(polys):
        if math.dist(p[0], p[-1]) < 1e-6 and len(p) > 3:
            continue                                   # closed loop: leave alone
        ends.append((i, 0, p[0]))
        ends.append((i, 1, p[-1]))
    parent = list(range(len(ends)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for a in range(len(ends)):
        for b in range(a + 1, len(ends)):
            if math.dist(ends[a][2], ends[b][2]) <= cluster:
                parent[find(a)] = find(b)
    groups = {}
    for k, e in enumerate(ends):
        groups.setdefault(find(k), []).append(e)
    # drop tiny pieces that live inside one junction cluster
    tiny = set()
    for g in groups.values():
        ids = [e[0] for e in g]
        for i in set(ids):
            if ids.count(i) == 2 and sum(math.dist(a, b) for a, b in zip(polys[i], polys[i][1:])) <= cluster * 2:
                tiny.add(i)
    # pair ends at each junction by smallest turn
    pair = {}
    for g in groups.values():
        g = [e for e in g if e[0] not in tiny]
        cand = []
        for a in range(len(g)):
            for b in range(a + 1, len(g)):
                (i, si, _), (j, sj, _) = g[a], g[b]
                if i == j:
                    continue
                da, db = direction(polys[i], si == 0), direction(polys[j], sj == 0)
                # the line runs on smoothly when the two away-directions are opposite
                ang = math.degrees(math.acos(max(-1.0, min(1.0, -(da[0] * db[0] + da[1] * db[1])))))
                cand.append((ang, (i, si), (j, sj)))
        cand.sort()
        used = set()
        for ang, ea, eb in cand:
            if ang > max_turn:
                break
            if ea in used or eb in used:
                continue
            used.add(ea)
            used.add(eb)
            pair[ea] = eb
            pair[eb] = ea
    # chain pieces into strokes
    done = set()
    strokes = []
    for i in range(len(polys)):
        if i in done or i in tiny:
            continue
        # walk back to a free end first
        cur, side = i, 0
        seen = {i}
        while (cur, side) in pair:
            j, sj = pair[(cur, side)]
            if j in seen:
                break
            seen.add(j)
            cur, side = j, 1 - sj
        # now walk forward from (cur, side)
        chain = []
        start, sside = cur, side
        cur, entry = start, sside
        while True:
            if cur in done:
                break
            done.add(cur)
            p = polys[cur] if entry == 0 else polys[cur][::-1]
            chain += p if not chain else p[1:]
            out_end = (cur, 1 - entry)
            if out_end not in pair:
                break
            j, sj = pair[out_end]
            if j in done:
                break
            cur, entry = j, sj
        strokes.append(chain)
    return strokes


def order(strokes, H, band_frac=0.16):
    """Top to bottom in bands; inside a band, nearest end first (reversing a stroke when its end is nearer)."""
    rem = [s for s in strokes]
    out = []
    if not rem:
        return out
    pos = (min(p[0] for s in rem for p in s), min(p[1] for s in rem for p in s))
    band = band_frac * H
    while rem:
        front = min(min(p[1] for p in s) for s in rem)
        cand = [k for k, s in enumerate(rem) if min(p[1] for p in s) <= front + band]
        best, bk, rev = None, None, False
        for k in cand:
            s = rem[k]
            d0, d1 = math.dist(pos, s[0]), math.dist(pos, s[-1])
            # prefer starting at the upper / left end when distances are similar (how people draw)
            if d1 + 4 < d0:
                d, r = d1, True
            else:
                d, r = d0, False
            if best is None or d < best:
                best, bk, rev = d, k, r
        s = rem.pop(bk)
        if rev:
            s = s[::-1]
        out.append(s)
        pos = s[-1]
    return out


def vectorize(path, name, height=900, preview=False, dark=100, solid_k=2.3, min_len=2.5, grey_hi=208, grey_color="#A3A5AA",
              crop=None, outdir=None, thr=None, halfw=None):
    """crop = (x0, y0, x1, y1) in source pixels to use instead of the ink's own box (so several images of one
    character share one coordinate frame); outdir = where to write <name>.json (default chars/). thr / halfw force the
    ink threshold and line half-width (a layer cut out of a drawing is traced with the whole drawing's values)."""
    img = Image.open(path).convert("L")
    a = np.asarray(img, dtype=np.uint8)
    if thr is None:
        try:
            thr = min(dark, threshold_otsu(a))
        except ValueError:
            thr = dark
    ink = a < thr
    ink = remove_small_objects(ink, max_size=24)
    ys, xs = np.nonzero(ink)
    pad = 12
    y0, y1, x0, x1 = max(0, ys.min() - pad), min(a.shape[0], ys.max() + pad), max(0, xs.min() - pad), min(a.shape[1], xs.max() + pad)
    if crop is not None:
        x0, y0, x1, y1 = [int(round(v)) for v in crop]
    crop = Image.fromarray(a[y0:y1, x0:x1])
    k = height / crop.size[1]
    crop = crop.resize((max(1, round(crop.size[0] * k)), height), Image.LANCZOS)
    a = np.asarray(crop, dtype=np.uint8)
    ink = remove_small_objects(a < thr, max_size=24)
    H, W = ink.shape
    dist = ndi.distance_transform_edt(ink)
    sk0 = skeletonize(ink)
    dv = dist[sk0] if sk0.any() else np.array([2.0])
    if halfw is None:
        halfw = float(np.percentile(dv, 30))            # line half-width: solid areas would skew a median
    # small compact dark blobs (eyes, pupils, nostrils, buttons) keep their exact shape as tiny fills: they are too
    # small to survive as solid areas and too thick to trace as lines, so they used to vanish
    spots = []
    slab, sn = ndi.label(ink)
    small_area = max(60, int(0.0009 * H * W))
    for li, sl in enumerate(ndi.find_objects(slab), 1):
        m = slab[sl] == li
        area = int(m.sum())
        hh, ww = m.shape
        if area > small_area or area < 6:
            continue
        thick = float(dist[sl][m].max())
        if True:                     # any small isolated mark: keep its exact shape
            cs = sorted(find_contours(np.pad(m, 1).astype(float), 0.5), key=len, reverse=True)
            if cs:
                pts = [(x - 1 + sl[1].start, y - 1 + sl[0].start) for y, x in cs[0]]
                # a connected mark's other contours are its holes (an eye ring around its pupil): keep them, or the
                # eye is filled in as a solid disc (vox copy, 2026-10-22)
                holes = [rdp([(x - 1 + sl[1].start, y - 1 + sl[0].start) for y, x in c], 0.4) for c in cs[1:] if len(c) > 6]
                spots.append((rdp(pts, 0.4) if len(pts) > 8 else pts, holes))
            ink[sl][m] = False
    r = max(3, round(solid_k * halfw))
    solid = opening(ink, disk(r)).astype(bool)
    solid = remove_small_objects(solid, max_size=int(math.pi * r * r * 2.5))
    line = ink & ~dilation(solid, disk(1)).astype(bool)
    # small round blobs (eyes, buttons) are dots, not lines: a skeleton would shrink them to nothing
    dots = []
    clab, cn = ndi.label(line)
    for li, sl in enumerate(ndi.find_objects(clab), 1):
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if max(hh, ww) <= max(6, 5.5 * halfw) and min(hh, ww) >= 0.45 * max(hh, ww):
            m = clab[sl] == li
            area = int(m.sum())
            cy, cx = ndi.center_of_mass(m)
            dots.append(((sl[1].start + cx, sl[0].start + cy), 2 * math.sqrt(area / math.pi)))
            line[sl][m] = False
    skel = skeletonize(line)
    polys, _ = trace(skel)
    strokes = join_strokes(polys)
    out = []
    for s in strokes:
        L = sum(math.dist(p, q) for p, q in zip(s, s[1:]))
        if L < min_len:
            continue
        q = chaikin(rdp(s, 0.9), 1)
        q = rdp(q, 0.5)
        ws = [dist[min(H - 1, int(round(y))), min(W - 1, int(round(x)))] for x, y in s]
        w = 2 * float(np.median(ws)) + 0.6
        out.append((q, round(w, 2)))
    for (cx, cy), dw in dots:
        out.append(([(cx - 0.6, cy), (cx + 0.6, cy)], round(max(dw, 2 * halfw), 2)))
    ordered = order([q for q, _ in out], H)
    # recover widths after ordering (reversal makes new lists): match by endpoints
    lookup = {(round(q[0][0], 1), round(q[0][1], 1), round(q[-1][0], 1), round(q[-1][1], 1)): w for q, w in out}
    res = []
    for q in ordered:
        key = (round(q[0][0], 1), round(q[0][1], 1), round(q[-1][0], 1), round(q[-1][1], 1))
        rkey = (key[2], key[3], key[0], key[1])
        w = lookup.get(key) or lookup.get(rkey) or (2 * halfw + 0.6)
        res.append({"pts": [[round(x, 1), round(y, 1)] for x, y in q], "w": w})
    fills = []
    for pts, holes in spots:
        fills.append({"pts": [[round(x, 1), round(y, 1)] for x, y in pts],
                      "holes": [[[round(x, 1), round(y, 1)] for x, y in h] for h in holes], "color": "#1C1C1E", "spot": True})
    # mid-grey areas (shaded shoes, hair, a tie) -> light grey fills, coloured in after the outlines
    grey = (a >= thr) & (a < grey_hi)
    grey = opening(grey, disk(3)).astype(bool)
    grey = remove_small_objects(grey, max_size=int(0.0012 * H * W))
    glab, gn = ndi.label(grey)
    for li in range(1, gn + 1):
        m = glab == li
        cs = sorted(find_contours(np.pad(m, 1).astype(float), 0.5), key=len, reverse=True)
        if not cs:
            continue
        outer = rdp([(x - 1, y - 1) for y, x in cs[0]], 0.8)
        holes = [rdp([(x - 1, y - 1) for y, x in c], 0.8) for c in cs[1:] if len(c) > 10]
        fills.append({"pts": [[round(x, 1), round(y, 1)] for x, y in outer],
                      "holes": [[[round(x, 1), round(y, 1)] for x, y in h] for h in holes], "color": grey_color})
    lab, nlab = ndi.label(solid)
    for li in range(1, nlab + 1):
        m = lab == li
        cs = find_contours(np.pad(m, 1).astype(float), 0.5)
        if not cs:
            continue
        cs = sorted(cs, key=len, reverse=True)
        outer = rdp([(x - 1, y - 1) for y, x in cs[0]], 0.8)
        holes = [rdp([(x - 1, y - 1) for y, x in c], 0.8) for c in cs[1:] if len(c) > 10]
        fills.append({"pts": [[round(x, 1), round(y, 1)] for x, y in outer],
                      "holes": [[[round(x, 1), round(y, 1)] for x, y in h] for h in holes], "color": "#1C1C1E"})
    doc = {"w": W, "h": H, "pen": round(2 * halfw + 0.6, 2), "strokes": res, "fills": fills,
           "source": os.path.basename(path), "crop": [int(x0), int(y0), int(x1), int(y1)], "k": k,
           "thr": float(thr), "halfw": round(halfw, 3)}
    od = outdir or os.path.join(ROOT, "chars")
    os.makedirs(od, exist_ok=True)
    json.dump(doc, open(os.path.join(od, f"{name}.json"), "w"), separators=(",", ":"))
    tot = sum(sum(math.dist(p, q) for p, q in zip(s["pts"], s["pts"][1:])) for s in res)
    msg = (f"{name}: {W}x{H}, pen ~{doc['pen']}px, {len(polys)} pieces -> {len(res)} strokes "
           f"({tot:.0f}px of line), {len(fills) - len(spots)} solid areas, {len(spots)} spots (eyes, dots)")
    if preview:
        cv = Image.new("RGB", (W * 2 + 20, H), "white")
        cv.paste(crop.convert("RGB"), (0, 0))
        dr = ImageDraw.Draw(cv)
        for f in fills:
            c = tuple(int(f["color"][i:i + 2], 16) for i in (1, 3, 5))
            dr.polygon([(x + W + 20, y) for x, y in f["pts"]], fill=c)
            for h in f["holes"]:
                dr.polygon([(x + W + 20, y) for x, y in h], fill="white")
        for i, s in enumerate(res):
            pts = [(x + W + 20, y) for x, y in s["pts"]]
            dr.line(pts, fill=(28, 28, 30), width=max(1, round(s["w"])), joint="curve")
        cv.save(os.path.join(od, f"{name}_preview.png"))
        # ink agreement: how much of the source ink the strokes cover
        msg += f"  preview -> chars/{name}_preview.png"
    print(msg)
    return doc


if __name__ == "__main__":
    args = sys.argv[1:]
    h, prev = 900, False
    if "--height" in args:
        i = args.index("--height")
        h = int(args[i + 1])
        del args[i:i + 2]
    if "--preview" in args:
        args.remove("--preview")
        prev = True
    vectorize(args[0], args[1], h, prev)
