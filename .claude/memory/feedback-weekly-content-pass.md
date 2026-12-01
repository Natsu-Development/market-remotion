---
name: feedback-weekly-content-pass
description: "Weekly reels get a content pass with four marketing skills (content-research-writer, marketing-psychology, copy-editing, content-creator) around the one writer — user 2026-10-25; guide in .claude/skills/weekly-review/content-pass.md"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 62f87eba-bdc1-4ac2-822b-8e254a71b475
  modified: 2026-10-25T04:47:23.656Z
---

On 2026-10-25, after asking how the davila7/claude-code-templates marketing skills map onto this repo, the user said:
"for weekly reels, use marketing-psychology, content-research-writer, copy-editing, content-creator to optimize all the
content of the video." (seo-optimizer was left out.) The three missing skills were installed verbatim from upstream
9416faa (MIT) into `.claude/skills/`.

**Why:** they want the weekly to read better — curiosity, meaning on every headline, named viewer biases — without losing
the locked lines and rules built up since 9/10.

**How to apply:** weekly only, in weekly-review §6: director writes `_angle.md` (content-research-writer thesis + outline from
the fact pack + three hook options inside the locked hook; marketing-psychology 2–4 models to NAME viewer feelings, never to
push buying; content-creator video frame + muted-viewer headlines) → one writer → a DIFFERENT agent runs copy-editing's Seven
Sweeps (no `_angle.md`, `_copyedit.md`, sweep 7 replaced by a no-advice compliance check) → director merges → humanizer →
merge. Never touch the user's sentences, bridges, budgets, TTS rules. Invoke the marketing skills WITHOUT args (the skill
loader replaces `$0`/`$1` in their text with arg words). Week 19/10→23/10 was the first run (round 2 of that edition).
Related: [[project-weekly-flow-2026-10-09]], [[feedback-human-voice]], [[reference-humanizer]].
