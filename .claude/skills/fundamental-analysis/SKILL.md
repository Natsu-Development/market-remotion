---
description: Phân tích CƠ BẢN một mã cổ phiếu — CANSLIM (bảy chữ của O'Neil, đo bằng số liệu thật) và ĐỊNH GIÁ theo P/E, P/B so với chính lịch sử 1/3/5 năm của mã (dải trung bình ± 1 độ lệch chuẩn → vùng định giá thấp / hợp lý / cao kèm giá tương ứng), P/B hợp lý theo ROE, so sánh nhóm ngành, cùng ROE, ROA, tăng trưởng lợi nhuận quý/năm, chất lượng tài sản (ngân hàng: NIM, nợ xấu, bao phủ nợ xấu, chi phí tín dụng), cổ tức. Ghi content/stocks/<MÃ>/<ngày>/fa.json (schema stock-fa/1, cho agent khác đọc) + fa.md, và xuất PDF phân tích cơ bản (A4, tiếng Việt). Dùng khi người dùng muốn phân tích cơ bản, định giá, CANSLIM, P/E P/B ROE ROA của một mã, báo cáo PDF về một mã, hoặc khi skill stock-video cần phần cơ bản. KHÔNG làm video (đó là stock-video), KHÔNG phân tích kỹ thuật (technical-analysis) và KHÔNG gọi giá mua bán hay giá mục tiêu.
argument-hint: "<MÃ> [--date=YYYY-MM-DD] [--refresh] [--print] [--pdf]"
allowed-tools: Read, Write, Edit, Bash(node *), Bash(ls *), Bash(cat *), Bash(../video-factory/.venv/bin/python *)
---

Phân tích cơ bản mã: `$1`

Người dùng 2026-11-30: "Build for me the skill to analyze the stock basa on the CANSLIM, valuation the stock price base on the
p/b, p/e, ROA, ROE, ..... (Fundamental Analysis)", "make the PDF file about the VCB stock (only FA)" và "i can use this pipeline
on the future to make a video or make the data access for the agent reading and working". Skill này là phần CƠ BẢN; phần kỹ thuật
là `technical-analysis`, video ghép hai phần là `/stock-video`. Đầu ra là DỮ LIỆU trước (`fa.json` cho agent đọc), bản đọc sau
(`fa.md`, PDF cho người).

Luật, ngưỡng và giả định nằm ở [rules.json](rules.json); schema, nguồn và công thức ở [reference.md](reference.md). Đổi một con
số trong rules.json là đổi điều JSON, PDF và video nói — đó là quyết định của người dùng.

## 1. Chạy

```bash
node scripts/stock/fa.mjs VCB                       # phiên đã đóng gần nhất → content/stocks/VCB/<ngày>/fa.json + fa.md
node scripts/stock/fa.mjs VCB --date=2026-11-30     # một phiên cụ thể
node scripts/stock/fa.mjs VCB --refresh             # bỏ cache, kéo lại mọi số
node scripts/stock/fa.mjs VCB --print               # in luôn fa.md
node scripts/stock/fa-report.mjs VCB                # PDF từ fa.json mới nhất → out/stocks/VCB/VCB-FA-<ngày>.pdf (+ .html)
node --test 'scripts/stock/lib/fa/*.test.mjs'       # 18 test của phần thuần (mẫu báo cáo, bảng quý/năm, CAGR kép, quý đột biến, định giá, ROE chuẩn hóa, so với nhóm, chất lượng tài sản theo quý, CANSLIM, lint)
```

Một mã chạy ~3 giây (≈ 12 GET tới VNDirect + 1 tới SSI), PDF ~1,5 giây. Chạy lại trong ngày dùng cache
`.stock-cache/vndirect/<MÃ>/` (gitignore); `--refresh` khi nguồn vừa cập nhật (VNDirect thường cập nhật bội số ngày trễ 1–2 phiên,
báo cáo quý vào cuối tháng sau quý).

Sau khi chạy, ĐỌC `fa.md` (và PDF nếu có) trước khi dùng số: soi cột ±% có hợp lý không, ROE/NIM có nhảy bất thường không, vùng định
giá có đúng phía không. Số lạ thì mở cache thô ở `.stock-cache/vndirect/<MÃ>/` đối chiếu — skill không tự sửa số của nguồn.

## 2. Agent khác đọc thế nào

- `content/stocks/<MÃ>/latest.json` → đường dẫn `fa.json`/`ta.json` mới nhất + một dòng tóm tắt; `content/stocks/index.json` liệt kê
  mọi mã đã phân tích. Trong code: `readOutput(sym, 'fa')` của `scripts/stock/lib/store.mjs`.
- Đọc `summary.text` trước (2–3 câu, mọi số trong đó là trường của json), rồi `canslim.criteria[]`, `valuation.verdict`,
  `valuation.zones[]`, `profitability`, `quarters[0]`. Mỗi số có đơn vị trong tên khoá: `…Bn` tỷ đồng, `…Pct` phần trăm (17.61 =
  17,61%), giá và biên vùng theo NGHÌN đồng (49.7 = 49.700đ, cùng đơn vị với terminal và TA), EPS/BVPS theo đồng.
- `sources[]` ghi URL + giờ kéo của từng số; `valuation.pe.vndirect` / `pb.vndirect` là số VNDirect công bố cạnh số tính lại ở giá
  đóng cửa của phiên.

## 3. Phương pháp — gọn

**Mẫu báo cáo** (`profile.template`): ngân hàng / chứng khoán / bảo hiểm / doanh nghiệp, nhận theo bộ chỉ số VNDirect trả về
(rules.templates). Bội số chính: P/B cho nhóm tài chính, P/E cho phần còn lại; cả hai luôn được tính và in.

**CANSLIM** (rules.canslim — mức "đạt" là của O'Neil, mức "cân nhắc" là vùng đệm cho Việt Nam):

| Chữ | Đo bằng | Đạt |
|---|---|---|
| C | lợi nhuận ròng quý gần nhất so với cùng kỳ (= EPS quý, cùng nền cổ phiếu trong năm), kèm tăng tốc và doanh thu | ≥ 25% |
| A | lợi nhuận ròng 4 quý, tăng trưởng KÉP 3 năm tự tính (KHÔNG dùng EPS năm: cổ tức bằng cổ phiếu làm EPS lịch sử lệch; KHÔNG dùng số "GR3YR" của VNDirect — trung bình cộng) + ROE | ≥ 25%/năm, ROE ≥ 17% |
| N | giá so với đỉnh 52 tuần (nến SSI) — sản phẩm/lãnh đạo mới thì "cần người đọc" | cách đỉnh ≤ 15% |
| S | khối lượng phiên tăng / phiên giảm trong 50 phiên; phát hành, ESOP là bằng chứng | ≥ 1,2 lần |
| L | RS 52 tuần trên terminal của kênh (cache universe của phiên) | ≥ 80 |
| I | thay đổi sở hữu khối ngoại trong 4 quý (nguồn không có dữ liệu quỹ trong nước) | ≥ +0,5 điểm % |
| M | trạng thái thị trường của market-review cùng phiên (phiên phân phối / FTD) | Xu hướng tăng xác nhận |

6/7 trở lên VÀ M đạt = "đạt CANSLIM"; 4–5 = "đạt một phần"; ít hơn = "chưa đạt".

**Định giá** (rules.valuation): P/E và P/B hằng ngày của VNDirect từ 12/2017; thống kê 1/3/5 năm (trung bình, độ lệch chuẩn, trung vị,
thấp/cao nhất kèm ngày, phân vị của hiện tại). Dải 5 năm = trung bình ± 1 độ lệch chuẩn — khi phân phối lệch (trung bình cách trung vị
> 25%, ví dụ HPG có giai đoạn lợi nhuận sụp làm P/E lên 50–250) dải là phân vị 20–80 quanh trung vị (`band.method`). Ba vùng thấp /
hợp lý / cao đổi ra giá bằng BVPS (P/B) hoặc EPS 4 quý (P/E) hiện tại. P/B hợp lý theo ROE = (ROE − g)/(r − g), r 13%, g 6%, kèm
bảng 3×3 và ROE mà P/B hiện tại hàm ý; `verdict.vsRoe` đặt P/B hiện tại cạnh P/B hợp lý đó (±10% = "gần hợp lý") vì dải 5 năm có thể
trải qua giai đoạn ROE giảm — kết luận luôn nói cả "so với lịch sử" lẫn "so với mức sinh lời". Một quý lợi nhuận đột biến trong 4 quý
tính P/E (> 1,5 × trung bình ba quý kia) sinh `pe.ttmSkew` (P/E bỏ quý đó) và một dòng cảnh báo; khi đó P/B hợp lý cũng được tính
trên ROE bỏ quý đó (`justifiedPb.normalized`) và `vsRoe` đọc vùng trên số này (vòng duyệt 2026-12-01: VCB "gần hợp lý" với ROE 4 quý
nhưng "cao" +23% khi bỏ quý 2/2026). `verdict.vsPeers` đặt P/B cạnh trung vị nhóm cùng ngày (±15% = "ngang nhóm") — rẻ so với lịch sử
chưa phải rẻ so với nhóm. Ngân hàng: `assetQuality.qoq` soi chi phí tín dụng, nợ xấu, bao phủ so với quý trước và thu nhập hoạt động
tăng mà lợi nhuận không theo (rules.assetQuality). Nhóm so sánh: danh sách cố định cho ngân hàng/chứng khoán/bảo hiểm, nhóm ICB (từ
content/review/industries.json) lấy 12 mã vốn hóa lớn nhất cho doanh nghiệp; trung vị không tính chính mã.

**Lời**: mọi chuỗi tiếng Việt trong json, md và PDF qua lint (FORBIDDEN + ROLE_FORBIDDEN của symbol-reviewer, trừ từ vựng cơ bản ở
rules.text.allow như "cho vay khách hàng"). Không "giá mục tiêu", không "nên mua/bán": vùng định giá đặt mã cạnh lịch sử của chính
nó, không phải lời gọi giá. Lint trúng thì fa.mjs thoát mã 1 (file vẫn ghi để soi), fa-report.mjs không xuất PDF.

## 4. PDF (chỉ phân tích cơ bản)

`fa-report.mjs` đọc `fa.json` (không kéo số), dựng HTML A4 tiếng Việt và in bằng chrome-headless-shell của Remotion qua DevTools
(`scripts/stock/lib/fa/pdf.mjs` — repo không có Playwright). 7–8 trang: bìa (giá, vốn hóa, P/E, P/B, ROE, NIM/biên gộp, cổ tức, hai
kết luận, đường bội số 5 năm, tóm tắt, điểm tựa / cần theo dõi) → kết quả kinh doanh (cột lợi nhuận và thu nhập theo quý, bảng năm) →
hiệu quả và chất lượng tài sản → CANSLIM → định giá (dải P/B, P/E, bảng vùng giá, bảng bội số) → P/B hợp lý theo ROE (độ nhạy theo r×g
và theo ROE, quý đột biến) + cổ tức → so sánh nhóm (trang riêng: câu so với nhóm, biểu đồ P/B theo ROE, bảng) rồi cần theo
dõi, phương pháp, nguồn, câu miễn trừ chảy tiếp. Logo và tên kênh Chứng Vịt ở bìa và chân trang.

Soát PDF bằng mắt sau mỗi thay đổi giao diện: `../video-factory/.venv/bin/python <script Quartz>` đổi từng trang ra PNG
(CGPDFDocument → CGBitmapContext, xem reference.md mục 5) rồi Read. KHÔNG dùng `swift`: máy không có Xcode CLT, lệnh đó bật hộp thoại
cài đặt lên màn hình (đã xảy ra 2026-11-30 — tắt bằng `osascript -e 'tell application "Install Command Line Developer Tools" to quit'`).

## 5. Giới hạn

- Một nguồn: VNDirect finfo (công khai). SSI fiin chặn, KBS không có route, TCBS sau Cloudflare. VNDirect không có CASA, CAR, CIR
  của ngân hàng; LDR của nguồn là cho vay / tiền gửi khách hàng (khác LDR theo quy định NHNN).
- Thu nhập hoạt động của ngân hàng theo quý chỉ dựng được từ 2024 (OPERATING_INCOME_YD); thu nhập lãi thuần có từ 2017.
- EPS từng năm không được điều chỉnh theo cổ tức bằng cổ phiếu — vì vậy chữ A dùng lợi nhuận ròng.
- Mã mới niêm yết (< 5 năm) có dải ngắn hơn; mã thua lỗ có P/E âm bị loại khỏi thống kê (P/B vẫn dùng được).
- RS (chữ L) chỉ có khi phiên đó đã có cache universe của market-review (`.review-cache/<ngày>-universe.json`); không có thì `na`.
