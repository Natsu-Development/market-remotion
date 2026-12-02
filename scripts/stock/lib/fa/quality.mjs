/**
 * Earnings and balance-sheet quality of a non-financial company, from the full statements (lib/fa/statements.mjs).
 * Pure functions; every ratio says which periods it used.
 *
 *   dupontOf      ROE = tax burden × interest burden × EBIT margin × asset turnover × leverage (5 steps, TTM)
 *   piotroskiOf   Piotroski F-score, nine yes/no tests on the last two fiscal years
 *   altmanOf      Altman Z'' for emerging markets: 3,25 + 6,56·X1 + 3,26·X2 + 6,72·X3 + 1,05·X4 (zones 4,35 / 5,85)
 *   beneishOf     Beneish M-score, eight variables (screen > −1,78 = the profile of firms that overstated earnings)
 *   cashOf        CFO / profit over 3 years, accruals, FCFE / profit, capex / D&A
 *   wcDaysOf      days of receivables, inventory, payables and the cash conversion cycle (TTM)
 *   leverageOf    net debt / EBITDA, interest cover, debt / equity
 *   growthCheckOf revenue against profit, four quarters and the last quarter (flags a divergence to read the notes for)
 *   planOf        progress on the company's own plan for the year (AGM), year to date
 */
import {isNum, round} from './format.mjs';
import {avgBalance} from './statements.mjs';

const r2 = (x) => round(x, 2);
const pctOf = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? (a / b) * 100 : null);
const ratio = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? a / b : null);
const yoy = (a, b) => (isNum(a) && isNum(b) && b > 0 ? (a / b - 1) * 100 : null);

export const dupontOf = (ttm, quarters) => {
  if (!ttm) return null;
  const ta = avgBalance(quarters, 'totalAssets'), eq = avgBalance(quarters, 'equityParent');
  const tax = ratio(ttm.np, ttm.pbt), interest = ratio(ttm.pbt, ttm.ebit), margin = ratio(ttm.ebit, ttm.revenue);
  const turnover = ratio(ttm.revenue, ta), lev = ratio(ta, eq);
  const roe = [tax, interest, margin, turnover, lev].every(isNum) ? tax * interest * margin * turnover * lev * 100 : null;
  return {basis: ttm.period, taxBurden: r2(tax), interestBurden: r2(interest), ebitMarginPct: r2(margin * 100), assetTurnover: r2(turnover),
    leverage: r2(lev), roePct: r2(roe), _note: 'ROE = (LN ròng/LNTT) × (LNTT/EBIT) × (EBIT/doanh thu) × (doanh thu/tài sản bình quân) × (tài sản/vốn chủ bình quân); EBIT gồm thu nhập tài chính.'};
};

/** Piotroski F-score on the last two fiscal years `y0` (latest) and `y1`, with `y2` for the averages of y1. */
export const piotroskiOf = (years) => {
  const [y0, y1, y2] = years ?? [];
  if (!y0 || !y1) return null;
  const roa = (y, p) => ratio(y.np, isNum(p?.totalAssets) ? (y.totalAssets + p.totalAssets) / 2 : y.totalAssets);
  const roa0 = roa(y0, y1), roa1 = roa(y1, y2);
  const ltLev = (y) => ratio(y.ltDebt ?? 0, y.totalAssets);
  const cur = (y) => ratio(y.currentAssets, y.currentLiabilities);
  const gm = (y) => ratio(y.grossProfit, y.revenue);
  const at = (y, p) => ratio(y.revenue, isNum(p?.totalAssets) ? (y.totalAssets + p.totalAssets) / 2 : y.totalAssets);
  const tests = [
    ['roa', 'ROA dương', isNum(roa0) ? roa0 > 0 : null],
    ['cfo', 'Dòng tiền kinh doanh dương', isNum(y0.cfo) ? y0.cfo > 0 : null],
    ['roa-up', 'ROA tăng so với năm trước', isNum(roa0) && isNum(roa1) ? roa0 > roa1 : null],
    ['accruals', 'Dòng tiền kinh doanh lớn hơn lợi nhuận', isNum(y0.cfo) && isNum(y0.np) ? y0.cfo > y0.np : null],
    ['leverage-down', 'Nợ dài hạn / tài sản không tăng', isNum(ltLev(y0)) && isNum(ltLev(y1)) ? ltLev(y0) <= ltLev(y1) : null],
    ['liquidity-up', 'Thanh toán hiện hành tăng', isNum(cur(y0)) && isNum(cur(y1)) ? cur(y0) > cur(y1) : null],
    ['no-issue', 'Không phát hành cổ phiếu thu tiền', isNum(y0.shareIssue) ? y0.shareIssue <= 0 : null],
    ['margin-up', 'Biên gộp tăng', isNum(gm(y0)) && isNum(gm(y1)) ? gm(y0) > gm(y1) : null],
    ['turnover-up', 'Vòng quay tài sản tăng', isNum(at(y0, y1)) && isNum(at(y1, y2)) ? at(y0, y1) > at(y1, y2) : null],
  ].map(([key, label, pass]) => ({key, label, pass}));
  const scored = tests.filter((t) => t.pass !== null);
  const score = tests.filter((t) => t.pass === true).length;
  return {year: y0.year, vsYear: y1.year, score, of: scored.length, tests,
    zone: scored.length < 7 ? 'na' : score >= 7 ? 'strong' : score >= 4 ? 'mid' : 'weak',
    _note: 'Piotroski (2000): 8–9 mạnh, 0–2 yếu; ở đây ≥ 7 mạnh, 4–6 trung bình, ≤ 3 yếu.'};
};

/** Altman Z'' (emerging-market version, with the 3,25 constant): latest quarter's balance sheet, TTM EBIT. */
export const altmanOf = (q0, ttm) => {
  if (!q0 || !ttm || !isNum(q0.totalAssets) || q0.totalAssets <= 0) return null;
  const TA = q0.totalAssets;
  const x1 = (q0.currentAssets - q0.currentLiabilities) / TA;
  const x2 = isNum(q0.retained) ? q0.retained / TA : null;
  const x3 = isNum(ttm.ebit) ? ttm.ebit / TA : null;
  const x4 = isNum(q0.equity) && q0.liabilities > 0 ? q0.equity / q0.liabilities : null;
  if (![x1, x2, x3, x4].every(isNum)) return null;
  const z = 3.25 + 6.56 * x1 + 3.26 * x2 + 6.72 * x3 + 1.05 * x4;
  return {z: r2(z), x1: r2(x1), x2: r2(x2), x3: r2(x3), x4: r2(x4), zone: z > 5.85 ? 'safe' : z >= 4.35 ? 'grey' : 'distress',
    basis: `${q0.period} · EBIT ${ttm.period}`, _note: "Altman Z'' (EM score): > 5,85 an toàn, 4,35–5,85 vùng xám, < 4,35 rủi ro."};
};

/** Beneish M-score (8 variables) on fiscal years y0 vs y1. */
export const beneishOf = (years) => {
  const [y0, y1] = years ?? [];
  if (!y0 || !y1) return null;
  const v = (k, y) => (isNum(y[k]) ? y[k] : null);
  const need = ['revenue', 'receivables', 'grossProfit', 'currentAssets', 'fixedAssets', 'totalAssets', 'da', 'selling', 'admin', 'currentLiabilities', 'np', 'cfo'];
  if (need.some((k) => v(k, y0) === null || v(k, y1) === null) || y0.revenue <= 0 || y1.revenue <= 0) return null;
  const dsri = (y0.receivables / y0.revenue) / (y1.receivables / y1.revenue);
  const gmi = (y1.grossProfit / y1.revenue) / (y0.grossProfit / y0.revenue);
  const aqi = (1 - (y0.currentAssets + y0.fixedAssets) / y0.totalAssets) / (1 - (y1.currentAssets + y1.fixedAssets) / y1.totalAssets);
  const sgi = y0.revenue / y1.revenue;
  const depi = (y1.da / (y1.da + y1.fixedAssets)) / (y0.da / (y0.da + y0.fixedAssets));
  const sgai = ((y0.selling + y0.admin) / y0.revenue) / ((y1.selling + y1.admin) / y1.revenue);
  const lvgi = ((y0.currentLiabilities + (y0.ltDebt ?? 0)) / y0.totalAssets) / ((y1.currentLiabilities + (y1.ltDebt ?? 0)) / y1.totalAssets);
  const tata = (y0.np - y0.cfo) / y0.totalAssets;
  const m = -4.84 + 0.92 * dsri + 0.528 * gmi + 0.404 * aqi + 0.892 * sgi + 0.115 * depi - 0.172 * sgai + 4.679 * tata - 0.327 * lvgi;
  if (!isNum(m)) return null;
  return {m: r2(m), flag: m > -1.78, year: y0.year, vsYear: y1.year,
    parts: {dsri: r2(dsri), gmi: r2(gmi), aqi: r2(aqi), sgi: r2(sgi), depi: r2(depi), sgai: r2(sgai), lvgi: r2(lvgi), tata: r2(tata)},
    _note: 'Beneish (1999): M > −1,78 giống hồ sơ các doanh nghiệp từng thổi phồng lợi nhuận — là phép sàng thống kê, cần đọc thuyết minh, không phải kết luận.'};
};

export const cashOf = (years, ttm, quarters) => {
  const y3 = (years ?? []).slice(0, 3).filter((y) => isNum(y.cfo) && isNum(y.np));
  const sum = (k, xs) => xs.reduce((s, y) => s + (isNum(y[k]) ? y[k] : 0), 0);
  const ta = avgBalance(quarters, 'totalAssets');
  return {
    cfoToNp3y: y3.length === 3 && sum('np', y3) > 0 ? r2(sum('cfo', y3) / sum('np', y3)) : null,
    fcfeNormalizedToNp3y: y3.length === 3 && sum('np', y3) > 0 ? r2(sum('fcfeNormalized', y3) / sum('np', y3)) : null,
    reinvestmentRate3yPct: y3.length === 3 && sum('np', y3) > 0 ? r2((sum('reinvestment', y3) / sum('np', y3)) * 100) : null,
    accrualsTtmPct: ttm && isNum(ta) && ta > 0 && isNum(ttm.np) && isNum(ttm.cfo) ? r2(((ttm.np - ttm.cfo) / ta) * 100) : null,
    capexToDa: y3[0] && isNum(y3[0].capex) && y3[0].da > 0 ? r2(-y3[0].capex / y3[0].da) : null,
    years: y3.map((y) => y.year),
    _note: 'CFO/LN ròng 3 năm > 1: lợi nhuận đi kèm tiền. Accruals = (LN ròng − CFO) / tài sản bình quân. Tỷ lệ tái đầu tư = (capex ròng − khấu hao + vốn lưu động tăng) / LN ròng.',
  };
};

export const wcDaysOf = (ttm, quarters) => {
  if (!ttm || !isNum(ttm.revenue) || ttm.revenue <= 0) return null;
  const rec = avgBalance(quarters, 'receivables'), inv = avgBalance(quarters, 'inventory'), pay = avgBalance(quarters, 'payables');
  const cogs = isNum(ttm.cogs) ? Math.abs(ttm.cogs) : null;
  const dso = isNum(rec) ? (rec / ttm.revenue) * 365 : null;
  const dio = isNum(inv) && cogs > 0 ? (inv / cogs) * 365 : null;
  const dpo = isNum(pay) && cogs > 0 ? (pay / cogs) * 365 : null;
  return {dso: round(dso, 0), dio: round(dio, 0), dpo: round(dpo, 0), ccc: [dso, dio, dpo].every(isNum) ? round(dso + dio - dpo, 0) : null, basis: ttm.period};
};

export const leverageOf = (ttm, q0) => {
  if (!ttm || !q0) return null;
  return {
    netDebtBn: r2(q0.netDebt), netCash: isNum(q0.netDebt) ? q0.netDebt < 0 : null,
    netDebtToEbitda: isNum(q0.netDebt) && ttm.ebitda > 0 ? r2(q0.netDebt / ttm.ebitda) : null,
    interestCover: isNum(ttm.ebit) && ttm.interestExpense > 0 ? r2(ttm.ebit / ttm.interestExpense) : null,
    debtToEquity: isNum(q0.debt) && q0.equity > 0 ? r2(q0.debt / q0.equity) : null,
    cashAndStInvestBn: r2((q0.cash ?? 0) + (q0.stInvest ?? 0)), debtBn: r2(q0.debt),
  };
};

/** Revenue against profit: TTM and the latest quarter vs the same quarter a year earlier; flags a divergence. */
export const growthCheckOf = (quarters, ttm, ttmPrev) => {
  const q0 = quarters?.[0], q4 = quarters?.[4];
  const out = {
    revenueTtmYoYPct: r2(yoy(ttm?.revenue, ttmPrev?.revenue)), npTtmYoYPct: r2(yoy(ttm?.np, ttmPrev?.np)),
    revenueQYoYPct: r2(yoy(q0?.revenue, q4?.revenue)), npQYoYPct: r2(yoy(q0?.np, q4?.np)), period: q0?.period ?? null,
  };
  // Revenue falling hard while profit rises: not wrong in itself (a deconsolidation, a change of business mix), but the
  // number to read the notes for before trusting the growth.
  out.divergence = isNum(out.revenueTtmYoYPct) && isNum(out.npTtmYoYPct) && out.revenueTtmYoYPct <= -10 && out.npTtmYoYPct > 0;
  out.divergenceQ = isNum(out.revenueQYoYPct) && isNum(out.npQYoYPct) && out.revenueQYoYPct <= -10 && out.npQYoYPct > 0;
  return out;
};

/** Progress on the AGM plan: year-to-date actuals (the quarters of the plan's year) against the plan. */
export const planProgressOf = (plan, quarters) => {
  if (!plan) return null;
  const ytd = (quarters ?? []).filter((q) => q.year === plan.year);
  if (!ytd.length) return {...plan, quarters: 0};
  const sum = (k) => (ytd.some((q) => isNum(q[k])) ? ytd.reduce((s, q) => s + (isNum(q[k]) ? q[k] : 0), 0) : null);
  const rev = sum('revenue') ?? sum('toi'), np = sum('np'), pbt = sum('pbt');
  // A plan the filings cannot be held to: the AGM plan of the parent company against consolidated results (BVH 2026: 201% of
  // the profit plan after three quarters). Above `maxPct` the progress is kept but flagged and never said.
  const npPctRaw = pctOf(np, plan.np);
  const comparable = !(isNum(npPctRaw) && npPctRaw > 150 * (ytd.length / 4 + 0.25));
  return {
    year: plan.year, quarters: ytd.length, through: ytd[0].period, comparable,
    ...(comparable ? {} : {_comparable: 'Kế hoạch có vẻ của công ty mẹ trong khi số thực hiện là hợp nhất (vượt quá xa kế hoạch sau số quý đã qua): không dùng để kết luận.'}),
    revenuePlanBn: r2(plan.revenue), revenueYtdBn: r2(rev), revenuePct: r2(pctOf(rev, plan.revenue)),
    pbtPlanBn: r2(plan.pbt), pbtYtdBn: r2(pbt), pbtPct: r2(pctOf(pbt, plan.pbt)),
    npPlanBn: r2(plan.np), npYtdBn: r2(np), npPct: r2(pctOf(np, plan.np)),
    _note: 'Kế hoạch năm do đại hội cổ đông thông qua (nguồn VNDirect, mô hình 33).',
  };
};
