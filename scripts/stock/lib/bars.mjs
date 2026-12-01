/**
 * Daily, weekly and monthly bars of one symbol for the stock skills (technical-analysis, and the fundamental-analysis
 * skill may import it read-only).
 *
 * Source: SSI iBoard daily history (GET, no auth) — the same adjusted series the user's terminal computes its averages on
 * (scripts/review/lib/stock-bars.mjs measured SMA200 = terminal sma_200 to the third decimal; VCB 27/11/2026 and 4/9/2026
 * matched the terminal's /analyze bars to the cent, 2026-11-30). Prices of a STOCK are in thousand VND (49.7 = 49.700đ),
 * an INDEX in points; volume is matched shares. History reaches back to listing (VCB: 2009-06-30, VNINDEX: 2008-08-18).
 * Adjusted for corporate actions: old prices are not the prints of their day.
 *
 * Cache: .stock-cache/ssi/<SYM>/daily.json = {symbol, source, url, fetchedAt, bars: [[t, o, h, l, c, v], …]}. A run
 * reuses it while it already holds the session asked for; --refresh (or a cache that ends before that session) fetches
 * again. Sessions still trading (today before the close, rules.market.sessionClose) are dropped, never cached.
 *
 *   loadBars(sym, {date, refresh})   {symbol, date, D, W, M, source} — bars up to `date` (default: the last finished session)
 *   resample(bars, 'W' | 'M')        weekly (Mon–Fri, labelled by the week's FIRST session) or monthly bars
 *   lastSession({refresh})           the last finished session (VNINDEX's last SSI bar)
 */
import {finishedBars, ssiDaily, weekStart} from '../../review/lib/common.mjs';
import {readCache, writeCache} from './store.mjs';

export const SSI_FROM = '2008-01-01';
const SOURCE = 'SSI iBoard (iboard-api.ssi.com.vn/statistics/charts/history, resolution 1D)';

const unpack = (rows) => rows.map(([t, o, h, l, c, v]) => ({t, o, h, l, c, v}));
const pack = (bars) => bars.map((b) => [b.t, b.o, b.h, b.l, b.c, b.v]);

/** The cached daily bars of `sym` ({t,o,h,l,c,v}, oldest first) and the cache's record, or null. */
export const readDaily = (sym) => {
  const c = readCache('ssi', sym, 'daily.json');
  return c?.bars?.length ? {...c, bars: unpack(c.bars)} : null;
};

/**
 * Daily bars of `sym`, finished sessions only: the cache when it already reaches `date` (or, without `date`, when it was
 * fetched after the last close), else SSI from SSI_FROM, written to the cache.
 */
export const fetchDaily = async (sym, {date = null, refresh = false, now = new Date()} = {}) => {
  const S = String(sym).toUpperCase();
  const hit = refresh ? null : readDaily(S);
  if (hit && (date ? hit.bars.at(-1).t >= date : Date.now() - new Date(hit.fetchedAt).getTime() < 6 * 3600e3)) {
    return {bars: hit.bars, fetchedAt: hit.fetchedAt, url: hit.url, cached: true};
  }
  const {url, bars} = await ssiDaily(S, SSI_FROM, now);
  const {bars: done, dropped} = finishedBars(bars.filter((b) => Number.isFinite(b.c) && b.c > 0), now);
  const fetchedAt = now.toISOString();
  writeCache('ssi', S, 'daily.json', {symbol: S, source: SOURCE, url, fetchedAt, droppedIntraday: dropped, bars: pack(done)});
  return {bars: done, fetchedAt, url, cached: false};
};

/** Monday-based ISO week key of a date (the Monday). */
const weekKey = (t) => weekStart(t);
const monthKey = (t) => t.slice(0, 7);

/**
 * Weekly ('W') or monthly ('M') bars from daily ones. A bar is labelled by its FIRST session (`t`) and keeps its last
 * (`end`) and its session count (`n`). `partial` marks the last bar when the period is not over at `asOf`: a week before
 * its Friday, a month before its last weekday (holidays cannot be known here — a short week that ended on a Thursday
 * holiday still reads partial until the next week starts).
 */
export const resample = (bars, unit, asOf = bars.at(-1)?.t) => {
  const key = unit === 'W' ? weekKey : unit === 'M' ? monthKey : null;
  if (!key) throw new Error(`resample unit must be W or M, got ${unit}`);
  const out = [];
  for (const b of bars) {
    const k = key(b.t);
    const cur = out.at(-1);
    if (cur && cur.key === k) {
      cur.h = Math.max(cur.h, b.h);
      cur.l = Math.min(cur.l, b.l);
      cur.c = b.c;
      cur.v += b.v ?? 0;
      cur.end = b.t;
      cur.n++;
    } else {
      out.push({key: k, t: b.t, end: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v ?? 0, n: 1});
    }
  }
  const last = out.at(-1);
  if (last && asOf) {
    const d = new Date(`${asOf}T00:00:00Z`);
    if (unit === 'W') last.partial = d.getUTCDay() !== 5;
    else {
      // The last weekday of asOf's month.
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      while (end.getUTCDay() === 0 || end.getUTCDay() === 6) end.setUTCDate(end.getUTCDate() - 1);
      last.partial = asOf < end.toISOString().slice(0, 10);
    }
  }
  return out.map(({key: _k, ...b}) => b);
};

/** The last finished session: VNINDEX's last finished SSI bar. */
export const lastSession = async ({refresh = false, now = new Date()} = {}) => {
  const {bars} = await fetchDaily('VNINDEX', {refresh, now});
  return bars.at(-1).t;
};

/**
 * Bars of `sym` up to `date` (default: the last finished session) on three intervals.
 * {symbol, date, D, W, M, source: {name, url, fetchedAt, bars, from, to, cached}}.
 */
export const loadBars = async (sym, {date = null, refresh = false, now = new Date()} = {}) => {
  const S = String(sym).toUpperCase();
  const asOf = date ?? (await lastSession({refresh, now}));
  const got = await fetchDaily(S, {date: asOf, refresh, now});
  const D = got.bars.filter((b) => b.t <= asOf);
  if (!D.length) throw new Error(`${S}: SSI has no bar on or before ${asOf}`);
  return {
    symbol: S,
    date: asOf,
    D,
    W: resample(D, 'W', asOf),
    M: resample(D, 'M', asOf),
    source: {name: 'SSI iBoard', url: got.url, fetchedAt: got.fetchedAt, cached: got.cached, bars: D.length, from: D[0].t, to: D.at(-1).t},
  };
};
