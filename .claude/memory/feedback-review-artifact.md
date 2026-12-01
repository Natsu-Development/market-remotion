---
name: feedback-review-artifact
description: "The only stop before voice/render is an Artifact review page with a rendered still per scene (npm run review-page); since 2026-10-06 every DAILY edition has its own artifact + mp4 (registry content/review/artifacts.json), rounds of one edition reuse its URL"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 5cdc4750-3ec5-4f18-b722-a7b29f1cf460
  modified: 2026-10-06T05:09:35.111Z
---

On 2026-09-23 the user asked for the scene + hook review "as the artifact … before render" and for
the skill to reflect it. The gate is `npm run review-page -- <Id>` (index.html + stills/*.jpg + files.json +
director notes.json) published with the Artifact tool (`root` + `files`), then a short reply: premise
supported?, verify WARNs, which scenes are `unsupported`, and the choice duyệt · sửa · bỏ.

On 2026-10-06 the user added: "With each review daily, create another daily file .mp4 and its artifact
respective for me" — until 5/10 every daily edition was republished over ONE artifact (4JnuezakLbzxCZdZ926MoR),
so the previous session's page was lost.

**Why:** they review visually on that page and want each session's page and video kept to look back at.

**How to apply:**
- Daily (market-review): page folder `out/review/daily-<date>/`, video `out/review/daily-<date>.mp4`
  (render.mjs default; an --out naming another edition is refused). FIRST publish of an edition = a NEW
  artifact (no `url`), then at once `node scripts/review/artifacts.mjs set daily <date> --url=<link>`; re-review
  rounds and the post-render `--video` republish use `artifacts.mjs get daily <date>`. Never publish onto the
  previous edition's link (`set` refuses a link owned by another edition). The "Soi thêm mã" requests doc
  lives in that edition's own artifact db.
- Weekly and Channel keep one link each, republished round after round.
- Write `notes.json` before generating; do not voice or render until the user answers.

Related: [[feedback-one-line-brief]], [[feedback-human-voice]], [[project-market-review]].
