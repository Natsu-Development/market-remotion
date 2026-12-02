/**
 * Valuation of one stock against its own history and its peers — pure math, no network.
 *
 *   statsOf       mean / sd / min / max / median / percentile of the current value in a window
 *   bandsOf       mean ± k·sd of a multiple, turned into prices with today's EPS (P/E) or BVPS (P/B)
 *   zonesOf       the three valuation zones of the primary multiple: thấp / hợp lý / cao, with price bounds
 *   justifiedPb   Gordon on book: (ROE − g) / (r − g), its 3×3 sensitivity and the ROE today's P/B implies
 *   peersOf       peer medians of P/E, P/B, ROE (the stock itself excluded from the median)
 *
 * Prices are in thousand VND (49.7 = 49.700đ) like the terminal and the TA; EPS and BVPS in VND.
 */
import {isNum, round, rules} from './format.mjs';

/** "2026-11-30" shifted by `years` (negative = back). */
export const shiftYears = (date, years) => {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y + years, m - 1, d));
  return t.toISOString().slice(0, 10);
};

/** A multiple's usable value: positive and not absurd (a near-zero EPS makes P/E explode). */
export const usable = (v, kind = 'pe') => isNum(v) && v > 0 && v < (kind === 'pe' ? 300 : 50);

/** The values of `series` ([[date, v]], any order) in the `years` before `asOf` (inclusive), usable only. */
export const windowValues = (series, asOf, years, kind = 'pe') => {
  const from = shiftYears(asOf, -years);
  return series.filter(([d, v]) => d > from && d <= asOf && usable(v, kind)).map(([, v]) => v);
};

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Window statistics and where `current` sits in it (percentile = % of observations at or below it). */
export const statsOf = (values, current = null) => {
  const n = values.length;
  if (!n) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(n - 1, Math.max(0, Math.round((p / 100) * (n - 1))))];
  const out = {n, mean, sd, min: sorted[0], max: sorted[n - 1], median: median(values), p20: q(20), p80: q(80)};
  if (isNum(current)) {
    out.percentile = (values.filter((v) => v <= current).length / n) * 100;
    out.zScore = sd > 0 ? (current - mean) / sd : null;
  }
  return out;
};

/** Last observation of each calendar week (Monday-keyed), oldest first — the charts' series. */
export const weekly = (series, from = '0000-00-00', to = '9999-12-31') => {
  const byWeek = new Map();
  for (const [d, v] of [...series].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (d < from || d > to || !isNum(v)) continue;
    const t = new Date(`${d}T00:00:00Z`);
    const monday = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 86400e3).toISOString().slice(0, 10);
    byWeek.set(monday, [d, v]);
  }
  return [...byWeek.values()];
};

/** A distribution too lopsided for mean ± sd: the mean sits more than `skew` (25 %) away from the median. */
export const SKEW = 0.25;
export const skewed = (stats, skew = SKEW) => !!stats && stats.median > 0 && Math.abs(stats.mean - stats.median) / stats.median > skew;

/**
 * The band of a multiple and the prices it means at today's `base` (EPS or BVPS, VND): mean ± k·sd, the classic
 * P/E–P/B band — or, when the window is lopsided (an earnings collapse sends P/E to 50 for a few quarters and drags
 * the mean up), the 20th–80th percentiles around the median. `method` says which.
 */
export const bandsOf = (stats, base, k = 1) => {
  if (!stats) return null;
  const pctl = skewed(stats);
  // The multiples are rounded to the 2 decimals every page prints BEFORE they become prices, so a reader who
  // multiplies the printed band by the printed BVPS/EPS gets the printed price (review 2026-12-01: 2,33 × 30.359).
  const mid = round(pctl ? stats.median : stats.mean, 2);
  const lo = round(pctl ? stats.p20 : Math.max(stats.mean - k * stats.sd, 0), 2);
  const hi = round(pctl ? stats.p80 : stats.mean + k * stats.sd, 2);
  const price = (m) => (isNum(base) && base > 0 ? (m * base) / 1000 : null);
  return {method: pctl ? 'p20-p80' : 'mean-sd', mean: mid, lo, hi, priceLo: price(lo), priceMean: price(mid), priceHi: price(hi)};
};

/**
 * The three zones of the primary multiple ('pb' or 'pe') from its band: thấp below lo, hợp lý lo..hi, cao above hi.
 * Each zone carries generic from/to and the multiple-named keys (pbFrom/pbTo or peFrom/peTo) plus price bounds;
 * `current: true` marks the zone holding today's multiple.
 */
export const zonesOf = (band, multiple, current, words = rules().valuation.zoneWords) => {
  if (!band) return [];
  const key = multiple === 'pb' ? 'pb' : 'pe';
  const z = (zone, from, to, priceFrom, priceTo) => ({
    zone, multiple: key, from, to, [`${key}From`]: from, [`${key}To`]: to, priceFrom, priceTo,
    current: isNum(current) && (from == null || current >= from) && (to == null || current < to),
  });
  return [
    z(words.low, null, band.lo, null, band.priceLo),
    z(words.fair, band.lo, band.hi, band.priceLo, band.priceHi),
    z(words.high, band.hi, null, band.priceHi, null),
  ];
};

/** P/B = (ROE − g)/(r − g) in %, with the 3×3 grid and the ROE today's P/B implies (g + P/B·(r − g)). */
export const justifiedPb = ({roePct, bvps, currentPb, costOfEquityPct, growthPct, sensitivity}) => {
  const f = (r, g) => (isNum(roePct) && r > g ? (roePct - g) / (r - g) : null);
  const price = (pb) => (isNum(pb) && pb > 0 && isNum(bvps) ? (pb * bvps) / 1000 : null);
  const value = f(costOfEquityPct, growthPct);
  const grid = [];
  for (const r of sensitivity?.costOfEquityPct ?? [costOfEquityPct]) {
    for (const g of sensitivity?.growthPct ?? [growthPct]) {
      const pb = f(r, g);
      grid.push({costOfEquityPct: r, growthPct: g, pb: round(pb, 2), price: round(price(pb), 2)});
    }
  }
  const prices = grid.map((x) => x.price).filter(isNum);
  return {
    roePct, costOfEquityPct, growthPct,
    value: round(value, 2),
    price: round(price(value), 2),
    sensitivity: grid,
    priceRange: prices.length ? {min: Math.min(...prices), max: Math.max(...prices)} : null,
    impliedRoePct: isNum(currentPb) && costOfEquityPct > growthPct ? round(growthPct + currentPb * (costOfEquityPct - growthPct), 2) : null,
    applicable: isNum(value) && value > 0,
  };
};

/** Peer table and medians (the stock itself is listed, flagged `self`, and left out of the medians). */
export const peersOf = (members, self) => {
  const others = members.filter((m) => m.symbol !== self);
  const med = (k, kind) => median(others.map((m) => m[k]).filter((v) => (kind ? usable(v, kind) : isNum(v))));
  const out = {
    members: members.map((m) => ({...m, self: m.symbol === self || undefined})),
    median: {pe: round(med('pe', 'pe'), 2), pb: round(med('pb', 'pb'), 2), roePct: round(med('roePct'), 2)},
    count: others.length,
  };
  const me = members.find((m) => m.symbol === self);
  if (me) {
    const rank = (k, asc) => {
      const xs = members.filter((m) => isNum(m[k])).sort((a, b) => (asc ? a[k] - b[k] : b[k] - a[k]));
      const i = xs.findIndex((m) => m.symbol === self);
      return i >= 0 ? {rank: i + 1, of: xs.length} : null;
    };
    out.selfRank = {pbLowest: rank('pb', true), peLowest: rank('pe', true), roeHighest: rank('roePct', false)};
  }
  return out;
};

/**
 * One quarter that dominates the trailing-four-quarter window: net profit above `ratio` × the mean of the other three
 * (rules.valuation.ttmSkew). Returns {period, netProfitBn, othersMeanBn, ratio, ttmBn, normalizedTtmBn} or null — the
 * normalized TTM swaps that quarter for the mean of the other three.
 */
export const ttmSkewOf = (quarters, ratio = 1.5) => {
  const win = (quarters ?? []).slice(0, 4);
  if (win.length < 4 || win.some((q) => !isNum(q.netProfitBn))) return null;
  let best = null;
  for (const q of win) {
    const others = win.filter((x) => x !== q);
    const mean = others.reduce((a, b) => a + b.netProfitBn, 0) / others.length;
    if (!(mean > 0)) continue;
    const r = q.netProfitBn / mean;
    if (r > ratio && (!best || r > best.ratio)) best = {period: q.period, netProfitBn: q.netProfitBn, othersMeanBn: mean, ratio: r};
  }
  if (!best) return null;
  best.ttmBn = win.reduce((a, b) => a + b.netProfitBn, 0);
  best.normalizedTtmBn = best.othersMeanBn * win.length;
  return best;
};

/** Today's P/B against the P/B today's ROE justifies: thấp / gần hợp lý / cao (±nearPct %). */
export const vsRoeOf = (pbNow, jp, {nearPct = 10, words = {low: 'thấp', near: 'gần hợp lý', high: 'cao'}} = {}) => {
  if (!jp?.applicable || !isNum(pbNow) || !(jp.value > 0)) return null;
  const diffPct = (pbNow / jp.value - 1) * 100;
  const zone = Math.abs(diffPct) <= nearPct ? words.near : diffPct < 0 ? words.low : words.high;
  return {zone, diffPct, justifiedPb: jp.value, impliedRoePct: jp.impliedRoePct};
};

/**
 * The ROE of the trailing four quarters with the exceptional quarter swapped for the mean of the other three
 * (pe.ttmSkew): ROE × normalizedTtm / ttm — the same normalisation the P/E gets (director review 2026-12-01: the
 * justified P/B must not lean on the quarter the report itself strips out of the P/E).
 */
export const normalizedRoeOf = (roePct, skew) =>
  isNum(roePct) && skew && skew.ttmBn > 0 && isNum(skew.normalizedTtmBn) ? (roePct * skew.normalizedTtmBn) / skew.ttmBn : null;

/** "2026-Q2" → "quý 2/2026" (local copy: format.quarterVi lives in format.mjs, kept free of valuation imports). */
const qVi = (p) => String(p ?? '').replace(/^(\d{4})-Q([1-4])$/, 'quý $2/$1');

/**
 * Today's P/B and P/E against the peer medians (valuation.peers, VNDirect's multiples of one day for every member,
 * the stock's own row included so the comparison is same-day): premium of P/B over the median, zone by ±nearPct,
 * where its ROE sits against the median ROE (±roeNearPts) and the P/B rank counted from the most expensive.
 */
export const vsPeersOf = (peers, self, {nearPct = 15, roeNearPts = 2, words = {low: 'thấp hơn nhóm', near: 'ngang nhóm', high: 'cao hơn nhóm'}} = {}) => {
  const me = peers?.members?.find((m) => m.symbol === self);
  const med = peers?.median;
  if (!me || !isNum(me.pb) || !(med?.pb > 0)) return null;
  const premiumPct = (me.pb / med.pb - 1) * 100;
  const zone = Math.abs(premiumPct) <= nearPct ? words.near : premiumPct > 0 ? words.high : words.low;
  const roeDiff = isNum(me.roePct) && isNum(med.roePct) ? me.roePct - med.roePct : null;
  const roeZone = !isNum(roeDiff) ? null : Math.abs(roeDiff) <= roeNearPts ? 'near' : roeDiff > 0 ? 'above' : 'below';
  const low = peers.selfRank?.pbLowest;
  return {
    zone, pb: me.pb, peerMedianPb: med.pb, premiumPct,
    pe: me.pe ?? null, peerMedianPe: med.pe ?? null, pePremiumPct: isNum(me.pe) && med.pe > 0 ? (me.pe / med.pe - 1) * 100 : null,
    roePct: me.roePct ?? null, peerMedianRoePct: med.roePct ?? null, roeDiffPts: roeDiff, roeZone,
    pbRank: low ? {fromHighest: low.of - low.rank + 1, fromLowest: low.rank, of: low.of} : null,
    n: peers.count ?? null, date: peers.date ?? null, group: peers.group ?? null,
  };
};

const r2 = (x) => round(x, 2);
const statOut = (s) => (s ? {n: s.n, mean: r2(s.mean), sd: r2(s.sd), min: r2(s.min), max: r2(s.max), median: r2(s.median), p20: r2(s.p20), p80: r2(s.p80), percentile: round(s.percentile, 1), zScore: r2(s.zScore), skewed: skewed(s)} : null);

/**
 * The valuation block of fa.json.
 *   peSeries / pbSeries   VNDirect daily history [[date, value]]
 *   close                 the session close, thousand VND
 *   epsTtm / bvps         VND
 */
export const valuationOf = ({asOf, close, epsTtm, bvps, peSeries, pbSeries, template, roePct, peers = null, vndirect = {}, quarters = [], coc = null, R = rules()}) => {
  const V = R.valuation;
  const primary = R.templates.primaryMultiple[template] ?? 'pe';
  const peNow = isNum(close) && isNum(epsTtm) && epsTtm > 0 ? (close * 1000) / epsTtm : null;
  const pbNow = isNum(close) && isNum(bvps) && bvps > 0 ? (close * 1000) / bvps : null;
  const block = (kind, now, series, base) => {
    const stats = {};
    const bands = [];
    for (const y of V.windowsYears) {
      const s = statsOf(windowValues(series, asOf, y, kind), now);
      stats[`y${y}`] = statOut(s);
      const b = bandsOf(s, base, V.bandSd);
      if (b) bands.push({window: `y${y}`, years: y, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v]))});
    }
    const sorted = [...series].filter(([d]) => d <= asOf).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const last = sorted.at(-1);
    // Where the window's extremes sit, so a writer can say "lowest since …" only when it is true.
    for (const y of V.windowsYears) {
      const from = shiftYears(asOf, -y);
      const pts = sorted.filter(([d, v]) => d > from && usable(v, kind));
      if (!pts.length || !stats[`y${y}`]) continue;
      const lo = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
      const hi = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
      Object.assign(stats[`y${y}`], {minDate: lo[0], maxDate: hi[0], belowNow: isNum(now) ? pts.filter(([, v]) => v < now).length : null});
    }
    return {
      current: r2(now),
      vndirect: last ? {date: last[0], value: r2(last[1])} : null,
      stats,
      bands,
      series: weekly(series, shiftYears(asOf, -V.primaryWindowYears), asOf).map(([d, v]) => [d, r2(v)]),
    };
  };
  const pe = {...block('pe', peNow, peSeries, epsTtm), epsTtm: round(epsTtm, 0), asOf};
  // Earnings quality of the trailing P/E: one exceptional quarter in the TTM window (rules.valuation.ttmSkew).
  const skew = ttmSkewOf(quarters, V.ttmSkew?.ratio ?? 1.5);
  if (skew && isNum(epsTtm) && skew.ttmBn > 0) {
    const nEps = (epsTtm * skew.normalizedTtmBn) / skew.ttmBn;
    const nPe = isNum(close) && nEps > 0 ? (close * 1000) / nEps : null;
    const s5 = statsOf(windowValues(peSeries, asOf, V.primaryWindowYears, 'pe'), nPe);
    pe.ttmSkew = {
      period: skew.period, netProfitBn: r2(skew.netProfitBn), othersMeanBn: r2(skew.othersMeanBn), ratio: r2(skew.ratio),
      ttmBn: r2(skew.ttmBn), normalizedTtmBn: r2(skew.normalizedTtmBn), normalizedEpsTtm: round(nEps, 0), normalizedPe: r2(nPe),
      percentile5y: round(s5?.percentile, 1), zScore5y: r2(s5?.zScore), threshold: V.ttmSkew?.ratio ?? 1.5,
    };
  }
  const pb = {...block('pb', pbNow, pbSeries, bvps), bvps: round(bvps, 0), asOf};
  const prim = primary === 'pb' ? pb : pe;
  const band = prim.bands.find((b) => b.years === V.primaryWindowYears) ?? null;
  const zones = zonesOf(band, primary, prim.current).map((z) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])));
  const here = zones.find((z) => z.current) ?? null;
  const st = prim.stats[`y${V.primaryWindowYears}`];
  // fundamental-analysis/2: the stock's own cost of equity (CAPM, rules.costOfCapital) and the terminal growth of every
  // model, ±1 point around each; the fixed 13% / 6% of /1 stays only as the fallback when no `coc` is given.
  const JP = coc ? {
    costOfEquityPct: coc.costOfEquityPct, growthPct: coc.terminalGrowthPct,
    sensitivity: {costOfEquityPct: [-1, 0, 1].map((d) => round(coc.costOfEquityPct + d, 2)), growthPct: [-1, 0, 1].map((d) => coc.terminalGrowthPct + d)},
  } : V.justifiedPb;
  const jpAt = (roe, sensitivity = null) => justifiedPb({roePct: roe, bvps, currentPb: pbNow, costOfEquityPct: JP.costOfEquityPct, growthPct: JP.growthPct, sensitivity});
  const jp = jpAt(roePct, JP.sensitivity);
  // The same ROE without the exceptional quarter (pe.ttmSkew): justified P/B on it, and an ROE axis beside the r×g
  // grid — ROE is the shakiest input, so the PDF shows what the P/B is worth at each of the three ROE readings.
  const roeN = normalizedRoeOf(roePct, pe.ttmSkew);
  if (isNum(roeN)) {
    const n = jpAt(roeN);
    jp.normalized = {
      roePct: r2(roeN), pb: n.value, value: n.value, price: n.price, applicable: n.applicable,
      basis: `bỏ ${qVi(pe.ttmSkew.period)} đột biến (×${String(pe.ttmSkew.ratio).replace('.', ',')})`, period: pe.ttmSkew.period, ratio: pe.ttmSkew.ratio,
    };
  }
  const roeHist = (quarters ?? []).slice(0, 12).map((q) => q.roePct).filter(isNum);
  const roeAvg3y = roeHist.length >= 8 ? roeHist.reduce((a, b) => a + b, 0) / roeHist.length : null;
  // Priced on the unrounded ROE (as the point value and the normalised value are), printed rounded.
  jp.roeAxis = [
    ...(isNum(roeN) ? [{basis: 'normalized', label: `ROE bỏ ${qVi(pe.ttmSkew.period)} đột biến`, roe: roeN}] : []),
    ...(isNum(roeAvg3y) ? [{basis: 'avg3y', label: `ROE trung bình ${roeHist.length} quý`, roe: roeAvg3y}] : []),
    ...(isNum(roePct) ? [{basis: 'ttm', label: 'ROE 4 quý', roe: roePct}] : []),
  ].map(({roe, ...x}) => {
    const v = jpAt(roe);
    return {...x, roePct: r2(roe), pb: v.value, price: v.price, costOfEquityPct: JP.costOfEquityPct, growthPct: JP.growthPct};
  });
  // P/B against the justified P/B: when one quarter skews the TTM, the zone is read on the NORMALISED ROE (the
  // conservative reading); `diffPct` always goes with `zone`, both readings are kept.
  const vsTtm = vsRoeOf(pbNow, jp, V.vsRoe);
  const vsNorm = jp.normalized?.applicable ? vsRoeOf(pbNow, jp.normalized, V.vsRoe) : null;
  const used = vsNorm ?? vsTtm;
  const vsRoe = used ? {
    zone: used.zone, diffPct: r2(used.diffPct), currentPb: r2(pbNow), justifiedPb: r2(jp.value), impliedRoePct: jp.impliedRoePct,
    basis: vsNorm ? 'normalized' : 'ttm', pbJustifiedUsed: r2(vsNorm ? jp.normalized.value : jp.value),
    zoneTtm: vsTtm?.zone ?? null, diffPctTtm: r2(vsTtm?.diffPct),
    ...(vsNorm ? {zoneNormalized: vsNorm.zone, diffPctNormalized: r2(vsNorm.diffPct), justifiedPbNormalized: r2(jp.normalized.value), roeNormalizedPct: jp.normalized.roePct} : {}),
  } : null;
  const vsPeers = vsPeersOf(peers, peers?.members?.find((m) => m.self)?.symbol ?? null, V.vsPeers);
  return {
    primary,
    pe,
    pb,
    bands: {pe: pe.bands, pb: pb.bands},
    justifiedPb: jp,
    peers,
    zones,
    verdict: here ? {
      zone: here.zone,
      multiple: primary,
      current: prim.current,
      windowYears: V.primaryWindowYears,
      method: band?.method ?? null,
      mid: band?.mean ?? null,
      mean: st?.mean ?? null,
      median: st?.median ?? null,
      sd: st?.sd ?? null,
      percentile: st?.percentile ?? null,
      lo: band?.lo ?? null,
      hi: band?.hi ?? null,
      vsRoe,
      vsPeers: vsPeers ? Object.fromEntries(Object.entries(vsPeers).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) : null,
    } : null,
    vndirectAverages: vndirect,
    historyFrom: {
      pe: [...peSeries].map(([d]) => d).filter((d) => d <= asOf).sort()[0] ?? null,
      pb: [...pbSeries].map(([d]) => d).filter((d) => d <= asOf).sort()[0] ?? null,
    },
  };
};
