/**
 * stock-ta/2 enrichments — what a professional technical analyst reads next to price action and Wyckoff. Pure, no I/O;
 * every number is computed here from SSI's adjusted daily bars (prices in thousand VND, VNINDEX in points).
 *
 *   liquidityOf(D, {exchange})          ADTV 20/60 sessions in tỷ đồng + limit-up (trần) / limit-down (sàn) sessions
 *   volumeProfileOf(D, window)          volume by price: POC, value area (70%), HVN / LVN
 *   zigzag(bars, th)                    percentage zigzag pivots (Fibonacci legs, OBV divergence, AVWAP anchors)
 *   avwapOf(D, {atrNow, wyckoff})       anchored VWAPs from the 52-week high/low, the year's first session, the last 10% swings
 *                                       and the Wyckoff climax
 *   fibonacciOf(D)                      retracements of the last major (20%) and intermediate (10%) leg — no extensions
 *   gapsOf(D)                           unfilled daily gaps of the last 250 sessions
 *   adxBlock(bars)                      Wilder's ADX / DMI read
 *   squeezeOf(D)                        Bollinger BandWidth (20, 2) rank + the TTM squeeze (BB inside Keltner 20 / 1,5 ATR)
 *   momentumOf(D)                       ROC 1/3/6/12 months, the IBD-style weighted ROC, OBV and CMF20
 *   stageOf(D, W, index)                Weinstein stage on the 30-week SMA (2-week hysteresis), Mansfield RS, RS-line high
 *   confluenceOf({...})                 price zones where several independent methods agree
 *
 * Sources: ChartSchool (Volume by Price, Anchored VWAP, ADX, Bollinger BandWidth / Squeeze, TTM Squeeze, OBV, CMF,
 * Fibonacci retracements); Weinstein, Secrets for Profiting in Bull and Bear Markets (1988) for the stages and Mansfield RS.
 */
import {adLine, adx as adxSeries, atr, cmf, ema, median, obv, pctRank, round, sma, stdev} from './indicators.mjs';

export const LIMITS = {HOSE: 7, HNX: 10, UPCOM: 15};
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const pct = (a, b) => (a / b - 1) * 100;

// ------------------------------------------------------------------ liquidity & price limits

/**
 * Average traded value (close × matched volume; prices are thousand VND so × 1000) over 20 and 60 sessions in tỷ đồng,
 * and the sessions that closed at the exchange's daily limit: change ≥ limit − 0,5 pp closing on the high (trần) or
 * ≤ −(limit − 0,5) closing on the low (sàn). Put-through trades are not in SSI's matched volume.
 */
export const liquidityOf = (D, {exchange = 'HOSE'} = {}) => {
  const N = D.length;
  const val = D.map((b) => (b.c * b.v * 1000) / 1e9);
  const lim = LIMITS[exchange] ?? 7;
  const ch = D.map((b, i) => (i ? pct(b.c, D[i - 1].c) : 0));
  const ceil = D.map((b, i) => i > 0 && ch[i] >= lim - 0.5 && b.c >= b.h);
  const floor = D.map((b, i) => i > 0 && ch[i] <= -(lim - 0.5) && b.c <= b.l);
  const block = (k) => ({
    ceiling: ceil.slice(-k).filter(Boolean).length, floor: floor.slice(-k).filter(Boolean).length,
    lastCeiling: D.filter((_, i) => ceil[i] && i >= N - k).at(-1)?.t ?? null, lastFloor: D.filter((_, i) => floor[i] && i >= N - k).at(-1)?.t ?? null,
  });
  return {
    adtv20Billion: round(mean(val.slice(-20)), 1),
    adtv60Billion: round(mean(val.slice(-60)), 1),
    medianValue20Billion: round(median(val.slice(-20)), 1),
    adtv20Shares: Math.round(mean(D.slice(-20).map((b) => b.v))),
    exchange, limitPercent: lim,
    limitSessions20: block(20),
    limitSessions60: block(60),
    lastCeilingEver: D.filter((_, i) => ceil[i]).at(-1)?.t ?? null,
    lastFloorEver: D.filter((_, i) => floor[i]).at(-1)?.t ?? null,
    unit: 'tỷ đồng', basis: 'close × matched volume (SSI), excludes put-through',
  };
};

// ------------------------------------------------------------------ volume profile

/** Volume by price over the last `window` sessions: each bar's volume spread over its high–low range in `rows` rows. */
export const volumeProfileOf = (D, window = 250, rows = 50, vaShare = 0.7) => {
  const bars = D.slice(-window);
  const lo = Math.min(...bars.map((b) => b.l));
  const hi = Math.max(...bars.map((b) => b.h));
  const step = (hi - lo) / rows || 1e-9;
  const vol = new Array(rows).fill(0);
  for (const b of bars) {
    const span = b.h - b.l;
    if (span <= 0) { vol[Math.min(rows - 1, Math.max(0, Math.floor((b.c - lo) / step)))] += b.v; continue; }
    const i0 = Math.max(0, Math.floor((b.l - lo) / step));
    const i1 = Math.min(rows - 1, Math.floor((b.h - lo) / step));
    for (let i = i0; i <= i1; i++) {
      const a = Math.max(b.l, lo + i * step);
      const z = Math.min(b.h, lo + (i + 1) * step);
      if (z > a) vol[i] += (b.v * (z - a)) / span;
    }
  }
  const total = vol.reduce((s, x) => s + x, 0);
  const poc = vol.indexOf(Math.max(...vol));
  let a = poc;
  let z = poc;
  let acc = vol[poc];
  while (acc < vaShare * total && (a > 0 || z < rows - 1)) {
    const up = z + 1 < rows ? vol[z + 1] : -1;
    const dn = a - 1 >= 0 ? vol[a - 1] : -1;
    if (up >= dn) { z++; acc += up; } else { a--; acc += dn; }
  }
  const mid = (i) => lo + (i + 0.5) * step;
  const smooth = vol.map((_, i) => mean(vol.slice(Math.max(0, i - 1), i + 2)));
  const avg = total / rows;
  const hvn = [];
  const lvn = [];
  for (let i = 1; i < rows - 1; i++) {
    if (smooth[i] >= smooth[i - 1] && smooth[i] > smooth[i + 1] && smooth[i] >= 1.3 * avg) hvn.push(round(mid(i)));
    if (smooth[i] <= smooth[i - 1] && smooth[i] < smooth[i + 1] && smooth[i] <= 0.5 * avg) lvn.push(round(mid(i)));
  }
  const close = bars.at(-1).c;
  const vah = lo + (z + 1) * step;
  const val = lo + a * step;
  return {
    window: bars.length, from: bars[0].t, to: bars.at(-1).t, rows, rowSize: round(step, 3),
    poc: round(mid(poc)), vah: round(vah), val: round(val), valueAreaShare: vaShare,
    priceVsValueArea: close > vah ? 'above' : close < val ? 'below' : 'inside',
    closeVsPocPercent: round(pct(close, mid(poc))),
    hvn, lvn,
    // A value area that reaches the window's own extreme row says the window trended through: read the shorter profile.
    informative: a > 0 && z < rows - 1,
  };
};

// ------------------------------------------------------------------ zigzag, AVWAP, Fibonacci, gaps

/** Percentage zigzag on highs/lows: pivots where the price reversed by ≥ th (0.1 = 10%). The last pivot is provisional. */
export const zigzag = (bars, th) => {
  const piv = [];
  let trend = 0;
  let hiI = 0;
  let loI = 0;
  let ext = 0;
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i];
    if (trend === 0) {
      if (b.h > bars[hiI].h) hiI = i;
      if (b.l < bars[loI].l) loI = i;
      if (bars[hiI].h / bars[loI].l - 1 >= th) {
        if (hiI > loI) { piv.push({i: loI, kind: 'L'}); trend = 1; ext = hiI; } else { piv.push({i: hiI, kind: 'H'}); trend = -1; ext = loI; }
      }
      continue;
    }
    if (trend === 1) {
      if (b.h >= bars[ext].h) ext = i;
      else if (b.l <= bars[ext].h * (1 - th)) { piv.push({i: ext, kind: 'H'}); trend = -1; ext = i; }
    } else if (b.l <= bars[ext].l) ext = i;
    else if (b.h >= bars[ext].l * (1 + th)) { piv.push({i: ext, kind: 'L'}); trend = 1; ext = i; }
  }
  if (trend) piv.push({i: ext, kind: trend === 1 ? 'H' : 'L', provisional: true});
  return piv.map((p) => ({...p, t: bars[p.i].t, price: p.kind === 'H' ? bars[p.i].h : bars[p.i].l}));
};

const vwapFrom = (D, i0) => {
  let pv = 0;
  let v = 0;
  for (let i = i0; i < D.length; i++) {
    const tp = (D[i].h + D[i].l + D[i].c) / 3;
    pv += tp * D[i].v;
    v += D[i].v;
  }
  return v ? pv / v : null;
};

/**
 * Anchored VWAPs (typical price × volume from the anchor bar to today): the 52-week high and low, the first session of the
 * year (the previous year's in the first three sessions of January), the last confirmed 10% swing high and low, and the
 * climax (SC/BC) of the main Wyckoff range when it is within two years.
 */
export const avwapOf = (D, {atrNow = null, wyckoff = null} = {}) => {
  const N = D.length;
  const close = D[N - 1].c;
  const y0 = Math.max(0, N - 250);
  let hiI = y0;
  let loI = y0;
  for (let i = y0; i < N; i++) { if (D[i].h > D[hiI].h) hiI = i; if (D[i].l < D[loI].l) loI = i; }
  const year = D[N - 1].t.slice(0, 4);
  let ytd = D.findIndex((b) => b.t >= `${year}-01-01`);
  if (ytd < 0 || N - ytd < 3) ytd = D.findIndex((b) => b.t >= `${Number(year) - 1}-01-01`);
  const zz = zigzag(D.slice(-500), 0.1);
  const off = Math.max(0, N - 500);
  const lastPivot = (kind) => [...zz].reverse().find((p) => p.kind === kind && !p.provisional);
  const anchors = [
    ['high52w', hiI], ['low52w', loI], ['ytd', ytd],
    ['swingHigh', lastPivot('H') ? lastPivot('H').i + off : null], ['swingLow', lastPivot('L') ? lastPivot('L').i + off : null],
  ];
  const climax = wyckoff?.events?.find((e) => e.type === 'SC' || e.type === 'BC') ?? wyckoff?.range?.opening?.find((e) => e.type === 'SC' || e.type === 'BC');
  if (climax) {
    const ci = D.findIndex((b) => b.t >= climax.t);
    if (ci >= 0 && N - ci <= 500) anchors.push(['climax', ci, climax.type]);
  }
  const seen = new Set();
  const out = [];
  for (const [anchor, i, label] of anchors) {
    if (i == null || i < 0 || seen.has(`${anchor}`)) continue;
    seen.add(anchor);
    const v = vwapFrom(D, i);
    if (v == null) continue;
    out.push({
      anchor, ...(label ? {label} : {}), t: D[i].t, sessions: N - i, value: round(v),
      distancePercent: round(pct(v, close)), distanceAtr: atrNow ? round((v - close) / atrNow, 1) : null,
    });
  }
  return out;
};

/** Retracements of the last leg of a zigzag (the last confirmed pivot → the latest extreme). Ratios .236 … .786, no extensions. */
const fibLeg = (piv, close) => {
  if (piv.length < 2) return null;
  const a = piv.at(-2);
  const b = piv.at(-1);
  const hi = Math.max(a.price, b.price);
  const lo = Math.min(a.price, b.price);
  const down = a.kind === 'H';
  return {
    leg: down ? 'down' : 'up', from: {t: a.t, price: round(a.price)}, to: {t: b.t, price: round(b.price), provisional: !!b.provisional},
    legPercent: round(pct(b.price, a.price)),
    retracedRatio: round(down ? (close - lo) / (hi - lo) : (hi - close) / (hi - lo), 3),
    levels: [0.236, 0.382, 0.5, 0.618, 0.786].map((r) => ({ratio: r, price: round(down ? lo + r * (hi - lo) : hi - r * (hi - lo))})),
  };
};
export const fibonacciOf = (D) => {
  const close = D.at(-1).c;
  return {major: fibLeg(zigzag(D.slice(-750), 0.2), close), intermediate: fibLeg(zigzag(D.slice(-500), 0.1), close), note: 'retracements only — no extensions (extensions read as targets)'};
};

/** Daily gaps of the last `n` sessions that the price has not filled (a partial fill shrinks the zone). */
export const gapsOf = (D, n = 250) => {
  const N = D.length;
  const out = [];
  for (let i = Math.max(1, N - n); i < N; i++) {
    const p = D[i - 1];
    const b = D[i];
    const prior = D.slice(Math.max(0, i - 20), i).map((x) => x.v);
    const vr = mean(prior) ? b.v / mean(prior) : null;
    if (b.l > p.h) {
      let minAfter = Infinity;
      for (let k = i + 1; k < N; k++) minAfter = Math.min(minAfter, D[k].l);
      if (minAfter > p.h) out.push({t: b.t, dir: 'up', low: round(p.h), high: round(Math.min(b.l, minAfter)), sizePercent: round(pct(b.l, p.h)), volumeRatio: round(vr)});
    }
    if (b.h < p.l) {
      let maxAfter = -Infinity;
      for (let k = i + 1; k < N; k++) maxAfter = Math.max(maxAfter, D[k].h);
      if (maxAfter < p.l) out.push({t: b.t, dir: 'down', low: round(Math.max(b.h, maxAfter)), high: round(p.l), sizePercent: round(pct(b.h, p.l)), volumeRatio: round(vr)});
    }
  }
  return out;
};

// ------------------------------------------------------------------ ADX, squeeze, momentum

export const adxBlock = (bars) => {
  const a = adxSeries(bars, 14);
  const i = bars.length - 1;
  if (a.adx[i] == null) return null;
  const v = a.adx[i];
  return {
    adx: round(v, 1), plusDi: round(a.plusDi[i], 1), minusDi: round(a.minusDi[i], 1), adxPrev5: round(a.adx[i - 5], 1),
    strength: v >= 40 ? 'very-strong' : v >= 25 ? 'trending' : v >= 20 ? 'emerging' : 'no-trend',
    direction: a.plusDi[i] > a.minusDi[i] ? 'up' : 'down',
    rising: a.adx[i - 5] != null ? v > a.adx[i - 5] : null,
  };
};

export const squeezeOf = (D) => {
  const C = D.map((b) => b.c);
  const N = D.length;
  const mid = sma(C, 20);
  const sd = stdev(C, 20);
  const bbw = C.map((_, i) => (mid[i] == null ? null : ((4 * sd[i]) / mid[i]) * 100));
  const e20 = ema(C, 20);
  const a20 = atr(D, 20);
  const ttm = (i) => mid[i] != null && e20[i] != null && a20[i] != null && mid[i] + 2 * sd[i] < e20[i] + 1.5 * a20[i] && mid[i] - 2 * sd[i] > e20[i] - 1.5 * a20[i];
  let run = 0;
  for (let i = N - 1; i >= 0 && ttm(i); i--) run++;
  const w = bbw.slice(-126).filter((x) => x != null);
  const now = bbw[N - 1];
  const min126 = Math.min(...w);
  return {
    bandwidthPercent: round(now), rank126: round(pctRank(w, now), 0), min126: round(min126),
    on: now <= min126 * 1.1, percentB: sd[N - 1] ? round((C[N - 1] - (mid[N - 1] - 2 * sd[N - 1])) / (4 * sd[N - 1])) : null,
    ttm: {on: ttm(N - 1), bars: run},
  };
};

/** ROC over 21/63/126/252 sessions, the IBD-style weighted ROC (40/20/20/20), OBV and Chaikin Money Flow (20). */
export const momentumOf = (D) => {
  const C = D.map((b) => b.c);
  const N = D.length;
  const roc = (k) => (N > k ? round(pct(C[N - 1], C[N - 1 - k])) : null);
  const ob = obv(D);
  const ad = adLine(D);
  const v50 = mean(D.slice(-50).map((b) => b.v)) || 1;
  const piv = zigzag(D.slice(-250), 0.05).filter((p) => !p.provisional);
  const off = Math.max(0, N - 250);
  const pair = (kind) => {
    const pp = piv.filter((p) => p.kind === kind).slice(-2);
    if (pp.length < 2) return null;
    const [a, b] = pp.map((p) => ({...p, i: p.i + off}));
    const priceDir = Math.sign(b.price - a.price);
    const obvDir = Math.sign(ob[b.i] - ob[a.i]);
    const adDir = Math.sign(ad[b.i] - ad[a.i]);
    const bull = kind === 'L' && priceDir < 0 && obvDir > 0 && adDir > 0;
    const bear = kind === 'H' && priceDir > 0 && obvDir < 0 && adDir < 0;
    return {from: {t: a.t, price: round(a.price)}, to: {t: b.t, price: round(b.price)}, obvConfirms: obvDir === priceDir, adConfirms: adDir === priceDir, divergence: bull ? 'bullish' : bear ? 'bearish' : null};
  };
  const lows = pair('L');
  const highs = pair('H');
  return {
    roc1m: roc(21), roc3m: roc(63), roc6m: roc(126), roc12m: roc(252),
    ibdWeighted: N > 252 ? round(0.4 * pct(C[N - 1], C[N - 64]) + 0.2 * pct(C[N - 1], C[N - 127]) + 0.2 * pct(C[N - 1], C[N - 190]) + 0.2 * pct(C[N - 1], C[N - 253])) : null,
    obv: {
      change20: round((ob[N - 1] - ob[N - 21]) / v50, 1), unit: 'lần KL trung bình 50 phiên',
      atLows: lows, atHighs: highs,
      // Both OBV and the A/D line must disagree with the price for a divergence.
      divergence: lows?.divergence ?? highs?.divergence ?? null,
    },
    cmf: round(cmf(D, 20), 3),
  };
};

// ------------------------------------------------------------------ Weinstein stage, Mansfield RS

/**
 * Weinstein stage on the 30-week SMA of weekly closes: slope over 5 weeks, flat when |slope| ≤ 1%. Stage 2 = price over a
 * rising SMA30w, 4 = under a falling one; a flat SMA after 4 (or 1) is 1, after 2 (or 3) is 3; a pullback under a rising
 * SMA stays 2, a bear rally over a falling SMA stays 4. A new stage counts after TWO weeks in it (hysteresis).
 * Mansfield RS = (stock/index ÷ its 52-week average − 1) × 100 on weekly closes; the RS line's 52-week high on daily closes.
 */
export const stageOf = (D, W, indexD = null) => {
  const WC = W.map((b) => b.c);
  const ma30 = sma(WC, 30);
  const NW = W.length;
  const FLAT = 1.0;
  const raw = [];
  let prev = null;
  for (let i = 0; i < NW; i++) {
    if (ma30[i] == null || ma30[i - 5] == null) { raw.push(null); continue; }
    const sl = pct(ma30[i], ma30[i - 5]);
    const above = WC[i] > ma30[i];
    let s;
    if (sl > FLAT && above) s = 2;
    else if (sl < -FLAT && !above) s = 4;
    else if (Math.abs(sl) <= FLAT) s = prev === 2 || prev === 3 ? 3 : prev === 4 || prev === 1 ? 1 : prev ?? 1;
    else if (sl > FLAT) s = prev === 2 ? 2 : 3;
    else s = prev === 4 ? 4 : 1;
    raw.push(s);
    prev = s;
  }
  // Hysteresis: the confirmed stage moves only when the raw stage held two weeks running.
  const conf = [];
  let cur = null;
  for (let i = 0; i < NW; i++) {
    if (raw[i] == null) { conf.push(null); continue; }
    if (cur == null) cur = raw[i];
    else if (raw[i] !== cur && raw[i - 1] === raw[i]) cur = raw[i];
    conf.push(cur);
  }
  const s = conf[NW - 1];
  let since = NW - 1;
  while (since > 0 && conf[since - 1] === s) since--;
  const transitions = [];
  for (let i = Math.max(1, NW - 156); i < NW; i++) if (conf[i] !== conf[i - 1] && conf[i] != null) transitions.push({t: W[i].t, stage: conf[i]});
  const out = {
    weinstein: s, sinceT: W[since].t, weeks: NW - since,
    sma30w: round(ma30[NW - 1]), slope: round(pct(ma30[NW - 1], ma30[NW - 6])), slopeUnit: '% trong 5 tuần',
    closeVsSma30wPercent: round(pct(WC[NW - 1], ma30[NW - 1])),
    transitions: transitions.slice(-8),
    mansfield: null, mansfieldPrev4w: null, rsLineHigh: null,
  };
  if (indexD?.length) {
    const ix = new Map(indexD.map((b) => [b.t, b.c]));
    const ratioW = W.map((b) => { const x = ix.get(b.end ?? b.t); return x ? b.c / x : null; });
    const rMa = sma(ratioW.map((r) => r ?? 0), 52);
    const mrs = ratioW.map((r, i) => (r == null || rMa[i] == null || ratioW.slice(Math.max(0, i - 51), i + 1).some((x) => x == null) ? null : (r / rMa[i] - 1) * 100));
    out.mansfield = round(mrs[NW - 1]);
    out.mansfieldPrev4w = round(mrs[NW - 5]);
    const N = D.length;
    const ratioD = D.map((b) => { const x = ix.get(b.t); return x ? b.c / x : null; });
    const y = ratioD.slice(-252);
    let hiI = null;
    for (let i = 0; i < y.length; i++) if (y[i] != null && (hiI == null || y[i] >= y[hiI])) hiI = i;
    const priceHi = Math.max(...D.slice(-252).map((b) => b.h));
    const nowR = ratioD[N - 1];
    if (hiI != null && nowR != null) {
      out.rsLineHigh = {
        at52wHigh: nowR >= y[hiI] * 0.999, t: D[N - y.length + hiI].t, vsHighPercent: round(pct(nowR, y[hiI])),
        newHighBeforePrice: nowR >= y[hiI] * 0.999 && D[N - 1].c < priceHi * 0.95,
      };
    }
  }
  return out;
};

// ------------------------------------------------------------------ confluence

const FAMILY_VI = {sr: 'hỗ trợ/kháng cự', ma: 'trung bình động', avwap: 'VWAP neo', profile: 'hồ sơ khối lượng', fib: 'Fibonacci', gap: 'khoảng trống giá', round: 'số tròn', wyckoff: 'biên vùng Wyckoff', extreme: 'đỉnh/đáy 52 tuần'};
export {FAMILY_VI};

/**
 * Price zones where independent methods agree. Candidates within ±20% of the close, each tagged with a family; sorted and
 * chained within max(0,75%, 0,4 × ATR14 ngày). A zone needs two families; score = families + 0,25 per extra member + half
 * the weights above 1 (monthly levels, ≥ 3 touches, the 1-year POC).
 */
export const confluenceOf = ({close, atrD, keyLevels = [], ma = {}, avwap = [], profile = null, profile6m = null, fib = null, gaps = [], wyckoffByTf = {}, isIndex = false}) => {
  const cand = [];
  const add = (price, family, label, w = 1) => {
    if (price == null || !Number.isFinite(price) || Math.abs(pct(price, close)) > 20) return;
    cand.push({price, family, label, w});
  };
  for (const k of keyLevels) {
    const fam = k.source === 'ma' ? 'ma' : k.source === 'wyckoff' ? 'wyckoff' : k.source === '52w' ? 'extreme' : 'sr';
    if (fam !== 'sr') continue; // MAs, Wyckoff edges and the 52-week extremes are added below with their own labels
    add(k.price, 'sr', `${k.tf === 'M' ? 'tháng' : k.tf === 'W' ? 'tuần' : 'ngày'} ${k.kind === 'support' ? 'hỗ trợ' : 'kháng cự'}${k.touches > 1 ? ` ${k.touches} lần chạm` : ''}`, 1 + (k.tf === 'M' ? 0.5 : k.tf === 'W' ? 0.25 : 0) + ((k.touches ?? 1) >= 3 ? 0.5 : 0));
  }
  for (const [label, v] of Object.entries(ma)) add(v, 'ma', label);
  for (const a of avwap) add(a.value, 'avwap', `VWAP neo ${{high52w: 'đỉnh 52 tuần', low52w: 'đáy 52 tuần', ytd: 'đầu năm', swingHigh: 'đỉnh dao động', swingLow: 'đáy dao động', climax: a.label ?? 'cao trào'}[a.anchor] ?? a.anchor}`);
  if (profile) {
    add(profile.poc, 'profile', 'POC 1 năm', profile.informative ? 1.25 : 1);
    if (profile.informative) { add(profile.vah, 'profile', 'VAH 1 năm'); add(profile.val, 'profile', 'VAL 1 năm'); }
    for (const h of profile.hvn) add(h, 'profile', 'HVN 1 năm', 0.75);
  }
  if (profile6m) { add(profile6m.poc, 'profile', 'POC 6 tháng'); add(profile6m.vah, 'profile', 'VAH 6 tháng'); add(profile6m.val, 'profile', 'VAL 6 tháng'); }
  for (const [name, f] of Object.entries({major: fib?.major, intermediate: fib?.intermediate})) {
    for (const l of f?.levels ?? []) if ([0.382, 0.5, 0.618].includes(l.ratio)) add(l.price, 'fib', `Fibonacci ${String(l.ratio).replace('.', ',')} nhịp ${name === 'major' ? 'lớn' : 'trung'}`, 0.75);
  }
  for (const g of gaps) { add(g.low, 'gap', `khoảng trống ${g.t}`, 0.75); add(g.high, 'gap', `khoảng trống ${g.t}`, 0.75); }
  for (const tf of ['M', 'W', 'D']) {
    const w = wyckoffByTf[tf];
    if (!w?.range || w.range.from == null) continue;
    const tfVi = tf === 'M' ? 'tháng' : tf === 'W' ? 'tuần' : 'ngày';
    add(w.range.high, 'wyckoff', `biên trên vùng Wyckoff ${tfVi}`);
    add(w.range.low, 'wyckoff', `biên dưới vùng Wyckoff ${tfVi}`);
  }
  for (const k of keyLevels) if (k.source === '52w') add(k.price, 'extreme', k.why.split(' · ')[0]);
  const step = isIndex ? 50 : close >= 100 ? 10 : close >= 20 ? 5 : 1;
  for (let x = Math.ceil((close * 0.8) / step) * step; x <= close * 1.2; x += step) add(x, 'round', `số tròn ${x}`, 0.5);
  cand.sort((a, b) => a.price - b.price);
  const tol = Math.max(close * 0.0075, 0.4 * (atrD ?? 0));
  const zones = [];
  for (const c of cand) {
    const z = zones.at(-1);
    if (z && c.price - z.lo <= 2 * tol) { z.m.push(c); z.hi = c.price; } else zones.push({lo: c.price, hi: c.price, m: [c]});
  }
  return zones.map((z) => {
    const families = [...new Set(z.m.map((m) => m.family))];
    const score = families.length + 0.25 * (z.m.length - families.length) + 0.5 * z.m.reduce((s, m) => s + Math.max(0, m.w - 1), 0);
    const midp = (z.lo + z.hi) / 2;
    return {
      low: round(z.lo), high: round(z.hi), kind: midp > close ? 'resistance' : 'support', families, count: z.m.length, score: round(score, 2),
      distancePercent: round(pct(midp, close)), distanceAtr: atrD ? round((midp - close) / atrD, 1) : null,
      members: z.m.map((m) => ({family: m.family, label: m.label, price: round(m.price)})),
    };
  }).filter((z) => z.families.length >= 2 && !(z.families.length === 2 && z.families.includes('round') && z.count === 2 && z.score < 2))
    .sort((a, b) => Math.abs(a.distancePercent) - Math.abs(b.distancePercent));
};

// ------------------------------------------------------------------ foreign flow (VNDirect public feed)

/**
 * Foreign trading of the stock from VNDirect's public `/v4/foreigns` rows (newest first or any order), up to `asOf`:
 * net value over 1/5/20/60/250 sessions in tỷ đồng, the current streak (+ net buy / − net sell sessions), foreign gross
 * activity as a share of the stock's traded value (20 sessions), and the foreign room used.
 */
export const foreignFlowOf = (rows, D, asOf, {url = null, fetchedAt = null} = {}) => {
  const F = (rows ?? []).filter((r) => r.tradingDate <= asOf && Number.isFinite(r.netVal)).sort((a, b) => (a.tradingDate < b.tradingDate ? -1 : 1));
  if (!F.length) return null;
  const net = (k) => round(F.slice(-k).reduce((s, r) => s + r.netVal, 0) / 1e9, 1);
  const sgn = Math.sign(F.at(-1).netVal);
  let streak = 0;
  for (let i = F.length - 1; i >= 0 && Math.sign(F[i].netVal) === sgn && sgn !== 0; i--) streak++;
  const val20 = D.slice(-20).reduce((s, b) => s + b.c * b.v * 1000, 0);
  const gross20 = F.slice(-20).reduce((s, r) => s + (r.buyVal ?? 0) + (r.sellVal ?? 0), 0) / 2;
  const f = F.at(-1);
  return {
    last: f.tradingDate, sessions: F.length,
    net1Billion: net(1), net5Billion: net(5), net20Billion: net(20), net60Billion: net(60), net250Billion: net(250),
    streakSessions: streak * sgn,
    grossShareOfValue20Percent: val20 ? round((gross20 / val20) * 100, 1) : null,
    roomUsedPercent: f.totalRoom ? round(((f.totalRoom - f.currentRoom) / f.totalRoom) * 100, 1) : null,
    unit: 'tỷ đồng', source: 'VNDirect finfo /v4/foreigns (public, GET)', url, fetchedAt,
  };
};
