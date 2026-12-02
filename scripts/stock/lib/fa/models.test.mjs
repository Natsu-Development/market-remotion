/**
 * node --test scripts/stock/lib/fa/
 * fundamental-analysis/2: statements (derived lines, TTM), company quality, bank lines, and the valuation models —
 * each checked against a hand calculation. No network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {derive, periodsOf, tableOf, ttmOf, planOf} from './statements.mjs';
import {altmanOf, piotroskiOf, beneishOf, growthCheckOf, planProgressOf} from './quality.mjs';
import {bankKpisOf, waterfallOf} from './bank.mjs';
import {blendOf, costOfCapitalOf, fcfeModel, gordonPbModel, pbRoeFitOf, peersModel, reverseOf, rimValue, stage1GrowthOf, twoStage, valueDriverPeModel} from './models.mjs';
import {rules} from './format.mjs';

const R = rules();
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('statements: derived lines of a company period (signs as VNDirect reports them)', () => {
  const p = derive({revenue: 1000, grossProfit: 400, selling: 100, admin: 50, interestExpense: 20, pbt: 230, tax: 46, np: 180, da: 60,
    cfo: 250, capex: -150, disposals: 10, borrow: 300, repay: -250, leaseRepay: 0, dReceivables: -30, dInventory: -10, dPayables: 15, dPrepaid: -5,
    cash: 100, stInvest: 50, stDebt: 80, ltDebt: 70, equity: 900, nci: 40, totalAssets: 1500}, 'corporate');
  near(p.taxRate, 0.2);
  assert.equal(p.ebit, 250);
  assert.equal(p.ebitCore, 250);
  assert.equal(p.ebitda, 310);
  assert.equal(p.netCapex, 140);       // −(−150 + 10)
  assert.equal(p.netBorrow, 50);
  assert.equal(p.dWC, 30);             // −(−30 − 10 + 15 − 5)
  assert.equal(p.reinvestment, 110);   // 140 − 60 + 30
  assert.equal(p.fcfe, 160);           // 250 − 140 + 50
  assert.equal(p.fcfeNormalized, 70);  // 180 − 110
  near(p.fcff, 250 + 20 * 0.8 - 140);
  near(p.fcffNormalized, 250 * 0.8 - 110);
  assert.equal(p.netDebt, 0);          // 150 − 150
  assert.equal(p.equityParent, 860);
});

test('statements: tables in tỷ, periods newest first, TTM sums flows and keeps the latest balance', () => {
  const rows = [];
  const qs = ['2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30'];
  qs.forEach((d, i) => {
    rows.push({fiscalDate: d, itemCode: 23000, numericValue: (100 + i) * 1e9});       // np
    rows.push({fiscalDate: d, itemCode: 12700, numericValue: (1000 + i) * 1e9});      // total assets
  });
  const t = tableOf(rows);
  assert.equal(t['2026-09-30'][23000], 104);
  const q = periodsOf({is: t, bs: t, cf: {}}, 'corporate', {asOf: '2026-12-01'});
  assert.deepEqual(q.map((x) => x.period), ['2026-Q3', '2026-Q2', '2026-Q1', '2025-Q4', '2025-Q3']);
  const ttm = ttmOf(q, 'corporate');
  assert.equal(ttm.np, 101 + 102 + 103 + 104);
  assert.equal(ttm.totalAssets, 1004);
  assert.equal(ttmOf(q, 'corporate', 4), null);
});

test('AGM plan rows and the year-to-date progress', () => {
  const t = tableOf([{fiscalDate: '2026-12-31', itemCode: 23000, numericValue: 9303e9}, {fiscalDate: '2026-12-31', itemCode: 21001, numericValue: 58580e9}]);
  const plan = planOf(t, 2026);
  assert.equal(plan.np, 9303);
  const p = planProgressOf(plan, [{year: 2026, period: '2026-Q3', np: 2723, revenue: 13754}, {year: 2026, period: '2026-Q2', np: 2568, revenue: 13789}, {year: 2026, period: '2026-Q1', np: 2487, revenue: 12480}, {year: 2025, period: '2025-Q4', np: 2510}]);
  assert.equal(p.quarters, 3);
  near(p.npPct, (7778 / 9303) * 100, 0.01);
});

test('Piotroski: nine tests on two years, Altman Z\'\' zones, Beneish needs every line', () => {
  const y1 = {year: 2024, np: 80, totalAssets: 1000, cfo: 70, ltDebt: 100, currentAssets: 500, currentLiabilities: 300, shareIssue: 0, grossProfit: 300, revenue: 1000};
  const y0 = {year: 2025, np: 100, totalAssets: 1000, cfo: 120, ltDebt: 80, currentAssets: 520, currentLiabilities: 290, shareIssue: 0, grossProfit: 340, revenue: 1100};
  const f = piotroskiOf([y0, y1, {totalAssets: 1000}]);
  assert.equal(f.score, 9);
  assert.equal(f.zone, 'strong');
  const z = altmanOf({period: '2026-Q3', totalAssets: 100, currentAssets: 60, currentLiabilities: 30, retained: 20, equity: 60, liabilities: 40}, {period: 'TTM', ebit: 15});
  near(z.z, 3.25 + 6.56 * 0.3 + 3.26 * 0.2 + 6.72 * 0.15 + 1.05 * 1.5, 0.01);
  assert.equal(z.zone, 'safe');
  assert.equal(beneishOf([{revenue: 1}, {revenue: 1}]), null);
});

test('growth check flags revenue falling while profit rises (FPT 2026 shape)', () => {
  const g = growthCheckOf([{period: '2026-Q3', revenue: 13754, np: 2723}, {}, {}, {}, {revenue: 17205, np: 2435}], {revenue: 60248, np: 10288}, {revenue: 70113, np: 8900});
  assert.equal(g.divergence, true);
  assert.equal(g.divergenceQ, true);
});

test('bank: waterfall steps and KPIs from VCB-like TTM lines', () => {
  const ttm = {period: 'TTM 2026-Q3', quarters: [], toi: 92312, opex: 30904, ppop: 61408, provisions: 10039, pbt: 51369, npat: 41700, np: 41695, nii: 73451, interestIncome: 140000, interestExpense: 66549};
  const prev = {toi: 70900, opex: 24760, ppop: 46140, provisions: 2306, pbt: 43834, npat: 35100, np: 35090};
  const w = waterfallOf(ttm, prev);
  assert.deepEqual(w.steps.map((s) => s.key), ['toi', 'opex', 'ppop', 'provisions', 'pbt', 'tax', 'np']);
  assert.equal(w.steps[1].value, -30904);
  const q = [{loans: 1784925, deposits: 1781703, totalAssets: 2682409, equityParent: 253669, sbv: 63237, interbank: 582805, tradingSec: 12773, investSec: 173845}, {}, {}, {},
    {loans: 1596000, deposits: 1612000, totalAssets: 2400000, equityParent: 220000, sbv: 60000, interbank: 500000, tradingSec: 10000, investSec: 170000}];
  const k = bankKpisOf(ttm, prev, q);
  near(k.cirPct, (30904 / 92312) * 100, 0.01);
  near(k.provisionsToPpopPct, (10039 / 61408) * 100, 0.01);
  near(k.ldrPct, (1784925 / 1781703) * 100, 0.01);
});

test('cost of equity by CAPM with the Blume-adjusted beta, kept inside its bounds', () => {
  const C = R.costOfCapital;
  const c = costOfCapitalOf({betaRaw: 0.84, template: 'bank', C});
  near(c.betaAdjusted, 0.67 * 0.84 + 0.33, 0.005);
  near(c.costOfEquityPct, C.rfPct + (0.67 * 0.84 + 0.33) * C.erpPct, 0.006);
  assert.equal(costOfCapitalOf({betaRaw: 5, template: 'bank', C}).betaAdjusted, C.beta.cap);
  assert.equal(costOfCapitalOf({betaRaw: null, template: 'bank', C}).betaAdjusted, C.beta.fallback);
});

test('two-stage value: a flat no-growth perpetuity equals E/r', () => {
  // g1 = 0, gT = 0, payout 1 and terminal payout 1 − 0/ROE = 1 → value = e0 / r.
  near(twoStage({e0: 100, payout: 1, g1: 0, n: 5, r: 10, gT: 0, roeT: 12}), 1000, 1e-6);
  // Terminal reinvestment g/ROE_T: with gT 4%, ROE_T 12%, r 10%: TV payout 2/3.
  const v = twoStage({e0: 100, payout: 1, g1: 0, n: 1, r: 10, gT: 4, roeT: 12});
  near(v, 100 / 1.1 + (100 * 1.04 * (1 - 4 / 12)) / 0.06 / 1.1, 1e-6);
  assert.equal(twoStage({e0: 100, payout: 1, g1: 0, n: 5, r: 4, gT: 4, roeT: 6}), null);
});

test('residual income: ROE equal to r forever gives book value', () => {
  near(rimValue({b0: 30, roe0: 12, r: 12, retention: 0.8, fadeYears: 10, spread: 0, gT: 4}), 30, 1e-9);
  assert.ok(rimValue({b0: 30, roe0: 18, r: 12, retention: 0.8, fadeYears: 10, spread: 2, gT: 4}) > 30);
});

test('justified multiples: Gordon P/B and the value-driver P/E', () => {
  const coc = {costOfEquityPct: 12, terminalGrowthPct: 4};
  const pb = gordonPbModel({bvps: 30000, roePct: 18, coc});
  near(pb.multiple, (18 - 4) / (12 - 4), 0.01);
  near(pb.base, pb.multiple * 30, 0.02);
  const pe = valueDriverPeModel({eps: 5000, roePct: 20, coc});
  near(pe.multiple, ((1 - 4 / 20) * 1.04) / 0.08, 0.01);
  assert.equal(gordonPbModel({bvps: 30000, roePct: 3, coc}).applicable, false);
});

test('FCFE model and its reverse: the implied growth reproduces the price', () => {
  const coc = {costOfEquityPct: 12, terminalGrowthPct: 4, terminalRoeSpreadPts: 2, stage1Years: 5};
  const shares = 1e6;  // 1 triệu cp → 1 tỷ đồng of equity = 1.000 đồng = 1 nghìn đồng/cp
  const m = fcfeModel({npNormBn: 10, reinvestRatePct: 20, g1Pct: 5, coc, shares});
  assert.equal(m.applicable, true);
  assert.ok(m.lo <= m.base && m.base <= m.hi);
  const args = {e0: 10, payout: 0.8, n: 5, r: 12, gT: 4, roeT: 14, shares};
  const rev = reverseOf({template: 'corporate', price: m.base, fcfeArgs: args, coc});
  near(rev.impliedGrowthPct, 5, 0.02);
  assert.equal(fcfeModel({npNormBn: -1, reinvestRatePct: 20, g1Pct: 5, coc, shares}).applicable, false);
});

test('stage-1 growth: the lowest of ROE × reinvestment, the 3-year CAGR and the cap, never below 0', () => {
  assert.equal(stage1GrowthOf({roePct: 24.29, reinvestRatePct: 20, cagr3yPct: 19.07, capPct: 20}).g1Pct, 4.86);
  assert.equal(stage1GrowthOf({roePct: 20, reinvestRatePct: 90, cagr3yPct: 40, capPct: 20}).g1Pct, 18);
  assert.equal(stage1GrowthOf({roePct: 20, reinvestRatePct: 50, cagr3yPct: -5, capPct: 20}).g1Pct, 0);
});

test('peers: median and interquartile multiple × own base; P/B–ROE fit only with enough points', () => {
  const members = [{symbol: 'ME', pe: 9, pb: 2}, ...[5, 6, 7, 8, 9, 10, 11, 12].map((pe, i) => ({symbol: `P${i}`, pe, pb: 1 + i * 0.1, roePct: 10 + i}))];
  const p = peersModel({peers: {members, group: 'X', date: '2026-11-27'}, self: 'ME', primary: 'pe', eps: 5000, bvps: 20000, roePct: 15, minR2: 0.3});
  assert.equal(p.multiple, 8.5);
  near(p.base, 42.5, 0.01);
  const fit = pbRoeFitOf(members, 'ME');
  near(fit.b, 0.1, 1e-4);
  near(fit.r2, 1, 1e-3);
});

test('blend: weights renormalised over the applicable methods; zone of the price', () => {
  const models = [{key: 'a', applicable: true, base: 50, lo: 40, hi: 60}, {key: 'b', applicable: true, base: 70, lo: 60, hi: 80}, {key: 'c', applicable: false}];
  const b = blendOf(models, {a: 30, b: 30, c: 40}, 45);
  near(b.base, 60);
  near(b.lo, 50);
  assert.equal(b.zone, 'below');
  assert.deepEqual(b.weights, {a: 50, b: 50});
});
