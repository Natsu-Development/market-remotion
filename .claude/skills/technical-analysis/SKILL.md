---
description: Phân tích KỸ THUẬT một mã cổ phiếu (hoặc VNINDEX) trên BA KHUNG tháng / tuần / ngày — price action trước (đỉnh đáy dao động HH/HL/LH/LL có lọc kích thước theo ATR, phá cấu trúc BOS/CHoCH, hỗ trợ kháng cự có số lần chạm, trendline, cây nến cuối), rồi Wyckoff trên CẢ BA khung (vùng giao dịch, mọi sự kiện PS/SC/AR/ST/Spring/Test/SOS/LPS/BU hay PSY/BC/AR/ST/UT/UTAD/SOW/LPSY kèm nghĩa từng sự kiện, các pha A–E theo ngày, đang ở pha nào và cần gì để sang pha sau, vị trí trên chu kỳ tích luỹ → tăng giá → phân phối → giảm giá), mẫu hình giá đã qua kiểm định 3 năm (mốc xác nhận + mốc vô hiệu, không bao giờ giá mục tiêu), chu kỳ thời gian giữa các đỉnh/đáy lớn, cùng mười lớp bổ sung (ATR, thanh khoản + phiên trần/sàn, hồ sơ khối lượng, VWAP neo, vùng hội tụ, giai đoạn Weinstein + Mansfield RS, ADX, squeeze, động lượng ROC/OBV/CMF, khối ngoại), VSA, sức mạnh tương đối, trend template Minervini và tổng hợp đa khung (kịch bản nếu … thì, mốc vô hiệu). Ghi content/stocks/<MÃ>/<ngày>/ta.json (schema stock-ta/2, cho agent khác đọc) + ta.md (bản đọc tiếng Việt). Dùng khi người dùng muốn phân tích kỹ thuật một mã, đọc Wyckoff, price action, mẫu hình, chu kỳ, đa khung thời gian, hay khi skill stock-video cần phần kỹ thuật. KHÔNG làm video (đó là stock-video) và KHÔNG gọi giá mua bán.
argument-hint: "<MÃ> [--date=YYYY-MM-DD] [--refresh] [--print] [--no-terminal]"
allowed-tools: Read, Write, Edit, Bash(node *), Bash(ls *), Bash(cat *)
---

Phân tích kỹ thuật mã: `$1`

Người dùng 2026-11-30: "Build for me the skill to analyze the stock base on the wickoff, price-action, ... with mutiple
time-range. (Technical analysis)" và "i can use this pipeline on the future to make a video or make the data access for the
agent reading and working". Người dùng 2026-12-02 (bản stock-ta/2): "I want the TA must follow the wickoff, potential pattern,
periodic, price action with each time-range and draw and describe about it on the chart like: SC, AR, .... all the word and
phase relate and the chart must have overview about the wickoff all phase, in-present it on what phase. Enrich all my purpose
with the TA for me." — "periodic" là CẢ HAI: giai đoạn chu kỳ Wyckoff trên từng khung VÀ chu kỳ thời gian giữa các đáy/đỉnh
lớn. Skill này là phần KỸ THUẬT; phần cơ bản là `fundamental-analysis`, video ghép hai phần là `/stock-video`. Đầu ra là DỮ
LIỆU trước (json cho agent đọc), bản đọc sau (md cho người).

## 1. Chạy

```bash
node scripts/stock/ta.mjs VCB                      # phiên đã đóng gần nhất
node scripts/stock/ta.mjs VCB --date=2026-12-01    # đọc tại một phiên cụ thể (nến sau ngày đó bị bỏ)
node scripts/stock/ta.mjs VCB --print              # in thêm từng gạch đầu dòng của tóm tắt
node scripts/stock/ta.mjs VCB --refresh            # kéo lại SSI (và VNDirect) dù cache đã có phiên đó
node scripts/stock/ta.mjs VCB --no-terminal        # không gọi /api/analyze của terminal (chạy offline)
node --test scripts/stock/lib/ta/*.test.mjs        # 31 bài kiểm tra: chỉ báo, nến tuần/tháng, price action, Wyckoff, mẫu hình, bổ sung, chu kỳ
node scripts/stock/lib/ta/patterns-backtest.mjs [MÃ,MÃ,…] [--date=…]   # kiểm định 3 năm quyết định mẫu hình nào được dùng
```

Ghi `content/stocks/<MÃ>/<ngày>/ta.json` + `ta.md`, rồi trỏ `content/stocks/<MÃ>/latest.json` và
`content/stocks/index.json` vào đó (`scripts/stock/lib/store.mjs`; chạy lại cho phiên CŨ không kéo `latest` lùi lại).
Exit 0 xong; 1 khi lời có chữ gọi lệnh (danh sách FORBIDDEN/ROLE_FORBIDDEN của market-review — chặn trước khi ai đọc);
2 khi thiếu mạng, sai mã, sai ngày.

Chạy trong vài giây cho một mã. Mọi lời gọi mạng là GET (SSI, terminal, VNDirect) và đều có cache. Không đụng Chrome,
không GPU, không POST đi đâu cả.

## 2. Dữ liệu — lấy ở đâu, đơn vị gì

| Nguồn | Dùng cho | Ghi chú |
|---|---|---|
| SSI iBoard `statistics/charts/history` (GET, không auth) | nến ngày từ lúc niêm yết, gộp ra tuần và tháng; mọi chỉ báo, Wyckoff, mẫu hình, chu kỳ | Giá ĐÃ ĐIỀU CHỈNH, đơn vị NGHÌN ĐỒNG (49,70 = 49.700đ); VNINDEX là điểm. Khối lượng là khớp lệnh (không gồm thoả thuận). Phiên đang giao dịch bị bỏ. Cache `.stock-cache/ssi/<MÃ>/daily.json`. |
| VNINDEX (SSI) | RS so chỉ số 13/26/52 tuần, Mansfield RS, đường RS | |
| `.review-cache/<ngày>-universe.json` (market-review ghi, CHỈ ĐỌC) | RS 1M/3M/6M/9M/52W của terminal | Không có file của phiên đó thì RS terminal là null; ROC ở `momentum` là số thay thế. |
| Terminal `GET /api/analyze/<MÃ>` qua `.zionle-origin` | phân kỳ, trendline, tín hiệu của terminal (khung ngày) | Terminal tắt thì lấy file /analyze gần nhất trước ngày đó và ghi rõ ngày. CHỈ GET. |
| VNDirect finfo `/v4/stocks` (GET, công khai) | sàn niêm yết → biên độ trần/sàn (HOSE ±7%, HNX ±10%, UPCOM ±15%) | Lỗi thì coi là HOSE. |
| VNDirect finfo `/v4/foreigns` (GET, công khai) | khối ngoại theo phiên: mua/bán/ròng (đồng, cổ phiếu), room | Ghi rõ nguồn "VNDirect" trong json và md. Cache `.stock-cache/vndirect/<MÃ>/foreigns-<ngày>.json`. |

Tuần gộp từ thứ Hai tới thứ Sáu, nhãn là phiên ĐẦU TIÊN của tuần (`t`). Tháng theo lịch. Nến tuần/tháng chưa đóng mang
`partial: true` — khối lượng được quy đổi (`volume.projectedRatio`), và nến chưa đóng KHÔNG BAO GIỜ mở một vùng Wyckoff
(không PS/PSY, SC/BC, AR, ST trên nó; cao trào thiếu AR trên nến đã đóng là `forming`).

Trung bình động là SMA của giá SSI (trùng `sma_50`/`sma_200` của terminal). Video vẫn ghi MA50/MA200 ĐỌC TRÊN ẢNH FireAnt
(CLAUDE.md) — `ta.json` là số để phân tích, không phải nhãn trên chart.

## 3. Phương pháp — đọc theo thứ tự này

1. **Price action trên từng khung** (`price-action.mjs`, dùng lại các khối của `scripts/review/lib/symbol-review.mjs`):
   - cửa sổ: ngày 250 phiên, tuần 156 tuần, tháng 120 tháng; swing fractal N = 3 / 3 / 2;
   - **kích thước dao động tối thiểu**: một đỉnh/đáy chỉ được giữ khi cách đỉnh/đáy ngược chiều trước nó ít nhất
     max(1,5 ATR, 3%) ở khung ngày, max(1 ATR, 5%) khung tuần, max(1 ATR, 8%) khung tháng — nhịp lắc 1,6% hai phiên không
     phải cấu trúc;
   - **dung sai theo ATR**: hai đỉnh/đáy bằng nhau trong max(ngưỡng cố định, ATR%/4), cụm mức giá trong max(1,5%, 0,4 × ATR%),
     có trần theo khung — mã biến động mạnh được dung sai rộng hơn mã biến động ít;
   - HH/LH/EH, HL/LL/EL; cấu trúc tăng/giảm/đi ngang; lần phá cấu trúc gần nhất (BOS cùng chiều, CHoCH ngược chiều);
   - hỗ trợ / kháng cự có số ĐỢT chạm; trendline đang hiệu lực và vừa thủng — đường có lần chạm cuối quá cũ (ngày 120 phiên,
     tuần 52, tháng 24) hay cách giá quá xa (6 / 4 / 3 ATR) bị bỏ, ghi ở `trendlinesDropped`;
   - cây nến cuối, khối lượng so TB20, SMA, RSI14, MACD; **phân kỳ RSI** chỉ tính khi đáy (đỉnh) đầu nằm trong vùng ≤ 40
     (≥ 60), RSI lệch ít nhất 5 điểm (ngày) / 3 điểm (tuần, tháng), hai điểm cách nhau đủ xa và RSI không cắt 50 ở giữa;
   - ATR14 của khung, % giá, hạng trong lịch sử gần (ngày 252, tuần 104, tháng 60 nến) → mức thấp / bình thường / cao / rất cao.
2. **Wyckoff trên CẢ BA khung tháng, tuần, ngày** (`wyckoff.mjs`, ngưỡng ở khối `WYCKOFF`):
   - cao trào (SC sau nhịp giảm, BC sau nhịp tăng) có nến khối lượng cao trào liền kề; AR là ĐIỂM KẾT nhịp phản ứng đầu
     tiên (sâu ít nhất bằng độ rộng tối thiểu của vùng và bị giá trả lại ≥ 30%), không phải điểm thấp nhất trong N nến;
   - **từ vựng theo họ**: tích luỹ / tái tích luỹ dùng PS SC AR ST Spring Test SOS LPS BU; phân phối / tái phân phối dùng
     PSY BC AR ST UT UTAD SOW LPSY. Chữ của họ kia không bao giờ xuất hiện. Nhịp thủng ice rồi đóng cửa trở lại trong vùng
     PHÂN PHỐI không phải Spring: nó là `range.shakeout`, bằng chứng NGƯỢC với phân phối (−0,1 độ tin cậy). Vùng mở bởi SC
     mà thủng đáy thành tái phân phối, vùng mở bởi BC mà vượt đỉnh thành tái tích luỹ — sự kiện mở vùng của họ cũ chuyển
     sang `range.opening` (vẫn in ra để tham chiếu, không trộn vào `events`);
   - mỗi sự kiện có giá, giá đóng cửa và khối lượng CỦA CHÍNH NẾN ĐÓ (SC/BC giữ thêm nến cao trào `climaxT`,
     `climaxVolumeRatio`), pha của nó, và `note` = MỘT câu tiếng Việt nói sự kiện đó nghĩa là gì (mô tả, không gọi lệnh);
   - **các pha A–E là các đoạn ngày nối liền nhau** (`phases`): A = dừng xu hướng cũ (PS/PSY → ST), B = xây nền, C = Spring/
     Test hay UTAD, D = sau C (hoặc từ nến SOS/SOW) tới khi rời vùng, E = rời vùng (tăng giá / giảm giá). Cú phá không giữ
     được (giá đóng cửa lại trong vùng) đưa vùng về pha B;
   - **`now`**: đang ở đâu hôm nay trên khung đó (một câu) và `now.next` — cần gì để sang pha sau, kèm mốc giá khi có
     (phân phối pha E → muốn có tích luỹ mới cần SC rồi AR);
   - **`cycleStage`**: vị trí trên chu kỳ tích luỹ → tăng giá (markup) → phân phối → giảm giá (markdown); tái tích luỹ / tái
     phân phối là quãng nghỉ trong tăng giá / giảm giá;
   - đọc chính (`wyckoff`, `wyckoff.tf`): khung tuần, trừ khi tuần không thấy gì mà ngày có, hay ngày (tháng) chắc hơn rõ rệt.
3. **Mẫu hình giá** (`patterns.mjs`) trên các đỉnh/đáy đã lọc: hai đáy, hai đỉnh, vai – đầu – vai (thuận, ngược), cốc tay cầm
   (tuần), cờ tăng / cờ giảm (ngày). Mỗi mẫu hình có `breakout` (mức giá đóng cửa phải vượt để xác nhận) và `invalidation`
   (mức làm mẫu hình thất bại), trạng thái `forming` / `confirmed` / `failed`. **Không bao giờ có giá mục tiêu hay "measured
   move"** — kênh không gọi giá. Chỉ loại nào qua cổng kiểm định 3 năm mới được báo (mục 5 của reference.md); khung tháng
   dùng danh sách của khung tuần.
4. **Chu kỳ** (`cycles.mjs`): `cycles.stage` = `cycleStage` Wyckoff của ba khung; `cycles.time` = các đỉnh/đáy lớn theo
   zigzag (ngày 8%, tuần 15%, tháng 25%), trung vị số nến giữa các đáy và giữa các đỉnh, nhịp hiện tại đã chạy bao nhiêu nến
   so với nhịp cùng chiều trung vị. Đây là nhịp của quá khứ, không phải dự báo.
5. **Mười lớp bổ sung** (`enrich.mjs`): ATR + khoảng cách tính bằng ATR tới mọi mốc; thanh khoản (tỷ đồng/phiên) + phiên
   trần/sàn theo biên độ sàn; hồ sơ khối lượng 1 năm và 6 tháng (POC, vùng giá trị 70%, HVN/LVN); VWAP neo từ đỉnh/đáy 52
   tuần, đầu năm, đỉnh/đáy dao động 10%, cao trào Wyckoff; vùng hội tụ (nhiều phương pháp độc lập cùng chỉ một vùng giá);
   giai đoạn Weinstein (SMA30 tuần, giữ hai tuần mới đổi giai đoạn) + Mansfield RS + đỉnh đường RS; ADX/DMI ngày và tuần;
   Bollinger BandWidth + TTM squeeze; ROC 1/3/6/12 tháng + OBV + CMF20; khối ngoại (VNDirect). Kèm Fibonacci (CHỈ thoái lui,
   không mở rộng) và khoảng trống giá chưa lấp — dùng làm thành viên của vùng hội tụ.
6. **Tổng hợp đa khung** (`mtf.mjs`): tháng = xu hướng chính, tuần = trung hạn, ngày = thời điểm; đồng thuận hay lệch khung;
   mốc giá gộp từ ba khung (dung sai theo ATR), mỗi mốc có `distanceAtr`; thiên hướng = tháng ×3 + tuần ×2 + ngày ×1 +
   Wyckoff ±1 + RS 52W ±1; kịch bản "nếu … thì" gắn với mốc gần nhất, nói rõ khi mốc nằm trong vùng hội tụ, và thêm kịch bản
   Wyckoff khi đọc chính đang chờ SOS / SOW / rời vùng; mốc vô hiệu của thiên hướng.
7. **Trend template Minervini** (8 tiêu chí) và — khi bản phiên đã kéo `content/review/analyze/<ngày>/<MÃ>.json` — thế giá
   và hai vai theo phương pháp soi mã của kênh (`channelMethod`).

## 4. Ranh giới của lời

Mọi câu tiếng Việt trong `ta.json` (tóm tắt, kịch bản, lý do, `now`, nghĩa từng sự kiện, lý do mẫu hình, chu kỳ) theo luật
của kênh: KHÔNG giá mục tiêu, KHÔNG "nên mua/bán", "chốt lời", "cắt lỗ", "giải ngân"… — kịch bản là nhánh nếu … thì, gọi tên
mốc kế tiếp trên chart. Mẫu hình chỉ cho mốc xác nhận và mốc vô hiệu; Fibonacci chỉ thoái lui; rủi ro chỉ nói bằng khoảng
cách (% hay ATR) tới mốc vô hiệu. `ta.mjs` soát bằng FORBIDDEN / ROLE_FORBIDDEN của `symbol-review.mjs` và thoát 1 nếu phạm.
Mọi con số in trong tóm tắt, kịch bản, `now` và chu kỳ phải có trong json ở đúng độ chính xác đang in
(`checks.untracedNumbers`). Số viết kiểu Việt: dấu phẩy thập phân, dấu chấm hàng nghìn, dấu trừ thật ("1.652,64",
"−36,40%").

## 5. Agent khác đọc thế nào

1. `content/stocks/<MÃ>/latest.json` → `ta.json` mới nhất + `ta.summary`. Danh sách mọi mã: `content/stocks/index.json`.
2. Trong `ta.json`, đọc theo thứ tự: `summary` → `wyckoffByTf.M|W|D` (`now`, `phases`, `events`, `cycleStage`) và `wyckoff`
   (đọc chính) → `patterns` → `cycles` → `mtf` (keyLevels có `distanceAtr`, scenarios, invalidation) → `confluence` →
   `stage`, `relativeStrength`, `momentum`, `adx`, `squeeze` → `liquidity`, `flows.foreign` → `volumeProfile`, `avwap` →
   `timeframes.M|W|D`.
3. Schema đầy đủ, đơn vị, ngưỡng và ví dụ đọc thật: [reference.md](reference.md).

Video dùng phần này qua skill `/stock-video` (ảnh FireAnt M/W/D có mark lấy giá từ `ta.json`; panel tổng quan Wyckoff lấy
`wyckoffByTf[tf].now`).

## 6. Giới hạn

- Giá điều chỉnh: đỉnh/đáy cũ không phải giá khớp của ngày đó; ảnh FireAnt cũng là giá điều chỉnh nên vẫn khớp.
- Khối lượng SSI có thể chưa điều chỉnh theo chia tách: VWAP neo và hồ sơ khối lượng vắt qua ngày thưởng cổ phiếu lớn bị
  lệch nhẹ.
- Lịch sử SSI từ 2008–2009 (hoặc từ ngày niêm yết); mã mới niêm yết thiếu SMA200 tuần/tháng — các trường đó null.
- Không có dữ liệu trong phiên: khung nhỏ nhất là ngày.
- Wyckoff và mẫu hình là luật tất định trên giá + khối lượng: đọc `why`, `events[].detail`, `confidence`, `quality` trước khi
  dùng nhãn. Độ tin cậy dưới 0,3 là gợi ý. Tỷ lệ thành công của mẫu hình trong kiểm định chỉ 56–86%.
- Khối ngoại là của VNDirect (công khai), chưa đối chiếu được phần thoả thuận; feed lỗi thì `flows.foreign` là null.
- `channelMethod` chỉ có khi bản phiên (market-review) đã kéo /analyze của chính mã đó ở chính ngày đó.
