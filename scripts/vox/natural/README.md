# scripts/vox/natural — the cast library pipeline

Copied on 2026-10-22 from `/Users/zion/Documents/vox-video-economics/natural-test/` (read-only reference, not
edited), keeping its layout:

| here | from | what changed |
| --- | --- | --- |
| `engine/cast.py` | `natural-test/engine/cast.py` | `ROOT` = this repo, `CAST` = `assets/vox/cast/`; per-image seed overrides (`"seeds"` in a card, for retries); `export` copies `lib.json` + its stroke files to `public/vox/cast/<id>/` |
| `engine/cast_build.py` | `natural-test/engine/cast_build.py` | `CAST` path; sets `cast_face.HEAD_FRAC` from the card's `head_frac` (0.40 for both waist-up masters); the master's face and its eval are listed as `neutral` and also under the card's `master_face` name (`calm`) |
| `engine/cast_face.py` | `natural-test/engine/cast_face.py` | the head's share of the figure (`HEAD_FRAC`, 0.34 in the reference) is a setting: waist-up figures have a bigger head |
| `engine/vectorize.py` | `natural-test/engine/vectorize.py` | a small isolated mark keeps its holes. Without this, trader's fear eye (a ring around its pupil) was traced as a solid disc |
| `chars/gen_dt.py` | `natural-test/chars/gen_dt.py` | usage line only (Draw Things API, `http://127.0.0.1:7860`) |
| `chars/gen.py` | `natural-test/chars/gen.py` | usage line only (mflux; not used here) |

The engine's other files (`geom.py`, `svgpath.py`, `art.py`, …) are not imported by these and were not copied.

The cards live in `assets/vox/cast/cast.json` (the reference's shape, style sentence ending on a waist-up figure).

```sh
python3 scripts/vox/natural/engine/cast.py jobs trader          # 3 candidates (seeds 101/202/303)
python3 scripts/vox/natural/chars/gen_dt.py assets/vox/cast/jobs.json
python3 scripts/vox/natural/engine/cast.py pick trader 202      # lock the master
python3 scripts/vox/natural/engine/cast.py jobs trader          # emotions + blank faces + poses, edits of the master
python3 scripts/vox/natural/chars/gen_dt.py assets/vox/cast/jobs.json
python3 scripts/vox/natural/engine/cast.py build trader         # trace + fit -> assets/vox/cast/trader/lib.json
python3 scripts/vox/natural/engine/cast.py sheet trader
/Users/zion/Documents/video-generation/.venv/bin/python scripts/vox/natural/engine/cast_color.py trader   # colour layers
python3 scripts/vox/natural/engine/cast.py export trader        # -> public/vox/cast/trader/
```

Colour (round 2, 2026-10-23): `cast.py jobs` also asks Draw Things to colour every whole drawing (the master and each
pose) as an edit of it (`<name>__color.png`, from the card's `colors.describe`). After `build`, run
`<ML venv python> scripts/vox/natural/engine/cast_color.py <id>`. It splits the line art into its closed white regions
(the master is split on its stable lines, so the whole face is one skin region under every emotion) and snaps each
region's median edit colour to the card's palette. It writes `<name>.C.json` = {w, h, strokes: [], fills: [{pts, holes,
color, part}]} in the drawing's own frame and adds `"color"` keys to lib.json.
- Each colour prompt names only what that drawing has (`colors.describe` + `colors.extra[<drawing>]`). Naming the cup for
  the master made the model draw a cup into his hands.
- `colors.only` limits an entry, such as the laptop or the cup, to the drawings that have it.
- `colors.match` gives the colour the edit is asked to paint. White objects are asked in pale cyan so they can be told
  from the paper.
- Grey fills of the trace are dropped from a coloured character's stroke files, since the colour layer replaces them.
  Run `cast_color.py` again after every `build`. Set `COLOR_SHEET=<dir>` to also get a
`color_<id>.jpg` contact sheet.

`build`/`sheet` run with the ML venv `/Users/zion/Documents/video-generation/.venv/bin/python` (numpy, scipy,
scikit-image, PIL); `cast.py` calls it itself.

## Fallback cast: Open Peeps busts traced (`public/vox/cast-peeps/`)

Until the Draw Things cast exists, `peeps.mjs` composes the whiteboard chain's Open Peeps roles
(`content/whiteboard/cast.json`, `scripts/wb/cast.mjs` `compose()`) black on white, with skin, top and cup white,
and rasterises each one at 1497×1800 with the headless shell in `node_modules/.remotion`. The bust without the
face part is the stable layer; the face part alone (Effigy's viewBox, so it sits exactly on the bust) is one face
per mood. `engine/peeps_build.py` traces every layer and pose of a character in one frame: the union ink box,
scaled to 900 px tall, using the whole bust's line threshold and width. It then writes `lib.json` in the reference
shape (`faces.neutral` = `faces.calm` = `base.F.json`, `zone` = face layers' ink box ± 6, `shifts: {}`) and copies
it to `public/vox/cast-peeps/<id>/`. No fitting is needed.

```sh
node scripts/vox/natural/peeps.mjs
/Users/zion/Documents/video-generation/.venv/bin/python scripts/vox/natural/engine/peeps_build.py   # PEEPS_SHEET=<jpg> for a contact sheet
node scripts/vox/bundle-cast.mjs --dir=public/vox/cast-peeps
```
