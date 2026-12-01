import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atr, ema, macd, rsi, sma} from './indicators.mjs';

const close = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('SMA: average of the last n values, null before', () => {
  const s = sma([1, 2, 3, 4, 5, 6], 3);
  assert.deepEqual(s, [null, null, 2, 3, 4, 5]);
});

test('EMA: seeded with the SMA of the first n values, then k = 2/(n+1)', () => {
  const e = ema([1, 2, 3, 4, 5, 6], 3);
  assert.equal(e[1], null);
  close(e[2], 2);
  close(e[3], 3); // 4·0,5 + 2·0,5
  close(e[5], 5);
});

test("RSI(14): Wilder's worked example (StockCharts) — 70,53 then 66,32, 66,55, 69,41, 66,36, 57,97", () => {
  const c = [44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4245, 45.8433, 46.0826, 45.8931, 46.0328, 45.6140, 46.2820, 46.2820, 46.0028, 46.0328, 46.4116, 46.2222, 45.6439];
  const r = rsi(c, 14);
  assert.equal(r[13], null);
  close(r[14], 70.53, 0.006);
  close(r[15], 66.32, 0.05);
  close(r[16], 66.55, 0.05);
  close(r[17], 69.41, 0.05);
  close(r[18], 66.36, 0.05);
  close(r[19], 57.97, 0.006);
});

test('MACD(12,26,9) of a straight line is the lag difference: 7, signal 7, histogram 0', () => {
  const c = Array.from({length: 80}, (_, i) => i);
  const m = macd(c);
  assert.equal(m.line[24], null);
  close(m.line[25], 7, 1e-9);
  close(m.line[79], 7, 1e-9);
  close(m.signal[79], 7, 1e-9);
  close(m.hist[79], 0, 1e-9);
});

test('ATR(14): constant 2-point ranges with no gaps give 2', () => {
  const bars = Array.from({length: 30}, (_, i) => ({t: String(i), o: 10, h: 11, l: 9, c: 10, v: 1}));
  const a = atr(bars, 14);
  assert.equal(a[13], null);
  close(a[14], 2, 1e-9);
  close(a[29], 2, 1e-9);
});
