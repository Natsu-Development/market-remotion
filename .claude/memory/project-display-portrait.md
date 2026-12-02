---
name: project-display-portrait
description: Since 2/12/2026 the Mac's main display is PORTRAIT 1080×1920 (was 1920×1080) — windows wider than 1080 at x>0 hang off the right edge
metadata:
  type: project
---
Measured 2026-12-02 12:21 (CGDisplayBounds, one display): 1080×1920 portrait; a vox peer (vox-video-economics-cb) reported it first. Until 1/12 it was 1920×1080 landscape (the Orca popup was clicked at screen 1019,419 on that layout).

**Why:** shoot_real.py opens FireAnt at 1080×900 at (0,31) and fb.py at 1080×958 at (0,31) — both still fit at x=0, but any window placed at x>0 or wider than 1080 runs off screen, and screen-coordinate clicks from older notes are stale.
**How to apply:** before the first FireAnt/Facebook step of a run, read the capture and use coordinates from it; if FireAnt photos look cropped or shots ABORT, check the display geometry first ([[project-market-review]], [[project-publish-video]]).
