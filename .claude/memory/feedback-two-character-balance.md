---
name: feedback-two-character-balance
description: "Hand-drawn boards with two characters — same size, same line, mirrored about the divider, facing each other; their words paired on the same rows at the same size (user 23/10)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2fed6260-df1b-4c52-8cc4-e2ada00b7e0a
  modified: 2026-10-23T05:24:57.240Z
---

On 2026-10-23 the user, asking for the vox opener on two papers: "if have 2 characters the character must be position
align with another character to balanced and the text also have the same".

**Why:** on the 23/10 frames the second character stood smaller, lower or closer to the middle than the first (opener
scene 7: crowd-a h 200 at the far left, trader h 190 near the centre; scene 5: both traders at the left of their column),
so the boards read lopsided.

**How to apply:**
- Two cast spots on one board → same `h`, same `y`, centres mirrored about x 500 (the planner centres a figure on
  x + 0.832 h / 2, so the right one's x = 1000 − left.x − 0.832 h); each faces the middle (the planner flips them).
- Every text / stamp / bubble / icon on one side has a twin on the other side on the same row (same `y`) and size.
  Words that belong to a person mirror too (scene 5: a speech bubble in front of each; stamps centred under them with
  mirrored tilt); charts stay side by side, not mirrored (time runs left to right), only their labels share rows.
- Draw both sides in the same order, the narration's.
- `node scripts/vox/lint.mjs content/<reel>.json` prints `bal`/`UNBAL` per two-character scene and exits 1 when
  unbalanced (whiteboard-vox, 23/10). Applies to every hand-drawn part, not only the opener.
Related: [[project-vox-edition]], [[project-whiteboard-chain]].
