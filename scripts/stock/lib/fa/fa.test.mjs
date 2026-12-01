/**
 * node --test scripts/stock/lib/fa/
 * The fundamental-analysis skill's pure parts: template detection, the quarterly/annual tables, valuation math,
 * CANSLIM verdicts and the lint. Fixtures are small hand-made ratio rows, so no network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {detectTemplate, buildQuarters, buildYears, periodOf, cagr, ttmCagr} from './series.mjs';
import {statsOf, weekly, bandsOf, zonesOf, justifiedPb, peersOf, windowValues, shiftYears, skewed, ttmSkewOf, vsRoeOf, normalizedRoeOf, vsPeersOf, valuationOf} from './valuation.mjs';
import {assetQualityOf, assetQualityRisks, strengthsOf} from './summary.mjs';
import {letterC, letterA, letterN, letterS, letterL, letterI, letterM, canslimOf} from './canslim.mjs';
import {lint, vn, pct, spct, rules} from './format.mjs';

const R = rules();
const row = (reportDate, ratioCode, value) => ({code: 'TST', reportDate, ratioCode, value});

test('template detection follows rules.templates.detect, corporate as fallback', () => {
  assert.equal(detectTemplate(['NET_INTEREST_MARGIN_TR_AVG5Q', 'ROAE_TR_AVG5Q']), 'bank');
  assert.equal(detectTemplate(['COMBINED_RATIO_TR', 'GROSS_MARGIN_TR']), 'insurance');
  assert.equal(detectTemplate(['LOANS_TO_EQUITY_AQ', 'GROSS_MARGIN_TR']), 'securities');
  assert.equal(detectTemplate(['GROSS_MARGIN_TR', 'DEBT_TO_EQUITY_AQ']), 'corporate');
  assert.equal(periodOf('2026-09-30'), '2026-Q3');
  assert.equal(periodOf('2025-12-31'), '2025-Q4');
});

test('bank quarters: revenue = total operating income rebuilt from YTD, NII kept apart, future quarter ends dropped', () => {
  const rows = [
    row('2026-12-31', 'NET_PROFIT_QR', 1e12), // forward-dated row VNDirect sometimes serves: after asOf, dropped
    row('2026-09-30', 'NET_PROFIT_QR', 9e12), row('2026-09-30', 'OPERATING_INCOME_YD', 73e12), row('2026-09-30', 'NET_SALES_QR', 20e12),
    row('2026-06-30', 'NET_PROFIT_QR', 14e12), row('2026-06-30', 'OPERATING_INCOME_YD', 47e12), row('2026-06-30', 'NET_SALES_QR', 19e12),
    row('2026-03-31', 'NET_PROFIT_QR', 9e12), row('2026-03-31', 'OPERATING_INCOME_YD', 21e12), row('2026-03-31', 'NET_SALES_QR', 17e12),
    row('2025-12-31', 'NET_PROFIT_QR', 8e12), row('2025-12-31', 'OPERATING_INCOME_YD', 72e12), row('2025-12-31', 'NET_SALES_TR', 58e12),
    row('2025-12-31', 'NET_PROFIT_YD', 35e12),
    row('2025-09-30', 'NET_PROFIT_QR', 9e12), row('2025-09-30', 'OPERATING_INCOME_YD', 53e12),
  ];
  const q = buildQuarters(rows, 'bank', {asOf: '2026-11-30'});
  assert.equal(q[0].period, '2026-Q3');
  assert.equal(q[0].revenueBn, 73000 - 47000);
  assert.equal(q[1].revenueBn, 47000 - 21000);
  assert.equal(q[2].revenueBn, 21000); // Q1 = YTD
  assert.equal(q[0].netInterestIncomeBn, 20000);
  assert.equal(q[3].revenueBn, 72000 - 53000);
  const y = buildYears(q);
  assert.equal(y[0].year, 2025);
  assert.equal(y[0].revenueBn, 72000);
  assert.equal(y[0].netProfitBn, 35000);
  assert.equal(y[0].netInterestIncomeBn, 58000); // NET_SALES_TR at Q4 when the YTD is missing
});

test('CAGR helpers', () => {
  assert.equal(Math.round(cagr(133.1, 100, 3) * 10) / 10, 10);
  assert.equal(cagr(100, 0, 3), null);
  const qs = [{fiscalDate: '2026-09-30', netProfitTtmBn: 133.1}, {fiscalDate: '2023-09-30', netProfitTtmBn: 100}];
  assert.equal(Math.round(ttmCagr(qs, 3) * 10) / 10, 10);
});

test('window stats, percentile, weekly sampling', () => {
  const s = statsOf([1, 2, 3, 4, 5], 2);
  assert.equal(s.mean, 3);
  assert.equal(Math.round(s.sd * 1000) / 1000, 1.581);
  assert.equal(s.percentile, 40); // 1 and 2 are at or below 2
  assert.equal(s.median, 3);
  const series = [['2021-01-04', 1], ['2021-01-08', 2], ['2021-01-11', 3], ['2026-11-27', 9]];
  assert.deepEqual(weekly(series), [['2021-01-08', 2], ['2021-01-11', 3], ['2026-11-27', 9]]);
  assert.equal(shiftYears('2026-11-30', -5), '2021-11-30');
  assert.deepEqual(windowValues([['2021-11-30', 5], ['2021-12-01', 6], ['2026-11-30', 7], ['2026-12-01', 8]], '2026-11-30', 5, 'pb'), [6, 7]);
  assert.deepEqual(windowValues([['2026-01-01', -3], ['2026-02-01', 400], ['2026-03-01', 12]], '2026-11-30', 1, 'pe'), [12]);
});

test('bands: mean ± sd, percentile band when the window is lopsided, zones flag the current one', () => {
  const st = statsOf([2, 2.5, 3, 3.5, 4], 1.6);
  const b = bandsOf(st, 30000);
  assert.equal(b.method, 'mean-sd');
  assert.equal(Math.round(b.lo * 100) / 100, 2.21);
  assert.equal(Math.round(b.priceLo * 100) / 100, 66.3); // the PRINTED band 2,21 × 30 000 / 1000 (review 2026-12-01: 2,33 × BVPS must give the printed price)
  const z = zonesOf(b, 'pb', 1.6);
  assert.deepEqual(z.map((x) => x.zone), ['thấp', 'hợp lý', 'cao']);
  assert.deepEqual(z.map((x) => x.current), [true, false, false]);
  assert.equal(z[0].pbTo, b.lo);
  const lop = statsOf([5, 6, 6, 7, 7, 8, 8, 9, 120, 200], 6);
  assert.ok(skewed(lop));
  const b2 = bandsOf(lop, 5000);
  assert.equal(b2.method, 'p20-p80');
  assert.equal(b2.mean, lop.median);
});

test('justified P/B: (ROE − g)/(r − g), the grid and the implied ROE', () => {
  const j = justifiedPb({roePct: 17.6, bvps: 30359, currentPb: 1.637, costOfEquityPct: 13, growthPct: 6, sensitivity: {costOfEquityPct: [12, 13, 14], growthPct: [5, 6, 7]}});
  assert.equal(j.value, 1.66); // 11.6 / 7
  assert.equal(j.price, Math.round(1.6571428 * 30359 / 10) / 100);
  assert.equal(j.sensitivity.length, 9);
  assert.equal(j.impliedRoePct, Math.round((6 + 1.637 * 7) * 100) / 100);
  assert.ok(j.applicable);
  const none = justifiedPb({roePct: 4, bvps: 10000, currentPb: 1, costOfEquityPct: 13, growthPct: 6, sensitivity: null});
  assert.equal(none.applicable, false);
});

test('peers: medians leave the stock itself out, ranks include it', () => {
  const p = peersOf([
    {symbol: 'VCB', pe: 10, pb: 1.6, roePct: 17.6},
    {symbol: 'BID', pe: 6.6, pb: 1.2, roePct: 18.5},
    {symbol: 'CTG', pe: 5.4, pb: 1.1, roePct: 22.5},
    {symbol: 'EIB', pe: 146, pb: 1.05, roePct: 0.7},
  ], 'VCB');
  assert.equal(p.median.pb, 1.1);
  assert.equal(p.median.pe, 6.6);
  assert.equal(p.count, 3);
  assert.deepEqual(p.selfRank.pbLowest, {rank: 4, of: 4});
  assert.equal(p.members[0].self, true);
});

test('CANSLIM letters on fixtures', () => {
  const q = (o) => ({period: '2026-Q3', fiscalDate: '2026-09-30', ...o});
  assert.equal(letterC([q({netProfitYoYPct: 30}), {period: '2026-Q2', fiscalDate: '2026-06-30', netProfitYoYPct: 20}]).verdict, 'pass');
  assert.equal(letterC([q({netProfitYoYPct: 18})]).verdict, 'warn');
  const c = letterC([q({netProfitYoYPct: 0.14, revenueYoYPct: 40.9}), {period: '2026-Q2', fiscalDate: '2026-06-30', netProfitYoYPct: 64.7}]);
  assert.equal(c.verdict, 'fail');
  assert.equal(c.evidence.accelerating, false);
  assert.match(c.note, /đi ngang \+0,1%/);
  assert.equal(letterA([q({netProfit3yCagrPct: 30, roePct: 20})]).verdict, 'pass');
  assert.equal(letterA([q({netProfit3yCagrPct: 30, roePct: 8})]).verdict, 'warn'); // ROE fail downgrades one step
  assert.equal(letterA([q({netProfit3yCagrPct: 7.7, roePct: 17.6})]).verdict, 'fail');
  assert.equal(letterN({close: 70, high52: 75, fromHighPct: -6.7}).verdict, 'pass');
  assert.equal(letterN({close: 60, high52: 75, fromHighPct: -20}).verdict, 'warn');
  assert.equal(letterN({close: 49.7, high52: 78.15, fromHighPct: -36.4}).verdict, 'fail');
  assert.equal(letterN(null).verdict, 'na');
  assert.equal(letterS({sessions: 50, udRatio: 1.4}, [q({esopPct: 0})]).verdict, 'pass');
  assert.equal(letterS({sessions: 50, udRatio: 1.4}, [q({esopPct: 3})]).verdict, 'warn');
  assert.equal(letterS({sessions: 50, udRatio: 0.44}, [q({})]).verdict, 'fail');
  assert.equal(letterL({rs_52w: 85, rs_3m: 90}).verdict, 'pass');
  assert.equal(letterL({rs_52w: 53}).verdict, 'fail');
  assert.equal(letterL(null).verdict, 'na');
  const iq = [q({foreignPct: 19.95, statePct: 50}), ...[2, 1].map((m) => ({period: `2026-Q${m}`, fiscalDate: `2026-0${m * 3}-30`})), {period: '2025-Q3', fiscalDate: '2025-09-30', foreignPct: 21.59}];
  const i = letterI(iq);
  assert.equal(i.verdict, 'fail');
  assert.equal(i.value, -1.64);
  assert.equal(letterM({status: 'CONFIRMED_UPTREND', label: 'Xu hướng tăng xác nhận', ddCount: 2}).verdict, 'pass');
  assert.equal(letterM({status: 'CONFIRMED_UPTREND', label: 'Xu hướng tăng xác nhận', ddCount: 5}).verdict, 'warn');
  assert.equal(letterM({status: 'UNDER_PRESSURE', label: 'Xu hướng tăng chịu áp lực'}).verdict, 'warn');
  assert.equal(letterM({status: 'RALLY_ATTEMPT', label: 'Nỗ lực hồi phục', rallyDay: 2, sinceDm: '27/11', ddCount: 4}).verdict, 'fail');
  assert.equal(letterM(null).verdict, 'na');
});

test('CANSLIM tally and overall read', () => {
  const q = [{period: '2026-Q3', fiscalDate: '2026-09-30', netProfitYoYPct: 40, netProfit3yCagrPct: 30, roePct: 25, foreignPct: 30},
    {period: '2025-Q3', fiscalDate: '2025-09-30', foreignPct: 28}];
  const all = canslimOf({quarters: q, price: {close: 70, high52: 72, fromHighPct: -2.8}, volume: {sessions: 50, udRatio: 1.5},
    rs: {rs_52w: 92}, market: {status: 'CONFIRMED_UPTREND', label: 'Xu hướng tăng xác nhận', ddCount: 1}});
  assert.equal(all.score.pass, 7);
  assert.equal(all.verdictKey, 'strong');
  const noM = canslimOf({quarters: q, price: {close: 70, high52: 72, fromHighPct: -2.8}, volume: {sessions: 50, udRatio: 1.5},
    rs: {rs_52w: 92}, market: {status: 'CORRECTION', label: 'Thị trường điều chỉnh'}});
  assert.equal(noM.score.pass, 6);
  assert.equal(noM.verdictKey, 'partial'); // 6 letters but M fails: not a CANSLIM buy setup
});

test('lint: call words and targets are caught, fundamentals vocabulary is not', () => {
  assert.deepEqual(lint({a: 'Tăng trưởng cho vay khách hàng 11,4%', b: 'Cho vay ký quỹ trên vốn chủ 80%'}), []);
  const hits = lint({a: 'vùng giá mục tiêu 60', b: 'nên mua quanh 49', c: 'chắc chắn tăng'});
  assert.ok(hits.some((h) => h.word === 'giá mục tiêu'));
  assert.ok(hits.some((h) => h.word === 'nên mua'));
  assert.ok(hits.some((h) => h.word === 'chắc chắn'));
});

test('Vietnamese number formatting', () => {
  assert.equal(vn(49.7), '49,70');
  assert.equal(vn(415277, 0), '415.277');
  assert.equal(vn(-1.637, 2), '−1,64');
  assert.equal(pct(17.6126), '17,6%');
  assert.equal(spct(0.14), '+0,1%');
  assert.equal(spct(-37.88), '−37,9%');
  assert.equal(vn(null), '—');
});

test('rules.json carries every threshold the code reads', () => {
  for (const k of ['C', 'A', 'N', 'S', 'L', 'I', 'M', 'overall']) assert.ok(R.canslim[k], `canslim.${k}`);
  assert.equal(R.valuation.primaryWindowYears, 5);
  assert.ok(R.valuation.justifiedPb.costOfEquityPct > R.valuation.justifiedPb.growthPct);
  for (const t of ['bank', 'securities', 'insurance', 'corporate']) assert.ok(R.templates.primaryMultiple[t]);
});

test('3-year growth is COMPOUND on TTM net profit, VNDirect\'s simple average kept apart; EPS restated at today\'s shares', () => {
  // VCB 30/9/2026: TTM 41.694,94 tỷ vs 33.606,45 tỷ three years earlier → 7,45 %/năm; VNDirect NET_PROFIT_TR_GR3YR = 0,0773 (mean of 18,74 / 1,42 / 3,02).
  const rows = [
    row('2026-09-30', 'NET_PROFIT_TR', 41694.94e9), row('2026-09-30', 'NET_PROFIT_QR', 9033.3e9), row('2026-09-30', 'NET_PROFIT_TR_GR3YR', 0.0773),
    row('2026-09-30', 'OUTSTANDING_SHARES', 8355675094), row('2026-09-30', 'EPS_TR_GR3YR', -0.035),
    row('2023-09-30', 'NET_PROFIT_TR', 33606.45e9), row('2023-09-30', 'NET_PROFIT_QR', 8567e9), row('2023-09-30', 'OUTSTANDING_SHARES', 5589091262),
  ];
  const q = buildQuarters(rows, 'corporate', {asOf: '2026-11-30'});
  assert.equal(Math.round(q[0].netProfit3yCagrPct * 100) / 100, 7.45);
  assert.equal(Math.round(q[0].netProfit3yAvgGrowthVndirectPct * 100) / 100, 7.73);
  assert.equal(q[0].netProfitTtm3yAgoBn, 33606.45);
  assert.equal(q[0].eps3yCagrPct, undefined); // the unadjusted EPS average is never a growth field
  assert.equal(Math.round(q[0].eps3yAvgGrowthVndirectUnadjPct * 100) / 100, -3.5);
  assert.equal(Math.round(q[1].epsTtmAdj), Math.round(33606.45e9 / 8355675094)); // restated at today's share count
  assert.equal(letterA(q).evidence.netProfit3yCagrPct, 7.45);
});

test('TTM skew: one quarter above 1,5× the mean of the other three is flagged and normalized', () => {
  const qs = [{period: '2026-Q3', netProfitBn: 9033.3}, {period: '2026-Q2', netProfitBn: 14542.28}, {period: '2026-Q1', netProfitBn: 9456.57}, {period: '2025-Q4', netProfitBn: 8662.8}];
  const k = ttmSkewOf(qs, 1.5);
  assert.equal(k.period, '2026-Q2');
  assert.equal(Math.round(k.ratio * 100) / 100, 1.61);
  assert.equal(Math.round(k.othersMeanBn), 9051);
  assert.equal(Math.round(k.normalizedTtmBn), Math.round(9050.89 * 4));
  assert.equal(Math.round(4990 * k.normalizedTtmBn / k.ttmBn), 4333); // VCB normalized EPS
  assert.equal(ttmSkewOf(qs.map((q) => ({...q, netProfitBn: 9000})), 1.5), null);
  assert.equal(ttmSkewOf(qs.slice(0, 3), 1.5), null);
});

test('verdict vs ROE: ±10 % of the justified P/B is gần hợp lý', () => {
  const jp = {applicable: true, value: 1.66, impliedRoePct: 17.46};
  assert.equal(vsRoeOf(1.64, jp).zone, 'gần hợp lý');
  assert.equal(vsRoeOf(1.2, jp).zone, 'thấp');
  assert.equal(vsRoeOf(2.2, jp).zone, 'cao');
  assert.equal(vsRoeOf(1.64, {applicable: false, value: -1}), null);
});

// ------------------------------------------------------------------ director review 2026-12-01

const vcbQuarters = () => [
  {period: '2026-Q3', fiscalDate: '2026-09-30', netProfitBn: 9033.3, netProfitYoYPct: 0.14, revenueYoYPct: 40.88, roePct: 17.61, creditCostPct: 0.58, nplPct: 0.71, coveragePct: 243.17},
  {period: '2026-Q2', fiscalDate: '2026-06-30', netProfitBn: 14542.28, netProfitYoYPct: 64.66, revenueYoYPct: 47.59, roePct: 18.22, creditCostPct: 0.28, nplPct: 0.61, coveragePct: 279.28},
  {period: '2026-Q1', fiscalDate: '2026-03-31', netProfitBn: 9456.57, netProfitYoYPct: 8.74, revenueYoYPct: 22.68, roePct: 16.35, creditCostPct: 0.31, nplPct: 0.62, coveragePct: 253.36},
  {period: '2025-Q4', fiscalDate: '2025-12-31', netProfitBn: 8662.8, netProfitYoYPct: 1.14, revenueYoYPct: 8.8, roePct: 16.57, creditCostPct: 0.21, nplPct: 0.58, coveragePct: 257.16},
];

test('justified P/B on the normalised ROE when one quarter skews the TTM; vsRoe reads its zone there', () => {
  const qs = vcbQuarters();
  const skew = ttmSkewOf(qs, 1.5);
  assert.equal(skew.period, '2026-Q2');
  const roeN = normalizedRoeOf(17.61, skew);
  assert.ok(Math.abs(roeN - 15.29) < 0.01, `normalised ROE ${roeN}`);
  // A small P/B history whose 5-year band sits well above today's 1,64, so a zone exists.
  const days = [];
  for (let i = 0; i < 260; i++) days.push(new Date(Date.UTC(2022, 0, 3) + i * 7 * 86400e3).toISOString().slice(0, 10));
  const pbSeries = days.map((d, i) => [d, 2.4 + 0.6 * Math.sin(i / 9)]);
  const peSeries = days.map((d, i) => [d, 14 + 2 * Math.sin(i / 9)]);
  const members = [{symbol: 'VCB', pe: 9.86, pb: 1.62, roePct: 17.61}, ...['A', 'B', 'C', 'D', 'E'].map((s, i) => ({symbol: `${s}AA`, pe: 6 + i, pb: 1.0 + i * 0.05, roePct: 16 + i * 0.5}))];
  const peers = {group: 'Ngân hàng', date: '2026-11-27', ...peersOf(members, 'VCB')};
  const V = valuationOf({asOf: '2026-11-30', close: 49.7, epsTtm: 4990, bvps: 30359, peSeries, pbSeries, template: 'bank', roePct: 17.61, peers, quarters: qs});
  assert.equal(V.justifiedPb.value, 1.66); // TTM reading kept as it was
  assert.equal(V.justifiedPb.normalized.pb, 1.33);
  assert.match(V.justifiedPb.normalized.basis, /quý 2\/2026/);
  assert.deepEqual(V.justifiedPb.roeAxis.map((x) => x.basis), ['normalized', 'ttm']); // 4 quarters: no 12-quarter average
  assert.equal(V.verdict.vsRoe.basis, 'normalized');
  assert.equal(V.verdict.vsRoe.zone, 'cao');
  assert.equal(V.verdict.vsRoe.zoneTtm, 'gần hợp lý');
  assert.equal(V.verdict.vsRoe.pbJustifiedUsed, 1.33);
  assert.equal(V.verdict.vsRoe.justifiedPb, 1.66);
  // Without a skewed quarter the TTM reading is the one used.
  const flat = qs.map((q) => ({...q, netProfitBn: 9000}));
  const V2 = valuationOf({asOf: '2026-11-30', close: 49.7, epsTtm: 4990, bvps: 30359, peSeries, pbSeries, template: 'bank', roePct: 17.61, peers, quarters: flat});
  assert.equal(V2.justifiedPb.normalized, undefined);
  assert.equal(V2.verdict.vsRoe.basis, 'ttm');
  assert.equal(V2.verdict.vsRoe.zone, 'gần hợp lý');
});

test('vsPeers: P/B premium over the peer median, ±15 % band, ROE beside the median ROE, rank from the dearest', () => {
  const members = [{symbol: 'VCB', pe: 9.86, pb: 1.62, roePct: 17.61}, {symbol: 'AAA', pe: 7, pb: 1.11, roePct: 17}, {symbol: 'BBB', pe: 6, pb: 1.0, roePct: 16},
    {symbol: 'CCC', pe: 8, pb: 1.2, roePct: 18}, {symbol: 'DDD', pe: 5, pb: 2.1, roePct: 26}];
  const peers = {group: 'Ngân hàng', date: '2026-11-27', ...peersOf(members, 'VCB')};
  const p = vsPeersOf(peers, 'VCB', R.valuation.vsPeers);
  assert.equal(p.zone, 'cao hơn nhóm');
  assert.equal(p.peerMedianPb, 1.16); // median of 1,0 · 1,11 · 1,2 · 2,1 without VCB
  assert.ok(Math.abs(p.premiumPct - 39.66) < 0.1);
  assert.equal(p.roeZone, 'near');
  assert.deepEqual(p.pbRank, {fromHighest: 2, fromLowest: 4, of: 5});
  const near = vsPeersOf({...peers, ...peersOf(members.map((m) => (m.symbol === 'VCB' ? {...m, pb: 1.2} : m)), 'VCB')}, 'VCB', R.valuation.vsPeers);
  assert.equal(near.zone, 'ngang nhóm');
  const low = vsPeersOf({...peers, ...peersOf(members.map((m) => (m.symbol === 'VCB' ? {...m, pb: 0.8} : m)), 'VCB')}, 'VCB', R.valuation.vsPeers);
  assert.equal(low.zone, 'thấp hơn nhóm');
  assert.equal(vsPeersOf(null, 'VCB'), null);
});

test('bank asset quality quarter on quarter: flags, risk sentences, and no NPL/coverage strength when they worsened', () => {
  const quarters = vcbQuarters();
  const fa = {quarters, profile: {template: 'bank'}, valuation: {}, dividends: {}};
  const aq = assetQualityOf(fa, R);
  assert.deepEqual(aq.qoq.flags, ['credit-cost-up', 'npl-up-qoq', 'coverage-down-qoq', 'income-not-profit']);
  assert.equal(aq.qoq.creditCostPct.ratio, 2.07);
  assert.equal(aq.qoq.nplPct.changePts, 0.1); // 0,71 − 0,61 counted as 0,10, not 0,0999…
  const risks = assetQualityRisks(aq);
  assert.deepEqual(risks.map((r) => r.key), ['income-not-profit', 'asset-quality-qoq']);
  assert.match(risks[0].text, /0,28% lên 0,58%/);
  fa.assetQuality = aq;
  const keys = strengthsOf(fa).map((s) => s.key);
  assert.ok(!keys.includes('npl') && !keys.includes('coverage') && !keys.includes('toi'), keys.join(','));
  // A quiet quarter raises nothing, and a non-bank has no block at all.
  const calm = quarters.map((q, i) => (i === 0 ? {...q, creditCostPct: 0.3, nplPct: 0.62, coveragePct: 270, revenueYoYPct: 10} : q));
  assert.deepEqual(assetQualityOf({quarters: calm, profile: {template: 'bank'}}, R).qoq.flags, []);
  assert.equal(assetQualityOf({quarters, profile: {template: 'corporate'}}, R), null);
});
