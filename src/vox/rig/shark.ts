/**
 * Cá mập — the shark: the big money that buys quietly at the bottom and sells to the crowd at the top. A cute villain
 * (grey-blue, a dorsal fin, the toothy grin, a dark waistcoat and a red tie), so the audience's own word "cá mập" needs
 * no caption. Same bust framing and face language as the duck: head 158 of 240 units. A shark has no hands (user
 * 2026-11-18: "also modify the hand and each pose of the shark and the sheep character"): he gestures with his two
 * pectoral FINS (src/vox/rig/wings.ts, one fin shape in every pose) — short, broad, round-tipped, held out from his
 * sides the way a shark holds them ("Re-build the hand of the shark character", "more natural", same day) — and his
 * waistcoat has no sleeves, so they come out from under its armholes.
 */
import {INK, LW, ell, fmt, mirror, poly, samplePath, visibleLine, type Part, type Pt} from './kit.ts';
import {FIN, wing, type WingPose, type WingRig} from './wings.ts';
import {COL, brows, eyes, symbols, type Brows, type EyeKind, type FaceGeo, type Sym, type SymGeo} from './face.ts';
export const SHARK_COL = {
  skin: '#7398C4',
  belly: '#E6EEF6',
  gill: '#4E6E96',
  suit: '#2E3646',
  lapel: '#4A5468',
  shirt: '#FFFFFF',
  tie: '#D7372F',
  bag: '#C9A45C',
  bagDeep: '#5C4410',
} as const;
const C = SHARK_COL;

export const SHARK_BOX = {w: 240, h: 262} as const;
const CX = 120;

const FACE: FaceGeo = {
  eyeL: [91, 90], eyeR: [149, 90], rx: 12.5, ry: 14.5, pupil: 6.6,
  skin: C.skin, sclera: COL.white, browY: 68, browLen: 26, line: INK, z: 10,
};
const SYMS: SymGeo = {
  top: [CX, 0], right: [198, 64], left: [42, 64], cheekL: [66, 122], cheekR: [174, 122], cheek: [11, 6],
  cx: CX, cy: 108, half: 80, mouth: [168, 134], z: 30,
};

const HEAD = `${fmt('M', CX, 30)} ${fmt('C', 165, 30, 197, 70, 199, 116)} ${fmt('C', 201, 152, 168, 178, CX, 178)} ${fmt('C', 72, 178, 39, 152, 41, 116)} ${fmt('C', 43, 70, 75, 30, CX, 30)} Z`;

const head = (): Part[] => [
  // the dorsal fin, leaning back (to the left when he faces right)
  {id: 'fin', z: 4, d: `${fmt('M', 98, 40)} ${fmt('C', 95, 26, 90, 14, 82, 4)} ${fmt('C', 106, 6, 130, 16, 142, 38)} Z`, fill: C.skin},
  {id: 'head', z: 5, d: HEAD, fill: C.skin},
  // the pale belly over the jaw: only its top edge is a line
  {id: 'belly', z: 5.5, d: `${fmt('M', 46, 128)} ${fmt('C', 70, 108, 170, 108, 194, 128)} ${fmt('C', 190, 160, 162, 178, CX, 178)} ${fmt('C', 78, 178, 50, 160, 46, 128)} Z`,
    line: `${fmt('M', 46, 128)} ${fmt('C', 70, 108, 170, 108, 194, 128)}`, fill: C.belly, w: LW * 0.75},
  {id: 'gills', z: 6, d: [0, 1].map((i) => `${fmt('M', 64 + i * 7, 98 + i * 2)} ${fmt('L', 66 + i * 7, 112 + i * 2)} ${fmt('M', 176 - i * 7, 98 + i * 2)} ${fmt('L', 174 - i * 7, 112 + i * 2)}`).join(' '), ink: C.gill, w: LW * 0.75},
];

type MouthKind = 'grin' | 'smirk' | 'laugh' | 'o' | 'frown' | 'grimace' | 'flat';
type Mouth = {cL: number; cR: number; mid: number; open: number; low?: boolean; hw?: number};
const MOUTHS: Record<MouthKind, Mouth> = {
  grin: {cL: 126, cR: 126, mid: 146, open: 8},
  smirk: {cL: 136, cR: 122, mid: 144, open: 7},
  laugh: {cL: 124, cR: 124, mid: 142, open: 26, low: true},
  o: {cL: 142, cR: 142, mid: 126, open: 34, low: true, hw: 15},
  frown: {cL: 150, cR: 150, mid: 138, open: 6},
  grimace: {cL: 150, cR: 150, mid: 134, open: 13, low: true},
  flat: {cL: 140, cR: 140, mid: 141, open: 5},
};

/** The toothy mouth: a dark opening between two lips, a row of white teeth hanging from the upper one. */
const mouth = (kind: MouthKind): Part[] => {
  const m = MOUTHS[kind];
  const hw = m.hw ?? 46;
  const L = CX - hw, R = CX + hw;
  const up = 2 * m.mid - (m.cL + m.cR) / 2; // upper lip control (passes through mid)
  const lo = 2 * (m.mid + m.open) - (m.cL + m.cR) / 2;
  const at = (t: number, ctrl: number): Pt => {
    const x = (1 - t) * (1 - t) * L + 2 * (1 - t) * t * CX + t * t * R;
    const y = (1 - t) * (1 - t) * m.cL + 2 * (1 - t) * t * ctrl + t * t * m.cR;
    return [x, y];
  };
  const out: Part[] = [{id: 'mouth', z: 12, d: `${fmt('M', L, m.cL)} ${fmt('Q', CX, up, R, m.cR)} ${fmt('Q', CX, lo, L, m.cL)} Z`, fill: COL.inside}];
  // teeth: triangles along the upper lip, pointing down
  const n = hw > 30 ? 7 : 4;
  const teeth: Pt[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const t = 0.08 + (0.84 * i) / (n * 2);
    const p = at(t, up);
    teeth.push(i % 2 ? [p[0], p[1] + Math.min(9, m.open * 0.8 + 2)] : p);
  }
  out.push({id: 'teeth', z: 12.5, d: poly([...teeth, at(0.92, up), at(0.08, up)]), fill: COL.white, w: LW * 0.55});
  if (m.low) {
    const bot: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = 0.18 + (0.64 * i) / 8;
      const p = at(t, lo);
      bot.push(i % 2 ? [p[0], p[1] - 7] : p);
    }
    out.push({id: 'teethLow', z: 12.5, d: poly([...bot, at(0.82, lo), at(0.18, lo)]), fill: COL.white, w: LW * 0.55});
  }
  out.push({id: 'lips', z: 12.8, d: `${fmt('M', L, m.cL)} ${fmt('Q', CX, up, R, m.cR)} ${fmt('Q', CX, lo, L, m.cL)} Z`, w: LW * 1.0});
  return out;
};

/**
 * A dark WAISTCOAT (review 18/11: lapels made it a suit, so a man in a shark suit): the white shirt and the red tie in
 * its V-neck, two buttons below the tie, no lapels and no sleeves. His fins stick out from behind it at his sides (the
 * 18/11 deep armholes showed strips of his blue body down his sides that read as arms, the fins on their ends as
 * hands). The pen skips what his head hides.
 */
const VEST = `${fmt('M', 34, 262)} ${fmt('C', 32, 214, 66, 170, CX, 166)} ${fmt('C', 174, 170, 208, 214, 206, 262)} Z`;
const HEAD_PTS = samplePath(HEAD, 12);

const body = (): Part[] => [
  {id: 'vest', z: 1, d: VEST, line: visibleLine(samplePath(VEST, 10), HEAD_PTS), fill: C.suit},
  {id: 'shirt', z: 2, d: `${fmt('M', 96, 170)} ${fmt('L', CX, 222)} ${fmt('L', 144, 170)} Z`, fill: C.shirt, w: LW * 0.8},
  {id: 'tieKnot', z: 3, d: `${fmt('M', 113, 178)} ${fmt('L', 127, 178)} ${fmt('L', 124, 189)} ${fmt('L', 116, 189)} Z`, fill: C.tie, w: LW * 0.8},
  {id: 'tie', z: 3, d: `${fmt('M', 116, 189)} ${fmt('L', 124, 189)} ${fmt('L', 130, 226)} ${fmt('L', CX, 238)} ${fmt('L', 110, 226)} Z`, fill: C.tie, w: LW * 0.8},
  {id: 'buttons', z: 3.1, dot: [CX, 248, 3.4], fill: C.lapel},
  {id: 'button2', z: 3.1, dot: [CX, 258, 3.4], fill: C.lapel},
];

/**
 * His fins stick out from his sides as a fish's do: each one's root is behind his body (`tuck`), so his outline runs
 * unbroken across it and only the fin itself shows, broad where it leaves him. Resting, a shark holds them out from his
 * sides and a little down — never hanging limp, never across his chest (review 18/11: a fin across the chest read as a
 * forearm, folded arms, a mitten).
 */
const FINS: WingRig = {root: [172, 200], mid: CX, feather: C.skin, underZ: 0.5, blade: FIN};
/** A fin in a pose, given as the RIGHT fin (the left one is the same pose mirrored). */
const f = (side: 'L' | 'R', p: WingPose): Part[] => wing(FINS, side, {...p, tuck: true});
const both = (p: WingPose): Part[] => [...f('L', p), ...f('R', p)];
/** Resting: out from his side and a little down. */
const REST: WingPose = {a0: 104, a1: 124, at: 0.5, len: 70};
const rest = (side: 'L' | 'R'): Part[] => f(side, REST);

/** A money bag round (x, y), `k` its size: a full sack tied at the neck, the tied top flaring above it, a $ on it. */
const bag = (x: number, y: number, z: number, k = 1): Part[] => {
  const P = (dx: number, dy: number): [number, number] => [x + dx * k, y + dy * k];
  return [
    {id: 'bag', z, d: `${fmt('M', ...P(-8, -20))} ${fmt('C', ...P(-32, -8), ...P(-34, 28), ...P(0, 28))} ${fmt('C', ...P(34, 28), ...P(32, -8), ...P(8, -20))} Z`, fill: C.bag},
    {id: 'bagTie', z: z + 0.6, d: `${fmt('M', ...P(-8, -20))} ${fmt('L', ...P(-14, -32))} ${fmt('L', ...P(0, -26))} ${fmt('L', ...P(14, -32))} ${fmt('L', ...P(8, -20))}`, fill: C.bag, w: LW * 0.9},
    {id: 'bagMark', z: z + 0.2, text: {s: '$', x: x - 9 * k, y: y + 16 * k, size: 30 * k, color: C.bagDeep}},
  ];
};
/** The bag on his left fin (drawn on the right, then mirrored with it): it sits on the fin's top edge. */
const bagL = (): Part[] => mirror(bag(212, 176, 21.6, 0.7), CX * 2);
/** A stack of `n` gold coins, its foot at (x, y): the shares he is quietly keeping (his fin lies over its top). */
const coins = (x: number, y: number, z: number, n = 6): Part[] => {
  const top = y - 2 - n * 5;
  return [
    {id: 'coins', z, d: `${fmt('M', x - 14, top)} ${fmt('L', x - 14, y - 2)} ${fmt('C', x - 14, y + 4, x + 14, y + 4, x + 14, y - 2)} ${fmt('L', x + 14, top)} Z`, fill: C.bag},
    {id: 'coinsTop', z: z + 0.1, d: ell(x, top, 14, 5), fill: C.bag},
    {id: 'coinEdges', z: z + 0.2, d: Array.from({length: n - 1}, (_, i) => {
      const yy = top + 5 * (i + 1);
      return `${fmt('M', x - 14, yy)} ${fmt('C', x - 14, yy + 5, x + 14, yy + 5, x + 14, yy)}`;
    }).join(' '), w: LW * 0.6},
  ];
};

type Pose = 'down' | 'rake' | 'bag' | 'point' | 'shock' | 'flare';
/**
 * One pose per emotion, the fin the same shape in all of them, and always out from his side (review 18/11: a fin swung
 * across his chest, crossed or meeting the other, read as a forearm, folded arms, a mitten): calm holds them out and
 * down, annoyed sticks them straight out, startled flings them up. Given for his right fin; `both` mirrors it.
 */
const POSES: Record<Pose, () => Part[]> = {
  down: () => [...rest('L'), ...rest('R')],
  // the schemer: his fin laid over a stack of coins at his side, quietly keeping them
  rake: () => [...rest('L'), ...coins(214, 258, 0.3, 5), ...f('R', {a0: 114, a1: 128, at: 0.5, len: 72})],
  // gloating: the money bag sitting on his fin, held out level, away from the crowd
  bag: () => [...rest('R'), ...f('L', {a0: 96, a1: 86, at: 0.5, len: 64}), ...bagL()],
  // luring the crowd: the fin held out and up towards them
  point: () => [...rest('L'), ...f('R', {a0: 82, a1: 70, at: 0.5, len: 66})],
  // startled: both fins flung up
  shock: () => both({a0: 58, a1: 40, at: 0.5, len: 68}),
  // annoyed: both fins stuck straight out, stiff
  flare: () => both({a0: 90, a1: 94, at: 0.5, len: 66}),
};

export type SharkEmotion = {vi: string; story: string; eyes: EyeKind; look?: Pt; brows?: Brows; mouth: MouthKind; pose: Pose; sym?: Sym[]};

export const SHARK_EMOTIONS: Record<string, SharkEmotion> = {
  calm: {vi: 'Bình thản', story: 'đứng sau thị trường', eyes: 'open', brows: {tilt: -1}, mouth: 'flat', pose: 'down'},
  sly: {vi: 'Ranh mãnh', story: 'gom hàng âm thầm', eyes: 'half', look: [0.9, 0], brows: {only: 1, raise: 5, tilt: -2, other: {tilt: -4}}, mouth: 'smirk', pose: 'rake'},
  happy: {vi: 'Hả hê', story: 'bán cho đám đông', eyes: 'happy', brows: {raise: 4, tilt: -1}, mouth: 'laugh', pose: 'bag'},
  point: {vi: 'Chỉ trỏ', story: 'dụ đám đông mua', eyes: 'wink', look: [0.9, 0], brows: {raise: 4, tilt: -2}, mouth: 'grin', pose: 'point'},
  shock: {vi: 'Bất ngờ', story: 'tin bất ngờ', eyes: 'tiny', brows: {raise: 9}, mouth: 'o', pose: 'shock', sym: ['bang']},
  angry: {vi: 'Bực bội', story: 'không rũ được hàng', eyes: 'angry', brows: {tilt: -7, w: LW * 1.6}, mouth: 'grimace', pose: 'flare', sym: ['vein']},
};
export const SHARK_ORDER = ['calm', 'sly', 'happy', 'point', 'shock', 'angry'];

export const drawShark = (emo: string): Part[] => {
  const e = SHARK_EMOTIONS[emo] ?? SHARK_EMOTIONS.calm;
  return [
    ...body(), ...head(), ...mouth(e.mouth), ...POSES[e.pose](),
    ...eyes(e.eyes, FACE, e.look ?? [0, 0]), ...brows(FACE, e.brows), ...symbols(e.sym, SYMS),
  ];
};

