/**
 * The valuation pages of the FA report (fundamental-analysis/2): the cover's intrinsic-value box and small football
 * field, the "giá trị nội tại theo mô hình" page (every method on one axis, its range, weight and key assumptions) and
 * the sensitivity + assumptions page. Values per share in nghìn đồng, read from fa.json (valuation.models, .range,
 * .reverse, .costOfCapital, .growth, .roe); the sentences are summary.mjs's, so the PDF says what the json says.
 */
import {bn, dmy, isNum, pct, quarterVi, rules, vn} from './format.mjs';
import {reverseText, vsIntrinsicText} from './summary.mjs';
import {C, esc, footballField} from './svg.mjs';

const ZONE_CLASS = {below: 'low', inside: 'fair', above: 'high'};
const WHERE = {below: 'thấp hơn vùng', inside: 'nằm trong vùng', above: 'cao hơn vùng'};
/** 30 -> "30%", 44.44 -> "44,4%". */
const wPct = (x) => (isNum(x) ? pct(x, Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1) : '—');
const SHORT = {valueDriverPe: 'P/E theo ROE và tăng trưởng'};

const ctxOf = (fa) => {
  const V = fa.valuation;
  const G = V.range ?? null;
  const W = G?.weights ?? {};
  const models = V.models ?? [];
  const weighted = (m) => m.applicable && (W[m.key] ?? 0) > 0;
  return {V, G, W, models, weighted, mName: V.primary === 'pb' ? 'P/B' : 'P/E', price: fa.price.close, n: Object.keys(W).length};
};

/** The cover's second verdict: the blended intrinsic range, where the price sits, what the price assumes. */
export const intrinsicBox = (fa) => {
  const {G, n} = ctxOf(fa);
  if (!G) return `<div class="verdict fair"><div class="vk">Vùng giá trị nội tại tổng hợp</div><div class="vv">—</div><div class="vs">Không phương pháp nào áp dụng được với số liệu hiện có.</div></div>`;
  const gap = isNum(G.gapPct) ? `, điểm giữa ${G.gapPct >= 0 ? 'cao hơn' : 'thấp hơn'} giá ${pct(Math.abs(G.gapPct))}` : '';
  const rev = reverseText(fa);
  return `<div class="verdict ${ZONE_CLASS[G.zone] ?? 'fair'}">
      <div class="vk">Vùng giá trị nội tại tổng hợp · ${n} phương pháp</div>
      <div class="vv">${vn(G.lo)} – ${vn(G.hi)}</div>
      <div class="vs">nghìn đồng/cp · điểm giữa ${vn(G.base)} · giá ${vn(fa.price.close)} ${WHERE[G.zone] ?? ''}${gap}</div>
      ${rev ? `<div class="vroe">${esc(rev)}</div>` : ''}
      <div class="vroe dim">Giá trị theo mô hình và giả định, không phải dự báo giá.</div>
    </div>`;
};

/** Rows of the football field: every method in fa.json's order (compact: only the weighted ones). */
const rowsOf = (fa, {compact = false} = {}) => {
  const {models, W, weighted} = ctxOf(fa);
  return models.filter((m) => !compact || weighted(m)).map((m) => {
    const w = W[m.key];
    const sub = weighted(m) ? `trọng số ${wPct(w)}${isNum(m.weightPct) && Math.abs(m.weightPct - w) > 0.05 ? ` (gốc ${wPct(m.weightPct)})` : ''}`
      : !m.applicable ? `không áp dụng · trọng số gốc ${wPct(m.weightPct ?? 0)}`
      : m.kind === 'history' ? 'bối cảnh · trọng số 0' : 'tham khảo · trọng số 0';
    const label = compact ? `${SHORT[m.key] ?? m.label} · ${wPct(w)}` : m.label;
    return {label, sub, lo: m.lo, base: m.base, hi: m.hi, weighted: weighted(m), applicable: m.applicable, why: m.why};
  });
};

/** The cover's small football field (weighted methods, blend band, price line) with its caption. */
export const coverField = (fa) => {
  const {G} = ctxOf(fa);
  if (!G) return '';
  const svg = footballField({rows: rowsOf(fa, {compact: true}), price: fa.price.close, blend: G, blendLabel: 'Tổng hợp có trọng số', compact: true, rowH: 19, labelW: 178});
  return `<div class="mini">${svg}<div class="cap">Giá trị nội tại theo từng phương pháp (nghìn đồng/cp): thanh là khoảng từ bảng độ nhạy, vạch đen là điểm giữa, nền vàng là vùng tổng hợp, đường cam là giá ${dmy(fa.price.date)}.</div></div>`;
};

/** One line of key assumptions per method (the json's own inputs). */
const assumptionsOf = (m, fa) => {
  const A = m.assumptions ?? {};
  const V = fa.valuation, Cc = V.costOfCapital ?? {};
  const gT = pct(A.terminalGrowthPct ?? Cc.terminalGrowthPct, 0);
  if (!m.applicable) return esc(m.why ?? '');
  switch (m.key) {
    case 'fcfe':
      return `FCFE gốc ${bn(A.baseFcfeBn)} = lợi nhuận ${bn(A.npBaseBn)} × (1 − tái đầu tư ${pct(A.reinvestRatePct)}); tăng ${pct(A.g1Pct, 2)}/năm trong ${A.years} năm rồi ${gT}; r ${pct(A.costOfEquityPct, 2)}; ROE dài hạn ${pct(A.terminalRoePct, 2)}`;
    case 'fcff': {
      const nd = isNum(A.netDebtBn) ? (A.netDebtBn < 0 ? `cộng tiền ròng ${bn(-A.netDebtBn)}` : `trừ nợ ròng ${bn(A.netDebtBn)}`) : '';
      return `NOPAT ${bn(A.nopatBn)}, tái đầu tư ${pct(A.reinvestRatePct)}; tăng ${pct(A.g1Pct, 2)}/năm trong ${A.years} năm rồi ${gT}; WACC ${pct(A.waccPct, 2)}; ${nd}${isNum(A.minorityBn) && A.minorityBn > 0 ? `, trừ lợi ích cổ đông không kiểm soát ${bn(A.minorityBn)}` : ''}`;
    }
    case 'rim':
      return `BVPS ${vn(A.bvps)}; ROE ${pct(A.roeStartPct)} về ${pct(A.roeEndPct, 2)} trong ${A.fadeYears} năm; giữ lại ${pct(A.retentionPct)} lợi nhuận; r ${pct(A.costOfEquityPct, 2)}, g ${gT}`;
    case 'gordonPb':
      return `P/B ${vn(m.multiple)} = (ROE ${pct(A.roePct)} − g ${gT}) / (r ${pct(A.costOfEquityPct, 2)} − g), × BVPS ${vn(A.bvps)}`;
    case 'valueDriverPe':
      return `P/E ${vn(m.multiple)} × EPS ${vn(A.eps, 0)}đ; tỷ lệ chi trả ${pct(A.payoutPct)} = 1 − g/ROE với ROE ${pct(A.roePct)}, r ${pct(A.costOfEquityPct, 2)}, g ${gT}`;
    case 'peers': {
      const pb = V.primary === 'pb';
      const eps = V.models.find((x) => x.key === 'valueDriverPe')?.assumptions?.eps ?? V.pe.epsTtm;
      const fit = m.fit?.usable ? `; hồi quy P/B theo ROE của nhóm (R² ${vn(m.fit.r2, 2)}) cho ${vn(m.fit.pbAtRoe)}` : '';
      return `${pb ? 'P/B' : 'P/E'} trung vị ${vn(m.multiple)} (tứ phân vị ${vn(m.iqr?.[0])}–${vn(m.iqr?.[1])}) của ${m.n} mã ngày ${dmy(m.date)}, × ${pb ? `BVPS ${vn(V.pb.bvps, 0)}đ` : `EPS ${vn(eps, 0)}đ`}${fit}`;
    }
    case 'history': {
      const pb = V.primary === 'pb';
      return `${pb ? 'P/B' : 'P/E'} ${m.method === 'p20-p80' ? 'trung vị' : 'trung bình'} 5 năm ${vn(m.multiple)} (dải ${vn(m.band?.[0])}–${vn(m.band?.[1])}${m.method === 'p20-p80' ? ', phân vị 20–80' : ''}) × ${pb ? `BVPS ${vn(V.pb.bvps, 0)}đ` : `EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ`}`;
    }
    default:
      return '';
  }
};

/** Page: every method on one axis, the table of methods, where the price sits and what it assumes. */
export const valuationByMethodPage = (fa) => {
  const {V, G, W, models, weighted, mName} = ctxOf(fa);
  if (!models.length) return '';
  const field = footballField({rows: rowsOf(fa), price: fa.price.close, priceLabel: `Giá ${vn(fa.price.close)} (${dmy(fa.price.date)})`, blend: G,
    blendLabel: 'Vùng tổng hợp', blendSub: G ? `${Object.keys(W).length} phương pháp có trọng số` : ''});
  const vsI = vsIntrinsicText(fa), rev = reverseText(fa);
  const rows = models.map((m) => {
    const w = W[m.key];
    const wCell = weighted(m) ? `<b>${wPct(w)}</b>${isNum(m.weightPct) && Math.abs(m.weightPct - w) > 0.05 ? `<br><span class="dim">gốc ${wPct(m.weightPct)}</span>` : ''}`
      : m.applicable ? '<span class="dim">0</span>' : `<span class="dim">— (gốc ${wPct(m.weightPct ?? 0)})</span>`;
    return `<tr class="${m.applicable ? '' : 'na'}"><td class="ml">${esc(m.label)}${m.kind === 'history' ? '<br><span class="dim">bối cảnh</span>' : ''}</td><td>${m.applicable ? `<b>${vn(m.base)}</b>` : '—'}</td><td>${m.applicable ? `${vn(m.lo)}–${vn(m.hi)}` : '—'}</td><td>${wCell}</td><td class="as">${assumptionsOf(m, fa)}</td></tr>`;
  }).join('');
  const blendRow = G ? `<tr class="median"><td class="ml">Vùng tổng hợp</td><td><b>${vn(G.base)}</b></td><td><b>${vn(G.lo)}–${vn(G.hi)}</b></td><td>100%</td><td class="as">Giá ${vn(fa.price.close)} ${WHERE[G.zone] ?? ''}${isNum(G.gapPct) ? `; điểm giữa ${G.gapPct >= 0 ? 'cao hơn' : 'thấp hơn'} giá ${pct(Math.abs(G.gapPct))}` : ''}</td></tr>` : '';
  return `
<section class="page">
  <h2>Giá trị nội tại theo mô hình</h2>
  <h3>Từng phương pháp trên một trục <span class="unit">nghìn đồng/cp · thanh: khoảng theo độ nhạy · vạch: điểm giữa</span></h3>
  <div class="fig">${field}</div>
  ${vsI ? `<p class="callout"><b>Vùng tổng hợp.</b> ${esc(vsI)}</p>` : ''}
  ${rev ? `<p class="callout"><b>Giá đang hàm ý.</b> ${esc(rev)}${V.reverse?.kind === 'fcfe-growth' && isNum(V.growth?.g1Pct) ? ` Mô hình FCFE dùng ${pct(V.growth.g1Pct, 2)}/năm cho giai đoạn này.` : V.reverse?.kind === 'roe' && isNum(V.roe?.usedPct) ? ` Định giá dùng ROE ${pct(V.roe.usedPct)}.` : ''}</p>` : ''}
  <table class="methods">
    <thead><tr><th>Phương pháp</th><th>Điểm giữa</th><th>Khoảng</th><th>Trọng số</th><th>Giả định chính</th></tr></thead>
    <tbody>${rows}${blendRow}</tbody>
  </table>
  <p class="note">Giá trị nội tại theo mô hình, nghìn đồng/cổ phiếu: mỗi phương pháp cho một điểm giữa và một khoảng (ô thấp nhất và cao nhất của bảng độ nhạy ở trang sau). Vùng tổng hợp là trung bình có trọng số của cận dưới, điểm giữa và cận trên; trọng số theo mẫu báo cáo ${esc(fa.profile.templateLabel.toLowerCase())}, chia lại trên các phương pháp áp dụng được. Dải ${mName} 5 năm của chính mã chỉ là bối cảnh. Đây là giá trị theo mô hình và giả định, không phải dự báo giá.</p>
</section>`;
};

const GRID_AXES = {
  fcfe: {row: 'r', col: 'g', title: 'FCFE hai giai đoạn', sub: 'chi phí vốn chủ r × tăng trưởng dài hạn g'},
  fcff: {row: 'WACC', col: 'g', title: 'FCFF theo WACC', sub: 'WACC × tăng trưởng dài hạn g'},
  rim: {row: 'r', col: 'spread', title: 'Thu nhập thặng dư (RIM)', sub: 'r × ROE dài hạn (r + chênh lệch)'},
  gordonPb: {row: 'r', col: 'g', title: 'P/B hợp lý theo ROE', sub: 'r × g'},
  valueDriverPe: {row: 'r', col: 'g', title: 'P/E theo ROE và tăng trưởng', sub: 'r × g'},
};

/** A model's grid as a small table: rows r (or WACC), columns g (or the ROE spread); the base cell highlighted. */
const gridTable = (m, price) => {
  const ax = GRID_AXES[m.key];
  if (!ax || !m.grid?.length) return '';
  const colKey = m.grid[0].spreadPts != null ? 'spreadPts' : 'g';
  const rs = [...new Set(m.grid.map((c) => c.r))];
  const cs = [...new Set(m.grid.map((c) => c[colKey]))];
  const colHead = (c) => (colKey === 'spreadPts' ? `r + ${vn(c, 0)} điểm` : `g ${pct(c, 0)}`);
  const cell = (r, c) => m.grid.find((x) => x.r === r && x[colKey] === c);
  const body = rs.map((r) => `<tr><td>${ax.row} ${pct(r, 2)}</td>${cs.map((c) => {
    const x = cell(r, c);
    const here = x && isNum(m.base) && Math.abs(x.value - m.base) < 0.006;
    const under = x && isNum(price) && isNum(x.value) && x.value < price;
    return `<td class="${here ? 'here' : ''}${under ? ' under' : ''}">${x && isNum(x.value) ? vn(x.value) : '—'}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="gridbox${m.weighted ? '' : ' ctx'}"><div class="gt">${esc(ax.title)}</div><div class="gs">${esc(ax.sub)}</div>
    <table class="grid sens"><thead><tr><th></th>${cs.map((c) => `<th>${colHead(c)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
};

/** Page: sensitivity grids of every model that has one, then the assumptions with their sources. */
export const sensitivityPage = (fa) => {
  const {V, W} = ctxOf(fa);
  const Cc = V.costOfCapital;
  const grids = (V.models ?? []).filter((m) => m.applicable && m.grid?.length).map((m) => gridTable({...m, weighted: (W[m.key] ?? 0) > 0}, fa.price.close)).join('');
  const RC = rules().costOfCapital ?? {};
  const corp = fa.profile.template === 'corporate';
  const R = V.roe ?? {};
  const roeYears = (R.years ?? []).slice().sort((a, b) => a.year - b.year);
  const roeBasis = R.basis === 'median5y'
    ? `trung vị ROE ${roeYears.length} năm${roeYears.length ? ` (${roeYears[0].year}–${roeYears.at(-1).year}: ${roeYears.map((y) => vn(y.roePct, 1)).join(' · ')}%)` : ''}, thấp hơn ROE 4 quý ${pct(R.ttmPct)}`
    : R.basis === 'normalized' ? `ROE 4 quý bỏ quý đột biến${V.pe?.ttmSkew ? ` (${quarterVi(V.pe.ttmSkew.period)})` : ''}; ROE 4 quý ${pct(R.ttmPct)}, trung vị 5 năm ${pct(R.median5yPct)}`
    : `ROE 4 quý; trung vị 5 năm ${pct(R.median5yPct)}`;
  const g = V.growth ?? {};
  const fcfeOn = (V.models ?? []).some((m) => ['fcfe', 'fcff'].includes(m.key) && m.applicable);
  const rows = Cc ? [
    ['Lợi suất phi rủi ro (rf)', pct(Cc.rfPct, 2), `${esc(Cc.rfSource ?? '')}${Cc.rfAsOf ? ` · ${dmy(Cc.rfAsOf)}` : ''}`],
    ['Phần bù rủi ro cổ phiếu (ERP)', pct(Cc.erpPct, 2), `${esc(Cc.erpSource ?? '')}${Cc.erpAsOf ? ` · ${dmy(Cc.erpAsOf)}` : ''}`],
    ['Beta', `${vn(Cc.betaRaw, 2)} → ${vn(Cc.betaAdjusted, 2)}`, `beta của VNDirect, điều chỉnh về 1 (${vn(RC.beta?.weight, 2)}·β + ${vn(1 - (RC.beta?.weight ?? 0.67), 2)}), giữ trong ${vn(RC.beta?.floor, 1)}–${vn(RC.beta?.cap, 1)}`],
    ['Chi phí vốn chủ (r)', `<b>${pct(Cc.costOfEquityPct, 2)}</b>`, 'CAPM: r = rf + beta điều chỉnh × ERP'],
    ...(isNum(Cc.waccPct) ? [
      ['Chi phí nợ sau thuế', pct(Cc.costOfDebtAfterTaxPct, 2), `lãi vay 4 quý / nợ vay = ${pct(Cc.costOfDebtPct, 2)} trước thuế, thuế suất thực tế ${pct(Cc.taxRatePct, 1)}`],
      ['WACC', `<b>${pct(Cc.waccPct, 2)}</b>`, `tỷ trọng nợ vay ${pct(Cc.debtWeightPct, 1)} theo vốn hóa thị trường`],
    ] : []),
    ...(corp && fcfeOn ? [['Tăng trưởng giai đoạn 1 (g1)', `${pct(g.g1Pct, 2)}/năm · ${Cc.stage1Years} năm`,
      `thấp nhất giữa ROE dùng × tỷ lệ tái đầu tư 3 năm (${pct(g.sustainablePct, 2)}), tăng trưởng kép lợi nhuận 3 năm (${pct(g.cagr3yPct, 2)}) và trần ${pct(g.capPct, 0)}`]] : []),
    ['Tăng trưởng dài hạn (g)', pct(Cc.terminalGrowthPct, 0), 'thấp hơn lợi suất phi rủi ro'],
    ['ROE dài hạn', pct(Cc.costOfEquityPct + Cc.terminalRoeSpreadPts, 2), `r + ${vn(Cc.terminalRoeSpreadPts, 0)} điểm: lợi thế bền nhưng khiêm tốn; RIM hội tụ về mức này trong ${Cc.fadeYears} năm`],
    ['ROE dùng cho định giá', `<b>${pct(R.usedPct)}</b>`, esc(roeBasis)],
  ] : [];
  return `
<section class="page">
  <h2>Độ nhạy và giả định</h2>
  <h3>Giá trị nội tại khi đổi giả định <span class="unit">nghìn đồng/cổ phiếu · ô tô vàng: giả định cơ sở · chữ xám: dưới giá ${vn(fa.price.close)}</span></h3>
  <div class="grids">${grids}</div>
  <p class="note">Khoảng của mỗi phương pháp ở trang trước là ô thấp nhất và cao nhất của bảng tương ứng. Bảng có viền mờ là phương pháp tham khảo (trọng số 0).</p>
  <h3>Giả định và nguồn</h3>
  <table class="assume">
    <thead><tr><th>Giả định</th><th>Giá trị</th><th>Nguồn / cách tính</th></tr></thead>
    <tbody>${rows.map(([k, v, s]) => `<tr><td>${esc(k)}</td><td>${v}</td><td class="src">${s}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Các giả định này là của kênh và có ngày; khi lợi suất trái phiếu hay phần bù rủi ro đổi, mọi giá trị trên đổi theo. ${corp && fcfeOn ? 'FCFE và FCFF dùng cùng kinh tế học giai đoạn cuối với RIM (ROE dài hạn = r + chênh lệch), nên các phương pháp chỉ khác nhau ở đầu vào.' : corp ? 'FCFE và FCFF không áp dụng ở kỳ này (lý do ở trang trước), nên vùng tổng hợp dựa trên vốn chủ, ROE và nhóm.' : 'Với nhóm tài chính, dòng tiền là nguyên liệu kinh doanh nên FCFE và FCFF không áp dụng; giá trị dựa trên vốn chủ và ROE.'}</p>
</section>`;
};
