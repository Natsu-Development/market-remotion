/**
 * Cừu — the sheep, the crowd ("tâm lý bầy đàn"): white wool, a dark face, big white eyes that pop on it, the brows and
 * the mouth drawn in a light line. `drawSheep` is one sheep; `drawHerd` is three — the crowd — the front one with the
 * whole emotion, two behind it that share its face. Same bust framing as the duck: face 112 + ears of 240 units.
 */
import {INK, LW, ell, fmt, inPoly, mirror, place, poly, mapPath, samplePath, type Part, type Pt} from './kit.ts';
import {edges, piece, profile, spine, type WingPose} from './wings.ts';
import {COL, brows, eyes, symbols, type Brows, type EyeKind, type FaceGeo, type Sym, type SymGeo} from './face.ts';

export const SHEEP_COL = {
  wool: '#FBF8F1',
  woolShade: '#E9E3D6',
  face: '#4A4F5C',
  muzzle: '#5E6472',
  light: '#F2EEE6',
  ear: '#4A4F5C',
  earIn: '#E7A9A0',
  nose: '#E59A93',
  hoof: '#24272D',
} as const;
const C = SHEEP_COL;

export const SHEEP_BOX = {w: 240, h: 262} as const;
export const HERD_BOX = {w: 384, h: 262} as const;
const CX = 120;

const FACE: FaceGeo = {
  eyeL: [97, 117], eyeR: [143, 117], rx: 13.5, ry: 15.5, pupil: 7.2,
  skin: C.face, sclera: COL.white, browY: 84, browLen: 24, line: C.light, browInk: INK, z: 10,
};
// the eye's outline: a dark line round the white reads better than a light one
const EYE_LINE = INK;
const SYMS: SymGeo = {
  top: [CX, 22], right: [186, 74], left: [54, 74], cheekL: [80, 136], cheekR: [160, 136], cheek: [9, 5.5],
  cx: CX, cy: 70, half: 64, mouth: [140, 154], z: 30,
};

/** A scalloped outline through `pts` (wool): each span bulges `bump` away from `centre`. */
const scallop = (pts: Pt[], centre: Pt, bump: number, close = true): string => {
  let d = fmt('M', ...pts[0]);
  const n = close ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const vx = m[0] - centre[0], vy = m[1] - centre[1];
    const L = Math.hypot(vx, vy) || 1;
    d += ` ${fmt('Q', m[0] + (vx / L) * bump * 2, m[1] + (vy / L) * bump * 2, ...b)}`;
  }
  return close ? `${d} Z` : d;
};
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): Pt[] =>
  Array.from({length: n + 1}, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Pt;
  });

const WOOL = `${scallop(arc(CX, 262, 94, 100, 180, 360, 9), [CX, 262], 6, false)} Z`;
const WOOL_PTS = samplePath(WOOL, 6);
const body = (): Part[] => [{id: 'wool', z: 1, d: WOOL, fill: C.wool}];

/** Turn a path about `c` by `deg` (clockwise on the page). */
const turn = (d: string, c: Pt, deg: number): string => {
  const a = (deg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  return mapPath(d, ([x, y]) => [c[0] + (x - c[0]) * co - (y - c[1]) * si, c[1] + (x - c[0]) * si + (y - c[1]) * co]);
};
/** The head; `droop` turns the ears down by that many degrees about their roots (fear, panic, sadness). */
const head = (droop = 0): Part[] => headParts().map((p) => {
  if (!droop || !/^ear[LR]/.test(p.id) || !p.d) return p;
  const left = p.id.startsWith('earL');
  return {...p, d: turn(p.d, left ? [73, 108] : [167, 108], left ? -droop : droop)};
});
const headParts = (): Part[] => [
  // ears out to the sides and a little down (shorter than a goat's, so three sheep can stand close)
  {id: 'earL', z: 4, d: `${fmt('M', 72, 102)} ${fmt('C', 56, 92, 34, 98, 24, 116)} ${fmt('C', 38, 126, 60, 122, 74, 114)} Z`, fill: C.ear},
  {id: 'earLIn', z: 4.1, d: `${fmt('M', 64, 106)} ${fmt('C', 54, 101, 42, 105, 36, 114)} ${fmt('C', 44, 119, 56, 117, 64, 112)} Z`, fill: C.earIn, ink: null},
  {id: 'earR', z: 4, d: `${fmt('M', 168, 102)} ${fmt('C', 184, 92, 206, 98, 216, 116)} ${fmt('C', 202, 126, 180, 122, 166, 114)} Z`, fill: C.ear},
  {id: 'earRIn', z: 4.1, d: `${fmt('M', 176, 106)} ${fmt('C', 186, 101, 198, 105, 204, 114)} ${fmt('C', 196, 119, 184, 117, 176, 112)} Z`, fill: C.earIn, ink: null},
  {id: 'face', z: 5, d: ell(CX, 126, 52, 58), fill: C.face},
  {id: 'muzzle', z: 5.5, d: ell(CX, 160, 31, 20), fill: C.muzzle, ink: null},
  {id: 'nose', z: 6, d: `${fmt('M', 112, 146)} ${fmt('Q', CX, 143, 128, 146)} ${fmt('Q', 126, 153, CX, 155)} ${fmt('Q', 114, 153, 112, 146)} Z`, fill: C.nose, w: LW * 0.6},
  // the wool tuft covers the forehead: the brows are drawn on it, in ink
  {id: 'tuft', z: 7, d: scallop(arc(CX, 70, 62, 27, 0, 360, 12).slice(0, 12), [CX, 70], 5), fill: C.wool},
];

type MouthKind = 'smile' | 'grin' | 'o' | 'frown' | 'wobble' | 'shout' | 'flat';
/** Light lines on the dark muzzle (y ≈ 152). */
const mouth = (kind: MouthKind): Part[] => {
  const y = 164, L = C.light;
  switch (kind) {
    case 'smile': return [{id: 'mouth', z: 12, d: `${fmt('M', CX, 155)} ${fmt('L', CX, 160)} ${fmt('M', 106, 159)} ${fmt('Q', 113, 168, CX, 160)} ${fmt('Q', 127, 168, 134, 159)}`, ink: L, w: LW * 0.9}];
    case 'flat': return [{id: 'mouth', z: 12, d: `${fmt('M', CX, 155)} ${fmt('L', CX, 161)} ${fmt('M', 108, 163)} ${fmt('L', 132, 163)}`, ink: L, w: LW * 0.9}];
    case 'grin': return [{id: 'mouth', z: 12, d: `${fmt('M', 103, 158)} ${fmt('Q', CX, 160, 137, 158)} ${fmt('Q', 133, 176, CX, 176)} ${fmt('Q', 107, 176, 103, 158)} Z`, fill: COL.inside, ink: L, w: LW * 0.8},
      {id: 'tongue', z: 12.2, d: ell(CX, 171, 8, 4.5), fill: COL.tongue, ink: null}];
    case 'o': return [{id: 'mouth', z: 12, d: ell(CX, y + 2, 8, 10), fill: COL.inside, ink: L, w: LW * 0.8}];
    case 'shout': return [{id: 'mouth', z: 12, d: ell(CX, y + 4, 15, 15), fill: COL.inside, ink: L, w: LW * 0.8},
      {id: 'tongue', z: 12.2, d: ell(CX, y + 13, 9, 5), fill: COL.tongue, ink: null}];
    case 'frown': return [{id: 'mouth', z: 12, d: `${fmt('M', 106, 170)} ${fmt('Q', CX, 156, 134, 170)}`, ink: L, w: LW * 0.9}];
    case 'wobble': return [{id: 'mouth', z: 12, d: poly([[104, 166], [108, 162], [112, 166], [116, 162], [120, 166], [124, 162], [128, 166], [132, 162], [136, 166]], false), ink: L, w: LW * 0.8}];
  }
};

/**
 * Its front legs: a sheep has hooves, not hands (user 2026-11-18: "also modify the hand and each pose of the shark and
 * the sheep character"; "make the hand of all character more natural"). Each leg is dark like its face, thicker where it
 * leaves the fleece and slimmer down to the hoof, a knee halfway (a raised leg bends there, softly), and it ends in a
 * CLOVEN hoof — two rounded toes and the split between them, near black, flaring a little past the slim shank: never a
 * mitten or a fist. It comes out from under the fleece at its side, as a sheep's leg does: its root lies under the wool,
 * the wool's own edge across it, and from where it is out it goes over everything (a hoof to its cheek). One leg and one
 * hoof in every pose (built on the wings' spine, src/vox/rig/wings.ts): a gesture is only where the leg goes. Given as
 * the RIGHT leg; the left one is mirrored.
 */
const LEG_ROOT: Pt = [178, 214];
/** Half its width along it (0 in the fleece … 1 at the hoof): the forearm, the knee, the slim shank. */
const LEG_W = profile([[0, 8.8], [0.4, 7], [0.52, 7.6], [0.66, 5.8], [0.86, 4.8], [1, 5.2]]);
/** The board's paper (src/vox/theme.ts, cream-smooth): a rim of it round a leg keeps it apart from a dark face behind. */
const PAPER = '#F5EBD7';
const RIM = 3;
/**
 * The hoof round the leg's end (0, 0), pointing up: its top crosses the shank, barely wider than it, and it splits into
 * two pointed toes with an open V between them (review 18/11: a round knob wider than the leg read as a mitten, a dark
 * blob with a dark split as a fist).
 */
const HOOF = [
  fmt('M', -5.6, 3), fmt('L', -5.6, 0), fmt('C', -5.9, -4, -5.4, -9, -3.9, -12.6), fmt('C', -3.3, -14, -2.2, -14.6, -1.6, -13.4),
  fmt('L', 0, -6), fmt('L', 1.6, -13.4), fmt('C', 2.2, -14.6, 3.3, -14, 3.9, -12.6), fmt('C', 5.4, -9, 5.9, -4, 5.6, 0),
  fmt('L', 5.6, 3), 'Z',
].join(' ');
/** The paper behind the hoof: solid, so its split shows paper even over a dark face. */
const HOOF_RIM = `${fmt('M', -8.6, 4)} ${fmt('L', -8.6, -6)} ${fmt('C', -8.6, -14, -4.4, -17.8, 0, -17.8)} ${fmt('C', 4.4, -17.8, 8.6, -14, 8.6, -6)} ${fmt('L', 8.6, 4)} Z`;

const leg = (side: 'L' | 'R', p: WingPose): Part[] => {
  const z = p.z ?? 21;
  const {S, A} = spine(LEG_ROOT, p);
  const {front, rear, cap} = edges(S, A, LEG_W, LEG_W);
  const end = S[S.length - 1], deg = (A[A.length - 1] * 180) / Math.PI;
  // under the wool until its whole width is out of it, over everything from there
  const out = (q: {p: Pt}) => !inPoly(q.p, WOOL_PTS);
  const seam = Math.max(front.find(out)?.s ?? 1, rear.find(out)?.s ?? 1) + 0.02;
  // a rim of paper round the leg and the hoof, under them: over a dark face (its own, or a sheep's behind it in the
  // herd) the dark leg would vanish (review 18/11)
  const halo = edges(S, A, (t) => LEG_W(t) + RIM, (t) => LEG_W(t) + RIM);
  const right: Part[] = [
    {id: 'legRootR', z: 0.5, ...piece(front, rear, 0, seam + 0.03), fill: C.face},
    {id: 'legRimR', z: z - 0.05, d: piece(halo.front, halo.rear, seam + 0.06, 1, halo.cap).d, fill: PAPER, ink: null},
    {id: 'hoofRimR', z: z + 0.25, d: place(HOOF_RIM, end[0], end[1], deg), fill: PAPER, ink: null},
    {id: 'legR', z, ...piece(front, rear, seam, 1, cap), fill: C.face},
    {id: 'hoofR', z: z + 0.3, d: place(HOOF, end[0], end[1], deg), fill: C.hoof},
  ];
  return side === 'R' ? right : mirror(right, CX * 2).map((q) => ({...q, id: q.id.replace(/R$/, 'L')}));
};
const legs = (p: WingPose): Part[] => [...leg('L', p), ...leg('R', {...p, z: (p.z ?? 21) + 0.5})];

const phone = (x: number, y: number, z: number): Part[] => [
  {id: 'phone', z, d: `${fmt('M', x - 13, y - 23)} ${fmt('L', x + 13, y - 23)} ${fmt('L', x + 13, y + 23)} ${fmt('L', x - 13, y + 23)} Z`, fill: '#2F343D'},
  {id: 'phoneScreen', z: z + 0.1, d: `${fmt('M', x - 10, y - 18)} ${fmt('L', x + 10, y - 18)} ${fmt('L', x + 10, y + 15)} ${fmt('L', x - 10, y + 15)} Z`, fill: '#D9F0E1', ink: null},
  {id: 'phoneChart', z: z + 0.2, d: `${fmt('M', x - 7, y + 9)} ${fmt('L', x - 2, y + 1)} ${fmt('L', x + 2, y + 5)} ${fmt('L', x + 7, y - 11)} ${fmt('M', x + 2, y - 11)} ${fmt('L', x + 7, y - 11)} ${fmt('L', x + 7, y - 6)}`, ink: COL.green, w: LW * 0.75},
];

type Pose = 'down' | 'point' | 'phone' | 'cheer' | 'flail' | 'tear';
/** One pose per emotion; the legs are tucked out of sight when it is calm, and when it cowers in fear. */
const POSES: Record<Pose, () => Part[]> = {
  down: () => [],
  // awe: one hoof up, pointing up and out at the price going up (its eyes follow it)
  point: () => leg('L', {a0: 44, a1: 24, at: 0.5, soft: 0.14, len: 78}),
  // FOMO: its phone held up beside it, the hoof over the phone's lower end (out from its cheek: at the cheek it read as
  // a call)
  phone: () => [...phone(212, 152, 21.6), ...leg('R', {a0: 46, a1: 30, len: 58, z: 22})],
  // a cheer: both hooves up in a V beside its head
  cheer: () => legs({a0: 40, a1: 16, at: 0.5, soft: 0.14, len: 76}),
  // panic: legs flailing, both up and out at different heights (one clear of its ear)
  flail: () => [...leg('L', {a0: 52, a1: 32, at: 0.5, soft: 0.14, len: 70}), ...leg('R', {a0: 66, a1: 44, at: 0.5, soft: 0.14, len: 58, z: 21.5})],
  // wiping a tear off its cheek, the leg bent, lying along its face
  tear: () => leg('R', {a0: 2, a1: -26, at: 0.5, len: 64}),
};

export type SheepEmotion = {vi: string; story: string; eyes: EyeKind; look?: Pt; brows?: Brows; mouth: MouthKind; pose: Pose; sym?: Sym[]; ears?: number};

export const SHEEP_EMOTIONS: Record<string, SheepEmotion> = {
  calm: {vi: 'Bình thường', story: 'đám đông', eyes: 'open', look: [0.3, 0], brows: {}, mouth: 'smile', pose: 'down'},
  awe: {vi: 'Trầm trồ', story: 'giá tăng, ai cũng khen', eyes: 'wide', look: [-0.5, -0.7], brows: {raise: 6, tilt: 2}, mouth: 'o', pose: 'point', sym: ['up']},
  greedy: {vi: 'Hám lời · FOMO', story: 'mua đuổi', eyes: 'dollar', brows: {raise: 5}, mouth: 'grin', pose: 'phone', sym: ['money']},
  happy: {vi: 'Phấn khích', story: 'đỉnh, ai cũng lãi', eyes: 'happy', brows: {raise: 4}, mouth: 'grin', pose: 'cheer', sym: ['blush']},
  fear: {vi: 'Sợ hãi', story: 'giá thủng hỗ trợ', eyes: 'wide', brows: {raise: 6, tilt: 6}, mouth: 'wobble', pose: 'down', sym: ['shake', 'sweat'], ears: 34},
  panic: {vi: 'Hoảng loạn', story: 'bán tháo', eyes: 'tiny', brows: {raise: 8, tilt: 7}, mouth: 'shout', pose: 'flail', sym: ['sweats', 'shake'], ears: 22},
  sad: {vi: 'Buồn', story: 'cắt lỗ ở đáy', eyes: 'teary', look: [0, 0.6], brows: {raise: 2, tilt: 6}, mouth: 'frown', pose: 'tear', ears: 34},
};
export const SHEEP_ORDER = ['calm', 'awe', 'greedy', 'happy', 'fear', 'panic', 'sad'];

const face = (e: SheepEmotion): Part[] =>
  [...eyes(e.eyes, FACE, e.look ?? [0, 0]).map((p) => (p.id.startsWith('eye') && p.fill === COL.white ? {...p, ink: EYE_LINE} : p)),
    ...brows(FACE, e.brows ? {w: LW * 1.6, ...e.brows} : e.brows), ...mouth(e.mouth)];

/** The head is drawn 1.15× its first sketch about (120, 118), so the face reads at the size the duck's does. */
const HEAD_K = 1.15;
const HEAD_O: Pt = [CX, 118];
const big = ([x, y]: Pt): Pt => [HEAD_O[0] + (x - HEAD_O[0]) * HEAD_K, HEAD_O[1] + (y - HEAD_O[1]) * HEAD_K];
const scaleHead = (parts: Part[]): Part[] => parts.map((p) => ({
  ...p,
  d: p.d ? mapPath(p.d, big) : undefined,
  line: p.line ? mapPath(p.line, big) : undefined,
  dot: p.dot ? [...big([p.dot[0], p.dot[1]]), p.dot[2] * HEAD_K] as [number, number, number] : undefined,
}));
const SYMS_BIG: SymGeo = {
  ...SYMS, top: big(SYMS.top), right: big(SYMS.right), left: big(SYMS.left), cheekL: big(SYMS.cheekL), cheekR: big(SYMS.cheekR),
  cheek: [SYMS.cheek[0] * HEAD_K, SYMS.cheek[1] * HEAD_K], half: SYMS.half * HEAD_K, mouth: big(SYMS.mouth),
  // the rising arrow up above its raised hoof (left), clear of the tuft and the ear
  up: [40, 18],
};

export const drawSheep = (emo: string): Part[] => {
  const e = SHEEP_EMOTIONS[emo] ?? SHEEP_EMOTIONS.calm;
  return [...body(), ...scaleHead([...head(e.ears), ...face(e)]), ...POSES[e.pose](), ...symbols(e.sym, SYMS_BIG)];
};

/**
 * The two sheep behind the front one: the same face (eyes, muzzle, mouth, the outer ear), fewer details (no brows, inner
 * ear, nose or glints) —
 * the front sheep carries the whole emotion, and three full sheep take the hand too long to draw.
 */
const BACK_SKIP = new Set(['nose', 'earLIn', 'earRIn', 'browL', 'browR', 'glintL', 'glintR', 'tongue']);
/** The herd's marks: around the whole group (a 384-unit box), never on the sheep behind. */
const HERD_SYMS: SymGeo = {
  top: [192, -14], right: [346, 28], left: [24, 28], cheekL: [72 + 76, 136 + 3], cheekR: [72 + 164, 136 + 3], cheek: [10, 6],
  cx: 192, cy: 60, half: 160, mouth: [72 + 151, 172], z: 30, up: [40, -22],
};
/** The front sheep's ears, shrunk towards their roots (so the faces behind show). */
const smallEar = (p: Part): Part => {
  if (!/^ear[LR]/.test(p.id) || !p.d) return p;
  const root: Pt = p.id.startsWith('earL') ? [66, 112] : [174, 112];
  const k = 0.6;
  return {...p, d: mapPath(p.d, ([x, y]) => [root[0] + (x - root[0]) * k, root[1] + (y - root[1]) * k])};
};

/** Three sheep: two behind (smaller, a step up and out) share the front one's face; the front one has the whole emotion. */
export const drawHerd = (emo: string): Part[] => {
  const e = SHEEP_EMOTIONS[emo] ?? SHEEP_EMOTIONS.calm;
  const back = (tag: string, dx: number, k: number, inner: 'earL' | 'earR'): Part[] => {
    // the ear on the front sheep's side is hidden behind it
    const parts = [...body(), ...scaleHead([...head(e.ears), ...face(e)])].filter((p) => !BACK_SKIP.has(p.id) && p.id !== inner);
    const map = ([x, y]: Pt): Pt => [dx + CX + (x - CX) * k, 262 - (262 - y) * k - 86];
    return parts.map((p) => ({
      ...p,
      id: `${tag}:${p.id}`,
      z: p.z - 100,
      d: p.d ? mapPath(p.d, map) : undefined,
      line: p.line ? mapPath(p.line, map) : undefined,
      dot: p.dot ? [...map([p.dot[0], p.dot[1]]), p.dot[2] * k] as [number, number, number] : undefined,
      w: (p.w ?? LW) * Math.max(0.85, k),
    }));
  };
  // (its small ears lie over the faces behind: without their pink they read as ears, not as extra noses)
  const own = [...body(), ...scaleHead([...head(e.ears).filter((p) => !/^ear[LR]In$/.test(p.id)).map(smallEar), ...face(e)]), ...POSES[e.pose](),
    ...symbols(e.sym?.filter((k) => !['shake', 'sweat', 'sweats'].includes(k)), HERD_SYMS).map((p) => ({...p, d: p.d ? mapPath(p.d, ([x, y]) => [x - 72, y]) : undefined, text: p.text ? {...p.text, x: p.text.x - 72} : undefined}))];
  const front = own.map((p) => {
    const map = ([x, y]: Pt): Pt => [x + 72, y];
    return {...p, d: p.d ? mapPath(p.d, map) : undefined, line: p.line ? mapPath(p.line, map) : undefined,
      dot: p.dot ? [p.dot[0] + 72, p.dot[1], p.dot[2]] as [number, number, number] : undefined,
      text: p.text ? {...p.text, x: p.text.x + 72} : undefined};
  });
  return [...back('b1', -24, 0.74, 'earR'), ...back('b2', 168, 0.74, 'earL'), ...front];
};
