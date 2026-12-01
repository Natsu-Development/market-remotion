---
name: feedback-number-scenes-are-charts
description: Every scene with numbers on screen is a marked chart photo (no riskReward/bars/list of numbers); labels never sit on candles; the chart fills the frame at the right ratio
metadata:
  node_type: memory
  type: feedback
  originSessionId: 39bddc00-661f-42f5-a618-65c0622a8e8a
  modified: 2026-09-28T07:51:31.323Z
---

On 2026-09-28 the user rejected the Channel v4 preview. Their words: "the scenes with number must have chart not the column with number, the text is overlap the chart, the image ratio of the chart on the frame not suitable".

The fix they approved (re-rendered at their request):
- The riskReward scene and the action list both became FireAnt chart photos with marks.
- Image panels grew to LAYOUT.imagePanel, 1000×752.
- Each photo got a `crop` at the panel's 1.42 ratio, which removes FireAnt/terminal UI.
- `masks` hide the leftover legends.
- Labels sit on dark plates in empty areas.

**Why:** a chart with marks shows where the numbers come from. Bars or lists of numbers read like a slide. UI text and bare labels over candles look broken on a phone.

**How to apply:**
- Put every number on screen onto a chart: arrows for ratios, labels pinned to price levels for actions.
- Crop and mask every screenshot.
- After rendering, check the frame for every beat.
- Take the user's `voice.lexicon` edits as their decision. They set MACD → "em a cê đi" over the measured "em a xê đê".

Related: [[feedback-photos-over-drawn-charts]], [[reference-vox-director]], [[feedback-review-artifact]].

Update (2026-09-28, later that day): the user also asked for:
- no label cut by the panel border, even mid-zoom (labels now clamp inside the camera frame)
- photos taken with the browser at full screen, so the chart is clearer
- a re-render with the latest data

At 1080×1810 the chart was too tall for the landscape panel, so I captured at 1080×900. That gives the full-width ~925 px chart. The user had not reacted to that choice yet.
