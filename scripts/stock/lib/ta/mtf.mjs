/**
 * Multi-timeframe synthesis: M = primary trend, W = intermediate, D = timing. Pure — every input is already measured.
 *
 *   relativeStrengthOf({universe, D, index})   terminal RS ratings + the stock / VNINDEX ratio over 13/26/52 weeks
 *   trendTemplateOf(D, rs52w)                  Minervini's eight trend-template criteria on SSI's SMA50/150/200
 *   mtfOf({tf, wyckoff, rs, close, date})      alignment, conflicts, key levels across timeframes, bias, if/then scenarios
 *   summaryOf(ta)                              the Vietnamese paragraph + bullets an agent reads first
 *
 * Text rules (the channel's): no price target, no buy/sell call — scenarios are "nếu … thì" branches that name the next
 * level on the chart, never where the price "will" go (FORBIDDEN / ROLE_FORBIDDEN of symbol-review.mjs are checked by
 * ta.mjs on every sentence written here).
 */
import {round, sma, pctChange} from './indicators.mjs';
import {dmy, periodLabel, vi} from './price-action.mjs';
import {CYCLE_VI, SCHEMATIC_VI} from './wyckoff.mjs';
import {FAMILY_VI} from './enrich.mjs';

const TF_VI = {M: 'khung tháng', W: 'khung tuần', D: 'khung ngày'};
const TF_PRIORITY = {M: 3, W: 2, D: 1};
const DIR_VI = {up: 'tăng', down: 'giảm', sideways: 'đi ngang'};
const DIR_SCORE = {up: 1, down: -1, sideways: 0};
export const MERGE_PCT = 1.0;

/** Terminal RS ratings (universe cache row) + the stock / VNINDEX ratio change over 13, 26 and 52 weeks. */
export const relativeStrengthOf = ({row = null, D, index = null}) => {
  const out = {
    rs1m: row?.rs_1m ?? null, rs3m: row?.rs_3m ?? null, rs6m: row?.rs_6m ?? null, rs9m: row?.rs_9m ?? null, rs52w: row?.rs_52w ?? null,
    source: row ? 'terminal universe cache (rs_1m … rs_52w)' : null,
    vsIndex: {w13: null, w26: null, w52: null},
  };
  if (index?.length && D?.length) {
    const idx = new Map(index.map((b) => [b.t, b.c]));
    const closeOn = (i) => {
      for (let k = i; k >= 0; k--) {
        const v = idx.get(D[k].t);
        if (v != null) return {s: D[k].c, x: v, t: D[k].t};
      }
      return null;
    };
    const now = closeOn(D.length - 1);
    for (const [key, weeks] of [['w13', 13], ['w26', 26], ['w52', 52]]) {
      const i = D.length - 1 - weeks * 5;
      if (i < 0 || !now) continue;
      const then = closeOn(i);
      if (!then) continue;
      out.vsIndex[key] = round(((now.s / now.x) / (then.s / then.x) - 1) * 100);
      out.vsIndex[`${key}Stock`] = round((now.s / then.s - 1) * 100);
      out.vsIndex[`${key}Index`] = round((now.x / then.x - 1) * 100);
      out.vsIndex[`${key}From`] = then.t;
    }
  }
  return out;
};

/** Minervini's trend template on SSI's adjusted closes (SMA50/150/200), the 52-week range and the terminal RS 52W. */
export const trendTemplateOf = (bars, rs52w = null) => {
  const c = bars.map((b) => b.c);
  const last = bars.length - 1;
  const s50 = sma(c, 50)[last];
  const s150 = sma(c, 150)[last];
  const s200Line = sma(c, 200);
  const s200 = s200Line[last];
  const s200Slope = pctChange(s200Line, last, 22);
  const year = bars.slice(-250);
  const lo = Math.min(...year.map((b) => b.l));
  const hi = Math.max(...year.map((b) => b.h));
  const p = bars[last].c;
  const crit = [
    {key: 'priceAboveSma150And200', pass: s150 != null && s200 != null && p > s150 && p > s200, value: {price: p, sma150: round(s150), sma200: round(s200)}, note: 'Giá trên SMA150 và SMA200'},
    {key: 'sma150AboveSma200', pass: s150 != null && s200 != null && s150 > s200, value: {sma150: round(s150), sma200: round(s200)}, note: 'SMA150 trên SMA200'},
    {key: 'sma200Rising22', pass: s200Slope != null && s200Slope > 0, value: {sma200SlopePercent22: round(s200Slope)}, note: 'SMA200 đi lên ít nhất một tháng (22 phiên)'},
    {key: 'sma50AboveSma150And200', pass: s50 != null && s150 != null && s200 != null && s50 > s150 && s50 > s200, value: {sma50: round(s50), sma150: round(s150), sma200: round(s200)}, note: 'SMA50 trên SMA150 và SMA200'},
    {key: 'priceAboveSma50', pass: s50 != null && p > s50, value: {price: p, sma50: round(s50)}, note: 'Giá trên SMA50'},
    {key: 'price30AboveLow52w', pass: p >= lo * 1.3, value: {fromLow52wPercent: round((p / lo - 1) * 100), low52w: round(lo)}, note: 'Giá cao hơn đáy 52 tuần ít nhất 30%'},
    {key: 'priceWithin25OfHigh52w', pass: p >= hi * 0.75, value: {fromHigh52wPercent: round((p / hi - 1) * 100), high52w: round(hi)}, note: 'Giá cách đỉnh 52 tuần không quá 25%'},
    {key: 'rs52wAtLeast70', pass: rs52w != null ? rs52w >= 70 : null, value: {rs52w}, note: 'RS 52W của terminal từ 70 trở lên'},
  ];
  return {passed: crit.filter((x) => x.pass === true).length, total: crit.length, criteria: crit, source: 'SSI adjusted closes (SMA50/150/200) + terminal RS 52W'};
};

const levelWhy = (l) => {
  const where = l.kind === 'swing-low' ? 'đáy dao động' : l.kind === 'swing-high' ? 'đỉnh dao động' : l.kind === 'swing-high-low' ? 'vùng đỉnh/đáy cũ'
    : l.kind === 'window-low' ? `đáy thấp nhất ${l.window ?? ''}`.trim() : l.kind === 'window-high' ? `đỉnh cao nhất ${l.window ?? ''}`.trim() : l.kind === 'ma' ? l.label
      : l.kind === 'wyckoff' ? l.label : l.kind === '52w' ? l.label : 'mức giá';
  const when = l.last && !['ma', 'wyckoff', '52w'].includes(l.kind) ? ` ${periodLabel(l.last, l.tf)}` : '';
  const touch = l.touches > 1 && !['ma', 'wyckoff', '52w'].includes(l.kind) ? ` · ${l.touches} lần chạm` : '';
  return `${where}${when}${touch} · ${TF_VI[l.tf]}`;
};

/**
 * Levels from the three timeframes (nearest three on each side), the daily SMA50/SMA200, the Wyckoff range and the 52-week
 * extremes, merged within MERGE_PCT% — a higher timeframe's level wins and lists the lower ones in `alsoOn`. Sorted by
 * distance from the close; side re-read against the close (an old monthly high under the price is support now).
 */
export const keyLevelsOf = ({tf, wyckoff, close, price, atrD = null, atrPercentD = null}) => {
  // stock-ta/2: the merge tolerance scales with the daily ATR% (≥ 1%, ≤ 2,5%).
  const mergePct = Math.min(2.5, Math.max(MERGE_PCT, 0.5 * (atrPercentD ?? 0)));
  const cand = [];
  for (const k of ['M', 'W', 'D']) {
    const T = tf[k];
    if (!T) continue;
    for (const l of [...T.levels.support.slice(0, 3), ...T.levels.resistance.slice(0, 3)]) cand.push({...l, tf: k});
  }
  const D = tf.D;
  if (D?.ma?.sma50 != null) cand.push({price: D.ma.sma50, tf: 'D', kind: 'ma', label: 'SMA50', touches: null});
  if (D?.ma?.sma200 != null) cand.push({price: D.ma.sma200, tf: 'D', kind: 'ma', label: 'SMA200', touches: null});
  if (tf.W?.ma?.sma40 != null) cand.push({price: tf.W.ma.sma40, tf: 'W', kind: 'ma', label: 'SMA40 tuần', touches: null});
  if (wyckoff?.range) {
    cand.push({price: wyckoff.range.high, tf: wyckoff.tf, kind: 'wyckoff', label: `đỉnh vùng Wyckoff ${periodLabel(wyckoff.range.from, wyckoff.tf)}`, touches: null});
    cand.push({price: wyckoff.range.low, tf: wyckoff.tf, kind: 'wyckoff', label: `đáy vùng Wyckoff ${periodLabel(wyckoff.range.from, wyckoff.tf)}`, touches: null});
  }
  if (price?.low52w != null) cand.push({price: price.low52w, tf: 'D', kind: '52w', label: `đáy 52 tuần ${dmy(price.low52wDate)}`, touches: null});
  if (price?.high52w != null) cand.push({price: price.high52w, tf: 'D', kind: '52w', label: `đỉnh 52 tuần ${dmy(price.high52wDate)}`, touches: null});
  cand.sort((a, b) => TF_PRIORITY[b.tf] - TF_PRIORITY[a.tf] || (b.touches ?? 0) - (a.touches ?? 0));
  const kept = [];
  for (const l of cand) {
    if (Math.abs(l.price / close - 1) * 100 < 0.3) continue;
    const hit = kept.find((x) => Math.abs(x.price / l.price - 1) * 100 <= mergePct);
    if (hit) {
      hit.alsoOn = [...new Set([...(hit.alsoOn ?? []), `${l.tf}:${l.kind === 'ma' || l.kind === 'wyckoff' || l.kind === '52w' ? l.label : vi(l.price)}`])];
      continue;
    }
    kept.push({...l});
  }
  const out = kept.map((l) => ({
    price: round(l.price),
    tf: l.tf,
    kind: l.price > close ? 'resistance' : 'support',
    source: l.kind,
    touches: l.touches ?? null,
    distancePercent: round((l.price / close - 1) * 100),
    distanceAtr: atrD ? round((l.price - close) / atrD, 1) : null,
    why: levelWhy(l),
    ...(l.alsoOn ? {alsoOn: l.alsoOn} : {}),
  }));
  const above = out.filter((l) => l.kind === 'resistance').sort((a, b) => a.price - b.price).slice(0, 4);
  const below = out.filter((l) => l.kind === 'support').sort((a, b) => b.price - a.price).slice(0, 4);
  return [...below.reverse(), ...above];
};

export const mtfOf = ({tf, wyckoff, rs, close, price}) => {
  const atrD = tf.D?.atr?.value ?? null;
  const atrPercentD = tf.D?.atr?.percent ?? null;
  const dirs = {M: tf.M?.trend.direction ?? null, W: tf.W?.trend.direction ?? null, D: tf.D?.trend.direction ?? null};
  const all = Object.values(dirs).filter(Boolean);
  const alignment = all.every((d) => d === 'up') ? 'aligned-up' : all.every((d) => d === 'down') ? 'aligned-down' : all.every((d) => d === 'sideways') ? 'aligned-sideways' : 'mixed';
  const conflicts = [];
  if (dirs.M && dirs.W && dirs.M !== dirs.W) conflicts.push(`Khung tháng ${DIR_VI[dirs.M]} nhưng khung tuần ${DIR_VI[dirs.W]}`);
  if (dirs.W && dirs.D && dirs.W !== dirs.D) {
    const kind = dirs.W === 'down' && dirs.D === 'up' ? ' — nhịp hồi ngắn hạn trong xu hướng giảm' : dirs.W === 'up' && dirs.D === 'down' ? ' — nhịp điều chỉnh ngắn hạn trong xu hướng tăng' : '';
    conflicts.push(`Khung tuần ${DIR_VI[dirs.W]} nhưng khung ngày ${DIR_VI[dirs.D]}${kind}`);
  }
  if (wyckoff && wyckoff.confidence >= 0.3) {
    const wUp = ['accumulation', 're-accumulation', 'markup'].includes(wyckoff.schematic) && wyckoff.current !== 'markdown';
    const wDown = ['distribution', 'redistribution', 'markdown'].includes(wyckoff.schematic) || wyckoff.current === 'markdown';
    if (wUp && dirs.W === 'down') conflicts.push(`Wyckoff ${TF_VI[wyckoff.tf]} đọc ${SCHEMATIC_VI[wyckoff.schematic]} trong khi xu hướng tuần vẫn giảm`);
    if (wDown && dirs.W === 'up') conflicts.push(`Wyckoff ${TF_VI[wyckoff.tf]} đọc ${SCHEMATIC_VI[wyckoff.schematic]} trong khi xu hướng tuần vẫn tăng`);
  }
  let score = 3 * (DIR_SCORE[dirs.M] ?? 0) + 2 * (DIR_SCORE[dirs.W] ?? 0) + (DIR_SCORE[dirs.D] ?? 0);
  const votes = [`tháng ${dirs.M ? DIR_VI[dirs.M] : '—'} (×3)`, `tuần ${dirs.W ? DIR_VI[dirs.W] : '—'} (×2)`, `ngày ${dirs.D ? DIR_VI[dirs.D] : '—'} (×1)`];
  if (wyckoff && wyckoff.confidence >= 0.3) {
    const w = wyckoff.current === 'markdown' ? -1 : wyckoff.current === 'markup' ? 1
      : ['accumulation', 're-accumulation'].includes(wyckoff.schematic) ? 1 : ['distribution', 'redistribution', 'markdown'].includes(wyckoff.schematic) ? -1 : 0;
    score += w;
    if (w) votes.push(`Wyckoff ${w > 0 ? '+1' : '−1'}`);
  }
  if (rs?.rs52w != null) {
    const w = rs.rs52w >= 70 ? 1 : rs.rs52w <= 30 ? -1 : 0;
    score += w;
    if (w) votes.push(`RS 52W ${rs.rs52w} ${w > 0 ? '+1' : '−1'}`);
  }
  const bias = score >= 3 ? 'bullish' : score <= -3 ? 'bearish' : 'neutral';
  const keyLevels = keyLevelsOf({tf, wyckoff, close, price, atrD, atrPercentD});
  const above = keyLevels.filter((l) => l.kind === 'resistance');
  const below = keyLevels.filter((l) => l.kind === 'support').reverse();
  const [R1, R2] = above;
  const [S1, S2] = below;
  const scenarios = [];
  // The daily structure flips only past its last swing high (in a decline) or low (in an advance): a scenario that crosses
  // a nearer level says what that level is, and names the swing that still has to give.
  const lastD = tf.D?.structure?.swings ?? [];
  const lh = [...lastD].reverse().find((s) => s.kind === 'H');
  const hl = [...lastD].reverse().find((s) => s.kind === 'L');
  if (R1) {
    let then;
    if (dirs.D === 'down' && lh && lh.price > R1.price * 1.005) then = `giá lấy lại mốc ${vi(R1.price)} nhưng chuỗi đỉnh thấp dần của khung ngày chỉ bị phá khi vượt đỉnh dao động ${vi(lh.price)} (${dmy(lh.t)})`;
    else if (dirs.D === 'down') then = 'chuỗi đỉnh thấp dần của khung ngày bị phá — tín hiệu đảo chiều đầu tiên';
    else if (dirs.D === 'up') then = 'xu hướng tăng ngắn hạn nối dài';
    else then = 'giá thoát khỏi biên đi ngang theo hướng lên';
    scenarios.push({side: 'up', if: `Giá đóng cửa trên ${vi(R1.price)} (${R1.why})`, then: `${then}${R2 ? `; kháng cự kế tiếp ${vi(R2.price)} (${R2.why})` : ''}`, level: R1.price, next: R2?.price ?? null});
  }
  if (dirs.D === 'down' && lh && R1 && lh.price > R1.price * 1.005) {
    const beyond = above.find((l) => l.price > lh.price * 1.005);
    scenarios.push({side: 'up-structure', if: `Giá đóng cửa trên đỉnh dao động ${vi(lh.price)} của khung ngày (${dmy(lh.t)})`, then: `chuỗi đỉnh thấp dần bị phá — tín hiệu đảo chiều đầu tiên của khung ngày${beyond ? `; kháng cự kế tiếp ${vi(beyond.price)} (${beyond.why})` : ''}`, level: lh.price, next: beyond?.price ?? null});
  }
  if (S1) {
    let then;
    if (dirs.D === 'down') then = 'xu hướng giảm nối dài, giá lập đáy mới';
    else if (dirs.D === 'up' && hl && hl.price < S1.price * 0.995) then = `giá mất mốc ${vi(S1.price)} nhưng chuỗi đáy cao dần của khung ngày chỉ bị phá khi thủng đáy dao động ${vi(hl.price)} (${dmy(hl.t)})`;
    else if (dirs.D === 'up') then = 'chuỗi đáy cao dần của khung ngày bị phá, cấu trúc đổi chiều';
    else then = 'giá thoát khỏi biên đi ngang theo hướng xuống';
    scenarios.push({side: 'down', if: `Giá đóng cửa dưới ${vi(S1.price)} (${S1.why})`, then: `${then}${S2 ? `; hỗ trợ kế tiếp ${vi(S2.price)} (${S2.why})` : ''}`, level: S1.price, next: S2?.price ?? null});
  }
  if (R1 && S1) {
    scenarios.push({
      side: 'range', if: `Giá dao động giữa ${vi(S1.price)} và ${vi(R1.price)}`,
      then: 'chưa có tín hiệu mới; cấu trúc hiện tại giữ nguyên cho tới khi một trong hai mốc bị phá', level: null, next: null,
    });
  }
  for (const sc of scenarios) sc.distanceAtr = sc.level != null && atrD ? round((sc.level - close) / atrD, 1) : null;
  const invalidation = bias === 'bearish'
    ? (lh ? {price: lh.price, why: `Đóng cửa trên đỉnh dao động gần nhất của khung ngày ${vi(lh.price)} (${dmy(lh.t)}) — chuỗi đỉnh thấp dần bị phá, đọc giảm không còn đúng.`} : R1 ? {price: R1.price, why: `Đóng cửa trên ${vi(R1.price)}.`} : null)
    : bias === 'bullish'
      ? (hl ? {price: hl.price, why: `Đóng cửa dưới đáy dao động gần nhất của khung ngày ${vi(hl.price)} (${dmy(hl.t)}) — chuỗi đáy cao dần bị phá, đọc tăng không còn đúng.`} : S1 ? {price: S1.price, why: `Đóng cửa dưới ${vi(S1.price)}.`} : null)
      : (S1 && R1 ? {price: S1.price, why: `Chưa nghiêng hẳn về phía nào: đóng cửa dưới ${vi(S1.price)} nghiêng giảm, trên ${vi(R1.price)} nghiêng tăng.`} : null);
  if (invalidation && atrD) invalidation.distanceAtr = round((invalidation.price - close) / atrD, 1);
  return {
    alignment,
    primary: dirs.M, intermediate: dirs.W, short: dirs.D,
    conflicts,
    bias, biasScore: score, biasVotes: votes,
    keyLevels,
    scenarios,
    invalidation,
  };
};

const ALIGN_VI = {'aligned-up': 'ba khung cùng tăng', 'aligned-down': 'ba khung cùng giảm', 'aligned-sideways': 'ba khung cùng đi ngang', mixed: 'các khung chưa đồng thuận'};
const BIAS_VI = {bullish: 'nghiêng tăng', bearish: 'nghiêng giảm', neutral: 'trung tính'};
export {ALIGN_VI, BIAS_VI, TF_VI, DIR_VI};

/** The paragraph and bullets an agent reads first. Every number comes from `ta` at the precision printed. */
const STRENGTH_VI = {'very-strong': 'rất mạnh', trending: 'có xu hướng', emerging: 'xu hướng mới hình thành', 'no-trend': 'không có xu hướng'};
const REGIME_VI = {low: 'thấp', normal: 'bình thường', high: 'cao', extreme: 'rất cao'};
const STATUS_VI = {forming: 'đang hình thành', confirmed: 'đã xác nhận', failed: 'thất bại'};
export {STRENGTH_VI, REGIME_VI, STATUS_VI};
const wyShort = (w) => {
  if (!w) return '—';
  if (w.phase === 'E' && w.range) return `${CYCLE_VI[w.cycleStage]}, pha E (đã rời vùng ${SCHEMATIC_VI[w.schematic]})`;
  if (w.phase === 'E') return `${CYCLE_VI[w.cycleStage]}, pha E`;
  return `${SCHEMATIC_VI[w.schematic]}${w.phase ? `, pha ${w.phase}` : ''}`;
};
const bn = (n) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), 1)}`);
export const summaryOf = (ta) => {
  const {symbol, price: P, timeframes: T, wyckoff: W, wyckoffByTf: WB = {}, relativeStrength: RS, mtf, stage: ST, liquidity: LQ, flows, patterns, confluence} = ta;
  const s = [];
  const sg = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n))}%`;
  s.push(`${symbol} đóng cửa ${vi(P.close)} ngày ${dmy(P.date)} (${sg(P.changePercent)}), cách đỉnh 52 tuần ${vi(P.high52w)} ${sg(P.fromHigh52wPercent)} và cách đáy 52 tuần ${vi(P.low52w)} ${sg(P.fromLow52wPercent)}.`);
  s.push(`Xu hướng: khung tháng ${DIR_VI[T.M.trend.direction]}, khung tuần ${DIR_VI[T.W.trend.direction]}, khung ngày ${DIR_VI[T.D.trend.direction]} — ${ALIGN_VI[mtf.alignment]}, tổng thể ${BIAS_VI[mtf.bias]}.`);
  if (WB.M || WB.W || WB.D) s.push(`Wyckoff: khung tháng ${wyShort(WB.M)}; khung tuần ${wyShort(WB.W)}; khung ngày ${wyShort(WB.D)} — đọc chính ở ${TF_VI[W.tf]}.`);
  if (W?.now?.text) s.push(W.now.text);
  const live = ['M', 'W', 'D'].flatMap((k) => (patterns?.[k] ?? []).filter((p) => p.status !== 'failed').map((p) => ({...p, tf: k})));
  if (live.length) s.push(`Mẫu hình: ${live.slice(0, 2).map((p) => `${p.label} ${TF_VI[p.tf]} ${STATUS_VI[p.status]} (mốc xác nhận ${vi(p.breakout.price)}, vô hiệu ${vi(p.invalidation.price)})`).join('; ')}.`);
  if (ST?.weinstein) s.push(`Giai đoạn Weinstein ${ST.weinstein} từ ${dmy(ST.sinceT)}${ST.mansfield != null ? `, Mansfield RS ${vi(ST.mansfield)}` : ''}${RS.rs52w != null ? `; RS 1M ${RS.rs1m}, RS 52W ${RS.rs52w}` : ''}${RS.vsIndex?.w26 != null ? `; so với VN-Index ${RS.vsIndex.w26 >= 0 ? 'mạnh hơn' : 'yếu hơn'} ${vi(Math.abs(RS.vsIndex.w26))}% trong 26 tuần` : ''}.`);
  const atr = T.D.atr;
  if (atr?.value != null) s.push(`Biến động: ATR14 ngày ${vi(atr.value)} (${vi(atr.percent)}% giá, mức ${REGIME_VI[atr.regime] ?? '—'})${LQ ? `; thanh khoản trung bình 20 phiên ${vi(LQ.adtv20Billion, 1)} tỷ đồng` : ''}${flows?.foreign ? `; khối ngoại ròng 20 phiên ${bn(flows.foreign.net20Billion)} tỷ đồng` : ''}.`);
  const zs = (confluence ?? []).filter((z) => z.families.length >= 3);
  const zSup = zs.find((z) => z.kind === 'support');
  const zRes = zs.find((z) => z.kind === 'resistance');
  const zoneText = (z) => `${z.low === z.high ? vi(z.low) : `${vi(z.low)}–${vi(z.high)}`} (${z.families.length} phương pháp: ${z.families.map((f) => FAMILY_VI[f]).join(', ')})`;
  if (zSup || zRes) s.push(`Vùng hội tụ gần nhất: ${zSup ? `hỗ trợ ${zoneText(zSup)}` : ''}${zSup && zRes ? '; ' : ''}${zRes ? `kháng cự ${zoneText(zRes)}` : ''}.`);
  else {
    const sup = mtf.keyLevels.filter((l) => l.kind === 'support').at(-1);
    const res = mtf.keyLevels.find((l) => l.kind === 'resistance');
    if (sup || res) s.push(`Mốc gần nhất: ${sup ? `hỗ trợ ${vi(sup.price)} (${sup.why})` : ''}${sup && res ? '; ' : ''}${res ? `kháng cự ${vi(res.price)} (${res.why})` : ''}.`);
  }
  const bullets = [
    `Khung tháng: ${T.M.trend.why}`,
    `Khung tuần: ${T.W.trend.why}`,
    `Khung ngày: ${T.D.trend.why}`,
    ...['M', 'W', 'D'].filter((k) => WB[k]?.now?.text).map((k) => `Wyckoff ${TF_VI[k]}: ${WB[k].now.text}${WB[k].now.next ? ` Tiếp theo: ${WB[k].now.next.text}` : ''}`),
    ...['M', 'W', 'D'].filter((k) => ta.cycles?.time?.[k]?.text).map((k) => `Chu kỳ ${TF_VI[k]}: ${ta.cycles.time[k].text}`),
    ...live.map((p) => `Mẫu hình ${p.label} (${TF_VI[p.tf]}, ${STATUS_VI[p.status]}): ${p.why}`),
    ...mtf.conflicts.map((c) => `Lệch khung: ${c}.`),
    ...mtf.scenarios.map((x) => `Nếu ${x.if.charAt(0).toLowerCase()}${x.if.slice(1)} thì ${x.then}.`),
    mtf.invalidation ? `Mốc vô hiệu: ${mtf.invalidation.why}` : null,
  ].filter(Boolean);
  return {text: s.join(' '), bullets};
};
