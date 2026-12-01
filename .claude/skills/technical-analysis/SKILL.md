---
description: Phân tích KỸ THUẬT một mã cổ phiếu (hoặc VNINDEX) trên BA KHUNG tháng / tuần / ngày — price action trước (đỉnh đáy dao động HH/HL/LH/LL, phá cấu trúc BOS/CHoCH, hỗ trợ kháng cự có số lần chạm, trendline, cây nến cuối), rồi Wyckoff (vùng giao dịch, SC/AR/ST/Spring/SOS/LPS hay BC/UTAD/SOW/LPSY, pha A–E) cùng VSA, sức mạnh tương đối (RS của terminal + so với VN-Index), trend template Minervini, và tổng hợp đa khung (đồng thuận, mốc giá theo khung, kịch bản nếu … thì, mốc vô hiệu). Ghi content/stocks/<MÃ>/<ngày>/ta.json (schema stock-ta/1, cho agent khác đọc) + ta.md (bản đọc tiếng Việt). Dùng khi người dùng muốn phân tích kỹ thuật một mã, đọc Wyckoff, price action, đa khung thời gian, hay khi skill stock-video cần phần kỹ thuật. KHÔNG làm video (đó là stock-video) và KHÔNG gọi giá mua bán.
argument-hint: "<MÃ> [--date=YYYY-MM-DD] [--refresh] [--print] [--no-terminal]"
allowed-tools: Read, Write, Edit, Bash(node *), Bash(ls *), Bash(cat *)
---

Phân tích kỹ thuật mã: `$1`

Người dùng 2026-11-30: "Build for me the skill to analyze the stock base on the wickoff, price-action, ... with mutiple
time-range. (Technical analysis)" và "i can use this pipeline on the future to make a video or make the data access for the
agent reading and working". Skill này là phần KỸ THUẬT; phần cơ bản là `fundamental-analysis`, video ghép hai phần là
`/stock-video`. Đầu ra là DỮ LIỆU trước (json cho agent đọc), bản đọc sau (md cho người).

## 1. Chạy

```bash
node scripts/stock/ta.mjs VCB                      # phiên đã đóng gần nhất
node scripts/stock/ta.mjs VCB --date=2026-11-30    # đọc tại một phiên cụ thể (nến sau ngày đó bị bỏ)
node scripts/stock/ta.mjs VCB --print              # in thêm từng gạch đầu dòng của tóm tắt
node scripts/stock/ta.mjs VCB --refresh            # kéo lại SSI dù cache đã có phiên đó
node scripts/stock/ta.mjs VCB --no-terminal        # không gọi /api/analyze của terminal (chạy offline)
node --test scripts/stock/lib/ta/*.test.mjs        # 16 bài kiểm tra: chỉ báo, gộp tuần/tháng, price action, Wyckoff
```

Ghi `content/stocks/<MÃ>/<ngày>/ta.json` + `ta.md`, rồi trỏ `content/stocks/<MÃ>/latest.json` và
`content/stocks/index.json` vào đó (`scripts/stock/lib/store.mjs`; chạy lại cho phiên CŨ không kéo `latest` lùi lại).
Exit 0 xong; 1 khi lời có chữ gọi lệnh (danh sách FORBIDDEN/ROLE_FORBIDDEN của market-review — chặn trước khi ai đọc);
2 khi thiếu mạng, sai mã, sai ngày.

Chạy trong vài giây cho một mã (SSI một lần GET, cache ở `.stock-cache/ssi/<MÃ>/daily.json`). Không đụng Chrome, không
GPU, không POST đi đâu cả.

## 2. Dữ liệu — lấy ở đâu, đơn vị gì

| Nguồn | Dùng cho | Ghi chú |
|---|---|---|
| SSI iBoard `statistics/charts/history` (GET, không auth) | nến ngày từ lúc niêm yết (VCB từ 30/6/2009), gộp ra tuần và tháng | Giá ĐÃ ĐIỀU CHỈNH theo sự kiện quyền, đơn vị NGHÌN ĐỒNG (49,7 = 49.700đ); VNINDEX là điểm. Trùng từng nến với /analyze của terminal (đo VCB 27/11 và 4/9/2026). Phiên đang giao dịch bị bỏ. |
| `.review-cache/<ngày>-universe.json` (market-review ghi, CHỈ ĐỌC) | RS 1M/3M/6M/9M/52W của terminal | Không có file của phiên đó thì RS là null; skill không tự gọi screener. |
| Terminal `GET /api/analyze/<MÃ>` | phân kỳ, trendline, tín hiệu của chính terminal (khung ngày) | Dùng `content/review/analyze/<ngày>/<MÃ>.json` nếu bản phiên đã kéo; không thì GET qua `.zionle-origin` (ngrok) vào `.stock-cache/zionle/`; terminal tắt thì lấy file /analyze gần nhất trước ngày đó và ghi rõ ngày của nó. CHỈ GET. |
| VNINDEX (SSI) | sức mạnh tương đối: tỷ lệ giá cổ phiếu / chỉ số sau 13, 26, 52 tuần | |

Tuần gộp từ thứ Hai tới thứ Sáu, nhãn là phiên ĐẦU TIÊN của tuần (`t`), giữ phiên cuối (`end`) và số phiên (`n`). Tháng
theo lịch. Nến tuần/tháng chưa đóng mang `partial: true` — khối lượng của nó được quy đổi (`volume.projectedRatio`), và sự
kiện Wyckoff rơi vào nó ghi "nến chưa đóng — chưa xác nhận".

Trung bình động ở đây là SMA của giá SSI (trùng `sma_50`/`sma_200` của terminal). Video vẫn ghi MA50/MA200 ĐỌC TRÊN ẢNH
FireAnt (CLAUDE.md, "không bao giờ tự tính") — `ta.json` là số để phân tích, không phải nhãn trên chart.

## 3. Phương pháp — đọc theo thứ tự này

1. **Price action trước, trên từng khung** (`scripts/stock/lib/ta/price-action.mjs`, dùng lại các khối của
   `scripts/review/lib/symbol-review.mjs`: swing fractal, trendline vẽ dưới đáy/trên đỉnh, cụm mức giá, giải phẫu nến):
   - cửa sổ: ngày 250 phiên (một năm), tuần 156 tuần (ba năm), tháng 120 tháng (mười năm); swing fractal N = 3 / 3 / 2;
   - đỉnh đáy dao động xen kẽ H/L, gắn nhãn HH/LH/EH và HL/LL/EL (hai đỉnh lệch nhau dưới 0,5% ngày / 1% tuần / 1,5% tháng
     là BẰNG nhau — hai đỉnh, không phải "cao hơn");
   - cấu trúc tăng (HH + HL) / giảm (LH + LL) / đi ngang, và lần phá cấu trúc gần nhất: đóng cửa vượt đỉnh (thủng đáy) dao
     động đã xác nhận — cùng chiều xu hướng là BOS, ngược chiều là CHoCH;
   - hỗ trợ / kháng cự: cụm swing trong 1,5%, "lần chạm" là số ĐỢT chạm (các phiên chạm liền nhau tính một đợt), chỉ giữ mức
     trong tầm (25% ngày, 35% tuần, 45% tháng), cộng đáy/đỉnh thấp/cao nhất của cửa sổ;
   - trendline: đường đang hiệu lực và đường vừa thủng trong năm phiên, kèm giá trị tại nến cuối;
   - cây nến cuối (búa, sao băng, bao trùm, doji, inside/outside, thân dài…), khối lượng so TB20;
   - trung bình động (ngày SMA20/50/200 + 150; tuần SMA10/40 + 50/200; tháng SMA10/20), độ dốc, xếp chồng, giao cắt gần nhất;
   - động lượng: RSI14 (vùng quá mua/quá bán), MACD 12/26/9 (giao cắt trong ba nến), phân kỳ RSI giữa hai đáy/đỉnh gần nhất.
   - Xu hướng của khung = phiếu bầu: giá trên/dưới ba đường trung bình, độ dốc đường chậm, cấu trúc (±2) — từ +3 là tăng,
     từ −3 là giảm, giữa là đi ngang. Lý do in nguyên văn trong `trend.why`.
2. **Wyckoff trên tuần và ngày** (`wyckoff.mjs`, mọi ngưỡng ở khối `WYCKOFF`): tìm cao trào (SC sau nhịp giảm, BC sau nhịp
   tăng: cực trị ±span nến, KL ≥ 2,0× (ngày) / 1,8× (tuần) trung bình 20 nến trước, biên ≥ ATR), dựng vùng giao dịch từ cao
   trào tới nhịp phục hồi/giảm tự động (AR), rồi đi từng nến gắn nhãn ST, Spring/Test, SOS/LPS/BU (tích luỹ) hay ST, UT/UTAD,
   SOW/LPSY (phân phối); pha A–E. Cao trào nằm trong một vùng cũ hơn còn đang chạy là sự kiện của vùng đó (vùng cũ là cấu
   trúc chính); cao trào trùng nến phá vỡ của vùng cũ là chính cú phá đó; vùng đã phá một chiều rồi bị giá cắt qua chiều kia
   là lịch sử, và vùng đã rời (pha E) quá 40 phiên / 20 tuần mà xu hướng hôm nay không còn là xu hướng của nó cũng là lịch sử
   (VNINDEX 30/11/2026: vùng tích luỹ 4/2025 nhường chỗ cho biên đi ngang 1622,20–1894,75 từ 25/5/2026, "chưa đủ dữ kiện"). Vùng BC dưới đỉnh năm hơn 10% là TÁI PHÂN PHỐI, vùng SC trên đáy năm hơn 10% là TÁI TÍCH LUỸ. Không có vùng
   thì đọc xu hướng (markup / markdown) hoặc "chưa đủ dữ kiện" — không ép nhãn. Đọc chính là khung tuần, trừ khi tuần không
   thấy gì hoặc khung ngày chắc hơn rõ rệt (độ tin cậy hơn 0,15). VSA 20 phiên: cao trào, khối lượng chặn đà giảm, không có
   cầu, không có cung, nỗ lực không kết quả, upthrust.
3. **Tổng hợp đa khung** (`mtf.mjs`): tháng = xu hướng chính, tuần = trung hạn, ngày = thời điểm. Đồng thuận (ba khung cùng
   tăng/giảm) hay lệch (nêu từng chỗ lệch, kể cả Wyckoff ngược xu hướng tuần). Mốc giá gộp từ ba khung + SMA50/SMA200 ngày +
   biên vùng Wyckoff + đỉnh/đáy 52 tuần, trùng trong 1% thì khung lớn giữ mức (`alsoOn` ghi khung nhỏ). Thiên hướng = tháng ×3
   + tuần ×2 + ngày ×1 + Wyckoff ±1 + RS 52W (≥ 70 / ≤ 30) ±1. Kịch bản là các nhánh "nếu … thì" gắn với mốc gần nhất và với
   đỉnh (đáy) dao động mà cấu trúc ngày phải phá; mốc vô hiệu của thiên hướng.
4. **Trend template Minervini** (8 tiêu chí trên SMA50/150/200 của SSI, biên 52 tuần, RS 52W của terminal), và — khi bản
   phiên đã kéo /analyze của mã đó ở ngày đó — thế giá và hai vai theo phương pháp soi mã của kênh (`channelMethod`, từ
   `measure()` của symbol-reviewer).

## 4. Ranh giới của lời

Mọi câu tiếng Việt trong `ta.json` (tóm tắt, kịch bản, lý do) theo luật của kênh: KHÔNG giá mục tiêu, KHÔNG "nên mua/bán",
"chốt lời", "cắt lỗ", "giải ngân"… — kịch bản là nhánh nếu … thì, gọi tên mốc kế tiếp trên chart, không nói giá "sẽ" về đâu.
`ta.mjs` soát bằng chính danh sách FORBIDDEN / ROLE_FORBIDDEN của `symbol-review.mjs` và thoát 1 nếu phạm. Mọi con số in
trong tóm tắt và kịch bản phải có trong json ở đúng độ chính xác đang in (`checks.untracedNumbers` liệt kê số lạc). Số viết
kiểu Việt: dấu phẩy thập phân ("49,70"), dấu trừ thật ("−36,40%").

## 5. Agent khác đọc thế nào

1. `content/stocks/<MÃ>/latest.json` → `ta.json` mới nhất + `ta.summary` (một đoạn). Danh sách mọi mã: `content/stocks/index.json`.
2. Trong `ta.json`, đọc theo thứ tự: `summary` → `mtf` (alignment, bias, keyLevels, scenarios, invalidation) → `wyckoff`
   (đọc chính) / `wyckoffByTf` → `timeframes.M|W|D` → `relativeStrength`, `trendTemplate`, `vsa`.
3. Schema đầy đủ, đơn vị và ý nghĩa từng trường: [reference.md](reference.md).

Video dùng phần này qua skill `/stock-video` (ảnh FireAnt M/W/D có mark lấy giá từ `ta.json`).

## 6. Giới hạn

- Giá điều chỉnh: đỉnh/đáy cũ không phải giá khớp của ngày đó; mức giá trên ảnh FireAnt cũng là giá điều chỉnh nên vẫn khớp.
- Lịch sử SSI từ 2008–2009 (hoặc từ ngày niêm yết); mã mới niêm yết thiếu SMA200 tuần/tháng — các trường đó null, phiếu
  xu hướng chỉ tính đường có số.
- Không có dữ liệu trong phiên (intraday): khung nhỏ nhất là ngày.
- Đỉnh/đáy 52 tuần tính theo giá cao/thấp trong phiên (`high52w`), khác VNDirect (giá đóng cửa — có ở `high52wClose`).
- Wyckoff là luật tất định trên giá + khối lượng: đọc `why`, `events[].note` và `confidence` trước khi dùng nhãn. Độ tin
  cậy dưới 0,3 là gợi ý, không phải kết luận.
