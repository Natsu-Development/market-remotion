/**
 * Cycles — the "periodic" read (user 2026-12-02: BOTH the Wyckoff market-cycle stage per timeframe AND time cycles between
 * major lows/highs). Pure.
 *
 *   stage: {M, W, D}   = wyckoffByTf[tf].cycleStage (accumulation → markup → distribution → markdown; re-accumulation and
 *                        redistribution are pauses inside markup / markdown)
 *   time:  {M, W, D}   major pivots by a percentage zigzag (D 8%, W 15%, M 25%), the median bars between lows and between
 *                        highs, and how long the current leg has run against the median leg of its direction.
 *
 * A time cycle is a description of the past rhythm, never a forecast: the text says "nếu nhịp lặp lại" when it compares.
 */
import {median, round} from './indicators.mjs';
import {zigzag} from './enrich.mjs';
import {periodLabel, vi} from './price-action.mjs';

export const CYCLE_CONF = {
  D: {th: 0.08, bars: 500, unit: 'phiên', name: 'khung ngày'},
  W: {th: 0.15, bars: 260, unit: 'tuần', name: 'khung tuần'},
  M: {th: 0.25, bars: 180, unit: 'tháng', name: 'khung tháng'},
};

export const timeCycleOf = (bars, tf) => {
  const C = CYCLE_CONF[tf];
  const win = bars.slice(-C.bars);
  const off = bars.length - win.length;
  const piv = zigzag(win, C.th).map((p) => ({...p, i: p.i + off}));
  const conf = piv.filter((p) => !p.provisional);
  const gaps = (kind) => {
    const xs = conf.filter((p) => p.kind === kind);
    const out = [];
    for (let k = 1; k < xs.length; k++) out.push(xs[k].i - xs[k - 1].i);
    return out;
  };
  const legs = (from) => {
    const out = [];
    for (let k = 1; k < conf.length; k++) if (conf[k - 1].kind === from) out.push(conf[k].i - conf[k - 1].i);
    return out;
  };
  const lowGaps = gaps('L');
  const highGaps = gaps('H');
  const last = bars.length - 1;
  const lastPivot = conf.at(-1) ?? null;
  const kind = lastPivot ? (lastPivot.kind === 'L' ? 'up' : 'down') : null;
  const legBars = lastPivot ? last - lastPivot.i : null;
  const med = kind ? median(legs(kind === 'up' ? 'L' : 'H')) : null;
  const out = {
    threshold: C.th * 100,
    pivots: conf.slice(-8).map((p) => ({t: p.t, price: round(p.price), kind: p.kind === 'L' ? 'low' : 'high'})),
    medianLowGapBars: median(lowGaps),
    medianHighGapBars: median(highGaps),
    lowGaps: lowGaps.slice(-6), highGaps: highGaps.slice(-6),
    currentLeg: lastPivot ? {from: lastPivot.t, fromPrice: round(lastPivot.price), kind, bars: legBars, medianBars: med, vsMedian: med ? round(legBars / med, 2) : null} : null,
    unit: C.unit,
  };
  out.text = textOf(out, tf);
  return out;
};

const textOf = (c, tf) => {
  const C = CYCLE_CONF[tf];
  const T = `${C.name[0].toUpperCase()}${C.name.slice(1)}`;
  if (!c.currentLeg) return `${T}: chưa đủ đỉnh/đáy lớn (dao động ≥ ${vi(C.th * 100, 0)}%) để đo chu kỳ thời gian.`;
  const gaps = [c.medianLowGapBars != null ? `các đáy lớn cách nhau trung vị ${vi(c.medianLowGapBars, 0)} ${C.unit}` : null, c.medianHighGapBars != null ? `các đỉnh lớn ${vi(c.medianHighGapBars, 0)} ${C.unit}` : null].filter(Boolean).join(', ');
  const L = c.currentLeg;
  const leg = `nhịp ${L.kind === 'up' ? 'tăng' : 'giảm'} hiện tại từ ${L.kind === 'up' ? 'đáy' : 'đỉnh'} ${vi(L.fromPrice)} (${periodLabel(L.from, tf)}) đã kéo dài ${vi(L.bars, 0)} ${C.unit}`;
  const cmp = L.vsMedian != null ? `, bằng ${vi(L.vsMedian)} lần độ dài trung vị của các nhịp ${L.kind === 'up' ? 'tăng' : 'giảm'} trước` : '';
  return `${T}: ${gaps || 'mới có một chu kỳ'}; ${leg}${cmp}.`;
};

/** Both reads: the Wyckoff cycle stage per timeframe and the time cycles. */
export const cyclesOf = ({wyckoffByTf, bars}) => ({
  stage: {M: wyckoffByTf.M?.cycleStage ?? null, W: wyckoffByTf.W?.cycleStage ?? null, D: wyckoffByTf.D?.cycleStage ?? null},
  time: {M: timeCycleOf(bars.M, 'M'), W: timeCycleOf(bars.W, 'W'), D: timeCycleOf(bars.D, 'D')},
});
