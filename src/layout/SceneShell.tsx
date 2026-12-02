import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Background} from './Background';
import {Paper} from './Paper';
import {usePaper} from '../paper';
import {Eyebrow} from './Eyebrow';
import {Headline} from './Headline';
import {Ticker, fmtMonth, type Market} from './Ticker';
import {Footer} from './Footer';
import {sceneFade} from '../lib/anim';
import {CANDLES, SERIES_META} from '../lib/series';
import type {Beat, Reel, Scene} from '../types';

/** Market context off the price series, with the reel free to override the labels. */
export const marketOf = (reel: Pick<Reel, 'ticker'>): Market | null => {
  if (reel.ticker === false) return null;
  const last = CANDLES[CANDLES.length - 1];
  const prev = CANDLES[CANDLES.length - 2] ?? last;
  return {
    symbol: reel.ticker?.symbol ?? 'VN-INDEX',
    timeframe: reel.ticker?.timeframe ?? '1M',
    last: reel.ticker?.last ?? last.c,
    prev: reel.ticker?.prev ?? prev.c,
    asOf: reel.ticker?.asOf ?? last.t,
  };
};

export const footerOf = (reel: Pick<Reel, 'footer'>): string | null => {
  if (reel.footer === false) return null;
  if (reel.footer) return reel.footer;
  const asOf = fmtMonth(CANDLES[CANDLES.length - 1].t);
  // A reconstruction is not a source; only real data gets named.
  // Keep it under ~62 characters: the footer is 20px mono across 880px and does not wrap.
  // Sources only: the "not investment advice" line lives once, under the outro (user, 2026-09-28).
  const src = SERIES_META.reconstructed ? 'Dữ liệu' : `Nguồn: ${SERIES_META.sourceLabel} ·`;
  return `${src} tới ${asOf}`;
};

/** Which beat is on screen right now. Visuals key their state off this. */
export const activeBeatIndex = (beats: Beat[], frame: number, fps: number): number => {
  let idx = 0;
  for (let k = 0; k < beats.length; k++) {
    if (frame >= Math.round(beats[k].at * fps)) idx = k;
  }
  return idx;
};

/**
 * Every scene is the same three-part frame: eyebrow up top, panel in the
 * middle, headline below. Only the panel's contents change — that consistency
 * is most of why the reel reads as one piece.
 */
export const SceneShell: React.FC<{
  scene: Scene;
  reel: Pick<Reel, 'ticker' | 'footer' | 'logo'>;
  durationInFrames: number;
  children: React.ReactNode;
}> = ({scene, reel, durationInFrames, children}) => {
  const frame = useCurrentFrame();
  const paper = usePaper();
  const opacity = sceneFade(frame, durationInFrames);
  // a scene that names its own stock shows that stock's quote (scene.ticker, part 2 of the trading-system series)
  const market = marketOf(scene.ticker !== undefined ? {ticker: scene.ticker} : reel);
  // The outro carries the full disclaimer under its headline; no footer there.
  const footer = scene.visual.type === 'outro' ? null : footerOf(reel);

  // On paper the sheet, the ticker and the footer are one constant layer under every scene (Reel.tsx PaperChrome), so a
  // cut only fades the board, the eyebrow and the headline — the dark reels fade the whole frame to black.
  return (
    <AbsoluteFill style={{opacity}}>
      {paper ? null : <Background act={scene.act} />}
      {market && !paper ? <Ticker market={market} /> : null}
      {scene.eyebrow ? <Eyebrow label={scene.eyebrow} /> : null}
      {children}
      <Headline beats={scene.beats} override={scene.headline} />
      {footer && !paper ? <Footer text={footer} logo={reel.logo} /> : null}
    </AbsoluteFill>
  );
};

/**
 * The paper edition's constant layer: the sheet, the ticker and the footer of whichever scene is on, never fading, so
 * the cream never blinks to black between boards (the whiteboard Introduction keeps its paper; measured 16/10: every
 * boundary of the first renders went fully black for ~0.9 s). The ticker follows the scene (a part-2 board names its
 * own stock) with a plain cut.
 */
export const PaperChrome: React.FC<{
  reel: Pick<Reel, 'ticker' | 'footer' | 'logo'>;
  timeline: {scene: Scene; from: number; duration: number}[];
}> = ({reel, timeline}) => {
  const frame = useCurrentFrame();
  const cur = timeline.find((t) => frame >= t.from && frame < t.from + t.duration) ?? timeline[timeline.length - 1];
  if (!cur) return <Paper />;
  const market = marketOf(cur.scene.ticker !== undefined ? {ticker: cur.scene.ticker} : reel);
  const footer = cur.scene.visual.type === 'outro' ? null : footerOf(reel);
  return (
    <>
      <Paper />
      {market ? <Ticker market={market} /> : null}
      {footer ? <Footer text={footer} logo={reel.logo} /> : null}
    </>
  );
};
