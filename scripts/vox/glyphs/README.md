# scripts/vox/glyphs — the handwriting stroke set (`src/vox/glyphs.json`)

Patrick Hand, every printable ASCII character, every Vietnamese letter (both cases, all six tones, đ Đ) and
`· – — … ‘ ’ “ ” % ≥ ≤ × ° ₫`, as pen strokes in writing order at font size 1000 (origin = pen position on the
baseline, y down). `→ ← ✓` are not in Patrick Hand and are skipped. Rebuild:

```sh
node scripts/vox/glyphs/render.mjs                                   # headless Chrome -> out/vox-glyphs/ (ink PNGs + metrics)
/Users/zion/Documents/video-generation/.venv/bin/python scripts/vox/glyphs/build.py --debug=out/vox-glyphs/debug
#   -> src/vox/glyphs.json; debug/: sheet.png (strokes blue → red, dot at each start), coverage.txt, strip.png
```

`≥ ≤` come from the full Patrick Hand TTF: they are in none of the Google Fonts subsets that
`@remotion/google-fonts/PatrickHand` loads, so a page that loads only those draws them in a fallback font.
Writing-order exceptions per letter (B D P R stems, q g 9 a loops, r, 1, N, $) are the `HINTS` table in `build.py`.
