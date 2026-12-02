# content/stocks — phân tích từng mã, cho người và cho agent

Ghi bởi ba skill: `technical-analysis` (`node scripts/stock/ta.mjs <MÃ>`), `fundamental-analysis`
(`node scripts/stock/fa.mjs <MÃ>`, PDF `node scripts/stock/fa-report.mjs <MÃ>`) và `stock-video` (video ghép hai phần).
Đọc/ghi bằng `scripts/stock/lib/store.mjs` (`readOutput(mã, 'ta'|'fa', ngày?)`, `readLatest(mã)`).

```
content/stocks/
  index.json                      {updatedAt, symbols: {<MÃ>: {ta?: <ngày>, fa?: <ngày>}}}   — mọi mã đã phân tích
  <MÃ>/latest.json                {symbol, ta?: {date, json, md, schema, generatedAt, summary},
                                           fa?: {…cùng dạng}, video?: {<ngày>: {artifact, mp4, pdf, updatedAt}}}
  <MÃ>/<ngày>/ta.json + ta.md     schema stock-ta/2 (từ 2026-12-02; /1 trước đó) — .claude/skills/technical-analysis/reference.md
  <MÃ>/<ngày>/fa.json + fa.md     schema stock-fa/2 (từ 2026-12-02; /1 có CANSLIM) — .claude/skills/fundamental-analysis/reference.md
  <MÃ>/<ngày>/<MÃ>-FA-<ngày>.pdf  bản PDF phân tích cơ bản đã phát hành, chép từ out/stocks/<MÃ>/ (người dùng 2026-12-02: push the result pdf)
  <MÃ>/<ngày>/video.brief.md      đề bài người viết lời của stock-video (chỉ khi đã làm video)
```

- `<ngày>` là PHIÊN mà phân tích đứng ở đó (YYYY-MM-DD, phiên đã đóng). Số chi tiết hơn (quý gần nhất, ngày của P/E VNDirect)
  nằm trong từng json.
- Thiếu khoá `ta` hay `fa` = mã đó chưa được phân tích phần ấy (không phải lỗi). Một số không có ở nguồn là `null`, không bao
  giờ là 0.
- Đơn vị: giá cổ phiếu nghìn đồng đã điều chỉnh (49.7 = 49.700đ; VNINDEX là điểm); `*Percent`/`*Pct` là phần trăm (17.61 =
  17,61%); `*Bn` tỷ đồng; EPS/BVPS đồng một cổ phiếu; ngày `YYYY-MM-DD`; quý `2026-Q3`.
- Chạy lại cho một phiên CŨ không kéo `latest` lùi lại. Dữ liệu thô (SSI, VNDirect, terminal) ở `.stock-cache/` (gitignore).
- Mọi chữ tiếng Việt trong json là MÔ TẢ: không gọi mua bán, không giá mục tiêu (lint chặn trước khi ghi).
- stock-fa/2 (2026-12-02): đọc `valuation.range` + `valuation.verdict.vsIntrinsic` (giá so với vùng giá trị nội tại tổng hợp của các
  phương pháp FCFE, FCFF, RIM, P/B và P/E theo ROE, nhóm — `valuation.models[]`, nghìn đồng/cp, "theo mô hình", không phải giá mục
  tiêu) và `valuation.reverse` (giá đang hàm ý tăng trưởng hay ROE bao nhiêu) TRƯỚC; rồi `quality` (doanh nghiệp) hoặc `bank` (ngân
  hàng) và `statements` (báo cáo tài chính, tỷ đồng). stock-ta/2: `wyckoffByTf.{M,W,D}` (vùng, sự kiện, pha, `now`), `patterns`,
  `cycles`, các lớp bổ sung (ATR, thanh khoản, hồ sơ khối lượng, VWAP neo, vùng hội tụ, Weinstein, ADX, khối ngoại).
- Kết luận định giá theo lịch sử/ROE/nhóm vẫn có BA góc, đọc cả ba trước khi nói "rẻ": `valuation.verdict.zone` (so với chính lịch sử 5 năm),
  `verdict.vsRoe` (so với P/B mà ROE biện minh — có quý lợi nhuận đột biến thì đọc trên ROE chuẩn hóa, `basis: "normalized"`) và
  `verdict.vsPeers` (so với trung vị nhóm cùng ngày). VCB 30/11/2026: thấp so với lịch sử, nhưng cao so với ROE chuẩn hóa và cao hơn
  nhóm ngân hàng 46%. Ngân hàng có thêm `assetQuality.qoq` (chi phí tín dụng, nợ xấu, bao phủ so với quý trước). Chi tiết khoá và
  đơn vị: `.claude/skills/fundamental-analysis/reference.md` mục 3.
