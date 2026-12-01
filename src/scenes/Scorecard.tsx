import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {accentColor, COLORS, LAYOUT} from '../theme';
import {easeOut, ramp} from '../lib/anim';
import type {ScoreRow, Visual} from '../types';

const W = LAYOUT.panel.width;
const H = LAYOUT.panel.height;
const PAD = 26;
const TITLE_Y = 50;
const ROWS_TOP = 74;
const CAPTION_Y = H - 16;
/** The rows share what is left between the title and the caption: seven CANSLIM rows at ~62 px. */
const ROWS_BOTTOM = H - 40;
const BADGE = 44;
const CHIP_W = 150;
const DIMMED = 0.3;

const VERDICT: Record<ScoreRow['verdict'], {label: string; colour: string}> = {
  pass: {label: 'ĐẠT', colour: accentColor('up')},
  warn: {label: 'LƯU Ý', colour: accentColor('gold')},
  fail: {label: 'CHƯA ĐẠT', colour: accentColor('down')},
  na: {label: 'CHƯA ĐỦ SỐ', colour: COLORS.faint},
};

type Props = Extract<Visual, {type: 'scorecard'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

/**
 * A checklist read off a fact pack, one row per criterion: letter, what it measures, the measured value, and the
 * verdict chip (stock-video's CANSLIM scene, 2026-11-30). Every value is a string the scaffold formats from fa.json, so
 * the panel never computes a number. Beat 1 deals the rows in, top-down; an `emphasis` entry lights its rows on its
 * beat and dims the others (the same focus language as the filter boards), `total` is the score plate in the title row.
 */
export const Scorecard: React.FC<Props> = ({caption, title, rows, total, emphasis = [], beatIndex, beatFrame}) => {
  const frame = useCurrentFrame();
  const n = Math.max(1, rows.length);
  const rowH = Math.min(68, (ROWS_BOTTOM - ROWS_TOP) / n);
  const lit = [...emphasis].filter((e) => e.beat <= beatIndex && (e.until == null || beatIndex <= e.until)).pop() ?? null;
  const litIn = lit ? (lit.beat === beatIndex ? ramp(beatFrame, 0, 14, easeOut) : 1) : 0;
  const totalIn = ramp(frame, 12 + n * 5, 30 + n * 5, easeOut);

  return (
    <Panel tint="rgba(2, 4, 8, 0.55)">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {title ? (
          <text x={PAD} y={TITLE_Y} fontFamily={FONTS.mono} fontSize={20} fill="rgba(255,255,255,0.6)" letterSpacing={1.6}>
            {title}
          </text>
        ) : null}
        {total ? (
          <g opacity={totalIn}>
            <rect x={W - PAD - 190} y={TITLE_Y - 27} width={190} height={36} rx={8} fill="rgba(4, 6, 10, 0.86)" stroke={COLORS.gold} strokeWidth={1.2} />
            <text x={W - PAD - 95} y={TITLE_Y - 3} textAnchor="middle" fontFamily={FONTS.mono} fontSize={19} fontWeight={700} fill={COLORS.gold}>
              {total}
            </text>
          </g>
        ) : null}
        {rows.map((r, k) => {
          const y = ROWS_TOP + k * rowH;
          const cy = y + rowH / 2;
          const inAt = ramp(frame, 8 + k * 5, 24 + k * 5, easeOut);
          const v = VERDICT[r.verdict] ?? VERDICT.na;
          const on = lit ? lit.keys.includes(r.key) : false;
          const opacity = inAt * (lit ? (on ? 1 : 1 - (1 - DIMMED) * litIn) : 1);
          return (
            <g key={r.key} opacity={opacity} transform={`translate(${(1 - inAt) * -18} 0)`}>
              {on ? (
                <rect x={PAD - 10} y={y + 3} width={W - PAD * 2 + 20} height={rowH - 6} rx={10} fill={v.colour} fillOpacity={0.1 * litIn} stroke={v.colour} strokeOpacity={0.55 * litIn} strokeWidth={1.4} />
              ) : null}
              <rect x={PAD} y={cy - BADGE / 2} width={BADGE} height={BADGE} rx={9} fill="rgba(4, 6, 10, 0.9)" stroke={v.colour} strokeWidth={2} />
              <text x={PAD + BADGE / 2} y={cy + 9} textAnchor="middle" fontFamily={FONTS.display} fontWeight={800} fontSize={26} fill={v.colour}>
                {r.key}
              </text>
              <text x={PAD + BADGE + 18} y={cy - 5} fontFamily={FONTS.text} fontWeight={700} fontSize={24} fill={COLORS.white}>
                {r.label}
              </text>
              <text x={PAD + BADGE + 18} y={cy + 22} fontFamily={FONTS.mono} fontSize={19} fill={COLORS.inkSecondary}>
                {r.value}
              </text>
              <rect x={W - PAD - CHIP_W} y={cy - 17} width={CHIP_W} height={34} rx={17} fill={v.colour} fillOpacity={r.verdict === 'na' ? 0.08 : 0.16} stroke={v.colour} strokeWidth={1.2} />
              <text x={W - PAD - CHIP_W / 2} y={cy + 6} textAnchor="middle" fontFamily={FONTS.mono} fontWeight={700} fontSize={16} fill={v.colour} letterSpacing={1}>
                {v.label}
              </text>
            </g>
          );
        })}
        {caption ? (
          <text x={W / 2} y={CAPTION_Y} textAnchor="middle" fontFamily={FONTS.mono} fontSize={15} fill={COLORS.inkMuted} letterSpacing={1.1}>
            {caption}
          </text>
        ) : null}
      </svg>
    </Panel>
  );
};
