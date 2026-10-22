import React from 'react';
import {Composition} from 'remotion';
import {Reel, totalFrames} from './Reel';
import {VoxReel} from './vox/VoxReel';
import {CANVAS} from './theme';
import type {Reel as ReelContent} from './types';
import channel from '../content/channel.json';
import reviewDaily from '../content/review-daily.json';
import reviewWeekly from '../content/review-weekly.json';
// trading-system series (branch trading-system, content/system/series.json): one reel per concept of Minervini's system.
import intro from '../content/intro.json';
// part 2 since 2026-10-14: the old parts 2–4 (stages, template, leaders) merged into "Bộ lọc cổ phiếu"
import filter from '../content/filter.json';
import vcp from '../content/vcp.json';
import pivot from '../content/pivot.json';
import stoploss from '../content/stoploss.json';
import selling from '../content/selling.json';
import timing from '../content/timing.json';
// the paper (whiteboard) edition of the same chain (content/whiteboard/series.json, user 2026-10-15): style "paper",
// handwritten boards drawn by a hand (src/scenes/Whiteboard.tsx), FireAnt photos pinned where the numbers are real
import wbIntro from '../content/wb-intro.json';
import wbTiming from '../content/wb-timing.json';
import wbFilter from '../content/wb-filter.json';
import wbVcp from '../content/wb-vcp.json';
import wbPivot from '../content/wb-pivot.json';
import wbStoploss from '../content/wb-stoploss.json';
import wbSelling from '../content/wb-selling.json';

/**
 * One composition per content file. Duration is derived from each scene list,
 * so adding a scene or re-running the voiceover script re-times that reel
 * without touching any code.
 */
const REELS: {id: string; content: ReelContent}[] = [
  {id: 'Channel', content: channel as unknown as ReelContent},
  // market-review skill (.claude/skills/market-review/): the latest daily edition, rebuilt each session.
  {id: 'DailyReview', content: reviewDaily as unknown as ReelContent},
  // weekly-review skill (.claude/skills/weekly-review/): the latest weekly edition — first real one 2026-10-06 (the week
  // to Tuesday 6/10; the 28/9–2/10 test edition was removed that morning).
  {id: 'WeeklyReview', content: reviewWeekly as unknown as ReelContent},
  // trading-system series — "Hệ thống Minervini", parts 1–6 (user 2026-10-07: "a chain of the video relate to the trading
  // system of Minervini. Each part is the one concept and individual video"; 2026-10-14: parts 2–4 became one, M2Filter).
  // the opener, part 0 (user 2026-10-08): why a trading system, then Minervini's — the four questions the parts answer.
  {id: 'M0Intro', content: intro as unknown as ReelContent},
  {id: 'M2Filter', content: filter as unknown as ReelContent},
  {id: 'M4VCP', content: vcp as unknown as ReelContent},
  {id: 'M5Pivot', content: pivot as unknown as ReelContent},
  {id: 'M6StopLoss', content: stoploss as unknown as ReelContent},
  {id: 'M7Selling', content: selling as unknown as ReelContent},
  {id: 'M8Timing', content: timing as unknown as ReelContent},
  // whiteboard edition — W<n> follows the chain's order (0 opener, 1 timing … 6 selling)
  {id: 'W0Intro', content: wbIntro as unknown as ReelContent},
  {id: 'W1Timing', content: wbTiming as unknown as ReelContent},
  {id: 'W2Filter', content: wbFilter as unknown as ReelContent},
  {id: 'W3VCP', content: wbVcp as unknown as ReelContent},
  {id: 'W4Pivot', content: wbPivot as unknown as ReelContent},
  {id: 'W5StopLoss', content: wbStoploss as unknown as ReelContent},
  {id: 'W6Selling', content: wbSelling as unknown as ReelContent},
  // the vox edition (branch whiteboard-vox, user 2026-10-22): the same reel on one wall, drawn stroke by stroke by a hand
  // that follows the ink (src/vox/), Draw Things characters, captions, a new template — V<n> mirrors W<n>
  {id: 'V0Intro', content: wbIntro as unknown as ReelContent},
];

export const RemotionRoot: React.FC = () => (
  <>
    {REELS.map(({id, content}) => (
      <Composition
        key={id}
        id={id}
        component={id.startsWith('V') ? VoxReel : Reel}
        width={CANVAS.width}
        height={CANVAS.height}
        fps={CANVAS.fps}
        durationInFrames={1}
        defaultProps={{reel: content}}
        calculateMetadata={({props}) => ({
          durationInFrames: totalFrames(props.reel, CANVAS.fps),
        })}
      />
    ))}
  </>
);
