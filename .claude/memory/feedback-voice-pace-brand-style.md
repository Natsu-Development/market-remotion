---
name: feedback-voice-pace-brand-style
description: User wants the voice to have pace and emphasis (not one flat rate), the channel badge (owl + name) under every scene, and the outro disclaimer centred; MACD spelled "em, ây, xê, đê" is their choice
metadata:
  type: feedback
---

On 2026-10-01 the user asked, after hearing channel.mp4: "the voice doesn't have any pace or
highlight, also optimize it", "the channel name with each scene, optimize its style", and for the
outro's "Mọi thông tin…" line "make it justify center". They had already changed the MACD lexicon
themselves to `em, ây, xê, đê` (A as English "ây"); later that afternoon they dropped the commas
(`em ây xê đê`, "for faster pace") and changed the outro promise line to
"Cập nhật mỗi khi thị trường biến động". The channel mark is now the duck (Downloads/chung vit.png,
head crop at public/logo/chung-vit.png), replacing the owl.

**Why:** they judge the reel by ear and eye as a viewer would; a flat TTS rate and a grey mono
footer read as machine output, and a left-aligned footnote under centred card content looks
unfinished.

**How to apply:** pace lives in `voice.pace` (content-rules): native OmniVoice speed per sentence
(key = figure / pinned beat / hook) and punctuation-aware pauses; emphasis is selection — the
picker keeps the clearest take with the widest pitch range. Footer is a badge: owl in a gold ring
plus the name in the display face (`Footer.tsx`, `reel.logo`). Outro disclaimer is centred and
balanced under a short gold rule (`Outro.tsx`). Keep MACD as the user spelled it, commas or not;
measure, don't overrule. Pace beats clarity for them when the two conflict. See [[feedback-tts-pronunciation-takes]], [[feedback-human-voice]].
