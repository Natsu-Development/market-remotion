import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resample} from '../bars.mjs';

const d = (t, o, h, l, c, v = 100) => ({t, o, h, l, c, v});
// Mon 2026-11-02 is a holiday here (no bar); the week opens on Tuesday. Month turns inside the week of 26/10.
const daily = [
  d('2026-10-28', 10, 11, 9, 10.5), d('2026-10-29', 10.5, 12, 10, 11.5), d('2026-10-30', 11.5, 12.5, 11, 12),
  d('2026-11-03', 12, 13, 11.8, 12.8), d('2026-11-04', 12.8, 13.5, 12.5, 13), d('2026-11-05', 13, 13.2, 12, 12.2), d('2026-11-06', 12.2, 12.6, 11.5, 11.9),
  d('2026-11-09', 11.9, 12.1, 11, 11.2), d('2026-11-10', 11.2, 11.6, 10.8, 11.5),
];

test('weekly bars: Mon–Fri, labelled by the first session, OHLC aggregated, volume summed', () => {
  const W = resample(daily, 'W', '2026-11-10');
  assert.equal(W.length, 3);
  assert.deepEqual(W.map((b) => b.t), ['2026-10-28', '2026-11-03', '2026-11-09']);
  assert.deepEqual(W[1], {t: '2026-11-03', end: '2026-11-06', o: 12, h: 13.5, l: 11.5, c: 11.9, v: 400, n: 4});
  assert.equal(W[2].partial, true); // a Tuesday is not the end of its week
});

test('a week read on its Friday is complete', () => {
  const W = resample(daily.filter((b) => b.t <= '2026-11-06'), 'W', '2026-11-06');
  assert.equal(W.at(-1).partial, false);
});

test('monthly bars: calendar months, labelled by the first session; the month is partial before its last weekday', () => {
  const M = resample(daily, 'M', '2026-11-10');
  assert.deepEqual(M.map((b) => [b.t, b.end, b.o, b.h, b.l, b.c, b.n]), [
    ['2026-10-28', '2026-10-30', 10, 12.5, 9, 12, 3],
    ['2026-11-03', '2026-11-10', 12, 13.5, 10.8, 11.5, 6],
  ]);
  assert.equal(M.at(-1).partial, true);
  const oct = resample(daily.slice(0, 3), 'M', '2026-10-30');
  assert.equal(oct.at(-1).partial, false); // 30/10/2026 is October's last weekday
});
