#!/usr/bin/env node
/**
 * technical-analysis skill — one stock on three timeframes: price action first, then Wyckoff, then the multi-timeframe
 * synthesis. Writes content/stocks/<SYM>/<DATE>/ta.json (schema "stock-ta/1") + ta.md and points
 * content/stocks/<SYM>/latest.json at them (scripts/stock/lib/store.mjs).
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
 * content/review/analyze/<DATE>/<SYM>.json when the daily already pulled it, else fetched into .stock-cache/zionle/).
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
import {EVENT_VI, SCHEMATIC_VI, wyckoffOf} from './lib/ta/wyckoff.mjs';
import {vsaOf, VSA_VI} from './lib/ta/vsa.mjs';
import {ALIGN_VI, BIAS_VI, DIR_VI, mtfOf, relativeStrengthOf, summaryOf, TF_VI, trendTemplateOf} from './lib/ta/mtf.mjs';

export const SCHEMA = 'stock-ta/1';
export const METHOD = 'technical-analysis/1';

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
  ta.wyckoff?.why, ta.wyckoff?.invalidation?.why, ...(ta.wyckoff?.events ?? []).map((e) => e.note),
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
  const texts = [ta.summary.text, ...ta.summary.bullets, ...ta.mtf.scenarios.flatMap((s) => [s.if, s.then]), ta.mtf.invalidation?.why].filter(Boolean);
  const out = [];
  for (const t of texts) {
    const clean = t
      .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, ' ').replace(/\b\d{1,2}\/\d{4}\b/g, ' ')
      .replace(/\b(?:SMA|EMA|MA|RS)\s?\d+[MW]?\b/gi, ' ').replace(/\bRS \d+[MW]\b/g, ' ')
      .replace(/\b\d+\s?(?:phiên|tuần|tháng)\b/g, ' ').replace(/\(×\d\)/g, ' ').replace(/[+−-]1\b/g, ' ');
    for (const m of clean.matchAll(/\d+(?:,\d+)?/g)) {
      const dp = m[0].includes(',') ? m[0].split(',')[1].length : 0;
      const v = Number(m[0].replace(',', '.'));
      const ok = values.some((x) => Math.abs(round(Math.abs(x), dp) - v) < 1e-9);
      if (!ok) out.push(`${m[0]} in: ${t.slice(0, 80)}`);
    }
  }
  return out;
};

// ------------------------------------------------------------------ markdown

const pct = (n, dp = 2) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), dp)}%`);

const tfSection = (T, k) => {
  const L = [];
  L.push(`## ${TF_VI[k][0].toUpperCase()}${TF_VI[k].slice(1)} (${T.interval}, ${T.window} nến từ ${periodLabel(T.from, k)} tới ${periodLabel(T.to, k)}${T.partial ? ', nến cuối chưa đóng' : ''})`);
  L.push('');
  L.push(`- **Xu hướng: ${DIR_VI[T.trend.direction]}** (điểm ${vi(T.trend.score, 0)}). ${T.trend.why}`);
  const mas = Object.keys(T.ma).filter((x) => /^sma\d+$/.test(x)).map((x) => `${x.toUpperCase()} ${vi(T.ma[x])} (giá ${pct(T.ma[`priceVs${x[0].toUpperCase()}${x.slice(1)}Percent`])}, dốc ${pct(T.ma[`${x}SlopePercent`])})`);
  L.push(`- Trung bình động: ${mas.join(' · ')} — xếp chồng ${T.ma.stack ?? '—'}${T.ma.lastCross ? `; giao cắt gần nhất ${T.ma.lastCross.pair} ${T.ma.lastCross.kind === 'golden' ? 'cắt lên' : 'cắt xuống'} ${periodLabel(T.ma.lastCross.t, k)}` : ''}.`);
  const sw = T.structure.swings.map((s) => `${s.label ?? s.kind} ${vi(s.price)} (${periodLabel(s.t, k)})`).join(' → ');
  L.push(`- Cấu trúc: ${T.structure.text}. Đỉnh/đáy dao động: ${sw || '—'}.`);
  if (T.structure.lastBreak) {
    const b = T.structure.lastBreak;
    L.push(`- Phá cấu trúc gần nhất: ${b.type} ${b.direction === 'up' ? 'lên' : 'xuống'} ${periodLabel(b.t, k)} qua ${vi(b.price)} (${b.direction === 'up' ? 'đỉnh' : 'đáy'} ${periodLabel(b.swingT, k)}).`);
  }
  L.push(`- Hỗ trợ: ${T.levels.support.map((l) => `${vi(l.price)} (${l.touches} lần chạm, gần nhất ${periodLabel(l.last, k)})`).join(' · ') || '—'}.`);
  L.push(`- Kháng cự: ${T.levels.resistance.map((l) => `${vi(l.price)} (${l.touches} lần chạm, gần nhất ${periodLabel(l.last, k)})`).join(' · ') || '—'}.`);
  for (const t of T.trendlines) {
    L.push(`- Trendline ${t.kind === 'support' ? 'hỗ trợ (tăng)' : 'kháng cự (giảm)'}${t.broken ? ` ĐÃ THỦNG ${periodLabel(t.brokenAt, k)}` : ''}: ${vi(t.from.price)} (${periodLabel(t.from.t, k)}) → ${vi(t.to.price)} (${periodLabel(t.to.t, k)}), ${t.touches} lần chạm, giá trị hiện tại ${vi(t.valueNow)} (giá ${pct(t.closeVsLinePercent)}).`);
  }
  if (!T.trendlines.length) L.push('- Trendline: không có đường nào vẽ được qua các đáy (đỉnh) mà không bị giá xuyên.');
  L.push(`- Nến cuối (${periodLabel(T.candle.t, k)}): ${T.candle.read}; thân ${T.candle.bodyPercent}% biên, KL ${pct(T.candle.volumeVsAvg20Percent, 0)} so TB20.`);
  const M = T.momentum;
  L.push(`- Động lượng: RSI14 ${vi(M.rsi14, 1)} (${RSI_ZONE_VI[M.rsiZone] ?? '—'})${M.macd ? `; MACD ${vi(M.macd.line, 3)} / tín hiệu ${vi(M.macd.signal, 3)}, histogram ${vi(M.macd.hist, 3)} (${M.macd.cross}${M.macd.crossT ? ` ${periodLabel(M.macd.crossT, k)}` : ''})` : ''}.`);
  for (const d of M.divergences) L.push(`- Phân kỳ RSI ${d.type === 'bullish' ? 'dương' : 'âm'}: giá ${vi(d.from.price)} → ${vi(d.to.price)}, RSI ${vi(d.from.rsi, 1)} → ${vi(d.to.rsi, 1)} (${periodLabel(d.from.t, k)} → ${periodLabel(d.to.t, k)}).`);
  if (M.terminal) {
    const tm = M.terminal;
    for (const d of tm.divergences) L.push(`- Terminal — phân kỳ ${d.type}: ${d.points.map((p) => `${vi(p.price)} (${dmy(p.t)})`).join(' → ')}.`);
    for (const s of tm.signals) L.push(`- Terminal — tín hiệu ${s.type} ${dmy(s.t)} giá ${vi(s.price)}${s.line != null ? `, đường ${vi(s.line)}` : ''}.`);
  }
  L.push(`- Khối lượng: ${T.volume.last.toLocaleString('vi-VN')} so TB20 ${Number(T.volume.sma20).toLocaleString('vi-VN')} (×${vi(T.volume.ratio)})${T.volume.partial ? `, nến chưa đóng ${T.volume.sessions} phiên — quy đổi ×${vi(T.volume.projectedRatio)}` : ''}.`);
  L.push('');
  return L.join('\n');
};

const wySection = (W, title) => {
  const L = [`### ${title}`, ''];
  L.push(`- **${SCHEMATIC_VI[W.schematic]}${W.phase ? `, pha ${W.phase}` : ''}** — độ tin cậy ${vi(W.confidence)}. ${W.why}`);
  if (W.range) L.push(`- Vùng: ${vi(W.range.low)}–${vi(W.range.high)} (rộng ${vi(W.range.widthPercent, 1)}%), ${periodLabel(W.range.from, W.tf)} → ${periodLabel(W.range.to, W.tf)}${W.range.creek != null ? `, creek ${vi(W.range.creek)}` : ''}${W.range.ice != null ? `, ice ${vi(W.range.ice)}` : ''}.`);
  for (const e of W.events) L.push(`  - ${e.type} (${EVENT_VI[e.type] ?? e.type}) ${periodLabel(e.t, W.tf)} · ${vi(e.price)} · KL ×${vi(e.volumeRatio)} — ${e.note}`);
  if (W.forming) L.push(`- Đang hình thành: ${W.forming.type} ${periodLabel(W.forming.t, W.tf)} ${vi(W.forming.price)} — ${W.forming.note}`);
  if (W.invalidation) L.push(`- Mốc vô hiệu: ${W.invalidation.why}`);
  for (const r of W.ranges ?? []) L.push(`- Vùng cũ hơn: ${SCHEMATIC_VI[r.schematic]} ${vi(r.low)}–${vi(r.high)} (${periodLabel(r.from, W.tf)} → ${periodLabel(r.to, W.tf)}): ${r.events.join(', ')}.`);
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
  L.push(`Giá đóng cửa ${vi(P.close)} (${pct(P.changePercent)}) · đỉnh 52 tuần ${vi(P.high52w)} (${dmy(P.high52wDate)}, ${pct(P.fromHigh52wPercent)}) · đáy 52 tuần ${vi(P.low52w)} (${dmy(P.low52wDate)}, ${pct(P.fromLow52wPercent)}). Giá tính bằng nghìn đồng, đã điều chỉnh theo sự kiện quyền (SSI).`);
  L.push('');
  L.push('## Tổng hợp đa khung');
  L.push('');
  L.push(`- **${ALIGN_VI[mtf.alignment]}** — tháng ${DIR_VI[mtf.primary]}, tuần ${DIR_VI[mtf.intermediate]}, ngày ${DIR_VI[mtf.short]}; tổng thể **${BIAS_VI[mtf.bias]}** (điểm ${vi(mtf.biasScore, 0)}: ${mtf.biasVotes.join(', ')}).`);
  for (const c of mtf.conflicts) L.push(`- Lệch khung: ${c}.`);
  L.push('');
  L.push('| Mốc | Loại | Khung | Cách giá | Vì sao |');
  L.push('|---|---|---|---|---|');
  for (const l of [...mtf.keyLevels].sort((a, b) => b.price - a.price)) L.push(`| ${vi(l.price)} | ${l.kind === 'support' ? 'hỗ trợ' : 'kháng cự'} | ${l.tf} | ${pct(l.distancePercent)} | ${l.why}${l.alsoOn ? ` · trùng ${l.alsoOn.join(', ')}` : ''} |`);
  L.push('');
  L.push('Kịch bản (nếu … thì — không phải lời khuyên mua bán):');
  L.push('');
  for (const s of mtf.scenarios) L.push(`- **Nếu** ${s.if.charAt(0).toLowerCase()}${s.if.slice(1)} **thì** ${s.then}.`);
  if (mtf.invalidation) L.push(`- **Mốc vô hiệu:** ${mtf.invalidation.why}`);
  L.push('');
  for (const k of ['M', 'W', 'D']) L.push(tfSection(T[k], k));
  L.push('## Wyckoff');
  L.push('');
  L.push(`Đọc chính: ${TF_VI[ta.wyckoff.tf]}.`);
  L.push('');
  L.push(wySection(ta.wyckoffByTf.W, 'Khung tuần'));
  L.push(wySection(ta.wyckoffByTf.D, 'Khung ngày'));
  L.push('## VSA — 20 phiên gần nhất');
  L.push('');
  if (ta.vsa.length) for (const v of ta.vsa) L.push(`- ${VSA_VI[v.kind]}: ${v.note}`);
  else L.push('- Không có nến VSA đáng chú ý.');
  L.push('');
  L.push('## Sức mạnh tương đối');
  L.push('');
  L.push(`- Terminal: RS 1M ${RS.rs1m ?? '—'} · 3M ${RS.rs3m ?? '—'} · 6M ${RS.rs6m ?? '—'} · 52W ${RS.rs52w ?? '—'}.`);
  L.push(`- So với VN-Index (tỷ lệ giá cổ phiếu / chỉ số): 13 tuần ${pct(RS.vsIndex.w13)} · 26 tuần ${pct(RS.vsIndex.w26)} · 52 tuần ${pct(RS.vsIndex.w52)}.`);
  L.push('');
  L.push(`## Trend template (Minervini) — đạt ${TT.passed}/${TT.total}`);
  L.push('');
  for (const c of TT.criteria) L.push(`- ${c.pass === true ? '✓' : c.pass === false ? '✗' : '?'} ${c.note} — ${Object.entries(c.value).map(([k2, v]) => `${k2} ${typeof v === 'number' ? (Number.isInteger(v) && k2.startsWith('rs') ? v : vi(v)) : v ?? '—'}`).join(', ')}`);
  L.push('');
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
  for (const s of ta.sources) L.push(`- ${s.name}${s.bars ? ` — ${s.bars} nến ngày ${s.from} → ${s.to}` : ''}${s.fetchedAt ? `, lấy lúc ${s.fetchedAt}` : ''}`);
  L.push('');
  L.push('_Mọi thông tin chỉ là thông tin tham khảo, không phải khuyến nghị đầu tư._');
  return L.join('\n');
};

// ------------------------------------------------------------------ build

export const buildTa = async (sym, {date = null, refresh = false, terminal = true, now = new Date()} = {}) => {
  const SYM = symbolOf(sym);
  const asOf = date ?? (await lastSession({refresh, now}));
  const B = await loadBars(SYM, {date: asOf, refresh, now});
  if (B.D.at(-1).t !== asOf) console.warn(`  ${SYM}: last bar ${B.D.at(-1).t} is not the session ${asOf} (no trade that day?)`);
  const I = SYM === 'VNINDEX' ? null : await loadBars('VNINDEX', {date: asOf, refresh, now}).catch(() => null);
  const universe = tryJson(`.review-cache/${asOf}-universe.json`);
  const row = (universe?.stocks ?? []).find((x) => x.symbol === SYM) ?? null;
  const term = terminal && SYM !== 'VNINDEX' ? await terminalOf(SYM, asOf) : null;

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
    unit: SYM === 'VNINDEX' ? 'points' : 'thousand VND (adjusted)',
  };
  const timeframes = {
    M: analyzeTimeframe(B.M, 'M'),
    W: analyzeTimeframe(B.W, 'W'),
    D: analyzeTimeframe(D, 'D', {terminal: term}),
  };
  const wW = wyckoffOf(B.W, 'W');
  const wD = wyckoffOf(D, 'D');
  // The weekly read leads (the "cause" builds over weeks) unless it found nothing and the daily did, or the daily is clearly
  // surer.
  const wyckoff = (wW.schematic === 'none' && wD.schematic !== 'none') || wD.confidence > wW.confidence + 0.15 ? wD : wW;
  const relativeStrength = relativeStrengthOf({row, D, index: I?.D ?? null});
  const trendTemplate = trendTemplateOf(D, relativeStrength.rs52w);
  const mtf = mtfOf({tf: timeframes, wyckoff, rs: relativeStrength, close: last.c, price});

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
  if (I) sources.push({name: 'SSI iBoard VNINDEX daily bars (relative strength)', url: I.source.url, fetchedAt: I.source.fetchedAt, bars: I.source.bars, from: I.source.from, to: I.source.to});
  if (row) sources.push({name: `VN Trading Terminal universe cache .review-cache/${asOf}-universe.json (RS ratings)`, fetchedAt: universe?.cachedAt ?? null});
  if (term) sources.push({name: term.source, fetchedAt: term.fetchedAt});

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
    wyckoffByTf: {W: wW, D: wD},
    vsa: vsaOf(D),
    vsaWeekly: vsaOf(B.W, {n: 12, unit: 'tuần'}),
    relativeStrength,
    trendTemplate,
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
