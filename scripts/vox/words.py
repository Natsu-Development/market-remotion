#!/usr/bin/env python3
"""
Word timings for the vox edition's captions: each scene's voice track is transcribed by mlx-whisper with word stamps,
and the stamps are aligned to the NARRATION's own words (the text the captions show), so a caption never shows what
Whisper heard instead of what the script says. Words Whisper missed take the time between their aligned neighbours.

    ../video-factory/.venv/bin/python scripts/vox/words.py content/wb-intro.json [--out=src/vox/words.json]

Writes {scene_id: [{w, t0, t1}, ...]} in seconds from the scene's start, merged into the output file (other reels kept).
"""
import difflib
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
CONTENT = os.path.join(ROOT, args[0] if args else 'content/wb-intro.json')
OUT = os.path.join(ROOT, opts.get('out', 'src/vox/words.json'))
WHISPER = opts.get('whisper', 'mlx-community/whisper-large-v3-mlx')

import mlx_whisper  # noqa: E402


def norm(w):
    w = unicodedata.normalize('NFC', w.lower())
    return re.sub(r"[^\w%]+", '', w)


reel = json.load(open(CONTENT, encoding='utf-8'))
out = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {}
if not isinstance(out, dict):
    out = {}
for scene in reel['scenes']:
    text = scene.get('narration') or ''
    audio = scene.get('audio')
    if not text or not audio:
        continue
    wav = os.path.join(ROOT, 'public', audio)
    words = text.split()
    r = mlx_whisper.transcribe(wav, path_or_hf_repo=WHISPER, language='vi', word_timestamps=True)
    heard = [w for seg in r.get('segments', []) for w in seg.get('words', [])]
    hn = [norm(w['word']) for w in heard]
    nn = [norm(w) for w in words]
    times = [None] * len(words)
    sm = difflib.SequenceMatcher(a=nn, b=hn, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1):
                h = heard[j1 + k]
                times[i1 + k] = (float(h['start']), float(h['end']))
        elif tag == 'replace' and j2 > j1:
            # same span, different spelling (numbers, names): spread the heard span over the written words
            a, b = float(heard[j1]['start']), float(heard[j2 - 1]['end'])
            n = i2 - i1
            for k in range(n):
                times[i1 + k] = (a + (b - a) * k / n, a + (b - a) * (k + 1) / n)
    # fill gaps between aligned neighbours
    k = 0
    while k < len(words):
        if times[k] is not None:
            k += 1
            continue
        j = k
        while j < len(words) and times[j] is None:
            j += 1
        a = times[k - 1][1] if k > 0 else (scene.get('sentenceStarts') or [0.25])[0]
        b = times[j][0] if j < len(words) else scene['duration'] - 0.4
        n = j - k
        for m in range(n):
            times[k + m] = (a + (b - a) * m / n, a + (b - a) * (m + 1) / n)
        k = j
    matched = sum(1 for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag == 'equal' for _ in range(i2 - i1))
    out[scene['id']] = [{'w': w, 't0': round(t[0], 3), 't1': round(t[1], 3)} for w, t in zip(words, times)]
    print(f"{scene['id']:<28} {len(words):3d} words · {matched:3d} matched by Whisper ({100 * matched // max(1, len(words))}%)", flush=True)

json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'→ {os.path.relpath(OUT, ROOT)}')
