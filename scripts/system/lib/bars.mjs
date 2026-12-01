/**
 * Daily bars for the trading-system series (Minervini, branch trading-system), from SSI iBoard (GET, no auth) — the
 * same feed the market-review weekly computes its SMA200 count on: its SMA equals the terminal's sma_200 and FireAnt's
 * MA legend (MSR 10/7: SMA50 45,82 / SMA200 39,67 here, "MA Cross 50 200 45.82 39.67" on the FireAnt photo). Prices in
 * thousands of VND (index in points), split- and dividend-adjusted like FireAnt's chart.
 *
 * Cached under .review-cache/system/bars/<SYM>.json as [[t, o, h, l, c, v], …]; a cache whose last bar is older than
 * the series' asOf is refetched. History from 2019 so the 200-day average exists across every chart window.
 *
 *   barsOf(sym, asOf)   {t, o, h, l, c, v}[], oldest first, sessions after asOf dropped
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {abs, ssiDaily} from '../../review/lib/common.mjs';

const FROM = '2019-01-01';
const fileOf = (sym) => abs(`.review-cache/system/bars/${sym}.json`);

export const barsOf = async (sym, asOf) => {
  const f = fileOf(sym);
  let rows = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  if (!rows || rows.at(-1)[0] < asOf) {
    const {bars} = await ssiDaily(sym, FROM);
    rows = bars.filter((b) => Number.isFinite(b.c) && b.c > 0).map((b) => [b.t, b.o, b.h, b.l, b.c, b.v]);
    mkdirSync(dirname(f), {recursive: true});
    writeFileSync(f, JSON.stringify(rows));
  }
  return rows.filter((r) => r[0] <= asOf).map(([t, o, h, l, c, v]) => ({t, o, h, l, c, v}));
};

/** Simple moving average of closes, aligned to the bars (null before p bars exist). */
export const sma = (bars, p) => {
  const out = new Array(bars.length).fill(null);
  let s = 0;
  for (let i = 0; i < bars.length; i++) {
    s += bars[i].c;
    if (i >= p) s -= bars[i - p].c;
    if (i >= p - 1) out[i] = s / p;
  }
  return out;
};

/** Average volume of the p sessions BEFORE i (the breakout session is compared against what came before it). */
export const avgVolBefore = (bars, i, p = 50) => {
  let s = 0;
  for (let k = i - p; k < i; k++) s += bars[k].v;
  return s / p;
};
