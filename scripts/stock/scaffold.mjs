#!/usr/bin/env node
/**
 * stock-video scaffold — ONE stock, technical + fundamental, one reel (user 2026-11-30: "After done 2 skills above, combine
 * it together to make the video with the stock: VCB (TA & FA)").
 *
 *   node scripts/stock/scaffold.mjs <SYM> [--date=YYYY-MM-DD] [--fresh] [--out=<reel.json>]
 *
 * Reads
 *   content/stocks/<SYM>/<DATE>/ta.json   technical-analysis skill (price action per timeframe, Wyckoff, MTF synthesis)
 *   content/stocks/<SYM>/<DATE>/fa.json   fundamental-analysis skill (growth, CANSLIM, valuation zones)
 *   public/shots/stocks/<sym>/<DATE>/<sym>-fireant-{m,w,d}.png + .calib.json + .ma.json + .bars.json (scripts/stock/shots.mjs)
 *   content/review-daily.facts.json       the channel's market state (CANSLIM's M) and the weekly list's group of the stock
 * Writes
 *   content/stock-video.json              the reel (composition StockVideo): scenes, beats (headlines), visuals with marks
 *                                         and per-beat camera — narration left for the ONE writer (video.brief.md)
 *   content/stock-video.facts.json        every number a headline, a mark or a panel may show, rounded as shown
 *   content/stocks/<SYM>/<DATE>/video.brief.md   the writer's brief, scene by scene
 *
 * A re-scaffold of the same symbol and session keeps the narration (and the beats' atSentence) of every scene whose id
 * did not change, unless --fresh. Exit 2 = an input is missing.
 *
 * Story (vox-director hook → payoff, the channel's order "price action first, then the method"):
 *   hook       the close and the one strange fact of the first frame, a question the reel answers at the end
 *   month      FireAnt monthly: the multi-year trend and where the price sits against FireAnt's monthly MA50
 *   week       FireAnt weekly: the Wyckoff range, its events and phase (technical-analysis wyckoff)
 *   day        FireAnt daily: structure, nearest levels, trendline, last candle, FireAnt MA50/MA200
 *   earnings   net profit per quarter and its growth against the same quarter of the year before (C and A)
 *   canslim    the seven criteria as a scorecard
 *   valuation  P/B and P/E against their own five years (mean, ±1 sd), the low / fair / high zones in price
 *   scenario   if … then at the technical levels, the valuation zone drawn on the daily chart, then the two roles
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
const CS = fa.canslim ?? {};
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

// 2. MONTH — the multi-year trend against FireAnt's monthly MA50.
{
  const p = PM;
  const last = p.vis.at(-1);
  const ma = monthStory.ma50;
  const pathEnd = FMA.m.path50?.at(-1);
  const marks = [
    ma != null ? label((pathEnd?.[0] ?? p.x(p.lastI)) - 0.24, (pathEnd?.[1] ?? p.y(ma)) + 0.04, `MA50 tháng · ${vi(ma)}`, 'green', 0) : null,
    firstAbove ? circle(p, firstAbove, p.vis[p.indexOf(firstAbove)]?.l ?? close, 'white', 0, 0) : null,
    circle(p, last.t, close, 'red', 1),
    // Every month of the run under MA50 gets its ring, not only the last ("2 tháng đóng dưới MA50" with one ring, viewer 1/12).
    ...(monthBelowMa50 ? p.vis.filter((b) => b.t >= monthStory.sideSince && b.t < last.t).map((b) => circle(p, b.t, b.c, 'red', 1)) : []),
    label(p.x(p.lastI) - 0.22, p.y(close) + 0.045, `Tháng ${Number(last.t.slice(5, 7))} · ${pct(monthChange)}`, 'red', 1),
  ];
  const shots = [shotAt(0, centre.x, centre.y, 1, 'pull_out'), shotAt(1, p.x(p.lastI) - 0.1, p.y(close) - 0.06, 2, 'push_in')];
  scene('month', {
    eyebrow: `${SYM} · Khung tháng`,
    beats: [
      beat(0, monthBelowMa50 && monthStory.previousSinceYear ? `Trên MA50 tháng từ ${monthStory.previousSinceYear}` : monthBelowMa50 ? 'Xu hướng nhiều năm' : `Trên MA50 tháng từ ${Number(String(monthStory.sideSince).slice(0, 4))}`, (monthBelowMa50 ? monthStory.previousMonths : monthStory.sideMonths) >= 60 ? 'Xu hướng tăng dài hạn' : `MA50 tháng · ${vi(ma)}`, 'green'),
      beat(1, monthBelowMa50 ? `${monthStory.sideMonths} tháng đóng dưới MA50` : `Tháng ${Number(last.t.slice(5, 7))} vẫn trên MA50`, monthBelowMa50 && TF.M?.trend?.direction === 'down' ? 'Xu hướng tháng đã gãy' : `Tháng ${Number(last.t.slice(5, 7))}: ${pct(monthChange)}`, monthBelowMa50 ? 'red' : 'green'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['month.ma50', 'month.previousSinceYear', 'month.sideMonths', 'month.monthChangePercent', 'timeframes.M.trend'],
    brief: `Khung tháng FireAnt: ${TF.M?.trend?.why ?? ''} ${monthBelowMa50 ? `Giá đóng tháng trên MA50 tháng của FireAnt liên tục ${aboveRun} tháng (từ ${firstAbove ? mY(firstAbove) : '—'}${monthStory.previousFromLineStart ? ' — tức là từ khi đường MA50 tháng bắt đầu có trên chart' : ''}), rồi ${monthStory.sideMonths} tháng gần nhất (từ ${mY(monthStory.sideSince)}) đóng DƯỚI đường đó (${vi(ma)}).` : `Giá đóng tháng trên MA50 tháng của FireAnt (${vi(ma)}) liên tục ${monthStory.sideMonths} tháng.`} Tháng ${mY(last.t)}: ${pct(monthChange)}${TF.M?.candle?.read ? ` — ${TF.M.candle.read}` : ''}. Beat 1 = chuỗi nhiều năm (câu 0); beat 2 = các tháng gần nhất dưới MA50 tháng và cây nến tháng này.`,
  });
}

// 3. WEEK — Wyckoff on the weekly chart.
{
  const p = PW;
  const rg = WY.range;
  const ev = (WY.events ?? []).filter((e) => e.t >= p.vis[0].t);
  const marks = [];
  if (rg) {
    marks.push(boxMark(p, rg.from, rg.to ?? p.vis.at(-1).t, rg.high, rg.low, 'gold', 0));
    marks.push(label(p.xOf(rg.from) ?? p.x(0), p.y(rg.high) - 0.03, `Biên ${vi(keep('wy.range.low', rg.low))}–${vi(keep('wy.range.high', rg.high))}`, 'gold', 0));
  }
  // The supply events (climax top, upthrust, weakness) are red, the demand ones green; the first half of the events lands
  // on beat 2, the rest (the latest — what the phase is read from) on beat 3.
  const supply = (type) => /SOW|LPSY|UT|BC|PSY/.test(type);
  // The chart says what each event IS, in Vietnamese, the way the voice says it (viewer 1/12: "BC · AR · SOW · LPSY" on
  // screen while the voice said "đỉnh cao trào", "thủng đáy vùng", "hồi yếu" — a wall of acronyms where scrollers left).
  const dist = /distribution/.test(WY.schematic ?? '');
  const wyWord = (e) => ({
    BC: 'Đỉnh cao trào', SC: 'Đáy cao trào', AR: dist ? 'Đáy vùng' : 'Đỉnh vùng', ST: dist ? 'Kiểm định đỉnh' : 'Kiểm định đáy',
    UT: 'Bẫy tăng giá', UTAD: 'Bẫy tăng giá', Spring: 'Rũ bỏ', Test: 'Kiểm định', LPSY: 'Hồi yếu', LPS: 'Hỗ trợ cuối',
    BU: 'Kiểm định lại', PSY: 'Cung chặn', PS: 'Cầu chặn',
    SOW: rg && e.price < rg.low ? 'Thủng đáy vùng' : 'Tín hiệu yếu', SOS: rg && e.price > rg.high ? 'Vượt đỉnh vùng' : 'Tín hiệu mạnh',
  })[e.type] ?? e.type;
  // Events at a high (a climax top, an upthrust, a weak rally) carry their label above the ring, events at a low below it;
  // near the right edge the label ends at the ring instead of starting there.
  const atHigh = (e) => /BC|UT|LPSY|SOS|PSY/.test(e.type) || (e.type === 'AR' && !dist) || (e.type === 'ST' && dist);
  // A Spring inside a DISTRIBUTION range is a shakeout that changed nothing; the brief keeps it, the chart does not —
  // five rings on one weekly chart read as noise (director, VCB 30/11).
  const evMarks = ev.filter((e) => !(WY.schematic === 'distribution' && /Spring|Test/.test(e.type))).slice(-5);
  const edge = evMarks.filter((e) => (p.xOf(e.t) ?? 0) > 0.7);
  const edgeY = edge.length > 1 ? Math.max(...edge.map((e) => p.y(e.price))) + 0.042 : null;
  const edgeOrder = [...edge].sort((a, b) => b.price - a.price);
  evMarks.forEach((e, k) => {
    const b = k < Math.ceil(evMarks.length / 2) ? 1 : 2;
    marks.push(circle(p, e.t, e.price, supply(e.type) ? 'red' : 'green', b));
    const ex = p.xOf(e.t) ?? 0.5;
    const ly = edgeY != null && edgeOrder.includes(e) ? edgeY + edgeOrder.indexOf(e) * 0.028 : atHigh(e) ? p.y(e.price) - 0.022 : p.y(e.price) + 0.042;
    const text = `${wyWord(e)} · ${vi(keep(`wy.${e.type}.${e.t}`, e.price))}`;
    marks.push({...label(ex > 0.7 ? ex + 0.012 : ex < 0.3 ? ex - 0.012 : ex, ly, text, supply(e.type) ? 'red' : 'green', b), anchor: ex > 0.7 ? 'end' : ex < 0.3 ? 'start' : 'middle'});
  });
  const inv = WY.invalidation?.price;
  const bc = evMarks.find((e) => e.type === 'BC') ?? null;
  const sow = [...evMarks].reverse().find((e) => /SOW|LPSY/.test(e.type)) ?? evMarks.at(-1) ?? null;
  const focus = evMarks.length ? evMarks[0] : null;
  const shots = [
    shotAt(0, centre.x, centre.y, 1, 'pull_out'),
    shotAt(1, focus ? (p.xOf(focus.t) ?? centre.x) : centre.x, focus ? p.y(focus.price) + 0.06 : centre.y, 1.45, 'push_in'),
    shotAt(2, p.x(p.lastI) - 0.12, p.y(close) - 0.06, 1.7, 'pan'),
  ];
  const schematic = {accumulation: 'tích lũy', distribution: 'phân phối', reaccumulation: 'tái tích lũy', redistribution: 'tái phân phối', markup: 'đẩy giá', markdown: 'đè giá', none: 'chưa rõ'}[WY.schematic] ?? WY.schematic ?? '';
  scene('week', {
    eyebrow: `${SYM} · Khung tuần · Wyckoff`,
    beats: [
      beat(0, rg ? `Biên ${vi(rg.low)}–${vi(rg.high)}` : 'Khung tuần', rg && schematic && WY.schematic !== 'none' ? `Vùng ${schematic} Wyckoff` : rg ? `Từ tháng ${Number(rg.from.slice(5, 7))}/${rg.from.slice(0, 4)}` : '', 'gold'),
      // The climax in words, and what its volume is compared with (×4,04 of what? — viewer 1/12).
      beat(1, bc ? `Đỉnh cao trào ${vi(bc.price)}` : `Wyckoff: ${schematic}`, bc?.volumeRatio != null ? `KL gấp ${vi(keep('wy.bc.volumeRatio', bc.volumeRatio))} lần TB 20 tuần` : '', 'red'),
      beat(3, sow ? (rg && sow.price < rg.low ? `Thủng đáy vùng ${vi(rg.low)}` : `Tín hiệu yếu ${vi(sow.price)}`) : `Wyckoff: ${schematic}`, sow && evMarks.some((e) => e.type === 'LPSY' && e.t > sow.t || (sow.type === 'LPSY')) ? 'Hồi yếu, rồi bị đè giá' : `Pha ${WY.phase ?? '—'} · ${schematic}`, 'red'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['wyckoff.range', 'wyckoff.events', 'wyckoff.phase', 'wyckoff.invalidation'],
    brief: `Wyckoff trên khung tuần (technical-analysis, tf ${WY.tf ?? 'W'}): ${WY.why ?? ''} Sự kiện: ${evMarks.map((e) => `${e.type} ${dm(e.t)}/${e.t.slice(0, 4)} ${vi(e.price)} (${e.note ?? ''})`).join('; ') || '—'}. Pha ${WY.phase ?? '—'}, sơ đồ ${WY.schematic ?? '—'}${WY.current ? ` (hiện tại: ${WY.current})` : ''}. Phủ định: ${WY.invalidation?.why ?? '—'} (${vi(inv)}). Beat 1 = vùng đi ngang (câu 0). Beat 2 = đỉnh cao trào BC (câu 1). Beat 3 = SOW/LPSY và pha (câu 3): giá đã rời biên — kèm điều phủ định, nói là mốc của KHUNG TUẦN ("cách đọc này chỉ sai hẳn khi …") để không đụng tín hiệu đảo chiều đầu tiên của khung ngày ở scene kịch bản. Lời nói NGHĨA tiếng Việt của từng sự kiện; chart cũng in tên tiếng Việt (Đỉnh cao trào, Đáy vùng, Thủng đáy vùng, Hồi yếu).`,
  });
}

// 4. DAY — price action on the daily chart, FireAnt's MA50/MA200.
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
    tl && tlStart?.price != null ? lineMark(p, tlStart, tlEnd, 'gold', 0) : null,
    tl && tlStart?.price != null ? label((p.xOf(tlStart.t) ?? 0.3) + 0.04, p.y(tlStart.price) - 0.03, `Trendline giảm · ${vi(keep('d.trendline', tlEnd.price))}`, 'gold', 0) : null,
    Number.isFinite(resP) ? level(p, keep('d.resistance', resP), `${res?.synth ? 'Kháng cự gần' : 'Kháng cự'} · ${vi(resP)}`, 'red', 1) : null,
    Number.isFinite(supP) ? level(p, keep('d.support', supP), `Hỗ trợ · ${vi(supP)}`, 'green', 1) : null,
    circle(p, p.vis.at(-1).t, close, 'white', 1),
  ];
  const shots = [shotAt(0, centre.x, centre.y, 1.05, 'pull_out'), shotAt(1, p.x(p.lastI) - 0.1, p.y(close) - 0.05, 1.9, 'push_in')];
  const rsi = TF.D?.momentum?.rsi14;
  scene('day', {
    eyebrow: `${SYM} · Khung ngày`,
    beats: [
      // The MA values ride their lines on the chart; the headline says the position and what the swings do.
      beat(0, ma50 != null && ma200 != null && (close < ma50) === (close < ma200) ? `${close < ma50 ? 'Dưới' : 'Trên'} MA50 và MA200` : ma50 != null ? `${close < ma50 ? 'Dưới' : 'Trên'} MA50 · ${vi(ma50)}` : (D.trend?.direction ?? ''), {down: 'Đỉnh sau thấp hơn trước', up: 'Đáy sau cao hơn trước'}[D.structure?.state] ?? 'Đi ngang trong biên', close < (ma50 ?? 0) ? 'red' : 'green'),
      // A doji with a long lower wick is said the way the channel says it, "nến rút chân" (the voice has never read "doji").
      beat(2, `${Number.isFinite(supP) ? `Hỗ trợ ${vi(supP)}` : 'Nến cuối'}${rsi != null ? ` · RSI ${vi(keep('d.rsi14', rsi), 1)}` : ''}`, `${candleWord(D.candle)}${rsi != null && rsi < 30 ? ', quá bán' : rsi != null && rsi > 70 ? ', quá mua' : ''}`, 'gold'),
    ],
    visual: visualOf(p, marks, shots),
    cited: ['timeframes.D.structure', 'timeframes.D.levels', 'timeframes.D.trendlines', 'timeframes.D.candle', 'fireant.d.ma50', 'fireant.d.ma200'],
    brief: `Khung ngày FireAnt (MA50 ${vi(ma50)}, MA200 ${vi(ma200)} của FireAnt). Cấu trúc: ${D.structure?.state ?? '—'}${D.structure?.lastBreak ? `, phá cấu trúc gần nhất ${D.structure.lastBreak.type} ${dm(D.structure.lastBreak.t)} ở ${vi(D.structure.lastBreak.price)}` : ''}. Trendline: ${tl ? `${tl.kind} từ ${dm(tl.from.t)} (${vi(tl.from.price)}) tới nay ${vi(tl.valueNow)}` : '—'}. Kháng cự gần nhất ${vi(resP)}, hỗ trợ gần nhất ${vi(supP)}. Nến cuối: ${D.candle?.read ?? '—'}. RSI ${vi(rsi, 1)} (${D.momentum?.rsiZone ?? ''}). ${D.trend?.why ?? ''}`,
  });
}

// 5. EARNINGS — net profit per quarter and its growth on the same quarter a year before (C, A).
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
  if (ccJump) { keep('q.creditCost', ccNow, 2); keep('q.creditCostPrev', ccPrev, 2); }
  // The quarter that skews the trailing four (fundamental-analysis valuation.pe.ttmSkew) is tagged on the profit line: it
  // is the spike a viewer sees, and the P/E sentence of the valuation scene leaves it out.
  const spikeQ = V.pe?.ttmSkew ? qs.find((q) => q.period === V.pe.ttmSkew.period) : null;
  scene('earnings', {
    eyebrow: `${SYM} · Lợi nhuận`,
    beats: [
      beat(0, lastQ?.netProfitYoYPct != null ? `${qLabel(lastQ.period).replace(/\/\d{4}$/, '')}: ${pct(lastQ.netProfitYoYPct, 1)} so cùng kỳ` : 'Lợi nhuận quý', lastQ?.netProfitYoYPct == null ? '' : Math.abs(lastQ.netProfitYoYPct) < 5 ? 'Lợi nhuận đi ngang' : lastQ.netProfitYoYPct >= 25 ? 'Lợi nhuận tăng mạnh' : lastQ.netProfitYoYPct > 0 ? 'Lợi nhuận tăng' : 'Lợi nhuận giảm', (lastQ?.netProfitYoYPct ?? 0) >= 5 ? 'green' : (lastQ?.netProfitYoYPct ?? 0) <= -5 ? 'red' : 'gold'),
      ...(incomeGap ? [beat(2, `${bank ? 'Thu nhập hoạt động' : 'Doanh thu'} ${pct(keep('q.incomeYoY', incomeYoY, 1), 1)}`, ccJump ? 'Chi phí dự phòng tăng mạnh' : 'Lợi nhuận không theo kịp', 'gold')] : []),
      // ROE alone: the 3-year growth includes the spike quarter (director 1/12) and "3 năm +7,5%" read as a total (viewer).
      beat(3, roe != null ? `ROE ${vi(roe, 1)}%` : 'ROE', fa.profitability?.roe3yAvgPct != null && roe != null ? (roe < fa.profitability.roe3yAvgPct - 0.5 ? 'Sinh lời thấp hơn trước' : roe > fa.profitability.roe3yAvgPct + 0.5 ? 'Sinh lời cao hơn trước' : 'Sinh lời giữ vững') : '', 'gold'),
    ],
    visual: {type: 'lines', caption: `Nguồn: VNDirect · ${qLabel(qs[0]?.period)} – ${qLabel(lastQ?.period)}`, top, bottom, xAxis: 'quarter', bottomAt: 0,
      ...(spikeQ ? {events: [{t: spikeQ.fiscalDate, label: `${qLabel(spikeQ.period)} · đột biến`, accent: 'gold'}]} : {})},
    cited: ['quarters', 'profitability.roePct', 'growth'],
    brief: `Lợi nhuận sau thuế của cổ đông công ty mẹ theo quý (${qs.length} quý, VNDirect): quý gần nhất ${lastQ?.period ?? '—'} ${thousands(lastQ?.netProfitBn ?? 0)} tỷ đồng, ${pct(lastQ?.netProfitYoYPct, 1)} so cùng kỳ. Các quý trước: ${g.slice(-4).map((q) => `${q.period} ${pct(q.netProfitYoYPct, 1)}`).join(', ')}. ROE ${vi(roe, 1)}%, tăng trưởng lợi nhuận bình quân 3 năm ${pct(cagr, 1)}${V.pe?.ttmSkew ? ` (gồm cả ${qLabel(V.pe.ttmSkew.period)} đột biến — đừng đọc con số 3 năm như sức tăng thường)` : ''}.${spikeQ ? ` ${qLabel(spikeQ.period)} lãi ${thousands(spikeQ.netProfitBn)} tỷ, gấp ${vi(V.pe.ttmSkew.ratio)} lần ba quý còn lại — chart gắn nhãn "đột biến"; nói một câu rằng đó là một quý đột biến.` : ''}${incomeGap ? ` ${bank ? 'Thu nhập hoạt động' : 'Doanh thu'} quý gần nhất ${pct(incomeYoY, 1)} so cùng kỳ mà lãi ${pct(lastQ.netProfitYoYPct, 1)}${ccJump ? ` — chi phí tín dụng 4 quý ${vi(ccPrev, 2)}% → ${vi(ccNow, 2)}% chỉ sau một quý: chi phí dự phòng tăng mạnh` : ''}; nói câu đó (beat riêng).` : ''} Đây là chữ C và A của CANSLIM — nói nó tăng tốc hay chững lại.`,
  });
}

// 6. CANSLIM — the scorecard.
{
  const crit = CS.criteria ?? [];
  const STATUS_VI = {CONFIRMED_UPTREND: 'Xu hướng tăng xác nhận', UNDER_PRESSURE: 'Chịu áp lực', RALLY_ATTEMPT: 'Nỗ lực hồi phục', CORRECTION: 'Điều chỉnh'};
  // What M means for a reader, without the channel's shorthand ("4 phiên PP", viewer 1/12).
  const MARKET_SAYS = {CONFIRMED_UPTREND: 'Thị trường đang tăng', UNDER_PRESSURE: 'Thị trường chịu áp lực', RALLY_ATTEMPT: 'Thị trường: chưa xác nhận', CORRECTION: 'Thị trường điều chỉnh'};
  const qLabel = (per) => String(per ?? '').replace(/^(\d{4})-Q(\d)$/, 'Quý $2/$1');
  // What each row prints: the criterion's own measured value, in the words of the channel (fa.json canslim.criteria[]).
  const shownValue = (c) => {
    const e = c.evidence ?? {};
    switch (c.key) {
      case 'C': return `${pct(keep('cs.C', c.value, 1), 1)} so cùng kỳ`;
      case 'A': return `${pct(keep('cs.A', c.value, 1), 1)}/năm · ROE ${vi(keep('roePct', fa.profitability?.roePct, 1), 1)}%`;
      case 'N': return `${pct(keep('cs.N', c.value, 1), 1)} từ đỉnh 52 tuần`;
      case 'S': return `KL ngày tăng bằng ${vi(keep('cs.S', c.value))} lần ngày giảm`;
      case 'L': return `RS 52W ${keep('cs.L', c.value, 0)} · RS 1M ${keep('cs.L.rs1m', e.rs1m ?? ta.relativeStrength?.rs1m, 0) ?? '—'}`;
      case 'I': return e.foreignPctBefore != null && c.value != null
        ? `Khối ngoại ${vi(keep('cs.I.foreign', e.foreignPct ?? fa.profile?.foreignOwnershipPct))}% · ${c.value < 0 ? 'giảm' : 'tăng'} ${vi(keep('cs.I.abs', Math.abs(c.value)))} điểm % so với ${qLabel(e.beforePeriod)}`
        : `Khối ngoại ${vi(keep('cs.I.foreign', fa.profile?.foreignOwnershipPct))}% · ${signed(keep('cs.I', c.value))} điểm`;
      case 'M': return market ? `${STATUS_VI[market.state?.status] ?? market.state?.label} · ${keep('cs.M.dd', market.distribution?.count, 0)} phiên phân phối` : (c.note ?? '—');
      default: return c.display ?? (c.value != null ? `${c.value}${c.unit ? ` ${c.unit}` : ''}` : '—');
    }
  };
  const rows = crit.map((c) => ({key: c.key, label: c.name ?? c.label ?? c.key, value: shownValue(c), verdict: ['pass', 'warn', 'fail', 'na'].includes(c.verdict) ? c.verdict : 'na'}));
  const sc = CS.score ?? {};
  const n = crit.length || 7;
  const passes = rows.filter((r) => r.verdict === 'pass').map((r) => r.key);
  const passN = sc.pass ?? passes.length;
  keep('canslim.pass', passN, 0);
  keep('canslim.total', n, 0);
  // Beat 2 lights the earnings letters (C, A), beat 3 the price and the market (N, L, M) — the two reasons a reader needs.
  // A "warn" (LƯU Ý) is not a pass: a group with no pass says the bad word (FPT 30/11 printed "đạt một phần" with 0/7).
  const groupWord = (keys, good, bad) => {
    const v = rows.filter((r) => keys.includes(r.key)).map((r) => r.verdict);
    return v.every((x) => x === 'pass') ? good : v.some((x) => x === 'pass') ? 'đạt một phần' : bad;
  };
  const caAll = (verdict) => rows.filter((r) => ['C', 'A'].includes(r.key)).every((r) => r.verdict === verdict);
  scene('canslim', {
    eyebrow: `${SYM} · CANSLIM`,
    beats: [
      // Line 2 says what CANSLIM is: a 0/7 for a large bank read as "bad company" until the filter was named (viewer 1/12).
      beat(0, `CANSLIM: ${passN}/${n} tiêu chí đạt`, passN ? `Đạt: ${passes.join(', ')}` : 'Lọc cổ phiếu tăng trưởng', passN >= 4 ? 'green' : 'red'),
      // Line 2 says the growth in words when both letters agree; otherwise the quarter's own figure (never line 1 again).
      beat(1, `C, A: ${groupWord(['C', 'A'], 'lợi nhuận tăng tốc', 'lợi nhuận chưa đạt')}`, caAll('pass') ? 'Tăng trưởng quý, năm cao' : caAll('fail') ? 'Tăng trưởng quý, năm thấp' : rows.find((r) => r.key === 'C')?.value ?? '', 'red'),
      beat(3, `N, L, M: ${groupWord(['N', 'L', 'M'], 'giá dẫn dắt', 'chưa đạt')}`, market ? (MARKET_SAYS[market.state?.status] ?? market.state?.label ?? '') : '', 'red'),
    ],
    visual: {type: 'scorecard', title: `CANSLIM · ${SYM} · ${dm(DATE)}/${DATE.slice(0, 4)}`, total: `${passN}/${n} ĐẠT`, rows, emphasis: [{beat: 1, keys: ['C', 'A'], until: 1}, {beat: 2, keys: ['N', 'L', 'M']}]},
    cited: ['canslim'],
    brief: `CANSLIM (fundamental-analysis): ${crit.map((c) => `${c.key} ${c.verdict} — ${c.note ?? ''}`).join(' | ')}. Tổng: ${sc.pass ?? passes.length}/${n} đạt. Câu 1 (beat 1): mấy tiêu chí đạt. Câu ở beat 2: các chữ trượt và vì sao (gộp ý, không đọc hết bảy dòng); chữ M nói trạng thái thị trường theo hệ thống của kênh${market ? ` (${market.state?.label ?? ''}, ${market.distribution?.count ?? '—'} phiên phân phối)` : ''}. Câu đầu nói CANSLIM là gì ("bộ bảy tiêu chí chọn cổ phiếu tăng trưởng"); không nhắc lại số lợi nhuận của scene trước.`,
  });
}

// 7. VALUATION — P/B and P/E against their own five years.
{
  const pb = V.pb ?? {}, pe = V.pe ?? {};
  const s5 = pb.stats?.y5 ?? {}, e5 = pe.stats?.y5 ?? {};
  const ser = (x) => (x.series ?? []).filter((q) => Array.isArray(q) && Number.isFinite(q[1]));
  const pbNow = keep('pb', pb.current), peNow = keep('pe', pe.current);
  // The series are VNDirect's (weekly samples, last point a session or two before ours); the line ends on the multiple at
  // OUR close, the one the headline prints, so the end plate and the headline say the same number.
  const withNow = (pts, now) => (now != null && pts.length && pts.at(-1)[0] < DATE ? [...pts, [DATE, now]] : pts);
  const pbPts = withNow(ser(pb).map(([t, v]) => [t, round(v, 2)]), pbNow);
  const pePts = withNow(ser(pe).map(([t, v]) => [t, round(v, 2)]), peNow);
  const lowZone = (V.zones ?? []).find((z) => /thấp/.test(z.zone)) ?? null;
  const jpb = V.justifiedPb ?? null;
  // fundamental-analysis bases the ROE verdict on the NORMALISED ROE when one quarter skews the trailing four
  // (verdict.vsRoe.basis 'normalized', pbJustifiedUsed); the chart's level and the headline use that same number — the
  // first VCB cut compared P/B with an ROE that still held the spike the P/E sentence had just removed (director 1/12).
  const jUse = V.verdict?.vsRoe?.basis === 'normalized' && V.verdict.vsRoe.pbJustifiedUsed != null ? V.verdict.vsRoe.pbJustifiedUsed : jpb?.value ?? null;
  const jNormalised = jUse != null && V.verdict?.vsRoe?.basis === 'normalized';
  const top = {
    label: 'P/B · 5 NĂM', points: pbPts, accent: 'gold', unit: 'ratio',
    refs: [
      ...(s5.mean != null ? [{value: keep('pb.y5.mean', s5.mean), label: `TB 5 năm ${vi(s5.mean)}`, accent: 'white'}] : []),
      ...(jUse != null ? [{value: keep('pb.justified', jUse), label: `Hợp lý theo ROE ${vi(jUse)}`, accent: 'gold'}] : []),
    ],
    ...(lowZone?.pbTo != null ? {band: {from: Math.min(...pbPts.map((q) => q[1])), to: keep('zone.low.pbTo', lowZone.pbTo), label: `VÙNG THẤP · DƯỚI ${vi(lowZone.pbTo)}`, accent: 'green'}} : {}),
  };
  const bottom = {label: 'P/E · 5 NĂM', points: pePts, accent: 'white', unit: 'ratio', refs: e5.mean != null ? [{value: keep('pe.y5.mean', e5.mean), label: `TB 5 năm ${vi(e5.mean)}`, accent: 'white'}] : []};
  const below = s5.percentile != null ? keep('pb.y5.belowShare', 100 - s5.percentile, 1) : null;
  scene('valuation', {
    eyebrow: `${SYM} · Định giá · P/B & P/E`,
    beats: [
      beat(0, `P/B ${vi(pbNow)} · TB 5 năm ${vi(s5.mean)}`, V.verdict?.zone ? `Vùng định giá ${V.verdict.zone}` : below != null ? `Thấp hơn ${vi(below, 1)}% số phiên` : '', 'green'),
      // One exceptional quarter in the trailing four makes the P/E look cheaper than the business is (fundamental-analysis
      // valuation.pe.ttmSkew, numbers audit 1/12): the headline says what the P/E is without it.
      beat(1, `P/E ${vi(peNow)} · TB 5 năm ${vi(e5.mean)}`, pe.ttmSkew?.normalizedPe != null ? `Bỏ quý đột biến: P/E ${vi(keep('pe.normalized', pe.ttmSkew.normalizedPe))}` : V.peers?.median?.pe != null ? `Trung vị ngành: P/E ${vi(keep('peers.pe', V.peers.median.pe))}` : '', 'gold'),
      // Never a single "fair" price in a headline: it reads as a target (director 1/12).
      beat(2, jUse != null ? `P/B hợp lý theo ROE: ${vi(jUse)}` : (V.verdict?.zone ? `Vùng định giá ${V.verdict.zone}` : 'Vùng định giá'), {'thấp': 'Rẻ cả so với sinh lời', 'gần hợp lý': 'Chưa rẻ so với sinh lời', 'cao': 'Đắt so với sinh lời'}[V.verdict?.vsRoe?.zone] ?? '', 'gold'),
    ],
    visual: {type: 'lines', caption: `Nguồn: VNDirect · P/B, P/E theo tuần · ${pbPts[0]?.[0]?.slice(0, 4) ?? ''}–${DATE.slice(0, 4)}`, top, bottom, xAxis: 'year'},
    cited: ['valuation.pb', 'valuation.pe', 'valuation.zones', 'valuation.verdict'],
    brief: `Định giá (fundamental-analysis): P/B ${vi(pbNow)} (BVPS ${thousands(pb.bvps ?? 0)}đ) so với 5 năm: TB ${vi(s5.mean)}, độ lệch ${vi(s5.sd)}, thấp nhất ${vi(s5.min)}, phân vị ${s5.percentile ?? '—'}. P/E ${vi(peNow)} (EPS 4 quý ${thousands(pe.epsTtm ?? 0)}đ) so với TB 5 năm ${vi(e5.mean)}. Nhóm so sánh: ${V.peers?.group ?? '—'} — trung vị P/B ${vi(V.peers?.median?.pb)}, P/E ${vi(V.peers?.median?.pe)}, ROE ${vi(V.peers?.median?.roePct, 1)}%. P/B hợp lý theo ROE (justified): ${vi(V.justifiedPb?.value)} (ROE 4 quý ${vi(V.justifiedPb?.roePct, 1)}%, chi phí vốn ${vi(V.justifiedPb?.costOfEquityPct, 1)}%, tăng trưởng ${vi(V.justifiedPb?.growthPct, 1)}%)${jNormalised ? `; BỎ ${V.justifiedPb?.normalized?.basis ?? 'quý đột biến'}: ROE ${vi(V.justifiedPb?.normalized?.roePct, 1)}%, P/B hợp lý ${vi(jUse)} — con số scene dùng (chart + headline), nói "bỏ quý đó khỏi ROE"` : ''}. So với nhóm: ${V.verdict?.vsPeers?.text ?? '—'}. Vùng: ${(V.zones ?? []).map((z) => `${z.zone} ${vi(z.priceFrom)}–${vi(z.priceTo)}`).join('; ')}. Kết luận: ${V.verdict?.why ?? '—'}${V.verdict?.vsRoe?.text ? ` So với mức sinh lời hiện tại: ${V.verdict.vsRoe.text}` : ''}${pe.ttmSkew ? ` P/E 4 quý bị kéo thấp bởi ${pe.ttmSkew.period} (lợi nhuận gấp ${vi(pe.ttmSkew.ratio)} lần trung bình ba quý còn lại); bỏ quý đó thì P/E khoảng ${vi(pe.ttmSkew.normalizedPe)} — nói điều này ở câu P/E.` : ''} Nói vùng giá như MÔ TẢ (giá đang nằm ở vùng nào), không gọi là mục tiêu.`,
  });
}

// 8. SCENARIO — the two branches at the technical levels, the valuation zone, the two roles.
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
  // Mid-chart, BELOW a level that the older candles sit above, there is room; each branch keeps the screen to itself (the
  // up labels leave when the down branch comes in, the role plates take the same two places on the payoff beat).
  const xL = p.x(Math.round(p.lastI * 0.42));
  // Beats 1–2 are the two branches, each level carrying its words on its own line; the payoff beat keeps only the two lines
  // the roles stand on — the up line (where a rebound is met) for the holder, the down line for the one without shares.
  // No "→ next level" on a branch label: an arrow to a price reads as a target, and the next level is never drawn or said
  // (director + viewer 1/12). The label says what crossing the line means.
  const turnAbove = upTurn && up && upTurn.level > up.level;
  if (up?.level != null && visible(up.level)) marks.push(level(p, keep('sc.up', up.level), `Vượt ${vi(up.level)}${turnAbove ? ' · mới là hồi' : ''}`, 'gold', 0, 1));
  if (upTurn?.level != null && visible(upTurn.level)) marks.push(level(p, keep('sc.upTurn', upTurn.level), `Đảo chiều đầu tiên · ${vi(upTurn.level)}`, 'green', 0, 1));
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
    cited: ['mtf.scenarios', 'valuation.zones', 'valuation.justifiedPb', 'roles'],
    brief: `Ghép hai phân tích (kỹ thuật: ${{'aligned-down': 'ba khung cùng giảm', 'aligned-up': 'ba khung cùng tăng'}[MTF.alignment] ?? `các khung chưa đồng thuận (${MTF.alignment ?? '—'})`}${WY.phase ? `, Wyckoff khung tuần pha ${WY.phase}` : ''}; cơ bản: P/B ${vi(V.pb?.current)} ${inLowZone ? 'trong vùng định giá thấp so với 5 năm' : ''}${V.verdict?.vsRoe?.text ? `; ${V.verdict.vsRoe.text}` : ''}). Mốc: ${upTurn ? `tín hiệu đảo chiều ĐẦU TIÊN của khung ngày là đóng cửa trên ${vi(upTurn.level)} (không nói "chỉ khi" — mốc phủ định của khung tuần ${vi(WY.invalidation?.price)} là bước sau)` : '—'}. Nhánh tích cực: nếu ${up?.if ?? '—'} thì ${up?.then ?? '—'}${upTurn ? `; chỉ khi ${upTurn.if.charAt(0).toLowerCase()}${upTurn.if.slice(1)} thì ${upTurn.then}` : ''}. Nhánh tiêu cực: nếu ${down?.if ?? '—'} thì ${down?.then ?? '—'}. Hai câu cuối là HAI VAI, nói ĐÚNG câu này (${roles.source === 'basic' ? `${SYM} thuộc nhóm Cổ phiếu cơ bản trong danh sách tuần của kênh — vai người dùng chốt 22/11; "vùng định giá thấp" của câu thứ hai chính là vùng P/B của FA` : 'rolesOf của phương pháp'}): «${roles.holder?.say ?? '—'}» rồi «${roles.notHolder?.say ?? '—'}».`,
  });
  scenes.at(-1)._roles = roles;
}

// 9. OUTRO.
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
  canslim: {score: CS.score ?? null, criteria: (CS.criteria ?? []).map((c) => ({key: c.key, verdict: c.verdict, value: c.value, display: c.display ?? null}))},
  valuation: {pb: {current: V.pb?.current, bvps: V.pb?.bvps, y5: V.pb?.stats?.y5 ?? null}, pe: {current: V.pe?.current, epsTtm: V.pe?.epsTtm, y5: V.pe?.stats?.y5 ?? null}, zones: V.zones ?? [], verdict: V.verdict ?? null, peers: V.peers?.median ?? null, justifiedPb: V.justifiedPb ?? null},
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
