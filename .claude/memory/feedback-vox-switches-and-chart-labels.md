---
name: feedback-vox-switches-and-chart-labels
description: Vox reels (user 31/10) — no dead air at scene switches (~0,8 s, camera glides right after the last word, photos already pinned) and no "ẢNH · FIREANT.VN" chip on charts
metadata:
  type: feedback
---

Vox-edition reels (V0Intro, V1Timing, the parts to come) switch scenes without a gap, and their FireAnt charts carry no
source chip.

**Why:** on part 1 the user asked "Fix some gap of each scene switch in this video and ensure it switch smoothly" — the
switches had 1,2 s of silence (2,5 s after the hook) plus an empty new board / a dark photo card sweeping in — and "Remove
the Fireant.vn on the chart not need label it" (2026-10-31).

**How to apply:**
- Set `sceneJoin: {leadIn: 0.1, tail: 0.6}` at the top of every vox reel's content before voicing (scripts/voiceover.mjs);
  no `holdTail` on a vox scene. Measured result on part 1: 0,76–0,82 s at every switch vs 0,33 s median inside scenes.
- The renderer side is in place for all vox reels: first stroke 0,1 s after the camera lands (plan.ts VPACE.afterLanding),
  photos pinned (src/paper.ts PinnedContext), label on the wall before arrival.
- Leave `source`/`sourceCorner` off every `image` visual of a vox reel (the chart caption strip stays).
- Check by measuring silences at the scene starts of the rendered mp4 (ffmpeg silencedetect −40 dB) and by frames at
  −0,7…+0,9 s around a few switches.

Related: [[project-vox-edition]], [[feedback-number-scenes-are-charts]].
