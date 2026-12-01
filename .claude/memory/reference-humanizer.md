---
name: reference-humanizer
description: The user installed blader/humanizer (MIT, v3.1.0) into .claude/skills/humanizer on 2026-09-30 to de-AI generated narration; run it on _script.md before merging, keeping figures and the user's own sentences
metadata:
  type: reference
---

https://github.com/blader/humanizer — a Claude Code skill built on Wikipedia's "Signs of AI writing" (26 patterns: not-X-but-Y, one-line closers, deep-sounding sayings, staged run-ups, arguing with no one, forced triads, dashes everywhere, inflated claims, bold labels, filler…). Installed by copying SKILL.md + LICENSE into `.claude/skills/humanizer/` (SOURCE.md records origin/version/update steps). Answers to `/humanizer`.

**Why:** the user asked (2026-09-30) to "install this git to this repo to Humanizer text-gen from AI" while iterating on the market-review hook.

**How to apply:** after a writer agent returns `_script.md`, check it against the language-independent patterns (the skill is English-centric; Vietnamese equivalents: "không chỉ… mà còn…", câu chốt một dòng, bộ ba ép, "Nói thẳng nhé", "Mình không bảo là…") and fix before merging. Never touch figures, trade terms, or sentences the user wrote themselves (the hook template). Related: [[feedback-human-voice]], [[project-market-review]].
