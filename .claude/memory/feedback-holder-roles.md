---
name: feedback-holder-roles
description: Since 2026-10-07 every stock-review scene ends on two roles — what the holder does under which line, what the one without the stock does (không mua đuổi when the run is exhausted) — decided by code (rolesOf), symbol-reviewer method /3
metadata:
  type: feedback
---

On 2026-10-07 the user wrote: "With the scene review symbol, also add the role of holder and not holder with action and behavior
like 'Khong mua duoi' with not holder when it exhausted run, and some meaning with holder: 'neu duoi gia ...' thi ha ty trong & chot
loi 1 nua. Start 2 agent with holder and not holder to design it, after it append this rule the reviewed agent?"

**Why:** the user trades with these names and wants the review to say what to DO, per position — a deliberate change of the
channel's old "describe, never call" rule, which still holds for verdict / branches / mark labels.

**How to apply:** `scripts/review/lib/symbol-review.mjs` `rolesOf` (8 holder cases: exit-downtrend, below-ma50, below-ma200,
trendline-broken, failed-breakout, extended, warning, trend-intact; 9 not-holder cases: below-ma, trend-broken, failed-breakout,
exhausted, beyond-zone, breakout-zone, wait-breakout, test, default; both tighter at the 5-DD danger level) — measure lists `roles`,
the symbol-reviewer agent (§6b/§6c of .claude/agents/symbol-reviewer.md) copies them verbatim, the validator requires the copy from
ROLES_SINCE 2026-10-07. Thresholds: extended / "chốt lời" > 25% over FireAnt MA50, "cắt lỗ" ≤ −10% under MA200, buy zone 5% over
`breakoutPivot`, exhausted run15 ≥ 25 (or ≥ 15 with a climax candle). Scene: third beat "Hành động" (lib/leader-fireant.mjs, red
"Đang giữ: …" plate under its line, white "Chưa mua: …" over it), the two closing sentences replace the branch + risk sentence,
verify `review-roles` FAILs without them. Changing a case or threshold is the user's call. Designs kept in
.review-cache/staging/roles/. Related: [[feedback-price-action-reviews]], [[feedback-price-step-cross-lines]], [[project-market-review]].

**Overrides (23/10 daily, 25/10 weekly):** in a rally attempt (tables tightened → "đứng ngoài") the user twice replaced the
not-holder line with a probe stance: "chờ giá vượt <giá> với khối lượng lớn thì tham gia với tỷ trọng nhỏ", "mua dần / mua thăm dò
với tỷ trọng nhỏ, chờ breakout rồi gia tăng". And for HDB 25/10 they rejected a holder exit keyed on a short steep trendline that had
just broken ("Using long trendline before, in-present the price not violated this trendline") — the long trendline the earlier
reviews drew is the holder's line. Applied per edition as requests `notes` (a note may carry `priceKey`, e.g. trendlineSupport /
trendlineResistance, so its plate sits on the drawn line); rolesOf itself unchanged — making probe buys the rally-attempt rule is
the user's call, offer it.

26/10 daily (rally attempt day 5) — third time: ORS not-holder "đợi giá pullback về hỗ trợ gần nhất 15 - 15.4 và xem phản ứng giá, không nên fomo khi giá đã vượt mạnh" (note on the zone top, the holder line 15,00 is its floor), and the shortlist's page-5 line became "Cứ theo dõi, có thể thăm dò với các cổ phiếu đã được mình lọc dưới đây." in place of "Cứ theo dõi, chưa phải lúc hành động." — the user keeps choosing probe / pullback entries over 'đứng ngoài' in rally attempts; still edition-only, offer it as the rally-attempt default.
