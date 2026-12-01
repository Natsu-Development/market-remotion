/**
 * A small Volume Spread Analysis read of the last bars — the bar-by-bar language Wyckoff's followers use for supply and
 * demand. Pure. Each bar is compared with ATR14 (spread) and with the mean volume of the 20 bars before it.
 *
 *   climax            spread ≥ 1.5 ATR, volume ≥ 2×, at a 20-bar high or low — the end of a move is near
 *   stopping-volume   down bar, volume ≥ 1.8×, closes in the upper half near a 20-bar low — demand absorbs supply
 *   no-demand         up bar, spread ≤ 0.7 ATR, volume below each of the two bars before — no buyers behind the rise
 *   no-supply         down bar, spread ≤ 0.7 ATR, volume below each of the two bars before — no sellers behind the dip
 *   effort-no-result  volume ≥ 1.8× on a spread ≤ 0.8 ATR — heavy trading, the price does not move (absorption)
 *   upthrust          new 10-bar high, closes in the lower third on volume ≥ 1.2× — sold from the top
 */
import {atr, priorVolumeMean, round} from './indicators.mjs';
import {dmy, vi} from './price-action.mjs';

export const VSA = {bars: 20, climaxSpread: 1.5, climaxVol: 2.0, stopVol: 1.8, quietSpread: 0.7, effortVol: 1.8, effortSpread: 0.8, utVol: 1.2};

export const VSA_VI = {
  climax: 'cao trào', 'stopping-volume': 'khối lượng chặn đà giảm', 'no-demand': 'không có cầu', 'no-supply': 'không có cung',
  'effort-no-result': 'nỗ lực không kết quả', upthrust: 'upthrust',
};

export const vsaOf = (bars, {n = VSA.bars, unit = 'phiên'} = {}) => {
  const A = atr(bars, 14);
  const last = bars.length - 1;
  const out = [];
  for (let i = Math.max(20, last - n + 1); i <= last; i++) {
    const b = bars[i];
    const p = bars[i - 1];
    const spread = b.h - b.l;
    const a = A[i];
    const m = priorVolumeMean(bars, i, 20);
    if (!a || !m) continue;
    const vr = b.v / m;
    const sp = spread / a;
    const pos = spread > 0 ? (b.c - b.l) / spread : 0.5;
    const lo20 = Math.min(...bars.slice(Math.max(0, i - 19), i + 1).map((x) => x.l));
    const hi20 = Math.max(...bars.slice(Math.max(0, i - 19), i + 1).map((x) => x.h));
    const hi10 = Math.max(...bars.slice(Math.max(0, i - 10), i).map((x) => x.h));
    const up = b.c > p.c;
    const down = b.c < p.c;
    const add = (kind, note) => out.push({t: b.t, kind, note, volumeRatio: round(vr), spreadAtr: round(sp), close: b.c});
    const kv = `KL ×${vi(vr)}`;
    if (sp >= VSA.climaxSpread && vr >= VSA.climaxVol && (b.l <= lo20 || b.h >= hi20)) {
      add('climax', `${dmy(b.t)}: nến biên rộng ${vi(sp, 1)} ATR, ${kv}, ${b.l <= lo20 ? `chạm đáy 20 ${unit}` : `chạm đỉnh 20 ${unit}`} — cao trào`);
      continue;
    }
    if (down && vr >= VSA.stopVol && pos >= 0.5 && b.l <= lo20 * 1.02) {
      add('stopping-volume', `${dmy(b.t)}: giảm với ${kv} nhưng đóng cửa nửa trên cây nến gần đáy 20 ${unit} — lực cầu chặn đà giảm`);
      continue;
    }
    if (vr >= VSA.effortVol && sp <= VSA.effortSpread) {
      add('effort-no-result', `${dmy(b.t)}: ${kv} mà biên chỉ ${vi(sp, 1)} ATR — nỗ lực không kết quả, có hấp thụ`);
      continue;
    }
    if (b.h > hi10 && pos <= 1 / 3 && vr >= VSA.utVol) {
      add('upthrust', `${dmy(b.t)}: vượt đỉnh 10 ${unit} rồi đóng cửa ở một phần ba dưới, ${kv} — bị bán từ đỉnh`);
      continue;
    }
    const quiet = sp <= VSA.quietSpread && i >= 2 && b.v < bars[i - 1].v && b.v < bars[i - 2].v;
    if (quiet && up) add('no-demand', `${dmy(b.t)}: tăng biên hẹp với KL thấp hơn hai ${unit} trước — không có cầu`);
    else if (quiet && down) add('no-supply', `${dmy(b.t)}: giảm biên hẹp với KL thấp hơn hai ${unit} trước — không có cung`);
  }
  return out;
};
