import React from 'react';
import type {Visual} from '../types';
import {Outro} from './Outro';
import {ImagePanel} from './ImagePanel';
import {LineChart} from './LineChart';
import {Movers} from './Movers';
import {FilterBoard} from './FilterBoard';
import {Scorecard} from './Scorecard';
import {WyckoffCycle} from './WyckoffCycle';
import {FootballField} from './FootballField';
import {Waterfall} from './Waterfall';
import {SeriesMap} from './SeriesMap';
import {Whiteboard} from './Whiteboard';

/**
 * Content picks a visual by name. Adding a new panel type means adding a
 * variant to `Visual` and one branch here — nothing else in the reel changes.
 */
export const renderVisual = (
  visual: Visual,
  beatIndex: number,
  extras: {disclaimer?: string; footnoteY?: number; beatFrame?: number; beatStarts?: number[]},
): React.ReactNode => {
  switch (visual.type) {
    case 'image':
      return <ImagePanel {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'lines':
      return <LineChart {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'movers':
      return <Movers {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'board':
      return <FilterBoard {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'scorecard':
      return <Scorecard {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    // stock-video's drawn panels (2026-12-02): the Wyckoff cycle overview, the valuation football field, the income/cash bridge.
    case 'wyckoff':
      return <WyckoffCycle {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'football':
      return <FootballField {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'waterfall':
      return <Waterfall {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'series':
      return <SeriesMap {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'whiteboard':
      return <Whiteboard {...visual} beatIndex={beatIndex} beatFrame={extras.beatFrame ?? 0} beatStarts={extras.beatStarts ?? [0]} />;
    case 'outro':
      return (
        <Outro
          {...visual}
          beatIndex={beatIndex}
          disclaimer={extras.disclaimer}
          footnoteY={extras.footnoteY}
        />
      );
  }
};
