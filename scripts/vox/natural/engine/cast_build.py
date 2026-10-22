#!/usr/bin/env python3
"""Build the cast library from the generated images (run with the ML venv: numpy, scipy, scikit-image, PIL).

    python cast_build.py build [ids...]   -> assets/vox/cast/<id>/lib.json + traced layers + the fit checks of every emotion
    python cast_build.py sheet [ids...]   -> assets/vox/cast/<id>/sheet.jpg (each emotion: the edit over the fitted face)

For each character:
1. every emotion edit (base__<emotion>.png) and blank face (base__blank_<seed>.png) is aligned to the master by phase
   correlation of the ink, so the lines an edit kept sit exactly on the master's;
2. a blank face says which of the master's lines are the face (cast_face.split); each emotion's face is cut out to fit
   the master's stable lines, slid sideways onto the master's features and checked (cast_face.fit); of several blanks
   the one that fits most emotions is used;
3. the stable lines, the master's face and every fitted face are traced as separate layers in ONE frame (the master's
   crop, line threshold and line width), so a film draws stable + face and can swap the face alone;
4. every traced layer is drawn back and compared with the image it was traced from (the trace check).
Other poses are traced whole (no face layer yet).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage.registration import phase_cross_correlation

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))     # the repo root
CAST = os.path.join(ROOT, "assets", "vox", "cast")
sys.path.insert(0, HERE)
import cast_face as cf  # noqa: E402
import vectorize  # noqa: E402

HEIGHT = 900
DARK = 100
INK_RGB, FACE_RGB = (28, 28, 30), (196, 48, 40)


def gray(path):
    return np.asarray(Image.open(path).convert("L"), dtype=np.uint8)


def ink_of(a):
    return a < DARK


def ink_box(a, pad=12):
    ys, xs = np.nonzero(ink_of(a))
    return (max(0, xs.min() - pad), max(0, ys.min() - pad), min(a.shape[1], xs.max() + pad), min(a.shape[0], ys.max() + pad))


def align(base, var):
    """Shift `var` so its ink lies on `base`'s ink (translation only); returns the shifted image and the shift."""
    b = ndi.gaussian_filter(ink_of(base).astype(float), 2)
    v = ndi.gaussian_filter(ink_of(var).astype(float), 2)
    shift, _, _ = phase_cross_correlation(b, v, upsample_factor=4)
    out = ndi.shift(var.astype(float), shift, order=1, cval=255.0)
    return np.clip(out, 0, 255).astype(np.uint8), (float(shift[0]), float(shift[1]))


def render(doc, rgb=None, canvas=None):
    """Draw a traced doc back. Without `rgb`: an ink mask (grey fills left out); with it: onto an RGB canvas."""
    W, H = int(doc["w"]), int(doc["h"])
    im = canvas if canvas is not None else Image.new("L" if rgb is None else "RGB", (W, H), 0 if rgb is None else "white")
    dr = ImageDraw.Draw(im)
    on = 255 if rgb is None else rgb
    for f in doc.get("fills", []):
        grey = f.get("color", "#1C1C1E").upper() != "#1C1C1E"
        if grey and rgb is None:
            continue
        dr.polygon([tuple(p) for p in f["pts"]], fill=(163, 165, 170) if grey and rgb else on)
        for h in f.get("holes", []):
            dr.polygon([tuple(p) for p in h], fill=0 if rgb is None else "white")
    for s in doc["strokes"]:
        pts = [tuple(p) for p in s["pts"]]
        dr.line(pts, fill=on, width=max(1, round(s["w"])), joint="curve")
        r = s["w"] / 2
        for x, y in (pts[0], pts[-1]):
            dr.ellipse([x - r, y - r, x + r, y + r], fill=on)
    return im if rgb is not None else np.asarray(im) > 127


def frame_mask(g, box, thr):
    """A source-px gray image cut to the trace frame and scaled to HEIGHT, as an ink mask."""
    c = Image.fromarray(g[box[1]:box[3], box[0]:box[2]])
    k = HEIGHT / c.size[1]
    return np.asarray(c.resize((max(1, round(c.size[0] * k)), HEIGHT), Image.LANCZOS)) < thr


def trace_check(doc, target):
    """How well a traced layer, drawn back, matches what it was traced from: recall / precision within 2 px, and
    core = the inside of every shape (the target less its 1-px edge) drawn within 1 px - a pupil traced as a thin line
    loses its core."""
    r = render(doc)
    h, w = min(r.shape[0], target.shape[0]), min(r.shape[1], target.shape[1])
    r, t = r[:h, :w], target[:h, :w]
    dr = cf.EDT(~r)
    core = ndi.binary_erosion(t, cf.CONN)
    rec = float((dr[t] <= 2).mean()) if t.any() else 1.0
    pre = float((cf.EDT(~t)[r] <= 2).mean()) if r.any() else 1.0
    cor = float((dr[core] <= 1).mean()) if core.any() else 1.0
    return {"recall": round(rec, 3), "precision": round(pre, 3), "core": round(cor, 3)}


TRACE_MIN = {"recall": 0.9, "precision": 0.85, "core": 0.9}
FACE_SOLID_K = 1.5             # face layers: anything thicker than ~7 px (a pupil) stays a filled shape, not a line


def fit_faces(d, Mg, E, blanks, box, full):
    """Split the master with the best blank face, fit every emotion, trace the layers. Returns lib.json fields."""
    emos = list(E)
    Egs = [E[e] for e in emos]
    best = None
    for b in blanks:
        Bg, _ = align(Mg, gray(os.path.join(d, b)))
        try:
            F, S, Z, Ze = cf.split(Mg, Bg, Egs)
        except ValueError as ex:
            print(f"   {b}: {ex}")
            continue
        like = cf.drop_small(cf.ink(Mg) & ndi.binary_dilation(Z, cf.CONN, iterations=2) & (cf.changes(Mg, Egs) >= 3), 15)
        fits = {e: cf.fit(E[e], Bg, F, S, Z, Ze, like) for e in emos}
        bs = cf.blank_score(Mg, Bg, Egs, F, Z)
        score = (sum(not f[3] for f in fits.values()), bs["cover"], -bs["damage"])
        print(f"   {b}: {score[0]}/{len(emos)} emotions fit, the blank took {bs['cover']:.0%} of the changing face lines")
        if best is None or score > best[0]:
            best = (score, b, F, S, Z, fits, bs)
    if best is None:
        return {}
    _, b, F, S, Z, fits, bs = best
    thr, hw = full["thr"], full["halfw"]

    def trace(img, name, solid_k=2.3):
        p = os.path.join(d, f"{name}.png")
        Image.fromarray(img).save(p)
        doc = vectorize.vectorize(p, name, HEIGHT, True, crop=box, outdir=d, thr=thr, halfw=hw, solid_k=solid_k)
        return trace_check(doc, frame_mask(img, box, thr))

    t_stable = trace(cf.stable_gray(Mg, F, S), "base.S")
    faces = {"neutral": "base.F.json"}
    t = trace(cf.layer_gray(Mg, F, keep_out=S), "base.F", FACE_SOLID_K)
    ev = {"neutral": {"pass": not [k for k, lo in TRACE_MIN.items() if t[k] < lo], "trace": t,
                      "failed": [f"trace_{k}" for k, lo in TRACE_MIN.items() if t[k] < lo]}}
    masks = {"F": F, "S": S, "Z": Z}
    for e in emos:
        Fe, layer, m, bad = fits[e]
        layer = layer.copy()
        layer[S] = 255                                  # where the face meets a stable line, the stable layer has it
        t = trace(layer, f"base__{e}.F", FACE_SOLID_K)
        bad = bad + [f"trace_{k}" for k, lo in TRACE_MIN.items() if t[k] < lo]
        faces[e] = f"base__{e}.F.json"
        ev[e] = {"pass": not bad, "failed": bad, "metrics": m, "trace": t}
        masks[f"F_{e}"] = Fe
    np.savez_compressed(os.path.join(d, "fit.npz"), **masks)
    # the face zone in the traced frame (every face): where p.emote rubs
    ys, xs = np.nonzero(np.logical_or.reduce([v for k, v in masks.items() if k.startswith("F")]))
    k = HEIGHT / (box[3] - box[1])
    zone = [round(float((xs.min() - box[0]) * k - 6), 1), round(float((ys.min() - box[1]) * k - 6), 1),
            round(float((xs.max() - box[0]) * k + 6), 1), round(float((ys.max() - box[1]) * k + 6), 1)]
    return {"stable": "base.S.json", "faces": faces, "zone": zone, "blank": b, "blank_score": bs,
            "trace_stable": t_stable, "eval": ev}


def build(cid):
    d = os.path.join(CAST, cid)
    base_p = os.path.join(d, "base.png")
    if not os.path.exists(base_p):
        print(f"{cid}: no master yet (run `cast.py pick`)")
        return
    c = json.load(open(os.path.join(CAST, "cast.json")))
    ch = c["characters"][cid]
    # waist-up figures: the head is a larger share of the drawing than the reference's head-to-shoes figures (0.34)
    cf.HEAD_FRAC = float(ch.get("head_frac", 0.34))
    Mg = gray(base_p)
    box = ink_box(Mg)
    print(f"{cid}:")
    full = vectorize.vectorize(base_p, "base", HEIGHT, True, crop=box, outdir=d)
    E, shifts = {}, {}
    for e in ch.get("emotions", []):
        p = os.path.join(d, f"base__{e}.png")
        if os.path.exists(p):
            E[e], shifts[e] = align(Mg, gray(p))
    P = {"file": "base.json", "shifts": shifts}
    blanks = sorted(f for f in os.listdir(d) if f.startswith("base__blank_") and f.endswith(".png"))
    if E and blanks:
        P.update(fit_faces(d, Mg, E, blanks, box, full))
    if P.get("faces") and c.get("master_face") and c["master_face"] not in P["faces"]:
        P["faces"][c["master_face"]] = P["faces"]["neutral"]       # the master's own face under its card name (calm)
        if "neutral" in P.get("eval", {}):
            P["eval"][c["master_face"]] = P["eval"]["neutral"]
    lib = {"id": cid, "height": HEIGHT, "poses": {"base": P}}
    for pz in ch.get("poses", {}):
        if os.path.exists(os.path.join(d, f"{pz}.png")):
            vectorize.vectorize(os.path.join(d, f"{pz}.png"), pz, HEIGHT, True, outdir=d)
            lib["poses"][pz] = {"file": f"{pz}.json"}
    json.dump(lib, open(os.path.join(d, "lib.json"), "w"), indent=1)
    ev = P.get("eval", {})
    ok = [e for e, v in ev.items() if v["pass"] and e not in ("neutral", c.get("master_face"))]
    bad = {e: v["failed"] for e, v in ev.items() if not v["pass"]}
    print(f"{cid}: {len(ok)}/{len(E)} emotions fit ({', '.join(ok)})" + (f"; NOT fitting: {bad}" if bad else "") +
          f"; blank {P.get('blank')}; poses {list(lib['poses'])[1:]}")


def sheet(cid):
    """Each emotion: the Draw Things edit (top) over the fitted face as the film draws it (bottom: stable lines in
    black, the face layer in red), with its check result."""
    d = os.path.join(CAST, cid)
    lib = json.load(open(os.path.join(d, "lib.json")))
    P = lib["poses"]["base"]
    if "stable" not in P:
        print(f"{cid}: no face layers")
        return
    docS = json.load(open(os.path.join(d, P["stable"])))
    k = docS["k"]
    x0, y0 = docS["crop"][0], docS["crop"][1]
    zx0, zy0, zx1, zy1 = P["zone"]
    hx0, hy0 = max(0, zx0 - 0.55 * (zx1 - zx0)), max(0, zy0 - 0.9 * (zy1 - zy0))
    hx1, hy1 = min(docS["w"], zx1 + 0.55 * (zx1 - zx0)), min(docS["h"], zy1 + 0.45 * (zy1 - zy0))
    th = 300
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 22)
    except OSError:
        font = ImageFont.load_default()
    tiles = []
    shown = set()
    for e, f in P["faces"].items():
        if f in shown:                                  # an alias of a face already shown (calm = neutral)
            continue
        shown.add(f)
        src = os.path.join(d, "base.png" if e == "neutral" else f"base__{e}.png")
        top = Image.open(src).convert("RGB").crop((int(hx0 / k + x0), int(hy0 / k + y0), int(hx1 / k + x0), int(hy1 / k + y0)))
        canvas = render(docS, INK_RGB)
        render(json.load(open(os.path.join(d, f))), FACE_RGB, canvas)
        bot = canvas.crop((int(hx0), int(hy0), int(hx1), int(hy1)))
        top = top.resize((round(top.size[0] * th / top.size[1]), th), Image.LANCZOS)
        bot = bot.resize((round(bot.size[0] * th / bot.size[1]), th), Image.LANCZOS)
        ev = P["eval"].get(e, {})
        tile = Image.new("RGB", (max(top.size[0], bot.size[0]) + 16, 2 * th + 82), "white")
        dr = ImageDraw.Draw(tile)
        tile.paste(top, (8, 36))
        tile.paste(bot, (8, th + 54))
        ok = ev.get("pass", True)
        label = " / ".join(k for k, v in P["faces"].items() if v == f)
        dr.text((8, 6), label, fill=(60, 60, 60), font=font)
        tag = "PASS" if ok else "FAIL"
        dr.text((tile.size[0] - 8 - dr.textlength(tag, font=font), 6), tag, fill=(30, 130, 70) if ok else (200, 40, 40), font=font)
        tiles.append(tile)
    W = sum(t.size[0] for t in tiles) + 10 * (len(tiles) - 1)
    out = Image.new("RGB", (W, tiles[0].size[1]), "white")
    x = 0
    for t in tiles:
        out.paste(t, (x, 0))
        x += t.size[0] + 10
    out.save(os.path.join(d, "sheet.jpg"), quality=90)
    print(f"{cid}: sheet {out.size} -> assets/vox/cast/{cid}/sheet.jpg")


if __name__ == "__main__":
    cmd, ids = sys.argv[1], sys.argv[2:]
    ids = ids or sorted(x for x in os.listdir(CAST) if os.path.isdir(os.path.join(CAST, x)) and not x.startswith("_"))
    for cid in ids:
        (build if cmd == "build" else sheet)(cid)
