#!/usr/bin/env node
/**
 * The FA of one stock as a PDF report (Vietnamese, A4): cover with the key figures and the two verdicts (valuation
 * zone, CANSLIM), business results, profitability and asset quality, the CANSLIM scorecard, valuation bands, justified
 * P/B, peers, dividends, what to watch, method and sources. Every number is read from fa.json — run fa.mjs first.
 *
 *   node scripts/stock/fa-report.mjs VCB                     latest fa.json of VCB
 *   node scripts/stock/fa-report.mjs VCB --date=2026-11-30   that session's fa.json
 *   node scripts/stock/fa-report.mjs VCB --pages             also every PDF page as PNG (<base>-pages/page-N.png) to check by eye
 *
 * → out/stocks/<SYM>/<SYM>-FA-<DATE>.pdf (+ .html beside it). Rendered by Remotion's chrome-headless-shell over the
 * DevTools protocol (scripts/stock/lib/fa/pdf.mjs); local only.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {cli} from '../review/lib/common.mjs';
import {abs, outDir, readOutput, symbolOf} from './lib/store.mjs';
import {bn, dmy, isNum, lint, pct, quarterVi, rules, spct, vn, vnTime} from './lib/fa/format.mjs';
import {assetQualityRisks, ttmSkewText, vsPeersText, vsRoeText} from './lib/fa/summary.mjs';
import {barChart, bandChart, C, lineChart, scatterChart} from './lib/fa/svg.mjs';
import {printPdf} from './lib/fa/pdf.mjs';

const args = cli();
const SYM = symbolOf(args.positional[0] ?? '');
const fa = readOutput(SYM, 'fa', args.opt('date') ?? null);
if (!fa) {
  console.error(`no fa.json for ${SYM}${args.opt('date') ? ` on ${args.opt('date')}` : ''} — run node scripts/stock/fa.mjs ${SYM} first`);
  process.exit(2);
}
const R = rules();
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const {profile: P, price, quarters, years, canslim, valuation: V, dividends: D} = fa;
const bank = P.template === 'bank';
const q0 = quarters[0] ?? {};
const qs = quarters.slice(0, 12).reverse();
const qLabel = (p) => p.replace(/^(\d{2})(\d{2})-Q(\d)$/, 'Q$3/$2');
const mName = V.primary === 'pb' ? 'P/B' : 'P/E';
const VERDICT = {pass: 'Đạt', warn: 'Cân nhắc', fail: 'Chưa đạt', na: 'Không có số'};
const chip = (v) => `<span class="chip ${v}">${VERDICT[v] ?? v}</span>`;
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
      <div class="vk">Định giá theo ${mName} ${V.verdict?.windowYears ?? 5} năm</div>
      <div class="vv">Vùng ${esc(V.verdict?.zone ?? '—')}</div>
      <div class="vs">${mName} ${vn(V.verdict?.current, 2)} lần · ${V.verdict?.method === 'p20-p80' ? `trung vị ${vn(st5?.median, 2)}` : `trung bình ${vn(st5?.mean, 2)}`} · phân vị ${vn(st5?.percentile, 1)}%</div>
      ${V.verdict?.vsRoe ? `<div class="vroe">Theo ROE: <b>${esc(V.verdict.vsRoe.zone)}</b> · P/B ${vn(V.verdict.vsRoe.currentPb, 2)} so với P/B hợp lý ${vn(V.verdict.vsRoe.pbJustifiedUsed ?? V.verdict.vsRoe.justifiedPb, 2)}${V.verdict.vsRoe.basis === 'normalized' ? ` khi bỏ quý đột biến (ROE 4 quý: ${vn(V.verdict.vsRoe.justifiedPb, 2)})` : ''}</div>` : ''}
      ${V.verdict?.vsPeers ? `<div class="vroe">So với nhóm: <b>${esc(V.verdict.vsPeers.zone)}</b> · P/B ${vn(V.verdict.vsPeers.pb, 2)} so với trung vị ${vn(V.verdict.vsPeers.peerMedianPb, 2)}${V.verdict.vsPeers.pbRank ? ` · cao thứ ${V.verdict.vsPeers.pbRank.fromHighest}/${V.verdict.vsPeers.pbRank.of}` : ''}</div>` : ''}
    </div>
    <div class="verdict ${canslim.verdictKey}">
      <div class="vk">CANSLIM</div>
      <div class="vv">${canslim.score.pass}/7 tiêu chí</div>
      <div class="vs">${esc(canslim.verdict)}${canslim.passed.length ? ` · đạt ${esc(canslim.passed.join(', '))}` : ''}</div>
    </div>
  </div>
  <div class="mini">${bandChart({series: (V.primary === 'pb' ? V.pb : V.pe).series, mid: V.verdict?.mid, lo: V.verdict?.lo, hi: V.verdict?.hi,
    current: V.verdict?.current, currentLabel: `${mName} ${vn(V.verdict?.current, 2)}`, height: 128, midLabel: V.verdict?.method === 'p20-p80' ? 'Trung vị' : 'TB 5 năm',
    bandLabel: null})}<div class="cap">${mName} 5 năm theo tuần · dải ${V.verdict?.method === 'p20-p80' ? 'phân vị 20–80 quanh trung vị' : 'trung bình ± 1 độ lệch chuẩn'} · chấm vàng: ${dmy(price.date)}</div></div>
  <p class="lead">${esc(fa.summary.text)}</p>
  <div class="two">
    <div><h3>Điểm tựa</h3><ul>${(fa.strengths ?? []).slice(0, 3).map((s) => `<li>${esc(s.text)}</li>`).join('') || '<li>—</li>'}</ul></div>
    <div><h3>Cần theo dõi</h3><ul>${fa.risks.filter((r) => r.key !== 'data-gap').slice(0, 3).map((r) => `<li>${esc(r.text)}</li>`).join('') || '<li>—</li>'}</ul></div>
  </div>
</section>`;

// ------------------------------------------------------------------ page 2: results

const yoyColor = (v) => (isNum(v) ? (v >= 0 ? C.up : C.down) : C.muted);
const profitBars = barChart({
  items: qs.map((q, i) => ({label: qLabel(q.period), value: q.netProfitBn, highlight: i === qs.length - 1, sub: isNum(q.netProfitYoYPct) ? spct(q.netProfitYoYPct, 1) : '', subColor: yoyColor(q.netProfitYoYPct)})),
});
const revKey = bank ? 'netInterestIncomeBn' : 'revenueBn';
const revYoY = bank ? 'netInterestIncomeYoYPct' : 'revenueYoYPct';
const revBars = barChart({
  items: qs.map((q, i) => ({label: qLabel(q.period), value: q[revKey], highlight: i === qs.length - 1, sub: isNum(q[revYoY]) ? spct(q[revYoY], 1) : '', subColor: yoyColor(q[revYoY])})),
  color: '#5b7fc4',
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
</section>`;

// ------------------------------------------------------------------ page 3: quality

const labels = qs.map((q) => qLabel(q.period));
const aqRisks = assetQualityRisks(fa.assetQuality);
const val = (k) => qs.map((q) => q[k]);
const quality = bank ? `
<section class="page">
  <h2>Hiệu quả và chất lượng tài sản</h2>
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey, decimals: 2}], width: 340, height: 200, minZero: true})}</div>
    <div><h3>NIM <span class="unit">biên lãi thuần</span></h3>${lineChart({labels, series: [{name: 'NIM', values: val('nimPct'), color: C.blue}], width: 340, height: 200, decimals: 2})}</div>
    <div><h3>Nợ xấu và nợ quá hạn</h3>${lineChart({labels, series: [{name: 'Nợ xấu', values: val('nplPct'), color: C.down}, {name: 'Quá hạn', values: val('overduePct'), color: C.grey}], width: 340, height: 200, decimals: 2, minZero: true})}</div>
    <div><h3>Bao phủ nợ xấu</h3>${lineChart({labels, series: [{name: 'Bao phủ', values: val('coveragePct'), color: C.up}], width: 340, height: 200, decimals: 0, minZero: true})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>NIM</th><th>Nợ xấu</th><th>Bao phủ</th><th>Chi phí tín dụng</th><th>LDR</th><th>Tăng trưởng cho vay</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.nimPct, 2)}</td><td>${pct(q.nplPct, 2)}</td><td>${pct(q.coveragePct, 0)}</td><td>${pct(q.creditCostPct, 2)}</td><td>${pct(q.ldrPct, 0)}</td><td>${spct(q.loanGrowthYoYPct)}</td></tr>`).join('')}</tbody>
  </table>
  ${aqRisks.length ? `<p class="callout"><b>So với quý trước.</b> ${aqRisks.map((r) => esc(r.text)).join(' ')}</p>` : ''}
  <p class="note">ROE, ROA và NIM là số 4 quý gần nhất trên vốn và tài sản bình quân 5 quý (cách VNDirect tính); chi phí tín dụng là chi phí dự phòng 4 quý trên dư nợ bình quân. Nguồn chưa có CASA, CAR và tỷ lệ chi phí trên thu nhập (CIR).</p>
</section>` : P.template === 'securities' ? `
<section class="page">
  <h2>Hiệu quả và cơ cấu tài sản</h2>
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey}], width: 340, height: 200, minZero: true})}</div>
    <div><h3>Cho vay ký quỹ và tài sản tự doanh <span class="unit">trên vốn chủ</span></h3>${lineChart({labels, series: [{name: 'Ký quỹ', values: val('marginLoansToEquityPct'), color: C.blue}, {name: 'FVTPL+AFS', values: val('fvtplAfsToEquityPct'), color: C.gold}], width: 340, height: 200, decimals: 0, minZero: true})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>Biên gộp</th><th>Ký quỹ/VCSH</th><th>FVTPL+AFS/VCSH</th><th>Nợ vay/VCSH</th><th>Thanh toán hiện hành</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.grossMarginPct)}</td><td>${pct(q.marginLoansToEquityPct, 0)}</td><td>${pct(q.fvtplAfsToEquityPct, 0)}</td><td>${vn(q.debtToEquity, 2)}</td><td>${vn(q.currentRatio, 2)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Chỉ tiêu theo mẫu báo cáo công ty chứng khoán của VNDirect; ô trống là chỉ tiêu nguồn không công bố.</p>
</section>` : P.template === 'insurance' ? `
<section class="page">
  <h2>Hiệu quả kinh doanh bảo hiểm</h2>
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey}], width: 340, height: 200, minZero: true})}</div>
    <div><h3>Tỷ lệ kết hợp <span class="unit">bồi thường + chi phí trên phí</span></h3>${lineChart({labels, series: [{name: 'Kết hợp', values: val('combinedRatioPct'), color: C.blue}], width: 340, height: 200, decimals: 1})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>Tỷ lệ kết hợp</th><th>Biên ròng 4 quý</th><th>Nợ/VCSH</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.combinedRatioPct)}</td><td>${pct(q.netMarginTtmPct)}</td><td>${vn(q.debtToEquity, 2)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Chỉ tiêu theo mẫu báo cáo bảo hiểm của VNDirect; tỷ lệ kết hợp dưới 100% là hoạt động bảo hiểm có lãi trước đầu tư.</p>
</section>` : `
<section class="page">
  <h2>Biên lợi nhuận và sức khỏe tài chính</h2>
  <div class="grid2">
    <div><h3>ROE và ROA</h3>${lineChart({labels, series: [{name: 'ROE', values: val('roePct'), color: C.ink}, {name: 'ROA', values: val('roaPct'), color: C.grey}], width: 340, height: 200, minZero: true})}</div>
    <div><h3>Biên lợi nhuận 4 quý</h3>${lineChart({labels, series: [{name: 'Biên gộp', values: val('grossMarginTtmPct'), color: C.blue}, {name: 'Biên ròng', values: val('netMarginTtmPct'), color: C.up}], width: 340, height: 200, minZero: true})}</div>
  </div>
  <table class="kpi-table">
    <thead><tr><th>Quý</th><th>ROE</th><th>ROA</th><th>Biên gộp</th><th>Biên ròng</th><th>Nợ vay/VCSH</th><th>Thanh toán hiện hành</th><th>Khả năng trả lãi</th></tr></thead>
    <tbody>${quarters.slice(0, 8).map((q) => `<tr><td>${quarterVi(q.period)}</td><td>${pct(q.roePct)}</td><td>${pct(q.roaPct, 2)}</td><td>${pct(q.grossMarginTtmPct ?? q.grossMarginPct)}</td><td>${pct(q.netMarginTtmPct)}</td><td>${vn(q.debtToEquity, 2)}</td><td>${vn(q.currentRatio, 2)}</td><td>${vn(q.interestCoverage, 1)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">Các chỉ tiêu theo mẫu báo cáo ${esc(P.templateLabel.toLowerCase())} của VNDirect; ô trống là chỉ tiêu nguồn không công bố cho mẫu này.</p>
</section>`;

// ------------------------------------------------------------------ page 4: CANSLIM

const valueOf = (c) => {
  if (typeof c.value !== 'number') return esc(c.evidence?.label ?? c.value ?? '—');
  if (c.unit === 'lần') return vn(c.value, 2);
  if (c.unit === 'RS') return String(c.value);
  if (c.unit === 'điểm %') return `${c.value > 0 ? '+' : ''}${vn(c.value, 2)} điểm %`;
  if (c.unit === '% so với đỉnh') return pct(c.value);
  return c.unit.startsWith('%') ? `${spct(c.value)}${c.unit === '%/năm' ? '/năm' : ''}` : `${vn(c.value, 1)}`;
};
const thrOf = (c) => ({
  C: `≥ ${c.threshold.pass}%`, A: `≥ ${c.threshold.pass}%/năm, ROE ≥ ${c.threshold.roePass}%`, N: `cách đỉnh ≤ ${c.threshold.passWithin}%`,
  S: `≥ ${vn(c.threshold.pass, 1)} lần`, L: `RS ≥ ${c.threshold.pass}`, I: `≥ +${vn(c.threshold.pass, 1)} điểm %`, M: 'Xu hướng tăng xác nhận',
}[c.key] ?? '');
const canslimPage = `
<section class="page">
  <h2>CANSLIM</h2>
  <p class="lead">${esc(canslim.text)} Bảy chữ của William O'Neil, đo bằng số liệu VNDirect, RS trên terminal của kênh và trạng thái thị trường của phiên.</p>
  <table class="canslim">
    <thead><tr><th>Chữ</th><th>Tiêu chí</th><th>Giá trị</th><th>Ngưỡng</th><th>Kết luận</th></tr></thead>
    <tbody>${canslim.criteria.map((c) => `<tr><td class="letter">${c.key}</td><td>${esc(c.name)}</td><td>${valueOf(c)}</td><td class="thr">${esc(thrOf(c))}</td><td>${chip(c.verdict)}</td></tr><tr class="noteRow"><td></td><td colspan="4">${esc(c.note)}</td></tr>`).join('')}</tbody>
  </table>
  <p class="note">A dùng tăng trưởng kép 3 năm của lợi nhuận ròng 4 quý (lợi nhuận 4 quý gần nhất so với cùng kỳ 3 năm trước) thay cho EPS năm: doanh nghiệp Việt Nam chia cổ tức bằng cổ phiếu gần như hằng năm và lịch sử EPS của nguồn không được điều chỉnh lại. Ngưỡng "cân nhắc" là vùng đệm cho thị trường Việt Nam; ngưỡng "đạt" là của O'Neil.</p>
</section>`;

// ------------------------------------------------------------------ page 5: valuation

const multRow = (name, b) => {
  const s5 = b.stats.y5;
  return `<tr><td>${name}</td><td><b>${vn(b.current, 2)}</b></td><td>${b.vndirect ? `${vn(b.vndirect.value, 2)} <span class="dim">(${dmy(b.vndirect.date)})</span>` : '—'}</td><td>${vn(b.stats.y1?.mean, 2)}</td><td>${vn(b.stats.y3?.mean, 2)}</td><td>${vn(s5?.mean, 2)}</td><td>${vn(s5?.median, 2)}</td><td>${vn(s5?.min, 2)} <span class="dim">(${dmy(s5?.minDate)})</span></td><td>${isNum(s5?.percentile) ? `${vn(s5.percentile, 1)}%` : '—'}</td></tr>`;
};
const zoneRows = V.zones.map((z) => {
  const m = z.from == null ? `dưới ${vn(z.to, 2)}` : z.to == null ? `trên ${vn(z.from, 2)}` : `${vn(z.from, 2)} – ${vn(z.to, 2)}`;
  const p = z.priceFrom == null ? `dưới ${vn(z.priceTo)}` : z.priceTo == null ? `trên ${vn(z.priceFrom)}` : `${vn(z.priceFrom)} – ${vn(z.priceTo)}`;
  return `<tr class="${z.current ? 'here' : ''}"><td>Vùng ${esc(z.zone)}</td><td>${m}</td><td>${p}</td><td>${z.current ? `◀ ${mName} ${vn(V.verdict.current, 2)}` : ''}</td></tr>`;
}).join('');
const J = V.justifiedPb;
const gs = [...new Set(J.sensitivity.map((x) => x.growthPct))];
const rs = [...new Set(J.sensitivity.map((x) => x.costOfEquityPct))];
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
const JPR = R.valuation.justifiedPb;
const mmyyyy = (d) => (/^\d{4}-\d{2}/.test(String(d ?? '')) ? `${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : null);
const valuationPage = `
<section class="page">
  <h2>Định giá</h2>
  <h3>${mName} 5 năm và dải định giá <span class="unit">${V.verdict?.method === 'p20-p80' ? 'trung vị, phân vị 20–80' : 'trung bình ± 1 độ lệch chuẩn'} · số liệu tuần</span></h3>
  ${bandChart({series: (V.primary === 'pb' ? V.pb : V.pe).series, mid: V.verdict?.mid, lo: V.verdict?.lo, hi: V.verdict?.hi, current: V.verdict?.current, currentLabel: `${vn(V.verdict?.current, 2)}`,
    midLabel: V.verdict?.method === 'p20-p80' ? 'Trung vị' : 'TB', bandLabel: null})}
  <table class="zones">
    <thead><tr><th>Vùng</th><th>${mName} (lần)</th><th>Giá tương ứng (nghìn đồng)</th><th>Hiện tại</th></tr></thead>
    <tbody>${zoneRows}</tbody>
  </table>
  <p class="note">Giá tương ứng = bội số × ${V.primary === 'pb' ? `BVPS ${vn(V.pb.bvps, 0)}đ` : `EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ`} (${quarterVi(fa.latestQuarter)}). Vùng định giá đặt cổ phiếu cạnh chính lịch sử của nó, không phải dự báo giá.</p>
  ${vsRoeText(V) ? `<p class="callout"><b>Theo ROE.</b> ${esc(vsRoeText(V))}${roeFall ? ` Dải ${V.verdict.windowYears} năm trải qua giai đoạn ROE giảm (${pct(roeFall.from.roePct)} năm ${roeFall.from.year} xuống ${pct(fa.profitability.roePct)} hiện nay), nên một phần của "vùng thấp" là thị trường hạ bội số theo mức sinh lời.` : ''}</p>` : ''}
  <h3>${otherName} 5 năm <span class="unit">${oBand?.method === 'p20-p80' ? 'trung vị, phân vị 20–80' : 'trung bình ± 1 độ lệch chuẩn'}</span></h3>
  ${bandChart({series: other.series, mid: oBand?.mean, lo: oBand?.lo, hi: oBand?.hi, current: other.current, currentLabel: vn(other.current, 2), height: 170, midLabel: oBand?.method === 'p20-p80' ? 'Trung vị' : 'TB', bandLabel: null})}
  <table>
    <thead><tr><th>Bội số</th><th>Hiện tại</th><th>VNDirect</th><th>TB 1 năm</th><th>TB 3 năm</th><th>TB 5 năm</th><th>Trung vị 5 năm</th><th>Thấp nhất 5 năm</th><th>Phân vị 5 năm</th></tr></thead>
    <tbody>${multRow('P/E', V.pe)}${multRow('P/B', V.pb)}</tbody>
  </table>
  <p class="note">Bội số hiện tại tính ở giá đóng cửa ${vn(price.close)} ngày ${dmy(price.date)} với EPS 4 quý ${vn(V.pe.epsTtm, 0)}đ và BVPS ${vn(V.pb.bvps, 0)}đ; cột VNDirect là số nguồn công bố cho phiên gần nhất của nguồn.</p>
  ${ttmSkewText(fa) ? `<p class="callout"><b>Chất lượng lợi nhuận trong P/E.</b> ${esc(ttmSkewText(fa))}</p>` : ''}
</section>
<section class="page">
  <h2>P/B hợp lý theo ROE</h2>
  <p>P/B = (ROE − g) / (r − g), với ROE ${pct(J.roePct)} (4 quý), chi phí vốn chủ r ${J.costOfEquityPct}% và tăng trưởng dài hạn g ${J.growthPct}%: ${J.applicable ? `<b>${vn(J.value, 2)} lần</b> (giá tương ứng ${vn(J.price)}${J.priceRange ? `; chín tổ hợp r, g bên dưới cho từ ${vn(J.priceRange.min)} đến ${vn(J.priceRange.max)}` : ''})` : 'không áp dụng (ROE không vượt g)'}. Ngược lại, P/B hiện tại ${vn(V.pb.current, 2)} lần tương đương mức ROE bền vững ${pct(J.impliedRoePct)} mà thị trường đang kỳ vọng. Đây là phép tính theo giả định, không phải dự báo giá.</p>
  ${J.normalized ? `<p class="callout"><b>Bỏ quý đột biến.</b> Lợi nhuận ${quarterVi(J.normalized.period)} gấp ${vn(J.normalized.ratio, 2)} lần trung bình ba quý còn lại. Thay quý đó bằng trung bình ba quý kia, ROE 4 quý còn ${pct(J.normalized.roePct)} và P/B hợp lý còn <b>${vn(J.normalized.pb, 2)} lần</b> (giá tương ứng ${vn(J.normalized.price)})${V.verdict?.vsRoe?.basis === 'normalized' ? `: P/B hiện tại ${vn(V.verdict.vsRoe.currentPb, 2)} ${V.verdict.vsRoe.diffPct >= 0 ? 'cao hơn' : 'thấp hơn'} khoảng ${pct(Math.abs(V.verdict.vsRoe.diffPct), 0)}. Vùng theo ROE của báo cáo đọc trên số này, vì P/E cũng được tính lại khi bỏ quý đó` : ''}.</p>` : ''}
  <h3>Độ nhạy theo r và g <span class="unit">ROE ${pct(J.roePct)} (4 quý)</span></h3>
  <table class="grid">
    <thead><tr><th>r \\ g</th>${gs.map((g) => `<th>g ${g}%</th>`).join('')}</tr></thead>
    <tbody>${rs.map((r) => `<tr><td>r ${r}%</td>${J.sensitivity.filter((x) => x.costOfEquityPct === r).map((x) => `<td class="${x.costOfEquityPct === J.costOfEquityPct && x.growthPct === J.growthPct ? 'here' : ''}">${isNum(x.pb) ? `${vn(x.pb, 2)} lần<br><span class="dim">giá ${vn(x.price)}</span>` : '—'}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
  ${J.roeAxis?.length > 1 ? `<h3>Độ nhạy theo ROE <span class="unit">r ${J.costOfEquityPct}%, g ${J.growthPct}%</span></h3>
  <table class="grid">
    <thead><tr><th>ROE dùng</th><th>ROE</th><th>P/B hợp lý</th><th>Giá tương ứng</th></tr></thead>
    <tbody>${J.roeAxis.map((x) => `<tr><td>${esc(x.label)}</td><td>${pct(x.roePct)}</td><td class="${V.verdict?.vsRoe && x.basis === V.verdict.vsRoe.basis ? 'here' : ''}">${isNum(x.pb) ? `${vn(x.pb, 2)} lần` : '—'}</td><td>${vn(x.price)}</td></tr>`).join('')}</tbody>
  </table>` : ''}
  <p class="note">r = lợi suất trái phiếu chính phủ 10 năm khoảng ${JPR.costOfEquityParts?.bondYieldPct ?? '—'}% cộng phần bù rủi ro cổ phiếu ${JPR.costOfEquityParts?.equityPremiumPct ?? '—'}% (giả định của kênh); g thấp hơn r. Vì r, g và ROE đều là giả định, báo cáo in mọi tổ hợp thay cho một con số.</p>
  <h2>Cổ tức</h2>
  <p>Tỷ suất cổ tức ${pct(D.yieldPct, 2)} (${D.yieldBasis === 'session-close' ? `ở giá đóng cửa ${dmy(D.yieldDate)}` : dmy(D.yieldDate)}${isNum(D.yieldPctVndirect) && D.yieldBasis === 'session-close' ? `; VNDirect ${pct(D.yieldPctVndirect, 2)} ngày ${dmy(D.yieldDateVndirect)}` : ''}), tỷ lệ chi trả 4 quý ${pct(D.payoutPct)}${isNum(D.paidTtmBn) ? `, đã trả ${bn(D.paidTtmBn)} tiền mặt trong 4 quý` : ''}.</p>
</section>`;

// ------------------------------------------------------------------ last pages: peers, watch, method, sources
// The peer block opens a page of its own and everything after it flows (review 2026-12-01: a forced break after a
// justified-P/B + peers page stranded 5 table rows on an 80 %-blank page 7).

const peerBlock = V.peers ? `
  <h2>So sánh nhóm ${esc(V.peers.group)}</h2>
  ${vsPeersText(V) ? `<p class="callout"><b>So với nhóm.</b> ${esc(vsPeersText(V))}</p>` : ''}
  <div class="fig">${scatterChart({points: V.peers.members.map((m) => ({x: m.roePct, y: m.pb, label: m.symbol, self: !!m.self})), median: {x: V.peers.median.roePct, y: V.peers.median.pb}, height: 240})}</div>
  <table class="peers">
    <thead><tr><th>Mã</th><th>P/E</th><th>P/B</th><th>ROE</th><th>Vốn hóa (tỷ)</th></tr></thead>
    <tbody>${V.peers.members.map((m) => `<tr class="${m.self ? 'here' : ''}"><td>${esc(m.symbol)}</td><td>${vn(m.pe, 2)}</td><td>${vn(m.pb, 2)}</td><td>${pct(m.roePct)}</td><td>${vn(m.marketCapBn, 0)}</td></tr>`).join('')}
    <tr class="median"><td>Trung vị (trừ ${esc(SYM)})</td><td>${vn(V.peers.median.pe, 2)}</td><td>${vn(V.peers.median.pb, 2)}</td><td>${pct(V.peers.median.roePct)}</td><td></td></tr></tbody>
  </table>
  <p class="note">Bội số và vốn hóa ngày ${dmy(V.peers.date)} của VNDirect cho cả nhóm, kể cả ${esc(SYM)} (ở giá ${dmy(price.date)}, ${esc(SYM)} có P/E ${vn(V.pe.current, 2)}, P/B ${vn(V.pb.current, 2)} và vốn hóa ${bn(P.marketCapBn)}); ROE ${quarterVi(V.peers.roeQuarter.replace(/^(\d{4})-(\d{2}).*/, (m, y, mo) => `${y}-Q${Math.ceil(Number(mo) / 3)}`))}.</p>` : '';

const C_ = R.canslim;
const methodPage = `
<section class="page last">
  ${peerBlock}
  <h2>Cần theo dõi</h2>
  <ul>${fa.risks.map((r) => `<li>${esc(r.text)}</li>`).join('')}</ul>
  <h2>Phương pháp và giả định</h2>
  <ul class="method">
    <li>Số liệu tài chính theo quý và bội số hằng ngày của VNDirect (finfo)${mmyyyy(V.historyFrom?.pe) ? `, lịch sử P/E và P/B từ ${mmyyyy(V.historyFrom.pe)}` : ''}. Giá đóng cửa, đỉnh và đáy 52 tuần, khối lượng tăng/giảm từ nến ngày SSI iBoard (giá điều chỉnh, nghìn đồng).</li>
    <li>CANSLIM: ngưỡng của O'Neil cho mức "đạt" (lợi nhuận quý ${C_.C.passPct}% và năm ${C_.A.growthPassPct}%, ROE ${C_.A.roePassPct}%, RS ${C_.L.passRs}, cách đỉnh 52 tuần trong ${C_.N.passWithinPct}%), vùng "cân nhắc" cho thị trường Việt Nam (lợi nhuận ${C_.C.warnPct}%, ROE ${C_.A.roeWarnPct}%, RS ${C_.L.warnRs}, cách đỉnh trong ${C_.N.warnWithinPct}%). L dùng RS 52 tuần trên terminal của kênh; M dùng trạng thái thị trường theo phiên phân phối và FTD của cùng phiên.</li>
    <li>Định giá: bội số chính là ${V.primary === 'pb' ? 'P/B cho nhóm tài chính' : 'P/E cho doanh nghiệp phi tài chính'}. Dải định giá là trung bình ± ${R.valuation.bandSd} độ lệch chuẩn của ${R.valuation.primaryWindowYears} năm; khi phân phối lệch (trung bình cách trung vị hơn 25%) dải là phân vị 20–80 quanh trung vị.</li>
    <li>P/B hợp lý theo ROE dùng mô hình tăng trưởng đều trên giá trị sổ sách, r và g là giả định của kênh. P/B hiện tại cách P/B hợp lý trong ±${R.valuation.vsRoe.nearPct}% là "gần hợp lý" theo ROE; khi 4 quý có một quý đột biến, vùng theo ROE đọc trên ROE bỏ quý đó.</li>
    <li>Khi một quý trong 4 quý tính P/E có lợi nhuận lớn hơn ${vn(R.valuation.ttmSkew?.ratio ?? 1.5, 1)} lần trung bình ba quý còn lại, báo cáo tính thêm P/E và ROE bỏ quý đó (thay bằng trung bình ba quý kia).</li>
    ${V.verdict?.vsPeers ? `<li>So với nhóm: P/B của mã đặt cạnh trung vị P/B của nhóm (không tính mã đó) cùng một ngày; chênh trong ±${R.valuation.vsPeers.nearPct}% là "ngang nhóm".</li>` : ''}
    ${fa.assetQuality ? `<li>Ngân hàng: chất lượng tài sản đọc cả so với quý trước. Chi phí tín dụng gấp ${vn(R.assetQuality.qoq.creditCostRatio, 1)} lần quý trước trở lên, nợ xấu tăng từ ${vn(R.assetQuality.qoq.nplUpPts, 1)} điểm % trở lên, bao phủ nợ xấu giảm từ ${R.assetQuality.qoq.coverageDownPts} điểm % trở lên, hay thu nhập hoạt động tăng nhanh hơn lợi nhuận quá ${R.assetQuality.qoq.toiProfitGapPts} điểm % đều vào mục cần theo dõi.</li>` : ''}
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
h2, h3 { break-after: avoid; }
.fig, .callout, table.grid, table.zones { break-inside: avoid; }
table.peers td, table.peers th { padding: 2.4px 5px; }
h2 { font-size: 15pt; margin: 0 0 8px; padding-bottom: 5px; border-bottom: 2px solid ${C.gold}; letter-spacing: -0.2px; }
h2:not(:first-child) { margin-top: 16px; }
h3 { font-size: 10.5pt; margin: 12px 0 4px; }
h3 .unit { font-weight: 400; color: ${C.muted}; font-size: 8.5pt; margin-left: 6px; }
p { margin: 6px 0; }
.note { color: ${C.muted}; font-size: 8.4pt; }
.dim { color: ${C.muted}; font-size: 8pt; }
.lead { font-size: 10.2pt; }
.cover .lead { font-size: 9.4pt; line-height: 1.4; margin: 4px 0; }
.cover .two li { font-size: 8.8pt; }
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
.title { margin: 18px 0 12px; }
.title .sym { font-size: 40pt; font-weight: 800; letter-spacing: -1px; line-height: 1; }
.title .name { font-size: 12.5pt; font-weight: 600; margin-top: 6px; }
.title .meta { color: ${C.muted}; font-size: 8.8pt; margin-top: 3px; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
.kpi { background: #f4f5f8; border-radius: 7px; padding: 7px 9px; }
.kpi .k { color: ${C.muted}; font-size: 7.8pt; text-transform: uppercase; letter-spacing: 0.4px; }
.kpi .v { font-size: 14pt; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 1px; }
.kpi .s { color: ${C.muted}; font-size: 7.8pt; }
.verdicts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0 4px; }
.verdict { border-radius: 8px; padding: 9px 11px; border: 1.5px solid ${C.grid}; }
.verdict .vk { font-size: 7.8pt; text-transform: uppercase; letter-spacing: 0.4px; color: ${C.muted}; }
.verdict .vv { font-size: 15pt; font-weight: 800; margin-top: 2px; }
.verdict .vs { font-size: 8.4pt; color: ${C.muted}; margin-top: 1px; }
.verdict .vroe { font-size: 8.4pt; color: ${C.ink}; margin-top: 4px; padding-top: 4px; border-top: 1px dashed ${C.grid}; }
.verdict.low { border-color: ${C.up}; } .verdict.low .vv { color: ${C.up}; }
.verdict.high { border-color: ${C.down}; } .verdict.high .vv { color: ${C.down}; }
.verdict.fair .vv { color: ${C.blue}; }
.verdict.weak { border-color: ${C.down}; } .verdict.weak .vv { color: ${C.down}; }
.verdict.partial .vv { color: #a57600; } .verdict.strong { border-color: ${C.up}; } .verdict.strong .vv { color: ${C.up}; }
.mini { margin: 6px 0 0; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.two h3 { margin-top: 6px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; }
.chip { display: inline-block; border-radius: 10px; padding: 1px 8px; font-size: 8pt; font-weight: 600; white-space: nowrap; }
.chip.pass { background: #e1f4ec; color: #127352; } .chip.warn { background: #fbf0d2; color: #8a6400; }
.chip.fail { background: #fde6de; color: #b0391a; } .chip.na { background: #eef0f3; color: ${C.muted}; }
table.canslim td { vertical-align: middle; }
table.canslim td.letter { font-size: 15pt; font-weight: 800; color: ${C.gold}; width: 34px; }
table.canslim td.thr { color: ${C.muted}; font-size: 8pt; }
table.canslim td:nth-child(2), table.canslim th:nth-child(2) { text-align: left; }
.cap { color: ${C.muted}; font-size: 7.8pt; margin-top: -2px; }
table.canslim tr.noteRow td { border-bottom: 1px solid ${C.grid}; color: ${C.ink}; font-size: 8.4pt; text-align: left; padding-top: 0; padding-bottom: 7px; }
table.canslim tr:not(.noteRow) td { border-bottom: none; padding-top: 7px; }
table.grid td { text-align: center; } table.grid th { text-align: center; }
table.zones td:nth-child(2), table.zones td:nth-child(3) { text-align: right; }
.method li, .sources li { font-size: 8.6pt; }
.callout { background: #f6f3ea; border-left: 3px solid ${C.gold}; padding: 6px 9px; font-size: 8.8pt; margin: 8px 0; }
.disclaimer { margin-top: 14px; padding-top: 8px; border-top: 1px solid ${C.grid}; font-size: 8.4pt; color: ${C.muted}; font-style: italic; }
svg text { font-family: -apple-system, "SF Pro Text", system-ui, "Helvetica Neue", Arial, sans-serif; }
`;

const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><title>${esc(SYM)} · Phân tích cơ bản · ${esc(dmy(fa.asOf))}</title><style>${css}</style></head>
<body>${cover}${results}${quality}${canslimPage}${valuationPage}${methodPage}</body></html>`;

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
