#!/usr/bin/env python3
"""Colour layers for the cast (run with the ML venv: numpy, scipy, scikit-image, PIL), after cast_build.py build.

    python cast_color.py [ids...]          -> assets/vox/cast/<id>/<name>.C.json for the base and every pose,
                                              "color" keys in lib.json, <name>.C_preview.png
    COLOR_SHEET=<dir> python cast_color.py  also writes <dir>/color_<id>.jpg (every drawing, colour under the lines)

Draw Things coloured each whole drawing as an edit of it (<name>__color.png, cast.py jobs). The colours are not used
as painted: every closed white region of the LINE ART (small gaps in the ink closed first; a region touching the image
border is background) takes the median colour of the edit inside it, which is snapped to the card's palette by CIELAB
distance to each entry's match colour, and is filled with that entry's colour. Near-white regions (paper, eye whites,
teeth) and near-black ones (hair) stay unfilled: the black fills of the trace already paint the hair.

The base is segmented on its STABLE lines (base.S.png), so the whole face is one skin region and every emotion's face
sits on the same colour. Fills are written in exactly the frame of the drawing's stroke files (crop + scale k), grown
under the lines a little so no paper shows between a fill and its outline.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage.color import rgb2lab
from skimage.measure import find_contours
from skimage.morphology import disk
from skimage.registration import phase_cross_correlation

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))
CAST = os.path.join(ROOT, "assets", "vox", "cast")
sys.path.insert(0, HERE)
import cast_build as cb  # noqa: E402
from vectorize import rdp  # noqa: E402

INK = 128          # line art threshold for the regions
CLOSE = 2          # px: ink grown by this before the white regions are labelled (closes small gaps in outlines)
GROW = 3           # px: each region grown back under the lines
MIN_AREA = 60      # source px: smaller regions are specks
WHITE_L, WHITE_C = 90.0, 9.0       # near white: L* above and chroma below
BLACK_L = 15.0                     # near black: L* below (dark brown coffee is ~20-35)
PAPER = (228, 227, 209)            # the reel's sketch paper, for previews


def hex_rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def lab_of(rgb):
    return rgb2lab(np.array([[rgb]], dtype=float) / 255.0)[0, 0]


def shift_of(ref_gray, var_rgb):
    """The translation that puts the colour edit's lines on the drawing's lines (phase correlation of the ink)."""
    v = np.asarray(Image.fromarray(var_rgb).convert("L"))
    b = ndi.gaussian_filter((ref_gray < 100).astype(float), 2)
    a = ndi.gaussian_filter((v < 100).astype(float), 2)
    s, _, _ = phase_cross_correlation(b, a, upsample_factor=2)
    return float(s[0]), float(s[1])


def regions(line_gray):
    ink = line_gray < INK
    closed = ndi.binary_dilation(ink, disk(CLOSE))
    lab, n = ndi.label(~closed)                     # 4-connected: no leaks through diagonal gaps
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist())
    return lab, n, border


def to_frame(pts, crop, k):
    x0, y0 = crop[0], crop[1]
    return [[round(float(x - x0) * k, 1), round(float(y - y0) * k, 1)] for x, y in pts]


def polygons(mask, crop, k):
    """Outer contour + holes of a region mask (source px) in the drawing's frame."""
    cs = find_contours(np.pad(mask, 1).astype(float), 0.5)
    if not cs:
        return None
    cs = sorted(cs, key=len, reverse=True)
    conv = lambda c: [(x - 1, y - 1) for y, x in c]                 # noqa: E731
    outer = rdp(conv(cs[0]), 0.7 / k)
    holes = [rdp(conv(c), 0.7 / k) for c in cs[1:] if len(c) > 10]
    return to_frame(outer, crop, k), [to_frame(h, crop, k) for h in holes]


def color_layer(d, name, line_png, doc, colors, log):
    """One drawing: its line art (source px) + its colour edit -> <name>.C.json in the frame of `doc`."""
    edit_p = os.path.join(d, f"{name}__color.png")
    if not os.path.exists(edit_p):
        log.append(f"{name}: no colour edit ({name}__color.png)")
        return None
    G = cb.gray(os.path.join(d, line_png))
    full = cb.gray(os.path.join(d, f"{name}.png"))
    E = np.asarray(Image.open(edit_p).convert("RGB"))
    if E.shape[:2] != G.shape:
        E = np.asarray(Image.fromarray(E).resize((G.shape[1], G.shape[0]), Image.LANCZOS))
    dy, dx = shift_of(full, E)
    if abs(dy) >= 0.5 or abs(dx) >= 0.5:
        E = np.stack([ndi.shift(E[..., i].astype(float), (dy, dx), order=1, cval=255.0) for i in range(3)], -1)
        E = np.clip(E, 0, 255).astype(np.uint8)
    pal = colors["palette"]
    only = colors.get("only", {})                   # entries that exist in some drawings only (the cup, the laptop)
    match = {n: lab_of(hex_rgb(colors.get("match", {}).get(n, h))) for n, h in pal.items() if n not in only or name in only[n]}
    lab, n, border = regions(G)
    crop, k = [int(v) for v in doc["crop"]], float(doc["k"])
    fills, rows = [], []
    sizes = np.bincount(lab.ravel(), minlength=n + 1)
    for i in range(1, n + 1):
        if i in border or sizes[i] < MIN_AREA:
            continue
        m = lab == i
        inner = ndi.binary_erosion(m, iterations=1)
        px = E[inner if inner.sum() >= 20 else m]
        med = tuple(int(v) for v in np.median(px, axis=0))
        L, a, b = lab_of(med)
        chroma = float(np.hypot(a, b))
        if L > WHITE_L and chroma < WHITE_C:
            rows.append((int(sizes[i]), med, "white -> unfilled"))
            continue
        if L < BLACK_L:
            rows.append((int(sizes[i]), med, "black -> unfilled"))
            continue
        dist = {nm: float(np.linalg.norm(np.array([L, a, b]) - v)) for nm, v in match.items()}
        part = min(dist, key=dist.get)
        grown = ndi.binary_dilation(m, disk(CLOSE + GROW)) & ((lab == i) | (lab == 0))   # under the lines, not past them
        poly = polygons(grown, crop, k)
        if not poly:
            continue
        outer, holes = poly
        fills.append({"pts": outer, "holes": holes, "color": pal[part], "part": part, "area": int(sizes[i])})
        rows.append((int(sizes[i]), med, f"{part} {pal[part]} (dE {dist[part]:.0f})"))
    fills.sort(key=lambda f: -f["area"])                # big regions first; small ones (cup, coffee) on top
    # "strokes": [] keeps the file readable by code that maps over a stroke file's strokes (bundle-cast's round())
    out = {"w": doc["w"], "h": doc["h"], "strokes": [], "fills": [{kk: v for kk, v in f.items() if kk != "area"} for f in fills],
           "crop": crop, "k": k, "source": f"{name}__color.png", "shift": [round(dy, 1), round(dx, 1)]}
    json.dump(out, open(os.path.join(d, f"{name}.C.json"), "w"), separators=(",", ":"))
    parts = {}
    for f in fills:
        parts[f"{f['part']} {f['color']}"] = parts.get(f"{f['part']} {f['color']}", 0) + 1
    log.append(f"{name}: {len(fills)} colour fills {parts}; edit shift ({dy:.1f}, {dx:.1f}) px; "
               f"{sum(1 for r in rows if 'unfilled' in r[2])} regions left unfilled")
    for area, med, what in sorted(rows, key=lambda r: -r[0])[:40]:
        log.append(f"     {area:7d} px  median #{med[0]:02X}{med[1]:02X}{med[2]:02X}  -> {what}")
    return out


def draw_fills(im, doc, scale=1.0):
    dr = ImageDraw.Draw(im)
    for f in doc["fills"]:
        dr.polygon([(x * scale, y * scale) for x, y in f["pts"]], fill=hex_rgb(f["color"]))
        for h in f.get("holes", []):
            dr.polygon([(x * scale, y * scale) for x, y in h], fill=PAPER)


def preview(d, name, C, layers):
    """The colour layer under the traced lines (on the sketch paper colour), as a film draws it."""
    W, H = C["w"], C["h"]
    im = Image.new("RGB", (W, H), PAPER)
    draw_fills(im, C)
    for L in layers:
        cb.render(L, cb.INK_RGB, im)
    im.save(os.path.join(d, f"{name}.C_preview.png"))
    return im


def run(cid, sheet_dir=None):
    d = os.path.join(CAST, cid)
    card = json.load(open(os.path.join(CAST, "cast.json")))
    ch = card["characters"][cid]
    colors = ch.get("colors")
    if not colors:
        print(f"{cid}: no colours in the card")
        return
    lib_p = os.path.join(d, "lib.json")
    lib = json.load(open(lib_p))
    log, ims = [], []
    # the trace keeps mid-grey areas (a shadow under the chin, a grey laptop lid) as light grey fills; with a colour
    # layer under the lines they would paint grey patches over it, so a coloured character keeps only its black fills
    files = set()
    for v in lib["poses"].values():
        files.update(x for x in (v.get("file"), v.get("stable")) if x)
        files.update(v.get("faces", {}).values())
    dropped = 0
    for f in sorted(files):
        p = os.path.join(d, f)
        doc = json.load(open(p))
        keep = [fl for fl in doc.get("fills", []) if fl.get("color", "#1C1C1E").upper() == "#1C1C1E"]
        if len(keep) != len(doc.get("fills", [])):
            dropped += len(doc["fills"]) - len(keep)
            doc["fills"] = keep
            json.dump(doc, open(p, "w"), separators=(",", ":"))
    log.append(f"grey fills dropped from the stroke files: {dropped}")
    P = lib["poses"]["base"]
    S = json.load(open(os.path.join(d, P["stable"])))
    C = color_layer(d, "base", "base.S.png", S, colors, log)
    if C:
        P["color"] = "base.C.json"
        F = json.load(open(os.path.join(d, P["faces"]["neutral"])))
        ims.append(("base", preview(d, "base", C, [S, F])))
    for pose, v in lib["poses"].items():
        if pose == "base":
            continue
        doc = json.load(open(os.path.join(d, v["file"])))
        C = color_layer(d, pose, f"{pose}.png", doc, colors, log)
        if C:
            v["color"] = f"{pose}.C.json"
            ims.append((pose, preview(d, pose, C, [doc])))
    json.dump(lib, open(lib_p, "w"), indent=1)
    print(f"{cid}:")
    print("\n".join("   " + line for line in log))
    if sheet_dir and ims:
        th = 640
        try:
            font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 24)
        except OSError:
            font = ImageFont.load_default()
        tiles = [(n, im.resize((round(im.size[0] * th / im.size[1]), th), Image.LANCZOS)) for n, im in ims]
        out = Image.new("RGB", (sum(t.size[0] + 16 for _, t in tiles) + 16, th + 56), "white")
        dr = ImageDraw.Draw(out)
        x = 16
        for n, t in tiles:
            out.paste(t, (x, 46))
            dr.text((x, 10), n, fill=(40, 40, 40), font=font)
            x += t.size[0] + 16
        p = os.path.join(sheet_dir, f"color_{cid}.jpg")
        out.save(p, quality=90)
        print(f"   sheet -> {p}")


if __name__ == "__main__":
    ids = sys.argv[1:] or sorted(x for x in os.listdir(CAST) if os.path.isdir(os.path.join(CAST, x)) and not x.startswith("_"))
    for cid in ids:
        run(cid, os.environ.get("COLOR_SHEET") or None)
