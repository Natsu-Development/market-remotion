/**
 * Wyckoff read of one timeframe (W or D) — deterministic rules, every event with its bar, price, volume and a reason, so a
 * reader can check each label against the chart. Pure, no I/O.
 *
 * How it reads (constants in WYCKOFF, one block per timeframe):
 *  1. CLIMAX. A Selling Climax (SC) is a local low (lowest of ±span bars) reached after a decline of ≥ priorMovePct from the
 *     highest high of the priorBars before it, with a climactic bar within the three bars before it (or the bar after):
 *     volume ≥ climaxVol × the mean of the 20 bars before it AND range ≥ climaxAtr × ATR14. A Buying Climax (BC) is the
 *     mirror after an advance.
 *  2. RANGE. After an SC the Automatic Rally (AR) is the highest high within arMax bars (the range's top, the "creek"); the
 *     SC low is its bottom. After a BC the AR is the lowest low (the bottom, the "ice"); the BC high is the top. A range is
 *     kept when its width is between widthMin% and widthMax%.
 *  3. EVENTS inside the range, bar by bar:
 *       accumulation  ST = a low within stTol% of the bottom on less volume than the SC · Spring = a low under the bottom
 *                     (≤ springMax%) that closes back inside within `reclaim` bars · Test = a lighter-volume low near the
 *                     spring that holds it · SOS = a close above the top by breakTol% (JAC) · LPS = the pullback after
 *                     the SOS that holds the range's upper half on lighter volume (BU when it comes back to the top) ·
 *                     a close under the bottom by breakTol% that is not reclaimed = the range failed (SOW → markdown).
 *       distribution  ST = a high within stTol% of the top on less volume than the BC · UT (before the ST) / UTAD (after) =
 *                     a high over the top that closes back inside within `reclaim` bars · SOW = a close under the bottom by
 *                     breakTol% · LPSY = the rally after the SOW that fails under the bottom on lighter volume · a close
 *                     over the top that holds = re-accumulation (SOS).
 *  4. PHASE. A = climax and AR only; B = after the ST, building cause; C = spring / UTAD; D = SOS / SOW (the range is being
 *     left); E = the price left the range by ≥ exitPct% — markup or markdown.
 *  5. No climax range in the lookback: a plain sideways box ending today (≥ minBars, width ≤ boxMax%) is read as an
 *     undecided range, labelled by the trend that led into it (low confidence); else the trend itself (markup / markdown)
 *     or "none". "None / not enough evidence" is preferred over a forced label.
 */
import {atr, priorVolumeMean, round} from './indicators.mjs';
import {alternate, labelSwings, dmy, vi} from './price-action.mjs';
import {swingsOf} from '../../../review/lib/symbol-review.mjs';

export const WYCKOFF = {
  D: {lookback: 250, climaxVol: 2.0, climaxAtr: 1.1, priorBars: 60, priorMovePct: 12, span: 10, arMin: 2, arMax: 25, widthMin: 5, widthMax: 30, minBars: 15, stTol: 3, springMax: 7, reclaim: 3, breakTol: 1.5, breakVol: 1.4, exitPct: 8, boxMax: 12, trendBars: 40, trendPct: 12, unit: 'phiên'},
  W: {lookback: 156, climaxVol: 1.8, climaxAtr: 1.0, priorBars: 26, priorMovePct: 18, span: 6, arMin: 1, arMax: 12, widthMin: 8, widthMax: 45, minBars: 6, stTol: 4, springMax: 9, reclaim: 2, breakTol: 2, breakVol: 1.3, exitPct: 12, boxMax: 18, trendBars: 20, trendPct: 15, unit: 'tuần'},
};

export const SCHEMATIC_VI = {
  accumulation: 'tích luỹ', distribution: 'phân phối', 're-accumulation': 'tái tích luỹ', redistribution: 'tái phân phối',
  markup: 'markup (đẩy giá)', markdown: 'markdown (đạp giá)', none: 'chưa đủ dữ kiện',
};
export const EVENT_VI = {
  PS: 'hỗ trợ sơ bộ', SC: 'cao trào bán', AR: 'phục hồi tự động', ST: 'kiểm tra thứ cấp', Spring: 'spring (rũ bỏ dưới đáy)',
  Test: 'kiểm tra spring', SOS: 'dấu hiệu sức mạnh', LPS: 'điểm hỗ trợ cuối', BU: 'quay lại kiểm tra (back-up)',
  PSY: 'cung sơ bộ', BC: 'cao trào mua', UT: 'upthrust', UTAD: 'upthrust sau phân phối', SOW: 'dấu hiệu suy yếu',
  LPSY: 'điểm cung cuối', 'SC?': 'có thể là cao trào bán', 'BC?': 'có thể là cao trào mua',
};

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

/** Climax candidates (SC after a decline, BC after an advance), newest first, one per `span` cluster. */
export const climaxesOf = (bars, P, from = 0) => {
  const last = bars.length - 1;
  const A = atr(bars, 14);
  const vr = volRatio(bars);
  const out = [];
  for (let i = Math.max(from, 1); i <= last; i++) {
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
      for (let j = Math.max(1, i - 3); j <= Math.min(last, i + 1); j++) {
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

const evOf = (bars, vr) => (type, i, price, note) => ({type, t: bars[i].t, i, price: round(price), volumeRatio: round(vr(i)), note});

/** A trading range opened by a Selling Climax. null when no range forms. */
const accumulationFrom = (bars, sc, P, vr) => {
  const last = bars.length - 1;
  const ev = evOf(bars, vr);
  const events = [];
  const bottom = bars[sc.i].l;
  // PS: the first climactic down bar of the decline before the SC (support appearing), if any — inside the decline (after
  // its highest high) and above the SC low.
  const declineTop = highest(bars, Math.max(0, sc.i - P.priorBars), sc.i);
  for (let j = Math.max(1, declineTop + 1); j < sc.i - 2; j++) {
    if (bars[j].l > bottom && vr(j) != null && vr(j) >= P.breakVol && bars[j].c < bars[j - 1].c && (bars[j].c - bars[j].l) / Math.max(1e-9, bars[j].h - bars[j].l) >= 0.5) {
      events.push(ev('PS', j, bars[j].l, `KL ×${vi(vr(j))} trong nhịp giảm, đóng cửa nửa trên cây nến — lực mua bắt đầu xuất hiện`));
      break;
    }
  }
  events.push({...ev('SC', sc.i, bottom, `đáy sau nhịp giảm ${vi(Math.abs(sc.priorMovePct), 1)}%, cây nến cao trào ${dmy(bars[sc.ci].t)} KL ×${vi(sc.volumeRatio)} trung bình 20 ${P.unit}`), volumeRatio: round(sc.volumeRatio), climaxT: bars[sc.ci].t});
  if (sc.i + P.arMin > last) return {schematic: 'accumulation', status: 'forming', climax: sc, events, top: null, bottom};
  let ar = null;
  for (let j = sc.i + 1; j <= Math.min(last, sc.i + P.arMax); j++) {
    if (bars[j].l < bottom * (1 - P.springMax / 100)) break;
    if (ar == null || bars[j].h > bars[ar].h) ar = j;
  }
  if (ar == null) return null;
  const top = bars[ar].h;
  const width = (top / bottom - 1) * 100;
  if (width < P.widthMin || width > P.widthMax) return null;
  events.push(ev('AR', ar, top, `nhịp hồi tự động lên ${vi(top)} (+${vi(width, 1)}% từ đáy SC) — đỉnh vùng giao dịch`));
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
          events.push(ev('Spring', lo, bars[lo].l, `thủng đáy ${vi(bottom)} rồi đóng cửa lại trong vùng sau ${back - j} ${P.unit} — rũ bỏ`));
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
      events.push(ev('Spring', j, b.l, `xuyên đáy ${vi(bottom)} trong ${P.unit === 'tuần' ? 'tuần' : 'phiên'} rồi đóng cửa lại trên đáy`));
      j++;
      continue;
    }
    if (!st && !spring && b.l <= bottom * (1 + P.stTol / 100) && vr(j) != null && vr(j) < sc.volumeRatio) {
      st = j;
      events.push(ev('ST', j, b.l, `kiểm tra lại vùng đáy SC với KL ×${vi(vr(j))}, thấp hơn KL của SC`));
    } else if (spring && !test && j > spring && b.l >= bars[spring].l && b.l <= bars[spring].l * (1 + P.stTol / 100) && vr(j) != null && vr(j) < Math.max(1, vr(spring) ?? 1)) {
      test = j;
      events.push(ev('Test', j, b.l, `kiểm tra lại spring với KL thấp hơn, giữ trên ${vi(bars[spring].l)}`));
    }
    j++;
  }
  let phase = 'A';
  let schematic = 'accumulation';
  let exit = null;
  let current = 'in-range';
  if (sos != null) {
    events.push(ev('SOS', sos, bars[sos].c, `đóng cửa vượt đỉnh vùng ${vi(top)}${vr(sos) >= P.breakVol ? ` với KL ×${vi(vr(sos))}` : ` (KL ×${vi(vr(sos))}, chưa bùng nổ)`} — nhảy qua con lạch`));
    phase = 'D';
    current = 'breaking-up';
    const after = sos + 1 <= last ? lowest(bars, sos + 1, last) : null;
    if (after != null && bars[after].l >= bottom + 0.5 * (top - bottom) && vr(after) != null && vr(after) < Math.max(1, vr(sos))) {
      const bu = Math.abs(bars[after].l / top - 1) * 100 <= P.breakTol * 2;
      events.push(ev(bu ? 'BU' : 'LPS', after, bars[after].l, `nhịp lùi sau SOS giữ trên ${vi(bottom + 0.5 * (top - bottom))} (nửa trên vùng) với KL thấp hơn`));
    }
    const far = [];
    for (let q = sos; q <= last; q++) if (bars[q].c > top * (1 + P.exitPct / 100)) far.push(q);
    if (far.length) { phase = 'E'; exit = far[0]; current = 'markup'; }
    if (bars[last].c < top) current = 'back-in-range';
  } else if (fail) {
    const lowAfter = lowest(bars, fail.i, last);
    events.push(ev('SOW', fail.i, bars[fail.i].c, `đóng cửa thủng đáy vùng ${vi(bottom)}${vr(fail.i) >= P.breakVol ? ` với KL ×${vi(vr(fail.i))}` : ''} — vùng tích luỹ thất bại`));
    schematic = 'redistribution';
    phase = 'D';
    current = 'breaking-down';
    if (bars[lowAfter].c < bottom * (1 - P.exitPct / 100) || bars[last].c < bottom * (1 - P.exitPct / 100)) { phase = 'E'; current = 'markdown'; exit = lowAfter; }
  } else if (spring != null) {
    phase = 'C';
    // After the spring the lows rise toward the top: phase D starts before the SOS bar itself.
    if (bars[last].c > bottom + 0.6 * (top - bottom) && test != null) phase = 'D';
  } else if (st != null) {
    phase = last - ar >= Math.ceil(P.minBars / 2) ? 'B' : 'A';
  }
  return {schematic, phase, current, climax: sc, events, top, bottom, width, ar, st, spring, test, sos, fail, exit, broke: sos ?? fail?.i ?? null, side: sos != null ? 'up' : fail ? 'down' : null};
};

/** A trading range opened by a Buying Climax. null when no range forms. */
const distributionFrom = (bars, bc, P, vr) => {
  const last = bars.length - 1;
  const ev = evOf(bars, vr);
  const events = [];
  const top = bars[bc.i].h;
  // PSY: inside the advance (after its lowest low) and under the BC high.
  const advanceLow = lowest(bars, Math.max(0, bc.i - P.priorBars), bc.i);
  for (let j = Math.max(1, advanceLow + 1); j < bc.i - 2; j++) {
    if (bars[j].h < top && vr(j) != null && vr(j) >= P.breakVol && bars[j].c > bars[j - 1].c && (bars[j].h - bars[j].c) / Math.max(1e-9, bars[j].h - bars[j].l) >= 0.5) {
      events.push(ev('PSY', j, bars[j].h, `KL ×${vi(vr(j))} trong nhịp tăng, đóng cửa nửa dưới cây nến — cung bắt đầu xuất hiện`));
      break;
    }
  }
  events.push({...ev('BC', bc.i, top, `đỉnh sau nhịp tăng ${vi(bc.priorMovePct, 1)}%, cây nến cao trào ${dmy(bars[bc.ci].t)} KL ×${vi(bc.volumeRatio)} trung bình 20 ${P.unit}`), volumeRatio: round(bc.volumeRatio), climaxT: bars[bc.ci].t});
  if (bc.i + P.arMin > last) return {schematic: 'distribution', status: 'forming', climax: bc, events, top, bottom: null};
  let ar = null;
  for (let j = bc.i + 1; j <= Math.min(last, bc.i + P.arMax); j++) {
    if (bars[j].h > top * (1 + P.springMax / 100)) break;
    if (ar == null || bars[j].l < bars[ar].l) ar = j;
  }
  if (ar == null) return null;
  const bottom = bars[ar].l;
  const width = (top / bottom - 1) * 100;
  if (width < P.widthMin || width > P.widthMax) return null;
  events.push(ev('AR', ar, bottom, `nhịp giảm tự động về ${vi(bottom)} (−${vi((1 - bottom / top) * 100, 1)}% từ đỉnh BC) — đáy vùng giao dịch (ice)`));
  let st = null, ut = null, sow = null, up = null, shake = null;
  let j = ar + 1;
  while (j <= last) {
    const b = bars[j];
    if (b.c < bottom * (1 - P.breakTol / 100)) {
      let back = null;
      for (let q = j + 1; q <= Math.min(last, j + P.reclaim); q++) if (bars[q].c > bottom) { back = q; break; }
      if (back != null && !shake) {
        const lo = lowest(bars, j, back);
        shake = lo;
        events.push(ev('Spring', lo, bars[lo].l, `thủng đáy vùng ${vi(bottom)} rồi đóng cửa lại trên đáy sau ${back - j} ${P.unit} — rũ bỏ, vùng chưa vỡ`));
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
        const type = st != null || ut != null ? 'UTAD' : 'UT';
        if (ut == null || type === 'UTAD') {
          // A later upthrust after the ST is THE UTAD; an earlier intrabar poke stays as the UT.
          const prev = events.findIndex((e) => e.type === 'UTAD');
          if (prev >= 0) events.splice(prev, 1);
          ut = hi;
          events.push(ev(type, hi, bars[hi].h, `vượt đỉnh ${vi(top)} rồi đóng cửa lại dưới đỉnh sau ${back - j} ${P.unit} — bẫy tăng giá`));
        }
        j = back + 1;
        continue;
      }
      up = {i: j, pending: back == null && j + P.reclaim > last};
      break;
    }
    if (!ut && j > ar + 1 && b.h > top * (1 + P.breakTol / 200) && b.c <= top && b.h <= top * (1 + P.springMax / 100)) {
      ut = j;
      const type = st != null ? 'UTAD' : 'UT';
      events.push(ev(type, j, b.h, `vượt đỉnh ${vi(top)} trong ${P.unit === 'tuần' ? 'tuần' : 'phiên'} rồi đóng cửa lại dưới đỉnh`));
      j++;
      continue;
    }
    if (!st && !ut && b.h >= top * (1 - P.stTol / 100) && vr(j) != null && vr(j) < bc.volumeRatio) {
      st = j;
      events.push(ev('ST', j, b.h, `kiểm tra lại vùng đỉnh BC với KL ×${vi(vr(j))}, thấp hơn KL của BC`));
    }
    j++;
  }
  let phase = 'A';
  let schematic = 'distribution';
  let exit = null;
  let current = 'in-range';
  if (sow != null) {
    events.push(ev('SOW', sow, bars[sow].c, `đóng cửa thủng đáy vùng ${vi(bottom)}${vr(sow) >= P.breakVol ? ` với KL ×${vi(vr(sow))}` : ` (KL ×${vi(vr(sow))})`} — cung chiếm ưu thế`));
    phase = 'D';
    current = 'breaking-down';
    // LPSY: the highest rally after the SOW that fails under the ice (or just above it) on lighter volume.
    if (sow + 1 <= last) {
      const hi = highest(bars, sow + 1, last);
      if (bars[hi].h <= bottom * (1 + P.breakTol / 100) && vr(hi) != null && vr(hi) < Math.max(1, vr(sow))) {
        events.push(ev('LPSY', hi, bars[hi].h, `nhịp hồi sau SOW thất bại dưới ${vi(bottom)} (ice) với KL thấp hơn`));
      }
    }
    const far = [];
    for (let q = sow; q <= last; q++) if (bars[q].c < bottom * (1 - P.exitPct / 100)) far.push(q);
    if (far.length) { phase = 'E'; exit = far[0]; current = 'markdown'; }
    if (bars[last].c > bottom) current = 'back-in-range';
  } else if (up) {
    events.push(ev('SOS', up.i, bars[up.i].c, `đóng cửa vượt đỉnh vùng ${vi(top)}${vr(up.i) >= P.breakVol ? ` với KL ×${vi(vr(up.i))}` : ''} — cầu hấp thụ hết cung`));
    schematic = 're-accumulation';
    phase = 'D';
    current = 'breaking-up';
    if (bars[last].c > top * (1 + P.exitPct / 100)) { phase = 'E'; current = 'markup'; exit = last; }
  } else if (ut != null && st != null) {
    phase = 'C';
  } else if (ut != null) {
    phase = 'B';
  } else if (st != null) {
    phase = last - ar >= Math.ceil(P.minBars / 2) ? 'B' : 'A';
  }
  return {schematic, phase, current, climax: bc, events, top, bottom, width, ar, st, ut, sow, up, exit, broke: sow ?? up?.i ?? null, side: sow != null ? 'down' : up ? 'up' : null};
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
  // Sideways, not a slow trend: the price must swing between the box's upper and lower quarters at least twice
  // (top → bottom → top, or the other way). A steady markup visits the bottom once, then the top.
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
  return {kind, move, lastHigh: seq.filter((p) => p.kind === 'H').at(-1) ?? null, lastLow: seq.filter((p) => p.kind === 'L').at(-1) ?? null, fromT: bars[a].t};
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * The Wyckoff read of `bars` (oldest first) on timeframe `tf` ('W' | 'D'). Returns the contract's wyckoff object plus
 * `ranges` (every range found, newest first) and `forming` (a climax too recent to have an AR).
 */
export const wyckoffOf = (bars, tf, {swingN = 3} = {}) => {
  const P = WYCKOFF[tf];
  if (!P) throw new Error(`Wyckoff reads W or D, not ${tf}`);
  const last = bars.length - 1;
  const vr = volRatio(bars);
  const from = Math.max(0, bars.length - P.lookback);
  const climaxes = climaxesOf(bars, P, from);
  const ranges = [];
  let forming = null;
  for (const c of climaxes) {
    const r = c.kind === 'SC' ? accumulationFrom(bars, c, P, vr) : distributionFrom(bars, c, P, vr);
    if (!r) continue;
    if (r.status === 'forming') { if (!forming && !ranges.length) forming = r; continue; }
    // The same climax cluster read twice (a BC and an SC within `span` bars of one already kept) is skipped.
    if (ranges.some((x) => Math.abs(c.i - x.climax.i) <= P.span)) continue;
    ranges.push(r);
    if (ranges.length >= 4) break;
  }
  const trend = trendOf(bars, P, swingN);
  // A range left one way and later crossed back through its OTHER side is history (an accumulation that broke out and then
  // fell under its own bottom): it never leads the read.
  for (const r of ranges) {
    if (r.broke == null) continue;
    for (let q = r.broke + 1; q <= last; q++) {
      const back = r.side === 'up' ? bars[q].c < r.bottom * (1 - P.breakTol / 100) : bars[q].c > r.top * (1 + P.breakTol / 100);
      if (back) { r.invalidated = {t: bars[q].t, price: round(bars[q].c)}; break; }
    }
  }
  // A climax whose climactic bar IS the bar that broke an older range (or sits right beside it) is that range's SOS/SOW
  // seen again, not a new structure: the older range keeps the story.
  for (const r of ranges) {
    if (ranges.some((x) => x !== r && x.climax.i < r.climax.i && x.broke != null && Math.abs(r.climax.ci - x.broke) <= 3)) r.echo = true;
  }
  const live = ranges.filter((r) => !r.invalidated && !r.echo);
  // A newer climax that sits inside an older range — between its climax and the bar that broke it (or today, while it
  // holds) — is an event INSIDE that range (a rally or a dip of phase B): the older, wider range is the structure.
  let primary = live[0] ?? null;
  if (primary) {
    const containers = live.slice(1).filter((x) => x.climax.i < primary.climax.i && primary.climax.i <= (x.broke ?? last) && x.width >= primary.width);
    if (containers.length) {
      const inner = primary;
      primary = containers.at(-1);
      primary.inner = {schematic: inner.schematic, from: inner.climax.t, high: round(inner.top), low: round(inner.bottom)};
    }
  }
  // Context: a range under the year's high opened by a BC is a REdistribution (a rally inside a decline); a range over the
  // year's low opened by an SC is a RE-accumulation (a dip inside an advance).
  for (const r of ranges) {
    const yr = Math.max(0, r.climax.i - (P.unit === 'tuần' ? 52 : 250));
    if (r.schematic === 'distribution' && bars[r.climax.i].h < bars[highest(bars, yr, r.climax.i)].h * 0.9) r.schematic = 'redistribution';
    if (r.schematic === 'accumulation' && bars[r.climax.i].l > bars[lowest(bars, yr, r.climax.i)].l * 1.1) r.schematic = 're-accumulation';
  }
  // A range left long ago (phase E, its exit more than trendBars back) whose trend is no longer the trend of today is
  // history: today's read falls through to the sideways box or the trend, and the old range stays in `ranges`.
  if (primary && primary.phase === 'E' && primary.exit != null && last - primary.exit > P.trendBars && trend.kind !== primary.current) {
    primary.stale = true;
    primary = null;
  }
  let read;
  if (primary) {
    const r = primary;
    let conf = 0.3;
    const has = (t) => r.events.some((e) => e.type === t);
    if (r.climax.volumeRatio >= P.climaxVol * 1.25) conf += 0.1;
    if (has('ST')) conf += 0.15;
    if (has('Spring') || has('UTAD') || has('UT')) conf += 0.15;
    if (has('Test')) conf += 0.05;
    const brk = r.events.find((e) => e.type === 'SOS' || e.type === 'SOW');
    if (brk) conf += brk.volumeRatio >= P.breakVol ? 0.15 : 0.05;
    if (has('LPS') || has('LPSY') || has('BU')) conf += 0.05;
    const toT = r.exit != null ? bars[r.exit].t : bars[last].t;
    const endedLongAgo = r.exit != null && last - r.exit > P.trendBars;
    if (endedLongAgo) conf -= 0.1;
    read = {
      schematic: r.schematic,
      phase: r.phase,
      current: r.current,
      range: {
        from: r.climax.t, to: toT, high: round(r.top), low: round(r.bottom), widthPercent: round(r.width, 1),
        creek: r.schematic === 'accumulation' || r.schematic === 're-accumulation' ? round(r.top) : null,
        ice: r.schematic === 'distribution' || r.schematic === 'redistribution' ? round(r.bottom) : null,
        bars: (r.exit ?? last) - r.climax.i + 1,
      },
      events: r.events.map(({i: _i, ...e}) => e),
      confidence: round(clamp(conf, 0.1, 0.9), 2),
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
        events: [], confidence: schematic === 'none' ? 0.15 : 0.25,
        box: true, intoPercent: round(into, 1),
      };
    } else {
      read = {schematic: trend.kind === 'none' ? 'none' : trend.kind, phase: trend.kind === 'none' ? null : 'E', current: trend.kind === 'none' ? 'none' : trend.kind, range: null, events: [], confidence: trend.kind === 'none' ? 0.1 : 0.5};
    }
  }
  if (forming) {
    const e = forming.events.find((x) => x.type === 'SC' || x.type === 'BC');
    read.forming = {type: `${e.type}?`, t: e.t, price: e.price, volumeRatio: e.volumeRatio, note: `${e.note} — quá gần hiện tại để có AR; chưa xác nhận`};
  }
  // An event on the last bar of an unfinished week is provisional.
  if (bars[last].partial) {
    for (const e of read.events ?? []) {
      if (e.t === bars[last].t) { e.partial = true; e.note += ' (nến chưa đóng — chưa xác nhận)'; }
    }
  }
  // When the range is history and the price trends away, say so.
  read.trend = {kind: trend.kind, movePercent: round(trend.move, 1), from: trend.fromT, bars: P.trendBars};
  read.tf = tf;
  read.why = whyOf(read, P, tf);
  read.invalidation = invalidationOf(read, trend, bars);
  read.ranges = ranges.filter((r) => r !== primary).map((r) => ({schematic: r.schematic, phase: r.phase, from: r.climax.t, to: r.exit != null ? bars[r.exit].t : r.broke != null ? bars[r.broke].t : bars[last].t, high: round(r.top), low: round(r.bottom), events: r.events.map((e) => `${e.type} ${dmy(e.t)} ${vi(e.price)}`), ...(r.invalidated ? {invalidated: r.invalidated} : {}), ...(r.echo ? {echoOfOlderBreak: true} : {}), ...(r.stale ? {stale: true} : {})}));
  return read;
};

const whyOf = (w, P, tf) => {
  const unitTf = tf === 'W' ? 'khung tuần' : 'khung ngày';
  const ev = (w.events ?? []).map((e) => `${e.type} ${dmy(e.t)} (${vi(e.price)}${e.volumeRatio != null ? `, KL ×${vi(e.volumeRatio)}` : ''})`).join(', ');
  const forming = w.forming ? ` Gần đây: ${w.forming.type} ${dmy(w.forming.t)} ${vi(w.forming.price)} (KL ×${vi(w.forming.volumeRatio)}) — chưa xác nhận.` : '';
  if (w.range && !w.box) {
    const phaseVi = w.phase === 'E' ? `pha E — giá đã rời vùng, đang ${w.current === 'markup' ? 'markup' : 'markdown'}` : `pha ${w.phase}`;
    return `${unitTf[0].toUpperCase()}${unitTf.slice(1)}: vùng giao dịch ${vi(w.range.low)}–${vi(w.range.high)} từ ${dmy(w.range.from)}, ${SCHEMATIC_VI[w.schematic]}, ${phaseVi}. Sự kiện: ${ev}.${forming}`;
  }
  if (w.range && w.box) {
    return `${unitTf[0].toUpperCase()}${unitTf.slice(1)}: giá đi ngang trong biên ${vi(w.range.low)}–${vi(w.range.high)} ${w.range.bars} ${P.unit}, không có cao trào khối lượng — ${w.schematic === 'none' ? 'chưa đủ dữ kiện để gọi tên' : `nghiêng về ${SCHEMATIC_VI[w.schematic]} (độ tin cậy thấp)`}.${forming}`;
  }
  const t = w.trend;
  if (w.schematic === 'markdown' || w.schematic === 'markup') {
    return `${unitTf[0].toUpperCase()}${unitTf.slice(1)}: không có vùng giao dịch Wyckoff nào trong ${P.lookback} ${P.unit} gần nhất; giá ${t.movePercent < 0 ? 'giảm' : 'tăng'} ${vi(Math.abs(t.movePercent), 1)}% trong ${t.bars} ${P.unit} với cấu trúc ${t.movePercent < 0 ? 'đỉnh và đáy thấp dần' : 'đỉnh và đáy cao dần'} — ${SCHEMATIC_VI[w.schematic]}.${forming}`;
  }
  return `${unitTf[0].toUpperCase()}${unitTf.slice(1)}: chưa đủ dữ kiện Wyckoff (không có cao trào khối lượng hay vùng giao dịch rõ).${forming}`;
};

const invalidationOf = (w, trend, bars) => {
  const ev = (t) => (w.events ?? []).find((e) => e.type === t);
  const last = bars.at(-1);
  if (w.range && !w.box) {
    const {high, low} = w.range;
    if (w.schematic === 'accumulation' && w.phase !== 'E') {
      const p = ev('Spring')?.price ?? low;
      return {price: round(p), why: `Đóng cửa dưới ${vi(p)} — đáy của vùng tích luỹ bị phá, đọc tích luỹ không còn đúng.`};
    }
    if ((w.schematic === 'accumulation' || w.schematic === 're-accumulation') && w.phase === 'E') {
      return {price: round(high), why: `Đóng cửa lại dưới ${vi(high)} — giá quay vào vùng giao dịch, nhịp markup bị nghi ngờ.`};
    }
    if (w.schematic === 'distribution' && w.phase !== 'E' && w.phase !== 'D') {
      const p = ev('UTAD')?.price ?? ev('UT')?.price ?? high;
      return {price: round(p), why: `Đóng cửa trên ${vi(p)} — cầu hấp thụ hết cung, không còn là phân phối.`};
    }
    if (w.schematic === 'distribution' || w.schematic === 'redistribution') {
      return {price: round(low), why: `Đóng cửa trở lại trên ${vi(low)} (đáy vùng cũ) — SOW thất bại, nhịp markdown bị vô hiệu.`};
    }
    if (w.schematic === 're-accumulation') {
      return {price: round(low), why: `Đóng cửa dưới ${vi(low)} — vùng tái tích luỹ thất bại.`};
    }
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
