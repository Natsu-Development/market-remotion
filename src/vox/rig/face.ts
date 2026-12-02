/**
 * The face language every character shares (first principles: at a glance, emotion is read from the brows, then the
 * eyes, then the mouth, then the hands and the posture, then the symbols around the head — the channels that survive a
 * small phone screen come first). Eyes, lids, brows and the manga marks (sweat, the anger vein, sparkles …) are built
 * here from each character's own geometry, so the duck, the shark and the sheep feel like one world.
 */
import {INK, LW, clipHalf, ell, ellPts, fmt, poly, star, type Part, type Pt} from './kit.ts';

export const COL = {
  white: '#FFFFFF',
  sweat: '#7CC4F0',
  anger: '#E0464B',
  star: '#F6C443',
  gloom: '#7F8DAA',
  cloud: '#C3C8D2',
  blush: '#F6A39B',
  green: '#2E8B57',
  red: '#D7372F',
  bulb: '#FFE68A',
  pale: '#CFE0F5',
  heat: '#F8B4A6',
  tongue: '#F08A8A',
  inside: '#8E3B2E',
} as const;

export type EyeKind =
  | 'open' | 'wide' | 'tiny' | 'half' | 'angry' | 'sad' | 'happy' | 'closed' | 'squeeze' | 'spiral' | 'dollar' | 'star'
  | 'teary' | 'wink' | 'side';

export type FaceGeo = {
  eyeL: Pt;
  eyeR: Pt;
  rx: number;
  ry: number;
  pupil: number;
  /** Colour of the face around the eyes: the lids are this colour. */
  skin: string;
  sclera: string;
  browY: number;
  browLen: number;
  /** Line colour of the features on this face (ink, or a light line on a dark face). */
  line: string;
  /** The brows' colour when it is not `line` (the sheep's brows sit on its white wool tuft). */
  browInk?: string;
  z: number;
};

export type Brows = {raise?: number; tilt?: number; curve?: number; w?: number; only?: -1 | 1; other?: Omit<Brows, 'other' | 'only'>};

/** Where the two points of a line y = y0 + m (x − cx) meet an ellipse. */
const across = (cx: number, cy: number, rx: number, ry: number, y0: number, m: number): [Pt, Pt] | null => {
  // (x−cx)²/rx² + (y0 + m(x−cx) − cy)²/ry² = 1, with u = x − cx
  const k = y0 - cy;
  const A = 1 / (rx * rx) + (m * m) / (ry * ry), B = (2 * m * k) / (ry * ry), C = (k * k) / (ry * ry) - 1;
  const D = B * B - 4 * A * C;
  if (D <= 0) return null;
  const u1 = (-B - Math.sqrt(D)) / (2 * A), u2 = (-B + Math.sqrt(D)) / (2 * A);
  return [[cx + u1, y0 + m * u1], [cx + u2, y0 + m * u2]];
};

/** One eye's upper lid: the area above the line (skin colour, no outline) and the lid's own line. */
const lid = (id: string, g: FaceGeo, c: Pt, rx: number, ry: number, drop: number, slope: number, z: number): Part[] => {
  const y0 = c[1] - ry + drop;
  const hit = across(c[0], c[1], rx, ry, y0, slope);
  if (!hit) return [];
  const [a, b] = hit;
  // keep the part of the eye ABOVE the line: walk the line right → left
  const area = clipHalf(ellPts(c[0], c[1], rx + LW * 0.6, ry + LW * 0.6, 56), b, a);
  return [
    {id: `${id}Lid`, z, d: poly(area), fill: g.skin, ink: null},
    {id: `${id}LidLine`, z: z + 0.1, d: `${fmt('M', a[0] - 1.5, a[1] + slope * -1.5)} ${fmt('L', b[0] + 1.5, b[1] + slope * 1.5)}`, ink: g.line, w: LW * 1.05},
  ];
};

/** Both eyes of an emotion. `look` moves the pupils (−1..1 of the room in the eye). */
export const eyes = (kind: EyeKind, g: FaceGeo, look: Pt = [0, 0]): Part[] => {
  const out: Part[] = [];
  const both: [string, Pt, -1 | 1][] = [['L', g.eyeL, -1], ['R', g.eyeR, 1]];
  const sclera = (id: string, c: Pt, k = 1, kx = k) => out.push({id: `eye${id}`, z: g.z, d: ell(c[0], c[1], g.rx * kx, g.ry * k), fill: g.sclera, ink: g.line});
  const pupil = (id: string, c: Pt, r: number, room: number) => {
    const p: Pt = [c[0] + look[0] * room, c[1] + look[1] * room];
    out.push({id: `pupil${id}`, z: g.z + 0.2, dot: [p[0], p[1], r], fill: INK});
    if (r > 3) out.push({id: `glint${id}`, z: g.z + 0.3, dot: [p[0] + r * 0.38, p[1] - r * 0.42, Math.max(1.6, r * 0.34)], fill: COL.white});
  };
  for (const [id, c, s] of both) {
    switch (kind) {
      case 'open': case 'half': case 'angry': case 'sad': case 'teary': case 'side': {
        sclera(id, c);
        const lk: Pt = kind === 'side' ? [s * 0 + 0.8, 0] : look;
        const room = Math.min(g.rx, g.ry) - g.pupil - 1.5;
        const p: Pt = [c[0] + lk[0] * room, c[1] + lk[1] * room + (kind === 'half' ? 3 : kind === 'angry' ? 2.5 : 0)];
        out.push({id: `pupil${id}`, z: g.z + 0.2, dot: [p[0], p[1], g.pupil], fill: INK});
        out.push({id: `glint${id}`, z: g.z + 0.3, dot: [p[0] + g.pupil * 0.38, p[1] - g.pupil * 0.42, Math.max(1.6, g.pupil * 0.34)], fill: COL.white});
        if (kind === 'half') out.push(...lid(`eye${id}`, g, c, g.rx, g.ry, g.ry * 0.95, 0, g.z + 0.5));
        if (kind === 'angry') out.push(...lid(`eye${id}`, g, c, g.rx, g.ry, g.ry * 0.62, s * -0.55, g.z + 0.5));
        if (kind === 'sad') out.push(...lid(`eye${id}`, g, c, g.rx, g.ry, g.ry * 0.55, s * 0.45, g.z + 0.5));
        if (kind === 'teary') {
          // a glossy lower lid of water and one drop at the outer corner
          out.push({id: `tear${id}`, z: g.z + 0.4, d: `${fmt('M', c[0] - g.rx * 0.8, c[1] + g.ry * 0.45)} ${fmt('Q', c[0], c[1] + g.ry * 0.85, c[0] + g.rx * 0.8, c[1] + g.ry * 0.45)}`, ink: COL.sweat, w: LW * 0.9});
          const tx = c[0] + s * g.rx * 0.75, ty = c[1] + g.ry * 0.95;
          out.push({id: `drop${id}`, z: g.z + 0.4, d: `${fmt('M', tx, ty)} ${fmt('Q', tx + s * 6, ty + 10, tx, ty + 13)} ${fmt('Q', tx - s * 6, ty + 10, tx, ty)} Z`, fill: COL.sweat, ink: g.line, w: LW * 0.6});
        }
        break;
      }
      case 'wide':
        sclera(id, c, 1.12, 1.15);
        pupil(id, c, g.pupil * 0.8, Math.min(g.rx, g.ry) * 1.12 - g.pupil * 0.8 - 1.5);
        break;
      case 'tiny':
        sclera(id, c, 1.16, 1.18);
        out.push({id: `pupil${id}`, z: g.z + 0.2, dot: [c[0] + look[0] * 3, c[1] + look[1] * 3, Math.max(2.4, g.pupil * 0.36)], fill: INK});
        break;
      case 'happy':
        out.push({id: `eye${id}`, z: g.z, d: `${fmt('M', c[0] - g.rx * 0.95, c[1] + g.ry * 0.25)} ${fmt('Q', c[0], c[1] - g.ry * 0.95, c[0] + g.rx * 0.95, c[1] + g.ry * 0.25)}`, ink: g.line, w: LW * 1.25});
        break;
      case 'closed':
        out.push({id: `eye${id}`, z: g.z, d: `${fmt('M', c[0] - g.rx * 0.95, c[1] - g.ry * 0.05)} ${fmt('Q', c[0], c[1] + g.ry * 0.7, c[0] + g.rx * 0.95, c[1] - g.ry * 0.05)}`, ink: g.line, w: LW * 1.25});
        break;
      case 'wink':
        if (s < 0) { sclera(id, c); pupil(id, c, g.pupil, 0); }
        else out.push({id: `eye${id}`, z: g.z, d: `${fmt('M', c[0] - g.rx * 0.95, c[1] + g.ry * 0.25)} ${fmt('Q', c[0], c[1] - g.ry * 0.95, c[0] + g.rx * 0.95, c[1] + g.ry * 0.25)}`, ink: g.line, w: LW * 1.25});
        break;
      case 'squeeze': {
        // > <  : the point towards the nose
        const w = g.rx * 1.0, h = g.ry * 0.45;
        const tip = c[0] - s * w * 0.6;
        out.push({id: `eye${id}`, z: g.z, d: `${fmt('M', c[0] + s * w * 0.75, c[1] - h)} ${fmt('L', tip, c[1])} ${fmt('L', c[0] + s * w * 0.75, c[1] + h)}`, ink: g.line, w: LW * 1.25});
        break;
      }
      case 'spiral': {
        sclera(id, c);
        const pts: Pt[] = [];
        for (let i = 0; i <= 60; i++) {
          const a = (i / 60) * Math.PI * 5 * s, r = 1 + (i / 60) * (Math.min(g.rx, g.ry) - 3.5);
          pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
        }
        out.push({id: `pupil${id}`, z: g.z + 0.2, d: poly(pts, false), ink: INK, w: LW * 0.62});
        break;
      }
      case 'dollar': {
        sclera(id, c, 1.08, 1.08);
        const h = g.ry * 0.62, w = g.rx * 0.42;
        out.push({
          id: `pupil${id}`, z: g.z + 0.2, ink: COL.green, w: LW * 0.85,
          d: `${fmt('M', c[0] + w, c[1] - h * 0.62)} ${fmt('C', c[0] + w * 0.3, c[1] - h * 1.05, c[0] - w * 1.25, c[1] - h * 0.8, c[0] - w * 0.9, c[1] - h * 0.18)} ${fmt('C', c[0] - w * 0.6, c[1] + h * 0.18, c[0] + w * 0.95, c[1] + h * 0.05, c[0] + w * 0.95, c[1] + h * 0.45)} ${fmt('C', c[0] + w * 0.95, c[1] + h * 1.0, c[0] - w * 0.4, c[1] + h * 1.05, c[0] - w, c[1] + h * 0.62)} ${fmt('M', c[0], c[1] - h * 1.25)} ${fmt('L', c[0], c[1] + h * 1.25)}`,
        });
        break;
      }
      case 'star':
        out.push({id: `eye${id}`, z: g.z, d: star(c[0], c[1] + 1, Math.max(g.rx, g.ry) * 1.02, Math.max(g.rx, g.ry) * 0.45), fill: COL.star, ink: g.line, w: LW * 0.85});
        break;
    }
  }
  return out;
};

/** Both brows. tilt > 0: the inner ends go up (worry, sadness); < 0: down (anger, focus). */
export const brows = (g: FaceGeo, b: Brows | null | undefined): Part[] => {
  if (!b) return [];
  const out: Part[] = [];
  const one = (s: -1 | 1, p: Brows) => {
    const {raise = 0, tilt = 0, curve = 2, w = LW * 1.3} = p;
    const ex = s < 0 ? g.eyeL[0] : g.eyeR[0];
    const y = g.browY - raise;
    const half = g.browLen / 2;
    const inner: Pt = [ex - s * half, y - tilt];
    const outer: Pt = [ex + s * half, y + tilt * 0.4];
    const mid: Pt = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - curve];
    out.push({id: s < 0 ? 'browL' : 'browR', z: g.z + 1, d: `${fmt('M', ...outer)} ${fmt('Q', ...mid, ...inner)}`, ink: g.browInk ?? g.line, w});
  };
  for (const s of [-1, 1] as const) {
    if (b.only && b.only !== s) {
      if (b.other) one(s, b.other);
      continue;
    }
    one(s, b);
  }
  return out;
};

/** Anchor points around a head for the marks (each character gives its own). */
export type SymGeo = {
  /** Above the head's middle (bulb, cloud). */
  top: Pt;
  /** Where the rising arrow's head goes (default: by the upper left anchor). */
  up?: Pt;
  /** Beside the head, upper right and upper left (sweat, vein, ? !). */
  right: Pt;
  left: Pt;
  /** Cheek centres (blush) and their size. */
  cheekL: Pt;
  cheekR: Pt;
  cheek: [number, number];
  /** Head's half-width and centre (shake lines, sparkles). */
  cx: number;
  cy: number;
  half: number;
  /** Where breath leaves the mouth, and which way it goes (1 = to the right). */
  mouth: Pt;
  mouthDir?: -1 | 1;
  /** Where the anger vein goes (on the face, where it shows; default: beside the head, upper right). */
  vein?: Pt;
  z: number;
};

export type Sym =
  | 'sweat' | 'sweats' | 'vein' | 'sparkle' | 'cloud' | 'question' | 'bang' | 'zzz' | 'shake' | 'steam' | 'bulb' | 'blush'
  | 'money' | 'up' | 'crash' | 'tears' | 'tear' | 'exhale' | 'gloom' | 'heart';

const drop = (x: number, y: number, k = 1): string =>
  `${fmt('M', x, y - 13 * k)} ${fmt('Q', x + 9 * k, y + 1 * k, x, y + 6 * k)} ${fmt('Q', x - 9 * k, y + 1 * k, x, y - 13 * k)} Z`;

/** The marks of an emotion. */
export const symbols = (list: Sym[] | undefined, s: SymGeo): Part[] => {
  const out: Part[] = [];
  const z = s.z;
  for (const k of list ?? []) {
    const [rx, ry] = s.right, [lx, ly] = s.left, [tx, ty] = s.top;
    switch (k) {
      case 'sweat':
        out.push({id: 'sym:sweat', z, d: drop(rx + 4, ry + 8, 1.15), fill: COL.sweat, w: LW * 0.75});
        break;
      case 'sweats':
        out.push({id: 'sym:sweat', z, d: drop(rx + 4, ry + 8, 1.15), fill: COL.sweat, w: LW * 0.75});
        out.push({id: 'sym:sweat2', z, d: drop(lx - 4, ly + 10, 0.95), fill: COL.sweat, w: LW * 0.75});
        break;
      case 'vein': {
        const [x, y] = s.vein ?? [rx - 2, ry - 8];
        const a = 7, b = 11;
        out.push({id: 'sym:vein', z, ink: COL.anger, w: LW * 1.3, d: [
          `${fmt('M', x - b, y - a)} ${fmt('Q', x - a, y - a, x - a, y - b)}`,
          `${fmt('M', x + a, y - b)} ${fmt('Q', x + a, y - a, x + b, y - a)}`,
          `${fmt('M', x + b, y + a)} ${fmt('Q', x + a, y + a, x + a, y + b)}`,
          `${fmt('M', x - a, y + b)} ${fmt('Q', x - a, y + a, x - b, y + a)}`,
        ].join(' ')});
        break;
      }
      case 'sparkle':
        out.push({id: 'sym:sparkle', z, d: star(lx - 10, ly - 6, 12, 4.5, 4, -90), fill: COL.star, w: LW * 0.6});
        out.push({id: 'sym:sparkle2', z, d: star(rx + 12, ry - 18, 10, 3.8, 4, -90), fill: COL.star, w: LW * 0.6});
        out.push({id: 'sym:sparkle3', z, d: star(rx + 22, ry + 26, 7, 2.6, 4, -90), fill: COL.star, w: LW * 0.55});
        break;
      case 'cloud': {
        const x = tx, y = ty - 14;
        out.push({id: 'sym:cloud', z, fill: COL.cloud, w: LW * 0.8, d: `${fmt('M', x - 40, y + 10)} ${fmt('C', x - 52, y + 10, x - 52, y - 8, x - 38, y - 8)} ${fmt('C', x - 36, y - 24, x - 12, y - 26, x - 6, y - 14)} ${fmt('C', x, y - 30, x + 30, y - 28, x + 30, y - 10)} ${fmt('C', x + 46, y - 12, x + 50, y + 10, x + 36, y + 10)} Z`});
        out.push({id: 'sym:rain', z, ink: COL.sweat, w: LW * 0.75, d: [-26, -8, 10, 28].map((dx) => `${fmt('M', x + dx, y + 18)} ${fmt('L', x + dx - 4, y + 28)}`).join(' ')});
        break;
      }
      case 'question':
        out.push({id: 'sym:q', z, text: {s: '?', x: rx + 2, y: ry - 2, size: 46, color: INK}});
        out.push({id: 'sym:q2', z, text: {s: '?', x: rx + 26, y: ry + 22, size: 30, color: INK}});
        break;
      case 'bang':
        // beside the head; on the left when the crash arrow takes the right
        out.push({id: 'sym:bang', z, text: {s: '!', x: list?.includes('crash') ? lx - 26 : rx + 6, y: (list?.includes('crash') ? ly : ry) + 4, size: 58, color: COL.anger}});
        break;
      case 'zzz':
        out.push({id: 'sym:z1', z, text: {s: 'z', x: rx + 2, y: ry + 10, size: 26, color: COL.gloom}});
        out.push({id: 'sym:z2', z, text: {s: 'z', x: rx + 16, y: ry - 12, size: 32, color: COL.gloom}});
        out.push({id: 'sym:z3', z, text: {s: 'Z', x: rx + 30, y: ry - 38, size: 40, color: COL.gloom}});
        break;
      case 'shake': {
        // trembling lines either side of the head (two parts, one per side)
        const h = s.half + 14;
        out.push({id: 'sym:shakeL', z, ink: COL.gloom, w: LW * 0.75, d: [
          `${fmt('M', s.cx - h, s.cy - 14)} ${fmt('Q', s.cx - h - 8, s.cy, s.cx - h, s.cy + 14)}`,
          `${fmt('M', s.cx - h - 10, s.cy - 22)} ${fmt('Q', s.cx - h - 22, s.cy, s.cx - h - 10, s.cy + 22)}`,
        ].join(' ')});
        out.push({id: 'sym:shakeR', z, ink: COL.gloom, w: LW * 0.75, d: [
          `${fmt('M', s.cx + h, s.cy - 14)} ${fmt('Q', s.cx + h + 8, s.cy, s.cx + h, s.cy + 14)}`,
          `${fmt('M', s.cx + h + 10, s.cy - 22)} ${fmt('Q', s.cx + h + 22, s.cy, s.cx + h + 10, s.cy + 22)}`,
        ].join(' ')});
        break;
      }
      case 'steam': {
        // steam rising off the top of the head, either side: wavy wisps, not clouds
        const wisp = (x: number, y: number, k: number) => `${fmt('M', x, y)} ${fmt('C', x - 8 * k, y - 8, x + 8 * k, y - 16, x, y - 24)} ${fmt('C', x - 8 * k, y - 32, x + 6 * k, y - 38, x + 2 * k, y - 44)}`;
        out.push({id: 'sym:steam', z, ink: COL.gloom, w: LW * 0.9, d: `${wisp(tx - 52, ty + 14, -1)} ${wisp(tx - 66, ty + 22, -1)}`});
        out.push({id: 'sym:steam2', z, ink: COL.gloom, w: LW * 0.9, d: `${wisp(tx + 52, ty + 14, 1)} ${wisp(tx + 66, ty + 22, 1)}`});
        break;
      }
      case 'bulb': {
        // held above the head, not resting on it
        const x = tx, y = ty - 12;
        out.push({id: 'sym:bulb', z, fill: COL.bulb, w: LW * 0.85, d: `${fmt('M', x - 8, y + 12)} ${fmt('C', x - 8, y + 4, x - 18, y, x - 18, y - 12)} ${fmt('C', x - 18, y - 24, x - 9, y - 32, x, y - 32)} ${fmt('C', x + 9, y - 32, x + 18, y - 24, x + 18, y - 12)} ${fmt('C', x + 18, y, x + 8, y + 4, x + 8, y + 12)} Z`});
        out.push({id: 'sym:bulbBase', z, fill: '#C9CCD3', w: LW * 0.8, d: `${fmt('M', x - 9, y + 13)} ${fmt('L', x + 9, y + 13)} ${fmt('L', x + 8, y + 24)} ${fmt('Q', x, y + 29, x - 8, y + 24)} Z`});
        out.push({id: 'sym:bulbRays', z, w: LW * 0.8, d: `${fmt('M', x - 25, y - 27)} ${fmt('L', x - 31, y - 33)} ${fmt('M', x + 25, y - 27)} ${fmt('L', x + 31, y - 33)} ${fmt('M', x - 28, y - 10)} ${fmt('L', x - 37, y - 10)} ${fmt('M', x + 28, y - 10)} ${fmt('L', x + 37, y - 10)} ${fmt('M', x, y - 38)} ${fmt('L', x, y - 45)}`});
        break;
      }
      case 'blush':
        out.push({id: 'sym:blushL', z: s.z - 4, d: ell(s.cheekL[0], s.cheekL[1], s.cheek[0], s.cheek[1]), fill: COL.blush, fillOpacity: 0.85, ink: null});
        out.push({id: 'sym:blushR', z: s.z - 4, d: ell(s.cheekR[0], s.cheekR[1], s.cheek[0], s.cheek[1]), fill: COL.blush, fillOpacity: 0.85, ink: null});
        break;
      case 'money':
        out.push({id: 'sym:m1', z, text: {s: '$', x: lx - 26, y: ly + 6, size: 38, color: COL.green}});
        out.push({id: 'sym:m2', z, text: {s: '$', x: rx + 8, y: ry - 6, size: 44, color: COL.green}});
        out.push({id: 'sym:m3', z, text: {s: '$', x: rx + 30, y: ry + 34, size: 30, color: COL.green}});
        break;
      case 'up': {
        const [ux, uy] = s.up ? [s.up[0] - 4, s.up[1] + 4] : [lx, ly];
        out.push({id: 'sym:up', z, ink: COL.green, w: LW * 1.05, d: `${fmt('M', ux - 34, uy + 30)} ${fmt('L', ux - 22, uy + 14)} ${fmt('L', ux - 12, uy + 22)} ${fmt('L', ux + 4, uy - 4)} ${fmt('M', ux - 6, uy - 4)} ${fmt('L', ux + 4, uy - 4)} ${fmt('L', ux + 5, uy + 7)}`});
        break;
      }
      case 'crash':
        out.push({id: 'sym:crash', z, ink: COL.anger, w: LW * 1.05, d: `${fmt('M', rx - 4, ry - 22)} ${fmt('L', rx + 8, ry - 6)} ${fmt('L', rx + 18, ry - 14)} ${fmt('L', rx + 34, ry + 12)} ${fmt('M', rx + 24, ry + 12)} ${fmt('L', rx + 34, ry + 12)} ${fmt('L', rx + 35, ry + 1)}`});
        break;
      case 'tear':
        // one tear rolling from the outer corner of the right eye
        out.push({id: 'sym:tear', z: s.z - 2, d: drop(s.cheekR[0] - 2, s.cheekR[1] - 8, 0.9), fill: COL.sweat, w: LW * 0.7});
        break;
      case 'tears':
        out.push({id: 'sym:tears', z: s.z - 2, ink: COL.sweat, w: LW * 1.25, d: `${fmt('M', s.cheekL[0] + 6, s.cheekL[1] - 12)} ${fmt('Q', s.cheekL[0] + 2, s.cheekL[1] + 10, s.cheekL[0] + 6, s.cheekL[1] + 30)} ${fmt('M', s.cheekR[0] - 6, s.cheekR[1] - 12)} ${fmt('Q', s.cheekR[0] - 2, s.cheekR[1] + 10, s.cheekR[0] - 6, s.cheekR[1] + 30)}`});
        break;
      case 'exhale': {
        const [mx, my] = s.mouth;
        const k = s.mouthDir ?? 1;
        out.push({id: 'sym:exhale', z, ink: COL.gloom, w: LW * 0.8, d: `${fmt('M', mx + 6 * k, my)} ${fmt('Q', mx + 22 * k, my - 8, mx + 34 * k, my + 2)} ${fmt('M', mx + 8 * k, my + 10)} ${fmt('Q', mx + 24 * k, my + 6, mx + 38 * k, my + 16)}`});
        break;
      }
      case 'gloom':
        out.push({id: 'sym:gloom', z, ink: COL.gloom, w: LW * 0.7, d: [-30, -15, 0, 15, 30].map((dx, i) => `${fmt('M', tx + dx, ty + 6)} ${fmt('L', tx + dx, ty + 18 + (i % 2) * 8)}`).join(' ')});
        break;
      case 'heart':
        out.push({id: 'sym:heart', z, fill: COL.anger, w: LW * 0.7, d: `${fmt('M', rx + 10, ry + 10)} ${fmt('C', rx - 8, ry - 2, rx + 2, ry - 16, rx + 10, ry - 6)} ${fmt('C', rx + 18, ry - 16, rx + 28, ry - 2, rx + 10, ry + 10)} Z`});
        break;
    }
  }
  return out;
};

export {INK, LW};
