import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {easeOut, ramp} from '../lib/anim';
import {monoWidth, sansWidth, wrapSans} from '../lib/textWidth';
import type {Visual, WaterfallStep} from '../types';

/**
 * A bridge from one total to the next (stock-video FA, 2026-12-02): a bank's operating income → costs → pre-provision
 * profit → provisions → pre-tax profit, or a company's cash. Left to right, a `total` is a bar from zero, an `add` rises
 * from the running total (COLORS.up), a `sub` falls from it (COLORS.down); thin dashed connectors carry the level from one
 * bar to the next. The step's figure sits above its bar with its note under it (growth, small), its name under the axis
 * in up to two lines. A sub's magnitude is |value|, whichever sign the scaffold gives it; every printed figure is the
 * step's display string.
 */

const BOX = LAYOUT.imagePanel;
const W = BOX.width;
const H = BOX.height;
const TITLE_Y = 46;
const PAD = 26;
const PLOT_TOP = 168;
const PLOT_BOTTOM = 556;
const LABEL_Y = 598;
const CAPTION_Y = 740;
const VALUE = 26;
const NOTE = 21;

type Props = Extract<Visual, {type: 'waterfall'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

/** Words packed into lines of at most `maxW` (a single word wider than that keeps its own line, squeezed when drawn). */
const greedy = (text: string, size: number, maxW: number) => {
  const out: string[] = [];
  for (const w of text.trim().split(/\s+/)) {
    const last = out[out.length - 1];
    if (last && sansWidth(`${last} ${w}`, size, 600) <= maxW) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
};

/** Each step's bar as [from, to] levels, and the running level after it. */
const levelsOf = (steps: WaterfallStep[]) => {
  let level = 0;
  return steps.map((s) => {
    const v = Math.abs(s.value);
    const from = s.kind === 'total' ? 0 : level;
    const to = s.kind === 'total' ? s.value : s.kind === 'add' ? level + v : level - v;
    level = to;
    return {from, to};
  });
};

export const Waterfall: React.FC<Props> = ({caption, title, unit, steps, beatIndex, beatFrame}) => {
  const frame = useCurrentFrame();
  const n = Math.max(1, steps.length);
  const slot = (W - PAD * 2) / n;
  const barW = Math.min(132, slot * 0.58);
  const lv = levelsOf(steps);
  const all = [0, ...lv.flatMap((l) => [l.from, l.to])];
  const lo = Math.min(...all), hi = Math.max(...all);
  const yOf = (v: number) => PLOT_BOTTOM - ((v - lo) / (hi - lo || 1)) * (PLOT_BOTTOM - PLOT_TOP);
  const cx = (k: number) => PAD + slot * (k + 0.5);

  // One type size for every name: the largest at which each fits its slot in two lines — three on a crowded bridge
  // (seven steps), and past that the widest line is squeezed to the slot (textLength) rather than run into its neighbour.
  const labelW = slot - 14;
  let size = 18;
  let lines: string[][] = steps.map((s) => wrapSans(s.label, 18, labelW, 3, 600) ?? greedy(s.label, 18, labelW));
  const tries: [number, number][] = [[26, 2], [24, 2], [22, 2], [20, 2], [22, 3], [20, 3]];
  for (const [sz, max] of tries) {
    const wrapped = steps.map((s) => wrapSans(s.label, sz, labelW, max, 600));
    if (wrapped.every((w) => w)) { size = sz; lines = wrapped as string[][]; break; }
  }
  // A figure wider than its slot steps down a size, the same for every bar.
  const valueSize = steps.every((s) => monoWidth(s.text, VALUE) <= slot - 8) ? VALUE : 22;

  const order = new Map<string, number>();
  const seen = new Map<number, number>();
  for (const s of steps) {
    const k = seen.get(s.beat) ?? 0;
    order.set(s.key, k);
    seen.set(s.beat, k + 1);
  }
  const since = (beat: number, k = 0) => {
    if (beatIndex < beat) return -1;
    if (beatIndex > beat) return 999;
    return (beat === 0 ? frame - 10 : beatFrame) - k * 6;
  };
  const axisIn = ramp(frame, 6, 22, easeOut);
  const zeroY = yOf(0);

  return (
    <Panel tint="rgba(2, 4, 8, 0.55)" box={BOX}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {title ? (
          <text x={PAD} y={TITLE_Y} fontFamily={FONTS.mono} fontSize={22} fill="rgba(255,255,255,0.6)" letterSpacing={1.4}>
            {title}
          </text>
        ) : null}
        <text x={W - PAD} y={TITLE_Y} textAnchor="end" fontFamily={FONTS.mono} fontSize={20} fill={COLORS.inkMuted} letterSpacing={1}>
          {unit}
        </text>
        <line x1={PAD} x2={W - PAD} y1={zeroY} y2={zeroY} stroke={COLORS.faint} strokeWidth={1.4} opacity={axisIn} />

        {steps.map((s, k) => {
          const t = since(s.beat, order.get(s.key) ?? 0);
          if (t < 0) return null;
          const {from, to} = lv[k];
          const grow = ramp(t, 0, 18, easeOut);
          const textIn = ramp(t, 10, 24, easeOut);
          const cur = from + (to - from) * grow;
          const yA = yOf(from), yB = yOf(cur);
          const yTop = Math.min(yOf(from), yOf(to));
          const colour = s.kind === 'total' ? COLORS.signal : s.kind === 'add' ? COLORS.up : COLORS.down;
          const x = cx(k) - barW / 2;
          const next = k + 1 < steps.length ? k + 1 : null;
          const nextIn = next != null ? since(steps[next].beat, order.get(steps[next].key) ?? 0) : -1;
          const link = ramp(t, 16, 28, easeOut);
          const lineH = size + 5;
          return (
            <g key={s.key}>
              <rect x={x} y={Math.min(yA, yB)} width={barW} height={Math.max(2, Math.abs(yB - yA))} rx={5} fill={colour} fillOpacity={s.kind === 'total' ? 0.92 : 0.95} />
              {/* The level this bar ends on, carried to the next bar once that one is on screen. */}
              {next != null && nextIn >= 0 ? (
                <line x1={x + barW} x2={x + barW + (slot - barW) * link} y1={yOf(to)} y2={yOf(to)} stroke="rgba(255,255,255,0.45)" strokeWidth={1.6} strokeDasharray="5 4" />
              ) : null}
              <g opacity={textIn}>
                <text x={cx(k)} y={yTop - (s.note ? 38 : 14)} textAnchor="middle" fontFamily={FONTS.mono} fontWeight={700} fontSize={valueSize} fill={COLORS.white}>
                  {s.text}
                </text>
                {s.note ? (
                  <text x={cx(k)} y={yTop - 12} textAnchor="middle" fontFamily={FONTS.mono} fontWeight={700} fontSize={NOTE} fill={COLORS.gold}>
                    {s.note}
                  </text>
                ) : null}
              </g>
              <g opacity={ramp(t, 0, 14, easeOut)}>
                {lines[k].map((l, j) => {
                  const squeeze = sansWidth(l, size, 600) > labelW ? {textLength: labelW, lengthAdjust: 'spacingAndGlyphs' as const} : {};
                  return (
                    <text key={j} x={cx(k)} y={LABEL_Y + j * lineH} textAnchor="middle" fontFamily={FONTS.text} fontWeight={600} fontSize={size} fill={COLORS.white} fillOpacity={0.9} {...squeeze}>
                      {l}
                    </text>
                  );
                })}
              </g>
            </g>
          );
        })}

        {caption ? (
          <text x={W / 2} y={CAPTION_Y} textAnchor="middle" fontFamily={FONTS.mono} fontSize={18} fill={COLORS.inkMuted} letterSpacing={1.2}>
            {caption}
          </text>
        ) : null}
      </svg>
    </Panel>
  );
};
