#!/usr/bin/env node
/**
 * Puts a trading-system reel's marks and camera on its FireAnt photos, from the director's spec written in DATES and
 * PRICES (content/system/<name>.marks.json) — never in pixels. Each photo's calibration (<photo>.calib.json, from
 * scripts/system/shots.mjs) turns a session into x and a price into y, so a mark sits on the candle it names and a
 * re-shot photo only needs this run again. Then scripts/review/lib/plate-room.mjs moves every label plate to the
 * nearest spot clear of candles, volume bars and other plates inside its beat's frame (house rule: a label never
 * sits on candles), as it does for the market-review leaders.
 *
 *   node scripts/system/place.mjs <name>          writes visual.crop/masks/annotations/shots into content/<name>.json
 *   node scripts/system/place.mjs timing --reel=content/wb-timing.json --prefix=wb- --scenes=timing-levels,timing-rally
 *                                                 another edition of the part (its scene ids carry `prefix`), only
 *                                                 those scenes (the vox part 1, 2026-10-24: its boards are not photos)
 *
 * Spec, per scene id:
 *   photo   the photo's name under public/shots/system/<name>/ (series.json `photos`)
 *   crop    "chart" (default: price, volume and MACD panes, the panel's 1.42 ratio over the whole width) |
 *           "price" (price + volume only, right edge kept — the market-review leader frame) | {x, y, w, h}
 *   marks   hline {price} · vline {date, offset? (sessions)} · line/arrow {from: [date, price], to: [date, price]} ·
 *           path {points: [[date, price], …]} (a pattern's geometry: one drawn segment per swing, in order) ·
 *           divider {date, offset?, low, high} (a dashed phase boundary over that price span, not a wall for labels) ·
 *           dd {date} / ftd {date} (market-review's block arrow onto a distribution day's high / up at an FTD's low) ·
 *           box {from, to (dates), low, high (prices)} · circle {date, price, r?} · label {date, price, text, anchor?}
 *           (or x/y fractions) · vol {date, pad?, stroke?, arrow?} (a box on the session's volume bar, its edges read
 *           off the photo's pixels — FireAnt's overlay at the foot of the price pane; `pad` photo px between bar and
 *           outline (2), `stroke` the outline's photo px at the closest framing it is on screen in (3), `arrow` "down"
 *           or "up" adds the dd/ftd block arrow pointing down onto the box's top in that colour) — with accent, beat,
 *           until, label as ImagePanel takes them. A price may be "high", "low" or "close": that field of the session
 *           at `date`.
 *           A photo marked `schematic` in series.json is a drawn pattern (scripts/system/schematic.py): its bars, events and
 *           calibration come with it, a date may be one of its named sessions ("#SC"), and `volbox {from, to}` boxes its
 *           drawn volume over that window.
 *   shots   {beat, from, to, low, high, move, pad?} frames that window of sessions and prices (zoom fitted, 1–2.8) ·
 *           {beat, wide: true, move} the whole crop · {beat, x, y, zoom, move} as is
 *
 * Masks: FireAnt's legend rows (read off the photo by fireant_ma.py) and the fixed UI bits are painted over in the
 * chart's own background — except where a candle runs through a legend row (SHB's 2025 top sits under "MA Cross …"),
 * which is left uncovered so no candle is cut.
 */
import {abs, cli, die, exists, pngSize, readJson, rules, tryJson, writeJson} from '../review/lib/common.mjs';
import {plateRoom} from '../review/lib/plate-room.mjs';
import {barsOf} from './lib/bars.mjs';
import {readPng} from './lib/png.mjs';

const {argv} = {argv: process.argv.slice(2).filter((a) => !a.startsWith('--'))};
const {opt} = cli();
const name = argv[0] ?? die('usage: node scripts/system/place.mjs <name>');
const S = readJson('content/system/series.json');
const part = S.parts.find((p) => p.name === name) ?? die(`no part "${name}" in content/system/series.json`);
// --marks: another spec for another edition of the part (2026-11-08: the vox part 2 on the 6/11 photos keeps its own
// file, content/system/filter-vox.marks.json, so the dark/paper part 2's spec stays as approved)
const spec = readJson(opt('marks', `content/system/${name}.marks.json`));
const reelPath = opt('reel', `content/${name}.json`);
const PREFIX = opt('prefix', '');
const ONLY = opt('scenes') ? new Set(opt('scenes').split(',')) : null;
const reel = readJson(reelPath);
const FA = rules().shots.fireantStock;
const PANEL = {w: 1000, h: 752};
const MAX_ZOOM = 2.8;
/** The block arrow of a distribution day / FTD, as scripts/review/scaffold.mjs draws it (fractions of the photo). */
const DD_ARROW = 0.025;
const DD_GAP = 0.0045;
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const report = [];

for (const [sceneId, spec0] of Object.entries(spec.scenes)) {
  if (ONLY && !ONLY.has(sceneId)) continue;
  const scene = reel.scenes.find((s) => s.id === PREFIX + sceneId) ?? die(`${reelPath}: no scene "${PREFIX + sceneId}"`);
  const ph = part.photos.find((p) => p.name === spec0.photo) ?? die(`${sceneId}: photo "${spec0.photo}" is not in series.json`);
  const base = `public/shots/system/${name}/${spec0.photo}`;
  const [W, H] = pngSize(`${base}.png`);
  const calib = readJson(`${base}.calib.json`);
  const ma = tryJson(`${base}.ma.json`);
  // A pattern schematic (scripts/system/schematic.py, part 3 2026-10-15) is a drawn chart with a synthetic calibration:
  // its bars come with it, it has no FireAnt furniture to mask, and its named sessions ("#SC", "#pivot") stand in for
  // dates anywhere a mark or a shot takes one.
  const schematic = !!ph.schematic;
  const events = schematic ? readJson(`${base}.events.json`) : {};
  const D = (d) => (typeof d === 'string' && d.startsWith('#') ? (events[d.slice(1)]?.date ?? die(`${sceneId}: no event "${d}" in ${base}.events.json`)) : d);
  const DP = (v) => (Array.isArray(v) ? [D(v[0]), ...v.slice(1)] : D(v));
  const sc = {...spec0,
    marks: (spec0.marks ?? []).map((m) => ({...m, ...(m.date ? {date: D(m.date)} : {}), ...(m.from ? {from: DP(m.from)} : {}), ...(m.to ? {to: DP(m.to)} : {}),
      ...(m.points ? {points: m.points.map(DP)} : {})})),
    shots: (spec0.shots ?? []).map((sh) => ({...sh, ...(sh.from ? {from: D(sh.from)} : {}), ...(sh.to ? {to: D(sh.to)} : {})}))};
  const all = schematic ? readJson(`${base}.bars.json`) : (await barsOf(ph.symbol, ph.lastBar ?? S.asOf)).filter((b) => b.t <= calib.last_bar);
  const vis = all.slice(-calib.n);
  if (vis[0].t !== calib.first_bar) report.push(`${sceneId}: calibration starts ${calib.first_bar}, the bars ${vis[0].t} — check the photo`);
  const idx = new Map(vis.map((b, i) => [b.t, i]));
  const at = (date) => {
    if (idx.has(date)) return idx.get(date);
    // a holiday or weekend: the next session shown
    const k = vis.findIndex((b) => b.t >= date);
    if (k < 0) die(`${sceneId}: ${date} is after the photo's last candle ${calib.last_bar}`);
    if (k === 0 && vis[0].t > date) die(`${sceneId}: ${date} is before the photo's first candle ${calib.first_bar}`);
    return k;
  };
  // A session up to a week after the photo's last candle (the 8/10 session on a photo of 7/10, part 1) sits one bar
  // spacing per weekday to the right of it, in the margin FireAnt leaves; its prices have to be given as numbers.
  const after = (date) => {
    let k = 0;
    for (const t = new Date(`${calib.last_bar}T00:00:00Z`); t.toISOString().slice(0, 10) < date;) {
      t.setUTCDate(t.getUTCDate() + 1);
      if (t.getUTCDay() % 6 !== 0) k++;
    }
    return k <= 5 ? k : die(`${sceneId}: ${date} is after the photo's last candle ${calib.last_bar}`);
  };
  const X = (date) => (date > calib.last_bar ? calib.last_x + calib.d * after(date) : calib.last_x - calib.d * (calib.n - 1 - at(date))) / W;
  const half = calib.d / 2 / W;
  const priceOf = (p, date) => (typeof p === 'number' ? p : vis[at(date)][{high: 'h', low: 'l', close: 'c', open: 'o'}[p] ?? die(`${sceneId}: price "${p}"`)]);
  const Y = (p, date) => (calib.a + calib.b * priceOf(p, date)) / H;

  // ---------------------------------------------------------------- frame
  const full = {x: 0.0574, y: 0.1592, w: 0.9102, h: 0.7982};
  const crop = typeof sc.crop === 'object' ? sc.crop : sc.crop === 'price' ? (() => {
    const floor = ma?.volumeBar?.bottom ?? FA.volumeFloor;
    const h = Math.min(full.h, floor + 0.008 - full.y);
    const w = Math.min(full.w, (h * 1.42 * H) / W);
    return {x: r4(full.x + full.w - w), y: full.y, w: r4(w), h: r4(h)};
  })() : full;

  /** Panel px per photo px at zoom 1: the crop fitted (contain) into the panel. */
  const s = Math.min(PANEL.w / (W * crop.w), PANEL.h / (H * crop.h));
  /** A shot's zoom: the window of sessions and prices it frames, padded, fitted into the panel (1 … MAX_ZOOM). */
  const fitZoom = (sh) => {
    const x0 = X(sh.from) - half, x1 = X(sh.to) + half;
    const ya = Y(sh.high, sh.to), yb = Y(sh.low, sh.to);
    const pad = 1 + (sh.pad ?? 0.25);
    const z = Math.min(PANEL.w / (s * W * (x1 - x0) * pad), PANEL.h / (s * H * Math.abs(yb - ya) * pad));
    return Math.round(Math.max(1, Math.min(MAX_ZOOM, z)) * 100) / 100;
  };

  // ---------------------------------------------------------------- masks
  const candlesIn = (y0, y1) => vis.map((b, i) => {
    const top = (calib.a + calib.b * b.h) / H, bot = (calib.a + calib.b * b.l) / H;
    return top <= y1 && bot >= y0 ? (calib.last_x - calib.d * (calib.n - 1 - i)) / W : null;
  }).filter((x) => x != null);
  const split = (m) => {
    const xs = candlesIn(m.y, m.y + m.h).filter((x) => x >= m.x - half && x <= m.x + m.w + half).sort((a, b) => a - b);
    if (!xs.length) return [m];
    const out = [];
    let from = m.x;
    // the gap is the candle's own slot (half a bar spacing each side, at least 2 px): a wider one showed a digit of the
    // legend beside VHM's 11/5 top (2026-10-07)
    const pad = Math.max(half, 2 / W);
    for (const x of xs) {
      if (x - pad > from + 6 / W) out.push({...m, x: r4(from), w: r4(x - pad - from)});
      from = Math.max(from, x + pad);
    }
    if (m.x + m.w > from + 6 / W) out.push({...m, x: r4(from), w: r4(m.x + m.w - from)});
    return out;
  };
  const rows = (ma?.legendRows ?? []).map((r) => ({x: r4(r.x0 - 0.006), y: r4(r.y0 - 0.005), w: r4(r.x1 - r.x0 + 0.012), h: r4(r.y1 - r.y0 + 0.01)}));
  const collapse = rows.length ? [{x: 0.0596, y: r4(rows.at(-1).y + rows.at(-1).h - 0.004), w: 0.04, h: 0.04}] : [];
  // A photo whose FireAnt legend rows and collapse button were painted out (<photo>-clean.png, its sidecar says `edited`)
  // keeps only the fixed masks — this used to write the raw photo and its legend masks back over it (timing, 2026-10-09).
  const cleanSrc = `shots/system/${name}/${sc.photo}-clean.png`;
  const clean = exists(`public/${cleanSrc}`);
  // a photo's own `masks` (series.json): what it shows after its lastBar, the folded legend's toggle (part 1, 12/10)
  const own = (ph.masks ?? []).map(({x, y, w, h}) => ({x, y, w, h}));
  const masks = (schematic ? own : (clean ? [] : [...rows, ...collapse].flatMap(split)).concat(FA.fixedMasks, own))
    .filter((m) => m.x < crop.x + crop.w && m.x + m.w > crop.x && m.y < crop.y + crop.h && m.y + m.h > crop.y);

  // ---------------------------------------------------------------- volume bars
  // A session's volume bar as FireAnt drew it (user 12/10, part 1: "highlight the volumn" of the distribution day):
  // the column at the session's x, scanned up from just under the volume floor while the pixel is a muted bar colour
  // (fireant_ma.py's rule: saturation > 25, brightest channel < 170), then sideways at mid-height while it is the
  // same colour — the 1 px gap FireAnt leaves between bars ends it.
  let img = null;
  const volBar = (date) => {
    img ??= readPng(abs(`${clean ? `public/${cleanSrc}` : `${base}.png`}`));
    const isBar = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) > 25 && Math.max(r, g, b) < 170;
    const cx = Math.round(X(date) * W);
    let bottom = -1;
    for (let y = Math.round(((ma?.volumeBar?.bottom ?? FA.volumeFloor) + 0.006) * H); y > H * 0.4; y--) if (isBar(img.at(cx, y))) { bottom = y; break; }
    if (bottom < 0) die(`${sceneId}: no volume bar under ${date} (x ${cx} px)`);
    let top = bottom;
    while (top > H * 0.4 && isBar(img.at(cx, top - 1))) top--;
    const mid = Math.round((top + bottom) / 2), c0 = img.at(cx, mid);
    const same = (p) => isBar(p) && Math.abs(p[0] - c0[0]) + Math.abs(p[1] - c0[1]) + Math.abs(p[2] - c0[2]) < 40;
    let x0 = cx, x1 = cx;
    while (x0 > cx - calib.d && same(img.at(x0 - 1, mid))) x0--;
    while (x1 < cx + calib.d && same(img.at(x1 + 1, mid))) x1++;
    report.push(`${sceneId}: volume bar ${date} at x ${x0}–${x1} px, y ${top}–${bottom} px (${bottom - top + 1} px tall)`);
    return {x0, x1, top, bottom};
  };

  // ---------------------------------------------------------------- marks
  const keep = (m) => Object.fromEntries(['label', 'labelSide', 'labelAt', 'accent', 'beat', 'until', 'dashed', 'anchor', 'weight', 'style', 'size', 'halo']
    .filter((k) => m[k] !== undefined).map((k) => [k, m[k]]));
  // The closest framing a mark is on screen in (its beat's shot and every later one it lives through, plus the hold's
  // ~6% drift) — ImagePanel draws a stroke of n px at n·zoom^-0.6 in the layer, so a stroke meant to be `px` photo px
  // there needs weight px·s / (n·zoom^-0.6)
  const zoomOf = (sh) => (sh.wide ? 1 : sh.zoom ?? null);
  const closest = (m) => {
    const b0 = m.beat ?? 0, b1 = m.until ?? Infinity, all = sc.shots ?? [];
    const live = [all.filter((sh) => (sh.beat ?? 0) <= b0).at(-1), ...all.filter((sh) => (sh.beat ?? 0) > b0 && (sh.beat ?? 0) <= b1)].filter(Boolean);
    return 1.06 * Math.max(1, ...live.map((sh) => zoomOf(sh) ?? fitZoom(sh)));
  };
  const marks = (sc.marks ?? []).flatMap((m) => {
    switch (m.kind) {
      // A distribution day / an FTD: the solid block arrows of market-review's reels (scripts/review/scaffold.mjs
      // ddArrow / ftdArrow) — straight down onto the session's high, straight up at its low, the tip GAP off the wick,
      // ARROW long — so the two signals read the same in every reel of the channel (user 2026-10-11: "The DD and FTD must
      // follow the arrow like other video have designed it for consistent"). Their plates are separate `label` marks.
      case 'dd': {
        const x = r4(X(m.date)), tip = Y(m.price ?? 'high', m.date) - DD_GAP;
        return {kind: 'arrow', style: 'block', from: [x, r4(tip - DD_ARROW)], to: [x, r4(tip)], accent: 'down', ...keep(m)};
      }
      case 'ftd': {
        const x = r4(X(m.date)), tip = Y(m.price ?? 'low', m.date) + DD_GAP;
        return {kind: 'arrow', style: 'block', from: [x, r4(tip + DD_ARROW)], to: [x, r4(tip)], accent: 'up', ...keep(m)};
      }
      case 'hline': return {kind: 'hline', y: r4(Y(m.price, m.date)), ...keep(m)};
      // `offset` in sessions: a phase boundary between two candles sits half a bar spacing off either
      case 'vline': return {kind: 'vline', x: r4(X(m.date) + ((m.offset ?? 0) * calib.d) / W), ...keep(m)};
      // a phase boundary drawn only over [low, high]: a dashed segment, which plate-room does not treat as a wall the way
      // it treats a vline (a vline spans the frame, so a label could not straddle it and a narrow phase had no room left)
      case 'divider': {
        const x = r4(X(m.date) + ((m.offset ?? 0) * calib.d) / W);
        return {kind: 'line', from: [x, r4(Y(m.high, m.date))], to: [x, r4(Y(m.low, m.date))], dashed: true, ...keep({...m, label: undefined})};
      }
      // the pattern's geometry: straight from one swing point to the next, one drawn segment each, in order
      case 'path': {
        const pts = m.points.map(([d, p]) => [r4(X(d)), r4(Y(p, d))]);
        return pts.slice(1).map((q, i) => ({kind: 'line', from: pts[i], to: q, ...keep({...m, label: undefined})}));
      }
      // a schematic's drawn volume over a window of sessions: its bars stand on the pane's foot, `volumeBand` of the pane
      // at the largest one (scripts/system/schematic.py draws them by that rule, plate-room reads them by it)
      case 'volbox': {
        if (!schematic) die(`${sceneId}: volbox is for schematics — on a photo use vol`);
        const k0 = at(m.from), k1 = at(m.to), vMax = Math.max(...vis.map((b) => b.v));
        const top = Math.max(...vis.slice(k0, k1 + 1).map((b) => b.v)) / vMax * calib.volumeBand * (calib.pane[3] - calib.pane[1]);
        const pad = m.pad ?? 0.006;
        const x0 = X(m.from) - half, x1 = X(m.to) + half, y0 = (calib.pane[3] - top) / H, y1 = calib.pane[3] / H;
        return {kind: 'box', x: r4(x0 - pad / 2), y: r4(y0 - pad), w: r4(x1 - x0 + pad), h: r4(y1 - y0 + pad), ...keep(m)};
      }
      case 'line':
      case 'arrow': return {kind: m.kind, from: [r4(X(m.from[0])), r4(Y(m.from[1], m.from[0]))], to: [r4(X(m.to[0])), r4(Y(m.to[1], m.to[0]))], ...keep(m)};
      case 'box': {
        const x0 = X(m.from) - half, x1 = X(m.to) + half, y0 = Y(m.high, m.from), y1 = Y(m.low, m.from);
        const pad = m.pad ?? 0.006;
        return {kind: 'box', x: r4(x0), y: r4(Math.min(y0, y1) - pad), w: r4(x1 - x0), h: r4(Math.abs(y1 - y0) + 2 * pad), ...keep(m)};
      }
      case 'circle': return {kind: 'circle', x: r4(X(m.date)), y: r4(Y(m.price, m.date)), r: m.r ?? 0.014, ...keep(m)};
      case 'vol': {
        // `pad` photo px between the bar and the outline on every side; the outline `stroke` photo px thick where the
        // camera is closest (user 12/10: "highlight the volumn to easy visual" — the 2 px outline read as a hairline)
        const v = volBar(m.date), pad = m.pad ?? 2, z = closest(m);
        const weight = Math.round(((m.stroke ?? 3) * s) / (2 * Math.pow(z, -0.6)) * 100) / 100;
        const box = {kind: 'box', x: r4((v.x0 - pad) / W), y: r4((v.top - pad) / H), w: r4((v.x1 + 1 - v.x0 + 2 * pad) / W), h: r4((v.bottom + 1 - v.top + 2 * pad) / H), ...keep(m), weight};
        if (!m.arrow) return box;
        // the dd/ftd block arrow, pointing down onto the box: its tip DD_GAP over the outline's outer edge (the outline
        // is thickest in photo px at the widest framing, zoom 1: 2·weight/s)
        const x = r4((v.x0 + v.x1 + 1) / 2 / W), tip = (v.top - pad - weight / s) / H - DD_GAP;
        return [box, {kind: 'arrow', style: 'block', from: [x, r4(tip - DD_ARROW)], to: [x, r4(tip)], accent: m.arrow, ...keep({beat: m.beat, until: m.until})}];
      }
      case 'label': return {kind: 'label', x: r4(m.x ?? X(m.date)), y: r4(m.y ?? Y(m.price, m.date)), text: m.text, ...keep(m)};
      default: return die(`${sceneId}: mark kind "${m.kind}"`);
    }
  });

  // ---------------------------------------------------------------- camera
  const shots = (sc.shots ?? []).map((sh) => {
    const move = sh.move ?? 'push_in';
    if (sh.wide) return {beat: sh.beat, x: r4(crop.x + crop.w / 2), y: r4(crop.y + crop.h / 2), zoom: 1, move, ...(sh.cut ? {cut: true} : {})};
    if (sh.x != null) return {beat: sh.beat, x: sh.x, y: sh.y, zoom: sh.zoom, move, ...(sh.cut ? {cut: true} : {})};
    const x0 = X(sh.from) - half, x1 = X(sh.to) + half;
    const ya = Y(sh.high, sh.to), yb = Y(sh.low, sh.to);
    return {beat: sh.beat, x: r4((x0 + x1) / 2), y: r4((ya + yb) / 2), zoom: fitZoom(sh), move, ...(sh.cut ? {cut: true} : {})};
  });

  const room = plateRoom({photo: {W, H, calib}, bars: vis, unit: 1, crop, volumeBand: calib.volumeBand ?? FA.volumeBand ?? 0.3});
  const settled = room.settle(marks, shots);
  for (const line of room.report) report.push(`${sceneId}: ${line}`);
  scene.visual = {...scene.visual, src: clean ? cleanSrc : `shots/system/${name}/${sc.photo}.png`, fit: 'contain', crop, masks, maskColor: '#161921',
    annotations: settled.annotations, shots: settled.shots};
  delete scene.visual.zoom;
  console.log(`${sceneId}: ${settled.annotations.length} marks, ${settled.shots.length} shots on ${sc.photo} (${calib.first_bar} → ${calib.last_bar})`);
}
writeJson(reelPath, reel);
for (const line of report) console.log(`  · ${line}`);
console.log(`wrote ${reelPath}`);
