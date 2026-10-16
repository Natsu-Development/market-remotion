/**
 * The whiteboard panel's timing and geometry, as pure functions — no imports, so scripts/wb/*.mjs can import this file
 * straight into Node (type stripping) and grade a board with the same arithmetic the renderer draws it with.
 *
 * A board is a list of elements in board-local pixels (BOARD is 1000 × 820 inside the 1080 × 1920 frame). Each element
 * belongs to a beat (`at`, default 0) and the elements of a beat are drawn ONE AFTER ANOTHER by one hand, in array
 * order, starting a breath after the beat begins and finishing before the next beat starts — build_boards.py's "serial
 * pen" rule of the whiteboard Introduction film, with the drawing times scaled down to fit the beat when the narration is
 * quick. Everything stays on the board once drawn (`until` lets a later beat take the space back).
 */

/** 790 tall, not the full 820 to the headline's cap: a last row at the very bottom sat 25 px off the headline (test board, 15/10). */
export const BOARD = {x: 40, y: 470, w: 1000, h: 790} as const;

/** The drawing hand (hand-clean.png of ../vox-video-economics, srt-whiteboard-animation's hand with its branding painted out). */
export const HAND = {
  src: 'whiteboard/hand.png',
  /** Source pixels, and where the pen tip sits in them. */
  nat: [1069, 1472] as const,
  tip: [106, 60] as const,
  /** On-screen height (the Introduction's render_scene.py lowered the tool's 493 px hand to 400 for a vertical frame). */
  height: 400,
};
/**
 * Where the hand rests, in FRAME pixels: off the right edge (the hand is ~290 px wide with its pen tip at the
 * top-left corner, so a tip at x 1180 puts all of it outside the 1080 px frame). It slides in and out sideways at the
 * height of the stroke it comes to or leaves from, never down across the headline (director, 16/10: the wrist sat on
 * the headline whenever a beat ended low on the board). `y` is only the fallback before the first stroke is known.
 */
export const PARK = {x: 1180, y: 900} as const;

/** Patrick Hand's average advance per character, in em — measured on the Introduction's boards ("Which dad got rich?" at 100 px spans ~680 px: 0.36 em; Vietnamese with tone marks runs wider). Used only for estimates (hand path, lint). */
export const FONT_ADVANCE = 0.42;
export const LINE_HEIGHT = 1.18;
export const SIZE = {heading: 84, text: 46, bubble: 42, stamp: 56, label: 34} as const;
/** The handwritten caption under a pinned photo (was 26; director 16/10: under the 32 px floor of board text). */
export const PHOTO_CAPTION = 30;

export type WbColor = 'ink' | 'red' | 'blue' | 'green' | 'grey' | 'yellow';
export type Pt = [number, number];
export type Rect = {x: number; y: number; w: number; h: number};

type Common = {
  /** The beat on which the hand draws it (default 0), and the last beat it stays on (default: the scene's end). */
  at?: number;
  until?: number;
  /** Seconds after its beat starts, instead of the serial slot; and a drawing time, instead of the default. */
  start?: number;
  dur?: number;
  color?: WbColor;
  id?: string;
};

export type WbElement = Common & (
  /** A title line across the top, centred, with the red underline of the Introduction's boards. */
  | {kind: 'heading'; text: string; y?: number; size?: number; underline?: boolean}
  /** Handwritten text at a point; `\n` breaks lines. `mark` draws a yellow marker under it, a ring around it, a strike through it or a box around it, after the words. */
  | {kind: 'text'; x: number; y: number; text: string; size?: number; align?: 'left' | 'center' | 'right'; mark?: 'highlight' | 'ring' | 'strike' | 'box'; markColor?: WbColor}
  /** A Tabler outline icon (src/shared/tabler-icons.json, scripts/wb/icons.mjs), drawn stroke by stroke. */
  | {kind: 'icon'; name: string; x: number; y: number; size: number; stroke?: number}
  /**
   * A character, wiped in top to bottom under a hatching hand: one of the chain's CAST (`who` = a role of
   * content/whiteboard/cast.json, `mood` = its face, `pose` = its body; public/whiteboard/cast/<who>-<mood>[-<pose>].svg,
   * composed by scripts/wb/cast.mjs — the same person on every board, their face chosen by what happens to them), or
   * a loose Open Peeps bust by `name` (public/whiteboard/peeps/<name>.svg, 240 × 324) for extras.
   */
  | {kind: 'peep'; who?: string; mood?: string; pose?: string; name?: string; x: number; y: number; h: number; flip?: boolean; dim?: boolean}
  /** A rubber stamp: bordered red capitals that slam in (no hand). */
  | {kind: 'stamp'; x: number; y: number; text: string; size?: number; rot?: number}
  /** A rounded frame; `fill` tints the inside with the marker colour. */
  | {kind: 'box'; x: number; y: number; w: number; h: number; r?: number; dashed?: boolean; fill?: boolean; width?: number}
  /** An arrow from one point to another; `bend` bows it (pixels off the straight line, positive = clockwise). */
  | {kind: 'arrow'; from: Pt; to: Pt; bend?: number; head?: boolean; dashed?: boolean; width?: number}
  /** A free line through points — a price path, a moving average, a trend line; `smooth` rounds the corners. */
  | {kind: 'path'; points: Pt[]; width?: number; smooth?: boolean; dashed?: boolean; fill?: boolean; close?: boolean}
  /** A speech bubble with its words. */
  | {kind: 'bubble'; x: number; y: number; w: number; h: number; text: string; tail?: 'left' | 'right' | 'bottom' | 'top'; size?: number}
  /**
   * A photograph (FireAnt / the terminal, public/shots/…) pinned to the board on a paper card with tape; `crop` in
   * fractions of the photo as ImagePanel takes it; marks (`annotations`, ImagePanel's kinds, fractions of the photo)
   * draw themselves after the photo lands.
   */
  | {kind: 'photo'; src: string; x: number; y: number; w: number; h: number; crop?: Rect; masks?: Rect[]; rot?: number; caption?: string; annotations?: unknown[]}
);

export type WbKind = WbElement['kind'];
export const KINDS: WbKind[] = ['heading', 'text', 'icon', 'peep', 'stamp', 'box', 'arrow', 'path', 'bubble', 'photo'];

type PeepEl = Extract<WbElement, {kind: 'peep'}>;
/** The cast busts' width ÷ height (Open Peeps' Effigy viewBox, scripts/wb/cast.mjs); the loose busts are 240 × 324. */
export const CAST_RATIO = 940.2702702702704 / 1130.5875;
export const peepRatio = (e: PeepEl): number => (e.who ? CAST_RATIO : 240 / 324);
/** The file under public/ a peep element draws. */
/** The same cast member drawn again on the same spot: a change of face (sad → fear), not two things on top of each other. */
export const isFaceSwap = (a: WbElement, b: WbElement): boolean =>
  a.kind === 'peep' && b.kind === 'peep' && !!a.who && a.who === b.who && a.x === b.x && a.y === b.y && a.h === b.h;
export const peepSrc = (e: PeepEl): string =>
  e.who ? `whiteboard/cast/${e.who}-${e.mood ?? 'calm'}${e.pose && e.pose !== 'stand' ? `-${e.pose}` : ''}.svg` : `whiteboard/peeps/${e.name}.svg`;
export const COLORS_WB: WbColor[] = ['ink', 'red', 'blue', 'green', 'grey', 'yellow'];

/**
 * Breath after a beat starts before the pen lands; room left before the next beat; the scene's own head and tail.
 *
 * The hand's rests (director 16/10, both batches: the hand idled over a character or the beat's key label while the
 * next headline came in, because it only left the frame after pauses over 1.4 s):
 * - at every BEAT CHANGE it leaves the frame (`leaveAtBeat` s, sideways off the right edge) and comes back for the next
 *   beat's first stroke; a beat's drawing ends `beforeNextBeat` s before the next beat, so the hand is gone before the
 *   headline turns (the review page's beat still is 3 frames before the beat);
 * - inside a beat it glides from stroke to stroke, and leaves only for a pause longer than `parkAfter`.
 */
export const PACE = {firstBeatLeadIn: 0.7, beatLeadIn: 0.2, beforeNextBeat: 0.35, beforeSceneEnd: 0.7, gap: 0.08, travel: 0.14, travelFromPark: 0.3, minScale: 0.45, parkAfter: 0.8, leaveAtBeat: 0.22} as const;

export const textLines = (t: string): string[] => String(t ?? '').split('\n');
export const lineWidth = (line: string, size: number): number => line.length * size * FONT_ADVANCE;
export const textWidth = (t: string, size: number): number => Math.max(0, ...textLines(t).map((l) => lineWidth(l, size)));
export const textHeight = (t: string, size: number): number => textLines(t).length * size * LINE_HEIGHT;

const dist = (a: Pt, b: Pt): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const pathLength = (pts: Pt[]): number => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0);

/** The point `bend` pixels off the midpoint of from→to, perpendicular, for the arrow's quadratic control point. */
export const arrowControl = (from: Pt, to: Pt, bend = 0): Pt => {
  const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
  const L = dist(from, to) || 1;
  const nx = -(to[1] - from[1]) / L, ny = (to[0] - from[0]) / L;
  // the control point sits twice as far out as the curve's apex
  return [mx + nx * bend * 2, my + ny * bend * 2];
};

/** Samples of a quadratic bezier. */
export const quadPoints = (from: Pt, ctrl: Pt, to: Pt, n = 12): Pt[] => {
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    out.push([a * from[0] + b * ctrl[0] + c * to[0], a * from[1] + b * ctrl[1] + c * to[1]]);
  }
  return out;
};

/** Catmull-Rom through the points, as cubic bezier segments (an SVG `d`), for `smooth` paths. */
export const smoothPath = (pts: Pt[], close = false): string => {
  if (pts.length < 2) return '';
  const p = close ? [...pts, pts[0]] : pts;
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return close ? d + ' Z' : d;
};
export const polyPath = (pts: Pt[], close = false): string => (pts.length ? `M${pts.map((p) => `${p[0]},${p[1]}`).join(' L')}${close ? ' Z' : ''}` : '');

/** The box an element covers (board-local), for the lint's bounds and overlap checks and the hand's hatching. */
export const boxOf = (e: WbElement): Rect => {
  switch (e.kind) {
    case 'heading': {
      const size = e.size ?? SIZE.heading;
      const w = textWidth(e.text, size);
      const y = e.y ?? 60;
      return {x: BOARD.w / 2 - w / 2, y, w, h: textHeight(e.text, size) + (e.underline === false ? 0 : 26)};
    }
    case 'text': {
      const size = e.size ?? SIZE.text;
      const w = textWidth(e.text, size);
      const x = e.align === 'center' ? e.x - w / 2 : e.align === 'right' ? e.x - w : e.x;
      const pad = e.mark === 'ring' ? 18 : e.mark === 'box' ? 12 : 0;
      return {x: x - pad, y: e.y - pad, w: w + 2 * pad, h: textHeight(e.text, size) + 2 * pad};
    }
    case 'icon':
      return {x: e.x, y: e.y, w: e.size, h: e.size};
    case 'peep':
      return {x: e.x, y: e.y, w: e.h * peepRatio(e), h: e.h};
    case 'stamp': {
      const size = e.size ?? SIZE.stamp;
      return {x: e.x, y: e.y, w: lineWidth(e.text, size) * 1.1 + 40, h: size * 1.25 + 12};
    }
    case 'box':
      return {x: e.x, y: e.y, w: e.w, h: e.h};
    case 'arrow': {
      const c = arrowControl(e.from, e.to, e.bend ?? 0);
      const xs = [e.from[0], e.to[0], (e.from[0] + c[0] + e.to[0]) / 3], ys = [e.from[1], e.to[1], (e.from[1] + c[1] + e.to[1]) / 3];
      const x = Math.min(...xs), y = Math.min(...ys);
      return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y};
    }
    case 'path': {
      const xs = e.points.map((p) => p[0]), ys = e.points.map((p) => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys);
      return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y};
    }
    case 'bubble':
      return {x: e.x, y: e.y, w: e.w, h: e.h + (e.tail === 'bottom' ? 28 : 0)};
    case 'photo':
      // the card, plus the caption line written under it
      return {x: e.x - 12, y: e.y - 12, w: e.w + 24, h: e.h + 24 + (e.caption ? Math.round(PHOTO_CAPTION * 1.15) + 2 : 0)};
  }
};

/** Elements that only strike through space (lines, arrows) may cross others; solid things may not overlap. */
export const isSolid = (e: WbElement): boolean => !(e.kind === 'arrow' || e.kind === 'path' || (e.kind === 'box' && !e.fill));

/** Seconds a hand needs for an element, before the beat squeezes it. */
export const defaultDur = (e: WbElement): number => {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const perim = (r: Rect) => 2 * (r.w + r.h);
  switch (e.kind) {
    case 'heading':
      return clamp(0.028 * e.text.length, 0.6, 1.6) + (e.underline === false ? 0 : 0.3);
    case 'text':
      return clamp(0.026 * e.text.replace(/\n/g, '').length, 0.3, 1.8) + (e.mark ? (e.mark === 'highlight' ? 0.3 : 0.4) : 0);
    case 'icon':
      return 0.45;
    case 'peep':
      return 0.7;
    case 'stamp':
      return 0.3;
    case 'box':
      return clamp(perim(boxOf(e)) / 1100, 0.4, 1.0);
    case 'arrow':
      return clamp(pathLength(quadPoints(e.from, arrowControl(e.from, e.to, e.bend ?? 0), e.to)) / 650, 0.35, 0.9) + (e.head === false ? 0 : 0.12);
    case 'path':
      return clamp(pathLength(e.points) / 600, 0.5, 1.8);
    case 'bubble':
      return 0.45 + clamp(0.026 * e.text.replace(/\n/g, '').length, 0.3, 1.4);
    case 'photo':
      return 0.5 + 0.35 * ((e.annotations as unknown[] | undefined)?.length ?? 0);
  }
};

/** Whether the hand draws it (a stamp slams, a photo drops). */
export const handDraws = (e: WbElement): boolean => e.kind !== 'stamp' && e.kind !== 'photo';

/**
 * Where the pen goes while an element draws, board-local, in drawing order; the component passes measured text
 * widths so the pen matches the reveal exactly, the lint uses the estimate.
 */
export const penPath = (e: WbElement, measured?: {widths?: number[]}): Pt[] | null => {
  const wobble = (pts: Pt[], amp = 5): Pt[] => pts.map((p, i) => [p[0], p[1] + (i % 2 ? amp : -amp)]);
  const writeLines = (x0: (w: number) => number, y0: number, text: string, size: number): Pt[] => {
    const out: Pt[] = [];
    textLines(text).forEach((line, i) => {
      const w = measured?.widths?.[i] ?? lineWidth(line, size);
      const y = y0 + i * size * LINE_HEIGHT + size * 0.66;
      const xs = x0(w);
      const n = Math.max(2, Math.round(w / 34));
      for (let k = 0; k <= n; k++) out.push([xs + (w * k) / n, y + (k % 2 ? -5 : 4)]);
    });
    return out;
  };
  const hatch = (r: Rect, rows: number): Pt[] => {
    const out: Pt[] = [];
    for (let k = 0; k < rows; k++) {
      const y = r.y + (r.h * (k + 0.5)) / rows;
      const a: Pt = [r.x + r.w * 0.12, y], b: Pt = [r.x + r.w * 0.88, y + 6];
      out.push(...(k % 2 ? [b, a] : [a, b]));
    }
    return out;
  };
  switch (e.kind) {
    case 'heading': {
      const size = e.size ?? SIZE.heading;
      const y = e.y ?? 60;
      const pts = writeLines((w) => BOARD.w / 2 - w / 2, y, e.text, size);
      if (e.underline !== false) {
        const w = measured?.widths?.[0] ?? textWidth(e.text, size);
        const uy = y + textHeight(e.text, size) + 10;
        pts.push([BOARD.w / 2 - w * 0.45, uy], [BOARD.w / 2, uy - 6], [BOARD.w / 2 + w * 0.45, uy - 2]);
      }
      return pts;
    }
    case 'text': {
      const size = e.size ?? SIZE.text;
      const pts = writeLines((w) => (e.align === 'center' ? e.x - w / 2 : e.align === 'right' ? e.x - w : e.x), e.y, e.text, size);
      if (e.mark) {
        const b = boxOf(e);
        if (e.mark === 'ring') {
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
          for (let a = -100; a <= 260; a += 30) pts.push([cx + (b.w / 2) * Math.sin((a * Math.PI) / 180), cy - (b.h / 2) * Math.cos((a * Math.PI) / 180)]);
        } else if (e.mark === 'box') {
          pts.push([b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y]);
        } else {
          const y = e.mark === 'strike' ? b.y + b.h * 0.55 : b.y + b.h * 0.7;
          pts.push(...wobble([[b.x - 4, y], [b.x + b.w * 0.5, y], [b.x + b.w + 4, y]], 3));
        }
      }
      return pts;
    }
    case 'icon':
      return hatch(boxOf(e), e.size > 110 ? 3 : 2);
    case 'peep':
      return hatch(boxOf(e), 4);
    case 'box': {
      const r = e.r ?? 16;
      return [[e.x + r, e.y], [e.x + e.w - r, e.y], [e.x + e.w, e.y + r], [e.x + e.w, e.y + e.h - r], [e.x + e.w - r, e.y + e.h], [e.x + r, e.y + e.h], [e.x, e.y + e.h - r], [e.x, e.y + r], [e.x + r, e.y]];
    }
    case 'arrow': {
      const pts = quadPoints(e.from, arrowControl(e.from, e.to, e.bend ?? 0), e.to);
      if (e.head !== false) {
        const [hx, hy] = e.to, [px, py] = pts[pts.length - 2];
        const ang = Math.atan2(hy - py, hx - px), L = 22;
        pts.push([hx - L * Math.cos(ang - 0.5), hy - L * Math.sin(ang - 0.5)], [hx, hy], [hx - L * Math.cos(ang + 0.5), hy - L * Math.sin(ang + 0.5)]);
      }
      return pts;
    }
    case 'path':
      return e.close ? [...e.points, e.points[0]] : e.points;
    case 'bubble': {
      const r = 24;
      const pts: Pt[] = [[e.x + r, e.y], [e.x + e.w - r, e.y], [e.x + e.w, e.y + r], [e.x + e.w, e.y + e.h - r], [e.x + e.w - r, e.y + e.h], [e.x + r, e.y + e.h], [e.x, e.y + e.h - r], [e.x, e.y + r], [e.x + r, e.y]];
      const size = e.size ?? SIZE.bubble;
      const lines = textLines(e.text);
      const th = lines.length * size * LINE_HEIGHT;
      const y0 = e.y + (e.h - th) / 2;
      pts.push(...writeLines((w) => e.x + e.w / 2 - w / 2, y0, e.text, size));
      return pts;
    }
    default:
      return null;
  }
};

/** Split a drawing's progress: the first `share` of it goes to the words, the rest to the mark (ring, strike, box, highlight). */
export const markShare = (e: WbElement): number => (e.kind === 'text' && e.mark ? (e.mark === 'highlight' ? 0.72 : 0.68) : 1);

export type Item = {
  i: number;
  beat: number;
  t0: number;
  t1: number;
  hand: boolean;
  /** Board-local pen path, estimated (the component recomputes it with measured text). */
  path: Pt[] | null;
};
export type Window = {beat: number; start: number; end: number; drawEnd: number; overflow: number; count: number};

/**
 * When every element draws: per beat, the serial pen over the beat's window, squeezed (down to PACE.minScale of the
 * default times) when the narration is quicker than the hand. `beatsAt` and `duration` in seconds.
 */
export const schedule = (elements: WbElement[], beatsAt: number[], duration: number): {items: Item[]; windows: Window[]} => {
  const items: Item[] = [];
  const windows: Window[] = [];
  const nb = Math.max(1, beatsAt.length);
  for (let k = 0; k < nb; k++) {
    const beatAt = beatsAt[k] ?? 0;
    const start = beatAt + (k === 0 ? PACE.firstBeatLeadIn : PACE.beatLeadIn);
    const end = k + 1 < nb ? beatsAt[k + 1] - PACE.beforeNextBeat : duration - PACE.beforeSceneEnd;
    const idx = elements.map((e, i) => [e, i] as const).filter(([e]) => (e.at ?? 0) === k);
    if (!idx.length) { windows.push({beat: k, start, end, drawEnd: start, overflow: 0, count: 0}); continue; }
    const lay = (scale: number) => {
      const out: Item[] = [];
      let t = start;
      let prevHand = false;
      for (const [e, i] of idx) {
        const hand = handDraws(e);
        if (e.start != null) t = Math.max(t, beatAt + e.start);
        const travel = hand ? (prevHand ? PACE.travel : PACE.travelFromPark) * scale : 0;
        const t0 = t + travel;
        const dur = (e.dur ?? defaultDur(e) * scale);
        const t1 = t0 + dur;
        out.push({i, beat: k, t0, t1, hand, path: hand ? penPath(e) : null});
        t = t1 + PACE.gap * scale;
        prevHand = hand;
      }
      return out;
    };
    let laid = lay(1);
    let drawEnd = laid[laid.length - 1].t1;
    if (drawEnd > end) {
      const fixed = idx.reduce((s, [e]) => s + (e.dur ?? 0), 0);
      const flexible = drawEnd - start - fixed;
      const room = end - start - fixed;
      const scale = Math.max(PACE.minScale, flexible > 0 ? room / flexible : 1);
      laid = lay(scale);
      drawEnd = laid[laid.length - 1].t1;
    }
    windows.push({beat: k, start, end, drawEnd, overflow: Math.max(0, drawEnd - end), count: idx.length});
    items.push(...laid);
  }
  return {items, windows};
};

export const progressOf = (it: Item, t: number): number => (it.t1 <= it.t0 ? (t >= it.t1 ? 1 : 0) : Math.max(0, Math.min(1, (t - it.t0) / (it.t1 - it.t0))));

/** The point a fraction `p` along a polyline, by arc length. */
export const pointAlong = (pts: Pt[], p: number): Pt => {
  if (!pts.length) return [0, 0];
  if (pts.length === 1 || p <= 0) return pts[0];
  const total = pathLength(pts);
  if (total <= 0 || p >= 1) return pts[pts.length - 1];
  let left = p * total;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]);
    if (left <= d) {
      const u = d ? left / d : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
    }
    left -= d;
  }
  return pts[pts.length - 1];
};

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u));
const lerp = (a: Pt, b: Pt, u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];

/**
 * Where the pen tip is at `t` (seconds into the scene), in FRAME pixels, or null when the hand is parked off-frame.
 * Between two strokes the hand eases from one to the next; across a long gap it parks and comes back; it arrives from
 * the park before the first stroke and leaves after the last. `paths` lets the component pass measured pen paths.
 */
export const handAt = (items: Item[], t: number, paths?: (Pt[] | null)[]): {x: number; y: number; drawing: boolean} | null => {
  const strokes = items.filter((it) => it.hand && (paths ? paths[it.i] : it.path)?.length);
  if (!strokes.length) return null;
  const pathOf = (it: Item): Pt[] => (paths ? paths[it.i] : it.path) as Pt[];
  const toFrame = (p: Pt, drawing: boolean) => ({x: p[0] + BOARD.x, y: p[1] + BOARD.y, drawing});
  /** The parking spot beside a point: off the right edge, at that point's height. */
  const parkBy = (p: Pt): Pt => [PARK.x - BOARD.x, p[1]];
  const first = strokes[0], last = strokes[strokes.length - 1];
  const arrive = PACE.travelFromPark;
  if (t < first.t0 - arrive) return null;
  if (t < first.t0) { const b = pathOf(first)[0]; return toFrame(lerp(parkBy(b), b, ease((t - (first.t0 - arrive)) / arrive)), false); }
  for (let k = 0; k < strokes.length; k++) {
    const it = strokes[k];
    const path = pathOf(it);
    if (t <= it.t1) return toFrame(pointAlong(path, progressOf(it, t)), true);
    const next = strokes[k + 1];
    if (!next) break;
    if (t < next.t0) {
      const gap = next.t0 - it.t1;
      const a = path[path.length - 1], b = pathOf(next)[0];
      const newBeat = next.beat !== it.beat;
      const leave = newBeat ? PACE.leaveAtBeat : 0.35, back = PACE.travelFromPark;
      // between beats it always leaves when there is time to go and come back; inside a beat only after a long pause
      const parks = newBeat ? gap >= leave + back : gap > PACE.parkAfter;
      if (!parks) return toFrame(lerp(a, b, ease((t - it.t1) / gap)), false);
      if (t < it.t1 + leave) return toFrame(lerp(a, parkBy(a), ease((t - it.t1) / leave)), false);
      if (t > next.t0 - back) return toFrame(lerp(parkBy(b), b, ease((t - (next.t0 - back)) / back)), false);
      return null;
    }
  }
  const leave = 0.3;
  if (t < last.t1 + leave) {
    const path = pathOf(last);
    const a = path[path.length - 1];
    return toFrame(lerp(a, parkBy(a), ease((t - last.t1) / leave)), false);
  }
  return null;
};
