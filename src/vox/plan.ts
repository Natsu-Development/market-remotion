/**
 * The vox edition's plan (branch whiteboard-vox, user 2026-10-22): one long wall instead of a board per scene, every
 * element drawn as pen strokes with the reference repo's natural pace, the camera gliding from scene to scene, and the
 * hand's position at any time. Pure: no React, no Remotion, so scripts/vox/lint.mjs can grade a reel with the same
 * arithmetic the renderer draws with.
 *
 * Inputs are the whiteboard reel's content (content/wb-*.json, unchanged: narration, voice, beats, board elements), the
 * handwriting stroke set (src/vox/glyphs.json, Patrick Hand with every Vietnamese letter), the cast (src/vox/cast.json,
 * Draw Things characters traced into pen strokes) and the Tabler icons.
 */
import {arrowHead, catmull, cumlen, dist, flattenPath, length, lengthAt, line, pointAtLength, quad, rbox, ring, timing, travel, type Pt} from './geom.ts';

// ---------------------------------------------------------------- layout of a view and of the wall

export const FRAME = {w: 1080, h: 1920} as const;
/** Where the old 1000 × 790 board sits inside a view (its heading moves up to the view's title). */
export const BOARD_IN_VIEW = {x: 40, y: 312} as const;
/** The view's title: left edge, top of the line box, size. */
export const TITLE = {x: 64, y: 256, size: 92} as const;
/** The small series label above the title. */
export const LABEL = {x: 66, y: 210} as const;
/** Gap between views on the wall, and the camera's glide. */
export const WALL = {gap: 140, glide: 0.9} as const;

/** The wall position of view i: a two-column snake (right, down, left, down …), so moves alternate across and down. */
export const viewOrigin = (i: number): Pt => {
  const row = Math.floor(i / 2);
  const inRow = i % 2;
  const col = row % 2 === 0 ? inRow : 1 - inRow;
  return [col * (FRAME.w + WALL.gap), row * (FRAME.h + WALL.gap)];
};

// ---------------------------------------------------------------- pacing

export const VPACE = {
  /** The first stroke of a scene waits for the camera to land. */
  firstBeatLeadIn: 0.75,
  beatLeadIn: 0.2,
  beforeNextBeat: 0.35,
  beforeSceneEnd: 0.75,
  /** An element may be drawn at most this much faster than its natural pace before the beat overflows. */
  maxSpeedUp: 3.6,
  /** Hops between strokes: handwriting is practised (small k); drawings hop like the reference. */
  hopText: 0.45,
  hopDraw: 0.8,
  /** A figure's strokes are short and close together (the traced Draw Things cast has 40–90): small, practised hops. */
  hopFigure: 0.4,
  dwell: 0.012,
  /** Leaving the frame and coming back. */
  leave: 0.22,
  enter: 0.3,
  /** Inside a beat the hand leaves only for a pause longer than this. */
  parkAfter: 0.8,
  /** Fills and tints fade in after their strokes. */
  fill: 0.22,
} as const;

/**
 * How fast the pen moves for each kind of mark (px/s at full speed). Words are written much quicker than shapes are
 * ruled: the reference plays its Tegaki handwriting 5× faster than Tegaki's own pace for a whiteboard film.
 */
export const SPEED = {text: 2800, title: 3400, shape: 1600, figure: 2700} as const;

// ---------------------------------------------------------------- colours of the vox edition

export const INKS: Record<string, string> = {
  ink: '#1C1C1E',
  red: '#D7372F',
  blue: '#2F5BD3',
  green: '#2E8B57',
  grey: '#6B6E75',
  yellow: '#FFD84A',
};
export const inkOf = (c?: string): string => INKS[c ?? 'ink'] ?? INKS.ink;

// ---------------------------------------------------------------- inputs

export type GlyphSet = {
  font: string;
  size: number;
  ascent: number;
  descent: number;
  glyphs: Record<string, {adv: number; w: number; strokes: {pts: Pt[]}[]}>;
};

export type StrokeFile = {w: number; h: number; pen: number; strokes: {pts: Pt[]; w: number}[]; fills: {pts: Pt[]; holes?: Pt[][]; color?: string}[]};
/** A drawing's flat colours: closed regions of its line art with the colour Draw Things gave them (scripts/vox/natural). */
export type ColorFile = {w: number; h: number; fills: {pts: Pt[]; holes?: Pt[][]; color: string}[]};
export type CastMember = {
  height: number;
  /** base pose: the stable lines and one face per emotion (calm = the master's own face); other poses whole. */
  base: {w: number; h: number; stable: StrokeFile; faces: Record<string, StrokeFile>; zone: [number, number, number, number]; color?: ColorFile};
  poses: Record<string, StrokeFile & {color?: ColorFile}>;
};

/**
 * Which way each cast member's drawings face (their cards: the trader turned slightly right, the crowd member slightly
 * left). User 2026-10-22: two characters on one screen face each other — a figure on the left half of the board turns
 * to face right, one on the right half to face left; one alone faces the board's middle.
 */
export const CAST_FACING: Record<string, 'left' | 'right'> = {trader: 'right', 'crowd-a': 'left'};
export type CastSet = Record<string, CastMember>;

type BoardEl = Record<string, any> & {kind: string; at?: number; until?: number; color?: string; id?: string};
export type SceneIn = {
  id: string;
  eyebrow?: string;
  duration: number;
  beats: {at: number}[];
  visual: {type: string; elements?: BoardEl[]; [k: string]: unknown};
};

// ---------------------------------------------------------------- what gets drawn

export type Stroke = {
  pts: Pt[];
  s: number[];
  L: number;
  w: number;
  color: string;
  /**
   * 'ink' = a visible line; 'reveal' = a mask stroke that uncovers a glyph of the element's text or one of its fills
   * (coloured in with a scribble); 'marker' = translucent and wide; 'erase' = the hand rubbing out an old face (not drawn).
   */
  kind: 'ink' | 'reveal' | 'marker' | 'erase';
  opacity: number;
  target?: {glyph?: number; fill?: number};
  T: number;
  taus: number[];
  /** Hop before this stroke (seconds, at natural pace). */
  hop: number;
  // scheduled
  t0: number;
  t1: number;
};

export type GlyphPlace = {ch: string; x: number; y: number; size: number; color: string; rot?: {a: number; cx: number; cy: number}};
/** A filled area: coloured in by the hand with a scribble (`tint` false), or a tint that fades in after the strokes. */
export type Fill = {pts: Pt[]; holes?: Pt[][]; color: string; opacity: number; tint?: boolean; under?: boolean};

export type Drawable = {
  key: string;
  scene: number;
  beat: number;
  until?: number;
  kind: string;
  strokes: Stroke[];
  glyphs: GlyphPlace[];
  fills: Fill[];
  /** A previous drawable on the same spot this one replaces; `faceOnly` = only its face layer goes (an emotion change). */
  replaces?: {index: number; faceOnly: boolean};
  /** Set on a replaced drawable: when it is rubbed out, and whether only its face layer goes. */
  erase?: {at: number; faceOnly: boolean};
  /** For a character: strokes and fills from these indices on are the face layer. */
  faceFrom?: number;
  faceFillFrom?: number;
  /** For a character: the face zone on the wall (where an emotion change rubs out). */
  faceZone?: [number, number, number, number];
  // scheduled
  t0: number;
  t1: number;
  fillAt: number;
  /** Image drawables (the logo card): position and size on the wall. */
  image?: {src: string; x: number; y: number; w: number; h: number; rot: number};
  /** Static text (no hand): label lines, the disclaimer. */
  staticText?: {x: number; y: number; text: string; size: number; color: string; font: 'mono' | 'hand'; align?: 'left' | 'center'; maxWidth?: number};
};

export type HandSeg =
  | {type: 'draw'; t0: number; t1: number; d: number; s: number}
  | {type: 'move'; t0: number; t1: number; a: Pt; b: Pt; lift: number}
  | {type: 'hold'; t0: number; t1: number; a: Pt};

export type BeatReport = {scene: string; beat: number; window: number; natural: number; speedUp: number; overflow: number};

export type Plan = {
  drawables: Drawable[];
  hand: HandSeg[];
  sceneStart: number[];
  duration: number;
  report: BeatReport[];
};

// ---------------------------------------------------------------- builders

export const mkStroke = (pts: Pt[], w: number, color: string, kind: Stroke['kind'], v0: number, opacity = 1, target?: Stroke['target']): Stroke | null => {
  const clean = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 0.01);
  if (clean.length < 2) {
    if (clean.length === 1) clean.push([clean[0][0] + 0.6, clean[0][1] + 0.6]);
    else return null;
  }
  const s = cumlen(clean);
  const {T, taus} = timing(clean, v0);
  return {pts: clean, s, L: s[s.length - 1], w, color, kind, opacity, target, T, taus, hop: 0, t0: 0, t1: 0};
};

export const tr = (pts: Pt[], ox: number, oy: number, k = 1): Pt[] => pts.map(([x, y]) => [ox + x * k, oy + y * k]);
export const rot = (pts: Pt[], a: number, cx: number, cy: number): Pt[] => {
  if (!a) return pts;
  const c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};

/** Split a polyline into dash pieces (each its own pen-down: a real hand lifts between dashes). */
const dashes = (pts: Pt[], on = 16, off = 11): Pt[][] => {
  const s = cumlen(pts);
  const L = s[s.length - 1];
  const out: Pt[][] = [];
  for (let a = 0; a < L; a += on + off) {
    const b = Math.min(L, a + on);
    const piece: Pt[] = [pointAtLength(pts, s, a)];
    for (let i = 0; i < pts.length; i++) if (s[i] > a && s[i] < b) piece.push(pts[i]);
    piece.push(pointAtLength(pts, s, b));
    out.push(piece);
  }
  return out;
};

/** A zig-zag over a box (rows `pen` apart), the path a hand takes to colour an area in. */
const scribbleBox = (x0: number, y0: number, x1: number, y1: number, pen: number): Pt[] => {
  const w = x1 - x0, h = y1 - y0;
  const out: Pt[] = [];
  if (w >= h) {
    const rows = Math.max(1, Math.ceil(h / pen));
    for (let i = 0; i <= rows; i++) { const y = y0 + (h * i) / rows; out.push(i % 2 ? [x1, y] : [x0, y]); }
  } else {
    const cols = Math.max(1, Math.ceil(w / pen));
    for (let i = 0; i <= cols; i++) { const x = x0 + (w * i) / cols; out.push(i % 2 ? [x, y1] : [x, y0]); }
  }
  return out;
};

const LINE_HEIGHT = 1.18;

/** Text measured with the stroke set's advances (no kerning). */
export const measureText = (G: GlyphSet | null, text: string, size: number): number => {
  if (!G) return text.length * size * 0.42;
  const k = size / G.size;
  let w = 0;
  for (const ch of text.normalize('NFC')) w += (G.glyphs[ch]?.adv ?? G.glyphs[' ']?.adv ?? G.size * 0.25) * k;
  return w;
};

/**
 * Handwritten lines: glyph placements and their reveal strokes (the skeleton of each letter in writing order). `top`
 * is the top of the first line box, as the old board's text boxes are; the baseline sits where CSS would put it.
 */
export const writeText = (
  G: GlyphSet | null, text: string, x: number, top: number, size: number, color: string, align: 'left' | 'center' | 'right',
  glyphs: GlyphPlace[], strokes: Stroke[], rotation?: {a: number; cx: number; cy: number}, speed: number = SPEED.text,
): {x0: number; x1: number; y0: number; y1: number} => {
  // the stroke set is keyed by precomposed letters (ậ, not a + marks)
  const lines = String(text).normalize('NFC').split('\n');
  let minX = Infinity, maxX = -Infinity;
  const k = G ? size / G.size : 1;
  const asc = G ? G.ascent * k : size * 0.8, desc = G ? G.descent * k : size * 0.25;
  lines.forEach((ln, li) => {
    const w = measureText(G, ln, size);
    const lx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const boxTop = top + li * size * LINE_HEIGHT;
    const base = boxTop + (size * LINE_HEIGHT - (asc + desc)) / 2 + asc;
    minX = Math.min(minX, lx);
    maxX = Math.max(maxX, lx + w);
    let cx = lx;
    for (const ch of ln) {
      const g = G?.glyphs[ch];
      const adv = (g?.adv ?? G?.glyphs[' ']?.adv ?? (G ? G.size * 0.25 : size * 0.42 / k)) * k;
      if (ch.trim()) {
        const gi = glyphs.length;
        glyphs.push({ch, x: cx, y: base, size, color, rot: rotation});
        if (g && g.strokes.length) {
          for (const st of g.strokes) {
            let pts = tr(st.pts, cx, base, k);
            if (rotation) pts = rot(pts, rotation.a, rotation.cx, rotation.cy);
            const s = mkStroke(pts, Math.max(3, g.w * k), color, 'reveal', speed, 1, {glyph: gi});
            if (s) strokes.push(s);
          }
        } else {
          // no stroke data for this character: one sweep across its box
          let pts: Pt[] = [[cx, base - asc * 0.45], [cx + adv, base - asc * 0.45]];
          if (rotation) pts = rot(pts, rotation.a, rotation.cx, rotation.cy);
          const s = mkStroke(pts, (asc + desc) * 1.6, color, 'reveal', speed, 1, {glyph: gi});
          if (s) strokes.push(s);
        }
      }
      cx += adv;
    }
  });
  return {x0: minX, x1: maxX, y0: top, y1: top + lines.length * size * LINE_HEIGHT};
};

type Ctx = {G: GlyphSet | null; cast: CastSet | null; icons: Record<string, string[]>; ox: number; oy: number};

/** One board element → a drawable (strokes in wall px), or null for kinds the vox edition draws elsewhere. */
const buildElement = (e: BoardEl, ctx: Ctx, scene: number, key: string): Drawable | null => {
  const {G, ox, oy} = ctx;
  const color = inkOf(e.color);
  const strokes: Stroke[] = [];
  const glyphs: GlyphPlace[] = [];
  const fills: Fill[] = [];
  const d: Drawable = {key, scene, beat: e.at ?? 0, until: e.until, kind: e.kind, strokes, glyphs, fills, t0: 0, t1: 0, fillAt: 0};
  const P = (x: number, y: number): Pt => [ox + x, oy + y];
  switch (e.kind) {
    case 'heading':
      return null; // the view's title (built per scene)
    case 'text': {
      const size = e.size ?? 46;
      const align = e.align ?? 'left';
      const box = writeText(G, e.text, ox + e.x, oy + e.y, size, color, align, glyphs, strokes);
      const markColor = inkOf(e.markColor ?? (e.mark === 'highlight' ? 'yellow' : 'red'));
      if (e.mark === 'highlight') {
        const y = box.y0 + size * 0.62;
        const s = mkStroke([[box.x0 - 8, y + 2], [box.x1 + 8, y - 2]], size * 0.72, markColor, 'marker', SPEED.shape * 1.4, 0.82);
        if (s) strokes.unshift(s); // the marker goes on first, under the words
      } else if (e.mark === 'ring') {
        const s = mkStroke(ring((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (box.x1 - box.x0) / 2 + 22, (box.y1 - box.y0) / 2 + 10, scene * 31 + 3), 5, markColor, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      } else if (e.mark === 'strike') {
        const y = (box.y0 + box.y1) / 2 + 2;
        const s = mkStroke(line([box.x0 - 8, y], [box.x1 + 8, y + 2], 5), 5, markColor, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      } else if (e.mark === 'box') {
        const s = mkStroke(rbox(box.x0 - 14, box.y0 - 8, box.x1 - box.x0 + 28, box.y1 - box.y0 + 16, 10, 9), 4, markColor, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      }
      return d;
    }
    case 'icon': {
      const paths = ctx.icons[e.name] ?? [];
      const k = e.size / 24;
      const w = (e.stroke ?? 1.8) * k;
      for (const pd of paths) {
        for (const poly of flattenPath(pd)) {
          const s = mkStroke(tr(poly, ox + e.x, oy + e.y, k), w, color, 'ink', SPEED.shape);
          if (s) strokes.push(s);
        }
      }
      return d;
    }
    case 'stamp': {
      const size = e.size ?? 56;
      const sc = inkOf(e.color ?? 'red');
      const tw = measureText(G, e.text, size);
      const bw = tw + 40, bh = size * 1.25 + 12;
      const cx = ox + e.x + bw / 2, cy = oy + e.y + bh / 2;
      const a = ((e.rot ?? -5) * Math.PI) / 180;
      const frame = rot(rbox(ox + e.x, oy + e.y, bw, bh, 12, scene * 7 + 1), a, cx, cy);
      const s = mkStroke(frame, Math.max(4, size / 11), sc, 'ink', SPEED.shape);
      if (s) strokes.push(s);
      writeText(G, e.text, ox + e.x + 20, oy + e.y + 6, size, sc, 'left', glyphs, strokes, {a, cx, cy});
      return d;
    }
    case 'box': {
      const w = e.width ?? 4;
      const pts = rbox(ox + e.x, oy + e.y, e.w, e.h, e.r ?? 16, scene * 13 + e.x);
      for (const piece of e.dashed ? dashes(pts) : [pts]) {
        const s = mkStroke(piece, w, color, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      }
      if (e.fill) fills.push({pts: rbox(ox + e.x, oy + e.y, e.w, e.h, e.r ?? 16), color, opacity: 0.13, tint: true});
      return d;
    }
    case 'arrow': {
      const from = P(e.from[0], e.from[1]), to = P(e.to[0], e.to[1]);
      const L = dist(from, to) || 1;
      const nx = -(to[1] - from[1]) / L, ny = (to[0] - from[0]) / L;
      const bend = e.bend ?? 0;
      const ctrl: Pt = [(from[0] + to[0]) / 2 + nx * bend * 2, (from[1] + to[1]) / 2 + ny * bend * 2];
      const shaft = quad(from, ctrl, to, 16);
      const w = e.width ?? 5;
      for (const piece of e.dashed ? dashes(shaft) : [shaft]) {
        const s = mkStroke(piece, w, color, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      }
      if (e.head !== false) {
        for (const barb of arrowHead(shaft[shaft.length - 3] ?? from, to, 10 + w * 3)) {
          const s = mkStroke(barb, w, color, 'ink', SPEED.shape);
          if (s) strokes.push(s);
        }
      }
      return d;
    }
    case 'path': {
      const pts = (e.points as Pt[]).map(([x, y]) => P(x, y));
      const poly = e.smooth ? catmull(pts, e.close) : e.close ? [...pts, pts[0]] : pts;
      const w = e.width ?? 5;
      for (const piece of e.dashed ? dashes(poly) : [poly]) {
        const s = mkStroke(piece, w, color, 'ink', SPEED.shape);
        if (s) strokes.push(s);
      }
      if (e.fill) fills.push({pts: poly, color, opacity: 0.12, tint: true});
      return d;
    }
    case 'bubble': {
      const size = e.size ?? 42;
      const x = ox + e.x, y = oy + e.y;
      const outline = mkStroke(rbox(x, y, e.w, e.h, 24, scene * 5 + 2), 4, color, 'ink', SPEED.shape);
      if (outline) strokes.push(outline);
      const tail = e.tail ?? 'left';
      const tx = tail === 'left' ? x : tail === 'right' ? x + e.w : x + e.w * 0.3;
      const ty = tail === 'bottom' ? y + e.h : tail === 'top' ? y : y + e.h * 0.55;
      const tp: Pt[] = tail === 'left' ? [[tx, ty - 16], [tx - 30, ty + 8], [tx, ty + 18]]
        : tail === 'right' ? [[tx, ty - 16], [tx + 30, ty + 8], [tx, ty + 18]]
        : tail === 'bottom' ? [[tx - 16, ty], [tx - 6, ty + 28], [tx + 18, ty]]
        : [[tx - 16, ty], [tx - 6, ty - 28], [tx + 18, ty]];
      const ts = mkStroke(tp, 4, color, 'ink', SPEED.shape);
      if (ts) strokes.push(ts);
      fills.push({pts: rbox(x + 2, y + 2, e.w - 4, e.h - 4, 22), color: '#FFFFFF', opacity: 0.9, tint: true});
      const lines = String(e.text).split('\n');
      const th = lines.length * size * LINE_HEIGHT;
      writeText(G, e.text, x + e.w / 2, y + (e.h - th) / 2, size, color, 'center', glyphs, strokes);
      return d;
    }
    case 'peep': {
      const member = e.who ? ctx.cast?.[e.who] : null;
      if (!member) return null; // the cast is drawn from the library only
      const moodFace = e.mood === 'calm' || !e.mood ? 'neutral' : e.mood;
      const poseKey = e.pose && e.pose !== 'stand' ? `${e.pose === 'computer' ? 'computer' : e.pose}_${e.mood ?? 'calm'}` : null;
      const file = poseKey ? member.poses[poseKey] : null;
      // the box of the old bust: keep its top and its centre, height h × 1.12 so a waist-up figure shows the head as large
      const H = e.h * 1.12;
      const srcW = file ? file.w : member.base.w, srcH = file ? file.h : member.base.h;
      const k = H / srcH;
      const W = srcW * k;
      const cxBox = ox + e.x + (e.h * 0.832) / 2;
      const left = cxBox - W / 2, top = oy + e.y - (H - e.h) * 0.6;
      // face the middle of the board: a figure left of centre looks right, one right of centre looks left
      const wantsRight = e.x + (e.h * 0.832) / 2 < 500;
      const art = CAST_FACING[e.who] ?? 'right';
      const flip = wantsRight ? art === 'left' : art === 'right';
      const place = (pts: Pt[]): Pt[] => pts.map(([px, py]) => [flip ? left + (srcW - px) * k : left + px * k, top + py * k]);
      const addFile = (f: StrokeFile) => {
        for (const st of f.strokes) {
          const s = mkStroke(place(st.pts), Math.max(1.6, st.w * k), INKS.ink, 'ink', SPEED.figure);
          // specks under 3 px cannot be seen at this size and each costs the hand a hop
          if (s && s.L >= 3) strokes.push(s);
        }
        // solid areas (hair, eyes, shoes) are coloured in by a quick scribble over each one, as the reference does
        for (const fl of f.fills) {
          const pts = place(fl.pts);
          const fi = fills.length;
          fills.push({pts, holes: fl.holes?.map(place), color: fl.color ?? INKS.ink, opacity: 1});
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (const [px, py] of pts) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
          const pen = Math.max(2.5, f.pen * k * 1.6);
          const sc = scribbleBox(x0, y0, x1, y1, pen);
          const s = mkStroke(sc, pen * 2.2, INKS.ink, 'reveal', SPEED.figure * 1.5, 1, {fill: fi});
          if (s) strokes.push(s);
        }
      };
      // flat colours under the lines, coloured in by quick marker scribbles once the outline is drawn
      const addColor = (c?: ColorFile) => {
        if (!c) return;
        for (const fl of c.fills) {
          const pts = place(fl.pts);
          const fi = fills.length;
          fills.push({pts, holes: fl.holes?.map(place), color: fl.color, opacity: 1, under: true});
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          for (const [px, py] of pts) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
          // a broad marker, quick: colouring in is the fast part of the drawing
          const pen = Math.max(9, Math.min(26, Math.min(x1 - x0, y1 - y0) / 3));
          const s = mkStroke(scribbleBox(x0, y0, x1, y1, pen), pen * 2.3, fl.color, 'reveal', SPEED.figure * 4.5, 1, {fill: fi});
          if (s) strokes.push(s);
        }
      };
      if (file) {
        addFile(file);
        addColor(file.color);
      } else {
        addFile(member.base.stable);
        addColor(member.base.color);
        d.faceFrom = strokes.length;
        d.faceFillFrom = fills.length;
        const face = member.base.faces[moodFace] ?? member.base.faces.neutral;
        if (face) addFile(face);
        const z = member.base.zone;
        const zp = place([[z[0], z[1]], [z[2], z[3]]]);
        d.faceZone = [Math.min(zp[0][0], zp[1][0]), Math.min(zp[0][1], zp[1][1]), Math.max(zp[0][0], zp[1][0]), Math.max(zp[0][1], zp[1][1])];
      }
      (d as any).spot = `${e.who}|${e.x}|${e.y}|${e.h}|${poseKey ?? 'base'}`;
      (d as any).who = e.who;
      return d;
    }
    default:
      return null;
  }
};

// ---------------------------------------------------------------- scheduling

/** The box all of a drawable's strokes cover. */
export const boundsOf = (d: Drawable): [number, number, number, number] | null => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of d.strokes) for (const [x, y] of st.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
};

const firstPt = (d: Drawable): Pt | null => (d.strokes.length ? d.strokes[0].pts[0] : null);
const lastPt = (d: Drawable): Pt | null => (d.strokes.length ? d.strokes[d.strokes.length - 1].pts[d.strokes[d.strokes.length - 1].pts.length - 1] : null);

/**
 * The whole reel: every scene's drawables, their stroke times, the hand's segments and a pace report per beat.
 * `extra(sceneIndex, ctx)` lets the renderer add per-scene drawables (the title, the outro) before scheduling.
 */
export const buildPlan = (
  scenes: SceneIn[],
  inputs: {G: GlyphSet | null; cast: CastSet | null; icons: Record<string, string[]>},
  extra: (i: number, scene: SceneIn, origin: Pt, G: GlyphSet | null) => {pre: Drawable[]; post: Drawable[]},
): Plan => {
  const drawables: Drawable[] = [];
  const report: BeatReport[] = [];
  const sceneStart: number[] = [];
  let t = 0;
  for (const s of scenes) { sceneStart.push(t); t += s.duration; }
  const duration = t;

  scenes.forEach((scene, si) => {
    const [vx, vy] = viewOrigin(si);
    let carry = 0;
    const ctx: Ctx = {...inputs, ox: vx + BOARD_IN_VIEW.x, oy: vy + BOARD_IN_VIEW.y};
    const {pre, post} = extra(si, scene, [vx, vy], inputs.G);
    const own: Drawable[] = [...pre];
    (scene.visual.elements ?? []).forEach((e, ei) => {
      const dr = buildElement(e, ctx, si, `${scene.id}#${ei}`);
      if (dr) own.push(dr);
    });
    own.push(...post);
    // the same cast member on the same spot again = a change of face (base pose) or of pose: it replaces the earlier one
    own.forEach((dr, i) => {
      const spot = (dr as any).spot as string | undefined;
      if (!spot) return;
      const [who, x, y, h] = spot.split('|');
      for (let j = i - 1; j >= 0; j--) {
        const prev = own[j] as any;
        if (!prev.spot) continue;
        const [pw, px, py, ph, ppose] = prev.spot.split('|');
        if (pw === who && px === x && py === y && ph === h) {
          const faceOnly = ppose === 'base' && spot.endsWith('|base');
          dr.replaces = {index: drawables.length + j, faceOnly};
          (dr as any).replacesOwn = j;
          if (faceOnly && dr.faceFrom != null) {
            // keep only the new face: the stable lines are already on the board; re-point the fill targets
            const fillShift = dr.faceFillFrom ?? 0;
            const face = dr.strokes.slice(dr.faceFrom).map((st) => (st.target?.fill != null ? {...st, target: {fill: st.target.fill - fillShift}} : st));
            dr.fills.splice(0, fillShift);
            dr.strokes.splice(0, dr.strokes.length, ...face);
            dr.faceFrom = 0;
            dr.faceFillFrom = 0;
          }
          // the hand rubs out what goes: the old face zone, or the whole old figure
          const zone = faceOnly ? prev.faceZone : boundsOf(prev);
          if (zone) {
            const [zx0, zy0, zx1, zy1] = zone;
            const rub = mkStroke(scribbleBox(zx0, zy0, zx1, zy1, Math.max(14, (zy1 - zy0) / 6)), 1, INKS.ink, 'erase', SPEED.figure * 1.6);
            if (rub) {
              dr.strokes.unshift(rub);
              // every stroke moved one place along: the face layer starts one later (scene 2, 22/10: an erase of the
              // face that started one stroke early hid the scribble that colours the hair in)
              if (dr.faceFrom != null) dr.faceFrom += 1;
            }
          }
          break;
        }
      }
    });
    // schedule beat by beat
    const beatsAt = scene.beats.map((b) => b.at ?? 0);
    const nb = Math.max(1, beatsAt.length);
    for (let k = 0; k < nb; k++) {
      const beatAt = beatsAt[k] ?? 0;
      // a beat that overran keeps the hand busy: this one starts when it is free
      const ws = Math.max(sceneStart[si] + beatAt + (k === 0 ? VPACE.firstBeatLeadIn : VPACE.beatLeadIn), carry);
      const we = sceneStart[si] + (k + 1 < nb ? beatsAt[k + 1] - VPACE.beforeNextBeat : scene.duration - VPACE.beforeSceneEnd);
      const mine = own.filter((dr) => dr.beat === k);
      // natural times: strokes + hops inside each drawable, glides between drawables
      let natural = 0;
      let prevEnd: Pt | null = null;
      const glides: number[] = [];
      for (const dr of mine) {
        const textish = dr.glyphs.length > 0;
        const figure = dr.kind === 'peep';
        dr.strokes.forEach((st, i) => {
          const k = textish ? VPACE.hopText : figure ? VPACE.hopFigure : VPACE.hopDraw;
          st.hop = i === 0 ? 0 : travel(dist(dr.strokes[i - 1].pts[dr.strokes[i - 1].pts.length - 1], st.pts[0]), k) + VPACE.dwell * (figure ? 0.5 : 1);
          natural += st.T + st.hop;
        });
        if (dr.fills.some((f) => f.tint)) natural += VPACE.fill;
        const fp = firstPt(dr);
        const g = fp && prevEnd ? travel(dist(prevEnd, fp)) + VPACE.dwell : fp ? VPACE.enter : 0;
        glides.push(g);
        natural += g;
        prevEnd = lastPt(dr) ?? prevEnd;
      }
      const room = Math.max(0.05, we - ws);
      const speedUp = Math.min(VPACE.maxSpeedUp, Math.max(1, natural / room));
      let cur = ws;
      mine.forEach((dr, i) => {
        cur += glides[i] / speedUp;
        dr.t0 = cur;
        dr.strokes.forEach((st) => {
          cur += st.hop / speedUp;
          st.t0 = cur;
          st.t1 = cur + st.T / speedUp;
          cur = st.t1;
        });
        dr.fillAt = cur;
        if (dr.fills.some((f) => f.tint)) cur += VPACE.fill / speedUp;
        dr.t1 = cur;
        // the replaced figure loses its face (or itself) once the rub-out stroke is done
        if (dr.replaces) {
          const rub = dr.strokes.find((st) => st.kind === 'erase');
          const prev = own[(dr as any).replacesOwn];
          if (prev) prev.erase = {at: rub ? rub.t1 : dr.t0, faceOnly: dr.replaces.faceOnly};
        }
        if (!dr.strokes.length) { dr.t0 = dr.t1 = dr.fillAt = cur; }
      });
      report.push({scene: scene.id, beat: k + 1, window: +room.toFixed(2), natural: +natural.toFixed(2), speedUp: +speedUp.toFixed(2), overflow: +Math.max(0, cur - we).toFixed(2)});
      carry = cur + (cur > we ? VPACE.dwell : 0);
    }
    drawables.push(...own);
  });

  return {drawables, hand: handSegments(drawables, scenes, sceneStart), sceneStart, duration, report};
};

// ---------------------------------------------------------------- the hand

/** Off the right edge of the CURRENT view, at a given wall height. */
const parkFor = (scenes: SceneIn[], sceneStart: number[], t: number, y: number): Pt => {
  let i = 0;
  while (i + 1 < sceneStart.length && sceneStart[i + 1] <= t) i++;
  const [vx] = viewOrigin(i);
  return [vx + FRAME.w + 110, y];
};

const handSegments = (drawables: Drawable[], scenes: SceneIn[], sceneStart: number[]): HandSeg[] => {
  const strokes: {d: number; s: number; st: Stroke; beat: number; scene: number}[] = [];
  drawables.forEach((dr, di) => dr.strokes.forEach((st, si) => strokes.push({d: di, s: si, st, beat: dr.beat, scene: dr.scene})));
  strokes.sort((a, b) => a.st.t0 - b.st.t0);
  const segs: HandSeg[] = [];
  for (let k = 0; k < strokes.length; k++) {
    const cur = strokes[k];
    const prev = strokes[k - 1];
    const a = cur.st.pts[0];
    if (!prev) {
      const p = parkFor(scenes, sceneStart, cur.st.t0, a[1]);
      segs.push({type: 'move', t0: cur.st.t0 - VPACE.enter, t1: cur.st.t0, a: p, b: a, lift: 0.6});
    } else {
      const end = prev.st.pts[prev.st.pts.length - 1];
      const gap = cur.st.t0 - prev.st.t1;
      const newBeat = prev.beat !== cur.beat || prev.scene !== cur.scene;
      const leaves = newBeat ? gap >= VPACE.leave + VPACE.enter : gap > VPACE.parkAfter;
      if (leaves) {
        const pA = parkFor(scenes, sceneStart, prev.st.t1, end[1]);
        const pB = parkFor(scenes, sceneStart, cur.st.t0, a[1]);
        segs.push({type: 'move', t0: prev.st.t1, t1: prev.st.t1 + VPACE.leave, a: end, b: pA, lift: 0.6});
        segs.push({type: 'move', t0: cur.st.t0 - VPACE.enter, t1: cur.st.t0, a: pB, b: a, lift: 0.6});
      } else if (gap > 0) {
        const sameDrawable = prev.d === cur.d;
        segs.push({type: 'move', t0: prev.st.t1, t1: cur.st.t0, a: end, b: a, lift: sameDrawable ? 0.55 : 1});
      }
    }
    segs.push({type: 'draw', t0: cur.st.t0, t1: cur.st.t1, d: cur.d, s: cur.s});
  }
  const last = strokes[strokes.length - 1];
  if (last) {
    const end = last.st.pts[last.st.pts.length - 1];
    segs.push({type: 'move', t0: last.st.t1, t1: last.st.t1 + VPACE.leave + 0.08, a: end, b: parkFor(scenes, sceneStart, last.st.t1, end[1]), lift: 0.6});
  }
  return segs;
};

/** Where the pen tip is at time t (wall px) and how high it is lifted (0 = on the paper), or null when off-frame. */
export const handAt = (plan: Plan, t: number): {x: number; y: number; lift: number} | null => {
  const segs = plan.hand;
  // binary search the segment that covers t
  let lo = 0, hi = segs.length - 1, found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segs[mid].t1 < t) lo = mid + 1;
    else { found = mid; hi = mid - 1; }
  }
  if (found < 0) return null;
  const g = segs[found];
  if (t < g.t0) return null;
  if (g.type === 'draw') {
    const st = plan.drawables[g.d].strokes[g.s];
    const u = st.t1 > st.t0 ? (t - st.t0) / (st.t1 - st.t0) : 1;
    const [x, y] = pointAtLength(st.pts, st.s, lengthAt(st.s, st.taus, u));
    return {x, y, lift: 0};
  }
  if (g.type === 'hold') return {x: g.a[0], y: g.a[1], lift: 0.3};
  const u = g.t1 > g.t0 ? Math.max(0, Math.min(1, (t - g.t0) / (g.t1 - g.t0))) : 1;
  const e = u <= 0 ? 0 : u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u);
  return {x: g.a[0] + (g.b[0] - g.a[0]) * e, y: g.a[1] + (g.b[1] - g.a[1]) * e, lift: g.lift * Math.sin(Math.PI * u)};
};

/** How much of a stroke is drawn at t (arc length). */
export const drawnLength = (st: Stroke, t: number): number => {
  if (t <= st.t0) return 0;
  if (t >= st.t1) return st.L;
  return lengthAt(st.s, st.taus, (t - st.t0) / (st.t1 - st.t0));
};

/** The camera's top-left on the wall at time t: on scene i's view, gliding to the next across each boundary. */
export const cameraAt = (sceneStart: number[], duration: number, t: number): Pt => {
  const n = sceneStart.length;
  let i = 0;
  while (i + 1 < n && sceneStart[i + 1] <= t) i++;
  const half = WALL.glide / 2;
  // gliding into scene i (its start ± half), or out of it into i + 1
  const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const lerp = (a: Pt, b: Pt, u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  if (i + 1 < n && t > sceneStart[i + 1] - half) {
    const u = (t - (sceneStart[i + 1] - half)) / WALL.glide;
    return lerp(viewOrigin(i), viewOrigin(i + 1), ease(u));
  }
  if (i > 0 && t < sceneStart[i] + half) {
    const u = (t - (sceneStart[i] - half)) / WALL.glide;
    return lerp(viewOrigin(i - 1), viewOrigin(i), ease(u));
  }
  // a very slow drift while a scene holds, so no frame stands still
  const end = i + 1 < n ? sceneStart[i + 1] : duration;
  const u = Math.max(0, Math.min(1, (t - sceneStart[i]) / Math.max(1, end - sceneStart[i])));
  const [vx, vy] = viewOrigin(i);
  return [vx, vy + 10 * (u - 0.5)];
};

export {length};
