---
name: feedback-price-action-reviews
description: "User 3/10: every symbol review must read PRICE ACTION first — structure, support/resistance, a trendline drawn under the lows, the last candle — and print every price on the chart; the reviewer's rules (symbol-reviewer/2 + validator) enforce it"
metadata:
  type: feedback
---

On 2026-10-03 the user wrote: "Review the agent review the stock be correctly and include the price action, if
not add price action, trendline & resistance and each price must be noted with this stock … Make sure the agent
rule review correctly follow price-action". The first symbol-reviewer (method /1) called MSR 2/10 a clean
breakout although it closed at 37% of its range under a 63,20 new high (long upper wick), had no trendline and no
real support/resistance map.

**Why:** the user is a trader; a review that misses the candle or the levels reads as wrong, and a price on the
chart without its label (or a label far from its line) is useless on a phone.

**How to apply:** `.claude/agents/symbol-reviewer.md` is method /2 — price action FIRST (structure, S/R with
session touches, trendline fitted UNDER the lows — rejected if a low pierces > 0,5% or two closes cross, the last
1–3 candles), then the trend template; setups include breakout-rejected / breakout-failed / trendline-test.
`scripts/review/lib/symbol-review.mjs` measures every number and `validateReview` enforces: a trendline mark when one
is active, nearest resistance + support on beat 0 with FireAnt's MA50/MA200, the candle read on the last bar in
beat 1, a price on EVERY level/trendline/candle/MA label, setup = first measured class. `lib/leader-fireant.mjs`:
every visible line shows its price in every beat, trendline price at its RIGHT end, plates within ~24 px of their
mark, leader photos cropped to price + volume (no MACD) so plates read on a phone. Narration says the price action
with trading verbs (vượt đỉnh … thất bại, bị bán tới đáy phiên, thủng … gãy, kéo xa MA50, giữ trên …). The danger
is a LEVEL — "mức nguy hiểm", never "ngày nguy hiểm" (QA caught the writer inventing it).
Related: [[project-market-review]], [[feedback-indicator-names]], [[feedback-tts-pronunciation-takes]].
