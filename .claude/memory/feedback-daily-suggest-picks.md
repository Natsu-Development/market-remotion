---
name: feedback-daily-suggest-picks
description: "Daily review since 9/11: never review a stock by rule — the all-three-filter names are only SUGGESTIONS on the review page; the user picks, then the picks are reviewed (pick scenes after the shortlist)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f0af337f-54d0-46fa-834e-af31d6bca3d1
  modified: 2026-11-09T08:14:22.097Z
---

User 2026-11-09, mid-run of the 9/11 daily: "Not review any symbol, just suggest the symbol as the flow before and i will pick it to review, also modify the skill flow for this step for me."

**Why:** the user wants to choose which charts get a review scene themselves (they had already been overriding the rule with `skip` + their own list on 6/11 — "Only review: VND, CTS, …"). The weekly has worked this way since 9/10 ([[project-weekly-flow-2026-10-09]]).

**How to apply:**
- Round 1 of every daily: pull → facts → FireAnt VNINDEX only → scaffold → writer → verify → page. NO leader charts, NO symbol-reviewer agents. `rules.formats.daily.leaders.suggestOnly {since: 2026-11-09}` makes facts.mjs put the rule's names (all three filters, RS 1M, ≤ 4) in `screener.leaders.suggested` with `top: []` (byRule false).
- The page opens on the "Mã cần cân nhắc · Soi thêm mã" box: suggestions first with a «gợi ý» tag, «Chọn» on every row (db `requests/<date>`). In the reply, list the suggestions with RS 1M / % and ask the user to pick on the page or in chat.
- After the pick: SKILL.md §3 "Soi thêm mã người dùng chọn" (analyze-only pull, shots --only=requested, one symbol-reviewer per pick, facts, scaffold --force, same writer for shortlist + pick scenes), republish the SAME link.
- Shortlist invite names ≤ 3 tickers; more → "Cùng mình xem kỹ từng mã ngay sau đây." (scaffold INVITE_MAX_TICKERS).

Related: [[project-market-review]], [[feedback-review-artifact]], [[feedback-holder-roles]].
