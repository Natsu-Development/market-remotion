import React from 'react';
import {Composition} from 'remotion';
import {Reel, totalFrames} from './Reel';
import {VoxReel} from './vox/VoxReel';
import {CANVAS} from './theme';
import type {Reel as ReelContent} from './types';
import channel from '../content/channel.json';
import reviewDaily from '../content/review-daily.json';
import reviewWeekly from '../content/review-weekly.json';
import stockVideo from '../content/stock-video.json';
// trading-system series (branch trading-system, content/system/series.json): one reel per concept of Minervini's system.
import intro from '../content/intro.json';
// part 2 since 2026-10-14: the old parts 2–4 (stages, template, leaders) merged into "Bộ lọc cổ phiếu"
import filter from '../content/filter.json';
import vcp from '../content/vcp.json';
import pivot from '../content/pivot.json';
import stoploss from '../content/stoploss.json';
import selling from '../content/selling.json';
import timing from '../content/timing.json';
// the boards of the chain's vox edition (content/wb-*.json, first written for the paper edition of 2026-10-15)
import wbIntro from '../content/wb-intro.json';
import wbIntroC11 from '../content/wb-intro-c11.json';
import wbTiming from '../content/wb-timing.json';
import wbFilter from '../content/wb-filter.json';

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
  // stock-video skill (.claude/skills/stock-video/): one stock, technical + fundamental — the latest edition, rebuilt by
  // scripts/stock/scaffold.mjs (user 2026-11-30, first edition VCB).
  {id: 'StockVideo', content: stockVideo as unknown as ReelContent},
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
  // the whiteboard edition W0–W6 (paper boards, Open Peeps) was retired 2026-11-17 with its cast (user: the new
  // "Thế giới Chứng Vịt" cast replaces the old characters and their code); its videos were deleted 23/10, and
  // content/wb-vcp|pivot|stoploss|selling.json stay as the drafts of parts 3–6 for the vox edition
  // the vox edition (branch whiteboard-vox, user 2026-10-22): the same reel on one wall, drawn stroke by stroke by a hand
  // that follows the ink (src/vox/), the Chứng Vịt cast (src/vox/rig, 2026-11-17), captions, a new template
  {id: 'V0Intro', content: wbIntro as unknown as ReelContent},
  // the same intro in a second designed voice ("Nam trẻ, giọng vừa · giọng 1"), for the user to compare
  {id: 'V0IntroC11', content: wbIntroC11 as unknown as ReelContent},
  {id: 'V1Timing', content: wbTiming as unknown as ReelContent},
  // part 2 on the latest session (user 2026-11-08: "do for me the part 2, mapping to the latest market today"):
  // content/wb-filter.json is now the vox part's (the paper W2Filter of 16/10 is in git, 56d0930)
  {id: 'V2Filter', content: wbFilter as unknown as ReelContent},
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
