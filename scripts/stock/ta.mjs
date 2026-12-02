#!/usr/bin/env node
/**
 * technical-analysis skill — one stock on three timeframes: price action first, then Wyckoff (M, W and D: events, phases,
 * where the stock is now and what confirms the next phase), patterns, cycles, and the multi-timeframe synthesis with the
 * stock-ta/2 enrichments (ATR regime, liquidity and limit sessions, volume profile, anchored VWAPs, confluence zones,
 * Weinstein stage + Mansfield RS, ADX, squeeze, momentum, foreign flow). Writes content/stocks/<SYM>/<DATE>/ta.json (schema
 * "stock-ta/2") + ta.md and points content/stocks/<SYM>/latest.json at them (scripts/stock/lib/store.mjs).
 *
 *   node scripts/stock/ta.mjs <SYM> [--date=YYYY-MM-DD] [--refresh] [--print] [--no-terminal]
 *
 *   --date         the session to read as of (default: the last finished session, VNINDEX's last SSI bar)
 *   --refresh      fetch SSI again even when the cache already holds the session
 *   --print        print the summary and bullets to stdout
 *   --no-terminal  skip the terminal's own /analyze (divergences, trendlines, signals) — offline runs
 *
 * Data: SSI iBoard daily bars (adjusted, thousand VND, from listing), resampled to W and M; the terminal's RS ratings from
 * the universe cache market-review writes (.review-cache/<DATE>-universe.json, read only) and its /analyze feed (GET only;
 * content/review/analyze/<DATE>/<SYM>.json when the daily already pulled it, else fetched into .stock-cache/zionle/);
 * VNDirect finfo (public GET, cached in .stock-cache/vndirect/<SYM>/): the exchange (/stocks) and daily foreign trading
 * (/foreigns) — labelled as VNDirect in the json and the md.
 * Exit 0 ok, 1 a text check failed (call words), 2 environment or input error.
 */
import {existsSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {cli, die, tryJson, zionle} from '../review/lib/common.mjs';
import {FORBIDDEN, ROLE_FORBIDDEN, measure} from '../review/lib/symbol-review.mjs';
import {loadBars, lastSession} from './lib/bars.mjs';
import {ROOT, isDate, readCache, symbolOf, writeCache, writeOutput} from './lib/store.mjs';
import {round} from './lib/ta/indicators.mjs';
import {analyzeTimeframe, dmy, patternVi, periodLabel, RSI_ZONE_VI, vi} from './lib/ta/price-action.mjs';
import {CYCLE_VI, eventVi, FAMILY, phaseVi, SCHEMATIC_VI, wyckoffOf} from './lib/ta/wyckoff.mjs';
import {vsaOf, VSA_VI} from './lib/ta/vsa.mjs';
import {ALIGN_VI, BIAS_VI, DIR_VI, mtfOf, REGIME_VI, relativeStrengthOf, STATUS_VI, STRENGTH_VI, summaryOf, TF_VI, trendTemplateOf} from './lib/ta/mtf.mjs';
import {adxBlock, avwapOf, confluenceOf, FAMILY_VI, fibonacciOf, foreignFlowOf, gapsOf, liquidityOf, momentumOf, squeezeOf, stageOf, volumeProfileOf} from './lib/ta/enrich.mjs';
import {BACKTEST, PATTERN_VI, patternsOf, SHIPPED} from './lib/ta/patterns.mjs';
import {cyclesOf} from './lib/ta/cycles.mjs';
import {foreignsOf, stockInfo} from './lib/vndirect.mjs';

export const SCHEMA = 'stock-ta/2';
export const METHOD = 'technical-analysis/2';

// ------------------------------------------------------------------ terminal /analyze (GET only, cached)

const terminalOf = async (SYM, date, {offline = false} = {}) => {
  const daily = `content/review/analyze/${date}/${SYM}.json`;
  let a = tryJson(daily);
  let where = a ? daily : null;
  if (!a) {
    const name = `analyze-${date}.json`;
    a = readCache('zionle', SYM, name);
    where = a ? `.stock-cache/zionle/${SYM}/${name}` : null;
    if (!a && !offline) {
      try {
        const body = await zionle(`/api/analyze/${encodeURIComponent(SYM)}?interval=1D`);
        a = {symbol: SYM, fetchedAt: new Date().toISOString(), price_history: body.price_history ?? [], signals: body.signals ?? [], trendlines: body.trendlines ?? [], divergences: body.divergences ?? []};
        writeCache('zionle', SYM, name, a);
        where = `.stock-cache/zionle/${SYM}/${name}`;
      } catch (e) {
        console.warn(`  terminal /analyze ${SYM}: ${e.message.split('\n')[0]}`);
      }
    }
  }
  // Offline or the terminal is down: the latest /analyze the daily pulled before this session (its date is labelled).
  if (!a) {
    const dir = resolve(ROOT, 'content/review/analyze');
    const days = existsSync(dir) ? readdirSync(dir).filter((d) => isDate(d) && d <= date && existsSync(resolve(dir, d, `${SYM}.json`))).sort() : [];
    if (days.length) {
      const rel = `content/review/analyze/${days.at(-1)}/${SYM}.json`;
      a = tryJson(rel);
      where = `${rel} — the latest pulled on or before ${date}`;
    }
  }
  if (!a) return null;
  const upTo = (t) => !t || t <= date;
  const lastBar = (a.price_history ?? []).filter((b) => upTo(b.t)).at(-1);
  return {
    source: `VN Trading Terminal GET /api/analyze/${SYM} (${where})`,
    fetchedAt: a.fetchedAt ?? null,
    lastBar: lastBar ? {t: lastBar.t, c: round(lastBar.c), rsi: round(lastBar.rsi, 1)} : null,
    divergences: (a.divergences ?? []).slice(-3).map((d) => ({type: d.type, points: (d.divergence_points ?? []).map((p) => ({t: p.date, price: round(p.price)}))})),
    trendlines: (a.trendlines ?? []).slice(-3).map((l) => {
      const pts = l.data_points ?? [];
      return {type: l.type, from: pts[0] ? {t: pts[0].date, price: round(pts[0].price)} : null, to: pts.at(-1) ? {t: pts.at(-1).date, price: round(pts.at(-1).price)} : null};
    }),
    signals: (a.signals ?? []).slice(-3).map((s) => ({type: s.type, t: s.time, price: round(s.price), line: round(s.price_line)})),
  };
};

// ------------------------------------------------------------------ text checks

/** Every Vietnamese sentence of the json (summary, mtf, trend reasons, Wyckoff) — what the call-word check reads. */
const textsOf = (ta) => [
  ta.summary.text, ...ta.summary.bullets,
  ...ta.mtf.scenarios.flatMap((s) => [s.if, s.then]), ta.mtf.invalidation?.why, ...ta.mtf.conflicts,
  ...['M', 'W', 'D'].map((k) => ta.timeframes[k].trend.why),
  ...['M', 'W', 'D'].flatMap((k) => {
    const w = ta.wyckoffByTf[k];
    if (!w) return [];
    return [w.why, w.invalidation?.why, w.now?.text, w.now?.next?.text, w.forming?.note, w.range?.shakeout?.note, w.range?.openingNote,
      ...(w.events ?? []).flatMap((e) => [e.note, e.detail]), ...(w.range?.opening ?? []).flatMap((e) => [e.note, e.detail])];
  }),
  ...['M', 'W', 'D'].flatMap((k) => (ta.patterns?.[k] ?? []).map((p) => p.why)),
  ...['M', 'W', 'D'].map((k) => ta.cycles?.time?.[k]?.text),
].filter(Boolean);

const CALL_WORDS = [...new Set([...FORBIDDEN, ...ROLE_FORBIDDEN])];
export const callWordsIn = (texts) => {
  const hits = [];
  for (const t of texts) {
    const low = t.normalize('NFC').toLowerCase();
    for (const w of CALL_WORDS) if (low.includes(w)) hits.push(`"${w}" in: ${t.slice(0, 90)}`);
  }
  return hits;
};

/** Numbers printed in the summary/mtf text that no field of the json holds at that precision (dates, windows exempt). */
export const untracedNumbers = (ta) => {
  const values = [];
  const walk = (x) => {
    if (typeof x === 'number' && Number.isFinite(x)) values.push(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  };
  walk(ta);
  const texts = [ta.summary.text, ...ta.summary.bullets, ...ta.mtf.scenarios.flatMap((s) => [s.if, s.then]), ta.mtf.invalidation?.why,
    ...['M', 'W', 'D'].flatMap((k) => [ta.wyckoffByTf?.[k]?.now?.text, ta.wyckoffByTf?.[k]?.now?.next?.text, ta.cycles?.time?.[k]?.text])].filter(Boolean);
  const out = [];
  for (const t of texts) {
    const clean = t
      .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, ' ').replace(/\b\d{1,2}\/\d{4}\b/g, ' ')
      .replace(/\b(?:SMA|EMA|MA|RS|ATR|RSI)\s?\d+[MW]?\b/gi, ' ').replace(/\bRS \d+[MW]\b/g, ' ')
      .replace(/\b\d+\s?(?:phiên|tuần|tháng|năm)\b/g, ' ').replace(/\(×\d\)/g, ' ').replace(/[+−-]1\b(?![.,]\d)/g, ' ')
      .replace(/\bWeinstein \d\b/g, ' ').replace(/\b\d phương pháp\b/g, ' ').replace(/\bpha [A-E]\b/g, ' ');
    for (const m of clean.matchAll(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g)) {
      const dp = m[0].includes(',') ? m[0].split(',')[1].length : 0;
      const v = Number(m[0].replace(/\./g, '').replace(',', '.'));
      const ok = values.some((x) => Math.abs(round(Math.abs(x), dp) - v) < 1e-9);
      if (!ok) out.push(`${m[0]} in: ${t.slice(0, 80)}`);
    }
  }
  return out;
};

// ------------------------------------------------------------------ markdown

const pct = (n, dp = 2) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), dp)}%`);
const sgn = (n, dp = 1) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), dp)}`);
const big = (n) => (n == null ? '—' : Number(n).toLocaleString('vi-VN'));

const tfSection = (T, k) => {
  const L = [];
  L.push(`## ${TF_VI[k][0].toUpperCase()}${TF_VI[k].slice(1)} (${T.interval}, ${T.window} nến từ ${periodLabel(T.from, k)} tới ${periodLabel(T.to, k)}${T.partial ? ', nến cuối chưa đóng' : ''})`);
  L.push('');
  L.push(`- **Xu hướng: ${DIR_VI[T.trend.direction]}** (điểm ${vi(T.trend.score, 0)}). ${T.trend.why}`);
  const mas = Object.keys(T.ma).filter((x) => /^sma\d+$/.test(x)).map((x) => `${x.toUpperCase()} ${vi(T.ma[x])} (giá ${pct(T.ma[`priceVs${x[0].toUpperCase()}${x.slice(1)}Percent`])}, dốc ${pct(T.ma[`${x}SlopePercent`])})`);
  L.push(`- Trung bình động: ${mas.join(' · ')} — xếp chồng ${T.ma.stack ?? '—'}${T.ma.lastCross ? `; giao cắt gần nhất ${T.ma.lastCross.pair} ${T.ma.lastCross.kind === 'golden' ? 'cắt lên' : 'cắt xuống'} ${periodLabel(T.ma.lastCross.t, k)}` : ''}.`);
  if (T.atr?.value != null) L.push(`- Biến động: ATR14 ${vi(T.atr.value)} (${vi(T.atr.percent)}% giá), hạng ${vi(T.atr.rank, 0)}/100 trong ${T.atr.rankBars} nến gần nhất — mức ${REGIME_VI[T.atr.regime] ?? '—'}. Dung sai: đỉnh/đáy bằng nhau trong ${vi(T.tolerances.equalSwingPercent)}%, cụm mức giá ${vi(T.tolerances.levelMergePercent)}%, dao động tối thiểu ${vi(T.tolerances.minSwingAtr, 1)} ATR hoặc ${vi(T.tolerances.minSwingPercent, 0)}%.`);
  const sw = T.structure.swings.map((x) => `${x.label ?? x.kind} ${vi(x.price)} (${periodLabel(x.t, k)})`).join(' → ');
  L.push(`- Cấu trúc: ${T.structure.text}. Đỉnh/đáy dao động: ${sw || '—'}.`);
  if (T.structure.lastBreak) {
    const b = T.structure.lastBreak;
    L.push(`- Phá cấu trúc gần nhất: ${b.type} ${b.direction === 'up' ? 'lên' : 'xuống'} ${periodLabel(b.t, k)} qua ${vi(b.price)} (${b.direction === 'up' ? 'đỉnh' : 'đáy'} ${periodLabel(b.swingT, k)}).`);
  }
  L.push(`- Hỗ trợ: ${T.levels.support.map((l) => `${vi(l.price)} (${l.touches} lần chạm, gần nhất ${periodLabel(l.last, k)})`).join(' · ') || '—'}.`);
  L.push(`- Kháng cự: ${T.levels.resistance.map((l) => `${vi(l.price)} (${l.touches} lần chạm, gần nhất ${periodLabel(l.last, k)})`).join(' · ') || '—'}.`);
  for (const t of T.trendlines) {
    L.push(`- Trendline ${t.kind === 'support' ? 'hỗ trợ (tăng)' : 'kháng cự (giảm)'}${t.broken ? ` ĐÃ THỦNG ${periodLabel(t.brokenAt, k)}` : ''}: ${vi(t.from.price)} (${periodLabel(t.from.t, k)}) → ${vi(t.to.price)} (${periodLabel(t.to.t, k)}), ${t.touches} lần chạm, giá trị hiện tại ${vi(t.valueNow)} (giá ${pct(t.closeVsLinePercent)}${t.distanceAtr != null ? `, ${sgn(t.distanceAtr)} ATR` : ''}).`);
  }
  if (!T.trendlines.length) L.push('- Trendline: không có đường nào còn hiệu lực vẽ được qua các đáy (đỉnh) mà không bị giá xuyên.');
  for (const d of T.trendlinesDropped ?? []) L.push(`- Trendline ${d.kind === 'support' ? 'hỗ trợ' : 'kháng cự'} cũ ${vi(d.from.price)} (${periodLabel(d.from.t, k)}) → ${vi(d.to.price)} (${periodLabel(d.to.t, k)}) bỏ qua: ${d.reason}.`);
  L.push(`- Nến cuối (${periodLabel(T.candle.t, k)}): ${T.candle.read}; thân ${T.candle.bodyPercent}% biên, KL ${pct(T.candle.volumeVsAvg20Percent, 0)} so TB20.`);
  const M = T.momentum;
  L.push(`- Động lượng: RSI14 ${vi(M.rsi14, 1)} (${RSI_ZONE_VI[M.rsiZone] ?? '—'})${M.macd ? `; MACD ${vi(M.macd.line, 3)} / tín hiệu ${vi(M.macd.signal, 3)}, histogram ${vi(M.macd.hist, 3)} (${M.macd.cross}${M.macd.crossT ? ` ${periodLabel(M.macd.crossT, k)}` : ''})` : ''}.`);
  for (const d of M.divergences) L.push(`- Phân kỳ RSI ${d.type === 'bullish' ? 'dương' : 'âm'}: giá ${vi(d.from.price)} → ${vi(d.to.price)}, RSI ${vi(d.from.rsi, 1)} → ${vi(d.to.rsi, 1)} (${periodLabel(d.from.t, k)} → ${periodLabel(d.to.t, k)}).`);
  if (M.terminal) {
    const tm = M.terminal;
    for (const d of tm.divergences) L.push(`- Terminal — phân kỳ ${d.type}: ${d.points.map((x) => `${vi(x.price)} (${dmy(x.t)})`).join(' → ')}.`);
    for (const x of tm.signals) L.push(`- Terminal — tín hiệu ${x.type} ${dmy(x.t)} giá ${vi(x.price)}${x.line != null ? `, đường ${vi(x.line)}` : ''}.`);
  }
  L.push(`- Khối lượng: ${big(T.volume.last)} so TB20 ${big(T.volume.sma20)} (×${vi(T.volume.ratio)})${T.volume.partial ? `, nến chưa đóng ${T.volume.sessions} phiên — quy đổi ×${vi(T.volume.projectedRatio)}` : ''}.`);
  L.push('');
  return L.join('\n');
};

const wySection = (W, title) => {
  const k = W.tf;
  const fam = FAMILY[W.schematic];
  const L = [`### ${title} — ${SCHEMATIC_VI[W.schematic]}${W.phase ? `, pha ${W.phase}` : ''} (chu kỳ: ${CYCLE_VI[W.cycleStage]})`, ''];
  L.push(`- **Hiện tại:** ${W.now.text}`);
  if (W.now.next) L.push(`- **Xác nhận pha tiếp theo:** ${W.now.next.text}`);
  L.push(`- Độ tin cậy ${vi(W.confidence)}. ${W.why}`);
  if (W.range) L.push(`- Vùng: ${vi(W.range.low)}–${vi(W.range.high)} (rộng ${vi(W.range.widthPercent, 1)}%), ${periodLabel(W.range.from, k)} → ${periodLabel(W.range.to, k)}${W.range.creek != null ? `, creek ${vi(W.range.creek)}` : ''}${W.range.ice != null ? `, ice ${vi(W.range.ice)}` : ''}.`);
  if (W.phases?.length) L.push(`- Các pha: ${W.phases.map((x) => `${x.phase} ${periodLabel(x.from, k)} → ${periodLabel(x.to, k)}${fam ? ` (${phaseVi(fam, x.phase, W.flipped)})` : ''}`).join(' · ')}.`);
  for (const e of W.events) L.push(`  - **${e.type}** (${eventVi(e.type, fam)}) · pha ${e.phase ?? '—'} · ${periodLabel(e.t, k)} · ${vi(e.price)} (đóng cửa ${vi(e.close)}) · KL ×${vi(e.volumeRatio)}${e.climaxVolumeRatio != null && e.climaxT !== e.t ? ` (nến cao trào ${periodLabel(e.climaxT, k)} ×${vi(e.climaxVolumeRatio)})` : ''}${e.partial ? ' · nến chưa đóng' : ''} — ${e.note} _${e.detail}_`);
  if (W.range?.opening?.length) {
    L.push(`- ${W.range.openingNote} Sự kiện mở vùng (từ vựng của họ kia, chỉ để tham chiếu):`);
    for (const e of W.range.opening) L.push(`  - ${e.type} ${periodLabel(e.t, k)} · ${vi(e.price)} · KL ×${vi(e.volumeRatio)} — ${e.note}`);
  }
  if (W.range?.shakeout) L.push(`- Rũ bỏ dưới ice ${periodLabel(W.range.shakeout.t, k)} (${vi(W.range.shakeout.price)}): ${W.range.shakeout.note}`);
  if (W.forming) L.push(`- Đang hình thành: ${W.forming.note}`);
  if (W.invalidation) L.push(`- Mốc vô hiệu: ${W.invalidation.why}`);
  for (const r of W.ranges ?? []) L.push(`- Vùng cũ hơn: ${SCHEMATIC_VI[r.schematic]} ${vi(r.low)}–${vi(r.high)} (${periodLabel(r.from, k)} → ${periodLabel(r.to, k)}): ${r.events.join(', ') || '—'}${r.opening ? ` · mở vùng: ${r.opening.join(', ')}` : ''}${r.invalidated ? ' · đã bị giá cắt ngược' : ''}.`);
  L.push('');
  return L.join('\n');
};

export const markdownOf = (ta) => {
  const {symbol, price: P, timeframes: T, mtf, relativeStrength: RS, trendTemplate: TT} = ta;
  const L = [];
  L.push(`# ${symbol} — phân tích kỹ thuật đa khung (${dmy(ta.asOf)})`);
  L.push('');
  L.push(`> ${ta.summary.text}`);
  L.push('');
  L.push(`Giá đóng cửa ${vi(P.close)} (${pct(P.changePercent)}) · đỉnh 52 tuần ${vi(P.high52w)} (${dmy(P.high52wDate)}, ${pct(P.fromHigh52wPercent)}) · đáy 52 tuần ${vi(P.low52w)} (${dmy(P.low52wDate)}, ${pct(P.fromLow52wPercent)}). Giá tính bằng ${symbol === 'VNINDEX' ? 'điểm' : 'nghìn đồng, đã điều chỉnh theo sự kiện quyền (SSI)'}.`);
  L.push('');
  L.push('## Tổng hợp đa khung');
  L.push('');
  L.push(`- **${ALIGN_VI[mtf.alignment]}** — tháng ${DIR_VI[mtf.primary]}, tuần ${DIR_VI[mtf.intermediate]}, ngày ${DIR_VI[mtf.short]}; tổng thể **${BIAS_VI[mtf.bias]}** (điểm ${vi(mtf.biasScore, 0)}: ${mtf.biasVotes.join(', ')}).`);
  for (const c of mtf.conflicts) L.push(`- Lệch khung: ${c}.`);
  L.push('');
  L.push('| Mốc | Loại | Khung | Cách giá | Cách giá (ATR) | Vì sao |');
  L.push('|---|---|---|---|---|---|');
  for (const l of [...mtf.keyLevels].sort((a, b) => b.price - a.price)) L.push(`| ${vi(l.price)} | ${l.kind === 'support' ? 'hỗ trợ' : 'kháng cự'} | ${l.tf} | ${pct(l.distancePercent)} | ${sgn(l.distanceAtr)} | ${l.why}${l.alsoOn ? ` · trùng ${l.alsoOn.join(', ')}` : ''} |`);
  L.push('');
  L.push('Kịch bản (nếu … thì — không phải lời khuyên mua bán):');
  L.push('');
  for (const x of mtf.scenarios) L.push(`- **Nếu** ${x.if.charAt(0).toLowerCase()}${x.if.slice(1)} **thì** ${x.then}.${x.distanceAtr != null ? ` _(mốc cách giá ${sgn(x.distanceAtr)} ATR)_` : ''}`);
  if (mtf.invalidation) L.push(`- **Mốc vô hiệu:** ${mtf.invalidation.why}${mtf.invalidation.distanceAtr != null ? ` _(cách giá ${sgn(mtf.invalidation.distanceAtr)} ATR)_` : ''}`);
  L.push('');
  L.push('## Wyckoff — ba khung');
  L.push('');
  L.push(`Đọc chính: ${TF_VI[ta.wyckoff.tf]}. Chu kỳ Wyckoff: tháng ${CYCLE_VI[ta.cycles.stage.M] ?? '—'} · tuần ${CYCLE_VI[ta.cycles.stage.W] ?? '—'} · ngày ${CYCLE_VI[ta.cycles.stage.D] ?? '—'}.`);
  L.push('');
  L.push(wySection(ta.wyckoffByTf.M, 'Khung tháng'));
  L.push(wySection(ta.wyckoffByTf.W, 'Khung tuần'));
  L.push(wySection(ta.wyckoffByTf.D, 'Khung ngày'));
  L.push('## Mẫu hình giá');
  L.push('');
  const pats = ['M', 'W', 'D'].flatMap((k) => (ta.patterns[k] ?? []).map((x) => ({...x, tf: k})));
  if (!pats.length) L.push('- Không có mẫu hình nào (trong các loại đã qua kiểm định) đang hình thành hay vừa xác nhận/thất bại.');
  for (const x of pats) L.push(`- **${x.label}** (${TF_VI[x.tf]}, ${STATUS_VI[x.status]}${x.statusT ? ` ${periodLabel(x.statusT, x.tf)}` : ''}) — ${x.why} Mốc xác nhận ${vi(x.breakout.price)}, vô hiệu ${vi(x.invalidation.price)}; điểm: ${x.points.map((q) => `${q.role} ${vi(q.price)} (${periodLabel(q.t, x.tf)})`).join(', ')}; chất lượng ${vi(x.quality)}.`);
  const bt = ta.patternsBacktest;
  L.push(`- Kiểm định ${bt.symbols} mã, 3 năm (tuần ${bt.runs.W} nến, ngày ${bt.runs.D} phiên): khung tuần dùng ${bt.shipped.W.map((x) => PATTERN_VI[x]).join(', ')}; khung ngày dùng ${bt.shipped.D.map((x) => PATTERN_VI[x]).join(', ')}; không dùng: ${bt.notShipped.map((x) => `${PATTERN_VI[x.kind]} (${x.tf}, tỷ lệ thành công ${vi(x.successRate * 100, 0)}%)`).join(', ')}. Không bao giờ tính giá mục tiêu theo mẫu hình.`);
  L.push('');
  L.push('## Chu kỳ');
  L.push('');
  for (const k of ['M', 'W', 'D']) L.push(`- ${ta.cycles.time[k].text}`);
  L.push('');
  L.push('## Biến động, thanh khoản, khối ngoại');
  L.push('');
  const A = T.D.atr;
  L.push(`- ATR14 ngày ${vi(A.value)} (${vi(A.percent)}% giá, mức ${REGIME_VI[A.regime] ?? '—'}); ADX ngày ${ta.adx.D ? `${vi(ta.adx.D.adx, 1)} (${STRENGTH_VI[ta.adx.D.strength]}, +DI ${vi(ta.adx.D.plusDi, 1)} / −DI ${vi(ta.adx.D.minusDi, 1)})` : '—'}; ADX tuần ${ta.adx.W ? `${vi(ta.adx.W.adx, 1)} (${STRENGTH_VI[ta.adx.W.strength]})` : '—'}.`);
  L.push(`- Bollinger BandWidth ${vi(ta.squeeze.bandwidthPercent)}% (hạng ${vi(ta.squeeze.rank126, 0)}/100 trong 126 phiên, thấp nhất ${vi(ta.squeeze.min126)}%) — ${ta.squeeze.on ? 'đang nén (squeeze)' : 'không nén'}; TTM squeeze ${ta.squeeze.ttm.on ? `bật ${ta.squeeze.ttm.bars} phiên` : 'tắt'}; %B ${vi(ta.squeeze.percentB)}.`);
  if (ta.liquidity) {
    const Q = ta.liquidity;
    L.push(`- Thanh khoản (${Q.exchange}, biên độ ±${Q.limitPercent}%): trung bình 20 phiên ${vi(Q.adtv20Billion, 1)} tỷ đồng, 60 phiên ${vi(Q.adtv60Billion, 1)} tỷ đồng; phiên trần/sàn trong 60 phiên: ${Q.limitSessions60.ceiling}/${Q.limitSessions60.floor}${Q.lastFloorEver ? `; phiên sàn gần nhất ${dmy(Q.lastFloorEver)}` : ''}${Q.lastCeilingEver ? `, trần gần nhất ${dmy(Q.lastCeilingEver)}` : ''}.`);
  }
  const F = ta.flows?.foreign;
  if (F) L.push(`- Khối ngoại (VNDirect, ${dmy(F.last)}): ròng phiên cuối ${sgn(F.net1Billion)} tỷ đồng, 5 phiên ${sgn(F.net5Billion)}, 20 phiên ${sgn(F.net20Billion)}, 60 phiên ${sgn(F.net60Billion)}, 250 phiên ${sgn(F.net250Billion)}; ${F.streakSessions > 0 ? `mua ròng ${F.streakSessions} phiên liên tiếp` : F.streakSessions < 0 ? `bán ròng ${-F.streakSessions} phiên liên tiếp` : 'không mua/bán ròng'}; chiếm ${vi(F.grossShareOfValue20Percent, 1)}% giá trị giao dịch; đã dùng ${vi(F.roomUsedPercent, 1)}% room.`);
  L.push('');
  L.push('## Hồ sơ khối lượng, VWAP neo, Fibonacci, khoảng trống');
  L.push('');
  for (const [name, V] of [['1 năm', ta.volumeProfile], ['6 tháng', ta.volumeProfile6m]]) L.push(`- Hồ sơ khối lượng ${name} (${dmy(V.from)} → ${dmy(V.to)}): POC ${vi(V.poc)}, vùng giá trị ${vi(V.val)}–${vi(V.vah)} (70% khối lượng), giá ${V.priceVsValueArea === 'above' ? 'trên' : V.priceVsValueArea === 'below' ? 'dưới' : 'trong'} vùng giá trị${V.hvn.length ? `; nút khối lượng lớn ${V.hvn.map((x) => vi(x)).join(', ')}` : ''}${V.lvn.length ? `; vùng khối lượng mỏng ${V.lvn.map((x) => vi(x)).join(', ')}` : ''}${V.informative ? '' : ' — cửa sổ này giá đi một chiều, đọc hồ sơ ngắn hơn'}.`);
  L.push(`- VWAP neo: ${ta.avwap.map((x) => `${{high52w: 'từ đỉnh 52 tuần', low52w: 'từ đáy 52 tuần', ytd: 'từ đầu năm', swingHigh: 'từ đỉnh dao động', swingLow: 'từ đáy dao động', climax: `từ ${x.label ?? 'cao trào'}`}[x.anchor]} ${dmy(x.t)} ${vi(x.value)} (${pct(x.distancePercent)})`).join(' · ')}.`);
  for (const [name, f] of [['lớn (≥ 20%)', ta.fibonacci.major], ['trung (≥ 10%)', ta.fibonacci.intermediate]]) {
    if (f) L.push(`- Fibonacci nhịp ${name} ${f.leg === 'down' ? 'giảm' : 'tăng'} ${vi(f.from.price)} (${dmy(f.from.t)}) → ${vi(f.to.price)} (${dmy(f.to.t)}${f.to.provisional ? ', chưa xác nhận' : ''}): ${f.levels.map((l) => `${vi(l.ratio, 3)} = ${vi(l.price)}`).join(' · ')}; giá đã hồi ${vi(f.retracedRatio * 100, 1)}% nhịp.`);
  }
  if (ta.gaps.length) L.push(`- Khoảng trống giá chưa lấp: ${ta.gaps.map((g) => `${g.dir === 'up' ? 'tăng' : 'giảm'} ${dmy(g.t)} ${vi(g.low)}–${vi(g.high)}`).join(' · ')}.`);
  L.push('');
  L.push('## Vùng hội tụ (nhiều phương pháp cùng chỉ một vùng giá)');
  L.push('');
  if (!ta.confluence.length) L.push('- Không có vùng nào có từ hai phương pháp trở lên trong ±20% quanh giá.');
  for (const z of ta.confluence.slice(0, 8)) L.push(`- ${z.kind === 'support' ? 'Hỗ trợ' : 'Kháng cự'} ${z.low === z.high ? vi(z.low) : `${vi(z.low)}–${vi(z.high)}`} (${pct(z.distancePercent)}, ${sgn(z.distanceAtr)} ATR) — ${z.families.length} phương pháp, điểm ${vi(z.score)}: ${z.members.map((m) => `${m.label} ${vi(m.price)}`).join('; ')}.`);
  L.push('');
  L.push('## Sức mạnh tương đối, giai đoạn, động lượng');
  L.push('');
  const S = ta.stage;
  L.push(`- Giai đoạn Weinstein ${S.weinstein ?? '—'} từ tuần ${dmy(S.sinceT)} (${S.weeks} tuần): SMA30 tuần ${vi(S.sma30w)}, dốc ${pct(S.slope)} trong 5 tuần, giá ${pct(S.closeVsSma30wPercent)} so với SMA30 tuần.${S.transitions.length ? ` Chuyển giai đoạn: ${S.transitions.map((x) => `${dmy(x.t)} → ${x.stage}`).join(', ')}.` : ''}`);
  if (S.mansfield != null) L.push(`- Mansfield RS (so VN-Index, nền 52 tuần) ${vi(S.mansfield)} (4 tuần trước ${vi(S.mansfieldPrev4w)}); đường RS ${S.rsLineHigh?.at52wHigh ? 'đang ở đỉnh 52 tuần' : `cách đỉnh 52 tuần ${pct(S.rsLineHigh?.vsHighPercent)} (đỉnh ${dmy(S.rsLineHigh?.t)})`}${S.rsLineHigh?.newHighBeforePrice ? ' — RS lập đỉnh trước giá' : ''}.`);
  L.push(`- Terminal: RS 1M ${RS.rs1m ?? '—'} · 3M ${RS.rs3m ?? '—'} · 6M ${RS.rs6m ?? '—'} · 52W ${RS.rs52w ?? '—'}. So với VN-Index (tỷ lệ giá): 13 tuần ${pct(RS.vsIndex.w13)} · 26 tuần ${pct(RS.vsIndex.w26)} · 52 tuần ${pct(RS.vsIndex.w52)}.`);
  const MO = ta.momentum;
  L.push(`- ROC: 1 tháng ${pct(MO.roc1m)} · 3 tháng ${pct(MO.roc3m)} · 6 tháng ${pct(MO.roc6m)} · 12 tháng ${pct(MO.roc12m)} (trọng số kiểu IBD ${pct(MO.ibdWeighted)}). OBV 20 phiên ${sgn(MO.obv.change20)} lần KL trung bình 50 phiên${MO.obv.divergence ? `, phân kỳ ${MO.obv.divergence === 'bullish' ? 'dương' : 'âm'} giữa OBV/A-D và giá` : ''}; CMF20 ${vi(MO.cmf, 3)}.`);
  L.push('');
  L.push('## VSA — 20 phiên gần nhất');
  L.push('');
  if (ta.vsa.length) for (const v of ta.vsa) L.push(`- ${VSA_VI[v.kind]}: ${v.note}`);
  else L.push('- Không có nến VSA đáng chú ý.');
  L.push('');
  L.push(`## Trend template (Minervini) — đạt ${TT.passed}/${TT.total}`);
  L.push('');
  for (const c of TT.criteria) L.push(`- ${c.pass === true ? '✓' : c.pass === false ? '✗' : '?'} ${c.note} — ${Object.entries(c.value).map(([k2, v]) => `${k2} ${typeof v === 'number' ? (Number.isInteger(v) && k2.startsWith('rs') ? v : vi(v)) : v ?? '—'}`).join(', ')}`);
  L.push('');
  for (const k of ['M', 'W', 'D']) L.push(tfSection(T[k], k));
  if (ta.channelMethod) {
    L.push('## Phương pháp soi mã của kênh (symbol-reviewer)');
    L.push('');
    L.push(`- Thế giá: ${ta.channelMethod.classes.join(', ') || '—'}.`);
    if (ta.channelMethod.roles?.holder?.say) L.push(`- Đang giữ: ${ta.channelMethod.roles.holder.say}`);
    if (ta.channelMethod.roles?.notHolder?.say) L.push(`- Chưa có hàng: ${ta.channelMethod.roles.notHolder.say}`);
    L.push('');
  }
  L.push('## Nguồn');
  L.push('');
  for (const x of ta.sources) L.push(`- ${x.name}${x.bars ? ` — ${x.bars} nến ngày ${x.from} → ${x.to}` : ''}${x.fetchedAt ? `, lấy lúc ${x.fetchedAt}` : ''}`);
  L.push('');
  L.push('_Mọi thông tin chỉ là thông tin tham khảo, không phải khuyến nghị đầu tư._');
  return L.join('\n');
};

// ------------------------------------------------------------------ build

/** The exchange of the stock (VNDirect /stocks floor), HOSE when it cannot be read. */
const exchangeOf = async (SYM, refresh) => {
  try {
    const r = await stockInfo(SYM, {refresh});
    const f = String(r.row?.floor ?? '').toUpperCase();
    return ['HOSE', 'HNX', 'UPCOM'].includes(f) ? f : 'HOSE';
  } catch (e) {
    console.warn(`  exchange ${SYM}: ${e.message.split('\n')[0]} — HOSE assumed`);
    return 'HOSE';
  }
};

/** Foreign flow from VNDirect's public /v4/foreigns (GET, cached per session); null when the feed is down. */
const foreignOf = async (SYM, asOf, D, refresh) => {
  try {
    const from = D[Math.max(0, D.length - 300)].t;
    const r = await foreignsOf(SYM, from, asOf, {refresh});
    return foreignFlowOf(r.data, D, asOf, {url: r.url, fetchedAt: r.fetchedAt});
  } catch (e) {
    console.warn(`  foreign flow ${SYM}: ${e.message.split('\n')[0]}`);
    return null;
  }
};

/** The main Wyckoff read: weekly unless it saw nothing and the daily did, or the daily (monthly) is clearly surer. */
const mainRead = (wM, wW, wD) => {
  let main = (wW.schematic === 'none' && wD.schematic !== 'none') || wD.confidence > wW.confidence + 0.15 ? wD : wW;
  if (wM.range && !wM.box && wM.confidence >= main.confidence + 0.15) main = wM;
  return main;
};

/** A scenario level that sits inside a confluence zone says so. */
const zoneOf = (confluence, price) => confluence.find((z) => price >= z.low - 1e-9 && price <= z.high + 1e-9 && z.families.length >= 2) ?? null;

/** The Wyckoff scenario of the main read: the close that would confirm its next phase (SOS / SOW / leaving the range). */
const wyckoffScenario = (W, close, atrD) => {
  const n = W?.now?.next;
  if (!n || n.level == null || W.box || !W.range || !['SOS', 'SOW', 'LPS', 'LPSY'].includes(n.event)) return null;
  const up = n.event === 'SOS' || n.event === 'LPS';
  if (up ? n.level <= close : n.level >= close) return null;
  const tfVi = TF_VI[W.tf];
  const then = n.event === 'SOS' ? `đó là dấu hiệu sức mạnh (SOS) — vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi} sang pha D`
    : n.event === 'SOW' ? `đó là dấu hiệu suy yếu (SOW) — vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi} sang pha D`
      : `giá rời hẳn vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi} — pha E (${up ? 'tăng giá' : 'giảm giá'})`;
  const what = n.event === 'SOS' ? `biên trên vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi}` : n.event === 'SOW' ? `ice của vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi}` : `mốc rời vùng ${SCHEMATIC_VI[W.schematic]} ${tfVi}`;
  return {side: up ? 'wyckoff-up' : 'wyckoff-down', event: n.event, if: `Giá đóng cửa ${up ? 'trên' : 'dưới'} ${vi(n.level)} (${what})`, then, level: n.level, next: null, distanceAtr: atrD ? round((n.level - close) / atrD, 1) : null};
};

export const buildTa = async (sym, {date = null, refresh = false, terminal = true, now = new Date()} = {}) => {
  const SYM = symbolOf(sym);
  const asOf = date ?? (await lastSession({refresh, now}));
  const B = await loadBars(SYM, {date: asOf, refresh, now});
  if (B.D.at(-1).t !== asOf) console.warn(`  ${SYM}: last bar ${B.D.at(-1).t} is not the session ${asOf} (no trade that day?)`);
  const isIndex = SYM === 'VNINDEX';
  const I = isIndex ? null : await loadBars('VNINDEX', {date: asOf, refresh, now}).catch(() => null);
  const universe = tryJson(`.review-cache/${asOf}-universe.json`);
  const row = (universe?.stocks ?? []).find((x) => x.symbol === SYM) ?? null;
  const term = terminal && !isIndex ? await terminalOf(SYM, asOf) : null;

  const D = B.D;
  const last = D.at(-1);
  const prev = D.at(-2);
  const year = D.slice(-250);
  const hiBar = year.reduce((a, b) => (b.h > a.h ? b : a));
  const loBar = year.reduce((a, b) => (b.l < a.l ? b : a));
  const price = {
    date: last.t, close: last.c, prevClose: prev?.c ?? null,
    changePercent: prev ? round((last.c / prev.c - 1) * 100) : null,
    high52w: round(hiBar.h), high52wDate: hiBar.t, low52w: round(loBar.l), low52wDate: loBar.t,
    high52wClose: round(Math.max(...year.map((b) => b.c))), low52wClose: round(Math.min(...year.map((b) => b.c))),
    fromHigh52wPercent: round((last.c / hiBar.h - 1) * 100), fromLow52wPercent: round((last.c / loBar.l - 1) * 100),
    unit: isIndex ? 'points' : 'thousand VND (adjusted)',
  };
  const timeframes = {
    M: analyzeTimeframe(B.M, 'M'),
    W: analyzeTimeframe(B.W, 'W'),
    D: analyzeTimeframe(D, 'D', {terminal: term}),
  };
  const wyckoffByTf = {M: wyckoffOf(B.M, 'M'), W: wyckoffOf(B.W, 'W'), D: wyckoffOf(D, 'D')};
  const wyckoff = mainRead(wyckoffByTf.M, wyckoffByTf.W, wyckoffByTf.D);
  const relativeStrength = relativeStrengthOf({row, D, index: I?.D ?? null});
  const trendTemplate = trendTemplateOf(D, relativeStrength.rs52w);
  const mtf = mtfOf({tf: timeframes, wyckoff, rs: relativeStrength, close: last.c, price});

  // ---- stock-ta/2 enrichments
  const atrD = timeframes.D.atr.value;
  const exchange = isIndex ? null : await exchangeOf(SYM, refresh);
  const liquidity = isIndex ? null : liquidityOf(D, {exchange});
  const volumeProfile = volumeProfileOf(D, 250);
  const volumeProfile6m = volumeProfileOf(D, 125);
  const avwap = avwapOf(D, {atrNow: atrD, wyckoff: wyckoffByTf.D.range ? wyckoffByTf.D : wyckoff});
  const fibonacci = fibonacciOf(D);
  const gaps = gapsOf(D);
  const adx = {D: adxBlock(D), W: adxBlock(B.W)};
  const squeeze = squeezeOf(D);
  const momentum = momentumOf(D);
  const stage = stageOf(D, B.W, I?.D ?? null);
  const flows = {foreign: isIndex ? null : await foreignOf(SYM, asOf, D, refresh)};
  const confluence = confluenceOf({
    close: last.c, atrD, keyLevels: mtf.keyLevels,
    ma: {SMA50: timeframes.D.ma.sma50, SMA150: timeframes.D.ma.sma150, SMA200: timeframes.D.ma.sma200, 'SMA30 tuần': stage.sma30w},
    avwap, profile: volumeProfile, profile6m: volumeProfile6m, fib: fibonacci, gaps, wyckoffByTf, isIndex,
  });
  const patterns = {M: patternsOf(B.M, 'M'), W: patternsOf(B.W, 'W'), D: patternsOf(D, 'D')};
  const notShipped = [];
  for (const [kind, v] of Object.entries(BACKTEST.kinds)) for (const tf of ['W', 'D']) if (v[tf] && !SHIPPED[tf].has(kind)) notShipped.push({kind, tf, ...v[tf]});
  const patternsBacktest = {...BACKTEST, shipped: {M: [...SHIPPED.M], W: [...SHIPPED.W], D: [...SHIPPED.D]}, notShipped, source: 'scripts/stock/lib/ta/patterns-backtest.mjs'};
  const cycles = cyclesOf({wyckoffByTf, bars: B});

  // Scenarios cite the confluence zone their level sits in, and the main Wyckoff read's next confirmation.
  for (const sc of mtf.scenarios) {
    if (sc.level == null) continue;
    const z = zoneOf(confluence, sc.level);
    if (z) { sc.zone = {low: z.low, high: z.high, families: z.families}; sc.if += ` — vùng hội tụ ${z.families.length} phương pháp`; }
  }
  const wsc = wyckoffScenario(wyckoff, last.c, atrD);
  if (wsc && !mtf.scenarios.some((x) => x.level != null && Math.abs(x.level / wsc.level - 1) < 0.002)) mtf.scenarios.splice(mtf.scenarios.findIndex((x) => x.side === 'range') >= 0 ? mtf.scenarios.findIndex((x) => x.side === 'range') : mtf.scenarios.length, 0, wsc);

  let channelMethod = null;
  if (existsSync(resolve(ROOT, `content/review/analyze/${asOf}/${SYM}.json`))) {
    try {
      const m = measure(asOf, SYM);
      channelMethod = {method: m.method, classes: (m.classes ?? []).map((c) => c.kind), roles: m.roles ?? null, source: `scripts/review/lib/symbol-review.mjs measure ${asOf} ${SYM}`};
    } catch (e) {
      console.warn(`  measure ${SYM}: ${e.message}`);
    }
  }

  const sources = [
    {name: 'SSI iBoard daily bars (adjusted)', url: B.source.url, fetchedAt: B.source.fetchedAt, bars: B.source.bars, from: B.source.from, to: B.source.to},
  ];
  if (I) sources.push({name: 'SSI iBoard VNINDEX daily bars (relative strength, Mansfield RS)', url: I.source.url, fetchedAt: I.source.fetchedAt, bars: I.source.bars, from: I.source.from, to: I.source.to});
  if (row) sources.push({name: `VN Trading Terminal universe cache .review-cache/${asOf}-universe.json (RS ratings)`, fetchedAt: universe?.cachedAt ?? null});
  if (term) sources.push({name: term.source, fetchedAt: term.fetchedAt});
  if (flows.foreign) sources.push({name: 'VNDirect finfo /v4/foreigns (khối ngoại, public GET)', url: flows.foreign.url, fetchedAt: flows.foreign.fetchedAt});
  if (exchange) sources.push({name: `VNDirect finfo /v4/stocks (sàn ${exchange})`});

  const ta = {
    schema: SCHEMA,
    method: METHOD,
    symbol: SYM,
    asOf,
    generatedAt: now.toISOString(),
    sources,
    price,
    timeframes,
    wyckoff,
    wyckoffByTf,
    patterns,
    patternsBacktest,
    cycles,
    vsa: vsaOf(D),
    vsaWeekly: vsaOf(B.W, {n: 12, unit: 'tuần'}),
    relativeStrength,
    trendTemplate,
    stage,
    adx,
    squeeze,
    momentum,
    liquidity,
    flows,
    volumeProfile,
    volumeProfile6m,
    avwap,
    fibonacci,
    gaps,
    confluence,
    mtf,
    ...(channelMethod ? {channelMethod} : {}),
    summary: null,
  };
  ta.summary = summaryOf(ta);
  ta.checks = {callWords: callWordsIn(textsOf(ta)), untracedNumbers: untracedNumbers(ta)};
  return ta;
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(ROOT, 'scripts/stock/ta.mjs');
if (isMain) {
  const {positional, opt, flag} = cli();
  const sym = positional[0];
  if (!sym) die('usage: node scripts/stock/ta.mjs <SYM> [--date=YYYY-MM-DD] [--refresh] [--print] [--no-terminal]');
  const date = opt('date', null);
  if (date && !isDate(date)) die(`--date must be YYYY-MM-DD, got ${date}`);
  let ta;
  try {
    ta = await buildTa(sym, {date, refresh: flag('refresh'), terminal: !flag('no-terminal')});
  } catch (e) {
    die(`ta ${sym}: ${e.message}`);
  }
  const md = markdownOf(ta);
  const w = writeOutput(ta.symbol, ta.asOf, 'ta', ta, md);
  console.log(`wrote    ${w.json}, ${w.md}`);
  console.log(`         ${ta.summary.text}`);
  if (flag('print')) for (const b of ta.summary.bullets) console.log(`  · ${b}`);
  if (ta.checks.untracedNumbers.length) console.warn(`  numbers not traced to the json: ${ta.checks.untracedNumbers.join(' | ')}`);
  if (ta.checks.callWords.length) {
    console.error(`✗ call words in the text: ${ta.checks.callWords.join(' | ')}`);
    process.exit(1);
  }
}
