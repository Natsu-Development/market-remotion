/**
 * Price action on one timeframe (D, W or M) — what a trader reads off the chart, measured: swing points labelled
 * HH/HL/LH/LL, the structure they make and the last break of it (BOS / CHoCH), horizontal support and resistance where
 * swings cluster, the active trendlines, the last candle, moving averages, momentum and volume. Pure, no I/O.
 *
 * The building blocks are market-review's (scripts/review/lib/symbol-review.mjs — fractal swings, trendline hull, level
 * clusters, candle anatomy), written for ~142 daily bars; here they run on each timeframe's own window with its own swing
 * size (TF_CONF). Moving averages are SMAs of SSI's adjusted closes — the same numbers as the terminal's sma_50/sma_200;
 * a video still labels FireAnt's own MA50/MA200 read off the photo (CLAUDE.md), not these.
 */
import {candleOf, candleReads, swingsOf, trendlinesOf} from '../../../review/lib/symbol-review.mjs';
import {atr, closes, macd, pctChange, pctRank, round, rsi, sma, volumeSma} from './indicators.mjs';

/**
 * Per-timeframe settings. `window`: bars the structure, levels and trendlines are read on (D one year, W three years,
 * M everything). `swingN`: fractal half-width (a swing high has no higher high within N bars each side). `eq`: two swings
 * closer than this fraction are EQUAL (a double top/bottom, never "higher"). `ma`: the averages printed, [fast, mid, slow]
 * first (the trend vote), extras after. `slope`: bars an average's slope is measured over. `divergence`: bars back a
 * divergence's two swings may reach.
 */
export const TF_CONF = {
  D: {interval: '1D', window: 250, swingN: 3, eq: 0.005, ma: [20, 50, 200, 150], slope: 20, divergence: 60, unit: 'phiên', episodeGap: 5, levelReach: 25, windowName: '52 tuần',
    minSwingAtr: 1.5, minSwingPct: 3, divDelta: 5, divGap: 5, staleBars: 120, farAtr: 6, rankBars: 252, eqCap: 0.015, mergeCap: 0.03},
  W: {interval: '1W', window: 156, swingN: 3, eq: 0.01, ma: [10, 40, 200, 50], slope: 10, divergence: 40, unit: 'tuần', episodeGap: 3, levelReach: 35, windowName: '3 năm',
    minSwingAtr: 1.0, minSwingPct: 5, divDelta: 3, divGap: 3, staleBars: 52, farAtr: 4, rankBars: 104, eqCap: 0.025, mergeCap: 0.04},
  M: {interval: '1M', window: 120, swingN: 2, eq: 0.015, ma: [10, 20], slope: 6, divergence: 24, unit: 'tháng', episodeGap: 2, levelReach: 45, windowName: '10 năm',
    minSwingAtr: 1.0, minSwingPct: 8, divDelta: 3, divGap: 2, staleBars: 24, farAtr: 3, rankBars: 60, eqCap: 0.04, mergeCap: 0.05},
};

/**
 * stock-ta/2 tolerances scale with the stock's own volatility (ATR% of the timeframe), never below the fixed floors:
 * equal swings within max(eq, ATR%/4), level clusters within max(1,5%, 0,4 × ATR%), a swing only when it moved
 * ≥ max(minSwingAtr × ATR, minSwingPct%) from the previous opposite swing.
 */
export const tolerancesOf = (C, atrPercent) => ({
  eq: Math.min(C.eqCap, Math.max(C.eq, (atrPercent ?? 0) / 400)),
  levelMerge: Math.min(C.mergeCap, Math.max(0.015, (0.4 * (atrPercent ?? 0)) / 100)),
});

/** Drop swings smaller than `minMove(p, last)` (absolute price) from an alternating H/L sequence — keep the zigzag a trader draws. */
export const filterSwings = (seq, minMove) => {
  const out = [];
  for (const p of seq) {
    const last = out.at(-1);
    if (!last) { out.push(p); continue; }
    if (p.kind === last.kind) {
      if ((p.kind === 'H' && p.price > last.price) || (p.kind === 'L' && p.price < last.price)) out[out.length - 1] = p;
      continue;
    }
    if (Math.abs(p.price - last.price) >= minMove(p, last)) out.push(p);
  }
  return out;
};

/** Vietnamese number: decimal comma, a dot every three digits from 1.000 (1.652,64), a real minus sign. */
export const vi = (n, dp = 2) => {
  if (n == null) return '—';
  const [int, frac] = Math.abs(Number(n)).toFixed(dp).split('.');
  const grouped = int.length > 3 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : int;
  return `${n < 0 && Number(Math.abs(n).toFixed(dp)) !== 0 ? '−' : ''}${grouped}${frac != null ? `,${frac}` : ''}`;
};
const signedVi = (n, dp = 2) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), dp)}`);
/** 2026-11-30 -> "30/11/2026" */
export const dmy = (t) => {
  if (!t) return '—';
  const [y, m, d] = t.split('-').map(Number);
  return `${d}/${m}/${y}`;
};
/** 2026-11 -> "11/2026", a weekly/monthly label reads by its period. */
export const periodLabel = (t, tf) => {
  if (!t) return '—';
  if (tf === 'M') {
    const [y, m] = t.split('-').map(Number);
    return `${m}/${y}`;
  }
  return dmy(t);
};

/**
 * Swing points as ONE alternating sequence (H, L, H, …): two highs in a row keep the higher, two lows the lower — the
 * zigzag a trader draws. Each is labelled against the previous swing of its kind: HH/LH/EH for highs, HL/LL/EL for lows
 * (E = equal within `eq`). The first of each kind has no label (null).
 */
export const alternate = (swings) => {
  const pts = [
    ...swings.highs.map((s) => ({...s, kind: 'H'})),
    ...swings.lows.map((s) => ({...s, kind: 'L'})),
  ].sort((a, b) => a.i - b.i || (a.kind === 'H' ? -1 : 1));
  const out = [];
  for (const p of pts) {
    const prev = out.at(-1);
    if (prev && prev.kind === p.kind) {
      if ((p.kind === 'H' && p.price > prev.price) || (p.kind === 'L' && p.price < prev.price)) out[out.length - 1] = p;
      continue;
    }
    out.push(p);
  }
  return out;
};

export const labelSwings = (seq, eq) => {
  let lastH = null;
  let lastL = null;
  return seq.map((p) => {
    const ref = p.kind === 'H' ? lastH : lastL;
    let label = null;
    if (ref) {
      const up = p.price > ref.price * (1 + eq);
      const down = p.price < ref.price * (1 - eq);
      label = p.kind === 'H' ? (up ? 'HH' : down ? 'LH' : 'EH') : (up ? 'HL' : down ? 'LL' : 'EL');
    }
    if (p.kind === 'H') lastH = p; else lastL = p;
    return {...p, label};
  });
};

/**
 * Breaks of structure, in order: a close beyond the last CONFIRMED swing high (low) — confirmed `n` bars after it formed,
 * the moment a fractal is known. In an uptrend a break up is a BOS (continuation) and a break down a CHoCH (change of
 * character); in a downtrend the other way round. Each swing is broken once.
 */
export const breaksOf = (bars, seq, n) => {
  const out = [];
  let trend = null;
  const used = new Set();
  for (let j = 0; j < bars.length; j++) {
    const known = seq.filter((p) => p.i + n <= j);
    const lastH = [...known].reverse().find((p) => p.kind === 'H');
    const lastL = [...known].reverse().find((p) => p.kind === 'L');
    const c = bars[j].c;
    if (lastH && !used.has(lastH.i) && c > lastH.price) {
      used.add(lastH.i);
      out.push({type: trend === 'down' ? 'CHoCH' : 'BOS', direction: 'up', t: bars[j].t, i: j, price: round(lastH.price), swingT: lastH.t});
      trend = 'up';
    } else if (lastL && !used.has(lastL.i) && c < lastL.price) {
      used.add(lastL.i);
      out.push({type: trend === 'up' ? 'CHoCH' : 'BOS', direction: 'down', t: bars[j].t, i: j, price: round(lastL.price), swingT: lastL.t});
      trend = 'down';
    }
  }
  return out;
};

/** The candle's pattern name from its anatomy (candleOf). */
export const patternOf = (k) => {
  if (!k) return null;
  if (k.engulf === 'bull') return 'bullish-engulfing';
  if (k.engulf === 'bear') return 'bearish-engulfing';
  if (k.bodyPercent <= 10) return 'doji';
  if (k.lowerWickPercent >= 55 && k.bodyPercent <= 35 && k.closeRangePercent >= 60) return 'hammer';
  if (k.upperWickPercent >= 55 && k.bodyPercent <= 35 && k.closeRangePercent <= 40) return 'shooting-star';
  if (k.inside) return 'inside-bar';
  if (k.outside) return 'outside-bar';
  if (k.bodyPercent >= 85) return k.c >= k.o ? 'bullish-marubozu' : 'bearish-marubozu';
  return k.c >= k.o ? 'bullish' : 'bearish';
};

const PATTERN_VI = {
  'bullish-engulfing': 'nến bao trùm tăng', 'bearish-engulfing': 'nến bao trùm giảm', doji: 'nến doji', hammer: 'nến rút chân (búa)',
  'shooting-star': 'nến râu trên dài (sao băng)', 'inside-bar': 'nến inside', 'outside-bar': 'nến outside',
  'bullish-marubozu': 'nến tăng thân dài', 'bearish-marubozu': 'nến giảm thân dài', bullish: 'nến tăng', bearish: 'nến giảm',
};
export const patternVi = (p) => PATTERN_VI[p] ?? p;

const rsiZone = (v) => (v == null ? null : v >= 70 ? 'overbought' : v >= 55 ? 'bullish' : v > 45 ? 'neutral' : v > 30 ? 'bearish' : 'oversold');
export const RSI_ZONE_VI = {overbought: 'quá mua', bullish: 'trên 55, động lượng tăng', neutral: 'trung tính quanh 50', bearish: 'dưới 45, động lượng yếu', oversold: 'quá bán'};

/**
 * RSI divergence between the last two swing lows (highs) inside `reach` bars: price makes a lower low while RSI makes a
 * higher low (bullish), or a higher high with a lower RSI high (bearish). Hidden divergences are not read.
 */
export const divergencesOf = (bars, seq, r, reach, {minDelta = 0, minGap = 1, zone = true} = {}) => {
  const last = bars.length - 1;
  const out = [];
  const pick = (kind) => seq.filter((p) => p.kind === kind && last - p.i <= reach && r[p.i] != null).slice(-2);
  // stock-ta/2: a divergence counts only when the first extreme is in or near the zone (RSI ≤ 40 for a bullish one, ≥ 60
  // for a bearish one), the RSI moved at least minDelta points, the two pivots are minGap bars apart and the RSI did not
  // cross 50 between them (a cross starts a new swing, not a divergence).
  const crossed = (a, b) => {
    let above = false;
    let below = false;
    for (let i = a; i <= b; i++) { if (r[i] == null) continue; if (r[i] > 50) above = true; else below = true; }
    return above && below;
  };
  const [l1, l2] = pick('L');
  if (l1 && l2 && l2.price < l1.price && r[l2.i] - r[l1.i] >= Math.max(minDelta, 1e-9) && l2.i - l1.i >= minGap && (!zone || (r[l1.i] <= 40 && !crossed(l1.i, l2.i)))) {
    out.push({type: 'bullish', from: {t: l1.t, price: round(l1.price), rsi: round(r[l1.i], 1)}, to: {t: l2.t, price: round(l2.price), rsi: round(r[l2.i], 1)}, rsiDelta: round(r[l2.i] - r[l1.i], 1)});
  }
  const [h1, h2] = pick('H');
  if (h1 && h2 && h2.price > h1.price && r[h1.i] - r[h2.i] >= Math.max(minDelta, 1e-9) && h2.i - h1.i >= minGap && (!zone || (r[h1.i] >= 60 && !crossed(h1.i, h2.i)))) {
    out.push({type: 'bearish', from: {t: h1.t, price: round(h1.price), rsi: round(r[h1.i], 1)}, to: {t: h2.t, price: round(h2.price), rsi: round(r[h2.i], 1)}, rsiDelta: round(r[h2.i] - r[h1.i], 1)});
  }
  return out;
};

/** Horizontal levels from swings clustered within `merge` (the fraction scales with ATR) — symbol-review's levelsOf with a tolerance. */
export const levelsTol = (bars, swings, close, merge = 0.015, dead = 0.003) => {
  const pts = [
    ...swings.highs.map((p) => ({...p, side: 'high'})),
    ...swings.lows.map((p) => ({...p, side: 'low'})),
  ].sort((p, q) => p.price - q.price);
  const clusters = [];
  for (const p of pts) {
    const c = clusters.at(-1);
    if (c && p.price <= c.min * (1 + merge)) c.members.push(p);
    else clusters.push({min: p.price, members: [p]});
  }
  const levels = clusters.map((c) => {
    const recent = c.members.reduce((m, p) => (p.i > m.i ? p : m));
    const touchDates = bars.filter((b) => Math.abs(b.h / recent.price - 1) <= merge || Math.abs(b.l / recent.price - 1) <= merge).map((b) => b.t);
    return {
      price: recent.price, t: recent.t, touches: touchDates.length, swingTouches: c.members.length, touchDates,
      kind: c.members.every((p) => p.side === 'high') ? 'swing-high' : c.members.every((p) => p.side === 'low') ? 'swing-low' : 'swing-high-low',
      dates: c.members.map((p) => p.t).sort(),
    };
  });
  const above = levels.filter((l) => l.price > close * (1 + dead)).sort((p, q) => p.price - q.price);
  const below = levels.filter((l) => l.price < close * (1 - dead)).sort((p, q) => q.price - p.price);
  return {levels, above, below};
};

/** Swing structure from the last two highs and lows with an equality tolerance (symbol-review's structureOf, eq scaled). */
export const structureEq = (bars, swings, eq) => {
  const H = swings.highs.slice(-2);
  const L = swings.lows.slice(-2);
  const last = bars.at(-1);
  const cmp = (b, a) => (b > a * (1 + eq) ? true : b < a * (1 - eq) ? false : 'equal');
  const hh = H.length === 2 ? cmp(H[1].price, H[0].price) : null;
  const hl = L.length === 2 ? cmp(L[1].price, L[0].price) : null;
  const kind = hh === true && hl === true ? 'up' : hh === false && hl === false ? 'down' : 'range';
  const lastHigh = swings.highs.at(-1) ?? null;
  const lastLow = swings.lows.at(-1) ?? null;
  const hText = hh === true ? 'đỉnh sau cao hơn đỉnh trước' : hh === false ? 'đỉnh sau thấp hơn đỉnh trước' : hh === 'equal' ? 'hai đỉnh ngang nhau' : null;
  const lText = hl === true ? 'đáy sau cao hơn đáy trước' : hl === false ? 'đáy sau thấp hơn đáy trước' : hl === 'equal' ? 'hai đáy ngang nhau' : null;
  const tail = kind === 'up' ? 'xu hướng tăng' : kind === 'down' ? 'xu hướng giảm' : hl === 'equal' ? 'đi ngang, hai đáy' : hh === 'equal' ? 'đi ngang, hai đỉnh' : 'đi ngang';
  return {
    kind, hh, hl,
    highs: H.map(({t, price}) => ({t, price})), lows: L.map(({t, price}) => ({t, price})),
    brokeLastHigh: lastHigh ? last.h > lastHigh.price : null,
    closedAboveLastHigh: lastHigh ? last.c > lastHigh.price : null,
    closedBelowLastLow: lastLow ? last.c < lastLow.price : null,
    text: `${[hText, lText].filter(Boolean).join(', ') || 'chưa đủ đỉnh và đáy dao động'} — ${tail}`,
  };
};

/**
 * Levels as the contract prints them. `touches` counts touch EPISODES — runs of bars whose high or low came within 1,5% of
 * the level, a new run after `gap` bars away — not every bar (a level the price sat on for a month is one touch, not 22).
 * `touchBars` keeps the raw bar count, `swings` how many fractal swings built the level.
 */
const levelOut = (l, tf, idx, gap) => {
  const ix = (l.touchDates ?? []).map((t) => idx.get(t)).filter((x) => x != null).sort((a, b) => a - b);
  let episodes = 0;
  for (let k = 0; k < ix.length; k++) if (k === 0 || ix[k] - ix[k - 1] > gap) episodes++;
  return {
    price: round(l.price),
    touches: Math.max(episodes, 1),
    touchBars: l.touches,
    swings: l.swingTouches,
    from: l.touchDates?.[0] ?? l.t,
    to: l.touchDates?.at(-1) ?? l.t,
    kind: l.kind,
    last: l.t,
    tf,
  };
};

const trendOut = (l, role, bars, broken = false) => ({
  kind: role,
  from: {t: l.a.t, price: round(l.a.price)},
  to: {t: l.b.t, price: round(l.b.price)},
  touches: l.touches,
  touchDates: l.touchDates,
  valueNow: round(l.price),
  slopePerBarPercent: round(l.slopePerSessionPercent, 3),
  closeVsLinePercent: round(l.closeVsLinePercent),
  broken,
  brokenAt: l.brokenAt ?? null,
  lastBar: bars.at(-1).t,
});

/**
 * Everything one timeframe says. `bars`: the full history on that interval (oldest first); the window is cut here.
 * `tf`: 'D' | 'W' | 'M'. Returns the contract's TF object.
 */
export const analyzeTimeframe = (allBars, tf, {terminal = null} = {}) => {
  const C = TF_CONF[tf];
  if (!C) throw new Error(`unknown timeframe ${tf}`);
  const cl = closes(allBars);
  const last = allBars.length - 1;
  const bar = allBars[last];
  const prevBar = allBars[last - 1] ?? null;

  // ---- moving averages on the FULL history (a 200-bar SMA needs the bars before the window)
  const ma = {};
  const maLines = {};
  for (const n of C.ma) {
    const s = sma(cl, n);
    maLines[n] = s;
    const v = s[last];
    ma[`sma${n}`] = round(v);
    ma[`priceVsSma${n}Percent`] = v == null ? null : round((bar.c / v - 1) * 100);
    ma[`sma${n}SlopePercent`] = round(pctChange(s, last, C.slope));
  }
  const [fast, mid, slow] = C.ma;
  const f = maLines[fast][last];
  const m = maLines[mid][last];
  const s = maLines[slow]?.[last] ?? null;
  ma.slopeBars = C.slope;
  ma.stack = f != null && m != null && s != null
    ? (bar.c > f && f > m && m > s ? 'bullish' : bar.c < f && f < m && m < s ? 'bearish' : 'mixed')
    : f != null && m != null ? (bar.c > f && f > m ? 'bullish' : bar.c < f && f < m ? 'bearish' : 'mixed') : null;
  // The last cross of the mid and slow averages (D: SMA50/SMA200 golden/death cross; W: SMA40/SMA200).
  const crossA = maLines[mid];
  const crossB = maLines[slow];
  ma.lastCross = null;
  if (crossA && crossB) {
    for (let i = last; i > 0; i--) {
      if ([crossA[i], crossB[i], crossA[i - 1], crossB[i - 1]].some((x) => x == null)) break;
      const now = crossA[i] - crossB[i];
      const before = crossA[i - 1] - crossB[i - 1];
      if (now === 0 || Math.sign(now) !== Math.sign(before)) {
        ma.lastCross = {t: allBars[i].t, kind: now > 0 ? 'golden' : 'death', pair: `SMA${mid}/SMA${slow}`, barsAgo: last - i};
        break;
      }
    }
  }

  // ---- momentum
  const r = rsi(cl, 14);
  const M = macd(cl);
  let cross = null;
  for (let i = last; i >= Math.max(1, last - 2); i--) {
    const a = M.line[i] - M.signal[i];
    const b = M.line[i - 1] - M.signal[i - 1];
    if ([M.line[i], M.signal[i], M.line[i - 1], M.signal[i - 1]].some((x) => x == null)) break;
    if (Math.sign(a) !== Math.sign(b)) { cross = {kind: a > 0 ? 'bull-cross' : 'bear-cross', t: allBars[i].t}; break; }
  }
  const macdNow = M.line[last] == null || M.signal[last] == null ? null : {
    line: round(M.line[last], 3), signal: round(M.signal[last], 3), hist: round(M.hist[last], 3),
    histPrev: round(M.hist[last - 1], 3),
    cross: cross?.kind ?? (M.line[last] > M.signal[last] ? 'above' : 'below'),
    crossT: cross?.t ?? null,
    aboveZero: M.line[last] > 0,
  };

  // ---- volatility: ATR14, its % of price and where that sits in the timeframe's own recent history
  const A = atr(allBars, 14);
  const atrNow = A[last];
  const atrPercent = atrNow != null ? (atrNow / bar.c) * 100 : null;
  const atrPctSeries = allBars.map((b, i) => (A[i] == null ? null : (A[i] / b.c) * 100)).slice(-C.rankBars);
  const atrRank = pctRank(atrPctSeries, atrPercent);
  const atrBlock = {
    value: round(atrNow), percent: round(atrPercent), rank: round(atrRank, 0),
    regime: atrRank == null ? null : atrRank >= 90 ? 'extreme' : atrRank >= 70 ? 'high' : atrRank <= 20 ? 'low' : 'normal',
    rankBars: atrPctSeries.filter((x) => x != null).length,
  };
  const tol = tolerancesOf(C, atrPercent);

  // ---- the window: structure, levels, trendlines, candle
  const from = Number.isFinite(C.window) ? Math.max(0, allBars.length - C.window) : 0;
  const bars = allBars.slice(from);
  const rw = r.slice(from);
  const fr0 = swingsOf(bars, C.swingN);
  // stock-ta/2: fractal swings, then the minimum swing size (ATR-scaled) — a 1,6% wiggle two sessions apart is not structure.
  const minMove = (p, ref) => Math.max(C.minSwingAtr * (A[from + p.i] ?? atrNow ?? 0), (C.minSwingPct / 100) * ref.price);
  const seq = labelSwings(filterSwings(alternate(fr0), minMove), tol.eq);
  const fr = {highs: seq.filter((p) => p.kind === 'H'), lows: seq.filter((p) => p.kind === 'L')};
  const st = structureEq(bars, fr, tol.eq);
  const breaks = breaksOf(bars, seq, C.swingN);
  const lv = levelsTol(bars, fr, bar.c, tol.levelMerge);
  // The window's own extremes are levels too (a fresh low is not a confirmed swing yet).
  const lowBar = bars.reduce((a, b) => (b.l < a.l ? b : a));
  const highBar = bars.reduce((a, b) => (b.h > a.h ? b : a));
  const idx = new Map(bars.map((b, i) => [b.t, i]));
  // Levels within reach of the close (the nearest on each side always kept): a 2011 low is not a level for today's price.
  const reach = (arr) => arr.filter((l, i) => i === 0 || Math.abs(l.price / bar.c - 1) * 100 <= C.levelReach);
  const support = reach(lv.below).slice(0, 4).map((l) => levelOut(l, tf, idx, C.episodeGap));
  const resistance = reach(lv.above).slice(0, 4).map((l) => levelOut(l, tf, idx, C.episodeGap));
  const near = (arr, p) => arr.some((x) => Math.abs(x.price / p - 1) <= tol.levelMerge);
  const extreme = (b, side) => {
    const price = side === 'low' ? b.l : b.h;
    const ix = bars.map((x, i) => (Math.abs((side === 'low' ? x.l : x.h) / price - 1) <= tol.levelMerge ? i : null)).filter((x) => x != null);
    let episodes = 0;
    for (let k = 0; k < ix.length; k++) if (k === 0 || ix[k] - ix[k - 1] > C.episodeGap) episodes++;
    return {price: round(price), touches: Math.max(1, episodes), touchBars: ix.length, swings: 0, from: bars[ix[0]].t, to: bars[ix.at(-1)].t, kind: side === 'low' ? 'window-low' : 'window-high', window: C.windowName, last: b.t, tf};
  };
  if (lowBar.l < bar.c && !near(support, lowBar.l)) support.push(extreme(lowBar, 'low'));
  if (highBar.h > bar.c && !near(resistance, highBar.h)) resistance.push(extreme(highBar, 'high'));
  support.sort((a, b) => b.price - a.price);
  resistance.sort((a, b) => a.price - b.price);
  const tl = trendlinesOf(bars, fr);
  const lines = [];
  if (tl.support.active) lines.push(trendOut(tl.support.active, 'support', bars));
  if (tl.resistance.active) lines.push(trendOut(tl.resistance.active, 'resistance', bars));
  if (tl.support.broken) lines.push(trendOut(tl.support.broken, 'support', bars, true));
  if (tl.resistance.broken) lines.push(trendOut(tl.resistance.broken, 'resistance', bars, true));
  // stock-ta/2: a line whose last touch is older than staleBars, or that sits more than farAtr ATRs from the close, is
  // history — a 2018–2020 monthly line 112% under the price is not a line anyone trades (kept in trendlinesDropped).
  const trendlines = [];
  const trendlinesDropped = [];
  for (const l of lines) {
    const lastTouch = l.touchDates?.at(-1) ?? l.to.t;
    const age = bars.length - 1 - (idx.get(lastTouch) ?? 0);
    const far = atrNow ? Math.abs(bar.c - l.valueNow) / atrNow : 0;
    if (!l.broken && (age > C.staleBars || far > C.farAtr)) trendlinesDropped.push({kind: l.kind, from: l.from, to: l.to, valueNow: l.valueNow, reason: age > C.staleBars ? `lần chạm cuối cách ${age} ${C.unit}` : `cách giá ${vi(far, 1)} ATR`});
    else trendlines.push({...l, distanceAtr: atrNow ? round((l.valueNow - bar.c) / atrNow, 1) : null});
  }
  const k = candleOf(bars, bars.length - 1);
  const reads = candleReads(k);
  const pattern = patternOf(k);

  // ---- volume (a partial week/month is projected to a full one for the ratio)
  const vs = volumeSma(allBars, 20);
  const volume = {
    last: bar.v,
    sma20: round(vs[last], 0),
    ratio: vs[last] ? round(bar.v / vs[last]) : null,
  };
  if (bar.partial && bar.n) {
    const full = tf === 'W' ? 5 : 21;
    volume.partial = true;
    volume.sessions = bar.n;
    volume.projectedRatio = vs[last] ? round((bar.v / bar.n) * full / vs[last]) : null;
  }

  // ---- trend vote: price vs the three averages, the slow one's slope, and the swing structure
  let score = 0;
  const why = [];
  const pushMa = (n, v) => {
    if (v == null) return;
    score += bar.c > v ? 1 : -1;
    why.push(`${bar.c > v ? 'trên' : 'dưới'} SMA${n} ${vi(v)}`);
  };
  pushMa(fast, f);
  pushMa(mid, m);
  pushMa(slow, s);
  const slowSlope = s != null ? pctChange(maLines[slow], last, C.slope) : pctChange(maLines[mid], last, C.slope);
  if (slowSlope != null) {
    score += slowSlope > 0 ? 1 : -1;
    why.push(`SMA${s != null ? slow : mid} ${slowSlope > 0 ? 'đi lên' : 'đi xuống'} ${vi(Math.abs(slowSlope))}% trong ${C.slope} ${C.unit}`);
  }
  if (st.kind === 'up') score += 2;
  if (st.kind === 'down') score -= 2;
  const direction = score >= 3 ? 'up' : score <= -3 ? 'down' : 'sideways';
  const dirVi = {up: 'xu hướng tăng', down: 'xu hướng giảm', sideways: 'đi ngang / chưa rõ xu hướng'}[direction];

  const support0 = support[0] ?? null;
  const resistance0 = resistance[0] ?? null;
  return {
    interval: C.interval,
    tf,
    bars: allBars.length,
    window: bars.length,
    from: bars[0].t,
    to: bar.t,
    partial: !!bar.partial,
    last: {t: bar.t, end: bar.end ?? bar.t, o: bar.o, h: bar.h, l: bar.l, c: bar.c, v: bar.v, changePercent: prevBar ? round((bar.c / prevBar.c - 1) * 100) : null},
    trend: {direction, score, why: `Giá ${vi(bar.c)} ${why.join(', ')}; ${st.text.split(' — ')[0]} — ${dirVi}.`},
    ma,
    momentum: {
      rsi14: round(r[last], 1),
      rsiPrev: round(r[last - 1], 1),
      rsiZone: rsiZone(r[last]),
      macd: macdNow,
      divergences: divergencesOf(bars, seq, rw, C.divergence, {minDelta: C.divDelta, minGap: C.divGap}),
      ...(terminal ? {terminal} : {}),
    },
    volume,
    atr14: round(atrNow),
    atr: atrBlock,
    tolerances: {equalSwingPercent: round(tol.eq * 100), levelMergePercent: round(tol.levelMerge * 100), minSwingAtr: C.minSwingAtr, minSwingPercent: C.minSwingPct},
    structure: {
      swings: seq.slice(-8).map((p) => ({t: p.t, price: round(p.price), kind: p.kind, label: p.label})),
      state: st.kind,
      text: st.text,
      lastBreak: breaks.length ? (({i: _i, ...b}) => b)(breaks.at(-1)) : null,
      breaks: breaks.slice(-4).map(({i: _i, ...b}) => b),
      brokeLastHigh: st.brokeLastHigh,
      closedBelowLastLow: st.closedBelowLastLow,
    },
    levels: {
      support,
      resistance,
      nearestAbove: resistance0,
      nearestBelow: support0,
      windowLow: {price: round(lowBar.l), t: lowBar.t, window: C.windowName},
      windowHigh: {price: round(highBar.h), t: highBar.t, window: C.windowName},
    },
    trendlines,
    trendlinesDropped,
    candle: {
      t: k.t, o: k.o, h: k.h, l: k.l, c: k.c,
      changePercent: round(k.changePercent),
      pattern,
      read: `${patternVi(pattern)} — ${reads.map((x) => x.text).join('; ')}`,
      reads: reads.map((x) => x.id),
      bodyPercent: round(k.bodyPercent, 0),
      upperWickPercent: round(k.upperWickPercent, 0),
      lowerWickPercent: round(k.lowerWickPercent, 0),
      closeRangePercent: round(k.closeRangePercent, 0),
      volumeVsAvg20Percent: round(k.volumeVsAvg20Percent, 0),
    },
  };
};

export {signedVi};

/** The filtered swing pivots (fractal + minimum swing size) of a whole bar series — what the pattern and cycle readers use. */
export const pivotsOf = (allBars, tf) => {
  const C = TF_CONF[tf];
  const A = atr(allBars, 14);
  const minMove = (p, ref) => Math.max(C.minSwingAtr * (A[p.i] ?? 0), (C.minSwingPct / 100) * ref.price);
  return filterSwings(alternate(swingsOf(allBars, C.swingN)), minMove);
};
