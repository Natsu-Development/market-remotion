/**
 * Synthetic bars for the tests: a path of [bars, targetClose, volume, rangeHalf] legs, walked one session at a time
 * (weekdays only, from 2024-01-01), plus hand-placed bars. Deterministic — no randomness.
 */

const nextWeekday = (d) => {
  const x = new Date(`${d}T00:00:00Z`);
  do x.setUTCDate(x.getUTCDate() + 1); while (x.getUTCDay() === 0 || x.getUTCDay() === 6);
  return x.toISOString().slice(0, 10);
};

export class Path {
  constructor(start = 100, {from = '2024-01-01', vol = 1e6, half = 0.6} = {}) {
    this.bars = [];
    this.c = start;
    this.t = from;
    this.vol = vol;
    this.half = half;
  }

  /** `n` sessions drifting to `to`, volume `v`, high/low ±`half` around the open-close body. */
  leg(n, to, {v = this.vol, half = this.half} = {}) {
    const step = (to - this.c) / n;
    for (let k = 0; k < n; k++) {
      const o = this.c;
      const c = this.c + step;
      this.push({o, h: Math.max(o, c) + half, l: Math.min(o, c) - half, c, v});
    }
    return this;
  }

  /** One hand-made bar (o defaults to the last close). */
  bar({o = this.c, h, l, c, v = this.vol}) {
    this.push({o, h: h ?? Math.max(o, c) + this.half, l: l ?? Math.min(o, c) - this.half, c, v});
    return this;
  }

  push(b) {
    this.t = this.bars.length ? nextWeekday(this.t) : this.t;
    this.bars.push({t: this.t, ...b});
    this.c = b.c;
  }
}

/** A textbook accumulation: decline → SC → AR → ST → range → Spring → Test → SOS → LPS (→ markup when `markup`). */
export const accumulation = ({markup = false} = {}) => {
  const p = new Path(100);
  p.leg(80, 70);
  p.bar({o: 70, h: 70.4, l: 65, c: 67, v: 4.5e6}); // SC: wide, climactic, closes off the low
  p.leg(8, 73.4, {v: 1.4e6});
  p.bar({o: 73.4, h: 74, l: 73, c: 73.5, v: 1.3e6}); // AR high 74
  p.leg(10, 66.6, {v: 0.8e6});
  p.bar({o: 66.6, h: 67, l: 66, c: 66.7, v: 0.7e6}); // ST: back near the SC low on light volume
  p.leg(10, 71.5, {v: 0.8e6});
  p.leg(10, 67.5, {v: 0.8e6});
  p.leg(6, 66.2, {v: 0.8e6});
  p.bar({o: 66.2, h: 66.4, l: 63, c: 63.8, v: 1.2e6}); // Spring: closes under the SC low…
  p.bar({o: 64, h: 66.5, l: 63.9, c: 66.2, v: 1.0e6}); // …and back inside the next session
  p.leg(4, 65.2, {v: 0.6e6});
  p.bar({o: 65.2, h: 65.6, l: 63.6, c: 65.3, v: 0.5e6}); // Test: holds over the spring low on light volume
  p.leg(8, 73.5, {v: 0.9e6});
  p.bar({o: 73.5, h: 76.8, l: 73.3, c: 76.5, v: 3.0e6}); // SOS: closes over the AR high on volume
  p.leg(5, 74.2, {v: 0.6e6}); // LPS: a light pullback over the range's upper half
  p.leg(6, 77.5, {v: 0.9e6});
  if (markup) p.leg(25, 88, {v: 1.0e6});
  return p.bars;
};

/** A textbook distribution: advance → BC → AR → ST → range → UTAD → SOW → LPSY → markdown. */
export const distribution = () => {
  const p = new Path(50);
  p.leg(80, 72);
  p.bar({o: 72, h: 78, l: 71.8, c: 74, v: 4.5e6}); // BC: wide, climactic, closes off the high
  p.leg(8, 68.6, {v: 1.4e6});
  p.bar({o: 68.6, h: 69, l: 68, c: 68.5, v: 1.3e6}); // AR low 68
  p.leg(10, 76.4, {v: 0.8e6});
  p.bar({o: 76.4, h: 77, l: 76, c: 76.3, v: 0.7e6}); // ST near the BC high on light volume
  p.leg(10, 70, {v: 0.8e6});
  p.leg(8, 77.5, {v: 0.9e6});
  p.bar({o: 77.5, h: 79.5, l: 77.3, c: 79.4, v: 1.2e6}); // UTAD: closes over the BC high…
  p.bar({o: 79, h: 79.2, l: 75.8, c: 76, v: 1.1e6}); // …and back under it the next session
  p.leg(8, 69, {v: 0.9e6});
  p.bar({o: 69, h: 69.2, l: 65.8, c: 66, v: 3.0e6}); // SOW: closes under the AR low on volume
  p.leg(2, 66.3, {v: 0.8e6});
  p.leg(4, 68.2, {v: 0.6e6}); // LPSY: a weak rally that fails under the ice
  p.leg(25, 58, {v: 1.0e6}); // markdown
  return p.bars;
};

/** A clean markup: steady rise, flat volume — no climax, no range. */
export const markup = () => new Path(50).leg(160, 90).bars;
