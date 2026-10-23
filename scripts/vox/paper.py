#!/usr/bin/env python3
"""
Seamless paper textures for the vox edition's wall (user 2026-10-22: the white board "is not suitable"): a base colour
with a soft mottle and a fine grain, tileable (noise blurred with wraparound in the frequency domain), measured on the
reference films' paper (natural-test cast_demo: mean #E4E3D1, grain std ~8 levels).

    python3 scripts/vox/paper.py          → public/vox/paper-<name>.png (512 × 512) for every swatch below
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SWATCHES = {
    'reference': (228, 227, 209),   # the reference films' recycled sketch paper
    'kraft': (221, 205, 175),       # brown kraft
    'sage': (220, 228, 214),        # pale sage
    'chart': (236, 232, 220),       # warm graph paper (a grid is drawn over it by the renderer)
    'ledger': (227, 237, 223),      # pale green columnar pad
    'slate': (31, 42, 48),          # dark slate board, the colour of a trading terminal
    'white': (246, 247, 245),       # the first round's white board
    'dots': (239, 235, 225),        # warm journal paper (a dot grid is drawn over it)
    'navy': (20, 35, 58),           # deep navy, a terminal at night (a faint chart grid over it)
    'candle': (237, 233, 222),      # light paper under a faint candlestick chart
}
N = 512
rng = np.random.default_rng(20261022)


def blur_wrap(noise, sigma):
    """Gaussian blur with wraparound, so the tile repeats without a seam."""
    f = np.fft.fft2(noise)
    ky = np.fft.fftfreq(noise.shape[0])[:, None]
    kx = np.fft.fftfreq(noise.shape[1])[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (kx ** 2 + ky ** 2))
    return np.real(np.fft.ifft2(f * g))


def norm(a):
    return (a - a.mean()) / (a.std() + 1e-9)


for name, rgb in SWATCHES.items():
    mottle = norm(blur_wrap(rng.standard_normal((N, N)), 30)) * 1.9      # soft clouds
    fibre = norm(blur_wrap(rng.standard_normal((N, N)), 1.8)) * 4.2      # paper tooth
    speck = norm(rng.standard_normal((N, N))) * 1.6                       # fine grain
    lum = mottle + fibre + speck
    img = np.stack([np.clip(c + lum * (1.0 if i < 2 else 1.1), 0, 255) for i, c in enumerate(rgb)], -1).astype(np.uint8)
    out = os.path.join(ROOT, 'public', 'vox', f'paper-{name}.png')
    Image.fromarray(img).save(out, optimize=True)
    print(name, '#%02X%02X%02X' % rgb, '→', os.path.relpath(out, ROOT), f'{os.path.getsize(out) // 1024} KB')
