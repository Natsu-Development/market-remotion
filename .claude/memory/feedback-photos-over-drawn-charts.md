---
name: feedback-photos-over-drawn-charts
description: Candle and chart scenes must be photographs of the user's two pages (zionle terminal + FireAnt), read for context first; Remotion-drawn charts are a fallback only
metadata:
  type: feedback
---

For every reel the skill should visit BOTH pages for the symbol in question, read what they show
(the terminal's divergences, trendlines, signals; FireAnt's multi-year daily chart in the user's
own layout), and photograph the relevant candle/chart view into `image` panels. Drawing the chart
in Remotion (`candles`/`macd`/`rsi`) is only for what no page can show, such as 13-year monthly
oscillators or frequency statistics.

**Why:** The user said so on 2026-09-22: "go to 2 page fireant and zionle.io.vn to take the
insight, understand about the context and take a photo with relate content about the candle and
the chart instead let's the remotion render the chart". The pages carry the analysis they trust.

**How to apply:** SKILL.md section 1 (two-page routine) and 1d (`src:`/`source:` lines in the
brief). `fetch-market.mjs --signals` → `terminal.*` in the fact pack for citations. FireAnt goes
through the real Chrome profile catl@firegroup.io ([[project-screenshot-sources]]). Say in the
review sheet which scenes, if any, are drawn rather than photographed.

Update 2026-09-23: the user challenged the "drawn charts as fallback" wording — FireAnt already has
candles, RSI, MACD on every interval. Conceded: drawn `candles`/`macd`/`rsi` are OFF unless asked
by name. The real remaining gaps are (a) capture automation (no interval switch, no range beyond
the 5y button) and (b) the fact pack + ticker still come from the reconstructed monthly series and
disagree with real FireAnt frames (1.878 vs 1816.93). Replacing the series with real data is the
open follow-up.

Update 2026-09-23 (later): both gaps closed — the series is real (SSI) and capture has
`--interval/--range/--zoom-out/--indicator/--crop`. The user then asked scene 4 of Channel to drop
the `bars` liquidity panel for a FireAnt WEEKLY photo with the volume pane and MACD ("MACD (week)
indicator, liquidity volume on FireAnt instead the line progress"). So liquidity and momentum are
photos too; `bars`/`pictogram`/`list` stay only for derived counts. Numbers ride on the annotation
labels and still trace to `daily.volume`; the weekly MACD read is image-only and goes in `unsupported`.

Update 2026-09-23 (evening): the user re-angled the Channel reel to a warning built on the MONTHLY
timeframe — "trendline of the market with M timeframe with the channel parallel draw with up and
down trendline (boundary)", plus market cycle and MACD. Pattern now in the skill: FireAnt monthly
photo (`--range=5y --interval=M --pan=-330 --crop=chart`) + two `line` annotations whose endpoints
come from `channel.upper/lower` in the fact pack (lines through the pinned peaks' highs and troughs'
lows; slopes, levels, projections, `cycle.ifRepeat` all computed by enrich). Trendlines are numbers
first, pixels second: measure the year/price grid on the photo and check against the wick pixels.
