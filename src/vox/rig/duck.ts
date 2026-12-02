/**
 * Vịt — the Chứng Vịt duck, the trader of the series (the channel's own mascot: white duck, black snapback worn
 * backwards, sunglasses, a black mug of candlesticks). He is a duck all the way down (user 2026-11-17: "the hand not
 * make-sense with this character"): WINGS, not arms and hands — the logo duck holds his mug in a wing
 * (src/vox/rig/wings.ts) — and a sky-blue SLEEVELESS hoodie the wings come out of at his sides (long sleeves with hands
 * on the end read as a person in a duck suit). Each wing ends in three feather points and reaches where it goes in one
 * sweep ("Make the hand of all character more natural for me", 2026-11-18). Bust framing: the head is 156 of the rig's 240 units wide, so a figure drawn
 * 320 px tall has a 190 px head.
 *
 * His sunglasses go on only for the two "in control" moments (patient, confident) — the logo's look — so every
 * other emotion keeps his eyes, the strongest channel after the brows.
 */
import {INK, LW, ell, fmt, mapPath, place, poly, samplePath, visibleLine, type Part, type Pt} from './kit.ts';
import {wing, type WingPose, type WingRig} from './wings.ts';
import {COL, brows, eyes, symbols, type Brows, type EyeKind, type FaceGeo, type Sym, type SymGeo} from './face.ts';

export const DUCK_COL = {
  feather: '#FFFFFF',
  bill: '#F7A62B',
  cap: '#2B2F38',
  capSeam: '#5A616E',
  hoodie: '#86BDE8',
  mug: '#2B2F38',
  lens: '#15171C',
  phone: '#2F343D',
  screen: '#D9F0E1',
} as const;
const C = DUCK_COL;

export const DUCK_BOX = {w: 240, h: 262} as const;
const CX = 120;

const FACE: FaceGeo = {
  eyeL: [93, 99], eyeR: [147, 99], rx: 14, ry: 18, pupil: 7.8,
  skin: C.feather, sclera: COL.white, browY: 76, browLen: 24, line: INK, z: 10,
};
const SYMS: SymGeo = {
  // the marks on his left go above the cap's brim (it points back over his left side)
  top: [CX, 6], right: [206, 70], left: [30, 24], cheekL: [68, 130], cheekR: [172, 130], cheek: [11, 6.5],
  cx: CX, cy: 104, half: 80, mouth: [50, 150], mouthDir: -1, vein: [180, 90], z: 30,
};

// ---------------------------------------------------------------- head, cap, bill

const HEAD = `${fmt('M', CX, 26)} ${fmt('C', 168, 26, 198, 58, 198, 104)} ${fmt('C', 198, 148, 165, 174, CX, 174)} ${fmt('C', 75, 174, 42, 148, 42, 104)} ${fmt('C', 42, 58, 72, 26, CX, 26)} Z`;

const head = (tint?: string): Part[] => {
  const out: Part[] = [
    // the brim of the backwards cap, behind the head (it points back: to the left when he faces right)
    {id: 'brim', z: 4, d: `${fmt('M', 54, 56)} ${fmt('C', 38, 46, 16, 48, 6, 58)} ${fmt('C', 14, 70, 36, 74, 54, 70)} Z`, fill: C.cap},
    {id: 'head', z: 5, d: HEAD, fill: C.feather},
    {id: 'cap', z: 7, d: `${fmt('M', 47, 76)} ${fmt('C', 43, 37, 80, 14, CX, 14)} ${fmt('C', 160, 14, 197, 37, 193, 76)} ${fmt('C', 172, 60, 148, 54, CX, 54)} ${fmt('C', 92, 54, 68, 60, 47, 76)} Z`, fill: C.cap},
    // the snapback's opening over the forehead, and its strap with its snaps
    {id: 'capGap', z: 7.2, d: `${fmt('M', 104, 55)} ${fmt('C', 105, 39, 135, 39, 136, 55)} Z`, fill: C.feather},
    {id: 'capStrap', z: 7.3, d: `${fmt('M', 102, 50)} ${fmt('L', 138, 50)} ${fmt('L', 138, 56)} ${fmt('L', 102, 56)} Z`, fill: C.cap, w: LW * 0.7},
    {id: 'capSnaps', z: 7.4, d: `${fmt('M', 109, 53)} ${fmt('L', 131, 53)}`, ink: COL.white, w: LW * 0.5},
    {id: 'capSeam', z: 7.1, d: `${fmt('M', CX, 18)} ${fmt('L', CX, 39)}`, ink: C.capSeam, w: LW * 0.55},
  ];
  // the wash stays inside the head's outline (over it, it greyed the line's inner half: review 17/11)
  if (tint) out.push({id: 'tint', z: 5.5, d: mapPath(HEAD, ([x, y]) => [CX + (x - CX) * 0.965, 100 + (y - 100) * 0.962]), fill: tint, fillOpacity: tint === COL.pale ? 0.75 : 0.6, ink: null});
  return out;
};

type MouthKind = 'soft' | 'smile' | 'grin' | 'laugh' | 'frown' | 'flat' | 'o' | 'shout' | 'smirk' | 'firm' | 'set' | 'wobble' | 'forced' | 'grimace' | 'puff' | 'cry';
type Bill = {cL: number; cR: number; mid: number; open?: number; low?: number; tongue?: boolean; teeth?: boolean; wave?: boolean; hw?: number};
const MOUTHS: Record<MouthKind, Bill> = {
  soft: {cL: 133, cR: 133, mid: 139, low: 7},
  smile: {cL: 128, cR: 128, mid: 142, low: 8},
  grin: {cL: 127, cR: 127, mid: 139, open: 10, low: 7, tongue: true},
  laugh: {cL: 126, cR: 126, mid: 138, open: 24, low: 8, tongue: true},
  frown: {cL: 144, cR: 144, mid: 135, low: 6},
  cry: {cL: 143, cR: 143, mid: 134, open: 12, low: 6},
  flat: {cL: 138, cR: 138, mid: 139, low: 5},
  o: {cL: 139, cR: 139, mid: 135, open: 15, low: 7, hw: 33},
  shout: {cL: 139, cR: 139, mid: 134, open: 34, low: 9, tongue: true},
  smirk: {cL: 140, cR: 127, mid: 139, low: 7},
  firm: {cL: 137, cR: 137, mid: 137, low: 4},
  set: {cL: 131, cR: 131, mid: 138, low: 4},
  wobble: {cL: 139, cR: 139, mid: 138, low: 6, wave: true},
  forced: {cL: 128, cR: 128, mid: 140, open: 8, low: 6, teeth: true, wave: true},
  grimace: {cL: 137, cR: 137, mid: 135, open: 12, low: 7, teeth: true},
  puff: {cL: 138, cR: 138, mid: 137, open: 5, low: 6, hw: 30},
};

/** The bill: a fixed dome on top, the mouth line under it carries the expression (corners up = smile, down = frown). */
const bill = (kind: MouthKind): Part[] => {
  const m = MOUTHS[kind];
  const hw = m.hw ?? 37;
  const L = CX - hw, R = CX + hw;
  const seamCtrl = 2 * m.mid - (m.cL + m.cR) / 2;
  const open = m.open ?? 0, low = m.low ?? 6;
  const lipTop = m.mid + open; // the lower bill's top at the middle
  const lipBot = lipTop + low;
  const lowerTopCtrl = 2 * lipTop - (m.cL + m.cR) / 2;
  const lowerBotCtrl = 2 * lipBot - (m.cL + m.cR) / 2;
  const out: Part[] = [];
  // lower bill (under everything else of the bill)
  out.push({id: 'billLow', z: 12, d: `${fmt('M', L + 3, m.cL + 1)} ${fmt('Q', CX, lowerBotCtrl, R - 3, m.cR + 1)} ${fmt('Q', CX, lowerTopCtrl, L + 3, m.cL + 1)} Z`, fill: C.bill});
  if (open > 0) {
    out.push({id: 'mouth', z: 12.5, d: `${fmt('M', L + 2, m.cL)} ${fmt('Q', CX, seamCtrl, R - 2, m.cR)} ${fmt('Q', CX, lowerTopCtrl + 2, L + 2, m.cL)} Z`, fill: COL.inside, w: LW * 0.8});
    if (m.tongue) out.push({id: 'tongue', z: 12.6, d: ell(CX, lipTop - Math.min(6, open * 0.3), Math.min(15, hw * 0.4), Math.min(8, open * 0.45)), fill: COL.tongue, ink: null});
    if (m.teeth) {
      const y0 = m.mid + 1, y1 = m.mid + open - 1;
      out.push({id: 'teeth', z: 12.7, d: `${fmt('M', CX - 22, y0)} ${fmt('L', CX + 22, y0)} ${fmt('L', CX + 20, y1)} ${fmt('L', CX - 20, y1)} Z`, fill: COL.white, w: LW * 0.6});
      out.push({id: 'teethLines', z: 12.8, d: [-11, 0, 11].map((dx) => `${fmt('M', CX + dx, y0)} ${fmt('L', CX + dx, y1)}`).join(' '), w: LW * 0.5});
    }
    // re-lay the lower bill's top edge over the mouth so the lip reads
    out.push({id: 'lipLine', z: 12.9, d: `${fmt('M', L + 4, m.cL + 1)} ${fmt('Q', CX, lowerTopCtrl + 1, R - 4, m.cR + 1)}`, w: LW * 0.9});
  }
  // upper bill: dome + mouth line
  out.push({id: 'billTop', z: 13, d: `${fmt('M', L, m.cL)} ${fmt('C', L - 1, 108, R + 1, 108, R, m.cR)} ${fmt('Q', CX, seamCtrl, L, m.cL)} Z`, fill: C.bill});
  out.push({id: 'nostrils', z: 13.2, d: `${fmt('M', CX - 13, 121)} ${fmt('Q', CX - 10, 117.5, CX - 7, 121)} ${fmt('M', CX + 7, 121)} ${fmt('Q', CX + 10, 117.5, CX + 13, 121)}`, w: LW * 0.6});
  if (m.wave) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const x = CX - 22 + (44 * i) / 8;
      const t = (x - L) / (R - L);
      const ySeam = (1 - t) * (1 - t) * m.cL + 2 * (1 - t) * t * seamCtrl + t * t * m.cR;
      pts.push([x, ySeam + 3 + (i % 2 ? 3 : -2)]);
    }
    out.push({id: 'wave', z: 13.3, d: poly(pts, false), w: LW * 0.75});
  }
  return out;
};

// ---------------------------------------------------------------- body: a sleeveless hoodie

/**
 * The hoodie: sleeveless, so his wings come out of it (a sleeve made him a person in a duck suit), zipped up to a V at
 * the neck where his white front shows; the hood lies round his neck (its two sides show between his head and his
 * shoulders). The pen skips the stretch of its outline that the head hides.
 */
const HOODIE = [
  fmt('M', 36, 262), fmt('C', 35, 234, 43.5, 210.5, 58.5, 193.8),
  fmt('C', 50, 176, 72, 152, CX, 150), fmt('C', 168, 152, 190, 176, 181.5, 193.8),
  fmt('C', 196.5, 210.5, 205, 234, 204, 262), 'Z',
].join(' ');
const HEAD_PTS = samplePath(HEAD, 12);

const body = (): Part[] => [
  {id: 'hoodie', z: 2, d: HOODIE, line: visibleLine(samplePath(HOODIE, 10), HEAD_PTS), fill: C.hoodie},
  // the hood's rim on each side of his neck
  {id: 'hoodRim', z: 2.1, d: visibleLine(samplePath(`${fmt('M', 70, 194)} ${fmt('C', 64, 180, 72, 166, 86, 160)}`, 8), HEAD_PTS) + ' ' + visibleLine(samplePath(`${fmt('M', 170, 194)} ${fmt('C', 176, 180, 168, 166, 154, 160)}`, 8), HEAD_PTS), w: LW * 0.7},
  // his white front in the V of the zip, and the zip below it
  {id: 'chest', z: 2.2, d: `${fmt('M', 97, 166)} ${fmt('L', 143, 166)} ${fmt('L', CX, 212)} Z`, line: `${fmt('M', 97, 166)} ${fmt('L', CX, 212)} ${fmt('L', 143, 166)}`, fill: C.feather},
  {id: 'zip', z: 2.25, d: `${fmt('M', CX, 212)} ${fmt('L', CX, 262)}`, w: LW * 0.7},
  {id: 'strings', z: 2.3, d: `${fmt('M', 104, 182)} ${fmt('Q', 102, 192, 103, 202)} ${fmt('M', 136, 182)} ${fmt('Q', 138, 192, 137, 202)}`, w: LW * 0.7},
  {id: 'agletL', z: 2.4, dot: [103, 206, 3.6], fill: INK},
  {id: 'agletR', z: 2.4, dot: [137, 206, 3.6], fill: INK},
];

/** Sunglasses on: the logo's look. */
const shadesOn = (): Part[] => {
  const lens = (cx: number) => `${fmt('M', cx - 19, 88)} ${fmt('L', cx + 19, 88)} ${fmt('C', cx + 20, 104, cx + 14, 114, cx, 114)} ${fmt('C', cx - 14, 114, cx - 20, 104, cx - 19, 88)} Z`;
  return [
    {id: 'shadesL', z: 16, d: lens(93), fill: C.lens},
    {id: 'shadesR', z: 16, d: lens(147), fill: C.lens},
    {id: 'shadesBar', z: 16.1, d: `${fmt('M', 74, 89)} ${fmt('L', 166, 89)} ${fmt('M', 74, 89)} ${fmt('L', 45, 86)} ${fmt('M', 166, 89)} ${fmt('L', 195, 86)}`, w: LW * 1.1},
    {id: 'shadesGlint', z: 16.2, d: `${fmt('M', 80, 96)} ${fmt('L', 88, 96)} ${fmt('M', 134, 96)} ${fmt('L', 142, 96)}`, ink: COL.white, w: LW * 0.8},
  ];
};

// ---------------------------------------------------------------- wings, props

/**
 * His wings come out of the hoodie's armholes, at the SIDES of his body just under the hood (review 18/11: rooted on his
 * chest, the armhole's hem across a wing in front of him read as a pocket or a cuff).
 */
const HOODIE_PTS = samplePath(HOODIE, 10);
/** His right side, from the hood at his shoulder down to where the armhole's hem meets it again. */
const SIDE: Pt[] = HOODIE_PTS.filter(([x, y]) => x > CX && y >= 193.5 && y <= 236).sort((a, b) => a[1] - b[1]);
/** The right armhole: its hem curves in from the hood at his shoulder and out again to his side. */
const HEM = samplePath(`${fmt('M', ...SIDE[0])} ${fmt('C', 164, 200, 164, 222, ...SIDE[SIDE.length - 1])}`, 14);
const HOLE: Pt[] = [...HEM, ...[...SIDE].reverse()];
const WING: WingRig = {root: [180, 206], mid: CX, feather: C.feather, cloth: HOODIE_PTS, clothFill: C.hoodie, underZ: 1.5, hole: HOLE, hem: HEM, side: SIDE};
/** A wing in a pose, given as the RIGHT wing (the left one is the same pose mirrored). */
const w = (side: 'L' | 'R', p: WingPose): Part[] => wing(WING, side, p);
/** Both wings in the same pose, mirrored. */
const both = (p: WingPose): Part[] => [...w('L', p), ...w('R', p)];
/** Resting: the wing folded at his side, tucked under the hoodie, its feathers sticking out beside it. */
/** Wings on his hips: bowed out from his side, the feather tips back against the hip. */
const HIP: WingPose = {a0: 140, a1: 220, at: 0.55, soft: 0.28, len: 60, flip: true};
const REST: WingPose = {a0: 100, a1: 160, at: 0.42, soft: 0.2, len: 60, flip: true, tuck: true};
const rest = (side: 'L' | 'R'): Part[] => w(side, REST);

/** The channel's black mug with candlesticks on it (the logo's prop). */
const mug = (x: number, y: number, z: number): Part[] => [
  {id: 'mugHandle', z: z - 0.1, d: `${fmt('M', x + 17, y - 11)} ${fmt('C', x + 34, y - 12, x + 34, y + 12, x + 16, y + 10)}`, w: LW * 1.5},
  {id: 'mug', z, d: `${fmt('M', x - 19, y - 22)} ${fmt('L', x + 19, y - 22)} ${fmt('L', x + 16, y + 18)} ${fmt('Q', x + 16, y + 22, x + 12, y + 22)} ${fmt('L', x - 12, y + 22)} ${fmt('Q', x - 16, y + 22, x - 16, y + 18)} Z`, fill: C.mug},
  {id: 'candleG1', z: z + 0.1, d: `${fmt('M', x - 9, y - 12)} ${fmt('L', x - 9, y + 12)}`, ink: COL.green, w: LW * 0.55},
  {id: 'candleG1b', z: z + 0.15, d: `${fmt('M', x - 9, y - 6)} ${fmt('L', x - 9, y + 6)}`, ink: COL.green, w: LW * 1.5},
  {id: 'candleR', z: z + 0.1, d: `${fmt('M', x, y - 6)} ${fmt('L', x, y + 15)}`, ink: COL.red, w: LW * 0.55},
  {id: 'candleRb', z: z + 0.15, d: `${fmt('M', x, y - 1)} ${fmt('L', x, y + 10)}`, ink: COL.red, w: LW * 1.5},
  {id: 'candleG2', z: z + 0.1, d: `${fmt('M', x + 9, y - 16)} ${fmt('L', x + 9, y + 4)}`, ink: COL.green, w: LW * 0.55},
  {id: 'candleG2b', z: z + 0.15, d: `${fmt('M', x + 9, y - 11)} ${fmt('L', x + 9, y - 1)}`, ink: COL.green, w: LW * 1.5},
  {id: 'steam', z: z + 0.1, d: `${fmt('M', x - 7, y - 30)} ${fmt('Q', x - 12, y - 37, x - 7, y - 44)} ${fmt('M', x + 6, y - 30)} ${fmt('Q', x + 1, y - 37, x + 6, y - 44)}`, ink: COL.gloom, w: LW * 0.75},
];

const phone = (x: number, y: number, z: number, deg = 0): Part[] => [
  {id: 'phone', z, d: place(`${fmt('M', -13, -24)} ${fmt('L', 13, -24)} ${fmt('Q', 16, -24, 16, -21)} ${fmt('L', 16, 21)} ${fmt('Q', 16, 24, 13, 24)} ${fmt('L', -13, 24)} ${fmt('Q', -16, 24, -16, 21)} ${fmt('L', -16, -21)} ${fmt('Q', -16, -24, -13, -24)} Z`, x, y, deg), fill: C.phone},
  {id: 'phoneScreen', z: z + 0.1, d: place(`${fmt('M', -11, -19)} ${fmt('L', 11, -19)} ${fmt('L', 11, 16)} ${fmt('L', -11, 16)} Z`, x, y, deg), fill: C.screen, ink: null},
  {id: 'phoneChart', z: z + 0.2, d: place(`${fmt('M', -8, 10)} ${fmt('L', -3, 2)} ${fmt('L', 2, 6)} ${fmt('L', 8, -10)} ${fmt('M', 3, -10)} ${fmt('L', 8, -10)} ${fmt('L', 8, -5)}`, x, y, deg), ink: COL.green, w: LW * 0.75},
];

type Pose =
  | 'down' | 'tear' | 'droop' | 'hips' | 'mug' | 'chin' | 'point' | 'pray' | 'cross' | 'flex' | 'up' | 'phone' | 'wring'
  | 'shrug' | 'fend' | 'flail' | 'shock' | 'cover' | 'facepalm' | 'nope' | 'chest' | 'present' | 'wave' | 'whoa';

/**
 * Every pose a different body (review 17/11: three emotions sharing one pose read as one), the wing the same shape in
 * all of them. A wing reaches straight for where it goes — to his cheek, his chin, his eyes, across his chest — in one
 * sweep from his side (review 18/11: a wing that went down and turned back up in front of him was an arm bent at the
 * elbow, its end a mitten with a thumb). Given for his right wing (out = to his right); `both` mirrors it.
 */
const POSES: Record<Pose, () => Part[]> = {
  down: () => [...rest('L'), ...rest('R')],
  // wiping a tear off his cheek
  tear: () => [...rest('L'), ...w('R', {a0: -4, a1: -30, at: 0.55, len: 86, z: 21})],
  // both wings hanging limp at his sides
  droop: () => both({a0: 168, a1: 186, at: 0.45, len: 52}),
  // wings on his hips
  hips: () => both(HIP),
  // one wing waving, the other folded
  wave: () => [...rest('L'), ...w('R', {a0: 56, a1: 8, at: 0.5, soft: 0.35, len: 92, z: 21})],
  // the logo's pose: the mug sitting on his wing in front of his chest, the feathers past it
  mug: () => [...rest('L'), ...w('R', {a0: 236, a1: 300, at: 0.55, soft: 0.25, len: 92, z: 21}), ...mug(116, 194, 21.5)],
  // thinking: the wing's tip under his bill
  chin: () => [...rest('L'), ...w('R', {a0: -38, a1: -64, at: 0.55, len: 74, z: 21})],
  // "aha": the wing up beside his head, its tip at the idea (clear of his cheek)
  point: () => [...rest('L'), ...w('R', {a0: 30, a1: 10, at: 0.45, len: 108, z: 21})],
  // hoping: both wing tips together below his bill, the right one over the left
  pray: () => [...w('L', {a0: -36, a1: -76, at: 0.55, len: 74, z: 21}), ...w('R', {a0: -36, a1: -80, at: 0.55, len: 82, z: 21.2})],
  // wings folded across his chest, high: the right one under, the left one over
  cross: () => [...w('R', {a0: 250, a1: 285, at: 0.4, len: 92, z: 20.5}), ...w('L', {a0: 244, a1: 280, at: 0.4, len: 92, z: 21.5})],
  // "do it": the wing raised straight up and out, stiff
  flex: () => [...rest('L'), ...w('R', {a0: 40, a1: 30, len: 96, z: 21})],
  // wings flung up in a V, clear of his head
  up: () => both({a0: 36, a1: 26, len: 100, z: 21}),
  // the phone held up beside his face, the wing's feathers over its lower end
  phone: () => [...rest('L'), ...phone(206, 142, 21, 8), ...w('R', {a0: 34, a1: 8, at: 0.5, len: 58, z: 21.4})],
  // fidgeting: both wing tips together low in front of him
  wring: () => [...w('L', {a0: 210, a1: 262, at: 0.45, soft: 0.3, len: 64, z: 21}), ...w('R', {a0: 210, a1: 262, at: 0.45, soft: 0.3, len: 74, z: 21.2})],
  // a shrug: wings out low, tips turned up: "I don't know" (lower than the startled flap)
  shrug: () => both({a0: 140, a1: 60, at: 0.55, soft: 0.3, len: 64, z: 21}),
  // "whoa": both wings out low, tips down and out
  whoa: () => both({a0: 128, a1: 112, len: 66, z: 21}),
  // afraid: both wings thrown up beside his head, not touching it
  fend: () => both({a0: 34, a1: 46, len: 66, z: 21}),
  // flapping in a panic: one wing up, the other out and down
  flail: () => [...w('L', {a0: 110, a1: 132, len: 64, z: 21}), ...w('R', {a0: 40, a1: 20, len: 92, z: 21})],
  // a startled flap: both wings flung straight out
  shock: () => both({a0: 80, a1: 62, len: 66, z: 21}),
  // crying into his wings: both over his eyes
  cover: () => both({a0: -12, a1: -40, at: 0.55, len: 120, z: 21}),
  // one wing over his eyes
  facepalm: () => [...rest('L'), ...w('R', {a0: -10, a1: -44, at: 0.55, len: 122, z: 21})],
  // "nah": the wing out at his shoulder, its tip flicked up (he looks away)
  nope: () => [...rest('L'), ...w('R', {a0: 92, a1: 36, at: 0.55, soft: 0.3, len: 70, z: 21})],
  // a wing on his chest: "phew"
  // (its tip on the hoodie below the white V)
  chest: () => [...rest('L'), ...w('R', {a0: 228, a1: 262, at: 0.45, len: 60, z: 21})],
  // a wing held out towards what he is talking about (the board), at his waist
  present: () => [...rest('L'), ...w('R', {a0: 118, a1: 92, at: 0.45, len: 60, z: 21})],
};

// ---------------------------------------------------------------- emotions

export type DuckEmotion = {
  vi: string;
  /** Where the series needs it. */
  story: string;
  eyes: EyeKind;
  look?: Pt;
  brows?: Brows;
  mouth: MouthKind;
  pose: Pose;
  sym?: Sym[];
  tint?: 'pale' | 'heat';
  shades?: boolean;
};

/** The 24 emotions: the market's emotion cycle (12) and the states the system teaches (12). */
export const DUCK_EMOTIONS: Record<string, DuckEmotion> = {
  calm: {vi: 'Bình tĩnh', story: 'theo đúng hệ thống', eyes: 'open', look: [0.3, 0], brows: {}, mouth: 'soft', pose: 'down'},
  explain: {vi: 'Giải thích', story: 'trình bày từng phần của hệ thống', eyes: 'open', look: [0.7, 0], brows: {raise: 2}, mouth: 'smile', pose: 'present'},
  patient: {vi: 'Kiên nhẫn đứng ngoài', story: 'đứng ngoài, chờ FTD', eyes: 'open', brows: {raise: 3, tilt: -1}, mouth: 'soft', pose: 'mug', shades: true},
  think: {vi: 'Suy nghĩ', story: 'đặt câu hỏi, so sánh', eyes: 'open', look: [0.55, -0.6], brows: {only: 1, raise: 7, tilt: -2, other: {raise: -1, tilt: 2}}, mouth: 'flat', pose: 'chin'},
  awe: {vi: 'Trầm trồ', story: 'con số làm bất ngờ', eyes: 'wide', look: [0.5, -0.6], brows: {raise: 6, tilt: 2}, mouth: 'o', pose: 'whoa', sym: ['sparkle']},
  aha: {vi: 'Hiểu ra', story: 'nắm được quy tắc', eyes: 'wide', look: [0, -0.2], brows: {raise: 7}, mouth: 'smile', pose: 'point', sym: ['bulb']},
  hopeful: {vi: 'Hy vọng', story: 'nỗ lực phục hồi', eyes: 'open', look: [0.3, -0.75], brows: {raise: 5, tilt: 4}, mouth: 'soft', pose: 'pray', sym: ['blush']},
  happy: {vi: 'Vui', story: 'chốt lãi theo kế hoạch', eyes: 'happy', brows: {raise: 4}, mouth: 'grin', pose: 'wave', sym: ['blush']},
  confident: {vi: 'Tự tin', story: 'FTD xác nhận, giải ngân', eyes: 'open', brows: {only: 1, raise: 6, tilt: -1, other: {tilt: -2}}, mouth: 'smirk', pose: 'cross', shades: true},
  determined: {vi: 'Quyết tâm', story: 'kỷ luật, cắt lỗ đúng điểm', eyes: 'open', look: [0.4, 0], brows: {tilt: -4, w: LW * 1.55}, mouth: 'set', pose: 'flex'},
  euphoric: {vi: 'Hưng phấn', story: 'đỉnh của chu kỳ', eyes: 'star', brows: {raise: 7}, mouth: 'laugh', pose: 'up'},
  greedy: {vi: 'Tham lam · FOMO', story: 'mua đuổi theo đám đông', eyes: 'dollar', brows: {raise: 6}, mouth: 'grin', pose: 'phone', sym: ['money']},
  anxious: {vi: 'Lo lắng', story: 'phiên phân phối thứ ba', eyes: 'open', look: [-0.75, 0], brows: {raise: 3, tilt: 5}, mouth: 'wobble', pose: 'wring', sym: ['sweat']},
  denial: {vi: 'Chối bỏ', story: '"chỉ là điều chỉnh thôi"', eyes: 'open', look: [-0.8, 0], brows: {raise: 3, tilt: 5}, mouth: 'forced', pose: 'nope', sym: ['sweats']},
  fear: {vi: 'Sợ hãi', story: 'thủng hỗ trợ', eyes: 'wide', look: [0, 0.2], brows: {raise: 7, tilt: 6}, mouth: 'grimace', pose: 'fend', sym: ['shake', 'sweat'], tint: 'pale'},
  panic: {vi: 'Hoảng loạn', story: 'bán tháo đúng đáy', eyes: 'tiny', brows: {raise: 7, tilt: 7}, mouth: 'shout', pose: 'flail', sym: ['sweats'], tint: 'pale'},
  shock: {vi: 'Sốc', story: 'phiên giảm sàn', eyes: 'tiny', brows: {raise: 9}, mouth: 'o', pose: 'shock', sym: ['bang', 'crash']},
  sad: {vi: 'Buồn', story: 'khoản lỗ đầu tiên', eyes: 'sad', look: [0, 0.6], brows: {raise: 2, tilt: 6}, mouth: 'frown', pose: 'tear', sym: ['tear']},
  despair: {vi: 'Tuyệt vọng', story: 'gồng lỗ, cháy tài khoản', eyes: 'closed', brows: {raise: 2, tilt: 7}, mouth: 'cry', pose: 'cover', sym: ['cloud']},
  regret: {vi: 'Hối hận', story: 'biết vậy đã cắt lỗ', eyes: 'squeeze', brows: {tilt: 5}, mouth: 'wobble', pose: 'facepalm', sym: ['sweats']},
  angry: {vi: 'Tức giận', story: '"tại lái, tại cá mập"', eyes: 'angry', brows: {tilt: -7, w: LW * 1.6}, mouth: 'grimace', pose: 'hips', sym: ['vein', 'steam'], tint: 'heat'},
  confused: {vi: 'Bối rối', story: 'không có hệ thống', eyes: 'spiral', brows: {only: -1, raise: 7, tilt: -3, other: {raise: -2, tilt: 3}}, mouth: 'wobble', pose: 'shrug', sym: ['question']},
  tired: {vi: 'Mệt mỏi', story: 'đu đỉnh nhiều vòng', eyes: 'half', brows: {raise: -1, tilt: 3}, mouth: 'flat', pose: 'droop', sym: ['zzz']},
  relief: {vi: 'Nhẹ nhõm', story: 'cắt lỗ kịp lúc', eyes: 'closed', brows: {raise: 4, tilt: 3}, mouth: 'puff', pose: 'chest', sym: ['sweat', 'exhale']},
};

/** The order of the expression sheet: the emotion cycle first, then the system's states. */
export const DUCK_ORDER = [
  'hopeful', 'happy', 'greedy', 'euphoric', 'anxious', 'denial', 'fear', 'panic', 'despair', 'sad', 'tired', 'relief',
  'calm', 'explain', 'patient', 'think', 'aha', 'awe', 'confident', 'determined', 'shock', 'regret', 'angry', 'confused',
];

/** The face's colour under a tint (the tint is a see-through wash over the white head). */
const TINTED: Record<string, string> = {pale: '#DBE8F8', heat: '#FBD2CA'};

export const drawDuck = (emo: string): Part[] => {
  const e = DUCK_EMOTIONS[emo] ?? DUCK_EMOTIONS.calm;
  const tint = e.tint === 'pale' ? COL.pale : e.tint === 'heat' ? COL.heat : undefined;
  const face: FaceGeo = e.tint ? {...FACE, skin: TINTED[e.tint]} : FACE;
  const parts: Part[] = [...body(), ...head(tint), ...bill(e.mouth), ...POSES[e.pose]()];
  if (e.shades) {
    parts.push(...shadesOn());
    // brows show above the glasses
    parts.push(...brows(face, e.brows).map((p) => ({...p, z: 17})));
  } else {
    // a wing over his eyes hides them (a wing is too narrow to cover a closed eye's whole line: its ends poked out)
    const hidden = e.pose === 'cover' ? /^eye[LR]/ : e.pose === 'facepalm' ? /^eyeR/ : null;
    parts.push(...eyes(e.eyes, face, e.look ?? [0, 0]).filter((p) => !hidden || !hidden.test(p.id)));
    parts.push(...brows(face, e.brows));
  }
  parts.push(...symbols(e.sym, SYMS));
  return parts;
};
