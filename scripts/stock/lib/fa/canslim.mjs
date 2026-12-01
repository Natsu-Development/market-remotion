/**
 * CANSLIM scorecard of one stock — pure, no network. Thresholds live in rules.json `canslim` (O'Neil's numbers, a
 * VN cushion for warn); each letter returns {key, name, value, unit, threshold, verdict, evidence, note}.
 *
 *   C  latest quarter's net profit YoY (= EPS YoY on the same year's share base), acceleration, sales growth
 *   A  3-year CAGR of trailing-four-quarter net profit (EPS history is not restated for stock dividends) + ROE
 *   N  close vs the 52-week high; new products / management need a human reader
 *   S  up-volume / down-volume over 50 sessions; share issues and ESOP as evidence
 *   L  the terminal's RS 52W (the user's screener)
 *   I  foreign ownership change over 4 quarters (percentage points)
 *   M  the market-review state of the session
 */
import {isNum, pct, quarterVi, round, rules, spct, vn} from './format.mjs';
import {ttmCagr} from './series.mjs';

const changeWord = (p) => (p >= 1 ? 'tăng' : p <= -1 ? 'giảm' : 'đi ngang');
const grade = (x, pass, warn, higherIsBetter = true) => {
  if (!isNum(x)) return 'na';
  if (higherIsBetter) return x >= pass ? 'pass' : x >= warn ? 'warn' : 'fail';
  return x <= pass ? 'pass' : x <= warn ? 'warn' : 'fail';
};
const down = (v) => (v === 'pass' ? 'warn' : v === 'warn' ? 'fail' : v);
const r1 = (x) => round(x, 1);
const r2 = (x) => round(x, 2);

export const letterC = (quarters, R = rules().canslim.C, {revenueLabel = 'Doanh thu'} = {}) => {
  const q0 = quarters[0], q1 = quarters[1];
  const value = q0?.netProfitYoYPct ?? q0?.epsYoYPct ?? null;
  const verdict = grade(value, R.passPct, R.warnPct);
  const prev = q1?.netProfitYoYPct ?? q1?.epsYoYPct ?? null;
  const sales = q0?.revenueYoYPct ?? null;
  const parts = [];
  if (isNum(value)) parts.push(`Lợi nhuận ${quarterVi(q0.period)} ${changeWord(value)} ${Math.abs(value) < 1 ? spct(value) : pct(Math.abs(value))} so với cùng kỳ (ngưỡng ${R.passPct}%).`);
  if (isNum(value) && isNum(prev)) parts.push(value > prev ? `Tốc độ nhanh hơn ${quarterVi(q1.period)} (${spct(prev)}).` : `Chậm lại so với ${quarterVi(q1.period)} (${spct(prev)}).`);
  if (isNum(sales)) parts.push(`${revenueLabel} cùng quý ${changeWord(sales)}${Math.abs(sales) < 1 ? '' : ` ${pct(Math.abs(sales))}`}.`);
  return {
    key: 'C', name: R.name, value: r1(value), unit: '%', threshold: {pass: R.passPct, warn: R.warnPct}, verdict,
    evidence: {period: q0?.period ?? null, netProfitBn: r1(q0?.netProfitBn), netProfitYoYPct: r1(value), prevPeriod: q1?.period ?? null,
      prevYoYPct: r1(prev), accelerating: isNum(value) && isNum(prev) ? value > prev : null, revenueYoYPct: r1(sales), salesPassPct: R.salesPassPct},
    note: parts.join(' ') || 'Chưa có số lợi nhuận quý.',
  };
};

export const letterA = (quarters, R = rules().canslim.A) => {
  const q0 = quarters[0];
  const growth = q0?.netProfit3yCagrPct ?? ttmCagr(quarters, R.years);
  const roe = q0?.roePct ?? null;
  let verdict = grade(growth, R.growthPassPct, R.growthWarnPct);
  const roeV = grade(roe, R.roePassPct, R.roeWarnPct);
  if (verdict !== 'na' && roeV === 'fail') verdict = down(verdict);
  const parts = [];
  if (isNum(growth)) parts.push(`Lợi nhuận ròng 4 quý ${growth >= 0 ? 'tăng' : 'giảm'} kép ${pct(Math.abs(growth))}/năm trong ${R.years} năm${isNum(q0?.netProfitTtm3yAgoBn) ? `, từ ${vn(q0.netProfitTtm3yAgoBn, 0)} lên ${vn(q0.netProfitTtmBn, 0)} tỷ` : ''} (ngưỡng ${R.growthPassPct}%).`);
  if (isNum(roe)) parts.push(`ROE ${pct(roe)}, ${roe >= R.roePassPct ? 'đạt' : 'dưới'} mức ${R.roePassPct}%.`);
  return {
    key: 'A', name: R.name, value: r1(growth), unit: '%/năm', threshold: {pass: R.growthPassPct, warn: R.growthWarnPct, roePass: R.roePassPct}, verdict,
    evidence: {netProfit3yCagrPct: r2(growth), netProfitTtmBn: r1(q0?.netProfitTtmBn), netProfitTtm3yAgoBn: r1(q0?.netProfitTtm3yAgoBn),
      roePct: r1(roe), roeVerdict: roeV, netProfit3yAvgGrowthVndirectPct: r2(q0?.netProfit3yAvgGrowthVndirectPct)},
    note: parts.join(' ') || 'Chưa đủ lịch sử lợi nhuận.',
  };
};

export const letterN = (price, R = rules().canslim.N) => {
  const v = price?.fromHighPct ?? null;
  const verdict = isNum(v) ? (v >= -R.passWithinPct ? 'pass' : v >= -R.warnWithinPct ? 'warn' : 'fail') : 'na';
  const note = isNum(v)
    ? `Giá ${vn(price.close)} ${v >= -0.05 ? 'đang ở đỉnh 52 tuần' : `thấp hơn ${pct(Math.abs(v))} so với đỉnh 52 tuần ${vn(price.high52)}`} (ngưỡng: cách đỉnh trong vòng ${R.passWithinPct}%). Sản phẩm, lãnh đạo hay câu chuyện mới: cần người đọc tin tức, số liệu không cho biết.`
    : 'Chưa có giá 52 tuần.';
  return {
    key: 'N', name: R.name, value: r1(v), unit: '% so với đỉnh', threshold: {passWithin: R.passWithinPct, warnWithin: R.warnWithinPct}, verdict,
    evidence: {close: r2(price?.close), high52: r2(price?.high52), high52Date: price?.high52Date ?? null, low52: r2(price?.low52), fromHighPct: r1(v)},
    note, needsReader: true,
  };
};

export const letterS = (volume, quarters, R = rules().canslim.S) => {
  const ud = volume?.udRatio ?? null;
  let verdict = grade(ud, R.udPass, R.udWarn);
  const q0 = quarters[0];
  const q4 = quarters.find((q) => q0 && q.fiscalDate === `${Number(q0.fiscalDate.slice(0, 4)) - 1}${q0.fiscalDate.slice(4)}`);
  const sharesChangePct = isNum(q0?.shares) && isNum(q4?.shares) && q4.shares > 0 ? (q0.shares / q4.shares - 1) * 100 : null;
  const esop = q0?.esopPct ?? null;
  const issue = q0?.sharesIssuePct ?? null;
  if (verdict === 'pass' && ((isNum(esop) && esop > R.esopWarnPct) || (isNum(issue) && issue > R.issueWarnPct))) verdict = 'warn';
  const parts = [];
  if (isNum(ud)) parts.push(`${volume.sessions} phiên gần nhất, khối lượng các phiên tăng bằng ${vn(ud, 2)} lần các phiên giảm (ngưỡng ${vn(R.udPass, 1)}).`);
  if (isNum(sharesChangePct)) parts.push(Math.abs(sharesChangePct) < 0.05 ? 'Số cổ phiếu lưu hành không đổi trong 4 quý.' : `Số cổ phiếu lưu hành ${sharesChangePct > 0 ? 'tăng' : 'giảm'} ${pct(Math.abs(sharesChangePct))} trong 4 quý.`);
  if (isNum(esop) && esop > 0) parts.push(`ESOP năm gần nhất ${pct(esop)}.`);
  if (isNum(q0?.freeFloatPct)) parts.push(`Tỷ lệ tự do chuyển nhượng ${pct(q0.freeFloatPct)}.`);
  return {
    key: 'S', name: R.name, value: r2(ud), unit: 'lần', threshold: {pass: R.udPass, warn: R.udWarn}, verdict,
    evidence: {sessions: volume?.sessions ?? null, upVolume: volume?.upVolume ?? null, downVolume: volume?.downVolume ?? null, udRatio: r2(ud),
      shares: q0?.shares ?? null, sharesChange4qPct: r1(sharesChangePct), sharesIssuePct: r1(issue), esopPct: r1(esop), freeFloatPct: r1(q0?.freeFloatPct), buybacks3y: q0?.buybacks3y ?? null},
    note: parts.join(' ') || 'Chưa có dữ liệu khối lượng.',
  };
};

export const letterL = (rs, R = rules().canslim.L) => {
  const v = rs?.[R.field] ?? null;
  const verdict = grade(v, R.passRs, R.warnRs);
  const note = isNum(v)
    ? `RS 52 tuần ${v}, RS 3 tháng ${rs.rs_3m ?? '—'}, RS 1 tháng ${rs.rs_1m ?? '—'} trên terminal (ngưỡng ${R.passRs}).`
    : 'Không có RS của mã này trên terminal cho phiên này.';
  return {
    key: 'L', name: R.name, value: v, unit: 'RS', threshold: {pass: R.passRs, warn: R.warnRs}, verdict,
    evidence: {rs_52w: rs?.rs_52w ?? null, rs_9m: rs?.rs_9m ?? null, rs_6m: rs?.rs_6m ?? null, rs_3m: rs?.rs_3m ?? null, rs_1m: rs?.rs_1m ?? null, source: rs?._source ?? null},
    note,
  };
};

export const letterI = (quarters, R = rules().canslim.I) => {
  const q0 = quarters[0];
  const back = quarters.find((q) => q0 && q.fiscalDate === `${Number(q0.fiscalDate.slice(0, 4)) - 1}${q0.fiscalDate.slice(4)}`) ?? quarters[R.quarters];
  const now = q0?.foreignPct ?? null, then = back?.foreignPct ?? null;
  const change = isNum(now) && isNum(then) ? now - then : null;
  const verdict = !isNum(change) ? 'na' : change >= R.passChangePp ? 'pass' : change <= R.failChangePp ? 'fail' : 'warn';
  const parts = [];
  if (isNum(now)) parts.push(`Khối ngoại sở hữu ${pct(now, 2)}${isNum(change) ? `, ${Math.abs(change) < 0.05 ? 'gần như không đổi' : `${change > 0 ? 'tăng' : 'giảm'} ${vn(Math.abs(change), 2)} điểm %`} so với ${quarterVi(back.period)}` : ''}.`);
  if (isNum(q0?.statePct) && q0.statePct > 0.5) parts.push(`Nhà nước nắm ${pct(q0.statePct)}.`);
  parts.push('Số liệu quỹ trong nước chưa có ở nguồn này.');
  return {
    key: 'I', name: R.name, value: r2(change), unit: 'điểm %', threshold: {pass: R.passChangePp, fail: R.failChangePp}, verdict,
    evidence: {foreignPct: r2(now), foreignPctBefore: r2(then), beforePeriod: back?.period ?? null, statePct: r2(q0?.statePct)},
    note: parts.join(' '),
  };
};

export const letterM = (market, R = rules().canslim.M) => {
  if (!market?.status) {
    return {key: 'M', name: R.name, value: null, unit: 'trạng thái', threshold: {pass: R.pass}, verdict: 'na', evidence: {}, note: 'Chưa có trạng thái thị trường của phiên này.'};
  }
  let verdict = R.pass.includes(market.status) ? 'pass' : R.warn.includes(market.status) ? 'warn' : R.fail.includes(market.status) ? 'fail' : 'na';
  if (verdict === 'pass' && isNum(market.ddCount) && market.ddCount >= R.dangerAt) verdict = 'warn';
  const since = market.sinceDm ? ` từ ${market.sinceDm}` : '';
  const day = isNum(market.rallyDay) ? `, ngày ${market.rallyDay}` : '';
  const dd = isNum(market.ddCount) ? `, ${market.ddCount} phiên phân phối` : '';
  const tail = verdict === 'pass' ? 'đúng điều kiện chữ M.' : 'chưa phải xu hướng tăng xác nhận mà chữ M đòi hỏi.';
  return {
    key: 'M', name: R.name, value: market.status, unit: 'trạng thái', threshold: {pass: R.pass, warn: R.warn}, verdict,
    evidence: {status: market.status, label: market.label, since: market.since ?? null, rallyDay: market.rallyDay ?? null, ddCount: market.ddCount ?? null, asOf: market.asOf ?? null, source: market.source ?? null},
    note: `VN-Index ở trạng thái ${market.label}${day}${since}${dd}: ${tail}`,
  };
};

/** The seven letters, the tally and the overall read. */
export const canslimOf = ({quarters, price, volume, rs, market, revenueLabel}, R = rules().canslim) => {
  const criteria = [
    letterC(quarters, R.C, {revenueLabel}), letterA(quarters, R.A), letterN(price, R.N), letterS(volume, quarters, R.S),
    letterL(rs, R.L), letterI(quarters, R.I), letterM(market, R.M),
  ];
  const score = {pass: 0, warn: 0, fail: 0, na: 0};
  for (const c of criteria) score[c.verdict]++;
  const m = criteria.find((c) => c.key === 'M');
  const key = score.pass >= R.overall.strong && m.verdict === 'pass' ? 'strong' : score.pass >= R.overall.partial ? 'partial' : 'weak';
  const word = {strong: 'đạt CANSLIM', partial: 'đạt một phần', weak: 'chưa đạt CANSLIM'}[key];
  const passed = criteria.filter((c) => c.verdict === 'pass').map((c) => c.key);
  return {
    criteria,
    score,
    verdict: word,
    verdictKey: key,
    passed,
    text: `Đạt ${score.pass}/7 tiêu chí${passed.length ? ` (${passed.join(', ')})` : ''}: ${word}.`,
  };
};
