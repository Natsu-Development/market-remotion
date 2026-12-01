---
name: feedback-ladder-from-two-dd
description: "Daily AND weekly (since 15/11), confirmed uptrend: the DD threshold ladder ('Chỉ cần thêm N phiên phân phối nữa là …' in market + 'Thêm N phiên phân phối →' in watch) only from 2 distribution days (rules.distribution.ladderFrom)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f0af337f-54d0-46fa-834e-af31d6bca3d1
  modified: 2026-11-09T09:03:42.561Z
---

User 2026-11-09 (9/11 daily, 1/25): "Remove for me the sentence: Chỉ cần thêm ba phiên phân phối nữa là xu hướng bắt đầu chịu áp lực on scene 02, just update the skill and its workflow until the market have 2 DD, the sentence appear." Before: 4/11 removed it on the FTD session, 5/11 on every 0-DD session (scenes 02 and 08).

**Why:** with 0–1 distribution days the "N more and it's under pressure" line is noise for the viewer.

**How to apply:** `rules.distribution.ladderFrom: 2` → scaffold.mjs `noDd` = daily && CONFIRMED_UPTREND && count < 2: market has no beat 3 (plate, push-in, sentence), watch drops its "Thêm N phiên phân phối →" plate + rule line (same pairing as 5/11 — flag it if the user only named scene 02), checks.mjs review-payoff wants the rally-low/FTD-failure level instead. Count ≥ 2 → ladder back as before.

**Weekly too since 2026-11-15** (week of 9/11 at 1/25, director call, flagged on the page for the user to revert): the "weekly unchanged" note was wrong — the weekly merged market scene ended on the very same sentence (beat 4) and its plan said "Thêm ba phiên phân phối nữa là …" + plate. `noDd` is no longer daily-only: weekly market = 3 beats (structure, MA, count + the week's rule story), plan s2 = "Thủng đáy nhịp hồi thì phiên FTD thất bại.", review-payoff format gate dropped; rules _ladderFrom, writer.md, both SKILL.md updated. If the user wants the weekly ladder back at 1 DD, revert the `noDd` definition in scaffold.mjs and the checks.mjs gate.

Related: [[project-market-review]], [[feedback-dd-position-tiers]].
