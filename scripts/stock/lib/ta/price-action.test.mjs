import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Path} from './synth.mjs';
import {alternate, analyzeTimeframe, breaksOf, labelSwings} from './price-action.mjs';
import {swingsOf} from '../../../review/lib/symbol-review.mjs';

/** A zigzag that climbs: lows 50, 54, 58 and highs 56, 60, 64 — then breaks the last high. */
const climbing = () => {
  const p = new Path(50, {half: 0.2});
  p.leg(30, 52).leg(8, 56).leg(8, 50.4).leg(8, 60).leg(8, 54.4).leg(8, 64).leg(8, 58.4).leg(10, 66);
  return p.bars;
};

test('swings alternate H/L and read HH/HL in a climbing zigzag', () => {
  const bars = climbing();
  const seq = labelSwings(alternate(swingsOf(bars, 3)), 0.005);
  for (let k = 1; k < seq.length; k++) assert.notEqual(seq[k].kind, seq[k - 1].kind);
  const labels = seq.map((s) => s.label).filter(Boolean);
  assert.ok(labels.includes('HH') && labels.includes('HL'), labels.join(' '));
  assert.ok(!labels.includes('LL'), labels.join(' '));
});

test('the close over the last confirmed high is a break of structure up', () => {
  const bars = climbing();
  const seq = labelSwings(alternate(swingsOf(bars, 3)), 0.005);
  const b = breaksOf(bars, seq, 3);
  assert.ok(b.length >= 1);
  assert.equal(b.at(-1).direction, 'up');
});

test('timeframe read of a climbing zigzag: uptrend, support under the close, the contract keys', () => {
  const tf = analyzeTimeframe(climbing(), 'D');
  for (const k of ['interval', 'bars', 'from', 'to', 'trend', 'ma', 'momentum', 'volume', 'structure', 'levels', 'trendlines', 'candle']) assert.ok(k in tf, k);
  assert.equal(tf.structure.state, 'up');
  assert.ok(tf.levels.support.length >= 1);
  assert.ok(tf.levels.support.every((l) => l.price < tf.last.c));
  assert.ok(['up', 'sideways'].includes(tf.trend.direction));
});
