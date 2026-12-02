/**
 * stock-ta/2 behaviour (2026-12-02): Wyckoff vocabulary by family, flipped ranges, phase spans, closed-bar rule, monthly
 * params; the swing-size filter and the divergence minimum; patterns; enrichments; cycles.
 */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accumulation, Path} from './synth.mjs';
import {WORDS, wyckoffOf} from './wyckoff.mjs';
import {analyzeTimeframe, divergencesOf} from './price-action.mjs';
import {allPatternsOf} from './patterns.mjs';
import {avwapOf, confluenceOf, liquidityOf, stageOf, volumeProfileOf} from './enrich.mjs';
import {timeCycleOf} from './cycles.mjs';
import {adx, cmf, obv} from './indicators.mjs';

const types = (w) => w.events.map((e) => e.type);

/** A distribution whose phase B holds a close under the ice that is reclaimed the next session. */
const distributionWithShakeout = () => {
  const p = new Path(50);
  p.leg(80, 72);
  p.bar({o: 72, h: 78, l: 71.8, c: 74, v: 4.5e6}); // BC
  p.leg(8, 68.6, {v: 1.4e6});
  p.bar({o: 68.6, h: 69, l: 68, c: 68.5, v: 1.3e6}); // AR low 68 (ice)
  p.leg(10, 76.4, {v: 0.8e6});
  p.bar({o: 76.4, h: 77, l: 76, c: 76.3, v: 0.7e6}); // ST
  p.leg(10, 69, {v: 0.8e6});
  p.bar({o: 69, h: 69.2, l: 66, c: 66.5, v: 1.5e6}); // a close under the ice…
  p.bar({o: 66.5, h: 69.5, l: 66.4, c: 69.2, v: 1.0e6}); // …reclaimed the next session: a shakeout, not a Spring
  p.leg(8, 75, {v: 0.8e6});
  p.leg(10, 69, {v: 0.9e6});
  p.bar({o: 69, h: 69.2, l: 65.8, c: 66, v: 3.0e6}); // SOW
  p.leg(2, 66.3, {v: 0.8e6});
  p.leg(4, 67.6, {v: 0.6e6});
  p.leg(25, 58, {v: 1.0e6});
  return p.bars;
};

/** An SC range that fails: decline → SC → AR → ST → a close under the SC low that is not reclaimed → markdown. */
const failedAccumulation = () => {
  const p = new Path(100);
  p.leg(80, 70);
  p.bar({o: 70, h: 70.4, l: 65, c: 67, v: 4.5e6}); // SC
  p.leg(8, 73.4, {v: 1.4e6});
  p.bar({o: 73.4, h: 74, l: 73, c: 73.5, v: 1.3e6}); // AR high 74
  p.leg(10, 66.6, {v: 0.8e6});
  p.bar({o: 66.6, h: 67, l: 66, c: 66.7, v: 0.7e6}); // ST
  p.leg(10, 71.5, {v: 0.8e6});
  p.leg(8, 66, {v: 0.9e6});
  p.bar({o: 66, h: 66.2, l: 62.5, c: 62.8, v: 3.0e6}); // close under the SC low, never reclaimed
  p.leg(30, 52, {v: 1.0e6});
  return p.bars;
};

test('a distribution read never says Spring: a reclaimed close under the ice is a shakeout and lowers the confidence', () => {
  const w = wyckoffOf(distributionWithShakeout(), 'D');
  assert.ok(['distribution', 'redistribution'].includes(w.schematic), w.schematic);
  assert.ok(!types(w).includes('Spring'), types(w).join(' '));
  for (const t of types(w)) assert.ok(WORDS.dist.includes(t), `${t} is a distribution word`);
  assert.ok(w.range.shakeout, 'range.shakeout recorded');
  assert.ok(w.confidence < 0.9);
});

test('an SC range broken down is a redistribution: only distribution words in events, the SC/AR/ST move to range.opening', () => {
  const w = wyckoffOf(failedAccumulation(), 'D');
  assert.equal(w.schematic, 'redistribution');
  for (const t of types(w)) assert.ok(WORDS.dist.includes(t), `${t} in ${types(w).join(' ')}`);
  assert.ok(types(w).includes('SOW'));
  assert.ok((w.range.opening ?? []).some((e) => e.type === 'SC'), JSON.stringify(w.range.opening));
  assert.ok(w.range.openingNote);
});

test('phases are contiguous spans that end on the last bar, and every event carries its phase', () => {
  const bars = accumulation({markup: true});
  const w = wyckoffOf(bars, 'D');
  assert.ok(w.phases.length >= 3, JSON.stringify(w.phases));
  const idx = new Map(bars.map((b, i) => [b.t, i]));
  for (let k = 1; k < w.phases.length; k++) assert.equal(idx.get(w.phases[k].from), idx.get(w.phases[k - 1].to) + 1, 'contiguous');
  assert.equal(w.phases.at(-1).to, bars.at(-1).t);
  assert.equal(w.phases.at(-1).phase, 'E');
  assert.equal(w.cycleStage, 'markup');
  for (const e of w.events) assert.ok(['A', 'B', 'C', 'D', 'E'].includes(e.phase), `${e.type} has a phase`);
  assert.equal(w.events.find((e) => e.type === 'SC').phase, 'A');
  assert.equal(w.events.find((e) => e.type === 'Spring').phase, 'C');
  assert.ok(w.now.text && w.now.next?.event === 'PSY', JSON.stringify(w.now));
});

test('every event has its own bar volume, close and a one-sentence meaning; the SC keeps its climax bar apart', () => {
  const w = wyckoffOf(accumulation(), 'D');
  for (const e of w.events) {
    assert.ok(Number.isFinite(e.volumeRatio) && Number.isFinite(e.close), e.type);
    assert.ok(e.note && e.note.endsWith('.'), `${e.type} note`);
  }
  const sc = w.events.find((e) => e.type === 'SC');
  assert.ok(sc.climaxT && Number.isFinite(sc.climaxVolumeRatio));
});

test('no phase-A event on an unfinished bar: an AR that exists only on the partial week leaves the climax forming', () => {
  const p = new Path(100, {vol: 1e6});
  p.leg(30, 70);
  p.bar({o: 70, h: 70.4, l: 64, c: 66, v: 4.5e6}); // SC week (closed)
  p.bar({o: 66, h: 72, l: 65.8, c: 71.5, v: 1.5e6}); // the rally — this week is not over
  const bars = p.bars;
  bars.at(-1).partial = true;
  const w = wyckoffOf(bars, 'W');
  assert.ok(!types(w).includes('AR'), types(w).join(' '));
  assert.equal(w.forming?.type, 'SC?');
  assert.equal(w.now.next?.event, 'AR');
});

test('Wyckoff reads the monthly timeframe too (M parameters)', () => {
  const w = wyckoffOf(distributionWithShakeout(), 'M');
  assert.equal(w.tf, 'M');
  assert.ok(w.cycleStage);
  for (const t of types(w)) assert.ok(WORDS[w.schematic.includes('accum') ? 'acc' : 'dist'].includes(t), t);
});

test('a two-session 1% wiggle is not a swing (minimum swing size)', () => {
  const p = new Path(50, {half: 0.2});
  p.leg(20, 60).leg(2, 59.4).leg(3, 60.6).leg(15, 54).leg(15, 64).leg(15, 57).leg(12, 66);
  const tf = analyzeTimeframe(p.bars, 'D');
  assert.ok(!tf.structure.swings.some((s) => s.kind === 'L' && Math.abs(s.price - 59.2) < 0.4), JSON.stringify(tf.structure.swings));
  assert.ok(tf.atr.value > 0 && ['low', 'normal', 'high', 'extreme'].includes(tf.atr.regime));
});

test('an RSI divergence needs the first extreme in the zone and a real RSI move', () => {
  const bars = Array.from({length: 41}, (_, i) => ({t: `2026-01-${String(i + 1).padStart(2, '0')}`, o: 1, h: 1, l: 1, c: 1, v: 1}));
  const seq = [{kind: 'L', i: 10, t: bars[10].t, price: 50}, {kind: 'H', i: 20, t: bars[20].t, price: 55}, {kind: 'L', i: 30, t: bars[30].t, price: 48}];
  const r = bars.map(() => 45);
  r[10] = 35; r[30] = 36;
  assert.equal(divergencesOf(bars, seq, r, 60, {minDelta: 5, minGap: 5}).length, 0, 'a 1-point RSI difference is noise');
  r[30] = 42;
  assert.equal(divergencesOf(bars, seq, r, 60, {minDelta: 5, minGap: 5})[0]?.type, 'bullish');
  r[10] = 48; r[30] = 55;
  assert.equal(divergencesOf(bars, seq, r, 60, {minDelta: 5, minGap: 5}).length, 0, 'not from the oversold zone');
});

test('a textbook double top confirms on a close under its neckline; breakout and invalidation are levels, not targets', () => {
  const p = new Path(50, {half: 0.3});
  p.leg(40, 70).leg(12, 63).leg(12, 69.8).leg(15, 60).leg(5, 61);
  const dt = allPatternsOf(p.bars, 'D').find((x) => x.kind === 'double-top');
  assert.ok(dt, 'found');
  assert.equal(dt.status, 'confirmed');
  assert.ok(dt.breakout.price < 63.5 && dt.breakout.price > 62, JSON.stringify(dt.breakout));
  assert.ok(dt.invalidation.price >= 69.8);
  assert.ok(!('target' in dt));
});

test('volume profile: the POC sits where the volume traded; AVWAP from the first bar is the VWAP', () => {
  const p = new Path(10, {half: 0.1, vol: 1e6});
  p.leg(100, 10.2).leg(20, 20, {v: 1e5});
  const vp = volumeProfileOf(p.bars, 120);
  assert.ok(vp.poc > 9.5 && vp.poc < 10.6, String(vp.poc));
  assert.ok(vp.val <= vp.poc && vp.poc <= vp.vah);
  const v = avwapOf(p.bars, {atrNow: 1});
  const manual = p.bars.slice(-120).reduce((s, b) => s + ((b.h + b.l + b.c) / 3) * b.v, 0) / p.bars.slice(-120).reduce((s, b) => s + b.v, 0);
  assert.ok(v.length >= 1 && Number.isFinite(v[0].value));
  assert.ok(Math.abs(v.find((x) => x.anchor === 'low52w').value - manual) / manual < 0.2);
});

test('Weinstein: stage 2 in a steady advance, stage 4 in a steady decline', () => {
  const up = new Path(20).leg(120, 60).bars;
  assert.equal(stageOf(up, up).weinstein, 2);
  const down = new Path(60).leg(60, 62).leg(80, 25).bars;
  assert.equal(stageOf(down, down).weinstein, 4);
});

test('liquidity: value in tỷ đồng and limit-down sessions at the exchange limit', () => {
  const p = new Path(50, {vol: 2e6});
  p.leg(30, 50);
  p.bar({o: 50, h: 50, l: 46.5, c: 46.5, v: 4e6}); // −7% closing on its low: HOSE floor
  const q = liquidityOf(p.bars, {exchange: 'HOSE'});
  assert.equal(q.limitSessions20.floor, 1);
  assert.ok(q.adtv20Billion > 90 && q.adtv20Billion < 110, String(q.adtv20Billion)); // ~50 × 2M × 1000 = 100 tỷ
});

test('confluence: a zone needs two independent method families', () => {
  const zones = confluenceOf({close: 12, atrD: 0.2, keyLevels: [{price: 10, tf: 'D', kind: 'support', source: 'swing-low', touches: 3, why: 'x'}], ma: {SMA50: 10.03}, avwap: [{anchor: 'ytd', value: 13.4}]});
  const z = zones.find((x) => x.low <= 10 && x.high >= 10);
  assert.ok(z && z.families.includes('sr') && z.families.includes('ma'), JSON.stringify(zones));
  assert.ok(!zones.some((x) => x.low <= 13.4 && x.high >= 13.4 && x.families.length < 2));
});

test('time cycles: median bars between the lows of a regular zigzag', () => {
  const p = new Path(50, {half: 0.2});
  for (let k = 0; k < 6; k++) p.leg(20, 60).leg(20, 50);
  const c = timeCycleOf(p.bars, 'D');
  assert.ok(Math.abs(c.medianLowGapBars - 40) <= 2, String(c.medianLowGapBars));
  assert.ok(c.currentLeg && c.text.includes('trung vị'));
});

test('ADX rises in a clean trend; OBV and CMF follow the closes', () => {
  const up = new Path(20, {half: 0.2}).leg(80, 60).bars;
  const a = adx(up, 14);
  assert.ok(a.adx.at(-1) > 25 && a.plusDi.at(-1) > a.minusDi.at(-1));
  assert.ok(obv(up).at(-1) > 0);
  assert.ok(cmf(up, 20) != null);
});
