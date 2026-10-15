import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {fitText} from '@remotion/layout-utils';
import {FONTS} from '../fonts';
import {accentColor, COLORS, LAYOUT} from '../theme';
import {HAND_FONT, PAPER, accentOnPaper, usePaper} from '../paper';
import type {Beat, Scene} from '../types';
import {easeInOut, easeOut} from '../lib/anim';

/**
 * Where Be Vietnam Pro puts its baseline inside a `line-height: 1` box.
 * Anchoring on the baseline rather than the box keeps every headline on the
 * same optical line even when auto-fit changes the size between scenes.
 */
const BASELINE_RATIO = 0.8585;
/** Patrick Hand's baseline in the same box (its ascenders run taller than the cap of Be Vietnam Pro). */
const HAND_BASELINE_RATIO = 0.8;
const WEIGHT = 800;
const CROSSFADE = 9;

const fittedSize = (text: string, cap: number, paper: boolean) => {
  const {fontSize} = fitText({
    text,
    withinWidth: LAYOUT.headline.maxWidth,
    fontFamily: paper ? HAND_FONT : FONTS.display,
    fontWeight: paper ? 400 : WEIGHT,
    textTransform: paper ? 'none' : 'uppercase',
  });
  return Math.min(fontSize, cap);
};

const Line: React.FC<{
  text: string;
  baseline: number;
  color: string;
  opacity: number;
  shift: number;
  cap: number;
  align: 'left' | 'center';
  paper: boolean;
  /** Paper only: the yellow marker swept under the words (the `gold` accent on paper). */
  highlight?: boolean;
}> = ({text, baseline, color, opacity, shift, cap, align, paper, highlight}) => {
  const fontSize = fittedSize(text, cap, paper);
  return (
    <div
      style={{
        position: 'absolute',
        left: LAYOUT.headline.x,
        top: baseline - fontSize * (paper ? HAND_BASELINE_RATIO : BASELINE_RATIO),
        width: LAYOUT.headline.maxWidth,
        fontFamily: paper ? HAND_FONT : FONTS.display,
        fontWeight: paper ? 400 : WEIGHT,
        fontSize,
        lineHeight: 1,
        color,
        letterSpacing: paper ? 0 : -0.5,
        textTransform: paper ? 'none' : 'uppercase',
        whiteSpace: 'nowrap',
        textAlign: align,
        opacity,
        transform: `translateY(${shift}px)`,
      }}
    >
      {highlight ? (
        <span style={{background: `linear-gradient(transparent 16%, ${PAPER.yellow} 16%, ${PAPER.yellow} 90%, transparent 90%)`, padding: '0 10px', marginLeft: -10}}>{text}</span>
      ) : text}
    </div>
  );
};

/**
 * The claim under the panel. A scene holds several beats; the panel stays put
 * while the headline escalates, which is what gives the reel its rhythm.
 * On paper (src/paper.ts) the lines are handwritten ink, the second one in the marker its accent maps to.
 */
export const Headline: React.FC<{beats: Beat[]; override?: Scene['headline']}> = ({
  beats,
  override,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const paper = usePaper();
  const y1 = override?.line1Baseline ?? LAYOUT.headline.line1Baseline;
  const y2 = override?.line2Baseline ?? LAYOUT.headline.line2Baseline;
  const cap = override?.maxFontSize ?? LAYOUT.headline.fontSize;
  const align = override?.align ?? 'left';

  return (
    <>
      {beats.map((beat, k) => {
        const start = Math.round(beat.at * fps);
        const next = beats[k + 1] ? Math.round(beats[k + 1].at * fps) : Infinity;
        // Nothing to draw outside this beat's window (plus its fade tails).
        if (frame < start - 1 || frame > next + CROSSFADE) return null;

        const isFirst = k === 0;
        const inDur = isFirst ? 18 : CROSSFADE;
        const fadeIn = interpolate(frame, [start, start + inDur], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: easeOut,
        });
        const fadeOut =
          next === Infinity
            ? 1
            : interpolate(frame, [next, next + CROSSFADE], [1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: easeInOut,
              });
        const opacity = fadeIn * fadeOut;
        if (opacity <= 0.001) return null;

        // First beat rises in; later beats swap with a smaller lift so the
        // eye reads it as the same slot updating, not a new element.
        const rise = isFirst ? 22 : 12;
        const shift = (1 - fadeIn) * rise - (1 - fadeOut) * rise * 0.5;
        const lagIn = interpolate(frame, [start + (isFirst ? 8 : 2), start + inDur + 8], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: easeOut,
        });
        const accent = paper ? accentOnPaper(beat.accent) : null;

        return (
          <React.Fragment key={k}>
            <Line
              text={beat.line1}
              baseline={y1}
              color={paper ? PAPER.ink : COLORS.white}
              opacity={opacity}
              shift={shift}
              cap={cap}
              align={align}
              paper={paper}
            />
            {beat.line2 ? (
              <Line
                text={beat.line2}
                baseline={y2}
                color={accent ? accent.color : accentColor(beat.accent ?? 'gold')}
                opacity={lagIn * fadeOut}
                shift={(1 - lagIn) * rise - (1 - fadeOut) * rise * 0.5}
                cap={cap}
                align={align}
                paper={paper}
                highlight={accent?.highlight}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </>
  );
};
