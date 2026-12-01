/**
 * Wings and fins: what the cast gestures with instead of hands. A duck has no hands (user 2026-11-17: "the hand not
 * make-sense with this character") and neither has a shark (user 2026-11-18: "also modify the hand and each pose of the
 * shark and the sheep"); and every one of them has to look like it grew there (user 2026-11-18: "Make the hand of all
 * character more natural for me"). So the duck gestures the way the channel's logo duck holds his mug, with a WING — a
 * soft, plump white wing, its edges smooth, ending in three feather points (never notches all along it: they read as
 * torn paper; never a round end: a mitten) — and the shark with a pectoral FIN (`FIN`): broad at the root, its
 * front edge full, its tip swept back and rounded (never a hook), sticking out from his sides. ONE shape in every
 * pose (review 17/11: an end shaped for each gesture — spread, closed, curled — read as fingers, a thumb, a fist): a
 * gesture is only where the wing goes and how it bends, and it holds a mug, a phone or a money bag by wrapping round it.
 *
 * Each is built along a spine of fixed length (it never stretches; an outstretched wing is a longer pose, as a bird's
 * wing unfolds): it leaves the shoulder at angle `a0` and ends at `a1` (degrees: 0 = up, 90 = out to his right, 180 =
 * down), turning round `at` (0 shoulder … 1 tip); `curl` rolls its last third in, round whatever it holds. Its end is
 * round (`edges` closes it with a cap), so no limb ends in a point or a cut. Every wing comes out of the same place, the
 * armhole of the duck's sleeveless hoodie: in front of it, the armhole's edge across its root — or, resting, tucked in
 * under it with only what sticks out beside it showing. The shark's fins are always tucked: they stick out from behind
 * his sides, as a fish's do. The sheep's legs (src/vox/rig/sheep.ts) are built on the same spine (`spine`, `edges`).
 */
import {clipConvex, inPoly, insideLine, mirror, poly, type Part, type Pt} from './kit.ts';

export type WingPose = {
  /** Angle where the wing leaves the shoulder and where its end points (0 = up, 90 = out, 180 = down). */
  a0: number;
  a1: number;
  /** Where along the wing it turns (0 shoulder … 1 tip), and how softly. */
  at?: number;
  soft?: number;
  /** Length (default 80; folded at rest ~64, stretched out to ~105). */
  len?: number;
  /** Degrees the end rolls in towards the front edge (wrapping round a mug, a phone; a clenched wing). */
  curl?: number;
  /** The feathers on the other edge (a wing hanging at his side shows them outwards). */
  flip?: boolean;
  /** No feather notches: a smooth wing wrapped round something he holds (notches there read as gripping fingers). */
  plain?: boolean;
  /** Resting: under the hoodie, only what sticks out beside it shows. */
  tuck?: boolean;
  z?: number;
};

/** A blade's shape: its half-width on the front and on the back edge along it (0 root … 1 end). */
export type Blade = {
  /** The parts' ids: `${name}R`, `${name}RootR` (`${name}L` … for the left one). */
  name: string;
  front: (s: number) => number;
  back: (s: number, plain: boolean) => number;
  /** Degrees its end sweeps back, towards the back edge (a shark's fin). */
  sweep?: number;
};

export type WingRig = {
  /** Where the wing's root sits, inside the armhole (a right wing). */
  root: Pt;
  /** The body's middle (the left wing is the right one mirrored about it). */
  mid: number;
  feather: string;
  /** The top's outline, and its colour (the armhole is cut from it); not needed for a `bare` root. */
  cloth?: Pt[];
  clothFill?: string;
  /** z under the top (or the body), for a tucked wing. */
  underZ: number;
  /** The shape (default: the duck's wing). */
  blade?: Blade;
  /**
   * A fixed armhole (the duck's): `hole` the opening's area — between its hem and the top's own outline at his side — and
   * `hem` the curved seam across it. Every wing comes out from under it, whichever way it goes (a hem drawn across each
   * wing's root read as a pocket or a cuff when the wing went up, down or across his chest: review 18/11).
   */
  hole?: Pt[];
  hem?: Pt[];
  /** The top's own outline along the armhole (the wing's root covers it, so the armhole draws it again). */
  side?: Pt[];
};

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
/**
 * A half-width profile through [s, width] points: a smooth monotone curve through them (Fritsch–Carlson), so an edge
 * swells and narrows in one sweep. (Easing each span on its own put a flat step at every point: a lumpy edge.)
 */
export const profile = (pts: [number, number][]) => {
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const h: number[] = [], d: number[] = [];
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return (s: number): number => {
    if (s <= xs[0]) return ys[0];
    if (s >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (s > xs[i + 1]) i++;
    const t = (s - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
};

/**
 * The duck's wing: soft and plump, widest just out of the armhole, narrowing smoothly to its TIP — three feather points:
 * the tip and two shorter feathers behind it on the back edge, each a point with a notch after it. Nothing else on its
 * edge. (Review 18/11: a round end with rounded lobes read as a mitten or a glove with a thumb, a narrow round end as a
 * pointing finger; feather POINTS at the tip read as a wing at video size.)
 */
const front = profile([[0, 9.5], [0.14, 15.2], [0.45, 14.2], [0.74, 11], [0.92, 6.5], [1, 2.2]]);
const backBase = profile([[0, 9.5], [0.14, 14.6], [0.45, 13.2], [0.7, 11], [0.86, 7], [1, 2.2]]);
/** The two feathers behind the tip: each rises along the back edge to its point, then a sharp notch. */
const FEATHERS: [number, number, number][] = [[0.64, 0.78, 5.5], [0.8, 0.91, 4.2]];
const backWidth = (s: number): number => {
  let w = backBase(s);
  for (const [s0, s1, amp] of FEATHERS) if (s > s0 && s <= s1) w += amp * Math.pow((s - s0) / (s1 - s0), 1.8);
  return w;
};
export const WING: Blade = {name: 'wing', front, back: (s, plain) => (plain ? backBase(s) : backWidth(s))};

/**
 * The shark's pectoral fin: broad where it leaves his side (its root is behind his body), its leading (front) edge full
 * and its trailing (back) edge straight, the tip swept back and ROUND — a fin, not a blade, a hook or a sickle. No lines
 * on it.
 */
export const FIN: Blade = {
  name: 'fin',
  front: profile([[0, 15], [0.3, 16], [0.6, 13], [0.85, 7.5], [1, 3]]),
  back: profile([[0, 15], [0.3, 12.5], [0.6, 8.6], [0.85, 5.2], [1, 3]]),
  sweep: 12,
};

/** A point of an edge and how far along the limb it is. */
export type Q = {p: Pt; s: number};
/** Cut the loops an offset line makes on the inside of a tight bend (it creases there instead). */
const unloop = (pts: Q[]): Q[] => {
  const out = [...pts];
  const hit = (p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt | null => {
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
    if (Math.abs(d) < 1e-9) return null;
    const t = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
    const u = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
    return t > 0 && t < 1 && u > 0 && u < 1 ? [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t] : null;
  };
  for (let i = 0; i < out.length - 1; i++) {
    for (let j = out.length - 2; j > i + 1; j--) {
      const x = hit(out[i].p, out[i + 1].p, out[j].p, out[j + 1].p);
      if (x) { out.splice(i + 1, j - i, {p: x, s: out[i].s}); break; }
    }
  }
  return out;
};

const N = 80;
/** A limb's spine in a pose: N + 1 points from `root` and the direction at each (radians, 0 = up, + = clockwise). */
export const spine = (root: Pt, p: WingPose, sweep = 0): {S: Pt[]; A: number[]} => {
  const L = p.len ?? 80;
  const at = p.at ?? 0.42, soft = p.soft ?? 0.22;
  const sg = p.flip ? -1 : 1;
  const angle = (s: number) => {
    let a = p.a0 + (p.a1 - p.a0) * smooth(at - soft, at + soft, s);
    if (p.curl) a -= p.curl * smooth(0.62, 1, s);
    if (sweep) a += sg * sweep * smooth(0.45, 1, s);
    return (a * Math.PI) / 180;
  };
  const S: Pt[] = [root];
  const A: number[] = [angle(0)];
  for (let i = 1; i <= N; i++) {
    const a = angle((i - 0.5) / N), q = S[i - 1];
    S.push([q[0] + Math.sin(a) * (L / N), q[1] - Math.cos(a) * (L / N)]);
    A.push(angle(i / N));
  }
  return {S, A};
};

/**
 * The two edges along a spine: `front` and `back` half-widths ('back' = his right for a limb pointing up, unless
 * flipped), and the round CAP that closes its end (from the front edge's end round the tip to the back edge's end).
 */
export const edges = (S: Pt[], A: number[], front: (s: number) => number, back: (s: number) => number, flip = false): {front: Q[]; rear: Q[]; cap: Pt[]} => {
  const sg = flip ? -1 : 1;
  const f: Q[] = [], r: Q[] = [];
  for (let i = 0; i < S.length; i++) {
    const s = i / (S.length - 1), n: Pt = [Math.cos(A[i]), Math.sin(A[i])], wf = front(s), wr = back(s);
    f.push({p: [S[i][0] - sg * n[0] * wf, S[i][1] - sg * n[1] * wf], s});
    r.push({p: [S[i][0] + sg * n[0] * wr, S[i][1] + sg * n[1] * wr], s});
  }
  const e = S[S.length - 1], a = A[A.length - 1];
  const u: Pt = [-sg * Math.cos(a), -sg * Math.sin(a)], d: Pt = [Math.sin(a), -Math.cos(a)];
  const wf = front(1), wr = back(1), tip = (wf + wr) / 2;
  const cap: Pt[] = [];
  for (let k = 1; k < 12; k++) {
    const t = (Math.PI * k) / 12, c = Math.cos(t), w = c > 0 ? wf : wr;
    cap.push([e[0] + u[0] * c * w + d[0] * Math.sin(t) * tip, e[1] + u[1] * c * w + d[1] * Math.sin(t) * tip]);
  }
  return {front: unloop(f), rear: unloop(r), cap};
};

/** The limb between s0 and s1: its area, and its outline without the cut ends (only the tip — round, `cap` — closes it). */
export const piece = (front: Q[], rear: Q[], s0: number, s1: number, cap: Pt[] = []): {d: string; line: string} => {
  const f = front.filter((q) => q.s >= s0 && q.s <= s1).map((q) => q.p);
  const r = rear.filter((q) => q.s >= s0 && q.s <= s1).map((q) => q.p);
  const end = s1 >= 1 ? cap : [];
  const ring = [...f, ...end, ...[...r].reverse()];
  return {d: poly(ring), line: s1 >= 1 ? poly(ring, false) : `${poly(f, false)} ${poly(r, false)}`};
};

/**
 * The armhole round a limb's root, for a limb leaving it at angle a0: `arc` is its edge across the limb (just past the
 * root), `D` the whole hole (the arc and a round back behind the root), Rh half its width.
 */
const armhole = (rig: WingRig, a0: number, Rh: number): {arc: Pt[]; D: Pt[]} => {
  const d0: Pt = [Math.sin(a0), -Math.cos(a0)], n0: Pt = [Math.cos(a0), Math.sin(a0)];
  const pt = (u: number, v: number): Pt => [rig.root[0] + d0[0] * u + n0[0] * v, rig.root[1] + d0[1] * u + n0[1] * v];
  const U = 4;
  const arc: Pt[] = Array.from({length: 13}, (_, i) => { const t = -1 + (2 * i) / 12; return pt(U + 3.5 * (1 - t * t), t * Rh); });
  return {arc, D: [...arc, pt(-8, Rh), pt(-16, Rh * 0.6), pt(-19, 0), pt(-16, -Rh * 0.6), pt(-8, -Rh)]};
};

/** One wing (or fin) as a RIGHT one (side 'R'), or the same pose mirrored about the body's middle (side 'L'). */
export const wing = (rig: WingRig, side: 'L' | 'R', p: WingPose): Part[] => {
  const blade = rig.blade ?? WING;
  const z = p.z ?? 20;
  const L = p.len ?? 80;
  const {S, A} = spine(rig.root, p, blade.sweep);
  const {front, rear, cap} = edges(S, A, blade.front, (s) => blade.back(s, !!p.plain), p.flip);
  const id = blade.name;
  const right: Part[] = [];
  if (p.tuck) {
    // under the hoodie: the root and whatever lies over the body are hidden by it
    right.push({id: `${id}R`, z: rig.underZ, ...piece(front, rear, 0, 1, cap), fill: rig.feather});
  } else if (rig.hole && rig.hem && rig.clothFill) {
    // under the armhole until its whole width is out of it, over everything from there
    const hole = rig.hole;
    // (its middle too: near the top of the opening both edges are out while the middle is still in)
    const out = (q: Q) => !inPoly(q.p, hole);
    const mid = S.findIndex((p) => !inPoly(p, hole));
    const seam = Math.max(front.find(out)?.s ?? 1, rear.find(out)?.s ?? 1, mid < 0 ? 1 : mid / (S.length - 1)) + 0.02;
    right.push({id: `${id}RootR`, z, ...piece(front, rear, 0, Math.min(1, seam + 0.03)), fill: rig.feather});
    right.push({id: 'armholeR', z: z + 0.1, d: poly(hole), line: [poly(rig.hem, false), rig.side ? poly(rig.side, false) : ''].filter(Boolean).join(' '), fill: rig.clothFill});
    right.push({id: `${id}R`, z: z + 0.2, ...piece(front, rear, Math.min(seam, 0.97), 1, cap), fill: rig.feather});
  } else {
    if (!rig.cloth || !rig.clothFill) throw new Error('wing: a root in an armhole needs the cloth it is cut from');
    // the root, then the armhole over it, then the rest of the wing over both (a wing that loops back past its own
    // shoulder — a wing tip at the chin — passes in front of the armhole, not under it)
    // (the seam sits just past the armhole, before any bend: in a bend's crease the two pieces leave a hairline)
    const seam = Math.max(0.12, 14 / L);
    right.push({id: `${id}RootR`, z, ...piece(front, rear, 0, seam + 0.03), fill: rig.feather});
    right.push({id: `${id}R`, z: z + 0.2, ...piece(front, rear, seam, 1, cap), fill: rig.feather});
    // the armhole: the hoodie's colour round the shoulder (never past its outline); its lines are the armhole's edge
    // across the wing and the hoodie's own outline there (the wing has covered it)
    const {arc, D} = armhole(rig, A[0], 16.5);
    const cloth = rig.cloth;
    const patch = clipConvex(cloth, D);
    const line = [insideLine(arc, cloth), insideLine([...cloth, cloth[0]], D)].filter(Boolean).join(' ');
    if (patch.length > 2) right.push({id: 'armholeR', z: z + 0.1, d: poly(patch), line, fill: rig.clothFill});
  }
  if (side === 'R') return right;
  return mirror(right, rig.mid * 2).map((q) => ({...q, id: q.id.replace(/R$/, 'L')}));
};
