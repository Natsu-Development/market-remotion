# FPT 1/12/2026: director re-evaluation (video + FA PDF)

Scope: out/stocks/FPT/fpt-2026-12-01.mp4 (stills per beat), content/stocks/FPT/2026-12-01/{stock-video,stock-video.facts,ta,fa}.json, PDF pages 1–9. I found no price target, no buy/sell call and no "giá mục tiêu" anywhere.

## Findings (most severe first)

### 1. must-fix · earnings b0–b2 + PDF p1/p2/p4 ("Cần theo dõi") · the earnings story ignores a change in what is consolidated
- **What is wrong.** From Q1/2026 the group is a different set of companies. The profit growth shown ("Quý 3: +11,8% · Lợi nhuận tăng", green) comes from a much smaller minority share, not from the business. The voice adds "ROE vẫn cao hơn mấy năm trước" on top of that.
- **Evidence (fa.json `statements`).**
  - Minority interest (`nci`) drops from 7.265 tỷ (Q4/25) to 1.170 tỷ (Q1/26).
  - Total assets drop from 88.142 to 68.586 tỷ; quarterly revenue falls 20.225 → 12.480.
  - On a TTM basis, PBT is 12.273 vs 12.499 (−1,8%) and core EBIT is 9.021 vs 10.920 (−17%), while parent net profit is +14,8%.
  - Q3/26 PBT is 3.056 vs 3.375 (−9,5% YoY), against the +11,8% on screen.
  - Non-core income (`ebit − ebitCore`) is 4.072 tỷ TTM (33% of PBT), up from 2.317.
  - The PDF and the voice only say "cần đọc thuyết minh". During the "Doanh thu 4 quý −10,7%" beat, the chart shows only rising profit and no revenue line.
- **Fix: GENERATOR.**
  - `statements.mjs`: flag `scopeChange` when nci or total assets step by more than ~20% quarter on quarter alongside a revenue step.
  - When the flag is set, the earnings scene and PDF p1/p2 show PBT YoY and core-EBIT YoY next to parent net profit, the headline turns gold ("không cùng cơ sở so sánh"), and "Cần theo dõi" names the minority-interest drop.
  - FCFF should add long-term and associate investments when non-core income is above ~20% of PBT (see #12).

### 2. must-fix · bridge b2 vs quality b2 (and PDF p3) · the free-cash bridge contradicts the next scene
- **What is wrong.**
  - The waterfall ends on "FCFE chuẩn hóa 5.460 tỷ · Bằng 0,53 lần lợi nhuận" (green), and the voice says "dòng tiền tự do cho cổ đông, hơn một nửa lợi nhuận".
  - Twelve seconds later the reel says operating cash is only 0,49× profit, "tiền về chậm".
  - Free cash to shareholders cannot be larger than operating cash (5.460 > 5.060) unless the company borrowed.
- **Evidence (fa.json `statements.ttm`).**
  - NP 10.288 + D&A 2.107 − ΔWC 3.937 = 8.458, but CFO is 5.060. So 3.398 tỷ of profit never arrived as operating cash, and the bridge silently drops it.
  - Real cash: CFO − capex = 2.063 tỷ (0,20× profit).
  - Reported FCFE of 6.798 includes 4.734 of net borrowing.
- **Fix: GENERATOR.**
  - Build the waterfall from the cash-flow statement: NP → +D&A → −ΔWC → "khoản không thu tiền / khác" −3.398 → CFO 5.060 → −capex 2.997 → FCF 2.063, with "+ vay ròng 4.734 = FCFE báo cáo 6.798" as an optional last bar.
  - Keep the normalized FCFE (NP − reinvestment) as a model input in the PDF, labelled "theo mô hình".
  - Headline accent follows the CFO/NP verdict.

### 3. must-fix · valuation b1 (+ PDF p1 box, p8) · "So với nhóm: cao hơn nhóm" contradicts the bar on screen, and the peer set is unusable
- **What is wrong.**
  - The headline (green) compares P/B: 2,04 vs a peer median of 0,90.
  - The peer row on the football field is the peer-median P/E × EPS. Its midpoint 47,4 sits above the price 45,60, so on P/E FPT is cheaper than peers (8,36 vs median 8,99).
  - The viewer sees a bar saying "cheaper than peers" under words saying "more expensive", in a "good" colour.
- **Evidence: peer set (PDF p8).** Most of the 10 peers are not comparable businesses: TYA (cable maker), POT, PSD (distributors), SAM, SGT. Nine of ten have a market cap under 5% of FPT's (TYA 495 tỷ vs 87.309 tỷ). The P/E range is 3,92–83,08, so the band runs 25,5–81,7. A professional analyst would give this method weight 0 for FPT.
- **Fix: GENERATOR.**
  - Filter peers: same ICB level 4, market cap ≥ 10% of the stock's, n ≥ 5; otherwise weight 0 and renormalize the blend.
  - Compute the verdict on the same multiple the plotted row uses.
  - "Đắt hơn nhóm" is never green.

### 4. should-fix · valuation b0/b2 (+ PDF p5) · "5 phương pháp" means two different sets, and the spoken number is not the shown one
- **The two sets.**
  - PDF blend: FCFE, FCFF, RIM, P/E-ROE, peer P/E. P/B-ROE has weight 0 ("tham khảo").
  - Video beat 0: five model bars including "P/B theo ROE", drawn in the same blue as weighted models. The voice says "Năm mô hình giá trị nội tại, theo dòng tiền và ROE".
- **Beat 2.**
  - The screen shows "Điểm giữa cao hơn 14,5%", but the midpoint 52,23 is never drawn (only "43,2–63,7").
  - The voice says "không phẩy một phần trăm" (the growth the price implies), which is not on screen.
- **Scenario b2.** "Định giá: vùng thấp" drops "so với lịch sử 5 năm". Against the intrinsic range, the price is "trong vùng".
- **Fix.**
  - GENERATOR: draw weight-0 rows grey or hatched, as in the PDF, and put a tick at 52,2 on the blend bar.
  - THIS REEL: the voice speaks "điểm giữa năm mươi hai phẩy hai, cao hơn giá mười bốn phẩy năm phần trăm", or the screen shows "Giá hàm ý +0,1%/năm". Scenario line becomes "Định giá: thấp so với lịch sử".

### 5. should-fix · scenario b0–b2 (and day b1) · the bear trigger has already fired, and the level that matters is never shown
- **What is wrong.** The voice says "Nếu thủng 45,29 thì đà giảm nối dài", but FPT already closed below 45,29 two sessions ago and then bounced +3,8%.
- **Evidence.**
  - Close on 27/11 was 44,60 (weekly close 45,60/1,0224); the low on 23/11 was 43,06; today's low is 45,10.
  - 45,29 is a monthly 11/2021 swing high (`mtf.keyLevels`). The daily `nearestBelow` is 43,06.
  - The reel's own close says "Mình theo dõi đáy khung tuần … giữ được đáy", yet 43,06 is not spoken or drawn in the scenario. Beat 2 (about 9,5 s) is a bare chart.
  - Beat 0 shows 48,44 in the headline, but the voice says "kháng cự gần" instead of the number.
- **Fix.**
  - GENERATOR: the mtf `down` scenario skips any level closed through in the last 5 sessions or within 0,5 ATR, so it would take 43,06.
  - THIS REEL: bear branch "Nếu thủng 43,06, đáy SC? khung tuần, thì đà giảm nối dài". Beat 2 draws a 43,06 line labelled "SC? · 43,06 · giữ đáy". Beat 0 speaks "bốn mươi tám phẩy bốn mươi bốn".

### 6. should-fix · wyckoff b2, month b2, day b2 vs week b1 · the reel gives two different "what confirms the next phase"
- **What is wrong.** The overview and month say "Chờ SC để đổi pha" / "Chờ SC mở chu kỳ mới", and the voice says "chờ cao trào bán". The week says an SC may already have printed: "SC? 43,06 · Cao trào chờ xác nhận".
- **Evidence.**
  - ta.json `W.now.next` = AR on a closed weekly bar, holding above 43,06.
  - M and D `next.level` is null, so the scaffold fell back to the generic "cần SC".
- **Fix: GENERATOR.** When any timeframe has a `forming` SC?, every timeframe's `next` line uses it: "SC? 43,06 (23/11): chờ AR trên nến tuần đã đóng, giữ trên 43,06". This is the single answer the arc needs.

### 7. should-fix · month b1–b2, day b2, week b0 · the owner's "all the words and phases" is not on the charts
- **What is drawn.**
  - Month: only SOW, LPSY and a "Pha E" line.
  - Day: "Pha A" and "Pha E" only.
  - Week: a "Pha E" line under a headline that says "chưa có vùng".
- **What ta.json has but the charts omit.**
  - M `range.opening`: SC 4/2025 73,15 (volume ×2,45), AR 5/2025 94,92, ST 10/2025 75,48.
  - M phases: A 4–10/2025, B 11/2025–2/2026, D 3–6/2026, E.
  - D phases: B 15–27/10 and D 28–30/10; the ST 18/9 at 66,47 (equal high) is also not drawn.
- **Placement.** The "Hiện tại · …" labels sit far from their current-candle circle: day label at x≈0,50 vs circle at x 0,83; week at 0,71; month at the bottom over the MA lines.
- **Fix: GENERATOR (scaffold).**
  - Draw every event in `range.opening` + `events`, plus a labelled band per `wyckoffByTf.phases` (A–E), across the beats. The voice gives each one's Vietnamese meaning.
  - Anchor the "Hiện tại" label next to its circle.

### 8. should-fix · month b1 + patterns b1 (same monthly photo) · the monthly range top sits under highs inside its own window
- **What is wrong.** The box top is 94,92 (AR 5/2025). Inside the box's window, price later made 97,86 (7/2025, the neckline the patterns scene draws on the same photo) and 95,28 (19/1/2026, the hook's 52-week high).
- **Why it matters.** In Wyckoff those are UT / UTAD. The textbook redistribution sequence (UTAD 1/2026 → SOW 3/2026 → LPSY 4/2026) is right there but unlabelled, and a viewer sees a candle poke out of the box.
- **Fix: GENERATOR (TA wyckoff).** A high above the AR inside the range becomes UT (or UTAD if it is the last before SOW). Otherwise the range high = the highest high in the window.

### 9. should-fix · day b2 · the daily "redistribution range" is a down-leg
- **What is wrong.** From the equal high at 66,47 on 18/9 to 54,54 on 14/10, price fell straight down under the trendline drawn in beat 0. There is one lower high (57,38) before the SOW, so the box covers a decline, not a sideways range.
- **Evidence.** `D.structure.swings`; `confidence` 0,45 (never shown on screen).
- **Fix: GENERATOR (TA).** Require at least 2 touches of each boundary or at least 2 internal swings before calling a range; otherwise read "giảm giá (markdown)". If kept, show low confidence in the label ("Tái phân phối?").

### 10. should-fix · patterns b0/b2 · the cycle headline compares unlike numbers, and the double bottom is drawn as a peak
- **Cycle headline.**
  - "Chu kỳ đáy ~25 tháng / Nhịp hiện tại: 17 tháng" reads as 17 < 25 ("not due yet").
  - The voice says "dài hơn hẳn các nhịp trước", which refers to the median down-leg of 5 months (×3,4, `cycles.time.M.currentLeg`). That figure is never shown.
  - The four lows drawn (7/2018, 3/2020, 11/2022, 4/2025) are 20, 32 and 29 months apart. The "~25" comes from `lowGaps` that include pivots not drawn.
- **Double bottom.** It is drawn as Λ (low → neckline → low), which looks like a top.
- **Fix: THIS REEL + GENERATOR.**
  - Line 2 becomes "Nhịp giảm 17 tháng · gấp 3,4 lần trung vị".
  - Label the gap between the drawn lows.
  - Draw the double bottom as a W with "Đáy 1 / Đáy 2".

### 11. note · month b0 · "10 tháng đóng dưới MA50" counts a December bar that is one session old
- **Evidence.** `month.sideMonths` = 10 since 3/2026, with `month` = 2026-12-01. Only nine circles are drawn.
- **Fix: THIS REEL.** Say "9 tháng đóng dưới, tháng 12 vẫn dưới", or circle the current bar as "đang chạy".

### 12. note · PDF p1/p5/p6/p8 · inconsistent per-share inputs and a cost-of-equity choice worth documenting
- **Two EPS figures.** EPS 5.456 drives P/E 8,36 and the history band. EPS 5.274 drives P/E-ROE and the peer row. The difference is unlabelled; it is probably after the bonus/welfare fund.
- **Two P/B figures on p1.** P/B 2,01 in the tiles, 2,04 in the "So với nhóm" box.
- **Cost of equity (CAPM).** rf 4,50% (VND 10-year bond) + 0,90 × ERP 8,13% (Damodaran mature + Vietnam country premium 3,90%) = 11,78%. The arithmetic is right. But under Damodaran's own method this counts the country default spread twice; that is common local practice, but it is not stated.
- **FCFF.** It adds only net cash 12.231 and deducts minority interest 1.166. Long-term and associate investments are not valued (`ltInvest` is null) while non-core income is 33% of PBT.
- **Fix: GENERATOR.**
  - One EPS throughout, with a footnote if the welfare fund is deducted; one P/B on a page.
  - Add one line in "Giả định" on the rf/ERP choice.
  - The FCFF bridge adds investments in associates.

## What works well
- The PDF is complete and checks out. The blend reproduces exactly (43,17 / 52,23 / 63,71), FCFE two-stage and the +0,1% implied growth recompute to 55,31 / 45,60, and DuPont multiplies to 26,2%. Every assumption carries its source and date, and there are no mostly-blank pages.
- The level map is mostly disciplined:
  - 66,47 (daily BC) is the weekly invalidation, 73,15 is both the monthly range low and the pattern invalidation, 48,44 / 53,37 / 45,29 match between the day and scenario scenes, and every on-screen figure traces to the fact pack.
  - Valuation language stays "giá trị nội tại theo mô hình".
- The arc is right. The hook asks "rẻ hay chưa xong", and the close answers "rẻ chưa chắc đã là đáy" on all three timeframes plus valuation. The Wyckoff overview with three timeframe markers is a clear, owner-requested picture of where FPT sits in the cycle.
