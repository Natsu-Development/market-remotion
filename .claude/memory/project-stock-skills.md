---
name: project-stock-skills
description: "Stock TA/FA/video pipeline: built 30/11–1/12 (VCB edition), UPGRADED 1–2/12 to TA stock-ta/2 (Wyckoff M/W/D with every event+phase drawn, backtested patterns, cycles, 10 enrichments) and FA stock-fa/2 (full statements, FCFE/FCFF/RIM/justified multiples/peers blend, CAPM r, quality scores, bank waterfall; CANSLIM removed); stock-video/2 = 12 scenes; FPT + VCB 1/12 videos in progress"
metadata:
  node_type: memory
  type: project
  originSessionId: f5b244a4-882d-4bb3-b04d-42bf31f86cf1
  modified: 2026-11-30T17:17:01.436Z
---

User 2026-11-30 23:29 (one message, "/goal", results "tomorrow"): build a TA skill (Wyckoff, price action, multi time-range), an FA skill (CANSLIM, valuation by P/B, P/E, ROA, ROE), combine them into a VCB video (TA & FA) + a VCB PDF (FA only), re-eval, "i can use this pipeline on the future to make a video or make the data access for the agent reading and working".

Built that night (uncommitted, branch market-review-rally-attempt):
- `.claude/skills/technical-analysis/` + `scripts/stock/ta.mjs`, `scripts/stock/lib/{bars.mjs,ta/*}` — SSI bars (adjusted, thousand VND) resampled W/M; price action per tf reusing symbol-review.mjs blocks; Wyckoff (events + phase + invalidation, deterministic thresholds); MTF synthesis with if/then scenarios; `channelMethod.roles` only when the daily already pulled the stock's terminal /analyze. 16 tests.
- `.claude/skills/fundamental-analysis/` + `scripts/stock/fa.mjs`, `fa-report.mjs` (PDF via headless Chromium), `lib/vndirect.mjs`, `lib/fa/*` — VNDirect finfo is PUBLIC (no auth): `/v4/ratios`, `/v4/ratios/latest`, `/v4/financial_statements`, `/v4/financial_models`; templates bank/corporate/securities/insurance; CANSLIM thresholds + valuation assumptions (r 13%, g 6%) in its rules.json. 12 tests. SSI fiin is blocked (Cloudflare page).
- `.claude/skills/stock-video/` (rules.json copied voice/claims from market-review + lexicon P/B "pê bê", P/E "pê e", ROE "rô e", CANSLIM "can xờ lim", Wyckoff "uy cốp"), `scripts/stock/{shots,scaffold,merge-narration}.mjs`, reel `StockVideo` (content/stock-video.json, one edition at a time; `--out` scaffolds elsewhere), render → out/stocks/<SYM>/<sym>-<date>.mp4 (scripts/lib/outputs.mjs). New panel `scorecard` (src/scenes/Scorecard.tsx); LineChart got `unit: 'ratio'`, `refs`, `band`, `xAxis: 'year'|'quarter'`; review-page got `--attach`.
- Data store `content/stocks/` (README, index.json, <SYM>/latest.json, <SYM>/<date>/{ta,fa}.json+md) via `scripts/stock/lib/store.mjs`; a fresh agent answered 10/10 data questions from docs alone (1/12 00:15).

First edition VCB 30/11 (1/12 07:20): RENDERED out/stocks/VCB/vcb-2026-11-30.mp4 120,8 s, 34/34 sentences heard (19 takes swapped; new lexicon P/B·P/E·ROE·CANSLIM passed), −18,1 LUFS; review page out/stocks/VCB/review-2026-11-30 (--attach the FA PDF, --video) = artifact ARNGfHhe3fYN4smP32oEWE (round 1), link kept in content/stocks/VCB/latest.json video[2026-11-30] via store.setVideo; tests TA 16 · FA 15 · market-review 70 green. Re-eval round: director (PDF then video) + first-time viewer agents.

Round 2 (1/12 07:20–07:50, from the re-eval): FA generator — justified P/B on the ROE WITHOUT the spike quarter when ttmSkew (VCB 1,33 → vsRoe zone 'cao', basis normalized; TTM 1,66 kept as zoneTtm), vsPeers (VCB P/B 3rd highest of 18 banks), assetQuality.qoq flags (credit cost 0,28→0,58 QoQ), PDF re-laid (peers own page), 18 FA tests. Scaffold — ONE level map (day draws the scenario's 'Kháng cự gần · 51,20'; week = 'chỉ sai hẳn' 56,03, scenario = 'tín hiệu đảo chiều đầu tiên' 54,70), branch labels without '→ next' arrows, basic not-holder plate free (not on the 48,95 breakdown line), Wyckoff labels in Vietnamese, earnings beat 'Thu nhập hoạt động +40,9% / Chi phí dự phòng tăng mạnh' + 'Quý 2/2026 · đột biến' tag, CANSLIM self-explaining; LineChart 'tall' geometry for xAxis year/quarter only (weekly breadth untouched). Narration changed in 6 scenes (hook question by ~5 s). Page v2 published 07:5x with round-1 video; round-2 voice queued behind 8 vox GPU jobs 07:41 → voiced 09:47 (did not jump the queue); 'ROE còn …' opening a sentence failed 18 takes → earnings reused two heard round-1 sentences (no new synthesis; guard: voiceover --python=/usr/bin/false fails instead of using the GPU unlocked); RENDERED round 2 121,5 s 34/34 heard −18,2 LUFS, page v3 ~09:55 1/12 (round-1 mp4 kept as vcb-2026-11-30.round1.mp4). Open question for the user: keep basic-group roles ('gom dần') now that FA says expensive vs ROE + 3rd most expensive bank?

Pipeline review artifact (user 1/12: "all the change and the skill be update to its artifact to review: flow, result of it") = https://claude.ai/artifact/Ugiw2xZmneboAgTfrDXV8Z (source out/stocks/pipeline-review/) — flow, 3 skills, VCB results, re-eval → fixes, checks, changed files; update the SAME link whenever the stock skills change; the VCB page links to it via review-page --link. 10:4x 1/12: FPT re-scaffold caught two wording bugs (CANSLIM 'đạt một phần' twice; peers P/B under the P/E headline) — fixed; VCB output unchanged.

Decisions made on the user's behalf (flag in the report, revert on their word): FA scenes are DRAWN panels (no FireAnt page for P/B history / CANSLIM); basic-group roles for a stock in the weekly «Cổ phiếu cơ bản» list (VCB), method roles otherwise; valuation zones and the ROE-justified P/B are descriptions, never "giá mục tiêu".

**Why:** the user wants a reusable pipeline for future stock videos and for agents reading the data.
**How to apply:** `/stock-video <MÃ>` runs TA → FA (+PDF) → shots (announce Chrome busy/free) → scaffold → ONE writer (stock-video/writer.md) → merge-narration → verify/frame-audit → review page (--attach the PDF) → voice through gpulock → tts_takes → render. Related: [[project-market-review]], [[feedback-basic-group-roles]], [[feedback-photos-over-drawn-charts]].


## Upgrade 1–2/12/2026 (session remotion-market-11)
User 1/12 evening: "Enrich the 2 skill TA and FA, make it more detail as the expert finance follow the eval the price: P/E, ROE, FCFE,
P/B, ..... (not need follow the CANSLIM) and the TA for me. Research and enrich it for me." then "I want the TA must follow the wickoff,
potential pattern, periodic, price action with each time-range and draw and describe about it on the chart like: SC, AR, .... all the
word and phase relate and the chart must have overview about the wickoff all phase, in-present it on what phase … Build the video for
TA & FA, pdf for FA only." Plan page (approved via AskUserQuestion): https://claude.ai/artifact/JHGtNuZ8AcjRbpUv4dFFwY — decisions:
CANSLIM removed everywhere; intrinsic values per share shown in nghìn đồng ("giá trị nội tại theo mô hình", never "giá mục tiêu");
TWO videos (FPT and VCB, session 1/12); "periodic" = Wyckoff cycle stage per TF + time cycles.
- FA /2 (director): VNDirect /v4/financial_statements (consolidated, models 1/2/3 · 101/102/103 · 89/90/91 · 411/412/413; plan = model 33
  ESTIMATION; CAR = ratio BANK_CAR_AQ yearly) → lib/fa/{statements,quality,bank,models}.mjs; r = 4,5% VGB10Y + adj β × 8,13% Damodaran
  (rules.costOfCapital with dates); ROE used = min(today, 5-year median) (cyclicals: HPG 19,9→11,1); FCFE/FCFF n/a in heavy capex
  phases; weights per template in rules.models; 30 tests. 1/12 blends: FPT 43,2–63,7 (price 45,6; reverse DCF +0,1%/yr), VCB 35,3–50,5
  (50,3; implied ROE 16,2%), HPG 16,4–25,3 (20,3). BVH AGM plan is parent-only → plan.comparable false.
- TA /2 (agent): wyckoffByTf M/W/D (events with own-bar volume, phases spans, now/next, cycleStage; distribution never says Spring →
  shakeout), patterns backtested on 34 stocks/3y (ship list in reference.md), cycles, ATR/liquidity/volume profile/AVWAP/confluence/
  Weinstein/ADX/squeeze/ROC-OBV-CMF/foreign flow (VNDirect /v4/foreigns); 31 tests; docs rewritten. Terminal ngrok was OFFLINE 1–2/12 →
  no channelMethod roles (FPT has none; VCB uses basic-group roles from the 1/12 weekly list).
- Panels (agent): src/scenes/{WyckoffCycle,FootballField,Waterfall}.tsx + src/lib/textWidth.ts; verify/review-page additive; tsc clean,
  DailyReview/WeeklyReview/Channel verify byte-identical.
- PDF (agent): fa-report.mjs + lib/fa/report-{statements,valuation}.mjs; ≤ 9 pages for all templates.
- stock-video/2: scaffold scenes hook → wyckoff → month → week → day → patterns → earnings → bridge → quality → valuation → scenario →
  outro; `scaffold --out` + `merge-narration --content` let a second stock wait while StockVideo holds the first.
- FireAnt M/W/D shots of FPT and VCB for 1/12 taken 00:13–00:19 2/12 (clean).
- Voice 2/12: both reels scripted, verified (0 errors) and frame-audited clean (scenario far up level now until 0 — label jump fix in
  scaffold). FPT voiced 03:05–03:12 (152 s); its takes round 1 heard 43/44 sentences (left: wyckoff scene sentence 1, "Wyckoff" not
  heard); the chain was KILLED 03:42 by Claude Code's low-memory reaper of background shells (OmniVoice + Whisper on 16 GB) — the
  harness says restart only on the user's word; resume = same commands (heard takes are cached in .tts-cache/_heard.json). VCB not
  voiced (content/stock-video-vcb.json). The user can disable the reaper with CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP=1 at launch.
- 2/12 ~04:00: pushed 4ae25e8 + 6c35c2e (valuation headline gold when price inside the range above its midpoint) on
  market-review-rally-attempt, PR #8 (open, not merged); pipeline page Ugiw2xZmneboAgTfrDXV8Z v2 = status table, results, frames
  (out/audit frame-audit sheets → img/*-scenes-v2.jpg), five 1/12 PDFs under files/; the session scratchpad was wiped mid-run.
- 2/12 12:20–12:45: voice restarted on the user's word (FPT 44/44, VCB 45/45 — "Theo Wyckoff" failed 18 takes → "Theo chu kỳ
  Wyckoff"); RENDERED FPT 152,3 s (out/stocks/FPT/fpt-2026-12-01.mp4) + VCB 156,1 s; review pages FPT 5PCz93j4cW3twZA4r3t62M,
  VCB JSumC7xjXjTLTbdd5RP1Jc (setVideo round 1); pipeline page v3 has both previews. content/stock-video.json now holds VCB; each
  reel archived at content/stocks/<SYM>/2026-12-01/stock-video.json. Re-eval reports (director + viewer, both stocks) in
  out/stocks/<SYM>/review-2026-12-01/reeval/ — fix round NOT done (weekly usage limit hit 2/12, resets 6/12). Top must-fixes:
  FPT consolidation-scope change hides falling PBT/core EBIT; bridge FCFE 0,53× vs CFO 0,49× contradiction (build from CFO);
  peer set/verdict on a different multiple; VCB ROE normalisation drops the wrong quarter; VCB "double bottom" is a top; patterns
  headline compares unlike cycle numbers; one "next phase" answer across scenes; RSI headline over a MACD pane.
Open: VCB ending roles (basic «gom dần» lines vs method) still the user's call — both viewers read the basic lines as a buy call;
fix round + re-render + republish the same links.
