#!/usr/bin/env node
/**
 * Photographs the trading-system series (content/system/series.json): each part's stock on the user's FireAnt, in their
 * REAL Chrome, on the VNINDEX tab — the tab that carries MA 50 / MA 200 (user 2026-10-03: "open with same VNINDEX symbol
 * to have MA50/MA200 configed indicator") — the ticker pasted in and VNINDEX pasted back afterwards, exactly like the
 * market-review leaders (scripts/review/shots.mjs, rules.shots.fireantStock). Then, like those:
 *
 *   legend   fireant_ma.py --legendOnly finds FireAnt's legend rows inside the price pane (they print in candle colours)
 *   calib    calib_auto.py fits the candles against the SSI bars (scripts/system/lib/bars.mjs) with those rows blanked
 *   MAs      fireant_ma.py reads FireAnt's own MA50 / MA200 values off the photo into <photo>.ma.json
 *
 * A photo with `zoomOut` turns the wheel at `zoomAt` (scripts/shoot_real.py --zoom-at): at 916, where the latest candle
 * sits after the reset view, history grows to the left and the chart still ends at the right edge — 4 notches ≈ the
 * 52 weeks of a Trend Template, 8 ≈ the 21 months of a stage cycle. A photo with `copyFrom` reuses a market-review photo
 * of the same session, or another part's (the files are copied with their sidecars; nothing is shot); `edited` names a
 * retouched copy of it whose image and sidecar are taken instead.
 *
 *   node scripts/system/shots.mjs                       every photo of every part
 *   node scripts/system/shots.mjs --only=stages,vcp     those parts
 *   node scripts/system/shots.mjs --only=vcp --photo=lpb-daily   that photo only (the part's other photos stay as shot)
 *   node scripts/system/shots.mjs --calib-only          keep the photos, redo calibration + MA reading
 *
 * Hands off the mouse and keyboard while it runs (~40 s per photo).
 */
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT, abs, cli, die, readJson, round, rules, writeRows} from '../review/lib/common.mjs';
import {barsOf} from './lib/bars.mjs';

const {opt, flag} = cli();
const S = readJson('content/system/series.json');
const R = rules();
const FA = R.shots.fireantStock;
const PY = process.env.TTS_PYTHON ?? resolve(ROOT, '../video-factory/.venv/bin/python');
const ONLY = opt('only') ? new Set(opt('only').split(',')) : null;
// one photo of a part (2026-10-14: part 3 added LPB beside the approved VHM photo, which a part-wide run would re-shoot)
const PHOTO = opt('photo') ? new Set(opt('photo').split(',')) : null;
const CALIB_ONLY = flag('calib-only');
const dirOf = (part) => `shots/system/${part.name}`;

const py = (script, spec) => {
  const r = spawnSync(PY, [script, JSON.stringify(spec)], {cwd: ROOT, encoding: 'utf8'});
  if (r.status !== 0) {
    console.warn(`  ${script} FAILED:\n${(r.stderr || r.stdout).trim().split('\n').slice(-5).join('\n')}`);
    return null;
  }
  return JSON.parse(r.stdout.trim().split('\n').pop());
};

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
  if ((r.stdout ?? '').trim() !== 'awake') die('The Mac is locked for real. Unlock it yourself and run again — this script never types a password.', 2);
};

const parts = S.parts.filter((p) => !ONLY || ONLY.has(p.name));
if (!parts.length) die(`--only=${opt('only')}: no such part (${S.parts.map((p) => p.name).join(', ')})`);
// a `schematic` photo is drawn, not shot (scripts/system/schematic.py)
const chosen = (ph) => !ph.schematic && (!PHOTO || PHOTO.has(ph.name));
if (PHOTO && !parts.some((p) => p.photos.some(chosen))) die(`--photo=${opt('photo')}: no such photo in ${parts.map((p) => p.name).join(', ')}`);
if (!CALIB_ONLY && parts.some((p) => p.photos.some((ph) => chosen(ph) && !ph.copyFrom))) wake();

for (const part of parts) {
  mkdirSync(abs(`public/${dirOf(part)}`), {recursive: true});
  for (const ph of part.photos.filter(chosen)) {
    const rel = `${dirOf(part)}/${ph.name}.png`;
    const base = rel.replace(/\.png$/, '');
    if (ph.copyFrom) {
      for (const ext of ['.png', '.json', '.calib.json', '.ma.json', '.bars.json']) {
        if (existsSync(abs(`${ph.copyFrom}${ext}`))) copyFileSync(abs(`${ph.copyFrom}${ext}`), abs(`public/${base}${ext}`));
      }
      // `edited`: a retouched copy of that photo (FireAnt's legend text painted out, same geometry, its sidecar says how)
      // replaces the raw image; the calibration and MA readings stay the raw photo's
      if (ph.edited) for (const ext of ['.png', '.json']) copyFileSync(abs(`${ph.edited}${ext}`), abs(`public/${base}${ext}`));
      console.log(`\n▸ ${part.name}: ${rel} ← ${ph.edited ?? ph.copyFrom}.png (a photo of the same session)`);
      continue;
    }
    if (!CALIB_ONLY) {
      console.log(`\n▸ ${part.name}: FireAnt ${ph.symbol}${ph.zoomOut ? ` · ${ph.zoomOut} notches out at x ${ph.zoomAt ?? 600}` : ''} — hands off the mouse for ~40 s`);
      const args = ['scripts/shoot.mjs', '--site=fireant', `--symbol=${ph.symbol}`, `--tab=${FA.tab}`, `--restore-symbol=${FA.restoreSymbol}`,
        `--size=${FA.size}`, `--interval=${FA.interval}`, '--reset-view', `--crop=${FA.crop}`, `--out=public/${rel}`,
        ...(ph.zoomOut ? [`--zoom-out=${ph.zoomOut}`, `--zoom-at=${ph.zoomAt ?? 600}`] : []),
        ...(ph.pan ? [`--pan=${ph.pan}`, ...(ph.panStep ? [`--pan-step=${ph.panStep}`] : [])] : []), ...(ph.collapseLegend ? ['--collapse-legend'] : [])];
      const r = spawnSync('node', args, {cwd: ROOT, stdio: 'inherit'});
      if (r.status !== 0) die(`${rel}: scripts/shoot.mjs exited ${r.status}`, 1);
    }
    // `lastBar`: the photo runs past the series' asOf (part 1 shows the 8/10 session) — bars and calibration through it
    const bars = await barsOf(ph.symbol, ph.lastBar ?? S.asOf);
    // 800 sessions: a photo zoomed 12 notches out shows ~530, and calib_wide.py needs the SMA200 warm-up before them too
    writeRows(`public/${base}.bars.json`, bars.slice(-800).map((b) => ({t: b.t, h: b.h, l: b.l, c: b.c})));
    const legend = py('scripts/review/fireant_ma.py', {img: abs(`public/${rel}`), out: abs(`public/${base}.ma.json`), periods: FA.periods, legendOnly: true});
    const inPane = (legend?.legendRows ?? []).filter((r) => r.y1 > FA.calib.paneFrac[1]);
    const blank = inPane.map((r) => [round(r.x0 - 0.006, 4), round(r.y0 - 0.005, 4), round(r.x1 + 0.006, 4), round(r.y1 + 0.005, 4)]);
    if (inPane.length) blank.push([0.0596, round(inPane.at(-1).y1, 4), 0.1, round(inPane.at(-1).y1 + 0.04, 4)]);
    // `calibBlank`: candles the photo shows after `lastBar` (FireAnt pins its latest bar to the right edge)
    if (ph.calibBlank) blank.push(...ph.calibBlank);
    const cal = py('scripts/review/calib_auto.py', {img: abs(`public/${rel}`), bars: abs(`public/${base}.bars.json`), out: abs(`public/${base}.calib.json`),
      colors: R.shots.fireantColors, ...FA.calib, ...(blank.length ? {blank} : {})});
    if (!cal) continue;
    console.log(`  calibrated ${cal.n} candles ${cal.first_bar} → ${cal.last_bar} · d ${cal.d.toFixed(2)} px · median ${cal.res_med.toFixed(2)} px · p90 ${cal.res_p90.toFixed(2)} px`);
    // `ma: false`: the pack keeps FireAnt's MAs read off another photo of the part (part 1: the 7/10 legend)
    if (ph.ma === false) { console.log('  FireAnt MAs: not read (ma: false)'); continue; }
    const ma = py('scripts/review/fireant_ma.py', {img: abs(`public/${rel}`), calib: abs(`public/${base}.calib.json`), out: abs(`public/${base}.ma.json`),
      periods: FA.periods, symbol: ph.symbol, date: ph.lastBar ?? S.asOf, expectClose: bars.at(-1).c, volumeFloor: FA.volumeFloor});
    for (const p of FA.periods) console.log(`  FireAnt MA${p}: ${ma?.ma?.[`ma${p}`]?.value ?? '—'}${ma?.ma?.[`ma${p}`]?.why ? ` — ${ma.ma[`ma${p}`].why}` : ''}`);
    // Zoomed far out, neighbouring candles touch and calib_auto's column spacing is wrong (SHB 8 notches: residual 26 px).
    // FireAnt's own MA tags and curves then fix both axes (scripts/system/calib_wide.py).
    if (cal.res_med > 3 && ma) {
      const wide = py('scripts/system/calib_wide.py', {img: abs(`public/${rel}`), bars: abs(`public/${base}.bars.json`), ma: abs(`public/${base}.ma.json`),
        out: abs(`public/${base}.calib.json`), colors: R.shots.fireantColors, paneFrac: [FA.calib.paneFrac[0], 0.24, FA.calib.paneFrac[2], 0.625]});
      if (wide) console.log(`  re-calibrated on FireAnt's MAs: ${wide.n} candles ${wide.first_bar} → ${wide.last_bar} · d ${wide.d.toFixed(2)} px · candle tops median ${wide.res_med.toFixed(2)} px`);
    }
  }
}
console.log('\nnext: node scripts/system/measure.mjs');
