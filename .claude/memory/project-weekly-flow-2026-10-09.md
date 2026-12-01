---
name: project-weekly-flow-2026-10-09
description: "Weekly review flow rebuilt 9/10 on branch Natsu-Development/weekly-video-flow (worktree ~/orca/workspaces/remotion-market/squirrelfish): hook promise = next week's plan, scenes 03+04 merged, no rule-based stock picks (user picks only), breakdown before breakout, page summary + ICB table; measured lexicon; uncommitted; first real weekly due Fri 9/10 after 15:05"
metadata:
  node_type: memory
  type: project
  originSessionId: 81224af8-646a-4061-93fa-c11c2c6a99e8
  modified: 2026-10-11T09:04:14.542Z
---

Fri 2026-10-09 (user as orchestrator over agents; I orchestrate + verify, agents build). Branch `Natsu-Development/weekly-video-flow`
cut from origin/main 911743b, in the orca worktree `/Users/zion/orca/workspaces/remotion-market/squirrelfish`. The worktree
has NO gitignored state of its own: I symlinked `.zionle-config`, `.shoot-profile`, `assets/voices`, `public/shots`,
`.review-cache`, `.tts-cache`, `out`, `node_modules` to `/Users/zion/Documents/remotion-market/…` and
`../video-factory` → `/Users/zion/Documents/video-factory` (python resolves). `out/` being a symlink means the Artifact
tool refuses it as publish base — copy the page folder into the scratchpad first.

**User's four lines, all implemented (uncommitted as of 13:15):**
1. "With weekly the intro must have the sentence like: cung minh review va ke hoach giao dich cho tuan toi nhe" →
   `formats.weekly.hook.invite` "Cùng mình điểm lại tuần qua và lên kế hoạch giao dịch cho tuần tới nhé." ("điểm lại"
   stands for "review" as in the daily), number first, date inside `hook.question` "Thị trường còn khỏe không?"
   ("Tiền đang chảy vào đâu?" dropped — the weekly never answers it); lost-FTD-inside-the-week variant opens with the
   user's 8/10 line; watch = the plan ("Kế hoạch cho tuần tới" + holder/not-holder general lines); verify `review-plan` WARN.
2. "Combine the scene 03 and 04 to one scene but still keep it meaningful" → one `market` scene on the daily chart,
   4 beats (structure → MA50/MA200 → DD arrows + count plate → FTD failed/danger), 6 sentences/72 words, no spoken level,
   no clock/ladder plates, MACD pane cropped (`formats.weekly.indexPhoto.bottom`).
3. "Remove the soi ma first, i will select the symbol to review with weekly not follow by the filter value and rule" →
   `formats.weekly.screener.leaders` top 0; picks only from the page box (`requested.max` 4), pick scenes after the LAST
   board; roles = hook, week, market, breadth, sectors, breakdown, breakout, watch, outro (breakdown first: warning before
   watch-list, from the trader-viewer review).
4. "I don't see the major table ranking … add it to the artifact" → review-page section "Xếp hạng ngành · ICB cấp 2"
   (all groups + unranked), plus "Tuần này nói gì" summary, box under it with each sector's strongest name, conclusions folded.

**Reviews (user: director + "trader who lost a lot of money", Fable max):** merged fix list in this session's transcript;
word budgets hook 46 / week 28 / market 72 / breadth 28 / sectors 28 / breakdown 26 / breakout 24 / watch 66 / outro 31
(~3,72 words/s measured; two picks ≈ 115 s). Voice measured (agent D): lexicon Momentum/breakout/breakdown →
"mô men tum / brếch ao / brếch đao" (old "bờ rếch" heard as "bờ rách" 9/9); decimals in full; sector names spelled out.

**Why:** the user wants the weekly to be a plan for next week, not a data recital, with their own stock picks.
**How to apply:** the rehearsal page (8/10 numbers on 6/10 photos) has its OWN artifact
https://claude.ai/artifact/UEGM3DpFQbLFULBK1MK4DN (user 13:20: "Upload it to its owner artifact") — the old weekly artifact
9U1Po6xiUKoyMLeJzUs7DA was DELETED (account-wide wipe 9/10). The FIRST REAL weekly edition (5/10 → 9/10, built 21:00–21:30
after the terminal's 502 outage 15:03–20:56) is the new permanent weekly link **https://claude.ai/artifact/QPSCTBaTfEqhLggU2Ymtsp**
(recorded in content/review/artifacts.json `weekly`; its "Soi thêm mã" box doc = requests/2026-10-09-weekly on that artifact).
That edition: 7 scenes ≈ 70 s, state RALLY_ATTEMPT day 1 (8/10 sixth DD → correction, FTD 3/8 failed; 9/10 low 1724,17),
the Momentum boards dropped because the 15:00:25 cache carried no signal flags (an outage, not a real zero) — a re-pull
before Mon 09:00 restores them (`pull → facts --format=weekly → scaffold --force`). Daily 9/10 built in parallel by peer
remotion-market-07 (terminal-less first, then full; pushed as branch market-review-rally-attempt 119fed4 — its scaffold/checks/
facts hunks overlap the weekly branch's and need reconciling at merge time); Chrome order: daily first, weekly's W shot after
"chrome done". User approved the page as is ("render this video for me", no picks) → rendered 23:08
out/review/weekly-2026-10-09.mp4 (89,86 s, 26/26 sentences heard, 0 errors; freezedetect 4 incl. the 12,9 s static plan beat
by design). ROUND 2 (Sat 10/10 → Sun 11/10 00:47), user asks the same day: liquidity floor for sector members
`rules.sectors.minVolumeSma20` 100 000 → 500 000 ("other stock not have liquidty… affect to the actual ranking of major");
scene 05 names the top-3 groups + one stock each and ends on the invitation; a SECTOR LEADER (strongest stock of the #1
group, pool = ranks 1–5, `formats.weekly.sectors.leader`) is reviewed before the user's picks; the user's picks came from the
page box (VPB, HDB) — the box's input is now visible from first paint with a localStorage/"Nhắn Claude" fallback; the
industry ranking was independently recomputed (correct; ICB buckets differ from trader intuition: CAR = education in
"Hàng & DV công nghiệp"). Round-2 render: 10 scenes, 139,5 s, 42/42 heard, out/review/weekly-2026-10-09.mp4, page v5 with
the preview. PIPELINE GAP seen: `scaffold --force` on a voiced edition drops `sentenceStarts` and renames tracks by scene
position (watch 06→09, outro 07→10) — the operator restored starts from the archive and copied the tracks; fix in scaffold
or document before the next re-scaffold of a voiced reel — ROUND 3 (Sun 11/10) used `voiceover.mjs --reassemble --retime`
on all scenes after `scaffold --force` + merge: tracks rebuilt at the new position names from cached takes, only new
sentences recorded (10 of 50) — that is the clean path. Round-3 asks: user's picks grew to VPB, HDB, BSR, PVT (+ sector
leader PVP = 5 stock scenes); PVP stop line rule for extended/no-base stocks (half exit = reversal-candle low 24,00, full
exit = last higher low 20,60; `nearLinesOf`/FAR_SUPPORT 8% in lib/symbol-review.mjs, date-gated 2026-10-09); scene 05
ends on the user's FIXED invitation "Cùng mình xem kỹ các mã nằm trong các nhóm ngành trên và đang mạnh nhất thị trường
nhé." (`formats.weekly.sectors.invite`, verify requires it verbatim); PVT's FireAnt shot failed twice (a Claude auto-preview
window covered the chart; then the aborted run renamed the user's VNINDEX tab to PVT so the OCR tab lookup failed) — a
direct `shoot.mjs` probe without --tab gave the usable photo. Final: 12 scenes, 164,7 s, 50/50 heard, page v7 with video.
Weekly branch still uncommitted (user never asked). Peers (remotion-market-82/-af) work on M0Intro and share the voice lane
(`mkdir .tts-cache/LANE.lock` + `LANE.wait-<name>`, 3-min yield). Related: [[project-market-review]],
[[feedback-orchestrator-role]], [[feedback-tts-pronunciation-takes]].

**17/10 — the code was LOST, then recovered.** Orca deleted the squirrelfish worktree on 13/10 11:16 (right after the
share-groups PR #4 was committed from it) with every weekly-flow change still uncommitted (rules/writer/SKILL, scaffold,
facts, pull, shots, checks, verify, review-page, board/sectors/requested/symbol-review/week-fireant libs, FilterBoard,
LineChart, types, sectors.test, weekly_words.py). Recovered 17/10 by replaying every Edit/Write/Bash of the squirrelfish
transcripts (81224af8 + its subagents + eb60794d) in a sandbox (no network, no writes outside scratch, windowserver/Apple
events denied) on 911743b: every checkpoint matched (Edit `originalFile`, full/partial Reads, file-history backups of
rules.json/writer.md/weekly SKILL.md/review-page.mjs byte-identical), then 3-way merged into the main checkout on branch
market-review-rally-attempt (11 scaffold conflicts resolved: daily market = branch's failed-attempt logic, weekly bits from
the recovery, one capitalised weekdayOf + wdIn). Daily regression: scaffold identical except one better brief word, verify
identical; 58/58 tests, tsc clean. Pre-recovery copies: .review-cache/staging/weekly-2026-10-16/pre-recovery/.
STILL UNCOMMITTED as of 17/10 — commit it (ask the user). **How to apply:** never leave work uncommitted in an orca
worktree; if a weekly feature seems missing, check this note before rebuilding it.

**Week 12/10 → 16/10 (built 17/10, Saturday):** new weekly link on catl **https://claude.ai/artifact/3AVyMR7C9is8etx1AZ26ic**
(the 9/10 one, QPSCT…, is on tinnt and unreadable from catl sessions) — registry content/review/artifacts.json `weekly`
(set by hand: artifacts.mjs `set` refuses the weekly); later weeks republish it. Round 1: 10 scenes ~96 s, verify 0 FAIL;
sector leader MSR (#1 Tài nguyên cơ bản, extended); two failed rally attempts drawn on market beat 3 (scaffold fix: weekly
transitions now carry `why`/`attempt`); breadth line read from its last major turn ("giảm dần từ cuối tháng tám"); page
title "Tổng kết tuần" (review-page fix); fireant_ma.py reads a detached "C 1705.91" close. Not voiced, awaiting the user.

**Week of 16/10 shipped 18/10**: page 3AVyMR7C9is8etx1AZ26ic v7 (13 scenes: hook → week → market → breadth → sectors → watchlist
(33 RS Strong rows, 4 pages) → picklist (DCL, MSB, VPB, HDB, GMD, ANV with VƯỢT/THỦNG) → HDB → VPB → GMD → DCL → watch → outro);
rendered out/review/weekly-2026-10-16.mp4 (173,2 s, 53/53 takes heard, "review" read "ri viu" passed the gate) and saved as a
Facebook DRAFT on Chứng Vịt 18/10 17:51 (caption out/weeklyreview.caption.txt, auto captions off) — the user posts it. Code of
the 9/10 flow + 18/10 rounds still uncommitted on market-review-rally-attempt. Related: [[feedback-weekly-watchlist-table]].


**Week 19/10 → 23/10 (built Sat 24/10):** the 3AVy… link was "not found" from the catl session (it is on tinnt per
[[reference-artifact-accounts]]); the user chose a NEW catl link **https://claude.ai/artifact/Je7Gn94YgED9EwWankHcuc**
(registry `weekly["2026-10-23"]`; later weeks republish it; the 16/10 page folder was copied to out/review/review-weekly-2026-10-16).
Terminal offline all afternoon (ngrok ERR_NGROK_3200, zionle.io.vn 522) — built from the 23/10 snapshot (pulled 15:30 23/10,
all four filters) + `pull.mjs --no-screener` for SSI bars. Round 1: 8 scenes ~88 s, verify 0 FAIL, no picks yet. Scaffold
fixes: breadth direction = last zigzag pivot (≥10 names & ≥5%), not the later of the window's global peak/trough (would have
read "giảm" while the line rose 195→230); facts.mjs compares the week's terminal counts only on the same set (ngrok instance
824 vs 897 names with SMA200); watchlist placeholder beats fit the estimate (5 pages, 59 RS Strong names, 40 on the board).
Offered on the page: the rule's cautious lines ("Cứ theo dõi, chưa phải lúc hành động", not-holder "đứng ngoài") vs the
user's 23/10 daily "giải ngân thăm dò tỷ trọng nhỏ".
25/10: a peer session ran a "content pass" round 2 (four marketing skills, .claude/skills/weekly-review/content-pass.md) and
republished Je7Gn… as v2; the user's four wording edits followed (round 3, v3 — see [[feedback-weekly-plain-words]]), built on
round 2's files in .review-cache/writer/2026-10-23-weekly-r3. Before republishing over a peer's version: read the live page
fully and re-read any still the refusal names. Still no picks, not voiced.
25/10 evening (rounds 4–5): scene 06 rebuilt as one page per filter within RS Strong's 59 (user picked "Within the 59";
[[feedback-weekly-plain-words]]); voiced + TEST render out/review/weekly-2026-10-23.mp4 (109,95 s, 32/32 heard, −18,2 LUFS),
page Je7Gn… v4 with the video. Not on Facebook, no picks, code uncommitted.
25/10 late (rounds 6–7): picks list renamed "Danh sách các mã cần quan tâm trong tuần tới" (11 user picks, list-only
until every pick has prices), requests `levels` {symbol, up, down} = the user's VƯỢT/THỦNG (review numbers userUp/userDown),
chart reviews ANV/DGW/VOS/HDB (terminal down → SSI bars as analyze files; ANV MA200 legend misread 62,9 fixed to 21,52 by
hand — fireant_ma.py prefers the legend over the tag, unfixed), plan = user's rally lines (watch.rally), lexicon fomo →
"phô mô" (Whisper wrote it so in 18/18 takes). TEST render 194,5 s, 57/57 heard; page v6 with video; weekly cap 210 s.
Daily 23/10 DGW review overwritten by the weekly's (copy in .review-cache/staging/daily-2026-10-23-symbols).

30/10 weekly (week 26/10 → 30/10, rally day 9, 5 DDs): round 1 = Je7Gn94YgED9EwWankHcuc v8, 8 scenes, no picks yet, not
voiced. facts.mjs sets `distribution.danger` only in CONFIRMED_UPTREND / UNDER_PRESSURE, so a rally attempt at 5 DDs gets
no danger wording from the scaffold; the market scene used the user's own 30/10 daily sentence ("Năm phiên là mức cực kì nguy
hiểm, …"). 31/10 the user chose the danger-tier lines for this edition (v9): watchlist close "Cứ theo dõi, chưa phải lúc hành động.", watch roles "Có hàng thì rà lại điểm cắt lỗ của từng mã. Chưa có hàng thì không mua đuổi." — scaffold still emits the rally lines (danger flag off), so a re-scaffold for picks must re-apply them; not yet a rule.
Republishing the weekly link from a NEW session is refused until every line of the live page's saved copy is Read (705 lines,
long lines ~180/182/204 → read in ranges ≤ ~80 lines); then a second identical publish goes through.

01/11 00:02: 30/10 weekly rendered (out/review/weekly-2026-10-30.mp4, 113,9 s, 32/32 heard, −18,4 LUFS), page v10. The first tts_takes (31/10 13:53) ran WITHOUT .tts-cache/LANE.lock and thrashed memory against the vox session's OmniVoice + Draw Things; the user put vox first, so the weekly waited until 22:38. Take the lock (mkdir + owner file) before every voiceover / tts_takes and release + message the peer after.

01/11 round 3 (user, after watching the 113,9 s video): faster voice (requests `pace` ×1.15 / pauses ×0,75 on every scene),
scene 04 + the user's fail-breakout sentence (formats.weekly.breadth.maxWords 58 → 64, offered to revert), scene 07 without the
"vượt MA50 → MA200" branch + the user's "…ưu tiên đứng ngoài và bảo vệ tiền" (enriched with "Với năm phiên phân phối,"), picks
HDB + VPB (picklist «Các mã đáng chú ý mình đã lọc» + two chart reviews). Rendered 17:24 (154,6 s, 43/43 heard), FB draft 17:28,
page v11. Lessons: (1) the terminal was down (ngrok offline, zionle.io.vn 526) — SSI bars from .review-cache/stock-bars/<date>
equal the terminal /analyze bars bar for bar, written as content/review/analyze/<date>/<SYM>.json with a `_source` note;
(2) a macOS privacy prompt ("Orca") over Chrome ruins FireAnt calibration (median 26 px) — wait for UserNotificationCenter
layer-8 window to go; (3) at ×1.15 the voice drops "trăm/mươi" from a 4-digit figure at the END of a long sentence in every take
(even at normal speed for "…, một nghìn sáu trăm bảy mươi bảy.") — keep such figures mid-sentence or on screen only;
voicePace.slow [k] (voiceover.mjs) exempts a sentence from the scene multiplier; (4) the vox-video-economics sessions run their
own TTS/Draw Things without LANE.lock — both stalled in swap; at the user's word ("Piority your voice-taks until done") their
narrate.py was SIGSTOPped and SIGCONTed after, peers messaged; (5) render.mjs --concurrency=7 rendered 4 638 frames in ~2 min.

**Week 2/11 → 6/11 (built Sat 7/11, catl session under Orca):** user: "weekly review and push to the artifact for me, not review any
symbol until i mention the stock to review" → round 1 had no picks; same link Je7Gn94YgED9EwWankHcuc v12 (registry weekly["2026-11-06"]).
Terminal offline at 15:40 (ngrok ERR_NGROK_3200, zionle.io.vn 526) → built from the 6/11 snapshot (20:42 6/11, cache 20:14, all
four filters); it came back ~17:00 with the SAME cache stamp and unchanged saved filters (config updated_at 4/11). First weekly with
an FTD INSIDE the week (4/11, day 12 → confirmed uptrend, then 6/11 DD #1): scaffold's merged-market brief said "thêm hai so với tuần
trước" at a count of one and "thêm bốn … mức nguy hiểm" under the headline "Thêm 3 phiên → chịu áp lực" → fixed (ftdTurn branch,
next rung = under pressure in CONFIRMED_UPTREND). fireant_ma.py now reads a detached "L 1692.36 C 1725.36" header (weekly MA). The user
then asked for a CHECK RENDER before editing, then picks BAF, CTS, HDB + TCH, HCM, VPB, BSR (list scene "Các mã đáng chú ý mình đã lọc"
+ seven chart reviews). LESSONS: (1) `pull.mjs --symbols=… --analyze-only` OVERWRITES /analyze files the daily already reviewed on —
the terminal recomputed TCH's trendline (12,86 → 12,90) and the daily's valid TCH review broke (backup in
.review-cache/staging/daily-2026-11-06-symbols/; redone in the weekly pack) → pull only names with no analyze file for the date;
(2) othersAbove (lib/symbol-review.mjs) now keeps a REUSED review's setup (written for another edition's pack) fixed above the
RS ranking — before, HCM (RS 71) was told to take breakout-failed although VPB's reused daily review (RS 28) held it. Peer GPU
lane: vox-video-economics-10 and -4e agreed slots by message (user: "piority your job if have any stuck"). CHECK RENDER 18:23 7/11: out/review/weekly-2026-11-06.mp4 (231,5 s, 16 scenes, 73/73 heard), page v14 with the video; not on Facebook (user checks before edits).
 FB DRAFT 8/11 13:43: the user said "publish this video for me" with no edits after the check render, so the check render itself went up as the Chứng Vịt draft (auto-captions off, AI label off, Công khai; caption "VN-Index cả tuần giảm 0,93% 📉 dù thứ Tư đã có phiên FTD, thị trường khỏe thật chưa👀"). Reel composer in this run: caption box + Phụ đề on step 1, step 2 save = the small document icon left of "Lên lịch".

**Week 9/11 → 13/11 (built Sun 15/11 00:00–02:00, catl):** user "weekly review with VN-Index and publish to the artifact to review" → round 1 = Je7Gn94YgED9EwWankHcuc v15 (registry weekly["2026-11-13"]), 8 scenes, no picks yet, not voiced. Terminal down (zionle.io.vn 526) → 13/11 snapshot (15:11, five filters) + `pull.mjs --no-screener` (SSI had settled: no 13/11 override applied any more). VN-Index 1734,93 +0,55%, KL/phiên ×0,75, confirmed uptrend (FTD 4/11), 1/25, no new DD (both down days lower volume). Weekly now follows ladderFrom ([[feedback-ladder-from-two-dd]]). Republishing Je7Gn… from a new session again required Reading all 774 lines of the saved live page (~70k tokens; lines 180/182 are 20 KB/8 KB — read 10 lines there, ~70 lines elsewhere). Old 6/11 page folder → out/review/review-weekly-2026-11-06. Requests file content/review/requests/2026-11-13-weekly.json carries `pace` ×1,15 (no symbols yet).
 Round 2 (15/11 afternoon): user typed 14 picks in chat ("Review for me STB, HDB, TCB, VPB, BID, CTG, VCB, ORS, CTS, VHM, TCH, NLG, GMD, BSR") → requested.max 12 → 14 (`_max14`); then the picks list by type ([[feedback-weekly-picklist-types]]). The user asked "can you read the ngrok server?": `.zionle-origin` (gitignored, ngrok-free.app) is what EVERY script calls (common.mjs zionleOrigin) — curl zionle.io.vn alone says nothing; on 15/11 14:2x the ngrok origin answered cache-info 200 (cached 13/11 15:11) while zionle.io.vn gave 526 → real /analyze for the 10 new names (SSI-built stand-ins replaced; prices identical, volumes ±0,5%). STB/HDB/TCB/GMD reused the 13/11 daily reviews (pull only new names). Ten symbol-reviewer agents in parallel with precomputed setups and `symbol-review.mjs <date> <SYM> --taken=<setups above>` (new flag: othersAbove can't see reviews still being written; VCB/BID/BSR depend on TCH/VHM/VCB/BID). With 14 names classes run out: ORS = trend like GMD, VPB/BSR = breakout-failed like CTG (validator falls back to kinds[0]). Round 2 published as page v17 (16:5x, 63 stills — a first publish sent only 9 files: pass the WHOLE files.json map) then the user said "also render" + "publish the video when done". GPU etiquette: yielded the chain to two vox peers' short jobs (37: 3 min, 7b: ~19 min), restarted 16:08 with LANE.lock + GPULOCK_NO_LANE=1; tts_takes recorded 396 takes for 107 sentences; one sentence with TWO four-digit figures (watch: "…1692 thì đáy nhịp hồi 1677 là mốc kế") stayed UNRESOLVED after 18 takes (exit 3) → split into one figure per sentence + requests pace `slow` [1,2], `voiceover --force --only=rw-261113-watch`, re-run: 108/108 heard, RENDERED 18:48 (302,8 s, 23 scenes), page v18 with the video. sceneIdPattern widened to two-digit suffixes (pick-10…14). FB DRAFT 19:06 15/11 (user "publish the video when done" = page video + Chứng Vịt draft): whoami found the account acting as a vox Page (Mê Tiếng Anh) → avatar menu listed Chứng Vịt directly; composer this run: caption box + Phụ đề on step 1 (auto-captions ON by default → off), step 2 save = the small document icon left of "Lên lịch"; a 'dismiss the hashtag popup' click landed on the cover thumbnail after the caption pushed the layout down → X closes the thumbnail picker unchanged (click a blank spot ABOVE the media section instead).

**Week 16/11 → 20/11 (built Fri 20/11 15:40–17:xx, catl, same link Je7Gn94YgED9EwWankHcuc):** user "weekly review market and push to the artifact to review" → round 1, 8 scenes ~96,5 s, no picks, not voiced. Peer remotion-market-17 built the DAILY 20/11 at the same time: asked it by SendMessage before Chrome ("chrome done" came after its writer loop), did NOT re-run pull.mjs (its 15:13 snapshot already had breakout/breakdown members), shot only `--only=fireant-weekly` then restored the VNINDEX tab with a scratch `shoot.mjs --interval=D --reset-view` shot. FTD 4/11 FAILED on 20/11 (low 1666,41 < rally low 1677,19 on all four sources) → CORRECTION; first weekly with the lost-FTD opener since 8/10. LESSONS: (1) the lost-FTD hook template is 70 words > cap 64 when the close/% are long — the question was DROPPED (it also contradicts the opener's "nguy hiểm"); options on the page: cap 70 or "Còn khỏe không?"; (2) the scaffold brief had four errors fixed only in the narration (26% of range called "giữa biên"; correction-by-undercut still templated as "thứ Sáu là phiên phân phối thứ ba"; breadth peak count/date mixed; watch "Thủng 1651,20 → hỗ trợ kế" with no level below) — scaffold.mjs not fixed, offered; (3) copy-editing MUST: "Trạng thái chỉ đổi khi có phiên FTD mới." contradicts the engine (first up close = rally attempt day 1) → "…xu hướng tăng chỉ được xác nhận lại khi có phiên FTD mới."; (4) "thứ Sáu" right after "hai phiên phân phối" can be heard as "the sixth" → "hôm thứ Sáu"; (5) the FIRST facts.mjs run of a week compares sectors with the week before last (it ranks sectors before archiving last week's pack) — run facts twice (the post-photo run fixes it); (6) requests `pace.slow` must follow the week's watch sentence layout ([0,1] this week). Publishing went to a general-purpose subagent (reads the ~800-line live page in its own context).

**20/11 weekly RENDERED Sat 21/11 15:21 (user: "Render for me this video to check first" = approved on that word, NO picks):** no re-pull — 20/11 was −0,05% (not a DD whatever the settled volume) and no volume figure is on screen/spoken; approve → chain `.review-cache/staging/voice-render-weekly-1120.sh` run INSIDE `gpulock.py run` (writes/removes `.tts-cache/LANE.lock` itself after the GPU lock is held, so gpulock never waits on our own lane file): voiceover 18 new sentences → tts_takes 90 takes, 32/32 clear, 15 swapped in 7 scenes → render; lane 14:58 → 15:21. out/review/weekly-2026-11-20.mp4 110,06 s, 23,6 MB, −18,3 LUFS, LRA 2,4; verify 0/2. LESSON: the content JSON's watch `voicePace.slow` was still [1,2] (13/11 carry) although the requests file said [0,1] — scaffold copies `pace` only when it runs, so a requests edit AFTER scaffold must also be written into `scenes[].voicePace` (fixed by hand before voicing). Freeze: watch beat 2 static 13,6 s (three closing sentences on one frame) → offered a beat 3 on the "rút chân" sentence; page v20 with the 540×960 video (review-page `--no-stills --video=`; subagent read v19 then sent only index.html + the video — stills unchanged).

**20/11 weekly ROUND 2 (Sat 21/11 16:5x–18:3x):** user (after the check render) "The screen 1-2-3, i want speed up all the screens" → every scene ×1,3 (sectors/outro ×1,2 to stay under verify's 6,5 syl/s), pauses ×0,6. MEASURED ThanhBinh 21/11 (scratch copy of scripts/voice-checks/pace_test.py, 2 seeds): ×1,15 → ×1,3 = +11–16% syl/s, ×1,45 = +39–55% (rushed) — the content-rules `_pace` note "ThanhBinh barely speeds up past 1.0" is outdated. At ×1,3 the week sentence with 1677 failed 18/18 → requests pace week slow [1]. Then the user typed 15 picks ("Review for me VCB, MBB, BID, HPG as co ban / TCH, HDC, NLG, CTS, SSI, VND, STB, MSB, HDB, VPB, GMD as remain type") → requested.max 14 → 15 (`_max15`), groups basic 4 / leader 11, every one a chart review; CTS/HDB/SSI/TCH/VPB reused the 20/11 daily reviews, 10 new (8 analyze pulls; FireAnt shots 17:36–17:46 after asking vox-video-economics-a5 for Chrome; 10 symbol-reviewer agents with director-assigned setups + `--taken`; reused reviews rank FIRST in othersAbove, so new names avoid their setups; classes ran out: trendline-break ×4, breakout-failed ×2, ma50-test ×2). MSB/STB not-holder "vượt … mới giải ngân nhỏ" in a correction → requests notes (wait for an FTD), CTS note carried from the daily. Code: facts.mjs picklist VƯỢT/THỦNG must sit on the right side of the close (TCH "giữ được trên 13,75" at 13,90 → 14,10; HPG "thủng 20,85" inside a recovery branch at 20,45 → 20,15). LESSONS: requests `pace` id entries must come BEFORE the role entry (scaffold takes the first match by role OR id); a queued voice/render chain must be cancelled before re-scaffolding (the no-pick ×1,3 render sat behind three vox GPU jobs and would have voiced the unapproved pick scenes); merge takes the WRITER's visual → re-sync after every scaffold --force (picklist prices changed). Writer → copy-editing r2 (1 MUST: HPG "dưới MA50 cả tháng" false) → humanizer → merge: 24 scenes ~236 s est, verify 0/4, frame-audit clean, 68 stills.

**20/11 weekly ROUND 2 RENDERED Sun 22/11 00:49 (user: "render for me this video and attached to the artifact to review"):** chain queued 22:03 behind three vox GPU jobs, ran 22:58–00:10: 73 new sentences, 111/112 heard, 48 takes swapped; CTS "Nhịp chỉnh từ đỉnh tuần trước dừng sát MA200." failed 18/18 at ×1,3 (onset "nhịp chỉnh" dropped / "hai trăm" lost at the end) → pace id entry rw-261120-pick-8 slow [1,4], text kept → second chain 00:46–00:49: 112/112, out/review/weekly-2026-11-20.mp4 302,5 s (24 scenes, = the 14-pick 15/11 render 302,8 s — the scaffold's ~236 s estimate undershoots pick scenes), 100,4 MB, −18,3 LUFS, LRA 2,5, peak −4,5; verify 0/4 (audio WARN picklist 6,23 / BID 6,12 / HDB 6,08 syl/s at ×1,3); freezes market b4 4,5 s, picklist p1 5,5 s, watch b2 10,2 s, outro 4,6 s; page v22 with the 10,7 MB preview (subagent sent index.html + video only). vox-video-economics-a5 holds Chrome 22/11 08:00–08:40 (rk publish) — no FB draft then.

**ROUND 3 (22/11, page v23):** the user gave the «Cổ phiếu cơ bản» section its own roles. Those roles are now a RULE: rules.json types[basic].roles, applied by measure(); see [[feedback-basic-group-roles]].
- Chain: measure → copy roles into the reviews → facts → scaffold --force (it clears every scene's voice timing, so voiceover must reassemble the whole reel) → sync the writer visuals → merge → approve.
- The GPU queue behind vox held the chain about 3.5 h (08:55 → 12:32).
- Lesson: identical sentences across scenes share ONE cache file. tts_takes.py swapped the take once and rebuilt only the first scene, so voice-heard blocked the render. Fixed in tts_takes.py (every scene on a swapped file rebuilds).
- Render 318,85 s.
- frame-audit finds a 1-frame plate jump in the week scene («Hỗ trợ 1677,19»). It was already in round 2, whose page wrongly said clean. Offered to fix.
- FB DRAFT 22/11 14:51 (user: "publish this video for me"): caption «VN-Index mất phiên FTD 4/11, cả tuần giảm 2,66% 📉 thị trường đang nguy hiểm, vậy tuần tới canh mã nào, mốc nào👀» + #TongKetTuan #VNIndex #ThiTruongChungKhoan #DauTu #CoPhieu + tail; Facebook took the 5:18 reel. Not posted; the user presses Đăng.

**Week 23/11 → 27/11 (started Fri 27/11 18:2x, PAUSED at 19:0x on a usage limit):** user "/weekly-review Review market weekly, render and publish to the artifact to review" (render = approved; round 1, no picks — user picks on the page). DONE: requests content/review/requests/2026-11-27-weekly.json (pace ×1,3 copied from 20/11 minus per-pick ids; watch slow [0,1] to re-check after scaffold); industries.mjs refreshed (was 13 days old); breadth.mjs 155/779 (19,9%, line 153/777, −5 on the week); facts --format=weekly run 3× (first archived the 20/11 pack → content/review/archive/2026-11-20-weekly.facts.json); vnindex-weekly.png shot 19:01 (calibrated 140 weeks, weekly MA50 1783,28 / MA200 1395,81), VNINDEX tab restored to D; no re-pull (daily 15:35 snapshot has breakout/breakdown). Week: −2,07% to 1653,90 (4 sessions, no 24/11 bar), KL/phiên ×1,06, 1 DD (26/11), transitions 23/11 attempt day 1 → 26/11 failed (undercut 1666,41) → 27/11 new attempt day 1; sectors only 9 ranked (#1 Thực phẩm & đồ uống, #2 BĐS, #3 Ngân hàng). LEFT: move out/review/review-weekly (20/11 page) to out/review/review-weekly-2026-11-20 + fix its registry page path; scaffold --format=weekly; draft page + frame-audit; _angle.md (content-research-writer, marketing-psychology, content-creator); one writer; copy-editing agent; humanizer; merge; verify; notes.json; review-page; publish to Je7Gn94YgED9EwWankHcuc via a subagent (read the live page first) + artifacts.mjs set weekly 2026-11-27; voice-render chain under gpulock (render --out=out/review/weekly-2026-11-27.mp4); republish with video.
 RESUMED 19:21: 20/11 page folder copied to out/review/review-weekly-2026-11-20 (registry page path fixed; registry is 2-space JSON — write with indent 2; `artifacts.mjs set weekly` REFUSES, weekly records are hand-written). scaffold 8 scenes (watchlist UPTREND 4 · BREAKOUT 1 · CHỈ RS STRONG 15), frame-audit clean. Brief errors again (same as 20/11): "giữa biên" for 32% of range, breadth peak 222/4/9 mixed with the 13/11 turn (193), watch "về hỗ trợ kế" with no daily level below 1629,68 (weekly 1586,44 exists but the watch cap 100 has no room — 3 locked rally lines = 63 words); director also flagged "Phiên thứ Sáu là …" (heard as "phiên số sáu") → "Hôm thứ Sáu …". Content pass: _angle.md → writer (469 words) → copy-editing 0 MUST/5 SHOULD/4 COULD (took S1–S5, C2, C3; C4 "mạnh hơn thị trường" vs 11/20 names falling more than the index → page question) → humanizer clean → merge; verify 0/3. Page v24 (18 stills) published by a subagent: the tool demands EVERY line of the live page's saved copy be read first (991 lines now). Chain voice-render-weekly-1127.sh queued in gpulock 19:57 behind four vox jobs.
 RENDERED 27/11 21:02 (round 1, no picks): GPU queue 19:57 → lane 20:41 (four vox jobs ahead); voiceover 97,82 s, tts_takes 31/31 clear, render → out/review/weekly-2026-11-27.mp4 97,9 s, 21,4 MB, −18,2 LUFS, LRA 2,5; 8 real frames checked (scratch frames.mjs contact sheet); verify 0/2. Page v25 with the video (subagent; it read the 624-line saved copy of v24 first). Open questions on the page: "mạnh hơn thị trường" while 11/20 RS Strong names fell more than the index; rally-attempt "giải ngân dần" lines at 4 DD vs the 31/10 tiers; speak the weekly 1586,44 support (watch cap 100). Not on Facebook.
 ROUND 2 (Sun 29/11 15:40→): user "also add for me the symbol from previous weekly as the co phieu co ban first" → read as the 20/11 list's four «Cổ phiếu cơ bản» (VCB, MBB, BID, HPG) as this week's first/only group (offered to add the rest, e.g. HDB, if they meant all). No page picks in db. Cache 27/11 still fresh on Sunday (next session Mon 9:00) → analyze pulls worked. vox-8f held Chrome (rk publish) → shot VCB/BID/HPG after "Chrome free". MBB reused the 27/11 DAILY review (basic roles via the daily notes = rules text, valid for the weekly). PICKLIST BRIEF BUG with ONE group: still templates sentence (3) "Tiếp theo là nhóm ." and an empty beat-2 headline — the scene has one beat; write three sentences. Weekly pick cap is 90 words (warn 86), so basic picks run ~80 words. Sloping-trendline VƯỢT (VCB 51,23, BID 30,24) drifts down during the week — offered fixed resistances (53,10 / 31,60). Login switched to another account mid-session (watches dropped) and back to catl before round 2 — artifacts are on catl.
 ROUND 3 (29/11 16:4x): user "Preapre the screen: Các cổ phiếu có thể phục hồi base on the RSI cross filter for me, replace for the scene stock co da tang truong screen, keep co ban and co the phuc hoi" → read as: scene 06 (RS Strong watchlist = "đà tăng trưởng") becomes «Các cổ phiếu có thể phục hồi» from the terminal's saved filter "RSI cross" (KL TB20 ≥ 1M AND rsi_cross_above_ma OR rsi_cross_above_ma_1w); the basic picklist stays. RULE CHANGE (weekly, going forward): formats.weekly.screener.scenes.watchlist filters/base "RSI cross", groups one 'base' page labelled CÓ THỂ PHỤC HỒI, board.eyebrow (new key, scaffold reads it), close "… khi giá xác nhận phục hồi" (director's adaptation, flagged); RS Strong design kept in `_rsStrongRetired`. scaffold.mjs: one-group opener "Danh sách theo dõi tuần tới có <n> cổ phiếu có thể phục hồi." The re-pull on Sunday hit a terminal cache RECOMPUTED 28/11 16:15 (1414 names vs 1422; RS Strong 20→22): breadth 155/779 → 151/784 had to be re-voiced; the 27/11 15:31 universe in .review-cache was overwritten (no way back) — next time copy .review-cache/<date>-universe.json aside before any re-pull. 19 RSI-cross names (5 = the daily's picks). Round 2 render kept as .round2.mp4; round 3 chain started 16:54 (GPU free).
 ROUND 3 RENDERED 29/11 17:02 (user "render and push the video when done"): 165,8 s, 54/54 heard, −18,2 LUFS; first render failed verify AUDIO (picklist 6,59 syl/s > 6,5 at ×1,3) → picklist ×1,2 in requests + content voicePace. LESSON: a re-run chain that starts with `npm run approve` dies when verify already FAILs on the stale track — skip approve when the reel is already `reviewed` (voice-render-weekly-1127-r3c.sh). Page v27 with the video (subagent; it read the 741-line saved copy of v26 first).
FB DRAFT 29/11 20:57 (user "publish the video", right after round 3): out/review/weekly-2026-11-27.mp4 (2:45) saved as a DRAFT on Chứng Vịt — caption "VN-Index cả tuần giảm 2,07% 📉 thứ Năm thủng đáy, thứ Sáu bật lại, vậy tuần tới canh mã nào, mốc nào👀" + #TongKetTuan #VNIndex #ThiTruongChungKhoan #DauTu #CoPhieu + tail (out/weeklyreview.caption.txt; the 20/11 one kept in the session scratchpad). Bản nháp row «VN-Index cả tuần giảm 2,07% …», CC grey. Not posted — the user presses Đăng.
