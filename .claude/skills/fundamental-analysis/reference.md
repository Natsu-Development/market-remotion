# fundamental-analysis — tra cứu

Schema của `fa.json`, nguồn và mã chỉ số, công thức, cách soát PDF. Luật và ngưỡng: [rules.json](rules.json). Quy trình: [SKILL.md](SKILL.md).

## 1. File

| File | Việc |
|---|---|
| `scripts/stock/fa.mjs` | CLI: kéo số (bộ chỉ số + báo cáo tài chính + kế hoạch năm) → bảng quý/năm → chất lượng / ngân hàng → chi phí vốn → các mô hình định giá → `fa.json` + `fa.md` |
| `scripts/stock/fa-report.mjs` | CLI: `fa.json` → HTML A4 → PDF (`--pages`: PNG từng trang) |
| `scripts/stock/lib/vndirect.mjs` | client VNDirect finfo: GET tuần tự, nghỉ 250 ms, thử lại 3 lần, cache `.stock-cache/vndirect/<MÃ>/<tên>.json` = `{url, fetchedAt, data}`; `statements()` cho báo cáo tài chính (từ 2026-12-02), `foreignsOf()` của TA |
| `scripts/stock/lib/fa/series.mjs` | mẫu báo cáo, bảng quý (`buildQuarters`), bảng năm (`buildYears`), lũy kế năm (`ytdOf`), CAGR |
| `scripts/stock/lib/fa/statements.mjs` | mô hình theo mẫu (`MODELS`), mã dòng → trường (`ITEMS`), `tableOf`, `periodsOf` (dòng dẫn xuất: EBIT lõi, FCFE/FCFF báo cáo và chuẩn hóa, nợ ròng…), `ttmOf`, `planOf` |
| `scripts/stock/lib/fa/quality.mjs` | DuPont, Piotroski, Altman Z'', Beneish M, dòng tiền, vốn lưu động, đòn bẩy, doanh thu so với lợi nhuận, tiến độ kế hoạch |
| `scripts/stock/lib/fa/bank.mjs` | cầu nối thu nhập, KPI ngân hàng, cây ROA, bảng 8 quý |
| `scripts/stock/lib/fa/models.mjs` | chi phí vốn (CAPM, WACC), tăng trưởng giai đoạn 1, FCFE, FCFF, RIM, P/B và P/E theo ROE, nhóm (kèm hồi quy P/B–ROE), dải lịch sử, reverse, vùng tổng hợp |
| `scripts/stock/lib/fa/valuation.mjs` | thống kê cửa sổ, dải, vùng, P/B hợp lý, nhóm so sánh, `valuationOf` |
| `scripts/stock/lib/fa/summary.mjs` | `strengthsOf`, `risksOf`, `summaryOf`, `markdownOf` |
| `scripts/stock/lib/fa/format.mjs` | rules.json, định dạng số kiểu Việt, lint lời |
| `scripts/stock/lib/fa/svg.mjs`, `pdf.mjs`, `pdf_pages.py` | biểu đồ SVG, in PDF qua DevTools, PDF → PNG (Quartz) |
| `scripts/stock/lib/fa/fa.test.mjs`, `models.test.mjs` | `ls scripts/stock/lib/fa/*.test.mjs \| xargs node --test` |
| `scripts/stock/lib/fa/report-statements.mjs`, `report-valuation.mjs` | các trang báo cáo tài chính / chất lượng / ngân hàng và giá trị nội tại của PDF |

Đầu ra: `content/stocks/<MÃ>/<ngày>/fa.json|fa.md`, `content/stocks/<MÃ>/latest.json`, `content/stocks/index.json`,
`out/stocks/<MÃ>/<MÃ>-FA-<ngày>.pdf|.html` (+ `-pages/`). `<ngày>` = phiên đã đóng gần nhất (nến SSI cuối cùng, nến hôm nay trước
15:00 bị bỏ) hoặc `--date`.

## 2. Nguồn

**VNDirect finfo** `https://api-finfo.vndirect.com.vn/v4` (công khai, GET, không cần đăng nhập; dò 2026-11-30):

| Gọi | Dùng cho |
|---|---|
| `/stocks?q=code:<MÃ>` | tên công ty, sàn, rổ chỉ số, ngày niêm yết |
| `/ratios?q=code:<MÃ>~ratioCode:NET_PROFIT_QR&size=8&sort=reportDate:desc` | quý gần nhất có số |
| `/ratios?q=code:<MÃ>~reportDate:<cuối quý>&size=600` | trọn bộ chỉ số của quý đó → nhận mẫu báo cáo |
| `/ratios?q=code:<MÃ>~ratioCode:<danh sách rules.ratioCodes>&size=6000&sort=reportDate:desc` | lịch sử quý (từ 2017-12) |
| `/ratios?q=code:<MÃ>~ratioCode:PRICE_TO_EARNINGS&size=4000…` (và `PRICE_TO_BOOK`) | P/E, P/B hằng ngày từ 2017-12-15 |
| `/ratios?q=code:<MÃ>~reportDate:<phiên gần nhất của nguồn>&size=600` | vốn hóa, tỷ suất cổ tức, beta, trung bình P/E–P/B 1M/1Y/3Y/5Y của VNDirect |
| `/ratios?q=code:A,B,C~reportDate:<d>~itemCode:51006,51012,51003` | P/E, P/B, vốn hóa của cả nhóm trong một lần gọi |
| `/ratios?q=code:A,B,C~reportDate:<cuối quý>~itemCode:52002` | ROE của cả nhóm |
| `/financial_statements?q=code:<MÃ>~reportType:QUARTER\|ANNUAL~modelType:<m>~fiscalDate:gte:<ngày>&size=9000` | báo cáo tài chính hợp nhất, mỗi dòng `{itemCode, numericValue (đồng), fiscalDate}`; quý là SỐ CỦA QUÝ (FPT 2025: bốn quý cộng lại = cả năm) |
| `/financial_statements?q=code:<MÃ>~modelType:33` (reportType ESTIMATION) | kế hoạch năm của đại hội cổ đông: doanh thu 21001, LNTT 23800, LN công ty mẹ 23000, cổ tức dự kiến 400001 |
| `/financial_models?q=codeList:<MÃ>` | danh mục dòng của từng mô hình (tên tiếng Việt của itemCode) |
| `/ratios?q=code:<MÃ>~ratioCode:BANK_CAR_AQ` | CAR theo năm (ngân hàng) |

Mô hình báo cáo: doanh nghiệp 1 (cân đối) / 2 (kết quả) / 3 (lưu chuyển tiền); ngân hàng 101/102/103; chứng khoán 89/90/91;
bảo hiểm 411/412/413. Mã dòng dùng tới: `scripts/stock/lib/fa/statements.mjs` ITEMS (ví dụ ngân hàng 421701 tổng thu nhập hoạt động,
22200 chi phí hoạt động, 88888 lợi nhuận trước dự phòng, 422900 chi phí dự phòng; doanh nghiệp 32000 CFO, 32100 mua sắm TSCĐ, 22230
khấu hao, 33300/33400 vay/trả nợ gốc). Kiểm 2026-12-01: LN công ty mẹ quý của báo cáo = NET_PROFIT_QR của bộ chỉ số, tới từng đồng.

Hậu tố mã chỉ số: `_AQ` tại cuối quý, `_QR` của quý, `_TR` 4 quý liền kề, `_YD` lũy kế từ đầu năm, `_GRYOY` so cùng kỳ, `_GR3YR`
bình quân 3 năm, `_AVG5Q` trên bình quân 5 quý. Tỷ lệ trả về dạng phân số (0,176 = 17,6%), tiền theo đồng.

Mẫu báo cáo nhận theo mã chỉ số có mặt (rules.templates.detect): `NET_INTEREST_MARGIN_TR_AVG5Q` / `BAD_LOANS_RATIO_AQ` → ngân hàng;
`COMBINED_RATIO_TR` → bảo hiểm; `FVTPL_AFS_TO_EQUITY_AQ` / `LOANS_TO_EQUITY_AQ` → chứng khoán; còn lại doanh nghiệp.

Ngân hàng: `NET_SALES_*` của VNDirect là THU NHẬP LÃI THUẦN (VCB 9T/2026: NET_SALES_YD 57.179 tỷ = OPERATING_INCOME_YD 72.983 tỷ ×
INTEREST_INCOME_RATIO_YD 0,783). Dòng doanh thu (`revenueBn`) của ngân hàng là tổng thu nhập hoạt động dựng theo quý từ
`OPERATING_INCOME_YD` (quý 1 = lũy kế, quý sau = lũy kế trừ quý trước cùng năm) — nguồn chỉ có từ 2024; `netInterestIncomeBn` có
từ 2017. Hai cột không bao giờ trộn (bảng năm cũ để trống thu nhập hoạt động).

**SSI iBoard** `statistics/charts/history?resolution=1D` (qua `ssiDaily` của scripts/review/lib/common.mjs): giá đóng cửa của phiên,
đỉnh/đáy 52 tuần (250 phiên, giá cao/thấp trong phiên), khối lượng phiên tăng/giảm (chữ S). Giá điều chỉnh, nghìn đồng — cùng chuỗi
mà SMA200 của terminal tính trên (scripts/review/lib/stock-bars.mjs). Cache `.stock-cache/fa/<MÃ>/ssi-daily-<ngày>.json`.

**Terminal của người dùng** — chỉ ĐỌC cache của market-review, không gọi mạng: RS (`rs_52w`, `rs_3m`, `rs_1m`) từ
`.review-cache/<ngày>-universe.json` (hoặc file gần nhất trước ngày đó). **market-review**: `state.status/label/since/rallyDay` và
`distribution.count` từ `content/review-daily.facts.json` hoặc `content/review-weekly.facts.json` (pack mới nhất không sau ngày).

## 3. Schema `stock-fa/2` (từ 2026-12-02; /1 có thêm `canslim`, không có các khối mới)

Đơn vị (một agent khác hỏi lại các điểm này khi chỉ đọc tài liệu, 2026-12-01):

| Trường | Đơn vị |
|---|---|
| `*Pct` (roePct, nimPct, netProfitYoYPct, freeFloatPct…) | PHẦN TRĂM, không phải tỷ lệ: 17.61 = 17,61%. Số thô của VNDirect là tỷ lệ (0.1761) — đã nhân 100 |
| `stats.*.percentile` | thang 0–100: % số phiên trong cửa sổ có bội số ≤ hiện tại (0.2 = 0,2% — thấp nhất gần như cả 5 năm) |
| `*Bn` | tỷ đồng |
| `eps*`, `bvps` | đồng một cổ phiếu |
| `price.*`, mọi `price*` của vùng/sensitivity | nghìn đồng, đã điều chỉnh như SSI (49.7 = 49.700đ) |
| `pe`, `pb`, `leverage` | lần |
| `period` / `fiscalDate` | `2026-Q3` / ngày cuối quý; `quarters[]` xếp MỚI NHẤT TRƯỚC |

`valuation.justifiedPb`: `value`/`price` là phương án GỐC (`costOfEquityPct`, `growthPct` của rules.json — 13% và 6%);
`sensitivity[]` là lưới 3×3 quanh nó (r ±1, g ±1), có cả ô gốc. `latest.json` chỉ có tóm tắt một dòng — số nằm trong fa.json.

```
{schema, method, symbol, asOf, generatedAt,
 sources: [{name, url, fetchedAt, file?}],
 profile: {name, shortName, exchange, index, listedDate, industry, icbCode, template, templateLabel, sharesOutstanding,
           marketCapBn, marketCapVndirectBn, freeFloatPct, stateOwnershipPct, foreignOwnershipPct, beta},
 price: {date, close, high52, high52Date, low52, low52Date, fromHighPct, fromLowPct},          // nghìn đồng
 latestQuarter: "2026-Q3", latestQuarterDate,
 quarters: [{period, fiscalDate, revenueBn, revenueYoYPct, revenueTtmBn, revenueTtmYoYPct, netProfitBn, netProfitYoYPct,
             netProfitTtmBn, netProfitTtmYoYPct, netProfit3yCagrPct, netProfitTtm3yAgoBn, netProfit3yAvgGrowthVndirectPct,
             netProfitYtdBn, epsTtm, epsTtmAdj, epsYtd, epsYoYPct, epsTtmYoYVndirectUnadjPct, eps3yAvgGrowthVndirectUnadjPct,
             roePct, roaPct, bvps, equityBn, assetsBn, shares, freeFloatPct, statePct, foreignPct, netMarginPct, netMarginTtmPct,
             payoutTtmPct, dividendPaidTtmBn, sharesIssuePct, esopPct, leverage, equityToAssetPct,
             // ngân hàng: netInterestIncomeBn, netInterestIncomeYoYPct, nimPct, nplPct, coveragePct, creditCostPct, overduePct,
             //            ldrPct, loanGrowthYoYPct, nonInterestIncomePct, feeIncomePct, depositToAssetPct
             // doanh nghiệp: grossMarginPct, grossMarginTtmPct, ebitMarginTtmPct, debtToEquity, netCashToEquityPct,
             //               currentRatio, quickRatio, interestCoverage, roicPct, cfoToSalesTtmPct, cashConversionDays
             // chứng khoán: marginLoansToEquityPct, fvtplAfsToEquityPct, htmToEquityPct · bảo hiểm: combinedRatioPct
            }],                                                                                 // mới nhất trước, 16 quý
 years: [{year, revenueBn, netInterestIncomeBn?, netProfitBn, netProfitYoYPct, eps, roePct, roaPct, bvps, shares, payoutPct, …}],
 profitability: {roePct, roaPct, netMarginTtmPct, roe3yAvgPct, leverage, equityToAssetPct, …các KPI theo mẫu của quý gần nhất},
 growth: {revenueYoYPct, revenueTtmYoYPct, netProfitYoYPct, netProfitTtmYoYPct, netProfit3yCagrPct, netProfitTtm3yAgoBn,
          netProfit3yAvgGrowthVndirectPct, epsTtmAdj, ytd: {…}},
 statements: {unit: "tỷ đồng", template, models: {bs, is, cf},
              ttm: {period: "TTM 2026-Q3", quarters: ["2026-Q3", …], <dòng>}, ttmPrev, quarters: [8], years: [8]},
              // doanh nghiệp: revenue, grossProfit, selling, admin, ebitCore, ebit, ebitda, interestExpense, pbt, taxRate, np, da,
              //   cfo, capex, netCapex, dWC, reinvestment, netBorrow, fcfe, fcfeNormalized, fcff, fcffNormalized, dividendsPaid,
              //   cash, stInvest, debt, netDebt, receivables, inventory, payables, totalAssets, equityParent, nci
              // ngân hàng: toi, nii, interestIncome, interestExpense, netFee, fx, tradingSecurities, opex, ppop, provisions, pbt,
              //   np, loans, deposits, papers, totalAssets, equityParent · chứng khoán / bảo hiểm: các dòng của ITEMS
 quality?: {dupont, piotroski: {year, vsYear, score, of, tests: [{key, label, pass}], zone: strong|mid|weak|na},
            altman: {z, x1..x4, zone: safe|grey|distress, basis}, beneish: {m, flag, parts, year},
            cash: {cfoToNp3y, fcfeNormalizedToNp3y, reinvestmentRate3yPct, accrualsTtmPct, capexToDa, years},
            workingCapital: {dso, dio, dpo, ccc, basis}, leverage: {netDebtBn, netCash, netDebtToEbitda, interestCover, debtToEquity},
            growth: {revenueTtmYoYPct, npTtmYoYPct, revenueQYoYPct, npQYoYPct, divergence, divergenceQ}},       // CHỈ doanh nghiệp
 bank?: {waterfall: {basis, quarters, steps: [{key, label, value, kind: total|sub, yoyPct}]},
         kpis: {cirPct, cirPrevPct, provisionsToPpopPct, provisionsToPpopPrevPct, creditCostPct, assetYieldPct, costOfFundsPct,
                nimOwnPct, nonInterestSharePct, ldrPct, loanGrowthYoYPct, depositGrowthYoYPct, equityToAssetsPct, toiYoYPct,
                ppopYoYPct, provisionsYoYPct, pbtYoYPct, npYoYPct},
         roaTree: {niiPct, nonInterestPct, opexPct, provisionsPct, taxPct, roaPct, leverage, roePct}, quarters: [8], car: {pct, date}},
 growth.plan?: {year, quarters, through, comparable, revenuePlanBn, revenueYtdBn, revenuePct, pbtPlanBn, pbtPct, npPlanBn, npYtdBn, npPct},
 valuation: {primary: "pb"|"pe",
             costOfCapital: {rfPct, rfAsOf, rfSource, erpPct, erpAsOf, erpSource, betaRaw, betaAdjusted, costOfEquityPct, taxPct,
                             terminalGrowthPct, terminalRoeSpreadPts, stage1Years, fadeYears, costOfDebtPct?, costOfDebtAfterTaxPct?,
                             debtWeightPct?, waccPct?, taxRatePct?},          // WACC chỉ doanh nghiệp
             growth: {sustainablePct, cagr3yPct, capPct, g1Pct},
             roe: {ttmPct, normalizedPct, median5yPct, years: [{year, roePct}], usedPct, basis: "median5y"|"normalized"|"ttm"},
             models: [{key: fcfe|fcff|rim|gordonPb|valueDriverPe|peers|history, label, kind: model|peer|history, applicable, why?,
                       base, lo, hi, weightPct, multiple?, iqr?, n?, fit?, assumptions?, grid?: [{r, g|spreadPts, value}]}],   // nghìn đồng/cp
             range: {base, lo, hi, weights: {<key>: %}, price, gapPct, zone: "below"|"inside"|"above"},
             reverse: {kind: "fcfe-growth", impliedGrowthPct, years, terminalGrowthPct, costOfEquityPct} | {kind: "roe", impliedRoePct, pb, …},
             pe: {current, vndirect: {date, value}, epsTtm, asOf, stats: {y1, y3, y5: {n, mean, sd, min, max, median, p20, p80,
                  percentile, zScore, skewed, minDate, maxDate, belowNow}}, bands: [{window, years, method, mean, lo, hi,
                  priceLo, priceMean, priceHi}], series: [[date, value]],                     // series: theo tuần, 5 năm
                  ttmSkew?: {period, netProfitBn, othersMeanBn, ratio, ttmBn, normalizedTtmBn, normalizedEpsTtm, normalizedPe,
                             percentile5y, zScore5y, threshold}},                             // chỉ khi có quý đột biến
             pb: {…cùng dạng, bvps},
             bands: {pe: […], pb: […]},
             justifiedPb: {roePct, costOfEquityPct, growthPct, value, price, sensitivity: [{costOfEquityPct, growthPct, pb, price}],
                           priceRange: {min, max}, impliedRoePct, applicable,
                           normalized?: {roePct, pb, value, price, applicable, basis: "bỏ quý 2/2026 đột biến (×1,61)", period, ratio},
                                                                                // chỉ khi có pe.ttmSkew
                           roeAxis: [{basis: "normalized"|"avg3y"|"ttm", label, roePct, pb, price, costOfEquityPct, growthPct}]},
             peers: {group, date, roeQuarter, members: [{symbol, pe, pb, roePct, marketCapBn, self?}], median: {pe, pb, roePct},
                     count, selfRank: {pbLowest, peLowest, roeHighest}},
             zones: [{zone: "thấp"|"hợp lý"|"cao", multiple, from, to, pbFrom|peFrom, pbTo|peTo, priceFrom, priceTo, current}],
             verdict: {zone, multiple, current, windowYears, method, mid, mean, median, sd, percentile, lo, hi,
                       vsRoe: {zone: "thấp"|"gần hợp lý"|"cao", diffPct, currentPb, justifiedPb, impliedRoePct,
                               basis: "normalized"|"ttm", pbJustifiedUsed, zoneTtm, diffPctTtm,
                               zoneNormalized?, diffPctNormalized?, justifiedPbNormalized?, roeNormalizedPct?, text},
                       vsIntrinsic: {zone: below|inside|above, gapPct, base, lo, hi, text},     // so với valuation.range
                       vsPeers: {zone: "thấp hơn nhóm"|"ngang nhóm"|"cao hơn nhóm", pb, peerMedianPb, premiumPct, pe,
                                 peerMedianPe, pePremiumPct, roePct, peerMedianRoePct, roeDiffPts, roeZone: "near"|"above"|"below",
                                 pbRank: {fromHighest, fromLowest, of}, n, date, group, text}},
             vndirectAverages: {date, pe: {m1, y1, y3, y5}, pb: {…}},
             historyFrom: {pe, pb}},                                                  // ngày đầu của lịch sử bội số VNDirect
 dividends: {yieldPct, yieldDate, yieldBasis: "session-close"|"vndirect", yieldPctVndirect, yieldDateVndirect, payoutPct, paidTtmBn},
 strengths: [{key, text}], risks: [{key, text, data}],
 summary: {text, bullets: []},
 assetQuality?: {qoq: {period, prevPeriod,                                             // CHỈ ngân hàng
                       creditCostPct: {now, prev, ratio, flag}, nplPct: {now, prev, changePts, flag},
                       coveragePct: {now, prev, changePts, flag}, toiVsProfit: {toiYoYPct, profitYoYPct, gapPts, flag},
                       flags: ["credit-cost-up"|"npl-up-qoq"|"coverage-down-qoq"|"income-not-profit"], thresholds}}}
```

Đơn vị khoá mới (audit 2026-12-01): `netProfit3yCagrPct` %/năm KÉP, tự tính; `netProfit3yAvgGrowthVndirectPct` là số VNDirect
(TRUNG BÌNH CỘNG ba tỷ lệ tăng năm, chỉ để đối chiếu — VCB 7,73 so với kép 7,45); `epsTtmAdj` đồng/cổ phiếu = lợi nhuận 4 quý / số cổ
phiếu MỚI NHẤT (EPS điều chỉnh theo phát hành, nên tăng trưởng của nó bằng tăng trưởng lợi nhuận ròng); `…VndirectUnadjPct` là
tăng trưởng EPS CHƯA điều chỉnh của nguồn (VCB 2025: −32,16% chỉ vì phát hành cổ phiếu thưởng 5,589 → 8,356 tỷ cổ phiếu) — không
bao giờ in thành tốc độ tăng trưởng. `ttmSkew.ratio` lần; `normalizedEpsTtm` đồng; `normalizedPe` lần; `percentile5y` %, `zScore5y`
độ lệch chuẩn so với cửa sổ P/E 5 năm. `vsRoe.diffPct` % lệch của P/B hiện tại so với P/B hợp lý theo ROE.

Khoá thêm sau vòng duyệt của đạo diễn (2026-12-01):
- `justifiedPb.normalized` (chỉ khi có `pe.ttmSkew`): ROE % = ROE 4 quý × `normalizedTtmBn` / `ttmBn` (quý đột biến thay bằng trung
  bình ba quý kia, như P/E); `pb` lần, `price` nghìn đồng. VCB: ROE 15,29%, P/B hợp lý 1,33, giá 40,30 (ROE 4 quý cho 1,66 / 50,36).
- `justifiedPb.roeAxis[]`: P/B hợp lý ở r, g gốc cho từng mức ROE — `normalized` (nếu có), `avg3y` (trung bình 12 ROE quý gần nhất,
  cần ≥ 8 quý), `ttm`. Lưới r×g `sensitivity` giữ nguyên.
- `verdict.vsRoe.zone`/`diffPct` đọc trên `pbJustifiedUsed`: số CHUẨN HÓA khi có quý đột biến (`basis: "normalized"`), không thì số 4
  quý (`basis: "ttm"`); `justifiedPb` trong khối này vẫn là số 4 quý; `zoneTtm`/`diffPctTtm` và `zoneNormalized`/`diffPctNormalized`
  giữ cả hai cách đọc. VCB: "cao" (+23,09% so với 1,33); theo 4 quý "gần hợp lý" (−1,38% so với 1,66).
- `verdict.vsPeers`: P/B của mã ở NGÀY của bảng nhóm (`peers.date`, cùng ngày với các mã khác — VCB 1,62 ngày 27/11, không phải 1,64
  ở giá 30/11) so với trung vị nhóm không tính mã đó; `premiumPct` %, trong ±15% (rules.valuation.vsPeers.nearPct) = "ngang nhóm";
  `roeZone` theo ±2 điểm % (`roeNearPts`); `pbRank.fromHighest` = thứ hạng từ P/B CAO NHẤT. VCB: cao hơn nhóm +45,95%, 3/18, ROE gần
  trung vị (17,61 so với 16,99).
- `assetQuality.qoq` (chỉ ngân hàng, rules.assetQuality.qoq): chi phí tín dụng (VNDirect `DOUBTFUL_EXPENSES_TO_LOANS_TR_AVG5Q`, dự
  phòng 4 quý / dư nợ bình quân, %) gấp ≥ 1,5 lần quý trước; nợ xấu tăng ≥ 0,1 điểm %; bao phủ giảm ≥ 20 điểm %; thu nhập hoạt động
  ±% cùng kỳ hơn lợi nhuận ±% cùng kỳ quá 20 điểm %. Cờ nào bật thì có câu trong `risks` (`income-not-profit`, `credit-cost-up`,
  `asset-quality-qoq`) và nợ xấu / bao phủ / thu nhập hoạt động không còn nằm trong `strengths`. VCB quý 3/2026: cả bốn cờ (0,28 →
  0,58; 0,61 → 0,71; 279 → 243; +40,9 so với +0,1). Nguồn không có chi phí dự phòng theo quý hay lợi nhuận trước dự phòng.
- `dividends.yieldPct` % = cổ tức tiền mặt đã trả 4 quý / vốn hóa ở giá đóng cửa của phiên (`yieldBasis: "session-close"`); số của
  VNDirect (ngày của nguồn) ở `yieldPctVndirect`/`yieldDateVndirect`. VCB: 1,81% (30/11) so với 1,83% (27/11).
- Biên vùng (`bands[].lo/hi/mean`, `zones[].from/to`) làm tròn 2 số lẻ TRƯỚC khi nhân ra giá, nên giá in = bội số in × BVPS/EPS in
  (VCB: 2,33 × 30.359 = 70,74).

`null` = nguồn không có số đó (không bao giờ là 0 thay cho thiếu). Biên vùng mở: `from`/`priceFrom` null ở vùng thấp, `to`/`priceTo`
null ở vùng cao.

## 4. Công thức

- Bội số hiện tại: P/E = giá đóng cửa × 1000 / `EPS_TR` của quý gần nhất; P/B = giá × 1000 / `BVPS_AQ`. VNDirect tính cùng cách
  (VCB 27/11/2026: 49.200 / 4.990 = 9,86 — đúng số nguồn).
- Thống kê cửa sổ: giá trị trong (ngày − N năm, ngày], P/E giữ 0 < x < 300, P/B 0 < x < 50; độ lệch chuẩn mẫu; phân vị = % quan sát
  ≤ hiện tại; `belowNow` = số phiên thấp hơn hiện tại (để nói "thấp nhất X năm" chỉ khi bằng 0).
- Dải: trung bình ± 1 độ lệch chuẩn; lệch khi |trung bình − trung vị| / trung vị > 25% → phân vị 20 và 80 quanh trung vị.
  Giá tương ứng = bội số × BVPS (hoặc EPS 4 quý) / 1000.
- P/B hợp lý: (ROE − g)/(r − g), ROE = `ROAE_TR_AVG5Q`; ROE hàm ý = g + P/B hiện tại × (r − g).
- Tăng trưởng lợi nhuận 3 năm: KÉP = (lợi nhuận 4 quý hiện tại / lợi nhuận 4 quý của cùng quý 3 năm trước)^(1/3) − 1, tự tính từ bảng quý
  (VCB: 41.694,94 / 33.606,45 tỷ → 7,45%/năm). `NET_PROFIT_TR_GR3YR` của VNDirect là trung bình cộng ba tỷ lệ năm (18,74 / 1,42 /
  3,02 → 7,73): giữ ở `netProfit3yAvgGrowthVndirectPct`, không dùng để chấm.
- P/E và quý đột biến (rules.valuation.ttmSkew): một quý trong 4 quý tính EPS có lợi nhuận > 1,5 × trung bình ba quý còn lại →
  `pe.ttmSkew`: EPS chuẩn hóa = EPS 4 quý × (trung bình ba quý kia × 4) / lợi nhuận 4 quý; P/E chuẩn hóa ở giá đóng cửa; vị trí của nó
  trong cửa sổ P/E 5 năm. VCB: quý 2/2026 14.542 tỷ = 1,61 × 9.051 → EPS 4.333, P/E 11,47, z −2,25, phân vị 2,9%.
- Kết luận theo ROE (rules.valuation.vsRoe): P/B hiện tại so với P/B hợp lý theo ROE, lệch trong ±10% = "gần hợp lý"; có quý đột biến
  thì đọc trên ROE chuẩn hóa (ở trên). Dải 5 năm có thể trải qua giai đoạn ROE giảm (VCB 24,4% năm 2022 → 17,6%), nên "vùng thấp" so
  với lịch sử có thể chủ yếu là hạ bội số; câu kết luận luôn nói cả hai, và PDF chỉ in câu "ROE giảm" khi một ROE năm trong cửa sổ cao
  hơn ROE hiện tại từ 3 điểm % trở lên.
- So với nhóm (rules.valuation.vsPeers): rẻ so với chính lịch sử chưa có nghĩa là rẻ so với nhóm — câu `vsPeers` vào tóm tắt, trang
  bìa, trang nhóm và `risks` (`peers-premium`, khi cao hơn nhóm).

### Công thức của fundamental-analysis/2

- Chi phí vốn chủ r = rf + β_adj × ERP, β_adj = kẹp(0,67·β + 0,33; 0,6; 1,6) — FPT 1/12: 4,5 + 0,89 × 8,13 = 11,78%; VCB 11,34%.
  Nợ: kd = chi phí lãi vay 4 quý / nợ vay (kẹp rf…rf+10), sau thuế theo thuế suất thực; WACC theo vốn hóa và nợ vay sổ sách.
- FCFE chuẩn hóa = LN − tái đầu tư, tái đầu tư = capex ròng − khấu hao + vốn lưu động tăng; tỷ lệ tái đầu tư = tổng 3 năm / LN 3 năm.
  Hai giai đoạn: LN tăng g1 trong 5 năm, phần trả = 1 − tái đầu tư; giai đoạn cuối phần trả = 1 − g/ROE_T với ROE_T = r + 2. Lưới r ±1 ×
  g ±1. Không áp dụng khi LN 4 quý ≤ 0 hoặc tái đầu tư 3 năm ≥ LN.
- FCFF: NOPAT = EBIT lõi (lợi nhuận gộp − bán hàng − quản lý) × (1 − t); cùng hai giai đoạn ở WACC, ROIC_T = WACC + 2; vốn chủ = EV − nợ
  ròng (nợ vay − tiền − đầu tư ngắn hạn) − lợi ích thiểu số. Không áp dụng khi tái đầu tư 3 năm ≥ NOPAT.
- RIM: B0 + Σ (ROE_t − r) × B_{t−1} / (1+r)^t, ROE_t giảm tuyến tính từ ROE dùng tới r + 2 trong 10 năm, sổ sách tăng theo ROE × (1 − tỷ lệ
  trả cổ tức tiền); giá trị cuối = (ROE_T − r) × B_10 / (r − g). Lưới r ±1 × phần bù cuối {0; 2}.
- P/B theo ROE = (ROE − g)/(r − g); P/E theo ROE và tăng trưởng = (1 − g/ROE)(1 + g)/(r − g) — cùng g = 4%, lưới r ±1 × g ±1.
- Nhóm: trung vị bội số chính của nhóm (trừ chính mã) × EPS hoặc BVPS; khoảng = tứ phân vị 25–75; P/B–ROE hồi quy khi ≥ 8 mã và R² ≥ 0,3.
- Vùng tổng hợp = Σ trọng số × (thấp, giữa, cao) trên các phương pháp áp dụng (trọng số chuẩn hóa lại). `gapPct` = giữa / giá − 1.
- Reverse: doanh nghiệp — g1 sao cho FCFE hai giai đoạn = giá (chia đôi trên −30…60%); tài chính — ROE = g + P/B × (r − g).
- Piotroski (năm y so y−1): ROA > 0, CFO > 0, ROA tăng, CFO > LN, nợ dài hạn/tài sản không tăng, thanh toán hiện hành tăng, không phát hành
  thu tiền, biên gộp tăng, vòng quay tài sản tăng. Altman Z'' = 3,25 + 6,56·VLĐ/TS + 3,26·LN giữ lại/TS + 6,72·EBIT 4 quý/TS + 1,05·VCSH/nợ
  phải trả. Beneish M = −4,84 + 0,92 DSRI + 0,528 GMI + 0,404 AQI + 0,892 SGI + 0,115 DEPI − 0,172 SGAI + 4,679 TATA − 0,327 LVGI.
- Ngân hàng: CIR = chi phí hoạt động / tổng thu nhập hoạt động; chi phí tín dụng = dự phòng 4 quý / dư nợ bình quân; lợi suất tài sản =
  thu nhập lãi / tài sản sinh lãi bình quân (tiền gửi NHNN + liên ngân hàng + chứng khoán + cho vay); chi phí vốn = chi phí lãi / nợ chịu
  lãi bình quân (vay NHNN + liên ngân hàng + tiền gửi + giấy tờ có giá).

Số của 1/12/2026 (soát tay từ cache): FPT — vùng tổng hợp 43,17–63,71 (giữa 52,23), FCFE 55,31 [49,11–63,97], FCFF 54,92, RIM 42,07,
giá hàm ý FCFE +0,1%/năm; LN 4 quý 10.288 tỷ = bộ chỉ số; doanh thu 4 quý −10,7% mà LN +14,8%; CFO 4 quý 0,49 lần LN. VCB — vùng
35,25–50,52 (giữa 44,31), RIM 46,89, P/B theo ROE 46,70; P/B 1,66 hàm ý ROE dài hạn 16,16%; TOI +30,2%, PPOP +33,1%, dự phòng +335%,
LNTT +17,2%; CIR 33,5%. HPG — ROE dùng 11,06% (trung vị 5 năm, ROE 4 quý 19,9%), FCFE/FCFF không áp dụng (chu kỳ đầu tư), vùng
16,39–25,32 quanh giá 20,30.

## 5. Soát PDF bằng mắt

```bash
node scripts/stock/fa-report.mjs VCB --pages     # → out/stocks/VCB/VCB-FA-<ngày>-pages/page-1.png …
```

`--pages` chạy `scripts/stock/lib/fa/pdf_pages.py` trong venv video-factory (PyObjC Quartz: CGPDFDocument → CGBitmapContext →
PNG). Read từng trang: dấu tiếng Việt, cột không tràn, đường biểu đồ không vượt khung, nhãn không chồng. KHÔNG gọi `swift` hay
`xcode-select` (máy không có Xcode tools; lệnh bật hộp thoại cài đặt chiếm màn hình — ảnh hưởng mọi script lái Chrome thật).

## 6. Số đã soát tay (VCB, phiên 30/11/2026 — bản /1, còn CANSLIM; số của /2 ở cuối mục 4)

Đóng cửa 49,70 (SSI; terminal cùng 49,70) · EPS 4 quý 4.990đ, BVPS 30.359đ (VNDirect, quý 3/2026) → P/E 9,96, P/B 1,64 (VNDirect
27/11 ở 49,20: 9,86 / 1,62) · P/B 5 năm trung bình 2,79 (VNDirect tự tính 2,84 trên cửa sổ của họ), thấp nhất 1,61 ngày 26/11/2026,
chỉ 2 phiên thấp hơn hiện tại · P/B hợp lý theo ROE 1,66 với ROE 4 quý (lệch −1,38%, "gần hợp lý"); bỏ quý 2/2026 đột biến 1,33 → "cao" (+23,09%) — kết luận theo ROE từ 2026-12-01 · P/B 1,62 cao hơn trung vị nhóm 1,11 (+45,95%, cao thứ 3/18) dù ROE gần trung vị · P/E bỏ quý 2/2026 đột biến: 11,47 (phân vị
2,9%) · ROE 17,6%, NIM 2,40%, nợ xấu 0,71%, bao phủ 243% · lợi nhuận quý 3/2026 9.033 tỷ (+0,1% so cùng kỳ, quý 2 +64,7%), lợi nhuận
4 quý tăng kép 7,45%/năm trong 3 năm · CANSLIM 0/7 (RS 52 tuần 53, khối lượng tăng/giảm 0,44, khối ngoại −1,64 điểm %, thị trường
Nỗ lực hồi phục). Số kiểm toán độc lập tính lại từ cache thô ngày 1/12/2026: khớp.
