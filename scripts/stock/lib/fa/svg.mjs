/**
 * Inline SVG charts for the FA report — drawn from fa.json's own numbers, no library. Text inherits the page font.
 * Colours: ink for data, the channel's gold for the stock itself, the repo's mark pair (#1FA377 / #EC5F38) for
 * up/down, grey for context.
 */
import {isNum, vn} from './format.mjs';

export const C = {ink: '#1b2130', muted: '#6b7280', grid: '#e6e8ee', band: '#eef4ff', bandLine: '#8aa4d6', gold: '#c8961e', up: '#1FA377', down: '#EC5F38', blue: '#2f5fb3', grey: '#a3a9b6'};
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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

/**
 * A multiple over time with its band: the weekly series, the mean (solid), mean ± sd (dashed) with the band shaded,
 * today's value as a gold dot with its label. `series` [[date, v]] oldest first.
 */
export const bandChart = ({series, mid, lo, hi, current, currentLabel, width = 680, height = 250, decimals = 2, midLabel = 'TB', bandLabel = '±1 độ lệch chuẩn'}) => {
  if (!series?.length) return '';
  const pad = {l: 44, r: 92, t: 14, b: 26};
  const vals = series.map(([, v]) => v).concat([mid, lo, hi, current].filter(isNum));
  const {ticks, min, max} = nice(Math.min(...vals), Math.max(...vals), 5);
  const t0 = Date.parse(series[0][0]), t1 = Date.parse(series.at(-1)[0]);
  const X = (d) => pad.l + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * (width - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
  const out = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" xmlns="http://www.w3.org/2000/svg">`];
  for (const t of ticks) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}" stroke-width="1"/><text x="${pad.l - 6}" y="${Y(t) + 3.5}" font-size="10" fill="${C.muted}" text-anchor="end">${vn(t, decimals > 1 ? 1 : decimals)}</text>`);
  const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear();
  for (let y = y0 + 1; y <= y1; y++) {
    const x = X(`${y}-01-01`);
    out.push(`<line x1="${x}" x2="${x}" y1="${pad.t}" y2="${height - pad.b}" stroke="${C.grid}" stroke-width="1"/><text x="${x}" y="${height - 8}" font-size="10" fill="${C.muted}" text-anchor="middle">${y}</text>`);
  }
  if (isNum(lo) && isNum(hi)) {
    out.push(`<rect x="${pad.l}" y="${Y(hi)}" width="${width - pad.l - pad.r}" height="${Math.max(0, Y(lo) - Y(hi))}" fill="${C.band}"/>`);
    for (const [v, lab] of [[hi, `${vn(hi, decimals)}`], [lo, `${vn(lo, decimals)}`]]) {
      out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.bandLine}" stroke-width="1.2" stroke-dasharray="5 4"/><text x="${width - pad.r + 6}" y="${Y(v) + 3.5}" font-size="10" fill="${C.bandLine}">${esc(lab)}</text>`);
    }
  }
  if (isNum(mid)) out.push(`<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(mid)}" y2="${Y(mid)}" stroke="${C.blue}" stroke-width="1.4"/><text x="${width - pad.r + 6}" y="${Y(mid) + 3.5}" font-size="10" fill="${C.blue}" font-weight="600">${esc(midLabel)} ${vn(mid, decimals)}</text>`);
  const d = series.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  out.push(`<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/>`);
  if (isNum(current)) {
    const x = X(series.at(-1)[0]), y = Y(current);
    out.push(`<circle cx="${x}" cy="${y}" r="4.5" fill="${C.gold}" stroke="#fff" stroke-width="1.5"/><text x="${x + 8}" y="${y + 4}" font-size="11" font-weight="700" fill="${C.gold}">${esc(currentLabel ?? vn(current, decimals))}</text>`);
  }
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
