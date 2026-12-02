/**
 * A bank read from its statements (models 101/102 — lib/fa/statements.mjs): where the profit comes from and what it
 * costs. Until 2026-12-01 the skill said the source had no CIR or provisions; the income statement has both, per
 * quarter, since 2008 (VCB Q3/2026: TOI 25.431, opex 8.029, PPOP 17.402, provisions 6.184 tỷ).
 *
 *   waterfallOf  TOI → opex → PPOP → provisions → PBT → tax → NP, four quarters, each with its ±% vs the four before
 *   bankKpisOf   CIR, provisions/PPOP, credit cost, asset yield, cost of funds, NIM, LDR, loan/deposit growth, equity/assets
 *   roaTreeOf    ROA = NII + non-interest income − opex − provisions − tax (each on average assets) × leverage = ROE
 *   bankQuartersOf  the last 8 quarters of TOI / PPOP / provisions / NP (the chart and the spike check)
 */
import {isNum, round} from './format.mjs';

const r2 = (x) => round(x, 2);
const yoy = (a, b) => (isNum(a) && isNum(b) && b > 0 ? (a / b - 1) * 100 : null);
const pct = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? (a / b) * 100 : null);
const avg = (q, k) => (isNum(q[0]?.[k]) && isNum(q[4]?.[k]) ? (q[0][k] + q[4][k]) / 2 : q[0]?.[k] ?? null);

export const waterfallOf = (ttm, ttmPrev) => {
  if (!ttm || !isNum(ttm.toi)) return null;
  const tax = isNum(ttm.pbt) && isNum(ttm.npat) ? ttm.pbt - ttm.npat : null;
  const step = (key, label, value, kind, prev) => ({key, label, value: r2(value), kind, yoyPct: r2(yoy(Math.abs(value ?? NaN), Math.abs(prev ?? NaN)))});
  return {
    basis: ttm.period, quarters: ttm.quarters,
    steps: [
      step('toi', 'Tổng thu nhập hoạt động', ttm.toi, 'total', ttmPrev?.toi),
      step('opex', 'Chi phí hoạt động', -Math.abs(ttm.opex ?? 0), 'sub', ttmPrev?.opex),
      step('ppop', 'Lợi nhuận trước dự phòng', ttm.ppop, 'total', ttmPrev?.ppop),
      step('provisions', 'Chi phí dự phòng', -Math.abs(ttm.provisions ?? 0), 'sub', ttmPrev?.provisions),
      step('pbt', 'Lợi nhuận trước thuế', ttm.pbt, 'total', ttmPrev?.pbt),
      step('tax', 'Thuế', -Math.abs(tax ?? 0), 'sub', isNum(ttmPrev?.pbt) && isNum(ttmPrev?.npat) ? ttmPrev.pbt - ttmPrev.npat : null),
      step('np', 'Lợi nhuận ròng', ttm.np, 'total', ttmPrev?.np),
    ],
  };
};

export const bankKpisOf = (ttm, ttmPrev, quarters) => {
  if (!ttm) return null;
  const q0 = quarters[0], q4 = quarters[4];
  const iea = (q) => (q ? ['sbv', 'interbank', 'tradingSec', 'loans', 'investSec'].reduce((s, k) => s + (isNum(q[k]) ? q[k] : 0), 0) : null);
  const ibl = (q) => (q ? ['govBorrow', 'interbankLiab', 'deposits', 'papers'].reduce((s, k) => s + (isNum(q[k]) ? q[k] : 0), 0) : null);
  const avgIea = q4 ? (iea(q0) + iea(q4)) / 2 : iea(q0);
  const avgIbl = q4 ? (ibl(q0) + ibl(q4)) / 2 : ibl(q0);
  return {
    basis: ttm.period,
    cirPct: r2(pct(Math.abs(ttm.opex ?? NaN), ttm.toi)), cirPrevPct: r2(pct(Math.abs(ttmPrev?.opex ?? NaN), ttmPrev?.toi)),
    provisionsToPpopPct: r2(pct(Math.abs(ttm.provisions ?? NaN), ttm.ppop)), provisionsToPpopPrevPct: r2(pct(Math.abs(ttmPrev?.provisions ?? NaN), ttmPrev?.ppop)),
    creditCostPct: r2(pct(Math.abs(ttm.provisions ?? NaN), avg(quarters, 'loans'))),
    assetYieldPct: r2(pct(ttm.interestIncome, avgIea)), costOfFundsPct: r2(pct(Math.abs(ttm.interestExpense ?? NaN), avgIbl)),
    nimOwnPct: r2(pct(ttm.nii, avgIea)),
    nonInterestSharePct: r2(isNum(ttm.nii) && ttm.toi > 0 ? (1 - ttm.nii / ttm.toi) * 100 : null),
    ldrPct: r2(pct(q0?.loans, q0?.deposits)),
    loanGrowthYoYPct: r2(yoy(q0?.loans, q4?.loans)), depositGrowthYoYPct: r2(yoy(q0?.deposits, q4?.deposits)),
    equityToAssetsPct: r2(pct(q0?.equityParent, q0?.totalAssets)),
    toiYoYPct: r2(yoy(ttm.toi, ttmPrev?.toi)), ppopYoYPct: r2(yoy(ttm.ppop, ttmPrev?.ppop)), provisionsYoYPct: r2(yoy(Math.abs(ttm.provisions ?? NaN), Math.abs(ttmPrev?.provisions ?? NaN))),
    pbtYoYPct: r2(yoy(ttm.pbt, ttmPrev?.pbt)), npYoYPct: r2(yoy(ttm.np, ttmPrev?.np)),
    _note: 'NIM tự tính = thu nhập lãi thuần 4 quý / tài sản sinh lãi bình quân (tiền gửi NHNN, liên ngân hàng, chứng khoán, cho vay); chi phí vốn = chi phí lãi / nợ chịu lãi bình quân; chi phí tín dụng = dự phòng 4 quý / dư nợ bình quân.',
  };
};

export const roaTreeOf = (ttm, quarters) => {
  if (!ttm) return null;
  const ta = avg(quarters, 'totalAssets'), eq = avg(quarters, 'equityParent');
  if (!(ta > 0) || !(eq > 0)) return null;
  const on = (x) => r2(((x ?? 0) / ta) * 100);
  const tax = isNum(ttm.pbt) && isNum(ttm.npat) ? ttm.pbt - ttm.npat : 0;
  return {
    basis: ttm.period, niiPct: on(ttm.nii), nonInterestPct: on((ttm.toi ?? 0) - (ttm.nii ?? 0)), opexPct: on(Math.abs(ttm.opex ?? 0)),
    provisionsPct: on(Math.abs(ttm.provisions ?? 0)), taxPct: on(tax), roaPct: on(ttm.np), leverage: r2(ta / eq), roePct: r2((ttm.np / eq) * 100),
  };
};

export const bankQuartersOf = (quarters, n = 8) => (quarters ?? []).slice(0, n).map((q) => ({
  period: q.period, toiBn: r2(q.toi), opexBn: r2(Math.abs(q.opex ?? NaN)), ppopBn: r2(q.ppop), provisionsBn: r2(Math.abs(q.provisions ?? NaN)), npBn: r2(q.np),
}));
