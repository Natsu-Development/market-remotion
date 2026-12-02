# technical-analysis — tra cứu (stock-ta/2)

Code: `scripts/stock/ta.mjs` (CLI, md) · `scripts/stock/lib/bars.mjs` (nến) · `scripts/stock/lib/ta/` — `indicators`,
`price-action`, `wyckoff`, `patterns` (+ `patterns-backtest.mjs`), `cycles`, `enrich`, `vsa`, `mtf` (+ `*.test.mjs`, `synth.mjs`
là nến giả cho test) · `scripts/stock/lib/vndirect.mjs` (`stockInfo`, `foreignsOf`) · `scripts/stock/lib/store.mjs` (đường
dẫn, latest/index). Bản cũ stock-ta/1 (30/11/2026) không còn được ghi; trường của nó vẫn còn, chỉ được thêm.

## 1. Đơn vị

| Trường | Đơn vị |
|---|---|
| giá cổ phiếu (`close`, `price`, mọi mức, `level`, `low`/`high`, `poc`…) | nghìn đồng, đã điều chỉnh, 2 số lẻ (49.7 = 49.700đ); VNINDEX là điểm |
| `*Percent`, `slope`, `roc*` | phần trăm (−36.4 = −36,40%) |
| `volumeRatio`, `climaxVolumeRatio`, `ratio` | lần so với trung bình 20 nến TRƯỚC nến đó (1.86 = ×1,86) |
| `distanceAtr`, `atrDistance` | số lần ATR14 khung ngày, có dấu (+ = phía trên giá) |
| `*Billion` (thanh khoản, khối ngoại) | tỷ đồng |
| `adtv20Shares` | cổ phiếu |
| `*Bars`, `bars`, `weeks`, `sessions` | số nến của khung đó (phiên / tuần / tháng) |
| `t`, `from`, `to`, `sinceT` | `YYYY-MM-DD`; nến tuần/tháng mang ngày phiên ĐẦU TIÊN của kỳ (`end` = phiên cuối) |
| `confidence`, `quality` | 0..1 |
| `rank`, `rank126` | hạng phần trăm 0..100 trong lịch sử gần của chính mã |

## 2. Schema `stock-ta/2`

```
{
  schema: "stock-ta/2", method: "technical-analysis/2", symbol, asOf, generatedAt,
  sources: [{name, url?, fetchedAt, bars?, from?, to?}],
  price: {date, close, prevClose, changePercent, high52w, high52wDate, low52w, low52wDate, high52wClose, low52wClose,
          fromHigh52wPercent, fromLow52wPercent, unit},
  timeframes: {M: TF, W: TF, D: TF},
  wyckoff: WY,                                   // đọc chính; wyckoff.tf nói của khung nào (M | W | D)
  wyckoffByTf: {M: WY, W: WY, D: WY},
  patterns: {M: [P], W: [P], D: [P]},
  patternsBacktest: {asOf, symbols, runs: {W, D}, horizon: {W, D}, kinds: {<kind>: {W?: S, D?: S}},
                     shipped: {M: [kind], W: [kind], D: [kind]}, notShipped: [{kind, tf, …S}], source},
  cycles: {stage: {M, W, D},                     // = wyckoffByTf[tf].cycleStage
           time: {M: TC, W: TC, D: TC}},
  vsa: [{t, kind, note, volumeRatio, spreadAtr, close}],          // 20 phiên gần nhất
  vsaWeekly: [...],                                                // 12 tuần gần nhất
  relativeStrength: {rs1m, rs3m, rs6m, rs9m, rs52w, source, vsIndex: {w13, w26, w52, w13Stock, w13Index, w13From, …}},
  trendTemplate: {passed, total: 8, criteria: [{key, pass, value: {…}, note}], source},
  stage: {weinstein: 1|2|3|4, sinceT, weeks, sma30w, slope, slopeUnit, closeVsSma30wPercent, transitions: [{t, stage}],
          mansfield, mansfieldPrev4w, rsLineHigh: {at52wHigh, t, vsHighPercent, newHighBeforePrice} | null},
  adx: {D: ADX, W: ADX},
  squeeze: {bandwidthPercent, rank126, min126, on, percentB, ttm: {on, bars}},
  momentum: {roc1m, roc3m, roc6m, roc12m, ibdWeighted,
             obv: {change20, unit, atLows, atHighs, divergence: 'bullish'|'bearish'|null}, cmf},
  liquidity: {adtv20Billion, adtv60Billion, medianValue20Billion, adtv20Shares, exchange, limitPercent,
              limitSessions20: LIM, limitSessions60: LIM, lastCeilingEver, lastFloorEver, unit, basis} | null,  // null: VNINDEX
  flows: {foreign: {last, sessions, net1Billion, net5Billion, net20Billion, net60Billion, net250Billion, streakSessions,
                    grossShareOfValue20Percent, roomUsedPercent, unit, source, url, fetchedAt} | null},
  volumeProfile: VP,                             // 250 phiên
  volumeProfile6m: VP,                           // 125 phiên
  avwap: [{anchor: 'high52w'|'low52w'|'ytd'|'swingHigh'|'swingLow'|'climax', label?, t, sessions, value,
           distancePercent, distanceAtr}],
  fibonacci: {major: FIB | null, intermediate: FIB | null, note},
  gaps: [{t, dir: 'up'|'down', low, high, sizePercent, volumeRatio}],
  confluence: [{low, high, kind: 'support'|'resistance', families: [family], count, score, distancePercent, distanceAtr,
                members: [{family, label, price}]}],
  mtf: {alignment, primary, intermediate, short, conflicts: [str], bias, biasScore, biasVotes: [str],
        keyLevels: [{price, tf, kind, source, touches, distancePercent, distanceAtr, why, alsoOn?}],
        scenarios: [{side: 'up'|'up-structure'|'down'|'range'|'wyckoff-up'|'wyckoff-down', event?, if, then, level, next,
                     distanceAtr, zone?: {low, high, families}}],
        invalidation: {price, why, distanceAtr} | null},
  channelMethod?: {method, classes, roles: {holder, notHolder}, source},     // khi bản phiên đã kéo /analyze
  summary: {text, bullets: [str]},
  checks: {callWords: [str], untracedNumbers: [str]}                          // cả hai phải rỗng
}
LIM = {ceiling, floor, lastCeiling, lastFloor}
S   = {firesPer157w | firesPer250d, confirmed, successRate}
ADX = {adx, plusDi, minusDi, adxPrev5, strength: 'very-strong'|'trending'|'emerging'|'no-trend', direction: 'up'|'down', rising}
VP  = {window, from, to, rows, rowSize, poc, vah, val, valueAreaShare: 0.7, priceVsValueArea: 'above'|'inside'|'below',
       closeVsPocPercent, hvn: [price], lvn: [price], informative}   // informative false: vùng giá trị chạm mép cửa sổ → đọc bản 6 tháng
FIB = {leg: 'up'|'down', from: {t, price}, to: {t, price, provisional}, legPercent, retracedRatio,
       levels: [{ratio: .236|.382|.5|.618|.786, price}]}             // chỉ thoái lui, không mở rộng
TC  = {threshold, pivots: [{t, price, kind: 'low'|'high'}], medianLowGapBars, medianHighGapBars, lowGaps, highGaps,
       currentLeg: {from, fromPrice, kind: 'up'|'down', bars, medianBars, vsMedian} | null, unit, text}
```

`TF` (một khung):

```
{
  interval, tf, bars, window, from, to, partial,
  last: {t, end, o, h, l, c, v, changePercent},
  trend: {direction: 'up'|'down'|'sideways', score, why},
  ma: {smaN, priceVsSmaNPercent, smaNSlopePercent, …, slopeBars, stack, lastCross},
  momentum: {rsi14, rsiPrev, rsiZone, macd: {…}, divergences: [{type, from, to, rsiDelta}], terminal?},
  volume: {last, sma20, ratio, partial?, sessions?, projectedRatio?},
  atr14,
  atr: {value, percent, rank, regime: 'low'|'normal'|'high'|'extreme', rankBars},
  tolerances: {equalSwingPercent, levelMergePercent, minSwingAtr, minSwingPercent},
  structure: {swings: [{t, price, kind, label}], state, text, lastBreak, breaks, brokeLastHigh, closedBelowLastLow},
  levels: {support: [L], resistance: [L], nearestAbove, nearestBelow, windowLow, windowHigh},
  trendlines: [{kind, from, to, touches, touchDates, valueNow, slopePerBarPercent, closeVsLinePercent, broken, brokenAt,
                lastBar, distanceAtr}],
  trendlinesDropped: [{kind, from, to, valueNow, reason}],
  candle: {t, o, h, l, c, changePercent, pattern, read, reads, bodyPercent, upperWickPercent, lowerWickPercent,
           closeRangePercent, volumeVsAvg20Percent}
}
L = {price, touches, touchBars, swings, from, to, kind, last, tf, window?}
```

`WY` (Wyckoff một khung):

```
{
  tf: 'M'|'W'|'D',
  schematic: 'accumulation'|'re-accumulation'|'distribution'|'redistribution'|'markup'|'markdown'|'none',
  phase: 'A'|'B'|'C'|'D'|'E'|null,
  current: 'in-range'|'breaking-up'|'breaking-down'|'back-in-range'|'markup'|'markdown'|'none',
  cycleStage: 'accumulation'|'markup'|'distribution'|'markdown'|'re-accumulation'|'redistribution'|'none',
  confidence, flipped?,
  range: {from, to, high, low, widthPercent, creek, ice, bars,
          shakeout?: {t, price, note},                     // chỉ ở vùng phân phối
          opening?: [EV], openingNote?} | null,            // khi vùng đổi họ
  events: [EV],
  phases: [{phase, from, to, bars}],                       // các đoạn ngày nối liền, đoạn cuối kết ở nến cuối
  now: {schematic, phase, sinceT, text, next: {event, level | null, text} | null},
  forming?: {type: 'SC?'|'BC?', t, price, close, volumeRatio, climaxT, climaxVolumeRatio, note},
  why, invalidation: {price, why},
  trend: {kind, movePercent, from, bars},
  inner?, box?, intoPercent?,
  ranges: [{schematic, phase, from, to, high, low, events: [str], opening?: [str], invalidated?, echoOfOlderBreak?, stale?}]
}
EV = {type, t, price, close, volumeRatio, phase, note /* một câu: nghĩa */, detail /* lý do đo được */, partial?,
      climaxT?, climaxVolumeRatio?}
```

`P` (một mẫu hình):

```
{kind: 'double-bottom'|'double-top'|'head-and-shoulders'|'inverse-head-and-shoulders'|'cup-with-handle'|'bull-flag'|'bear-flag',
 label /* tên tiếng Việt */, status: 'forming'|'confirmed'|'failed', statusT,
 points: [{t, price, role}], breakout: {price, t?}, invalidation: {price}, quality, measures: {…}, why}
```

Mẫu hình KHÔNG có giá mục tiêu: `breakout` là mức giá đóng cửa phải vượt để xác nhận, `invalidation` là mức làm mẫu hình
thất bại. `measures` giữ mọi con số in trong `why` (để `checks.untracedNumbers` truy được).

## 3. Sự kiện Wyckoff — tên và nghĩa

| Họ | Sự kiện | Tên Việt | Nghĩa (`note`) |
|---|---|---|---|
| tích luỹ | PS | hỗ trợ sơ bộ | lực cầu lớn đầu tiên xuất hiện trong nhịp giảm |
| | SC | cao trào bán | bán tháo dồn dập, khối lượng lớn, cầu lớn bắt đầu hấp thụ |
| | AR | phục hồi tự động | cung cạn nên giá bật lên; đỉnh nhịp là biên trên (creek) |
| | ST | kiểm tra thứ cấp | về lại vùng đáy SC với khối lượng thấp hơn |
| | Spring | spring | xuyên đáy vùng rồi đóng cửa trở lại bên trong |
| | Test | kiểm tra spring | về gần đáy spring với khối lượng nhỏ hơn |
| | SOS | dấu hiệu sức mạnh | đóng cửa vượt biên trên |
| | LPS | điểm hỗ trợ cuối | nhịp lùi nông sau SOS, khối lượng thấp hơn nhịp phá |
| | BU | quay lại kiểm tra | lùi về biên trên cũ và giữ được |
| phân phối | PSY | cung sơ bộ | lực cung lớn đầu tiên xuất hiện trong nhịp tăng |
| | BC | cao trào mua | lực mua dồn dập, khối lượng lớn, cung lớn bắt đầu phân phối |
| | AR | phản ứng tự động | cầu cạn nên giá rơi; đáy nhịp là biên dưới (ice) |
| | ST | kiểm tra thứ cấp | về lại vùng đỉnh BC với khối lượng thấp hơn |
| | UT | upthrust | vượt đỉnh vùng rồi đóng cửa quay lại dưới (pha B) |
| | UTAD | upthrust sau phân phối | cú vượt đỉnh thất bại cuối cùng (pha C) |
| | SOW | dấu hiệu suy yếu | đóng cửa thủng ice |
| | LPSY | điểm cung cuối | nhịp hồi yếu sau SOW, khối lượng thấp hơn nhịp phá, thất bại dưới ice |

Pha: tích luỹ A dừng đà giảm · B xây nền · C kiểm tra cung (spring) · D cầu chiếm ưu thế · E rời vùng, tăng giá; phân phối A
dừng đà tăng · B xây nền phân phối · C kiểm tra cầu (upthrust) · D cung chiếm ưu thế · E rời vùng, giảm giá. Vùng đổi họ
(`flipped`): A gọi theo họ của cao trào mở vùng, B là "xây nền, chưa rõ hướng". `now.next` theo pha: A → ST · B → Spring
(UTAD) hoặc SOS (SOW) · C → SOS (SOW) · D → rời vùng (LPS/BU, LPSY) · E → chu kỳ sau (tăng giá → PSY + BC; giảm giá → SC + AR)
· cao trào chưa xác nhận → AR.

## 4. Ngưỡng (đổi là đổi kết quả — sửa trong code, chạy lại test)

`price-action.mjs` · `TF_CONF`:

| | cửa sổ | swing N | dao động tối thiểu | bằng nhau | cụm mức (trần) | MA | độ dốc | trendline cũ / xa | phân kỳ RSI | hạng ATR |
|---|---|---|---|---|---|---|---|---|---|---|
| D | 250 | 3 | max(1,5 ATR, 3%) | max(0,5%, ATR%/4) ≤ 1,5% | max(1,5%, 0,4 ATR%) ≤ 3% | 20/50/200 (+150) | 20 phiên | 120 phiên / 6 ATR | ≤ 40 (≥ 60), Δ ≥ 5, cách ≥ 5 | 252 |
| W | 156 | 3 | max(1 ATR, 5%) | max(1%, ATR%/4) ≤ 2,5% | … ≤ 4% | 10/40/200 (+50) | 10 tuần | 52 tuần / 4 ATR | Δ ≥ 3, cách ≥ 3 | 104 |
| M | 120 | 2 | max(1 ATR, 8%) | max(1,5%, ATR%/4) ≤ 4% | … ≤ 5% | 10/20 | 6 tháng | 24 tháng / 3 ATR | Δ ≥ 3, cách ≥ 2 | 60 |

Mức ATR: hạng ≥ 90 rất cao · ≥ 70 cao · ≤ 20 thấp · còn lại bình thường. `mtf` gộp mốc trong max(1%, 0,5 × ATR% ngày) ≤ 2,5%.

`wyckoff.mjs` · `WYCKOFF`:

| | KL cao trào | biên ≥ ATR× | nến cao trào lùi | nhịp trước | span | AR trong | rộng vùng | ST trong | spring tối đa | lấy lại trong | phá qua | KL phá | pha E khi cách |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| D | ×2,0 | 1,1 | 3 phiên | ≥ 12% / 60 phiên | ±10 | 2–25 phiên | 5–30% | 3% | 7% | 3 phiên | 1,5% | ×1,4 | 8% |
| W | ×1,8 | 1,0 | 1 tuần | ≥ 18% / 26 tuần | ±6 | 1–12 tuần | 8–45% | 4% | 9% | 2 tuần | 2% | ×1,3 | 12% |
| M | ×1,6 | 1,0 | 1 tháng | ≥ 25% / 12 tháng | ±4 | 1–8 tháng | 10–60% | 5% | 12% | 2 tháng | 2,5% | ×1,25 | 15% |

AR: điểm kết nhịp phản ứng đầu tiên sâu ≥ độ rộng tối thiểu và bị trả lại ≥ 30% (tìm trong 1,5 × "AR trong"); không có thì
điểm xa nhất trong "AR trong". PS/PSY nằm trong 40% cuối của nhịp trước. ST phải ở gần mép vùng (không vượt quá "phá qua").
LPS/LPSY: cách nhịp phá ≥ 2 phiên (khung ngày), nhịp lùi/hồi ≥ min(25% độ rộng vùng, 0,5 ATR), khối lượng ≤ min(×1,5;
0,9 × KL nhịp phá), tìm trước khi giá rời vùng. Độ tin cậy: 0,3 khi có cao trào + AR; +0,1 cao trào ≥ 1,25× ngưỡng (vùng
không đổi họ); tích luỹ +0,15 ST, +0,15 Spring, +0,05 Test; phân phối +0,15 ST, +0,15 UT/UTAD, −0,1 shakeout; +0,15 SOS/SOW có
khối lượng (+0,05 không có); +0,05 LPS/LPSY/BU; −0,1 khi vùng đã kết thúc lâu hơn `trendBars`; kẹp trong 0,1–0,9. Đọc chính:
tuần; ngày khi tuần không thấy gì mà ngày có, hoặc ngày chắc hơn 0,15; tháng khi tháng có vùng thật và chắc hơn 0,15.

`cycles.mjs` · zigzag ngày 8% (500 phiên), tuần 15% (260 tuần), tháng 25% (180 tháng).

`enrich.mjs`: thanh khoản = giá đóng cửa × KL khớp × 1000 (tỷ đồng); phiên trần/sàn = thay đổi ≥ biên − 0,5 điểm % và đóng
cửa ở giá cao (thấp) nhất. Hồ sơ khối lượng 50 dòng, vùng giá trị 70%, HVN ≥ 1,3× dòng trung bình, LVN ≤ 0,5×. VWAP neo dùng
giá điển hình (H+L+C)/3. Squeeze: BandWidth ≤ 1,1 × đáy 126 phiên; TTM: BB(20,2) nằm trong Keltner(EMA20 ± 1,5 ATR20).
Weinstein: SMA30 tuần, dốc 5 tuần, phẳng khi |dốc| ≤ 1%, đổi giai đoạn khi giữ 2 tuần. Mansfield = (cổ phiếu/chỉ số ÷ trung
bình 52 tuần − 1) × 100. Vùng hội tụ: ứng viên trong ±20% quanh giá, chuỗi trong max(0,75%, 0,4 ATR ngày), cần ≥ 2 họ
phương pháp (sr, ma, avwap, profile, fib, gap, round, wyckoff, extreme); điểm = số họ + 0,25 mỗi thành viên thêm + nửa phần
trọng số vượt 1 (mốc tháng, ≥ 3 lần chạm, POC 1 năm).

## 5. Mẫu hình và cổng kiểm định

| Mẫu hình | Luật |
|---|---|
| hai đáy / hai đỉnh | hai đỉnh (đáy) đã lọc cách nhau ≤ max(3%, k × ATR) (k: ngày 1, tuần 0,6, tháng 0,35); cách nhau ngày 10–130 / tuần 4–52 / tháng 3–24 nến; viền cổ cách ≥ 8% / 12% / 18%; nhịp trước vào đỉnh (đáy) đầu ≥ 15% / 20% / 30%. Xác nhận: đóng cửa qua viền cổ; thất bại: đóng cửa qua cặp đỉnh (đáy) 1% |
| vai – đầu – vai (thuận / ngược) | năm điểm đã lọc; đầu vượt hai vai ≥ 3%; hai vai lệch ≤ max(5%, 1,5 k ATR); viền cổ qua hai đáy (đỉnh) giữa, dốc ≤ 8%; nhịp trước ≥ 15% / 20% / 30%. Xác nhận: đóng cửa qua viền cổ tại nến đó; thất bại: đóng cửa qua đầu |
| cốc tay cầm (tuần) | nhịp trước ≥ 30% trong 52 tuần; cốc 7–65 tuần, sâu 12–40%, ≥ 3 tuần ở một phần tư dưới (chữ U), miệng phải trong −10%/+5% miệng trái; tay cầm sâu 3–15% ở nửa trên cốc, ≤ 15 tuần |
| cờ tăng / cờ giảm (ngày) | cột ≥ 15% trong ≤ 15 phiên; cờ 5–20 phiên, lùi ≤ 50% cột, khối lượng < 0,8 lần lúc dựng cột |

Mẫu hình được báo khi đang hình thành (điểm cuối trong ngày 40 / tuần 16 / tháng 6 nến gần nhất) hoặc vừa xác nhận/thất bại
(trong 60 / 26 / 12 nến); hai cách đọc trên cùng các điểm thì giữ cái đang hình thành hay cái phân xử muộn hơn.

Kiểm định (`patterns-backtest.mjs`, chạy 2/12/2026 tính tới 30/11/2026, 34 mã: VCB FPT HPG SSI + 30 mã vốn hoá lớn; tuần =
mỗi tuần trong 157 tuần, ngày = mỗi phiên trong 750 phiên, đọc TẠI nến đó, không nhìn trước). Thành công = sau khi xác nhận,
không đóng cửa qua mốc vô hiệu trong 8 tuần / 20 phiên và giá đóng cửa khi đó vẫn ở phía bên kia mốc xác nhận. Được dùng
khi: có bắn, ≤ 8 lần / 157 tuần (250 phiên) mỗi mã, ≥ 4 lần xác nhận và tỷ lệ thành công ≥ 50%. Khung tháng chưa kiểm định
(ba năm quá ít nến tháng) — dùng danh sách của khung tuần.

| Mẫu hình | Tuần: lần/157 tuần · xác nhận · thành công | Ngày: lần/250 phiên · xác nhận · thành công | Dùng |
|---|---|---|---|
| hai đáy | 1,38 · 21 · 62% | 1,07 · 45 · 47% | tuần ✓ · ngày ✗ |
| hai đỉnh | 1,50 · 18 · 61% | 1,20 · 48 · 58% | ✓ · ✓ |
| vai – đầu – vai | 0,35 · 5 · 60% | 0,37 · 22 · 59% | ✓ · ✓ |
| vai – đầu – vai ngược | 0,26 · 7 · 86% | 0,37 · 19 · 63% | ✓ · ✓ |
| cốc tay cầm | 1,35 · 13 · 38% | — | ✗ |
| cờ tăng | — | 1,45 · 30 · 57% | ✓ (ngày) |
| cờ giảm | — | 1,55 · 36 · 56% | ✓ (ngày) |

## 6. Ví dụ đọc thật — 1/12/2026

Chạy `--no-terminal` (terminal tắt lúc 2/12/2026; `channelMethod` không có vì bản phiên 1/12 không kéo /analyze của FPT, VCB).

**FPT 45,60 (−1,51%)** — ba khung cùng giảm, thiên hướng giảm (điểm −8).
- Wyckoff tháng (đọc chính): tái phân phối 73,15–94,92, pha E, chu kỳ giảm giá. Vùng mở bởi SC 4/2025 (73,15) → AR 5/2025
  (94,92) → ST 10/2025 (75,48) — tích luỹ thất bại, các sự kiện này nằm ở `range.opening`; sự kiện của vùng: SOW 3/2026
  (65,48, KL ×1,97), LPSY 4/2026 (69,42). Pha A 4/2025 → 10/2025 · B 11/2025 → 2/2026 · D 3/2026 → 6/2026 · E 7/2026 → nay.
  Tiếp theo: cần SC rồi AR mới mở vùng tích luỹ.
- Wyckoff tuần: giảm giá (pha E), đang hình thành SC? 23/11/2026 tại 43,06 (nến cao trào tuần 16/11, KL ×1,96); cần AR trên
  nến đã đóng và giá giữ trên 43,06. Khung ngày không có SC: KL quanh đáy cao nhất ×1,79, dưới ngưỡng ×2,0.
- Wyckoff ngày: tái phân phối 54,54–66,47 — BC 10/9/2026 (×2,23), AR 14/10/2026, SOW 28/10/2026 (×2,13), pha E từ 2/11/2026.
- Mẫu hình: hai đáy khung tháng thất bại 3/2026. Chu kỳ: đáy lớn tháng cách nhau trung vị 24,5 tháng; nhịp giảm từ 7/2025 đã
  17 tháng (×3,4 trung vị); nhịp tăng ngày từ 43,06 mới 5 phiên.
- Bổ sung: ATR 1,81 (3,96%, rất cao); ADX ngày 42,4 (rất mạnh, giảm); Weinstein 4 từ 2/3/2026, Mansfield −27,24; thanh khoản
  570,7 tỷ đồng/phiên, một phiên trần trong 60 phiên; khối ngoại 20 phiên −1.707,6 tỷ đồng, 250 phiên −18.089,6; POC 1 năm
  64,47 (không có giá trị đọc — vùng giá trị chạm đáy cửa sổ), POC 6 tháng 64,77. Vùng hội tụ hỗ trợ 44,81–45,90 (Fibonacci,
  số tròn, VWAP neo từ đáy, hỗ trợ tháng), kháng cự 53,19–54,54 (VWAP neo từ cao trào, SMA50, hỗ trợ/kháng cự, biên Wyckoff).
- Mốc vô hiệu của đọc giảm: 53,37 (+4,3 ATR).

**VCB 50,30 (+1,21%)** — ba khung cùng giảm, thiên hướng giảm (điểm −7).
- Wyckoff tháng: phân phối 56,03–78,15, pha D — BC 1/2026 (78,15, KL ×4,36), AR 3/2026 (56,03), SOW 11/2026 (49,70); pha A
  1/2026 → 3/2026 · B 4/2026 → 10/2026 · D 11/2026 → nay. Tiếp theo: pha E khi đóng cửa dưới 47,63.
- Wyckoff tuần (đọc chính): phân phối 56,03–78,15, pha E — BC 12/1/2026 (×4,04), AR 23/3/2026, SOW 2/11/2026 (×1,86), LPSY
  9/11/2026 (54,70, ×0,74); `range.shakeout` 20/7/2026 tại 52,60 (thủng ice rồi đóng cửa trở lại — không gọi là Spring, độ
  tin cậy 0,50 thay vì 0,75 của bản stock-ta/1).
- Wyckoff ngày: tái phân phối 56,00–61,00, pha E từ 18/11/2026 — BC 18/9, AR 6/10, SOW 2/11 (×4,32), LPSY 5/11.
- Mẫu hình: hai đáy khung tuần (55,54 / 56,03) thất bại 20/7/2026. Chu kỳ: nhịp giảm tháng từ 78,15 đã 11 tháng (×5,5 trung
  vị); khung ngày 64 phiên (×2,46).
- Bổ sung: ATR 0,99 (1,96%, bình thường); ADX ngày 34,7; Weinstein 4 từ 23/11/2026, Mansfield −9,79; thanh khoản 227,4 tỷ
  đồng/phiên; khối ngoại bán ròng 5 phiên liền, 20 phiên −905,2 tỷ đồng, room đã dùng 65,5%; POC 1 năm 59,17, giá dưới vùng
  giá trị 55,96–65,30. Vùng hội tụ kháng cự 54,70–55,18 (5 họ: hỗ trợ/kháng cự, SMA50, số tròn, VWAP neo, Fibonacci) — trùng
  mốc vô hiệu 54,70 (+4,4 ATR).
