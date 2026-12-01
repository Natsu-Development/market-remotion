/**
 * The words of an FA: risks to watch, the summary an agent reads first, and fa.md — all built from fa.json's own
 * numbers (every figure in the text is a field of the json, rounded as shown). No call words (format.lint).
 */
import {bn, dmy, isNum, pct, quarterVi, round, rules, spct, times, vn, vnTime} from './format.mjs';

const back4 = (quarters) => {
  const q0 = quarters[0];
  return q0 ? quarters.find((q) => q.fiscalDate === `${Number(q0.fiscalDate.slice(0, 4)) - 1}${q0.fiscalDate.slice(4)}`) ?? null : null;
};

/**
 * Today's P/B against the P/B today's ROE justifies, set beside the historical zone (verdict.vsRoe). When one quarter
 * skews the TTM (basis "normalized"), the sentence names both justified P/B and reads the zone on the normalised one.
 */
export const vsRoeText = (V) => {
  const vs = V?.verdict?.vsRoe;
  if (!vs) return null;
  const W = rules().valuation;
  const hist = {[W.zoneWords.low]: `rẻ so với lịch sử ${V.verdict.windowYears} năm`, [W.zoneWords.fair]: `trong vùng hợp lý của lịch sử ${V.verdict.windowYears} năm`,
    [W.zoneWords.high]: `đắt so với lịch sử ${V.verdict.windowYears} năm`}[V.verdict.zone];
  const rel = vs.zone === W.vsRoe.words.near ? 'gần' : vs.zone === W.vsRoe.words.low ? 'dưới' : 'trên';
  const norm = vs.basis === 'normalized' && V.justifiedPb?.normalized;
  const which = norm ? 'mức sinh lời không tính quý đột biến' : 'mức sinh lời hiện tại';
  const roe = vs.zone === W.vsRoe.words.near ? `gần đúng giá so với ${which}`
    : vs.zone === W.vsRoe.words.low ? `rẻ cả so với ${which}` : `đắt hơn ${which}`;
  const what = norm
    ? `(${vn(vs.pbJustifiedUsed, 2)} khi ${V.justifiedPb.normalized.basis.replace(/ \(×[^)]*\)$/, '')}, ROE ${pct(V.justifiedPb.normalized.roePct)}; ${vn(vs.justifiedPb, 2)} với ROE 4 quý ${pct(V.justifiedPb.roePct)})`
    : `(${vn(vs.justifiedPb, 2)})`;
  return `P/B ${vn(vs.currentPb, 2)} ${rel} mức hợp lý theo ROE ${what}: ${hist ? `${hist}, ` : ''}${roe}.`;
};

/** Today's P/B against the peer medians (verdict.vsPeers), or null. */
export const vsPeersText = (V) => {
  const p = V?.verdict?.vsPeers;
  if (!p) return null;
  const W = rules().valuation.vsPeers?.words ?? {high: 'cao hơn nhóm', low: 'thấp hơn nhóm', near: 'ngang nhóm'};
  const grp = p.group ? `nhóm ${p.group}` : 'nhóm';
  const head = p.zone === W.high ? `P/B ${vn(p.pb, 2)} cao hơn ${pct(p.premiumPct, 0)} so với trung vị ${grp} ${vn(p.peerMedianPb, 2)}${p.pbRank ? ` (cao thứ ${p.pbRank.fromHighest}/${p.pbRank.of})` : ''}`
    : p.zone === W.low ? `P/B ${vn(p.pb, 2)} thấp hơn ${pct(Math.abs(p.premiumPct), 0)} so với trung vị ${grp} ${vn(p.peerMedianPb, 2)}${p.pbRank ? ` (thấp thứ ${p.pbRank.fromLowest}/${p.pbRank.of})` : ''}`
    : `P/B ${vn(p.pb, 2)} ngang trung vị ${grp} ${vn(p.peerMedianPb, 2)}`;
  const rz = p.roeZone;
  const roeWord = rz === 'near' ? 'gần' : rz === 'above' ? 'cao hơn' : 'thấp hơn';
  const link = !rz ? null
    : p.zone === W.high ? (rz === 'above' ? 'tương ứng ROE cao hơn' : `dù ROE ${roeWord}`)
    : p.zone === W.low ? (rz === 'below' ? 'tương ứng ROE thấp hơn' : `dù ROE ${roeWord}`)
    : `ROE ${roeWord}`;
  const roe = link ? ` ${link} trung vị (${pct(p.roePct)} so với ${pct(p.peerMedianRoePct)})` : '';
  return `${head}${roe}, bội số ngày ${dmy(p.date)}.`;
};

/**
 * A bank's asset quality quarter on quarter (rules.assetQuality.qoq): credit cost, NPL, coverage, and operating
 * income growth against profit growth. {qoq: {period, prevPeriod, creditCostPct, nplPct, coveragePct, toiVsProfit,
 * flags}} or null (not a bank, or fewer than two quarters).
 */
export const assetQualityOf = ({quarters, profile}, R = rules()) => {
  if (profile?.template !== 'bank') return null;
  const q0 = quarters?.[0], q1 = quarters?.[1];
  if (!q0 || !q1) return null;
  const T = R.assetQuality?.qoq ?? {creditCostRatio: 1.5, nplUpPts: 0.1, coverageDownPts: 20, toiProfitGapPts: 20};
  const both = (k) => isNum(q0[k]) && isNum(q1[k]);
  const cc = both('creditCostPct') && q1.creditCostPct > 0
    ? (({ratio}) => ({now: q0.creditCostPct, prev: q1.creditCostPct, ratio: round(ratio, 2), flag: round(ratio, 2) >= T.creditCostRatio}))({ratio: q0.creditCostPct / q1.creditCostPct}) : null;
  const npl = both('nplPct') ? (({d}) => ({now: q0.nplPct, prev: q1.nplPct, changePts: d, flag: d >= T.nplUpPts}))({d: round(q0.nplPct - q1.nplPct, 2)}) : null;
  const cov = both('coveragePct') ? (({d}) => ({now: q0.coveragePct, prev: q1.coveragePct, changePts: d, flag: -d >= T.coverageDownPts}))({d: round(q0.coveragePct - q1.coveragePct, 1)}) : null;
  const gap = isNum(q0.revenueYoYPct) && isNum(q0.netProfitYoYPct)
    ? (({g}) => ({toiYoYPct: q0.revenueYoYPct, profitYoYPct: q0.netProfitYoYPct, gapPts: g, flag: g > T.toiProfitGapPts}))({g: round(q0.revenueYoYPct - q0.netProfitYoYPct, 1)}) : null;
  const flags = [cc?.flag && 'credit-cost-up', npl?.flag && 'npl-up-qoq', cov?.flag && 'coverage-down-qoq', gap?.flag && 'income-not-profit'].filter(Boolean);
  return {qoq: {period: q0.period, prevPeriod: q1.period, creditCostPct: cc, nplPct: npl, coveragePct: cov, toiVsProfit: gap, flags, thresholds: T}};
};

/** The asset-quality sentences of assetQualityOf (risk bullets): [{key, text, data}]. */
export const assetQualityRisks = (aq) => {
  const Q = aq?.qoq;
  if (!Q?.flags?.length) return [];
  const out = [];
  const f = new Set(Q.flags);
  const cc = Q.creditCostPct;
  const ccTxt = cc ? `chi phí tín dụng 4 quý tăng từ ${pct(cc.prev, 2)} lên ${pct(cc.now, 2)} dư nợ chỉ trong một quý` : null;
  if (f.has('income-not-profit')) {
    out.push({key: 'income-not-profit', data: Q.toiVsProfit,
      text: `Thu nhập hoạt động ${quarterVi(Q.period)} ${spct(Q.toiVsProfit.toiYoYPct)} so với cùng kỳ nhưng lợi nhuận chỉ ${spct(Q.toiVsProfit.profitYoYPct)}: chi phí và dự phòng tăng nhanh hơn thu nhập${f.has('credit-cost-up') ? `; ${ccTxt}` : ''}.`});
  } else if (f.has('credit-cost-up')) {
    out.push({key: 'credit-cost-up', data: cc, text: `${ccTxt[0].toUpperCase()}${ccTxt.slice(1)} (${quarterVi(Q.prevPeriod)} → ${quarterVi(Q.period)}).`});
  }
  const bits = [];
  if (f.has('npl-up-qoq')) bits.push(`nợ xấu ${pct(Q.nplPct.prev, 2)} → ${pct(Q.nplPct.now, 2)}`);
  if (f.has('coverage-down-qoq')) bits.push(`bao phủ nợ xấu ${pct(Q.coveragePct.prev, 0)} → ${pct(Q.coveragePct.now, 0)}`);
  if (bits.length) out.push({key: 'asset-quality-qoq', data: {nplPct: Q.nplPct, coveragePct: Q.coveragePct}, text: `Chất lượng tài sản xấu đi so với ${quarterVi(Q.prevPeriod)}: ${bits.join(', ')}.`});
  return out;
};

/** The trailing P/E leaning on one exceptional quarter (valuation.pe.ttmSkew), or null. */
export const ttmSkewText = (fa) => {
  const k = fa?.valuation?.pe?.ttmSkew;
  if (!k) return null;
  const tail = ['bank', 'securities', 'insurance'].includes(fa.profile?.template) ? ' Với nhóm tài chính, P/B là thước đo ổn định hơn.' : '';
  return `P/E ${vn(fa.valuation.pe.current, 2)} thấp một phần vì lợi nhuận ${quarterVi(k.period)} đột biến (${vn(k.netProfitBn, 0)} tỷ, gấp ${vn(k.ratio, 2)} lần trung bình ba quý còn lại); bỏ quý đó, P/E là ${vn(k.normalizedPe, 2)}, phân vị ${vn(k.percentile5y, 1)}% của 5 năm.${tail}`;
};

/** What to watch, from the data: each item {key, text, data}. */
export const risksOf = (fa) => {
  const out = [];
  const {quarters, profile, canslim, valuation} = fa;
  const q0 = quarters[0], q1 = quarters[1], q4 = back4(quarters);
  const add = (key, text, data = {}) => out.push({key, text, data});
  if (isNum(q0?.netProfitYoYPct) && isNum(q1?.netProfitYoYPct) && q0.netProfitYoYPct < 5 && q1.netProfitYoYPct > 15) {
    add('earnings-slowdown', `Lợi nhuận ${quarterVi(q0.period)} chỉ ${spct(q0.netProfitYoYPct)} so với cùng kỳ sau ${spct(q1.netProfitYoYPct)} của ${quarterVi(q1.period)}.`,
      {netProfitYoYPct: q0.netProfitYoYPct, prevYoYPct: q1.netProfitYoYPct});
  } else if (isNum(q0?.netProfitYoYPct) && q0.netProfitYoYPct < 0) {
    add('earnings-decline', `Lợi nhuận ${quarterVi(q0.period)} giảm ${pct(Math.abs(q0.netProfitYoYPct))} so với cùng kỳ.`, {netProfitYoYPct: q0.netProfitYoYPct});
  }
  for (const r of assetQualityRisks(fa.assetQuality)) add(r.key, r.text, r.data);
  const g3 = canslim.criteria.find((c) => c.key === 'A')?.evidence?.netProfit3yCagrPct;
  if (isNum(g3) && g3 < 10) add('slow-growth', `Lợi nhuận ròng 4 quý chỉ tăng kép ${pct(g3)}/năm trong 3 năm.`, {netProfit3yCagrPct: g3});
  const skew = ttmSkewText(fa);
  if (skew) add('pe-one-quarter', skew, fa.valuation.pe.ttmSkew);
  if (profile.template === 'bank' && q0 && q4) {
    if (isNum(q0.nimPct) && isNum(q4.nimPct) && q4.nimPct - q0.nimPct >= 0.2) add('nim-down', `NIM giảm từ ${pct(q4.nimPct, 2)} (${quarterVi(q4.period)}) xuống ${pct(q0.nimPct, 2)}.`, {nimPct: q0.nimPct, nimPctBefore: q4.nimPct});
    if (isNum(q0.nplPct) && isNum(q4.nplPct) && q0.nplPct - q4.nplPct >= 0.1) add('npl-up', `Nợ xấu tăng từ ${pct(q4.nplPct, 2)} lên ${pct(q0.nplPct, 2)} trong 4 quý.`, {nplPct: q0.nplPct, nplPctBefore: q4.nplPct});
    if (isNum(q0.coveragePct) && isNum(q4.coveragePct) && q4.coveragePct - q0.coveragePct >= 20) add('coverage-down', `Bao phủ nợ xấu giảm từ ${pct(q4.coveragePct, 0)} xuống ${pct(q0.coveragePct, 0)}.`, {coveragePct: q0.coveragePct, coveragePctBefore: q4.coveragePct});
  }
  if (profile.template === 'corporate' && q0) {
    if (isNum(q0.debtToEquity) && q0.debtToEquity > 1.5) add('leverage', `Nợ vay gấp ${vn(q0.debtToEquity, 2)} lần vốn chủ.`, {debtToEquity: q0.debtToEquity});
    if (isNum(q0.interestCoverage) && q0.interestCoverage < 3) add('coverage', `Lợi nhuận chỉ gấp ${vn(q0.interestCoverage, 1)} lần chi phí lãi vay.`, {interestCoverage: q0.interestCoverage});
    if (isNum(q0.grossMarginTtmPct) && isNum(q4?.grossMarginTtmPct) && q4.grossMarginTtmPct - q0.grossMarginTtmPct >= 2) add('margin-down', `Biên lợi nhuận gộp giảm từ ${pct(q4.grossMarginTtmPct)} xuống ${pct(q0.grossMarginTtmPct)}.`, {grossMarginTtmPct: q0.grossMarginTtmPct});
  }
  const I = canslim.criteria.find((c) => c.key === 'I');
  if (I?.verdict === 'fail') add('foreign-selling', I.note.split('. ')[0] + '.', I.evidence);
  const N = canslim.criteria.find((c) => c.key === 'N');
  if (N?.verdict === 'fail') add('price-trend', `Giá còn thấp hơn ${pct(Math.abs(N.evidence.fromHighPct))} so với đỉnh 52 tuần: giá chưa xác nhận câu chuyện định giá.`, N.evidence);
  const M = canslim.criteria.find((c) => c.key === 'M');
  if (M && M.verdict !== 'pass' && M.verdict !== 'na') add('market', `Thị trường chưa ở xu hướng tăng xác nhận (${M.evidence.label}).`, M.evidence);
  if (valuation?.verdict?.zone === rules().valuation.zoneWords.high) add('valuation-high', `${valuation.primary === 'pb' ? 'P/B' : 'P/E'} ${vn(valuation.verdict.current, 2)} trên vùng hợp lý của ${valuation.verdict.windowYears} năm.`, valuation.verdict);
  const vr = valuation?.verdict?.vsRoe;
  if (vr?.basis === 'normalized' && vr.zone === rules().valuation.vsRoe.words.high) {
    const n = valuation.justifiedPb.normalized;
    add('roe-normalized', `Bỏ ${quarterVi(n.period)} đột biến, ROE còn ${pct(n.roePct)} và P/B hợp lý theo ROE còn ${vn(n.pb, 2)}: P/B ${vn(vr.currentPb, 2)} cao hơn khoảng ${pct(vr.diffPct, 0)}.`, {roeNormalizedPct: n.roePct, justifiedPbNormalized: n.pb, currentPb: vr.currentPb, diffPct: vr.diffPct});
  }
  const vp = valuation?.verdict?.vsPeers;
  if (vp && vp.zone === rules().valuation.vsPeers?.words?.high) add('peers-premium', vsPeersText(valuation), vp);
  if (profile.template === 'bank') add('data-gap', 'Nguồn này chưa có CASA, CAR và tỷ lệ chi phí trên thu nhập (CIR) của ngân hàng.', {});
  return out;
};

/** The short read an agent sees first: {text, bullets}. Every number comes from `fa`. */
export const summaryOf = (fa) => {
  const {symbol, profile, price, quarters, valuation: V, canslim} = fa;
  const q0 = quarters[0];
  const label = profile.industry ?? profile.templateLabel;
  const prim = V.primary === 'pb' ? V.pb : V.pe;
  const mName = V.primary === 'pb' ? 'P/B' : 'P/E';
  const st = prim.stats[`y${V.verdict?.windowYears ?? 5}`];
  const zoneTxt = V.verdict ? `vùng định giá ${V.verdict.zone} so với chính lịch sử ${V.verdict.windowYears} năm` : 'chưa đủ lịch sử định giá';
  const centre = V.verdict?.method === 'p20-p80' ? `trung vị ${V.verdict?.windowYears ?? 5} năm ${vn(st?.median, 2)}` : `trung bình ${V.verdict?.windowYears ?? 5} năm ${vn(st?.mean, 2)}`;
  const s1 = `${symbol} (${label}) đóng cửa ${dmy(price.date)} ở ${vn(price.close)}: ${mName} ${vn(prim.current, 2)} lần, ${centre}, phân vị ${vn(st?.percentile, 1)}%, ${zoneTxt}.`;
  const prof = [`ROE ${pct(q0?.roePct)}`];
  if (profile.template === 'bank') prof.push(`NIM ${pct(q0?.nimPct, 2)}`, `nợ xấu ${pct(q0?.nplPct, 2)}`, `bao phủ nợ xấu ${pct(q0?.coveragePct, 0)}`);
  else if (profile.template === 'insurance' && isNum(q0?.combinedRatioPct)) prof.push(`tỷ lệ kết hợp ${pct(q0.combinedRatioPct)}`);
  else if (profile.template === 'securities' && isNum(q0?.marginLoansToEquityPct)) prof.push(`cho vay ký quỹ bằng ${pct(q0.marginLoansToEquityPct, 0)} vốn chủ`);
  else if (isNum(q0?.grossMarginTtmPct)) prof.push(`biên gộp ${pct(q0.grossMarginTtmPct)}`);
  const s2 = `${prof.join(', ')}.`;
  const g = canslim.criteria.find((c) => c.key === 'A')?.evidence?.netProfit3yCagrPct;
  const s3 = `Lợi nhuận ${quarterVi(q0?.period)} ${spct(q0?.netProfitYoYPct)} so với cùng kỳ${isNum(g) ? `, lợi nhuận 4 quý ${g >= 0 ? 'tăng' : 'giảm'} kép ${pct(Math.abs(g))}/năm trong 3 năm` : ''}; CANSLIM ${canslim.score.pass}/7 tiêu chí, ${canslim.verdict}.`;
  const sRoe = vsRoeText(V);
  const sPeers = vsPeersText(V);
  const sSkew = ttmSkewText(fa);
  const bullets = [
    `Giá ${vn(price.close)} (${dmy(price.date)}), cách đỉnh 52 tuần ${pct(Math.abs(price.fromHighPct ?? NaN))}.`,
    `P/E ${vn(V.pe.current, 2)} lần (TB 5 năm ${vn(V.pe.stats.y5?.mean, 2)}), P/B ${vn(V.pb.current, 2)} lần (TB 5 năm ${vn(V.pb.stats.y5?.mean, 2)}).`,
    ...(V.zones.length ? [`Vùng ${mName} 5 năm: thấp dưới ${vn(V.verdict?.lo, 2)} (giá ${vn(V.zones[0].priceTo)}), hợp lý ${vn(V.verdict?.lo, 2)}–${vn(V.verdict?.hi, 2)} (giá ${vn(V.zones[1].priceFrom)}–${vn(V.zones[1].priceTo)}).`] : []),
    ...(V.justifiedPb?.applicable ? [`P/B hợp lý theo ROE (r ${V.justifiedPb.costOfEquityPct}%, g ${V.justifiedPb.growthPct}%): ${vn(V.justifiedPb.value, 2)} lần với ROE 4 quý ${pct(V.justifiedPb.roePct)}${V.justifiedPb.normalized?.applicable ? `; ${vn(V.justifiedPb.normalized.pb, 2)} lần khi ${V.justifiedPb.normalized.basis.replace(/ \(×[^)]*\)$/, '')} (ROE ${pct(V.justifiedPb.normalized.roePct)})` : ''}. Phép tính theo giả định, không phải dự báo giá.`] : []),
    ...(V.peers?.median ? [`Trung vị nhóm ${V.peers.group}: P/E ${vn(V.peers.median.pe, 2)}, P/B ${vn(V.peers.median.pb, 2)}, ROE ${pct(V.peers.median.roePct)}.`] : []),
    canslim.text,
  ];
  if (sSkew) bullets.splice(2, 0, sSkew);
  return {text: [s1, sRoe, sPeers, s2, s3].filter(Boolean).join(' '), bullets};
};

const row = (cells) => `| ${cells.join(' | ')} |`;
const VERDICT_VI = {pass: 'Đạt', warn: 'Cân nhắc', fail: 'Chưa đạt', na: 'Không có số'};

/** fa.md — the human read of fa.json, same numbers. */
export const markdownOf = (fa) => {
  const {symbol, profile, price, quarters, years, canslim, valuation: V, dividends, risks, summary, sources} = fa;
  const L = [];
  L.push(`# ${symbol} · Phân tích cơ bản · ${dmy(fa.asOf)}`, '');
  L.push(`${profile.name} · ${profile.exchange} · ${profile.industry ?? profile.templateLabel} (mẫu báo cáo: ${profile.templateLabel})`, '');
  L.push('## Tóm tắt', '', summary.text, '', ...summary.bullets.map((b) => `- ${b}`), '');
  L.push('## Hồ sơ', '');
  L.push(row(['Chỉ tiêu', 'Giá trị']), row(['---', '---:']));
  L.push(row(['Giá đóng cửa', `${vn(price.close)} (${dmy(price.date)})`]));
  L.push(row(['Đỉnh / đáy 52 tuần', `${vn(price.high52)} (${dmy(price.high52Date)}) / ${vn(price.low52)} (${dmy(price.low52Date)})`]));
  L.push(row(['Vốn hóa', bn(profile.marketCapBn)]));
  L.push(row(['Cổ phiếu lưu hành', vn(profile.sharesOutstanding, 0)]));
  L.push(row(['Tự do chuyển nhượng', pct(profile.freeFloatPct)]));
  L.push(row(['Sở hữu Nhà nước / khối ngoại', `${pct(profile.stateOwnershipPct)} / ${pct(profile.foreignOwnershipPct, 2)}`]), '');
  L.push('## Kết quả kinh doanh theo quý', '');
  const bank = profile.template === 'bank';
  if (bank) {
    L.push(row(['Quý', 'TN lãi thuần (tỷ)', '±% cùng kỳ', 'TN hoạt động (tỷ)', '±% cùng kỳ', 'LN ròng (tỷ)', '±% cùng kỳ', 'EPS 4 quý', 'ROE', 'NIM', 'Nợ xấu', 'Bao phủ']));
    L.push(row(['---', ...Array(11).fill('---:')]));
    for (const q of quarters.slice(0, 12)) {
      L.push(row([quarterVi(q.period), vn(q.netInterestIncomeBn, 0), spct(q.netInterestIncomeYoYPct), vn(q.revenueBn, 0), spct(q.revenueYoYPct), vn(q.netProfitBn, 0), spct(q.netProfitYoYPct),
        vn(q.epsTtm, 0), pct(q.roePct), pct(q.nimPct, 2), pct(q.nplPct, 2), pct(q.coveragePct, 0)]));
    }
  } else {
    const tpl = profile.template;
    const lastCol = tpl === 'securities' ? ['Ký quỹ/VCSH', (q) => pct(q.marginLoansToEquityPct, 0)]
      : tpl === 'insurance' ? ['Tỷ lệ kết hợp', (q) => pct(q.combinedRatioPct)]
      : ['Biên gộp', (q) => pct(q.grossMarginPct ?? q.grossMarginTtmPct)];
    L.push(row(['Quý', 'Doanh thu (tỷ)', '±% cùng kỳ', 'LN ròng (tỷ)', '±% cùng kỳ', 'EPS 4 quý', 'ROE', lastCol[0]]));
    L.push(row(['---', ...Array(7).fill('---:')]));
    for (const q of quarters.slice(0, 12)) {
      L.push(row([quarterVi(q.period), vn(q.revenueBn, 0), spct(q.revenueYoYPct), vn(q.netProfitBn, 0), spct(q.netProfitYoYPct), vn(q.epsTtm, 0), pct(q.roePct), lastCol[1](q)]));
    }
  }
  L.push('', '## Theo năm', '');
  if (bank) {
    L.push(row(['Năm', 'TN lãi thuần (tỷ)', 'TN hoạt động (tỷ)', 'LN ròng (tỷ)', '±%', 'EPS', 'ROE']), row(['---', ...Array(6).fill('---:')]));
    for (const y of years) L.push(row([String(y.year), vn(y.netInterestIncomeBn, 0), vn(y.revenueBn, 0), vn(y.netProfitBn, 0), spct(y.netProfitYoYPct), vn(y.eps, 0), pct(y.roePct)]));
  } else {
    L.push(row(['Năm', 'Doanh thu (tỷ)', 'LN ròng (tỷ)', '±%', 'EPS', 'ROE']), row(['---', ...Array(5).fill('---:')]));
    for (const y of years) L.push(row([String(y.year), vn(y.revenueBn, 0), vn(y.netProfitBn, 0), spct(y.netProfitYoYPct), vn(y.eps, 0), pct(y.roePct)]));
  }
  if (fa.growth?.ytd) L.push('', `Lũy kế ${fa.growth.ytd.quarters} quý ${fa.growth.ytd.year}: LN ròng ${bn(fa.growth.ytd.netProfitBn)} (${spct(fa.growth.ytd.netProfitYoYPct)} so với cùng kỳ).`);
  L.push('', '## CANSLIM', '', canslim.text, '');
  L.push(row(['Chữ', 'Tiêu chí', 'Giá trị', 'Kết luận', 'Ghi chú']), row(['---', '---', '---:', '---', '---']));
  for (const c of canslim.criteria) {
    const val = typeof c.value === 'number' ? `${vn(c.value, c.unit === 'lần' ? 2 : 1)}${c.unit.startsWith('%') ? '%' : c.unit === 'điểm %' ? ' đ%' : ''}` : (c.evidence?.label ?? c.value ?? '—');
    L.push(row([c.key, c.name, val, VERDICT_VI[c.verdict], c.note.replace(/\|/g, '/')]));
  }
  L.push('', '## Định giá', '');
  L.push(row(['Bội số', 'Hiện tại', 'VNDirect', 'TB 1 năm', 'TB 3 năm', 'TB 5 năm', 'Phân vị 5 năm']), row(['---', '---:', '---:', '---:', '---:', '---:', '---:']));
  for (const [name, b] of [['P/E', V.pe], ['P/B', V.pb]]) {
    L.push(row([name, vn(b.current, 2), b.vndirect ? `${vn(b.vndirect.value, 2)} (${dmy(b.vndirect.date)})` : '—', vn(b.stats.y1?.mean, 2), vn(b.stats.y3?.mean, 2), vn(b.stats.y5?.mean, 2), isNum(b.stats.y5?.percentile) ? `${vn(b.stats.y5.percentile, 1)}%` : '—']));
  }
  L.push('', `EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ, BVPS ${vn(V.pb.bvps, 0)}đ. Bội số hiện tại tính ở giá đóng cửa ${vn(price.close)}.`, '');
  if (V.zones.length) {
    L.push(`Vùng định giá theo ${V.primary === 'pb' ? 'P/B' : 'P/E'} ${V.verdict?.windowYears ?? 5} năm (${V.verdict?.method === 'p20-p80' ? 'phân vị 20–80 quanh trung vị, vì phân phối lệch' : 'trung bình ± 1 độ lệch chuẩn'}):`, '');
    L.push(row(['Vùng', 'Bội số', 'Giá (nghìn đồng)', 'Hiện tại']), row(['---', '---', '---', '---']));
    for (const z of V.zones) {
      const m = z.from == null ? `dưới ${vn(z.to, 2)}` : z.to == null ? `trên ${vn(z.from, 2)}` : `${vn(z.from, 2)}–${vn(z.to, 2)}`;
      const p = z.priceFrom == null ? `dưới ${vn(z.priceTo)}` : z.priceTo == null ? `trên ${vn(z.priceFrom)}` : `${vn(z.priceFrom)}–${vn(z.priceTo)}`;
      L.push(row([z.zone, m, p, z.current ? '◀' : '']));
    }
  }
  if (vsRoeText(V)) L.push('', vsRoeText(V));
  if (vsPeersText(V)) L.push('', vsPeersText(V));
  if (ttmSkewText(fa)) L.push('', ttmSkewText(fa));
  const J = V.justifiedPb;
  if (J) {
    L.push('', `P/B hợp lý theo ROE = (ROE − g) / (r − g) với ROE ${pct(J.roePct)} (4 quý), r ${J.costOfEquityPct}%, g ${J.growthPct}%: ${J.applicable ? `${times(J.value)}, giá tương ứng ${vn(J.price)}` : 'không áp dụng (ROE không vượt g)'}. P/B hiện tại tương đương ROE kỳ vọng ${pct(J.impliedRoePct)}. Phép tính theo giả định, không phải dự báo giá.`, '');
    if (J.normalized) L.push(`Khi ${J.normalized.basis}: ROE ${pct(J.normalized.roePct)}, P/B hợp lý ${J.normalized.applicable ? `${times(J.normalized.pb)}, giá tương ứng ${vn(J.normalized.price)}` : 'không áp dụng'}${V.verdict?.vsRoe?.basis === 'normalized' ? ' — vùng theo ROE (verdict.vsRoe) đọc trên số này' : ''}.`, '');
    if (J.roeAxis?.length) {
      L.push(row(['ROE dùng', 'ROE', `P/B hợp lý (r ${J.costOfEquityPct}%, g ${J.growthPct}%)`, 'Giá tương ứng']), row(['---', '---:', '---:', '---:']));
      for (const x of J.roeAxis) L.push(row([x.label, pct(x.roePct), isNum(x.pb) ? times(x.pb) : '—', vn(x.price)]));
      L.push('');
    }
    L.push(row(['r \\ g', ...[...new Set(J.sensitivity.map((x) => x.growthPct))].map((g) => `g ${g}%`)]), row(['---', ...[...new Set(J.sensitivity.map((x) => x.growthPct))].map(() => '---:')]));
    for (const r of [...new Set(J.sensitivity.map((x) => x.costOfEquityPct))]) {
      L.push(row([`r ${r}%`, ...J.sensitivity.filter((x) => x.costOfEquityPct === r).map((x) => (isNum(x.pb) ? `${vn(x.pb, 2)} · ${vn(x.price)}` : '—'))]));
    }
  }
  if (V.peers?.members?.length) {
    L.push('', `## So sánh nhóm ${V.peers.group}`, '');
    L.push(row(['Mã', 'P/E', 'P/B', 'ROE', 'Vốn hóa (tỷ)']), row(['---', '---:', '---:', '---:', '---:']));
    for (const m of V.peers.members) L.push(row([m.self ? `**${m.symbol}**` : m.symbol, vn(m.pe, 2), vn(m.pb, 2), pct(m.roePct), vn(m.marketCapBn, 0)]));
    L.push(row(['Trung vị (trừ mã này)', vn(V.peers.median.pe, 2), vn(V.peers.median.pb, 2), pct(V.peers.median.roePct), '']));
  }
  const AQ = fa.assetQuality?.qoq;
  if (AQ) {
    L.push('', `## Chất lượng tài sản so với quý trước (${quarterVi(AQ.prevPeriod)} → ${quarterVi(AQ.period)})`, '');
    L.push(row(['Chỉ tiêu', quarterVi(AQ.prevPeriod), quarterVi(AQ.period), 'Thay đổi', 'Cờ']), row(['---', '---:', '---:', '---:', '---']));
    if (AQ.creditCostPct) L.push(row(['Chi phí tín dụng (4 quý)', pct(AQ.creditCostPct.prev, 2), pct(AQ.creditCostPct.now, 2), `×${vn(AQ.creditCostPct.ratio, 2)}`, AQ.creditCostPct.flag ? 'credit-cost-up' : '']));
    if (AQ.nplPct) L.push(row(['Nợ xấu', pct(AQ.nplPct.prev, 2), pct(AQ.nplPct.now, 2), `${AQ.nplPct.changePts > 0 ? '+' : ''}${vn(AQ.nplPct.changePts, 2)} điểm %`, AQ.nplPct.flag ? 'npl-up-qoq' : '']));
    if (AQ.coveragePct) L.push(row(['Bao phủ nợ xấu', pct(AQ.coveragePct.prev, 0), pct(AQ.coveragePct.now, 0), `${AQ.coveragePct.changePts > 0 ? '+' : ''}${vn(AQ.coveragePct.changePts, 1)} điểm %`, AQ.coveragePct.flag ? 'coverage-down-qoq' : '']));
    if (AQ.toiVsProfit) L.push(row(['TN hoạt động vs LN ròng (±% cùng kỳ)', spct(AQ.toiVsProfit.toiYoYPct), spct(AQ.toiVsProfit.profitYoYPct), `${vn(AQ.toiVsProfit.gapPts, 1)} điểm %`, AQ.toiVsProfit.flag ? 'income-not-profit' : '']));
  }
  L.push('', '## Cổ tức', '', `Tỷ suất cổ tức ${pct(dividends.yieldPct, 2)}${dividends.yieldDate ? ` (${dmy(dividends.yieldDate)})` : ''}, tỷ lệ chi trả 4 quý ${pct(dividends.payoutPct)}${isNum(dividends.paidTtmBn) ? `, đã trả ${bn(dividends.paidTtmBn)} trong 4 quý` : ''}.`);
  if (fa.strengths?.length) L.push('', '## Điểm tựa', '', ...fa.strengths.map((r) => `- ${r.text}`));
  L.push('', '## Cần theo dõi', '', ...risks.map((r) => `- ${r.text}`));
  L.push('', '## Nguồn', '', ...sources.map((s) => `- ${s.name}${s.fetchedAt ? ` · ${vnTime(s.fetchedAt)}` : ''}${s.url ? ` · ${s.url}` : ''}${s.file ? ` · ${s.file}` : ''}`));
  L.push('', `_${rules().disclaimer}_`);
  return L.join('\n') + '\n';
};

/** What holds up, from the data: each item {key, text}. The mirror of risksOf, same numbers as the json. */
export const strengthsOf = (fa) => {
  const out = [];
  const {quarters, profile, valuation: V, dividends} = fa;
  const q0 = quarters[0];
  if (!q0) return out;
  const add = (key, text) => out.push({key, text});
  if (isNum(q0.roePct) && q0.roePct >= 15) add('roe', `ROE ${pct(q0.roePct)}, sinh lời trên vốn chủ ở mức cao.`);
  if (profile.template === 'bank') {
    const aq = new Set(fa.assetQuality?.qoq?.flags ?? []);
    if (isNum(q0.coveragePct) && q0.coveragePct >= 150 && !aq.has('coverage-down-qoq')) add('coverage', `Bao phủ nợ xấu ${pct(q0.coveragePct, 0)}: quỹ dự phòng lớn hơn nhiều so với nợ xấu.`);
    if (isNum(q0.nplPct) && q0.nplPct < 1.5 && !aq.has('npl-up-qoq')) add('npl', `Nợ xấu ${pct(q0.nplPct, 2)}, ở mức thấp.`);
    if (isNum(q0.revenueYoYPct) && q0.revenueYoYPct >= 15 && !aq.has('income-not-profit')) add('toi', `Thu nhập hoạt động ${quarterVi(q0.period)} ${spct(q0.revenueYoYPct)} so với cùng kỳ.`);
  } else {
    if (isNum(q0.grossMarginTtmPct) && q0.grossMarginTtmPct >= 25) add('margin', `Biên lợi nhuận gộp 4 quý ${pct(q0.grossMarginTtmPct)}.`);
    if (isNum(q0.debtToEquity) && q0.debtToEquity < 0.5) add('leverage', `Nợ vay chỉ bằng ${vn(q0.debtToEquity, 2)} lần vốn chủ.`);
    if (isNum(q0.revenueYoYPct) && q0.revenueYoYPct >= 15) add('sales', `Doanh thu ${quarterVi(q0.period)} ${spct(q0.revenueYoYPct)} so với cùng kỳ.`);
  }
  if (V?.verdict?.zone === rules().valuation.zoneWords.low) {
    const m = V.primary === 'pb' ? 'P/B' : 'P/E';
    add('cheap', `${m} ${vn(V.verdict.current, 2)} lần, phân vị ${vn(V.verdict.percentile, 1)}% của ${V.verdict.windowYears} năm: vùng định giá thấp so với chính lịch sử.`);
  }
  if (isNum(dividends?.yieldPct) && dividends.yieldPct >= 3) add('dividend', `Tỷ suất cổ tức ${pct(dividends.yieldPct, 2)}.`);
  return out;
};
