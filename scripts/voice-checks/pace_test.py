#!/usr/bin/env python3
"""
How a cloned voice answers OmniVoice's `speed` (user 2026-10-24: "edit the pacing of the voice: Nam trẻ, giọng trầm ·
giọng 1, can make it faster and more attractive"). ThanhBinh barely speeds up past 1.0 (content-rules voice.pace note);
a designed voice may not. Speaks three intro sentences — plain, the hook's question, a key sentence with figures — at
rising speeds, and prints syllables per second of speech (leading/trailing silence trimmed) for each.

    ../video-factory/.venv/bin/python scripts/voice-checks/pace_test.py --ref=<ref_24k.wav> [--out=out/voice-design/pace]
"""
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
argv = sys.argv[1:]
opt = lambda n, d=None: next((a.split('=', 1)[1] for a in argv if a.startswith(f'--{n}=')), d)
REF = Path(opt('ref'))
REF_TEXT = REF.with_name(REF.name.replace('_24k.wav', '.txt')).read_text(encoding='utf-8').strip()
OUT = ROOT / opt('out', 'out/voice-design/pace')
TESTS = [
    ('plain', 'Mua xong là giảm, tài khoản đỏ dần, giấu cả nhà.', [None, 1.1, 1.2, 1.3]),
    ('hook', 'Vì sao bạn cứ thua lỗ trên thị trường chứng khoán?', [0.95, 1.1, 1.2, 1.3]),
    ('key', 'Lỗ hai mươi phần trăm, cần lãi hai mươi lăm phần trăm để về bờ.', [0.92, 1.0, 1.1, 1.2]),
]


def main():
    import numpy as np
    import soundfile as sf
    import torch
    import librosa
    from omnivoice import OmniVoice

    OUT.mkdir(parents=True, exist_ok=True)
    model = OmniVoice.from_pretrained('k2-fsa/OmniVoice', device_map='mps', dtype=torch.float32)
    for name, text, speeds in TESTS:
        n = len(text.replace(',', ' ').replace('.', ' ').replace('?', ' ').split())
        for sp in speeds:
            torch.manual_seed(7)
            t = time.time()
            audio = model.generate(text=text, ref_audio=str(REF), ref_text=REF_TEXT, speed=sp)
            wav = np.asarray(audio[0], dtype='float32').squeeze()
            f = OUT / f'{name}-{sp or 1.0}.wav'
            sf.write(str(f), wav, 24000)
            speech, _ = librosa.effects.trim(wav, top_db=35)
            dur = len(speech) / 24000
            print(f'{name:6} speed {sp or 1.0:<5} {dur:5.2f} s speech  {n / dur:4.2f} syl/s  ({time.time() - t:4.1f} s)', flush=True)


if __name__ == '__main__':
    main()
