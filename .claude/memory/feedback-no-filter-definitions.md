---
name: feedback-no-filter-definitions
description: "market-review boards — never explain a saved filter's conditions (Uptrend's \"giá trên EMA50, EMA50 trên MA200\") in narration or headlines"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f71f7d1d-f16a-4014-8fee-51f946b4910b
  modified: 2026-10-12T09:27:12.777Z
---

The daily reel's filter scenes say the count, a remark from the % column and (Uptrend) the invitation — never the filter's conditions. User 2026-10-12 on scene 06: "Not need explain the Uptrend value filter on scene 06: giữ những mã có giá trên EMA50, còn đường này nằm trên MA200. Remove it for me. And modify the text of this scene to suitable." The 12/10 rewrite: "Bộ lọc Uptrend hôm nay có mười ba mã, tám mã giảm theo thị trường. Cùng mình xem kỹ NAB và HDB, rồi PVT và VPB." (headline line 2 "Đa số giảm theo thị trường", not "Giá trên cả hai đường MA").

**Why:** the definition is filler for the viewer and was also the sentence the voice kept slurring (EMA said twice) — [[feedback-tts-pronunciation-takes]].

**How to apply:** scaffold.mjs board brief (`meaning`), rules.json uptrend `job` and writer.md `uptrend` now say it; keep RS Strong the same way. Related: [[project-market-review]], [[feedback-indicator-names]] (filter names stay "RS Strong"/"Uptrend").

Same day the user approved the watch close for a correction: "Chờ nỗ lực phục hồi mới." + "Khi chưa có phiên FTD, nên giữ tỷ trọng thấp và tuân thủ cắt lỗ." — no need to flag them again.
