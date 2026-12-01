/**
 * Pen geometry for the vox edition (branch whiteboard-vox, user 2026-10-22: the latest vox-video-economics drawing).
 * Pure functions, no imports, so scripts can grade a board with the same arithmetic the renderer draws with.
 *
 * The timing model is ported from ../vox-video-economics/natural-test/engine/geom.py (`timing`, `travel`): a pen moves
 * at V0 px/s on a straight run, slows on curves by the power law v ~ (1 + k·RC)^(-1/3), and eases in and out over the
 * first and last RAMP px, so a stroke's ink front and the pen tip share one time table.
 */

export type Pt = [number, number];

/** Top speed (frame px/s), curvature scale (px), slow-in/out length (px), the shortest pen-down (s). */
export const PEN = {V0: 1500, RC: 40, RAMP: 28, MIN_STROKE: 0.02} as const;

export const dist = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

export const cumlen = (pts: Pt[]): number[] => {
  const out = [0];
  for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + dist(pts[i - 1], pts[i]));
  return out;
};

export const length = (pts: Pt[]): number => (pts.length < 2 ? 0 : cumlen(pts)[pts.length - 1]);

/** n + 1 points evenly spaced by arc length. */
export const resample = (pts: Pt[], n: number): Pt[] => {
  if (pts.length < 2) return pts.slice();
  const s = cumlen(pts);
  const L = s[s.length - 1];
  const out: Pt[] = [];
  let j = 0;
  for (let k = 0; k <= n; k++) {
    const t = (L * k) / n;
    while (j < s.length - 2 && s[j + 1] < t) j++;
    const seg = s[j + 1] - s[j] || 1;
    const u = Math.max(0, Math.min(1, (t - s[j]) / seg));
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
  }
  return out;
};

const sstep = (a: number, b: number, x: number): number => {
  if (b <= a) return 1;
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Natural duration of one pen-down along `pts` (seconds) and the time fraction (0..1) at which each point is reached.
 * Same arithmetic as geom.timing of the reference.
 */
export const timing = (pts: Pt[], v0: number = PEN.V0, ramp: number = PEN.RAMP): {T: number; taus: number[]} => {
  const s = cumlen(pts);
  const L = s[s.length - 1] ?? 0;
  if (L < 1) return {T: PEN.MIN_STROKE, taus: pts.map((_, i) => (i === pts.length - 1 ? 1 : 0))};
  const n = Math.max(4, Math.floor(L / 2));
  const rs = resample(pts, n);
  const ds = L / n;
  const k = new Array(n + 1).fill(0);
  for (let i = 1; i < n; i++) {
    const a1 = Math.atan2(rs[i][1] - rs[i - 1][1], rs[i][0] - rs[i - 1][0]);
    const a2 = Math.atan2(rs[i + 1][1] - rs[i][1], rs[i + 1][0] - rs[i][0]);
    let da = Math.abs(a2 - a1);
    if (da > Math.PI) da = 2 * Math.PI - da;
    k[i] = da / ds;
  }
  const w = 4;
  const ks: number[] = [];
  for (let i = 0; i <= n; i++) {
    const lo = Math.max(0, i - w), hi = Math.min(n, i + w);
    let sum = 0;
    for (let j = lo; j <= hi; j++) sum += k[j];
    ks.push(sum / (hi - lo + 1));
  }
  const a = Math.min(0.22 * L, ramp);
  let t = 0;
  const T = [0];
  for (let i = 0; i < n; i++) {
    const sm = (i + 0.5) * ds;
    const kk = (ks[i] + ks[i + 1]) / 2;
    const v = v0 * Math.pow(1 + kk * PEN.RC, -1 / 3) * (0.35 + 0.65 * sstep(0, a, sm) * sstep(0, a, L - sm));
    t += ds / v;
    T.push(t);
  }
  const total = Math.max(PEN.MIN_STROKE, t);
  const taus = s.map((si) => {
    const x = si / ds;
    const i = Math.min(n - 1, Math.floor(x));
    const u = x - i;
    return Math.min(1, (T[i] + (T[i + 1] - T[i]) * u) / t);
  });
  taus[0] = 0;
  taus[taus.length - 1] = 1;
  return {T: total, taus};
};

/** Seconds for a pen-up hop of d px; k < 1 for the small practised hops of handwriting. */
export const travel = (d: number, k = 1): number => Math.min(0.42, Math.max(0.02, k * (0.03 + d / 2600)));

/** Arc length drawn at time fraction u of a stroke, from its per-point time fractions. */
export const lengthAt = (s: number[], taus: number[], u: number): number => {
  if (u <= 0) return 0;
  if (u >= 1) return s[s.length - 1];
  let i = 1;
  while (i < taus.length - 1 && taus[i] < u) i++;
  const t0 = taus[i - 1], t1 = taus[i];
  const f = t1 > t0 ? (u - t0) / (t1 - t0) : 1;
  return s[i - 1] + (s[i] - s[i - 1]) * f;
};

/** The point at arc length `at` along pts. */
export const pointAtLength = (pts: Pt[], s: number[], at: number): Pt => {
  if (!pts.length) return [0, 0];
  if (at <= 0) return pts[0];
  const L = s[s.length - 1];
  if (at >= L) return pts[pts.length - 1];
  let i = 1;
  while (i < s.length - 1 && s[i] < at) i++;
  const seg = s[i] - s[i - 1] || 1;
  const u = (at - s[i - 1]) / seg;
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
};

// ---------------------------------------------------------------- shapes as strokes

/** A small deterministic wobble so ruled shapes look hand-drawn (seeded, no Math.random). */
const rnd = (seed: number) => {
  let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return () => {
    x = Math.sin(x * 12.9898 + 78.233) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  };
};

/** A straight line drawn by hand: a slight bow. */
export const line = (a: Pt, b: Pt, seed = 0, bow = 0.012): Pt[] => {
  const r = rnd(seed);
  const n = Math.max(2, Math.round(dist(a, b) / 18));
  const nx = -(b[1] - a[1]), ny = b[0] - a[0];
  const L = Math.hypot(nx, ny) || 1;
  const amp = bow * dist(a, b) * r();
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const s = Math.sin(Math.PI * u) * amp;
    out.push([a[0] + (b[0] - a[0]) * u + (nx / L) * s, a[1] + (b[1] - a[1]) * u + (ny / L) * s]);
  }
  return out;
};

/** A rounded box as ONE pen-down from the top-left corner round clockwise, overshooting the start a little. */
export const rbox = (x: number, y: number, w: number, h: number, r = 16, seed = 0): Pt[] => {
  r = Math.max(2, Math.min(r, w / 2, h / 2));
  const out: Pt[] = [];
  const arc = (cx: number, cy: number, a0: number, a1: number) => {
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  const q = Math.PI / 2;
  out.push([x + r, y]);
  out.push([x + w - r, y]);
  arc(x + w - r, y + r, -q, 0);
  out.push([x + w, y + h - r]);
  arc(x + w - r, y + h - r, 0, q);
  out.push([x + r, y + h]);
  arc(x + r, y + h - r, q, 2 * q);
  out.push([x, y + r]);
  arc(x + r, y + r, 2 * q, 3 * q);
  out.push([x + r + Math.min(14, w * 0.08), y + 1.5]);
  const r2 = rnd(seed + 7);
  return out.map(([px, py], i) => [px + (i % 3 === 0 ? r2() * 0.8 : 0), py + (i % 3 === 1 ? r2() * 0.8 : 0)]);
};

/** An ellipse as one pen-down starting at about 11 o'clock and closing past the start. */
export const ring = (cx: number, cy: number, rx: number, ry: number, seed = 0): Pt[] => {
  const r = rnd(seed);
  const out: Pt[] = [];
  const start = (-115 * Math.PI) / 180, sweep = (385 * Math.PI) / 180;
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = start + (sweep * i) / n;
    const wob = 1 + 0.025 * r();
    out.push([cx + rx * wob * Math.cos(a), cy + ry * wob * Math.sin(a)]);
  }
  return out;
};

/** Quadratic bezier samples. */
export const quad = (a: Pt, c: Pt, b: Pt, n = 16): Pt[] => {
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n, p = (1 - u) * (1 - u), q = 2 * u * (1 - u), s = u * u;
    out.push([p * a[0] + q * c[0] + s * b[0], p * a[1] + q * c[1] + s * b[1]]);
  }
  return out;
};

/** Catmull-Rom through the points, sampled (for `smooth` paths). */
export const catmull = (pts: Pt[], close = false, per = 8): Pt[] => {
  if (pts.length < 3) return pts.slice();
  const p = close ? [...pts, pts[0]] : pts;
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? (close ? p[p.length - 2] : p[i]), p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? (close ? p[1] : p2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
};

/** The two barbs of an arrow head at `tip`, pointing along from→tip. */
export const arrowHead = (from: Pt, tip: Pt, L = 26, spread = 0.5): Pt[][] => {
  const ang = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  const a: Pt = [tip[0] - L * Math.cos(ang - spread), tip[1] - L * Math.sin(ang - spread)];
  const b: Pt = [tip[0] - L * Math.cos(ang + spread), tip[1] - L * Math.sin(ang + spread)];
  return [[a, tip], [tip, b]];
};

/** Zig-zag fill strokes across a box, for a marker highlight or a coloured-in area. */
export const scribble = (x0: number, y0: number, x1: number, y1: number, spacing = 14): Pt[] => {
  const out: Pt[] = [];
  const rows = Math.max(1, Math.round((y1 - y0) / spacing));
  for (let i = 0; i <= rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows;
    out.push(i % 2 ? [x1, y] : [x0, y]);
  }
  return out;
};

// ---------------------------------------------------------------- SVG path → polylines (Tabler icons)

/** Flattens an SVG path `d` (M L H V C S Q T A Z, absolute and relative) into polylines, one per subpath. */
export const flattenPath = (d: string, step = 1.2): Pt[][] => {
  const toks = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  let x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lqx = 0, lqy = 0;
  let cmd = '';
  let i = 0;
  const num = () => parseFloat(toks[i++]);
  const push = (p: Pt) => cur.push(p);
  const flush = () => { if (cur.length > 1) out.push(cur); cur = []; };
  const cubic = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
    const n = Math.max(4, Math.ceil(Math.hypot(ex - x, ey - y) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, mt = 1 - t;
      push([mt * mt * mt * x + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * ex, mt * mt * mt * y + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * ey]);
    }
  };
  const quadTo = (x1: number, y1: number, ex: number, ey: number) => {
    const n = Math.max(4, Math.ceil(Math.hypot(ex - x, ey - y) / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n, mt = 1 - t;
      push([mt * mt * x + 2 * mt * t * x1 + t * t * ex, mt * mt * y + 2 * mt * t * y1 + t * t * ey]);
    }
  };
  const arcTo = (rx: number, ry: number, phi: number, large: number, sweep: number, ex: number, ey: number) => {
    // endpoint → centre parametrisation (SVG spec F.6.5)
    if (rx === 0 || ry === 0) { push([ex, ey]); return; }
    const p = (phi * Math.PI) / 180, cp = Math.cos(p), spp = Math.sin(p);
    const dx = (x - ex) / 2, dy = (y - ey) / 2;
    const x1p = cp * dx + spp * dy, y1p = -spp * dx + cp * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
    if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const sgn = large === sweep ? -1 : 1;
    const num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
    const co = sgn * Math.sqrt(Math.max(0, num2 / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
    const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
    const cx = cp * cxp - spp * cyp + (x + ex) / 2, cy = spp * cxp + cp * cyp + (y + ey) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => {
      const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      return a;
    };
    const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
    let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dth > 0) dth -= 2 * Math.PI;
    if (sweep && dth < 0) dth += 2 * Math.PI;
    const n = Math.max(6, Math.ceil((Math.abs(dth) * Math.max(rx, ry)) / step));
    for (let k = 1; k <= n; k++) {
      const th = th1 + (dth * k) / n;
      push([cx + rx * Math.cos(th) * cp - ry * Math.sin(th) * spp, cy + rx * Math.cos(th) * spp + ry * Math.sin(th) * cp]);
    }
  };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    switch (C) {
      case 'M': {
        flush();
        x = ox + num(); y = oy + num(); sx = x; sy = y; push([x, y]);
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'L': { x = ox + num(); y = oy + num(); push([x, y]); break; }
      case 'H': { x = (rel ? x : 0) + num(); push([x, y]); break; }
      case 'V': { y = (rel ? y : 0) + num(); push([x, y]); break; }
      case 'C': {
        const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num(), ex = ox + num(), ey = oy + num();
        cubic(x1, y1, x2, y2, ex, ey); lcx = x2; lcy = y2; x = ex; y = ey; break;
      }
      case 'S': {
        const x1 = 2 * x - lcx, y1 = 2 * y - lcy, x2 = ox + num(), y2 = oy + num(), ex = ox + num(), ey = oy + num();
        cubic(x1, y1, x2, y2, ex, ey); lcx = x2; lcy = y2; x = ex; y = ey; break;
      }
      case 'Q': {
        const x1 = ox + num(), y1 = oy + num(), ex = ox + num(), ey = oy + num();
        quadTo(x1, y1, ex, ey); lqx = x1; lqy = y1; x = ex; y = ey; break;
      }
      case 'T': {
        const x1 = 2 * x - lqx, y1 = 2 * y - lqy, ex = ox + num(), ey = oy + num();
        quadTo(x1, y1, ex, ey); lqx = x1; lqy = y1; x = ex; y = ey; break;
      }
      case 'A': {
        const rx = num(), ry = num(), phi = num(), large = num(), sweep = num(), ex = ox + num(), ey = oy + num();
        arcTo(rx, ry, phi, large, sweep, ex, ey); x = ex; y = ey; break;
      }
      case 'Z': { push([sx, sy]); x = sx; y = sy; flush(); break; }
      default: i++;
    }
    if (C !== 'C' && C !== 'S') { lcx = x; lcy = y; }
    if (C !== 'Q' && C !== 'T') { lqx = x; lqy = y; }
  }
  flush();
  return out;
};
