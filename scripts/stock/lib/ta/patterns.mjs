/**
 * Chart patterns, deterministic and strict — stock-ta/2. Pure. Every pattern is built on the filtered swing pivots
 * (price-action.mjs pivotsOf: fractal swings with an ATR-scaled minimum size) and reports where it breaks out and where
 * it is invalidated. NO measured-move targets (the channel never names one); the breakout is the level a close must clear.
 *
 *   double-bottom / double-top        two pivots within max(3%, 1 ATR), PATTERN.sep bars apart, a neckline ≥ depth% away,
 *                                     after a prior move ≥ prior% into the first pivot
 *   head-and-shoulders / inverse      five pivots, head ≥ 3% beyond both shoulders, shoulders within max(5%, 1,5 ATR),
 *                                     neckline through the two reactions (slope ≤ 8%), after a prior move ≥ prior%
 *   cup-with-handle (W)               O'Neil/Bulkowski: prior advance ≥ 30%, cup 7–65 weeks and 12–40% deep with ≥ 3 weeks
 *                                     in its lower quarter (a U, not a V), right lip within 10% of the left, a 3–15%
 *                                     handle in the upper half of the cup
 *   bull-flag / bear-flag (D)         a pole ≥ 15% in ≤ 15 sessions, then 5–20 sessions retracing ≤ 50% of it on lighter
 *                                     volume
 * Status as of the last bar: `confirmed` (a close beyond the breakout), `failed` (a close beyond the invalidation first),
 * `forming` (neither, and the last pivot recent). Only kinds in SHIPPED are reported — the 3-year backtest decides
 * (scripts/stock/lib/ta/patterns-backtest.mjs; numbers in the skill's reference.md).
 */
import {atr, priorVolumeMean, round} from './indicators.mjs';
import {pivotsOf, vi} from './price-action.mjs';

export const PATTERN = {
  D: {sep: [10, 130], depth: 8, prior: 15, priorBars: 60, recent: 40, keep: 60, eqAtr: 1.0, flag: true},
  W: {sep: [4, 52], depth: 12, prior: 20, priorBars: 26, recent: 16, keep: 26, eqAtr: 0.6, cup: true},
  M: {sep: [3, 24], depth: 18, prior: 30, priorBars: 12, recent: 6, keep: 12, eqAtr: 0.35},
};

export const PATTERN_VI = {
  'double-bottom': 'hai đáy', 'double-top': 'hai đỉnh', 'head-and-shoulders': 'vai – đầu – vai', 'inverse-head-and-shoulders': 'vai – đầu – vai ngược',
  'cup-with-handle': 'cốc tay cầm', 'bull-flag': 'cờ tăng', 'bear-flag': 'cờ giảm',
};

/**
 * The 3-year backtest (patterns-backtest.mjs, run 2026-12-02 as of 2026-11-30 on 34 symbols: VCB FPT HPG SSI + 30 large
 * caps; W = each of the last 157 weeks, D = each of the last 750 sessions, as of that bar). successRate = confirmed
 * instances that did not close through the invalidation within 8 weeks / 20 sessions and still closed past the breakout
 * then. A (kind, timeframe) SHIPS when it fired, fires ≤ 8 per 157 weeks / 250 sessions per symbol and ≥ 50% of ≥ 4
 * confirmed instances succeeded. M is not backtested (too few monthly bars in three years): it reports the kinds that
 * passed on W.
 */
export const BACKTEST = {
  asOf: '2026-11-30', symbols: 34, runs: {W: 157, D: 750}, horizon: {W: 8, D: 20},
  kinds: {
    'double-bottom': {W: {firesPer157w: 1.38, confirmed: 21, successRate: 0.62}, D: {firesPer250d: 1.07, confirmed: 45, successRate: 0.47}},
    'double-top': {W: {firesPer157w: 1.5, confirmed: 18, successRate: 0.61}, D: {firesPer250d: 1.2, confirmed: 48, successRate: 0.58}},
    'head-and-shoulders': {W: {firesPer157w: 0.35, confirmed: 5, successRate: 0.6}, D: {firesPer250d: 0.37, confirmed: 22, successRate: 0.59}},
    'inverse-head-and-shoulders': {W: {firesPer157w: 0.26, confirmed: 7, successRate: 0.86}, D: {firesPer250d: 0.37, confirmed: 19, successRate: 0.63}},
    'cup-with-handle': {W: {firesPer157w: 1.35, confirmed: 13, successRate: 0.38}},
    'bull-flag': {D: {firesPer250d: 1.45, confirmed: 30, successRate: 0.57}},
    'bear-flag': {D: {firesPer250d: 1.55, confirmed: 36, successRate: 0.56}},
  },
};
const passes = (s) => s && s.confirmed >= 4 && s.successRate >= 0.5 && (s.firesPer157w ?? s.firesPer250d) <= 8 && (s.firesPer157w ?? s.firesPer250d) > 0;
/** Shipped kinds per timeframe (double-bottom D at 47% and cup-with-handle W at 38% did not pass). */
export const SHIPPED = {
  W: new Set(Object.entries(BACKTEST.kinds).filter(([, v]) => passes(v.W)).map(([k]) => k)),
  D: new Set(Object.entries(BACKTEST.kinds).filter(([, v]) => passes(v.D)).map(([k]) => k)),
};
SHIPPED.M = SHIPPED.W;

const pct = (a, b) => (a / b - 1) * 100;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** First close beyond `up` (confirmation for a bullish pattern) or under `down`, from bar `from` on. */
const resolve = (bars, from, {confirm, fail}) => {
  for (let q = from; q < bars.length; q++) {
    if (confirm(bars[q], q)) return {status: 'confirmed', i: q};
    if (fail(bars[q], q)) return {status: 'failed', i: q};
  }
  return {status: 'forming', i: null};
};

const pt = (bars, i, price, role) => ({t: bars[i].t, price: round(price), role});

const doubles = (bars, piv, A, P, tf) => {
  const out = [];
  for (let k = 2; k < piv.length; k++) {
    const a = piv[k - 2];
    const m = piv[k - 1];
    const b = piv[k];
    if (a.kind !== b.kind || m.kind === a.kind) continue;
    const sep = b.i - a.i;
    if (sep < P.sep[0] || sep > P.sep[1]) continue;
    const tolAbs = Math.max(0.03 * a.price, P.eqAtr * (A[b.i] ?? 0));
    if (Math.abs(b.price - a.price) > tolAbs) continue;
    const bottom = a.kind === 'L';
    const edge = bottom ? Math.max(a.price, b.price) : Math.min(a.price, b.price);
    const depth = bottom ? pct(m.price, edge) : pct(edge, m.price);
    if (depth < P.depth) continue;
    // A reversal pattern needs a move to reverse: the prior decline (rise) into the first pivot.
    const p0 = Math.max(0, a.i - P.priorBars);
    let ext = a.i;
    for (let q = p0; q < a.i; q++) if (bottom ? bars[q].h > bars[ext].h : bars[q].l < bars[ext].l) ext = q;
    const prior = bottom ? pct(bars[ext].h, a.price) : pct(a.price, bars[ext].l);
    if (prior < P.prior) continue;
    const lowEdge = bottom ? Math.min(a.price, b.price) : Math.max(a.price, b.price);
    const r = resolve(bars, b.i + 1, bottom
      ? {confirm: (x) => x.c > m.price, fail: (x) => x.c < lowEdge * 0.99}
      : {confirm: (x) => x.c < m.price, fail: (x) => x.c > lowEdge * 1.01});
    const va = bars[a.i].v ?? 0;
    const vb = bars[b.i].v ?? 0;
    let q = 0.5 + (vb < va ? 0.15 : 0) + (Math.abs(pct(b.price, a.price)) <= 1.5 ? 0.15 : 0);
    if (r.status === 'confirmed') {
      const mv = priorVolumeMean(bars, r.i, 20);
      if (mv && bars[r.i].v >= 1.5 * mv) q += 0.2;
    }
    out.push({
      kind: bottom ? 'double-bottom' : 'double-top', label: bottom ? PATTERN_VI['double-bottom'] : PATTERN_VI['double-top'],
      status: r.status, statusT: r.i != null ? bars[r.i].t : null, lastI: b.i, resolvedI: r.i,
      points: [pt(bars, a.i, a.price, bottom ? 'đáy 1' : 'đỉnh 1'), pt(bars, m.i, m.price, 'đường viền cổ'), pt(bars, b.i, b.price, bottom ? 'đáy 2' : 'đỉnh 2')],
      breakout: {price: round(m.price), ...(r.status === 'confirmed' ? {t: bars[r.i].t} : {})},
      invalidation: {price: round(lowEdge)},
      quality: round(clamp(q, 0, 1), 2),
      measures: {separationBars: sep, necklineDepthPercent: round(depth, 1), priorMovePercent: round(prior, 1)},
      why: `${bottom ? 'Hai đáy' : 'Hai đỉnh'} ${vi(a.price)} và ${vi(b.price)} cách nhau ${sep} nến, viền cổ ${vi(m.price)} (${bottom ? '+' : '−'}${vi(depth, 1)}%), sau nhịp ${bottom ? 'giảm' : 'tăng'} ${vi(prior, 1)}%${vb < va ? `; khối lượng ở ${bottom ? 'đáy' : 'đỉnh'} sau thấp hơn` : ''}.`,
    });
  }
  return out;
};

const headShoulders = (bars, piv, A, P) => {
  const out = [];
  for (let k = 4; k < piv.length; k++) {
    const [s1, r1, h, r2, s2] = piv.slice(k - 4, k + 1);
    const top = s1.kind === 'H';
    if (h.kind !== s1.kind || s2.kind !== s1.kind || r1.kind === s1.kind || r2.kind === s1.kind) continue;
    const span = s2.i - s1.i;
    if (span < P.sep[0] * 1.5 || span > P.sep[1] * 1.5) continue;
    const beyond = (x, y) => (top ? pct(x, y) : pct(y, x));
    if (beyond(h.price, s1.price) < 3 || beyond(h.price, s2.price) < 3) continue;
    if (Math.abs(s2.price - s1.price) > Math.max(0.05 * s1.price, 1.5 * P.eqAtr * (A[s2.i] ?? 0))) continue;
    if (Math.abs(pct(r2.price, r1.price)) > 8) continue;
    const p0 = Math.max(0, s1.i - P.priorBars);
    let ext = s1.i;
    for (let q = p0; q < s1.i; q++) if (top ? bars[q].l < bars[ext].l : bars[q].h > bars[ext].h) ext = q;
    const prior = top ? pct(s1.price, bars[ext].l) : pct(bars[ext].h, s1.price);
    if (prior < P.prior) continue;
    const neck = (i) => r1.price + ((r2.price - r1.price) * (i - r1.i)) / (r2.i - r1.i);
    const r = resolve(bars, s2.i + 1, top
      ? {confirm: (x, i) => x.c < neck(i), fail: (x) => x.c > h.price}
      : {confirm: (x, i) => x.c > neck(i), fail: (x) => x.c < h.price});
    const kind = top ? 'head-and-shoulders' : 'inverse-head-and-shoulders';
    const nowNeck = neck(bars.length - 1);
    out.push({
      kind, label: PATTERN_VI[kind], status: r.status, statusT: r.i != null ? bars[r.i].t : null, lastI: s2.i, resolvedI: r.i,
      points: [pt(bars, s1.i, s1.price, 'vai trái'), pt(bars, r1.i, r1.price, 'viền cổ'), pt(bars, h.i, h.price, 'đầu'), pt(bars, r2.i, r2.price, 'viền cổ'), pt(bars, s2.i, s2.price, 'vai phải')],
      breakout: {price: round(r.status === 'confirmed' ? neck(r.i) : nowNeck), ...(r.status === 'confirmed' ? {t: bars[r.i].t} : {})},
      invalidation: {price: round(r.status === 'confirmed' ? s2.price : h.price)},
      quality: round(clamp(0.5 + (Math.abs(pct(s2.price, s1.price)) <= 2 ? 0.15 : 0) + ((bars[s2.i].v ?? 0) < (bars[s1.i].v ?? 0) ? 0.15 : 0), 0, 1), 2),
      measures: {neckNow: round(nowNeck), priorMovePercent: round(prior, 1)},
      why: `Vai trái ${vi(s1.price)}, đầu ${vi(h.price)}, vai phải ${vi(s2.price)}; viền cổ qua ${vi(r1.price)} và ${vi(r2.price)}, hôm nay ở ${vi(nowNeck)}; sau nhịp ${top ? 'tăng' : 'giảm'} ${vi(prior, 1)}%.`,
    });
  }
  return out;
};

const cups = (bars, piv, A) => {
  const out = [];
  const highs = piv.filter((p) => p.kind === 'H');
  for (let a = 0; a < highs.length; a++) {
    const L = highs[a];
    const lo52 = Math.min(...bars.slice(Math.max(0, L.i - 52), L.i + 1).map((b) => b.l));
    if (pct(L.price, lo52) < 30) continue;
    for (let b = a + 1; b < highs.length; b++) {
      const R = highs[b];
      const len = R.i - L.i;
      if (len < 7) continue;
      if (len > 65) break;
      if (R.price < L.price * 0.9 || R.price > L.price * 1.05) continue;
      let bi = L.i + 1;
      for (let q = L.i + 1; q < R.i; q++) if (bars[q].l < bars[bi].l) bi = q;
      const bottom = bars[bi].l;
      const depth = pct(L.price, bottom) > 0 ? (1 - bottom / L.price) * 100 : 0;
      if (depth < 12 || depth > 40) continue;
      // A U, not a V: at least 3 bars in the cup's lower quarter.
      const q25 = bottom + 0.25 * (L.price - bottom);
      let lowBars = 0;
      for (let q = L.i + 1; q < R.i; q++) if (bars[q].l <= q25) lowBars++;
      if (lowBars < 3) continue;
      // Every high between the lips stays under the left lip (it is a cup, not a series of new highs).
      let clean = true;
      for (let q = L.i + 1; q < R.i; q++) if (bars[q].h > L.price * 1.02) { clean = false; break; }
      if (!clean) continue;
      // Handle: the lowest low after the right lip, before any close above it.
      let end = bars.length - 1;
      for (let q = R.i + 1; q < bars.length; q++) if (bars[q].c > R.price) { end = q - 1; break; }
      if (end <= R.i) continue;
      let hi = R.i + 1;
      for (let q = R.i + 1; q <= end; q++) if (bars[q].l < bars[hi].l) hi = q;
      const hDepth = (1 - bars[hi].l / R.price) * 100;
      if (hDepth < 3 || hDepth > 15 || bars[hi].l < bottom + 0.5 * (L.price - bottom) || end - R.i > 15) continue;
      const r = resolve(bars, hi + 1, {confirm: (x) => x.c > R.price, fail: (x) => x.c < bars[hi].l});
      const cupVol = bars.slice(L.i, R.i + 1).reduce((s, x) => s + (x.v ?? 0), 0) / (len + 1);
      const hVol = bars.slice(R.i + 1, end + 1).reduce((s, x) => s + (x.v ?? 0), 0) / Math.max(1, end - R.i);
      out.push({
        kind: 'cup-with-handle', label: PATTERN_VI['cup-with-handle'], status: r.status, statusT: r.i != null ? bars[r.i].t : null, lastI: hi, resolvedI: r.i,
        points: [pt(bars, L.i, L.price, 'miệng trái'), pt(bars, bi, bottom, 'đáy cốc'), pt(bars, R.i, R.price, 'miệng phải'), pt(bars, hi, bars[hi].l, 'đáy tay cầm')],
        breakout: {price: round(R.price), ...(r.status === 'confirmed' ? {t: bars[r.i].t} : {})},
        invalidation: {price: round(bars[hi].l)},
        quality: round(clamp(0.5 + (hVol < cupVol ? 0.2 : 0) + (depth <= 33 ? 0.1 : 0) + (hDepth <= 12 ? 0.1 : 0), 0, 1), 2),
        measures: {cupBars: len, depthPercent: round(depth, 1), handleDepthPercent: round(hDepth, 1)},
        why: `Cốc ${len} nến sâu ${vi(depth, 1)}% (miệng ${vi(L.price)} → đáy ${vi(bottom)} → ${vi(R.price)}), tay cầm sâu ${vi(hDepth, 1)}%${hVol < cupVol ? ' với khối lượng thấp hơn trong cốc' : ''}.`,
      });
      break;
    }
  }
  return out;
};

const flags = (bars, piv) => {
  const out = [];
  for (let k = 1; k < piv.length; k++) {
    const a = piv[k - 1];
    const b = piv[k];
    const up = a.kind === 'L' && b.kind === 'H';
    const down = a.kind === 'H' && b.kind === 'L';
    if (!up && !down) continue;
    const len = b.i - a.i;
    const move = up ? pct(b.price, a.price) : pct(a.price, b.price);
    if (len > 15 || move < 15) continue;
    const pole = Math.abs(b.price - a.price);
    let end = bars.length - 1;
    for (let q = b.i + 1; q < bars.length; q++) if (up ? bars[q].c > b.price : bars[q].c < b.price) { end = q - 1; break; }
    const flagLen = end - b.i;
    if (flagLen < 5 || flagLen > 20) continue;
    let ex = b.i + 1;
    for (let q = b.i + 1; q <= end; q++) if (up ? bars[q].l < bars[ex].l : bars[q].h > bars[ex].h) ex = q;
    const retr = up ? (b.price - bars[ex].l) / pole : (bars[ex].h - b.price) / pole;
    if (retr > 0.5) continue;
    const poleVol = bars.slice(a.i, b.i + 1).reduce((s, x) => s + (x.v ?? 0), 0) / (len + 1);
    const flagVol = bars.slice(b.i + 1, end + 1).reduce((s, x) => s + (x.v ?? 0), 0) / flagLen;
    if (flagVol >= 0.8 * poleVol) continue;
    const exP = up ? bars[ex].l : bars[ex].h;
    const r = resolve(bars, b.i + 1, up ? {confirm: (x) => x.c > b.price, fail: (x) => x.c < exP} : {confirm: (x) => x.c < b.price, fail: (x) => x.c > exP});
    const kind = up ? 'bull-flag' : 'bear-flag';
    out.push({
      kind, label: PATTERN_VI[kind], status: r.status, statusT: r.i != null ? bars[r.i].t : null, lastI: end, resolvedI: r.i,
      points: [pt(bars, a.i, a.price, 'chân cột'), pt(bars, b.i, b.price, 'đỉnh cột'), pt(bars, ex, exP, 'đáy cờ')],
      breakout: {price: round(b.price), ...(r.status === 'confirmed' ? {t: bars[r.i].t} : {})},
      invalidation: {price: round(exP)},
      quality: round(clamp(0.5 + (retr <= 0.38 ? 0.2 : 0) + (flagVol < 0.6 * poleVol ? 0.15 : 0), 0, 1), 2),
      measures: {poleBars: len, poleMovePercent: round(move, 1), flagBars: flagLen, retracePercent: round(retr * 100, 0), volumeVsPolePercent: round((flagVol / poleVol) * 100, 0)},
      why: `Cột ${up ? '+' : '−'}${vi(move, 1)}% trong ${len} nến, cờ ${flagLen} nến lùi ${vi(retr * 100, 0)}% chiều dài cột với khối lượng bằng ${vi((flagVol / poleVol) * 100, 0)}% lúc dựng cột.`,
    });
  }
  return out;
};

/** Every pattern instance found on `bars` (timeframe tf), all kinds, with its status as of the last bar. */
export const allPatternsOf = (bars, tf) => {
  const P = PATTERN[tf];
  const piv = pivotsOf(bars, tf);
  const A = atr(bars, 14);
  const out = [...doubles(bars, piv, A, P, tf), ...headShoulders(bars, piv, A, P)];
  if (P.cup) out.push(...cups(bars, piv, A));
  if (P.flag) out.push(...flags(bars, piv));
  return out;
};

/**
 * The patterns a reader should see today on `bars`: shipped kinds that are forming (last pivot within `recent` bars) or
 * resolved within the last `keep` bars; two readings on the same pivots keep the later-resolved (or the forming) one.
 */
export const patternsOf = (bars, tf, {shipped = SHIPPED[tf]} = {}) => {
  const P = PATTERN[tf];
  const last = bars.length - 1;
  const all = allPatternsOf(bars, tf).filter((p) => shipped.has(p.kind));
  const live = all.filter((p) => (p.status === 'forming' ? last - p.lastI <= P.recent : last - p.resolvedI <= P.keep));
  // Mutually exclusive readings on shared pivots: keep forming over resolved, else the latest resolved.
  const key = (p) => p.points.map((x) => x.t);
  const kept = [];
  for (const p of live.sort((x, y) => (y.resolvedI ?? 1e9) - (x.resolvedI ?? 1e9))) {
    if (kept.some((q) => key(q).some((t) => key(p).includes(t)))) continue;
    kept.push(p);
  }
  return kept.map(({lastI: _l, resolvedI: _r, ...p}) => p).sort((a, b) => (a.status === 'forming' ? -1 : 1) - (b.status === 'forming' ? -1 : 1));
};
