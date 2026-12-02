#!/usr/bin/env node
/**
 * Fundamental analysis of one stock (fundamental-analysis/2, 2026-12-02): the full financial statements, earnings and
 * cash quality (company) or the income bridge and risk costs (bank), and intrinsic value by method — FCFE, FCFF,
 * residual income, justified P/B and P/E, peers, the stock's own history — blended into one range, plus what the price
 * assumes. → content/stocks/<SYM>/<DATE>/fa.json (schema "stock-fa/2") + fa.md. CANSLIM was removed (user 2026-12-01).
 *
 *   node scripts/stock/fa.mjs VCB                 last finished session
 *   node scripts/stock/fa.mjs VCB --date=2026-12-01
 *   node scripts/stock/fa.mjs VCB --refresh       refetch every VNDirect/SSI response over the cache
 *   node scripts/stock/fa.mjs VCB --print         also print fa.md
 *
 * Data: VNDirect finfo (ratios, daily P/E–P/B since 2017-12, full statements since 2008, the AGM plan; public GET —
 * scripts/stock/lib/vndirect.mjs) and SSI iBoard daily bars (the session close, 52-week high/low). Never POSTs.
 * Rules and assumptions: .claude/skills/fundamental-analysis/rules.json.
 */
import {cli, finishedBars, ssiDaily, tryJson} from '../review/lib/common.mjs';
import {readCache, symbolOf, writeCache, writeOutput} from './lib/store.mjs';
import {byDate, peersOn, ratioHistory, ratiosOn, seriesOf, statements, stockInfo} from './lib/vndirect.mjs';
import {dmy, isNum, lint, round, rules} from './lib/fa/format.mjs';
import {buildQuarters, buildYears, codesFor, detectTemplate, ytdOf} from './lib/fa/series.mjs';
import {peersOf, valuationOf} from './lib/fa/valuation.mjs';
import {MODELS, PLAN, periodsOf, planOf, tableOf, ttmOf} from './lib/fa/statements.mjs';
import {altmanOf, beneishOf, cashOf, dupontOf, growthCheckOf, leverageOf, piotroskiOf, planProgressOf, wcDaysOf} from './lib/fa/quality.mjs';
import {bankKpisOf, bankQuartersOf, roaTreeOf, waterfallOf} from './lib/fa/bank.mjs';
import {blendOf, costOfCapitalOf, fcfeModel, fcffModel, gordonPbModel, historyModel, peersModel, reverseOf, rimModel, stage1GrowthOf, valueDriverPeModel} from './lib/fa/models.mjs';
import {assetQualityOf, markdownOf, risksOf, strengthsOf, summaryOf, vsIntrinsicText, vsPeersText, vsRoeText} from './lib/fa/summary.mjs';

const args = cli();
const SYM = symbolOf(args.positional[0] ?? '');
const REFRESH = args.flag('refresh');
const R = rules();
const sources = [];
const note = (name, r) => { if (r?.url) sources.push({name, url: r.url, fetchedAt: r.fetchedAt ?? null}); return r; };
const r1 = (x) => round(x, 1), r2 = (x) => round(x, 2);

// ------------------------------------------------------------------ price (SSI)

const daysBefore = (date, days) => new Date(new Date(`${date}T00:00:00Z`).getTime() - days * 86400e3).toISOString().slice(0, 10);
const todayIct = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const loadBars = async () => {
  const name = `ssi-daily-${args.opt('date') ?? todayIct}.json`;
  const hit = REFRESH ? null : readCache('fa', SYM, name);
  if (hit?.bars?.length) return hit;
  const {url, bars} = await ssiDaily(SYM, daysBefore(args.opt('date') ?? todayIct, 800));
  const {bars: done, dropped} = finishedBars(bars);
  const rec = {url, fetchedAt: new Date().toISOString(), dropped, bars: done.map((b) => [b.t, b.o, b.h, b.l, b.c, b.v])};
  writeCache('fa', SYM, name, rec);
  return rec;
};
const ssi = await loadBars();
const allBars = ssi.bars.map(([t, o, h, l, c, v]) => ({t, o, h, l, c, v}));
const DATE = args.opt('date') ?? allBars.at(-1)?.t;
if (!DATE) throw new Error(`no SSI bars for ${SYM}`);
const bars = allBars.filter((b) => b.t <= DATE);
const last = bars.at(-1);
if (last?.t !== DATE) console.error(`! ${SYM} has no bar on ${DATE}; the last close is ${last?.t}`);
note('SSI iBoard (nến ngày)', ssi);

const year = bars.slice(-250);
const hiBar = year.reduce((a, b) => (b.h > a.h ? b : a), year[0]);
const loBar = year.reduce((a, b) => (b.l < a.l ? b : a), year[0]);
const price = {
  date: last.t, close: last.c,
  high52: hiBar.h, high52Date: hiBar.t, low52: loBar.l, low52Date: loBar.t,
  fromHighPct: r1((last.c / hiBar.h - 1) * 100), fromLowPct: r1((last.c / loBar.l - 1) * 100),
  _units: 'thousand VND (SSI iBoard, adjusted like the terminal)',
};

// ------------------------------------------------------------------ ratios (VNDirect)

const info = note('VNDirect · hồ sơ', await stockInfo(SYM, {refresh: REFRESH}));
const probe = note('VNDirect · quý gần nhất', await ratioHistory(SYM, `probe-${DATE}`, ['NET_PROFIT_QR'], {size: 8, refresh: REFRESH}));
const latestQ = probe.data.map((r) => r.reportDate).filter((d) => d <= DATE).sort().pop();
if (!latestQ) throw new Error(`${SYM}: VNDirect has no quarterly net profit before ${DATE}`);
const qSet = note(`VNDirect · chỉ số quý kết thúc ${dmy(latestQ)}`, await ratiosOn(SYM, latestQ, {refresh: REFRESH}));
const template = detectTemplate(qSet.data.map((r) => r.ratioCode));
const qHist = note('VNDirect · lịch sử chỉ số quý', await ratioHistory(SYM, `quarterly-${DATE}`, codesFor(template), {size: 6000, refresh: REFRESH}));
const peHist = note('VNDirect · P/E hằng ngày', await ratioHistory(SYM, `pe-daily-${DATE}`, ['PRICE_TO_EARNINGS'], {size: 4000, refresh: REFRESH}));
const pbHist = note('VNDirect · P/B hằng ngày', await ratioHistory(SYM, `pb-daily-${DATE}`, ['PRICE_TO_BOOK'], {size: 4000, refresh: REFRESH}));
const peSeries = seriesOf(peHist.data, 'PRICE_TO_EARNINGS');
const pbSeries = seriesOf(pbHist.data, 'PRICE_TO_BOOK');
const latestDaily = [...peSeries, ...pbSeries].map(([d]) => d).filter((d) => d <= DATE).sort().pop();
const daySet = latestDaily ? note(`VNDirect · chỉ số ngày ${dmy(latestDaily)}`, await ratiosOn(SYM, latestDaily, {refresh: REFRESH})) : {data: []};
const day = byDate(daySet.data)[latestDaily] ?? {};

const allQ = buildQuarters(qHist.data, template, {asOf: DATE, limit: 40});
const quarters = allQ.slice(0, R.history.quarters);
const years = buildYears(allQ, {limit: R.history.years});
const q0 = quarters[0];

// ------------------------------------------------------------------ statements (VNDirect)

const M = MODELS[template];
const qSince = `${Number(DATE.slice(0, 4)) - 6}-01-01`;
const fetchSt = async (kind, mt, rt, since) => note(`VNDirect · BCTC ${kind} (${rt === 'QUARTER' ? 'quý' : rt === 'ANNUAL' ? 'năm' : 'kế hoạch'})`,
  await statements(SYM, `fs-${mt}-${rt}-${DATE}`, mt, rt, {since, refresh: REFRESH}));
const st = {q: {}, a: {}};
for (const [kind, label] of [['is', 'kết quả kinh doanh'], ['bs', 'cân đối kế toán'], ['cf', 'lưu chuyển tiền tệ']]) {
  st.q[kind] = tableOf((await fetchSt(label, M[kind], 'QUARTER', qSince)).data);
  st.a[kind] = tableOf((await fetchSt(label, M[kind], 'ANNUAL', '2014-01-01')).data);
}
const planRaw = await fetchSt('kế hoạch năm', PLAN.model, 'ESTIMATION', `${DATE.slice(0, 4)}-01-01`);
const stQ = periodsOf(st.q, template, {asOf: DATE, limit: 24});
const stY = periodsOf(st.a, template, {asOf: DATE, limit: 9, annual: true});
const ttm = ttmOf(stQ, template, 0);
const ttmPrev = ttmOf(stQ, template, 4);
const plan = planOf(tableOf(planRaw.data), Number(DATE.slice(0, 4)));
// The statement TTM must equal the ratio feed's (they are the same filings): a mismatch is printed, never patched.
if (isNum(ttm?.np) && isNum(q0?.netProfitTtmBn) && Math.abs(ttm.np - q0.netProfitTtmBn) > Math.max(1, Math.abs(q0.netProfitTtmBn) * 0.005)) {
  console.error(`! ${SYM}: statement TTM profit ${ttm.np.toFixed(1)} tỷ ≠ ratio TTM ${q0.netProfitTtmBn.toFixed(1)} tỷ — check .stock-cache/vndirect/${SYM}/fs-*`);
}

// ------------------------------------------------------------------ industry + peers (unchanged from /1)

const industries = tryJson(R.peers.industriesFile);
const group = industries?.groups?.find((g) => g.symbols?.includes(SYM)) ?? null;
let peerSyms = R.peers[template] && template !== 'corporate' ? [...R.peers[template]] : null;
const peerGroup = peerSyms ? R.templates.labels[template] : (group?.name ?? null);
if (!peerSyms && group?.symbols?.length && latestDaily) {
  const mc = note('VNDirect · vốn hóa nhóm ngành', await peersOn(SYM, `peers-mc-${DATE}`, group.symbols.slice(0, 60), latestDaily, ['51003'], {refresh: REFRESH}));
  peerSyms = mc.data.filter((r) => isNum(r.value)).sort((a, b) => b.value - a.value).slice(0, R.peers.icbMax).map((r) => r.code);
}
if (peerSyms && !peerSyms.includes(SYM)) peerSyms.unshift(SYM);
let peers = null;
if (peerSyms?.length && latestDaily) {
  const pd = note('VNDirect · bội số nhóm', await peersOn(SYM, `peers-${DATE}`, peerSyms, latestDaily, ['51006', '51012', '51003'], {refresh: REFRESH}));
  const pq = note('VNDirect · ROE nhóm', await peersOn(SYM, `peers-roe-${latestQ}`, peerSyms, latestQ, ['52002'], {refresh: REFRESH}));
  const members = peerSyms.map((s) => {
    const d = pd.data.filter((r) => r.code === s);
    const q = pq.data.find((r) => r.code === s);
    const v = (code) => d.find((r) => r.ratioCode === code)?.value ?? null;
    return {symbol: s, pe: r2(v('PRICE_TO_EARNINGS')), pb: r2(v('PRICE_TO_BOOK')), roePct: r2(isNum(q?.value) ? q.value * 100 : null), marketCapBn: round(isNum(v('MARKETCAP')) ? v('MARKETCAP') / 1e9 : null, 0)};
  }).filter((m) => m.pe != null || m.pb != null);
  peers = {group: peerGroup, date: latestDaily, roeQuarter: latestQ, ...peersOf(members, SYM)};
}

// ------------------------------------------------------------------ bank extras: CAR (yearly ratio)

let car = null;
if (template === 'bank') {
  const c = note('VNDirect · CAR (năm)', await ratioHistory(SYM, `car-${DATE}`, ['BANK_CAR_AQ'], {size: 12, refresh: REFRESH}));
  const row = c.data.filter((r) => r.reportDate <= DATE && isNum(r.value)).sort((a, b) => (a.reportDate < b.reportDate ? 1 : -1))[0];
  if (row) car = {pct: r2(row.value * 100), date: row.reportDate, _note: 'Hệ số an toàn vốn theo năm, nguồn cập nhật trễ (ngày ghi cạnh số).'};
}

// ------------------------------------------------------------------ cost of capital, quality, models

const shares = q0?.shares ?? null;
const marketCapBn = isNum(shares) ? (shares * price.close * 1000) / 1e9 : null;
const beta = isNum(day.BETA) ? day.BETA : null;
const coc = costOfCapitalOf({betaRaw: beta, ttm, q0: stQ[0], marketCapBn, template, C: R.costOfCapital});

const valuation = valuationOf({
  asOf: DATE, close: price.close, epsTtm: q0?.epsTtm, bvps: q0?.bvps, peSeries, pbSeries, template, roePct: q0?.roePct, peers, quarters, coc,
  vndirect: (() => {
    const avg = (code) => (isNum(day[code]) ? r2(day[code]) : null);
    return {
      date: latestDaily ?? null,
      pe: {m1: avg('PRICE_TO_EARNINGS_AVG_CR_1M'), y1: avg('PRICE_TO_EARNINGS_AVG_CR_1Y'), y3: avg('PRICE_TO_EARNINGS_AVG_CR_3Y'), y5: avg('PRICE_TO_EARNINGS_AVG_CR_5Y')},
      pb: {m1: avg('PRICE_TO_BOOK_AVG_CR_1M'), y1: avg('PRICE_TO_BOOK_AVG_CR_1Y'), y3: avg('PRICE_TO_BOOK_AVG_CR_3Y'), y5: avg('PRICE_TO_BOOK_AVG_CR_5Y')},
    };
  })(),
});

const skew = valuation.pe.ttmSkew ?? null;
const npTtmBn = q0?.netProfitTtmBn ?? ttm?.np ?? null;
const npNormBn = skew ? skew.normalizedTtmBn : npTtmBn;
// ROE the models run on: the LOWER of today's (normalised) ROE and the median of the last five fiscal years' ROE (≥ 3
// years) — a cyclical at the top of its cycle (HPG 2026: ROE 19,9% vs a 5-year median near 11%) must not be valued as if
// the peak lasted; a franchise whose ROE fell (VCB) keeps today's lower figure.
const roeNow = valuation.justifiedPb?.normalized?.roePct ?? q0?.roePct ?? null;
const roeYears = [...years].sort((a, b) => b.year - a.year).slice(0, 5).filter((y) => isNum(y.roePct));
const roeMedian5y = roeYears.length >= 3 ? (() => { const s = roeYears.map((y) => y.roePct).sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; })() : null;
const roeUsed = isNum(roeNow) && isNum(roeMedian5y) ? Math.min(roeNow, roeMedian5y) : roeNow;
const roeBasis = isNum(roeMedian5y) && isNum(roeNow) && roeMedian5y < roeNow - 0.05 ? 'median5y' : valuation.justifiedPb?.normalized ? 'normalized' : 'ttm';
// EPS consistent with that ROE: on the sustainable basis, ROE × book (a cyclical's peak EPS would undo the point).
const epsNow = skew?.normalizedEpsTtm ?? q0?.epsTtm ?? null;
const epsUsed = roeBasis === 'median5y' && isNum(q0?.bvps) && isNum(epsNow) ? Math.min(epsNow, (roeUsed / 100) * q0.bvps) : epsNow;


const quality = template === 'corporate' ? {
  dupont: dupontOf(ttm, stQ), piotroski: piotroskiOf(stY), altman: altmanOf(stQ[0], ttm), beneish: beneishOf(stY),
  cash: cashOf(stY, ttm, stQ), workingCapital: wcDaysOf(ttm, stQ), leverage: leverageOf(ttm, stQ[0]), growth: growthCheckOf(stQ, ttm, ttmPrev),
} : null;
const bank = template === 'bank' ? {waterfall: waterfallOf(ttm, ttmPrev), kpis: bankKpisOf(ttm, ttmPrev, stQ), roaTree: roaTreeOf(ttm, stQ), quarters: bankQuartersOf(stQ), car} : null;
const planProgress = planProgressOf(plan, stQ);

const reinvestPct = quality?.cash?.reinvestmentRate3yPct ?? null;
const g = stage1GrowthOf({roePct: roeUsed, reinvestRatePct: reinvestPct, cagr3yPct: q0?.netProfit3yCagrPct ?? null, capPct: R.costOfCapital.stage1GrowthCapPct});
const nopatRate = (() => {
  const ys = stY.slice(0, 3).filter((y) => isNum(y.ebitCore) && isNum(y.reinvestment));
  const nopat = ys.reduce((s, y) => s + y.ebitCore * (1 - (y.taxRate ?? 0.2)), 0);
  return ys.length === 3 && nopat > 0 ? (ys.reduce((s, y) => s + y.reinvestment, 0) / nopat) * 100 : null;
})();
const primary = R.templates.primaryMultiple[template] ?? 'pe';
const models = [];
if (template === 'corporate') {
  models.push(fcfeModel({npNormBn, reinvestRatePct: reinvestPct, g1Pct: g.g1Pct, coc, shares}));
  models.push(fcffModel({nopatBn: isNum(ttm?.ebitCore) ? ttm.ebitCore * (1 - (ttm.taxRate ?? 0.2)) * (isNum(npNormBn) && isNum(npTtmBn) && npTtmBn > 0 ? npNormBn / npTtmBn : 1) : null,
    reinvestRatePct: nopatRate, g1Pct: g.g1Pct, coc, netDebtBn: stQ[0]?.netDebt, nciBn: stQ[0]?.nci, shares}));
}
models.push(rimModel({bvps: q0?.bvps, roePct: roeUsed, payoutPct: q0?.payoutTtmPct, coc}));
models.push(gordonPbModel({bvps: q0?.bvps, roePct: roeUsed, coc}));
models.push(valueDriverPeModel({eps: epsUsed, roePct: roeUsed, coc}));
models.push(peersModel({peers, self: SYM, primary, eps: epsUsed, bvps: q0?.bvps, roePct: roeUsed, minR2: R.models.peerFitMinR2}));
models.push(historyModel({valuation, primary}));
const W = R.models.weights[template] ?? R.models.weights.corporate;
for (const m of models) m.weightPct = W[m.key] ?? 0;
const range = blendOf(models, W, price.close);
const fcfeArgs = template === 'corporate' && npNormBn > 0 && isNum(reinvestPct) && reinvestPct < 100
  ? {e0: npNormBn, payout: 1 - Math.min(Math.max(reinvestPct, 0), 100) / 100, n: coc.stage1Years, r: coc.costOfEquityPct, gT: coc.terminalGrowthPct, roeT: coc.costOfEquityPct + coc.terminalRoeSpreadPts, shares}
  : null;
valuation.costOfCapital = coc;
valuation.roe = {ttmPct: r2(q0?.roePct), normalizedPct: r2(valuation.justifiedPb?.normalized?.roePct ?? null), median5yPct: r2(roeMedian5y),
  years: roeYears.map((y) => ({year: y.year, roePct: r2(y.roePct)})), usedPct: r2(roeUsed), basis: roeBasis,
  _note: 'ROE dùng cho định giá = thấp hơn giữa ROE hiện tại (bỏ quý đột biến nếu có) và trung vị ROE 5 năm gần nhất.'};
// When the sustainable ROE is lower than today's, the "vs ROE" reading is taken on it (the conservative reading).
if (roeBasis === 'median5y' && valuation.verdict?.vsRoe) {
  const jpS = models.find((m) => m.key === 'gordonPb');
  const pbNow = valuation.pb.current;
  if (jpS?.applicable && isNum(jpS.multiple) && jpS.multiple > 0 && isNum(pbNow)) {
    const diff = (pbNow / jpS.multiple - 1) * 100, W = R.valuation.vsRoe;
    Object.assign(valuation.verdict.vsRoe, {zone: Math.abs(diff) <= W.nearPct ? W.words.near : diff < 0 ? W.words.low : W.words.high, diffPct: r2(diff),
      basis: 'sustainable', pbJustifiedUsed: r2(jpS.multiple), roeSustainablePct: r2(roeUsed), roeMedian5yPct: r2(roeMedian5y)});
  }
}
valuation.growth = g;
valuation.models = models;
valuation.range = range;
valuation.reverse = reverseOf({template, price: price.close, fcfeArgs, bvps: q0?.bvps, coc});

// ------------------------------------------------------------------ assemble

const pick = (q, keys) => Object.fromEntries(keys.map((k) => [k, typeof q?.[k] === 'number' ? r2(q[k]) : q?.[k] ?? null]));
const bankKeys = ['nimPct', 'nplPct', 'coveragePct', 'creditCostPct', 'overduePct', 'ldrPct', 'loanGrowthYoYPct', 'nonInterestIncomePct', 'feeIncomePct', 'depositToAssetPct'];
const corpKeys = ['grossMarginPct', 'grossMarginTtmPct', 'ebitMarginTtmPct', 'ebitdaMarginTtmPct', 'debtToEquity', 'netCashToEquityPct', 'currentRatio', 'quickRatio', 'interestCoverage', 'roicPct', 'cfoToSalesTtmPct', 'cashConversionDays'];
const secKeys = ['marginLoansToEquityPct', 'fvtplAfsToEquityPct', 'htmToEquityPct', 'grossMarginPct', 'debtToEquity', 'currentRatio'];
const insKeys = ['combinedRatioPct', 'grossMarginPct', 'debtToEquity'];
const tplKeys = {bank: bankKeys, corporate: corpKeys, securities: secKeys, insurance: insKeys}[template] ?? [];
const roeHist = quarters.slice(0, 12).map((q) => q.roePct).filter(isNum);

const roundDeep = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v : r2(v)) : Array.isArray(v) ? v.map(roundDeep)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, roundDeep(x)])) : v);

// The statements kept in the json: the lines the analysis read, per template (tỷ đồng).
const ST_KEYS = {
  corporate: ['revenue', 'grossProfit', 'selling', 'admin', 'ebitCore', 'ebit', 'ebitda', 'interestExpense', 'pbt', 'taxRate', 'np', 'da', 'cfo', 'capex', 'netCapex', 'dWC',
    'reinvestment', 'netBorrow', 'fcfe', 'fcfeNormalized', 'fcff', 'fcffNormalized', 'dividendsPaid', 'cash', 'stInvest', 'debt', 'netDebt', 'receivables', 'inventory',
    'payables', 'totalAssets', 'equityParent', 'nci'],
  bank: ['toi', 'nii', 'interestIncome', 'interestExpense', 'netFee', 'fx', 'tradingSecurities', 'opex', 'ppop', 'provisions', 'pbt', 'np', 'loans', 'deposits', 'papers', 'totalAssets', 'equityParent'],
  securities: ['brokerage', 'lendingIncome', 'fvtplGain', 'fvtplLoss', 'pbt', 'np', 'marginLoans', 'totalAssets', 'equityParent'],
  insurance: ['premium', 'netPremium', 'claims', 'finIncome', 'pbt', 'np', 'stInvest', 'ltInvest', 'totalAssets', 'equityParent'],
}[template];
const stRow = (p) => (p ? {period: p.period, fiscalDate: p.fiscalDate, ...(p.quarters ? {quarters: p.quarters} : {}), ...Object.fromEntries(ST_KEYS.map((k) => [k, r2(p[k])]))} : null);

const fa = {
  schema: 'stock-fa/2',
  method: R.method,
  symbol: SYM,
  asOf: DATE,
  generatedAt: new Date().toISOString(),
  sources,
  profile: {
    name: info.row?.companyName?.trim() ?? SYM,
    shortName: info.row?.shortName?.trim() ?? null,
    exchange: info.row?.floor ?? null,
    index: info.row?.indexCode ?? null,
    listedDate: info.row?.listedDate ?? null,
    industry: group?.name ?? R.templates.labels[template],
    icbCode: group?.code ?? null,
    template,
    templateLabel: R.templates.labels[template],
    sharesOutstanding: shares,
    marketCapBn: round(marketCapBn, 0),
    marketCapVndirectBn: isNum(day.MARKETCAP) ? round(day.MARKETCAP / 1e9, 0) : null,
    freeFloatPct: r2(q0?.freeFloatPct),
    stateOwnershipPct: r2(q0?.statePct),
    foreignOwnershipPct: r2(q0?.foreignPct),
    beta: r2(beta),
  },
  price,
  latestQuarter: q0?.period ?? null,
  latestQuarterDate: q0?.fiscalDate ?? null,
  quarters: roundDeep(quarters),
  years: roundDeep(years),
  statements: {
    unit: 'tỷ đồng', template, models: M,
    ttm: stRow(ttm), ttmPrev: stRow(ttmPrev),
    quarters: stQ.slice(0, 8).map(stRow),
    years: stY.slice(0, 8).map(stRow),
  },
  profitability: {
    roePct: r2(q0?.roePct), roaPct: r2(q0?.roaPct), netMarginTtmPct: r2(q0?.netMarginTtmPct),
    roe3yAvgPct: roeHist.length ? r2(roeHist.reduce((a, b) => a + b, 0) / roeHist.length) : null,
    leverage: r2(q0?.leverage), equityToAssetPct: r2(q0?.equityToAssetPct),
    ...pick(q0, tplKeys),
    ...(template === 'bank' ? {cirPct: bank?.kpis?.cirPct ?? null, carPct: car?.pct ?? null, carDate: car?.date ?? null} : {}),
  },
  growth: {
    revenueYoYPct: r2(q0?.revenueYoYPct), revenueTtmYoYPct: r2(q0?.revenueTtmYoYPct),
    netProfitYoYPct: r2(q0?.netProfitYoYPct), netProfitTtmYoYPct: r2(q0?.netProfitTtmYoYPct),
    netProfit3yCagrPct: r2(q0?.netProfit3yCagrPct), netProfitTtm3yAgoBn: r2(q0?.netProfitTtm3yAgoBn),
    netProfit3yAvgGrowthVndirectPct: r2(q0?.netProfit3yAvgGrowthVndirectPct), epsTtmAdj: round(q0?.epsTtmAdj, 0),
    ...(template === 'bank' ? {loanGrowthYoYPct: r2(q0?.loanGrowthYoYPct), operatingIncomeTtmYoYPct: r2(q0?.operatingIncomeTtmYoYPct)} : {}),
    ytd: roundDeep(ytdOf(allQ, byDate(qHist.data))),
    plan: planProgress ? roundDeep(planProgress) : null,
  },
  quality: quality ? roundDeep(quality) : null,
  bank: bank ? roundDeep(bank) : null,
  valuation: roundDeep(valuation),
  dividends: (() => {
    const paid = q0?.dividendPaidTtmBn;
    const own = isNum(paid) && paid > 0 && marketCapBn > 0 ? (paid / marketCapBn) * 100 : null;
    const vnd = isNum(day.DIVIDEND_YIELD) ? day.DIVIDEND_YIELD * 100 : null;
    return {
      yieldPct: r2(own ?? vnd), yieldDate: own != null ? DATE : latestDaily ?? null, yieldBasis: own != null ? 'session-close' : 'vndirect',
      yieldPctVndirect: r2(vnd), yieldDateVndirect: latestDaily ?? null,
      payoutPct: r2(q0?.payoutTtmPct),
      paidTtmBn: round(paid, 0),
    };
  })(),
  strengths: [],
  risks: [],
  summary: null,
};
// The verdict sentences ride along in the json, so a reader (the stock-video scaffold, another agent) quotes the same words.
if (fa.valuation.verdict?.vsRoe) fa.valuation.verdict.vsRoe.text = vsRoeText(fa.valuation);
if (fa.valuation.verdict?.vsPeers) fa.valuation.verdict.vsPeers.text = vsPeersText(fa.valuation);
if (fa.valuation.range) {
  fa.valuation.verdict = fa.valuation.verdict ?? {};
  fa.valuation.verdict.vsIntrinsic = {zone: fa.valuation.range.zone, gapPct: fa.valuation.range.gapPct, base: fa.valuation.range.base,
    lo: fa.valuation.range.lo, hi: fa.valuation.range.hi, text: vsIntrinsicText(fa)};
}
const aq = assetQualityOf(fa);
if (aq) fa.assetQuality = aq;
fa.strengths = strengthsOf(fa);
fa.risks = risksOf(fa);
fa.summary = summaryOf(fa);

const hits = lint(fa);
if (hits.length) {
  console.error(`✗ lint: ${hits.length} forbidden phrase(s) in fa.json`);
  for (const h of hits) console.error(`  ${h.path}: "${h.word}" in "${h.text}"`);
  process.exitCode = 1;
}
const md = markdownOf(fa);
const mdHits = lint({md: md.replace(R.disclaimer, '')});
if (mdHits.length) {
  console.error(`✗ lint: ${mdHits.length} forbidden phrase(s) in fa.md`);
  for (const h of mdHits) console.error(`  "${h.word}" in "${h.text}"`);
  process.exitCode = 1;
}
const out = writeOutput(SYM, DATE, 'fa', fa, md);
console.log(`${SYM} ${DATE} · ${fa.profile.templateLabel} · quý ${fa.latestQuarter} · ${out.json}`);
console.log(fa.summary.text);
if (args.flag('print')) console.log('\n' + md);
