import React from 'react';
import {Composition} from 'remotion';
import {Reel, totalFrames} from './Reel';
import {CANVAS} from './theme';
import type {Reel as ReelContent} from './types';
import channel from '../content/channel.json';
import reviewDaily from '../content/review-daily.json';
import reviewWeekly from '../content/review-weekly.json';
// trading-system series (branch trading-system, content/system/series.json): one reel per concept of Minervini's system.
import intro from '../content/intro.json';
import stages from '../content/stages.json';
import template from '../content/template.json';
import leaders from '../content/leaders.json';
import vcp from '../content/vcp.json';
import pivot from '../content/pivot.json';
import stoploss from '../content/stoploss.json';
import selling from '../content/selling.json';
import timing from '../content/timing.json';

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
  // trading-system series — "Hệ thống Minervini", parts 1–8 (user 2026-10-07: "a chain of the video relate to the trading
  // system of Minervini. Each part is the one concept and individual video").
  // the opener, part 0 (user 2026-10-08): why a trading system, then Minervini's — the four questions the parts answer.
  {id: 'M0Intro', content: intro as unknown as ReelContent},
  {id: 'M1Stages', content: stages as unknown as ReelContent},
  {id: 'M2Template', content: template as unknown as ReelContent},
  {id: 'M3Leaders', content: leaders as unknown as ReelContent},
  {id: 'M4VCP', content: vcp as unknown as ReelContent},
  {id: 'M5Pivot', content: pivot as unknown as ReelContent},
  {id: 'M6StopLoss', content: stoploss as unknown as ReelContent},
  {id: 'M7Selling', content: selling as unknown as ReelContent},
  {id: 'M8Timing', content: timing as unknown as ReelContent},
];

export const RemotionRoot: React.FC = () => (
  <>
    {REELS.map(({id, content}) => (
      <Composition
        key={id}
        id={id}
        component={Reel}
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
