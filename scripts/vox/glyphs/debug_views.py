"""Debug pictures for build.py --debug: the stroke sheet and the writing strip."""
import colorsys
import math
import os

import numpy as np
from PIL import Image, ImageDraw

LINES = ['Mua theo đám đông', 'Người có hệ thống', 'Lỗ 50% cần lãi 100%', 'ậ ổ ữ ặ ỡ ừ ẫ Ợ Ữ']


def color(i, n):
    t = 0.0 if n <= 1 else i / (n - 1)
    r, g, b = colorsys.hsv_to_rgb(0.66 * (1 - t), 0.9, 0.95 if 0.15 < t < 0.55 else 0.9)
    if 0.25 < t < 0.6:                       # green/yellow read badly on white: darken
        r, g, b = r * 0.75, g * 0.75, b * 0.75
    return int(r * 255), int(g * 255), int(b * 255)


def _glyph_img(G, ch, s):
    r = G.ink(ch)
    if r is None:
        return None
    A, X0, Y0 = r
    im = Image.fromarray((A * 255).astype(np.uint8))
    im = im.resize((max(1, round(A.shape[1] * s)), max(1, round(A.shape[0] * s))), Image.LANCZOS)
    return im, X0 * s, Y0 * s


def cell(G, doc, ch, s, label=True):
    CW, CH, OX, OY = 1500, 1950, 260, 1480
    im = Image.new('RGB', (round(CW * s), round(CH * s)), 'white')
    d = ImageDraw.Draw(im)
    gi = _glyph_img(G, ch, s)
    ox, oy = OX * s, OY * s
    if gi:
        a, x0, y0 = gi
        faint = Image.new('RGB', a.size, (200, 205, 215))
        im.paste(faint, (round(ox + x0), round(oy + y0)), a.point(lambda v: int(v * 0.85)))
    g = doc['glyphs'][ch]
    d.line([(ox - 40 * s, oy), (ox + g['adv'] * s + 40 * s, oy)], fill=(235, 180, 180), width=1)
    n = len(g['strokes'])
    for i, st in enumerate(g['strokes']):
        c = color(i, n)
        pts = [(ox + x * s, oy + y * s) for x, y in st['pts']]
        if len(pts) > 1:
            d.line(pts, fill=c, width=max(2, round(14 * s)), joint='curve')
        x, y = pts[0]
        rr = max(3, round(28 * s))
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=c, outline='black')
        if len(pts) > 1:                      # arrow head at the end
            (xa, ya), (xb, yb) = pts[-2], pts[-1]
            ang = math.atan2(yb - ya, xb - xa)
            L = max(5, 40 * s)
            for da in (2.6, -2.6):
                d.line([(xb, yb), (xb + L * math.cos(ang + da), yb + L * math.sin(ang + da))], fill=c, width=max(1, round(8 * s)))
    if label:
        d.text((4, 2), f'{ch} {n}', fill=(0, 0, 0))
    return im


def sheet(G, doc, chars, path, s=0.14, cols=18):
    cells = [cell(G, doc, ch, s) for ch in chars]
    cw, chh = cells[0].size
    rows = (len(cells) + cols - 1) // cols
    out = Image.new('RGB', (cw * cols, chh * rows), 'white')
    d = ImageDraw.Draw(out)
    for i, c in enumerate(cells):
        out.paste(c, ((i % cols) * cw, (i // cols) * chh))
        d.rectangle([(i % cols) * cw, (i // cols) * chh, (i % cols + 1) * cw - 1, (i // cols + 1) * chh - 1], outline=(225, 225, 225))
    out.save(path)
    # pages with bigger cells, for looking closely
    base, ext = os.path.splitext(path)
    per = 40
    for p in range(0, len(chars), per):
        part = chars[p:p + per]
        cs = [cell(G, doc, ch, 0.24) for ch in part]
        cw2, ch2 = cs[0].size
        cc = 10
        rr = (len(cs) + cc - 1) // cc
        pg = Image.new('RGB', (cw2 * cc, ch2 * rr), 'white')
        dd = ImageDraw.Draw(pg)
        for i, c in enumerate(cs):
            pg.paste(c, ((i % cc) * cw2, (i // cc) * ch2))
            dd.rectangle([(i % cc) * cw2, (i // cc) * ch2, (i % cc + 1) * cw2 - 1, (i // cc + 1) * ch2 - 1], outline=(225, 225, 225))
        pg.save(f'{base}_p{p // per + 1}{ext}')


def _poly_len(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def _cut(pts, L):
    """The first L px of a polyline, and the point where it ends."""
    out = [pts[0]]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        seg = math.dist(a, b)
        if acc + seg >= L:
            t = (L - acc) / seg if seg > 0 else 0
            p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            out.append(p)
            return out, p
        out.append(b)
        acc += seg
    return out, pts[-1]


def strip(G, doc, path, s=0.13):
    rows = []
    for text in LINES:
        width = sum(doc['glyphs'].get(ch, doc['glyphs'][' '])['adv'] for ch in text) * s + 80
        Hh = round(1750 * s)
        base_y = round(1350 * s)
        # glyph layer and stroke list in line coords
        alpha = Image.new('L', (round(width), Hh), 0)
        strokes = []
        x = 40.0
        for ch in text:
            g = doc['glyphs'].get(ch)
            if g is None:
                x += doc['glyphs'][' ']['adv'] * s
                continue
            gi = _glyph_img(G, ch, s)
            if gi:
                a, x0, y0 = gi
                alpha.paste(255, (round(x + x0), round(base_y + y0)), a)
            for st in g['strokes']:
                strokes.append(([(x + px * s, base_y + py * s) for px, py in st['pts']], g['w'] * s))
            x += g['adv'] * s
        total = sum(_poly_len(p) for p, _ in strokes) or 1.0
        for prog in (0.25, 0.5, 0.75, 1.0):
            mask = Image.new('L', alpha.size, 0)
            d = ImageDraw.Draw(mask)
            left = prog * total
            tip = None
            for pts, w in strokes:
                if left <= 0:
                    break
                L = _poly_len(pts)
                part, tip = _cut(pts, min(L, left)) if L > left else (pts, pts[-1])
                left -= L
                r = w / 2
                if len(part) > 1:
                    d.line(part, fill=255, width=max(1, round(w)))
                for px, py in part:
                    d.ellipse([px - r, py - r, px + r, py + r], fill=255)
            shown = Image.fromarray((np.asarray(alpha, np.float32) * (np.asarray(mask, np.float32) / 255)).astype(np.uint8))
            im = Image.new('RGB', alpha.size, 'white')
            im.paste((232, 234, 240), (0, 0), alpha)
            im.paste((20, 20, 25), (0, 0), shown)
            dd = ImageDraw.Draw(im)
            if tip and prog < 1:
                dd.ellipse([tip[0] - 6, tip[1] - 6, tip[0] + 6, tip[1] + 6], outline=(220, 30, 30), width=3)
            dd.text((4, 2), f'{int(prog * 100)}%', fill=(200, 0, 0))
            rows.append(im)
    W = max(r.size[0] for r in rows)
    out = Image.new('RGB', (W, sum(r.size[1] for r in rows)), 'white')
    y = 0
    for r in rows:
        out.paste(r, (0, y))
        y += r.size[1]
    out.save(path)
