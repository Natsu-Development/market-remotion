#!/usr/bin/env node
/**
 * Fundamental analysis of one stock: CANSLIM scorecard + valuation (P/E, P/B, ROE, ROA … against the stock's own
 * history and its peers) → content/stocks/<SYM>/<DATE>/fa.json (schema "stock-fa/1") + fa.md.
 *
 *   node scripts/stock/fa.mjs VCB                 last finished session
 *   node scripts/stock/fa.mjs VCB --date=2026-11-30
 *   node scripts/stock/fa.mjs VCB --refresh       refetch every VNDirect/SSI response over the cache
 *   node scripts/stock/fa.mjs VCB --print         also print fa.md
 *
 * Data: VNDirect finfo (fundamentals, daily P/E and P/B since 2017-12; scripts/stock/lib/vndirect.mjs), SSI iBoard daily
 * bars (the session close, 52-week high/low, up/down volume — the same bars the terminal's averages use), the terminal's
 * RS from the session's cached universe (.review-cache/<DATE>-universe.json, read only) and the market-review state
 * (content/review-daily.facts.json / review-weekly.facts.json, read only). Never POSTs anywhere.
 * Rules and assumptions: .claude/skills/fundamental-analysis/rules.json.
 */
import {existsSync, readdirSync} from 'node:fs';
import {cli, finishedBars, ssiDaily, tryJson} from '../review/lib/common.mjs';
import {abs, readCache, symbolOf, writeCache, writeOutput} from './lib/store.mjs';
import {byDate, peersOn, ratioHistory, ratiosOn, seriesOf, stockInfo} from './lib/vndirect.mjs';
import {dmy, isNum, lint, round, rules} from './lib/fa/format.mjs';
import {buildQuarters, buildYears, codesFor, detectTemplate, ytdOf} from './lib/fa/series.mjs';
import {canslimOf} from './lib/fa/canslim.mjs';
import {peersOf, valuationOf} from './lib/fa/valuation.mjs';
import {assetQualityOf, markdownOf, risksOf, strengthsOf, summaryOf, vsPeersText, vsRoeText} from './lib/fa/summary.mjs';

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
const udN = R.canslim.S.sessions;
let upVol = 0, downVol = 0;
for (let i = Math.max(1, bars.length - udN); i < bars.length; i++) {
  if (bars[i].c > bars[i - 1].c) upVol += bars[i].v;
  else if (bars[i].c < bars[i - 1].c) downVol += bars[i].v;
}
const volume = {sessions: udN, upVolume: upVol, downVolume: downVol, udRatio: downVol > 0 ? upVol / downVol : null};

// ------------------------------------------------------------------ fundamentals (VNDirect)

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

// ------------------------------------------------------------------ industry + peers

const industries = tryJson(R.peers.industriesFile);
const group = industries?.groups?.find((g) => g.symbols?.includes(SYM)) ?? null;
let peerSyms = R.peers[template] && template !== 'corporate' ? [...R.peers[template]] : null;
let peerGroup = peerSyms ? R.templates.labels[template] : (group?.name ?? null);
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

// ------------------------------------------------------------------ RS (terminal) + market (market-review)

const universeFile = (() => {
  const want = `.review-cache/${DATE}-universe.json`;
  if (existsSync(abs(want))) return want;
  const dir = abs('.review-cache');
  if (!existsSync(dir)) return null;
  const hits = readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}-universe\.json$/.test(f) && f.slice(0, 10) <= DATE).sort();
  return hits.length ? `.review-cache/${hits.at(-1)}` : null;
})();
const uni = universeFile ? tryJson(universeFile) : null;
const rsRow = uni?.stocks?.find((s) => s.symbol === SYM) ?? null;
const rs = rsRow ? {rs_1m: rsRow.rs_1m, rs_3m: rsRow.rs_3m, rs_6m: rsRow.rs_6m, rs_9m: rsRow.rs_9m, rs_52w: rsRow.rs_52w, _source: universeFile, close: rsRow.current_price} : null;
if (rs) sources.push({name: 'VN Trading Terminal · RS (cache của phiên)', url: null, fetchedAt: uni.cachedAt ?? null, file: universeFile});

const market = (() => {
  const packs = [R.market.dailyFacts, R.market.weeklyFacts].map((f) => ({f, j: tryJson(f)})).filter((x) => x.j?.state?.status && x.j.asOf && x.j.asOf <= DATE);
  packs.sort((a, b) => (a.j.asOf < b.j.asOf ? 1 : a.j.asOf > b.j.asOf ? -1 : 0));
  const hit = packs[0];
  if (!hit) return null;
  const s = hit.j.state;
  return {status: s.status, label: s.label, since: s.since ?? null, sinceDm: s.sinceDm ?? null, rallyDay: s.rallyDay ?? null,
    ddCount: hit.j.distribution?.count ?? null, asOf: hit.j.asOf, source: hit.f};
})();
if (market) sources.push({name: 'Trạng thái thị trường của kênh (phiên phân phối, FTD)', url: null, fetchedAt: null, file: market.source, asOf: market.asOf});

// ------------------------------------------------------------------ assemble

const canslim = canslimOf({quarters, price, volume, rs, market, revenueLabel: template === 'bank' ? 'Thu nhập hoạt động' : 'Doanh thu'});
const avg = (code) => (isNum(day[code]) ? r2(day[code]) : null);
const valuation = valuationOf({
  asOf: DATE, close: price.close, epsTtm: q0?.epsTtm, bvps: q0?.bvps, peSeries, pbSeries, template, roePct: q0?.roePct, peers, quarters,
  vndirect: {
    date: latestDaily ?? null,
    pe: {m1: avg('PRICE_TO_EARNINGS_AVG_CR_1M'), y1: avg('PRICE_TO_EARNINGS_AVG_CR_1Y'), y3: avg('PRICE_TO_EARNINGS_AVG_CR_3Y'), y5: avg('PRICE_TO_EARNINGS_AVG_CR_5Y')},
    pb: {m1: avg('PRICE_TO_BOOK_AVG_CR_1M'), y1: avg('PRICE_TO_BOOK_AVG_CR_1Y'), y3: avg('PRICE_TO_BOOK_AVG_CR_3Y'), y5: avg('PRICE_TO_BOOK_AVG_CR_5Y')},
  },
});

const pick = (q, keys) => Object.fromEntries(keys.map((k) => [k, typeof q?.[k] === 'number' ? r2(q[k]) : q?.[k] ?? null]));
const bankKeys = ['nimPct', 'nplPct', 'coveragePct', 'creditCostPct', 'overduePct', 'ldrPct', 'loanGrowthYoYPct', 'nonInterestIncomePct', 'feeIncomePct', 'depositToAssetPct'];
const corpKeys = ['grossMarginPct', 'grossMarginTtmPct', 'ebitMarginTtmPct', 'ebitdaMarginTtmPct', 'debtToEquity', 'netCashToEquityPct', 'currentRatio', 'quickRatio', 'interestCoverage', 'roicPct', 'cfoToSalesTtmPct', 'cashConversionDays'];
const secKeys = ['marginLoansToEquityPct', 'fvtplAfsToEquityPct', 'htmToEquityPct', 'grossMarginPct', 'debtToEquity', 'currentRatio'];
const insKeys = ['combinedRatioPct', 'grossMarginPct', 'debtToEquity'];
const tplKeys = {bank: bankKeys, corporate: corpKeys, securities: secKeys, insurance: insKeys}[template] ?? [];
const roeHist = quarters.slice(0, 12).map((q) => q.roePct).filter(isNum);

const roundDeep = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v : r2(v)) : Array.isArray(v) ? v.map(roundDeep)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, roundDeep(x)])) : v);

const fa = {
  schema: 'stock-fa/1',
  method: R.method,
  symbol: SYM,
  asOf: DATE,
  generatedAt: new Date().toISOString(),
  sources,
  profile: {
    name: info.row?.companyName?.trim() ?? SYM,
    shortName: info.row?.shortName?.trim() ?? null,
    exchange: info.row?.floor ?? rsRow?.exchange ?? null,
    index: info.row?.indexCode ?? null,
    listedDate: info.row?.listedDate ?? null,
    industry: group?.name ?? R.templates.labels[template],
    icbCode: group?.code ?? null,
    template,
    templateLabel: R.templates.labels[template],
    sharesOutstanding: q0?.shares ?? null,
    marketCapBn: isNum(q0?.shares) ? round((q0.shares * price.close * 1000) / 1e9, 0) : null,
    marketCapVndirectBn: isNum(day.MARKETCAP) ? round(day.MARKETCAP / 1e9, 0) : null,
    freeFloatPct: r2(q0?.freeFloatPct),
    stateOwnershipPct: r2(q0?.statePct),
    foreignOwnershipPct: r2(q0?.foreignPct),
    beta: avg('BETA'),
  },
  price,
  latestQuarter: q0?.period ?? null,
  latestQuarterDate: q0?.fiscalDate ?? null,
  quarters: roundDeep(quarters),
  years: roundDeep(years),
  profitability: {
    roePct: r2(q0?.roePct), roaPct: r2(q0?.roaPct), netMarginTtmPct: r2(q0?.netMarginTtmPct),
    roe3yAvgPct: roeHist.length ? r2(roeHist.reduce((a, b) => a + b, 0) / roeHist.length) : null,
    leverage: r2(q0?.leverage), equityToAssetPct: r2(q0?.equityToAssetPct),
    ...pick(q0, tplKeys),
    ...(template === 'bank' ? {cirPct: null, _cirPct: 'Not exposed by VNDirect ratios; CASA and CAR neither.'} : {}),
  },
  growth: {
    revenueYoYPct: r2(q0?.revenueYoYPct), revenueTtmYoYPct: r2(q0?.revenueTtmYoYPct),
    netProfitYoYPct: r2(q0?.netProfitYoYPct), netProfitTtmYoYPct: r2(q0?.netProfitTtmYoYPct),
    netProfit3yCagrPct: r2(q0?.netProfit3yCagrPct), netProfitTtm3yAgoBn: r2(q0?.netProfitTtm3yAgoBn),
    netProfit3yAvgGrowthVndirectPct: r2(q0?.netProfit3yAvgGrowthVndirectPct), epsTtmAdj: round(q0?.epsTtmAdj, 0),
    ...(template === 'bank' ? {loanGrowthYoYPct: r2(q0?.loanGrowthYoYPct), operatingIncomeTtmYoYPct: r2(q0?.operatingIncomeTtmYoYPct)} : {}),
    ytd: roundDeep(ytdOf(allQ, byDate(qHist.data))),
  },
  canslim: roundDeep(canslim),
  valuation: roundDeep(valuation),
  // Yield at the SESSION close (cash paid in 4 quarters / market cap at the close), like every other multiple of the
  // report; VNDirect's own figure is of its last daily row (review 2026-12-01: 1,83% of 27/11 beside the 30/11 cap).
  dividends: (() => {
    const mc = isNum(q0?.shares) ? (q0.shares * price.close * 1000) / 1e9 : null;
    const paid = q0?.dividendPaidTtmBn;
    const own = isNum(paid) && paid > 0 && mc > 0 ? (paid / mc) * 100 : null;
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
  process.exitCode = 1;
}
const out = writeOutput(SYM, DATE, 'fa', fa, md);
console.log(`${SYM} ${DATE} · ${fa.profile.templateLabel} · quý ${fa.latestQuarter} · ${out.json}`);
console.log(fa.summary.text);
if (args.flag('print')) console.log('\n' + md);
