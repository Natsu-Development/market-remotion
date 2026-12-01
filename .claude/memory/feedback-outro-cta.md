---
name: feedback-outro-cta
description: "Outro is one warm sentence: thả tim · chia sẻ · theo dõi Chứng Vịt + 'để cập nhật sớm nhất những biến động của thị trường' — no MACD/jargon, no numbers, no forced loop line"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 39bddc00-661f-42f5-a618-65c0622a8e8a
  modified: 2026-09-28T09:08:50.854Z
---

On 2026-09-28 the user steered the Channel outro over four quick rounds:
1. "make it more humandable, not need follow MACD"
2. "like and follow to receive the new update from the market"
3. "not need Vì lần chạm này vẫn chưa xong"
4. "Like, share, follow message and humandable"

The approved text (2026-09-30, the user's own wording, "sớm nhất" moved next to "cập nhật"): "Thấy hữu ích thì thả tim, chia sẻ cho bạn bè và theo dõi Chứng Vịt để cập nhật sớm nhất những biến động của thị trường nhé." One sentence on purpose: the user merged the old two ("… giúp mình nhé. Thị trường có gì mới, mình cập nhật ngay."), so ignore verify's one-sentence WARN on the outro.

On-screen:
- headline: "Thả tim, chia sẻ, theo dõi / Nhịp mới, cập nhật ngay"
- button: "Thả tim · Chia sẻ · Theo dõi"

**Why:**
- The user wants the last scene to sound like a creator talking to a viewer.
- A vox-style loop_close line ("lần chạm này vẫn chưa xong") read as forced to them.
- Indicator talk in the CTA was unwanted.

**How to apply:**
- Default every reel's outro to this shape: like/share/follow and the reason to follow (catch market moves early) in ONE natural sentence.
- Keep it free of numbers and jargon.
- Write "thả tim / chia sẻ / theo dõi" instead of English like/share/follow, which the TTS reads unreliably.
- Don't force a replay line.

Related: [[reference-vox-director]], [[feedback-human-voice]].

Disclaimer placement (2026-09-28): "Không phải khuyến nghị" appears ONLY on the outro, as the fine print "Mọi thông tin chỉ là thông tin tham khảo, không phải khuyến nghị đầu tư."
- The per-scene footer is the channel name, never a source line. On 2026-09-29 the user first removed the source footer ("not needed at all"), then named the channel "Radar Chứng Khoán"; on 2026-09-30 they renamed it "Cú đêm chứng khoán", then picked "Chứng Vịt" the same evening. The outro brand is the same name and the CTA says "theo dõi Chứng Vịt". Logo (2026-09-30): the owl from the user's stock_image.png, face cropped to 512 px at public/logo/cu-dem-chung-khoan.png, shared with market-review; it sits in the ring and the name still prints under it.
- No narration line repeats the disclaimer. It was removed from the action scene.
- The name lives once in content-rules `channel.name`; enrich copies it into `footer` and the outro `brand`. The old `voice.lexicon` entry Radar → "ra đa" was dropped with the rename.
- The market-review skill keeps its own copy of the name (`rules.json` brand/footer, writer.md) — it is not read from content-rules.

Canonical home since 2026-09-29: the "Outro" section of prompts/scene-writer.md (plus SKILL.md 1a.3/1c); edit there, not ad hoc in agent prompts.

Daily market-review promise (user 2026-10-12, replacing "Mỗi phiên đóng cửa, hẹn bạn ở đây."): "Hẹn gặp các bạn vào phiên giao dịch ngày <thứ của phiên kế tiếp> nhé." — scaffold writes the weekday into the outro brief; "các bạn" trips a style WARN (reportWords) and stays.
