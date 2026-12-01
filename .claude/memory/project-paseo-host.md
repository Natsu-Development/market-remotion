---
name: project-paseo-host
description: "Since 4/11 sessions run under Paseo.app (sh.paseo.desktop); macOS privacy grants for shoot_real/fb.py must be on Paseo, not Terminal"
metadata:
  node_type: memory
  type: project
  originSessionId: ef50a545-df7f-42d5-be83-b00ad0adef6e
  modified: 2026-11-04T09:00:17.055Z
---

From 2026-11-04 the user runs Claude Code through Paseo: Paseo.app → Paseo Supervisor → Paseo Daemon → claude, started with `--permission-mode bypassPermissions`. macOS credits every child (shell, python, screencapture) to Paseo.app (responsible pid), so Accessibility, Screen Recording and Full Disk Access have to be granted to **Paseo**, not Terminal.

State on 2026-11-04: Accessibility, Screen Recording, Input Monitoring and Full Disk Access were OFF. Automation → Chrome and → System Events were ON. There were no deny rules and no sandbox, and the Orca hooks did nothing under Paseo. Request dialogs for Accessibility and Screen Recording were sent. The user wants Paseo to have "full permission".

Update 2026-11-04 ~15:46: the user granted Accessibility and Screen Recording and Paseo was relaunched. Every Paseo session restarts under a new name (9c → 8e, ab → c0) but keeps its sessionId. Both checks read True after that. The FIRST screencaptures after the grant got a one-time macOS dialog baked into the photo: "“Paseo” is requesting to bypass the system private window picker and directly access your screen and audio" (Allow / Open System Settings), centred over the chart. It stayed until the user clicked Allow, which spoiled 3 of the 5 FireAnt photos of the 4/11 daily (vnindex-daily, msb, ors). Stock calibration did NOT catch it (p90 stayed ~1 px); only the index p90 jumped (13,7 px vs ~2). Those three were reshot clean.

**Why:** without Accessibility and Screen Recording, shoot_real.py (FireAnt), publish-video and share-groups fail in a Paseo session ([[project-screenshot-sources]], [[project-publish-video]]).

**How to apply:** before a FireAnt shoot or an FB run in a Paseo session, check the grants without prompting: AXIsProcessTrusted and CGPreflightScreenCaptureAccess through ctypes, and `sqlite3 -readonly` on ~/Library/Application Support/com.apple.TCC/TCC.db as the Full Disk Access test. Relaunching Paseo kills every running agent, so only do it when nothing is running. Look at every photo shot right after a new grant (Read the PNG) before handing it on, because a system dialog can sit inside it. A session in Orca is NOT a way round a missing Paseo grant: that is cross-session permission laundering, so ask the user instead (4/11 they chose to grant Paseo).

Update 2026-11-04 ~16:10 — Paseo sessions have NO Artifact tool. They run claude in SDK mode (stream-json), and ToolSearch finds no Artifact / ArtifactData / ArtifactCheck there; the grants don't change that. So a Paseo session can neither publish a review page nor read the page db ("Soi thêm mã" requests, `requests/<date>`). The Claude Docs connector IS present, but a doc can only take images through `upload_asset`, which belongs to the Artifact tool, so a doc made from Paseo is text only (no stills, no video, no db box). The user's call, 4/11: "ok allow from the orca first". The Paseo session builds out/review/<…>/ and an idle Orca-hosted session (remotion-market-2c on 4/11) publishes it as a NEW artifact via SendMessage and runs `artifacts.mjs set`, then republishes the same URL with the video. This is a tool the Paseo session lacks, not a permission it was denied, so it is not laundering; the FireAnt shoot after a missing macOS grant still is. Related: [[feedback-review-artifact]], [[project-market-review]].
