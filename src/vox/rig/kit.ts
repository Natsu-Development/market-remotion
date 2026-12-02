/**
 * The character rig's building blocks (vox edition, cast redesign of 2026-11-17: the "Thế giới Chứng Vịt" cast — the
 * duck, the shark, the sheep). A character is a list of PARTS: each one a path in the rig's own units with an outline
 * the hand draws and, under it, a flat colour the hand colours in. Parts are keyed (`id`) so an emotion change can rub
 * out and redraw only the parts that differ, and ordered (`z`) so a wing's colour covers the body line under it.
 *
 * Paths use absolute M L C Q Z only, so an affine map (a hoof turned, a figure mirrored to face the other way) is just
 * a map over the coordinate pairs. Pure: no React, no Remotion — src/vox/plan.ts and the node scripts share it.
 */

export type Pt = [number, number];

/** The ink of the vox edition (src/vox/plan.ts INKS.ink): every outline is this colour unless a part says otherwise. */
export const INK = '#1C1C1E';
/** Outline width in rig units (a figure is drawn about 1.3× its rig size: ~6 px lines on the 1080 frame). */
export const LW = 4.4;

export type Part = {
  /** Stable key: the same id in two emotions is the same part (unchanged = not redrawn). */
  id: string;
  /** Paint order: higher parts cover lower ones (fill and outline together). */
  z: number;
  /** Outline and/or area (rig units, absolute M L C Q Z). */
  d?: string;
  /** The outline when it is not the area's whole edge (a wing: its root end is inside the armhole, not drawn). */
  line?: string;
  /** Flat colour of the area (absent = an open line, no area). */
  fill?: string;
  fillOpacity?: number;
  /** Outline colour; null = an area with no outline (blush, a tint). */
  ink?: string | null;
  /** Outline width (default LW). */
  w?: number;
  /** A round dot (cx, cy, r): one short, fat pen-down (pupils, highlights, snaps). */
  dot?: [number, number, number];
  /** A written mark (? ! z $), in the hand's own letters; (x, y) = its baseline start. */
  text?: {s: string; x: number; y: number; size: number; color: string};
};

const f2 = (n: number): string => (Math.round(n * 100) / 100).toString();
export const fmt = (cmd: string, ...xs: number[]): string => `${cmd} ${xs.map(f2).join(' ')}`;

const K = 0.5523;
/** An ellipse as four cubics (transformable, unlike an arc). */
export const ell = (cx: number, cy: number, rx: number, ry: number): string =>
  [
    fmt('M', cx - rx, cy),
    fmt('C', cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry),
    fmt('C', cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy),
    fmt('C', cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry),
    fmt('C', cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy),
    'Z',
  ].join(' ');

/** Points of an ellipse (for clipping lids). */
export const ellPts = (cx: number, cy: number, rx: number, ry: number, n = 40): Pt[] =>
  Array.from({length: n}, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Pt;
  });

/** A closed polygon / open polyline as a path. */
export const poly = (pts: Pt[], close = true): string =>
  pts.length ? `${fmt('M', ...pts[0])} ${pts.slice(1).map((p) => fmt('L', ...p)).join(' ')}${close ? ' Z' : ''}` : '';

/** Points along an absolute M L C Q path, each curve in `n` steps (Z ignored; one subpath). */
export const samplePath = (d: string, n = 8): Pt[] => {
  const toks = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const pts: Pt[] = [];
  let i = 0, cmd = '', cur: Pt = [0, 0];
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    if (/[MLCQZ]/.test(toks[i])) { cmd = toks[i++]; continue; }
    if (cmd === 'M' || cmd === 'L') { cur = [num(), num()]; pts.push(cur); }
    else if (cmd === 'Q') {
      const c: Pt = [num(), num()], b: Pt = [num(), num()];
      for (let s = 1; s <= n; s++) { const t = s / n, m = 1 - t; pts.push([m * m * cur[0] + 2 * m * t * c[0] + t * t * b[0], m * m * cur[1] + 2 * m * t * c[1] + t * t * b[1]]); }
      cur = b;
    } else if (cmd === 'C') {
      const c1: Pt = [num(), num()], c2: Pt = [num(), num()], b: Pt = [num(), num()];
      for (let s = 1; s <= n; s++) {
        const t = s / n, m = 1 - t;
        pts.push([m * m * m * cur[0] + 3 * m * m * t * c1[0] + 3 * m * t * t * c2[0] + t * t * t * b[0], m * m * m * cur[1] + 3 * m * m * t * c1[1] + 3 * m * t * t * c2[1] + t * t * t * b[1]]);
      }
      cur = b;
    } else i++;
  }
  return pts;
};

/** Is p inside the polygon? (even-odd) */
export const inPoly = ([x, y]: Pt, pl: Pt[]): boolean => {
  let c = false;
  for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) {
    const [xi, yi] = pl[i], [xj, yj] = pl[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * The runs of a polyline that a shape in front (`over`, a polygon) does not hide, as one path of open subpaths: an
 * outline the pen should not draw across a face it passes behind. Each run tucks one point under the shape's edge.
 */
export const visibleLine = (pts: Pt[], over: Pt[]): string => {
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  pts.forEach((p, i) => {
    if (!inPoly(p, over)) {
      if (!run.length && i > 0) run.push(pts[i - 1]);
      run.push(p);
    } else if (run.length) {
      run.push(p);
      runs.push(run);
      run = [];
    }
  });
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1).map((r) => poly(r, false)).join(' ');
};

/** A polygon clipped to a CONVEX one (Sutherland–Hodgman, either winding). */
export const clipConvex = (subject: Pt[], clip: Pt[]): Pt[] => {
  let area = 0;
  for (let i = 0; i < clip.length; i++) { const a = clip[i], b = clip[(i + 1) % clip.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const c = area >= 0 ? clip : [...clip].reverse();
  let out = subject;
  for (let i = 0; i < c.length && out.length; i++) out = clipHalf(out, c[i], c[(i + 1) % c.length]);
  return out;
};

/** The runs of a polyline that lie INSIDE a polygon, as one path of open subpaths. */
export const insideLine = (pts: Pt[], within: Pt[]): string => {
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  for (const p of pts) {
    if (inPoly(p, within)) run.push(p);
    else if (run.length) { runs.push(run); run = []; }
  }
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1).map((r) => poly(r, false)).join(' ');
};

/** Map every coordinate pair of an absolute M L C Q Z path. */
export const mapPath = (d: string, f: (p: Pt) => Pt): string => {
  const toks = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out: string[] = [];
  let i = 0;
  while (i < toks.length) {
    const t = toks[i];
    if (/[MLCQZ]/.test(t)) { out.push(t); i++; continue; }
    const p = f([parseFloat(toks[i]), parseFloat(toks[i + 1])]);
    out.push(f2(p[0]), f2(p[1]));
    i += 2;
  }
  return out.join(' ');
};

/** Place a shape drawn around (0, 0): turn by `deg`, scale (sx, sy), move to (x, y). */
export const place = (d: string, x: number, y: number, deg = 0, sx = 1, sy = sx): string => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return mapPath(d, ([px, py]) => {
    const qx = px * sx, qy = py * sy;
    return [x + qx * c - qy * s, y + qx * s + qy * c];
  });
};

/** Clip a closed polygon to the half-plane on the side of the directed line a→b where cross ≥ 0 (Sutherland–Hodgman). */
export const clipHalf = (pts: Pt[], a: Pt, b: Pt): Pt[] => {
  const side = (p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) {
      const u = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
    }
  }
  return out;
};

/** A five-point (or n-point) star. */
export const star = (cx: number, cy: number, r1: number, r2: number, n = 5, rot = -90): string => {
  const pts: Pt[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return poly(pts);
};

/** Mirror a part list about x = W/2 (a figure turned to face the other way). Written marks keep their letters upright. */
export const mirror = (parts: Part[], W: number): Part[] =>
  parts.map((p) => ({
    ...p,
    d: p.d ? mapPath(p.d, ([x, y]) => [W - x, y]) : undefined,
    line: p.line ? mapPath(p.line, ([x, y]) => [W - x, y]) : undefined,
    dot: p.dot ? [W - p.dot[0], p.dot[1], p.dot[2]] : undefined,
    text: p.text ? {...p.text, x: W - p.text.x - p.text.size * 0.5 * p.text.s.length} : undefined,
  }));

/** A part list as an SVG fragment (previews and the review page; the reel draws the same parts with the pen). */
export const toSvg = (parts: Part[]): string =>
  [...parts]
    .sort((a, b) => a.z - b.z)
    .map((p) => {
      if (p.dot) return `<circle cx="${f2(p.dot[0])}" cy="${f2(p.dot[1])}" r="${f2(p.dot[2])}" fill="${p.fill ?? p.ink ?? INK}"/>`;
      if (p.text) return `<text x="${f2(p.text.x)}" y="${f2(p.text.y)}" font-family="'Patrick Hand', cursive" font-size="${p.text.size}" fill="${p.text.color}">${p.text.s}</text>`;
      if (!p.d) return '';
      const stroke = p.ink === null ? 'none' : p.ink ?? INK;
      const fo = p.fillOpacity != null ? ` fill-opacity="${p.fillOpacity}"` : '';
      if (p.line) {
        return `<path d="${p.d}" fill="${p.fill ?? 'none'}"${fo} stroke="none"/>` +
          `<path d="${p.line}" fill="none" stroke="${stroke}" stroke-width="${p.w ?? LW}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      return `<path d="${p.d}" fill="${p.fill ?? 'none'}"${fo} stroke="${stroke}" stroke-width="${p.w ?? LW}" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join('');
