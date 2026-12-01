#!/usr/bin/env node
/**
 * FireAnt photos of ONE stock for the stock-video skill: the monthly, weekly and daily chart (`m`, `w`, `d`) on the user's
 * VNINDEX tab — the tab where they keep MA 50 / MA 200 (one "MA Cross 50 200" indicator, user 2026-10-03: "open with same
 * VNINDEX symbol to have MA50/MA200 configed indicator") — in their REAL Chrome through scripts/shoot.mjs. It is the
 * market-review leader recipe (scripts/review/shots.mjs fireantStocks) run once per interval: the symbol is pasted into
 * the tab, the interval favourite clicked, the view reset, the photo taken, VNINDEX pasted back. Each photo is then
 * calibrated against SSI bars of the same interval (scripts/review/calib_auto.py) so marks sit on candles, and FireAnt's
 * own MA values are read off it (scripts/review/fireant_ma.py) — never computed here (user 2026-10-01: "refer it not need
 * self-calculation").
 *
 *   node scripts/stock/shots.mjs VCB [--date=2026-11-30] [--only=m,w,d] [--calib-only]
 *
 * Writes public/shots/stocks/<sym>/<date>/<sym>-fireant-<m|w|d>.png with shoot.mjs's .json sidecar, plus .bars.json,
 * .calib.json and .ma.json beside it. Hands off the mouse ~40 s per photo. Announce "Chrome busy" to the peer sessions
 * first (they drive the same Chrome for Facebook and FireAnt).
 */
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT, abs, cli, die, finishedBars, round, rules, ssiDaily, tryJson, writeRows} from '../review/lib/common.mjs';
import {weeklyBars} from '../review/lib/week-fireant.mjs';

const {opt, flag, positional} = cli();
const SYM = (positional[0] ?? die('usage: node scripts/stock/shots.mjs <SYM> [--date=YYYY-MM-DD] [--only=m,w,d] [--calib-only]')).toUpperCase();
const R = rules();
const PY = process.env.TTS_PYTHON ?? resolve(ROOT, '../video-factory/.venv/bin/python');
const CALIB_ONLY = flag('calib-only');
const ONLY = new Set((opt('only') ?? 'm,w,d').split(',').map((s) => s.trim().toLowerCase()));

/** The stock-video recipe for each interval: the leader recipe of market-review (same tab, same layout). */
const STOCK = R.shots.fireantStock;
const SPECS = {
  d: {interval: 'D', bars: (daily) => daily},
  w: {interval: 'W', bars: (daily) => weeklyBars(daily)},
  m: {interval: 'M', bars: (daily) => monthlyBars(daily)},
};

export const monthlyBars = (daily) => {
  const out = [];
  for (const b of daily) {
    const t = `${b.t.slice(0, 7)}-01`;
    const m = out[out.length - 1];
    if (m && m.t === t) { m.h = Math.max(m.h, b.h); m.l = Math.min(m.l, b.l); m.c = b.c; m.v += b.v; }
    else out.push({t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v});
  }
  return out;
};

const shoot = (label, args) => {
  console.log(`\n▸ ${label}`);
  if (CALIB_ONLY) return;
  const r = spawnSync('node', ['scripts/shoot.mjs', ...args], {cwd: ROOT, stdio: 'inherit'});
  if (r.status !== 0) die(`${label}: scripts/shoot.mjs exited ${r.status}`, 1);
};

const py = (script, spec) => spawnSync(PY, [script, JSON.stringify(spec)], {cwd: ROOT, encoding: 'utf8'});

const calibrate = (rel, bars, spec) => {
  const barsRel = `public/${rel.replace(/\.png$/, '')}.bars.json`;
  writeRows(barsRel, bars.map((b) => ({t: b.t, h: b.h, l: b.l, c: b.c})));
  const r = py('scripts/review/calib_auto.py', {img: abs(`public/${rel}`), bars: abs(barsRel), out: abs(`public/${rel.replace(/\.png$/, '')}.calib.json`), ...spec});
  if (r.status !== 0) {
    console.warn(`  calibration FAILED for ${rel}:\n${(r.stderr || r.stdout).trim().split('\n').slice(-6).join('\n')}`);
    return null;
  }
  const c = JSON.parse(r.stdout.trim().split('\n').pop());
  console.log(`  calibrated ${c.n} candles · median ${c.res_med.toFixed(2)} px · p90 ${c.res_p90.toFixed(2)} px`);
  return c;
};

const fireantMa = (rel, extra) => {
  const r = py('scripts/review/fireant_ma.py', {img: abs(`public/${rel}`), out: abs(`public/${rel.replace(/\.png$/, '')}.ma.json`), periods: STOCK.periods ?? [50, 200], ...extra});
  if (r.status !== 0) {
    console.warn(`  fireant_ma FAILED for ${rel}:\n${(r.stderr || r.stdout).trim().split('\n').slice(-6).join('\n')}`);
    return null;
  }
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

/** Space wakes a sleeping display (no password on this Mac); still locked afterwards = a real lock: stop. */
const wake = () => {
  const code = [
    'import time, Quartz',
    'def locked():',
    '    d = Quartz.CGSessionCopyCurrentDictionary()',
    "    return bool(d and d.get('CGSSessionScreenIsLocked'))",
    'if locked():',
    '    for down in (True, False):',
    '        Quartz.CGEventPost(Quartz.kCGHIDEventTap, Quartz.CGEventCreateKeyboardEvent(None, 49, down)); time.sleep(0.06)',
    '    for i in range(8):',
    '        time.sleep(1)',
    '        if not locked(): break',
    "print('locked' if locked() else 'awake')",
  ].join('\n');
  const r = spawnSync(PY, ['-c', code], {encoding: 'utf8'});
  if ((r.stdout ?? '').trim() !== 'awake') die('The Mac is locked for real (still locked after Space). Unlock it and run again — this script never types a password.', 2);
};

if (!existsSync(PY)) die(`no python at ${PY} (video-factory venv) — calibration and MA reading need it`, 2);

// Daily bars from SSI (thousand VND, the terminal's series), finished sessions only.
const all = finishedBars((await ssiDaily(SYM, '2009-01-01')).bars).bars;
const DATE = opt('date') ?? all.at(-1).t;
const daily = all.filter((b) => b.t <= DATE);
const later = all.filter((b) => b.t > DATE);
if (!daily.length) die(`no SSI bars for ${SYM} up to ${DATE}`, 2);
const close = daily.at(-1).c;
const universe = tryJson(`.review-cache/${DATE}-universe.json`)?.stocks?.find((s) => s.symbol === SYM) ?? null;
const DIR = `shots/stocks/${SYM.toLowerCase()}/${DATE}`;
console.log(`${SYM} · session ${DATE} · close ${close} · ${daily.length} daily bars from ${daily[0].t}${later.length ? ` · ${later.length} later session(s) on the chart` : ''}`);

if (!CALIB_ONLY) wake();
const made = [];
for (const key of ['m', 'w', 'd']) {
  if (!ONLY.has(key)) continue;
  const spec = SPECS[key];
  const rel = `${DIR}/${SYM.toLowerCase()}-fireant-${key}.png`;
  // FireAnt always draws up to the latest session: the calibration bars run to the photo's last candle, and the legend
  // is read with the pointer on the edition's candle when later sessions are on the chart (daily only).
  const bars = spec.bars([...daily, ...later]);
  const editionBars = spec.bars(daily);
  const back = bars.length - editionBars.length + (bars.at(-1)?.t === editionBars.at(-1)?.t ? 0 : 0);
  if (!CALIB_ONLY) console.log(`\nFireAnt opens in your real Chrome (${SYM} · ${spec.interval}): do not touch the mouse or keyboard for ~40 seconds.`);
  shoot(`FireAnt ${SYM} ${spec.interval} on tab ${STOCK.tab}`, [
    '--site=fireant', `--symbol=${SYM}`, `--tab=${STOCK.tab}`, `--restore-symbol=${STOCK.restoreSymbol}`,
    `--size=${STOCK.size}`, `--interval=${spec.interval}`, '--reset-view',
    ...(key === 'd' && back ? [`--hover-back=${back}`] : []),
    `--crop=${STOCK.crop}`, `--out=public/${rel}`,
  ]);
  if (!existsSync(abs(`public/${rel}`))) { console.warn(`  no photo public/${rel}`); continue; }
  made.push(rel);
  const legend = fireantMa(rel, {legendOnly: true});
  const inPane = (legend?.legendRows ?? []).filter((r) => r.y1 > STOCK.calib.paneFrac[1]);
  const blank = inPane.map((r) => [round(r.x0 - 0.006, 4), round(r.y0 - 0.005, 4), round(r.x1 + 0.006, 4), round(r.y1 + 0.005, 4)]);
  if (inPane.length) blank.push([0.0596, round(inPane.at(-1).y1, 4), 0.1, round(inPane.at(-1).y1 + 0.04, 4)]);
  const cal = calibrate(rel, bars, {colors: R.shots.fireantColors, ...STOCK.calib, ...(blank.length ? {blank} : {})});
  if (!cal) continue;
  const hover = abs(`public/${rel.replace(/\.png$/, '')}.hover.png`);
  const lastBar = editionBars.at(-1);
  const read = fireantMa(rel, {
    calib: abs(`public/${rel.replace(/\.png$/, '')}.calib.json`), symbol: SYM, date: lastBar.t, asOfBack: key === 'd' ? back : 0,
    expectClose: lastBar.c, volumeFloor: STOCK.volumeFloor,
    ...(key === 'd' && back && existsSync(hover) ? {legendImg: hover} : {}),
    ...(key === 'd' && universe ? {terminal: {ema50: null, sma200: universe.sma_200}} : {}),
  });
  for (const p of STOCK.periods ?? [50, 200]) {
    const m = read?.ma?.[`ma${p}`];
    console.log(`  FireAnt ${spec.interval} MA${p}: ${m?.value ?? '—'}${m?.lineVsValuePx != null ? ` (line ${m.lineVsValuePx} px from the value)` : ''}${m?.why ? ` — ${m.why}` : ''}`);
  }
}
console.log(`\n${made.length} photo(s): ${made.map((r) => `public/${r}`).join(', ') || '—'}`);
