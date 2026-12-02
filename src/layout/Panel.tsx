import React from 'react';
import {useCurrentFrame} from 'remotion';
import {COLORS, LAYOUT} from '../theme';
import {PAPER, usePaper, usePinned} from '../paper';
import {enter} from '../lib/anim';

/** The card every visual lives in. Fixed geometry, so scenes share a baseline. */
type Box = {x: number; y: number; width: number; height: number; radius: number};

/**
 * `box` overrides the geometry — photo panels use LAYOUT.imagePanel. On paper the card is a sheet pinned to the board:
 * an ink border, a hard offset shadow and a strip of tape over its top edge (a chart photo keeps its own dark tint
 * inside the border).
 */
export const Panel: React.FC<{children: React.ReactNode; tint?: string; box?: Box}> = ({children, tint, box = LAYOUT.panel}) => {
  const frame = useCurrentFrame();
  const paper = usePaper();
  // a card pinned on the vox wall is simply there (src/paper.ts PinnedContext)
  const rise = usePinned() ? {opacity: 1, transform: ''} : enter(frame, {delay: 2, duration: 22, rise: 18});

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          borderRadius: paper ? 10 : box.radius,
          backgroundColor: paper ? (tint && tint !== 'rgba(255, 255, 255, 0.04)' ? tint : PAPER.card) : tint ?? COLORS.panelFill,
          border: paper ? `2.5px solid ${PAPER.ink}` : `1px solid ${COLORS.panelStroke}`,
          boxShadow: paper ? `6px 8px 0 ${PAPER.shadow}` : undefined,
          overflow: 'hidden',
          ...rise,
        }}
      >
        {children}
      </div>
      {paper ? (
        <div
          style={{
            position: 'absolute',
            left: box.x + box.width / 2 - 62,
            top: box.y - 13,
            width: 124,
            height: 26,
            backgroundColor: 'rgba(255, 226, 140, 0.82)',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.12)',
            opacity: rise.opacity,
            transform: `${rise.transform} rotate(-3deg)`,
          }}
        />
      ) : null}
    </>
  );
};
