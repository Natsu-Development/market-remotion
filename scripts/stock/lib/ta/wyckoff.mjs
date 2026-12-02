/**
 * Wyckoff read of one timeframe (M, W or D) — deterministic rules, every event with its own bar, price, close, volume and
 * a one-sentence meaning, the phases as contiguous date spans, where the stock sits today and what would confirm the next
 * phase. Pure, no I/O. stock-ta/2 (2026-12-02).
 *
 * How it reads (constants in WYCKOFF, one block per timeframe):
 *  1. CLIMAX. A Selling Climax (SC) is a local low (lowest of ±span bars) reached after a decline of ≥ priorMovePct from the
 *     highest high of the priorBars before it, with a climactic bar within the three bars before it (or the bar after):
 *     volume ≥ climaxVol × the mean of the 20 bars before it AND range ≥ climaxAtr × ATR14. A Buying Climax (BC) is the
 *     mirror after an advance. Only CLOSED bars open a range: an unfinished week/month never carries a phase-A event
 *     (PS/PSY, SC/BC, AR, ST) — a climax that has no closed AR yet is `forming`.
 *  2. RANGE. After an SC the Automatic Rally (AR) is the highest high within arMax bars (the range's top, the "creek"); the
 *     SC low is its bottom. After a BC the AR is the lowest low (the bottom, the "ice"); the BC high is its top. A range is
 *     kept when its width is between widthMin% and widthMax%.
 *  3. EVENTS inside the range, bar by bar, in the vocabulary of the range's FAMILY:
 *       accumulation family (accumulation, re-accumulation): PS SC AR ST Spring Test SOS LPS BU
 *       distribution family (distribution, redistribution):  PSY BC AR ST UT UTAD SOW LPSY
 *     A word of the other family never appears in a read. A dip under the ice that is reclaimed inside a DISTRIBUTION range
 *     is not a Spring: it is kept as `range.shakeout` and counts AGAINST the read (−0.1). A range whose break contradicts
 *     its opening climax changes family — an SC range broken down is a REdistribution, a BC range broken up a RE-accumulation
 *     — and the opening events of the other family move to `range.opening` (still printed, never mixed into `events`); a
 *     BC range's reclaimed shakeout becomes the re-accumulation's Spring.
 *  4. PHASES as contiguous spans: A = PS/PSY or the climax → ST (or AR); B = building cause until C or D; C = Spring/Test or
 *     UTAD; D = after C (or from the SOS/SOW bar) until the price leaves the range; E = from the first close ≥ exitPct%
 *     beyond the range — markup or markdown. Each event carries the phase whose span holds it.
 *  5. No climax range: a sideways box ending today (≥ minBars, ≤ boxMax%) read as an undecided range (low confidence), else
 *     the trend (markup / markdown, phase E of the last cycle) or "none". "Not enough evidence" beats a forced label.
 *  6. `now` says where the stock is on this timeframe and `now.next` what would confirm the next phase (distribution E →
 *     a new accumulation needs SC + AR); `cycleStage` places it on the cycle accumulation → markup → distribution →
 *     markdown (re-accumulation / redistribution are pauses inside markup / markdown).
 */
import {atr, priorVolumeMean, round} from './indicators.mjs';
import {alternate, labelSwings, dmy, periodLabel, vi} from './price-action.mjs';
import {swingsOf} from '../../../review/lib/symbol-review.mjs';

export const WYCKOFF = {
  D: {lookback: 250, climaxVol: 2.0, climaxAtr: 1.1, priorBars: 60, priorMovePct: 12, span: 10, arMin: 2, arMax: 25, widthMin: 5, widthMax: 30, minBars: 15, stTol: 3, springMax: 7, reclaim: 3, breakTol: 1.5, breakVol: 1.4, exitPct: 8, boxMax: 12, trendBars: 40, trendPct: 12, unit: 'phiên', yearBars: 250, swingN: 3, climaxBack: 3},
  W: {lookback: 156, climaxVol: 1.8, climaxAtr: 1.0, priorBars: 26, priorMovePct: 18, span: 6, arMin: 1, arMax: 12, widthMin: 8, widthMax: 45, minBars: 6, stTol: 4, springMax: 9, reclaim: 2, breakTol: 2, breakVol: 1.3, exitPct: 12, boxMax: 18, trendBars: 20, trendPct: 15, unit: 'tuần', yearBars: 52, swingN: 3, climaxBack: 1},
  M: {lookback: 120, climaxVol: 1.6, climaxAtr: 1.0, priorBars: 12, priorMovePct: 25, span: 4, arMin: 1, arMax: 8, widthMin: 10, widthMax: 60, minBars: 4, stTol: 5, springMax: 12, reclaim: 2, breakTol: 2.5, breakVol: 1.25, exitPct: 15, boxMax: 25, trendBars: 12, trendPct: 20, unit: 'tháng', yearBars: 12, swingN: 2, climaxBack: 1},
};

export const SCHEMATIC_VI = {
  accumulation: 'tích luỹ', distribution: 'phân phối', 're-accumulation': 'tái tích luỹ', redistribution: 'tái phân phối',
  markup: 'tăng giá (markup)', markdown: 'giảm giá (markdown)', none: 'chưa đủ dữ kiện',
};
export const CYCLE_VI = {
  accumulation: 'tích luỹ', markup: 'tăng giá (markup)', distribution: 'phân phối', markdown: 'giảm giá (markdown)',
  're-accumulation': 'tái tích luỹ', redistribution: 'tái phân phối', none: 'chưa rõ',
};
export const FAMILY = {accumulation: 'acc', 're-accumulation': 'acc', distribution: 'dist', redistribution: 'dist'};
export const WORDS = {acc: ['PS', 'SC', 'AR', 'ST', 'Spring', 'Test', 'SOS', 'LPS', 'BU'], dist: ['PSY', 'BC', 'AR', 'ST', 'UT', 'UTAD', 'SOW', 'LPSY']};

/** Short Vietnamese names (md, labels). AR reads by family: a rally in accumulation, a reaction in distribution. */
export const EVENT_VI = {
  PS: 'hỗ trợ sơ bộ', SC: 'cao trào bán', AR: 'phục hồi tự động', ST: 'kiểm tra thứ cấp', Spring: 'spring (rũ bỏ dưới đáy)',
  Test: 'kiểm tra spring', SOS: 'dấu hiệu sức mạnh', LPS: 'điểm hỗ trợ cuối', BU: 'quay lại kiểm tra (back-up)',
  PSY: 'cung sơ bộ', BC: 'cao trào mua', UT: 'upthrust', UTAD: 'upthrust sau phân phối', SOW: 'dấu hiệu suy yếu',
  LPSY: 'điểm cung cuối', 'SC?': 'có thể là cao trào bán', 'BC?': 'có thể là cao trào mua',
};
export const eventVi = (type, family) => (type === 'AR' && family === 'dist' ? 'phản ứng tự động' : EVENT_VI[type] ?? type);

/** What each event MEANS, one Vietnamese sentence (a description, never a call). */
export const EVENT_MEANING = {
  acc: {
    PS: 'Hỗ trợ sơ bộ: lực cầu lớn đầu tiên xuất hiện trong nhịp giảm, dấu hiệu đà bán bắt đầu chậm lại.',
    SC: 'Cao trào bán: bán tháo dồn dập với khối lượng lớn, phía cầu lớn bắt đầu hấp thụ lượng cung hoảng loạn.',
    AR: 'Phục hồi tự động: cung cạn sau cao trào nên giá bật lên, đỉnh của nhịp này là biên trên của vùng.',
    ST: 'Kiểm tra thứ cấp: giá quay về vùng đáy cao trào với khối lượng thấp hơn, cho thấy cung đã yếu đi.',
    Spring: 'Spring: giá xuyên đáy vùng rồi đóng cửa trở lại bên trong, rũ bỏ lượng cung cuối cùng.',
    Test: 'Kiểm tra spring: giá về gần đáy spring với khối lượng nhỏ hơn, cung không còn đáng kể.',
    SOS: 'Dấu hiệu sức mạnh: giá đóng cửa vượt biên trên của vùng, cầu đã áp đảo cung.',
    LPS: 'Điểm hỗ trợ cuối: nhịp lùi nông sau SOS với khối lượng thấp hơn nhịp phá, cung đã cạn ở vùng giá cao hơn.',
    BU: 'Quay lại kiểm tra: giá lùi về biên trên cũ và giữ được, biên cũ đổi vai thành hỗ trợ.',
  },
  dist: {
    PSY: 'Cung sơ bộ: lực cung lớn đầu tiên xuất hiện trong nhịp tăng, dấu hiệu đà mua bắt đầu chậm lại.',
    BC: 'Cao trào mua: lực mua dồn dập với khối lượng lớn, phía cung lớn bắt đầu phân phối vào lực mua đó.',
    AR: 'Phản ứng tự động: cầu cạn sau cao trào nên giá rơi xuống, đáy của nhịp này là biên dưới (ice) của vùng.',
    ST: 'Kiểm tra thứ cấp: giá quay lại vùng đỉnh cao trào với khối lượng thấp hơn, cho thấy cầu đã yếu đi.',
    UT: 'Upthrust: giá vượt đỉnh vùng rồi đóng cửa quay lại bên dưới, một cú bẫy tăng giá trong lúc vùng còn xây nền.',
    UTAD: 'Upthrust sau phân phối: cú vượt đỉnh thất bại cuối cùng, kiểm tra lực cầu trước khi giá rời vùng.',
    SOW: 'Dấu hiệu suy yếu: giá đóng cửa thủng biên dưới (ice) của vùng, cung đã áp đảo cầu.',
    LPSY: 'Điểm cung cuối: nhịp hồi yếu sau SOW với khối lượng thấp hơn nhịp phá, thất bại dưới ice.',
  },
};

/** The phase's Vietnamese name; in a range whose break flipped its family, A is named by the opening climax's family. */
export const phaseVi = (fam, phase, flipped = false) => {
  if (!fam || !phase) return '';
  if (flipped && phase === 'A') return PHASE_VI[fam === 'acc' ? 'dist' : 'acc'].A;
  if (flipped && phase === 'B') return 'xây nền, chưa rõ hướng';
  return PHASE_VI[fam][phase];
};
export const PHASE_VI = {
  acc: {A: 'dừng đà giảm', B: 'xây nền, tích luỹ nguyên nhân', C: 'kiểm tra cung (spring)', D: 'cầu chiếm ưu thế, giá tiến về biên trên', E: 'rời vùng, tăng giá'},
  dist: {A: 'dừng đà tăng', B: 'xây nền phân phối', C: 'kiểm tra cầu (upthrust)', D: 'cung chiếm ưu thế, giá tiến về biên dưới', E: 'rời vùng, giảm giá'},
};

const TF_VI = {M: 'khung tháng', W: 'khung tuần', D: 'khung ngày'};
const cap = (s) => `${s[0].toUpperCase()}${s.slice(1)}`;

const lowest = (bars, a, b) => {
  let k = a;
  for (let i = a; i <= b; i++) if (bars[i].l < bars[k].l) k = i;
  return k;
};
const highest = (bars, a, b) => {
  let k = a;
  for (let i = a; i <= b; i++) if (bars[i].h > bars[k].h) k = i;
  return k;
};

/** Volume of bar i against the mean of the 20 bars before it. */
const volRatio = (bars) => {
  const cache = new Map();
  return (i) => {
    if (!cache.has(i)) {
      const m = priorVolumeMean(bars, i, 20);
      cache.set(i, m ? bars[i].v / m : null);
    }
    return cache.get(i);
  };
};

/** Climax candidates (SC after a decline, BC after an advance) on CLOSED bars up to `upTo`, newest first. */
export const climaxesOf = (bars, P, from = 0, upTo = bars.length - 1) => {
  const last = bars.length - 1;
  const A = atr(bars, 14);
  const vr = volRatio(bars);
  const out = [];
  for (let i = Math.max(from, 1); i <= upTo; i++) {
    for (const kind of ['SC', 'BC']) {
      const a = Math.max(0, i - P.span);
      const b = Math.min(last, i + P.span);
      const ext = kind === 'SC' ? lowest(bars, a, b) : highest(bars, a, b);
      if (ext !== i) continue;
      const p0 = Math.max(0, i - P.priorBars);
      const move = kind === 'SC'
        ? (bars[i].l / bars[highest(bars, p0, i)].h - 1) * 100
        : (bars[i].h / bars[lowest(bars, p0, i)].l - 1) * 100;
      if (kind === 'SC' ? move > -P.priorMovePct : move < P.priorMovePct) continue;
      let ci = null;
      for (let j = Math.max(1, i - (P.climaxBack ?? 3)); j <= Math.min(upTo, i + 1); j++) {
        const r = vr(j);
        const range = bars[j].h - bars[j].l;
        if (r != null && r >= P.climaxVol && A[j] != null && range >= P.climaxAtr * A[j] && (ci == null || r > vr(ci))) ci = j;
      }
      if (ci == null) continue;
      out.push({kind, i, ci, t: bars[i].t, price: kind === 'SC' ? bars[i].l : bars[i].h, volumeRatio: vr(ci), priorMovePct: move, barsAfter: last - i});
    }
  }
  return out.sort((x, y) => y.i - x.i);
};

/** An event: its own bar's price, close and volume ratio; `detail` is the measured reason. */
const evOf = (bars, vr) => (type, i, price, detail) => ({
  type, i, t: bars[i].t, price: round(price), close: round(bars[i].c), volumeRatio: round(vr(i)), detail,
  ...(bars[i].partial ? {partial: true} : {}),
});

const ATR_CACHE = new WeakMap();
const atrOf = (bars) => {
  if (!ATR_CACHE.has(bars)) ATR_CACHE.set(bars, atr(bars, 14));
  return ATR_CACHE.get(bars);
};

/** After a break up (SOS) at `k`: the pullback that holds the upper half on lighter volume is the LPS (BU at the top). */
const afterBreakUp = (bars, k, top, bottom, P, vr, ev, events, exit) => {
  const last = Math.min(bars.length - 1, exit ?? k + 2 * P.arMax);
  const after = k + 1 <= last ? lowest(bars, k + 1, last) : null;
  const peak = after != null && after > k ? highest(bars, k, after) : null;
  const pulled = peak != null && bars[peak].h - bars[after].l >= Math.min(0.25 * (top - bottom), 0.5 * (atrOf(bars)[k] ?? 0));
  const gapOk = after != null && after - k >= (P.unit === 'phiên' ? 2 : 1);
  if (after != null && gapOk && pulled && after < bars.length - 1 && bars[after].l >= bottom + 0.5 * (top - bottom) && vr(after) != null && vr(after) <= Math.min(1.5, 0.9 * Math.max(1, vr(k)))) {
    const bu = Math.abs(bars[after].l / top - 1) * 100 <= P.breakTol * 2;
    events.push(ev(bu ? 'BU' : 'LPS', after, bars[after].l, `nhịp lùi sau SOS giữ trên ${vi(bottom + 0.5 * (top - bottom))} (nửa trên vùng) với KL ×${vi(vr(after))}`));
  }
};
/** After a break down (SOW) at `k`: the highest rally that fails under (or just over) the bottom on lighter volume is the LPSY. */
const afterBreakDown = (bars, k, top, bottom, P, vr, ev, events, exit) => {
  const last = Math.min(bars.length - 1, exit ?? k + 2 * P.arMax);
  if (k + 1 > last) return;
  const hi = highest(bars, k + 1, last);
  const trough = hi > k ? lowest(bars, k, hi) : null;
  const rallied = trough != null && bars[hi].h - bars[trough].l >= Math.min(0.25 * (top - bottom), 0.5 * (atrOf(bars)[k] ?? 0));
  const gapOk = hi - k >= (P.unit === 'phiên' ? 2 : 1);
  if (rallied && gapOk && hi < bars.length - 1 && bars[hi].h <= bottom * (1 + P.breakTol / 100) && vr(hi) != null && vr(hi) <= Math.min(1.5, 0.9 * Math.max(1, vr(k)))) {
    events.push(ev('LPSY', hi, bars[hi].h, `nhịp hồi sau SOW dừng ở ${vi(bars[hi].h)}, dưới ice ${vi(bottom)}, KL ×${vi(vr(hi))}`));
  }
};
const exitOf = (bars, from, test) => {
  for (let q = from; q < bars.length; q++) if (test(bars[q])) return q;
  return null;
};

/**
 * The Automatic Rally (after an SC, dir 'up') or Reaction (after a BC, dir 'down'): the END of the first leg away from the
 * climax — the first extreme at least widthMin% from it that the price then gives back by ≥ 30% of the leg (the leg is
 * over); when no leg ends within arMax bars, the farthest extreme within arMax (the old rule). Closed bars only.
 */
const arOf = (bars, ci, dir, edge, P, lastClosed) => {
  const ext = (b) => (dir === 'up' ? b.h : b.l);
  const far = (a, b) => (dir === 'up' ? a > b : a < b);
  const depth = (x) => (dir === 'up' ? (x / edge - 1) * 100 : (edge / x - 1) * 100);
  const limit = Math.min(lastClosed, ci + Math.ceil(P.arMax * 1.5));
  let run = null;
  for (let j = ci + 1; j <= limit; j++) {
    const b = bars[j];
    if (dir === 'up' ? b.l < edge * (1 - P.springMax / 100) : b.h > edge * (1 + P.springMax / 100)) break;
    if (j <= ci + P.arMax && (run == null || far(ext(b), ext(bars[run])))) { run = j; continue; }
    if (run == null || depth(ext(bars[run])) < P.widthMin) continue;
    const leg = Math.abs(ext(bars[run]) - edge);
    const back = dir === 'up' ? ext(bars[run]) - b.l : b.h - ext(bars[run]);
    if (back >= 0.3 * leg) return run;
  }
  let k = null;
  for (let j = ci + 1; j <= Math.min(lastClosed, ci + P.arMax); j++) {
    if (dir === 'up' ? bars[j].l < edge * (1 - P.springMax / 100) : bars[j].h > edge * (1 + P.springMax / 100)) break;
    if (k == null || far(ext(bars[j]), ext(bars[k]))) k = j;
  }
  return k;
};

/** A trading range opened by a Selling Climax. null when no range forms. */
const accumulationFrom = (bars, sc, P, vr, lastClosed) => {
  const last = bars.length - 1;
  const ev = evOf(bars, vr);
  const events = [];
  const bottom = bars[sc.i].l;
  // PS: the first heavy down bar of the decline before the SC that closes in its upper half — inside the decline.
  const declineTop = highest(bars, Math.max(0, sc.i - P.priorBars), sc.i);
  for (let j = Math.max(1, declineTop + 1); j < sc.i - 2; j++) {
    if (bars[j].l > bottom && bars[j].l <= bars[declineTop].h - 0.6 * (bars[declineTop].h - bottom) && vr(j) != null && vr(j) >= P.breakVol && bars[j].c < bars[j - 1].c && (bars[j].c - bars[j].l) / Math.max(1e-9, bars[j].h - bars[j].l) >= 0.5) {
      events.push(ev('PS', j, bars[j].l, `KL ×${vi(vr(j))} trong nhịp giảm, đóng cửa nửa trên cây nến`));
      break;
    }
  }
  events.push({...ev('SC', sc.i, bottom, `đáy sau nhịp giảm ${vi(Math.abs(sc.priorMovePct), 1)}%; nến cao trào ${dmy(bars[sc.ci].t)} KL ×${vi(sc.volumeRatio)} trung bình 20 ${P.unit}`), climaxT: bars[sc.ci].t, climaxVolumeRatio: round(sc.volumeRatio)});
  if (sc.i + P.arMin > lastClosed) return {family: 'acc', schematic: 'accumulation', status: 'forming', climax: sc, events, top: null, bottom};
  const ar = arOf(bars, sc.i, 'up', bottom, P, lastClosed);
  if (ar == null) return null;
  const top = bars[ar].h;
  const width = (top / bottom - 1) * 100;
  if (width < P.widthMin || width > P.widthMax) return null;
  events.push(ev('AR', ar, top, `nhịp hồi lên ${vi(top)} (+${vi(width, 1)}% từ đáy SC) — biên trên của vùng`));
  let st = null, spring = null, test = null, sos = null, fail = null;
  let j = ar + 1;
  while (j <= last) {
    const b = bars[j];
    if (b.c > top * (1 + P.breakTol / 100)) { sos = j; break; }
    if (b.c < bottom * (1 - P.breakTol / 100)) {
      let back = null;
      for (let q = j + 1; q <= Math.min(last, j + P.reclaim); q++) if (bars[q].c > bottom) { back = q; break; }
      const lo = lowest(bars, j, back ?? Math.min(last, j + P.reclaim));
      if (back != null && bars[lo].l >= bottom * (1 - P.springMax / 100)) {
        if (!spring) {
          spring = lo;
          events.push(ev('Spring', lo, bars[lo].l, `thủng đáy ${vi(bottom)} rồi đóng cửa lại trong vùng sau ${back - j} ${P.unit}`));
        } else if (!test) {
          test = lo;
          events.push(ev('Test', lo, bars[lo].l, `lại xuyên đáy ${vi(bottom)} rồi đóng cửa lại trong vùng — kiểm tra lần hai`));
        }
        j = back + 1;
        continue;
      }
      fail = {i: j, pending: back == null && j + P.reclaim > last};
      break;
    }
    if (!spring && j > ar + 1 && b.l < bottom * (1 - P.breakTol / 200) && b.c >= bottom && b.l >= bottom * (1 - P.springMax / 100)) {
      spring = j;
      events.push(ev('Spring', j, b.l, `xuyên đáy ${vi(bottom)} trong ${P.unit === 'phiên' ? 'phiên' : P.unit} rồi đóng cửa lại trên đáy`));
      j++;
      continue;
    }
    if (!st && !spring && j <= lastClosed && b.l <= bottom * (1 + P.stTol / 100) && b.l >= bottom * (1 - P.breakTol / 100) && vr(j) != null && vr(j) < sc.volumeRatio) {
      st = j;
      events.push(ev('ST', j, b.l, `về lại vùng đáy SC với KL ×${vi(vr(j))}, thấp hơn KL cao trào ×${vi(sc.volumeRatio)}`));
    } else if (spring != null && !test && j > spring && b.l >= bars[spring].l && b.l <= bars[spring].l * (1 + P.stTol / 100) && vr(j) != null && vr(j) < Math.max(1, vr(spring) ?? 1)) {
      test = j;
      events.push(ev('Test', j, b.l, `về gần đáy spring ${vi(bars[spring].l)} với KL ×${vi(vr(j))} và giữ được`));
    }
    j++;
  }
  const r = {family: 'acc', schematic: 'accumulation', climax: sc, events, top, bottom, width, ar, st, spring, test, sos: null, sow: null, exit: null, current: 'in-range'};
  if (sos != null) {
    r.sos = sos;
    events.push(ev('SOS', sos, bars[sos].c, `đóng cửa ${vi(bars[sos].c)} vượt biên trên ${vi(top)}${vr(sos) >= P.breakVol ? ` với KL ×${vi(vr(sos))}` : ` (KL ×${vi(vr(sos))}, chưa bùng nổ)`}`));
    r.exit = exitOf(bars, sos, (b) => b.c > top * (1 + P.exitPct / 100));
    afterBreakUp(bars, sos, top, bottom, P, vr, ev, events, r.exit);
    r.current = r.exit != null ? 'markup' : 'breaking-up';
    if (bars[last].c < top) r.current = 'back-in-range';
  } else if (fail) {
    // The accumulation failed: an SC range broken DOWN is a redistribution — the opening events move to `opening`.
    r.sow = fail.i;
    events.push(ev('SOW', fail.i, bars[fail.i].c, `đóng cửa ${vi(bars[fail.i].c)} thủng đáy vùng ${vi(bottom)}${vr(fail.i) >= P.breakVol ? ` với KL ×${vi(vr(fail.i))}` : ''} — vùng tích luỹ thất bại`));
    r.exit = exitOf(bars, fail.i, (b) => b.c < bottom * (1 - P.exitPct / 100));
    afterBreakDown(bars, fail.i, top, bottom, P, vr, ev, events, r.exit);
    r.flipped = true;
    r.family = 'dist';
    r.schematic = 'redistribution';
    r.current = r.exit != null ? 'markdown' : 'breaking-down';
    if (bars[last].c > bottom) r.current = 'back-in-range';
  }
  return r;
};

/** A trading range opened by a Buying Climax. null when no range forms. */
const distributionFrom = (bars, bc, P, vr, lastClosed) => {
  const last = bars.length - 1;
  const ev = evOf(bars, vr);
  const events = [];
  const top = bars[bc.i].h;
  // PSY: inside the advance (after its lowest low) and under the BC high.
  const advanceLow = lowest(bars, Math.max(0, bc.i - P.priorBars), bc.i);
  for (let j = Math.max(1, advanceLow + 1); j < bc.i - 2; j++) {
    if (bars[j].h < top && bars[j].h >= bars[advanceLow].l + 0.6 * (top - bars[advanceLow].l) && vr(j) != null && vr(j) >= P.breakVol && bars[j].c > bars[j - 1].c && (bars[j].h - bars[j].c) / Math.max(1e-9, bars[j].h - bars[j].l) >= 0.5) {
      events.push(ev('PSY', j, bars[j].h, `KL ×${vi(vr(j))} trong nhịp tăng, đóng cửa nửa dưới cây nến`));
      break;
    }
  }
  events.push({...ev('BC', bc.i, top, `đỉnh sau nhịp tăng ${vi(bc.priorMovePct, 1)}%; nến cao trào ${dmy(bars[bc.ci].t)} KL ×${vi(bc.volumeRatio)} trung bình 20 ${P.unit}`), climaxT: bars[bc.ci].t, climaxVolumeRatio: round(bc.volumeRatio)});
  if (bc.i + P.arMin > lastClosed) return {family: 'dist', schematic: 'distribution', status: 'forming', climax: bc, events, top, bottom: null};
  const ar = arOf(bars, bc.i, 'down', top, P, lastClosed);
  if (ar == null) return null;
  const bottom = bars[ar].l;
  const width = (top / bottom - 1) * 100;
  if (width < P.widthMin || width > P.widthMax) return null;
  events.push(ev('AR', ar, bottom, `nhịp giảm về ${vi(bottom)} (−${vi((1 - bottom / top) * 100, 1)}% từ đỉnh BC) — biên dưới (ice) của vùng`));
  let st = null, ut = null, utad = null, sow = null, up = null, shake = null;
  let j = ar + 1;
  while (j <= last) {
    const b = bars[j];
    if (b.c < bottom * (1 - P.breakTol / 100)) {
      let back = null;
      for (let q = j + 1; q <= Math.min(last, j + P.reclaim); q++) if (bars[q].c > bottom) { back = q; break; }
      if (back != null && !shake) {
        // Reclaimed break under the ice: NOT a Spring in a distribution read — evidence against it (range.shakeout).
        const lo = lowest(bars, j, back);
        shake = {i: lo, back};
        j = back + 1;
        continue;
      }
      sow = j;
      break;
    }
    if (b.c > top * (1 + P.breakTol / 100)) {
      let back = null;
      for (let q = j + 1; q <= Math.min(last, j + P.reclaim); q++) if (bars[q].c < top) { back = q; break; }
      const hi = highest(bars, j, back ?? Math.min(last, j + P.reclaim));
      if (back != null && bars[hi].h <= top * (1 + P.springMax / 100)) {
        if (st != null || ut != null) {
          // After the ST (or a first UT) the upthrust is THE UTAD (a later one replaces an earlier one).
          if (utad != null) events.splice(events.findIndex((e) => e.type === 'UTAD'), 1);
          utad = hi;
          events.push(ev('UTAD', hi, bars[hi].h, `vượt đỉnh ${vi(top)} lên ${vi(bars[hi].h)} rồi đóng cửa lại dưới đỉnh sau ${back - j} ${P.unit}`));
        } else {
          ut = hi;
          events.push(ev('UT', hi, bars[hi].h, `vượt đỉnh ${vi(top)} lên ${vi(bars[hi].h)} rồi đóng cửa lại dưới đỉnh sau ${back - j} ${P.unit}`));
        }
        j = back + 1;
        continue;
      }
      up = {i: j, pending: back == null && j + P.reclaim > last};
      break;
    }
    if (ut == null && utad == null && j > ar + 1 && j <= lastClosed && b.h > top * (1 + P.breakTol / 200) && b.c <= top && b.h <= top * (1 + P.springMax / 100)) {
      if (st != null) {
        utad = j;
        events.push(ev('UTAD', j, b.h, `vượt đỉnh ${vi(top)} trong ${P.unit === 'phiên' ? 'phiên' : P.unit} rồi đóng cửa lại dưới đỉnh`));
      } else {
        ut = j;
        events.push(ev('UT', j, b.h, `vượt đỉnh ${vi(top)} trong ${P.unit === 'phiên' ? 'phiên' : P.unit} rồi đóng cửa lại dưới đỉnh`));
      }
      j++;
      continue;
    }
    if (!st && ut == null && j <= lastClosed && b.h >= top * (1 - P.stTol / 100) && b.h <= top * (1 + P.breakTol / 100) && vr(j) != null && vr(j) < bc.volumeRatio) {
      st = j;
      events.push(ev('ST', j, b.h, `về lại vùng đỉnh BC với KL ×${vi(vr(j))}, thấp hơn KL cao trào ×${vi(bc.volumeRatio)}`));
    }
    j++;
  }
  const r = {family: 'dist', schematic: 'distribution', climax: bc, events, top, bottom, width, ar, st, ut, utad, shake, sos: null, sow: null, exit: null, current: 'in-range'};
  if (sow != null) {
    r.sow = sow;
    events.push(ev('SOW', sow, bars[sow].c, `đóng cửa ${vi(bars[sow].c)} thủng ice ${vi(bottom)}${vr(sow) >= P.breakVol ? ` với KL ×${vi(vr(sow))}` : ` (KL ×${vi(vr(sow))})`}`));
    r.exit = exitOf(bars, sow, (b) => b.c < bottom * (1 - P.exitPct / 100));
    afterBreakDown(bars, sow, top, bottom, P, vr, ev, events, r.exit);
    r.current = r.exit != null ? 'markdown' : 'breaking-down';
    if (bars[last].c > bottom) r.current = 'back-in-range';
  } else if (up) {
    // A BC range broken UP is a re-accumulation: its shakeout becomes the Spring, the opening events move to `opening`.
    r.sos = up.i;
    if (shake) {
      events.push(ev('Spring', shake.i, bars[shake.i].l, `thủng ice ${vi(bottom)} rồi đóng cửa lại trong vùng`));
      r.spring = shake.i;
      r.shake = null;
    }
    events.push(ev('SOS', up.i, bars[up.i].c, `đóng cửa ${vi(bars[up.i].c)} vượt đỉnh vùng ${vi(top)}${vr(up.i) >= P.breakVol ? ` với KL ×${vi(vr(up.i))}` : ''} — cầu hấp thụ hết cung`));
    r.exit = exitOf(bars, up.i, (b) => b.c > top * (1 + P.exitPct / 100));
    afterBreakUp(bars, up.i, top, bottom, P, vr, ev, events, r.exit);
    r.flipped = true;
    r.family = 'acc';
    r.schematic = 're-accumulation';
    r.current = r.exit != null ? 'markup' : 'breaking-up';
    if (bars[last].c < top) r.current = 'back-in-range';
  }
  return r;
};

/**
 * Phase spans of a range (indices, inclusive), contiguous from its first event to `endI`, and the phase each event
 * falls in. Accumulation: A → ST/AR, B, C = Spring…Test, D = after C (or from the SOS), E = from the exit. Distribution:
 * the same with UTAD for C and SOW for D.
 */
const phaseSpans = (r, bars, P, endI) => {
  const a0 = Math.min(...r.events.map((e) => e.i), r.climax.i);
  let a1 = r.st != null && r.st > r.ar ? r.st : r.ar;
  const spans = [];
  const push = (phase, from, to) => {
    if (from == null || to == null || to < from) return;
    const prev = spans.at(-1);
    if (prev && prev.phase === phase) { prev.to = to; return; }
    spans.push({phase, fromI: from, toI: to});
  };
  const brk = r.family === 'acc' ? r.sos : r.sow;
  // C: accumulation family — Spring … Test (the re-accumulation's Spring is the old shakeout); distribution — the UTAD.
  let c0 = null;
  let c1 = null;
  if (r.family === 'acc' && r.spring != null && !(r.flipped && r.schematic === 'redistribution')) {
    c0 = r.spring;
    c1 = r.test != null && r.test > r.spring ? r.test : r.spring;
  }
  if (r.family === 'dist' && !r.flipped && r.utad != null) { c0 = r.utad; c1 = r.utad; }
  // D starts after C when the break came (or, in accumulation, when the price already works the upper part after a Test).
  let d0 = null;
  if (brk != null) d0 = c1 != null && c1 < brk ? c1 + 1 : brk;
  else if (c1 != null && r.family === 'acc' && r.test != null && bars[endI].c > r.bottom + 0.6 * (r.top - r.bottom)) d0 = c1 + 1;
  const e0 = r.exit != null ? Math.max(r.exit, (d0 ?? r.exit)) : null;
  const end = endI;
  if (c0 == null && d0 == null && r.st == null && end - r.ar < Math.ceil(P.minBars / 2)) a1 = end;
  push('A', a0, Math.min(a1, end));
  const afterA = Math.min(a1, end) + 1;
  if (c0 != null) {
    push('B', afterA, c0 - 1);
    push('C', Math.max(c0, afterA), d0 != null ? d0 - 1 : (e0 != null ? e0 - 1 : end));
    if (d0 != null) push('D', d0, e0 != null ? e0 - 1 : end);
  } else if (d0 != null) {
    push('B', afterA, d0 - 1);
    push('D', Math.max(d0, afterA), e0 != null ? e0 - 1 : end);
  } else {
    push('B', afterA, e0 != null ? e0 - 1 : end);
  }
  if (e0 != null) push('E', e0, end);
  // A break that did not hold (no exit, the close back inside the range): the range goes on — phase B from the re-entry.
  if (brk != null && r.exit == null && r.current === 'back-in-range') {
    let re = null;
    for (let q = brk + 1; q <= end; q++) if (r.family === 'acc' ? bars[q].c < r.top : bars[q].c > r.bottom) { re = q; break; }
    if (re != null) {
      while (spans.length && spans.at(-1).fromI >= re) spans.pop();
      if (spans.length) spans.at(-1).toI = re - 1;
      push('B', re, end);
      r.reentry = re;
    }
  }
  // Contiguity: each span starts the bar after the previous one ends.
  for (let k = 1; k < spans.length; k++) spans[k].fromI = spans[k - 1].toI + 1;
  const out = spans.filter((s) => s.toI >= s.fromI);
  for (const e of r.events) e.phase = (out.find((s) => e.i >= s.fromI && e.i <= s.toI) ?? out.at(-1) ?? {phase: null}).phase;
  return out;
};

/** A sideways box ending at the last bar (no climax): the longest run of ≥ minBars bars whose high/low stay within boxMax%. */
const boxOf = (bars, P) => {
  const last = bars.length - 1;
  let hi = bars[last].h;
  let lo = bars[last].l;
  let start = last;
  for (let i = last - 1; i >= 0; i--) {
    const h = Math.max(hi, bars[i].h);
    const l = Math.min(lo, bars[i].l);
    if ((h / l - 1) * 100 > P.boxMax) break;
    hi = h; lo = l; start = i;
  }
  if (last - start + 1 < P.minBars) return null;
  // Sideways, not a slow trend: the price must swing between the box's upper and lower quarters at least twice.
  const q = (hi - lo) / 4;
  let zone = null;
  let visits = 0;
  for (let i = start; i <= last; i++) {
    const z = bars[i].h >= hi - q ? 'top' : bars[i].l <= lo + q ? 'bottom' : null;
    if (z && z !== zone) { visits++; zone = z; }
  }
  if (visits < 3) return null;
  return {start, top: hi, bottom: lo, width: (hi / lo - 1) * 100, bars: last - start + 1, visits};
};

/** Trend over the last trendBars: markup / markdown / none, with the swing labels behind it. */
const trendOf = (bars, P, swingN) => {
  const last = bars.length - 1;
  const a = Math.max(0, last - P.trendBars);
  const move = (bars[last].c / bars[a].c - 1) * 100;
  const seq = labelSwings(alternate(swingsOf(bars.slice(Math.max(0, last - P.lookback)), swingN)), 0.005);
  const H = seq.filter((p) => p.kind === 'H').slice(-2);
  const L = seq.filter((p) => p.kind === 'L').slice(-2);
  const lh = H.length === 2 && H[1].label === 'LH';
  const ll = L.length === 2 && L[1].label === 'LL';
  const hh = H.length === 2 && H[1].label === 'HH';
  const hl = L.length === 2 && L[1].label === 'HL';
  const n = Math.min(P.trendBars, last + 1);
  const avg = bars.slice(last - n + 1).reduce((s2, b) => s2 + b.c, 0) / n;
  const noSwings = H.length < 2 && L.length < 2;
  const kind = move <= -P.trendPct && (lh || ll || (noSwings && bars[last].c < avg)) ? 'markdown'
    : move >= P.trendPct && (hh || hl || (noSwings && bars[last].c > avg)) ? 'markup' : 'none';
  return {kind, move, lastHigh: seq.filter((p) => p.kind === 'H').at(-1) ?? null, lastLow: seq.filter((p) => p.kind === 'L').at(-1) ?? null, fromT: bars[a].t, fromI: a};
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const confidenceOf = (r, P, endedLongAgo) => {
  let conf = 0.3;
  const has = (t) => r.events.some((e) => e.type === t);
  if ((r.climax.volumeRatio ?? 0) >= P.climaxVol * 1.25 && !r.flipped) conf += 0.1;
  if (r.family === 'acc') {
    if (has('ST')) conf += 0.15;
    if (has('Spring')) conf += 0.15;
    if (has('Test')) conf += 0.05;
  } else {
    if (has('ST')) conf += 0.15;
    if (has('UTAD') || has('UT')) conf += 0.15;
    if (r.shake) conf -= 0.1;
  }
  const brk = r.events.find((e) => e.type === 'SOS' || e.type === 'SOW');
  if (brk) conf += brk.volumeRatio >= P.breakVol ? 0.15 : 0.05;
  if (has('LPS') || has('LPSY') || has('BU')) conf += 0.05;
  if (endedLongAgo) conf -= 0.1;
  return round(clamp(conf, 0.1, 0.9), 2);
};

/** One range → the contract's object (events with phases and meanings, phase spans as dates, opening events of a flip). */
const rangeOut = (r, bars, P, endI) => {
  const spans = phaseSpans(r, bars, P, endI);
  const famWords = WORDS[r.family];
  const keep = [];
  const opening = [];
  for (const e of r.events) (famWords.includes(e.type) && !(r.flipped && isOpening(e, r)) ? keep : opening).push(e);
  const strip = ({i: _i, ...e}) => e;
  const fam = (e) => (WORDS.acc.includes(e.type) && !WORDS.dist.includes(e.type) ? 'acc' : WORDS.dist.includes(e.type) && !WORDS.acc.includes(e.type) ? 'dist' : r.flipped ? (r.family === 'acc' ? 'dist' : 'acc') : r.family);
  const withNote = (e, family) => ({...strip(e), note: EVENT_MEANING[family][e.type] ?? e.detail});
  return {
    spans,
    events: keep.map((e) => withNote(e, r.family)),
    opening: opening.map((e) => withNote(e, fam(e))),
  };
};
/** In a flipped range, the events before the break belong to the opening (the other family's words). */
const isOpening = (e, r) => {
  const brk = r.family === 'acc' ? r.sos : r.sow;
  if (r.family === 'acc' && e.type === 'Spring') return false; // the re-accumulation's Spring (the old shakeout)
  return brk != null && e.i < brk;
};

/**
 * The Wyckoff read of `bars` (oldest first) on timeframe `tf` ('M' | 'W' | 'D'). Returns the contract's object plus
 * `ranges` (every other range found, newest first) and `forming` (a climax too recent to have a closed AR).
 */
export const wyckoffOf = (bars, tf, {swingN} = {}) => {
  const P = WYCKOFF[tf];
  if (!P) throw new Error(`Wyckoff reads M, W or D, not ${tf}`);
  const last = bars.length - 1;
  const lastClosed = bars[last].partial ? last - 1 : last;
  const vr = volRatio(bars);
  const from = Math.max(0, bars.length - P.lookback);
  const climaxes = climaxesOf(bars, P, from, lastClosed);
  const ranges = [];
  let forming = null;
  for (const c of climaxes) {
    const r = c.kind === 'SC' ? accumulationFrom(bars, c, P, vr, lastClosed) : distributionFrom(bars, c, P, vr, lastClosed);
    if (!r) continue;
    if (r.status === 'forming') { if (!forming && !ranges.length) forming = r; continue; }
    if (ranges.some((x) => Math.abs(c.i - x.climax.i) <= P.span)) continue;
    ranges.push(r);
    if (ranges.length >= 4) break;
  }
  const trend = trendOf(bars, P, swingN ?? P.swingN);
  // A range left one way and later crossed back through its OTHER side is history.
  for (const r of ranges) {
    const brk = r.sos ?? r.sow;
    if (brk == null) continue;
    const side = r.sos != null ? 'up' : 'down';
    for (let q = brk + 1; q <= last; q++) {
      const back = side === 'up' ? bars[q].c < r.bottom * (1 - P.breakTol / 100) : bars[q].c > r.top * (1 + P.breakTol / 100);
      if (back) { r.invalidated = {t: bars[q].t, price: round(bars[q].c), i: q}; break; }
    }
  }
  // A climax whose climactic bar IS the bar that broke an older range is that range's SOS/SOW seen again.
  for (const r of ranges) {
    if (ranges.some((x) => x !== r && x.climax.i < r.climax.i && (x.sos ?? x.sow) != null && Math.abs(r.climax.ci - (x.sos ?? x.sow)) <= 3)) r.echo = true;
  }
  const live = ranges.filter((r) => !r.invalidated && !r.echo);
  // A newer climax inside an older, wider range (before that range broke) is an event inside it: the older range leads.
  let primary = live[0] ?? null;
  if (primary) {
    const containers = live.slice(1).filter((x) => x.climax.i < primary.climax.i && primary.climax.i <= ((x.sos ?? x.sow) ?? last) && x.width >= primary.width);
    if (containers.length) {
      const inner = primary;
      primary = containers.at(-1);
      primary.inner = {schematic: inner.schematic, from: inner.climax.t, high: round(inner.top), low: round(inner.bottom)};
    }
  }
  // Context: a BC range more than 10% under the year's high is a REdistribution (a rally inside a decline); an SC range more
  // than 10% over the year's low is a RE-accumulation (a dip inside an advance).
  for (const r of ranges) {
    if (r.flipped) continue;
    const yr = Math.max(0, r.climax.i - P.yearBars);
    if (r.schematic === 'distribution' && bars[r.climax.i].h < bars[highest(bars, yr, r.climax.i)].h * 0.9) r.schematic = 'redistribution';
    if (r.schematic === 'accumulation' && bars[r.climax.i].l > bars[lowest(bars, yr, r.climax.i)].l * 1.1) r.schematic = 're-accumulation';
  }
  // A range left long ago (phase E, exit more than trendBars back) whose trend is not today's trend is history.
  if (primary && primary.exit != null && last - primary.exit > P.trendBars && trend.kind !== primary.current) {
    primary.stale = true;
    primary = null;
  }
  let read;
  if (primary) {
    const r = primary;
    const out = rangeOut(r, bars, P, last);
    const endedLongAgo = r.exit != null && last - r.exit > P.trendBars;
    const phase = out.spans.at(-1)?.phase ?? null;
    read = {
      schematic: r.schematic,
      phase,
      current: r.current,
      range: {
        from: r.climax.t, to: bars[r.exit ?? last].t,
        high: round(r.top), low: round(r.bottom), widthPercent: round(r.width, 1),
        creek: r.family === 'acc' ? round(r.top) : null,
        ice: r.family === 'dist' ? round(r.bottom) : null,
        bars: (r.exit ?? last) - r.climax.i + 1,
        ...(r.shake ? {shakeout: {t: bars[r.shake.i].t, price: round(bars[r.shake.i].l), note: `Giá thủng ice ${vi(r.bottom)} xuống ${vi(bars[r.shake.i].l)} rồi đóng cửa trở lại trong vùng — bằng chứng ngược với phân phối, làm giảm độ tin cậy.`}} : {}),
        ...(out.opening.length ? {opening: out.opening, openingNote: r.schematic === 'redistribution' ? 'Vùng mở bởi cao trào bán (SC) nhưng thủng đáy: tích luỹ thất bại, đọc lại thành tái phân phối.' : 'Vùng mở bởi cao trào mua (BC) nhưng vượt đỉnh: phân phối thất bại, đọc lại thành tái tích luỹ.'} : {}),
      },
      events: out.events,
      phases: out.spans.map((s) => ({phase: s.phase, from: bars[s.fromI].t, to: bars[s.toI].t, bars: s.toI - s.fromI + 1})),
      confidence: confidenceOf(r, P, endedLongAgo),
      ...(r.flipped ? {flipped: true} : {}),
      ...(r.inner ? {inner: r.inner} : {}),
    };
  } else {
    const box = boxOf(bars, P);
    if (box) {
      const lead = Math.max(0, box.start - P.priorBars);
      const into = (bars[box.start].c / bars[lead].c - 1) * 100;
      const schematic = into >= P.priorMovePct ? 're-accumulation' : into <= -P.priorMovePct ? 'accumulation' : 'none';
      read = {
        schematic, phase: schematic === 'none' ? null : 'B', current: 'in-range',
        range: {from: bars[box.start].t, to: bars[last].t, high: round(box.top), low: round(box.bottom), widthPercent: round(box.width, 1), creek: null, ice: null, bars: box.bars},
        events: [], phases: schematic === 'none' ? [] : [{phase: 'B', from: bars[box.start].t, to: bars[last].t, bars: box.bars}],
        confidence: schematic === 'none' ? 0.15 : 0.25,
        box: true, intoPercent: round(into, 1),
      };
    } else {
      const kind = trend.kind;
      read = {
        schematic: kind === 'none' ? 'none' : kind, phase: kind === 'none' ? null : 'E', current: kind === 'none' ? 'none' : kind,
        range: null, events: [], phases: kind === 'none' ? [] : [{phase: 'E', from: bars[trend.fromI].t, to: bars[last].t, bars: last - trend.fromI + 1}],
        confidence: kind === 'none' ? 0.1 : 0.5,
      };
    }
  }
  if (forming) {
    const e = forming.events.find((x) => x.type === 'SC' || x.type === 'BC');
    read.forming = {type: `${e.type}?`, t: e.t, price: e.price, close: e.close, volumeRatio: e.volumeRatio, climaxT: e.climaxT, climaxVolumeRatio: e.climaxVolumeRatio,
      note: `${e.type === 'SC' ? 'Có thể là cao trào bán' : 'Có thể là cao trào mua'} ${periodLabel(e.t, tf)} tại ${vi(e.price)} — chưa có nhịp ${e.type === 'SC' ? 'phục hồi' : 'phản ứng'} tự động (AR) trên nến đã đóng nên chưa xác nhận.`};
  }
  read.trend = {kind: trend.kind, movePercent: round(trend.move, 1), from: trend.fromT, bars: P.trendBars};
  read.tf = tf;
  read.cycleStage = cycleStageOf(read);
  read.why = whyOf(read, P, tf);
  read.invalidation = invalidationOf(read, trend, bars);
  read.now = nowOf(read, P, tf, trend);
  read.ranges = ranges.filter((r) => r !== primary).map((r) => {
    const end = r.invalidated?.i ?? last;
    const out = rangeOut(r, bars, P, end);
    return {
      schematic: r.schematic, phase: out.spans.at(-1)?.phase ?? null,
      from: bars[out.spans[0]?.fromI ?? r.climax.i].t, to: r.exit != null ? bars[r.exit].t : (r.sos ?? r.sow) != null ? bars[r.sos ?? r.sow].t : bars[last].t,
      high: round(r.top), low: round(r.bottom),
      events: out.events.map((e) => `${e.type} ${periodLabel(e.t, tf)} ${vi(e.price)}`),
      ...(out.opening.length ? {opening: out.opening.map((e) => `${e.type} ${periodLabel(e.t, tf)} ${vi(e.price)}`)} : {}),
      ...(r.invalidated ? {invalidated: {t: r.invalidated.t, price: r.invalidated.price}} : {}),
      ...(r.echo ? {echoOfOlderBreak: true} : {}), ...(r.stale ? {stale: true} : {}),
    };
  });
  return read;
};

/** Where on the cycle accumulation → markup → distribution → markdown the read sits. */
export const cycleStageOf = (w) => {
  if (w.schematic === 'markup' || w.schematic === 'markdown') return w.schematic;
  if (w.schematic === 'none') return 'none';
  const fam = FAMILY[w.schematic];
  if (w.phase === 'E') return fam === 'acc' ? 'markup' : 'markdown';
  return w.schematic;
};

/** The phase span that holds the last bar, and the one before it. */
const sinceOf = (w) => w.phases?.at(-1)?.from ?? w.range?.from ?? w.trend?.from ?? null;

const nowOf = (w, P, tf, trend) => {
  const T = TF_VI[tf];
  const fam = FAMILY[w.schematic];
  const lo = w.range?.low;
  const hi = w.range?.high;
  const sinceT = sinceOf(w);
  let text;
  let next = null;
  if (w.range && !w.box) {
    const where = `${cap(T)}: vùng ${SCHEMATIC_VI[w.schematic]} ${vi(lo)}–${vi(hi)} từ ${periodLabel(w.range.from, tf)}`;
    const ph = w.phase;
    if (ph === 'E') {
      text = `${where}, giá đã rời vùng — pha E, ${fam === 'acc' ? 'đang tăng giá (markup)' : 'đang giảm giá (markdown)'} từ ${periodLabel(sinceT, tf)}.`;
      next = fam === 'acc'
        ? {event: 'PSY', level: null, text: 'Chu kỳ tiếp theo là phân phối: cần cung sơ bộ (PSY) rồi cao trào mua (BC) với khối lượng lớn mới mở vùng phân phối.'}
        : {event: 'SC', level: null, text: 'Chu kỳ tiếp theo là tích luỹ: cần cao trào bán (SC) với khối lượng lớn rồi nhịp phục hồi tự động (AR) mới mở vùng tích luỹ.'};
    } else {
      const failed = w.current === 'back-in-range' && (w.events ?? []).find((e) => e.type === (fam === 'acc' ? 'SOS' : 'SOW'));
      text = `${where}, đang ở pha ${ph} (${phaseVi(fam, ph, w.flipped)}) từ ${periodLabel(sinceT, tf)}${failed ? ` — ${failed.type} ${periodLabel(failed.t, tf)} không giữ được, giá đóng cửa lại trong vùng` : ''}.`;
      const exitUp = round(hi * (1 + P.exitPct / 100));
      const exitDown = round(lo * (1 - P.exitPct / 100));
      if (fam === 'acc') {
        next = ph === 'A' ? {event: 'ST', level: lo, text: `Pha B bắt đầu khi giá kiểm tra lại vùng đáy ${vi(lo)} (ST) với khối lượng thấp hơn cao trào và giữ được.`}
          : ph === 'B' ? {event: 'Spring', level: lo, text: `Pha C cần một cú Spring: xuyên đáy ${vi(lo)} rồi đóng cửa trở lại trong vùng; đóng cửa vượt ${vi(hi)} (SOS) thì sang thẳng pha D.`}
            : ph === 'C' ? {event: 'SOS', level: hi, text: `Pha D cần dấu hiệu sức mạnh (SOS): đóng cửa vượt biên trên ${vi(hi)}, tốt hơn khi khối lượng tăng.`}
              : {event: 'LPS', level: exitUp, text: `Pha E khi giá rời hẳn vùng: đóng cửa trên ${vi(exitUp)} sau nhịp lùi giữ trên ${vi(hi)} (LPS/BU); đóng cửa lại dưới ${vi(hi)} là quay về vùng.`};
      } else {
        next = ph === 'A' ? {event: 'ST', level: hi, text: `Pha B bắt đầu khi giá kiểm tra lại vùng đỉnh ${vi(hi)} (ST) với khối lượng thấp hơn cao trào.`}
          : ph === 'B' ? {event: 'UTAD', level: hi, text: `Pha C cần một cú UTAD: vượt ${vi(hi)} rồi đóng cửa quay lại dưới; đóng cửa thủng ice ${vi(lo)} (SOW) thì sang thẳng pha D.`}
            : ph === 'C' ? {event: 'SOW', level: lo, text: `Pha D cần dấu hiệu suy yếu (SOW): đóng cửa thủng ice ${vi(lo)}.`}
              : {event: 'LPSY', level: exitDown, text: `Pha E khi giá rời hẳn vùng: đóng cửa dưới ${vi(exitDown)} sau nhịp hồi yếu dưới ${vi(lo)} (LPSY); đóng cửa lại trên ${vi(lo)} là quay về vùng.`};
      }
    }
  } else if (w.range && w.box) {
    text = `${cap(T)}: giá đi ngang trong biên ${vi(lo)}–${vi(hi)} ${w.range.bars} ${P.unit} từ ${periodLabel(w.range.from, tf)}, không có cao trào khối lượng — ${w.schematic === 'none' ? 'chưa gọi tên được vùng' : `nghiêng về ${SCHEMATIC_VI[w.schematic]}, pha B`}.`;
    next = {event: 'SOS', level: hi, text: `Đóng cửa vượt ${vi(hi)} hay thủng ${vi(lo)} sẽ gọi tên vùng theo hướng phá.`};
  } else if (w.schematic === 'markdown' || w.schematic === 'markup') {
    const down = w.schematic === 'markdown';
    text = `${cap(T)}: không có vùng giao dịch Wyckoff đang chạy; giá ${down ? 'giảm' : 'tăng'} ${vi(Math.abs(trend.move), 1)}% trong ${P.trendBars} ${P.unit} — ${down ? 'giảm giá (markdown)' : 'tăng giá (markup)'}, pha E của chu kỳ trước.`;
    next = down
      ? {event: 'SC', level: null, text: 'Muốn mở vùng tích luỹ mới cần cao trào bán (SC) với khối lượng lớn rồi nhịp phục hồi tự động (AR).'}
      : {event: 'PSY', level: null, text: 'Muốn mở vùng phân phối cần cung sơ bộ (PSY) rồi cao trào mua (BC) với khối lượng lớn.'};
  } else {
    text = `${cap(T)}: chưa đủ dữ kiện Wyckoff — không có cao trào khối lượng hay vùng giao dịch rõ, giá chưa có xu hướng.`;
  }
  if (w.forming) {
    const sc = w.forming.type === 'SC?';
    text += ` Gần đây: ${w.forming.type} ${periodLabel(w.forming.t, tf)} tại ${vi(w.forming.price)}, chưa có AR trên nến đã đóng.`;
    next = {event: 'AR', level: w.forming.price, text: `${sc ? 'Cao trào bán' : 'Cao trào mua'} ${periodLabel(w.forming.t, tf)} cần nhịp ${sc ? 'phục hồi' : 'phản ứng'} tự động (AR) trên nến đã đóng và giá ${sc ? 'giữ trên' : 'giữ dưới'} ${vi(w.forming.price)} để mở vùng ${sc ? 'tích luỹ' : 'phân phối'} (pha A).`};
  }
  return {schematic: w.schematic, phase: w.phase, sinceT, text, next};
};

const whyOf = (w, P, tf) => {
  const T = cap(TF_VI[tf]);
  const ev = (w.events ?? []).map((e) => `${e.type} ${periodLabel(e.t, tf)} (${vi(e.price)}${e.volumeRatio != null ? `, KL ×${vi(e.volumeRatio)}` : ''})`).join(', ');
  const forming = w.forming ? ` Gần đây: ${w.forming.type} ${periodLabel(w.forming.t, tf)} ${vi(w.forming.price)} — chưa xác nhận.` : '';
  if (w.range && !w.box) {
    const fam = FAMILY[w.schematic];
    const phaseVi = w.phase === 'E' ? `pha E — giá đã rời vùng, ${fam === 'acc' ? 'đang tăng giá' : 'đang giảm giá'}` : `pha ${w.phase}`;
    const opening = w.range.opening ? ` ${w.range.openingNote}` : '';
    return `${T}: vùng giao dịch ${vi(w.range.low)}–${vi(w.range.high)} từ ${periodLabel(w.range.from, tf)}, ${SCHEMATIC_VI[w.schematic]}, ${phaseVi}. Sự kiện: ${ev || '—'}.${opening}${forming}`;
  }
  if (w.range && w.box) {
    return `${T}: giá đi ngang trong biên ${vi(w.range.low)}–${vi(w.range.high)} ${w.range.bars} ${P.unit}, không có cao trào khối lượng — ${w.schematic === 'none' ? 'chưa đủ dữ kiện để gọi tên' : `nghiêng về ${SCHEMATIC_VI[w.schematic]} (độ tin cậy thấp)`}.${forming}`;
  }
  const t = w.trend;
  if (w.schematic === 'markdown' || w.schematic === 'markup') {
    return `${T}: không có vùng giao dịch Wyckoff nào trong ${P.lookback} ${P.unit} gần nhất; giá ${t.movePercent < 0 ? 'giảm' : 'tăng'} ${vi(Math.abs(t.movePercent), 1)}% trong ${t.bars} ${P.unit} với cấu trúc ${t.movePercent < 0 ? 'đỉnh và đáy thấp dần' : 'đỉnh và đáy cao dần'} — ${SCHEMATIC_VI[w.schematic]}.${forming}`;
  }
  return `${T}: chưa đủ dữ kiện Wyckoff (không có cao trào khối lượng hay vùng giao dịch rõ).${forming}`;
};

const invalidationOf = (w, trend, bars) => {
  const ev = (t) => (w.events ?? []).find((e) => e.type === t);
  const last = bars.at(-1);
  if (w.range && !w.box) {
    const {high, low} = w.range;
    const fam = FAMILY[w.schematic];
    if (fam === 'acc' && w.phase !== 'E') {
      const p = ev('Spring')?.price ?? low;
      return {price: round(p), why: `Đóng cửa dưới ${vi(p)} — đáy của vùng ${SCHEMATIC_VI[w.schematic]} bị phá, đọc ${SCHEMATIC_VI[w.schematic]} không còn đúng.`};
    }
    if (fam === 'acc' && w.phase === 'E') {
      return {price: round(high), why: `Đóng cửa lại dưới ${vi(high)} — giá quay vào vùng giao dịch, nhịp tăng giá bị nghi ngờ.`};
    }
    if (fam === 'dist' && w.phase !== 'E' && w.phase !== 'D') {
      const p = ev('UTAD')?.price ?? ev('UT')?.price ?? high;
      return {price: round(p), why: `Đóng cửa trên ${vi(p)} — cầu hấp thụ hết cung, không còn là ${SCHEMATIC_VI[w.schematic]}.`};
    }
    return {price: round(low), why: `Đóng cửa trở lại trên ${vi(low)} (ice của vùng) — SOW thất bại, nhịp giảm giá bị vô hiệu.`};
  }
  if (w.range && w.box) {
    return {price: round(w.range.low), why: `Đóng cửa dưới ${vi(w.range.low)} hoặc trên ${vi(w.range.high)} — giá rời biên đi ngang, vùng sẽ được gọi tên theo hướng phá.`};
  }
  if (w.schematic === 'markdown' && trend.lastHigh) {
    return {price: round(trend.lastHigh.price), why: `Đóng cửa trên đỉnh dao động gần nhất ${vi(trend.lastHigh.price)} (${dmy(trend.lastHigh.t)}) — chuỗi đỉnh thấp dần bị phá.`};
  }
  if (w.schematic === 'markup' && trend.lastLow) {
    return {price: round(trend.lastLow.price), why: `Đóng cửa dưới đáy dao động gần nhất ${vi(trend.lastLow.price)} (${dmy(trend.lastLow.t)}) — chuỗi đáy cao dần bị phá.`};
  }
  return {price: round(last.c), why: 'Chưa có mốc vô hiệu vì chưa có cấu trúc Wyckoff rõ.'};
};
