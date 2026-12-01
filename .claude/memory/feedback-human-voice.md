---
name: feedback-human-voice
description: Narration must sound like one person talking, not a data recital; one writer per reel using prompts/scene-writer.md, verify style check warns on machine signatures
metadata:
  type: feedback
---

On 2026-09-23 the user rejected the Channel reel's script as "not humanable at all": every scene
49–50 words, a spoken number in every sentence, headlines that were two rows of digits, no
address to the viewer. Root causes: a rules-only writer prompt and nine parallel per-scene writers.

**Why:** A voice only exists when one person writes the whole thing in one sitting; parallel
scene writers each optimise their scene against the budget and converge on a report.

**How to apply:** One agent writes the whole reel from `prompts/scene-writer.md` (voice section:
open with an observation, ≤2 spoken numbers per scene, varied sentence and scene lengths, "bạn/mình"
sparingly, headline line 2 says what it means, one metaphor per reel, hand-off sentence at scene
end). It also writes `_script.md`; the director reads it aloud before merging. `npm run verify`'s
`style` check (WARN) flags the machine signature. Related: [[feedback-one-line-brief]].

Update 2026-09-23 (second pass): the first human rewrite was rejected too — "năm hai mươi hai" is a
wrong way to read 2022 (use "hai không hai hai" or the full form), and everyday metaphors ("bậc
thang", "tiền mỏng dần", "cái biên này", "kiểu dở", "xích lại", "lưng chừng") must give way to
trading terminology (kháng cự, hỗ trợ, tích luỹ, phá vỡ, kiểm định, thanh khoản, tam giác thu hẹp,
tín hiệu tiềm năng/xác nhận, mua đuổi/FOMO). The user also wants every scene animated and every
price-trend scene shown as an annotated chart photo (levels/phases drawn per beat), not a list or
cards. All three are now in prompts/scene-writer.md, content-rules.style and ImagePanel.
