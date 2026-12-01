import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accumulation, distribution, markup} from './synth.mjs';
import {wyckoffOf} from './wyckoff.mjs';
import {vsaOf} from './vsa.mjs';

const types = (w) => w.events.map((e) => e.type);
const before = (w, a, b) => {
  const ia = w.events.findIndex((e) => e.type === a);
  const ib = w.events.findIndex((e) => e.type === b);
  assert.ok(ia >= 0 && ib >= 0 && w.events[ia].t < w.events[ib].t, `${a} before ${b}: ${types(w).join(' ')}`);
};

test('accumulation: SC → AR → ST → Spring → Test → SOS → LPS/BU, phase D, range = SC low … AR high', () => {
  const w = wyckoffOf(accumulation(), 'D');
  assert.equal(w.schematic, 'accumulation');
  assert.equal(w.phase, 'D');
  for (const t of ['SC', 'AR', 'ST', 'Spring', 'Test', 'SOS']) assert.ok(types(w).includes(t), `${t} in ${types(w).join(' ')}`);
  assert.ok(types(w).includes('LPS') || types(w).includes('BU'));
  before(w, 'SC', 'AR'); before(w, 'AR', 'ST'); before(w, 'ST', 'Spring'); before(w, 'Spring', 'SOS');
  assert.equal(w.range.low, 65);
  assert.ok(w.range.high >= 74 && w.range.high <= 74.2);
  assert.equal(w.events.find((e) => e.type === 'Spring').price, 63);
  assert.ok(w.confidence >= 0.7);
  assert.equal(w.invalidation.price, 63); // the spring low
});

test('accumulation that marks up past the range is phase E', () => {
  const w = wyckoffOf(accumulation({markup: true}), 'D');
  assert.equal(w.schematic, 'accumulation');
  assert.equal(w.phase, 'E');
  assert.equal(w.current, 'markup');
});

test('distribution: BC → AR → ST → UTAD → SOW → LPSY, then markdown (phase E)', () => {
  const w = wyckoffOf(distribution(), 'D');
  assert.equal(w.schematic, 'distribution');
  assert.equal(w.phase, 'E');
  assert.equal(w.current, 'markdown');
  for (const t of ['BC', 'AR', 'ST', 'UTAD', 'SOW', 'LPSY']) assert.ok(types(w).includes(t), `${t} in ${types(w).join(' ')}`);
  before(w, 'BC', 'AR'); before(w, 'ST', 'UTAD'); before(w, 'UTAD', 'SOW'); before(w, 'SOW', 'LPSY');
  assert.equal(w.range.high, 78);
  assert.equal(w.range.ice, w.range.low);
  assert.equal(w.invalidation.price, w.range.low); // back over the ice voids the markdown
});

test('a clean markup has no range and no climax: schematic markup', () => {
  const w = wyckoffOf(markup(), 'D');
  assert.equal(w.range, null);
  assert.deepEqual(w.events, []);
  assert.equal(w.schematic, 'markup');
});

test('VSA flags the climax bars of the synthetic distribution', () => {
  const bars = distribution().slice(0, 81); // 80 bars of advance, then the BC bar
  const v = vsaOf(bars);
  assert.ok(v.some((x) => x.kind === 'climax' && x.t === bars.at(-1).t), JSON.stringify(v));
});
