#!/usr/bin/env node
/**
 * The FA of one stock as a PDF report (Vietnamese, A4) from fa.json (schema stock-fa/2): cover with the key figures and
 * two verdicts (valuation against the stock's own history; the blended intrinsic-value range of the methods with a small
 * football field), business results with the AGM plan, financial statements and cash (company) or the income bridge
 * (bank), earnings quality (company) or asset quality (bank), intrinsic value by method, sensitivity and assumptions,
 * the multiple bands of the stock's own history, peers, what to watch, method and sources. Fundamentals only, no price
 * call — values per share are "giá trị nội tại theo mô hình" in nghìn đồng. Every number is read from fa.json — run
 * fa.mjs first.
 *
 *   node scripts/stock/fa-report.mjs VCB                     latest fa.json of VCB
 *   node scripts/stock/fa-report.mjs VCB --date=2026-11-30   that session's fa.json
 *   node scripts/stock/fa-report.mjs VCB --pages             also every PDF page as PNG (<base>-pages/page-N.png) to check by eye
 *
 * → out/stocks/<SYM>/<SYM>-FA-<DATE>.pdf (+ .html beside it). Rendered by Remotion's chrome-headless-shell over the
 * DevTools protocol (scripts/stock/lib/fa/pdf.mjs); local only. Page builders: lib/fa/report-valuation.mjs (valuation
 * by method), lib/fa/report-statements.mjs (statements, quality, bank income); charts: lib/fa/svg.mjs.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {cli} from '../review/lib/common.mjs';
import {abs, outDir, readOutput, symbolOf} from './lib/store.mjs';
import {bn, dmy, isNum, lint, pct, quarterVi, rules, spct, vn, vnTime} from './lib/fa/format.mjs';
import {assetQualityRisks, ttmSkewText, vsPeersText, vsRoeText} from './lib/fa/summary.mjs';
import {barChart, bandChart, C, esc, lineChart, scatterChart} from './lib/fa/svg.mjs';
import {coverField, intrinsicBox, sensitivityPage, valuationByMethodPage} from './lib/fa/report-valuation.mjs';
import {qualityPage, statementsPage} from './lib/fa/report-statements.mjs';
import {printPdf} from './lib/fa/pdf.mjs';

const args = cli();
const SYM = symbolOf(args.positional[0] ?? '');
const fa = readOutput(SYM, 'fa', args.opt('date') ?? null);
if (!fa) {
  console.error(`no fa.json for ${SYM}${args.opt('date') ? ` on ${args.opt('date')}` : ''} — run node scripts/stock/fa.mjs ${SYM} first`);
  process.exit(2);
}
if (!String(fa.schema ?? '').startsWith('stock-fa/2')) {
  console.error(`${SYM}: fa.json is ${fa.schema ?? 'unknown schema'} — this report reads stock-fa/2; run node scripts/stock/fa.mjs ${SYM} again`);
  process.exit(2);
}
const R = rules();
const {profile: P, price, quarters, years, valuation: V, dividends: D} = fa;
const bank = P.template === 'bank';
const q0 = quarters[0] ?? {};
const qs = quarters.slice(0, 12).reverse();
const qLabel = (p) => p.replace(/^(\d{2})(\d{2})-Q(\d)$/, 'Q$3/$2');
const mName = V.primary === 'pb' ? 'P/B' : 'P/E';
const logoPath = abs('public/logo/chung-vit.png');
const logo = existsSync(logoPath) ? `data:image/png;base64,${readFileSync(logoPath).toString('base64')}` : null;

// ------------------------------------------------------------------ page 1: cover

const kpis = [
  ['Giá đóng cửa', vn(price.close), dmy(price.date)],
  ['Vốn hóa', bn(P.marketCapBn), `${vn(P.sharesOutstanding / 1e9, 2)} tỷ cổ phiếu`],
  ['P/E', `${vn(V.pe.current, 2)} lần`, `TB 5 năm ${vn(V.pe.stats.y5?.mean, 2)}`],
  ['P/B', `${vn(V.pb.current, 2)} lần`, `TB 5 năm ${vn(V.pb.stats.y5?.mean, 2)}`],
  ['ROE', pct(fa.profitability.roePct), `ROA ${pct(fa.profitability.roaPct, 2)}`],
  ...(bank
    ? [['NIM', pct(fa.profitability.nimPct, 2), `LDR ${pct(fa.profitability.ldrPct, 0)}`], ['Nợ xấu', pct(fa.profitability.nplPct, 2), `bao phủ ${pct(fa.profitability.coveragePct, 0)}`]]
    : P.template === 'securities'
    ? [['Ký quỹ / vốn chủ', pct(fa.profitability.marginLoansToEquityPct, 0), `FVTPL+AFS ${pct(fa.profitability.fvtplAfsToEquityPct, 0)} vốn chủ`], ['Nợ vay/vốn chủ', isNum(fa.profitability.debtToEquity) ? `${vn(fa.profitability.debtToEquity, 2)} lần` : '—', `biên ròng ${pct(fa.profitability.netMarginTtmPct)}`]]
    : P.template === 'insurance'
    ? [['Tỷ lệ kết hợp', pct(fa.profitability.combinedRatioPct), 'bồi thường + chi phí trên phí'], ['Biên ròng 4 quý', pct(fa.profitability.netMarginTtmPct), `vốn chủ/tài sản ${pct(fa.profitability.equityToAssetPct)}`]]
    : [['Biên gộp 4 quý', pct(fa.profitability.grossMarginTtmPct), `biên ròng ${pct(fa.profitability.netMarginTtmPct)}`], ['Nợ vay/vốn chủ', isNum(fa.profitability.debtToEquity) ? `${vn(fa.profitability.debtToEquity, 2)} lần` : '—', `ROIC ${pct(fa.profitability.roicPct)}`]]),
  ['Tỷ suất cổ tức', pct(D.yieldPct, 2), `chi trả ${pct(D.payoutPct, 0)} lợi nhuận`],
];
const zoneClass = {thấp: 'low', 'hợp lý': 'fair', cao: 'high'}[V.verdict?.zone] ?? 'fair';
const st5 = (V.primary === 'pb' ? V.pb : V.pe).stats.y5;
const cover = `
<section class="page cover">
  <header class="brand">
    ${logo ? `<img src="${logo}" alt="">` : ''}
    <div><div class="b1">Chứng Vịt</div><div class="b2">Phân tích cơ bản · ${dmy(fa.asOf)}</div></div>
  </header>
  <div class="title">
    <div class="sym">${esc(SYM)}</div>
    <div class="name">${esc(P.name)}</div>
    <div class="meta">${esc([P.exchange, P.index, P.industry].filter(Boolean).join(' · '))} · mẫu báo cáo ${esc(P.templateLabel)} · số liệu đến ${esc(quarterVi(fa.latestQuarter))}</div>
  </div>
  <div class="kpis">${kpis.map(([k, v, s]) => `<div class="kpi"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join('')}</div>
  <div class="verdicts">
    <div class="verdict ${zoneClass}">
      <div class="vk">Định giá theo ${mName} ${V.verdict?.windowYears ?? 5} năm của chính mã</div>
      <div class="vv">Vùng ${esc(V.verdict?.zone ?? '—')}</div>
      <div class="vs">${mName} ${vn(V.verdict?.current, 2)} lần · ${V.verdict?.method === 'p20-p80' ? `trung vị ${vn(st5?.median, 2)}` : `trung bình ${vn(st5?.mean, 2)}`} · phân vị ${vn(st5?.percentile, 1)}%</div>
      ${V.verdict?.vsRoe ? `<div class="vroe">Theo ROE: <b>${esc(V.verdict.vsRoe.zone)}</b> · P/B ${vn(V.verdict.vsRoe.currentPb, 2)} so với P/B hợp lý ${vn(V.verdict.vsRoe.pbJustifiedUsed ?? V.verdict.vsRoe.justifiedPb, 2)}${V.verdict.vsRoe.basis === 'normalized' ? ` khi bỏ quý đột biến (ROE 4 quý: ${vn(V.verdict.vsRoe.justifiedPb, 2)})` : V.verdict.vsRoe.basis === 'sustainable' ? ` với ROE bền vững ${pct(V.verdict.vsRoe.roeSustainablePct)}` : ''}</div>` : ''}
      ${V.verdict?.vsPeers ? `<div class="vroe">So với nhóm: <b>${esc(V.verdict.vsPeers.zone)}</b> · P/B ${vn(V.verdict.vsPeers.pb, 2)} so với trung vị ${vn(V.verdict.vsPeers.peerMedianPb, 2)}${V.verdict.vsPeers.pbRank ? ` · cao thứ ${V.verdict.vsPeers.pbRank.fromHighest}/${V.verdict.vsPeers.pbRank.of}` : ''}</div>` : ''}
    </div>
    ${intrinsicBox(fa)}
  </div>
  ${coverField(fa)}
  <p class="lead">${esc(fa.summary.text)}</p>
  <div class="two">
    <div><h3>Điểm tựa</h3><ul>${(fa.strengths ?? []).slice(0, 3).map((s) => `<li>${esc(s.text)}</li>`).join('') || '<li>—</li>'}</ul></div>
    <div><h3>Cần theo dõi</h3><ul>${(fa.risks ?? []).filter((r) => r.key !== 'data-gap').slice(0, 3).map((r) => `<li>${esc(r.text)}</li>`).join('') || '<li>—</li>'}</ul></div>
  </div>
</section>`;

// ------------------------------------------------------------------ page 2: results, plan, dividends

const yoyColor = (v) => (isNum(v) ? (v >= 0 ? C.up : C.down) : C.muted);
const profitBars = barChart({
  items: qs.map((q, i) => ({label: qLabel(q.period), value: q.netProfitBn, highlight: i === qs.length - 1, sub: isNum(q.netProfitYoYPct) ? spct(q.netProfitYoYPct, 1) : '', subColor: yoyColor(q.netProfitYoYPct)})),
  height: 196,
});
const revKey = bank ? 'netInterestIncomeBn' : 'revenueBn';
const revYoY = bank ? 'netInterestIncomeYoYPct' : 'revenueYoYPct';
const revBars = barChart({
  items: qs.map((q, i) => ({label: qLabel(q.period), value: q[revKey], highlight: i === qs.length - 1, sub: isNum(q[revYoY]) ? spct(q[revYoY], 1) : '', subColor: yoyColor(q[revYoY])})),
  color: '#5b7fc4', height: 196,
});
const sharesNote = (() => {
  const ys = years.filter((y) => isNum(y.shares));
  if (ys.length < 2) return '';
  const a = ys.at(-1), b = ys[0];
  const ch = (b.shares / a.shares - 1) * 100;
  return Math.abs(ch) >= 10
    ? `<p class="note">Số cổ phiếu lưu hành đổi từ ${vn(a.shares / 1e9, 2)} tỷ (${a.year}) lên ${vn(b.shares / 1e9, 2)} tỷ (${b.year}). EPS từng năm là số VNDirect công bố, chưa điều chỉnh theo cổ tức bằng cổ phiếu, nên tăng trưởng lợi nhuận ròng phản ánh doanh nghiệp sát hơn tăng trưởng EPS.</p>` : '';
})();
const yearRows = years.map((y) => `<tr><td>${y.year}</td>${bank ? `<td>${vn(y.netInterestIncomeBn, 0)}</td><td>${vn(y.revenueBn, 0)}</td>` : `<td>${vn(y.revenueBn, 0)}</td>`}<td>${vn(y.netProfitBn, 0)}</td><td class="${isNum(y.netProfitYoYPct) && y.netProfitYoYPct < 0 ? 'neg' : 'pos'}">${spct(y.netProfitYoYPct)}</td><td>${vn(y.eps, 0)}</td><td>${pct(y.roePct)}</td></tr>`).join('');
const ytd = fa.growth?.ytd;
const PL = fa.growth?.plan;
const planBlock = (() => {
  if (!PL?.quarters) return '';
  const rows = [['Doanh thu', PL.revenuePlanBn, PL.revenueYtdBn, PL.revenuePct], ['LN trước thuế', PL.pbtPlanBn, PL.pbtYtdBn, PL.pbtPct], ['LN ròng', PL.npPlanBn, PL.npYtdBn, PL.npPct]]
    .filter(([, plan, , p]) => isNum(plan) && isNum(p));
  if (!rows.length) return '';
  const pace = (PL.quarters / 4) * 100;
  // A plan that is not comparable with the consolidated year-to-date (growth.plan.comparable false: BVH's parent-company
  // plan) is printed as figures only, with the json's reason — never as a percentage of plan.
  if (PL.comparable === false) {
    return `<h3>Kế hoạch năm ${PL.year} <span class="unit">đại hội cổ đông thông qua</span></h3>
  <p class="note">${rows.map(([k, plan]) => `${k} ${bn(plan)}`).join(' · ')}. Lũy kế ${PL.quarters} quý (hợp nhất): ${rows.filter(([, , done]) => isNum(done)).map(([k, , done]) => `${k} ${bn(done)}`).join(', ')}. ${esc(PL._comparable ?? 'Kế hoạch và số thực hiện không cùng phạm vi, nên báo cáo không tính tỷ lệ hoàn thành.')}</p>`;
  }
  return `<h3>Kế hoạch năm ${PL.year} <span class="unit">đại hội cổ đông thông qua · lũy kế ${PL.quarters} quý · vạch: ${PL.quarters}/4 thời gian của năm</span></h3>
  <div class="plan">${rows.map(([k, plan, done, p]) => `<div class="pl"><div class="pk">${k}</div><div class="pbar2"><span class="fill${p >= pace ? ' ok' : ''}" style="width:${Math.min(100, Math.max(0, p)).toFixed(1)}%"></span><span class="pace" style="left:${pace}%"></span></div><div class="pv"><b>${pct(p)}</b> <span class="dim">${bn(done)} / ${bn(plan)}</span></div></div>`).join('')}</div>
`;
})();
const divNote = `<p class="note"><b>Cổ tức.</b> Tỷ suất cổ tức ${pct(D.yieldPct, 2)} (${D.yieldBasis === 'session-close' ? `ở giá đóng cửa ${dmy(D.yieldDate)}` : dmy(D.yieldDate)}${isNum(D.yieldPctVndirect) && D.yieldBasis === 'session-close' ? `; VNDirect ${pct(D.yieldPctVndirect, 2)} ngày ${dmy(D.yieldDateVndirect)}` : ''}), tỷ lệ chi trả 4 quý ${pct(D.payoutPct)}${isNum(D.paidTtmBn) ? `, đã trả ${bn(D.paidTtmBn)} tiền mặt trong 4 quý` : ''}.</p>`;
const results = `
<section class="page">
  <h2>Kết quả kinh doanh</h2>
  <h3>Lợi nhuận ròng theo quý <span class="unit">tỷ đồng · dưới cột: so với cùng kỳ</span></h3>
  ${profitBars}
  <h3>${bank ? 'Thu nhập lãi thuần theo quý' : 'Doanh thu thuần theo quý'} <span class="unit">tỷ đồng · dưới cột: so với cùng kỳ</span></h3>
  ${revBars}
  ${bank && isNum(q0.revenueBn) ? `<p class="note">Tổng thu nhập hoạt động ${quarterVi(q0.period)}: ${bn(q0.revenueBn)} (${spct(q0.revenueYoYPct)} so với cùng kỳ); thu nhập ngoài lãi chiếm ${pct(fa.profitability.nonInterestIncomePct)} trong 4 quý.</p>` : ''}
  <h3>Theo năm</h3>
  <table>
    <thead><tr><th>Năm</th>${bank ? '<th>TN lãi thuần (tỷ)</th><th>TN hoạt động (tỷ)</th>' : '<th>Doanh thu (tỷ)</th>'}<th>LN ròng (tỷ)</th><th>± LN</th><th>EPS (đ)</th><th>ROE</th></tr></thead>
    <tbody>${yearRows}</tbody>
  </table>
  ${ytd ? `<p class="note">Lũy kế ${ytd.quarters} quý ${ytd.year}: lợi nhuận ròng ${bn(ytd.netProfitBn)} (${spct(ytd.netProfitYoYPct)} so với cùng kỳ)${isNum(ytd.revenueBn) ? `, ${bank ? 'thu nhập hoạt động' : 'doanh thu'} ${bn(ytd.revenueBn)} (${spct(ytd.revenueYoYPct)})` : ''}.</p>` : ''}
  ${sharesNote}
  ${planBlock}
  ${divNote}
</section>`;

// ------------------------------------------------------------------ pages 3–4: statements, quality / asset quality

const labels = qs.map((q) => qLabel(q.period));
const val = (k) => qs.map((q) => q[k]);
const aqRisks = assetQualityRisks(fa.assetQuality);
const bankAqPage = bank ? `
<section class="page">
  <h2>Hiệu quả và chất lượng tài sản</h2>
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey, decimals: 2}], width: 340, height: 190, minZero: true})}</div>
    <div><h3>NIM <span class="unit">biên lãi thuần</span></h3>${lineChart({labels, series: [{name: 'NIM', values: val('nimPct'), color: C.blue}], width: 340, height: 190, decimals: 2})}</div>
    <div><h3>Nợ xấu và nợ quá hạn</h3>${lineChart({labels, series: [{name: 'Nợ xấu', values: val('nplPct'), color: C.down}, {name: 'Quá hạn', values: val('overduePct'), color: C.grey}], width: 340, height: 190, decimals: 2, minZero: true})}</div>
    <div><h3>Bao phủ nợ xấu</h3>${lineChart({labels, series: [{name: 'Bao phủ', values: val('coveragePct'), color: C.up}], width: 340, height: 190, decimals: 0, minZero: true})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>NIM</th><th>Nợ xấu</th><th>Bao phủ</th><th>Chi phí tín dụng</th><th>LDR</th><th>Tăng trưởng cho vay</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.nimPct, 2)}</td><td>${pct(q.nplPct, 2)}</td><td>${pct(q.coveragePct, 0)}</td><td>${pct(q.creditCostPct, 2)}</td><td>${pct(q.ldrPct, 0)}</td><td>${spct(q.loanGrowthYoYPct)}</td></tr>`).join('')}</tbody>
  </table>
  ${aqRisks.length ? `<p class="callout"><b>So với quý trước.</b> ${aqRisks.map((r) => esc(r.text)).join(' ')}</p>` : ''}
  <p class="note">ROE, ROA và NIM của bảng là số 4 quý gần nhất trên vốn và tài sản bình quân 5 quý (cách VNDirect tính); chi phí tín dụng là chi phí dự phòng 4 quý trên dư nợ bình quân. NIM tự tính, CIR và chi phí vốn ở trang trước tính từ báo cáo tài chính; nguồn chưa có CASA và nợ nhóm 2, CAR chỉ có theo năm${fa.bank?.car ? ` (${pct(fa.bank.car.pct, 2)} ngày ${dmy(fa.bank.car.date)})` : ''}.</p>
</section>` : '';
const efficiency = P.template === 'securities' ? `
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey}], width: 340, height: 180, minZero: true})}</div>
    <div><h3>Cho vay ký quỹ và tài sản tự doanh <span class="unit">trên vốn chủ</span></h3>${lineChart({labels, series: [{name: 'Ký quỹ', values: val('marginLoansToEquityPct'), color: C.blue}, {name: 'FVTPL+AFS', values: val('fvtplAfsToEquityPct'), color: C.gold}], width: 340, height: 180, decimals: 0, minZero: true})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>Biên gộp</th><th>Ký quỹ/VCSH</th><th>FVTPL+AFS/VCSH</th><th>Nợ vay/VCSH</th><th>Thanh toán hiện hành</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.grossMarginPct)}</td><td>${pct(q.marginLoansToEquityPct, 0)}</td><td>${pct(q.fvtplAfsToEquityPct, 0)}</td><td>${vn(q.debtToEquity, 2)}</td><td>${vn(q.currentRatio, 2)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Chỉ tiêu quý theo mẫu báo cáo công ty chứng khoán của VNDirect; ô trống là chỉ tiêu nguồn không công bố.</p>` : P.template === 'insurance' ? `
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey}], width: 340, height: 180, minZero: true})}</div>
    <div><h3>Tỷ lệ kết hợp <span class="unit">bồi thường + chi phí trên phí</span></h3>${lineChart({labels, series: [{name: 'Kết hợp', values: val('combinedRatioPct'), color: C.blue}], width: 340, height: 180, decimals: 1})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>Tỷ lệ kết hợp</th><th>Biên ròng 4 quý</th><th>Nợ/VCSH</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.combinedRatioPct)}</td><td>${pct(q.netMarginTtmPct)}</td><td>${vn(q.debtToEquity, 2)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Tỷ lệ kết hợp dưới 100% là hoạt động bảo hiểm có lãi trước đầu tư; trên 100%, lợi nhuận dựa vào thu nhập đầu tư.</p>` : '';
const page3 = statementsPage(fa, {efficiency});
const page4 = bank ? bankAqPage : P.template === 'corporate' ? qualityPage(fa) : '';

// ------------------------------------------------------------------ valuation by method, sensitivity

const methodPages = `${valuationByMethodPage(fa)}${sensitivityPage(fa)}`;

// ------------------------------------------------------------------ the stock's own history

const multRow = (name, b) => {
  const s5 = b.stats.y5;
  return `<tr><td>${name}</td><td><b>${vn(b.current, 2)}</b></td><td>${b.vndirect ? `${vn(b.vndirect.value, 2)} <span class="dim">(${dmy(b.vndirect.date)})</span>` : '—'}</td><td>${vn(b.stats.y1?.mean, 2)}</td><td>${vn(b.stats.y3?.mean, 2)}</td><td>${vn(s5?.mean, 2)}</td><td>${vn(s5?.median, 2)}</td><td>${vn(s5?.min, 2)} <span class="dim">(${dmy(s5?.minDate)})</span></td><td>${isNum(s5?.percentile) ? `${vn(s5.percentile, 1)}%` : '—'}</td></tr>`;
};
const zoneRows = V.zones.map((z) => {
  const m = z.from == null ? `dưới ${vn(z.to, 2)}` : z.to == null ? `trên ${vn(z.from, 2)}` : `${vn(z.from, 2)} – ${vn(z.to, 2)}`;
  const p = z.priceFrom == null ? `dưới ${vn(z.priceTo)}` : z.priceTo == null ? `trên ${vn(z.priceFrom)}` : `${vn(z.priceFrom)} – ${vn(z.priceTo)}`;
  return `<tr class="${z.current ? 'here' : ''}"><td>Vùng ${esc(z.zone)}</td><td>${m}</td><td>${p}</td><td>${z.current ? `◀ ${mName} ${vn(V.verdict.current, 2)}` : ''}</td></tr>`;
}).join('');
const other = V.primary === 'pb' ? V.pe : V.pb;
const otherName = V.primary === 'pb' ? 'P/E' : 'P/B';
const oBand = other.bands.find((b) => b.years === 5);
// "the 5-year band spans a fall in ROE" is said only when an annual ROE inside the window beat today's by ≥ 3 points
// and the stock reads 'thấp' against its history (it was a hard-coded sentence until the 2026-12-01 review).
const roeFall = (() => {
  if (V.verdict?.zone !== R.valuation.zoneWords.low || !isNum(fa.profitability?.roePct)) return null;
  const from = Number(fa.asOf.slice(0, 4)) - (V.verdict?.windowYears ?? 5);
  const top = years.filter((y) => y.year >= from && isNum(y.roePct)).sort((a, b) => b.roePct - a.roePct)[0];
  return top && top.roePct - fa.profitability.roePct >= 3 ? {from: top} : null;
})();
// A skewed history (band read on the 20–80 percentiles) is drawn with its axis capped at 2,5× the band's top, so the
// band stays readable (HPG: P/E near 250 in 2023 flattened it to one line).
const capOf = (method, hi, cur) => (method === 'p20-p80' && isNum(hi) ? Math.max(hi * 2.5, isNum(cur) ? cur * 1.6 : 0) : null);
const mmyyyy = (d) => (/^\d{4}-\d{2}/.test(String(d ?? '')) ? `${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : null);
const historyPage = `
<section class="page">
  <h2>Định giá so với lịch sử của chính mã</h2>
  <h3>${mName} 5 năm và dải định giá <span class="unit">${V.verdict?.method === 'p20-p80' ? 'trung vị, phân vị 20–80' : 'trung bình ± 1 độ lệch chuẩn'} · số liệu tuần</span></h3>
  ${bandChart({series: (V.primary === 'pb' ? V.pb : V.pe).series, mid: V.verdict?.mid, lo: V.verdict?.lo, hi: V.verdict?.hi, current: V.verdict?.current, currentLabel: `${vn(V.verdict?.current, 2)}`,
    midLabel: V.verdict?.method === 'p20-p80' ? 'Trung vị' : 'TB', bandLabel: null, height: 230, clipMax: capOf(V.verdict?.method, V.verdict?.hi, V.verdict?.current)})}
  <table class="zones">
    <thead><tr><th>Vùng</th><th>${mName} (lần)</th><th>Giá tương ứng (nghìn đồng)</th><th>Hiện tại</th></tr></thead>
    <tbody>${zoneRows}</tbody>
  </table>
  <p class="note">Giá tương ứng = bội số × ${V.primary === 'pb' ? `BVPS ${vn(V.pb.bvps, 0)}đ` : `EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ`} (${quarterVi(fa.latestQuarter)}). Vùng định giá đặt cổ phiếu cạnh chính lịch sử của nó, không phải dự báo giá; trong vùng tổng hợp giá trị nội tại, dải này chỉ là bối cảnh.</p>
  ${vsRoeText(V) ? `<p class="callout"><b>Theo ROE.</b> ${esc(vsRoeText(V))}${roeFall ? ` Dải ${V.verdict.windowYears} năm trải qua giai đoạn ROE giảm (${pct(roeFall.from.roePct)} năm ${roeFall.from.year} xuống ${pct(fa.profitability.roePct)} hiện nay), nên một phần của "vùng thấp" là thị trường hạ bội số theo mức sinh lời.` : ''}</p>` : ''}
  <h3>${otherName} 5 năm <span class="unit">${oBand?.method === 'p20-p80' ? 'trung vị, phân vị 20–80' : 'trung bình ± 1 độ lệch chuẩn'}</span></h3>
  ${bandChart({series: other.series, mid: oBand?.mean, lo: oBand?.lo, hi: oBand?.hi, current: other.current, currentLabel: vn(other.current, 2), height: 160, midLabel: oBand?.method === 'p20-p80' ? 'Trung vị' : 'TB', bandLabel: null, clipMax: capOf(oBand?.method, oBand?.hi, other.current)})}
  <table>
    <thead><tr><th>Bội số</th><th>Hiện tại</th><th>VNDirect</th><th>TB 1 năm</th><th>TB 3 năm</th><th>TB 5 năm</th><th>Trung vị 5 năm</th><th>Thấp nhất 5 năm</th><th>Phân vị 5 năm</th></tr></thead>
    <tbody>${multRow('P/E', V.pe)}${multRow('P/B', V.pb)}</tbody>
  </table>
  <p class="note">Bội số hiện tại tính ở giá đóng cửa ${vn(price.close)} ngày ${dmy(price.date)} với EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ và BVPS ${vn(V.pb.bvps, 0)}đ; cột VNDirect là số nguồn công bố cho phiên gần nhất của nguồn.</p>
  ${ttmSkewText(fa) ? `<p class="callout"><b>Chất lượng lợi nhuận trong P/E.</b> ${esc(ttmSkewText(fa))}</p>` : ''}
</section>`;

// ------------------------------------------------------------------ last pages: peers, watch, method, sources
// The peer block opens a page of its own and everything after it flows (review 2026-12-01: a forced break after a
// justified-P/B + peers page stranded 5 table rows on an 80 %-blank page 7).

const peerBlock = V.peers ? `
  <h2>So sánh nhóm ${esc(V.peers.group)}</h2>
  ${vsPeersText(V) ? `<p class="callout"><b>So với nhóm.</b> ${esc(vsPeersText(V))}</p>` : ''}
  <div class="fig">${scatterChart({points: V.peers.members.map((m) => ({x: m.roePct, y: m.pb, label: m.symbol, self: !!m.self})), median: {x: V.peers.median.roePct, y: V.peers.median.pb}, height: 230})}</div>
  <table class="peers">
    <thead><tr><th>Mã</th><th>P/E</th><th>P/B</th><th>ROE</th><th>Vốn hóa (tỷ)</th></tr></thead>
    <tbody>${V.peers.members.map((m) => `<tr class="${m.self ? 'here' : ''}"><td>${esc(m.symbol)}</td><td>${vn(m.pe, 2)}</td><td>${vn(m.pb, 2)}</td><td>${pct(m.roePct)}</td><td>${vn(m.marketCapBn, 0)}</td></tr>`).join('')}
    <tr class="median"><td>Trung vị (trừ ${esc(SYM)})</td><td>${vn(V.peers.median.pe, 2)}</td><td>${vn(V.peers.median.pb, 2)}</td><td>${pct(V.peers.median.roePct)}</td><td></td></tr></tbody>
  </table>
  <p class="note">Bội số và vốn hóa ngày ${dmy(V.peers.date)} của VNDirect cho cả nhóm, kể cả ${esc(SYM)} (ở giá ${dmy(price.date)}, ${esc(SYM)} có P/E ${vn(V.pe.current, 2)}, P/B ${vn(V.pb.current, 2)} và vốn hóa ${bn(P.marketCapBn)}); ROE ${quarterVi(V.peers.roeQuarter.replace(/^(\d{4})-(\d{2}).*/, (m, y, mo) => `${y}-Q${Math.ceil(Number(mo) / 3)}`))}.</p>` : '';

const MODEL_SHORT = {fcfe: 'FCFE', fcff: 'FCFF', rim: 'thu nhập thặng dư', gordonPb: 'P/B theo ROE', valueDriverPe: 'P/E theo ROE và tăng trưởng', peers: 'nhóm', history: 'lịch sử'};
const weightsTxt = Object.entries(R.models?.weights?.[P.template] ?? {}).filter(([, w]) => w > 0).map(([k, w]) => `${MODEL_SHORT[k] ?? k} ${w}%`).join(', ');
const CC = V.costOfCapital ?? {};
const RCC = R.costOfCapital ?? {};
const RQ = R.quality ?? {};
const methodPage = `
<section class="page last">
  ${peerBlock}
  <h2>Cần theo dõi</h2>
  <ul>${(fa.risks ?? []).map((r) => `<li>${esc(r.text)}</li>`).join('')}</ul>
  <h2>Phương pháp và giả định</h2>
  <ul class="method">
    <li>Số liệu: báo cáo tài chính hợp nhất đầy đủ (cân đối kế toán, kết quả kinh doanh, lưu chuyển tiền tệ) theo quý và năm, chỉ số tài chính theo quý, bội số hằng ngày${mmyyyy(V.historyFrom?.pe) ? ` từ ${mmyyyy(V.historyFrom.pe)}` : ''} và kế hoạch năm do đại hội cổ đông thông qua, đều của VNDirect (finfo). Giá đóng cửa, đỉnh và đáy 52 tuần từ nến ngày SSI iBoard (giá điều chỉnh, nghìn đồng).</li>
    <li>Giá trị nội tại theo mô hình (nghìn đồng/cổ phiếu): mỗi phương pháp cho một điểm giữa và một khoảng là ô thấp nhất và cao nhất của bảng độ nhạy của chính nó. Vùng tổng hợp là trung bình có trọng số của cận dưới, điểm giữa và cận trên; trọng số của mẫu ${esc(P.templateLabel.toLowerCase())} là ${esc(weightsTxt)}, chia lại trên các phương pháp áp dụng được. Dải bội số 5 năm của chính mã${P.template === 'corporate' ? ' và P/B hợp lý theo ROE' : ' và P/E theo ROE'} là bối cảnh, trọng số 0.</li>
    <li>Chi phí vốn chủ theo CAPM: r = rf + beta điều chỉnh × ERP, với rf ${pct(CC.rfPct, 2)} là lợi suất trái phiếu Chính phủ 10 năm (${dmy(CC.rfAsOf)}) và ERP ${pct(CC.erpPct, 2)} là phần bù rủi ro cổ phiếu Việt Nam của Damodaran (${dmy(CC.erpAsOf)}); beta của VNDirect được kéo về 1 (${vn(RCC.beta?.weight, 2)}·β + ${vn(1 - (RCC.beta?.weight ?? 0.67), 2)}) và giữ trong ${vn(RCC.beta?.floor, 1)}–${vn(RCC.beta?.cap, 1)}.${P.template === 'corporate' ? ' WACC gộp chi phí nợ sau thuế (lãi vay 4 quý trên nợ vay) theo tỷ trọng vốn hóa thị trường.' : ''}</li>
    ${P.template === 'corporate' ? `<li>FCFE hai giai đoạn: dòng tiền tự do cho cổ đông chuẩn hóa = lợi nhuận × (1 − tỷ lệ tái đầu tư 3 năm), tăng g1 trong ${CC.stage1Years} năm (thấp nhất giữa ROE × tỷ lệ tái đầu tư, tăng trưởng kép lợi nhuận 3 năm và trần ${RCC.stage1GrowthCapPct ?? 20}%) rồi ${pct(CC.terminalGrowthPct, 0)}/năm; ở giai đoạn cuối doanh nghiệp tái đầu tư g/ROE dài hạn, với ROE dài hạn = r + ${vn(CC.terminalRoeSpreadPts, 0)} điểm. FCFF dùng cùng cấu trúc trên EBIT lõi sau thuế, chiết khấu bằng WACC, rồi trừ nợ ròng và lợi ích cổ đông không kiểm soát. Hai phương pháp này bỏ ra khi lợi nhuận không dương hoặc dòng tiền tự do 3 năm âm (chu kỳ đầu tư lớn).</li>` : `<li>Nhóm tài chính: dòng tiền là nguyên liệu kinh doanh nên FCFE và FCFF không áp dụng; giá trị dựa trên vốn chủ và ROE.</li>`}
    <li>Thu nhập thặng dư (RIM): giá trị sổ sách cộng hiện giá phần lợi nhuận vượt chi phí vốn chủ, ROE hội tụ đều về r + ${vn(CC.terminalRoeSpreadPts, 0)} điểm trong ${CC.fadeYears} năm. P/B hợp lý theo ROE = (ROE − g)/(r − g); P/E theo ROE và tăng trưởng = (1 − g/ROE)(1 + g)/(r − g), nhân EPS ứng với ROE dùng. ROE dùng cho định giá là mức thấp hơn giữa ROE hiện tại (bỏ quý đột biến nếu có) và trung vị ROE 5 năm: doanh nghiệp ở đỉnh chu kỳ không được định giá như thể đỉnh kéo dài.</li>
    <li>So với nhóm: trung vị ${V.primary === 'pb' ? 'P/B' : 'P/E'} của nhóm (không tính chính mã) nhân ${V.primary === 'pb' ? 'BVPS' : 'EPS'} của mã, khoảng là tứ phân vị; P/B của mã cách trung vị nhóm trong ±${R.valuation.vsPeers?.nearPct ?? 15}% là "ngang nhóm". Đọc ngược: ${P.template === 'corporate' ? 'tốc độ tăng FCFE giai đoạn 1' : 'ROE dài hạn'} làm giá trị mô hình bằng giá hiện tại.</li>
    <li>Dải lịch sử: trung bình ± ${R.valuation.bandSd} độ lệch chuẩn của ${R.valuation.primaryWindowYears} năm; khi phân phối lệch (trung bình cách trung vị hơn 25%) dải là phân vị 20–80 quanh trung vị. P/B hiện tại cách P/B hợp lý theo ROE trong ±${R.valuation.vsRoe.nearPct}% là "gần hợp lý". Khi một quý trong 4 quý tính P/E có lợi nhuận lớn hơn ${vn(R.valuation.ttmSkew?.ratio ?? 1.5, 1)} lần trung bình ba quý còn lại, báo cáo tính thêm P/E và ROE bỏ quý đó.</li>
    ${fa.quality ? `<li>Chất lượng lợi nhuận: Piotroski F (2000; từ ${RQ.piotroskiStrong ?? 7}/9 là mạnh, từ ${RQ.piotroskiWeak ?? 3}/9 trở xuống là yếu), Altman Z'' cho thị trường mới nổi (trên ${vn(RQ.altman?.safe ?? 5.85, 2)} an toàn, dưới ${vn(RQ.altman?.distress ?? 4.35, 2)} rủi ro), Beneish M (trên ${vn(RQ.beneishFlag ?? -1.78, 2)} là hồ sơ giống các doanh nghiệp từng thổi phồng lợi nhuận) — đều là phép sàng thống kê, không phải kết luận. Doanh thu giảm từ ${RQ.divergence?.revenueDownPct ?? 10}% trong khi lợi nhuận tăng được nêu để đọc thuyết minh.</li>` : ''}
    ${bank ? `<li>Ngân hàng: cầu nối thu nhập 4 quý (thu nhập hoạt động → chi phí → lợi nhuận trước dự phòng → dự phòng → thuế), NIM tự tính trên tài sản sinh lãi bình quân, chi phí vốn trên nợ chịu lãi bình quân. Chất lượng tài sản đọc cả so với quý trước: chi phí tín dụng gấp ${vn(R.assetQuality.qoq.creditCostRatio, 1)} lần quý trước trở lên, nợ xấu tăng từ ${vn(R.assetQuality.qoq.nplUpPts, 1)} điểm % trở lên, bao phủ nợ xấu giảm từ ${R.assetQuality.qoq.coverageDownPts} điểm % trở lên, hay thu nhập hoạt động tăng nhanh hơn lợi nhuận quá ${R.assetQuality.qoq.toiProfitGapPts} điểm % đều vào mục cần theo dõi.</li>` : ''}
  </ul>
  <h2>Nguồn dữ liệu</h2>
  <ul class="sources">${fa.sources.map((s) => `<li>${esc(s.name)}${s.fetchedAt ? ` · lấy lúc ${esc(vnTime(s.fetchedAt))}` : s.asOf ? ` · phiên ${esc(dmy(s.asOf))}` : ''}</li>`).join('')}</ul>
  <p class="disclaimer">${esc(R.disclaimer)}</p>
</section>`;

const css = `
@page { size: A4; margin: 13mm 14mm 15mm 14mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: -apple-system, "SF Pro Text", system-ui, "Helvetica Neue", Arial, sans-serif; color: ${C.ink}; font-size: 9.6pt; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { break-after: page; }
.page.last { break-after: auto; }
h2, h3, h4 { break-after: avoid; }
.fig, .callout, table.grid, table.zones, .box, .chain, .gridbox, .plan, .kgrid, table.stmt, table.methods tr { break-inside: avoid; }
table.peers td, table.peers th { padding: 2.4px 5px; }
h2 { font-size: 15pt; margin: 0 0 8px; padding-bottom: 5px; border-bottom: 2px solid ${C.gold}; letter-spacing: -0.2px; }
h2:not(:first-child) { margin-top: 16px; }
h3 { font-size: 10.5pt; margin: 12px 0 4px; }
h3 .unit { font-weight: 400; color: ${C.muted}; font-size: 8.5pt; margin-left: 6px; }
h4 { font-size: 9.6pt; margin: 0 0 4px; font-weight: 600; }
h4 b { font-size: 12pt; }
p { margin: 6px 0; }
.note { color: ${C.muted}; font-size: 8.4pt; }
.dim { color: ${C.muted}; font-size: 8pt; font-weight: 400; }
.lead { font-size: 10.2pt; }
.cover .lead { font-size: 9.1pt; line-height: 1.38; margin: 4px 0; }
.cover .two li { font-size: 8.6pt; }
ul { margin: 4px 0; padding-left: 18px; } li { margin: 2px 0; }
table { width: 100%; border-collapse: collapse; font-size: 8.6pt; font-variant-numeric: tabular-nums; margin: 6px 0; }
th { text-align: right; font-weight: 600; color: ${C.muted}; border-bottom: 1.5px solid ${C.ink}; padding: 4px 5px; font-size: 8pt; }
td { text-align: right; padding: 4px 5px; border-bottom: 1px solid ${C.grid}; vertical-align: top; }
th:first-child, td:first-child { text-align: left; }
tr { break-inside: avoid; }
td.pos { color: ${C.up}; } td.neg { color: ${C.down}; }
tr.here td, td.here { background: #fbf4e2; font-weight: 600; }
tr.median td { font-weight: 600; border-top: 1.5px solid ${C.ink}; }
.brand { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid ${C.grid}; padding-bottom: 8px; }
.brand img { width: 40px; height: 40px; border-radius: 50%; }
.brand .b1 { font-weight: 700; font-size: 11pt; } .brand .b2 { color: ${C.muted}; font-size: 8.6pt; }
.title { margin: 14px 0 10px; }
.title .sym { font-size: 38pt; font-weight: 800; letter-spacing: -1px; line-height: 1; }
.title .name { font-size: 12.5pt; font-weight: 600; margin-top: 6px; }
.title .meta { color: ${C.muted}; font-size: 8.8pt; margin-top: 3px; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.kpi { background: #f4f5f8; border-radius: 7px; padding: 6px 9px; }
.kpi .k { color: ${C.muted}; font-size: 7.6pt; text-transform: uppercase; letter-spacing: 0.4px; }
.kpi .v { font-size: 13.5pt; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 1px; }
.kpi .s { color: ${C.muted}; font-size: 7.6pt; }
.verdicts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 9px 0 2px; }
.verdict { border-radius: 8px; padding: 8px 11px; border: 1.5px solid ${C.grid}; }
.verdict .vk { font-size: 7.6pt; text-transform: uppercase; letter-spacing: 0.4px; color: ${C.muted}; }
.verdict .vv { font-size: 15pt; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
.verdict .vs { font-size: 8.2pt; color: ${C.muted}; margin-top: 1px; }
.verdict .vroe { font-size: 8.2pt; color: ${C.ink}; margin-top: 4px; padding-top: 4px; border-top: 1px dashed ${C.grid}; }
.verdict .vroe.dim { color: ${C.muted}; font-size: 7.8pt; font-style: italic; }
.verdict.low { border-color: ${C.up}; } .verdict.low .vv { color: ${C.up}; }
.verdict.high { border-color: ${C.down}; } .verdict.high .vv { color: ${C.down}; }
.verdict.fair .vv { color: ${C.blue}; }
.mini { margin: 6px 0 0; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.two h3 { margin-top: 6px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; }
.cap { color: ${C.muted}; font-size: 7.6pt; margin-top: -1px; }
table.grid td { text-align: center; } table.grid th { text-align: center; }
table.zones td:nth-child(2), table.zones td:nth-child(3) { text-align: right; }
.method li, .sources li { font-size: 8.4pt; }
.callout { background: #f6f3ea; border-left: 3px solid ${C.gold}; padding: 6px 9px; font-size: 8.8pt; margin: 8px 0; }
.disclaimer { margin-top: 14px; padding-top: 8px; border-top: 1px solid ${C.grid}; font-size: 8.4pt; color: ${C.muted}; font-style: italic; }
svg text { font-family: -apple-system, "SF Pro Text", system-ui, "Helvetica Neue", Arial, sans-serif; }
/* results: AGM plan */
.plan { display: grid; gap: 5px; margin: 4px 0 2px; }
.pl { display: grid; grid-template-columns: 92px 1fr 190px; align-items: center; gap: 10px; font-size: 8.6pt; }
.pbar2 { position: relative; height: 10px; background: #eef0f3; border-radius: 5px; }
.pbar2 .fill { position: absolute; left: 0; top: 0; bottom: 0; background: ${C.blue}; border-radius: 5px; opacity: 0.8; }
.pbar2 .fill.ok { background: ${C.up}; }
.pbar2 .pace { position: absolute; top: -3px; bottom: -3px; width: 2px; background: ${C.ink}; }
.pv { font-variant-numeric: tabular-nums; }
/* statements */
table.stmt { font-size: 7.7pt; margin: 4px 0; }
table.stmt th { font-size: 7.4pt; padding: 3px 4px; vertical-align: bottom; }
table.stmt td { padding: 2.6px 4px; }
table.stmt td:first-child { width: 150px; }
table.stmt .lsub, table.kvt .lsub { display: block; color: ${C.muted}; font-size: 6.9pt; line-height: 1.15; }
table.stmt tr.strong td { font-weight: 600; }
table.stmt .ttm { background: #fbf4e2; }
table.stmt tr.ratio td { color: ${C.muted}; }
table.stmt.q td:first-child { width: 170px; }
.negv { color: ${C.down}; }
/* valuation by method */
table.methods { font-size: 8pt; }
table.methods td { vertical-align: middle; }
table.methods td.ml { width: 150px; font-weight: 600; }
table.methods td.as { text-align: left; font-size: 7.6pt; color: #374151; width: 300px; }
table.methods th:last-child { text-align: left; }
table.methods tr.na td { color: ${C.muted}; }
table.methods td:nth-child(3) { white-space: nowrap; }
.grids { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px 12px; margin-top: 4px; }
.gridbox { border: 1px solid ${C.grid}; border-radius: 6px; padding: 6px 7px 3px; }
.gridbox.ctx { border-style: dashed; opacity: 0.8; }
.gridbox .gt { font-weight: 700; font-size: 8.6pt; }
.gridbox .gs { color: ${C.muted}; font-size: 7.4pt; }
table.sens { font-size: 7.8pt; margin: 3px 0 2px; }
table.sens th { font-size: 7.2pt; padding: 2px 3px; text-align: center; }
table.sens td { padding: 2.5px 3px; text-align: center; }
table.sens td:first-child { color: ${C.muted}; font-size: 7.2pt; text-align: left; white-space: nowrap; }
table.sens td.under { color: ${C.grey}; }
table.sens td.here { color: ${C.ink}; }
table.assume td { vertical-align: top; }
table.assume td:nth-child(2) { white-space: nowrap; text-align: right; width: 120px; }
table.assume td.src { text-align: left; font-size: 7.8pt; color: #374151; }
table.assume th:last-child { text-align: left; }
/* quality */
.chain { display: flex; align-items: stretch; gap: 4px; margin: 4px 0; }
.chain .lk { flex: 1; background: #f4f5f8; border-radius: 6px; padding: 5px 6px; text-align: center; }
.chain .lk .k { font-size: 7.6pt; color: ${C.muted}; line-height: 1.15; min-height: 2.3em; display: flex; align-items: flex-end; justify-content: center; }
.chain .lk .v { font-size: 12pt; font-weight: 700; font-variant-numeric: tabular-nums; }
.chain .lk .s { font-size: 7pt; color: ${C.muted}; }
.chain .lk.res { background: #fbf4e2; }
.chain .lk.neg .v { color: ${C.down}; }
.chain .op { align-self: center; font-size: 13pt; color: ${C.muted}; font-weight: 600; }
.chain.bank .lk { padding: 5px 3px; }
.chain.bank .lk .v { font-size: 10.5pt; }
.grid2.q { margin-top: 8px; gap: 8px 14px; }
.box { border: 1px solid ${C.grid}; border-radius: 7px; padding: 7px 9px; margin-bottom: 8px; }
.box .note { margin: 3px 0 0; font-size: 7.6pt; }
.kv { font-size: 7.8pt; margin: 2px 0; color: #374151; }
.pbar { display: flex; gap: 3px; margin: 2px 0 6px; }
.pbar span { flex: 1; height: 7px; border-radius: 2px; background: #eef0f3; }
.pbar span.on { background: ${C.up}; }
ul.checks { list-style: none; padding: 0; margin: 0; }
ul.checks li { display: flex; align-items: center; gap: 6px; font-size: 8.4pt; margin: 3px 0; }
ul.checks svg.mk { flex: none; }
table.kvt { font-size: 8.2pt; margin: 2px 0; }
table.kvt td { padding: 3px 4px; vertical-align: middle; }
table.kvt td:last-child { white-space: nowrap; font-weight: 600; }
/* bank */
.kgrid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.kgrid .kc { background: #f4f5f8; border-radius: 6px; padding: 5px 7px; }
.kgrid .k { font-size: 7.6pt; color: ${C.muted}; line-height: 1.15; min-height: 2.3em; display: flex; align-items: flex-end; }
.kgrid .v { font-size: 11.5pt; font-weight: 700; font-variant-numeric: tabular-nums; }
.kgrid .s { font-size: 7pt; color: ${C.muted}; line-height: 1.2; }
`;

const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>${esc(SYM)} · Phân tích cơ bản · ${esc(dmy(fa.asOf))}</title><style>${css}</style></head>
<body>${cover}${results}${page3}${page4}${methodPages}${historyPage}${methodPage}</body></html>`;

// No call words anywhere in the text a reader sees (the disclaimer is the user's sentence).
const text = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/data:image[^"]+/g, '').replace(/<[^>]+>/g, ' ').replace(R.disclaimer, '');
const hits = lint({report: text});
if (hits.length) {
  console.error(`✗ lint: ${hits.map((h) => h.word).join(', ')}`);
  process.exit(1);
}

const dir = abs(outDir(SYM));
mkdirSync(dir, {recursive: true});
const base = resolve(dir, `${SYM}-FA-${fa.asOf}`);
writeFileSync(`${base}.html`, html);
const {pdf, bytes} = await printPdf(`${base}.html`, `${base}.pdf`, {footer: `${SYM} · Phân tích cơ bản · ${dmy(fa.asOf)} · Chứng Vịt`});
console.log(`${pdf.replace(abs('') + '/', '')} · ${(bytes / 1024).toFixed(0)} KB`);
if (args.flag('pages')) {
  const py = process.env.TTS_PYTHON ?? abs('../video-factory/.venv/bin/python');
  rmSync(`${base}-pages`, {recursive: true, force: true}); // no stale page from a longer earlier run
  mkdirSync(`${base}-pages`, {recursive: true});
  const r = spawnSync(py, [abs('scripts/stock/lib/fa/pdf_pages.py'), pdf, `${base}-pages/page`, '1.3'], {encoding: 'utf8'});
  console.log(r.status === 0 ? `${r.stdout.trim()} → ${base.replace(abs('') + '/', '')}-pages/` : `! page PNGs failed: ${r.stderr.slice(-300)}`);
}
