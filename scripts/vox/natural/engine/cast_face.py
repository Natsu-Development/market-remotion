#!/usr/bin/env python3
"""Fit a character's emotions to its own face (ML venv: numpy, scipy, scikit-image, PIL).

Which lines are the face? The model is asked once for the master with the face left blank (assets/vox/cast/<id>/base__blank_<seed>.png:
brows, eyes, nose and mouth erased, everything else kept). The master's lines that the blank does not have are the
face; everything else - head outline, hair, ears, glasses, clothes - is the character's stable drawing.

Each emotion edit is cut to fit that: its lines the blank does not have, inside the blank's face area, minus its own
slightly moved redraw of stable lines. A film shows the master's stable lines + one such face at a time, so an emotion
can never move the hair, the outline or the glasses, and the old face is always rubbed out completely.

All masks are in the master's pixel frame (the edits keep the layout; build() checks it).
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

INK = 128       # analysis threshold on the anti-aliased line art
TOL = 3.0       # px: the same line redrawn by an edit lies within this distance
JIT = 6.0       # px: a piece of an emotion lying this close to a stable line along most of its length is that line redrawn
CONN = np.ones((3, 3), bool)
EDT = ndi.distance_transform_edt
HEAD_FRAC = 0.34   # the head's rows as a share of the figure's height; cast_build sets it per character ("head_frac")


def gray(path):
    return np.asarray(Image.open(path).convert("L"), dtype=np.uint8)


def ink(g):
    return g < INK


def drop_small(m, n=12):
    lab, k = ndi.label(m, CONN)
    if not k:
        return m
    keep = np.bincount(lab.ravel(), minlength=k + 1) >= n
    keep[0] = False
    return keep[lab]


def head_rows(M):
    ys = np.nonzero(M)[0]
    lim = int(ys.min() + HEAD_FRAC * (ys.max() - ys.min()))
    return np.arange(M.shape[0])[:, None] <= lim


def face_area(B, gone):
    """The blank's face: every white region where the master's face lines were (glasses split a face into forehead,
    the inside of each lens and the lower face), gaps in the outline sealed, holes filled."""
    for g in (1, 2, 3, 5, 8):
        lab, n = ndi.label(~ndi.binary_dilation(B, CONN, iterations=g))
        hits = np.bincount(lab[gone], minlength=n + 1)
        hits[0] = 0
        if hits.max() == 0:
            continue
        ids = [i for i in np.nonzero(hits >= max(8, 0.02 * hits.sum()))[0]]
        reg = np.isin(lab, ids)
        edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        if set(ids) & set(edge.tolist()):
            continue                                    # leaks to the outside through a gap: seal wider
        return ndi.binary_fill_holes(ndi.binary_dilation(reg, CONN, iterations=g + 1))
    raise ValueError("the blank face has no closed face area")


def branches(m):
    """Label each pixel of a line mask with the skeleton branch it belongs to (branches split at junctions)."""
    from skimage.morphology import skeletonize
    sk = skeletonize(m)
    nb = ndi.convolve(sk.astype(np.int16), np.ones((3, 3), np.int16), mode="constant") - 1
    br = sk & ~ndi.binary_dilation(sk & (nb > 2), CONN)
    blab, bn = ndi.label(br, CONN)
    if bn == 0:
        return np.zeros(m.shape, np.int32), 0, blab
    _, (iy, ix) = EDT(blab == 0, return_indices=True)
    return np.where(m, blab[iy, ix], 0), bn, blab


def drop_redraws(m, ref, own=None, keep=None):
    """Remove the parts of `m` that are a slightly moved copy of a line in `ref`: skeleton branches lying within JIT of
    `ref` along >= 85% of their length. Kept anyway: a branch beside a `ref` line that `own` (the drawing `m` comes
    from) still has in place - that is another line next to it, like a brow over a glasses rim - and branches that sit
    on `keep`. A dot (shorter than 12 px of skeleton) is never a line redrawn."""
    own_px, bn, blab = branches(m)
    if bn == 0:
        return m
    near = EDT(~ref) <= JIT
    length = np.bincount(blab.ravel(), minlength=bn + 1)
    close = np.bincount(blab[near & (blab > 0)], minlength=bn + 1)
    bad = (close >= 0.85 * np.maximum(length, 1)) & (length >= 12)
    bad[0] = False
    if own is not None and bad.any():
        has = EDT(~own) <= TOL
        r = int(JIT) + 2
        for i, sl in enumerate(ndi.find_objects(blab), 1):
            if sl is None or not bad[i]:
                continue
            sl = tuple(slice(max(0, a.start - r), a.stop + r) for a in sl)
            region = ndi.binary_dilation(blab[sl] == i, CONN, iterations=int(JIT))
            line = ref[sl] & region
            if line.sum() >= 5 and has[sl][line].mean() >= 0.5:
                bad[i] = False
    if keep is not None:
        on = np.bincount(blab[ndi.binary_dilation(keep, CONN, iterations=2) & (blab > 0)], minlength=bn + 1)
        bad &= on < 0.3 * np.maximum(length, 1)
    return m & ~bad[own_px]


def changes(Mg, Egs, tol=5.0):
    """For each master pixel, in how many emotion edits its line is gone (moved more than `tol` px)."""
    M = ink(Mg)
    return sum(((EDT(~ink(Eg)) > tol) & M).astype(np.int16) for Eg in Egs)


def split(Mg, Bg, Egs=()):
    """Master + blank (+ the emotion edits as a second opinion) -> F (the master's face lines), S (its stable lines),
    Z (the face area), Ze (where any face may draw: the face area and the near surroundings of the master's face)."""
    M, B = ink(Mg), ink(Bg)
    rows = head_rows(M)
    gone = drop_small(M & rows & (EDT(~B) > TOL))       # the master's lines the blank face does not have
    gone = drop_small(drop_redraws(gone, B, own=M))     # ...minus lines the blank only redrew a few px off (glasses)
    Z = face_area(B, gone) & rows
    # face lines = the gone pieces that touch the face area (a nose may stick out past the blank's smooth cheek);
    # gone bits elsewhere (a hair strand, the collar) are the blank's own redraw noise and stay stable
    lab, n = ndi.label(gone, CONN)
    hit = np.unique(lab[ndi.binary_dilation(Z, CONN, iterations=3) & gone])
    F = np.isin(lab, hit[hit > 0])
    if len(Egs) >= 4:
        # second opinion: a line in the face that is gone in nearly every emotion is face, even if the blank kept it
        # (the model sometimes leaves the far eye behind a lens)
        F |= drop_small(M & ndi.binary_dilation(Z, CONN, iterations=2) & (changes(Mg, Egs) >= len(Egs) - 1), 15)
    # a piece of ink that is mostly face is face entirely (its anti-aliased rim, the part of a pupil next to a rim)
    lab, n = ndi.label(M & rows, CONN)
    area = np.bincount(lab.ravel(), minlength=n + 1)
    share = np.bincount(lab[F], minlength=n + 1)
    whole = (share >= 0.6 * np.maximum(area, 1))
    whole[0] = False
    F |= whole[lab]
    Ze = (ndi.binary_dilation(Z, CONN, iterations=4) | ndi.binary_dilation(F, CONN, iterations=6)) & rows
    return F, M & ~F, Z, Ze


def blank_score(Mg, Bg, Egs, F, Z):
    """How good a blank face is: share of the master's changing face lines it took away (cover), and share of the
    head outside the face it changed (damage)."""
    M, B = ink(Mg), ink(Bg)
    rows = head_rows(M)
    Zd = ndi.binary_dilation(Z, CONN, iterations=2)
    like = drop_small(M & Zd & (changes(Mg, Egs) >= 3), 15)
    gone_only = drop_small(M & rows & (EDT(~B) > TOL))
    cover = float(gone_only[like].mean()) if like.any() else 1.0
    outside = M & rows & ~ndi.binary_dilation(Z, CONN, iterations=8)
    damage = float((EDT(~B)[outside] > JIT).mean()) if outside.any() else 0.0
    return {"cover": round(cover, 3), "damage": round(damage, 4)}


def face_of(Eg, Bg, S, Ze, F_master=None):
    """An emotion's face, cut to fit: (face mask, stats). Lines the blank has not, inside Ze, minus the emotion's
    redraw of stable lines (branches that run along a stable line)."""
    E, B = ink(Eg), ink(Bg)
    new_all = drop_small(E & head_rows(S | E) & (EDT(~B) > TOL))
    cand = drop_small(new_all & Ze)
    Fe = drop_small(drop_redraws(cand, S, own=E, keep=F_master))
    # what the emotion drew just past the face area: pieces joined to its face were cut off (it does not fit), pieces
    # on their own (a cheek pushed out, a changed hair strand) are simply not used
    ring = drop_small(drop_redraws(drop_small(new_all & ~Ze), S, own=E))
    lab, n = ndi.label(ring | Fe, CONN)
    joined = np.unique(lab[Fe])
    clipped = ring & np.isin(lab, joined[joined > 0])
    stats = {"face_px": int(Fe.sum()), "clipped_px": int(clipped.sum()), "unused_px": int((ring & ~clipped).sum()),
             "redraw_px": int((cand & ~Fe).sum())}
    return Fe, stats


def line_width(m):
    """Average line width of a mask: its area over its skeleton length."""
    from skimage.morphology import skeletonize
    n = skeletonize(m).sum()
    return float(m.sum()) / n if n else 0.0


def side_offset(F, Fe):
    """How far (px, signed) `Fe` must slide sideways to sit on `F`: 1-D correlation of the two faces' column
    profiles. Expressions move brows and mouths up and down, never sideways, so eyes, nose and mouth columns match."""
    fx, ex = np.nonzero(F)[1], np.nonzero(Fe)[1]
    if not len(fx) or not len(ex):
        return 0.0
    fw = float(fx.max() - fx.min())
    x0, x1 = max(0, min(fx.min(), ex.min()) - 40), max(fx.max(), ex.max()) + 40
    a = ndi.gaussian_filter1d(F[:, x0:x1].sum(0).astype(float), 4)
    b = ndi.gaussian_filter1d(Fe[:, x0:x1].sum(0).astype(float), 4)
    a, b = a - a.mean(), b - b.mean()
    lim = int(0.25 * fw)
    cc = np.array([float((a * np.roll(b, k)).sum()) for k in range(-lim, lim + 1)])
    i = int(cc.argmax())
    frac = 0.0
    if 0 < i < len(cc) - 1:                                       # parabolic peak for a sub-pixel offset
        den = cc[i - 1] - 2 * cc[i] + cc[i + 1]
        frac = 0.5 * (cc[i - 1] - cc[i + 1]) / den if den else 0.0
    return float(i - lim + frac)


def slide(mask_or_gray, dx, gray=False):
    """Move a face mask (or its gray layer) sideways by dx px."""
    if abs(dx) < 0.5:
        return mask_or_gray
    if gray:
        return np.clip(ndi.shift(mask_or_gray.astype(float), (0, dx), order=1, cval=255.0), 0, 255).astype(np.uint8)
    return ndi.shift(mask_or_gray.astype(float), (0, dx), order=1, cval=0.0) > 0.5


def bbox(m):
    ys, xs = np.nonzero(m)
    return (float(xs.min()), float(ys.min()), float(xs.max()), float(ys.max())) if len(xs) else None


def metrics(F, Fe, S, Eg, Z, stats, like=None, slid=0.0):
    """Numbers that say whether a fitted emotion is right for this character. The fitted face is the master's stable
    lines + Fe; inside the face it should look like the emotion edit, everywhere else like the master. `like` = the
    master's face-like lines (gone in 3+ emotions), for the leftover check."""
    E = ink(Eg)
    rows = head_rows(S | F)
    Zd = ndi.binary_dilation(Z, CONN, iterations=2)
    C = S | Fe
    nF, nE = max(1, int(F.sum())), max(1, int(Fe.sum()))
    dE, dS = EDT(~E), EDT(~S)
    out = {"slid": round(abs(slid) / max(1.0, float(np.ptp(np.nonzero(F)[1])) if F.any() else 1.0), 4)}
    # 1. nothing of the old face is left: face-like master lines kept as stable that this emotion does not have
    lk = S & Zd & (dE > JIT) & (like if like is not None else True)
    out["leftover"] = round(float(lk.sum()) / nF, 4)
    # 2. nothing of the new face is lost: emotion lines in the face that the fitted face lacks (not mere redraws)
    out["missing"] = round(float((E & Z & (EDT(~C) > 2.5) & (dS > JIT)).sum()) / nE, 4)
    # 3. it fits inside the face: little of its face had to be cut off at the face's edge
    out["clipped"] = round(stats["clipped_px"] / nE, 4)
    # 4. the edit kept the head (stable lines everywhere) and what sits in the face (glasses, nose)
    Sh = S & rows
    out["stable_kept"] = round(float((dE[Sh] <= JIT).mean()) if Sh.any() else 1.0, 4)
    Sf = S & Zd
    out["face_moved"] = round(float((dE[Sf] > JIT).mean()) if Sf.any() else 0.0, 4)
    # 5. the new face sits where the old one does: expressions move brows and mouths up and down, never sideways, so
    #    the eyes, nose and mouth columns must line up (1-D correlation of the two faces' column profiles); the face
    #    is as wide as before
    fy, fx = np.nonzero(F)
    ey, ex = np.nonzero(Fe)
    fw = float(fx.max() - fx.min()) if len(fx) else 1.0
    if len(ex):
        out["offset_x"] = round(abs(side_offset(F, Fe)) / fw, 4)
        out["offset_y"] = round(abs(float(np.median(ey) - np.median(fy))) / fw, 4)
        out["span"] = round(float(ex.max() - ex.min()) / fw, 3)
    # 6. the same amount of face and a different expression
    out["ink_ratio"] = round(nE / nF, 3)
    dF, dFe = EDT(~F), EDT(~Fe)
    out["same_as_neutral"] = round(float(((dF[Fe] <= 2).sum() + (dFe[F] <= 2).sum()) / (nE + nF)), 3)
    # for information: line weight relative to the master's face
    wF, wE = line_width(F), line_width(Fe)
    out["width_ratio"] = round(wE / wF, 3) if wF else 0.0
    out["unused_px"] = stats["unused_px"]
    return out


LIMITS = {                     # pass if inside these bounds; the other numbers are for information
    "slid": (None, 0.12),
    "leftover": (None, 0.03),
    "missing": (None, 0.05),
    "clipped": (None, 0.08),
    "stable_kept": (0.95, None),
    "face_moved": (None, 0.25),
    "offset_x": (None, 0.05),
    "collide": (None, 0.1),
    "span": (0.8, 1.25),
    "ink_ratio": (0.45, 2.6),
    "same_as_neutral": (None, 0.92),
}


def verdict(m):
    bad = []
    for k, (lo, hi) in LIMITS.items():
        v = m.get(k)
        if v is None:
            continue
        if (lo is not None and v < lo) or (hi is not None and v > hi):
            bad.append(k)
    return bad


def layer_gray(src_g, mask, keep_out=None, grow=1):
    """A gray image holding only `mask`'s pixels of `src_g` (plus their anti-aliased edge), white elsewhere; pixels in
    `keep_out` (another layer's lines) are never taken."""
    m = ndi.binary_dilation(mask, CONN, iterations=grow)
    if keep_out is not None:
        m &= ~keep_out
    out = np.full(src_g.shape, 255, np.uint8)
    out[m] = src_g[m]
    return out


def stable_gray(Mg, F, S):
    """The master with its face lines (and their anti-aliased edges) whitened, the stable lines untouched."""
    out = Mg.copy()
    rub = ndi.binary_dilation(F, CONN, iterations=2) & ~ndi.binary_dilation(S, CONN, iterations=1)
    out[rub] = 255
    out[F & ~S] = 255
    return out


def fit(Eg, Bg, F, S, Z, Ze, like=None):
    """Fit one emotion edit to the master: its face cut out (face_of), slid sideways onto the master's features, and
    scored. The cut is judged on the edit as drawn, the placement after the slide. Returns (face mask, face gray
    layer, metrics, failed checks)."""
    Fe, st = face_of(Eg, Bg, S, Ze, F)
    dx = side_offset(F, Fe)
    m = metrics(F, Fe, S, Eg, Z, st, like, dx)
    layer = slide(layer_gray(Eg, Fe), dx, gray=True)
    Fe = slide(Fe, dx)
    fw = max(1.0, float(np.ptp(np.nonzero(F)[1])))
    m["offset_x"] = round(abs(side_offset(F, Fe)) / fw, 4)          # what is left after the slide
    m["collide"] = round(float((EDT(~S)[Fe] <= 1.0).mean()) if Fe.any() else 0.0, 4)
    m["slid_px"] = round(dx, 1)
    Fe &= ~S                                                     # where it meets a stable line, the line is there
    return Fe, layer, m, verdict(m)
