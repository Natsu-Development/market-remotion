import React, {useId} from 'react';
import {useCurrentFrame} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {easeOut, ramp} from '../lib/anim';
import {monoWidth, sansWidth, wrapSans} from '../lib/textWidth';
import type {FootballRow, Visual} from '../types';

/**
 * Valuation by method on one axis — the banker's "football field" (stock-video FA, 2026-12-02). One row per method: its
 * name (and its weight in the blend, small) in the left column, its range as a bar on the shared axis — a model solid, a
 * peer multiple a ring, the stock's own history hatched — the range's ends printed at the bar's ends and the model's base
 * case as a tick with its figure above. The blend of the models is a translucent gold band through every row, named under
 * them; the price is a coral line through every row, named at the top. Every printed figure is a display string from the
 * scaffold: the panel only places them.
 */

const BOX = LAYOUT.imagePanel;
const W = BOX.width;
const H = BOX.height;
const TITLE_Y = 46;
const PRICE_Y = 60;
const PRICE_H = 38;
const ROWS_TOP = 112;
const ROWS_BOTTOM = 600;
const BLEND_Y = 612;
const BLEND_H = 36;
const AXIS_Y = 664;
const TICK_Y = 694;
const CAPTION_Y = 740;
const LABEL_X = 26;
const LABEL_W = 290;
/** The axis line runs X0..X1; min..max map inside it, leaving room for a range's end figure past the bar at either end. */
const X0 = 318;
const X1 = 974;
const IN_L = 70;
const IN_R = 88;
const BAR = 30;
const HALO = 'rgba(4, 6, 10, 0.92)';
const halo = {stroke: HALO, strokeWidth: 6, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const};

type Props = Extract<Visual, {type: 'football'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

/** The row's label in one or two lines at the largest size that fits the column, with room for the weight. */
const labelLines = (r: FootballRow) => {
  const wW = r.weight ? monoWidth(r.weight, 20) + 10 : 0;
  for (const size of [26, 24, 22]) {
    const lines = wrapSans(r.label, size, LABEL_W, 2, 600);
    if (!lines) continue;
    const last = sansWidth(lines[lines.length - 1], size, 600);
    if (!r.weight || last + wW <= LABEL_W) return {size, lines, weightLine: lines.length - 1, weightX: last + 10};
    if (lines.length < 2) return {size, lines, weightLine: 1, weightX: 0};
  }
  return {size: 22, lines: [r.label], weightLine: r.weight ? 1 : 0, weightX: 0};
};

export const FootballField: React.FC<Props> = ({caption, title, unit, min, max, ticks = [], price, rows, blend, beatIndex, beatFrame}) => {
  const frame = useCurrentFrame();
  // Unique per panel: an SVG pattern id is document-wide.
  const hatch = `ff-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const n = Math.max(1, rows.length);
  const rowH = Math.min(86, (ROWS_BOTTOM - ROWS_TOP) / n);
  const top = ROWS_TOP + ((ROWS_BOTTOM - ROWS_TOP) - rowH * n) / 2;
  const span = max - min || 1;
  const xOf = (v: number) => X0 + IN_L + ((Math.max(min, Math.min(max, v)) - min) / span) * (X1 - IN_R - X0 - IN_L);

  /** Frames since an item's beat began (beat 0 waits for the panel to rise in); −1 before it. */
  const since = (beat: number, order = 0) => {
    if (beatIndex < beat) return -1;
    if (beatIndex > beat) return 999;
    return (beat === 0 ? frame - 10 : beatFrame) - order * 5;
  };
  const order = new Map<string, number>();
  const seen = new Map<number, number>();
  for (const r of rows) {
    const k = seen.get(r.beat) ?? 0;
    order.set(r.key, k);
    seen.set(r.beat, k + 1);
  }
  const axisIn = ramp(frame, 6, 22, easeOut);
  const px = xOf(price.value);
  const priceLabel = `${price.label} · ${price.text}`;
  const priceW = monoWidth(priceLabel, 22) + 24;
  const priceX = Math.max(X0 - 20, Math.min(W - 12 - priceW, px - priceW / 2));
  const blendSince = blend ? since(blend.beat) : -1;
  // The band covers the rows (centred when there are few of them) and its name sits right under it.
  const bandTop = top - 8;
  const bandBottom = top + rowH * n + 6;
  const blendIn = blendSince < 0 ? 0 : ramp(blendSince, 0, 16, easeOut);

  return (
    <Panel tint="rgba(2, 4, 8, 0.55)" box={BOX}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <pattern id={hatch} patternUnits="userSpaceOnUse" width={10} height={10} patternTransform="rotate(45)">
            <rect width={10} height={10} fill={COLORS.signal} fillOpacity={0.12} />
            <line x1={0} y1={0} x2={0} y2={10} stroke={COLORS.signal} strokeWidth={4} strokeOpacity={0.85} />
          </pattern>
        </defs>
        {title ? (
          <text x={LABEL_X} y={TITLE_Y} fontFamily={FONTS.mono} fontSize={22} fill="rgba(255,255,255,0.6)" letterSpacing={1.4}>
            {title}
          </text>
        ) : null}
        <text x={W - 26} y={TITLE_Y} textAnchor="end" fontFamily={FONTS.mono} fontSize={20} fill={COLORS.inkMuted} letterSpacing={1}>
          {unit}
        </text>

        {/* The shared axis: gridlines through the rows, tick figures under the axis line. */}
        <g opacity={axisIn}>
          {ticks.map((t) => (
            <g key={`t-${t.value}`}>
              <line x1={xOf(t.value)} x2={xOf(t.value)} y1={ROWS_TOP - 4} y2={AXIS_Y} stroke={COLORS.hairline} strokeWidth={1.2} />
              <line x1={xOf(t.value)} x2={xOf(t.value)} y1={AXIS_Y} y2={AXIS_Y + 7} stroke={COLORS.faint} strokeWidth={1.4} />
              <text x={xOf(t.value)} y={TICK_Y} textAnchor="middle" fontFamily={FONTS.mono} fontSize={21} fill="rgba(255,255,255,0.5)">
                {t.text}
              </text>
            </g>
          ))}
          <line x1={X0} x2={X1} y1={AXIS_Y} y2={AXIS_Y} stroke={COLORS.faint} strokeWidth={1.4} />
        </g>

        {/* The blend: a translucent band through every row. */}
        {blend && blendIn > 0 ? (
          <g opacity={blendIn}>
            <rect x={xOf(blend.lo)} width={Math.max(2, xOf(blend.hi) - xOf(blend.lo))} y={bandTop} height={(bandBottom - bandTop) * blendIn} fill={COLORS.gold} fillOpacity={0.13} />
            {[blend.lo, blend.hi].map((v) => (
              <line key={v} x1={xOf(v)} x2={xOf(v)} y1={bandTop} y2={bandBottom} stroke={COLORS.gold} strokeOpacity={0.75} strokeWidth={2} strokeDasharray="7 6" />
            ))}
          </g>
        ) : null}

        {/* Rows: bars and names first, then the price line, then the figures over both (a halo keeps them readable). */}
        {(['bars', 'texts'] as const).map((layer) => (
          <g key={layer}>
            {layer === 'texts' ? <line x1={px} x2={px} y1={PRICE_Y + PRICE_H} y2={AXIS_Y} stroke={COLORS.down} strokeWidth={3} opacity={axisIn} /> : null}
            {rows.map((r, k) => {
          const s = since(r.beat, order.get(r.key) ?? 0);
          if (s < 0) return null;
          const cy = top + rowH * (k + 0.5);
          const inAt = ramp(s, 0, 14, easeOut);
          const grow = ramp(s, 4, 22, easeOut);
          const textIn = ramp(s, 14, 26, easeOut);
          const lab = labelLines(r);
          const lineH = lab.size + 6;
          const y0 = cy - ((lab.lines.length - 1) * lineH) / 2 + lab.size * 0.36;
          const xl = xOf(Math.min(r.lo, r.hi)), xh = xOf(Math.max(r.lo, r.hi));
          const xg = xl + (xh - xl) * grow;
          const one = Math.abs(xh - xl) < 1;
          // Range ends: outside the bar; inside it when the panel edge or the label column is in the way.
          const loW = monoWidth(r.loText, 24), hiW = monoWidth(r.hiText, 24);
          const hiOut = xh + 12 + hiW <= W - 10;
          const loOut = xl - 12 - loW >= X0 - 6;
          const peerX = r.base != null ? xOf(r.base) : null;
          if (layer === 'bars') return (
            <g key={r.key}>
              <g opacity={inAt} transform={`translate(${(1 - inAt) * -14} 0)`}>
                {lab.lines.map((l, j) => (
                  <text key={j} x={LABEL_X} y={y0 + j * lineH} fontFamily={FONTS.text} fontWeight={600} fontSize={lab.size} fill={COLORS.white}>
                    {l}
                  </text>
                ))}
                {r.weight ? (
                  <text x={LABEL_X + lab.weightX} y={y0 + lab.weightLine * lineH} fontFamily={FONTS.mono} fontWeight={700} fontSize={20} fill={COLORS.gold} fillOpacity={0.85}>
                    {r.weight}
                  </text>
                ) : null}
              </g>
              {r.kind === 'peer' ? (
                <g opacity={inAt}>
                  {!one ? <line x1={xl} x2={xg} y1={cy} y2={cy} stroke="rgba(255,255,255,0.7)" strokeWidth={3} strokeLinecap="round" /> : null}
                  {(one ? [xl] : peerX != null ? [peerX] : [xl, xh]).map((x, j) => (
                    <circle key={j} cx={x} cy={cy} r={11 * (0.5 + 0.5 * grow)} fill={COLORS.plot} stroke={COLORS.white} strokeWidth={3.2} opacity={j === 0 || grow > 0.95 ? 1 : 0} />
                  ))}
                </g>
              ) : (
                <rect x={xl} y={cy - BAR / 2} width={Math.max(3, xg - xl)} height={BAR} rx={6}
                  fill={r.kind === 'history' ? `url(#${hatch})` : COLORS.signal} fillOpacity={r.kind === 'history' ? 1 : 0.92}
                  stroke={COLORS.signal} strokeWidth={r.kind === 'history' ? 2 : 0} opacity={inAt} />
              )}
              {r.kind !== 'peer' && r.base != null && grow > 0.9 ? (
                <line x1={xOf(r.base)} x2={xOf(r.base)} y1={cy - BAR / 2 - 6} y2={cy + BAR / 2 + 6} stroke={COLORS.white} strokeWidth={3.5} strokeLinecap="round" opacity={textIn} />
              ) : null}
            </g>
          );
          return (
            <g key={r.key}>
              <g opacity={textIn}>
                {one ? (
                  <text x={xl + 18} y={cy + 8} fontFamily={FONTS.mono} fontWeight={700} fontSize={24} fill={COLORS.white} {...halo}>
                    {r.hiText}
                  </text>
                ) : (
                  <>
                    <text x={loOut ? xl - 12 : xl + 10} y={cy + 8} textAnchor={loOut ? 'end' : 'start'} fontFamily={FONTS.mono} fontWeight={700} fontSize={24} fill={COLORS.white} {...halo}>
                      {r.loText}
                    </text>
                    <text x={hiOut ? xh + 12 : xh - 10} y={cy + 8} textAnchor={hiOut ? 'start' : 'end'} fontFamily={FONTS.mono} fontWeight={700} fontSize={24} fill={COLORS.white} {...halo}>
                      {r.hiText}
                    </text>
                  </>
                )}
                {r.base != null && r.baseText && r.kind !== 'peer' ? (
                  <text x={xOf(r.base)} y={cy - BAR / 2 - 10} textAnchor="middle" fontFamily={FONTS.mono} fontWeight={700} fontSize={22} fill={COLORS.gold} {...halo}>
                    {r.baseText}
                  </text>
                ) : null}
                {r.kind === 'peer' && peerX != null && r.baseText && !one ? (
                  <text x={peerX} y={cy - 18} textAnchor="middle" fontFamily={FONTS.mono} fontWeight={700} fontSize={22} fill={COLORS.gold} {...halo}>
                    {r.baseText}
                  </text>
                ) : null}
              </g>
            </g>
          );
            })}
          </g>
        ))}

        {/* The blend's name, under the rows. */}
        {blend && blendIn > 0 ? (() => {
          const text = `${blend.label} · ${blend.loText}–${blend.hiText}`;
          const w = monoWidth(text, 22) + 24;
          const cx = (xOf(blend.lo) + xOf(blend.hi)) / 2;
          const x = Math.max(LABEL_X, Math.min(W - 12 - w, cx - w / 2));
          return (
            <g opacity={ramp(blendSince, 8, 22, easeOut)}>
              <rect x={x} y={Math.min(BLEND_Y, bandBottom + 8)} width={w} height={BLEND_H} rx={8} fill={COLORS.plot} fillOpacity={0.92} stroke={COLORS.gold} strokeOpacity={0.7} strokeWidth={1.4} />
              <text x={x + 12} y={Math.min(BLEND_Y, bandBottom + 8) + 25} fontFamily={FONTS.mono} fontWeight={700} fontSize={22} fill={COLORS.gold}>
                {text}
              </text>
            </g>
          );
        })() : null}

        {/* The price: a coral line through every row, named at the top. */}
        <g opacity={axisIn}>
          <rect x={priceX} y={PRICE_Y} width={priceW} height={PRICE_H} rx={8} fill={COLORS.plot} fillOpacity={0.94} stroke={COLORS.down} strokeWidth={1.6} />
          <text x={priceX + 12} y={PRICE_Y + 26} fontFamily={FONTS.mono} fontWeight={700} fontSize={22} fill={COLORS.down}>
            {priceLabel}
          </text>
        </g>

        {caption ? (
          <text x={W / 2} y={CAPTION_Y} textAnchor="middle" fontFamily={FONTS.mono} fontSize={18} fill={COLORS.inkMuted} letterSpacing={1.2}>
            {caption}
          </text>
        ) : null}
      </svg>
    </Panel>
  );
};
