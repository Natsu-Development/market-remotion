import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {HAND_FONT, PAPER, usePaper} from '../paper';
import {enter, ramp} from '../lib/anim';

/** Gold rule + wide-tracked label. The rule wipes in, the label follows. On paper: a red pen stroke and blue handwriting. */
export const Eyebrow: React.FC<{label: string}> = ({label}) => {
  const frame = useCurrentFrame();
  const paper = usePaper();
  const wipe = ramp(frame, 4, 22);

  return (
    <>
      {paper ? (
        <svg style={{position: 'absolute', left: LAYOUT.rule.x, top: LAYOUT.rule.y - 4, overflow: 'visible'}} width={LAYOUT.rule.width + 8} height={12}>
          <path d="M2 8 Q16 2 30 6 T60 4" fill="none" stroke={PAPER.red} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - wipe} />
        </svg>
      ) : (
        <div
          style={{
            position: 'absolute',
            left: LAYOUT.rule.x,
            top: LAYOUT.rule.y,
            width: LAYOUT.rule.width * wipe,
            height: LAYOUT.rule.height,
            backgroundColor: COLORS.gold,
          }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.eyebrow.x,
          top: LAYOUT.eyebrow.baseline - LAYOUT.eyebrow.fontSize,
          fontFamily: paper ? HAND_FONT : FONTS.text,
          fontSize: paper ? LAYOUT.eyebrow.fontSize + 2 : LAYOUT.eyebrow.fontSize,
          fontWeight: paper ? 400 : 600,
          letterSpacing: paper ? 2.4 : LAYOUT.eyebrow.letterSpacing,
          color: paper ? PAPER.blue : COLORS.muted,
          whiteSpace: 'nowrap',
          ...enter(frame, {delay: 8, duration: 20, rise: 14}),
        }}
      >
        {label.toUpperCase()}
      </div>
    </>
  );
};
