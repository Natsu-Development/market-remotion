#!/usr/bin/env node
/**
 * stock-video scaffold — ONE stock, technical + fundamental, one reel (user 2026-11-30: "After done 2 skills above, combine
 * it together to make the video with the stock: VCB (TA & FA)").
 *
 *   node scripts/stock/scaffold.mjs <SYM> [--date=YYYY-MM-DD] [--fresh] [--out=<reel.json>]
 *
 * Reads
 *   content/stocks/<SYM>/<DATE>/ta.json   technical-analysis skill (price action per timeframe, Wyckoff, MTF synthesis)
 *   content/stocks/<SYM>/<DATE>/fa.json   fundamental-analysis skill (stock-fa/2: statements, quality, valuation by method)
 *   public/shots/stocks/<sym>/<DATE>/<sym>-fireant-{m,w,d}.png + .calib.json + .ma.json + .bars.json (scripts/stock/shots.mjs)
 *   content/review-daily.facts.json       the channel's market state and the weekly list's group of the stock
 * Writes
 *   content/stock-video.json              the reel (composition StockVideo): scenes, beats (headlines), visuals with marks
 *                                         and per-beat camera — narration left for the ONE writer (video.brief.md)
 *   content/stock-video.facts.json        every number a headline, a mark or a panel may show, rounded as shown
 *   content/stocks/<SYM>/<DATE>/video.brief.md   the writer's brief, scene by scene
 *
 * A re-scaffold of the same symbol and session keeps the narration (and the beats' atSentence) of every scene whose id
 * did not change, unless --fresh. Exit 2 = an input is missing.
 *
 * Story (vox-director hook → payoff; stock-video/2, user 2026-12-01/02: TA follows Wyckoff, patterns, cycles and price
 * action on each timeframe, drawn and named on the chart; FA is the analyst's valuation, CANSLIM removed):
 *   hook       the close and the one strange fact of the first frame, a question the reel answers at the end
 *   wyckoff    the whole Wyckoff cycle drawn (panel `wyckoff`), the stock's phase lit on each timeframe
 *   month      FireAnt monthly: the multi-year trend vs the monthly MA50, then the monthly Wyckoff range, phases, events
 *   week       FireAnt weekly: the Wyckoff range, creek/ice, phase lines, every event (SC, AR …) with its price, today's phase
 *   day        FireAnt daily: price action (MA50/MA200, trendline, nearest levels, last candle), then the daily Wyckoff
 *   patterns   the backtested chart pattern (confirmation and invalidation levels, no target) and the time cycle
 *   earnings   net profit per quarter and its growth on the same quarter a year before
 *   bridge     where the profit goes (panel `waterfall`): a company's cash bridge to FCFE, a bank's income bridge
 *   quality    the health scorecard that replaced CANSLIM (Piotroski/Altman/Beneish/cash for a company; CIR/risk for a bank)
 *   valuation  intrinsic value by method (panel `football`): ranges, the own-history band, the blend, the price
 *   scenario   if … then at the technical levels, then the two roles
 *   outro
 */
import {existsSync, readFileSync} from 'node:fs';
import {ROOT, abs, cli, die, readJson, round, tryJson, writeJson} from '../review/lib/common.mjs';
import {rules as reviewRules} from '../review/lib/common.mjs';
import {loadRules} from '../lib/rules.mjs';
import {targetWords} from '../lib/roles.mjs';
import {plateRoom} from '../review/lib/plate-room.mjs';
import {readOutput, stockDir, symbolOf} from './lib/store.mjs';
import {writeFileSync, mkdirSync} from 'node:fs';
import {dirname} from 'node:path';

const {opt, flag, positional} = cli();
const SYM = symbolOf(positional[0] ?? die('usage: node scripts/stock/scaffold.mjs <SYM> [--date=YYYY-MM-DD] [--fresh]'));
const sym = SYM.toLowerCase();
const RULES = '.claude/skills/stock-video/rules.json';
const R = loadRules(ROOT, {path: RULES});
const MR = reviewRules();
// --out=<file>: scaffold into another file (a second stock while the registered reel is still being voiced, a test run);
// its fact pack sits beside it. The composition StockVideo always plays content/stock-video.json.
const CONTENT = opt('out') ?? 'content/stock-video.json';
const FACTS = CONTENT.replace(/\.json$/, '.facts.json');

const ta = (() => {
  const d = opt('date');
  return d ? readOutput(SYM, 'ta', d) : readOutput(SYM, 'ta');
})() ?? die(`no technical analysis for ${SYM} — run node scripts/stock/ta.mjs ${SYM}`);
const DATE = opt('date') ?? ta.asOf;
const fa = readOutput(SYM, 'fa', DATE) ?? die(`no fundamental analysis for ${SYM} on ${DATE} — run node scripts/stock/fa.mjs ${SYM} --date=${DATE}`);
const yymmdd = DATE.slice(2).replace(/-/g, '');
const idOf = (role, n = null) => `sv-${sym}-${yymmdd}-${role}${n ? `-${n}` : ''}`;

// ------------------------------------------------------------------ numbers as they are printed

const vi = (v, dp = 2) => (v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toFixed(dp).replace('.', ','));
const signed = (v, dp = 2) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${vi(Math.abs(v), dp)}`);
const pct = (v, dp = 2) => `${signed(v, dp)}%`;
const thousands = (v) => String(Math.round(Number(v))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dm = (t) => `${Number(t.slice(8, 10))}/${Number(t.slice(5, 7))}`;
const mY = (t) => `${Number(t.slice(5, 7))}/${t.slice(0, 4)}`;
/** Every figure the reel prints goes through here once, so the fact pack holds it at the precision it is shown. */
const shown = new Map();
const keep = (key, value, dp = 2) => {
  if (value == null || !Number.isFinite(Number(value))) return value;
  const v = round(Number(value), dp);
  shown.set(key, v);
  return v;
};

// ------------------------------------------------------------------ photos (scripts/stock/shots.mjs)

const STOCK = MR.shots.fireantStock;
const SHOT_DIR = `shots/stocks/${sym}/${DATE}`;
const photo = (key) => {
  const rel = `${SHOT_DIR}/${sym}-fireant-${key}.png`;
  if (!existsSync(abs(`public/${rel}`))) return null;
  const base = `public/${rel.replace(/\.png$/, '')}`;
  const side = tryJson(`${base}.json`) ?? {};
  const [W, H] = side.pixels ?? [1080, 868];
  const calib = tryJson(`${base}.calib.json`);
  const ma = tryJson(`${base}.ma.json`);
  const bars = tryJson(`${base}.bars.json`) ?? [];
  // The calibration matched its candles from first_bar to last_bar: index i of `vis` is the i-th candle on the photo.
  const vis = calib ? bars.filter((b) => b.t >= calib.first_bar && b.t <= calib.last_bar) : [];
  if (calib && vis.length !== calib.n) console.warn(`  ${key}: ${vis.length} bars between ${calib.first_bar} and ${calib.last_bar}, calibration has ${calib.n}`);
  const x = (i) => (calib.last_x - calib.d * (calib.n - 1 - i)) / W;
  /** The candle holding `t` (the last one that starts on or before it). */
  const indexOf = (t) => {
    let k = -1;
    for (let i = 0; i < vis.length; i++) if (vis[i].t <= t) k = i;
    return k;
  };
  const xOf = (t) => {
    const i = indexOf(t);
    return i < 0 ? null : x(i);
  };
  const y = (price) => (calib.a + calib.b * price) / H;
  const lastI = vis.length - 1;
  return {key, rel, W, H, side, calib, ma, bars, vis, x, xOf, y, indexOf, lastI};
};
const need = (p, key) => p ?? die(`missing photo public/${SHOT_DIR}/${sym}-fireant-${key}.png — run node scripts/stock/shots.mjs ${SYM} --date=${DATE}`);
const PM = need(photo('m'), 'm');
const PW = need(photo('w'), 'w');
const PD = need(photo('d'), 'd');
for (const p of [PM, PW, PD]) if (!p.calib) die(`no calibration for public/${p.rel} — rerun node scripts/stock/shots.mjs ${SYM} --calib-only`);

const fireMa = (p) => ({ma50: p.ma?.ma?.ma50?.value ?? null, ma200: p.ma?.ma?.ma200?.value ?? null, path50: p.ma?.ma?.ma50?.path ?? null, path200: p.ma?.ma?.ma200?.path ?? null});
const FMA = {m: fireMa(PM), w: fireMa(PW), d: fireMa(PD)};

const crop = STOCK.cropRect;
/** FireAnt's legend rows that sit inside the crop, and the tab's fixed masks (MACD legend, logo, gear). */
const masksOf = (p) => {
  const rows = (p.ma?.legendRows ?? []).filter((r) => r.y1 > crop.y);
  const out = rows.map((r) => ({x: round(Math.max(crop.x, r.x0 - 0.004), 4), y: round(Math.max(crop.y, r.y0 - 0.006), 4), w: round(Math.min(crop.x + crop.w, r.x1 + 0.006) - Math.max(crop.x, r.x0 - 0.004), 4), h: round(r.y1 - r.y0 + 0.012, 4)}));
  if (rows.length) out.push({x: round(crop.x + 0.002, 4), y: round(rows.at(-1).y1 + 0.002, 4), w: 0.04, h: 0.038});
  return [...out, ...(STOCK.fixedMasks ?? [])];
};
const imageOf = (p, extra) => ({type: 'image', src: p.rel, source: 'fireant.vn', fit: 'contain', crop, masks: masksOf(p), maskColor: MR.shots.maskColor ?? '#161921', ...extra});
const roomOf = (p) => plateRoom({photo: {W: p.W, H: p.H, calib: p.calib}, bars: p.vis, unit: 1, crop, volumeBand: MR.shots.fireantDaily?.volumeBand ?? 0.3});
const clamp01 = (v) => round(Math.max(0.005, Math.min(0.995, v)), 4);
const centre = {x: round(crop.x + crop.w / 2, 4), y: round(crop.y + crop.h * 0.36, 4)};

// Marks, in the photo's fractions. Labels are placed near their mark and moved into free room by plateRoom.
const hline = (p, price, accent, beat, until) => ({kind: 'hline', y: clamp01(p.y(price)), accent, beat, ...(until != null ? {until} : {})});
/** A level whose words ride its own line (plateRoom keeps the plate on the line: an edge, else along it where it is free). */
const level = (p, price, text, accent, beat, until) => ({...hline(p, price, accent, beat, until), label: text, labelSide: 'left'});
const label = (x, yy, text, accent, beat, until) => ({kind: 'label', x: clamp01(x), y: clamp01(yy), text, accent, beat, ...(until != null ? {until} : {})});
const circle = (p, t, price, accent, beat, until) => {
  const x = p.xOf(t);
  return x == null ? null : {kind: 'circle', x: clamp01(x), y: clamp01(p.y(price)), r: round(Math.min(0.016, (1.3 * p.calib.d) / Math.min(p.W, p.H)), 4), accent, beat, ...(until != null ? {until} : {})};
};
const lineMark = (p, a, b, accent, beat, until) => {
  const xa = p.xOf(a.t), xb = p.xOf(b.t);
  return xa == null || xb == null ? null : {kind: 'line', from: [clamp01(xa), clamp01(p.y(a.price))], to: [clamp01(xb), clamp01(p.y(b.price))], accent, beat, ...(until != null ? {until} : {})};
};
const boxMark = (p, from, to, hi, lo, accent, beat, until) => {
  const x0 = p.xOf(from) ?? p.x(0), x1 = p.xOf(to) ?? p.x(p.lastI);
  const pad = p.calib.d / p.W;
  return {kind: 'box', x: clamp01(x0 - pad), y: clamp01(p.y(hi)), w: round(x1 - x0 + 2 * pad, 4), h: round(p.y(lo) - p.y(hi), 4), accent, beat, ...(until != null ? {until} : {})};
};
const arrowMark = (p, a, b, accent, beat, until) => {
  const xa = p.xOf(a.t), xb = p.xOf(b.t);
  return xa == null || xb == null ? null : {kind: 'arrow', from: [clamp01(xa), clamp01(p.y(a.price))], to: [clamp01(xb), clamp01(p.y(b.price))], accent, beat, weight: 3, ...(until != null ? {until} : {})};
};
const shotAt = (beat, x, yy, zoom, move, extra = {}) => ({beat, x: clamp01(x), y: clamp01(yy), zoom: round(zoom, 2), move, ...extra});
const visualOf = (p, marks, shots) => {
  const {annotations, shots: settled} = roomOf(p).settle(marks.filter(Boolean), shots);
  return imageOf(p, {annotations, shots: settled});
};

// ------------------------------------------------------------------ the analyses

const close = keep('close', ta.price?.close ?? PD.vis.at(-1)?.c);
const changePercent = keep('changePercent', ta.price?.changePercent);
const high52w = keep('high52w', ta.price?.high52w);
const low52w = keep('low52w', ta.price?.low52w);
const fromHigh = keep('fromHigh52wPercent', ta.price?.fromHigh52wPercent, 1);
const TF = ta.timeframes ?? {};
const WY = ta.wyckoff ?? {};
const MTF = ta.mtf ?? {};
const V = fa.valuation ?? {};
const daily = tryJson('content/review-daily.facts.json');
const market = daily?.asOf === DATE ? daily : null;
const weekRow = market?.screener?.weeklist?.rows?.find((r) => r.symbol === SYM) ?? null;
const basic = weekRow?.group === 'basic';
if (!market) console.warn(`  the daily pack is for ${daily?.asOf ?? '—'}, not ${DATE}: no market state, no weekly-list group`);

// The monthly story: how long the closes stayed above FireAnt's monthly MA50 (SMA50 of the monthly closes — checked
// against FireAnt's own reading), and whether this month closed under it.
const monthly = PM.bars;
const sma = (arr, n, i) => (i + 1 >= n ? arr.slice(i + 1 - n, i + 1).reduce((s, b) => s + b.c, 0) / n : null);
const mIdx = monthly.length - 1;
const ma50m = sma(monthly, 50, mIdx);
if (FMA.m.ma50 != null && ma50m != null && Math.abs(ma50m - FMA.m.ma50) > 0.15) console.warn(`  monthly SMA50 of the SSI closes ${round(ma50m, 2)} vs FireAnt ${FMA.m.ma50}`);
// The current run of monthly closes on one side of the MA50 (this month back), then the run on the other side before it:
// "two months under the monthly MA50 after N months above it since <month>".
const sideOf = (i) => {
  const m = sma(monthly, 50, i);
  return m == null ? null : monthly[i].c >= m ? 'above' : 'below';
};
const nowSide = sideOf(mIdx);
let k = mIdx;
while (k >= 0 && sideOf(k) === nowSide) k--;
const nowRun = mIdx - k;
const nowFrom = monthly[k + 1]?.t ?? null;
const prevSide = k >= 0 ? sideOf(k) : null;
let j = k;
while (j >= 0 && sideOf(j) === prevSide) j--;
const prevRun = prevSide ? k - j : 0;
const prevFrom = prevSide ? monthly[j + 1]?.t ?? null : null;
/** The run before the current one began when the MA50 itself began (not after a cross): "since the line exists". */
const prevFromStart = prevSide != null && (j < 0 || sideOf(j) == null);
const monthChange = mIdx > 0 ? keep('monthChangePercent', (monthly[mIdx].c / monthly[mIdx - 1].c - 1) * 100) : null;
const monthBelowMa50 = nowSide === 'below';
const aboveRun = monthBelowMa50 ? prevRun : nowRun;
const firstAbove = monthBelowMa50 ? prevFrom : nowFrom;
const monthStory = {
  ma50: keep('m.ma50', FMA.m.ma50 ?? ma50m),
  ma200: keep('m.ma200', FMA.m.ma200),
  side: nowSide,
  sideMonths: keep('m.sideMonths', nowRun, 0),
  sideSince: nowFrom,
  previousSide: prevSide,
  previousMonths: keep('m.previousMonths', prevRun, 0),
  previousYears: keep('m.previousYears', prevRun / 12, 0),
  previousSince: prevFrom,
  previousSinceYear: prevFrom ? Number(prevFrom.slice(0, 4)) : null,
  previousFromLineStart: prevFromStart,
  monthChangePercent: monthChange,
  month: monthly[mIdx]?.t,
};

// ------------------------------------------------------------------ scenes

/** The candle patterns of technical-analysis (price-action.mjs) as a headline says them. */
const CANDLE_VI = {
  doji: 'Nến doji', hammer: 'Nến búa', 'inverted-hammer': 'Búa ngược', 'shooting-star': 'Sao băng', 'bullish-engulfing': 'Nhấn chìm tăng',
  'bearish-engulfing': 'Nhấn chìm giảm', 'inside-bar': 'Nến inside', 'outside-bar': 'Nến outside', 'bullish-marubozu': 'Nến tăng thân dài',
  'bearish-marubozu': 'Nến giảm thân dài', 'pin-bar': 'Nến pin', 'spinning-top': 'Con xoay', bullish: 'Nến tăng', bearish: 'Nến giảm',
};
/** The candle's most telling read first (technical-analysis candle.reads), then its pattern. */
const candleWord = (c) => {
  const r = c?.reads ?? [];
  if (r.includes('lower-wick')) return 'Nến rút chân';
  if (r.includes('upper-wick')) return 'Nến râu trên dài';
  if (r.includes('bull-engulf')) return 'Nhấn chìm tăng';
  if (r.includes('bear-engulf')) return 'Nhấn chìm giảm';
  if (r.includes('wide-range')) return c?.pattern === 'bearish' ? 'Nến giảm biên rộng' : c?.pattern === 'bullish' ? 'Nến tăng biên rộng' : 'Nến biên rộng';
  return CANDLE_VI[c?.pattern] ?? 'Nến cuối';
};
const scenes = [];
const scene = (role, extra) => {
  const spec = R.arc.roles[role];
  const s = {
    id: idOf(role),
    role,
    eyebrow: extra.eyebrow,
    act: spec.act,
    duration: extra.duration ?? round(Math.max(6, targetWords(R, role) / (R.narration.wordsPerSecond ?? 4.81) + 1.2), 1),
    narration: '',
    beats: extra.beats,
    visual: extra.visual,
    ...(extra.headline ? {headline: extra.headline} : {}),
    citedFacts: extra.cited ?? [],
    _brief: extra.brief,
    _words: targetWords(R, role),
  };
  // Room for the last beat until the voice measures the scene (verify wants ≥ 0.5 s after a beat).
  s.duration = round(Math.max(s.duration, (s.beats.at(-1)?.at ?? 0) + 3), 1);
  scenes.push(s);
  return s;
};
/** `at` is a placeholder (0.25 s, then ~2,8 s a sentence) until merge-narration.mjs estimates it from the words and
 *  voiceover.mjs measures it — both overwrite it. */
const beat = (atSentence, line1, line2, accent = 'gold') => ({atSentence, line1, line2, accent, at: round(atSentence ? 0.25 + atSentence * 2.8 : 0.25, 2)});

// 1. HOOK — the weekly chart: the drop from the 52-week high to today's close.
{
  const p = PW;
  const last = p.vis.at(-1);
  // The 52-week high on the weekly candles (the photo's own candles: SSI weeks, calibrated).
  const yearAgo = new Date(new Date(`${DATE}T00:00:00Z`).getTime() - 364 * 86400e3).toISOString().slice(0, 10);
  const span = p.vis.map((b, i) => ({...b, i})).filter((b) => b.t >= yearAgo);
  const hi = span.reduce((a, b) => (b.h > a.h ? b : a), span[0]);
  const marks = [
    hline(p, close, 'gold', 0),
    // No plate for the close itself: the ticker strip and FireAnt's own price tag print it (a third copy floated off the line).
    arrowMark(p, {t: hi.t, price: hi.h}, {t: last.t, price: close}, 'red', 0),
    label(Math.max(crop.x + 0.01, p.x(hi.i) - 0.22), p.y(hi.h) + 0.012, `Đỉnh 52 tuần · ${vi(high52w)}`, 'red', 0),
  ];
  const pbNow = V.pb?.current;
  const pb5 = V.pb?.stats?.y5;
  const shots = [shotAt(0, centre.x, centre.y, 1, 'pull_out'), shotAt(1, p.x(p.lastI) - 0.12, p.y(close) - 0.05, 1.7, 'push_in')];
  scene('hook', {
    eyebrow: `${SYM} · Kỹ thuật & cơ bản`,
    beats: [
      beat(0, `${SYM} · ${vi(close)}`, `${pct(fromHigh, 1)} từ đỉnh 52 tuần`, 'red'),
      // Line 2 says what the multiple MEANS against its own five years (verify style: a second number reads like a table).
      beat(1, pbNow != null ? `P/B ${vi(keep('pb', pbNow))}` : 'Rẻ đã đủ chưa?', pb5?.percentile != null && pb5.percentile <= 5 ? 'Gần thấp nhất 5 năm' : pb5?.percentile != null && pb5.percentile >= 95 ? 'Gần cao nhất 5 năm' : pb5 ? `TB 5 năm ${vi(keep('pb.y5.mean', pb5.mean))}` : '', 'gold'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['price.close', 'price.fromHigh52wPercent', 'price.high52w', 'valuation.pb.current', 'valuation.pb.stats.y5.mean'],
    brief: `Mở bằng giá đóng cửa ${vi(close)} của ${SYM} phiên ${dm(DATE)} và khoảng rơi ${pct(fromHigh, 1)} từ đỉnh 52 tuần ${vi(high52w)} (mũi tên trên khung tuần) — câu 1 (beat 1). Rồi điều lạ thứ hai: P/B ${vi(pbNow)} so với trung bình 5 năm ${vi(pb5?.mean)} (beat 2, câu thứ ${2}). Kết bằng MỘT câu hỏi mà scene kịch bản trả lời: rẻ như vậy đã đủ để quan tâm chưa, hay xu hướng giảm chưa xong.`,
  });
}

// ------------------------------------------------------------------ Wyckoff on every timeframe (technical-analysis/2)

// User 2026-12-01: "I want the TA must follow the wickoff, potential pattern, periodic, price action with each time-range
// and draw and describe about it on the chart like: SC, AR, .... all the word and phase relate and the chart must have
// overview about the wickoff all phase, in-present it on what phase." The overview scene draws the whole cycle and lights
// the stock's place per timeframe; month, week and day each carry their own range, phase lines and events on the photo,
// written the way the trader writes them (SC, AR, ST …) with the price, and a "Hiện tại" plate naming today's phase.
const WYTF = ta.wyckoffByTf ?? {W: ta.wyckoff ?? null};
const SCHEMA_VI = {accumulation: 'Tích lũy', distribution: 'Phân phối', 're-accumulation': 'Tái tích lũy', reaccumulation: 'Tái tích lũy',
  redistribution: 'Tái phân phối', markup: 'Tăng giá', markdown: 'Giảm giá', none: 'Chưa rõ'};
const TF_SHORT = {M: 'Tháng', W: 'Tuần', D: 'Ngày'};
const schemaVi = (s) => SCHEMA_VI[s] ?? s ?? 'Chưa rõ';
const wyNow = (w) => ({schematic: w?.now?.schematic ?? w?.schematic ?? 'none', phase: w?.now?.phase ?? w?.phase ?? null});
/** "Phân phối · pha E", or "Giảm giá" for a trend read (no lettered phase). */
const nowLabel = (w) => {
  const n = wyNow(w);
  return ['markup', 'markdown', 'none'].includes(n.schematic) || !n.phase ? schemaVi(n.schematic) : `${schemaVi(n.schematic)} · pha ${n.phase}`;
};
const bearish = (w) => /distribution|markdown/.test(wyNow(w).schematic);
/** Headline halves: "pha E" (or the trend's name) and the schematic's name — one line each fits the 78px cap. */
const phaseHead = (w) => (wyNow(w).phase && !['markup', 'markdown', 'none'].includes(wyNow(w).schematic) ? `pha ${wyNow(w).phase}` : schemaVi(wyNow(w).schematic).toLowerCase());
/** What each event means, in the trader's Vietnamese (the brief and the writer use it; the chart prints the abbreviation). */
const WY_MEANING = {PS: 'lực cầu chặn đầu tiên', SC: 'đáy cao trào bán', AR: 'nhịp phản ứng tự động', ST: 'kiểm định lại', Spring: 'cú rũ bỏ dưới đáy vùng',
  Test: 'kiểm định cú rũ bỏ', SOS: 'dấu hiệu sức mạnh', LPS: 'điểm hỗ trợ cuối', BU: 'quay lại kiểm định đỉnh vùng', PSY: 'lực cung chặn đầu tiên',
  BC: 'đỉnh cao trào mua', UT: 'bẫy tăng giá', UTAD: 'bẫy tăng giá cuối vùng phân phối', SOW: 'dấu hiệu suy yếu', LPSY: 'điểm cung cuối'};
const SUPPLY = new Set(['PSY', 'BC', 'UT', 'UTAD', 'SOW', 'LPSY']);
const paneBottom = () => (STOCK.calib.paneFrac?.[3] ?? 0.655) - 0.01;
const onPane = (p, price) => {
  if (!Number.isFinite(price)) return false;
  const yy = p.y(price);
  return yy > crop.y + 0.02 && yy < paneBottom();
};
/**
 * One timeframe's Wyckoff drawn on its photo: the trading range (box + its prices), a vertical line at the start of each
 * lettered phase ("Pha A" …) inside the window, every event in the window as a ring with its abbreviation and price
 * (supply red, demand green), and a "Hiện tại" plate on the last candle naming the phase. Beats: range and phases on `b0`,
 * the older half of the events on `b1`, the newer half and "Hiện tại" on `b2`.
 */
const wyOverlay = (p, w, {b0 = 0, b1 = 1, b2 = 2, maxEvents = 6, phases = true, prefix = 'wy', now = true} = {}) => {
  const marks = [];
  if (!w) return {marks, events: []};
  const first = p.vis[0].t, lastT = p.vis.at(-1).t;
  const inWin = (t) => !!t && t >= first && t <= lastT;
  const rg = w.range;
  if (rg && (rg.to == null || rg.to >= first) && onPane(p, rg.high) && onPane(p, rg.low)) {
    const from = rg.from < first ? first : rg.from;
    marks.push(boxMark(p, from, rg.to && rg.to < lastT ? rg.to : lastT, rg.high, rg.low, 'gold', b0));
    marks.push(label(p.xOf(from) ?? p.x(0), p.y(rg.high) - 0.028, `Vùng ${vi(keep(`${prefix}.range.low`, rg.low))}–${vi(keep(`${prefix}.range.high`, rg.high))}`, 'gold', b0));
  }
  if (phases) {
    // Phase lines need room for their "Pha X" plates (~0,08 of the photo): on a monthly chart B, D and E can sit a few
    // candles apart. Walk newest → oldest so today's phase always keeps its line; an older one too close is left out.
    const kept = [];
    for (const ph of [...(w.phases ?? [])].filter((x) => inWin(x.from)).reverse()) {
      const x = p.xOf(ph.from);
      if (x == null || x <= crop.x + 0.02 || kept.some((k) => Math.abs(k.x - x) < 0.085)) continue;
      kept.push({x, ph});
    }
    for (const {x, ph} of kept.reverse()) marks.push({kind: 'vline', x: clamp01(x), label: `Pha ${ph.phase}`, accent: 'white', beat: b0});
  }
  const ev = (w.events ?? []).filter((e) => inWin(e.t) && onPane(p, e.price)).slice(-maxEvents);
  ev.forEach((e, k) => {
    const b = k < Math.ceil(ev.length / 2) ? b1 : b2;
    const sup = SUPPLY.has(e.type);
    marks.push(circle(p, e.t, e.price, sup ? 'red' : 'green', b));
    const ex = p.xOf(e.t) ?? 0.5;
    // Supply events sit at highs (label above), demand events at lows (label below); SOW is a low, AR follows the schematic.
    const above = e.type === 'AR' ? /accum/.test(w.schematic ?? '') : e.type === 'SOS' || e.type === 'BU' ? true : sup && e.type !== 'SOW';
    const anchor = ex > 0.72 ? 'end' : ex < 0.28 ? 'start' : 'middle';
    marks.push({...label(ex > 0.72 ? ex + 0.012 : ex < 0.28 ? ex - 0.012 : ex, above ? p.y(e.price) - 0.024 : p.y(e.price) + 0.044,
      `${e.type} · ${vi(keep(`${prefix}.${e.type}.${e.t}`, e.price))}`, sup ? 'red' : 'green', b), anchor});
  });
  if (now) {
    const lastC = p.vis.at(-1).c;
    marks.push(circle(p, lastT, lastC, 'white', b2));
    marks.push({...label(p.x(p.lastI) - 0.015, p.y(lastC) - 0.062, `Hiện tại · ${nowLabel(w)}`, 'white', b2), anchor: 'end'});
  }
  return {marks, events: ev};
};
const evBrief = (evs) => evs.map((e) => `${e.type} (${WY_MEANING[e.type] ?? e.type}) ${dm(e.t)}/${e.t.slice(0, 4)} ở ${vi(e.price)}${e.volumeRatio != null ? `, KL ×${vi(e.volumeRatio)}` : ''}${e.note ? ` — ${e.note}` : ''}`).join('; ');
const wyBrief = (tf) => {
  const w = WYTF[tf];
  if (!w) return `Khung ${TF_SHORT[tf].toLowerCase()}: không có bản đọc Wyckoff.`;
  return `Wyckoff khung ${TF_SHORT[tf].toLowerCase()}: ${nowLabel(w)} (độ tin cậy ${vi(w.confidence)}). ${w.now?.text ?? w.why ?? ''}${w.now?.next?.text ? ` Điều xác nhận pha kế: ${w.now.next.text}` : ''}${w.invalidation?.why ? ` Phủ định: ${w.invalidation.why}` : ''}`;
};

// 2. WYCKOFF — the whole cycle, the stock's place on it per timeframe.
{
  const tfs = ['M', 'W', 'D'].filter((tf) => WYTF[tf]);
  const main = ta.wyckoff ?? WYTF.W ?? null;
  const mainTf = main?.tf ?? 'W';
  const now = tfs.map((tf) => ({tf, tfLabel: `Khung ${TF_SHORT[tf].toLowerCase()}`, ...wyNow(WYTF[tf]), label: nowLabel(WYTF[tf]), beat: tf === 'D' ? 2 : 1}));
  const other = tfs.find((tf) => tf !== mainTf && tf !== 'D');
  const stage = ta.cycles?.stage ?? null;
  scene('wyckoff', {
    eyebrow: `${SYM} · Chu kỳ Wyckoff`,
    beats: [
      beat(0, 'Chu kỳ Wyckoff', '4 giai đoạn của dòng tiền', 'gold'),
      beat(2, `${TF_SHORT[mainTf]}: ${phaseHead(main)}`, other ? `${TF_SHORT[other]}: ${phaseHead(WYTF[other])}${phaseHead(WYTF[other]) === schemaVi(wyNow(WYTF[other]).schematic).toLowerCase() ? '' : ` · ${schemaVi(wyNow(WYTF[other]).schematic).toLowerCase()}`}` : schemaVi(wyNow(main).schematic), bearish(main) ? 'red' : 'green'),
      beat(3, `${TF_SHORT.D}: ${phaseHead(WYTF.D)}`, WYTF.D?.now?.next?.event ? `Chờ ${WYTF.D.now.next.event} để đổi pha` : schemaVi(wyNow(WYTF.D).schematic), bearish(WYTF.D) ? 'red' : 'green'),
    ],
    visual: {type: 'wyckoff', title: `Chu kỳ Wyckoff · ${SYM}`, now},
    cited: ['wyckoffByTf', 'cycles.stage'],
    brief: `Scene TỔNG QUAN Wyckoff (người dùng 1/12: "overview about the wickoff all phase, in-present it on what phase"). Panel vẽ cả chu kỳ: tích lũy (pha A–E: PS, SC, AR, ST, Spring, Test, SOS, LPS, BU) → tăng giá → phân phối (PSY, BC, AR, ST, UT/UTAD, SOW, LPSY) → giảm giá, rồi sáng vị trí của ${SYM} trên từng khung. Câu 0–1 (beat 1): chu kỳ Wyckoff là gì trong MỘT câu đời thường của trader (dòng tiền lớn gom → đẩy → phân phối → bỏ), không giảng bài. Câu 2 (beat 2): ${SYM} đang ở đâu trên khung ${TF_SHORT[mainTf].toLowerCase()} và khung ${other ? TF_SHORT[other].toLowerCase() : '—'}. Câu 3 (beat 3): khung ngày. ${tfs.map(wyBrief).join(' ')}${stage ? ` Giai đoạn chu kỳ theo khung: ${Object.entries(stage).map(([k, s]) => `${TF_SHORT[k] ?? k} ${schemaVi(s)}`).join(', ')}.` : ''} Không đọc tên viết tắt; nói nghĩa tiếng Việt.`,
  });
}

// 3. MONTH — the multi-year trend against FireAnt's monthly MA50, then the monthly Wyckoff range, phases and events.
{
  const p = PM;
  const last = p.vis.at(-1);
  const ma = monthStory.ma50;
  const pathEnd = FMA.m.path50?.at(-1);
  const wm = WYTF.M;
  const ov = wyOverlay(p, wm, {b0: 1, b1: 1, b2: 2, maxEvents: 5, prefix: 'wyM'});
  const marks = [
    ma != null ? label((pathEnd?.[0] ?? p.x(p.lastI)) - 0.24, (pathEnd?.[1] ?? p.y(ma)) + 0.04, `MA50 tháng · ${vi(ma)}`, 'green', 0, 0) : null,
    firstAbove ? circle(p, firstAbove, p.vis[p.indexOf(firstAbove)]?.l ?? close, 'white', 0, 0) : null,
    // Every month of the run under MA50 gets its ring (viewer 1/12: one ring for "2 tháng đóng dưới MA50").
    ...(monthBelowMa50 ? p.vis.filter((b) => b.t >= monthStory.sideSince && b.t < last.t).map((b) => circle(p, b.t, b.c, 'red', 0, 0)) : []),
    ...ov.marks,
  ];
  const rg = wm?.range;
  const shots = [
    shotAt(0, centre.x, centre.y, 1, 'pull_out'),
    shotAt(1, rg ? (((p.xOf(rg.from) ?? centre.x) + p.x(p.lastI)) / 2) : centre.x, rg ? p.y((rg.high + rg.low) / 2) : centre.y, rg ? 1.35 : 1.1, 'push_in'),
    shotAt(2, p.x(p.lastI) - 0.1, p.y(close) - 0.06, 1.8, 'pan'),
  ];
  scene('month', {
    eyebrow: `${SYM} · Khung tháng · Wyckoff`,
    beats: [
      beat(0, monthBelowMa50 && monthStory.previousSinceYear ? `Trên MA50 tháng từ ${monthStory.previousSinceYear}` : monthBelowMa50 ? 'Xu hướng nhiều năm' : `Trên MA50 tháng từ ${Number(String(monthStory.sideSince).slice(0, 4))}`,
        monthBelowMa50 ? `${monthStory.sideMonths} tháng đóng dưới MA50` : `MA50 tháng · ${vi(ma)}`, monthBelowMa50 ? 'red' : 'green'),
      beat(2, wm ? `Tháng: ${schemaVi(wyNow(wm).schematic).toLowerCase()}` : 'Khung tháng', rg ? `Vùng ${vi(rg.low)}–${vi(rg.high)}` : '', bearish(wm) ? 'red' : 'green'),
      beat(3, wm ? `Hiện tại: ${phaseHead(wm)}` : `Tháng ${Number(last.t.slice(5, 7))}: ${pct(monthChange)}`, wm?.now?.next?.event ? `Chờ ${wm.now.next.event} mở chu kỳ mới` : '', bearish(wm) ? 'red' : 'green'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['month.ma50', 'month.previousSinceYear', 'month.sideMonths', 'wyckoffByTf.M'],
    brief: `Khung tháng FireAnt. ${TF.M?.trend?.why ?? ''} ${monthBelowMa50 ? `Giá đóng tháng trên MA50 tháng của FireAnt liên tục ${aboveRun} tháng (từ ${firstAbove ? mY(firstAbove) : '—'}${monthStory.previousFromLineStart ? ' — từ khi đường MA50 tháng bắt đầu có trên chart' : ''}), rồi ${monthStory.sideMonths} tháng gần nhất đóng DƯỚI đường đó (${vi(ma)}).` : `Giá đóng tháng trên MA50 tháng (${vi(ma)}) liên tục ${monthStory.sideMonths} tháng.`} ${wyBrief('M')} Sự kiện vẽ trên chart (tên viết tắt + giá): ${evBrief(ov.events) || '—'}. Beat 1 (câu 0) = xu hướng nhiều năm và MA50 tháng. Beat 2 (câu 2) = vùng Wyckoff của khung tháng và các sự kiện (nói NGHĨA: đỉnh cao trào mua, dấu hiệu suy yếu…; tên viết tắt chỉ có trên chart). Beat 3 (câu 3) = khung tháng đang ở pha nào, và điều gì mở chu kỳ mới.`,
  });
}

// 4. WEEK — Wyckoff on the weekly chart: range, creek/ice, phase lines, every event with its name and price, today's phase.
{
  const p = PW;
  const w = WYTF.W ?? WY;
  const rg = w?.range ?? null;
  const ov = wyOverlay(p, w, {b0: 0, b1: 1, b2: 2, maxEvents: 7, prefix: 'wyW'});
  const marks = [...ov.marks];
  if (rg?.ice != null && onPane(p, rg.ice) && rg.ice !== rg.low) marks.push(level(p, keep('wyW.ice', rg.ice), `Ice · ${vi(rg.ice)}`, 'red', 0, 1));
  if (rg?.creek != null && onPane(p, rg.creek) && rg.creek !== rg.high) marks.push(level(p, keep('wyW.creek', rg.creek), `Creek · ${vi(rg.creek)}`, 'green', 0, 1));
  // A climax too fresh to have its automatic rally yet (FPT 23/11/2026: "SC?") is drawn with its question mark.
  const fm = w?.forming;
  if (fm && fm.t >= p.vis[0].t && onPane(p, fm.price)) {
    // On the beat whose headline names it (beat 2 = index 1), not after it (writer, FPT 1/12).
    marks.push(circle(p, fm.t, fm.price, fm.type.startsWith('SC') ? 'green' : 'red', 1));
    const fx = p.xOf(fm.t) ?? 0.8;
    marks.push({...label(fx - 0.012, p.y(fm.price) + 0.046, `${fm.type} · ${vi(keep('wyW.forming', fm.price))}`, fm.type.startsWith('SC') ? 'green' : 'red', 1), anchor: 'end'});
  }
  const climax = ov.events.find((e) => ['SC', 'BC'].includes(e.type)) ?? null;
  const latest = ov.events.at(-1) ?? null;
  const shots = [
    shotAt(0, centre.x, centre.y, 1, 'pull_out'),
    shotAt(1, climax ? (p.xOf(climax.t) ?? centre.x) : centre.x, climax ? p.y(climax.price) + 0.06 : centre.y, 1.45, 'push_in'),
    shotAt(2, p.x(p.lastI) - 0.12, p.y(close) - 0.06, 1.7, 'pan'),
  ];
  const inv = w?.invalidation?.price ?? null;
  scene('week', {
    eyebrow: `${SYM} · Khung tuần · Wyckoff`,
    beats: [
      beat(0, rg ? `Vùng ${vi(rg.low)}–${vi(rg.high)}` : 'Khung tuần', rg ? `${schemaVi(w.schematic)} Wyckoff` : `${schemaVi(wyNow(w).schematic)}, chưa có vùng`, bearish(w) ? 'red' : 'green'),
      beat(1, climax ? `${climax.type} ${vi(climax.price)}${climax.volumeRatio != null ? ` · KL ×${vi(keep(`wyW.${climax.type}.vr`, climax.volumeRatio))}` : ''}` : fm ? `${fm.type} ${vi(fm.price)}` : `Tuần: ${nowLabel(w)}`,
        climax ? (WY_MEANING[climax.type] ?? '').replace(/^./, (c) => c.toUpperCase()) : fm ? 'Cao trào chờ xác nhận' : '', climax && SUPPLY.has(climax.type) ? 'red' : 'green'),
      beat(3, `Hiện tại: ${phaseHead(w)}`, inv != null ? `Sai khi vượt ${vi(keep('wyW.invalidation', inv))}` : latest ? `${latest.type}: ${WY_MEANING[latest.type] ?? ''}` : '', bearish(w) ? 'red' : 'green'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['wyckoffByTf.W', 'wyckoff.invalidation'],
    brief: `Wyckoff khung tuần (technical-analysis/2). ${wyBrief('W')} Sự kiện vẽ trên chart (tên viết tắt + giá, đúng chữ người dùng muốn thấy: SC, AR, ST…): ${evBrief(ov.events) || '—'}${fm ? `; ${fm.type} ${dm(fm.t)}/${fm.t.slice(0, 4)} ở ${vi(fm.price)} — ${fm.note ?? 'cao trào chưa có nhịp phục hồi tự động'}` : ''}. Các vạch "Pha A/B/C/D/E" trên chart là ngày bắt đầu từng pha: ${(w?.phases ?? []).map((x) => `${x.phase} từ ${dm(x.from)}/${x.from.slice(0, 4)}`).join(', ') || '—'}. Beat 1 (câu 0) = vùng giá và loại vùng. Beat 2 (câu 1) = cao trào mở vùng (nói nghĩa và khối lượng). Beat 3 (câu 3) = pha hiện tại và điều phủ định cách đọc (mốc của KHUNG TUẦN). Lời nói NGHĨA tiếng Việt; chữ viết tắt chỉ ở trên chart.`,
  });
}

// 5. DAY — price action on the daily chart (FireAnt's MA50/MA200), then the daily Wyckoff read on its own beat.
{
  const p = PD;
  const D = TF.D ?? {};
  const lv = D.levels ?? {};
  // The levels the SCENARIO names (technical-analysis synthesis, any timeframe) win over the daily-only nearest ones when
  // the daily photo shows them: the first VCB edition drew "Kháng cự · 53,10" here and said "vượt kháng cự gần" = 51,20 in
  // the scenario — five upside prices in 70 s (director + viewer, 1/12).
  const inPane = (price) => {
    const yy = p.y(price);
    return Number.isFinite(price) && yy > crop.y + 0.03 && yy < (STOCK.calib.paneFrac?.[3] ?? 0.655) - 0.01;
  };
  const scUp = (MTF.scenarios ?? []).find((s) => s.side === 'up')?.level ?? null;
  const scDown = (MTF.scenarios ?? []).find((s) => s.side === 'down')?.level ?? null;
  const res = inPane(scUp) && scUp > close ? {price: scUp, synth: true} : lv.nearestAbove ?? lv.resistance?.[0] ?? null;
  const sup = inPane(scDown) && scDown < close ? {price: scDown, synth: true} : lv.nearestBelow ?? lv.support?.[0] ?? null;
  const tl = (D.trendlines ?? []).find((t) => !t.broken && t.kind === 'resistance') ?? (D.trendlines ?? []).find((t) => !t.broken) ?? null;
  const ma50 = keep('d.ma50', FMA.d.ma50), ma200 = keep('d.ma200', FMA.d.ma200);
  const p50 = FMA.d.path50?.at(-1), p200 = FMA.d.path200?.at(-1);
  const resP = res?.price ?? res;
  const supP = sup?.price ?? sup;
  // A trendline anchored before the photo's first candle is drawn from where it enters the photo: its value there is
  // interpolated on the trading days of the bars (the line is straight in bar space, as the TA measured it).
  const tIdx = (t) => {
    let k = -1;
    for (let i = 0; i < p.bars.length; i++) if (p.bars[i].t <= t) k = i;
    return k;
  };
  const tlAt = (t) => {
    const a = tIdx(tl.from.t), b = tIdx(tl.to.t), i = tIdx(t);
    return a < 0 || b <= a ? null : tl.from.price + ((tl.to.price - tl.from.price) * (i - a)) / (b - a);
  };
  const tlStart = tl ? (tl.from.t >= p.vis[0].t ? tl.from : {t: p.vis[Math.min(4, p.lastI)].t, price: tlAt(p.vis[Math.min(4, p.lastI)].t)}) : null;
  const tlEnd = tl ? {t: p.vis.at(-1).t, price: tl.valueNow ?? tlAt(p.vis.at(-1).t)} : null;
  const marks = [
    ma50 != null ? label((p50?.[0] ?? p.x(p.lastI)) - 0.2, (p50?.[1] ?? p.y(ma50)) - 0.03, `MA50 · ${vi(ma50)}`, 'green', 0, 1) : null,
    ma200 != null ? label((p200?.[0] ?? p.x(p.lastI)) - 0.21, (p200?.[1] ?? p.y(ma200)) - 0.03, `MA200 · ${vi(ma200)}`, 'gold', 0, 1) : null,
    tl && tlStart?.price != null ? lineMark(p, tlStart, tlEnd, 'gold', 0, 1) : null,
    tl && tlStart?.price != null ? label((p.xOf(tlStart.t) ?? 0.3) + 0.04, p.y(tlStart.price) - 0.03, `Trendline giảm · ${vi(keep('d.trendline', tlEnd.price))}`, 'gold', 0, 1) : null,
    Number.isFinite(resP) ? level(p, keep('d.resistance', resP), `${res?.synth ? 'Kháng cự gần' : 'Kháng cự'} · ${vi(resP)}`, 'red', 1, 1) : null,
    Number.isFinite(supP) ? level(p, keep('d.support', supP), `Hỗ trợ · ${vi(supP)}`, 'green', 1, 1) : null,
    circle(p, p.vis.at(-1).t, close, 'white', 1, 1),
  ];
  const wd = WYTF.D;
  const ovD = wyOverlay(p, wd, {b0: 2, b1: 2, b2: 2, maxEvents: 4, prefix: 'wyD'});
  marks.push(...ovD.marks);
  const shots = [shotAt(0, centre.x, centre.y, 1.05, 'pull_out'), shotAt(1, p.x(p.lastI) - 0.1, p.y(close) - 0.05, 1.9, 'push_in'), shotAt(2, centre.x, centre.y, 1.05, 'pull_out')];
  const rsi = TF.D?.momentum?.rsi14;
  scene('day', {
    eyebrow: `${SYM} · Khung ngày · Price action & Wyckoff`,
    beats: [
      // The MA values ride their lines on the chart; the headline says the position and what the swings do.
      beat(0, ma50 != null && ma200 != null && (close < ma50) === (close < ma200) ? `${close < ma50 ? 'Dưới' : 'Trên'} MA50 và MA200` : ma50 != null ? `${close < ma50 ? 'Dưới' : 'Trên'} MA50 · ${vi(ma50)}` : (D.trend?.direction ?? ''), {down: 'Đỉnh sau thấp hơn trước', up: 'Đáy sau cao hơn trước'}[D.structure?.state] ?? 'Đi ngang trong biên', close < (ma50 ?? 0) ? 'red' : 'green'),
      // A doji with a long lower wick is said the way the channel says it, "nến rút chân" (the voice has never read "doji").
      beat(2, `${Number.isFinite(supP) ? `Hỗ trợ ${vi(supP)}` : 'Nến cuối'}${rsi != null ? ` · RSI ${vi(keep('d.rsi14', rsi), 1)}` : ''}`, `${candleWord(D.candle)}${rsi != null && rsi < 30 ? ', quá bán' : rsi != null && rsi > 70 ? ', quá mua' : ''}`, 'gold'),
      beat(3, wd ? `Ngày: ${phaseHead(wd)}` : 'Khung ngày', wd?.range ? `Vùng ${vi(wd.range.low)}–${vi(wd.range.high)}` : '', bearish(wd) ? 'red' : 'green'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['timeframes.D.structure', 'timeframes.D.levels', 'timeframes.D.trendlines', 'timeframes.D.candle', 'fireant.d.ma50', 'fireant.d.ma200', 'wyckoffByTf.D'],
    brief: `Khung ngày FireAnt (MA50 ${vi(ma50)}, MA200 ${vi(ma200)} của FireAnt). Cấu trúc: ${D.structure?.state ?? '—'}${D.structure?.lastBreak ? `, phá cấu trúc gần nhất ${D.structure.lastBreak.type} ${dm(D.structure.lastBreak.t)} ở ${vi(D.structure.lastBreak.price)}` : ''}. Trendline: ${tl ? `${tl.kind} từ ${dm(tl.from.t)} (${vi(tl.from.price)}) tới nay ${vi(tl.valueNow)}` : '—'}. Kháng cự gần nhất ${vi(resP)}, hỗ trợ gần nhất ${vi(supP)}. Nến cuối: ${D.candle?.read ?? '—'}. RSI ${vi(rsi, 1)} (${D.momentum?.rsiZone ?? ''}). ${D.trend?.why ?? ''} ${wyBrief('D')} Sự kiện khung ngày vẽ trên chart: ${evBrief(ovD.events) || '—'}. Beat 1–2 (câu 0, 2) = price action; beat 3 (câu 3) = Wyckoff khung ngày: vùng, các sự kiện, pha hiện tại.`,
  });
}

// 6. PATTERNS & CYCLES — the potential chart pattern (backtested kinds only, technical-analysis/2 patterns) and the time
// cycle of the same timeframe: its major lows as dated lines, the usual gap between them and the current leg against it.
{
  const STATUS_VI = {forming: 'Đang hình thành', confirmed: 'Đã xác nhận', failed: 'Đã thất bại'};
  const order = {confirmed: 0, forming: 1, failed: 2};
  const cands = ['D', 'W', 'M'].flatMap((tf) => (ta.patterns?.[tf] ?? []).map((x) => ({...x, tf})))
    .filter((x) => (x.points ?? []).length >= 2)
    .sort((a, b) => (order[a.status] ?? 3) - (order[b.status] ?? 3) || (b.quality ?? 0) - (a.quality ?? 0));
  const photoOf = {D: PD, W: PW, M: PM};
  // The pattern's photo must show its points; else the next candidate.
  const pat = cands.find((x) => x.points.every((q) => q.t >= photoOf[x.tf].vis[0].t)) ?? null;
  const tf = pat?.tf ?? 'W';
  const p = photoOf[tf];
  const unit = {D: 'phiên', W: 'tuần', M: 'tháng'}[tf];
  const marks = [];
  if (pat) {
    const pts = pat.points;
    for (let i = 1; i < pts.length; i++) marks.push(lineMark(p, pts[i - 1], pts[i], 'white', 0));
    // Rings on the pattern's points; their prices ride the confirmation / invalidation lines below (a plate per point was
    // pushed away from its point and repeated those two prices — FPT 1/12 draft).
    pts.forEach((q, i) => { keep(`pat.${i}`, q.price); marks.push(circle(p, q.t, q.price, 'white', 0)); });
    if (pat.breakout?.price != null && onPane(p, pat.breakout.price)) marks.push(level(p, keep('pat.breakout', pat.breakout.price), `Xác nhận · ${vi(pat.breakout.price)}`, 'green', 1));
    if (pat.invalidation?.price != null && onPane(p, pat.invalidation.price)) marks.push(level(p, keep('pat.invalidation', pat.invalidation.price), `Vô hiệu · ${vi(pat.invalidation.price)}`, 'red', 1));
  }
  const C = ta.cycles?.time?.[tf] ?? null;
  const lows = (C?.pivots ?? []).filter((q) => q.kind === 'low' && q.t >= p.vis[0].t).slice(-4);
  for (const q of lows) {
    const x = p.xOf(q.t);
    // Dates are figures too (verify traces every number on screen): the month and year of each low go into the pack.
    if (x != null) { keep(`cycle.low.${q.t}.m`, Number(q.t.slice(5, 7)), 0); keep(`cycle.low.${q.t}.y`, Number(q.t.slice(0, 4)), 0); keep(`cycle.low.${q.t}.d`, Number(q.t.slice(8, 10)), 0); marks.push({kind: 'vline', x: clamp01(x), label: `Đáy ${tf === 'D' ? dm(q.t) : mY(q.t)}`, accent: 'gold', beat: 2}); }
  }
  const med = C?.medianLowGapBars != null ? keep(`cycle.${tf}.medianLow`, C.medianLowGapBars, 0) : null;
  const leg = C?.currentLeg ?? null;
  if (leg?.bars != null) keep(`cycle.${tf}.leg`, leg.bars, 0);
  const shots = [shotAt(0, centre.x, centre.y, 1.05, 'pull_out'), shotAt(1, p.x(p.lastI) - 0.15, p.y(close) - 0.04, 1.35, 'push_in'), shotAt(2, centre.x, centre.y, 1, 'pull_out')];
  const stage = ta.cycles?.stage ?? {};
  scene('patterns', {
    eyebrow: `${SYM} · Mẫu hình & chu kỳ · khung ${TF_SHORT[tf].toLowerCase()}`,
    beats: [
      beat(0, pat ? `${pat.label.replace(/^./, (c) => c.toUpperCase())} · khung ${TF_SHORT[tf].toLowerCase()}` : 'Chưa có mẫu hình rõ', pat ? STATUS_VI[pat.status] ?? pat.status : 'Không ép mẫu hình', pat?.status === 'failed' ? 'red' : pat?.status === 'confirmed' ? 'green' : 'gold'),
      beat(1, pat?.breakout?.price != null ? `Xác nhận khi vượt ${vi(pat.breakout.price)}` : 'Mốc của mẫu hình', pat?.invalidation?.price != null ? `Vô hiệu dưới ${vi(pat.invalidation.price)}` : '', 'gold'),
      beat(3, med != null ? `Chu kỳ đáy ~${med} ${unit}` : 'Chu kỳ thời gian', leg?.bars != null ? `Nhịp hiện tại: ${leg.bars} ${unit}` : (stage[tf] ? `Giai đoạn: ${schemaVi(stage[tf])}` : ''), 'gold'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['patterns', 'patternsBacktest', 'cycles'],
    brief: `Mẫu hình tiềm năng (technical-analysis/2, chỉ những loại đã qua kiểm tra 3 năm): ${pat ? `${pat.label} khung ${TF_SHORT[tf].toLowerCase()}, ${STATUS_VI[pat.status] ?? pat.status}${pat.statusT ? ` từ ${dm(pat.statusT)}/${pat.statusT.slice(0, 4)}` : ''}; điểm: ${pat.points.map((q) => `${q.role} ${dm(q.t)}/${q.t.slice(0, 4)} ${vi(q.price)}`).join(', ')}; xác nhận khi vượt ${vi(pat.breakout?.price)}, vô hiệu dưới ${vi(pat.invalidation?.price)}. ${pat.why ?? ''}` : 'không có mẫu hình nào đủ chuẩn — nói thẳng là chưa có, không ép.'} ${cands.length > 1 ? `Mẫu khác: ${cands.filter((x) => x !== pat).map((x) => `${x.label} khung ${TF_SHORT[x.tf].toLowerCase()} ${STATUS_VI[x.status] ?? x.status}`).join('; ')}.` : ''} Chu kỳ thời gian khung ${TF_SHORT[tf].toLowerCase()}: ${C?.text ?? '—'} (khoảng cách thường gặp giữa các đáy lớn ${med ?? '—'} ${unit}; nhịp hiện tại ${leg?.bars ?? '—'} ${unit} từ ${leg?.from ? `${dm(leg.from)}/${leg.from.slice(0, 4)}` : '—'}). Giai đoạn chu kỳ Wyckoff theo khung: ${Object.entries(stage).map(([k, s]) => `${TF_SHORT[k] ?? k} ${schemaVi(s)}`).join(', ') || '—'}. KHÔNG nói mục tiêu đo theo mẫu hình; chỉ nói mốc xác nhận và mốc vô hiệu. Chu kỳ thời gian là thống kê, nói "thường", không hứa ngày đảo chiều.`,
  });
}

// 7. EARNINGS — net profit per quarter and its growth on the same quarter a year before.
{
  // fa.json lists quarters newest first; the chart and "the latest" read them oldest first.
  const qs = (fa.quarters ?? []).filter((q) => q.fiscalDate && Number.isFinite(q.netProfitBn)).sort((a, b) => a.fiscalDate.localeCompare(b.fiscalDate)).slice(-12);
  const g = qs.filter((q) => Number.isFinite(q.netProfitYoYPct));
  const lastQ = qs.at(-1);
  const top = {label: 'LỢI NHUẬN QUÝ · TỶ ĐỒNG', points: qs.map((q) => [q.fiscalDate, round(q.netProfitBn, 0)]), accent: 'gold', unit: 'points'};
  const bottom = {label: 'SO CÙNG KỲ · %', points: g.map((q) => [q.fiscalDate, round(q.netProfitYoYPct, 1)]), accent: (g.at(-1)?.netProfitYoYPct ?? 0) >= 0 ? 'green' : 'red', unit: 'percent', ref: 0};
  // 9.033 tỷ prints with a thousands dot, which verify reads as 9,033: the pack keeps it in thousands of billions too.
  if (lastQ) { keep('q.netProfitBn', lastQ.netProfitBn, 0); keep('q.netProfitThousandBn', lastQ.netProfitBn / 1000, 3); keep('q.yoy', lastQ.netProfitYoYPct, 1); }
  const roe = keep('roePct', fa.profitability?.roePct, 1);
  const cagr = fa.growth?.netProfitCagr3yPct ?? fa.growth?.netProfit3yCagrPct ?? null;
  const qLabel = (per) => String(per ?? '').replace(/^(\d{4})-Q(\d)$/, 'Quý $2/$1');
  // Income up, profit flat: say where it went (director + viewer 1/12 — a bank reader expects the credit-cost link). Banks
  // carry operating income and credit cost per quarter; other templates compare revenue with profit.
  const bank = (fa.profile?.template ?? fa.template) === 'bank';
  const qoq = fa.assetQuality?.qoq ?? null;
  const incomeYoY = bank ? (qoq?.toiVsProfit?.toiYoYPct ?? lastQ?.operatingIncomeYoYPct) : lastQ?.revenueYoYPct;
  // fundamental-analysis's own bank check (assetQuality.qoq: trailing credit cost quarter on quarter, rules.json thresholds)
  // decides; other templates compare revenue with profit here.
  const ccNow = qoq?.creditCostPct?.now, ccPrev = qoq?.creditCostPct?.prev;
  const ccJump = bank && qoq?.creditCostPct?.flag === true;
  const incomeGap = bank && qoq?.toiVsProfit ? qoq.toiVsProfit.flag === true : incomeYoY != null && lastQ?.netProfitYoYPct != null && incomeYoY - lastQ.netProfitYoYPct > 20;
  // A company whose revenue falls while profit rises (fundamental-analysis/2 quality.growth.divergence — FPT 2026): said on its own beat.
  const divergence = !bank && fa.quality?.growth?.divergence === true;
  const revTtm = divergence ? keep('q.revenueTtmYoY', fa.quality.growth.revenueTtmYoYPct, 1) : null;
  if (ccJump) { keep('q.creditCost', ccNow, 2); keep('q.creditCostPrev', ccPrev, 2); }
  // The quarter that skews the trailing four (fundamental-analysis valuation.pe.ttmSkew) is tagged on the profit line: it
  // is the spike a viewer sees, and the P/E sentence of the valuation scene leaves it out.
  const spikeQ = V.pe?.ttmSkew ? qs.find((q) => q.period === V.pe.ttmSkew.period) : null;
  scene('earnings', {
    eyebrow: `${SYM} · Lợi nhuận`,
    beats: [
      beat(0, lastQ?.netProfitYoYPct != null ? `${qLabel(lastQ.period).replace(/\/\d{4}$/, '')}: ${pct(lastQ.netProfitYoYPct, 1)} so cùng kỳ` : 'Lợi nhuận quý', lastQ?.netProfitYoYPct == null ? '' : Math.abs(lastQ.netProfitYoYPct) < 5 ? 'Lợi nhuận đi ngang' : lastQ.netProfitYoYPct >= 25 ? 'Lợi nhuận tăng mạnh' : lastQ.netProfitYoYPct > 0 ? 'Lợi nhuận tăng' : 'Lợi nhuận giảm', (lastQ?.netProfitYoYPct ?? 0) >= 5 ? 'green' : (lastQ?.netProfitYoYPct ?? 0) <= -5 ? 'red' : 'gold'),
      ...(incomeGap ? [beat(2, `${bank ? 'Thu nhập hoạt động' : 'Doanh thu'} ${pct(keep('q.incomeYoY', incomeYoY, 1), 1)}`, ccJump ? 'Chi phí dự phòng tăng mạnh' : 'Lợi nhuận không theo kịp', 'gold')] : []),
      ...(divergence ? [beat(2, `Doanh thu 4 quý ${pct(revTtm, 1)}`, 'Lợi nhuận vẫn tăng', 'gold')] : []),
      // ROE alone: the 3-year growth includes the spike quarter (director 1/12) and "3 năm +7,5%" read as a total (viewer).
      beat(3, roe != null ? `ROE ${vi(roe, 1)}%` : 'ROE', fa.profitability?.roe3yAvgPct != null && roe != null ? (roe < fa.profitability.roe3yAvgPct - 0.5 ? 'Sinh lời thấp hơn trước' : roe > fa.profitability.roe3yAvgPct + 0.5 ? 'Sinh lời cao hơn trước' : 'Sinh lời giữ vững') : '', 'gold'),
    ],
    visual: {type: 'lines', caption: `Nguồn: VNDirect · ${qLabel(qs[0]?.period)} – ${qLabel(lastQ?.period)}`, top, bottom, xAxis: 'quarter', bottomAt: 0,
      ...(spikeQ ? {events: [{t: spikeQ.fiscalDate, label: `${qLabel(spikeQ.period)} · đột biến`, accent: 'gold'}]} : {})},
    cited: ['quarters', 'profitability.roePct', 'growth'],
    brief: `Lợi nhuận sau thuế của cổ đông công ty mẹ theo quý (${qs.length} quý, VNDirect): quý gần nhất ${lastQ?.period ?? '—'} ${thousands(lastQ?.netProfitBn ?? 0)} tỷ đồng, ${pct(lastQ?.netProfitYoYPct, 1)} so cùng kỳ. Các quý trước: ${g.slice(-4).map((q) => `${q.period} ${pct(q.netProfitYoYPct, 1)}`).join(', ')}. ROE ${vi(roe, 1)}%, tăng trưởng lợi nhuận bình quân 3 năm ${pct(cagr, 1)}${V.pe?.ttmSkew ? ` (gồm cả ${qLabel(V.pe.ttmSkew.period)} đột biến — đừng đọc con số 3 năm như sức tăng thường)` : ''}.${spikeQ ? ` ${qLabel(spikeQ.period)} lãi ${thousands(spikeQ.netProfitBn)} tỷ, gấp ${vi(V.pe.ttmSkew.ratio)} lần ba quý còn lại — chart gắn nhãn "đột biến"; nói một câu rằng đó là một quý đột biến.` : ''}${incomeGap ? ` ${bank ? 'Thu nhập hoạt động' : 'Doanh thu'} quý gần nhất ${pct(incomeYoY, 1)} so cùng kỳ mà lãi ${pct(lastQ.netProfitYoYPct, 1)}${ccJump ? ` — chi phí tín dụng 4 quý ${vi(ccPrev, 2)}% → ${vi(ccNow, 2)}% chỉ sau một quý: chi phí dự phòng tăng mạnh` : ''}; nói câu đó (beat riêng).` : ''}${divergence ? ` Doanh thu 4 quý ${pct(revTtm, 1)} so với cùng kỳ trong khi lợi nhuận 4 quý ${pct(fa.quality.growth.npTtmYoYPct, 1)}: nói một câu rằng cần đọc thuyết minh để biết vì sao (thay đổi hợp nhất, cơ cấu doanh thu), không đoán nguyên nhân.` : ''} Nói lợi nhuận đang tăng tốc hay chững lại.`,
  });
}

// 8. BRIDGE — where the profit goes, four quarters (fundamental-analysis/2 statements): a company's cash bridge (profit →
// + D&A → − net capex → working capital → FCFE normalised), a bank's income bridge (TOI → − opex → PPOP → − provisions → PBT).
{
  const tpl = fa.profile?.template;
  const T = fa.statements?.ttm ?? null;
  const qs = (T?.quarters ?? []).map((q) => String(q).replace(/^(\d{4})-Q(\d)$/, 'Q$2/$1'));
  const span = qs.length ? `${qs.at(-1)}–${qs[0]}` : '4 quý';
  // A figure in tỷ prints with a thousands dot ("10.288"): the pack keeps it whole and in thousands (verify reads both ways).
  const tyText = (k, v) => { keep(`bridge.${k}`, Math.abs(v), 0); keep(`bridge.${k}.k`, Math.abs(v) / 1000, 3); return thousands(Math.abs(v)); };
  const yoyNote = (k, v) => (Number.isFinite(v) ? pct(keep(`bridge.${k}.yoy`, v, 1), 1) : undefined);
  let steps = [], beats = [], brief = '', title = '';
  if (tpl === 'bank' && fa.bank?.waterfall?.steps) {
    const S = Object.fromEntries(fa.bank.waterfall.steps.map((x) => [x.key, x]));
    const K = fa.bank.kpis ?? {};
    steps = [
      {key: 'toi', label: 'Tổng thu nhập hoạt động', value: S.toi.value, text: tyText('toi', S.toi.value), kind: 'total', beat: 0, note: yoyNote('toi', S.toi.yoyPct)},
      {key: 'opex', label: 'Chi phí hoạt động', value: S.opex.value, text: `−${tyText('opex', S.opex.value)}`, kind: 'sub', beat: 0},
      {key: 'ppop', label: 'Lợi nhuận trước dự phòng', value: S.ppop.value, text: tyText('ppop', S.ppop.value), kind: 'total', beat: 1, note: yoyNote('ppop', S.ppop.yoyPct)},
      {key: 'provisions', label: 'Chi phí dự phòng', value: S.provisions.value, text: `−${tyText('provisions', S.provisions.value)}`, kind: 'sub', beat: 2, note: yoyNote('provisions', S.provisions.yoyPct)},
      {key: 'pbt', label: 'Lợi nhuận trước thuế', value: S.pbt.value, text: tyText('pbt', S.pbt.value), kind: 'total', beat: 2, note: yoyNote('pbt', S.pbt.yoyPct)},
    ];
    title = `Thu nhập → lợi nhuận · ${span}`;
    beats = [
      beat(0, `Thu nhập hoạt động ${pct(S.toi.yoyPct, 1)}`, K.cirPct != null ? `CIR ${vi(keep('bank.cir', K.cirPct, 1), 1)}%` : '', 'green'),
      beat(1, `Trước dự phòng ${pct(S.ppop.yoyPct, 1)}`, 'Sức kiếm tiền tăng', 'green'),
      beat(3, `Dự phòng ${pct(S.provisions.yoyPct, 1)}`, `Trước thuế chỉ ${pct(S.pbt.yoyPct, 1)}`, 'red'),
    ];
    brief = `Cầu nối thu nhập 4 quý (${span}, fundamental-analysis/2 bank): ${fa.summary?.bullets?.find((b) => /^Bốn quý gần nhất/.test(b)) ?? ''} CIR ${vi(K.cirPct, 1)}% (năm trước ${vi(K.cirPrevPct, 1)}%); dự phòng chiếm ${vi(K.provisionsToPpopPct, 1)}% lợi nhuận trước dự phòng (năm trước ${vi(K.provisionsToPpopPrevPct, 1)}%); chi phí tín dụng ${vi(K.creditCostPct, 2)}%. Theo quý: ${(fa.bank.quarters ?? []).slice(0, 4).map((q) => `${q.period} trước dự phòng ${thousands(q.ppopBn)}, dự phòng ${thousands(q.provisionsBn)}, lãi ròng ${thousands(q.npBn)} tỷ`).join('; ')}. Beat 1 (câu 0) = thu nhập tăng mạnh và chi phí thấp. Beat 2 (câu 1) = lợi nhuận trước dự phòng tăng — sức kiếm tiền thật của ngân hàng. Beat 3 (câu 3) = dự phòng tăng gấp nhiều lần nên lợi nhuận trước thuế chỉ tăng ít: đây là điều cần theo dõi (chất lượng tài sản), không kết luận thay người xem.`;
  } else if (T && Number.isFinite(T.np)) {
    const wc = T.dWC ?? 0;
    steps = [
      {key: 'np', label: 'Lợi nhuận ròng', value: T.np, text: tyText('np', T.np), kind: 'total', beat: 0},
      {key: 'da', label: 'Cộng khấu hao', value: T.da ?? 0, text: `+${tyText('da', T.da ?? 0)}`, kind: 'add', beat: 0},
      {key: 'capex', label: 'Đầu tư tài sản ròng', value: -(T.netCapex ?? 0), text: `−${tyText('capex', T.netCapex ?? 0)}`, kind: 'sub', beat: 1},
      {key: 'wc', label: wc >= 0 ? 'Vốn lưu động tăng' : 'Vốn lưu động giảm', value: -wc, text: `${wc >= 0 ? '−' : '+'}${tyText('wc', wc)}`, kind: wc >= 0 ? 'sub' : 'add', beat: 1},
      {key: 'fcfe', label: 'FCFE chuẩn hóa', value: T.fcfeNormalized, text: `${T.fcfeNormalized < 0 ? '−' : ''}${tyText('fcfe', T.fcfeNormalized)}`, kind: 'total', beat: 2},
    ];
    const conv = T.np > 0 ? keep('bridge.fcfeToNp', T.fcfeNormalized / T.np, 2) : null;
    title = `Lợi nhuận → dòng tiền tự do · ${span}`;
    beats = [
      beat(0, `Lợi nhuận 4 quý ${tyText('np', T.np)} tỷ`, 'Cộng lại khấu hao', 'green'),
      beat(1, `Đầu tư ròng ${tyText('capex', T.netCapex ?? 0)} tỷ`, wc >= 0 ? `Vốn lưu động tăng ${tyText('wc', wc)} tỷ` : `Vốn lưu động giảm ${tyText('wc', wc)} tỷ`, 'gold'),
      beat(3, `FCFE chuẩn hóa ${T.fcfeNormalized < 0 ? '−' : ''}${tyText('fcfe', T.fcfeNormalized)} tỷ`, conv != null ? `Bằng ${vi(conv)} lần lợi nhuận` : '', T.fcfeNormalized >= 0 ? 'green' : 'red'),
    ];
    const Q = fa.quality ?? {};
    brief = `Cầu nối từ lợi nhuận tới dòng tiền tự do cho cổ đông (FCFE chuẩn hóa = lợi nhuận + khấu hao − đầu tư tài sản ròng − vốn lưu động tăng), 4 quý ${span}: lợi nhuận ${thousands(T.np)} tỷ, khấu hao ${thousands(T.da ?? 0)}, đầu tư ròng ${thousands(T.netCapex ?? 0)}, vốn lưu động ${wc >= 0 ? 'tăng' : 'giảm'} ${thousands(Math.abs(wc))}, còn ${thousands(T.fcfeNormalized)} tỷ. Dòng tiền kinh doanh thực tế 4 quý ${thousands(T.cfo ?? 0)} tỷ${Q.cash?.cfoToNp3y != null ? `; 3 năm: bằng ${vi(Q.cash.cfoToNp3y)} lần lợi nhuận` : ''}. ${Q.leverage?.netCash ? `Tiền và đầu tư ngắn hạn vượt nợ vay ${thousands(-Q.leverage.netDebtBn)} tỷ.` : ''} ${Q.growth?.divergence ? `Doanh thu 4 quý ${pct(Q.growth.revenueTtmYoYPct, 1)} trong khi lợi nhuận ${pct(Q.growth.npTtmYoYPct, 1)} — cần đọc thuyết minh, nói một câu.` : ''} Nói FCFE là "dòng tiền tự do cho cổ đông" (chữ FCFE chỉ đọc một lần). Beat 1 = lợi nhuận; beat 2 = phần phải đầu tư lại; beat 3 = phần thật sự thuộc về cổ đông.`;
  }
  if (steps.length) {
    scene('bridge', {
      eyebrow: `${SYM} · ${tpl === 'bank' ? 'Thu nhập và dự phòng' : 'Dòng tiền tự do'}`,
      beats,
      visual: {type: 'waterfall', title, unit: 'tỷ đồng', steps},
      cited: tpl === 'bank' ? ['bank.waterfall', 'bank.kpis'] : ['statements.ttm', 'quality.cash'],
      brief,
    });
  }
}

// 9. QUALITY — the scorecard that replaced CANSLIM (user 2026-12-01: "not need follow the CANSLIM"): the analyst's health
// checks of fundamental-analysis/2 — company: Piotroski, Altman Z'', Beneish, cash conversion, net cash, sustainable ROE;
// bank: CIR, provisions/PPOP, credit cost, NPL, coverage, NIM, CAR.
{
  const tpl = fa.profile?.template;
  const Q = fa.quality ?? {}, B = fa.bank ?? {}, P = fa.profitability ?? {}, VR = V.roe ?? {};
  const T = fa.statements?.ttm ?? {};
  // The scorecard prints `key` in a small badge (CANSLIM's letters): 1–3 characters that say the row.
  const BADGE = {f: 'F', z: 'Z', m: 'M', cfo3: '3N', cfo1: '4Q', debt: 'NỢ', roe: 'ROE', cir: 'CIR', prov: 'DP', cc: 'TD', npl: 'NX', cov: 'BP', nim: 'NIM', car: 'CAR', margin: 'KQ', cr: 'KH'};
  const row = (key, label, value, verdict) => ({key: BADGE[key] ?? key, label, value, verdict, _id: key});
  const tri = (x, good, ok, higherBetter = true) => (!Number.isFinite(x) ? 'na' : higherBetter ? (x >= good ? 'pass' : x >= ok ? 'warn' : 'fail') : (x <= good ? 'pass' : x <= ok ? 'warn' : 'fail'));
  const rows = [];
  if (tpl === 'bank') {
    const K = B.kpis ?? {};
    rows.push(row('cir', 'Chi phí / thu nhập (CIR)', `${vi(keep('q.cir', K.cirPct, 1), 1)}%`, tri(K.cirPct, 35, 45, false)));
    rows.push(row('prov', 'Dự phòng / LN trước dự phòng', `${vi(keep('q.provPpop', K.provisionsToPpopPct, 1), 1)}% · năm trước ${vi(keep('q.provPpopPrev', K.provisionsToPpopPrevPct, 1), 1)}%`,
      Number.isFinite(K.provisionsToPpopPct) && Number.isFinite(K.provisionsToPpopPrevPct) && K.provisionsToPpopPct - K.provisionsToPpopPrevPct >= 5 ? 'fail' : tri(K.provisionsToPpopPct, 20, 35, false)));
    rows.push(row('cc', 'Chi phí tín dụng', `${vi(keep('q.creditCost', K.creditCostPct, 2), 2)}%`, tri(K.creditCostPct, 1, 1.5, false)));
    rows.push(row('npl', 'Nợ xấu', `${vi(keep('q.npl', P.nplPct, 2), 2)}%`, tri(P.nplPct, 1.5, 3, false)));
    rows.push(row('cov', 'Bao phủ nợ xấu', `${vi(keep('q.coverage', P.coveragePct, 0), 0)}%`, tri(P.coveragePct, 150, 100)));
    rows.push(row('nim', 'NIM', `${vi(keep('q.nim', P.nimPct, 2), 2)}%`, tri(P.nimPct, 3, 2.5)));
    if (B.car?.pct != null) rows.push(row('car', `CAR (${B.car.date.slice(0, 4)})`, `${vi(keep('q.car', B.car.pct, 2), 2)}%`, tri(B.car.pct, 10, 8)));
  } else if (tpl === 'corporate') {
    if (Q.piotroski) rows.push(row('f', `Piotroski F (${Q.piotroski.year})`, `${keep('q.piotroski', Q.piotroski.score, 0)}/${keep('q.piotroskiOf', Q.piotroski.of, 0)}`, {strong: 'pass', mid: 'warn', weak: 'fail'}[Q.piotroski.zone] ?? 'na'));
    if (Q.altman) rows.push(row('z', "Altman Z''", `${vi(keep('q.altman', Q.altman.z))} · ${{safe: 'an toàn', grey: 'vùng xám', distress: 'rủi ro'}[Q.altman.zone]}`, {safe: 'pass', grey: 'warn', distress: 'fail'}[Q.altman.zone]));
    if (Q.beneish) { keep('q.beneishThreshold', -1.78, 2); keep('q.beneishThresholdAbs', 1.78, 2); keep('q.beneishAbs', Math.abs(Q.beneish.m), 2); rows.push(row('m', 'Beneish M', `${signed(keep('q.beneish', Q.beneish.m))} · ngưỡng −1,78`, Q.beneish.flag ? 'fail' : 'pass')); }
    if (Q.cash?.cfoToNp3y != null) rows.push(row('cfo3', 'Tiền / lợi nhuận 3 năm', `${vi(keep('q.cfo3', Q.cash.cfoToNp3y))} lần`, tri(Q.cash.cfoToNp3y, 1, 0.8)));
    if (Number.isFinite(T.cfo) && T.np > 0) rows.push(row('cfo1', 'Tiền / lợi nhuận 4 quý', `${vi(keep('q.cfo1', T.cfo / T.np))} lần`, tri(T.cfo / T.np, 1, 0.6)));
    if (Q.leverage) rows.push(Q.leverage.netCash
      ? row('debt', 'Tiền ròng', `${thousands(keep('q.netCash', -Q.leverage.netDebtBn, 0))} tỷ`, 'pass', keep('q.netCash.k', -Q.leverage.netDebtBn / 1000, 3))
      : row('debt', 'Nợ ròng / EBITDA', `${vi(keep('q.ndEbitda', Q.leverage.netDebtToEbitda))} lần`, tri(Q.leverage.netDebtToEbitda, 2, 3, false)));
    if (VR.usedPct != null) rows.push(row('roe', VR.basis === 'median5y' ? 'ROE bền vững (5 năm)' : 'ROE', `${vi(keep('q.roe', VR.usedPct, 1), 1)}%`, tri(VR.usedPct, 15, 10)));
  } else {
    if (VR.usedPct != null) rows.push(row('roe', VR.basis === 'median5y' ? 'ROE bền vững (5 năm)' : 'ROE', `${vi(keep('q.roe', VR.usedPct, 1), 1)}%`, tri(VR.usedPct, 15, 10)));
    if (P.marginLoansToEquityPct != null) rows.push(row('margin', 'Cho vay ký quỹ / vốn chủ', `${vi(keep('q.margin', P.marginLoansToEquityPct, 0), 0)}%`, tri(P.marginLoansToEquityPct, 100, 150, false)));
    if (P.combinedRatioPct != null) rows.push(row('cr', 'Tỷ lệ kết hợp', `${vi(keep('q.cr', P.combinedRatioPct, 1), 1)}%`, tri(P.combinedRatioPct, 95, 100, false)));
  }
  const SHORT_Q = {f: 'Piotroski', z: "Altman Z''", m: 'Beneish', cfo3: 'tiền 3 năm', cfo1: 'tiền 4 quý', debt: Q.leverage?.netCash ? 'tiền ròng' : 'nợ ròng', roe: 'ROE', cir: 'CIR',
    prov: 'dự phòng', cc: 'chi phí tín dụng', npl: 'nợ xấu', cov: 'bao phủ nợ xấu', nim: 'NIM', car: 'CAR', margin: 'ký quỹ', cr: 'tỷ lệ kết hợp'};
  const passN = rows.filter((r) => r.verdict === 'pass').length;
  keep('quality.pass', passN, 0);
  keep('quality.total', rows.length, 0);
  const worst = rows.find((r) => r.verdict === 'fail') ?? rows.find((r) => r.verdict === 'warn') ?? null;
  const best = rows.find((r) => r.verdict === 'pass') ?? null;
  scene('quality', {
    eyebrow: `${SYM} · Sức khỏe tài chính`,
    beats: [
      beat(0, `Sức khỏe: ${passN}/${rows.length} chỉ tiêu tốt`, tpl === 'bank' ? 'Hiệu quả và rủi ro' : 'Lợi nhuận có đi kèm tiền?', passN >= rows.length * 0.6 ? 'green' : 'gold'),
      ...(best ? [beat(1, `Điểm tựa: ${SHORT_Q[best._id] ?? best.label}`, best.value, 'green')] : []),
      ...(worst ? [beat(2, `Theo dõi: ${SHORT_Q[worst._id] ?? worst.label}`, worst.value, 'red')] : []),
    ],
    visual: {type: 'scorecard', title: `Sức khỏe tài chính · ${SYM} · ${dm(DATE)}/${DATE.slice(0, 4)}`, total: `${passN}/${rows.length} TỐT`, rows: rows.map(({_id, ...r}) => r),
      emphasis: [...(best ? [{beat: 1, keys: [best.key], until: 1}] : []), ...(worst ? [{beat: best ? 2 : 1, keys: [worst.key]}] : [])]},
    cited: tpl === 'bank' ? ['bank.kpis', 'profitability', 'bank.car'] : ['quality', 'statements.ttm', 'valuation.roe'],
    brief: `Bảng sức khỏe tài chính thay cho CANSLIM (người dùng 1/12: "not need follow the CANSLIM"). Các dòng: ${rows.map((r) => `${r.label} ${r.value} (${{pass: 'tốt', warn: 'cần lưu ý', fail: 'xấu', na: 'không có số'}[r.verdict]})`).join('; ')}. ${tpl === 'corporate' ? `Piotroski: ${(Q.piotroski?.tests ?? []).map((t) => `${t.pass ? '✓' : '✗'} ${t.label}`).join(', ')}. ${fa.risks?.find((r) => r.key === 'cash-ttm')?.text ?? ''}` : ''} Câu 0 (beat 1): bảng này đo gì, nói bằng lời đời thường (lợi nhuận có thật, có đi kèm tiền, bảng cân đối có vững). Câu 1: điểm tựa. Câu 2: điểm cần theo dõi. Không đọc hết các dòng; tên chỉ số (Piotroski, Altman) chỉ nói một lần nếu cần.`,
  });
}

// 10. VALUATION — the football field (fundamental-analysis/2 valuation.models, range, reverse): every method's range of
// intrinsic value on one axis, the stock's own 5-year band beside them, the blend, the price as a line. Values are
// "giá trị nội tại theo mô hình" (user 2026-12-01, decision 2); a headline never carries one fair price (director 1/12).
{
  const G = V.range ?? null;
  const SHORT = {fcfe: 'FCFE 2 giai đoạn', fcff: 'FCFF theo WACC', rim: 'Thu nhập thặng dư', gordonPb: 'P/B theo ROE', valueDriverPe: 'P/E theo ROE', peers: 'Trung vị nhóm', history: 'Lịch sử 5 năm'};
  const kindOrder = {model: 0, peer: 1, history: 2};
  const ms = (V.models ?? []).filter((m) => m.applicable && Number.isFinite(m.lo) && Number.isFinite(m.hi))
    .sort((a, b) => (kindOrder[a.kind] ?? 3) - (kindOrder[b.kind] ?? 3) || (b.weightPct ?? 0) - (a.weightPct ?? 0)).slice(0, 7);
  const rows = ms.map((m) => ({
    key: m.key, label: SHORT[m.key] ?? m.label, kind: m.kind, lo: m.lo, hi: m.hi, base: m.base,
    loText: vi(keep(`val.${m.key}.lo`, m.lo, 1), 1), hiText: vi(keep(`val.${m.key}.hi`, m.hi, 1), 1), baseText: vi(keep(`val.${m.key}.base`, m.base, 1), 1),
    ...(m.weightPct > 0 ? {weight: `${keep(`val.${m.key}.w`, m.weightPct, 0)}%`} : {}),
    beat: m.kind === 'model' ? 0 : 1,
  }));
  const vals = [...rows.flatMap((r) => [r.lo, r.hi]), close, G?.lo, G?.hi].filter(Number.isFinite);
  const lo = Math.min(...vals), hi = Math.max(...vals), spanV = hi - lo;
  const step = spanV > 90 ? 20 : spanV > 45 ? 10 : 5;
  const min = Math.max(0, Math.floor((lo - spanV * 0.04) / step) * step), max = Math.ceil((hi + spanV * 0.04) / step) * step;
  const ticks = [];
  for (let t = min; t <= max + 1e-9; t += step) ticks.push({value: t, text: String(t)});
  const nModels = ms.filter((m) => m.kind === 'model').length;
  const histZone = V.verdict?.zone ?? null;
  const peersZone = V.verdict?.vsPeers?.zone ?? null;
  const gap = G?.gapPct ?? null;
  const X = V.reverse ?? null;
  scene('valuation', {
    eyebrow: `${SYM} · Giá trị nội tại · ${nModels} phương pháp`,
    beats: [
      beat(0, `${nModels} phương pháp định giá`, fa.profile?.template === 'bank' ? 'Theo ROE và sổ sách' : 'Theo dòng tiền và ROE', 'gold'),
      beat(1, histZone ? `So với lịch sử: vùng ${histZone}` : 'So với lịch sử', peersZone ? `So với nhóm: ${peersZone}` : '', histZone === 'thấp' ? 'green' : histZone === 'cao' ? 'red' : 'gold'),
      ...(G ? [beat(3, `Giá ${G.zone === 'below' ? 'dưới' : G.zone === 'above' ? 'trên' : 'trong'} vùng tổng hợp`, gap != null ? `Điểm giữa ${gap >= 0 ? 'cao hơn' : 'thấp hơn'} ${vi(keep('val.gapAbs', Math.abs(gap), 1), 1)}%` : '', G.zone === 'above' ? 'red' : G.zone === 'inside' && gap != null && gap < 0 ? 'gold' : 'green')] : []),
    ],
    visual: {type: 'football', title: `Giá trị nội tại theo mô hình · ${SYM}`, unit: 'nghìn đồng/cp', min, max, ticks,
      price: {value: close, text: vi(close), label: `Giá ${dm(DATE)}`}, rows,
      ...(G ? {blend: {lo: G.lo, hi: G.hi, loText: vi(keep('val.blend.lo', G.lo, 1), 1), hiText: vi(keep('val.blend.hi', G.hi, 1), 1), label: 'Vùng tổng hợp', beat: 2}} : {})},
    cited: ['valuation.models', 'valuation.range', 'valuation.reverse', 'valuation.costOfCapital', 'valuation.verdict'],
    brief: `Định giá nhiều phương pháp (fundamental-analysis/2; người dùng 1/12: "expert finance follow the eval the price: P/E, ROE, FCFE, P/B"). Giá ${vi(close)}. Từng phương pháp (giá trị nội tại theo mô hình, nghìn đồng/cp): ${(V.models ?? []).map((m) => m.applicable ? `${m.label} ${vi(m.base, 1)} (khoảng ${vi(m.lo, 1)}–${vi(m.hi, 1)}, trọng số ${m.weightPct}%)` : `${m.label}: không áp dụng — ${m.why}`).join('; ')}. ${fa.valuation?.verdict?.vsIntrinsic?.text ?? ''} Giả định: chi phí vốn chủ ${vi(V.costOfCapital?.costOfEquityPct)}% (lợi suất trái phiếu ${vi(V.costOfCapital?.rfPct, 1)}% + beta ${vi(V.costOfCapital?.betaAdjusted)} × phần bù ${vi(V.costOfCapital?.erpPct)}%)${V.costOfCapital?.waccPct != null ? `, WACC ${vi(V.costOfCapital.waccPct)}%` : ''}, tăng trưởng dài hạn ${V.costOfCapital?.terminalGrowthPct}%, ROE dùng ${vi(V.roe?.usedPct, 1)}% (${{median5y: 'trung vị 5 năm, thấp hơn ROE hiện tại', normalized: 'bỏ quý đột biến', ttm: '4 quý'}[V.roe?.basis] ?? ''}). ${X?.kind === 'fcfe-growth' && X.impliedGrowthPct != null ? `Giá hiện tại hàm ý dòng tiền tự do cho cổ đông tăng ${pct(X.impliedGrowthPct, 1)}/năm trong ${X.years} năm — nói câu này.` : X?.kind === 'roe' && X.impliedRoePct != null ? `P/B hiện tại hàm ý ROE dài hạn ${vi(X.impliedRoePct, 1)}% — so với ROE đang dùng ${vi(V.roe?.usedPct, 1)}%, nói câu này.` : ''} Lịch sử 5 năm: ${histZone ?? '—'} (dải lịch sử ${vi(V.models?.find((m) => m.key === 'history')?.lo, 1)}–${vi(V.models?.find((m) => m.key === 'history')?.hi, 1)}: bội số từng cao hơn nhiều — giải thích vì sao lịch sử và dòng tiền nói khác nhau). So với nhóm: ${V.verdict?.vsPeers?.text ?? '—'}. Beat 1 (câu 0) = có ${nModels} cách định giá, chúng dựa vào gì. Beat 2 (câu 1–2) = lịch sử và nhóm ngành nói gì. Beat 3 (câu 3) = giá nằm đâu so với vùng tổng hợp và giá đang hàm ý điều gì. Gọi là "giá trị nội tại theo mô hình"; KHÔNG "giá mục tiêu", KHÔNG "rẻ nên mua"; headline không bao giờ in một mức giá hợp lý.`,
  });
}

// 11. SCENARIO — the two branches at the technical levels, the intrinsic range, the two roles.
{
  const p = PD;
  const sc = MTF.scenarios ?? [];
  // technical-analysis names each branch's side; an older ta.json without it is read from the wording.
  const up = sc.find((s) => s.side === 'up') ?? sc.find((s) => /vượt|lấy lại|trên/i.test(s.if)) ?? null;
  const upTurn = sc.find((s) => s.side === 'up-structure') ?? null;
  const down = sc.find((s) => s.side === 'down') ?? sc.find((s) => /thủng|mất|dưới/i.test(s.if)) ?? null;
  const lowZone = (V.zones ?? []).find((z) => /thấp/.test(z.zone)) ?? null;
  const inLowZone = lowZone ? (lowZone.current === true || (lowZone.priceTo != null && close <= lowZone.priceTo)) : false;
  const roles = basic
    ? (() => {
      const g = MR.formats.weekly.picklist.groups.types.find((t) => t.key === 'basic');
      return {source: 'basic', holder: g.roles.holder, notHolder: g.roles.notHolder};
    })()
    // Other stocks: the channel's method (symbol-reviewer/3 rolesOf), which technical-analysis carries as channelMethod when
    // the daily run pulled the stock's terminal analysis for the session; without it the payoff beat has no roles.
    : {source: ta.channelMethod?.roles ? 'method' : 'none', holder: ta.channelMethod?.roles?.holder ?? null, notHolder: ta.channelMethod?.roles?.notHolder ?? null};
  const visible = (price) => {
    const yy = p.y(price);
    return yy > crop.y + 0.03 && yy < (STOCK.calib.paneFrac?.[3] ?? 0.655) - 0.01;
  };
  const marks = [];
  // Mid-chart, BELOW a level that the older candles sit above, there is room. The near up level stays on the down beat (the
  // pair around the price), the far one leaves when the down branch comes in, and the role plates take the near pair's two
  // places on the payoff beat.
  const xL = p.x(Math.round(p.lastI * 0.42));
  // Beats 1–2 are the two branches, each level carrying its words on its own line; the payoff beat keeps only the two lines
  // the roles stand on — the up line (where a rebound is met) for the holder, the down line for the one without shares.
  // No "→ next level" on a branch label: an arrow to a price reads as a target, and the next level is never drawn or said
  // (director + viewer 1/12). The label says what crossing the line means.
  const turnAbove = upTurn && up && upTurn.level > up.level;
  if (up?.level != null && visible(up.level)) marks.push(level(p, keep('sc.up', up.level), `Vượt ${vi(up.level)}${turnAbove ? ' · mới là hồi' : ''}`, 'gold', 0, 1));
  // The far up level (the first reversal signal) is the up beat's alone: on the down beat the near pair brackets the price
  // and the camera pushes in to the last candles. Kept on, its plate (moved off the line into free room by plateRoom)
  // met the near level's plate at the left edge mid-push and jumped a frame (FPT 1/12/2026, frame-audit).
  if (upTurn?.level != null && visible(upTurn.level)) marks.push(level(p, keep('sc.upTurn', upTurn.level), `Đảo chiều đầu tiên · ${vi(upTurn.level)}`, 'green', 0, 0));
  if (down?.level != null && visible(down.level)) marks.push(level(p, keep('sc.down', down.level), `Thủng ${vi(down.level)}${TF.D?.trend?.direction === 'down' ? ' · giảm tiếp' : ''}`, 'red', 1, 1));
  if (roles.holder?.plate && up?.level != null && visible(up.level)) marks.push(level(p, up.level, roles.holder.plate, 'gold', 2));
  // The basic group's not-holder role is about the VALUATION zone, not a price: on the breakdown line it read as "buy at
  // 48,95" (director + viewer 1/12). It stands free, above the latest candles; the method's roles keep their line.
  if (roles.notHolder?.plate && roles.source === 'basic') marks.push({...label(p.x(p.lastI) - 0.02, Math.max(crop.y + 0.08, p.y(up?.level ?? close) - 0.075), roles.notHolder.plate, 'white', 2), anchor: 'end'});
  else if (roles.notHolder?.plate && down?.level != null && visible(down.level)) marks.push(level(p, down.level, roles.notHolder.plate, 'white', 2));
  const shots = [shotAt(0, centre.x, p.y(up?.level ?? close) - 0.02, 1.15, 'tilt'), shotAt(1, p.x(p.lastI) - 0.22, p.y(close) - 0.01, 1.35, 'push_in'), shotAt(2, centre.x, p.y(close) - 0.04, 1.1, 'static')];
  scene('scenario', {
    eyebrow: `${SYM} · Kịch bản`,
    beats: [
      beat(0, up ? `Nếu vượt ${vi(up.level)}` : 'Nhánh tích cực', upTurn && up && upTurn.level > up.level ? 'Mới chỉ là nhịp hồi' : (up?.next != null ? `Kế tiếp ${vi(up.next)}` : ''), 'gold'),
      beat(1, down ? `Nếu thủng ${vi(down.level)}` : 'Nhánh tiêu cực', TF.D?.trend?.direction === 'down' ? 'Đà giảm nối dài' : down?.next != null ? `Hỗ trợ kế · ${vi(down.next)}` : 'Đáy mới', 'red'),
      roles.holder?.headline && roles.notHolder?.headline
        ? beat(2, roles.holder.headline, roles.notHolder.headline, 'gold')
        : beat(2, V.verdict?.zone ? `Định giá: vùng ${V.verdict.zone}` : 'Chờ xác nhận', MTF.alignment ? `Ba khung: ${{'aligned-down': 'cùng giảm', 'aligned-up': 'cùng tăng'}[MTF.alignment] ?? 'chưa đồng thuận'}` : '', 'gold'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['mtf.scenarios', 'valuation.range', 'valuation.zones', 'valuation.justifiedPb', 'roles'],
    brief: `Ghép hai phân tích (kỹ thuật: ${{'aligned-down': 'ba khung cùng giảm', 'aligned-up': 'ba khung cùng tăng'}[MTF.alignment] ?? `các khung chưa đồng thuận (${MTF.alignment ?? '—'})`}${WYTF.W ? `, Wyckoff khung tuần: ${nowLabel(WYTF.W)}` : ''}; cơ bản: P/B ${vi(V.pb?.current)} ${inLowZone ? 'trong vùng định giá thấp so với 5 năm' : ''}${V.verdict?.vsRoe?.text ? `; ${V.verdict.vsRoe.text}` : ''}). Mốc: ${upTurn ? `tín hiệu đảo chiều ĐẦU TIÊN của khung ngày là đóng cửa trên ${vi(upTurn.level)} (không nói "chỉ khi" — mốc phủ định của khung tuần ${vi((WYTF.W ?? WY).invalidation?.price)} là bước sau)` : '—'}. Nhánh tích cực: nếu ${up?.if ?? '—'} thì ${up?.then ?? '—'}${upTurn ? `; chỉ khi ${upTurn.if.charAt(0).toLowerCase()}${upTurn.if.slice(1)} thì ${upTurn.then}` : ''}. Nhánh tiêu cực: nếu ${down?.if ?? '—'} thì ${down?.then ?? '—'}. Định giá: ${fa.valuation?.verdict?.vsIntrinsic?.text ?? '—'} Hai câu cuối là HAI VAI, nói ĐÚNG câu này (${roles.source === 'basic' ? `${SYM} thuộc nhóm Cổ phiếu cơ bản trong danh sách tuần của kênh — vai người dùng chốt 22/11; "vùng định giá thấp" của câu thứ hai chính là vùng P/B của FA` : 'rolesOf của phương pháp'}): «${roles.holder?.say ?? '—'}» rồi «${roles.notHolder?.say ?? '—'}».`,
  });
  scenes.at(-1)._roles = roles;
}

// 12. OUTRO.
scene('outro', {
  eyebrow: 'Theo dõi tiếp',
  beats: [beat(0, 'Thả tim, chia sẻ, theo dõi', 'Cập nhật sau mỗi phiên', 'gold')],
  visual: {type: 'outro', logo: R.logo, brand: R.brand, kicker: 'Chứng khoán', pill: 'Thả tim · Chia sẻ · Theo dõi', line: 'Cập nhật sau mỗi phiên'},
  headline: {line1Baseline: 1338, line2Baseline: 1418, maxFontSize: 60, footnoteY: 1484},
  brief: 'Một câu: thả tim, chia sẻ và theo dõi Chứng Vịt để cập nhật sớm nhất những biến động của thị trường. Không số, không thuật ngữ.',
});

// ------------------------------------------------------------------ keep the writer's work, write the files

const old = tryJson(CONTENT);
const sameEdition = !flag('fresh') && old?.symbol === SYM && old?.edition === DATE;
if (sameEdition) {
  for (const s of scenes) {
    const o = old.scenes.find((x) => x.id === s.id);
    if (!o?.narration) continue;
    s.narration = o.narration;
    for (const [k, b] of s.beats.entries()) {
      if (o.beats?.[k]?.atSentence != null) b.atSentence = o.beats[k].atSentence;
      if (o.beats?.[k]?.at != null) b.at = o.beats[k].at;
    }
    for (const f of ['duration', 'audio', 'sentenceStarts', 'voicePace']) if (o[f] != null) s[f] = o[f];
  }
}

const reel = {
  title: `${SYM} · kỹ thuật & cơ bản · ${dm(DATE)}/${DATE.slice(0, 4)}`,
  symbol: SYM,
  edition: DATE,
  format: 'stock',
  status: sameEdition && ['enriched', 'reviewed'].includes(old.status) && scenes.every((x) => x.narration) ? old.status : 'scaffolded',
  rules: RULES,
  facts: FACTS,
  disclaimer: R.disclaimer,
  footer: R.footer,
  logo: R.logo,
  ticker: {symbol: SYM, timeframe: '1D', last: close, prev: ta.price?.prevClose ?? null, asOf: DATE},
  scenes,
  unsupported: sameEdition ? (old.unsupported ?? []) : [],
};

const facts = {
  symbol: SYM,
  asOf: DATE,
  source: {ta: `content/stocks/${SYM}/${DATE}/ta.json`, fa: `content/stocks/${SYM}/${DATE}/fa.json`, photos: `public/${SHOT_DIR}/`, generatedAt: new Date().toISOString()},
  price: {close, changePercent, high52w, low52w, fromHigh52wPercent: fromHigh, prevClose: ta.price?.prevClose ?? null},
  fireant: {m: {ma50: FMA.m.ma50, ma200: FMA.m.ma200}, w: {ma50: FMA.w.ma50, ma200: FMA.w.ma200}, d: {ma50: FMA.d.ma50, ma200: FMA.d.ma200}},
  month: monthStory,
  shown: Object.fromEntries(shown),
  wyckoff: {tf: WY.tf, schematic: WY.schematic, phase: WY.phase, confidence: WY.confidence, range: WY.range ?? null, events: (WY.events ?? []).map((e) => ({type: e.type, t: e.t, price: e.price})), invalidation: WY.invalidation ?? null},
  levels: {d: TF.D?.levels ?? null, w: TF.W?.levels ?? null, m: TF.M?.levels ?? null},
  scenarios: MTF.scenarios ?? [],
  wyckoffByTf: Object.fromEntries(Object.entries(WYTF).filter(([, w]) => w).map(([k, w]) => [k, {schematic: w.schematic, phase: w.phase, now: w.now ?? null, range: w.range ?? null, phases: w.phases ?? [], events: (w.events ?? []).map((e) => ({type: e.type, t: e.t, price: e.price, volumeRatio: e.volumeRatio ?? null})), invalidation: w.invalidation ?? null}])),
  patterns: ta.patterns ?? null,
  cycles: ta.cycles ?? null,
  quality: fa.quality ?? null,
  bank: fa.bank ? {waterfall: fa.bank.waterfall, kpis: fa.bank.kpis, car: fa.bank.car} : null,
  statements: {ttm: fa.statements?.ttm ?? null},
  valuation: {pb: {current: V.pb?.current, bvps: V.pb?.bvps, y5: V.pb?.stats?.y5 ?? null}, pe: {current: V.pe?.current, epsTtm: V.pe?.epsTtm, y5: V.pe?.stats?.y5 ?? null}, zones: V.zones ?? [], verdict: V.verdict ?? null, peers: V.peers?.median ?? null, justifiedPb: V.justifiedPb ?? null,
    models: (V.models ?? []).map(({grid, ...m}) => m), range: V.range ?? null, reverse: V.reverse ?? null, costOfCapital: V.costOfCapital ?? null, roe: V.roe ?? null},
  earnings: {quarters: [...(fa.quarters ?? [])].sort((a, b) => String(a.fiscalDate).localeCompare(String(b.fiscalDate))).slice(-12).map((q) => ({period: q.period, netProfitBn: q.netProfitBn, netProfitYoYPct: q.netProfitYoYPct})), roePct: fa.profitability?.roePct ?? null, growth: fa.growth ?? null},
  market: market ? {status: market.state?.status, label: market.state?.label, distribution: market.distribution?.count} : null,
  weekList: weekRow ? {group: weekRow.group, groupName: weekRow.groupName, watchUp: weekRow.watchUp, watchDown: weekRow.watchDown, status: weekRow.status} : null,
  roles: scenes.find((s) => s.role === 'scenario')?._roles ?? null,
};

// The writer's brief.
const brief = [
  `# ${SYM} · stock-video · ${DATE}`,
  '',
  `Một người viết cho cả reel (writer.md của stock-video). Giọng trader, số đọc bằng chữ, mã đánh vần do máy làm (viết ${SYM}).`,
  `Mỗi scene: số chữ nhắm \`_words\`, câu mà beat neo vào (\`atSentence\`, đếm từ 0) phải NÓI đúng ý headline của beat đó.`,
  '',
  ...scenes.flatMap((s) => [
    `## ${s.id} · ${s.role} · ~${s._words} chữ`,
    `Việc của vai: ${R.arc.roles[s.role].job}`,
    `Beats: ${s.beats.map((b, k) => `[beat ${k + 1} @câu ${b.atSentence}] ${b.line1} / ${b.line2}`).join('  ·  ')}`,
    `Số và ý: ${s._brief}`,
    '',
  ]),
].join('\n');

writeJson(CONTENT, reel);
writeJson(FACTS, facts);
const briefRel = `${stockDir(SYM, DATE)}/video.brief.md`;
mkdirSync(dirname(abs(briefRel)), {recursive: true});
writeFileSync(abs(briefRel), brief + '\n');
console.log(`${SYM} ${DATE}: ${scenes.length} scenes → ${CONTENT} (${reel.status}${sameEdition ? ', narration kept where the id held' : ''}), ${FACTS}, ${briefRel}`);
console.log(`  roles: ${facts.roles?.source ?? '—'}${basic ? ' (Cổ phiếu cơ bản of the weekly list)' : ''} · market: ${facts.market?.label ?? '—'} · month: ${monthBelowMa50 ? 'closed under' : 'above'} the monthly MA50 after ${aboveRun} months`);
