---
name: project-whiteboard-chain
description: "Branch whiteboard-system (worktree ../remotion-market-whiteboard, from market-review-rally-attempt + trading-system merged): the PAPER / whiteboard edition of the Minervini chain (W0Intro … W6Selling, content/wb-*.json), built and rendered overnight 15→16/10/2026 after the user's 'white-board style' ask; plan artifact RYJPRq19BMNBmyuY6PbnV6; seven review pages + hub on catl"
metadata:
  node_type: memory
  type: project
  originSessionId: 8f14adfe-7301-49c4-93be-3ba98891df6d
  modified: 2026-10-16T14:40:00.000Z
---

On 2026-10-15 22:28 the user asked: "Follow the repo vox-video-ecomics and create a chain of video of trading-system with
white-board style and image of trading and market if needed. Force a branch from this branch to do it. Run with all
verify and humanize also director to ensure all both style and chart working perfectly. Run it as overnight and give me
the result on the morning." Built overnight (usage limit hit 23:10–01:30 and cut four design agents mid-run; resumed).

**Why:** they liked the whiteboard Introduction film of ../vox-video-economics/whiteboard-intro (paper #F5EBD7, ink,
red/blue markers, yellow highlighter, Patrick Hand, Open Peeps, Tabler icons, a drawing hand from srt-whiteboard-animation)
and want the Minervini chain told that way, FireAnt photos only where the numbers are real.

**How to apply:**
- Branch `whiteboard-system` in worktree /Users/zion/Documents/remotion-market-whiteboard (node_modules, out, .tts-cache,
  .review-cache, public/shots, public/voiceover symlinked to the main checkout). It merged `trading-system` (beb5990) and
  the 15/10 uncommitted part 2/3 revamps of ../remotion-market-trading-system (commit 6e74e5a), so both chains coexist:
  M* = dark, W* = paper. Not pushed. Plan page (catl): https://claude.ai/artifact/RYJPRq19BMNBmyuY6PbnV6.
- Style: `style: "paper"` on a reel (src/paper.ts StyleContext) restyles the whole shell; new visual `whiteboard`
  (src/scenes/Whiteboard.tsx, pure timing/geometry in src/lib/boardSchedule.ts — Node imports the .ts directly) with
  elements heading/text/icon/peep/stamp/box/arrow/path/bubble/photo drawn serially by ONE hand per beat (hand parks
  off-frame when idle). Vocabulary + rules: scripts/wb/README.md. Loop: scripts/wb/lint.mjs (1 s) → scripts/wb/preview.mjs
  (one bundle, stills per beat, --mid; --review writes the review page's stills) → Read the JPGs. verify check `whiteboard`
  = scripts/wb/checks.mjs via content/whiteboard/rules.json `extraChecks` (rules.mjs resolves an `extends` chain; the rules
  file COPIES the voice block because tts_takes.py reads it raw). A beat must END on a high element (y < ~500) or the
  hand's wrist sits on the headline in the beat-end still (director, both rounds).
- Content: content/wb-<name>.json scaffolded by scripts/wb/scaffold.mjs from the dark reels (ids `wb-…`, narration/beats
  verbatim so the sentence cache hits; photo scenes keep ImagePanel on a pinned paper card). Three wb-vcp sentences
  reworded (the listener never heard "Theo Wyckoff" — Whisper writes ICOB/OICOP for "oai cóp" — and a dense VHM/LPB
  sentence was split). Videos: out/whiteboard/p<n>-wb-<name>.mp4 (scripts/lib/outputs.mjs reads
  content/whiteboard/series.json too), all seven rendered 16/10 ~02:00, durations match the content, no hold > 4,5 s
  (freezedetect) after two static payoff shots were turned into slow pushes.
- Voice from the worktree MUST pass `--ref=/Users/zion/Documents/remotion-market/assets/voices/ref_ThanhBinh_khac_24k.wav`
  (the opener: the remotion-market-intro worktree's path) — the absolute ref path is in the cache key; pre-voice on COPIES
  of the content (.review-cache/staging/*-prevoice.json) while agents own the real files, then `--reassemble --retime` on
  the real file, then tts_takes.py --rebuild, then `render --no-voice`.
- Review pages (catl): content/whiteboard/artifacts.json (opener C2EL7sCTpPrtacPZ3CrVFs, part 1 HyeqkAR3hSnWSvegtHHsVe,
  part 2 4KYE2UHSYSQY31ahmBidLU, part 4 Cb7N7fhoVJTujxc91jK288, part 5 3ARh2mqBfkixzoWygQEBpy, part 6
  2EAK2kNLWpfc9zxz6oRVKe, part 3 8e3QeMmFaWju6QMu1q9uSn, hub F2zXRQqXNucoDbV9BFQSEJ — published 16/10 ~02:05; the hub
  is out/whiteboard/hub via `hub.mjs --series=content/whiteboard/series.json --links=content/whiteboard/artifacts.json --out=…`). Publish with root = the MAIN checkout's out/review/<name>
  (the Artifact tool refuses a root outside the working directory; out/ is a symlink). Titles "Bảng trắng · Phần n · …".
- Reviews that ran: humanizer (no narration edits, two headings reworded), director rounds 1–2 (hand-on-headline beat
  endings fixed; photo-scene notes left as the dark reels' approved designs), viewer round 1 (SHB chart pinned where part 2
  says "chart này"; board captions ≥ 32 px). Leftovers the user may want: the intro map scene precedes the hook in every
  part (their 8/10 choice), part 1's states scene before the DD definition (their 12/10 order), photo-scene labels near the
  card edges (dark designs).
**16/10 revamp (user, 12:28: "Using the drawthing to make it more visual, the character must be consistented for each role
… the character must have its emotion base on the first visual with loss and win … result on tonight"):**
- "drawthing" = the hand-drawn board elements (no Draw Things app on this Mac, nothing on :7860 — checked).
- The CAST: content/whiteboard/cast.json → scripts/wb/cast.mjs (composes Open Peeps parts vendored in
  scripts/wb/open-peeps, MIT) → public/whiteboard/cast/<who>-<mood>[-<pose>].svg; `cast.mjs sheet` → out/wb-preview/cast-sheet.png.
  Roles: trader (blue tee, the viewer), shark (grey hair, sunglasses, black blazer), crowd-a / crowd-b (grey). Element
  {kind:'peep', who, mood, pose}; loose `name` busts no longer used for these roles. Only bodies that take the role colour
  are poses (PointingUp/Paper/Explaining draw a black or striped shirt → dropped).
- Emotion meaning fixed by the opener: loss → sad/fear/tired/angry, win → happy/joy, discipline → calm (coffee =
  đứng ngoài, computer = watching), FOMO → awe; crowd fear when dumping; shark sly accumulating, joy marking up. The
  opener's counterpoint board is the explicit same-trader loss/win pair; part 6 "Hai cách bán" repeats it.
- A face change = the same `who` at the same x/y/h with another mood (Whiteboard.tsx hides the old face once the new one
  is drawn; lint skips the overlap).
- Hand: leaves the frame at EVERY beat change (PACE.leaveAtBeat 0.22 s, beats end 0.35 s before the next) and inside a
  beat after pauses > 0.8 s; slides sideways off the right edge (never down across the headline); follows the board's
  push-in. Both director batches' MUSTs were this idle-hand pattern.
- Paper reels no longer fade to black between scenes (Reel.tsx PaperChrome: sheet + ticker + footer constant).
- Pinned-photo captions 30 px inside the card (polaroid).
- Director reports: scratchpad reports/director-3a.md (intro, pivot, stoploss, selling) and director-3b.md (timing,
  filter, vcp). Commits ba13999 (cast framework), 826d070 (paper chrome), 38e93bf (boards by four agents), 56d0930
  (hand rule + director fixes), 55da43b (face changes draw over the old face). All seven re-rendered 16/10 21:05–21:21 (durations match, 0 holds), the seven review pages + hub republished as Version 2 at their links ~21:25. Approvals were the orchestrator's, not the user's.
22/10 (user): opener scene 5 (wb-intro-counterpoint) rewritten — S2 "Mua theo đám đông mà không có hệ thống thì lãi tưởng mình giỏi, lỗ lại đổ tại lái, nên lần sau vẫn sai y như cũ." and S3 "Còn người có hệ thống thì chốt lãi theo đúng kế hoạch, và lần sau cứ thế làm lại." (the old S3 "Theo hệ thống, lý do mua ghi trước…" was removed: the user said it overlapped the sentence above); headlines Người chốt lãi/Người gồng lỗ · Thiếu hệ thống/Lần sau vẫn sai y như cũ · Người có hệ thống/Chốt lãi đúng kế hoạch; board GỒNG LỖ vs CHỐT LÃI stamps. Re-voiced with --reassemble --only (2 new takes heard), rendered 98,5 s, page C2EL7… v3 + hub v3 on catl. The dark opener (content/intro.json) still has the old lines.
22/10 evening: the user asked whether the chain uses the LATEST vox-video-economics ("gsap and drawthing"). It does not: it is built from the 13–15/10 whiteboard-intro + hybrid-intro. Newer there: series-scenes (16/10, one wall per film) and natural-test (17–18/10: characters from the Draw Things APP, FLUX.2 klein 4B, API at Settings > API Server, HTTP port 7860, mflux fallback in natural-test/.venv-mflux; traced into pen lines; face-layer swaps; Tegaki letter-by-letter text; natural hand). "drawthing" on 16/10 most likely meant the Draw Things app (not installed then). Tegaki's 13 bundled fonts carry NO Vietnamese letters. The user asked to pilot on the opener only, overview first: plan page https://claude.ai/artifact/BkCFBv3PFBbmWNuJQEEWF9 (catl), 3 decisions pending (cast source, Vietnamese handwriting, layout); nothing built yet.
23/10 (session remotion-market-0a, for the vox edition): scene 01 S0 is now "Vì sao bạn cứ thua lỗ trên thị trường chứng
khoán?" — the shared voiceover/01-wb-intro-hook.wav was re-voiced, and content/wb-intro.json here got the same narration,
duration 11.8, sentenceStarts and beat at (uncommitted; verify W0Intro 0 errors). The rendered p0-wb-intro.mp4 still has
the old line until W0Intro is re-rendered. See [[project-vox-edition]].
- 23/10 ~15:15 OLD VIDEOS REMOVED (user: "remove for me all old video since the trading-system already using the newest
  format and structure, background, character"): 95 trading-system renders and page previews (1.1 GB) moved to
  ~/.Trash/remotion-market-old-videos-20261023/ and DELETED for good when the user had the Trash emptied (15:25): every out/minervini/** (dark M-series, archives,
  hubs), out/whiteboard/** (W0–W6 + hub), out/review/{intro,leaders,pivot,selling,stages,stoploss,template,timing,vcp,
  wb-*}/**/video, out/vox/archive (chart V0Intro), out/vox/p0-vox-intro-{dots,cream}.mp4, out/vox/{compare,papers}/video,
  out/vox-preview/**. KEPT: out/vox/p0-vox-intro.mp4 (cream-smooth), all market-review dailies/weeklies, channel.mp4.
  Published pages keep their own uploaded copies. Parts 1–6 now have NO local render; the next ones are vox.
Related: [[project-trading-system-series]], [[reference-vox-director]], [[feedback-review-artifact]], [[feedback-orchestrator-role]].
