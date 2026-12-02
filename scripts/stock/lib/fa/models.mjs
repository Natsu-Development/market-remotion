/**
 * Intrinsic value by method — the analyst's toolkit of fundamental-analysis/2 (user 2026-12-01: "make it more detail as
 * the expert finance follow the eval the price: P/E, ROE, FCFE, P/B …"). Pure math on fa.json's own inputs; every
 * method returns a RANGE from its own sensitivity grid, a base value and the assumptions it used, in nghìn đồng/cp.
 * The words around these numbers are "giá trị nội tại theo mô hình", never a price call (format.lint).
 *
 *   costOfCapitalOf  CAPM per stock: r = rf + β_adj × ERP (β_adj = 0,67·β + 0,33, kept in [0,6; 1,6]); kd, WACC
 *   fcfeModel        two stages: normalised FCFE grows g1 for N years, then gT with reinvestment g/ROE_T (ROE_T = r + spread)
 *   fcffModel        same on core EBIT after tax at WACC; equity = EV − net debt − minority interest
 *   rimModel         residual income: book + PV((ROE − r) × book), ROE fading to r + spread over `fadeYears`, then flat
 *   gordonPbModel    P/B = (ROE − g)/(r − g)
 *   valueDriverPeModel  P/E = (1 − g/ROE)(1 + g)/(r − g) × EPS
 *   peersModel       peer median multiple (interquartile range) × the stock's own EPS or BVPS; P/B–ROE fit when R² ≥ min
 *   historyModel     the stock's own 5-year band (context, weight 0)
 *   reverseOf        what the price assumes: FCFE growth (company) or ROE (financials)
 *   blendOf          weighted mid/low/high of the applicable methods (weights renormalised), and where the price sits
 */
import {isNum, round} from './format.mjs';

const r2 = (x) => round(x, 2);
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
/** tỷ đồng of equity → nghìn đồng per share. */
const perShare = (equityBn, shares) => (isNum(equityBn) && shares > 0 ? (equityBn * 1e6) / shares : null);
const median = (xs) => {
  const s = xs.filter(isNum).sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (xs, q) => {
  const s = xs.filter(isNum).sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
const gridOf = (fn, rs, gs) => {
  const cells = [];
  for (const r of rs) for (const g of gs) cells.push({r: r2(r), g: r2(g), value: r2(fn(r, g))});
  const vals = cells.map((c) => c.value).filter((v) => isNum(v) && v > 0);
  return {cells, lo: vals.length ? Math.min(...vals) : null, hi: vals.length ? Math.max(...vals) : null};
};

export const costOfCapitalOf = ({betaRaw, ttm, q0, marketCapBn, template, C}) => {
  const B = C.beta;
  const raw = isNum(betaRaw) ? betaRaw : null;
  const beta = clamp(isNum(raw) ? B.weight * raw + (1 - B.weight) : B.fallback, B.floor, B.cap);
  const re = C.rfPct + beta * C.erpPct;
  const out = {rfPct: C.rfPct, rfAsOf: C.rfAsOf, rfSource: C.rfSource, erpPct: C.erpPct, erpAsOf: C.erpAsOf, erpSource: C.erpSource,
    betaRaw: raw, betaAdjusted: r2(beta), costOfEquityPct: r2(re), taxPct: C.taxPct, terminalGrowthPct: C.terminalGrowthPct,
    terminalRoeSpreadPts: C.terminalRoeSpreadPts, stage1Years: C.stage1Years, fadeYears: C.fadeYears};
  if (template === 'corporate' && ttm && q0) {
    const debt = q0.debt ?? 0;
    const t = isNum(ttm.taxRate) ? ttm.taxRate : C.taxPct / 100;
    const kd = debt > 0 && ttm.interestExpense > 0 ? clamp((ttm.interestExpense / debt) * 100, C.rfPct, C.rfPct + 10) : null;
    const wE = marketCapBn > 0 ? marketCapBn / (marketCapBn + debt) : 1;
    out.costOfDebtPct = r2(kd);
    out.costOfDebtAfterTaxPct = r2(isNum(kd) ? kd * (1 - t) : null);
    out.debtWeightPct = r2((1 - wE) * 100);
    out.waccPct = r2(isNum(kd) ? wE * re + (1 - wE) * kd * (1 - t) : re);
    out.taxRatePct = r2(t * 100);
  }
  return out;
};

/** Stage-1 growth: the lowest of ROE × reinvestment rate, the 3-year profit CAGR and the cap (never below 0). */
export const stage1GrowthOf = ({roePct, reinvestRatePct, cagr3yPct, capPct}) => {
  const sust = isNum(roePct) && isNum(reinvestRatePct) ? (roePct * clamp(reinvestRatePct, 0, 100)) / 100 : null;
  const cands = [sust, cagr3yPct, capPct].filter(isNum);
  return {sustainablePct: r2(sust), cagr3yPct: r2(cagr3yPct), capPct, g1Pct: r2(cands.length ? clamp(Math.min(...cands), 0, capPct) : 0)};
};

/** Two-stage value of a flow that is `payout` of earnings `e0`, growing g1 for n years, then gT with payout 1 − gT/roeT. */
export const twoStage = ({e0, payout, g1, n, r, gT, roeT}) => {
  if (!(r > gT) || !(e0 > 0)) return null;
  let pv = 0, e = e0;
  for (let t = 1; t <= n; t++) {
    e *= 1 + g1 / 100;
    pv += (e * payout) / (1 + r / 100) ** t;
  }
  const termPayout = roeT > gT ? 1 - gT / roeT : 0;
  const tv = (e * (1 + gT / 100) * termPayout) / ((r - gT) / 100);
  return pv + tv / (1 + r / 100) ** n;
};

export const fcfeModel = ({npNormBn, reinvestRatePct, g1Pct, coc, shares}) => {
  const base = {key: 'fcfe', label: 'FCFE hai giai đoạn', kind: 'model'};
  if (!(npNormBn > 0)) return {...base, applicable: false, why: 'lợi nhuận 4 quý không dương'};
  if (!isNum(reinvestRatePct) || reinvestRatePct >= 100) return {...base, applicable: false, why: 'dòng tiền tự do cho cổ đông 3 năm không dương'};
  const payout = 1 - clamp(reinvestRatePct, 0, 100) / 100;
  const r0 = coc.costOfEquityPct, gT = coc.terminalGrowthPct, n = coc.stage1Years, sp = coc.terminalRoeSpreadPts;
  const value = (r, g) => perShare(twoStage({e0: npNormBn, payout, g1: g1Pct, n, r, gT: g, roeT: r + sp}), shares);
  const grid = gridOf(value, [r0 - 1, r0, r0 + 1], [gT - 1, gT, gT + 1]);
  return {...base, applicable: true, base: r2(value(r0, gT)), lo: grid.lo, hi: grid.hi, grid: grid.cells,
    assumptions: {baseFcfeBn: r2(npNormBn * payout), npBaseBn: r2(npNormBn), reinvestRatePct: r2(reinvestRatePct), g1Pct, years: n,
      costOfEquityPct: r0, terminalGrowthPct: gT, terminalRoePct: r2(r0 + sp)}};
};

export const fcffModel = ({nopatBn, reinvestRatePct, g1Pct, coc, netDebtBn, nciBn, shares}) => {
  const base = {key: 'fcff', label: 'FCFF theo WACC', kind: 'model'};
  if (!(nopatBn > 0)) return {...base, applicable: false, why: 'lợi nhuận hoạt động lõi sau thuế không dương'};
  if (!isNum(coc.waccPct)) return {...base, applicable: false, why: 'không tính được WACC'};
  if (!isNum(reinvestRatePct) || reinvestRatePct >= 100) return {...base, applicable: false, why: 'đang trong chu kỳ đầu tư lớn: tái đầu tư 3 năm vượt lợi nhuận hoạt động, dòng tiền tự do âm'};
  const payout = 1 - clamp(reinvestRatePct ?? 0, 0, 100) / 100;
  const w0 = coc.waccPct, gT = coc.terminalGrowthPct, n = coc.stage1Years, sp = coc.terminalRoeSpreadPts;
  const value = (w, g) => {
    const ev = twoStage({e0: nopatBn, payout, g1: g1Pct, n, r: w, gT: g, roeT: w + sp});
    return isNum(ev) ? perShare(ev - (netDebtBn ?? 0) - (nciBn ?? 0), shares) : null;
  };
  const grid = gridOf(value, [w0 - 1, w0, w0 + 1], [gT - 1, gT, gT + 1]);
  return {...base, applicable: true, base: r2(value(w0, gT)), lo: grid.lo, hi: grid.hi, grid: grid.cells,
    assumptions: {nopatBn: r2(nopatBn), reinvestRatePct: r2(reinvestRatePct), g1Pct, years: n, waccPct: w0, terminalGrowthPct: gT,
      netDebtBn: r2(netDebtBn), minorityBn: r2(nciBn)}};
};

/** Residual income: book B0 (nghìn đồng/cp) + PV of (ROE − r) × book, ROE fading linearly to r + spread, then flat. */
export const rimValue = ({b0, roe0, r, retention, fadeYears, spread, gT}) => {
  if (!(r > gT) || !(b0 > 0) || !isNum(roe0)) return null;
  const roeT = r + spread;
  let b = b0, pv = 0;
  for (let t = 1; t <= fadeYears; t++) {
    const roe = roe0 + ((roeT - roe0) * t) / fadeYears;
    pv += (((roe - r) / 100) * b) / (1 + r / 100) ** t;
    b *= 1 + (roe / 100) * retention;
  }
  const tv = (((roeT - r) / 100) * b) / ((r - gT) / 100);
  return b0 + pv + tv / (1 + r / 100) ** fadeYears;
};

export const rimModel = ({bvps, roePct, payoutPct, coc}) => {
  const base = {key: 'rim', label: 'Thu nhập thặng dư (RIM)', kind: 'model'};
  if (!(bvps > 0) || !isNum(roePct)) return {...base, applicable: false, why: 'thiếu giá trị sổ sách hoặc ROE'};
  const b0 = bvps / 1000, retention = clamp(1 - (isNum(payoutPct) ? payoutPct : 30) / 100, 0, 1);
  const r0 = coc.costOfEquityPct, gT = coc.terminalGrowthPct, sp = coc.terminalRoeSpreadPts, N = coc.fadeYears;
  const value = (r, s) => rimValue({b0, roe0: roePct, r, retention, fadeYears: N, spread: s, gT});
  const grid = gridOf(value, [r0 - 1, r0, r0 + 1], [0, sp]);
  return {...base, applicable: true, base: r2(value(r0, sp)), lo: grid.lo, hi: grid.hi, grid: grid.cells.map((c) => ({r: c.r, spreadPts: c.g, value: c.value})),
    assumptions: {bvps: r2(b0), roeStartPct: r2(roePct), roeEndPct: r2(r0 + sp), fadeYears: N, retentionPct: r2(retention * 100), costOfEquityPct: r0, terminalGrowthPct: gT}};
};

export const gordonPbModel = ({bvps, roePct, coc}) => {
  const base = {key: 'gordonPb', label: 'P/B hợp lý theo ROE', kind: 'model'};
  const r0 = coc.costOfEquityPct, gT = coc.terminalGrowthPct;
  if (!(bvps > 0) || !isNum(roePct) || !(roePct > gT)) return {...base, applicable: false, why: 'ROE không vượt tăng trưởng dài hạn'};
  const pb = (r, g) => (r > g ? (roePct - g) / (r - g) : null);
  const value = (r, g) => (isNum(pb(r, g)) ? (pb(r, g) * bvps) / 1000 : null);
  const grid = gridOf(value, [r0 - 1, r0, r0 + 1], [gT - 1, gT, gT + 1]);
  return {...base, applicable: true, base: r2(value(r0, gT)), lo: grid.lo, hi: grid.hi, grid: grid.cells,
    multiple: r2(pb(r0, gT)), assumptions: {roePct: r2(roePct), costOfEquityPct: r0, terminalGrowthPct: gT, bvps: r2(bvps / 1000)}};
};

export const valueDriverPeModel = ({eps, roePct, coc}) => {
  const base = {key: 'valueDriverPe', label: 'P/E hợp lý theo ROE và tăng trưởng', kind: 'model'};
  const r0 = coc.costOfEquityPct, gT = coc.terminalGrowthPct;
  if (!(eps > 0) || !isNum(roePct) || !(roePct > gT)) return {...base, applicable: false, why: 'EPS không dương hoặc ROE không vượt tăng trưởng dài hạn'};
  const pe = (r, g) => (r > g ? ((1 - g / roePct) * (1 + g / 100)) / ((r - g) / 100) : null);
  const value = (r, g) => (isNum(pe(r, g)) ? (pe(r, g) * eps) / 1000 : null);
  const grid = gridOf(value, [r0 - 1, r0, r0 + 1], [gT - 1, gT, gT + 1]);
  return {...base, applicable: true, base: r2(value(r0, gT)), lo: grid.lo, hi: grid.hi, grid: grid.cells,
    multiple: r2(pe(r0, gT)), assumptions: {roePct: r2(roePct), eps: r2(eps), costOfEquityPct: r0, terminalGrowthPct: gT, payoutPct: r2((1 - gT / roePct) * 100)}};
};

/** Least-squares P/B = a + b·ROE over the peers (the stock left out); null under 8 points. */
export const pbRoeFitOf = (members, self) => {
  const pts = (members ?? []).filter((m) => m.symbol !== self && isNum(m.pb) && m.pb > 0 && isNum(m.roePct));
  if (pts.length < 8) return null;
  const n = pts.length, mx = pts.reduce((s, m) => s + m.roePct, 0) / n, my = pts.reduce((s, m) => s + m.pb, 0) / n;
  const sxx = pts.reduce((s, m) => s + (m.roePct - mx) ** 2, 0);
  if (!(sxx > 0)) return null;
  const b = pts.reduce((s, m) => s + (m.roePct - mx) * (m.pb - my), 0) / sxx, a = my - b * mx;
  const sst = pts.reduce((s, m) => s + (m.pb - my) ** 2, 0);
  const r2v = sst > 0 ? 1 - pts.reduce((s, m) => s + (m.pb - (a + b * m.roePct)) ** 2, 0) / sst : 0;
  return {a: round(a, 4), b: round(b, 4), r2: round(r2v, 3), n};
};

export const peersModel = ({peers, self, primary, eps, bvps, roePct, minR2}) => {
  const others = (peers?.members ?? []).filter((m) => m.symbol !== self);
  const key = primary === 'pb' ? 'pb' : 'pe';
  const baseMetric = key === 'pb' ? bvps : eps;
  const base = {key: 'peers', label: `Trung vị ${key === 'pb' ? 'P/B' : 'P/E'} nhóm ${peers?.group ?? ''}`.trim(), kind: 'peer'};
  const xs = others.map((m) => m[key]).filter((v) => isNum(v) && v > 0 && v < (key === 'pe' ? 300 : 50));
  if (xs.length < 4 || !(baseMetric > 0)) return {...base, applicable: false, why: 'nhóm so sánh quá ít mã hoặc chỉ số gốc không dương'};
  const toPrice = (m) => (m * baseMetric) / 1000;
  const med = median(xs), q1 = quantile(xs, 0.25), q3 = quantile(xs, 0.75);
  const fit = key === 'pb' ? pbRoeFitOf(peers.members, self) : null;
  const fitUsable = fit && fit.r2 >= minR2 && isNum(roePct);
  const fitPb = fitUsable ? fit.a + fit.b * roePct : null;
  return {...base, applicable: true, base: r2(toPrice(med)), lo: r2(toPrice(q1)), hi: r2(toPrice(q3)),
    multiple: r2(med), iqr: [r2(q1), r2(q3)], n: xs.length, date: peers.date ?? null,
    fit: fit ? {...fit, usable: !!fitUsable, pbAtRoe: r2(fitPb), price: r2(isNum(fitPb) && fitPb > 0 ? toPrice(fitPb) : null)} : null};
};

export const historyModel = ({valuation, primary}) => {
  const b = (valuation?.bands?.[primary] ?? []).find((x) => x.years === 5);
  const base = {key: 'history', label: `Dải ${primary === 'pb' ? 'P/B' : 'P/E'} 5 năm của chính mã`, kind: 'history'};
  if (!b) return {...base, applicable: false, why: 'chưa đủ 5 năm lịch sử bội số'};
  return {...base, applicable: true, base: r2(b.priceMean), lo: r2(b.priceLo), hi: r2(b.priceHi), multiple: b.mean, band: [b.lo, b.hi], method: b.method};
};

/** What the price assumes: the stage-1 FCFE growth that sets the model equal to the price, or the ROE (Gordon on P/B). */
export const reverseOf = ({template, price, fcfeArgs, bvps, coc}) => {
  if (template === 'corporate' && fcfeArgs) {
    const at = (g) => perShare(twoStage({...fcfeArgs, g1: g}), fcfeArgs.shares);
    let lo = -30, hi = 60;
    const vLo = at(lo), vHi = at(hi);
    if (!isNum(vLo) || !isNum(vHi) || price < vLo || price > vHi) return {kind: 'fcfe-growth', impliedGrowthPct: null, why: 'giá nằm ngoài khoảng mô hình giải được'};
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid) > price) hi = mid; else lo = mid;
    }
    return {kind: 'fcfe-growth', impliedGrowthPct: r2((lo + hi) / 2), years: fcfeArgs.n, terminalGrowthPct: fcfeArgs.gT, costOfEquityPct: fcfeArgs.r};
  }
  if (bvps > 0) {
    const pb = (price * 1000) / bvps, r = coc.costOfEquityPct, g = coc.terminalGrowthPct;
    return {kind: 'roe', impliedRoePct: r2(g + pb * (r - g)), pb: r2(pb), costOfEquityPct: r, terminalGrowthPct: g};
  }
  return null;
};

/** Weighted blend of the applicable methods (weights in %, renormalised to 100 over what applies). */
export const blendOf = (models, weights, price) => {
  const used = models.filter((m) => m.applicable && (weights[m.key] ?? 0) > 0 && [m.base, m.lo, m.hi].every(isNum));
  const total = used.reduce((s, m) => s + weights[m.key], 0);
  if (!used.length || !(total > 0)) return null;
  const w = (m) => weights[m.key] / total;
  const base = used.reduce((s, m) => s + w(m) * m.base, 0);
  const lo = used.reduce((s, m) => s + w(m) * m.lo, 0);
  const hi = used.reduce((s, m) => s + w(m) * m.hi, 0);
  const zone = !isNum(price) ? null : price < lo ? 'below' : price > hi ? 'above' : 'inside';
  return {base: r2(base), lo: r2(lo), hi: r2(hi), weights: Object.fromEntries(used.map((m) => [m.key, r2(w(m) * 100)])),
    price: r2(price), gapPct: r2(isNum(price) && price > 0 ? (base / price - 1) * 100 : null), zone};
};
