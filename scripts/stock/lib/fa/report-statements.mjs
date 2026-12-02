/**
 * The statement pages of the FA report (fundamental-analysis/2): eight fiscal years + the trailing four quarters of
 * fa.statements (tỷ đồng) per template, the company's cash page, the earnings-quality page (DuPont, Piotroski, Altman
 * Z'', Beneish M, cash conversion, working capital, leverage) and the bank's income page (waterfall, quarters, KPIs,
 * ROA tree). Numbers from fa.json; sentences from summary.mjs.
 */
import {bn, dmy, isNum, pct, quarterVi, rules, spct, vn} from './format.mjs';
import {qualityText, waterfallText} from './summary.mjs';
import {C, esc, groupedBarChart, mark, waterfallChart, zoneGauge} from './svg.mjs';

/** Statement lines per template: [key, label, {strong, abs, sub}]. */
const LINES = {
  corporate: [
    ['revenue', 'Doanh thu thuần'],
    ['ebitCore', 'EBIT lõi', {sub: 'LN gộp − bán hàng − quản lý'}],
    ['ebitda', 'EBITDA'],
    ['np', 'LN ròng (cổ đông mẹ)', {strong: true}],
    ['cfo', 'Dòng tiền kinh doanh (CFO)', {strong: true}],
    ['netCapex', 'Capex ròng'],
    ['dWC', 'Vốn lưu động tăng'],
    ['reinvestment', 'Tái đầu tư', {sub: 'capex ròng − khấu hao + VLĐ'}],
    ['fcfeNormalized', 'FCFE chuẩn hóa', {strong: true, sub: 'LN ròng − tái đầu tư'}],
    ['fcffNormalized', 'FCFF chuẩn hóa', {strong: true, sub: 'EBIT lõi sau thuế − tái đầu tư'}],
    ['fcfe', 'FCFE báo cáo', {sub: 'CFO − capex ròng + vay ròng'}],
    ['netDebt', 'Nợ ròng', {strong: true, sub: 'âm là tiền ròng'}],
    ['equityParent', 'Vốn chủ (cổ đông mẹ)'],
  ],
  bank: [
    ['toi', 'Tổng thu nhập hoạt động', {strong: true}],
    ['nii', 'Thu nhập lãi thuần'],
    ['netFee', 'Lãi thuần dịch vụ'],
    ['fx', 'Lãi ngoại hối'],
    ['opex', 'Chi phí hoạt động', {abs: true}],
    ['ppop', 'LN trước dự phòng', {strong: true}],
    ['provisions', 'Chi phí dự phòng', {abs: true}],
    ['pbt', 'LN trước thuế'],
    ['np', 'LN ròng (cổ đông mẹ)', {strong: true}],
    ['loans', 'Cho vay khách hàng'],
    ['deposits', 'Tiền gửi khách hàng'],
    ['equityParent', 'Vốn chủ (cổ đông mẹ)'],
  ],
  securities: [
    ['brokerage', 'Doanh thu môi giới'],
    ['lendingIncome', 'Lãi cho vay và phải thu'],
    ['fvtplGain', 'Lãi tài sản FVTPL'],
    ['fvtplLoss', 'Lỗ tài sản FVTPL', {abs: true}],
    ['pbt', 'LN trước thuế'],
    ['np', 'LN ròng (cổ đông mẹ)', {strong: true}],
    ['marginLoans', 'Dư nợ cho vay ký quỹ', {strong: true}],
    ['totalAssets', 'Tổng tài sản'],
    ['equityParent', 'Vốn chủ (cổ đông mẹ)'],
  ],
  insurance: [
    ['premium', 'Doanh thu phí bảo hiểm'],
    ['netPremium', 'Phí bảo hiểm thuần'],
    ['claims', 'Chi bồi thường', {abs: true}],
    ['finIncome', 'Doanh thu tài chính', {strong: true}],
    ['pbt', 'LN trước thuế'],
    ['np', 'LN ròng (cổ đông mẹ)', {strong: true}],
    ['stInvest', 'Đầu tư ngắn hạn'],
    ['ltInvest', 'Đầu tư dài hạn'],
    ['totalAssets', 'Tổng tài sản'],
    ['equityParent', 'Vốn chủ (cổ đông mẹ)'],
  ],
};

const ttmHead = (p) => (/TTM (\d{4})-Q(\d)/.exec(p ?? '') ? p.replace(/TTM (\d{2})(\d{2})-Q(\d)/, '4 quý<br>đến Q$3/$2') : '4 quý');
const qShort = (p) => String(p ?? '').replace(/^(\d{2})(\d{2})-Q(\d)$/, 'Q$3/$2');

/** Lines × periods: eight fiscal years oldest → newest, then the trailing four quarters (highlighted). */
export const statementsTable = (fa) => {
  const ST = fa.statements;
  const lines = LINES[fa.profile.template] ?? LINES.corporate;
  if (!ST?.years?.length) return '';
  const cols = [...ST.years].reverse().concat(ST.ttm ? [ST.ttm] : []);
  const present = lines.filter(([k]) => cols.some((c) => isNum(c?.[k])));
  const cell = (c, k, abs) => {
    const v = c?.[k];
    if (!isNum(v)) return '—';
    const x = abs ? Math.abs(v) : v;
    return x < 0 ? `<span class="negv">${vn(x, 0)}</span>` : vn(x, 0);
  };
  const head = cols.map((c, i) => `<th class="${i === cols.length - 1 && ST.ttm ? 'ttm' : ''}">${i === cols.length - 1 && ST.ttm ? ttmHead(c.period) : esc(c.period)}</th>`).join('');
  const body = present.map(([k, label, o = {}]) => `<tr class="${o.strong ? 'strong' : ''}"><td>${esc(label)}${o.sub ? `<span class="lsub">${esc(o.sub)}</span>` : ''}</td>${cols.map((c, i) => `<td class="${i === cols.length - 1 && ST.ttm ? 'ttm' : ''}">${cell(c, k, o.abs)}</td>`).join('')}</tr>`).join('');
  return `<table class="stmt"><thead><tr><th>${esc(ST.unit ?? 'tỷ đồng')}</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
};

const modelsNote = (fa) => {
  const ST = fa.statements;
  const qs = ST.ttm?.quarters ?? [];
  const span = qs.length ? ` (${quarterVi(qs.at(-1))} đến ${quarterVi(qs[0])})` : '';
  return `Báo cáo tài chính hợp nhất của VNDirect (mô hình ${Object.values(ST.models ?? {}).join('/')}), tỷ đồng; cột cuối là tổng 4 quý gần nhất${span}, số dư lấy ở ${quarterVi(fa.latestQuarter)}.`;
};

/** Company: statements + cash (8 years + TTM, profit vs cash bars, 8 quarters). */
const corporateStatementsPage = (fa) => {
  const ST = fa.statements;
  const cols = [...ST.years].reverse().concat(ST.ttm ? [ST.ttm] : []);
  const cats = cols.map((c, i) => (i === cols.length - 1 && ST.ttm ? `4Q ${qShort(fa.latestQuarter)}` : c.period));
  const chart = groupedBarChart({categories: cats, highlightLast: !!ST.ttm, height: 190, series: [
    {name: 'LN ròng', values: cols.map((c) => c.np), color: C.blue},
    {name: 'Dòng tiền kinh doanh (CFO)', values: cols.map((c) => c.cfo), color: C.up},
    {name: 'FCFE chuẩn hóa', values: cols.map((c) => c.fcfeNormalized), color: C.gold},
  ]});
  const qs = [...(ST.quarters ?? [])].reverse();
  const qLines = [['revenue', 'Doanh thu thuần'], ['ebitCore', 'EBIT lõi'], ['np', 'LN ròng'], ['cfo', 'CFO'], ['netCapex', 'Capex ròng'], ['fcfeNormalized', 'FCFE chuẩn hóa']];
  const qTable = qs.length ? `<table class="stmt q"><thead><tr><th>tỷ đồng</th>${qs.map((q) => `<th>${esc(quarterVi(q.period).replace('quý ', 'Q'))}</th>`).join('')}</tr></thead><tbody>${qLines.map(([k, l]) => `<tr><td>${l}</td>${qs.map((q) => `<td>${isNum(q[k]) ? (q[k] < 0 ? `<span class="negv">${vn(q[k], 0)}</span>` : vn(q[k], 0)) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
  const Q = fa.quality;
  const cashLine = Q?.cash ? `<p class="callout"><b>Lợi nhuận và tiền.</b> Ba năm ${Q.cash.years?.at(-1) ?? ''}–${Q.cash.years?.[0] ?? ''}: dòng tiền kinh doanh bằng ${vn(Q.cash.cfoToNp3y, 2)} lần lợi nhuận, FCFE chuẩn hóa bằng ${vn(Q.cash.fcfeNormalizedToNp3y, 2)} lần, tái đầu tư ${pct(Q.cash.reinvestmentRate3yPct)} lợi nhuận${isNum(ST.ttm?.cfo) && ST.ttm?.np > 0 ? `; 4 quý gần nhất CFO ${bn(ST.ttm.cfo)} bằng ${vn(ST.ttm.cfo / ST.ttm.np, 2)} lần lợi nhuận ${bn(ST.ttm.np)}` : ''}.</p>` : '';
  return `
<section class="page">
  <h2>Báo cáo tài chính và dòng tiền</h2>
  ${statementsTable(fa)}
  <p class="note">${esc(modelsNote(fa))} EBIT lõi không gồm thu nhập tài chính. FCFE và FCFF chuẩn hóa thay capex của từng năm bằng phần tái đầu tư (capex ròng − khấu hao + vốn lưu động tăng), nên ít giật hơn FCFE báo cáo — vốn cộng cả vay ròng.</p>
  <h3>Lợi nhuận, dòng tiền kinh doanh và FCFE chuẩn hóa <span class="unit">tỷ đồng · theo năm, cột cuối là 4 quý gần nhất</span></h3>
  <div class="fig">${chart}</div>
  ${cashLine}
  <h3>Tám quý gần nhất <span class="unit">tỷ đồng · mỗi quý riêng</span></h3>
  ${qTable}
</section>`;
};

/** Securities / insurance: what the source statements hold, then the template's efficiency charts and KPI table. */
const financialStatementsPage = (fa, efficiency) => `
<section class="page">
  <h2>${fa.profile.template === 'securities' ? 'Báo cáo tài chính và hiệu quả' : 'Báo cáo tài chính và hiệu quả kinh doanh bảo hiểm'}</h2>
  ${statementsTable(fa)}
  <p class="note">${esc(modelsNote(fa))} Mẫu ${esc(fa.profile.templateLabel.toLowerCase())} của nguồn không tách dòng tiền tự do, nên FCFE và FCFF không áp dụng; dòng trống là chỉ tiêu nguồn không công bố.</p>
  ${efficiency}
</section>`;

/** Page 3 by template (the bank's is bankIncomePage). */
export const statementsPage = (fa, {efficiency = ''} = {}) => {
  if (!fa.statements?.years?.length) return '';
  const t = fa.profile.template;
  if (t === 'corporate') return corporateStatementsPage(fa);
  if (t === 'bank') return bankIncomePage(fa);
  return financialStatementsPage(fa, efficiency);
};

// ------------------------------------------------------------------ company: earnings quality

const ALTMAN_ZONE = {safe: 'an toàn', grey: 'vùng xám', distress: 'rủi ro'};

export const qualityPage = (fa) => {
  const Q = fa.quality;
  if (!Q) return '';
  const RQ = rules().quality ?? {};
  const D = Q.dupont;
  const chain = D ? [
    ['Gánh nặng thuế', 'LN ròng / LNTT', vn(D.taxBurden, 2)],
    ['Gánh nặng lãi vay', 'LNTT / EBIT', vn(D.interestBurden, 2)],
    ['Biên EBIT', 'EBIT / doanh thu', pct(D.ebitMarginPct)],
    ['Vòng quay tài sản', 'doanh thu / tài sản BQ', vn(D.assetTurnover, 2)],
    ['Đòn bẩy', 'tài sản / vốn chủ BQ', vn(D.leverage, 2)],
  ] : [];
  const dupont = D ? `<div class="chain">${chain.map(([k, s, v], i) => `${i ? '<span class="op">×</span>' : ''}<div class="lk"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('')}<span class="op">=</span><div class="lk res"><div class="k">ROE</div><div class="v">${pct(D.roePct)}</div><div class="s">${esc(D.basis)}</div></div></div>
    <p class="note">EBIT ở đây gồm thu nhập tài chính; vốn chủ và tài sản bình quân đầu và cuối kỳ, nên ROE theo DuPont khác ROE 4 quý của VNDirect (${pct(fa.profitability?.roePct)}, bình quân 5 quý).</p>` : '';
  const P = Q.piotroski;
  const pZone = P ? (P.score >= (RQ.piotroskiStrong ?? 7) ? 'mạnh' : P.score <= (RQ.piotroskiWeak ?? 3) ? 'yếu' : 'trung bình') : '';
  const piot = P ? `<div class="box"><h4>Piotroski F <b>${P.score}/${P.of}</b> <span class="dim">· năm ${P.year} so với ${P.vsYear} · ${pZone}</span></h4>
      <div class="pbar">${Array.from({length: P.of}, (_, i) => `<span class="${i < P.score ? 'on' : ''}"></span>`).join('')}</div>
      <ul class="checks">${P.tests.map((t) => `<li>${mark(t.pass)}<span>${esc(t.label)}</span></li>`).join('')}</ul>
      <p class="note">Piotroski (2000): từ ${RQ.piotroskiStrong ?? 7} điểm là mạnh, từ ${RQ.piotroskiWeak ?? 3} điểm trở xuống là yếu.</p></div>` : '';
  const A = Q.altman, safe = RQ.altman?.safe ?? 5.85, distress = RQ.altman?.distress ?? 4.35;
  const altman = A ? `<div class="box"><h4>Altman Z'' <b>${vn(A.z, 2)}</b> <span class="dim">· ${ALTMAN_ZONE[A.zone] ?? A.zone}</span></h4>
      ${zoneGauge({value: A.z, min: Math.min(0, Math.floor(A.z)), max: Math.max(10, Math.ceil(A.z + 1)), thresholds: [distress, safe], label: vn(A.z, 2),
        zones: [{from: Math.min(0, Math.floor(A.z)), to: distress, color: C.down, label: 'rủi ro'}, {from: distress, to: safe, color: C.gold, label: 'xám'}, {from: safe, to: Math.max(10, Math.ceil(A.z + 1)), color: C.up, label: 'an toàn'}]})}
      <p class="kv">X1 vốn lưu động/tài sản ${vn(A.x1, 2)} · X2 lợi nhuận giữ lại/tài sản ${vn(A.x2, 2)} · X3 EBIT/tài sản ${vn(A.x3, 2)} · X4 vốn chủ/nợ ${vn(A.x4, 2)}</p>
      <p class="note">Bản cho thị trường mới nổi (Altman 2005): trên ${vn(safe, 2)} an toàn, dưới ${vn(distress, 2)} rủi ro. ${esc(A.basis ?? '')}.</p></div>` : '';
  const B = Q.beneish, flag = RQ.beneishFlag ?? -1.78;
  const bMin = Math.min(-4, Math.floor(B?.m ?? -4)), bMax = Math.max(0, Math.ceil(B?.m ?? 0));
  const beneish = B ? `<div class="box"><h4>Beneish M <b>${vn(B.m, 2)}</b> <span class="dim">· ${B.flag ? 'trên ngưỡng' : 'dưới ngưỡng'} ${vn(flag, 2)} · năm ${B.year}</span></h4>
      ${zoneGauge({value: B.m, min: bMin, max: bMax, thresholds: [flag], label: vn(B.m, 2),
        zones: [{from: bMin, to: flag, color: C.up, label: 'không giống hồ sơ thổi phồng'}, {from: flag, to: bMax, color: C.down, label: 'cần đọc thuyết minh'}]})}
      <p class="kv">${Object.entries(B.parts ?? {}).map(([k, v]) => `${k.toUpperCase()} ${vn(v, 2)}`).join(' · ')}</p>
      <p class="note">Beneish (1999) là phép sàng thống kê: trên ${vn(flag, 2)} giống hồ sơ các doanh nghiệp từng thổi phồng lợi nhuận, không phải kết luận.</p></div>` : '';
  const K = Q.cash, W = Q.workingCapital, L = Q.leverage, G = Q.growth;
  const kv = (rows) => `<table class="kvt"><tbody>${rows.filter(Boolean).map(([k, v, s]) => `<tr><td>${k}${s ? `<span class="lsub">${s}</span>` : ''}</td><td>${v}</td></tr>`).join('')}</tbody></table>`;
  const cash = K ? `<div class="box"><h4>Dòng tiền và accruals</h4>${kv([
    ['CFO / LN ròng, 3 năm', vn(K.cfoToNp3y, 2), 'trên 1: lợi nhuận đi kèm tiền'],
    ['FCFE chuẩn hóa / LN ròng, 3 năm', vn(K.fcfeNormalizedToNp3y, 2)],
    ['Tỷ lệ tái đầu tư, 3 năm', pct(K.reinvestmentRate3yPct), 'tái đầu tư / LN ròng'],
    ['Accruals, 4 quý', pct(K.accrualsTtmPct), '(LN ròng − CFO) / tài sản BQ'],
    ['Capex / khấu hao', vn(K.capexToDa, 2)],
  ])}</div>` : '';
  const wc = W || L ? `<div class="box"><h4>Vốn lưu động và đòn bẩy</h4>${kv([
    W && ['Phải thu (DSO)', `${vn(W.dso, 0)} ngày`],
    W && ['Tồn kho (DIO)', `${vn(W.dio, 0)} ngày`],
    W && ['Phải trả (DPO)', `${vn(W.dpo, 0)} ngày`],
    W && ['Chu kỳ tiền', `<b>${vn(W.ccc, 0)} ngày</b>`, esc(W.basis ?? '')],
    L && [L.netCash ? 'Tiền ròng' : 'Nợ ròng', bn(L.netCash ? -L.netDebtBn : L.netDebtBn), `tiền và đầu tư ngắn hạn ${bn(L.cashAndStInvestBn)}, nợ vay ${bn(L.debtBn)}`],
    L && ['Nợ ròng / EBITDA', vn(L.netDebtToEbitda, 2)],
    L && ['EBIT / lãi vay', `${vn(L.interestCover, 1)} lần`],
    L && ['Nợ vay / vốn chủ', vn(L.debtToEquity, 2)],
  ])}</div>` : '';
  const div = G?.divergence || G?.divergenceQ ? (fa.risks ?? []).find((r) => r.key === 'revenue-profit')?.text : null;
  const growth = G ? `<p class="${div ? 'callout' : 'note'}">${div ? `<b>Doanh thu và lợi nhuận đi ngược.</b> ${esc(div)}` : `Doanh thu 4 quý ${spct(G.revenueTtmYoYPct)}, lợi nhuận 4 quý ${spct(G.npTtmYoYPct)} so với cùng kỳ; ${quarterVi(G.period)}: doanh thu ${spct(G.revenueQYoYPct)}, lợi nhuận ${spct(G.npQYoYPct)}.`}</p>` : '';
  const qt = qualityText(fa);
  return `
<section class="page">
  <h2>Chất lượng lợi nhuận và sức khỏe tài chính</h2>
  ${qt ? `<p class="lead">${esc(qt)}</p>` : ''}
  <h3>ROE theo DuPont <span class="unit">${esc(D?.basis ?? '')}</span></h3>
  ${dupont}
  <div class="grid2 q">${piot}<div>${altman}${beneish}</div></div>
  <div class="grid2 q">${cash}${wc}</div>
  ${growth}
</section>`;
};

// ------------------------------------------------------------------ bank: income bridge, quarters, KPIs, ROA tree

export const bankIncomePage = (fa) => {
  const B = fa.bank;
  if (!B) return '';
  const S = B.waterfall?.steps ?? [];
  const wf = S.length ? waterfallChart({steps: S, height: 236}) : '';
  const wt = waterfallText(fa);
  const qs = [...(B.quarters ?? [])].reverse();
  const ratio = (a, b) => (isNum(a) && isNum(b) && b > 0 ? pct((a / b) * 100, 1) : '—');
  const qTable = qs.length ? `<table class="stmt q bankq"><thead><tr><th>tỷ đồng</th>${qs.map((q) => `<th>${esc(quarterVi(q.period).replace('quý ', 'Q'))}</th>`).join('')}</tr></thead><tbody>
    <tr><td>Tổng thu nhập hoạt động</td>${qs.map((q) => `<td>${vn(q.toiBn, 0)}</td>`).join('')}</tr>
    <tr><td>Chi phí hoạt động</td>${qs.map((q) => `<td>${vn(q.opexBn, 0)}</td>`).join('')}</tr>
    <tr class="strong"><td>LN trước dự phòng</td>${qs.map((q) => `<td>${vn(q.ppopBn, 0)}</td>`).join('')}</tr>
    <tr><td>Chi phí dự phòng</td>${qs.map((q) => `<td>${vn(q.provisionsBn, 0)}</td>`).join('')}</tr>
    <tr class="strong"><td>LN ròng</td>${qs.map((q) => `<td>${vn(q.npBn, 0)}</td>`).join('')}</tr>
    <tr class="ratio"><td>CIR <span class="lsub">chi phí / thu nhập</span></td>${qs.map((q) => `<td>${ratio(q.opexBn, q.toiBn)}</td>`).join('')}</tr>
    <tr class="ratio"><td>Dự phòng / LN trước DP</td>${qs.map((q) => `<td>${ratio(q.provisionsBn, q.ppopBn)}</td>`).join('')}</tr>
  </tbody></table>` : '';
  const K = B.kpis;
  const kp = K ? [
    ['CIR', pct(K.cirPct), `năm trước ${pct(K.cirPrevPct)}`],
    ['Dự phòng / LN trước dự phòng', pct(K.provisionsToPpopPct), `năm trước ${pct(K.provisionsToPpopPrevPct)}`],
    ['Chi phí tín dụng', pct(K.creditCostPct, 2), 'dự phòng / dư nợ bình quân'],
    ['Lợi suất tài sản sinh lãi', pct(K.assetYieldPct, 2), ''],
    ['Chi phí vốn', pct(K.costOfFundsPct, 2), 'chi phí lãi / nợ chịu lãi BQ'],
    ['NIM tự tính', pct(K.nimOwnPct, 2), `VNDirect ${pct(fa.profitability?.nimPct, 2)}`],
    ['Thu nhập ngoài lãi', pct(K.nonInterestSharePct), 'trên tổng thu nhập hoạt động'],
    ['Cho vay / tiền gửi', pct(K.ldrPct), 'theo báo cáo, khác LDR của NHNN'],
    ['Tăng trưởng tín dụng', spct(K.loanGrowthYoYPct), `tiền gửi ${spct(K.depositGrowthYoYPct)}`],
    ['Vốn chủ / tài sản', pct(K.equityToAssetsPct, 2), B.car ? `CAR ${pct(B.car.pct, 2)} (${dmy(B.car.date)})` : ''],
  ] : [];
  const kpiGrid = kp.length ? `<div class="kgrid">${kp.map(([k, v, s]) => `<div class="kc"><div class="k">${esc(k)}</div><div class="v">${v}</div><div class="s">${esc(s)}</div></div>`).join('')}</div>` : '';
  const T = B.roaTree;
  const tree = T ? `<div class="chain bank">
      <div class="lk"><div class="k">Thu nhập lãi thuần</div><div class="v">${pct(T.niiPct, 2)}</div></div><span class="op">+</span>
      <div class="lk"><div class="k">Ngoài lãi</div><div class="v">${pct(T.nonInterestPct, 2)}</div></div><span class="op">−</span>
      <div class="lk neg"><div class="k">Chi phí</div><div class="v">${pct(T.opexPct, 2)}</div></div><span class="op">−</span>
      <div class="lk neg"><div class="k">Dự phòng</div><div class="v">${pct(T.provisionsPct, 2)}</div></div><span class="op">−</span>
      <div class="lk neg"><div class="k">Thuế</div><div class="v">${pct(T.taxPct, 2)}</div></div><span class="op">=</span>
      <div class="lk res"><div class="k">ROA</div><div class="v">${pct(T.roaPct, 2)}</div></div><span class="op">×</span>
      <div class="lk"><div class="k">Đòn bẩy</div><div class="v">${vn(T.leverage, 1)}</div></div><span class="op">=</span>
      <div class="lk res"><div class="k">ROE</div><div class="v">${pct(T.roePct)}</div></div>
    </div>` : '';
  return `
<section class="page">
  <h2>Thu nhập, chi phí và dự phòng</h2>
  <h3>Từ thu nhập đến lợi nhuận, 4 quý gần nhất <span class="unit">tỷ đồng · ${esc(B.waterfall?.basis ?? '')} · dưới cột: so với cùng kỳ</span></h3>
  <div class="fig">${wf}</div>
  ${wt ? `<p class="callout"><b>Bốn quý gần nhất.</b> ${esc(wt.replace(/^Bốn quý gần nhất: /, ''))}</p>` : ''}
  <h3>Tám quý gần nhất <span class="unit">tỷ đồng · mỗi quý riêng</span></h3>
  ${qTable}
  <h3>Chỉ số ngân hàng <span class="unit">${esc(K?.basis ?? '')} · tự tính từ báo cáo tài chính</span></h3>
  ${kpiGrid}
  <h3>ROA theo cấu phần <span class="unit">% tổng tài sản bình quân · ${esc(T?.basis ?? '')}</span></h3>
  ${tree}
  <p class="note">${esc(K?._note ?? '')} CIR và dự phòng trên lợi nhuận trước dự phòng theo quý chia hai dòng của bảng trên.</p>
</section>`;
};

/** Bank yearly statements as their own compact block (eight years + TTM), for the results page. */
export const bankYearsBlock = (fa) => (fa.profile.template === 'bank' && fa.statements?.years?.length ? `
  <h3>Báo cáo tài chính theo năm <span class="unit">tỷ đồng · cột cuối: 4 quý gần nhất</span></h3>
  ${statementsTable(fa)}
  <p class="note">${esc(modelsNote(fa))}</p>` : '');

