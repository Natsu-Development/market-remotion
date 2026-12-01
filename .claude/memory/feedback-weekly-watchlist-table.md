---
name: feedback-weekly-watchlist-table
description: "Weekly reel: ONE 'Bảng theo dõi tuần tới' replaces the per-filter Momentum boards — EVERY RS Strong name (not cut at 10), names another filter also found first, then RS 1M; a chip per filter; scrolls past 10 rows; it is the list the user picks reviews from (user 2026-10-18)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f6fddbfd-689f-453d-a87b-62cf3726e025
  modified: 2026-10-18T10:30:00.000Z
---

User 2026-10-18 on the week-of-16/10 page: "Also include the RS strong to this video, combine it with the moment
breakout/breakdown, Uptrend filter, and give me 10 of symbol raking by the RS1M sorting DESC, Listing for me the table with
each symbol and the filter find it? If the symbol have many fiter listing it on the table for me. The table be using for
select the stock to review and need notice and monitor for the next week scene without each filter scene (reduce annoy from
all filter scene)".

Built the same day: rules `formats.weekly.screener.scenes.watchlist` (`match: any`, `tieBreak: rs_3m`, top 10, columns
weekChange · rs1m · filters), role `watchlist` replaces breakdown + breakout in `formats.weekly.roles`; pull.mjs union mode,
FilterBoard `filters` chips (RS STRONG blue, UPTREND white, BREAKOUT green, BREAKDOWN red), scaffold buildWatchlist,
verify review-momentum checks the chips, review page's picks box lists the table's ten rows with tags (sector top-3 after).
Week of 16/10: 25 names in the union; top 10 MSR, PVP, MSB, DRI, VPB, AAS, NVB, HDB, TCB, GMD.

**Why:** one table is less tiring than a scene per filter, and seeing every filter a name passes is the information the
user picks from.

**How to apply:** weekly only — the daily keeps its three filter scenes. Narration never reads a name's chips (the table
prints them; review-overlap), says the breakdown chip is a warning, "Cứ theo dõi, chưa phải lúc hành động.", then invites the
user's picks or "Vậy tuần tới canh gì?". The review before the table (sector leader) ends "Mã nào cần theo dõi?".
Related: [[project-weekly-flow-2026-10-09]], [[feedback-no-filter-definitions]].

**Corrected the same evening** (the union/top-10 version was wrong): "Why i don't see the 10 symbol of RS1M strong sorting DESC?
I mean setting the RS1M strong of the RS strong filter to base and expand the list of symbol? Not limit to 10 symbol on the stock
list to monitor? Just piority the stock have RS strong and another filter also find it at first?" → `match: base`, `base: RS
Strong`, `order: overlapFirst` (names another of the four filters also found first, each group RS 1M then RS 3M), `top` 30 as a
safety cap, `board.scroll` (ten rows in view, beat 2 scrolls to the rest, picks lit on beat 3). Names only Uptrend/Momentum found
(PVP, DRI, AAS, GMD on 16/10) are NOT on it. Week of 16/10: 19 rows — MSR, MSB, VPB, NVB, HDB, PVT, DCM, NAB, then TCB … HHV.

**Then the user changed the saved filter itself (18/10 15:31 ICT)**: "I already change the RS strong filter value, so change the
data above to catch-up with this change" — RS Strong on the terminal is now RS 1M ≥ 60 · KL TB20 ≥ 1 000 000 (was 2 000 000).
First re-pull came back identical: the config (`.zionle-config` id, `updated_at` 15/10) had not been saved yet — check
`updated_at` and the definition before re-ranking; the user saved, the second pull got it. 16/10 re-pulled on the same cache stamp
(15:00): 33 names (13 with another filter first: MSR, PVP, MSB, DRI, VPB, AAS, NVB, HDB, GMD, PVT, DCM, NAB, HHP; then 20 RS-only
from DCL 95 to ORS 69). The table now holds up to 40 rows (`top` 40, lib/board.mjs BOARD_SCROLL_ROWS, FilterBoard, verify,
checks) and pages ten rows per beat (`pagesOf`: 33 rows → rows 1–10, 9–18, 16–25, 24–33), one sentence pinned per page so each
page stays ~3 s; budget `formats.weekly.watchlist` 54/62 words, 6 sentences. The daily reads the same saved filter, so its RS
Strong board and leaders follow the new floor from 19/10. Old 16/10 snapshot backed up in .review-cache/staging/weekly-2026-10-16/before-rs-change/.

**Then the order and the picks (18/10 late afternoon/evening)**: "Bang theo doi co phieu must be after the xep hang nganh scene
with my pick: 4 symbols and my plus symbol: GMD, ANV. Also edit the artifact to allow me to select the stock on this artifact to
add directly to this table scene." → the table sits RIGHT AFTER the sector ranking (the automatic sector-leader review is retired:
`formats.weekly.sectors._leaderRetired`; sectors ends "Mã nào cần theo dõi?"); picks cap 6 (`screener.requested.max`),
`totalSeconds` [80, 180]; the page's list has a «Chọn» button per row; a pick that is not an RS Strong row is appended to the
table with a gold THÊM chip (`board.addRequested`). Then: "Edit Cùng mình xem kỹ DCL, rồi MSB, … to Cung minh review nhung ma
dang chu y cho tuan sau nhe. And just review the HDB, VPB, GMD and DCL not need review all my picked stock." + "Also have scene for
all my picked stock and its filter, also include the price must be monitor and notice." → the table lights no row and ends on the
user's sentence word for word ("Cùng mình review những mã đáng chú ý cho tuần sau nhé.", `formats.weekly.watchlist.invite`;
"review" kept, lexicon "ri viu", unmeasured); NEW scene `picklist` "Mã đáng chú ý tuần sau" = every pick with filter chips + VƯỢT
(first "vượt" branch of its symbol review) + THỦNG (first "dưới/thủng" branch), beat 2 lights the chart reviews; the requests file
carries `review` (the subset with chart scenes, in order) — 16/10: list DCL, MSB, VPB, HDB, GMD, ANV; charts HDB → VPB → GMD →
DCL. Every listed name still needs a symbol review (for its two prices). Validator fix the same day: a review is re-measured in
the pack its `inputs.facts` names (weekly picks are not in the daily pack), and the "higher RS keeps the setup" rule ranks only
the chart reviews — dropping ANV made GMD take breakout-failed.

