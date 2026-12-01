/**
 * VNDirect ratio rows → the skill's quarterly and annual tables, and the statement template.
 *
 * Pure functions (no network): fa.mjs fetches, these shape. Units out: money in billion VND (…Bn), per-share values
 * in VND, ratios as percent numbers (17.61 = 17,61 %), periods "2026-Q3".
 */
import {byDate, isQuarterEnd} from '../vndirect.mjs';
import {isNum, rules} from './format.mjs';

const BN = 1e9;
const p100 = (x) => (isNum(x) ? x * 100 : null);
const bnOf = (x) => (isNum(x) ? x / BN : null);
const num = (x) => (isNum(x) ? x : null);

/** "2026-09-30" -> "2026-Q3". */
export const periodOf = (date) => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(date ?? ''));
  return m ? `${m[1]}-Q${Math.ceil(Number(m[2]) / 3)}` : null;
};

/** The statement template from the ratio codes of one date: bank / insurance / securities / corporate. */
export const detectTemplate = (codes, R = rules()) => {
  const set = new Set(codes);
  for (const d of R.templates.detect) if (d.anyOf.some((c) => set.has(c))) return d.template;
  return R.templates.fallback;
};

/** The ratio codes to fetch for a template. */
export const codesFor = (template, R = rules()) => [...new Set([...(R.ratioCodes.common ?? []), ...(R.ratioCodes[template] ?? [])])];

/** Per-template KPIs of one quarter-end row set `v` (ratioCode → value). */
const templateKpis = (template, v) => {
  if (template === 'bank') {
    return {
      nimPct: p100(v.NET_INTEREST_MARGIN_TR_AVG5Q),
      nplPct: p100(v.BAD_LOANS_RATIO_AQ),
      coveragePct: p100(v.PROVISION_BAD_LOANS_AQ),
      creditCostPct: p100(v.DOUBTFUL_EXPENSES_TO_LOANS_TR_AVG5Q),
      overduePct: p100(v.OVERDUE_LOANS_RATIO_AQ),
      ldrPct: p100(v.LOANS_TO_DEPOSIT_AQ),
      loanGrowthYoYPct: p100(v.CUSTOMER_LOANS_AQ_GRYOY),
      nonInterestIncomePct: p100(v.NON_INTEREST_INCOME_RATIO_TR),
      feeIncomePct: p100(v.NET_SERVICE_INCOME_RATIO_TR),
      depositToAssetPct: p100(v.DEPOSIT_TO_ASSET_AQ),
      operatingIncomeTtmYoYPct: p100(v.OPERATING_INCOME_TR_GRYOY),
      operatingIncomeYoYPct: p100(v.OPERATING_INCOME_QR_GRYOY),
    };
  }
  if (template === 'securities') {
    return {
      marginLoansToEquityPct: p100(v.LOANS_TO_EQUITY_AQ),
      fvtplAfsToEquityPct: p100(v.FVTPL_AFS_TO_EQUITY_AQ),
      htmToEquityPct: p100(v.HTM_TO_EQUITY_AQ),
      grossMarginPct: p100(v.GROSS_MARGIN_TR),
      debtToEquity: num(v.DEBT_TO_EQUITY_AQ),
      currentRatio: num(v.CURRENT_RATIO_AQ),
      operatingProfitTtmYoYPct: p100(v.OPERATING_PROFIT_TR_GRYOY),
    };
  }
  if (template === 'insurance') {
    return {
      combinedRatioPct: p100(v.COMBINED_RATIO_TR),
      grossMarginPct: p100(v.GROSS_MARGIN_TR),
      debtToEquity: num(v.DEBT_TO_EQUITY_AQ),
      financialIncomeTtmYoYPct: p100(v.FINANCIAL_INCOME_TR_GRYOY),
    };
  }
  return {
    grossMarginPct: p100(v.GROSS_MARGIN_QR),
    grossMarginTtmPct: p100(v.GROSS_MARGIN_TR),
    ebitMarginTtmPct: p100(v.OPERATING_EBIT_MARGIN_TR),
    ebitdaMarginTtmPct: p100(v.OPERATING_EBITDA_MARGIN_TR),
    debtToEquity: num(v.DEBT_TO_EQUITY_AQ),
    netCashToEquityPct: p100(v.NET_CASH_TO_EQUITY_AQ),
    currentRatio: num(v.CURRENT_RATIO_AQ),
    quickRatio: num(v.QUICK_RATIO_AQ),
    interestCoverage: num(v.INTEREST_COVERAGE_TR),
    roicPct: p100(v.ROIC_TR_AVG5Q),
    cfoToSalesTtmPct: p100(v.CFO_TO_SALES_TR),
    cashConversionDays: num(v.CASH_CONVERSION_CYCLE_TR_AVG5Q),
  };
};

/**
 * Quarterly table, newest first, at most `limit` quarters on or before `asOf`.
 * A bank's revenueBn is total operating income rebuilt from OPERATING_INCOME_YD (rules.ratioCodes._bankRevenue);
 * netInterestIncomeBn keeps VNDirect's NET_SALES_QR. Everyone else's revenueBn is NET_SALES_QR.
 */
export const buildQuarters = (rows, template, {asOf = '9999-12-31', limit = 16} = {}) => {
  const dates = byDate(rows);
  const ends = Object.keys(dates).filter((d) => isQuarterEnd(d) && d <= asOf).sort().reverse();
  const out = [];
  for (const d of ends) {
    const v = dates[d];
    if (!isNum(v.NET_PROFIT_QR) && !isNum(v.NET_PROFIT_TR)) continue;
    const q = {
      period: periodOf(d),
      fiscalDate: d,
      revenueBn: bnOf(v.NET_SALES_QR),
      revenueTtmBn: bnOf(v.NET_SALES_TR),
      revenueYoYPct: p100(v.NET_SALES_QR_GRYOY ?? v.TOTAL_SALES_QR_GRYOY),
      revenueTtmYoYPct: p100(v.NET_SALES_TR_GRYOY ?? v.TOTAL_SALES_TR_GRYOY),
      netProfitBn: bnOf(v.NET_PROFIT_QR),
      netProfitTtmBn: bnOf(v.NET_PROFIT_TR),
      netProfitYoYPct: p100(v.NET_PROFIT_QR_GRYOY),
      netProfitTtmYoYPct: p100(v.NET_PROFIT_TR_GRYOY),
      // VNDirect's NET_PROFIT_TR_GR3YR is the SIMPLE AVERAGE of three yearly growth rates, not a compound rate: kept for
      // reference only. netProfit3yCagrPct is computed below from the TTM series (audit 2026-12-01).
      netProfit3yAvgGrowthVndirectPct: p100(v.NET_PROFIT_TR_GR3YR),
      netProfitYtdBn: bnOf(v.NET_PROFIT_YD),
      revenueYtdBn: bnOf(v.NET_SALES_YD),
      epsTtm: num(v.EPS_TR),
      epsYtd: num(v.EPS_YD),
      epsYoYPct: p100(v.EPS_QR_GRYOY),
      // VNDirect's EPS growth codes average UNADJUSTED EPS changes (VCB: −32,16% in 2025 is a bonus share issue, 5,589 → 8,356
      // tỷ shares). Kept under explicit names, never printed as growth; epsTtmAdj restates EPS at today's share count.
      epsTtmYoYVndirectUnadjPct: p100(v.EPS_TR_GRYOY),
      eps3yAvgGrowthVndirectUnadjPct: p100(v.EPS_TR_GR3YR),
      roePct: p100(v.ROAE_TR_AVG5Q),
      roaPct: p100(v.ROAA_TR_AVG5Q),
      bvps: num(v.BVPS_AQ),
      equityBn: bnOf(v.OWNERS_EQUITY_AQ),
      assetsBn: bnOf(v.TOTAL_ASSETS_AQ),
      shares: num(v.OUTSTANDING_SHARES),
      freeFloatPct: p100(v.FREEFLOAT),
      statePct: p100(v.STATE_OWNERSHIP),
      foreignPct: p100(v.FOREIGN_OWNERSHIP),
      netMarginPct: p100(v.NET_MARGIN_QR),
      netMarginTtmPct: p100(v.NET_MARGIN_TR),
      payoutTtmPct: p100(v.DIVIDEND_PAYOUT_TR),
      dividendPaidTtmBn: bnOf(v.DIVIDEND_PAID_TR),
      sharesIssuePct: p100(v.SHARES_ISSUE_PCT),
      esopPct: p100(v.ESOP_PCT),
      buybacks3y: num(v.BUYBACK_TREAS_CR_3Y),
      leverage: num(v.FINANCIAL_LEVERAGE_AQ),
      equityToAssetPct: p100(v.EQUITY_TO_ASSET_AQ),
      ...templateKpis(template, v),
    };
    if (template === 'bank') {
      q.netInterestIncomeBn = q.revenueBn;
      q.netInterestIncomeYoYPct = q.revenueYoYPct;
      q.operatingIncomeYtdBn = bnOf(v.OPERATING_INCOME_YD);
    }
    out.push(q);
  }
  // Bank revenue = total operating income of the quarter, from the year-to-date figures.
  if (template === 'bank') {
    for (let i = 0; i < out.length; i++) {
      const q = out[i];
      const ytd = q.operatingIncomeYtdBn;
      if (!isNum(ytd)) { q.revenueBn = null; continue; }
      if (q.fiscalDate.endsWith('-03-31')) { q.revenueBn = ytd; continue; }
      const prev = out[i + 1];
      const sameYear = prev && prev.fiscalDate.slice(0, 4) === q.fiscalDate.slice(0, 4);
      q.revenueBn = sameYear && isNum(prev.operatingIncomeYtdBn) ? ytd - prev.operatingIncomeYtdBn : null;
    }
    // Year-over-year of that rebuilt quarter, when the same quarter a year earlier is in the table.
    for (const q of out) {
      const ago = out.find((x) => x.fiscalDate === `${Number(q.fiscalDate.slice(0, 4)) - 1}${q.fiscalDate.slice(4)}`);
      q.revenueYoYPct = isNum(q.revenueBn) && isNum(ago?.revenueBn) && ago.revenueBn > 0
        ? (q.revenueBn / ago.revenueBn - 1) * 100 : (q.operatingIncomeYoYPct ?? null);
    }
  }
  // Compound growth of trailing-four-quarter net profit against the same quarter 3 years earlier (12 quarters back), and EPS
  // restated at the newest share count (net profit TTM / today's shares) — the only EPS a growth rate may be read from.
  const shares0 = out.find((q) => isNum(q.shares))?.shares ?? null;
  for (const q of out) {
    const back = out.find((x) => x.fiscalDate === `${Number(q.fiscalDate.slice(0, 4)) - 3}${q.fiscalDate.slice(4)}`);
    q.netProfit3yCagrPct = cagr(q.netProfitTtmBn, back?.netProfitTtmBn, 3);
    q.netProfitTtm3yAgoBn = back?.netProfitTtmBn ?? null;
    q.epsTtmAdj = isNum(q.netProfitTtmBn) && isNum(shares0) && shares0 > 0 ? (q.netProfitTtmBn * 1e9) / shares0 : null;
  }
  return out.slice(0, limit);
};

/**
 * Annual table, newest first: one row per fiscal year closing 31/12 (VNDirect's _YD at 12-31 = the full year), plus
 * the running year as `ytd` when its latest quarter is not Q4.
 */
export const buildYears = (quarters, {limit = 6} = {}) => {
  const years = [];
  for (const q of quarters) {
    if (!q.fiscalDate.endsWith('-12-31')) continue;
    const bank = 'netInterestIncomeBn' in q;
    years.push({
      year: Number(q.fiscalDate.slice(0, 4)),
      // A bank's revenue line is total operating income, known only where OPERATING_INCOME_YD exists (VNDirect: from
      // 2024); never mixed with net interest income, which keeps its own column for the whole history.
      revenueBn: bank ? (q.operatingIncomeYtdBn ?? null) : (q.revenueYtdBn ?? q.revenueTtmBn),
      ...(bank ? {netInterestIncomeBn: q.revenueYtdBn ?? q.revenueTtmBn ?? null} : {}),
      netProfitBn: q.netProfitYtdBn ?? q.netProfitTtmBn,
      eps: q.epsYtd ?? q.epsTtm,
      roePct: q.roePct,
      roaPct: q.roaPct,
      bvps: q.bvps,
      equityBn: q.equityBn,
      assetsBn: q.assetsBn,
      shares: q.shares,
      payoutPct: q.payoutTtmPct,
      ...(q.nimPct != null ? {nimPct: q.nimPct, nplPct: q.nplPct, coveragePct: q.coveragePct} : {}),
    });
  }
  years.sort((a, b) => b.year - a.year);
  for (let i = 0; i < years.length; i++) {
    const y = years[i], prev = years[i + 1];
    y.netProfitYoYPct = prev && isNum(y.netProfitBn) && isNum(prev.netProfitBn) && prev.netProfitBn > 0 ? (y.netProfitBn / prev.netProfitBn - 1) * 100 : null;
    y.revenueYoYPct = prev && isNum(y.revenueBn) && isNum(prev.revenueBn) && prev.revenueBn > 0 ? (y.revenueBn / prev.revenueBn - 1) * 100 : null;
  }
  return years.slice(0, limit);
};

/** The running fiscal year, when the newest quarter is not a Q4: {year, quarters, netProfitBn, revenueBn, netProfitYoYPct}. */
export const ytdOf = (quarters, rowsByDate = null) => {
  const q = quarters[0];
  if (!q || q.fiscalDate.endsWith('-12-31')) return null;
  const v = rowsByDate?.[q.fiscalDate] ?? {};
  return {
    year: Number(q.fiscalDate.slice(0, 4)),
    quarters: Math.ceil(Number(q.fiscalDate.slice(5, 7)) / 3),
    netProfitBn: q.netProfitYtdBn,
    revenueBn: q.operatingIncomeYtdBn ?? q.revenueYtdBn,
    netProfitYoYPct: p100(v.NET_PROFIT_YD_GRYOY),
    revenueYoYPct: p100(v.OPERATING_INCOME_YD_GRYOY ?? v.NET_SALES_YD_GRYOY ?? v.TOTAL_SALES_YD_GRYOY),
    epsYtd: q.epsYtd,
  };
};

/** CAGR in % between two positive values `years` apart, else null. */
export const cagr = (now, then, years) => (isNum(now) && isNum(then) && now > 0 && then > 0 && years > 0
  ? (Math.pow(now / then, 1 / years) - 1) * 100 : null);

/** TTM net profit CAGR over `years` from the quarterly table (needs the quarter 4·years back). */
export const ttmCagr = (quarters, years = 3) => {
  const q0 = quarters[0];
  if (!q0) return null;
  const back = quarters.find((q) => q.fiscalDate === `${Number(q0.fiscalDate.slice(0, 4)) - years}${q0.fiscalDate.slice(4)}`);
  return cagr(q0.netProfitTtmBn, back?.netProfitTtmBn, years);
};
