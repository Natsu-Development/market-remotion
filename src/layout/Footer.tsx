import React from 'react';
import {Img, staticFile, useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {HAND_FONT, PAPER, usePaper} from '../paper';
import {enter} from '../lib/anim';

/**
 * The channel's mark under the headline block: the logo in a small gold ring and the name beside
 * it, set in the display face rather than the chart mono so it reads as a signature, not a source
 * line (the user, 2026-10-01: "optimize its style"). Without a logo a gold dot holds the ring's
 * place. The outro carries the full card and the disclaimer, so the shell skips this there.
 * On paper the ring is an ink circle and the name is handwritten.
 */
export const Footer: React.FC<{text: string; logo?: string}> = ({text, logo}) => {
  const frame = useCurrentFrame();
  const paper = usePaper();
  const F = LAYOUT.footer;
  const mark = F.markSize;
  return (
    <div
      style={{
        position: 'absolute',
        left: F.x,
        top: F.baseline - mark + 4,
        height: mark,
        width: LAYOUT.headline.maxWidth,
        display: 'flex',
        alignItems: 'center',
        gap: F.gap,
        ...enter(frame, {delay: 18, duration: 22, rise: 8}),
      }}
    >
      <div
        style={{
          width: mark,
          height: mark,
          flex: 'none',
          borderRadius: '50%',
          border: paper ? `2px solid ${PAPER.ink}` : `1.5px solid ${COLORS.gold}B3`,
          boxShadow: paper ? 'none' : `0 0 14px ${COLORS.gold}33`,
          backgroundColor: paper ? PAPER.card : 'rgba(0, 0, 0, 0.45)',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {logo ? (
          <Img src={staticFile(logo)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        ) : (
          <div style={{width: 8, height: 8, borderRadius: '50%', backgroundColor: paper ? PAPER.red : COLORS.gold}} />
        )}
      </div>
      <div
        style={{
          fontFamily: paper ? HAND_FONT : FONTS.display,
          fontWeight: paper ? 400 : 700,
          fontSize: paper ? F.fontSize + 6 : F.fontSize,
          letterSpacing: paper ? 2 : F.letterSpacing,
          color: paper ? PAPER.ink : COLORS.inkSecondary,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: 1,
          paddingTop: 2,
        }}
      >
        {text}
      </div>
    </div>
  );
};
