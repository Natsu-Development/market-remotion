#!/usr/bin/env python3
"""FALLBACK cast library from the Open Peeps busts (run with the ML venv: numpy, scipy, scikit-image, PIL).

    node scripts/vox/natural/peeps.mjs                       # layers as PNGs in assets/vox/cast-peeps/<id>/
    python scripts/vox/natural/engine/peeps_build.py [ids]   # trace -> public/vox/cast-peeps/<id>/lib.json + strokes

The same lib.json shape as cast_build.py, without fitting: Open Peeps draws the face as its own part, so the bust
without it IS the stable layer and the face part alone IS each mood's face layer, both in Effigy's viewBox. Every
layer and pose of a character is traced in ONE frame: the union ink box of the bust and its poses, scaled to 900 px
tall, with the whole bust's line threshold and width (as cast_build traces a master's layers).
"""
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))
SRC = os.path.join(ROOT, "assets", "vox", "cast-peeps")
PUB = os.path.join(ROOT, "public", "vox", "cast-peeps")
SHEET = os.environ.get("PEEPS_SHEET", "")
sys.path.insert(0, HERE)
import cast_build as cb  # noqa: E402
import vectorize  # noqa: E402

HEIGHT = cb.HEIGHT


def union_box(paths):
    bs = [cb.ink_box(cb.gray(p)) for p in paths]
    return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))


def ink_bbox(doc):
    xs, ys = [], []
    for s in doc["strokes"]:
        r = s["w"] / 2
        for x, y in s["pts"]:
            xs += [x - r, x + r]
            ys += [y - r, y + r]
    for f in doc.get("fills", []):
        for x, y in f["pts"]:
            xs.append(x)
            ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def counts(doc):
    fills = doc.get("fills", [])
    spots = sum(1 for f in fills if f.get("spot"))
    return {"strokes": len(doc["strokes"]), "fills": len(fills) - spots, "spots": spots}


def build(cid):
    d = os.path.join(SRC, cid)
    parts = json.load(open(os.path.join(d, "parts.json")))
    poses = list(parts["poses"])
    box = union_box([os.path.join(d, "base.png")] + [os.path.join(d, f"{p}.png") for p in poses])
    print(f"{cid}: frame = union ink box {box} of the {parts['raster'][0]}x{parts['raster'][1]} raster")
    full = vectorize.vectorize(os.path.join(d, "base.png"), "base", HEIGHT, True, crop=box, outdir=d)
    thr, hw = full["thr"], full["halfw"]
    report = {"base": counts(full)}

    def trace(png, name, solid_k=2.3):
        p = os.path.join(d, png)
        doc = vectorize.vectorize(p, name, HEIGHT, True, crop=box, outdir=d, thr=thr, halfw=hw, solid_k=solid_k)
        t = cb.trace_check(doc, cb.frame_mask(cb.gray(p), box, thr))
        report[name] = dict(counts(doc), **t)
        return doc, t

    S, t_stable = trace("base.S.png", "base.S")
    faces, ev, zb = {}, {}, []
    for mood in parts["moods"]:
        name = "base.F" if mood == "calm" else f"base__{mood}.F"
        doc, t = trace(f"base__{mood}.F.png", name, cb.FACE_SOLID_K)
        bad = [f"trace_{k}" for k, lo in cb.TRACE_MIN.items() if t[k] < lo]
        faces[mood] = f"{name}.json"
        ev[mood] = {"pass": not bad, "failed": bad, "trace": t}
        b = ink_bbox(doc)
        if b:
            zb.append(b)
    faces = {"neutral": faces["calm"], **faces}
    ev["neutral"] = ev["calm"]
    zone = [round(min(b[0] for b in zb) - 6, 1), round(min(b[1] for b in zb) - 6, 1),
            round(max(b[2] for b in zb) + 6, 1), round(max(b[3] for b in zb) + 6, 1)]
    lib = {"id": cid, "height": HEIGHT,
           "source": f"Open Peeps fallback: {parts['head']} + {parts['body']} (scripts/vox/natural/peeps.mjs)",
           "poses": {"base": {"file": "base.json", "shifts": {}, "stable": "base.S.json", "faces": faces, "zone": zone,
                              "trace_stable": t_stable, "eval": ev, "parts": parts["moods"]}}}
    for p in poses:
        doc, t = trace(f"{p}.png", p)
        lib["poses"][p] = {"file": f"{p}.json", "trace": t, "parts": parts["poses"][p]}
    json.dump(lib, open(os.path.join(d, "lib.json"), "w"), indent=1)
    # the renderer's copy
    od = os.path.join(PUB, cid)
    os.makedirs(od, exist_ok=True)
    files = {"base.json", "base.S.json", *faces.values(), *(f"{p}.json" for p in poses)}
    for f in sorted(files) + ["lib.json"]:
        shutil.copyfile(os.path.join(d, f), os.path.join(od, f))
    bad = {m: v["failed"] for m, v in ev.items() if not v["pass"]}
    print(f"{cid}: {len(files)} stroke files + lib.json -> public/vox/cast-peeps/{cid}/; frame {S['w']}x{S['h']}, zone {zone}"
          + (f"; TRACE FAIL {bad}" if bad else "; every face traces within the checks"))
    for k, v in report.items():
        print(f"   {k:16s} " + " ".join(f"{a}={b}" for a, b in v.items()))
    return lib


def tiles(cid, lib, font, th=330):
    d = os.path.join(SRC, cid)
    P = lib["poses"]["base"]
    S = json.load(open(os.path.join(d, P["stable"])))
    zx0, zy0, zx1, zy1 = P["zone"]
    hx0, hy0 = max(0, zx0 - 0.9 * (zx1 - zx0)), max(0, zy0 - 1.1 * (zy1 - zy0))
    hx1, hy1 = min(S["w"], zx1 + 0.9 * (zx1 - zx0)), min(S["h"], zy1 + 0.9 * (zy1 - zy0))
    out, seen = [], set()
    for mood, f in P["faces"].items():
        if f in seen:
            continue
        seen.add(f)
        canvas = cb.render(S, cb.INK_RGB)
        cb.render(json.load(open(os.path.join(d, f))), cb.FACE_RGB, canvas)
        im = canvas.crop((int(hx0), int(hy0), int(hx1), int(hy1)))
        im = im.resize((round(im.size[0] * th / im.size[1]), th), Image.LANCZOS)
        label = " / ".join(k for k, v in P["faces"].items() if v == f)
        out.append((label, im, P["eval"][mood]["pass"]))
    full = cb.render(S, cb.INK_RGB)
    cb.render(json.load(open(os.path.join(d, P["faces"]["calm"]))), cb.FACE_RGB, full)
    out.append(("base (stable + calm)", full.resize((round(full.size[0] * th / full.size[1]), th), Image.LANCZOS), True))
    for p, v in lib["poses"].items():
        if p == "base":
            continue
        im = cb.render(json.load(open(os.path.join(d, v["file"]))), cb.INK_RGB)
        ok = not [k for k, lo in cb.TRACE_MIN.items() if v["trace"][k] < lo]
        out.append((p, im.resize((round(im.size[0] * th / im.size[1]), th), Image.LANCZOS), ok))
    return out


def sheet(ids, libs, path):
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
    except OSError:
        font = ImageFont.load_default()
    rows = []
    for cid in ids:
        ts = tiles(cid, libs[cid], font)
        w = sum(t[1].size[0] + 16 for t in ts) + 10
        row = Image.new("RGB", (w, ts[0][1].size[1] + 70), "white")
        dr = ImageDraw.Draw(row)
        dr.text((10, 4), cid, fill=(20, 20, 20), font=font)
        x = 10
        for label, im, ok in ts:
            row.paste(im, (x, 54))
            dr.rectangle([x - 1, 53, x + im.size[0], 54 + im.size[1]], outline=(210, 210, 210))
            dr.text((x, 30), label, fill=(60, 60, 60), font=font)
            tag = "PASS" if ok else "FAIL"
            dr.text((x + im.size[0] - dr.textlength(tag, font=font), 30), tag, fill=(30, 130, 70) if ok else (200, 40, 40), font=font)
            x += im.size[0] + 16
        rows.append(row)
    W = max(r.size[0] for r in rows)
    out = Image.new("RGB", (W, sum(r.size[1] for r in rows) + 10 * len(rows)), "white")
    y = 0
    for r in rows:
        out.paste(r, (0, y))
        y += r.size[1] + 10
    out.save(path, quality=90)
    print(f"sheet {out.size} -> {path}")


if __name__ == "__main__":
    ids = sys.argv[1:] or sorted(x for x in os.listdir(SRC) if os.path.isdir(os.path.join(SRC, x)) and not x.startswith("."))
    libs = {cid: build(cid) for cid in ids}
    if SHEET:
        sheet(ids, libs, SHEET)
