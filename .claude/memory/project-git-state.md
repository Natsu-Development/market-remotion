---
name: project-git-state
description: "Git state since 1/12/2026 — every branch committed, pushed and merged into main via PR #6; the GitHub repo is PUBLIC; big pushes need http.postBuffer"
metadata:
  node_type: memory
  type: project
  originSessionId: 5d30ef49-4bf5-4261-879e-864f8485a966
  modified: 2026-12-01T15:11:11.913Z
---

On 2026-12-01 the user asked to "publish all of the code not track on its branch … ensure the main have fully code and the latest
change". Done that day:
- market-review-rally-attempt: five weeks of uncommitted work committed as 486f278 (editions 23/10–1/12, weeklist, stock skills
  TA/FA/stock-video, content/stocks) and pushed.
- whiteboard-vox (worktree ../remotion-market-vox): committed as 0437106. Its message flags the cast redesign as pending the user's
  approval, and its 585 deletions are the removals the user asked for on 16/11.
- The chain trading-system-intro ⊂ trading-system ⊂ whiteboard-system ⊂ whiteboard-vox was pushed for the first time. Before that
  those branches existed only on this machine.
- main = cdbace6 via PR #6 (merge commit d9cf949 resolves 11 code conflicts by keeping both sides). It contains every branch.
- The two active checkouts stay on their own branches. Neither contains the other's code; only main has both. Merging main back into
  market-review-rally-attempt brings in the trading-system / vox files; the conflict resolutions are in d9cf949.

**Why:** the user wants main to be the complete copy of the code. Before 1/12 most of the work lived only in uncommitted working trees.
**How to apply:**
- Commit and push only when the user asks.
- The repo Natsu-Development/market-remotion is PUBLIC, so whatever is committed is world-readable. Only .gitignore keeps the
  config id, Chrome profiles, voice clips and media out.
- Before git work in a shared checkout, announce a "git lane" to peer sessions, the same way as the Chrome lane.
- Merge in a separate worktree, never by switching a peer's checkout.
- Large pushes fail with HTTP 400 unless run as `git -c http.postBuffer=1048576000 push`.
- In this shell `grep` is ugrep: a pattern starting with "-" needs `-e`.

Later on 1/12 the memory folder itself was committed into the repo as `.claude/memory/` (7a8b1a1, main via PR #7 de99229) on the user's word, relayed by remotion-market-11: "i want commited it with the repo, not need gitignore" — after being warned that the repo is PUBLIC and the notes carry email addresses (catl@firegroup.io and four @trueprofit.io addresses), the Page id and Chrome profile names. catl@ and tinnt@trueprofit.io were already public in content/review/artifacts.json. Redacting or rewriting history was offered; do it only if the user asks.

Related: [[project-market-review]], [[project-vox-edition]], [[project-stock-skills]], [[project-cast-redesign]].
