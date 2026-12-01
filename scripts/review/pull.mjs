#!/usr/bin/env node
/**
 * Pulls one session's data for the market-review reels.
 *
 *   node scripts/review/pull.mjs                  the latest finished session
 *   node scripts/review/pull.mjs --no-screener    index history only (offline work on the engine)
 *   node scripts/review/pull.mjs --as-of=2026-09-29 --no-screener   a past session (the screener has no history)
 *   node scripts/review/pull.mjs --rebuild        re-rank the latest snapshot from its cached universe, no network
 *                                                 (after a rules.screener change; --as-of=<date> for an older one)
 *
 * 1. VNINDEX daily bars since rules.market.historyFrom from SSI iBoard (GET, no auth); a bar
 *    of today fetched before 15:00 ICT is dropped.            -> content/review/vnindex.daily.json
 * 2. Freshness gate: GET /api/stocks/cache-info must be stamped after this session's close and
 *    before the next session opens. Otherwise exit 2 — a reel from the morning's cache would
 *    compare half a day's volume with full days.
 * 3. GET /api/config/{id} -> the user's saved filters (metrics_filter ONLY; the rest of that
 *    object holds their Telegram token and is dropped unread).  -> content/review/filters.json
 * 4. POST /api/stocks/filter — the one POST this skill sends (user, 2026-09-29): the universe
 *    ({match: "and"}, what the Screener sends on load), then each saved filter a scene uses.
 *    The server's result lists are authoritative; a local evaluation of the same conditions on
 *    the universe rows cross-checks them and settles whether volume_vs_sma is a ratio or a %.
 * 5. Ranks each scene's picks (rules.screener.scenes — one saved filter per scene, sorted by its
 *    own column; user 2026-09-30: RS Strong and Uptrend are two scenes, not an intersection) and
 *    the chart countdown (rules.screener.leaders: tiers of scene keys — the names in all three
 *    filters first, then RS Strong ∩ Uptrend; user 2026-10-01), then GETs /api/analyze for each leader.
 * 6. Reads FireAnt's public market page for the session's advancers/unchanged/decliners per exchange
 *    (headless shell, no sign-in); kept only when the page shows this session's close. --no-fireant skips.
 *                                            -> content/review/snapshots/<date>.json, analyze/<date>/
 *
 * --rebuild skips every network step: the bars on disk, content/review/filters.json, the cached
 * universe (.review-cache/<date>-universe.json) and the server's filter lists already in that
 * session's snapshot are reused, so a rules change re-ranks a past session's picks without asking
 * the terminal again (it keeps no history). A leader whose /analyze file was never pulled is
 * reported, not fetched; the FireAnt count is carried over.
 *
 * Exit codes: 0 pulled, 2 stale cache / bad environment.
 */
import {PATHS, cli, configId, die, exists, finishedBars, ict, ictInstant, readJson, round, rules, ssiDaily, tryJson, writeJson, writeRows, zionle} from './lib/common.mjs';
import {fetchFireantBreadth, matchesSession} from './lib/fireant.mjs';
import {compactRow} from './lib/requested.mjs';

/** Fields of past VNINDEX bars that win over SSI (index lows read on FireAnt — see the bars block below). */
const OVERRIDES = 'content/review/vnindex.daily.overrides.json';
/**
 * Per-stock universe fields that win over the terminal (2026-11-18: its 18/11 price_change_pct for 123 stocks was the
 * TWO-day change from 16/11 — their 17/11 bar was missing; VCB −4,51% vs −2,50% on VNDirect and FireAnt). A listed
 * `prevClose` recomputes price_change_pct = current_price / prevClose − 1; the terminal's own value stays in
 * price_change_pct_terminal. Applied on the online pull AND --rebuild, and written into the cached universe that
 * facts.mjs, requested.mjs and symbol-review.mjs read.
 */
const STOCK_OVERRIDES = 'content/review/stocks.daily.overrides.json';
const fixUniverse = (rows, date) => {
  const list = tryJson(STOCK_OVERRIDES)?.[date] ?? {};
  const fixed = [];
  for (const row of rows) {
    const o = list[row.symbol];
    if (!o) continue;
    if (o.prevClose > 0 && row.current_price > 0) {
      row.price_change_pct_terminal = row.price_change_pct_terminal ?? row.price_change_pct;
      row.price_change_pct = Math.round((row.current_price / o.prevClose - 1) * 1e6) / 1e4;
    }
    // volumeSma20: the 20 sessions before the edition (the terminal's own window) when its average skipped a session.
    if (o.volumeSma20 > 0) {
      row.volume_sma20_terminal = row.volume_sma20_terminal ?? row.volume_sma20;
      row.volume_sma20 = o.volumeSma20;
    }
    fixed.push(row.symbol);
  }
  return fixed;
};
const logFixed = (fixed) =>
  fixed.length && console.log(`stock override ${fixed.length} change % from prevClose (${STOCK_OVERRIDES}): ${fixed.slice(0, 16).join(', ')}${fixed.length > 16 ? ', …' : ''}`);

const {flag, opt} = cli();
const R = rules();
const now = new Date();
const log = (...a) => console.log(...a);
const REBUILD = flag('rebuild');
const asOf = opt('as-of');

/** GET /api/analyze/<sym> (daily) into content/review/analyze/<session>/<sym>.json; the path, or null when it failed. */
const fetchAnalyze = async (sym, session) => {
  const rel = `${PATHS.analyze}/${session}/${sym}.json`;
  const a = await zionle(`/api/analyze/${encodeURIComponent(sym)}?interval=1D`).catch((e) => {
    console.warn(`  /analyze ${sym}: ${e.message}`);
    return null;
  });
  if (!a) return null;
  writeJson(rel, {
    symbol: sym, fetchedAt: new Date().toISOString(), timestamp: a.timestamp ?? null,
    _units: 'prices in thousands of VND (the terminal quotes stocks that way); volume in shares',
    price_history: (a.price_history ?? []).map((b) => ({t: b.date, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume, rsi: b.rsi})),
    signals: a.signals ?? [], trendlines: a.trendlines ?? [], divergences: a.divergences ?? [],
  });
  return rel;
};

// --symbols=FPT,HPG --analyze-only: the charts of the names the user asked for on the review page (user 2026-10-05:
// "… i can choose and fill the symbol on the artifact to review beside existed symbol on 3 filter") — GET only, for the
// session already pulled: no SSI fetch, no POST, no snapshot, filters or index history rewritten. The freshness gate is
// the same as a full pull's.
if (flag('analyze-only')) {
  const syms = [...new Set((opt('symbols') ?? '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean))];
  if (!syms.length) die('--analyze-only needs --symbols=AAA,BBB');
  const onDisk = tryJson(PATHS.daily) ?? die(`no ${PATHS.daily} — run a full pull first`);
  const session = asOf ?? onDisk[onDisk.length - 1]?.t ?? die(`${PATHS.daily} holds no session`);
  const info = await zionle('/api/stocks/cache-info', {withId: false}).catch((e) => die(`terminal: ${e.message}`));
  const c = ict(new Date(info.cached_at));
  const laterSession = c.date > session && c.dow >= 1 && c.dow <= 5 && c.hm >= '09:00';
  if (!(new Date(info.cached_at) >= ictInstant(session, R.screener.freshAfter)) || laterSession) {
    die(`screener cache is stamped ${c.date} ${c.hm} ICT — not end-of-day ${session}${laterSession ? ' (a later session)' : ''}; the analyze bars would not be that session's. Run after the post-close refresh.`);
  }
  for (const sym of syms) {
    const rel = await fetchAnalyze(sym, session);
    log(rel ? `analyze  ${sym} → ${rel}` : `analyze  ${sym}: failed (see above)`);
  }
  process.exit(0);
}

// ------------------------------------------------------------------ 1. index history

let bars;
let session;
if (REBUILD) {
  if (!exists(PATHS.daily)) die(`--rebuild needs ${PATHS.daily} from an earlier online pull`);
  bars = readJson(PATHS.daily);
  if (asOf) bars = bars.filter((b) => b.t <= asOf);
  session = bars[bars.length - 1]?.t ?? die(`${PATHS.daily} holds no session${asOf ? ` up to ${asOf}` : ''}`);
  if (asOf && session !== asOf) die(`--as-of=${asOf}: no VNINDEX session on that date (last before it: ${session})`);
  log(`VNINDEX  ${bars.length} sessions on disk → ${session} (--rebuild: nothing fetched)`);
} else {
  const {url: ssiUrl, bars: raw} = await ssiDaily(R.market.index, R.market.historyFrom, now).catch((e) => die(`SSI: ${e.message}`));
  const finished = finishedBars(raw, now);
  bars = finished.bars;
  const latest = bars[bars.length - 1].t;
  if (asOf) {
    bars = bars.filter((b) => b.t <= asOf);
    if (bars[bars.length - 1]?.t !== asOf) die(`--as-of=${asOf}: no VNINDEX session on that date (last before it: ${bars[bars.length - 1]?.t})`);
  }
  session = bars[bars.length - 1].t;
  // Index lows the reel takes from FireAnt, not SSI (2026-10-16): vendors' intraday lows differ by a few points — 15/10: SSI
  // same day 1690,56 = VNDirect, SSI final 1691,18, FireAnt = Entrade 1694,77 — and the reel's index chart is FireAnt's, the
  // platform the user checks against. A date listed in vnindex.daily.overrides.json keeps its listed fields over every pull.
  const overrides = tryJson(OVERRIDES) ?? {};
  const overridden = [];
  for (const b of bars) {
    for (const [k, v] of Object.entries(overrides[b.t] ?? {})) {
      if (['o', 'h', 'l', 'c', 'v'].includes(k) && Number.isFinite(v) && b[k] !== v) {
        overridden.push(`${b.t} ${k} ${b[k]} → ${v}`);
        b[k] = v;
      }
    }
  }
  writeRows(PATHS.daily, bars);
  writeJson(PATHS.daily.replace(/\.json$/, '.meta.json'), {
    ...(overridden.length ? {overrides: {file: OVERRIDES, applied: overridden}} : {}),
    source: R.market.source,
    sourceLabel: R.market.sourceLabel,
    symbol: R.market.index,
    resolution: 'daily',
    reconstructed: false,
    url: ssiUrl.replace(/&to=\d+/, ''),
    from: bars[0].t,
    to: session,
    bars: bars.length,
    fetchedAt: now.toISOString(),
    droppedIntraday: finished.dropped,
    volumeUnit: 'matched shares per session',
  });
  log(`VNINDEX  ${bars.length} sessions ${bars[0].t} → ${session}${finished.dropped ? ` (dropped ${finished.dropped}: still trading at ${ict(now).hm} ICT)` : ''}`);
  if (overridden.length) log(`override ${overridden.join(' · ')} (${OVERRIDES})`);

  if (flag('no-screener')) {
    log('screener skipped (--no-screener)');
    process.exit(0);
  }
  if (asOf && asOf !== latest) {
    die(`--as-of=${asOf}: the screener only knows the latest session (${latest}) — add --no-screener for a past date, or --rebuild to re-rank its snapshot`);
  }
}

// ------------------------------------------------------------------ 2–4. cache stamp, saved filters, universe, filter lists

// The shared scenes (rules.screener.scenes — the daily's three) and every format's own (rules.formats.<format>.screener
// .scenes — the weekly's Momentum breakout / breakdown, user 2026-10-06): all pulled into the one session snapshot, so
// either edition can be built from it; only the format that lists a scene builds it.
const formatScenes = {};
for (const [fname, f] of Object.entries(R.formats)) {
  for (const [k, spec] of Object.entries(f.screener?.scenes ?? {})) {
    if (R.screener.scenes[k] || (formatScenes[k] && formatScenes[k] !== spec)) die(`rules.formats.${fname}.screener.scenes.${k}: the scene key is already taken — keys are scene ids and snapshot keys`);
    formatScenes[k] = spec;
  }
}
const allScenes = {...R.screener.scenes, ...formatScenes};
// A union or base scene's `photo` is the table's own name (the weekly's watchlist, 2026-10-18), not a saved filter: not fetched.
const needed = [...new Set(Object.values(allScenes).flatMap((s) => [...s.filters, ...(s.match === 'any' || s.match === 'base' ? [] : [s.photo])]))];
const pick = ({name, match, negate, conditions, groups, exchanges}) => ({name, match, ...(negate ? {negate} : {}), ...(conditions ? {conditions} : {}), ...(groups ? {groups} : {}), ...(exchanges ? {exchanges} : {})});
let info;
let saved;
let universe;
const server = {};
let prior = null;

if (REBUILD) {
  prior = tryJson(`${PATHS.snapshots}/${session}.json`) ?? die(`--rebuild: no snapshot for ${session} at ${PATHS.snapshots}/${session}.json`);
  const cached = tryJson(`${PATHS.cache}/${session}-universe.json`) ?? die(`--rebuild: no cached universe at ${PATHS.cache}/${session}-universe.json (an online pull writes it; the directory is git-ignored)`);
  universe = cached.stocks ?? [];
  if (!universe.length) die(`--rebuild: the cached universe for ${session} is empty`);
  const fixedStocks = fixUniverse(universe, session);
  if (fixedStocks.length) writeJson(`${PATHS.cache}/${session}-universe.json`, {...cached, stocks: universe});
  logFixed(fixedStocks);
  info = {cached_at: cached.cachedAt ?? prior.cachedAt, total_stocks: universe.length};
  saved = (tryJson(PATHS.filters)?.filters ?? die(`--rebuild: no ${PATHS.filters} — it is written by an online pull`)).map(pick);
  // A filter the snapshot never pulled (the weekly's Momentum filters before 2026-10-06) may come from a capture of the
  // SAME cache stamp: .review-cache/<date>-filters-server.json {cachedAt, lists: {name: [symbols]}} — the director saved
  // every saved filter's server list at the 5/10 close before the terminal's 12:00 refresh replaced it.
  const capture = tryJson(`${PATHS.cache}/${session}-filters-server.json`);
  const captureOk = capture?.cachedAt && capture.cachedAt === info.cached_at;
  for (const name of needed) {
    const f = prior.filters?.[name];
    const listed = f?.symbols ?? (captureOk ? capture.lists?.[name] : null);
    if (!listed) die(`--rebuild: the ${session} snapshot has no server list for "${name}" — that filter was never pulled${capture && !captureOk ? ` (${PATHS.cache}/${session}-filters-server.json is of another cache stamp)` : ''}; run pull.mjs online after the next close`);
    if (!f) log(`  ${name}: server list from ${PATHS.cache}/${session}-filters-server.json (same cache stamp, fetched ${capture.fetchedAt})`);
    server[name] = listed;
  }
  const c = ict(new Date(info.cached_at));
  log(`screener cache ${c.date} ${c.hm} ICT, ${universe.length} stocks — reused from ${PATHS.cache}/${session}-universe.json`);
} else {
  info = await zionle('/api/stocks/cache-info', {withId: false}).catch((e) => die(`terminal: ${e.message}`));
  const cachedAt = new Date(info.cached_at);
  const close = ictInstant(session, R.screener.freshAfter);
  const c = ict(cachedAt);
  // A stamp from a LATER session's trading hours is as wrong as one from this session's morning.
  const laterSession = c.date > session && c.dow >= 1 && c.dow <= 5 && c.hm >= '09:00';
  if (!(cachedAt >= close) || laterSession) {
    die(
      `screener cache is stamped ${c.date} ${c.hm} ICT, but the ${session} session closes ${R.screener.freshAfter} ICT` +
        (laterSession ? ' and the stamp belongs to a later session' : '') +
        `.\n  The filter rows would not be end-of-day ${session}. Wait for the terminal's post-close refresh ` +
        '(15:04 on 2026-09-29) and run again. This skill never POSTs /stocks/recompute.',
    );
  }
  log(`screener cache ${c.date} ${c.hm} ICT, ${info.total_stocks} stocks — fresh for ${session}`);

  const config = await zionle(`/api/config/${encodeURIComponent(configId())}`, {withId: false}).catch((e) => die(`terminal: ${e.message}`));
  saved = (config.metrics_filter ?? []).map(pick);
  writeJson(PATHS.filters, {fetchedAt: now.toISOString(), _note: 'names and conditions only, taken from GET /api/config/{id}.metrics_filter', filters: saved});
}
const missing = needed.filter((n) => !saved.some((f) => f.name === n));
if (missing.length) die(`saved filter(s) not in the terminal config: ${missing.join(', ')}. Saved: ${saved.map((f) => f.name).join(', ')}`);

if (!REBUILD) {
  const body = (f) => {
    const {name, ...rest} = f;
    return rest;
  };
  universe = (await zionle(R.screener.endpoint, {body: R.screener.universeBody}).catch((e) => die(`terminal: ${e.message}`))).stocks ?? [];
  if (!universe.length) die('the universe query returned no stocks');
  logFixed(fixUniverse(universe, session));
  writeJson(`${PATHS.cache}/${session}-universe.json`, {cachedAt: info.cached_at, stocks: universe});
  for (const name of needed) {
    const f = saved.find((x) => x.name === name);
    const res = await zionle(R.screener.endpoint, {body: body(f)}).catch((e) => die(`terminal (${name}): ${e.message}`));
    server[name] = (res.stocks ?? []).map((s) => s.symbol);
  }
}

/** One saved condition against one row, the way the terminal's QueryBuilder states it. */
const fieldOf = (row, field, unit) => {
  if (field === 'volume_vs_sma') {
    if (!(row.volume_sma20 > 0)) return NaN;
    return unit === 'ratio' ? row.current_volume / row.volume_sma20 : ((row.current_volume - row.volume_sma20) / row.volume_sma20) * 100;
  }
  const v = row[field];
  return typeof v === 'boolean' ? Number(v) : Number(v);
};
const OPS = {'>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '=': (a, b) => a === b};
const holds = (cond, row, unit) => {
  const a = fieldOf(row, cond.field, unit);
  const b = cond.rhs_field !== undefined ? fieldOf(row, cond.rhs_field, unit) : Number(cond.value === true ? 1 : cond.value);
  return Number.isFinite(a) && Number.isFinite(b) && OPS[cond.op]?.(a, b);
};
const evaluate = (f, row, unit) => {
  const parts = [...(f.conditions ?? []).map((cnd) => holds(cnd, row, unit)), ...(f.groups ?? []).map((g) => evaluate(g, row, unit))];
  const ok = f.match === 'or' ? parts.some(Boolean) : parts.every(Boolean);
  return f.negate ? !ok : ok;
};
const agreement = (a, b) => {
  const A = new Set(a), B = new Set(b);
  const both = [...A].filter((x) => B.has(x)).length;
  const any = new Set([...A, ...B]).size;
  return any ? round(both / any, 3) : 1;
};
const usesVolumeVsSma = (f) => JSON.stringify(f).includes('volume_vs_sma');
const units = {};
const agree = {};
for (const name of needed) {
  const f = saved.find((x) => x.name === name);
  const tries = usesVolumeVsSma(f) ? ['ratio', 'percent'] : ['ratio'];
  const scored = tries.map((u) => ({u, a: agreement(universe.filter((row) => evaluate(f, row, u)).map((row) => row.symbol), server[name])}));
  scored.sort((x, y) => y.a - x.a);
  agree[name] = scored[0].a;
  if (usesVolumeVsSma(f)) units[name] = scored[0].u;
}
const volumeVsSmaUnit = Object.values(units)[0] ?? null;

// ------------------------------------------------------------------ 5. picks

const bySymbol = new Map(universe.map((s) => [s.symbol, s]));
const maOk = (s) => !R.screener.dropZeroMa || (s.ema_50 > 0 && s.sma_200 > 0);
const volumeRatio = (s) => (s.volume_sma20 > 0 ? s.current_volume / s.volume_sma20 : null);
const sortKey = {volumeRatio: (s) => volumeRatio(s) ?? -Infinity, rs_1m: (s) => s.rs_1m ?? -Infinity, rs_3m: (s) => s.rs_3m ?? -Infinity};
/** `then`: a second key for ties (the weekly's watchlist: RS 3M, as the sector board breaks RS 1M ties), then the symbol. */
const ranked = (rows, by, then = null) => {
  const key = sortKey[by] ?? die(`unknown sortBy "${by}" — one of ${Object.keys(sortKey).join(', ')}`);
  const key2 = then ? sortKey[then] ?? die(`unknown tieBreak "${then}" — one of ${Object.keys(sortKey).join(', ')}`) : () => 0;
  return [...rows].sort((a, b) => key(b) - key(a) || key2(b) - key2(a) || a.symbol.localeCompare(b.symbol));
};
const picks = {};
const members = {};
// A moving average of 0 means "not computable yet" (new listing), not "below the price".
const filterUsesMa = (n) => /"(?:rhs_)?field":"(?:ema|sma)_/.test(JSON.stringify(saved.find((f) => f.name === n)));
for (const [scene, spec] of Object.entries(allScenes)) {
  let names;
  if (spec.match === 'base') {
    // A base scene (the weekly's watchlist since 2026-10-18 evening, user: "setting the RS1M strong of the RS strong filter
    // to base and expand the list of symbol? Not limit to 10 symbol … Just piority the stock have RS strong and another
    // filter also find it at first"): every name of the `base` filter; the other filters only tag and order them.
    names = (server[spec.base] ?? []).filter((sym) => !filterUsesMa(spec.base) || (bySymbol.get(sym) && maOk(bySymbol.get(sym))));
  } else if (spec.match === 'any') {
    // A union scene (the weekly's watchlist, user 2026-10-18: "combine it with the momentum breakout/breakdown, Uptrend
    // filter, and give me 10 of symbol ranking by the RS1M"): every name ANY of its filters found, each filter read the way
    // its own scene reads it (the MA test only where that filter uses an average).
    names = [...new Set(spec.filters.flatMap((n) => (server[n] ?? []).filter((sym) => !filterUsesMa(n) || (bySymbol.get(sym) && maOk(bySymbol.get(sym))))))];
  } else {
    const sets = spec.filters.map((n) => new Set(server[n]));
    const inAll = [...sets[0]].filter((sym) => sets.every((s) => s.has(sym)));
    const usesMa = spec.filters.some(filterUsesMa);
    names = inAll.filter((sym) => !usesMa || (bySymbol.get(sym) && maOk(bySymbol.get(sym))));
  }
  let rows = ranked(names.map((sym) => bySymbol.get(sym)).filter(Boolean), spec.sortBy, spec.tieBreak ?? null);
  // `order: overlapFirst`: the names another of the scene's filters also found come first, each group in rank order —
  // with no base (the daily's shortlist, a union, 2026-10-19), the names two or more of its filters found.
  if (spec.order === 'overlapFirst') {
    const found = (sym) => spec.filters.filter((n) => (server[n] ?? []).includes(sym)).length;
    const also = (sym) => (spec.base ? spec.filters.some((n) => n !== spec.base && (server[n] ?? []).includes(sym)) : found(sym) > 1);
    rows = [...rows.filter((s) => also(s.symbol)), ...rows.filter((s) => !also(s.symbol))];
  }
  members[scene] = rows.map((s) => s.symbol);
  picks[scene] = rows.slice(0, spec.top).map((s) => s.symbol);
}

// The chart countdown (rules.screener.leaders). `from` is a list of TIERS, each a list of scene keys a
// name must be in (a flat list or a bare key is one tier): names come tier by tier — all three filters
// first, then RS Strong ∩ Uptrend (user 2026-10-01) — ranked by sortBy inside a tier, until `top` is
// reached. Their charts draw an EMA50 line, so a name without averages is never a leader.
const L = R.screener.leaders ?? {from: [['rs', 'uptrend']], sortBy: 'rs_1m', top: 2};
const tiers = Array.isArray(L.from) && L.from.some(Array.isArray) ? L.from.map((t) => [].concat(t)) : [[].concat(L.from)];
const tierOf = {};
const leaderOrder = [];
for (const [i, tier] of tiers.entries()) {
  for (const k of tier) if (!members[k]) die(`rules.screener.leaders.from names "${k}", which is not a scene in rules.screener.scenes (${Object.keys(R.screener.scenes).join(', ')})`);
  const names = members[tier[0]].filter((sym) => tier.every((k) => members[k].includes(sym)));
  for (const s of ranked(names.map((sym) => bySymbol.get(sym)).filter((s) => s && maOk(s)), L.sortBy ?? 'rs_1m')) {
    if (tierOf[s.symbol] !== undefined) continue;
    tierOf[s.symbol] = i + 1;
    leaderOrder.push(s.symbol);
  }
}
members.leaders = leaderOrder;
picks.leaders = leaderOrder.slice(0, L.top ?? 2);

// A format's own reviews (rules.formats.<format>.screener.leaders — the weekly's "Top of each filter", user 2026-10-06):
// tiers of that format's scene keys; inside a tier ranked by sortBy, at most `perTier` names taken, a name already taken
// by an earlier tier skipped, `top` in all. `order: "tier"` = the reel plays them in tier order, each right after its own
// board. members = every tier name (first tier wins), picks = the reviews; tierScene = the board a pick came from.
const leadersByFormat = {};
for (const [fname, f] of Object.entries(R.formats)) {
  const FL = f.screener?.leaders;
  // A format that picks no name by rule (the weekly since 2026-10-09 — user: "i will select the symbol to review with weekly
  // not follow by the filter value and rule": top 0, from []) ranks nothing here; its reviews are the user's requests.
  if (!FL || !((FL.top ?? 2) > 0) || ![].concat(FL.from ?? []).flat().length) continue;
  const ftiers = Array.isArray(FL.from) && FL.from.some(Array.isArray) ? FL.from.map((t) => [].concat(t)) : [[].concat(FL.from)];
  const pool = [];
  const poolTier = {};
  const fpicks = [];
  const pickTier = {};
  const tierScene = {};
  for (const [i, tier] of ftiers.entries()) {
    for (const k of tier) if (!members[k]) die(`rules.formats.${fname}.screener.leaders.from names "${k}", which is not a screener scene (${Object.keys(allScenes).join(', ')})`);
    const names = ranked(members[tier[0]].filter((sym) => tier.every((k) => members[k].includes(sym))).map((sym) => bySymbol.get(sym)).filter((s) => s && maOk(s)), FL.sortBy ?? 'rs_1m').map((s) => s.symbol);
    for (const sym of names) if (poolTier[sym] === undefined) { poolTier[sym] = i + 1; pool.push(sym); }
    for (const sym of names.filter((s) => !fpicks.includes(s)).slice(0, FL.perTier ?? Infinity)) {
      if (fpicks.length >= (FL.top ?? 2)) break;
      fpicks.push(sym);
      pickTier[sym] = i + 1;
      tierScene[sym] = tier.length === 1 ? tier[0] : null;
    }
  }
  leadersByFormat[fname] = {from: ftiers, perTier: FL.perTier ?? null, sortBy: FL.sortBy ?? 'rs_1m', top: FL.top ?? 2, order: FL.order ?? null, members: pool, picks: fpicks, tierOf: pickTier, poolTierOf: poolTier, tierScene};
}

const keep = new Set([...Object.values(members).flat()]);
const compact = compactRow;
// A moving average of 0 means the server could not compute it (new listing), so the shares are
// taken among the stocks that have one.
const withEma50 = universe.filter((s) => s.ema_50 > 0);
const withSma200 = universe.filter((s) => s.sma_200 > 0);
const breadth = {
  universe: universe.length,
  withEma50: withEma50.length,
  aboveEma50: withEma50.filter((s) => s.current_price > s.ema_50).length,
  withSma200: withSma200.length,
  aboveSma200: withSma200.filter((s) => s.current_price > s.sma_200).length,
  up: universe.filter((s) => s.price_change_pct > 0).length,
  down: universe.filter((s) => s.price_change_pct < 0).length,
};

// ------------------------------------------------------------------ leaders' charts (GET)

const analyzed = {};
for (const sym of [...new Set([...picks.leaders, ...Object.values(leadersByFormat).flatMap((x) => x.picks)])]) {
  const rel = `${PATHS.analyze}/${session}/${sym}.json`;
  if (REBUILD) {
    if (exists(rel)) analyzed[sym] = rel;
    else console.warn(`  /analyze ${sym}: not on disk (${rel}) — --rebuild fetches nothing; the leader scene will have no chart until an online pull`);
    continue;
  }
  if (await fetchAnalyze(sym, session)) analyzed[sym] = rel;
}

// ------------------------------------------------------------------ FireAnt advance/decline

let fireant = null;
if (REBUILD) {
  fireant = prior.fireant ?? null;
  log(fireant ? 'fireant  count carried over from the snapshot (--rebuild)' : 'fireant  no count in the snapshot — the terminal counts are used');
} else if (!flag('no-fireant')) {
  const fa = fetchFireantBreadth(`${PATHS.cache}/${session}-fireant-thitruong.png`);
  fireant = fa ? {...fa, matchesSession: matchesSession(fa, bars[bars.length - 1].c)} : null;
  const h = fireant?.exchanges?.HSX;
  log(fireant
    ? `fireant  HSX ▲${h?.up} ●${h?.flat} ▼${h?.down} at VN-INDEX ${h?.index} — ${fireant.matchesSession ? 'this session' : 'NOT this session (live/later value); the terminal counts are used'}`
    : 'fireant  market page not readable — the terminal counts are used');
}

const snapshot = {
  date: session,
  cachedAt: info.cached_at,
  fetchedAt: REBUILD ? prior.fetchedAt ?? now.toISOString() : now.toISOString(),
  ...(REBUILD ? {rebuiltAt: now.toISOString(), _rebuilt: 'picks re-ranked offline from the cached universe and the server lists below (pull.mjs --rebuild)'} : {}),
  universe: universe.length,
  volumeVsSmaUnit,
  agreement: agree,
  _agreement: 'share of symbols the server and a local evaluation of the same saved conditions agree on (1 = identical lists)',
  filters: Object.fromEntries(needed.map((n) => [n, {count: server[n].length, symbols: server[n]}])),
  members,
  picks,
  leaders: {from: tiers, sortBy: L.sortBy ?? 'rs_1m', top: L.top ?? 2, tierOf},
  ...(Object.keys(leadersByFormat).length ? {leadersByFormat} : {}),
  breadth,
  analyze: analyzed,
  fireant,
  rows: Object.fromEntries([...keep].sort().map((sym) => [sym, compact(bySymbol.get(sym))])),
};
const snapRel = writeJson(`${PATHS.snapshots}/${session}.json`, snapshot);

log(`filters  ${needed.map((n) => `${n} ${server[n].length} (local agree ${agree[n]})`).join(' · ')}`);
log(`         volume_vs_sma reads as a ${volumeVsSmaUnit ?? '?'}`);
for (const [scene, list] of Object.entries(picks)) log(`${scene.padEnd(8)} ${members[scene].length} names · top ${list.join(', ') || '—'}${scene === 'leaders' ? ` (tiers ${tiers.map((t) => t.join(' ∩ ')).join(' → ')}, by ${L.sortBy ?? 'rs_1m'}; tier of each: ${list.map((s) => `${s}:${tierOf[s]}`).join(' ')})` : ''}`);
for (const [fname, x] of Object.entries(leadersByFormat)) log(`${fname.padEnd(8)} reviews ${x.picks.map((s) => `${s} (${x.tierScene[s] ?? `tier ${x.tierOf[s]}`})`).join(', ') || '—'} — ${x.perTier ?? 'all'} a tier from ${x.from.map((t) => t.join(' ∩ ')).join(' → ')}, by ${x.sortBy}, order ${x.order ?? 'rank'}`);
log(`breadth  ${breadth.up} up · ${breadth.down} down · ${breadth.aboveSma200}/${breadth.universe} above SMA200`);
log(`wrote    ${REBUILD ? '' : `${PATHS.daily}, ${PATHS.filters}, `}${snapRel}${Object.keys(analyzed).length && !REBUILD ? `, ${PATHS.analyze}/${session}/` : ''}`);
