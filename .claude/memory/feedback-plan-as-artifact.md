---
name: feedback-plan-as-artifact
description: "Before building anything non-trivial, show the plan as an Artifact page and let the user review it (locally or via link) before any repo change"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 5c0c7f51-190e-4223-a8ca-98f3366443f1
  modified: 2026-09-29T11:50:57.991Z
---

On 2026-09-29, asked for the market-review skill, the user said "Show me the plan as the artifact first", then rejected plan approval twice: once to get the artifact link, once with "open it to review first" (they wanted the page opened on their screen before approving).

**Why:** they review visually — the same reason the reel review gate is an artifact ([[feedback-review-artifact]]) — and want to change decisions (they moved the DD threshold to −0.5%) before code exists.

**How to apply:**
- Write the plan as an HTML page (artifact-design skill) with the decisions, the evidence numbers and the phases.
- The Artifact tool refuses to publish from plan mode ("needs a consent surface"). While in plan mode, build a local preview copy with the doctype + `<meta charset="utf-8">` wrapper (without it Vietnamese text garbles) and `open` it. Publish right after approval.
- Republish to the same URL when the plan changes (they then asked "pick the top 3 first and build the plan" — update the page, then build).

Related: [[project-market-review]].
