---
name: project-trading-system-series
description: "Trading-system chain: the LIVE edition is vox (branch whiteboard-vox, page L3TbwWyAgNyQXKxTRZ3hBx = opener + part 1). Dark M and whiteboard W editions are history; their worktrees were removed 8/11 (branches trading-system, trading-system-intro, whiteboard-system kept, none pushed)"
metadata:
  node_type: memory
  type: project
  originSessionId: f2fb7220-0c24-4688-92af-83e8f46efbc5
  modified: 2026-10-07T11:39:47.472Z
---

On 2026-10-07 the user asked: "Create another branch name like trading-system, do a chain of the video relate to the
trading system of M Ovini [Minervini]. Each part is the one concept and individual video. Give me each part first with
each video to review." Mid-run they set a goal: "Do without asking anything, complete and show me the result of chain
video and each part." So the parts were built, approved by me on their behalf, voiced and rendered without a stop.

**Why:** they want the system behind the daily review (Trend Template, RS, DD/FTD, holder roles) taught as a series.

**How to apply:**
- Branch `trading-system` (from market-review-holder-roles @0d8aeed). Series spec: content/system/series.json
  (parts 1–8: stages SHB · template MSB vs FPT · leaders PET vs VN-Index · vcp VHM · pivot MSB 23/9 · stoploss PVT 23/4 ·
  selling MSR · timing VN-Index DD/FTD), Composition ids M1Stages … M8Timing in src/Root.tsx.
- Pipeline: scripts/system/shots.mjs (FireAnt real Chrome on the VNINDEX tab, `--zoom-out/--zoom-at=916` for 52-week /
  2-year views; calib_wide.py calibrates zoomed photos from FireAnt's MA tags + curves) → measure.mjs (SSI bars →
  content/<name>.system.json, enrich adds it as `system`) → brief → enrich → place.mjs (marks/shots in dates/prices from
  content/system/<name>.marks.json, plate-room settles labels) → one writer per reel → verify → review-page → artifact.
- Rules: content/system/rules.json `extends` content-rules.json (scripts/lib/rules.mjs) — market-review's voice
  (tickers spelled, MA200/RS/FTD lexicon) + date/MA-period exemptions; new unmeasured terms: pivot, Minervini, Trend Template, MA150.
- Artifact links per part: content/system/artifacts.json; series page from scripts/system/hub.mjs.
- 23/10 ~15:15 OLD VIDEOS REMOVED (user: "remove for me all old video since the trading-system already using the newest
  format and structure, background, character"): 95 trading-system renders and page previews (1.1 GB) moved to
  ~/.Trash/remotion-market-old-videos-20261023/ and DELETED for good when the user had the Trash emptied (15:25): every out/minervini/** (dark M-series, archives,
  hubs), out/whiteboard/** (W0–W6 + hub), out/review/{intro,leaders,pivot,selling,stages,stoploss,template,timing,vcp,
  wb-*}/**/video, out/vox/archive (chart V0Intro), out/vox/p0-vox-intro-{dots,cream}.mp4, out/vox/{compare,papers}/video,
  out/vox-preview/**. KEPT: out/vox/p0-vox-intro.mp4 (cream-smooth), all market-review dailies/weeklies, channel.mp4.
  Published pages keep their own uploaded copies. Parts 1–6 now have NO local render; the next ones are vox.
Related: [[project-market-review]], [[feedback-review-artifact]], [[feedback-photos-over-drawn-charts]].

Published review artifacts (one per part, republish the same out/review/<name>/index.html to keep the link):
P1 stages XBhSgmvJWPoqqCqdTfESJF · P2 template Rm1pSB3V9HjqDq1dPG9KqK · P3 leaders LujeCBmMBdJ4Dq4bTT8mAm · P4 vcp LSrnbtg3V8TaTrPYR8cWkn ·
P5 pivot N7aqDrMAKjLrbsgg8NeGP1 · P6 stoploss AdcZCY6VXK4hGgAWrpSjr2 · P7 selling WtP5btFzFrpd8yhXq8nFKT · P8 timing 15YnMCPfmSz2nVxyrw9n58
(claude.ai/artifact/<id>; also content/system/artifacts.json). Videos → out/minervini/p<N>-<name>.mp4.
Choices made without the user (they said "do without asking"): approved all eight myself; VHM pivot = last contraction high 50,22
(1/4 locked at the ceiling, 2/4 the volume day); P7's last scene copies the 7/10 daily review's MSR holder role (dưới 63,20 chốt 1/2);
the two VN-Index photos (P3, P8) had FireAnt's legend text over the 1933 top painted out (UI text only, sidecar notes it);
prices are FireAnt/SSI adjusted values, not rounded to the HOSE step; Ticker.tsx now prints a stock's quote at 2 decimals.

Final state 2026-10-07 22:05: all eight rendered (out/minervini/p1-stages … p8-timing.mp4, 58,6–90,0 s, 10:06 total, every
sentence heard), each review artifact republished with its video, series page artifact QcqMVGm51hLDUJcRSi9Wzb (scripts/system/hub.mjs).
Lanes used: voice strictly one reel at a time (tts_takes shares .tts-cache files), renders on a separate CPU lane. Unresolved-after-18
sentences were reworded keeping sentence counts (see CLAUDE.md debug line). Side effect: P8's outro sentence equals Channel's, so its
picked take made Channel's verify voice-heard add "channel-outro: a take was picked after the track was built" — Channel untouched,
fixed by Channel's next tts_takes --rebuild. Branch work left UNCOMMITTED (no commit asked).

Update 2026-10-08 — the opener, part 0 (`M0Intro`, name `intro`). User: "the Minervini system not has the start for the system
learn since it fan-out directly to the concept … have the video of the start talk about the importance of the trading system
first and append it with Minervini system to easy attractive and more meaningful."
- Where: another session committed the series to `trading-system` (db15cf9, 8/10 17:28) and put the shared tree back on `main`
  (the 8/10 daily was voicing there), so the opener was built in a git worktree `/Users/zion/Documents/remotion-market-intro`
  on branch `trading-system-intro` (from trading-system), uncommitted. node_modules and out/ are symlinks to the main repo;
  public/shots/system, assets/voices and .review-cache/system/bars were copied in (all gitignored). Not committed — ask.
- Design (arc pas, 8 scenes): hook SHB −44,44% needs +80% to get back to the top → warning: the latest exit is the close under
  MA200 (25/3/2026, 14,78), then −27,94% more → concept: a system = rules written before the order, four questions (mua mã nào ·
  mua lúc nào · bán khi nào · khi nào đứng ngoài) pinned on MSB → concept: SEPA of Mark Minervini (titles 1997, 2021 only, no
  returns on purpose) on VHM's base → action ×3: the answers = parts 1–3 / 4–7 on the same MSB chart, part 8 on VN-Index
  (+ the daily review counts these sessions) → outro "để xem trọn tám phần".
- No new photo or figure: series.json part 0 has `copyFrom` (+ `edited` for the painted VN-Index photo, shots.mjs) and
  `composes`: measure.mjs `intro` reads the parts' system.json and runs after them. Lexicon added: SEPA → "xê pa", Mark → "Mác"
  (unmeasured). Review artifact https://claude.ai/artifact/G9Zp7nf13MwYsPrdFitX9c (content/system/artifacts.json `intro`).
  User approved 8/10 ("approve"): rendered out/minervini/p0-intro.mp4 (88,0 s, 28/28 sentences heard — the hook's 44,44%
  needed round 2), frame-audit clean after two post-render label fixes (dropped the 'Đỉnh 19,17' plate in the hook: it
  jumped a frame mid-move and plate-room has no room above the red arrow's box; merged 'Phần 8 · 6 phiên phân phối' into the
  2/6 vline label, until 0). Review artifact v2 carries the video; series hub QcqMVGm51hLDUJcRSi9Wzb v5 lists the opener
  first (9 videos, 11:33). To get the parts' verify chips right in the worktree, the parts' voice tracks, manifests and
  _heard.json clips were copied in from the main checkout (take files stay at their absolute main-repo paths).

Update 2026-10-08 night (orchestrator session remotion-market-af; 3a = parts builder in worktree
../remotion-market-trading-system, 82 = opener builder in ../remotion-market-intro):
- User: "commit all change to this branch [trading-system] to easy review and separate from the existed code" —
  ALL trading-system work is committed on branch `trading-system` (never main / market-review-*); the opener's
  branch `trading-system-intro` is merged into it. The branch is checked out in the trading-system worktree, so the
  main checkout cannot switch to it — work there.
- User's opener spec (v2): the intro is about trading systems in general — purpose → importance → without vs with →
  how a system works with the market overall → trader behaviour without vs with; NO Minervini content (no SEPA/Trend
  Template/VCP/pivot/RS, no parts walkthrough), NO stocks (VN-Index only); one bridge line to part 1 at the end.
- Every part opens on scene `<name>-intro` (series map, "Hệ thống Minervini, phần N: <topic>.", link to the previous
  part; outro names the next; part 8 closes the series) — scripts/system/intro.mjs from series.json.
- User asked for a director + viewer review of the whole chain; the orchestrator approves on their behalf ("Not ask me
  for anything").

Update 2026-10-09 ~00:15 — opener v2 (v1 committed as 1ff1250 on trading-system-intro at the orchestrator's request). The user
rejected v1's approach ("not need mention the technical concept … not need get the example in the intro", then via the
orchestrator session remotion-market-af: "just introduce about the trading-system and the importance of it, not need the content
of Minervini system … purpose, importance, diff from not have … and have …, how's it working overall with the market and behavior
of trader"). The user set up remotion-market-af at 23:37 8/10 to coordinate the chain (3a builds parts 1–8 openings in worktree
/Users/zion/Documents/remotion-market-trading-system; "Not ask me for anything"; they review everything the morning of 9/10).
v2 = 7 scenes, VN-Index only (Channel's monthly/weekly photos as unmarked B-roll with price-only crops; the 2026 daily photo for
phase boxes and behaviour labels, words only), no digits on screen except "Phần 1" (ticker false), hook from a research agent
("Phím hàng báo mua. Còn ai báo bán?"), contract line for part 6: "lỗ một nửa thì phải lãi gấp đôi mới về bờ", eyebrow
"Hệ thống Minervini · Mở đầu", title "… · Vì sao cần hệ thống giao dịch" (= series map row 0), outro line2 "Phần 1 · Bốn giai
đoạn", card "Phần tiếp theo: Bốn giai đoạn của cổ phiếu". Process with the orchestrator: publish review page → its director +
viewer agents review → one fix round → it approves → voice under the shared lane lock (mkdir .tts-cache/LANE.lock in the MAIN
repo; LANE.wait-remotion-market-82 while waiting) → render → republish → commit v2 → copy photos + voice files into the main
checkout's public/ (no overwrite without asking).

Done 2026-10-09 00:45 — opener v2 rendered (out/minervini/p0-intro.mp4, 72,49 s; v1 kept as p0-intro-v1.mp4), review artifact
G9Zp7nf13MwYsPrdFitX9c v5 with the video, committed 839ce4b on trading-system-intro (parent 1ff1250 = v1), 3a merges into
trading-system. Round-2 fixes (orchestrator's director D16–D21 + viewer V15–V19): hook opens tight on the 2022 fall with a red
box "Lúc sập, ai báo bán?"; four question labels on the weekly chart; circled top week "Có quy tắc: chốt lãi" / "Theo phím: gồng
lỗ"; loss math on the headline while spoken; range box "Đi ngang · mua ít, chờ hướng"; behaviour labels with arrow connectors;
FireAnt's blue MA-cross "+" painted out of the intro's daily photo (sidecar `edited2`); outro "phần một trong tám phần". v2
photos + 7 voice files copied into the main checkout's public/ (the trading-system worktree symlinks public/ and .tts-cache to
main). 00:52 9/10: manifests/intro.json + 69 _heard clips merged (add-only, under LANE.lock) into main's .tts-cache; 3a merged
839ce4b into trading-system (167a3a2) and `verify M0Intro` passes there (voice-heard 19/19). Keep the worktree
/Users/zion/Documents/remotion-market-intro: the manifest's take paths point into its .tts-cache. Hub page = 3a's job (one
republish after its final merge with all nine videos).

Done 2026-10-09 02:10 — parts 1–8 open on their topic and link the chain (3a, worktree ../remotion-market-trading-system,
branch trading-system; final commit 585b357, nothing pushed). User 8/10: "Each part need the introduce of its content about
this part … each video not have linked together about the trading-system topic".
- Every part opens on scene `<name>-intro` (role `intro`, act blue): sentence 1 "Hệ thống Minervini, phần N: <topic>.",
  sentence 2 links the part before (part 1: the opener's market phases → the four stock stages); panel `series`
  (src/scenes/SeriesMap.tsx, the imagePanel box): opener row "Vì sao cần hệ thống giao dịch" (dot badge, MỞ ĐẦU tag, never
  counted) + 8 rows, this one lit, beat 2 "Phần trước"/"Tiếp theo". `done`/`first` = part 8's recap (whole map lit,
  "Trước hết" on the market row).
- ONE title per part = series.json `short` (map row = "Phần N · <short>" = the previous outro's line 2 = its card "Phần tiếp
  theo: <short>", eyebrow "Phần tiếp theo"); P1's headline stays "Phần 1 · Bốn giai đoạn" (agreed with the opener). Part 8:
  outro eyebrow "Hết chuỗi", card "Hết chuỗi · xem lại từ phần mở đầu", closing sentence, `recap` scene before the outro.
- Everything above is written by `node scripts/system/intro.mjs` from series.json (`intro`, `introBeats`, `next`,
  `closing`, `outroBeats`, `outroCard`, `outroEyebrow`, `recap`); it skips n = 0 and drops stale voice fields
  (scripts/system/lib/unvoice.mjs; CLI scripts/system/unvoice.mjs after hand edits). Re-run it after any re-enrich.
- Rules: content/system/rules.json arc.firstRole ["intro","hook"] (verify accepts a list — the opener opens on its hook),
  roles intro + recap, outro job restated so the hand-off may name a term. tts_takes.py --rebuild passes the manifest's
  ref_audio to voiceover.mjs (cache keys hold the absolute reference path; from a worktree voice with
  `--ref=/Users/zion/Documents/remotion-market/assets/voices/ref_ThanhBinh_khac_24k.wav`).
- Round-1 director/viewer fixes in every body (P6 counterpoint answers "giữ thì đã lãi?", P8 = 8/10 sixth DD from SSI-final,
  timing.system.json `after`), commit 16b0546. Renders: p1 1:42 · p2 1:31 · p3 1:10 · p4 1:34 · p5 1:12 · p6 1:23 · p7 1:27 ·
  p8 1:53 (over the 105 s warn band) · opener 1:12; verify 0 errors on all nine, voice-heard 208 sentences. Review artifacts v5
  with videos; hub QcqMVGm51hLDUJcRSi9Wzb v6 (13:05).
- place.mjs prefers `<photo>-clean.png` with the fixed masks only (fixed 9/10, commit after 585b357); hub P8 card reads `after`.
- Polish 9/10 02:40 (orchestrator's final pass said SHIP): commit 10d6322 — labels off candles (P6 counterpoint, P8 evidence-4),
  no still frame > 5 s: pans/tilts pinned at the crop edge (camAt clamps half the drift) became slow zooms; SeriesMap and the
  series' Outro (`drift`, opt-in) push in over DRIFT. Measure holds with `ffmpeg -vf freezedetect=n=0.002:d=4.5`. intro.mjs keeps
  an approved reel approved on a layout-only run. Review pages v6, hub v8. NEVER `git checkout -- content/` with uncommitted
  marks edits in the tree (it wiped the polish once; re-applied from the scripted edits).
Later 9/10 night: the chain's polish round added outro drift (no frozen frame > ~5 s); 3a re-renders M0Intro from the
trading-system worktree (narration/voice unchanged), keeps my render as out/minervini/p0-intro-82.mp4 and republishes
G9Zp7nf13MwYsPrdFitX9c — the opener now lives on branch trading-system.
- 9/10 02:50 commit 55ccacd: the opener's outro card drifts too (p0 longest hold 4,2 s; 82's render kept as
  p0-intro-82.mp4); opener page G9Zp7nf13MwYsPrdFitX9c v6 (82's page kept, only the video swapped + a note), hub v9.

FINAL 2026-10-09 ~02:50 (orchestrated overnight; user reviews in the morning): branch trading-system HEAD 55ccacd, tree
clean, NOT pushed (11 commits on db15cf9: openings 4500527, opener v1 merge 2972889, firstRole dd6a513, round-1 fixes 16b0546,
opener v2 839ce4b + merge 167a3a2, renders+hub 585b357, hub P8 card 2d749b3, polish 10d6322, opener drift 55ccacd).
verify 9 reels 0 errors, 208/208 sentences heard. Videos out/minervini/: p0 72,5 s · p1 102,5 · p2 91,2 · p3 70,1 · p4 94,1 ·
p5 72,1 · p6 83,3 · p7 86,9 · p8 113,3 (13:06); backups p0-intro-v1.mp4 and p0-intro-82.mp4. Hub QcqMVGm51hLDUJcRSi9Wzb v9.
- Every part: scene `<name>-intro` (map: opener row + 8 parts, current lit; beat 2 tags Phần trước/Tiếp theo), sentence 1
  "Hệ thống Minervini, phần N: <topic>.", sentence 2 links back (P1 → opener's market phases); outro card "Phần tiếp theo:
  <short>"; P8 adds the 8/10 sixth DD (SSI final 532,7M vs 485,8M = ×1,10), a `recap` scene (whole map lit, market first) and
  eyebrow "Hết chuỗi". One title per part (P3 "Sức mạnh RS", P5 "Pivot và vùng mua", P7 "Khi nào bán").
- Opener v2 (7 scenes, VN-Index only): hook "Phím hàng báo mua. Còn ai báo bán?" → purpose → importance (contract line
  "lỗ một nửa thì phải lãi gấp đôi mới về bờ", P6 calls back to it) → without/with → market phases → behaviour → one
  Minervini bridge → outro "Phần 1 · Bốn giai đoạn".
- Accepted leftovers: P3 hook says "PET +10,7%" over the VN-Index photo; FireAnt F/S/D circles + MACD pane unmasked;
  P8 is 113 s (over the 105 s band). Main checkout's content/review/vnindex.daily.json still has the provisional 8/10
  volume 490 571 000 (SSI final 532 713 885) — market-review data, refreshed by the next daily pull.
- Worktree ../remotion-market-intro must stay: manifests/intro.json take paths point into its .tts-cache.

Update 2026-10-09 morning — opener v3/v4 (worktree ../remotion-market-trading-system, branch trading-system, uncommitted
on 55ccacd). v3: hook = the user's own words ("Vì sao bạn cứ thua lỗ trên chứng khoán? Mua theo phím, bán theo cảm xúc, không biết
mình đang làm gì. Không biết lúc nào thị trường đang nguy hiểm. Video này giúp bạn nhìn lại và hướng dẫn cách thoát khỏi vòng lặp
đó."), concept opens "Lối thoát bắt đầu từ một hệ thống giao dịch"; voiced (20/20 heard), NOT rendered (HOLD). v4 (user: "say more
about the pain of loss and lost of control … Using humannize skill to verify all of the text"): new scene 2 `intro-pain` (role
warning, act blue — acts can't go backwards before concept) on the hook's 2022 fall with feeling labels Hưng phấn → Hy vọng → Lo sợ
→ Hoảng loạn; the orchestrator ran /humanizer over all 8 scenes (F1–F4: pain opens "Vòng lặp ấy quen lắm: …", counterpoint S2
"Không có quy tắc, thắng hay thua đều không rõ vì đâu, nên không sửa được.", mechanism S2 split into two rules). User gate: "Show me
the artifact review first, after i say approve, go to render" — the orchestrator publishes out/review/intro to
G9Zp7nf13MwYsPrdFitX9c; voice (8 new/changed sentences, --reassemble --ref=<intro worktree ref>) and render only after approve.
Gotcha: voiceover --retime skips changes ≤ 0.01 s, so a 9.955 s track in a 9.94 s scene (298 frames) fails verify's cut-off
check — set the duration one frame up (9.96).
Then two user edits before approve (9/10 ~11:30): (1) "Edit the Mua theo phím to Mua theo dam dong, mua theo tin tuc, mua khi
fomo" — hook S2 "Mua theo đám đông, mua theo tin tức, mua khi FOMO, bán theo cảm xúc, …", plate "Theo đám đông: gồng lỗ", no "phím"
left in the reel, series lexicon FOMO → "phô mô" (unmeasured); (2) the promise "Video này giúp bạn nhìn lại và tìm đường thoát khỏi
vòng lặp đó." moved from the hook to the END of the pain scene (user: "the word say help and find the road must be the end of all
scene talk about the painful"); hook = 3 sentences/2 beats ending "…, và cứ thế lặp lại."; pain = 5 beats, last one pulls out over
the whole 2022 fall. verify counts words by whitespace — the orchestrator's counts ran one low (pain 59 > cap 58, "vẫn" dropped).
Later 9/10 (~13:00): user edits 3–7 before approve — scene 3 opens "Thứ bạn đang thiếu là một hệ thống giao dịch", headline "Có
hệ thống giao dịch / Và tuân thủ hệ thống đó"; scene 4 stresses loss of control and getting the money back, with the loss math ON
the chart ("−20% → +25%", "−50% → +100%", "2018 → 2020: −46,4%" from system.fall2018, which measure.mjs now computes from the SSI
monthly series); the opener names no system author and no part of the chain (outro: "cùng mình xây dựng hệ thống giao dịch của
chính bạn"). An account-wide artifact cleanup deleted G9Zp7nf13MwYsPrdFitX9c, the 8 part pages, the hub and the daily pages; the
opener's review page is now https://claude.ai/artifact/P5DuvjWoDcBAVkjMZWjhpq (published by remotion-market-af). After the user's
approve, remotion-market-3a runs voice (22 sentences, --ref = the intro worktree's reference path) → tts_takes → render → hub → commit.
- 9/10 14:05 commit 6ee30ea: opener v4 (82's content, the user's "pain of loss" edits; voiced + rendered by 3a after the user's
  approve): 97,28 s, 26/26 heard (FOMO → "phô mô", heard as "FOMO"), no hold ≥ 4,5 s. Voice the opener with
  `--reassemble --ref=/Users/zion/Documents/remotion-market-intro/assets/voices/ref_ThanhBinh_khac_24k.wav` (its cache keys
  use that path; the parts use the main repo's). The parts' review artifacts and the old hub were DELETED on the artifact
  side 9/10 (account-wide cleanup); orchestrator decision: don't recreate unless the user asks. Live: opener review
  P5DuvjWoDcBAVkjMZWjhpq, new hub WmjeoreqCkA6Gf5AKRXrEe (published from out/minervini/hub-20261009/; videos only, opener link
  only). content/system/artifacts.json = {intro, hub}.

Update 2026-10-09 afternoon (opener v4, commit 6ee30ea on trading-system, not pushed): the user re-shaped the opener in
seven edits + a director/trader review: hook = the user's three pains (đám đông / tin tức / FOMO, không biết mình đang làm
gì, không biết lúc nào nguy hiểm) ending "cứ thế lặp lại"; NEW scene 2 "Cảm giác thua lỗ" (feelings on the 2022 fall:
giấu cả nhà, bình quân giá để gỡ, mất kiểm soát, bán sạch đúng đáy → giá tăng → lần sau vẫn mua đuổi) ends on the user's
promise "Video này giúp bạn nhìn lại và tìm đường thoát khỏi vòng lặp đó"; scene 3 opens "Thứ bạn đang thiếu là một hệ
thống giao dịch" (no "Lối thoát"), headline "Có hệ thống giao dịch / Và tuân thủ hệ thống đó"; scene 4 shows the loss math
on the chart (−20% → +25%, −50% → +100% levels + real fall "2018 → 2020: −46,4%", measure.mjs system.fall2018); NO
Minervini mention and NO part mention anywhere in the opener (user: "not need mention any part of this chain"); outro
"…theo dõi Chứng Vịt, cùng mình xây dựng hệ thống giao dịch của chính bạn nhé" (card "Cùng xây hệ thống giao dịch của
chính bạn"). voice.lexicon FOMO → "phô mô" (heard as FOMO). 97,3 s, 26/26 heard, no hold ≥ 4,5 s.
ARTIFACTS: on 9/10 ~13:00 every artifact of this account newer than 23/9 was deleted on the artifact side (parts 1–8
pages, old hub QcqMVGm…, old opener G9Zp7…, daily-review pages). Local pages/videos intact. Recreated only: opener review
page https://claude.ai/artifact/P5DuvjWoDcBAVkjMZWjhpq and hub https://claude.ai/artifact/WmjeoreqCkA6Gf5AKRXrEe (source
out/minervini/hub-20261009/, nine videos 13:30, only the opener review link). Part pages NOT recreated unless the user asks.

Update 2026-10-09 20:45 (commit c3c296c): the eight part pages were republished as NEW artifacts after the deletion —
P1 KGXT3d9TfxeGFoYCd96SJR · P2 6pm7j6GAocdato4n1zmgzU · P3 YWxwUXKVNtvX5B4Hp9ZVWj · P4 HGXMH9qk9WxiPikypewFKC ·
P5 GJRPUJoesUV6ZdqcGy9CVB · P6 BAM29L9LUypZYbAZs2tLK4 · P7 PqeWF55d3W6vErKcVxbWfQ · P8 675ufekC3EwRJ5bsMADT6T
(also in content/system/artifacts.json); hub WmjeoreqCkA6Gf5AKRXrEe v2 links all nine; hub.mjs got `--out=<dir>`
(live hub source = out/minervini/hub-20261009/). Branch still not pushed.

2026-10-09 21:12: opener (p0-intro.mp4, v4) saved as a Facebook DRAFT on Page Chứng Vịt via /publish-video from the
trading-system worktree (`.publish-profile` symlinked in; `prep.mjs M0Intro --file=out/minervini/p0-intro.mp4`; caption
out/m0intro.caption.txt "Vì sao bạn cứ thua lỗ trên chứng khoán 📉 …"; auto-captions OFF, AI label OFF). Not posted —
the user posts it from Business Suite > Nội dung > Bản nháp.

Update 2026-10-11 (commit ef81b5d on trading-system, not pushed): the user re-shaped the chain twice more.
- NEW ORDER (user: "the market affect to mostly stock"): 1 timing (M8Timing) · 2 stages · 3 template · 4 leaders · 5 vcp ·
  6 pivot · 7 stoploss · 8 selling. Ids/stems unchanged; `n` in series.json drives the numbering; videos are
  out/minervini/p<n>-<name>.mp4 (scripts/lib/outputs.mjs refuses a wrong number); old-order renders in
  out/minervini/archive-old-order-20261011/. The recap scene lives in selling (selling-recap) with the series close;
  timing links back to the opener and forward-references parts 4 and 6.
- MA150 REMOVED (user: "Not need MA150 for my system"): Trend Template = SEVEN conditions (giá > MA200; MA200 lên ≥ 22
  phiên; MA50 > MA200; giá > MA50; ≥ 30% trên đáy 52T; ≤ 25% dưới đỉnh 52T; RS ≥ 70); re-measured on the 7/10 data:
  15/126 pass (DGW added), MSB 7/7, FPT 0/7. measure.mjs picks the universe pull on/before the series date.
- DISTRIBUTION-DAY TIERS of the series (user 11/10): 3 phiên = cảnh báo · 4 = nguy hiểm · 5 = rất nguy hiểm, chuẩn bị cho
  một nhịp giảm mạnh · 6 = điều chỉnh (kept). Constants in measure.mjs TIERS → timing.system.json `tiers` with dates
  (May: 19/5=3, 22/5=4, 27/5=5, 2/6=6; Oct: 24/9=3, 30/9=4, 2/10=5, 8/10=6). The daily market-review still uses
  4 chịu áp lực / 5 nguy hiểm / 6 điều chỉnh — NOT aligned (user not asked yet).
- Part-1 visuals (user): every down line carries its figure (hook arrow "1933,11 → 1651,2: −14,58%"); DD = red block arrows
  with plates, FTD = green arrow ("FTD 3/8 · +1,56% · KL ×1,07"); place.mjs has `dd`/`ftd` mark kinds. SeriesMap pushes
  in over the whole intro scene (no still frame ≥ 4,5 s anywhere).
- Artifacts (same links): parts 1–8 pages v3/v4, hub WmjeoreqCkA6Gf5AKRXrEe v3 (new order, review links), opener
  P5DuvjWoDcBAVkjMZWjhpq unchanged (no part mention, so no edit needed). Opener draft on Facebook is still the 9/10 one.

2026-10-12 (commit 9049b25): artifact titles by part for the gallery ("Minervini · Phần <n> · <short>", opener
"Minervini · Mở đầu · <concept>", hub "Hệ thống Minervini · 9 video") — review-page.mjs/hub.mjs derive them from
series.json via seriesPart() in scripts/lib/outputs.mjs; daily/weekly/Channel pages unchanged. HEAD 9049b25, not pushed.

2026-10-12 (commit 06d0f6d): part 1 — a red circle on each DD candle its sentence names (evidence-3: 19/5 b1, 22/5 b2,
2/6 b3; levels: 2/10 b0; 8/10 has no candle in the photo); hook beat-0 zoom 2.8 → 1.54. The painted-out FireAnt legend
patch over the May top in vnindex-daily-clean.png still ghosts at the ×2.5–2.8 zooms of the concept and evidence-3
scenes — only a re-shoot with the legend collapsed (user's real Chrome) removes it; offered, not done. Page v6, hub v5.

2026-10-12 (commit 18a1635): part 1 moved to a FRESH FireAnt photo public/shots/system/timing/vnindex-daily-v2.png shot
with the legend FOLDED (new shoot_real.py --collapse-legend: clicks the fold arrow, verifies the Volume/MA Cross rows are
gone, captures, clicks again and verifies they are back; also --pan-step, modifier keys cleared after Option+R). FireAnt
pins its latest bar to the right edge (pan can't hide it), so the strip after 8/10, the OHLC row and the coloured axis
tags are MASKED (visual.masks, reasons in series.json photos[].masks); calibration 150/150 bars 5/3 → 8/10, res_med
0.51 px. The painted "-clean" photo and its ghost are gone from part 1; 8/10 candle circled in levels. The OPENER still
uses the painted photo (ghost visible in intro-mechanism / intro-warning) — offered, not changed; part 4 shows none.
Page v7, hub v6.

2026-10-12 afternoon (session remotion-market-4f, after remotion-market-de hit its usage limit; Phase A only, nothing
voiced/rendered/committed): part 1 is uncommitted on 173f2f4 with the other session's welcome intro ("Chào mừng các
bạn …", "Ngài Thị Trường", Distribution Day / Follow-Through Day), hook ending "Đó chính là phiên phân phối" (holdTail
1.2) and a scene 02. The user rewrote two texts, one agent each (forks, shared lock on content/timing.json +
timing.marks.json): scene 02 `timing-states` = the user's promise split in four ("Khi hiểu được hết các khái niệm trên,
kết hợp chúng lại với nhau, bạn sẽ biết khi nào phải cẩn trọng, quan sát. Khi nào hạ dần tỷ trọng để đảm bảo an toàn.
Khi nào cần đứng ngoài hoàn toàn và chờ đợi tín hiệu. Và khi nào thì nên bắt đầu giải ngân lại.", eyebrow "Kết hợp DD
và FTD", beats 3 DD → 4–5 → 6 + correction box → FTD 3/8 + rise); levels = "Đối chiếu thị trường hiện tại với các quy
tắc ở trên. …" (user's "Mapping", said in Vietnamese), 2/10 fifth DD, 8/10 sixth, "đứng ngoài hoàn toàn, chờ tín hiệu
FTD để giải ngân lại", đáy 1651; eyebrow "Thị trường hiện tại". 16 sentences now unvoiced (intro 3, states 4, hook 3,
evidence-4 1, levels 5). verify 0 errors / 7 WARN, frame-audit clean. Page = catl account 15YnMCPfmSz2nVxyrw9n58 v7
(see [[reference-artifact-accounts]] — the "9/10 deletion" above was an account switch). Gotcha: plate-room sizes a
label for the widest LATER shot even when `until` ends it earlier (plate-room.mjs zMin ignores lifeOf), so an `until`
label in a close-up gets pushed far away — widen/shift that beat's framing instead of editing shared code.
Same afternoon, round 2 (direct, no agents): hook S0 "VN-Index lập đỉnh vào ngày mười chín tháng năm với tín hiệu ít ai
để ý." (user typed "19/5" — narration spells it; verify FAILs digits); evidence-3 S1 "Mười chín tháng năm, ngày tạo đỉnh,
đúng phiên thứ ba: thị trường vào vùng cảnh báo." — the user's version was 60 words (> 58 FAIL), so S3 lost "Ngày" and
"và" ("Hai tháng sáu, phiên thứ sáu xuất hiện, theo quy tắc …"). 18 sentences unvoiced now (intro 3, states 4, hook 3,
evidence-3 2, evidence-4 1, levels 5). Page v8 on catl 15YnMCPfmSz2nVxyrw9n58.
Round 3 same afternoon (page v9): scene 06 = six numbered red rings 1–6 on each failed rally attempt's undercut session
(8/6, 15/6, 14/7, 16/7, 20/7, 28/7 from market-state.mjs; "6 · Đáy 1651,2 · 28/7"), kept through the FTD-rule beat
(wide 1/6 → 12/8), box label moved to its own plate. Scene 07 = NEW stacked composite shots/system/timing/leaders-stack.png
(scripts/system/stack_photos.py, spec in timing.marks.json `stacks` — place.mjs ignores it): VN-Index / PET / MSB rows cut
from the part 1/4/6 FireAnt photos on one session window 15/6 → 7/10 (all photos draw 6 px/session, so dates align), marks
in dates/prices per row; text drops "phần bốn sẽ nói vì sao" / "như phần sáu sẽ nói". Scene 08 = all DD arrows house red
(default `down`), DD plates red, FTD green, no yellow (user); scene 02 arrows red too; new lines "Hệ thống đứng ngoài, chờ
tín hiệu rồi giải ngân từ từ với tỷ trọng thấp. Tuyệt đối không bắt đáy khi dòng tiền chưa xuất hiện." (58 words: the
1651 sentence and "hoàn toàn" dropped). 21 sentences unvoiced. Gotcha: a scene's FIRST beat only starts drawing marks
after the photo's ~1,5 s entrance sweep (and they stagger 5 frames each), so a short first sentence shows almost none —
keep such marks alive into the next beat (`until`) instead of crowding beat 0.
Round 4 (page v10): the user rejected the 3-symbol stack ("image PET with VNindex an MSB with VNindex as corresponding
FTD and pivot break range. Not the image with 3 symbol combine") → old scene 07 split into TWO scenes, each a 2-row
pair on one time axis: timing-evidence-5 = VN-Index + PET (pet-ftd-pair.png, 22/6 → 16/9; 52-week line 40,35, 4/8 high
40,65) and NEW timing-evidence-6 = VN-Index + MSB with a volume strip (msb-pivot-pair.png, 1/7 → 7/10; base box 5/8 → 22/9
12,12–13,58, Pivot 13,58, 23/9 ring, KL ×4,81 TB 50). measure.mjs `leadersAfterFtd` now carries high, prior52wHigh and
(MSB) pivot/base/breakoutVolumeRatio from content/pivot.system.json; timing.facts.json `system` block refreshed by copy
(not a full enrich). stack_photos.py gained volume strips, `vol`/`hline` marks, explicit shots. Reel = 10 scenes, 22
sentences unvoiced; leaders-stack.png deleted.
Round 5 (page v11): part 1's outro no longer names part 2 (user: "Remove the: Phần 2 · Bốn giai đoạn … change all content
and its headline to phần tiếp theo & cùng mình xây dựng hệ thống giao dịch của chính bạn nhé"): series.json timing `next`
"để xem phần tiếp theo, cùng mình xây dựng hệ thống giao dịch của chính bạn nhé.", `outroBeats` [Phần tiếp theo / Cùng
xây hệ thống của bạn], `outroCard` "Cùng xây hệ thống giao dịch của chính bạn" — intro.mjs now honours outroBeats/
outroCard/outroEyebrow for a part with a next part too. 23 sentences unvoiced.
Round 6 (page v12): outro voice "… để xem phần tiếp theo trong chuỗi video cùng mình xây dựng hệ thống giao dịch của chính
bạn nhé." (user's words, no comma), headline "Phần tiếp theo trong chuỗi / Cùng xây hệ thống của bạn" CENTERED (user:
"Justify its content of scene 10 on the image" — read as: put the headline on the card's axis). New opt-in
`scene.headline.align: 'center'` (src/types.ts + src/layout/Headline.tsx; default left, only part 1's outro sets it).
An unvoiced scene's duration is NOT re-estimated by intro.mjs/unvoice — estimate it by hand after a text change.
Round 7 (page v13): user "The image have overlap, the Phần tiếp theo… to Đón chờ phần tiếp theo…" = "phần tiếp theo" printed
twice (eyebrow + headline). Now eyebrow "Hết phần 1" (series.json `outroEyebrow`), headline "Đón chờ phần tiếp theo / Cùng
xây hệ thống của bạn" (centered), voice "… theo dõi Chứng Vịt để đón chờ phần tiếp theo trong chuỗi video cùng mình xây dựng
hệ thống giao dịch của chính bạn nhé." (37 words). 23 sentences unvoiced.
DONE 2026-10-12 18:00 — user "approve, render it for me": part 1 voiced (23 new/changed sentences, --ref = main repo's
ThanhBinh path), tts_takes 33/33 heard incl. --terms "Distribution Day,Follow-Through Day"; hook S0 reordered to
"Ngày mười chín tháng năm, VN-Index lập đỉnh …" (18 takes never said "mười chín" mid-sentence; date-first passed on
take 8). Rendered out/minervini/p1-timing.mp4 127,4 s (old 106 s in out/minervini/archive-20261012/), page v14 with
video (catl 15YnMCPfmSz2nVxyrw9n58), commit 0a18f93 on trading-system (not pushed). Gotchas: voiceover.mjs keeps an
existing wav at the SAME file name (01-timing-intro kept the old intro) — re-voice a changed scene with --force --only;
render.mjs passes no --ref, so voice from the worktree by hand (voiceover → tts_takes → render --no-voice). Voice lane:
yielded to remotion-market-1a's daily (it had started without the lock), resumed 17:40.
FB DRAFT 2026-10-12 22:36 (user "/publish-video publish this video for me"): part 1 saved as a draft on Chứng Vịt
(Business Suite > Bản nháp, "VN-Index lập đỉnh 19/5 với tín hi…", auto captions off, AI label off); not posted — the user
presses Đăng. Details: [[project-publish-video]].
MERGE 2026-10-13 (user "merge main into it"): local main fast-forwarded to origin/main 84efcdd (PR #3 correction state,
PR #4 share-groups), merged into trading-system as d8bc21e — clean, CLAUDE.md the only file both sides touched; verify
M8Timing still 0 errors. Not pushed.
CATL 2026-10-14 (commit beb5990, user "Update the artifact with lastest chain"): the series page and all review pages
republished on the catl account (see [[reference-artifact-accounts]]); hub lede says parts end "bằng lời hẹn phần sau"
(part 1 no longer names part 2). Known page defects, offered not fixed: template page's director note "Thu lại" still
says unvoiced / 8-condition video; parts 1–8 "Ý đồ trong brief" rows are one scene late (review-page.mjs maps the brief
by index and the `<name>-intro` scene has no brief entry; part 1's brief also predates the 12/10 rounds).
PART 2 2026-10-14 (user: "Edit … part 2, the text of outro, make it consistent with part 1, the part 3 using MA50 and MA200
but this part only using MA200?") — Phase A only, uncommitted on beb5990, page catl XBhSgmvJWPoqqCqdTfESJF v8 (pre-voice, no
video): series.json stages next/outroBeats/outroCard = part 1's, outroEyebrow "Hết phần 2", stages-outro headline.align center;
stages-concept names both lines (S0 "…hai đường: MA200 màu cam và MA50 màu xanh lá.", S1 three questions incl. MA50 vs MA200,
S2 unchanged), 3 beats, labels MA200/MA50 (b0), "Giá > MA50 > MA200" / "Giá < MA50 < MA200" + slope labels (b1); action S2
"…khi giá nằm trên MA50, MA50 trên MA200, và MA200 đang đi lên." (= part 3's conditions). verify 0 errors. On approve: voice
(--reassemble --ref=main repo ThanhBinh) → tts_takes → render --no-voice M1Stages → page + hub v11 → commit.

MERGE 2026-10-14 (user: "I want combine the part 2-3-4 to one part like: 'Bộ lọc cổ phiếu', it's the place to include all
of the things of 3 part"): stages + template + leaders → ONE part `filter` (M2Filter, n 2, "Bộ lọc cổ phiếu"); the chain is
SIX parts: 1 timing · 2 filter · 3 vcp · 4 pivot · 5 stoploss · 6 selling. Phase A only, uncommitted, nothing voiced:
- content/filter.json keeps the 17 old body scenes verbatim (ids = voice stems) + filter-intro + filter-outro (part 1's
  outro sentence). The two mid-reel hooks became role `section` (series rules.json) with one bridge sentence each; their
  marks moved +1 beat behind a {wide, pull_out} beat 0. Eyebrows "Bước 1/2/3 · …"; stages-action act blue.
- New opt-in `scene.ticker` (src/types.ts, SceneShell, verify traces it): SHB → MSB → PET. measure.mjs `filter` nests the
  three old blocks (re-measured identical) + `tickers`; photos copied to public/shots/system/filter/ via copyFrom.
- Map header is now "<N> phần · từ thị trường tới lúc bán" (intro.mjs SERIES_LINE). review-page.mjs: brief intents skip
  intro/recap scenes (the one-scene-late defect is fixed).
- intro.mjs re-run on timing, filter, pivot, stoploss, selling — NOT vcp: peer session remotion-market-59 owns part 3
  (rebuilding it as "Các mẫu hình tích luỹ", VCP + Wyckoff, LPB photo, its own shots.mjs --photo flag) and pings when
  vcp's short/mapSymbol are final → re-run intro.mjs on the other five. pivot-hook now says "ở phần hai".
- Page: catl XBhSgmvJWPoqqCqdTfESJF v10 (part 2's link; artifacts.json `filter`, old template/leaders links under `_merged`).
  ~232 s, 20 scenes (verify warns on length/count — kept: the user asked for everything).
- On approve: voice filter (~11 new or re-paced sentences) → tts_takes → render p2-filter; then parts 4–6 intro/outro
  sentences, re-render part 1 (map only) + 4–6, hub, commit; delete the old stages/template/leaders files in that commit.
- Same day: the peer set part 3 to short "Các mẫu hình giá", mapSymbol "VHM · LPB" (its `next` = part 1's "đón chờ" form);
  intro.mjs re-run on my five parts (map visuals only). pivot-intro still says "Nền VCP …" — once the user approves part 3, apply the peer's wording: pivot-intro S2 "Mẫu hình tích luỹ cho mình mức giá phải canh, còn phần này chỉ ra mua ở đâu và khối lượng phải xác nhận thế nào.", pivot introBeats[1] ["Từ mẫu hình tích luỹ", "Tới đúng chỗ mua", "green"], selling recap "Chờ nền tích luỹ, mua khi giá vượt pivot" (recap is voiced: re-voice it).

PART 3 "Các mẫu hình giá" 2026-10-14 (session remotion-market-59, Phase A only: review page up, unvoiced, uncommitted). User:
"The part 5 will be: 'Các mẫu hình ...' It includes other pattern of the stock like: VCP, Wick-off accumulate. 2 pattern first."
(part 5 of that morning = vcp; parts 2–4 merged the same hour, so it is n 3; ids/stems unchanged, Composition M4VCP).
- Title completed as short "Các mẫu hình giá" (fits "Phần 3 · …" in 26 chars), mapSymbol "VHM · LPB", outro = part 1's
  "đón chờ phần tiếp theo" form ("Hết phần 3", headline centred). 11 scenes ~113 s: intro · hook (VHM/LPB pair) ·
  VCP concept/evidence/evidence on VHM (old VCP photo + numbers, condensed) · `section` "Mẫu hình 2 · Tích luỹ Wyckoff" ·
  LPB range / Spring / SOS+back-up · principle (pair: shared = volume dries then surges at the breakout; different =
  VHM MA50 > MA200 at the pivot, LPB MA50 < MA200 at the SOS, crossed 8/5) · outro. Writer = one agent (staging
  .review-cache/staging/vcp-20261014/), director edits on 3 lines; verify 0 FAIL, frame-audit clean.
- Wyckoff example picked by a scan of the 145 cached liquid stocks: LPB climax 23/12/2025 (KL ×6,03) → range 37,71 (5/1)
  – 42,52 (21/1), 60 sessions → Spring 9/3 (37,33, closed back inside) → test 26/3 (KL ×0,36) → SOS 6/4 (×2,43) →
  back-up 42,67 (28/4) → 58,50 (25/6, +37,58% from 42,52). measure.mjs vcpOf()/wyckoffOf() → content/vcp.system.json
  (VHM top level, LPB `wyckoff`, `tickers`). LPB is back at 38,30 on 14/10 (inside the old range) — reel does not say; offered.
- Photos: lpb-daily (FireAnt 5 notches, legend folded, shot 14/10, lastBar 14/10). calib_auto FAILS at ~3,5 px/candle
  (d 5,24, 54 px) and calib_wide needs the MA legend rows → seeded calib_chart.py from FireAnt's month labels (251 candles,
  0,42 px). `-clean` copies: LPB without the last-price dotted line (crossed the range), MA-cross '+' (sat on the Spring),
  OHLC row; VHM without legend rows (11/5 wick redrawn) and its 68,00 line. Pairs = stack_photos.py (now with line/arrow).
- Code: shots.mjs --photo=<name>; merge.mjs keeps scene.ticker (it dropped it); rules.json lexicon Wyckoff "oai cóp",
  Spring "xờ prinh" (unmeasured). Page catl LSrnbtg3V8TaTrPYR8cWkn v8 (old VCP-only stills/video archived locally in
  out/review/vcp/archive-vcp-only-20261014/). On approve: voice (--ref main ThanhBinh) → tts_takes → render p3-vcp → page +
  hub (FIGURE.vcp is the peer's hub.mjs) → commit together with the peer's part-2 merge.
- Part 3 "Các mẫu hình giá" reached its gate the same day (peer, page catl LSrnbtg3V8TaTrPYR8cWkn v8). Peer shared-code edits: merge.mjs keeps scene.ticker (it used to drop it), shots.mjs --photo, stack_photos.py line/arrow marks, measure.mjs vcpOf/wyckoffOf, rules.json lexicon Wyckoff "oai cóp" / Spring "xờ prinh". After part 3 is approved: hub.mjs FIGURE.vcp must read VHM + the `wyckoff` block of vcp.system.json (mine to write).
- Humanizer round 14/10 (user: "re-eval and verify all of it content with humanize … make sure everything be okay before i
  review it"): independent reviewer + own pass; fixed the merge seams (intro "chọn ra mã đáng mua" → "Phần một đã đọc thị trường
  chung, giờ mình lọc ra những mã mạnh."; step 2 = "Để lọc ra…" then 126 → 15 → MSB; RS not glossed twice; step 3 "Bước cuối là
  tìm mã dẫn dắt." — leaders come from the 20 risers, not the 15), plus trần/bứt lên/xếp tầng, "tới đáy", no part numbers on
  screen in scene 14. Kept every meaningful "chỉ". Page XBhSg… v11, ~3:41 estimated, ~19 sentences to voice on approve.
- Hub QcqMVGm51hLDUJcRSi9Wzb v11 (user: "also update the artifact file (chain of all video)"): six-part chain, 2/7 videos
  (only renders whose file carries the part's current number — hub.mjs rule), status chips from out/minervini/hub/notes.json
  (new hub.mjs notes mechanism, like review-page's); FIGURE.vcp reads VHM + `wyckoff`; old stages/template/leaders/vcp/pivot/
  stoploss/selling files removed from the artifact. Parts 4–6 review pages still show old numbers until re-voiced/re-published.
- Hub QcqMVGm51hLDUJcRSi9Wzb v11 (peer f3, 14/10) shows six parts; part 3's card reads vcp.system.json (FIGURE.vcp now has
  LPB) and a status chip from out/minervini/hub/notes.json {"vcp": {"level", "text"}} — update that line (or ask the peer)
  when part 3 renders; the card's video appears once out/review/vcp/video/p3-vcp.mp4 exists, then republish the hub.

PART 3 REVAMP 2026-10-15 (session remotion-market-59; Phase A only, page catl LSrnbtg3V8TaTrPYR8cWkn v9, unvoiced, uncommitted).
User: "Revamp this part, let's get a image about this pattern, what's this pattern, using for what? What behaviour create this
pattern of shark, after this explain each phase, its functional phase. After all all of its get a symbol and draw exactly the
pattern geometry on its price and its each phase correspond." Read as: per pattern (both VCP and Wyckoff) five steps in that order.
- 15 scenes ~3:00: intro · hook (pair) · VCP: concept-2 (schematic + use) · mechanism-3 (cá mập, "Minervini giải thích") ·
  concept-4 (4 parts: xu hướng tăng/các lần co/pivot/phá vỡ) · evidence-5/6 (VHM geometry, volume, pivot, breakout) · Wyckoff:
  vcp-section (schematic + use) · mechanism-8 ("Theo Wyckoff") · concept-9 (pha A, B) · concept-10 (C, D, E) · evidence-11/12
  (LPB A–B, C–E; last beat = whole pattern with A–E dividers) · principle (pair) · outro. Mechanism scenes act blue.
- Schematics are DRAWN by new scripts/system/schematic.py from vcp.marks.json `schematics` (FireAnt-coloured, no text/figures in
  the PNG; sidecars .calib/.bars/.events/.ma json); series.json vcp photos `schematic: true` (shots.mjs skips them).
- place.mjs additions (opt-in, peer verified part 2 byte-identical): schematic photos (bars/events from sidecars, "#EVENT"/"#a20"
  dates), kinds `path` (swing-to-swing segments), `divider` (dashed phase boundary — NOT a wall for plate-room; vlines are walls,
  labels could not sit in narrow phases), `volbox` (schematics), vline `offset`. ImagePanel `line` takes `weight`/`halo` (opt-in).
- measure.mjs wyckoffOf adds `events` (top, PS 9/12, SC 23/12, AR 24/12, ST 5/1 = floor 3,26% under SC, UA 21/1 = ceiling, ST 6/2,
  bHigh 27/2, Spring 9/3, rally 18/3, testLow 23/3 ×0,39, SOS 6/4, sosPeak 13/4, LPS 28/4, e1 13/5, e2 5/6, top 25/6) + `phases`
  A 9/12–5/1, B 6/1–6/3, C 9/3–2/4, D 3/4–28/4, E 29/4–25/6. Strict schematic scan of 146 stocks found only HDC 4/2025 (10-session range).
- Gotcha (again): plate-room sizes every label for the widest LATER shot (zMin ignores `until`) — a scene ending wide gets huge
  plates; fixes used: short chart labels + figures in headlines (evidence-12), zoom the last beat (concept-10), ring/dot at the
  point so the label counts as attached (free captions go to the top/bottom quarter), hline labels for edge captions.
- On approve: add lexicon "pha A…E"/"Pha A…E" (letters, unmeasured; tell peer f3 first: rules.json shared), voice (--ref main
  ThanhBinh) → tts_takes → render p3-vcp → page + hub chip (out/minervini/hub/notes.json `vcp`, mine) → commit with f3's part 2.

Update 2026-10-15 — part 2 rebuilt as ONE arc (user: "Revamp all the scene of part 2, don't follow 3 parts and just combine
all of it into 1 video, make it focus to the rule of filter the power stock and with a hook attractive, get 2 example on the end
of the video (not the start)"). Page XBhSgmvJWPoqqCqdTfESJF v12, hub QcqMVGm51hLDUJcRSi9Wzb v12; unvoiced, uncommitted.
- 13 scenes ~134 s: intro → hook (VN-Index −14,58%, 20/126 liquid stocks still rose, "năm mã trong số đó còn trụ lại") →
  stages / trend (cond. 1–4) / range (5–6) / rs (7) on SHB's two-year chart (teaching chart, fails 0/7 today, named once) →
  board (FilterBoard, first board in the series: the 5 that pass 7/7 AND rose 19/5→28/7: PET HHP ABB DHC MSB, PET+MSB lit) →
  PET ×2 → MSB ×2 → principle (MSB base box = part 4's measured base 5/8→22/9) → outro. Ids filter-<topic>.
- measure.mjs filter(): `funnel` (126 → 45 after price>MA200 → 19 after the 4 trend conditions → 15 → 15; passers RS 88–99),
  `power` (5 rows), `pet`/`shb` templateOf, `tickers.VNINDEX`. Built with scratchpad scripts (skeleton/marks), one writer agent
  (prompts/scene-writer.md) + independent reviewer + director pass. Review page --before = the 14/10 version.
- DATA BUG FOUND: leaders.pet.maxDrawdownPercent was −5,58% = the 20/5 session's range (highest high only up to the window low);
  real pullback 40,35 (23/6) → 33,00 (22/7) = −18,22%. Fixed in measure.mjs; PET scene now says lows rose (31,45 → 33,00) while
  VN-Index made lower lows. The old claim "nông hơn thị trường" was in the old part 4 and the 14/10 merge (never voiced).
- Peer remotion-market-59 rebuilt part 3 the same day (page LSrnbtg… v9, schematic diagrams, scripts/system/schematic.py,
  place.mjs `path`/`divider`/schematic photos); shared-file protocol held: message before measure.mjs/series.json, targeted edits.

CLEANUP 2026-11-08 (user: "This artifact is old … give me the latest artifact, also remove some resource relate to old pipeline").
The latest chain page is the VOX edition https://claude.ai/artifact/L3TbwWyAgNyQXKxTRZ3hBx ("Vox · Mở đầu và Phần 1"), not the dark hub.
User picked: remove the dark edition, the vox try-out pages, and the old worktrees; KEEP the whiteboard edition pages (hub F2zX…).
- Done locally: out/minervini, out/review/{timing,filter,vcp,pivot,stoploss,selling,intro,stages,template,leaders},
  out/vox/{backgrounds,compare,cream-round,papers,archive} deleted; worktrees ../remotion-market-trading-system, ../remotion-market-intro,
  ../remotion-market-whiteboard removed (symlinks unlinked first; shared .tts-cache/public/voiceover in the main repo untouched;
  vox manifests wb-intro/wb-intro-c11/wb-timing: 0 missing wavs). The old rule "../remotion-market-intro must stay" is void.
  Their uncommitted edits were already in whiteboard-system 6e74e5a (byte-compared 5/11), an ancestor of whiteboard-vox.
- Artifact deletes DONE 8/11 ~16:25 (user: "using the chrome with profile catl to delete it directly on the chrome"): the 16
  pages (10 dark incl. hub QcqMV…, 6 vox try-outs RFamn9/QFBZ/AWar/VXrJ/3NUR/BkCF) deleted in the Default Chrome profile,
  each after its title button and the "Delete <title>?" dialog matched; Artifact list 82 → 66, none of the 16 left.
  Method: [[reference-artifact-delete-chrome]]. "Book Style vs Whiteboard"/"Introduction Book-Style Film"/"Lesson 1
  Book-Style Test" are the vox-video-economics Rich Dad Poor Dad pages — NOT this chain, left alone.
