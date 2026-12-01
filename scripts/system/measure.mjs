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

const {opt, flag} = cli();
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
const universe = (asOf = AS_OF) => {
  const all = readdirSync('.review-cache').filter((f) => /^\d{4}-\d{2}-\d{2}-universe\.json$/.test(f)).sort();
  const files = all.filter((f) => f.slice(0, 10) <= asOf);
  if (!files.length) die(`no .review-cache/<date>-universe.json on or before ${asOf} (run the market-review pull once)`);
  const u = readJson(`.review-cache/${files.at(-1)}`);
  const snap = tryJson(`content/review/snapshots/${asOf}.json`)?.rows ?? {};
  const rows = new Map(u.stocks.map((s) => [s.symbol, {rs52w: s.rs_52w, rs1m: s.rs_1m, rs3m: s.rs_3m, price: s.current_price, volSma20: s.volume_sma20}]));
  for (const [sym, r] of Object.entries(snap)) rows.set(sym, {...rows.get(sym), rs52w: r.rs_52w, rs1m: r.rs_1m, rs3m: r.rs_3m ?? rows.get(sym)?.rs3m});
  return {from: files.at(-1).slice(0, 10), snapshot: Object.keys(snap).length ? asOf : null, rows};
};
/** One session's pull of the terminal's screener (.review-cache/<date>-universe.json): symbol → its RS on three windows and its price. */
const pullOf = (date) => {
  const u = tryJson(`.review-cache/${date}-universe.json`) ?? die(`no .review-cache/${date}-universe.json (the terminal's pull of that session)`);
  return new Map(u.stocks.map((s) => [s.symbol, {rs1m: s.rs_1m, rs3m: s.rs_3m, rs52w: s.rs_52w, price: s.current_price}]));
};
const MIN_VALUE_BN = 10;
/** Stocks trading ≥ 10 bn VND a session over their last 20 (price in thousands × shares), from the universe's own volume. */
const liquidUniverse = async (U, asOf = AS_OF) => {
  const out = [];
  for (const [sym, r] of U.rows) {
    if (!r.price || !r.volSma20 || (r.price * r.volSma20) / 1e6 < MIN_VALUE_BN * 0.7) continue;
    let B;
    try { B = await barsOf(sym, asOf); } catch { continue; }
    if (B.length < 260 || B.at(-1).t !== asOf) continue;
    const v20 = B.slice(-20).reduce((s, b) => s + b.c * b.v, 0) / 20 / 1e6;
    if (v20 >= MIN_VALUE_BN) out.push({sym, B, rs: r});
  }
  return out;
};

/**
 * Part 2 on the LATEST session (user 2026-11-08: "do for me the part 2, mapping to the latest market today" — the vox
 * edition): the seven conditions on market-review's newest pull (its universe and the terminal's RS of that session),
 * and the correction the market has just left, by rule: from the highest high of the uptrend the previous FTD confirmed
 * to the rally low the newest FTD came from (scripts/review/lib/market-state.mjs with market-review's rules). `power` =
 * the stocks passing all seven that closed higher on the low's session than on the high's. `examples` = the stocks the
 * reel shows (series.json filter `latestExamples`), each with its seven conditions, its move through the correction and
 * since, the highest high after the low, and FireAnt's MAs off its photo of that session (a photo whose lastBar is it).
 */
const filterLatest = async (part) => {
  const R = rules();
  const L = readJson('content/review/vnindex.daily.json');
  const k = L.length - 1, T = L[k].t;
  const st = analyze(L, {distribution: R.distribution, followThrough: R.followThrough});
  const ftd = st.ftd ?? die('filter latest: the state machine has no FTD');
  const prev = st.ftds.filter((f) => f.t < ftd.t).at(-1) ?? die('filter latest: no FTD before the newest one');
  const iL = (t) => { const i = L.findIndex((b) => b.t === t); if (i < 0) die(`filter latest: no index bar on ${t}`); return i; };
  const lowK = lowest(L, iL(prev.t), iL(ftd.t));
  if (Math.abs(L[lowK].l - ftd.rallyLow) > 0.01) die(`filter latest: the lowest low ${L[lowK].l} (${L[lowK].t}) is not the rally low ${ftd.rallyLow}`);
  const highK = highest(L, iL(prev.t), lowK);
  const HI = L[highK].t, LO = L[lowK].t;
  const U = universe(T);
  const Lq = await liquidUniverse(U, T);
  const at = (B, t) => B.findIndex((b) => b.t === t);
  const rows = Lq.map(({sym, B, rs}) => {
    const a = at(B, HI), l = at(B, LO);
    return {sym, B, rs, t: templateOf(B, rs.rs52w), correction: a < 0 || l < 0 ? null : pct(B[l].c, B[a].c)};
  });
  // The vox part 2's FIVE conditions (user 2026-11-10: "don't need the scene 05 with vị trí giá" — the 52-week position
  // conditions 5–6 left the reel; their terminal has no such condition either: its "Uptrend Minervini" filter is the MAs
  // and RS 52W ≥ 70): the four trend conditions, then RS ≥ 70 on the terminal's RS 52W (the reel calls it RS 12M).
  const KEYS = ['priceOverMa200', 'ma200Rising', 'ma50OverMa200', 'priceOverMa50', 'rs70'];
  let alive = rows;
  const steps = KEYS.map((key) => { alive = alive.filter((r) => r.t.criteria[key]); return {condition: key, left: alive.length}; });
  const passers = rows.filter((r) => KEYS.every((key) => r.t.criteria[key])).sort((a, b) => b.rs.rs52w - a.rs.rs52w || b.rs.rs1m - a.rs.rs1m);
  const risers = rows.filter((r) => r.correction != null && r.correction > 0);
  const power = passers.filter((r) => risers.includes(r));
  const row = (r) => ({symbol: r.sym, close: r.B.at(-1).c, rs52w: r.rs.rs52w, rs3m: r.rs.rs3m ?? null, rs1m: r.rs.rs1m, correctionChangePercent: r.correction,
    aboveLowPercent: r.t.aboveLowPercent, belowHighPercent: r.t.belowHighPercent});
  // RS on the terminal's three windows (user 2026-11-10: "the scene RS strong, must follow by the RS1M, RS3M, RS12M compare
  // with other stock … the time-range and the fast response of this stock with each metrics" + "follow my terminal to get
  // the info you need from the RS metrics with existed filter value"): each RS is the stock's price change over the window
  // ranked against every stock of the screener, 0–99 (checked on the 6/11 pull: |percentile of period_returns − RS| ≈ 1–1.6).
  // The thresholds are the saved filters' own values (content/review/filters.json, GET /api/config/{id}.metrics_filter);
  // the windows' speed is shown on the stocks series.json filter `rsExamples` names, from their `from` session's pull to T.
  const F = tryJson('content/review/filters.json');
  const valueOf = (name, field) => F?.filters?.find((f) => f.name === name)?.conditions?.find((c) => c.field === field && c.op === '>=')?.value ?? null;
  const snapT = tryJson(`content/review/snapshots/${T}.json`);
  const onFilter = (name, sym) => (snapT?.filters?.[name]?.symbols ?? []).includes(sym);
  const pT = pullOf(T);
  const sessionsBetween = (a, b) => L.filter((x) => x.t > a && x.t <= b).length;
  const rsRows = (part.rsExamples ?? []).map(({symbol, from}) => {
    const a = pullOf(from).get(symbol) ?? die(`no ${symbol} in the pull of ${from}`);
    const b = pT.get(symbol) ?? die(`no ${symbol} in the pull of ${T}`);
    return {symbol, from: {date: from, ...a}, to: {date: T, ...b}, sessions: sessionsBetween(from, T),
      rs1mChange: b.rs1m - a.rs1m, rs3mChange: b.rs3m - a.rs3m, rs52wChange: b.rs52w - a.rs52w,
      onRsStrong: onFilter('RS Strong', symbol), passesTrend: rows.find((r) => r.sym === symbol)?.t ?? null};
  }).map((x) => ({...x, passesTrend: x.passesTrend ? KEYS.slice(0, 4).every((key) => x.passesTrend.criteria[key]) : false}));
  const rs = {
    windows: [{key: 'rs1m', field: 'rs_1m', months: 1, label: 'RS 1M'}, {key: 'rs3m', field: 'rs_3m', months: 3, label: 'RS 3M'},
      {key: 'rs52w', field: 'rs_52w', months: 12, label: 'RS 12M', terminalLabel: 'RS 52W'}],
    scale: {min: 1, max: 99},
    filters: {source: `content/review/filters.json (${F?.fetchedAt ?? '—'})`,
      rsStrong: {rs1m: valueOf('RS Strong', 'rs_1m'), volumeSma20: valueOf('RS Strong', 'volume_sma20'), countOnDate: snapT?.filters?.['RS Strong']?.count ?? null},
      uptrendMinervini: {rs52w: valueOf('Uptrend Minervini', 'rs_52w')},
      momentumBreakout: {rs1m: valueOf('Momentum breakout', 'rs_1m'), rs3m: valueOf('Momentum breakout', 'rs_3m'), rs52w: valueOf('Momentum breakout', 'rs_52w')}},
    passers: {count: passers.length, rs52wMin: passers.length ? Math.min(...passers.map((r) => r.rs.rs52w)) : null,
      rs1mAtLeastRsStrong: passers.filter((r) => r.rs.rs1m >= (valueOf('RS Strong', 'rs_1m') ?? 60)).length},
    examples: rsRows,
  };
  const examples = {};
  for (const sym of part.latestExamples ?? []) {
    const B = await barsOf(sym, T);
    const t = templateOf(B, U.rows.get(sym)?.rs52w ?? null);
    const a = at(B, HI), l = at(B, LO), n = B.length - 1;
    const hk = highest(B, l, n);
    const photo = part.photos?.find((x) => x.symbol === sym && x.lastBar === T);
    examples[sym] = {...t, rs1m: U.rows.get(sym)?.rs1m ?? null, rs3m: U.rows.get(sym)?.rs3m ?? null,
      conditions: KEYS.length, passConditions: KEYS.filter((key) => t.criteria[key]).length,
      correction: {from: {date: HI, close: B[a].c}, to: {date: LO, close: B[l].c}, changePercent: pct(B[l].c, B[a].c)},
      sinceLow: {from: {date: LO, close: B[l].c}, changePercent: pct(B[n].c, B[l].c)},
      highAfterLow: {date: B[hk].t, high: B[hk].h, closeToHighPercent: pct(B[n].c, B[hk].h)},
      closeVsMa50Percent: pct(B[n].c, sma(B, 50)[n]),
      board: {inPower: power.some((r) => r.sym === sym), rank: passers.findIndex((r) => r.sym === sym) + 1},
      fireant: photo ? maRead(part.name, photo.name) : null, photo: photo?.name ?? null};
  }
  const vnPhoto = part.photos?.find((x) => x.symbol === 'VNINDEX' && x.lastBar === T);
  return {
    _comment: `Rebuilt on the latest session (${T}) for the vox part 2: universe = market-review's pull ${U.from} (RS: the terminal's, snapshot ${U.snapshot ?? '—'}), stocks trading ≥ ${MIN_VALUE_BN} bn VND a session over 20 sessions; the FIVE conditions (four trend + RS 52W ≥ 70; the 52-week position conditions left the reel 2026-11-10); correction = VN-Index's highest high since the FTD of ${prev.t} (${HI}) to the rally low of the FTD of ${ftd.t} (${LO}); power = passers of all five that closed higher on ${LO} than on ${HI}, by RS 52W then RS 1M; rs = the terminal's three RS windows, its saved filters' RS values and how fast each window moved on series.json filter rsExamples.`,
    date: T,
    index: {date: T, close: L[k].c, prev: L[k - 1].c, changePercent: pct(L[k].c, L[k - 1].c), status: st.status, since: st.since,
      activeDistributionDays: st.distribution.count,
      ftd: {date: ftd.t, day: ftd.day, changePercent: r2(ftd.changePercent), volumeRatio: r2(ftd.volumeRatio), close: ftd.close, day1: ftd.day1, rallyLow: ftd.rallyLow},
      previousFtd: {date: prev.t, ended: prev.ended ?? null},
      correction: {high: {date: HI, value: L[highK].h, close: L[highK].c}, low: {date: LO, value: L[lowK].l, close: L[lowK].c},
        fallPercent: r2((L[lowK].l / L[highK].h - 1) * 100), closeToClosePercent: pct(L[lowK].c, L[highK].c), sessions: lowK - highK},
      sinceLowPercent: pct(L[k].c, L[lowK].c),
      fireant: vnPhoto ? maRead(part.name, vnPhoto.name) : null, photo: vnPhoto?.name ?? null},
    funnel: {stocks: rows.length, minValueBn: MIN_VALUE_BN, conditions: KEYS.length, steps,
      trendLeft: steps[3].left, rsLeft: steps[4].left, cutByFirst: rows.length - steps[0].left, cutByRs: steps[3].left - steps[4].left,
      passersRsMin: passers.length ? Math.min(...passers.map((r) => r.rs.rs52w)) : null,
      passersRsMax: passers.length ? Math.max(...passers.map((r) => r.rs.rs52w)) : null},
    power: {window: {from: HI, to: LO}, risers: risers.length, risersRs70: risers.filter((r) => r.rs.rs52w >= 70).length,
      passers: passers.length, count: power.length, rows: power.map(row), others: passers.filter((r) => !power.includes(r)).map(row)},
    rs,
    examples,
  };
};

// ---------------------------------------------------------------------------------------------------- parts

/** VHM's base of February–April 2026 (the VCP reel, 2026-10-07): three contractions, then the breakout. */
const vcpOf = async () => {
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
};

/**
 * LPB's Wyckoff accumulation, December 2025 – June 2026 (part 3, user 2026-10-14). Found by a scan of the cached liquid
 * stocks (a climax low after a ≥ 25 % fall, a range, a Spring under its floor closed back inside, an SOS close over its
 * top on ≥ 1,4 × the 50-session volume, a markup); the director names the climax, everything else is measured:
 *   climax   the decline's heaviest session (23/12/2025, the director's)
 *   decline  from the highest high of the 40 sessions before the climax to the range floor (the 29/10/2025 top)
 *   floor    the lowest low of the 15 sessions after the climax; ceiling = the highest high of the 15 sessions after the
 *            floor (Wyckoff's automatic rally) — the range is everything between them until the SOS
 *   spring   the first session after the ceiling whose low undercuts the floor and whose close is back above it
 *   test     the quietest session between the Spring and the SOS (supply gone)
 *   sos      the first close over the ceiling after the Spring on ≥ 1,4 × the 50-session volume (sign of strength)
 *   backUp   the lowest low of the 20 sessions after the SOS — the old ceiling tested from above (last point of support)
 *   markup   the highest high of the 60 sessions after the SOS, as the VCP's `after60`
 * Volume against the 50 sessions before each day, as everywhere in the series.
 */
const wyckoffOf = async () => {
  const B = await barsOf('LPB', AS_OF);
  const climax = iOf(B, '2025-12-23');
  const top = highest(B, climax - 40, climax);
  const floor = lowest(B, climax, climax + 15);
  const ceiling = highest(B, floor + 1, floor + 15);
  const F = B[floor].l, C = B[ceiling].h;
  let spring = ceiling + 1;
  while (spring < B.length && !(B[spring].l < F && B[spring].c >= F)) spring++;
  if (spring >= B.length) die('LPB: no Spring under the range floor');
  let sos = spring + 1;
  while (sos < B.length && !(B[sos].c > C && B[sos].v >= 1.4 * avgVolBefore(B, sos, 50))) sos++;
  if (sos >= B.length) die('LPB: no SOS over the range top');
  let test = spring + 1;
  for (let k = spring + 1; k < sos; k++) if (B[k].v < B[test].v) test = k;
  const back = lowest(B, sos + 1, sos + 20);
  const end = Math.min(B.length - 1, sos + 60);
  const peak = highest(B, sos, end);
  let lowClose = sos + 1;
  for (let k = sos + 1; k <= end; k++) if (B[k].c < B[lowClose].c) lowClose = k;
  const m50 = sma(B, 50), m200 = sma(B, 200);
  let cross = sos;
  while (cross < B.length && !(m50[cross] > m200[cross])) cross++;
  const vol = (k) => {
    const avg = avgVolBefore(B, k, 50);
    return {avg50VolumeM: r2(avg / 1e6), volumeRatio: r2(B[k].v / avg), volumeVsAvgPercent: r2((B[k].v / avg - 1) * 100)};
  };
  const avgM = (k0, k1) => { let s = 0; for (let k = k0; k <= k1; k++) s += B[k].v; return s / (k1 - k0 + 1) / 1e6; };
  // Wyckoff's schematic #1 events on the same sessions (user 2026-10-15: "draw exactly the pattern geometry on its price
  // and its each phase correspond") — the points the reel's path runs through, in the schematic's order:
  //   ps     preliminary support: the first down session of the 20 before the climax on ≥ 1,5 × the 50-session volume
  //   sc     the climax (above); ar = the highest high between the climax and the floor (the automatic rally)
  //   st     the floor: the secondary test, BELOW the climax low ("if the ST goes lower than the SC, one can anticipate
  //          either new lows or prolonged consolidation" — Wyckoff; LPB went sideways 60 sessions)
  //   ua     the ceiling (upthrust action of phase B); stB / bHigh = the lowest low after it and the highest high after that,
  //          before the Spring
  //   rally  the highest high between the Spring and the SOS; testLow = the lowest low between that rally and the SOS
  //   sosPeak the highest high between the SOS and the back-up (the last point of support, LPS)
  //   e1 / e2 phase E's swings: its deepest pullback from a running high (e2) and that high (e1), between the LPS and the top
  // Phases: A = ps → st, B = after st → before the Spring, C = Spring → before the run that ends in the SOS (the SOS and
  // the up closes right before it), D = that run → LPS, E = after the LPS → the markup top.
  const firstOf = (k0, k1, ok) => { for (let k = k0; k <= k1; k++) if (ok(k)) return k; return -1; };
  const ps = firstOf(climax - 20, climax - 1, (k) => B[k].c < B[k - 1].c && B[k].v >= 1.5 * avgVolBefore(B, k, 50));
  if (ps < 0) die('LPB: no preliminary support before the climax');
  const ar = highest(B, climax + 1, floor - 1);
  const stB = lowest(B, ceiling + 1, spring - 1);
  const bHigh = highest(B, stB + 1, spring - 1);
  const rally = highest(B, spring + 1, sos - 1);
  const testLow = lowest(B, rally + 1, sos - 1);
  const sosPeak = highest(B, sos, back - 1);
  let e1 = back + 1, ePull = back + 1;
  for (let k = back + 1, run = back + 1; k < peak; k++) {
    if (B[k].h > B[run].h) run = k;
    if (B[k].l / B[run].h < B[ePull].l / B[e1].h) { e1 = run; ePull = k; }
  }
  let dStart = sos;
  while (dStart > testLow + 1 && B[dStart - 1].c > B[dStart - 2].c) dStart--;
  const pt = (k, f) => ({date: B[k].t, value: B[k][f]});
  const span = (k0, k1) => ({from: B[k0].t, to: B[k1].t, sessions: k1 - k0 + 1});
  return {
    _comment: 'LPB daily (SSI, adjusted) — Wyckoff accumulation. Climax = the director\'s (the decline\'s heaviest session); floor = the lowest low of the 15 sessions after it; ceiling = the highest high of the 15 sessions after the floor (the automatic rally); Spring = the first session after the ceiling whose low undercuts the floor and closes back above it; test = the quietest session between Spring and SOS; SOS = the first close over the ceiling after the Spring on ≥ 1,4 × the 50-session volume; back-up = the lowest low of the 20 sessions after the SOS; markup = the highest high of the 60 sessions after it. Volume against the 50 sessions before each day. Prices are SSI\'s adjusted series, as FireAnt draws them.',
    symbol: 'LPB',
    decline: {high: {date: B[top].t, value: B[top].h}, low: {date: B[floor].t, value: F}, fallPercent: r2((1 - F / B[top].h) * 100), sessions: floor - top},
    climax: {...bar(B[climax]), changePercent: pct(B[climax].c, B[climax - 1].c), ...vol(climax)},
    range: {floor: {date: B[floor].t, value: F}, ceiling: {date: B[ceiling].t, value: C}, heightPercent: pct(C, F), sessions: sos - floor, sessionsFromClimax: sos - climax,
      // volume in the range after the rally against the climax and the rally (Dec 23 → the ceiling)
      avgVolumeM: {climaxToCeiling: r2(avgM(climax, ceiling)), ceilingToSpring: r2(avgM(ceiling + 1, spring - 1))},
      dryUpPercent: r2((avgM(ceiling + 1, spring - 1) / avgM(climax, ceiling) - 1) * 100)},
    spring: {...bar(B[spring]), changePercent: pct(B[spring].c, B[spring - 1].c), undercutPercent: r2((1 - B[spring].l / F) * 100),
      closeAboveFloor: B[spring].c >= F, sessionsAfterCeiling: spring - ceiling, ...vol(spring)},
    test: {...bar(B[test]), sessionsAfterSpring: test - spring, ...vol(test)},
    sos: {...bar(B[sos]), changePercent: pct(B[sos].c, B[sos - 1].c), aboveCeilingPercent: pct(B[sos].c, C), sessionsAfterSpring: sos - spring, ...vol(sos)},
    backUp: {...bar(B[back]), aboveCeilingPercent: pct(B[back].l, C), sessionsAfterSos: back - sos, ...vol(back)},
    markup: {high: {date: B[peak].t, value: B[peak].h}, sessionsFromSos: peak - sos, gainFromCeilingPercent: pct(B[peak].h, C),
      gainFromSosClosePercent: pct(B[peak].h, B[sos].c), gainFromSpringLowPercent: pct(B[peak].h, B[spring].l),
      lowestClose: {date: B[lowClose].t, value: B[lowClose].c}, closedUnderCeiling: B[lowClose].c < C},
    trendAtSos: {ma50: r2(m50[sos]), ma200: r2(m200[sos]), ma200MonthAgo: r2(m200[sos - 22]), priceOverMa200: B[sos].c > m200[sos],
      ma50OverMa200: m50[sos] > m200[sos], stage2: B[sos].c > m50[sos] && m50[sos] > m200[sos] && m200[sos] > m200[sos - 22],
      ma50CrossesMa200: cross < B.length ? {date: B[cross].t, ma50: r2(m50[cross]), ma200: r2(m200[cross]), sessionsAfterSos: cross - sos} : null},
    events: {
      _comment: 'Wyckoff schematic #1 on LPB, in its order (see wyckoffOf): the points the reel\'s pattern path runs through. ST is the range floor and sits below the climax low; UA is the range ceiling.',
      top: pt(top, 'h'),
      ps: {...pt(ps, 'l'), changePercent: pct(B[ps].c, B[ps - 1].c), ...vol(ps)},
      sc: {...pt(climax, 'l'), ...vol(climax)},
      ar: {...pt(ar, 'h'), aboveClimaxLowPercent: pct(B[ar].h, B[climax].l)},
      st: {...pt(floor, 'l'), belowClimaxLowPercent: r2((1 - F / B[climax].l) * 100), volumeVsClimaxPercent: r2((B[floor].v / B[climax].v - 1) * 100), ...vol(floor)},
      ua: pt(ceiling, 'h'),
      stB: {...pt(stB, 'l'), ...vol(stB)},
      bHigh: pt(bHigh, 'h'),
      spring: pt(spring, 'l'),
      rally: pt(rally, 'h'),
      testLow: {...pt(testLow, 'l'), aboveSpringLowPercent: pct(B[testLow].l, B[spring].l), ...vol(testLow)},
      sos: {...pt(sos, 'c'), ...vol(sos)},
      sosPeak: pt(sosPeak, 'h'),
      lps: {...pt(back, 'l'), aboveCeilingPercent: pct(B[back].l, C), ...vol(back)},
      e1: pt(e1, 'h'),
      e2: {...pt(ePull, 'l'), fromE1Percent: pct(B[ePull].l, B[e1].h), aboveCeilingPercent: pct(B[ePull].l, C)},
      markupTop: pt(peak, 'h'),
    },
    phases: {A: span(ps, floor), B: span(floor + 1, spring - 1), C: span(spring, dStart - 1), D: span(dStart, back), E: span(back + 1, peak)},
    now: bar(B.at(-1)),
  };
};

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

  /** Part 2, step 1 (`filter`) · SHB: base, advance, top, decline — Minervini's four stages on one stock, 2024–2026. */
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

  /** Part 2, step 2 (`filter`) · the seven conditions on MSB against FPT, and how many liquid stocks pass all seven. */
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

  /** Part 2, step 3 (`filter`) · relative strength: PET up while VN-Index fell 1933 → 1651, and its new high five sessions after the index low. */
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
        // the deepest peak-to-trough inside the window. Until 2026-10-15 this divided the window's lowest low by the
        // highest high BEFORE it — 19/5–20/5, one session's range (−5,58 %) — while PET's real pullback in the window
        // ran 40,35 (23/6) → 33,00 (22/7): −18,22 %, deeper than the index's.
        ...(() => {
          let pk = pa, best = null;
          for (let j = pa; j <= pl; j++) {
            if (B[j].h > B[pk].h) pk = j;
            const d = B[j].l / B[pk].h - 1;
            if (!best || d < best.d) best = {d, pk, j};
          }
          return {maxDrawdownPercent: r2(best.d * 100),
            maxDrawdown: {from: {date: B[best.pk].t, high: B[best.pk].h}, to: {date: B[best.j].t, low: B[best.j].l}}};
        })(),
        // the window's lowest low held: the lowest low after it, to the series' last session, stays above it
        lowAfterWindowLow: (() => { const k = lowest(B, pLow + 1, B.length - 1); return {date: B[k].t, value: B[k].l}; })(),
        firstNewHigh: nh != null ? {date: B[nh].t, high: B[nh].h, close: B[nh].c, sessionsAfterIndexLow: nh - pl} : null,
        high52w: {date: B[hi52].t, value: B[hi52].h}, now: bar(B.at(-1)), sinceIndexAthPercent: pct(B.at(-1).c, B[pa].c),
        rs52w: U.rows.get('PET')?.rs52w ?? null, rs1m: U.rows.get('PET')?.rs1m ?? null, fireant: maRead(part.name, 'pet-daily')},
      universe: {minValueBn: MIN_VALUE_BN, stocks: moves.length, roseInCorrection: moves.filter((m) => m.change > 0).length,
        fellLessThanHalfIndex: moves.filter((m) => m.change > ((V[low].c / V[ath].c - 1) * 100) / 2).length},
    };
  },

  /**
   * 2 · Bộ lọc cổ phiếu (user 2026-10-14: "I want combine the part 2-3-4 to one part like: 'Bộ lọc cổ phiếu'"), rebuilt
   * 2026-10-15 (user: "Revamp all the scene of part 2, don't follow 3 parts and just combine all of it into 1 video, make it
   * focus to the rule of filter the power stock and with a hook attractive, get 2 example on the end of the video (not the
   * start)"). The rules come first, each with what it leaves of the liquid stocks (`funnel`, the seven conditions in the
   * order the reel says them); then the stocks that pass all seven AND rose while VN-Index corrected (`power`, the board);
   * then two examples, PET (`pet`: its seven conditions; its correction story is `leaders.pet`) and MSB (`template.msb`).
   * SHB's chart shows the stages (`stages`; `shb` = its seven conditions today). The old step blocks stay, so every figure
   * the photos and the hub print still traces; `tickers` holds the quote on the strip above each scene.
   */
  async filter(part) {
    const quote = async (sym) => {
      const B = await barsOf(sym, AS_OF);
      return {date: B.at(-1).t, last: B.at(-1).c, prev: B.at(-2).c, changePercent: pct(B.at(-1).c, B.at(-2).c)};
    };
    const U = universe();
    const L = await liquidUniverse(U);
    // the correction the leaders block measures: VN-Index's all-time high session to its lowest session after it
    const V = readJson('content/review/vnindex.daily.json').filter((b) => b.t <= AS_OF);
    const ath = V.reduce((k, b, i) => (b.h > V[k].h ? i : k), 0);
    const low = lowest(V, ath, V.length - 1);
    const rows = L.map(({sym, B, rs}) => {
      const a = B.findIndex((b) => b.t === V[ath].t), l = B.findIndex((b) => b.t === V[low].t);
      return {sym, B, rs, t: templateOf(B, rs.rs52w), correction: a < 0 || l < 0 ? null : pct(B[l].c, B[a].c)};
    });
    const KEYS = ['priceOverMa200', 'ma200Rising', 'ma50OverMa200', 'priceOverMa50', 'aboveLow30', 'belowHigh25', 'rs70'];
    let alive = rows;
    const steps = KEYS.map((key) => { alive = alive.filter((r) => r.t.criteria[key]); return {condition: key, left: alive.length}; });
    const passers = rows.filter((r) => r.t.pass === KEYS.length);
    const risers = rows.filter((r) => r.correction != null && r.correction > 0);
    const power = passers.filter((r) => risers.includes(r)).sort((a, b) => b.rs.rs52w - a.rs.rs52w || b.rs.rs1m - a.rs.rs1m);
    const of = async (sym, photo) => ({...templateOf(await barsOf(sym, AS_OF), U.rows.get(sym)?.rs52w ?? null), rs1m: U.rows.get(sym)?.rs1m ?? null,
      fireant: maRead(part.name, photo)});
    const n = V.length - 1;
    return {
      _comment: 'Rebuilt 2026-10-15: `funnel` = the seven conditions applied one after another to the liquid stocks (≥ 10 bn VND a session over 20 sessions, the terminal\'s RS 52W), `left` = stocks still in after that condition; `power` = the stocks passing all seven that also closed higher on the index\'s low session (28/7) than on its all-time-high session (19/5), board rows by RS 52W; `pet`, `shb` = their seven conditions today. The old step blocks: `stages` (SHB), `template` (MSB, FPT), `leaders` (PET vs VN-Index). `tickers`: the close and change on the strip above each scene.',
      funnel: {stocks: rows.length, minValueBn: MIN_VALUE_BN, steps,
        trendLeft: steps[3].left, rangeLeft: steps[5].left, rsLeft: steps[6].left, cutByFirst: rows.length - steps[0].left,
        passersRsMin: Math.min(...passers.map((r) => r.rs.rs52w)), passersRsMax: Math.max(...passers.map((r) => r.rs.rs52w))},
      power: {window: {from: V[ath].t, to: V[low].t}, risers: risers.length, risersRs70: risers.filter((r) => r.rs.rs52w >= 70).length,
        passers: passers.length, count: power.length,
        rows: power.map((r) => ({symbol: r.sym, close: r.B.at(-1).c, prev: r.B.at(-2).c, changePercent: pct(r.B.at(-1).c, r.B.at(-2).c),
          rs1m: r.rs.rs1m, rs52w: r.rs.rs52w, correctionChangePercent: r.correction}))},
      pet: await of('PET', 'pet-daily'),
      shb: await of('SHB', 'shb-daily'),
      stages: await PARTS.stages(part),
      template: await PARTS.template(part),
      leaders: await PARTS.leaders(part),
      tickers: {SHB: await quote('SHB'), MSB: await quote('MSB'), PET: await quote('PET'),
        VNINDEX: {date: V[n].t, last: V[n].c, prev: V[n - 1].c, changePercent: pct(V[n].c, V[n - 1].c)}},
      latest: await filterLatest(part),
    };
  },

  /**
   * 3 · The pattern part (user 2026-10-14: "The part 5 will be: 'Các mẫu hình ...' It includes other pattern of the stock
   * like: VCP, Wick-off accumulate. 2 pattern first."): VHM's VCP below, its fields at the top level as the VCP reel printed
   * them (hub.mjs reads them there), and LPB's Wyckoff accumulation as `wyckoff`; `tickers` = the strip over each stock's
   * scenes (scene `ticker`), the series' last session and the one before.
   */
  async vcp(part) {
    const quote = async (sym) => {
      const Q = await barsOf(sym, AS_OF);
      return {date: Q.at(-1).t, last: Q.at(-1).c, prev: Q.at(-2).c, changePercent: pct(Q.at(-1).c, Q.at(-2).c)};
    };
    return {...await vcpOf(), wyckoff: await wyckoffOf(), tickers: {VHM: await quote('VHM'), LPB: await quote('LPB')}};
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
      // The latest session (user 2026-10-24: "Update the part 1 to latest data change"): the same state machine on every
      // session of market-review's pull (content/review/vnindex.daily.json, SSI-final bars with its overrides) — the rally
      // attempts that failed after the correction of 8/10, today's attempt, and FireAnt's MA50/MA200 off the photo of
      // that session (the series.json timing photo whose lastBar is that session: vnindex-daily-v3 for 23/10, v4 for 30/10).
      latest: (() => {
        const L = readJson('content/review/vnindex.daily.json');
        const b = analyze(L, {distribution: R.distribution, followThrough: R.followThrough});
        const k = L.length - 1;
        const failed = b.transitions.filter((t) => t.t > '2026-10-08' && t.why === 'undercut the rally low')
          .map((t) => ({day1: t.attempt.day1, rallyLow: t.attempt.rallyLow, failedOn: t.t, sessions: t.attempt.days}));
        const photo = part.photos?.find((x) => x.lastBar === L[k].t);
        const fireant = photo ? maRead(part.name, photo.name) : null;
        return {date: L[k].t, close: L[k].c, changePercent: pct(L[k].c, L[k - 1].c), volumeVsPrev: r2(L[k].v / L[k - 1].v),
          status: b.status, since: b.since, rallyDay: b.rallyDay, day1: b.day1, rallyLow: b.rallyLow, isFtd: b.today.isFtd,
          ftd: b.ftd ? {date: b.ftd.t, day: b.ftd.day, changePercent: r2(b.ftd.changePercent), volumeRatio: r2(b.ftd.volumeRatio)} : null,
          failedRallyAttempts: failed, failedCount: failed.length,
          activeDistributionDays: b.distribution.count, active: b.distribution.active.map((d) => ({date: d.t, changePercent: r2(d.changePercent)})),
          tier: [...TIER_NAMES].reverse().find(([, key]) => b.distribution.count >= TIERS[key])?.[0] ?? null,
          fireant, closeVsMa50: fireant?.ma50 ? (L[k].c > fireant.ma50 ? 'above' : 'below') : null,
          source: 'content/review/vnindex.daily.json (market-review pull, SSI iBoard daily) through scripts/review/lib/market-state.mjs'};
      })(),
    };
  },
};

// a part that `composes` others reads their files, so it is measured after every other part
for (const part of [...S.parts].sort((a, b) => Boolean(a.composes) - Boolean(b.composes))) {
  if (ONLY && !ONLY.has(part.name)) continue;
  if (flag('latest') && part.name === 'filter') {
    // `--only=filter --latest`: rebuild ONLY the latest-session block (the vox part 2) and splice it into the part's file and
    // its fact pack. The rest of both files stays byte for byte: rerunning the whole part refetches SSI bars, which has
    // already moved the 7/10 universe (126 → 125, 2026-11-08) under figures the old reels print.
    const latest = await filterLatest(part);
    for (const f of [`content/${part.name}.system.json`, `content/${part.name}.facts.json`]) {
      const j = tryJson(f);
      if (!j) continue;
      if (f.endsWith('.facts.json')) { if (j.system) j.system.latest = latest; } else j.latest = latest;
      writeJson(f, j);
      console.log(`${f}  ← latest (${latest.date})`);
    }
    continue;
  }
  const fn = PARTS[part.name] ?? die(`no measure for part "${part.name}"`);
  const out = {series: S.series, part: part.n, concept: part.concept, asOf: AS_OF, ...(await fn(part))};
  writeJson(`content/${part.name}.system.json`, out);
  console.log(`content/${part.name}.system.json  ← ${part.concept}`);
}
if (!existsSync('content/system/series.json')) die('series.json missing');
