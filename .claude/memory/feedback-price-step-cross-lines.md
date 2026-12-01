---
name: feedback-price-step-cross-lines
description: Stock-review scenes print PRICES on the HOSE price step and draw a horizontal cross line for every price a branch names; MA50/MA200 and trendline values stay exactly as measured (user 2026-10-06)
metadata:
  node_type: memory
  type: feedback
  originSessionId: 5cdc4750-3ec5-4f18-b722-a7b29f1cf460
  modified: 2026-10-06T11:01:16.837Z
---

On 2026-10-06, reviewing the 6/10 daily, the user asked in three messages: "Round the number with its price increment on the
scene review the stock, with any price must be considered, also include the trendline with this price to easy visualize?", then
"i mean the cross line with any price must be considered on the scene stock review?", then "I mean with with the price, not with
indicator MA50/MA200 and drawed trendline".

**Why:** a level like 27,42 or 13,71 (dividend-adjusted swing prices) is not a price anyone can trade, and a price the narration
asks the viewer to watch is hard to see without a line on the chart. Indicator readings are different: they are FireAnt's numbers
and must match what FireAnt shows.

**How to apply:**
- Price levels (support, resistance, highs/lows, branch triggers) print on the price step: HOSE < 10 → 0,01; 10–49,95 → 0,05;
  ≥ 50 → 0,1; HNX/UPCOM 0,1 (`scripts/review/lib/tick.mjs`). 13,71 → 13,70.
- Never round MA50/MA200 (FireAnt), the terminal's EMA/SMA, or a trendline's value at the last bar (27,42 stays 27,42).
- Every price a "nếu … thì" branch names inside the photo has a line: a `level` mark (cross line, beat 1 when beat 0 is full),
  or the trendline / MA curve / candle that carries it. The trendline keeps a label with its price.
- `symbol-review.mjs validateReview` enforces it from 2026-10-06 on; `tick.mjs apply <date> <SYM…>` converts an older review.
- Narration and headlines follow the same split (HDB said "hai mươi bảy phẩy bốn hai" for the trendline, MSB "mười ba phẩy bảy").

Related: [[feedback-price-action-reviews]], [[project-market-review]].
