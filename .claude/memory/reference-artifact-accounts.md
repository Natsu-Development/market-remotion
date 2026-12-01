---
name: reference-artifact-accounts
description: "claude.ai artifacts of this repo live on catl@trueprofit.io and tinnt@trueprofit.io (Claude Code was also switched to triettm 23/10 and phatnt 28/11); \"not found\" on a page means the other account, not a deletion; user 12/10 chose catl for part 1"
metadata:
  node_type: memory
  type: reference
  originSessionId: 9e21e217-a5b3-4dff-b4c0-c207e4517412
  modified: 2026-10-17T00:10:00.000Z
---

Claude Code sessions here have been signed in to two claude.ai accounts, and an artifact is only readable/publishable
from the account that owns it:
- **catl@trueprofit.io** — every page up to 9/10 morning: daily pages 4JnuezakLbzxCZdZ926MoR (to 5/10), 6/10
  X1MaSjCzNh9iqi26SVFroK, 7/10 JpLNCm6hjJWKvSFLJdFT4r, 8/10 PyKdbY8LnDeVyZJEhDXrWE; the series' first pages (P1–P8
  by old ids, hub QcqMVGm51hLDUJcRSi9Wzb, opener G9Zp7nf13MwYsPrdFitX9c); weekly test 9U1Po6xiUKoyMLeJzUs7DA. All
  still listed on 12/10.
- **tinnt@trueprofit.io** — a session switched to it on 9/10 ~20:30 ICT; everything published after that from
  that session: opener P5DuvjWoDcBAVkjMZWjhpq, hub WmjeoreqCkA6Gf5AKRXrEe, part pages in content/system/artifacts.json
  (part 1 = 675ufekC3EwRJ5bsMADT6T), 9/10 daily F3fKNdeiYPEfMpWr65bhdo.

The "account-wide cleanup on 9/10" in older notes was this switch: the pages were never deleted. content/review/artifacts.json
marks the 5/10–8/10 daily pages `deleted` because a tinnt session could not read them — they exist on catl.

On 12/10 the user, asked which account part 1's page should go to, answered "Publish with artifact catl claude
account": part 1 (M8Timing) review page = https://claude.ai/artifact/15YnMCPfmSz2nVxyrw9n58 (catl, v7, the reel's
original page).

14/10: user "Update the artifact with lastest chain" (session on catl) → the whole series now lives on catl: hub
QcqMVGm51hLDUJcRSi9Wzb v10 (new order, 9 videos), opener G9Zp7nf13MwYsPrdFitX9c v12, parts 2–8 at their FIRST ids (XBhSg…,
Rm1pS…, LujeC…, LSrnb…, N7aqD…, AdcZC…, WtP5b…, all v7), part 1 15YnMCPfmSz2nVxyrw9n58. content/system/artifacts.json holds
these catl links (commit beb5990); the tinnt copies (P5Duvj…, Wmjeo…, KGXT3d…, 675ufek…) are stale — publish to catl.

How to apply: when a registry link reads "not found", check the account (session context's userEmail) and
`Artifact list` before concluding a deletion; ask which account to publish to rather than creating a stray link.
Related: [[project-trading-system-series]], [[project-market-review]], [[feedback-review-artifact]].

17/10: the weekly of week 12/10 → 16/10 is https://claude.ai/artifact/3AVyMR7C9is8etx1AZ26ic. It is on TINNT, not catl:
on 17/10 a session signed in as tinnt (~/.claude.json oauthAccount) listed it under `Artifact list` "mine" next to the
tinnt-only pages (P5Duvj…, Wmjeo…, F3fKN…, QPSCT…), with none of the catl pages. The 9/10 weekly QPSCTBaTfEqhLggU2Ymtsp is
on tinnt too.

16/10: the WHITEBOARD chain's pages are all on CATL: plan RYJPRq19BMNBmyuY6PbnV6, hub F2zXRQqXNucoDbV9BFQSEJ and the seven
part pages in content/whiteboard/artifacts.json (worktree ../remotion-market-whiteboard), v2 published 16/10 ~21:25. On
17/10 Claude Code was switched to tinnt and their watches ended "artifact not found": that is the account switch, not
a deletion. Republish them only from a catl-signed session.

23/10 ~12:00: Claude Code switched to a THIRD account, triettm@trueprofit.io (only unrelated artifacts listed). The vox
edition's pages live on catl: comparison 3NUR9F9fcfkQesYMCGCQfk, background gallery VXrJ7RJ9RBqDsuW6JMAgtb — their watches
ended "not found" because of the switch, not a deletion. Ask before publishing copies on another account.

28/11: Claude Code switched to a FOURTH account, phatnt@trueprofit.io (lists only unrelated QA/TrueProfit pages). The
vox cast review page X5VQRnmbvak7SKZmrPgjjM (v7, catl) and the cast plan page 2MYYHM7QviHcu2NEpAofHT (catl) ended their watches "artifact not found" because of the switch, not a
deletion. Republish or update it only from a catl-signed session; ask before making a copy elsewhere.
