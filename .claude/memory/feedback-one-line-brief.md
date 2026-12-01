---
name: feedback-one-line-brief
description: "User gives one or two lines of topic, never a per-scene brief; agent drafts the brief from the fact pack and runs straight to the review table"
metadata: 
  node_type: memory
  type: feedback
  originSessionId: 0b97b5da-bede-4fc7-935b-709d46cc40a4
  modified: 2026-09-22T09:09:29.066Z
---

The user does not want to write `brief/<name>.md` (the nine-line, one-H2-per-scene format). They
type one or two lines of natural text ("MACD tháng ở đỉnh lịch sử nhưng histogram thu hẹp") and
expect the pipeline to generate everything, then hand back the scenes and script to review.

**Why:** On 2026-09-22 a previous session asked them to write the MACD brief themselves; they
replied "I don't want do it". The brief is an internal artifact to them, not a deliverable.

**How to apply:** Follow SKILL.md section 1a: `node scripts/enrich.mjs --facts-only --name=<name>`,
read the numbers, write the brief yourself, enrich, fan out workers, `merge.mjs`, register,
verify, then stop ONLY at `npm run review -- <Id>` and paste that table into the reply. Do not
show the brief for approval and do not ask questions mid-pipeline. See [[project-remotion-market-pipeline]].
