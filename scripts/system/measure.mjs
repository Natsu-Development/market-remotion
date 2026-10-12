#!/usr/bin/env node
/**
 * Measures every number a part of the trading-system series may print (content/system/series.json; branch
 * trading-system — user 2026-10-07: "a chain of the video relate to the trading system of Minervini. Each part is the
 * one concept and individual video"). One function per part; each writes content/<name>.system.json, which enrich adds
 * to the fact pack as `system`, so verify's `facts` check traces the marks and headlines like any other figure.
 *
 *   node scripts/system/measure.mjs                  every part
 *   node scripts/system/measure.mjs --only=vcp,pivot  those parts
 *
 * Sources, all read-only: SSI iBoard daily bars (scripts/system/lib/bars.mjs — the series the terminal's SMA200 and
 * FireAnt's MA legend agree with); FireAnt's own MA50/MA200 off each photo (<photo>.ma.json, scripts/system/shots.mjs);
 * the terminal's RS ratings and universe from the market-review pull (content/review/snapshots/<date>.json, else the
 * latest .review-cache/<date>-universe.json); the market state from scripts/review/lib/market-state.mjs on
 * content/review/vnindex.daily.json with the user's rules (DD ≤ −0,5 %, FTD ≥ +1,25 % from day 4).
 *
 * What the DIRECTOR chooses stays explicit here (which breakout, which base): the episode, never the numbers. Every
 * swing, depth, ratio and percentage is computed from the bars. Rules, as Minervini writes them:
 *   Trend Template — the user's seven conditions (user 2026-10-11: "Not need MA150 for my system remove the MA150 from
 *     this chain of video about the trading-system"; Minervini's ch. 5 list without its MA150 legs, nothing else
 *     changed): 1 price > MA200 · 2 MA200 up at least a month (22 sessions; best 4–5 months) · 3 MA50 > MA200 ·
 *     4 price > MA50 · 5 ≥ 30 % above the 52-week low · 6 within 25 % of the 52-week high · 7 RS ≥ 70 (the terminal's
 *     RS 52W). FireAnt draws MA50 and MA200 only; no MA150 is measured or printed anywhere in the series.
 *   Stages (ch. 5) — 2: price over a rising MA200, MA50 over MA200; 4: price under MA200, MA50 under it; 3 is the top
 *     between them, 1 the base before 2.
 *   VCP (ch. 10) — successive contractions from the base high, each shallower, lows rising, volume drying up; the pivot is
 *     the high of the last contraction; volume on the breakout against its 50-session average.
 */
import {existsSync, readdirSync} from 'node:fs';
import {cli, die, readJson, rules, tryJson, writeJson} from '../review/lib/common.mjs';
import {analyze} from '../review/lib/market-state.mjs';
import {avgVolBefore, barsOf, sma} from './lib/bars.mjs';

const {opt} = cli();
const S = readJson('content/system/series.json');
const AS_OF = S.asOf;
const ONLY = opt('only') ? new Set(opt('only').split(',')) : null;

const r2 = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);
const pct = (a, b) => r2((a / b - 1) * 100);
const iOf = (B, t) => {
  const i = B.findIndex((b) => b.t === t);
  if (i < 0) die(`no bar on ${t}`);
  return i;
};
/** The last session on or before t (a holiday or weekend falls back to the session before it). */
const iBy = (B, t) => {
  let k = -1;
  for (let i = 0; i < B.length && B[i].t <= t; i++) k = i;
  if (k < 0) die(`no bar on or before ${t}`);
  return k;
};
/**
 * The series' distribution-day tiers, part 1 (user 2026-10-11: "3 session about the warning, 4 is dangerous, 5 is strongly
 * dangerous and prepare for a strong decrease point"): the count of active distribution days named for the reel. The sixth
 * stays the correction of the state machine (scripts/review/lib/market-state.mjs with market-review's rules, unchanged) — the
 * rest of part 1 and the 8/10 session depend on it. The channel's tiers, not Minervini's: the reel does not attribute them.
 */
const TIERS = {warningAt: 3, dangerAt: 4, strongDangerAt: 5, correctionAt: 6};
const TIER_NAMES = [['warning', 'warningAt'], ['danger', 'dangerAt'], ['strongDanger', 'strongDangerAt'], ['correction', 'correctionAt']];
const bar = (b) => ({date: b.t, open: b.o, high: b.h, low: b.l, close: b.c, volumeM: r2(b.v / 1e6)});
const maRead = (part, photo) => {
  const m = tryJson(`public/shots/system/${part}/${photo}.ma.json`)?.ma;
  return m ? {ma50: m.ma50?.value ?? null, ma200: m.ma200?.value ?? null, source: 'FireAnt chart legend (fireant_ma.py)'} : null;
};
const highest = (B, i0, i1) => { let k = i0; for (let i = i0; i <= i1; i++) if (B[i].h > B[k].h) k = i; return k; };
const lowest = (B, i0, i1) => { let k = i0; for (let i = i0; i <= i1; i++) if (B[i].l < B[k].l) k = i; return k; };

/** Swing highs and lows between i0 and i1 (a bar is a swing when no bar within K sessions goes past it), alternating. */
const swings = (B, i0, i1, K = 3) => {
  const isHi = (i) => { for (let k = Math.max(0, i - K); k <= Math.min(B.length - 1, i + K); k++) if (B[k].h > B[i].h) return false; return true; };
  const isLo = (i) => { for (let k = Math.max(0, i - K); k <= Math.min(B.length - 1, i + K); k++) if (B[k].l < B[i].l) return false; return true; };
  const out = [{k: i0, t: 'H', p: B[i0].h}];
  for (let k = i0 + 1; k <= i1; k++) {
    const last = out.at(-1);
    if (isLo(k)) { if (last.t === 'H') out.push({k, t: 'L', p: B[k].l}); else if (B[k].l < last.p) Object.assign(last, {k, p: B[k].l}); }
    else if (isHi(k)) { if (last.t === 'L') out.push({k, t: 'H', p: B[k].h}); else if (B[k].h > last.p) Object.assign(last, {k, p: B[k].h}); }
  }
  return out;
};
/** Contractions of a base: each swing high to the swing low after it, from the base high to the session before the breakout. */
const contractions = (B, hi, brk, K = 3) => {
  const sw = swings(B, hi, brk - 1, K);
  const T = [];
  for (let q = 0; q + 1 < sw.length; q++) {
    if (sw[q].t !== 'H' || sw[q + 1].t !== 'L') continue;
    let vs = 0;
    for (let k = sw[q].k; k <= sw[q + 1].k; k++) vs += B[k].v;
    T.push({n: T.length + 1, high: {date: B[sw[q].k].t, value: sw[q].p}, low: {date: B[sw[q + 1].k].t, value: sw[q + 1].p},
      depthPercent: r2((1 - sw[q + 1].p / sw[q].p) * 100), sessions: sw[q + 1].k - sw[q].k + 1,
      avgVolumeM: r2(vs / (sw[q + 1].k - sw[q].k + 1) / 1e6)});
  }
  return T;
};
const templateOf = (B, rs52w) => {
  const n = B.length - 1;
  const m50 = sma(B, 50), m200 = sma(B, 200);
  const w = B.slice(-250);
  const hiK = w.reduce((k, b, i) => (b.h > w[k].h ? i : k), 0), loK = w.reduce((k, b, i) => (b.l < w[k].l ? i : k), 0);
  const p = B[n].c;
  // how long MA200 has been rising: the earliest session from which it stood above its value 22 sessions before, without a break
  let since = n;
  while (since - 1 >= 222 && m200[since - 1] > m200[since - 23]) since--;
  // the user's seven conditions, in the order the reel says them (user 2026-10-11)
  const crit = {
    priceOverMa200: p > m200[n],
    ma200Rising: m200[n] > m200[n - 22],
    ma50OverMa200: m50[n] > m200[n],
    priceOverMa50: p > m50[n],
    aboveLow30: p >= w[loK].l * 1.3,
    belowHigh25: p >= w[hiK].h * 0.75,
    rs70: rs52w != null && rs52w >= 70,
  };
  return {
    date: B[n].t, close: p, ma50: r2(m50[n]), ma200: r2(m200[n]), ma200MonthAgo: r2(m200[n - 22]),
    ma200RisingSince: since < n ? B[since].t : null, ma200RisingSessions: n - since,
    high52w: {value: w[hiK].h, date: w[hiK].t}, low52w: {value: w[loK].l, date: w[loK].t},
    aboveLowPercent: pct(p, w[loK].l), belowHighPercent: r2((1 - p / w[hiK].h) * 100), rs52w,
    criteria: crit, pass: Object.values(crit).filter(Boolean).length,
  };
};

/**
 * The terminal's universe: the latest full pull the market-review saved ON OR BEFORE the series' asOf, with RS ratings;
 * the session's snapshot overrides it. Pinned to asOf (2026-10-11): .review-cache is shared with the daily reels, whose
 * later pulls would otherwise move the series' universe away from its asOf.
 */
const universe = () => {
  const all = readdirSync('.review-cache').filter((f) => /^\d{4}-\d{2}-\d{2}-universe\.json$/.test(f)).sort();
  const files = all.filter((f) => f.slice(0, 10) <= AS_OF);
  if (!files.length) die(`no .review-cache/<date>-universe.json on or before ${AS_OF} (run the market-review pull once)`);
  const u = readJson(`.review-cache/${files.at(-1)}`);
  const snap = tryJson(`content/review/snapshots/${AS_OF}.json`)?.rows ?? {};
  const rows = new Map(u.stocks.map((s) => [s.symbol, {rs52w: s.rs_52w, rs1m: s.rs_1m, price: s.current_price, volSma20: s.volume_sma20}]));
  for (const [sym, r] of Object.entries(snap)) rows.set(sym, {...rows.get(sym), rs52w: r.rs_52w, rs1m: r.rs_1m});
  return {from: files.at(-1).slice(0, 10), snapshot: Object.keys(snap).length ? AS_OF : null, rows};
};
const MIN_VALUE_BN = 10;
/** Stocks trading ≥ 10 bn VND a session over their last 20 (price in thousands × shares), from the universe's own volume. */
const liquidUniverse = async (U) => {
  const out = [];
  for (const [sym, r] of U.rows) {
    if (!r.price || !r.volSma20 || (r.price * r.volSma20) / 1e6 < MIN_VALUE_BN * 0.7) continue;
    let B;
    try { B = await barsOf(sym, AS_OF); } catch { continue; }
    if (B.length < 260 || B.at(-1).t !== AS_OF) continue;
    const v20 = B.slice(-20).reduce((s, b) => s + b.c * b.v, 0) / 20 / 1e6;
    if (v20 >= MIN_VALUE_BN) out.push({sym, B, rs: r});
  }
  return out;
};

// ---------------------------------------------------------------------------------------------------- parts

const PARTS = {
  /**
   * 0 · the opener (v2, user 2026-10-08): what a trading system is and why it matters — no stock, no indicator. Its only
   * chart figures are VN-Index's 2026 turning points, where the market-cycle scene draws its three phase boxes: the
   * rally into the all-time high, the correction to the July low and the range since the FTD. The top, the low, the
   * correction call and the FTD come from part 8 (`composes`), so they sit on the dates part 8 prints; the March low
   * and the range's edges are read off the same SSI bars. lossMath is what a loss needs to get back to even; `claims`
   * are sourced figures from outside the market data (series.json part 0), copied as declared.
   */
  async intro(part) {
    const tm = readJson('content/timing.system.json');
    if (tm.asOf !== AS_OF) die(`content/timing.system.json is of ${tm.asOf}, the series of ${AS_OF} — measure it first`);
    const V = await barsOf('VNINDEX', AS_OF);
    const iAth = iOf(V, tm.ath.date), iLow = iOf(V, tm.low.date), iFtd = iOf(V, tm.ftd.date);
    const start = lowest(V, iBy(V, '2026-03-16'), iAth);
    const rangeHi = highest(V, iFtd, V.length - 1);
    const rangeLo = lowest(V, iFtd + 1, V.length - 1);
    const gainNeeded = (loss) => r2((1 / (1 - loss / 100) - 1) * 100);
    // The fall the importance scene's red arrow draws on the monthly photo (user 2026-10-09: "also include the percent
    // of the loss on the image"): the 2018 top to the lowest month before 2021, from the SSI monthly series the fact
    // pack carries — the daily cache starts in 2019.
    const M = readJson('content/vnindex-monthly.json');
    const top = M.filter((b) => b.t.startsWith('2018')).reduce((a, b) => (b.h > a.h ? b : a));
    const low = M.filter((b) => b.t > top.t && b.t < '2021').reduce((a, b) => (b.l < a.l ? b : a));
    return {
      _comment: `The opener. VN-Index daily (SSI) to ${AS_OF}; the top, the July low, the correction call (6 distribution days) and the FTD are part 8's (content/timing.system.json). Phase boxes: uptrend = the ${V[start].t} low to the top; correction = the top to the July low; range = after the FTD, between its high and low. gainNeededPercent = 1/(1 − loss) − 1.`,
      market: {
        symbol: 'VNINDEX',
        uptrend: {from: {date: V[start].t, low: V[start].l}, to: {date: tm.ath.date, high: tm.ath.high}, gainPercent: pct(tm.ath.high, V[start].l)},
        correction: {from: {date: tm.ath.date, high: tm.ath.high}, call: tm.correction, to: {date: tm.low.date, low: tm.low.low}, fromAthPercent: tm.low.fromAthPercent},
        ftd: {date: tm.ftd.date, close: tm.ftd.close},
        range: {from: V[iFtd + 1].t, to: V.at(-1).t, high: {date: V[rangeHi].t, value: V[rangeHi].h}, low: {date: V[rangeLo].t, value: V[rangeLo].l}},
        now: {date: V.at(-1).t, close: V.at(-1).c},
      },
      lossMath: [10, 20, 30, 50].map((x) => ({lossPercent: x, gainNeededPercent: gainNeeded(x)})),
      fall2018: {source: 'SSI monthly, content/vnindex-monthly.json', top: {month: top.t, high: top.h}, low: {month: low.t, low: low.l},
        percent: pct(low.l, top.h), gainNeededPercent: pct(top.h, low.l)},
      claims: part.claims ?? [],
      bridge: {series: S.series, system: 'Mark Minervini', next: S.parts.find((p) => p.n === 1)?.concept ?? null},
    };
  },

  /** 1 · SHB: base, advance, top, decline — Minervini's four stages on one stock, 2024–2026. */
  async stages(part) {
    const B = await barsOf('SHB', AS_OF);
    const m50 = sma(B, 50), m200 = sma(B, 200);
    const holds = (i, f) => { let k = 0; for (let j = i; j < Math.min(B.length, i + 25); j++) if (f(j)) k++; return k >= 20; };
    const up = (i) => B[i].c > m200[i] && m50[i] > m200[i] && m200[i] > m200[i - 21];
    const down = (i) => B[i].c < m200[i] && m50[i] < m200[i];
    let s2 = B.findIndex((b, i) => b.t >= '2025-01-01' && up(i) && holds(i, up));
    // the stage-2 breakout leg starts where price first closed above MA200 for good before that
    while (s2 > 0 && B[s2 - 1].c > m200[s2 - 1]) s2--;
    const s4 = B.findIndex((b, i) => i > s2 + 60 && down(i) && holds(i, down));
    const top = highest(B, s2, s4);
    const calib = tryJson(`public/shots/system/${part.name}/shb-daily.calib.json`);
    const s1 = Math.max(0, calib ? iOf(B, calib.first_bar) : iOf(B, '2024-10-01'));
    const base = {hi: highest(B, s1, s2 - 1), lo: lowest(B, s1, s2 - 1)};
    let maPeak = s2; for (let i = s2; i < B.length; i++) if (m200[i] > m200[maPeak]) maPeak = i;
    let turn = maPeak; while (turn < B.length - 1 && !(m200[turn] < m200[turn - 21])) turn++;
    let m50Peak = s2; for (let i = s2; i < s4; i++) if (m50[i] > m50[m50Peak]) m50Peak = i;
    const s4low = lowest(B, s4, B.length - 1);
    const s3lo = lowest(B, top, s4 - 1);
    const n = B.length - 1;
    return {
      _comment: 'SHB daily (SSI, adjusted, thousand VND). Stage boundaries by rule: 2 = close over a rising MA200 with MA50 over MA200 (holding 20 of 25 sessions), pulled back to the first close above MA200; 4 = close and MA50 under MA200 (20 of 25); 3 = from the cycle high to stage 4; 1 = the base shown before stage 2. MA values are simple averages of closes — equal to FireAnt\'s MA Cross legend.',
      symbol: 'SHB',
      stage1: {from: B[s1].t, to: B[s2 - 1].t, high: B[base.hi].h, highDate: B[base.hi].t, low: B[base.lo].l, lowDate: B[base.lo].t,
        rangePercent: pct(B[base.hi].h, B[base.lo].l), ma200From: r2(m200[s1]), ma200To: r2(m200[s2 - 1]), ma200ChangePercent: pct(m200[s2 - 1], m200[s1])},
      stage2: {from: B[s2].t, startClose: B[s2].c, to: B[top].t, peakHigh: B[top].h, gainPercent: pct(B[top].h, B[s2].c),
        ma200From: r2(m200[s2]), ma200AtPeak: r2(m200[top]), sessions: top - s2},
      stage3: {from: B[top].t, to: B[s4 - 1].t, high: B[top].h, low: B[s3lo].l, lowDate: B[s3lo].t, rangePercent: r2((1 - B[s3lo].l / B[top].h) * 100),
        ma50Peak: {date: B[m50Peak].t, value: r2(m50[m50Peak])}, sessions: s4 - top},
      stage4: {from: B[s4].t, startClose: B[s4].c, ma200AtStart: r2(m200[s4]), ma50AtStart: r2(m50[s4]),
        ma200Peak: {date: B[maPeak].t, value: r2(m200[maPeak])}, ma200TurnsDown: B[turn].t,
        low: {date: B[s4low].t, value: B[s4low].l}, peakToLowPercent: r2((B[s4low].l / B[top].h - 1) * 100),
        peakToNowPercent: r2((B[n].c / B[top].h - 1) * 100)},
      now: {...bar(B[n]), ma50: r2(m50[n]), ma200: r2(m200[n]), belowMa200Percent: r2((1 - B[n].c / m200[n]) * 100), fireant: maRead(part.name, 'shb-daily')},
    };
  },

  /** 2 · the seven conditions on MSB against FPT, and how many liquid stocks pass all seven. */
  async template(part) {
    const U = universe();
    const L = await liquidUniverse(U);
    const rows = L.map(({sym, B, rs}) => ({sym, ...templateOf(B, rs.rs52w)}));
    const pass7 = rows.filter((r) => r.pass === 7).map((r) => r.sym).sort();
    const of = async (sym, photo) => ({...templateOf(await barsOf(sym, AS_OF), U.rows.get(sym)?.rs52w ?? null), rs1m: U.rows.get(sym)?.rs1m ?? null,
      fireant: maRead(part.name, photo)});
    return {
      _comment: `Trend Template (Minervini; the user's seven conditions, 2026-10-11) on SSI daily bars of ${AS_OF}. RS = the terminal's RS 52W (snapshot ${U.snapshot ?? '—'}, else the universe pull of ${U.from}). Universe = stocks trading ≥ ${MIN_VALUE_BN} bn VND a session over their last 20 sessions.`,
      rules: {_comment: 'Minervini\'s thresholds (Trade Like a Stock Market Wizard) in the user\'s seven conditions (2026-10-11): constants of the rule, printed beside the measured values', conditions: 7,
        aboveLowMinPercent: 30, belowHighMaxPercent: 25, rsMin: 70, rsLeaders: [80, 90], ma200RisingMinSessions: 22, ma200RisingBestMonths: [4, 5]},
      universe: {minValueBn: MIN_VALUE_BN, stocks: rows.length, pass7: pass7.length, pass7List: pass7,
        passAtMost3: rows.filter((r) => r.pass <= 3).length, passAtLeast6: rows.filter((r) => r.pass >= 6).length,
        pass7Percent: r2((pass7.length / rows.length) * 100)},
      msb: await of('MSB', 'msb-daily'),
      fpt: await of('FPT', 'fpt-daily'),
    };
  },

  /** 3 · relative strength: PET up while VN-Index fell 1933 → 1651, and its new high five sessions after the index low. */
  async leaders(part) {
    const V = readJson('content/review/vnindex.daily.json').filter((b) => b.t <= AS_OF);
    const ath = V.reduce((k, b, i) => (b.h > V[k].h ? i : k), 0);
    const low = lowest(V, ath, V.length - 1);
    const B = await barsOf('PET', AS_OF);
    const pa = iOf(B, V[ath].t), pl = iOf(B, V[low].t);
    const pLow = lowest(B, pa, pl), pHigh = highest(B, pa, pl);
    let nh = null;
    for (let i = pl + 1; i < B.length; i++) if (B[i].h > Math.max(...B.slice(Math.max(0, i - 250), i).map((b) => b.h))) { nh = i; break; }
    const hi52 = highest(B, B.length - 250, B.length - 1);
    const U = universe();
    const L = await liquidUniverse(U);
    const moves = L.map(({sym, B: X}) => {
      const a = X.findIndex((b) => b.t === V[ath].t), l = X.findIndex((b) => b.t === V[low].t);
      return a < 0 || l < 0 ? null : {sym, change: (X[l].c / X[a].c - 1) * 100};
    }).filter(Boolean);
    const n = V.length - 1;
    return {
      _comment: `VN-Index from content/review/vnindex.daily.json (SSI), PET from SSI bars; RS = the terminal's (snapshot ${U.snapshot ?? '—'}, else ${U.from}). Correction window = the index's all-time high session to its lowest session after it.`,
      rules: {rsMin: 70, rsLeaders: [80, 90], _comment: 'Minervini: RS at least 70 in the Trend Template, the leaders mostly 80–90 and up'},
      vnindex: {ath: {date: V[ath].t, high: V[ath].h, close: V[ath].c}, low: {date: V[low].t, low: V[low].l, close: V[low].c},
        highToLowPercent: r2((V[low].l / V[ath].h - 1) * 100), closeToClosePercent: pct(V[low].c, V[ath].c), sessions: low - ath,
        now: {date: V[n].t, close: V[n].c}, nowVsAthPercent: r2((V[n].c / V[ath].h - 1) * 100), fireant: maRead(part.name, 'vnindex-daily')},
      pet: {closeAtIndexAth: B[pa].c, closeAtIndexLow: B[pl].c, changePercent: pct(B[pl].c, B[pa].c),
        windowHigh: {date: B[pHigh].t, value: B[pHigh].h}, windowLow: {date: B[pLow].t, value: B[pLow].l},
        maxDrawdownPercent: r2((B[pLow].l / Math.max(...B.slice(pa, pLow + 1).map((b) => b.h)) - 1) * 100),
        firstNewHigh: nh != null ? {date: B[nh].t, high: B[nh].h, close: B[nh].c, sessionsAfterIndexLow: nh - pl} : null,
        high52w: {date: B[hi52].t, value: B[hi52].h}, now: bar(B.at(-1)), sinceIndexAthPercent: pct(B.at(-1).c, B[pa].c),
        rs52w: U.rows.get('PET')?.rs52w ?? null, rs1m: U.rows.get('PET')?.rs1m ?? null, fireant: maRead(part.name, 'pet-daily')},
      universe: {minValueBn: MIN_VALUE_BN, stocks: moves.length, roseInCorrection: moves.filter((m) => m.change > 0).length,
        fellLessThanHalfIndex: moves.filter((m) => m.change > ((V[low].c / V[ath].c - 1) * 100) / 2).length},
    };
  },

  /** 4 · VHM's base of February–April 2026: three contractions, then the breakout. */
  async vcp(part) {
    const B = await barsOf('VHM', AS_OF);
    const brk = iOf(B, '2026-04-02');
    const hi = highest(B, brk - 30, brk - 1);
    // swings two sessions wide: VHM's third contraction (26/3 → 30/3) lasts three sessions, so a 3-session swing misses it
    const T = contractions(B, hi, brk, 2);
    // Minervini's pivot is the high of the FINAL contraction (50,22 on 26/3). The breakout is the first close above it:
    // 1/4 opened at the ceiling and never left it (O = H = L = C 53,06, little volume — nobody sold at that price); the
    // volume came the next session, 2/4, another ceiling on 2,37 × the 50-session average (the director's `brk`).
    const pivotK = iOf(B, T.at(-1).high.date);
    let gap = iOf(B, T.at(-1).low.date);
    while (gap < B.length - 1 && !(B[gap].c > B[pivotK].h)) gap++;
    const m50 = sma(B, 50), m200 = sma(B, 200);
    const after = highest(B, gap, Math.min(B.length - 1, gap + 60));
    const minAfter = lowest(B, gap, Math.min(B.length - 1, gap + 60));
    const vol = (k) => {
      const avg = avgVolBefore(B, k, 50);
      return {avg50VolumeM: r2(avg / 1e6), volumeRatio: r2(B[k].v / avg), volumeVsAvgPercent: r2((B[k].v / avg - 1) * 100)};
    };
    const locked = (k) => B[k].o === B[k].h && B[k].h === B[k].l && B[k].l === B[k].c;
    return {
      _comment: 'VHM daily (SSI, adjusted). Base = from the highest high of the 30 sessions before the volume day (2/4); contractions = swing high → following swing low (no bar within 2 sessions goes past either); pivot = the high of the last contraction (Minervini); breakout = the first close above the pivot; confirmation = the director\'s volume day; volume against the 50 sessions before each day. HOSE moves at most 7 % a session: a "ceiling" session closes at +7 % (6,99–7,00 % after rounding); `lockedAtCeiling` = open = high = low = close.',
      symbol: 'VHM',
      base: {high: {date: B[hi].t, value: B[hi].h}, sessions: gap - hi},
      contractions: T,
      lowsRising: T.every((t, q) => q === 0 || t.low.value > T[q - 1].low.value),
      dryUpPercent: r2((T.at(-1).avgVolumeM / T[0].avgVolumeM - 1) * 100),
      pivot: {date: B[pivotK].t, value: B[pivotK].h},
      breakout: {...bar(B[gap]), changePercent: pct(B[gap].c, B[gap - 1].c), abovePivotPercent: pct(B[gap].c, B[pivotK].h),
        lockedAtCeiling: locked(gap), ...vol(gap)},
      confirmation: {...bar(B[brk]), changePercent: pct(B[brk].c, B[brk - 1].c), abovePivotPercent: pct(B[brk].c, B[pivotK].h),
        sessionsAfterBreakout: brk - gap, ...vol(brk)},
      trendTemplateAtBreakout: {ma50: r2(m50[gap]), ma200: r2(m200[gap]), ma200MonthAgo: r2(m200[gap - 22]),
        stage2: B[gap].c > m50[gap] && m50[gap] > m200[gap] && m200[gap] > m200[gap - 22]},
      after60: {high: {date: B[after].t, value: B[after].h}, sessionsFromBreakout: after - gap, gainFromPivotPercent: pct(B[after].h, B[pivotK].h),
        lowest: {date: B[minAfter].t, value: B[minAfter].l}, lowestVsPivotPercent: pct(B[minAfter].l, B[pivotK].h)},
      now: bar(B.at(-1)),
    };
  },

  /** 5 · MSB's breakout of 23/9/2026: the pivot, the volume that confirmed it, the 5 % zone, and where the stock is now. */
  async pivot(part) {
    const B = await barsOf('MSB', AS_OF);
    const brk = iOf(B, '2026-09-23');
    const hi = highest(B, brk - 40, brk - 1);
    const lo = lowest(B, hi, brk - 1);
    const T = contractions(B, hi, brk);
    const avg50 = avgVolBefore(B, brk, 50);
    const n = B.length - 1;
    const after = highest(B, brk, n);
    const minAfter = lowest(B, brk, n);
    const piv = B[hi].h;
    return {
      _comment: 'MSB daily (SSI, adjusted). Pivot = the base\'s high (the highest high of the 40 sessions before the breakout); buy zone = up to 5 % over the pivot (the channel\'s rule, symbol-reviewer roles); stop reference = the last contraction\'s low; volume against the 50 sessions before the breakout.',
      symbol: 'MSB',
      base: {high: {date: B[hi].t, value: piv}, low: {date: B[lo].t, value: B[lo].l}, depthPercent: r2((1 - B[lo].l / piv) * 100), sessions: brk - hi},
      contractions: T,
      pivot: {date: B[hi].t, value: piv},
      buyZone: {from: piv, to: r2(piv * 1.05), percent: 5},
      stop: {lastContractionLow: T.length ? T.at(-1).low : {date: B[lo].t, value: B[lo].l},
        belowPivotPercent: r2((1 - (T.length ? T.at(-1).low.value : B[lo].l) / piv) * 100)},
      // sessions of the base whose high reached the pivot (within a tick): where the price was turned back
      pivotTouches: B.slice(hi, brk).filter((b) => b.h >= piv - 0.005).map((b) => b.t),
      breakout: {...bar(B[brk]), changePercent: pct(B[brk].c, B[brk - 1].c), abovePivotPercent: pct(B[brk].c, piv),
        closeInRangePercent: r2(((B[brk].c - B[brk].l) / (B[brk].h - B[brk].l)) * 100),
        avgSessions: 50, avg50VolumeM: r2(avg50 / 1e6), volumeRatio: r2(B[brk].v / avg50), volumeVsAvgPercent: r2((B[brk].v / avg50 - 1) * 100)},
      after: {high: {date: B[after].t, value: B[after].h}, gainFromPivotPercent: pct(B[after].h, piv), lowestVsPivotPercent: pct(B[minAfter].l, piv)},
      now: {...bar(B[n]), abovePivotPercent: pct(B[n].c, piv), beyondZone: B[n].c > piv * 1.05, fireant: maRead(part.name, 'msb-daily')},
    };
  },

  /** 6 · PVT's breakout of 23/4/2026 that failed: where a 7 % stop sold, how far the stock fell, and the arithmetic of a loss. */
  async stoploss(part) {
    const B = await barsOf('PVT', AS_OF);
    const brk = iOf(B, '2026-04-23');
    const hi = highest(B, brk - 30, brk - 1);
    const T = contractions(B, hi, brk);
    const pivotK = highest(B, iOf(B, T.at(-1).high.date), brk - 1);
    const avg50 = avgVolBefore(B, brk, 50);
    const entry = B[brk].c;
    const stop = entry * 0.93;
    let hit = null; for (let i = brk + 1; i < B.length; i++) if (B[i].l <= stop) { hit = i; break; }
    const back = (() => { for (let i = brk + 1; i < B.length; i++) if (B[i].c < B[pivotK].h) return i; return null; })();
    const lowK = lowest(B, brk, iBy(B, '2026-08-31'));
    const bounce = highest(B, hit ?? brk, lowK);
    const m50 = sma(B, 50);
    const gainNeeded = (loss) => r2((1 / (1 - loss / 100) - 1) * 100);
    const deepest = r2((1 - B[lowK].l / entry) * 100);
    return {
      _comment: 'PVT daily (SSI, adjusted). Entry = the breakout close; stop = 7 % under it (Minervini: never more than 10 %, his average loss far less); the low = the lowest low from the breakout to 31/8. gainNeededPercent = what a loss of x % needs to get back to even: 1/(1−x) − 1.',
      symbol: 'PVT',
      contractions: T,
      pivot: {date: B[pivotK].t, value: B[pivotK].h},
      breakout: {...bar(B[brk]), changePercent: pct(B[brk].c, B[brk - 1].c), abovePivotPercent: pct(B[brk].c, B[pivotK].h),
        volumeRatio: r2(B[brk].v / avg50), volumeVsAvgPercent: r2((B[brk].v / avg50 - 1) * 100)},
      entry, stop: {percent: 7, price: r2(stop), hit: hit != null ? {...bar(B[hit]), sessionsAfterEntry: hit - brk} : null},
      closedBackUnderPivot: back != null ? {...bar(B[back]), sessionsAfterEntry: back - brk, ma50: r2(m50[back])} : null,
      bounceAfterStop: {date: B[bounce].t, high: B[bounce].h, vsEntryPercent: pct(B[bounce].h, entry)},
      low: {date: B[lowK].t, value: B[lowK].l, fromEntryPercent: r2((B[lowK].l / entry - 1) * 100)},
      lossMath: [7, 10, deepest, 50].map((x) => ({lossPercent: x, gainNeededPercent: gainNeeded(x)})),
      now: {...bar(B.at(-1)), fromLowPercent: pct(B.at(-1).c, B[lowK].l), fireant: maRead(part.name, 'pvt-daily')},
    };
  },

  /** 7 · MSR: the climax of March 2026, the MA50 break that followed, and how stretched it is again today. */
  async selling(part) {
    const B = await barsOf('MSR', AS_OF);
    const m50 = sma(B, 50), m200 = sma(B, 200);
    const from = iOf(B, '2026-02-02'), to = iOf(B, '2026-03-31');
    const top = highest(B, from, to);
    let ext = from; for (let i = from; i <= top; i++) if (B[i].c / m50[i] > B[ext].c / m50[ext]) ext = i;
    let bigUp = from + 1; for (let i = from + 1; i <= top; i++) if (B[i].c / B[i - 1].c > B[bigUp].c / B[bigUp - 1].c) bigUp = i;
    let brk = null; for (let i = top + 1; i < B.length; i++) if (B[i].c < m50[i]) { brk = i; break; }
    const low = lowest(B, top, iBy(B, '2026-08-31'));
    const n = B.length - 1;
    return {
      _comment: 'MSR daily (SSI, adjusted; UPCOM — its reference price is the previous session\'s average, so a close can move more than 15 % against the previous CLOSE). Climax window February–March 2026; extension = close over MA50; the MA50 break = the first close under MA50 after the top.',
      symbol: 'MSR',
      climax: {top: {...bar(B[top]), changePercent: pct(B[top].c, B[top - 1].c), volumeRatio: r2(B[top].v / avgVolBefore(B, top, 50)),
          closeOffHighPercent: r2((1 - B[top].c / B[top].h) * 100)},
        maxExtension: {date: B[ext].t, close: B[ext].c, ma50: r2(m50[ext]), aboveMa50Percent: pct(B[ext].c, m50[ext])},
        biggestUpDay: {date: B[bigUp].t, changePercent: pct(B[bigUp].c, B[bigUp - 1].c), volumeRatio: r2(B[bigUp].v / avgVolBefore(B, bigUp, 50))},
        runFrom: {date: B[from].t, close: B[from].c}, runPercent: pct(B[top].h, B[from].c)},
      ma50Break: brk != null ? {...bar(B[brk]), ma50: r2(m50[brk]), fromTopPercent: r2((B[brk].c / B[top].h - 1) * 100),
        volumeRatio: r2(B[brk].v / avgVolBefore(B, brk, 50))} : null,
      low: {date: B[low].t, value: B[low].l, fromTopPercent: r2((B[low].l / B[top].h - 1) * 100)},
      now: {...bar(B[n]), ma50: r2(m50[n]), ma200: r2(m200[n]), aboveMa50Percent: pct(B[n].c, m50[n]), aboveMa200Percent: pct(B[n].c, m200[n]),
        fromLowPercent: pct(B[n].c, B[low].l), fireant: maRead(part.name, 'msr-daily')},
      // The same session's daily review already told MSR's holders and non-holders what the channel's system does
      // (symbol-reviewer roles, content/review/symbols/<asOf>/MSR.json): this reel says the same, not a rule of its own.
      channelRoles: (() => {
        const rv = tryJson(`content/review/symbols/${AS_OF}/MSR.json`)?.roles;
        if (!rv) return null;
        const pick = (x) => ({case: x.case, if: x.if, price: x.price, then: x.then, plate: x.plate});
        return {source: `content/review/symbols/${AS_OF}/MSR.json`, holder: pick(rv.holder), notHolder: pick(rv.notHolder)};
      })(),
    };
  },

  /** 8 · the market by the user's own rules: distribution into the 1933 top, the failed rallies, the FTD of 3/8, today. */
  async timing(part) {
    const R = rules();
    const V = readJson('content/review/vnindex.daily.json').filter((b) => b.t <= AS_OF);
    const a = analyze(V, {distribution: R.distribution, followThrough: R.followThrough});
    const ath = V.reduce((k, b, i) => (b.h > V[k].h ? i : k), 0);
    const low = lowest(V, ath, V.length - 1);
    const dd = a.distributionLog.filter((d) => d.t >= '2026-04-15').map((d) => ({date: d.t, changePercent: r2(d.changePercent), volumeRatio: r2(d.volumeRatio), close: d.close}));
    const tr = a.transitions.filter((t) => t.t >= '2026-04-15');
    const ftd = a.ftds.find((f) => f.t > V[low].t);
    const resets = tr.filter((t) => t.why === 'undercut the rally low' && t.t <= V[low].t).length;
    const correction = tr.find((t) => t.to === 'CORRECTION');
    const n = V.length - 1;
    // the first session on which the active count reached each tier, from the state machine run on every prefix — the
    // same count the transitions read (22/5: the fourth day)
    const countAt = (k) => analyze(V.slice(0, k + 1), {distribution: R.distribution, followThrough: R.followThrough}).distribution.count;
    const reached = (from, to) => {
      const out = {};
      for (let k = iBy(V, from); k <= iBy(V, to); k++) {
        const c = countAt(k);
        for (const [name, key] of TIER_NAMES) if (!out[name] && c >= TIERS[key]) out[name] = {date: V[k].t, count: c, close: V[k].c};
      }
      return out;
    };
    const ddBeforeCorrection = dd.filter((d) => correction && d.date <= correction.t);
    return {
      _comment: `VN-Index (SSI daily, content/review/vnindex.daily.json) through scripts/review/lib/market-state.mjs with the user\'s rules: a distribution day closes ≤ ${R.distribution.maxChangePercent} % on volume above the session before and counts ${R.distribution.windowSessions} sessions; the channel's tiers (user 2026-10-11) name the active count: ${TIERS.warningAt} = warning (cảnh báo), ${TIERS.dangerAt} = danger (nguy hiểm), ${TIERS.strongDangerAt} = strong danger (rất nguy hiểm, prepare for a strong decline), ${TIERS.correctionAt} = correction (the state machine's); \`tiers\` holds the first session each was reached, into the May top and in the run that ends on 8/10; an FTD is day ${R.followThrough.minDay}+ of a rally attempt closing ≥ +${R.followThrough.minChangePercent} % on volume above the session before.`,
      rules: {ddMaxChangePercent: R.distribution.maxChangePercent, ddWindowSessions: R.distribution.windowSessions, ...TIERS,
        ftdMinDay: R.followThrough.minDay, ftdMinChangePercent: R.followThrough.minChangePercent},
      ath: {date: V[ath].t, high: V[ath].h, close: V[ath].c, changePercent: pct(V[ath].c, V[ath - 1].c), isDistributionDay: dd.some((d) => d.date === V[ath].t)},
      distributionDays: dd,
      intoTheTop: {count: ddBeforeCorrection.length, first: ddBeforeCorrection[0]?.date ?? null, last: ddBeforeCorrection.at(-1)?.date ?? null},
      tiers: {intoTheTop: correction ? reached('2026-04-15', correction.t) : null, now: reached('2026-09-01', AS_OF)},
      correction: correction ? {date: correction.t, why: correction.why, close: V[iOf(V, correction.t)].c} : null,
      low: {date: V[low].t, low: V[low].l, close: V[low].c, fromAthPercent: r2((V[low].l / V[ath].h - 1) * 100)},
      failedRallyAttempts: resets,
      ftd: ftd ? {date: ftd.t, day: ftd.day, changePercent: r2(ftd.changePercent), volumeRatio: r2(ftd.volumeRatio), close: ftd.close,
        rallyLow: ftd.rallyLow, day1: ftd.day1, closeVsLowPercent: pct(ftd.close, V[low].l)} : null,
      now: {date: V[n].t, close: V[n].c, status: a.status, since: a.since, activeDistributionDays: a.distribution.count,
        active: a.distribution.active.map((d) => ({date: d.t, changePercent: r2(d.changePercent)})),
        tier: [...TIER_NAMES].reverse().find(([, key]) => a.distribution.count >= TIERS[key])?.[0] ?? null, fireant: maRead(part.name, 'vnindex-daily')},
      leadersAfterFtd: await (async () => {
        const out = [];
        for (const [sym, t] of [['PET', '2026-08-04'], ['MSB', '2026-09-23']]) {
          const X = await barsOf(sym, AS_OF);
          const i = iOf(X, t);
          // the high of the 52 weeks before that session — the line a new 52-week high clears (part 1's VN-Index/PET pair,
          // user 2026-10-12: "PET with VNindex an MSB with VNindex as corresponding FTD and pivot break range")
          const from = new Date(`${t}T00:00:00Z`);
          from.setUTCDate(from.getUTCDate() - 364);
          const year = X.slice(0, i).filter((b) => b.t >= from.toISOString().slice(0, 10));
          out.push({symbol: sym, date: t, close: X[i].c, high: X[i].h, prior52wHigh: Math.max(...year.map((b) => b.h)),
            sessionsAfterFtd: ftd ? i - iOf(X, ftd.t) : null});
        }
        // MSB's base, pivot and breakout volume as part 6 measured them (content/pivot.system.json), for the VN-Index/MSB pair
        const pv = tryJson('content/pivot.system.json');
        if (pv?.symbol === 'MSB' && pv.breakout?.date === out[1].date) {
          Object.assign(out[1], {pivot: pv.pivot.value, base: {from: pv.base.high.date, low: pv.base.low.value, high: pv.base.high.value,
            sessions: pv.base.sessions}, breakoutVolumeRatio: pv.breakout.volumeRatio, avgSessions: pv.breakout.avgSessions});
        }
        return out;
      })(),
      // The session after the series' asOf (orchestrator 2026-10-09: the chain stays as of 7/10, part 8 adds the
      // confirmation): 8/10 on SSI's FINAL bar — the same-day bar's volume is provisional (CLAUDE.md, market-review) —
      // through the same state machine. Every bar here is SSI-final, so 7/10 is re-read too (`prev`, a check on `now`).
      after: await (async () => {
        const AFTER = '2026-10-08';
        const X = await barsOf('VNINDEX', AFTER);
        const i = X.length - 1;
        if (X[i].t !== AFTER) return null;
        const at = (k) => analyze(X.slice(0, k + 1), {distribution: R.distribution, followThrough: R.followThrough});
        const b = at(i), p = at(i - 1);
        return {date: AFTER, close: X[i].c, prevClose: X[i - 1].c, changePercent: pct(X[i].c, X[i - 1].c),
          volumeVsPrev: r2(X[i].v / X[i - 1].v), isDistributionDay: b.distributionLog.some((d) => d.t === AFTER),
          status: b.status, since: b.since, activeDistributionDays: b.distribution.count,
          tier: [...TIER_NAMES].reverse().find(([, key]) => b.distribution.count >= TIERS[key])?.[0] ?? null,
          active: b.distribution.active.map((d) => ({date: d.t, changePercent: r2(d.changePercent)})),
          prev: {date: X[i - 1].t, status: p.status, since: p.since, activeDistributionDays: p.distribution.count},
          source: 'SSI iBoard daily (final bars, fetched after the session)'};
      })(),
    };
  },
};

// a part that `composes` others reads their files, so it is measured after every other part
for (const part of [...S.parts].sort((a, b) => Boolean(a.composes) - Boolean(b.composes))) {
  if (ONLY && !ONLY.has(part.name)) continue;
  const fn = PARTS[part.name] ?? die(`no measure for part "${part.name}"`);
  const out = {series: S.series, part: part.n, concept: part.concept, asOf: AS_OF, ...(await fn(part))};
  writeJson(`content/${part.name}.system.json`, out);
  console.log(`content/${part.name}.system.json  ← ${part.concept}`);
}
if (!existsSync('content/system/series.json')) die('series.json missing');
