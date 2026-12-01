---
name: feedback-downtrend-break-role
description: A stock that just broke its descending trendline while still under MA200 / MA50<MA200 → draw the broken line, and the not-holder role is "chưa mua vội, theo dõi và đợi cổ phiếu tạo nền ở nhịp hai" (user 2026-10-22)
metadata:
  type: feedback
---

2026-10-22, on the PVD review of the 22/10 daily: "Remove the text on PVD review screen since this symbol just break the
trendline breakdown, place some sentence replace: Phá được trendline giảm chưa mua vội, theo dõi và đợi cổ phiếu tạo nền ở
nhịp 2", then "Also update this rule to the agent review".

**Why:** the review had measured the 9/10–19/10 downtrend line broken on 21/10 but neither drew it nor said it ("đi ngang"),
and the table only said "đứng ngoài, giá dưới MA200" — the user reads a fresh downtrend break as leg 1 of a turn: don't
buy yet, watch, wait for the base on leg 2.

**How to apply:** encoded in scripts/review/lib/symbol-review.mjs — measure adds `downtrendBrokenSessionsAgo`; rolesOf §6c
case 0 `downtrend-break` (fresh ≤ DOWNTREND_BREAK_FRESH = 5 sessions, close above the line, under MA200 or MA50 < MA200; ahead
of below-ma, also at the danger level) → say "Chưa có hàng thì chưa mua vội, theo dõi và đợi cổ phiếu tạo nền ở nhịp hai.",
plate "Chưa mua: đợi tạo nền"; .claude/agents/symbol-reviewer.md §6c says the review MUST draw the broken line (anchors of
trendlineResistanceBroken, label "Trendline giảm bị phá · <giá>") and make the break the scene's detail. Test in
symbol-review.test.mjs. Related: [[feedback-holder-roles]], [[feedback-price-action-reviews]].
