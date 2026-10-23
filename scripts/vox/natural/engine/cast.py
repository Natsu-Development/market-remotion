#!/usr/bin/env python3
"""The cast library: characters that stay the same in every scene and every film.

One card per character (assets/vox/cast/cast.json) -> one locked master drawing -> every emotion and pose is generated FROM the
master by reference editing (never from scratch), traced into pen strokes once, and kept. Films only read the traced
files, so a character cannot drift.

    python3 cast.py jobs [ids...]        write assets/vox/cast/jobs.json for every image still missing (then run
                                         chars/gen_dt.py or chars/gen.py on it): candidates, or emotions + poses + blank faces
    python3 cast.py pick <id> <seed>     lock a candidate as the master of a new character
    python3 cast.py build [ids...]       fit every emotion to the master's face, trace the layers -> lib.json + eval
    python3 cast.py sheet [ids...]       contact sheet per character (assets/vox/cast/<id>/sheet.jpg): edits over fitted faces
    python3 cast.py export [ids...]      copy lib.json and every stroke file it names to public/vox/cast/<id>/ (the renderer's copy)

A per-image seed override (a retry after a failed fit) goes in the card as "seeds": {"<emotion or pose>": seed}.

Files per character, assets/vox/cast/<id>/:
    base.png                     the locked master (pose "base")
    base__<emotion>.png          the master with only the face changed (an edit)
    base__blank_<seed>.png       the master with the face erased: tells the build which lines are the face
    <pose>.png                   the master redrawn in another pose
    base.S.json                  the stable lines (outline, hair, ears, glasses, body), never redrawn in a film
    base.F.json, base__<e>.F.json  the face layers: the master's face and each emotion's face fitted to it
    lib.json                     what films use, with the fit checks of every emotion (cast_face.py)
"""
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# scripts/vox/natural/engine -> the repo root; the cast lives in assets/vox/cast, the renderer's copy in public/vox/cast
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(HERE))))
CAST = os.path.join(ROOT, "assets", "vox", "cast")
PUBLIC = os.path.join(ROOT, "public", "vox", "cast")
PY_ML = os.path.expanduser("~/Documents/video-generation/.venv/bin/python")     # numpy / scipy / skimage / PIL


def card():
    return json.load(open(os.path.join(CAST, "cast.json")))


def save_card(c):
    json.dump(c, open(os.path.join(CAST, "cast.json"), "w"), indent=2)


def cdir(cid):
    d = os.path.join(CAST, cid)
    os.makedirs(d, exist_ok=True)
    return d


def jobs(ids=None):
    c = card()
    out = []
    for cid, ch in c["characters"].items():
        if ids and cid not in ids:
            continue
        d = cdir(cid)
        base = os.path.join(d, "base.png")
        m = ch["master"]
        if not os.path.exists(base) and m.get("from"):
            shutil.copyfile(os.path.join(ROOT, m["from"]), base)
        if not os.path.exists(base):
            # a new character: candidates from the card, one of which will be locked with `pick`
            for seed in m.get("candidates", [101, 202, 303]):
                out.append({"out": os.path.join(d, f"cand_{seed}.png"), "prompt": ch["card"] + " " + c["style"],
                            "seed": seed, "w": c["model"]["size"][0], "h": c["model"]["size"][1]})
            continue
        seeds = ch.get("seeds", {})
        for emo in ch.get("emotions", []):
            out.append({"out": os.path.join(d, f"base__{emo}.png"), "refs": [base], "seed": seeds.get(emo, ch.get("emotion_seed", 7)),
                        "prompt": c["emotion_prompt"].format(who=ch["who"], expr=c["emotions"][emo]),
                        "w": c["model"]["size"][0], "h": c["model"]["size"][1]})
        for seed in c.get("blank_seeds", []):
            out.append({"out": os.path.join(d, f"base__blank_{seed}.png"), "refs": [base], "seed": seed,
                        "prompt": c["blank_prompt"].format(who=ch["who"], keep=ch.get("keep", "")),
                        "w": c["model"]["size"][0], "h": c["model"]["size"][1]})
        for pose, desc in ch.get("poses", {}).items():
            out.append({"out": os.path.join(d, f"{pose}.png"), "refs": [base], "seed": seeds.get(pose, ch.get("pose_seed", 7)),
                        "prompt": c["pose_prompt"].format(pose=desc), "w": c["model"]["size"][0], "h": c["model"]["size"][1]})
        # colour: Draw Things colours each whole drawing (the master, every pose) as an edit of it; cast_color.py snaps
        # the regions of the line art to the card's palette (a pose's colour job appears once the pose exists)
        col = ch.get("colors")
        if col and c.get("color_prompt"):
            for name in ["base"] + list(ch.get("poses", {})):
                src = os.path.join(d, f"{name}.png")
                extra = col.get("extra", {}).get(name)          # only what this drawing has, or the model draws it in
                prompt = c["color_prompt"].format(colors=col["describe"] + (", " + extra if extra else ""))
                if os.path.exists(src):
                    out.append({"out": os.path.join(d, f"{name}__color.png"), "refs": [src], "prompt": prompt,
                                "seed": seeds.get(f"{name}__color", 7), "w": c["model"]["size"][0], "h": c["model"]["size"][1]})
    todo = [j for j in out if not os.path.exists(j["out"])]
    json.dump(todo, open(os.path.join(CAST, "jobs.json"), "w"), indent=1)
    print(f"{len(todo)} images to make -> assets/vox/cast/jobs.json")
    return todo


def pick(cid, seed):
    c = card()
    d = cdir(cid)
    shutil.copyfile(os.path.join(d, f"cand_{seed}.png"), os.path.join(d, "base.png"))
    c["characters"][cid]["master"]["seed"] = int(seed)
    c["characters"][cid]["master"]["from"] = f"assets/vox/cast/{cid}/cand_{seed}.png"
    save_card(c)
    print(f"{cid}: master locked = seed {seed}")


def export(ids=None):
    """The renderer's copy: lib.json and every stroke file it names, flat in public/vox/cast/<id>/ (lib.json's paths
    are relative to the character folder, so they stay valid)."""
    for cid in card()["characters"]:
        if ids and cid not in ids:
            continue
        d = os.path.join(CAST, cid)
        lp = os.path.join(d, "lib.json")
        if not os.path.exists(lp):
            print(f"{cid}: no lib.json yet (run build)")
            continue
        lib = json.load(open(lp))
        files = set()
        for P in lib["poses"].values():
            for k in ("file", "stable", "color"):
                if P.get(k):
                    files.add(P[k])
            files.update(P.get("faces", {}).values())
        od = os.path.join(PUBLIC, cid)
        if os.path.isdir(od):                       # the renderer's copy holds exactly this lib: no stale files
            shutil.rmtree(od)
        os.makedirs(od, exist_ok=True)
        for f in sorted(files) + ["lib.json"]:
            shutil.copyfile(os.path.join(d, f), os.path.join(od, f))
        print(f"{cid}: {len(files)} stroke files + lib.json -> public/vox/cast/{cid}/")


if __name__ == "__main__":
    cmd, args = sys.argv[1], sys.argv[2:]
    if cmd == "jobs":
        jobs(args or None)
    elif cmd == "pick":
        pick(args[0], args[1])
    elif cmd == "export":
        export(args or None)
    elif cmd in ("build", "sheet"):
        subprocess.run([PY_ML, os.path.join(HERE, "cast_build.py"), cmd] + args, check=True)
    else:
        raise SystemExit(__doc__)
