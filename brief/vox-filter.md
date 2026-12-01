# Vox part 2 · "Bộ lọc cổ phiếu" — scene plan for the writer (2026-11-08)

## Round 2026-11-10 — supersedes the 05/06 rows and the seven-condition counts below

User: "don't need the scene 05 with vị trí giá scene, with the scene RS strong, must follow by the RS1M, RS3M, RS12M
compare with other stock … mention about the time-range and the fast response of this stock with each metrics" + "also
follow my terminal to get the info you need from the RS metrics with existed filter value". No render this round
(stills + page only; the user re-checks and approves first).

- The filter is FIVE conditions: the four trend conditions + RS 12M ≥ 70 (the terminal's RS 52W; its saved
  "Uptrend Minervini" filter uses the same value and has no 52-week position condition). `system.latest.funnel`:
  136 → 14 (trend) → 14 (RS; lowest RS 12M 78). `power`: 10 of the 14 rose 7/9 → 20/10 — PET MSR MSB TLG HDB GMD NVB
  AAS NAB VEA (by RS 12M, then RS 1M); VIC, BAF, VPI fell, ORS flat.
- `system.latest.rs` (scripts/system/measure.mjs filter `--latest`): windows 1M/3M/12M; the saved filters' values
  (content/review/filters.json, GET /api/config of 9/11): RS Strong RS 1M ≥ 60 · Uptrend Minervini RS 52W ≥ 70 ·
  Momentum breakout 80/70/70; series.json filter `rsExamples`: MSR 28/10 → 6/11 RS 1M 95 → 29, 3M 99 → 98, 12M 99 → 99
  (7 sessions, not on RS Strong 6/11); SHB 3/11 → 6/11 RS 1M 38 → 84, 3M 31 → 37, 12M 21 → 23 (3 sessions, on RS
  Strong, fails the trend). PET 51/94/99, MSB 88/93/97 (6/11).
- Scenes (13): hook · intro · stages · trend · 05 wb-filter-rs «Điều kiện 5 · sức mạnh RS» (RS vs every other stock,
  1–99; the terminal's three windows; RS Strong 1M ≥ 60; Minervini 12M ≥ 70) · 06 NEW wb-filter-rs-speed «Ba khung RS,
  ba tốc độ» (MSR and SHB table) · leaders (14 · ĐỦ 5/5 · 10 rose, tickers only) · PET (RS 12M 99) · PET-2 (5/5) · MSB
  · MSB-2 (among the ten risers closest to its high; strong on all three windows) · summary (column «Sức mạnh RS») ·
  outro. wb-filter-range is gone.
- Builder: .review-cache/staging/vox-filter-20261110/build.mjs (input backup/wb-filter.json = the 8/11 content).
  Timing of the 10 changed scenes is ESTIMATED; their `audio` was dropped and their word stamps left src/vox/words.json.
  To render: voiceover.mjs --force --only=<the 10 ids> (giọng vừa ref as part 1), tts_takes.py --content=V2Filter
  --rebuild, scripts/vox/words.py wb-filter, verify + both lints, then render.mjs --id=V2Filter. Lexicon: Strong →
  "xờ trong" (content/whiteboard/rules.json, from market-review).

The user (2026-11-08): "ok do for me the part 2, mapping to the latest market today". Earlier rule for this part
(user 2026-10-15): "focus to the rule of filter the power stock and with a hook attractive, get 2 example on the end of
the video (not the start)". Part 1 (vox) ends: "…theo dõi Chứng Vịt để xem phần hai: lọc ra những cổ phiếu mạnh khi thị
trường xác nhận xu hướng nhé." — and today the market HAS just confirmed an uptrend (FTD 4/11). Part 2 keeps that promise.

Data = the session of **6/11/2026** (Friday; today is Sunday 8/11). Every figure below is in
`content/filter.facts.json` → `system.latest` (paths given). Use no figure that is not there.

## Facts (system.latest)
- index.ftd: FTD on 4/11/2026, day 12 of the rally attempt, +1,97 %, volume ×1,52; day 1 = 20/10; rallyLow 1677,19.
- index.status CONFIRMED_UPTREND since 4/11. index.close 6/11 = 1725,36.
- index.correction: high 7/9 = 1874,48 → low 20/10 = 1677,19, fallPercent −10,53 % (closes 1821,64 → 1691,97 = −7,12 %).
- funnel (stocks trading ≥ 10 tỷ/phiên over 20 sessions): stocks 136 → priceOverMa200 32 → ma200Rising 24 →
  ma50OverMa200 24 → priceOverMa50 14 (trendLeft 14; cutByFirst 104) → aboveLow30 9 → belowHigh25 9 (rangeLeft 9) →
  rs70 9 (rsLeft 9). passersRsMin 83, passersRsMax 99.
- power: window 7/9 → 20/10; risers 48 (of 136 rose close-to-close in that window); passers 9; count 7 =
  passers that also rose: PET RS 99 · MSR RS 99 · MSB RS 97 · HDB RS 92 · GMD RS 89 · NVB RS 84 · AAS RS 83
  (by RS 52W). The other two passers fell in the correction: VIC (RS 98, −14,69 %), VPI (RS 90, −15,21 %).
- examples.PET: close 50 · RS 99 (max) · RS 1M 51 · correction 37 (7/9) → 49,95 (20/10) = +35 % · highAfterLow 58 on
  27/10 = 52-week high · close −13,79 % from it · MA50 46,67 · MA200 36,01 (FireAnt) · close 7,14 % above MA50 ·
  52-week low 19,57 (17/12/2025), +155,49 % above it · MA200 rising since 30/7/2025 · pass 7/7 · board rank 1.
- examples.MSB: close 16,35 · RS 97 · RS 1M 88 · correction 13,15 → 15 = +14,07 % · since 20/10 +9 % · 52-week high
  16,6 on 5/11, close −1,51 % from it · 52-week low 9 on 9/3, +81,67 % above it · MA50 14,33 · MA200 12,19 (FireAnt) ·
  MA200 rising since 15/5/2025 (more than a year) · pass 7/7.
- Rules (Minervini Trend Template, the user's seven, no MA150): 1 giá > MA200 · 2 MA200 đi lên ít nhất 1 tháng, tốt
  nhất 4–5 tháng · 3 MA50 > MA200 · 4 giá > MA50 · 5 cao hơn đáy 52 tuần ít nhất 30 % · 6 cách đỉnh 52 tuần không quá
  25 % · 7 RS từ 70 (mã dẫn dắt thường 80–90 trở lên). RS = xếp hạng mức tăng giá một năm so với mọi mã khác (1–99).

## Scenes (ids fixed — they name the voice files). Beat k starts at sentence `s` (0-based).
| # | id | role | eyebrow | beats (sentence → what the screen shows) |
|---|---|---|---|---|
| 01 | wb-filter-hook | hook | (write one, ≤ 26 chars) | photo VN-Index · b0 s0: FTD 4/11, uptrend confirmed → the question "mua mã nào?" · b1: the 7/9 → 20/10 correction −10,53 % · b2: 48/136 still rose; through all seven conditions only 7 left |
| 02 | wb-filter-intro | intro | Hệ thống Minervini · Phần 2/6 | handwritten series map, part 2 ringed · b0 s0: series + "Phần 2 · Bộ lọc cổ phiếu" · b1: part 1 = WHEN the market lets you buy · b2: part 2 = WHICH stock: seven conditions (Trend Template) |
| 03 | wb-filter-stages | concept | Bốn giai đoạn của giá | board: a hand-drawn price cycle · b0 s0: four stages (tích luỹ · tăng giá · tạo đỉnh/phân phối · giảm giá) · b1: Minervini buys only in stage 2; Trend Template's seven conditions recognise it |
| 04 | wb-filter-trend | concept | Điều kiện 1–4 · xu hướng | board · b0 s0: giá > MA200, MA200 đi lên ≥ 1 tháng (tốt nhất 4–5) · b1: MA50 > MA200, giá > MA50 · b2: 136 → 14 mã (104 cut at condition 1 alone) |
| 05 | wb-filter-range | concept | Điều kiện 5–6 · vị trí giá | board: a 52-week range · b0 s0: ≥ 30 % above the 52-week low · b1: ≤ 25 % under the 52-week high — strong stocks trade near the high · b2: 14 → 9 mã |
| 06 | wb-filter-rs | concept | Điều kiện 7 · sức mạnh RS | board: an RS scale 1–99 · b0 s0: what RS is · b1: Minervini ≥ 70, leaders 80–90+ · b2: the 9 left are 83–99, none cut |
| 07 | wb-filter-leaders | evidence | Kết quả bộ lọc | board: funnel 136 → 14 → 9 → 7 + the seven names with RS · b0 s0: 9 pass all seven · b1: 7 of them ROSE while VN-Index fell 7/9 → 20/10 · b2: two examples, PET and MSB — part 1's leaders after the August FTD, still here |
| 08 | wb-filter-pet | evidence | Ví dụ 1 · PET | PET photo · b0 s0: RS 99, top of the board · b1: 7/9 → 20/10 PET +35 % while the index fell |
| 09 | wb-filter-pet-2 | evidence | PET · sau nhịp chạy | PET photo · b0 s0: 52-week high 58 on 27/10, now 50, 13,79 % under it · b1: still above MA50 46,67 and MA200 36,01, so 7/7 — on the watchlist, but the buy point comes later (a base) |
| 10 | wb-filter-msb | evidence | Ví dụ 2 · MSB | MSB photo · b0 s0: trend structure giá > MA50 > MA200, MA200 rising more than a year · b1: +14,07 % through the correction |
| 11 | wb-filter-msb-2 | evidence | MSB · sát đỉnh 52 tuần | MSB photo · b0 s0: 1,51 % under the 52-week high 16,6 (5/11), 81,67 % above the low · b1: RS 97, RS 1M 88 — 7/7; after the FTD it is among the closest to its high |
| 12 | wb-filter-summary | principle | Tóm tắt phần 2 | board: two columns · b0 s0: xu hướng 1–4 · b1: vị trí giá 5–6 + RS 7 · b2: 7/7 = danh sách theo dõi, chưa phải điểm mua · b3: điểm mua = nền giá + pivot (phần 3, phần 4) |
| 13 | wb-filter-outro | outro | Hết phần 2 | ONE sentence: thả tim · chia sẻ · theo dõi Chứng Vịt để xem phần ba (các mẫu hình giá — where the buy point forms). No numbers. |

## Hard rules (the house's; verify enforces most)
- ≤ 58 words per scene; a beat needs a sentence of its own (`atSentence` = the sentence index that brings it in).
- Numbers in the narration in WORDS ("mười phẩy năm ba phần trăm", "bốn tháng mười một", "một trăm ba mươi sáu");
  headlines keep digits (`−10,53%`, `4/11`, `136 → 14 mã`). At most TWO spoken numbers per sentence; put long figures
  early in a sentence, not at its very end (the voice is sped ×1,15 and swallows a long figure at a sentence's end).
- Keep trader terms and indicator names as written: MA50, MA200, RS, RS 1M, FTD, Trend Template, pivot, nền giá,
  tích luỹ, xu hướng tăng, dẫn dắt. Tickers as tickers (PET, MSB, MSR …), never company names. Separate two tickers with
  a word ("PET và MSB").
- Dates "bảy tháng chín", "hai mươi tháng mười", "bốn tháng mười một". No "khuyến nghị", no price targets, no "nên mua".
  The examples are what the filter found, not calls.
- Part 1's voice (content/wb-timing.json narration) is the tone: short spoken sentences, the trader's words, one
  observation per scene, a hand-off at scene end. Do not open part 2 with "Chào mừng" (part 1 did).
- Headlines: line1 ≤ 26 characters, line2 ≤ 28; line 2 says what it MEANS; accent one of gold/green/red/blue.
- Avoid AI tells (.claude/skills/humanizer/SKILL.md): no "không phải X mà là Y", no one-line moral closers, no forced
  triads, no staged openers ("Hãy cùng…", "Bạn có biết…"), no dashes in the narration.
