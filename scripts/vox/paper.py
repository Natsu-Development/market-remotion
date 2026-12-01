#!/usr/bin/env python3
"""
Seamless paper textures for the vox edition's wall (user 2026-10-22: the white board "is not suitable"): a base colour
with a soft mottle and a fine grain, tileable (noise blurred with wraparound in the frequency domain), measured on the
reference films' paper (natural-test cast_demo: mean #E4E3D1, grain std ~8 levels).

    python3 scripts/vox/paper.py          → public/vox/paper-<name>.png (512 × 512) for every swatch below
    python3 scripts/vox/paper.py cream    → only public/vox/paper-cream.png (1024 × 1024, see fibre_paper)
"""
import sys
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


def fibre_paper(name, rgb, size, count, seed):
    """
    The whiteboard chain's cream (src/layout/Paper.tsx): FLAT paper with faint ink fibres — 90 per 1080 × 1920 frame,
    6–24 px long, 1.2 px thick, ink #2B2B2B at 4.5–9.5 % — no mottle and no grain. Drawn 4× oversampled and wrapped at
    the edges so the tile repeats without a seam; 1024 px so the fibres repeat less often than a 512 tile would.
    """
    from PIL import ImageDraw
    r = np.random.default_rng(seed)
    S = 4
    layer = Image.new('L', (size * S, size * S), 0)
    d = ImageDraw.Draw(layer)
    for _ in range(count):
        x, y = r.random() * size, r.random() * size
        ln = 6 + r.random() * 18
        a = r.random() * np.pi
        op = 0.045 + r.random() * 0.05
        dx, dy = np.cos(a) * ln / 2, np.sin(a) * ln / 2
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.line([((x + ox - dx) * S, (y + oy - dy) * S), ((x + ox + dx) * S, (y + oy + dy) * S)], fill=int(255 * op), width=round(1.2 * S))
    alpha = np.asarray(layer.resize((size, size), Image.LANCZOS)).astype(float)[..., None] / 255
    base = np.array(rgb, float)[None, None, :]
    ink = np.array((43, 43, 43), float)[None, None, :]
    img = np.clip(base * (1 - alpha) + ink * alpha, 0, 255).round().astype(np.uint8)
    out = os.path.join(ROOT, 'public', 'vox', f'paper-{name}.png')
    Image.fromarray(img).save(out, optimize=True)
    print(name, '#%02X%02X%02X' % rgb, f'{count} fibres', '→', os.path.relpath(out, ROOT), f'{os.path.getsize(out) // 1024} KB')


ONLY = sys.argv[1:]
for name, rgb in SWATCHES.items():
    if ONLY and name not in ONLY:
        continue
    mottle = norm(blur_wrap(rng.standard_normal((N, N)), 30)) * 1.9      # soft clouds
    fibre = norm(blur_wrap(rng.standard_normal((N, N)), 1.8)) * 4.2      # paper tooth
    speck = norm(rng.standard_normal((N, N))) * 1.6                       # fine grain
    lum = mottle + fibre + speck
    img = np.stack([np.clip(c + lum * (1.0 if i < 2 else 1.1), 0, 255) for i, c in enumerate(rgb)], -1).astype(np.uint8)
    out = os.path.join(ROOT, 'public', 'vox', f'paper-{name}.png')
    Image.fromarray(img).save(out, optimize=True)
    print(name, '#%02X%02X%02X' % rgb, '→', os.path.relpath(out, ROOT), f'{os.path.getsize(out) // 1024} KB')

# the chain's cream: 90 fibres per 1080 × 1920 → 46 on a 1024 tile
if not ONLY or 'cream' in ONLY:
    fibre_paper('cream', (245, 235, 215), 1024, 46, 20261023)
