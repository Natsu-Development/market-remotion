#!/usr/bin/env python3
"""
Designs candidate narrator voices for the channel (user 2026-10-24: "Design for me a voice suitable for the trading
domain in this repo"): OmniVoice's voice-design mode (`instruct` tags, no reference audio) speaks one neutral ANCHOR
sentence per design and seed — that clip is what would become a new reference voice — and the anchor then CLONES three
real narration sentences, exactly as scripts/voiceover.mjs does with ThanhBinh (same text after the lexicon, same speed
0.92 of a key sentence). A design yields a different speaker on every seed, so each design is tried with two seeds.

    ../video-factory/.venv/bin/python scripts/voice-checks/design.py [--seeds=11,22] [--only=A,B]

Writes out/voice-design/<design><seed>/{anchor.wav, s1.wav, s2.wav, s3.wav} and out/voice-design/candidates.json, plus
.tts-cache/manifests/voice-design.json for the listening check:

    ../video-factory/.venv/bin/python scripts/tts_takes.py --content=voice-design --listen-only --report=out/voice-design/heard.json

Hold .tts-cache/LANE.lock while it runs (16 GB: one voice job at a time across sessions).
"""
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out' / 'voice-design'
argv = sys.argv[1:]
opt = lambda n, d=None: next((a.split('=', 1)[1] for a in argv if a.startswith(f'--{n}=')), d)

# Tags (OmniVoice utils/voice_design.py: gender · age · pitch; accents and dialects are for English / Chinese speech
# only). Male voices only (user 2026-10-24: "Just the voice from the male, not need fe-male"). Finance narration guides
# ask for calm, confident, mid-to-low pitch; one study finds higher-pitched voices read as more trustworthy with money —
# so low AND moderate pitch, young adult and middle-aged.
DESIGNS = {
    'A': ('male, middle-aged, low pitch', 'Nam trung niên, giọng trầm — chuyên gia phân tích'),
    'B': ('male, middle-aged, moderate pitch', 'Nam trung niên, giọng vừa — người dẫn bản tin'),
    'C': ('male, young adult, moderate pitch', 'Nam trẻ, giọng vừa — trader gần gũi'),
    'D': ('male, young adult, low pitch', 'Nam trẻ, giọng trầm'),
}
# The anchor: 3–15 s of plain speech that starts like no narration (a reference whose words open a narration makes the
# model skip them — tts_omnivoice.py), casual like ThanhBinh's own reference about a noodle shop.
ANCHOR = 'Cuối tuần mình hay dậy sớm, pha một ấm trà nóng rồi ngồi ngoài ban công đọc sách, nghe tiếng mưa rơi trên mái hiên.'
# Three real sentences as the pipeline speaks them (.tts-cache/manifests: wb-timing, review-daily), written form for the
# listening check: a price with "phẩy", MA50 + FTD, three spelled tickers.
SENTENCES = [
    ('Nỗ lực mới bắt đầu ngày hai mươi tháng mười, từ đáy một nghìn sáu trăm bảy mươi bảy phẩy mười chín.',
     'Nỗ lực mới bắt đầu ngày hai mươi tháng mười, từ đáy một ngàn, sáu trăm bảy mươi bảy chấm mười chín.'),
    ('Ngày hai mươi ba tháng mười là ngày thứ tư, giá đóng cửa trên MA50 nhưng chưa có phiên FTD.',
     'Ngày hai mươi ba tháng mười là ngày thứ tư, giá đóng cửa trên em ây năm mươi nhưng chưa có phiên ép tê đi.'),
    ('Riêng VIC đẩy năm phẩy bảy mươi sáu điểm, lần này có thêm STB và ACB cùng tăng.',
     'Riêng vê y xê đẩy năm chấm bảy mươi sáu điểm, lần này có thêm ét tê bê và a xê bê cùng tăng.'),
]
SPEED = 0.92  # voice.pace: every one of these is a key sentence


def main():
    import numpy as np
    import soundfile as sf
    import torch
    from omnivoice import OmniVoice

    seeds = [int(s) for s in opt('seeds', '11,22').split(',')]
    only = set(filter(None, opt('only', '').split(',')))
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    model = OmniVoice.from_pretrained('k2-fsa/OmniVoice', device_map='mps', dtype=torch.float32)  # fp32: fp16 hangs on MPS
    print(f'model loaded in {time.time() - t0:.0f}s', flush=True)
    save = lambda path, audio: sf.write(str(path), np.asarray(audio[0], dtype='float32').squeeze(), 24000)
    cands = []
    for key, (tags, label) in DESIGNS.items():
        if only and key not in only:
            continue
        for seed in seeds:
            cid = f'{key}{seed}'
            d = OUT / cid
            d.mkdir(exist_ok=True)
            torch.manual_seed(seed)
            np.random.seed(seed)
            t = time.time()
            save(d / 'anchor.wav', model.generate(text=ANCHOR, instruct=tags, language='vi'))
            for k, (_, spoken) in enumerate(SENTENCES, 1):
                torch.manual_seed(seed * 10 + k)
                save(d / f's{k}.wav', model.generate(text=spoken, ref_audio=str(d / 'anchor.wav'), ref_text=ANCHOR, speed=SPEED))
            cands.append({'id': cid, 'design': key, 'tags': tags, 'label': label, 'seed': seed})
            print(f'{cid:4} {tags:40} {time.time() - t:5.1f}s', flush=True)
    # ThanhBinh, the channel's voice today: the takes the reels use for the same sentences
    m = {sc['id']: sc for name in ('wb-timing', 'review-daily')
         for sc in json.load(open(ROOT / '.tts-cache' / 'manifests' / f'{name}.json', encoding='utf-8'))['scenes']}
    base = [next(s['file'] for s in m['wb-timing-rally']['sentences'] if s['text'] == SENTENCES[0][1]),
            next(s['file'] for s in m['wb-timing-rally']['sentences'] if s['text'] == SENTENCES[1][1]),
            next(s['file'] for s in m['rd-261023-flow']['sentences'] if s['text'] == SENTENCES[2][1])]
    tb = OUT / 'TB'
    tb.mkdir(exist_ok=True)
    import shutil
    shutil.copyfile(ROOT / 'assets/voices/ref_ThanhBinh_khac_24k.wav', tb / 'anchor.wav')
    for k, f in enumerate(base, 1):
        shutil.copyfile(f, tb / f's{k}.wav')
    cands.insert(0, {'id': 'TB', 'design': 'TB', 'tags': 'ThanhBinh (reference clip)', 'label': 'Giọng hiện tại của kênh', 'seed': None})
    prev = json.load(open(OUT / 'candidates.json', encoding='utf-8')) if (OUT / 'candidates.json').exists() else []
    byid = {c['id']: c for c in prev}
    byid.update({c['id']: c for c in cands})
    allc = sorted(byid.values(), key=lambda c: (c['id'] != 'TB', c['id']))
    (OUT / 'candidates.json').write_text(json.dumps(allc, ensure_ascii=False, indent=1), encoding='utf-8')
    # the listening check's input: a reel whose rules spell the tickers and read MA50 / FTD as the channel does
    content = OUT / 'voice-design.content.json'
    content.write_text(json.dumps({'title': 'voice design', 'rules': '.claude/skills/market-review/rules.json',
                                   'scenes': [{'id': 'vd', 'narration': ' '.join(w for w, _ in SENTENCES)}]}, ensure_ascii=False, indent=1), encoding='utf-8')
    manifest = {'content': str(content.relative_to(ROOT)), 'scenes': [
        {'id': c['id'], 'wav': str(OUT / c['id'] / 'track.wav'), 'narration': ' '.join(w for w, _ in SENTENCES),
         'sentences': [{'text': spoken, 'file': str(OUT / c['id'] / f's{k}.wav'), 'speed': SPEED, 'pauseAfter': 0.3, 'key': True}
                       for k, (_, spoken) in enumerate(SENTENCES, 1)]} for c in allc]}
    mp = ROOT / '.tts-cache' / 'manifests' / 'voice-design.json'
    mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(cands)} candidates → {OUT.relative_to(ROOT)} · manifest {mp.relative_to(ROOT)} · {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
