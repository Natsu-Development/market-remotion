# VCB · 1/12/2026 · director re-evaluation (read-only)

Checked: PDF pages 1–9 against fa.json/fa.md, with RIM, Gordon P/B, P/E and the blend recomputed; the reel (11 scenes) against facts, ta.json and the beat stills; the arc. No checks for a price target or a buy/sell call failed: valuation is always "giá trị nội tại theo mô hình", and actions appear only in the two closing roles.

## Findings (most severe first)

**1. must-fix · PDF p.1, 5, 6, 7 + `valuation` (all beats) · the ROE "normalisation" removes the wrong quarter and changes the verdict**
- **What is wrong:** every model starts from ROE 15,29% ("bỏ quý 2/2026 đột biến"). Q2/2026 is not abnormal on income. Its pre-provision profit of 17.922 tỷ matches Q3's 17.402. Only its provision line is abnormal: 503 tỷ, against 6.184 in Q3.
  - The method replaces Q2's net profit with the mean of Q1/26, Q3/26 and Q4/25. That pulls a year-old pre-provision quarter (11.788) back into the run rate, and it adds provisions on top of Q3's spike.
  - The result implies a 4-quarter credit cost of about 0,74%. Reported credit cost was 0,58% for the last 4 quarters and 0,19% in 2025.
  - An analyst would normalise **credit cost** (through-the-cycle provisions/loans), not delete a quarter's net profit. The TTM already holds both the low-provision Q2 and the high-provision Q3.
- **Evidence:** fa.md bank table (Q2 PPOP 17.922 / DP 503; Q3 17.402 / 6.184). 9 months of 2026 are +24,4% and 89,3% of the annual plan.
  - Recomputed with TTM ROE 17,6%: Gordon P/B gives 56,25, RIM gives 50,91, and the blend midpoint is **49,46 instead of 44,31**.
  - That puts the price about 1,7% above the midpoint instead of the 11,9% the PDF and the reel's "Điểm giữa thấp hơn 11,9%" say.
- **Fix type:** GENERATOR (FA `ttmSkew` / `roe.usedPct`).
- **Fix:** detect the skew on PPOP and on provisions separately. When only provisions are skewed, rebuild the TTM with a normalised credit cost: the 4-quarter actual, or the 3–5-year mean, whichever is higher. Never cut a quarter's income line that the latest quarter repeats. Re-run the VCB FA, the PDF and the valuation beats.

**2. must-fix · `patterns` b1–b2 · the "double bottom" is a blow-off top, not a pattern**
- **What is wrong:** the bottoms are 55,54 (12/2025) and 56,03 (3/2026). The "neckline" is 78,15, which is the all-time-high spike of 1/2026. The same reel calls 78,15 the BC (week b2). A neckline 39,5% above the bottoms, made of one climactic week, is not a double bottom. No analyst would draw it.
- **Problem in the reel:** the scene spends two beats on a dead pattern. It was invalidated on 20/7, and "Xác nhận khi vượt 78,15" asks the viewer to imagine a new all-time high.
- **Evidence:** ta.json `patterns.W[0]` (`necklineDepthPercent` 39,5, status failed 20/7/2026). The rule in TA reference.md §212 sets only a minimum neckline distance (≥ 12% on the weekly) and no maximum.
- **Fix type:** GENERATOR (patterns.mjs + scaffold) and THIS REEL.
- **Fix:**
  - Add a maximum neckline distance (around 25% on the weekly, or k×ATR).
  - Reject a neckline that is a Wyckoff BC/SC or a 52-week extreme.
  - Do not headline a failed pattern older than about 8 bars.
  - For VCB: drop b1–b2 and give the scene to the cycle/time read (see #8), or to "không có mẫu hình hợp lệ".

**3. should-fix · `valuation` b2–b3 · the voice says numbers the screen does not show, and the ROE story is broken**
- **Voice vs screen:** the voice says "mười sáu phẩy hai" and "mười lăm phẩy ba". The screen shows "Điểm giữa thấp hơn 11,9%", which is never spoken.
- **Unexplained ROE drop:** the `earnings` b3 headline is "ROE 17,6%". Three scenes later the voice says "mô hình chỉ dùng mười lăm phẩy ba" with no reason, so a viewer cannot reconcile 17,6% with 15,3%. If #1 is not changed, the reason has to be said ("bỏ quý hai đột biến").
- **Colour:** b2 shows "So với nhóm: cao hơn nhóm" in **green**, which reads as a positive.
- **Fix type:** THIS REEL.
- **Fix:** b3 headline "Giá hàm ý ROE 16,2% / Mô hình dùng 15,3%" (or speak the 11,9%). Add one clause explaining 15,3%. Make "cao hơn nhóm" gold or red.

**4. should-fix · `valuation` b1–b2 · the football field shows the wrong "3 phương pháp"**
- **What is wrong:** b1 says "3 phương pháp định giá" and draws RIM, P/B theo ROE and **P/E theo ROE**. P/E has weight 0. The third weighted method, Trung vị nhóm (20%), only appears in b2, and as a hollow circle while the 0-weight P/E is a solid bar. PDF p.5 does it right: P/E greyed out as "tham khảo · trọng số 0", the peer median solid.
- **Evidence:** fa.md method table (weights 45 / 35 / 0 / 20 / 0); valuation stills b1 and b2.
- **Fix type:** GENERATOR (football panel / scaffold).
- **Fix:** draw by weight. Weighted methods are solid with their % tag. Weight-0 methods are grey or hatched and arrive after the blend. b1 shows the three weighted methods.

**5. should-fix · `month` b2, `week` b2–b3, `day` b2–b3, `patterns` b2, `scenario` b1 · one support level carries four numbers**
- **What is wrong:**
  - The ice is 56,03 on month and week but 56,00 on day ("Vùng 56,00–61,00").
  - LPSY is 54,70 on the week chart but 55,40 on the day chart.
  - The pattern's invalidation level is 55,54.
  - The scenario draws "Đảo chiều đầu tiên · 54,70" (the **weekly** LPSY) on the **daily** photo, where the day scene just labelled the LPSY 55,40. A daily close between 54,70 and 55,40 would be a "reversal signal" still under the daily LPSY.
- **Plate placement:** the "Hiện tại · … pha E" plates on week and day sit at the left, over Phase B candles, far from the last candle.
- **Evidence:** ta.json `wyckoffByTf.W/D` events; reel annotations.
- **Fix type:** GENERATOR (level map in scaffold).
- **Fix:**
  - Snap lower-timeframe range edges and events that sit within about 1% of a higher-timeframe level to that level.
  - The scenario uses levels from the timeframe of its photo, or names the timeframe in the label ("đỉnh hồi tuần 54,70").
  - Put the "Hiện tại" plate next to the last candle.

**6. should-fix · `day` b3, `wyckoff` b3 · "Tái phân phối" is the wrong schematic for the daily range**
- **What is wrong:** the daily range 56,00–61,00 (18/9–18/11) lies **inside** the weekly distribution range (above its ice 56,03), during weekly Phase B. Redistribution is a range that forms **during a markdown**, below a broken distribution. Calling the 61,00 top a "BC" after a 16% rally inside a range compounds it.
- **Not mentioned:** the reel never mentions the July shakeout (52,60, back inside the range), which ta.json itself flags as evidence against the distribution read. It is visible in the week photo.
- **Evidence:** ta.json `wyckoffByTf.D.schematic` "redistribution" with range 56–61, and `W.range.shakeout`.
- **Fix type:** GENERATOR (TA wyckoff classifier).
- **Fix:** classify a daily range as re-distribution or re-accumulation only when it starts after the higher-timeframe markdown or markup has begun. Otherwise call it "phân phối (khung ngày) — nằm trong pha B/D của khung tuần". Add one clause in the week voice about the July shakeout.

**7. should-fix · `month` b1 + b3 · two template errors in the scaffold**
- **"3 tháng đóng dưới MA50":** this counts December, which has one session (`facts.month.sideSince` 2026-10-01, month 2026-12-01). Only Oct and Nov are closed months.
- **"Chờ LPSY mở chu kỳ mới":** wrong in Wyckoff terms. LPSY is the last rally **before markdown**; it opens Phase E, not a new cycle. The `wyckoff` scene correctly says that a new cycle needs an SC.
- **Evidence:** scripts/stock/scaffold.mjs:435 `` `Chờ ${next.event} mở chu kỳ mới` ``.
- **Fix type:** GENERATOR.
- **Fix:** count completed monthly closes only, or say "2 tháng đóng + tháng 12 mở dưới MA50". Make the b3 template depend on the schematic and phase, e.g. distribution D → "Chờ LPSY trước pha giảm giá", markdown E → "Chờ SC để dừng đà giảm".

**8. should-fix · `patterns` b3 · the cycle headline compares two different measures**
- **What is wrong:** "Chu kỳ đáy ~29 tuần" is the low-to-low gap. "Nhịp hiện tại: 14 tuần" is the length of the current **down leg**, whose median is 9 weeks (×1,56). On screen it reads "14 of 29, halfway". The voice says "dài hơn gấp rưỡi bình thường", but the 9 weeks it compares against is never shown.
- **Also:** the bottoms drawn on the chart (4/2025, 12/2025, 3/2026, 7/2026) are 36, 14 and 17 weeks apart. None of them is about 29.
- **Evidence:** ta.json `cycles.time.W` (`medianLowGapBars` 29, `currentLeg` 14 bars, `medianBars` 9, `vsMedian` 1,56).
- **Fix type:** GENERATOR.
- **Fix:** compare like with like, e.g. "Nhịp giảm 14 tuần / Trung vị các nhịp giảm 9 tuần". Draw the bottoms the median actually comes from.

**9. should-fix · `wyckoff` b3 → `week` b3 → `scenario` b1 · the arc gives three different answers to "what confirms the next phase"**
- **What is wrong:** the overview says "cần một đáy cao trào bán" (SC). The week scene says the read is wrong above 56,03. The scenario says the first reversal signal is a close above 54,7. Nothing ties these together, and the scenario never describes what an SC would look like.
- **Fix type:** THIS REEL (writer).
- **Fix:** one sentence in the scenario that orders them, e.g. "Trước hết cần một phiên bán cao trào với khối lượng lớn rồi nhịp hồi tự động; đóng cửa trên 54,7 là tín hiệu đầu, trên 56,03 thì vùng phân phối không còn đúng". Use the same numbers as #5.

**10. should-fix · PDF p.1/3/4 + `quality` b1 · the same metric appears with two values, and the scorecard verdict flips with the choice**
- **NIM:** the PDF cover shows NIM 2,40% (VNDirect); p.3 shows its own NIM of 2,97%. The reel's scorecard marks NIM "CHƯA ĐẠT" on 2,40. Its rule (`tri(P.nimPct, 3, 2.5)` at scaffold.mjs:718) would rate 2,97 as middle, not fail.
- **Other pairs, side by side without a note:**
  - credit cost 0,59% (p.3) vs 0,58% (p.4)
  - credit growth +11,8% vs +11,4%
  - ROA 1,64% vs 1,65%; ROE 17,6% vs 17,5%
  - operating income 2025: 72.455 vs 72.514; Q4/2025: 19.270 vs 19.329
- **CAR:** CAR (31/12/2024) is 23 months old and scored "ĐẠT".
- **Typo:** p.7 says "Dài 5 năm…"; it should be "Dải".
- **Fix type:** GENERATOR (FA + PDF + scorecard).
- **Fix:** choose one headline definition per metric (own computation), show the source value only in a footnote, and score on the headline value. Grey out or "n/a" a CAR older than 4 quarters. Fix the typo.

**11. should-fix · PDF p.5/8 + `valuation` · flat peer-median P/B at 20% weight is a weak method for VCB**
- **What is wrong:** 1,13 × BVPS = 34,31 is the lowest input and pulls the blend down about 2,5 points (46,81 → 44,31). It ignores the risk difference the same PDF prices in through CAPM. VCB has the lowest beta, a 243% NPL coverage and state ownership; historically it trades at a structural premium. "Cao hơn nhóm 45%" is then read as a negative.
- **Fix type:** GENERATOR.
- **Fix:** replace the flat median with a peer P/B-vs-ROE fit (the p.8 scatter already has the data) or a risk-adjusted peer multiple. Otherwise keep the peer median at weight 0 as context.

**12. note · `scenario` b3 · a factual clash in the closing roles (owner's choice, flagged only for the clash)**
- **What clashes:** the role says "Chưa mua: gom dần khi rẻ / … khi giá đã về vùng định giá thấp". The reel has two "valuation zones" pointing opposite ways. P/B history says "vùng thấp" now. The model says the price is at the **top** of the intrinsic range (50,30 vs 35,25–50,52).
- **Plate:** the not-holder plate is a free label at y 0,361, around 58 on the daily photo. That puts it above the price, near MA200, on no line.
- **Wording:** "gom" also lands inside a markdown (Phase E) read.
- **Fix type:** THIS REEL.
- **Fix:** say which zone: "vùng giá trị nội tại theo mô hình". Pin the plate to a drawn line or to the panel corner, not to a price above the market.

## What works well
- The bank bridge is read correctly and tells the same story in the PDF (p.3) and the reel (`bridge`): operating income +30,2% → pre-provision profit +33,1% → provisions +335,5% → pre-tax profit +17,2%. Every figure traces to the PDF and fa.json.
- CAPM, Gordon P/B, P/E and RIM all reproduce exactly from the stated inputs (11,34% = 4,5 + 0,84 × 8,13; RIM grid matches to the cent). FCFE and FCFF are excluded for a bank with the right reason, and the "giá trị theo mô hình, không phải dự báo giá" wording holds throughout.
- The month / week Wyckoff marks (BC 78,15 ×4,04, AR 56,03, SOW 53,60, LPSY 54,70, phase dividers) sit on the right candles. The overview schematic places month D / week E / day E in a way a viewer can follow. The hook (−35,6% from the 78,15 peak, P/B 1,66 near the 5-year low of 1,61) is accurate.
