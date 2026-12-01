import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {accentColor, COLORS, LAYOUT} from '../theme';
import {ramp} from '../lib/anim';
import type {LinePane, Visual} from '../types';

/**
 * Two geometries. 'day' is the weekly breadth chart the user approved (LAYOUT.panel, small type). The stock-video panes
 * (xAxis 'year' | 'quarter') take the photo frame (LAYOUT.imagePanel, 1000×752) with phone-size type: the first VCB
 * edition's viewer read 14 px labels as ~5 pt on a phone and the panes as half-empty (re-eval 2026-12-01).
 */
const GEO = {
  day: {
    box: LAYOUT.panel, padL: 22, padR: 124, top: {y0: 74, y1: 246}, bottom: {y0: 322, y1: 494}, headerTop: 50, headerBottom: 298,
    /** Date labels under the bottom pane, and the caption under them: 30 px apart so the two lines never touch (the weekly
     * count scene's caption sat on the "3/8" "3/9" labels at 532/548, 2026-10-06). */
    axisY: 520, captionY: 550,
    font: {header: 19, axis: 14, ref: 14, band: 14, tick: 15, caption: 16, tip: 17, event: 15}, tipH: 28, refH: 19,
  },
  tall: {
    box: LAYOUT.imagePanel, padL: 26, padR: 150, top: {y0: 86, y1: 330}, bottom: {y0: 426, y1: 668}, headerTop: 58, headerBottom: 398,
    axisY: 704, captionY: 738,
    font: {header: 22, axis: 19, ref: 19, band: 19, tick: 19, caption: 18, tip: 22, event: 19}, tipH: 34, refH: 26,
  },
} as const;
/** Two date labels closer than this (centre to centre) collide; the inner one is dropped ("1/10" over "5/10"). */
const TICK_GAP = 64;

/** 1777.73 -> "1.778" (the ticker's integer form), 27.9 -> "27,9%", a multiple 1.6406 -> "1,64"; a minus is U+2212. */
const fmt = (v: number, unit: LinePane['unit'], dec?: number) =>
  (unit === 'percent' ? `${v.toFixed(dec ?? 1).replace('.', ',')}%`
  : unit === 'ratio' ? v.toFixed(dec ?? 2).replace('.', ',')
  : String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')).replace(/^-/, '\u2212');
/** Round gridlines for the stock panes (1,5 / 2,0 / 2,5 — not 2,73 beside a mean of 2,79, director 2026-12-01). */
const niceTicks = (a: number, b: number, count = 4) => {
  const raw = (b - a) / count;
  const p10 = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p10;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p10;
  const dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (Math.round(step / p10) === 2.5 ? 1 : 0));
  const out: number[] = [];
  for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return {ticks: out.filter((v) => v > a + (b - a) * 0.05 && v < b - (b - a) * 0.05), dec};
};
/** JetBrains Mono advances 0.6 em per glyph: the width of a plate behind a label. */
const monoWidth = (s: string, size: number) => s.length * size * 0.6;
/** "2026-08-03" -> "3/8". */
const dm = (t: string) => {
  const [, m, d] = t.split('-').map(Number);
  return `${d}/${m}`;
};

type Props = Extract<Visual, {type: 'lines'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

/**
 * Two lines that share a time axis, one above the other: the index, and a breadth series under it
 * (market-review's "the index rises while the share of stocks above their average falls"). Two
 * panes rather than two y-axes on one: a reader can compare direction without a second scale.
 * The top line draws in beat 1; the bottom line draws when beat 2 starts (or right after the top
 * line in a one-beat scene). Endpoints carry the last value on a plate.
 */
export const LineChart: React.FC<Props> = ({caption, top, bottom, events = [], xAxis, bottomAt, beatIndex, beatFrame, beatStarts}) => {
  const frame = useCurrentFrame();
  const tall = xAxis === 'year' || xAxis === 'quarter';
  const g = tall ? GEO.tall : GEO.day;
  const W = g.box.width, H = g.box.height, PAD_L = g.padL, PAD_R = g.padR;
  const TOP = g.top, BOTTOM = g.bottom;
  const dates = [...new Set([...top.points, ...bottom.points].map((p) => p[0]))].sort();
  const n = dates.length;
  const xOf = (t: string) => PAD_L + (dates.indexOf(t) / Math.max(1, n - 1)) * (W - PAD_L - PAD_R);

  const scaleOf = (pane: LinePane, box: {y0: number; y1: number}) => {
    // Labelled levels (a multiple's 5-year mean and ±1 sd) are part of the story: the range always holds them.
    const vs = [...pane.points.map((p) => p[1]), ...(pane.refs ?? []).map((r) => r.value)];
    const lo = Math.min(...vs), hi = Math.max(...vs);
    const pad = (hi - lo) * 0.14 || 1;
    const a = pane.min ?? lo - pad, b = pane.max ?? hi + pad;
    return {y: (v: number) => box.y1 - ((v - a) / (b - a)) * (box.y1 - box.y0), a, b};
  };
  const sTop = scaleOf(top, TOP);
  const sBot = scaleOf(bottom, BOTTOM);

  const drawTop = ramp(frame, 8, 54);
  const twoBeats = beatStarts.length >= 2;
  // A third beat (the weekly breadth, 2026-11-01: the user's fail-breakout sentence) holds both lines drawn.
  // `bottomAt` 0 draws the bottom pane right after the top one (stock-video's earnings: the year-on-year line is what beat 1
  // says); otherwise it draws when that beat starts.
  const bAt = bottomAt ?? 1;
  const drawBottom = twoBeats && bAt >= 1 ? (beatIndex > bAt ? 1 : beatIndex === bAt ? ramp(beatFrame, 2, 40) : 0) : ramp(frame, 50, 90);
  const eventsIn = ramp(frame, 30, 50);

  const pathOf = (pane: LinePane, y: (v: number) => number, upTo: number) => {
    const pts = pane.points.filter((p) => dates.indexOf(p[0]) <= Math.floor((n - 1) * upTo + 1e-6));
    return {
      d: pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${xOf(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' '),
      tip: pts[pts.length - 1],
    };
  };
  const gridOf = (s: {a: number; b: number}, count = 3): {ticks: number[]; dec?: number} =>
    tall ? niceTicks(s.a, s.b, 4) : {ticks: Array.from({length: count}, (_, k) => s.a + ((k + 0.5) / count) * (s.b - s.a))};

  const pane = (p: LinePane, s: {y: (v: number) => number; a: number; b: number}, box: {y0: number; y1: number}, headerY: number, progress: number, key: string) => {
    const colour = p.accent ? accentColor(p.accent) : 'rgba(255,255,255,0.82)';
    const {d, tip} = pathOf(p, s.y, progress);
    const areaId = `area-${key}`;
    return (
      <g key={key}>
        <text x={PAD_L} y={headerY} fontFamily={FONTS.mono} fontSize={g.font.header} fill="rgba(255,255,255,0.55)" letterSpacing={1.4}>
          {p.label}
        </text>
        {(() => {
          const grid = gridOf(s);
          return grid.ticks.map((v) => (
            <g key={v}>
              <line x1={PAD_L} x2={W - PAD_R} y1={s.y(v)} y2={s.y(v)} stroke={COLORS.hairline} strokeWidth={1} />
              {p.axis === false ? null : (
                <text x={W - PAD_R + 8} y={s.y(v) + g.font.axis * 0.36} fontFamily={FONTS.mono} fontSize={g.font.axis} fill={COLORS.faint}>
                  {fmt(v, p.unit, grid.dec)}
                </text>
              )}
            </g>
          ));
        })()}
        {p.ref != null && p.ref > s.a && p.ref < s.b ? (
          <line x1={PAD_L} x2={W - PAD_R} y1={s.y(p.ref)} y2={s.y(p.ref)} stroke="rgba(255,255,255,0.28)" strokeWidth={1.2} strokeDasharray="7 6" />
        ) : null}
        {p.band ? (() => {
          const lo = Math.max(Math.min(p.band.from, p.band.to), s.a);
          const hi = Math.min(Math.max(p.band.from, p.band.to), s.b);
          if (!(hi > lo)) return null;
          const c = accentColor(p.band.accent ?? 'green');
          return (
            <g>
              <rect x={PAD_L} width={W - PAD_L - PAD_R} y={s.y(hi)} height={s.y(lo) - s.y(hi)} fill={c} fillOpacity={0.13} />
              {/* At the band's top edge, inside it: a labelled level near the band's floor keeps its own plate. */}
              {p.band.label ? (
                <text x={PAD_L + 8} y={s.y(hi) + g.font.band + 4} fontFamily={FONTS.mono} fontSize={g.font.band} fontWeight={700} fill={c}>
                  {p.band.label}
                </text>
              ) : null}
            </g>
          );
        })() : null}
        {(() => {
          const refs = (p.refs ?? []).filter((r) => r.value > s.a && r.value < s.b);
          const taken: number[] = [];
          return refs.map((r) => {
            const c = r.accent ? accentColor(r.accent) : 'rgba(255,255,255,0.62)';
            const y = s.y(r.value);
            const w = r.label ? monoWidth(r.label, g.font.ref) + 14 : 0;
            // 'day': the left end of the level (the right end belongs to the line's own end plate). Stock panes: the right
            // end, on the side away from the data there, so the line never runs through the words ("TB 5 năm 2,79" crossed
            // by the P/B line, viewer 2026-12-01); a second label that would touch the first flips side.
            let lx = PAD_L + 6, ly = y - g.refH - 3;
            if (tall && r.label) {
              lx = W - PAD_R - w - 10;
              const near = p.points.filter((q) => xOf(q[0]) >= lx - 10).map((q) => s.y(q[1]));
              const dataY = near.length ? near.reduce((u, v) => u + v, 0) / near.length : s.y(p.points[p.points.length - 1][1]);
              const above = y - g.refH - 4, below = y + 4;
              ly = dataY > y ? above : below;
              if (taken.some((t0) => Math.abs(t0 - ly) < g.refH + 2)) ly = ly === above ? below : above;
              taken.push(ly);
            }
            return (
              <g key={`ref-${r.value}`}>
                <line x1={PAD_L} x2={W - PAD_R} y1={y} y2={y} stroke={c} strokeOpacity={0.75} strokeWidth={1.3} strokeDasharray="7 6" />
                {r.label ? (
                  <g transform={`translate(${lx} ${ly})`}>
                    <rect x={0} y={0} width={w} height={g.refH} rx={4} fill="rgba(4, 6, 10, 0.86)" />
                    <text x={7} y={g.refH * 0.74} fontFamily={FONTS.mono} fontSize={g.font.ref} fill={c}>
                      {r.label}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          });
        })()}
        {progress > 0 && tip ? (
          <>
            <defs>
              <linearGradient id={areaId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={colour} stopOpacity={0.3} />
                <stop offset="1" stopColor={colour} stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={`${d} L${xOf(tip[0]).toFixed(1)},${box.y1} L${PAD_L},${box.y1} Z`} fill={`url(#${areaId})`} />
            <path d={d} fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={xOf(tip[0])} cy={s.y(tip[1])} r={5.5} fill={colour} stroke={COLORS.plot} strokeWidth={2} />
            {/* Stock panes show the end value once the line is drawn: a chip riding the drawing printed 2,53 under a
                headline saying 1,64 (viewer 2026-12-01). */}
            {p.tag === false || (tall && progress < 1) ? null : (
              <g transform={`translate(${xOf(tip[0]) + 12} ${s.y(tip[1]) - g.tipH / 2})`}>
                <rect x={0} y={0} width={PAD_R - 22} height={g.tipH} rx={5} fill="rgba(4, 6, 10, 0.86)" stroke={colour} strokeWidth={1} />
                <text x={(PAD_R - 22) / 2} y={g.tipH * 0.68} textAnchor="middle" fontFamily={FONTS.mono} fontSize={g.font.tip} fontWeight={700} fill={colour}>
                  {fmt(tip[1], p.unit)}
                </text>
              </g>
            )}
          </>
        ) : null}
      </g>
    );
  };

  // Axis: first and last session, plus the first session of each month in between — a month's label that would
  // touch its neighbour or the last session's is left out (the last session's always stays).
  // A multi-year series ('year') labels the first point of each year instead, and a quarterly one ('quarter') every
  // quarter the gap allows, as "Q3/26".
  const mode = xAxis ?? 'day';
  const tickLabel = (t: string) =>
    mode === 'year' ? t.slice(0, 4) : mode === 'quarter' ? `Q${Math.floor((Number(t.slice(5, 7)) - 1) / 3) + 1}/${t.slice(2, 4)}` : dm(t);
  const monthStarts = dates.filter((t, k) => k > 0 && k < n - 1 && t.slice(0, 7) !== dates[k - 1].slice(0, 7));
  const inner = mode === 'year'
    ? dates.filter((t, k) => k > 0 && t.slice(0, 4) !== dates[k - 1].slice(0, 4))
    : mode === 'quarter' ? dates.slice(1, -1) : monthStarts;
  // "Q4/23" is two glyphs wider than "3/8": a quarter label needs more room than a day's.
  const gap = mode === 'quarter' ? (tall ? 118 : 96) : TICK_GAP;
  const ticks: string[] = mode === 'year' ? [] : [dates[0]];
  for (const t of inner) {
    const prev = ticks[ticks.length - 1];
    if ((prev == null || xOf(t) - xOf(prev) >= gap) && (mode === 'year' || xOf(dates[n - 1]) - xOf(t) >= gap)) ticks.push(t);
  }
  if (mode !== 'year' && n > 1) ticks.push(dates[n - 1]);

  return (
    <Panel tint="rgba(2, 4, 8, 0.55)" box={g.box}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {pane(top, sTop, TOP, g.headerTop, drawTop, 'top')}
        {pane(bottom, sBot, BOTTOM, g.headerBottom, drawBottom, 'bottom')}
        {events.map((e) => {
          if (!dates.includes(e.t)) return null;
          const c = accentColor(e.accent ?? 'gold');
          const x = xOf(e.t);
          return (
            <g key={e.t} opacity={eventsIn}>
              <line x1={x} x2={x} y1={TOP.y0 - 8} y2={BOTTOM.y1} stroke={c} strokeWidth={1.4} strokeDasharray="5 5" opacity={0.8} />
              {/* In the empty band between the two panes: above the top pane it ran into that pane's header ("FTD 3/8"
                  over "ĐÓNG CỬA", 2026-10-06). */}
              {e.label ? (
                <text x={x > W * 0.6 ? x - 6 : x + 6} y={TOP.y1 + g.font.event + 7} textAnchor={x > W * 0.6 ? 'end' : 'start'} fontFamily={FONTS.mono} fontSize={g.font.event} fill={c}>
                  {e.label}
                </text>
              ) : null}
            </g>
          );
        })}
        {ticks.map((t) => (
          <text key={t} x={xOf(t)} y={g.axisY} textAnchor={mode === 'year' ? 'middle' : t === dates[0] ? 'start' : t === dates[n - 1] ? 'end' : 'middle'} fontFamily={FONTS.mono} fontSize={g.font.tick} fill={COLORS.faint}>
            {tickLabel(t)}
          </text>
        ))}
        {caption ? (
          <text x={W / 2} y={g.captionY} textAnchor="middle" fontFamily={FONTS.mono} fontSize={g.font.caption} fill={COLORS.inkMuted} letterSpacing={1.2}>
            {caption}
          </text>
        ) : null}
      </svg>
    </Panel>
  );
};
