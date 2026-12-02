---
description: Phân tích CƠ BẢN một mã cổ phiếu như một chuyên viên phân tích — đọc TRỌN báo cáo tài chính (cân đối, kết quả kinh doanh, lưu chuyển tiền tệ từ 2008, hợp nhất, VNDirect công khai), rồi định giá bằng NHIỀU PHƯƠNG PHÁP: FCFE hai giai đoạn, FCFF theo WACC, thu nhập thặng dư (RIM), P/B hợp lý theo ROE, P/E theo ROE và tăng trưởng, trung vị nhóm, dải P/E–P/B 1/3/5 năm của chính mã — mỗi phương pháp một KHOẢNG giá trị nội tại theo mô hình, gộp thành vùng tổng hợp có trọng số theo loại doanh nghiệp, kèm "giá đang hàm ý gì" (reverse DCF / ROE hàm ý); chi phí vốn theo CAPM từng mã (lợi suất trái phiếu 10 năm + beta × phần bù rủi ro Damodaran); chất lượng lợi nhuận và bảng cân đối (DuPont 5 bước, Piotroski F, Altman Z'', Beneish M, dòng tiền so với lợi nhuận, vốn lưu động, nợ ròng/EBITDA); ngân hàng: cầu nối thu nhập (thu nhập hoạt động → chi phí → lợi nhuận trước dự phòng → dự phòng → lợi nhuận trước thuế), CIR, chi phí tín dụng, lợi suất tài sản, chi phí vốn, NIM, CAR; tiến độ kế hoạch năm. Ghi content/stocks/<MÃ>/<ngày>/fa.json (schema stock-fa/2) + fa.md, và xuất PDF phân tích cơ bản (A4, tiếng Việt). Dùng khi người dùng muốn phân tích cơ bản, định giá, P/E P/B ROE FCFE, chất lượng lợi nhuận, báo cáo PDF về một mã, hoặc khi stock-video cần phần cơ bản. KHÔNG làm video (stock-video), KHÔNG phân tích kỹ thuật (technical-analysis) và KHÔNG gọi giá mua bán hay giá mục tiêu. CANSLIM đã bỏ (người dùng 2026-12-01).
argument-hint: "<MÃ> [--date=YYYY-MM-DD] [--refresh] [--print]"
allowed-tools: Read, Write, Edit, Bash(node *), Bash(ls *), Bash(cat *), Bash(../video-factory/.venv/bin/python *)
---

Phân tích cơ bản mã: `$1`

Người dùng 2026-11-30 tạo skill ("analyze the stock … valuation the stock price base on the p/b, p/e, ROA, ROE"); 2026-12-01
nâng cấp: "Enrich the 2 skill TA and FA, make it more detail as the expert finance follow the eval the price: P/E, ROE, FCFE,
P/B, ..... (not need follow the CANSLIM)". Kế hoạch đã duyệt: https://claude.ai/artifact/JHGtNuZ8AcjRbpUv4dFFwY (bỏ CANSLIM ở mọi
nơi; giá trị mỗi cổ phiếu in bằng nghìn đồng, gọi là "giá trị nội tại theo mô hình"). Phần kỹ thuật là `technical-analysis`, video
ghép hai phần là `/stock-video`. Đầu ra là DỮ LIỆU trước (`fa.json` cho agent đọc), bản đọc sau (`fa.md`, PDF cho người).

Luật, ngưỡng và giả định (kèm nguồn và ngày) ở [rules.json](rules.json); schema, nguồn, công thức ở [reference.md](reference.md).
Đổi một con số trong rules.json là đổi điều JSON, PDF và video nói — đó là quyết định của người dùng.

## 1. Chạy

```bash
node scripts/stock/fa.mjs VCB                       # phiên đã đóng gần nhất → content/stocks/VCB/<ngày>/fa.json + fa.md
node scripts/stock/fa.mjs VCB --date=2026-12-01     # một phiên cụ thể
node scripts/stock/fa.mjs VCB --refresh             # bỏ cache, kéo lại mọi số
node scripts/stock/fa.mjs VCB --print               # in luôn fa.md
node scripts/stock/fa-report.mjs VCB [--pages]      # PDF từ fa.json mới nhất → out/stocks/VCB/VCB-FA-<ngày>.pdf (+ PNG từng trang)
ls scripts/stock/lib/fa/*.test.mjs | xargs node --test   # 30 test: bảng quý/năm, định giá lịch sử, báo cáo tài chính,
                                                    # chất lượng, ngân hàng, từng mô hình định giá so với phép tính tay, lint
```

Một mã ~5 giây (≈ 20 GET tới VNDirect + 1 tới SSI), PDF ~2 giây. Chạy lại trong ngày dùng cache `.stock-cache/vndirect/<MÃ>/`
(gitignore); `--refresh` khi nguồn vừa cập nhật.

Sau khi chạy, ĐỌC `fa.md`: tổng 4 quý của báo cáo phải bằng số của bộ chỉ số (fa.mjs in `!` khi lệch), các phương pháp lệch nhau
nhiều thì đọc `valuation.models[].assumptions` xem vì sao, một quý đột biến (`pe.ttmSkew`) hay một ngành chu kỳ (`valuation.roe.basis
= median5y`) đổi gì. Số lạ thì mở cache thô — skill không tự sửa số của nguồn.

## 2. Agent khác đọc thế nào

- `content/stocks/<MÃ>/latest.json` → `fa.json` mới nhất + tóm tắt; `content/stocks/index.json` liệt kê mọi mã. Trong code:
  `readOutput(sym, 'fa')` của `scripts/stock/lib/store.mjs`.
- Đọc `summary.text` trước, rồi `valuation.range` + `valuation.verdict.vsIntrinsic` (giá so với vùng tổng hợp), `valuation.reverse`
  (giá đang hàm ý gì), `valuation.models[]` (từng phương pháp), `quality` (doanh nghiệp) hoặc `bank` (ngân hàng), `risks`.
- Đơn vị nằm trong tên khoá: `…Bn` tỷ đồng, `…Pct` phần trăm (17.61 = 17,61%), giá và giá trị nội tại theo NGHÌN đồng (45.6 =
  45.600đ), EPS/BVPS theo đồng; khối `statements` theo tỷ đồng (`statements.unit`).

## 3. Phương pháp — gọn

**Báo cáo tài chính** (`statements`): VNDirect `/v4/financial_statements`, hợp nhất, mô hình theo mẫu (doanh nghiệp 1/2/3, ngân
hàng 101/102/103, chứng khoán 89/90/91, bảo hiểm 411/412/413), quý từ 6 năm trước, năm từ 2014; 4 quý gần nhất (TTM) = cộng dòng
tiền/kết quả, số dư của quý gần nhất. Kế hoạch năm của đại hội cổ đông: reportType ESTIMATION, mô hình 33.

**Chi phí vốn** (`valuation.costOfCapital`, rules.costOfCapital): r = lợi suất TPCP 10 năm (4,5%, giữa 11/2026) + beta điều chỉnh
(0,67·β + 0,33, kẹp 0,6–1,6) × phần bù cổ phiếu Việt Nam 8,13% (Damodaran 1/2026). Nợ: chi phí lãi vay / nợ vay, sau thuế. WACC
theo vốn hóa và nợ vay sổ sách. Tăng trưởng dài hạn 4%; giai đoạn 1 năm năm, tăng trưởng = thấp nhất của ROE × tỷ lệ tái đầu tư,
tăng trưởng lợi nhuận 3 năm và 20%.

**ROE dùng để định giá** (`valuation.roe`): thấp hơn giữa ROE hiện tại (bỏ quý đột biến nếu có) và trung vị ROE 5 năm — ngành
chu kỳ ở đỉnh (HPG 2026: 19,9% so với trung vị 11,1%) không được định giá như thể đỉnh kéo dài; EPS dùng cùng nền đó.

**Các phương pháp** (`valuation.models[]`, mỗi cái một khoảng từ lưới độ nhạy của chính nó):

| Phương pháp | Công thức | Doanh nghiệp | Ngân hàng | CK / BH |
|---|---|---|---|---|
| FCFE hai giai đoạn | FCFE chuẩn hóa = LN − (capex ròng − khấu hao + vốn lưu động tăng); giai đoạn cuối tái đầu tư g/ROE_T, ROE_T = r + 2 | 30% | — | — |
| FCFF theo WACC | EBIT lõi × (1 − t) − tái đầu tư; vốn chủ = EV − nợ ròng − lợi ích thiểu số | 25% | — | — |
| Thu nhập thặng dư | sổ sách + PV((ROE − r) × sổ sách), ROE giảm dần về r + 2 trong 10 năm | 20% | 45% | 50% |
| P/B theo ROE | (ROE − g)/(r − g) | 0% | 35% | 25% |
| P/E theo ROE và tăng trưởng | (1 − g/ROE)(1 + g)/(r − g) × EPS | 15% | 0% | 0% |
| Trung vị nhóm | trung vị (khoảng tứ phân vị) bội số chính × EPS hoặc BVPS; P/B–ROE hồi quy khi R² ≥ 0,3 | 10% | 20% | 25% |
| Dải 5 năm của chính mã | trung bình ± 1 độ lệch chuẩn (lệch thì phân vị 20–80) | bối cảnh | bối cảnh | bối cảnh |

Phương pháp không áp dụng (thua lỗ, FCFE/FCFF âm vì chu kỳ đầu tư — HPG 2026, ROE không vượt g) rơi khỏi vùng tổng hợp và ghi lý do
ở `why`; trọng số chuẩn hóa lại trên những cái còn lại. `valuation.reverse`: doanh nghiệp — tăng trưởng FCFE 5 năm mà giá hiện tại
hàm ý (FPT 1/12: +0,1%/năm); tài chính — ROE dài hạn mà P/B hàm ý.

**Chất lượng (doanh nghiệp)** (`quality`): DuPont 5 bước, Piotroski F (9 phép thử, năm gần nhất so năm trước), Altman Z'' bản thị
trường mới nổi (> 5,85 an toàn, < 4,35 rủi ro), Beneish M (> −1,78 là cờ sàng lọc, không phải kết luận), dòng tiền kinh doanh / lợi
nhuận 3 năm và 4 quý, accruals, capex/khấu hao, số ngày phải thu/tồn kho/phải trả, nợ ròng/EBITDA, EBIT/lãi vay, doanh thu so với lợi
nhuận (doanh thu giảm ≥ 10% mà lợi nhuận tăng → cờ "đọc thuyết minh").

**Ngân hàng** (`bank`): cầu nối thu nhập 4 quý (TOI → chi phí → lợi nhuận trước dự phòng → dự phòng → LNTT → thuế → LN ròng, mỗi
bước kèm ±% cùng kỳ), CIR, dự phòng / lợi nhuận trước dự phòng (và năm trước), chi phí tín dụng, lợi suất tài sản sinh lãi, chi phí
vốn, NIM tự tính, cho vay/tiền gửi, tăng trưởng tín dụng và tiền gửi, vốn chủ/tài sản, cây ROA, 8 quý TOI/PPOP/dự phòng/LN, CAR
năm. Cờ quý-so-quý của chất lượng tài sản (`assetQuality.qoq`) giữ nguyên.

**Lời**: mọi chuỗi tiếng Việt qua lint (FORBIDDEN + ROLE_FORBIDDEN của symbol-reviewer + rules.text.extraForbidden, trừ từ vựng cơ bản
ở rules.text.allow). Giá trị nội tại luôn đi kèm "theo mô hình và giả định, không phải dự báo giá"; không "giá mục tiêu", không "nên
mua/bán". Lint trúng thì fa.mjs thoát 1 (file vẫn ghi để soi), fa-report.mjs không xuất PDF.

## 4. PDF (chỉ phân tích cơ bản)

`fa-report.mjs` đọc `fa.json`, dựng HTML A4 tiếng Việt, in bằng chrome-headless-shell của Remotion qua DevTools. Tối đa 9 trang: bìa
(chỉ số chính, hai kết luận — so với lịch sử và so với vùng giá trị nội tại tổng hợp — football field nhỏ, tóm tắt, điểm tựa / cần
theo dõi) → kết quả kinh doanh (cột quý, kế hoạch năm, cổ tức) → báo cáo tài chính và dòng tiền (8 năm + 4 quý; ngân hàng: cầu nối
thu nhập, bảng 8 quý, KPI, cây ROA) → chất lượng (DuPont, Piotroski, Altman, Beneish, vốn lưu động, đòn bẩy; ngân hàng: chất lượng tài
sản) → giá trị nội tại theo phương pháp (football field, bảng, độ nhạy FCFE và RIM, câu "giá đang hàm ý") → giả định và nguồn → dải
bội số 5 năm → nhóm so sánh, cần theo dõi, phương pháp, nguồn, miễn trừ. Code trang ở `scripts/stock/lib/fa/report-*.mjs`, biểu đồ ở
`svg.mjs`.

Soát PDF bằng mắt sau mỗi thay đổi: `node scripts/stock/fa-report.mjs <MÃ> --pages` → Read từng PNG. KHÔNG gọi `swift` hay
`xcode-select` (máy không có Xcode CLT; lệnh bật hộp thoại cài đặt lên màn hình).

## 5. Giới hạn

- Một nguồn: VNDirect finfo (công khai). Không có CASA, nợ nhóm 2, xóa nợ (phần thuyết minh của API trả rỗng); CAR chỉ theo năm và
  trễ (VCB mới tới 2024).
- Kế hoạch năm có thể là của CÔNG TY MẸ trong khi số thực hiện là hợp nhất (BVH 2026: 201% sau ba quý) → `growth.plan.comparable:
  false`, không nói.
- FCFE/FCFF là mô hình chuẩn hóa trên ba năm gần nhất; doanh nghiệp đang trong chu kỳ đầu tư lớn (tái đầu tư > lợi nhuận) không có
  hai phương pháp này. Ngân hàng, chứng khoán, bảo hiểm không dùng FCFE/FCFF (dòng tiền là nguyên liệu kinh doanh của họ).
- Chi phí vốn và tăng trưởng dài hạn là GIẢ ĐỊNH: mọi giá trị nội tại đi kèm lưới độ nhạy, và rf/ERP có ngày để làm mới.
- EPS từng năm của nguồn không điều chỉnh theo cổ tức bằng cổ phiếu — tăng trưởng dùng lợi nhuận ròng.
