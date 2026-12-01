---
name: feedback-timebox-workflows
description: "When the user sets a deadline (3/10: 'run until 11:30 PM'), time-box every workflow: one verifier per item at high effort and one fix round — a 3-round, 3-lens max-effort verify workflow ran 7 h and missed the deadline"
metadata:
  type: feedback
---

On 2026-10-03 the user asked for the price-action rework + render "until 11:30 PM … verify it full qualify and give
me to review", then turned on ultracode ("complete this job without asking anymore"). A review workflow with three
max-effort lenses per stock and up to three fix rounds ran 28 agents for 7 h 15 min (finished 01:20), so the
deliverable arrived ~03:00 instead of 23:30. The lean rerun (one combined verifier per stock, effort high, one fix
round, "TIME BOX: 12 minutes" in every prompt) took 14 minutes and found the same class of issues.

**Why:** the user gave a hard time; exhaustive verification is worthless if it lands after it.

**How to apply:** put an explicit time box in every agent prompt, prefer one combined verifier per item, cap fix
rounds at one, run independent GPU work (voice, take-picking) in parallel, and check the clock against the deadline
before launching anything long. Say early if a deadline is at risk.
Related: [[project-market-review]].
