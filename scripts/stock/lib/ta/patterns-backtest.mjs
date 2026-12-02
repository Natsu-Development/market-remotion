#!/usr/bin/env node
/**
 * The 3-year backtest that decides which pattern kinds ship (patterns.mjs SHIPPED). Reads the SSI cache only.
 *
 *   node scripts/stock/lib/ta/patterns-backtest.mjs [SYM,SYM,…] [--date=YYYY-MM-DD] [--json]
 *
 * For each symbol, timeframe W (each of the last 157 weeks) and D (each of the last 750 sessions), the detectors run AS OF
 * that bar (no look-ahead). A FIRE is a distinct instance (kind + its pivot dates) that appears forming or confirmed while
 * its last pivot is recent. Outcome of a confirmed instance, measured afterwards on the full data: SUCCESS when no close went
 * through the invalidation within H bars (D 20, W 8) and the close H bars later is still past the breakout. A kind ships
 * when it fired at least once, fires ≤ 8 times per 157 weeks / 250 sessions per symbol, and ≥ 50% of its confirmed
 * instances (with ≥ 4 of them across the symbols) succeeded — no measured moves are ever reported.
 */
import {loadBars} from '../bars.mjs';
import {allPatternsOf, PATTERN} from './patterns.mjs';

const args = process.argv.slice(2);
const syms = (args.find((a) => !a.startsWith('--')) ?? 'VCB,FPT,HPG,SSI,VNINDEX').split(',');
const date = (args.find((a) => a.startsWith('--date=')) ?? '--date=2026-11-30').slice(7);
const H = {D: 20, W: 8};
const RUNS = {D: 750, W: 157};
const WIN = {D: 1000, W: 400};

export const backtest = async (symbols, asOf) => {
  const stats = {};
  for (const S of symbols) {
    const B = await loadBars(S, {date: asOf});
    for (const tf of ['W', 'D']) {
      const bars = B[tf].filter((b) => !b.partial);
      const P = PATTERN[tf];
      const seen = new Map();
      const formingRuns = {};
      const n = Math.min(RUNS[tf], bars.length - 50);
      for (let k = bars.length - n; k < bars.length; k++) {
        const from = Math.max(0, k - WIN[tf]);
        const sub = bars.slice(from, k + 1);
        const live = new Set();
        for (const p of allPatternsOf(sub, tf)) {
          const fresh = p.status === 'forming' ? sub.length - 1 - p.lastI <= P.recent : p.status === 'confirmed' && p.resolvedI === sub.length - 1;
          if (!fresh) continue;
          const key = `${p.kind}|${p.points.map((x) => x.t).join(',')}`;
          if (!seen.has(key)) seen.set(key, {kind: p.kind, firstSeen: bars[k].t, status: p.status, breakout: p.breakout.price, invalidation: p.invalidation.price, confirmedI: null});
          const rec = seen.get(key);
          if (p.status === 'confirmed' && rec.confirmedI == null) rec.confirmedI = k;
          if (p.status === 'forming') live.add(p.kind);
        }
        for (const kd of live) formingRuns[kd] = (formingRuns[kd] ?? 0) + 1;
      }
      for (const rec of seen.values()) {
        const st = ((stats[rec.kind] ??= {})[tf] ??= {fires: 0, symbols: {}, confirmed: 0, success: 0, formingRuns: 0, runs: 0});
        st.fires++;
        st.symbols[S] = (st.symbols[S] ?? 0) + 1;
        if (rec.confirmedI != null) {
          st.confirmed++;
          const bull = ['double-bottom', 'inverse-head-and-shoulders', 'cup-with-handle', 'bull-flag'].includes(rec.kind);
          const end = Math.min(bars.length - 1, rec.confirmedI + H[tf]);
          let broke = false;
          for (let q = rec.confirmedI + 1; q <= end; q++) if (bull ? bars[q].c < rec.invalidation : bars[q].c > rec.invalidation) broke = true;
          const ok = !broke && end > rec.confirmedI && (bull ? bars[end].c > rec.breakout : bars[end].c < rec.breakout);
          if (ok) st.success++;
        }
      }
      for (const [kd, r] of Object.entries(formingRuns)) (((stats[kd] ??= {})[tf] ??= {fires: 0, symbols: {}, confirmed: 0, success: 0, formingRuns: 0, runs: 0})).formingRuns += r;
      for (const kd of Object.keys(stats)) if (stats[kd][tf]) stats[kd][tf].runs += n;
    }
  }
  const out = {};
  for (const [kind, byTf] of Object.entries(stats)) {
    for (const [tf, st] of Object.entries(byTf)) {
      const perSym = st.fires / symbols.length;
      const per = tf === 'W' ? perSym * (157 / RUNS.W) : perSym * (250 / RUNS.D);
      (out[kind] ??= {})[tf] = {
        fires: st.fires, firesPerSymbol: Number(perSym.toFixed(2)),
        [tf === 'W' ? 'firesPer157w' : 'firesPer250d']: Number(per.toFixed(2)),
        formingSharePercent: st.runs ? Number(((st.formingRuns / st.runs) * 100).toFixed(1)) : 0,
        confirmed: st.confirmed, success: st.success, successRate: st.confirmed ? Number((st.success / st.confirmed).toFixed(2)) : null,
        bySymbol: st.symbols,
      };
    }
  }
  return out;
};

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const t0 = Date.now();
  const res = await backtest(syms, date);
  if (args.includes('--json')) console.log(JSON.stringify(res, null, 1));
  else for (const [k, v] of Object.entries(res)) for (const [tf, s] of Object.entries(v)) console.log(`${k.padEnd(28)} ${tf} fires ${String(s.fires).padStart(3)} per-sym ${s.firesPerSymbol} ${tf === 'W' ? 'per157w' : 'per250d'} ${s.firesPer157w ?? s.firesPer250d} formingShare ${s.formingSharePercent}% confirmed ${s.confirmed} success ${s.success} rate ${s.successRate} ${JSON.stringify(s.bySymbol)}`);
  console.error(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
