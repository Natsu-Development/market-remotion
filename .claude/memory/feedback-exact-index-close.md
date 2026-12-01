---
name: feedback-exact-index-close
description: "Weekly AND (since 22/10) daily hooks say VN-Index's close in full with both decimals, never rounded; weekly has no week-dates clause (user 2026-10-18, 2026-10-22)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f6fddbfd-689f-453d-a87b-62cf3726e025
  modified: 2026-10-18T05:15:52.901Z
---

On 2026-10-18 the user read the week-of-16/10 review page and said: "The number: nghìn bảy trăm linh sáu not correctly for
the VNIndex for the intro, modify it to get the correctly number: 1705.91 not round up/down this number". The weekly hook
now reads "VN-Index đóng tuần ở một nghìn bảy trăm linh năm phẩy chín mươi mốt điểm, giảm …" — scaffold.mjs numberSay uses
the exact close + "điểm", and writer.md / weekly-review SKILL.md say so.

**Why:** a rounded close sounds like a different number from the one on screen (1705,91); the user wants them to match.

**How to apply:** in the WEEKLY and the DAILY hook, always speak the close with both decimals. 2026-10-22 the user, on the
22/10 daily: "VN-Index đóng cửa một nghìn bảy trăm sáu mươi mốt điểm, get exactly the point of the vnindex for me" → the
daily hook brief in scaffold.mjs now says "đọc ĐỦ, cả hai số lẻ" (1760,63 = "một nghìn bảy trăm sáu mươi phẩy sáu mươi ba
điểm"). Scenario/plan levels ("vùng …") are
still rounded zones. Related: [[project-weekly-flow-2026-10-09]], [[feedback-tts-pronunciation-takes]].

Same day, second request: "Remove: Tuần từ mười hai đến mười sáu tháng mười on the intro" — the weekly hook's question is
now `hook.question` alone ("Thị trường còn khỏe không?"; an open week: "Tính tới thứ <T>, …"); the eyebrow carries the
week's dates. Hook = number sentence → question → the user's invitation (48 words on 16/10).
