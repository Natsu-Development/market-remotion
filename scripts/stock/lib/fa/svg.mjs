/**
 * Inline SVG charts for the FA report — drawn from fa.json's own numbers, no library. Text inherits the page font.
 * Colours: ink for data, the channel's gold for the stock itself, the repo's mark pair (#1FA377 / #EC5F38) for
 * up/down, grey for context.
 */
import {isNum, vn} from './format.mjs';

export const C = {ink: '#1b2130', muted: '#6b7280', grid: '#e6e8ee', band: '#eef4ff', bandLine: '#8aa4d6', gold: '#c8961e', up: '#1FA377', down: '#EC5F38', blue: '#2f5fb3', grey: '#a3a9b6'};
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Rough width of `s` at font size `fs` in the page font (SF Pro): enough to wrap or nudge labels, not to typeset. */
export const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + fs * (/[A-ZĐ]/.test(ch) ? 0.66 : /\d/.test(ch) ? 0.56 : /\s/.test(ch) ? 0.28 : /[.,:;'’()–—\-/]/.test(ch) ? 0.32 : 0.53), 0);
/** Greedy word wrap of `s` into lines no wider than `w` at font size `fs`. */
export const wrap = (s, w, fs) => {
  const lines = [];
  for (const word of String(s ?? '').split(/\s+/).filter(Boolean)) {
    const cur = lines.at(-1);
    if (cur != null && textW(`${cur} ${word}`, fs) <= w) lines[lines.length - 1] = `${cur} ${word}`;
    else lines.push(word);
  }
  return lines;
};
const halo = 'paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round"';
const nice = (lo, hi, n = 5) => {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) ?? 10 * mag;
  const start = Math.floor(lo / step) * step;
  const ticks = [];
  for (let v = start; v <= hi + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  // The top tick must clear the highest value, or the line runs out of the plot.
  while (ticks.at(-1) < hi - 1e-9) ticks.push(Math.round((ticks.at(-1) + step) * 1e6) / 1e6);
  return {ticks, min: ticks[0], max: ticks.at(-1)};
};

let clipSeq = 0;
/**
 * A multiple over time with its band: the weekly series, the mean (solid), mean ± sd (dashed) with the band shaded,
 * today's value as a gold dot. `series` [[date, v]] oldest first. The labels of the right gutter (band edges, centre,
 * today) are spread apart so none prints over another; `clipMax` caps the axis (a skewed history like HPG's P/E of 250
 * in 2023 would flatten the band), the line is clipped there and the cap is written in the plot.
 */
export const bandChart = ({series, mid, lo, hi, current, currentLabel, width = 680, height = 250, decimals = 2, midLabel = 'TB', bandLabel = '±1 độ lệch chuẩn', clipMax = null}) => {
  if (!series?.length) return '';
  const pad = {l: 44, r: 92, t: 14, b: 26};
  const vals = series.map(([, v]) => v).concat([mid, lo, hi, current].filter(isNum));
  const top = Math.max(...vals);
  const clipped = isNum(clipMax) && top > clipMax;
  const {ticks, min, max} = nice(Math.min(...vals), clipped ? clipMax : top, 5);
  const t0 = Date.parse(series[0][0]), t1 = Date.parse(series.at(-1)[0]);
  const X = (d) => pad.l + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * (width - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  const cid = `bc${++clipSeq}`;
  if (clipped) out.push(`<defs><clipPath id="${cid}"><rect x="0" y="${pad.t}" width="${width}" height="${height - pad.t}"/></clipPath></defs>`);
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}" stroke-width="1"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="10" fill="${C.muted}" text-anchor="end">${vn(t, decimals > 1 ? 1 : decimals)}</text>`);
  const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear();
  for (let y = y0 + 1; y <= y1; y++) {
    const x = X(`${y}-01-01`);
    out.push(`<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${height - pad.b}" stroke="${C.grid}" stroke-width="1"/><text x="${x}" y="${height - 8}" font-size="10" fill="${C.muted}" text-anchor="middle">${y}</text>`);
  }
  const right = [];
  if (isNum(lo) && isNum(hi)) {
    out.push(`<rect x="${pad.l}" y="${Y(hi)}" width="${width - pad.l - pad.r}" height="${Math.max(0, Y(lo) - Y(hi))}" fill="${C.band}"/>`);
    for (const v of [hi, lo]) {
      out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.bandLine}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
      right.push({y: Y(v), text: vn(v, decimals), fill: C.bandLine, size: 10, weight: 400});
    }
  }
  if (isNum(mid)) {
    out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(mid)}" y2="${Y(mid)}" stroke="${C.blue}" stroke-width="1.4"/>`);
    right.push({y: Y(mid), text: `${midLabel} ${vn(mid, decimals)}`, fill: C.blue, size: 10, weight: 600});
  }
  const d = series.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  out.push(`<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"${clipped ? ` clip-path="url(#${cid})"` : ''}/>`);
  if (clipped) out.push(`<text x="${pad.l + 6}" y="${pad.t + 11}" font-size="9" fill="${C.muted}" ${halo}>trục cắt ở ${vn(max, 0)} (cao nhất ${vn(top, 0)})</text>`);
  if (isNum(current)) {
    const x = X(series.at(-1)[0]), y = Y(current);
    out.push(`<circle cx="${x}" cy="${y}" r="4.5" fill="${C.gold}" stroke="#fff" stroke-width="1.5"/>`);
    right.push({y, text: currentLabel ?? vn(current, decimals), fill: C.gold, size: 11, weight: 700});
  }
  // Spread the gutter labels: at least `gap` apart, inside the plot's height.
  right.sort((a, b) => a.y - b.y);
  const gap = 12, yMin = pad.t + 2, yMax = height - pad.b + 2;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < right.length; i++) if (right[i].y - right[i - 1].y < gap) right[i].y = right[i - 1].y + gap;
    if (right.length && right.at(-1).y > yMax) right[right.length - 1].y = yMax;
    for (let i = right.length - 2; i >= 0; i--) if (right[i + 1].y - right[i].y < gap) right[i].y = right[i + 1].y - gap;
    if (right.length && right[0].y < yMin) right[0].y = yMin;
  }
  for (const r of right) out.push(`<text x="${width - pad.r + 8}" y="${(r.y + r.size * 0.36).toFixed(1)}" font-size="${r.size}" font-weight="${r.weight}" fill="${r.fill}">${esc(r.text)}</text>`);
  if (bandLabel && isNum(lo)) out.push(`<text x="${pad.l + 6}" y="${Y(lo) - 5}" font-size="9.5" fill="${C.bandLine}">${esc(bandLabel)}</text>`);
  out.push('</svg>');
  return out.join('');
};

/** Vertical bars over categories, value printed on each bar; `highlight` bars in gold, negatives in the down colour. */
export const barChart = ({items, width = 680, height = 210, decimals = 0, unit = '', color = C.blue}) => {
  if (!items?.length) return '';
  const pad = {l: 44, r: 10, t: 18, b: 30};
  const vals = items.map((i) => i.value).filter(isNum);
  const {ticks, min, max} = nice(Math.min(0, ...vals), Math.max(0, ...vals), 4);
  const bw = (width - pad.l - pad.r) / items.length;
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="10" fill="${C.muted}" text-anchor="end">${vn(t, 0)}</text>`);
  items.forEach((it, i) => {
    const x = pad.l + i * bw + bw * 0.18, w = bw * 0.64;
    if (isNum(it.value)) {
      const y = Math.min(Y(it.value), Y(0)), h = Math.abs(Y(it.value) - Y(0));
      const fill = it.highlight ? C.gold : it.value < 0 ? C.down : color;
      out.push(`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, 0.5)}" rx="2" fill="${fill}"/>`);
      if (it.label2 !== false) out.push(`<text x="${x + w / 2}" y="${(it.value >= 0 ? y : y + h) + (it.value >= 0 ? -4 : 11)}" font-size="9" fill="${C.ink}" text-anchor="middle">${esc(it.top ?? vn(it.value, decimals) + unit)}</text>`);
    }
    out.push(`<text x="${x + w / 2}" y="${height - 16}" font-size="9.5" fill="${C.muted}" text-anchor="middle">${esc(it.label)}</text>`);
    if (it.sub) out.push(`<text x="${x + w / 2}" y="${height - 4}" font-size="9" fill="${it.subColor ?? C.muted}" text-anchor="middle">${esc(it.sub)}</text>`);
  });
  out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.muted}" stroke-width="1"/>`);
  out.push('</svg>');
  return out.join('');
};

/** Lines over the same categories (quarters), each series labelled at its last point. */
export const lineChart = ({labels, series, width = 680, height = 200, decimals = 1, unit = '%', minZero = false}) => {
  if (!labels?.length || !series?.length) return '';
  const pad = {l: 44, r: width < 500 ? 104 : 96, t: 14, b: 26};
  const vals = series.flatMap((s) => s.values.filter(isNum));
  if (!vals.length) return '';
  const {ticks, min, max} = nice(minZero ? 0 : Math.min(...vals), Math.max(...vals), 4);
  const X = (i) => pad.l + (i / Math.max(1, labels.length - 1)) * (width - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="10" fill="${C.muted}" text-anchor="end">${vn(t, decimals > 0 ? 1 : 0)}${unit}</text>`);
  const every = Math.ceil(labels.length / (width < 500 ? 5 : 8));
  labels.forEach((l, i) => {
    const last = i === labels.length - 1;
    if ((i % every === 0 && labels.length - 1 - i >= every) || last) out.push(`<text x="${X(i)}" y="${height - 8}" font-size="9.5" fill="${C.muted}" text-anchor="middle">${esc(l)}</text>`);
  });
  for (const s of series) {
    const pts = s.values.map((v, i) => [i, v]).filter(([, v]) => isNum(v));
    if (!pts.length) continue;
    out.push(`<path d="${pts.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`);
    const [li, lv] = pts.at(-1);
    out.push(`<circle cx="${X(li)}" cy="${Y(lv)}" r="3.2" fill="${s.color}"/><text x="${X(li) + 7}" y="${Y(lv) + 4}" font-size="10.5" font-weight="600" fill="${s.color}">${esc(s.name)} ${vn(lv, s.decimals ?? decimals)}${unit}</text>`);
  }
  out.push('</svg>');
  return out.join('');
};

/** Peers: P/B (y) against ROE (x); the stock in gold, the peer median as a cross. */
export const scatterChart = ({points, median, width = 680, height = 260, xLabel = 'ROE (%)', yLabel = 'P/B (lần)', legend = 'trung vị nhóm'}) => {
  const pts = points.filter((p) => isNum(p.x) && isNum(p.y) && p.x > 0 && p.y > 0 && p.y < 10 && p.x < 60);
  if (pts.length < 3) return '';
  const pad = {l: 44, r: 20, t: 26, b: 34};
  const xs = nice(Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x)), 5);
  const ys = nice(Math.min(0, ...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)), 4);
  const X = (v) => pad.l + ((v - xs.min) / (xs.max - xs.min || 1)) * (width - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - ys.min) / (ys.max - ys.min || 1)) * (height - pad.t - pad.b);
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ys.ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="10" fill="${C.muted}" text-anchor="end">${vn(t, 1)}</text>`);
  for (const t of xs.ticks) out.push(`<text x="${X(t)}" y="${height - 18}" font-size="10" fill="${C.muted}" text-anchor="middle">${vn(t, 0)}</text>`);
  out.push(`<text x="${(width + pad.l) / 2}" y="${height - 3}" font-size="10" fill="${C.muted}" text-anchor="middle">${esc(xLabel)}</text><text x="${pad.l}" y="12" font-size="10" fill="${C.muted}">${esc(yLabel)}</text>`);
  const hasMedian = median && isNum(median.x) && isNum(median.y);
  if (hasMedian) {
    out.push(`<line x1="${X(median.x)}" x2="${X(median.x)}" y1="${pad.t}" y2="${height - pad.b}" stroke="${C.grey}" stroke-dasharray="4 4"/><line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(median.y)}" y2="${Y(median.y)}" stroke="${C.grey}" stroke-dasharray="4 4"/>`);
    // In-chart legend for the dashed lines (review 2026-12-01: they were explained only on the next page).
    const lx = width - pad.r - 118;
    out.push(`<line x1="${lx}" x2="${lx + 22}" y1="9" y2="9" stroke="${C.grey}" stroke-dasharray="4 4"/><text x="${lx + 27}" y="12.5" font-size="9.5" fill="${C.muted}">${esc(legend)}</text>`);
  }
  // Labels placed one by one (the stock itself first) at the first of eight spots around the dot that overlaps no
  // label, no other dot and stays inside the plot — review 2026-12-01: "ACB" was cut under VPB, "MBB" ran into CTG.
  const dots = pts.map((p) => ({p, cx: X(p.x), cy: Y(p.y), r: p.self ? 6 : 4}));
  const boxes = [];
  const hit = (b, own) => boxes.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.y1 < o.y2 && b.y2 > o.y1)
    || dots.some((d) => d !== own && b.x1 < d.cx + d.r && b.x2 > d.cx - d.r && b.y1 < d.cy + d.r && b.y2 > d.cy - d.r)
    || b.x1 < pad.l || b.x2 > width - 2 || b.y1 < pad.t - 6 || b.y2 > height - pad.b + 4;
  const labels = [];
  for (const d of [...dots].sort((a, b) => (b.p.self ? 1 : 0) - (a.p.self ? 1 : 0))) {
    const fs = d.p.self ? 11 : 9.5;
    const w = String(d.p.label).length * fs * 0.62, h = fs;
    const g = d.r + 3;
    const spots = [[g, 3.5], [-g - w, 3.5], [-w / 2, -g - 1], [-w / 2, g + h - 1], [g - 2, -g + 1], [g - 2, g + h - 3], [-g - w + 2, -g + 1], [-g - w + 2, g + h - 3]];
    let pick = null;
    for (const [dx, dy] of spots) {
      const x = d.cx + dx, base = d.cy + dy;
      const b = {x1: x, x2: x + w, y1: base - h * 0.82, y2: base + h * 0.18};
      if (!hit(b, d)) { pick = {x, base, b}; break; }
    }
    if (!pick) { const x = d.cx + g, base = d.cy + 3.5; pick = {x, base, b: {x1: x, x2: x + w, y1: base - h * 0.82, y2: base + h * 0.18}}; }
    boxes.push(pick.b);
    labels.push(`<text x="${pick.x.toFixed(1)}" y="${pick.base.toFixed(1)}" font-size="${fs}" font-weight="${d.p.self ? 700 : 400}" fill="${d.p.self ? C.gold : C.ink}">${esc(d.p.label)}</text>`);
  }
  for (const d of [...dots].sort((a, b) => (a.p.self ? 1 : 0) - (b.p.self ? 1 : 0))) {
    out.push(`<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${d.p.self ? C.gold : C.blue}" fill-opacity="${d.p.self ? 1 : 0.75}" stroke="#fff" stroke-width="1"/>`);
  }
  out.push(...labels);
  out.push('</svg>');
  return out.join('');
};

/**
 * Football field of the valuation methods: one row per method, its range (lo–hi, from its own sensitivity grid) as a
 * bar and its base value as a tick; the price as a coral line across every row; the weighted blend as a gold band
 * behind the rows and a gold bar of its own at the bottom. Rows that do not apply print their reason instead of a bar.
 * Values in nghìn đồng/cp. `rows` [{label, sub, lo, base, hi, weighted, applicable, why}], `blend` {lo, base, hi}.
 */
export const footballField = ({rows, price, priceLabel, blend, blendLabel = 'Vùng tổng hợp', blendSub = '', width = 680, rowH = 30, labelW = 196, compact = false, decimals = 2}) => {
  const live = rows.filter((r) => r.applicable && [r.lo, r.base, r.hi].every(isNum));
  if (!live.length) return '';
  const vals = [...live.flatMap((r) => [r.lo, r.hi, r.base]), price, blend?.lo, blend?.hi].filter(isNum);
  const {ticks, min, max} = nice(Math.min(...vals), Math.max(...vals), compact ? 5 : 6);
  const fs = compact ? 9 : 10, fsSub = compact ? 8 : 8.5, fsVal = compact ? 8 : 8.6;
  const padT = compact ? 18 : 22, axisH = 18;
  const x0 = labelW + 30, x1 = width - 36;
  const X = (v) => x0 + ((v - min) / (max - min || 1)) * (x1 - x0);
  const blendRow = blend && [blend.lo, blend.hi].every(isNum);
  const allRows = [...rows, ...(blendRow ? [{blend: true}] : [])];
  const bodyH = allRows.length * rowH + (blendRow ? 6 : 0);
  const height = padT + bodyH + axisH;
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) {
    out.push(`<line x1="${X(t)}" x2="${X(t)}" y1="${padT - 4}" y2="${padT + bodyH}" stroke="${C.grid}"/><text x="${X(t)}" y="${height - 4}" font-size="9" fill="${C.muted}" text-anchor="middle">${vn(t, t % 1 ? 1 : 0)}</text>`);
  }
  if (blendRow) {
    out.push(`<rect x="${X(blend.lo)}" y="${padT - 4}" width="${Math.max(1, X(blend.hi) - X(blend.lo))}" height="${bodyH + 4}" fill="${C.gold}" fill-opacity="0.10"/>`);
    for (const v of [blend.lo, blend.hi]) out.push(`<line x1="${X(v)}" x2="${X(v)}" y1="${padT - 4}" y2="${padT + bodyH}" stroke="${C.gold}" stroke-opacity="0.55" stroke-dasharray="3 3"/>`);
  }
  const barH = compact ? 8 : 10;
  const late = []; // value labels: drawn after the price line, their white halo cuts it
  allRows.forEach((r, i) => {
    const top = padT + i * rowH + (r.blend ? 6 : 0);
    const cy = top + rowH / 2 + (compact ? 0 : 3);
    if (r.blend) out.push(`<line x1="6" x2="${width - 6}" y1="${top - 3}" y2="${top - 3}" stroke="${C.grid}" stroke-width="1"/>`);
    const label = r.blend ? blendLabel : r.label;
    const sub = r.blend ? blendSub : r.sub;
    const ly = compact || !sub ? cy + fs * 0.36 : cy - 2;
    const lfill = r.blend ? C.gold : r.applicable && r.weighted ? C.ink : C.muted;
    out.push(`<text x="6" y="${ly}" font-size="${fs}" font-weight="${r.blend || r.weighted ? 700 : 500}" fill="${lfill}">${esc(label)}</text>`);
    if (sub && !compact) out.push(`<text x="6" y="${cy + 9.5}" font-size="${fsSub}" fill="${C.muted}">${esc(sub)}</text>`);
    if (!r.blend && !r.applicable) {
      const lines = wrap(`không áp dụng: ${r.why ?? ''}`, x1 - x0 + 30, fsSub).slice(0, 2);
      lines.forEach((l, k) => late.push(`<text x="${x0}" y="${cy + 3 + (k - (lines.length - 1) / 2) * (fsSub + 2)}" font-size="${fsSub}" font-style="italic" fill="${C.muted}" ${halo}>${esc(l)}</text>`));
      return;
    }
    const lo = r.blend ? blend.lo : r.lo, hi = r.blend ? blend.hi : r.hi, base = r.blend ? blend.base : r.base;
    const fill = r.blend ? C.gold : r.weighted ? C.blue : C.grey;
    const op = r.blend ? 0.9 : r.weighted ? 0.8 : 0.55;
    out.push(`<rect x="${X(lo)}" y="${cy - barH / 2}" width="${Math.max(2, X(hi) - X(lo))}" height="${barH}" rx="2" fill="${fill}" fill-opacity="${op}"/>`);
    if (isNum(base)) out.push(`<line x1="${X(base)}" x2="${X(base)}" y1="${cy - barH / 2 - 3}" y2="${cy + barH / 2 + 3}" stroke="${C.ink}" stroke-width="2"/>`);
    late.push(`<text x="${X(lo) - 4}" y="${cy + fsVal * 0.36}" font-size="${fsVal}" fill="${C.muted}" text-anchor="end" ${halo}>${vn(lo, decimals)}</text>`);
    late.push(`<text x="${X(hi) + 4}" y="${cy + fsVal * 0.36}" font-size="${fsVal}" fill="${C.muted}" ${halo}>${vn(hi, decimals)}</text>`);
    if (isNum(base) && !compact) late.push(`<text x="${X(base)}" y="${cy - barH / 2 - 5}" font-size="${fsVal}" font-weight="700" fill="${C.ink}" text-anchor="middle" ${halo}>${vn(base, decimals)}</text>`);
  });
  if (isNum(price)) {
    const px = X(price);
    out.push(`<line x1="${px}" x2="${px}" y1="${padT - 6}" y2="${padT + bodyH}" stroke="${C.down}" stroke-width="2"/>`);
    const lab = priceLabel ?? `Giá ${vn(price, decimals)}`;
    const w = textW(lab, 9.5);
    const anchor = px + w / 2 > width - 2 ? 'end' : px - w / 2 < x0 - 20 ? 'start' : 'middle';
    out.push(`<text x="${anchor === 'end' ? px + 3 : anchor === 'start' ? px - 3 : px}" y="${padT - 9}" font-size="9.5" font-weight="700" fill="${C.down}" text-anchor="${anchor}" ${halo}>${esc(lab)}</text>`);
  }
  out.push(...late);
  out.push('</svg>');
  return out.join('');
};

/**
 * Income bridge (bank, four quarters): totals rise from zero (ink/blue), costs hang from the running total (coral);
 * value above each bar, the step's name under the axis (wrapped), its change on a year earlier under that — costs
 * that grew in coral, totals that grew in green. `steps` [{label, value, kind: total|sub, yoyPct}] in tỷ đồng.
 */
export const waterfallChart = ({steps, width = 680, height = 250}) => {
  if (!steps?.length) return '';
  const pad = {l: 50, r: 8, t: 18, b: 58};
  let run = 0;
  const bars = steps.map((s) => {
    if (s.kind === 'total') { run = s.value; return {...s, from: 0, to: s.value}; }
    const from = run; run += s.value; return {...s, from, to: run};
  });
  const {ticks, min, max} = nice(Math.min(0, ...bars.map((b) => Math.min(b.from, b.to))), Math.max(...bars.map((b) => Math.max(b.from, b.to))), 4);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const bw = (width - pad.l - pad.r) / bars.length;
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="9.5" fill="${C.muted}" text-anchor="end">${vn(t, 0)}</text>`);
  bars.forEach((b, i) => {
    const x = pad.l + i * bw + bw * 0.16, w = bw * 0.68;
    const y = Y(Math.max(b.from, b.to)), h = Math.max(1, Math.abs(Y(b.from) - Y(b.to)));
    const fill = b.kind === 'total' ? (b.key === 'np' ? C.gold : C.blue) : C.down;
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}" fill-opacity="${b.kind === 'total' ? 0.9 : 0.85}"/>`);
    if (i < bars.length - 1) out.push(`<line x1="${x + w}" x2="${x + bw}" y1="${Y(b.to)}" y2="${Y(b.to)}" stroke="${C.muted}" stroke-dasharray="2 2"/>`);
    out.push(`<text x="${x + w / 2}" y="${y - 4}" font-size="9" font-weight="600" fill="${C.ink}" text-anchor="middle">${b.kind === 'sub' ? '−' : ''}${vn(Math.abs(b.value), 0)}</text>`);
    const lines = wrap(b.label, bw - 6, 9).slice(0, 3);
    lines.forEach((l, k) => out.push(`<text x="${x + w / 2}" y="${height - pad.b + 13 + k * 11}" font-size="9" fill="${C.ink}" text-anchor="middle">${esc(l)}</text>`));
    if (isNum(b.yoyPct)) {
      const bad = b.kind === 'sub' ? b.yoyPct > 0 : b.yoyPct < 0;
      out.push(`<text x="${x + w / 2}" y="${height - pad.b + 13 + lines.length * 11 + 1}" font-size="8.6" font-weight="600" fill="${bad ? C.down : C.up}" text-anchor="middle">${b.yoyPct > 0 ? '+' : ''}${vn(b.yoyPct, 1)}%</text>`);
    }
  });
  out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.muted}"/>`);
  out.push('</svg>');
  return out.join('');
};

/**
 * A score on a horizontal scale cut into zones (Altman Z'', Beneish M): coloured segments, threshold ticks, the value
 * as a marker with its label. `zones` [{from, to, color, label}] left to right; values outside [min, max] pin to the edge.
 */
export const zoneGauge = ({value, min, max, zones, thresholds = [], label, width = 330, height = 64, decimals = 2}) => {
  const pad = {l: 8, r: 8};
  const X = (v) => pad.l + ((Math.min(Math.max(v, min), max) - min) / (max - min || 1)) * (width - pad.l - pad.r);
  const y = 30, h = 10;
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const z of zones) {
    out.push(`<rect x="${X(z.from)}" y="${y}" width="${Math.max(0, X(z.to) - X(z.from))}" height="${h}" fill="${z.color}" fill-opacity="0.28"/>`);
    const w = textW(z.label, 8.4), cx = (X(z.from) + X(z.to)) / 2;
    if (z.label && w < X(z.to) - X(z.from) - 4) out.push(`<text x="${cx}" y="${y + h + 22}" font-size="8.4" fill="${z.color}" text-anchor="middle" font-weight="600">${esc(z.label)}</text>`);
  }
  for (const t of thresholds) out.push(`<line x1="${X(t)}" x2="${X(t)}" y1="${y - 2}" y2="${y + h + 2}" stroke="${C.ink}" stroke-width="1"/><text x="${X(t)}" y="${y + h + 11}" font-size="8.4" fill="${C.muted}" text-anchor="middle">${vn(t, 2)}</text>`);
  if (isNum(value)) {
    const vx = X(value);
    out.push(`<path d="M${vx - 5},${y - 9} L${vx + 5},${y - 9} L${vx},${y - 1} Z" fill="${C.ink}"/>`);
    const lab = label ?? vn(value, decimals);
    const w = textW(lab, 10);
    const tx = Math.min(Math.max(vx, pad.l + w / 2), width - pad.r - w / 2);
    out.push(`<text x="${tx}" y="${y - 13}" font-size="10" font-weight="700" fill="${C.ink}" text-anchor="middle">${esc(lab)}</text>`);
  }
  out.push('</svg>');
  return out.join('');
};

/** Grouped vertical bars: several series over the same categories, a legend on top, negatives under the axis. */
export const groupedBarChart = ({categories, series, width = 680, height = 200, highlightLast = false}) => {
  if (!categories?.length || !series?.length) return '';
  const pad = {l: 50, r: 8, t: 26, b: 22};
  const vals = series.flatMap((s) => s.values.filter(isNum));
  if (!vals.length) return '';
  const {ticks, min, max} = nice(Math.min(0, ...vals), Math.max(0, ...vals), 4);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const gw = (width - pad.l - pad.r) / categories.length;
  const bw = (gw * 0.76) / series.length;
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="9.5" fill="${C.muted}" text-anchor="end">${vn(t, 0)}</text>`);
  let lx = pad.l;
  for (const s of series) {
    out.push(`<rect x="${lx}" y="6" width="10" height="10" rx="2" fill="${s.color}"/><text x="${lx + 14}" y="14.5" font-size="9.5" fill="${C.ink}">${esc(s.name)}</text>`);
    lx += 14 + textW(s.name, 9.5) + 18;
  }
  categories.forEach((c, i) => {
    const gx = pad.l + i * gw + gw * 0.12;
    if (highlightLast && i === categories.length - 1) out.push(`<rect x="${pad.l + i * gw + 1}" y="${pad.t - 4}" width="${gw - 2}" height="${height - pad.t - pad.b + 4}" fill="#fbf4e2"/>`);
    series.forEach((s, k) => {
      const v = s.values[i];
      if (!isNum(v)) return;
      const y = Math.min(Y(v), Y(0)), h = Math.max(0.8, Math.abs(Y(v) - Y(0)));
      out.push(`<rect x="${gx + k * bw}" y="${y}" width="${bw - 1.5}" height="${h}" rx="1.5" fill="${s.color}"/>`);
    });
    out.push(`<text x="${pad.l + i * gw + gw / 2}" y="${height - 6}" font-size="9.5" fill="${highlightLast && i === categories.length - 1 ? C.ink : C.muted}" font-weight="${highlightLast && i === categories.length - 1 ? 600 : 400}" text-anchor="middle">${esc(c)}</text>`);
  });
  out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="${C.muted}"/>`);
  out.push('</svg>');
  return out.join('');
};

/** Pass / fail / no-data marks drawn in SVG (✓ and ✗ glyphs fall back to another font in some weights). */
export const mark = (pass) => pass === true
  ? `<svg class="mk" viewBox="0 0 14 14" width="13" height="13"><circle cx="7" cy="7" r="6.5" fill="${C.up}"/><path d="M3.8,7.2 L6,9.4 L10.3,4.8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  : pass === false
  ? `<svg class="mk" viewBox="0 0 14 14" width="13" height="13"><circle cx="7" cy="7" r="6.5" fill="${C.down}"/><path d="M4.6,4.6 L9.4,9.4 M9.4,4.6 L4.6,9.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`
  : `<svg class="mk" viewBox="0 0 14 14" width="13" height="13"><circle cx="7" cy="7" r="6.5" fill="${C.grey}"/><path d="M4.4,7 L9.6,7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`;
