# technical-analysis — tra cứu

Code: `scripts/stock/ta.mjs` (CLI) · `scripts/stock/lib/bars.mjs` (nến) · `scripts/stock/lib/ta/` (indicators, price-action,
wyckoff, vsa, mtf, synth + `*.test.mjs`) · `scripts/stock/lib/store.mjs` (đường dẫn, latest/index).

## 1. Đơn vị

| Trường | Đơn vị |
|---|---|
| giá cổ phiếu (`close`, `price`, mọi mức) | nghìn đồng, đã điều chỉnh, 2 số lẻ (49.7 = 49.700đ); VNINDEX là điểm |
| `*Percent` | phần trăm (−36.4 = −36,40%) |
| `volumeRatio`, `ratio` | lần so với trung bình (1.86 = ×1,86) |
| `t`, `from`, `to` | `YYYY-MM-DD`; nến tuần/tháng mang ngày phiên ĐẦU TIÊN của kỳ (`end` = phiên cuối) |
| `confidence` | 0..1 |

`levels.nearestAbove` / `nearestBelow`: mức gần nhất PHÍA TRÊN / DƯỚI giá đóng cửa của nến cuối khung đó. `wyckoff` là bản đọc
chính và `wyckoff.tf` nói nó của khung nào (W hoặc D); `wyckoffByTf` giữ cả hai. `mtf.scenarios[].side`: `up` (mốc kháng cự gần
nhất), `up-structure` (mốc làm đổi cấu trúc khung ngày), `down` (hỗ trợ gần nhất), `range` (giữa hai mốc, `level` null).

## 2. Schema `stock-ta/1`

```
{
  schema: "stock-ta/1", method: "technical-analysis/1", symbol, asOf, generatedAt,
  sources: [{name, url?, fetchedAt, bars?, from?, to?}],
  price: {date, close, prevClose, changePercent, high52w, high52wDate, low52w, low52wDate, high52wClose, low52wClose,
          fromHigh52wPercent, fromLow52wPercent, unit},
  timeframes: {M: TF, W: TF, D: TF},
  wyckoff: WY,                         // đọc chính (khung tuần, trừ khi khung ngày rõ hơn)
  wyckoffByTf: {W: WY, D: WY},
  vsa: [{t, kind, note, volumeRatio, spreadAtr, close}],          // 20 phiên gần nhất (khung ngày)
  vsaWeekly: [...],                                                // 12 tuần gần nhất
  relativeStrength: {rs1m, rs3m, rs6m, rs9m, rs52w, source,
                     vsIndex: {w13, w26, w52, w13Stock, w13Index, w13From, …}},   // % thay đổi tỷ lệ giá / VN-Index
  trendTemplate: {passed, total: 8, criteria: [{key, pass: true|false|null, value: {…}, note}], source},
  mtf: {alignment, primary, intermediate, short, conflicts: [str], bias, biasScore, biasVotes: [str],
        keyLevels: [{price, tf, kind: 'support'|'resistance', source, touches, distancePercent, why, alsoOn?}],
        scenarios: [{side: 'up'|'up-structure'|'down'|'range', if, then, level, next}],
        invalidation: {price, why} | null},
  channelMethod?: {method, classes: [setup kinds], roles: {holder, notHolder}, source},   // khi bản phiên đã kéo /analyze
  summary: {text, bullets: [str]},
  checks: {callWords: [str], untracedNumbers: [str]}              // cả hai phải rỗng
}
```

`TF` (một khung):

```
{
  interval: '1M'|'1W'|'1D', tf, bars (tổng số nến), window (số nến cửa sổ đọc), from, to, partial,
  last: {t, end, o, h, l, c, v, changePercent},
  trend: {direction: 'up'|'down'|'sideways', score, why},
  ma: {smaN, priceVsSmaNPercent, smaNSlopePercent, …, slopeBars, stack: 'bullish'|'bearish'|'mixed',
       lastCross: {t, kind: 'golden'|'death', pair, barsAgo} | null},
  momentum: {rsi14, rsiPrev, rsiZone: 'overbought'|'bullish'|'neutral'|'bearish'|'oversold',
             macd: {line, signal, hist, histPrev, cross: 'bull-cross'|'bear-cross'|'above'|'below', crossT, aboveZero},
             divergences: [{type: 'bullish'|'bearish', from: {t, price, rsi}, to: {t, price, rsi}}],
             terminal?: {source, fetchedAt, lastBar, divergences, trendlines, signals}},      // chỉ khung ngày
  volume: {last, sma20, ratio, partial?, sessions?, projectedRatio?},
  atr14,
  structure: {swings: [{t, price, kind: 'H'|'L', label: 'HH'|'LH'|'EH'|'HL'|'LL'|'EL'|null}],   // 8 swing gần nhất
              state: 'up'|'down'|'range', text,
              lastBreak: {type: 'BOS'|'CHoCH', direction: 'up'|'down', t, price, swingT} | null, breaks: [...],
              brokeLastHigh, closedBelowLastLow},
  levels: {support: [L], resistance: [L], nearestAbove: L|null, nearestBelow: L|null, windowLow: {price, t, window}, windowHigh},
  trendlines: [{kind: 'support'|'resistance', from: {t, price}, to: {t, price}, touches, touchDates, valueNow,
                slopePerBarPercent, closeVsLinePercent, broken, brokenAt, lastBar}],
  candle: {t, o, h, l, c, changePercent, pattern, read, reads, bodyPercent, upperWickPercent, lowerWickPercent,
           closeRangePercent, volumeVsAvg20Percent}
}
L = {price, touches (số đợt chạm), touchBars (số nến chạm), swings, from, to, kind: 'swing-high'|'swing-low'|'swing-high-low'|'window-low'|'window-high', last, tf, window?}
```

`WY` (Wyckoff một khung):

```
{
  tf: 'W'|'D', schematic: 'accumulation'|'distribution'|'re-accumulation'|'redistribution'|'markup'|'markdown'|'none',
  phase: 'A'|'B'|'C'|'D'|'E'|null,
  current: 'in-range'|'breaking-up'|'breaking-down'|'back-in-range'|'markup'|'markdown'|'none',
  range: {from, to, high, low, widthPercent, creek, ice, bars} | null,
  events: [{type, t, price, volumeRatio, note, climaxT?, partial?}],
  confidence, why, invalidation: {price, why},
  trend: {kind, movePercent, from, bars},
  forming?: {type: 'SC?'|'BC?', t, price, volumeRatio, note},     // cao trào quá gần hiện tại để có AR
  inner?: {schematic, from, high, low},                           // vùng nhỏ hơn nằm trong vùng chính
  box?: true, intoPercent?,                                       // vùng đi ngang không có cao trào (độ tin cậy thấp)
  ranges: [{schematic, phase, from, to, high, low, events: [str], invalidated?, echoOfOlderBreak?}]   // các vùng khác đã thấy
}
```

Sự kiện: `PS` hỗ trợ sơ bộ · `SC` cao trào bán · `AR` phục hồi/giảm tự động · `ST` kiểm tra thứ cấp · `Spring` rũ bỏ dưới
đáy vùng · `Test` kiểm tra spring · `SOS` dấu hiệu sức mạnh (JAC) · `LPS` điểm hỗ trợ cuối · `BU` quay lại kiểm tra đỉnh vùng
· `PSY` cung sơ bộ · `BC` cao trào mua · `UT`/`UTAD` upthrust (sau ST là UTAD) · `SOW` dấu hiệu suy yếu · `LPSY` điểm cung cuối.

## 3. Ngưỡng (đổi là đổi kết quả — sửa trong code, chạy lại test)

`price-action.mjs` · `TF_CONF`:

| | cửa sổ | swing N | bằng nhau | MA | độ dốc | tầm mức giá | đợt chạm cách |
|---|---|---|---|---|---|---|---|
| D | 250 | 3 | 0,5% | 20/50/200 (+150) | 20 phiên | 25% | 5 phiên |
| W | 156 | 3 | 1% | 10/40/200 (+50) | 10 tuần | 35% | 3 tuần |
| M | 120 | 2 | 1,5% | 10/20 | 6 tháng | 45% | 2 tháng |

`wyckoff.mjs` · `WYCKOFF`:

| | KL cao trào | biên ≥ ATR× | nhịp trước | span | AR trong | rộng vùng | ST trong | spring tối đa | lấy lại trong | phá qua | KL phá | pha E khi cách |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| D | ×2,0 | 1,1 | ≥ 12% / 60 phiên | ±10 | 2–25 phiên | 5–30% | 3% | 7% | 3 phiên | 1,5% | ×1,4 | 8% |
| W | ×1,8 | 1,0 | ≥ 18% / 26 tuần | ±6 | 1–12 tuần | 8–45% | 4% | 9% | 2 tuần | 2% | ×1,3 | 12% |

Chọn vùng chính: vùng mới nhất còn sống (không bị cắt ngược, không phải cú phá của vùng cũ hơn — `echoOfOlderBreak`), trừ khi
nó nằm trong một vùng cũ hơn chưa phá (vùng cũ thắng, vùng mới thành `inner`); vùng pha E đã rời quá `trendBars` (40 phiên /
20 tuần) mà xu hướng hôm nay khác xu hướng của nó là `stale` — khi đó đọc biên đi ngang hoặc xu hướng.

Vùng đi ngang không cao trào: ≥ 15 phiên / 6 tuần, rộng ≤ 12% / 18%, chạm nửa trên và nửa dưới xen kẽ ít nhất ba lần.
Độ tin cậy: 0,3 khi có cao trào + AR; +0,1 cao trào ≥ 1,25× ngưỡng; +0,15 ST; +0,15 Spring/UT/UTAD; +0,05 Test; +0,15 SOS/SOW
có khối lượng (+0,05 không có); +0,05 LPS/LPSY/BU; −0,1 khi vùng đã kết thúc lâu hơn `trendBars`; kẹp trong 0,1–0,9.

`vsa.mjs` · `VSA`: cao trào biên ≥ 1,5 ATR và KL ≥ 2×; chặn đà giảm KL ≥ 1,8× đóng cửa nửa trên; không cầu/không cung biên
≤ 0,7 ATR với KL thấp hơn hai nến trước; nỗ lực không kết quả KL ≥ 1,8× biên ≤ 0,8 ATR; upthrust vượt đỉnh 10 nến, đóng cửa
một phần ba dưới, KL ≥ 1,2×.

`mtf.mjs`: gộp mốc trong 1%; thiên hướng ≥ +3 tăng, ≤ −3 giảm.

## 4. Ví dụ đọc thật — VCB 30/11/2026

- Ba khung cùng giảm (tháng −5, tuần −4, ngày −6 điểm), thiên hướng giảm (−7).
- Wyckoff tuần: PHÂN PHỐI pha E — BC 12/1/2026 (đỉnh 78,15, KL ×4,04) → AR 23/3/2026 (56,03, đáy vùng = ice) → Spring
  20/7/2026 (52,60, lấy lại sau một tuần) → SOW 2/11/2026 (đóng cửa 53,60, KL ×1,86) → LPSY 9/11/2026 (54,70, KL ×0,74) →
  markdown; độ tin cậy 0,75; vô hiệu khi đóng cửa lại trên 56,03.
- Mốc: hỗ trợ 48,95 (đáy thấp nhất ba năm, tuần 23/11/2026), 48,23 (đỉnh tháng 8/2022); kháng cự 51,20, 52,60, 54,70 (đỉnh
  dao động ngày 11/11/2026 — chuỗi đỉnh thấp dần chỉ bị phá khi vượt mức này).
- RS 1M 21, RS 52W 53; yếu hơn VN-Index 11,28% trong 26 tuần; trend template 0/8.
