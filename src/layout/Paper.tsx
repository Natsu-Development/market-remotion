import React from 'react';
import {AbsoluteFill, random} from 'remotion';
import {PAPER} from '../paper';

/**
 * The sheet behind a whiteboard reel: flat warm paper (the Introduction film's #F5EBD7), a few fibres and a soft
 * vignette so a phone screen does not read it as a blank colour. Still on purpose — the motion of these reels is the
 * hand and what it draws, not the backdrop.
 */
export const Paper: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: PAPER.bg}}>
    <AbsoluteFill>
      {new Array(90).fill(0).map((_, k) => {
        const x = random(`fx-${k}`) * 1080;
        const y = random(`fy-${k}`) * 1920;
        const len = 6 + random(`fl-${k}`) * 18;
        const rot = random(`fr-${k}`) * 180;
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: len,
              height: 1.2,
              backgroundColor: PAPER.ink,
              opacity: 0.045 + random(`fo-${k}`) * 0.05,
              transform: `rotate(${rot}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
    <AbsoluteFill style={{backgroundImage: 'radial-gradient(90% 60% at 50% 45%, transparent 55%, rgba(120, 90, 40, 0.10) 100%)'}} />
  </AbsoluteFill>
);
