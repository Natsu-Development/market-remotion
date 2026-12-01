import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {COLORS, CONTENT_WIDTH, LAYOUT} from '../theme';
import {enter, ramp} from '../lib/anim';

/**
 * The label's width in em at Be Vietnam Pro 600, upper case, from per-glyph classes — deterministic, so the size is the same
 * on every frame (a browser measurement can run before the font has loaded). Errs wide by 5%.
 */
const capsEm = (s: string) => {
  let em = 0;
  for (const ch of s.normalize('NFC')) {
    const bare = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (ch === ' ') em += 0.28;
    else if ('I.,:;·|!'.includes(bare)) em += 0.34;
    else if ('MW'.includes(bare)) em += 0.92;
    else if (/[0-9]/.test(bare)) em += 0.64;
    else em += 0.72;
  }
  return em * 1.05;
};

/**
 * Gold rule + wide-tracked label. The rule wipes in, the label follows. A label wider than the text column (the weekly's
 * "Danh sách các mã cần quan tâm trong tuần tới", 2026-10-25) shrinks, size and tracking together, until it fits.
 */
export const Eyebrow: React.FC<{label: string}> = ({label}) => {
  const frame = useCurrentFrame();
  const wipe = ramp(frame, 4, 22);
  const text = label.toUpperCase();
  const {fontSize, letterSpacing} = LAYOUT.eyebrow;
  const natural = capsEm(text) * fontSize + letterSpacing * text.length;
  const k = Math.min(1, CONTENT_WIDTH / Math.max(1, natural));

  return (
    <>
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
      <div
        style={{
          position: 'absolute',
          left: LAYOUT.eyebrow.x,
          top: LAYOUT.eyebrow.baseline - fontSize * k,
          fontFamily: FONTS.text,
          fontSize: fontSize * k,
          fontWeight: 600,
          letterSpacing: letterSpacing * k,
          color: COLORS.muted,
          whiteSpace: 'nowrap',
          ...enter(frame, {delay: 8, duration: 20, rise: 14}),
        }}
      >
        {text}
      </div>
    </>
  );
};
