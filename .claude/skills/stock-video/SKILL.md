---
description: Làm reel dọc về MỘT mã cổ phiếu, ghép KỸ THUẬT (skill technical-analysis — price action và Wyckoff trên ba khung tháng/tuần/ngày) với CƠ BẢN (skill fundamental-analysis — báo cáo tài chính, chất lượng lợi nhuận, giá trị nội tại nhiều phương pháp FCFE/FCFF/RIM/P/B/P/E so với chính lịch sử 5 năm và nhóm ngành), kèm file PDF phân tích cơ bản của mã — kéo số, chụp ba ảnh FireAnt (M/W/D) trên Chrome thật, dựng khung scene có mark, MỘT người viết lời, chấm điểm, TRANG DUYỆT (artifact), rồi lồng tiếng, nghe từng câu và render. Dùng khi người dùng muốn video phân tích một mã ("làm video VCB kỹ thuật và cơ bản", "review mã FPT cả TA lẫn FA", "phân tích HPG thành video"), hoặc cần PDF cơ bản của một mã. KHÔNG dùng cho tổng kết phiên/tuần (market-review, weekly-review) hay reel theo chủ đề chỉ số (market-video).
argument-hint: "<MÃ> [--date=YYYY-MM-DD] [--no-video] [--pdf-only]"
allowed-tools: Read, Write, Edit, Artifact, Agent, Bash(node *), Bash(npm run *), Bash(npx remotion *), Bash(npx tsc *), Bash(../video-factory/.venv/bin/python *), Bash(ffmpeg *), Bash(ffprobe *), Bash(ps *), Bash(ls *), Bash(cat *), Bash(open *)
---

Làm reel kỹ thuật & cơ bản cho mã: `$1`

Người dùng 2026-11-30: "Build for me the skill to analyze the stock base on the wickoff, price-action, ... with mutiple
time-range" (→ `technical-analysis`), "Build for me the skill to analyze the stock basa on the CANSLIM, valuation the stock
price base on the p/b, p/e, ROA, ROE" (→ `fundamental-analysis`), "After done 2 skills above, combine it together to make the
video with the stock: VCB (TA & FA) and make the PDF file about the VCB stock (only FA)", và "i can use this pipeline on the
future to make a video or make the data access for the agent reading and working". Skill này là phần GHÉP: nó không tự
phân tích — số kỹ thuật là của `ta.json`, số cơ bản là của `fa.json`, MA50/MA200 trên ảnh là của FireAnt.

Đường đi, chạy liền một mạch tới TRANG DUYỆT (như market-review, không hỏi giữa đường): **TA → FA (+ PDF) → ảnh FireAnt
M/W/D → khung scene → MỘT người viết → humanizer → verify + frame-audit → trang duyệt (artifact) → người dùng duyệt →
lồng tiếng → nghe từng câu → render → đăng lại trang kèm video**.

## 0. Trước khi chạy

1. Phiên đã đóng (sau 15:00 ICT) — `ta.mjs` chỉ lấy nến đã xong; FA của VNDirect cập nhật P/E, P/B theo ngày (có khi trễ
   một phiên — `fa.json` ghi ngày của từng số).
2. `ps -Ao command | grep "[r]emotion render"` — có render đang chạy thì đợi.
3. **Chrome** (bước 3): ảnh FireAnt chụp bằng Chrome THẬT của người dùng. Báo "Chrome busy" cho các phiên khác đang dùng
   chung Chrome (ListAgents: remotion-market-*, vox-video-economics-*), chụp xong báo "Chrome free". Nói người dùng đừng
   đụng chuột ~2 phút.
4. **Giọng** (bước 8): `python3 ~/Documents/vox-video-economics/core/qa/gpulock.py status` và `.tts-cache/LANE.lock` — GPU
   dùng chung với các phiên vox; chạy chuỗi giọng qua `gpulock.py run --who "remotion-market stock-video" -- <lệnh>`.

## 1. Kỹ thuật — skill `technical-analysis`

```bash
node scripts/stock/ta.mjs <MÃ> [--date=YYYY-MM-DD]      # -> content/stocks/<MÃ>/<ngày>/ta.json + ta.md
```

Đọc `ta.md` trước khi đi tiếp: xu hướng ba khung, Wyckoff (sơ đồ, pha, sự kiện, điều phủ định), mốc giá liên khung, kịch
bản nếu … thì. Phương pháp và schema: [../technical-analysis/SKILL.md](../technical-analysis/SKILL.md).

## 2. Cơ bản — skill `fundamental-analysis` (+ PDF)

```bash
node scripts/stock/fa.mjs <MÃ> [--date=YYYY-MM-DD]          # -> content/stocks/<MÃ>/<ngày>/fa.json + fa.md
node scripts/stock/fa-report.mjs <MÃ> [--date=YYYY-MM-DD]   # -> out/stocks/<MÃ>/<MÃ>-FA-<ngày>.pdf (chỉ phân tích cơ bản)
```

Phương pháp (báo cáo tài chính, chất lượng, các mô hình định giá, ngưỡng, giả định), nguồn VNDirect và schema: [../fundamental-analysis/SKILL.md](../fundamental-analysis/SKILL.md).
Người dùng chỉ cần PDF (`--pdf-only`) thì dừng ở đây.

## 3. Ảnh FireAnt — ba khung

```bash
node scripts/stock/shots.mjs <MÃ> [--date=YYYY-MM-DD]       # tháng, tuần, ngày -> public/shots/stocks/<mã>/<ngày>/
```

Công thức ảnh là của mã dẫn dắt bên market-review (`rules.shots.fireantStock`): mã dán vào tab VNINDEX của người dùng (tab
có MA 50/MA 200), bấm khung M / W / D, reset view, chụp, dán lại VNINDEX. Mỗi ảnh được hiệu chỉnh trên nến SSI cùng khung
(`calib_auto.py`, sai số trung vị ~0,5 px đo 30/11) và đọc MA50/MA200 của FireAnt trên ảnh (`fireant_ma.py`) — không bao giờ
tự tính MA cho nhãn. Đo VCB 30/11: MA ngày 55,16/58,76 trùng SMA50/SMA200 của terminal. ĐỌC ba ảnh trước khi đi tiếp.

## 4. Khung scene

```bash
node scripts/stock/scaffold.mjs <MÃ> [--date=YYYY-MM-DD] [--fresh]
```

Ghi `content/stock-video.json` (composition `StockVideo`, đăng ký ở `src/Root.tsx`), `content/stock-video.facts.json`
(mọi số được lên màn hình, làm tròn như khi hiện) và `content/stocks/<MÃ>/<ngày>/video.brief.md`. `--out=<file>` dựng một mã thứ hai
vào file nháp (fact pack cạnh nó) khi `StockVideo` đang giữ mã khác; `merge-narration.mjs --content=<file>` gộp lời vào đó.

**stock-video/2 (2026-12-02)** — người dùng 1/12: "I want the TA must follow the wickoff, potential pattern, periodic, price action
with each time-range and draw and describe about it on the chart like: SC, AR, .... all the word and phase relate and the chart must
have overview about the wickoff all phase, in-present it on what phase … Build the video for TA & FA, pdf for FA only", và FA "not
need follow the CANSLIM". Mười hai scene, thứ tự trong `rules.json` (`arc.roles`):
hook (ảnh tuần, mũi tên từ đỉnh 52 tuần) → **wyckoff** (panel `wyckoff`: cả chu kỳ tích lũy → tăng → phân phối → giảm với pha A–E
và tên mọi sự kiện, vị trí của mã sáng trên từng khung) → month (ảnh tháng: MA50 tháng, rồi vùng Wyckoff tháng, vạch "Pha X",
sự kiện ghi tên viết tắt + giá, ô "Hiện tại") → week (ảnh tuần: vùng, creek/ice, vạch pha, mọi sự kiện, "SC?" khi cao trào chưa có
AR, mốc phủ định) → day (ảnh ngày: price action, beat cuối là Wyckoff khung ngày) → **patterns** (mẫu hình đã qua kiểm định 3 năm
trên ảnh của khung có mẫu: điểm, mốc xác nhận, mốc vô hiệu — không mục tiêu; vạch các đáy lớn và chu kỳ thời gian) → earnings
(đường lợi nhuận quý + so cùng kỳ; doanh thu giảm mà lợi nhuận tăng thì beat riêng) → **bridge** (panel `waterfall`: doanh nghiệp
lợi nhuận → FCFE chuẩn hóa; ngân hàng thu nhập hoạt động → lợi nhuận trước dự phòng → dự phòng → LNTT) → **quality** (panel
`scorecard`: Piotroski/Altman/Beneish/dòng tiền/nợ ròng/ROE bền vững, hoặc CIR/dự phòng/chi phí tín dụng/nợ xấu/bao phủ/NIM/CAR)
→ **valuation** (panel `football`: khoảng giá trị nội tại theo từng phương pháp, dải 5 năm của chính mã, vùng tổng hợp, giá) →
scenario (ảnh ngày: hai mốc nếu … thì + hai vai) → outro.

**Hai vai** ở scenario: mã đang nằm trong nhóm «Cổ phiếu cơ bản» của danh sách tuần gần nhất (pack bản phiên,
`screener.weeklist`) dùng vai của nhóm đó (người dùng 22/11 — "gom dần từng phần khi giá đã về vùng định giá thấp"; vùng định
giá thấp giờ là con số của FA); mã khác dùng `rolesOf` của phương pháp soi mã. Ảnh M/W/D và panel FA KHÔNG có chữ đè lên nến:
nhãn đi qua `plate-room.mjs` như market-review. Soát mắt bằng trang duyệt, và `node scripts/frame-audit.mjs StockVideo --check`.

**Một bản đồ mốc cho cả reel** (vòng duyệt lại VCB 1/12 — đạo diễn và người xem lần đầu cùng bắt lỗi này: năm mốc giá
phía trên trong 70 giây, ngày vẽ "Kháng cự 53,10" còn kịch bản nói "vượt kháng cự gần" là 51,20). Scaffold giờ:
- scene ngày vẽ kháng cự / hỗ trợ của CHÍNH các nhánh kịch bản (`mtf.scenarios`, mọi khung) khi ảnh ngày thấy chúng
  ("Kháng cự gần · 51,20"), chỉ rơi về mốc riêng của khung ngày khi không thấy;
- nhãn nhánh không có "→ mốc kế" (mũi tên tới một giá đọc như giá mục tiêu, mốc kế không được vẽ hay nói): "Vượt 51,20 · mới là
  hồi", "Đảo chiều đầu tiên · 54,70", "Thủng 48,95 · giảm tiếp";
- vai người chưa có hàng của nhóm cơ bản là chữ ĐỨNG RIÊNG (không nằm trên đường thủng — trên đó nó đọc như "mua ở 48,95");
- Wyckoff trên chart in TÊN VIẾT TẮT + giá (SC · 43,06, BC · 78,15) và vạch "Pha A…E" — người dùng 1/12 muốn thấy đúng các chữ đó
  trên chart (bản 30/11 in tên tiếng Việt theo người xem lần đầu); LỜI nói nghĩa tiếng Việt của sự kiện, headline ngắn ("Hiện tại:
  pha E", "Sai khi vượt 66,47");
- lợi nhuận: nhãn "Quý 2/2026 · đột biến" trên quý làm lệch 4 quý (`valuation.pe.ttmSkew`), beat "Thu nhập hoạt động +40,9% /
  Chi phí dự phòng tăng mạnh" khi `assetQuality.qoq` của FA bật cờ (ngân hàng) hay doanh thu bỏ xa lợi nhuận (mã khác);
- định giá: P/B hợp lý theo ROE là con số FA dùng cho kết luận (`verdict.vsRoe.pbJustifiedUsed` — bỏ quý đột biến khi có),
  không bao giờ in một "giá hợp lý" đơn lẻ trong headline;
- sức khỏe tài chính (thay CANSLIM): beat đầu "Sức khỏe: x/y chỉ tiêu tốt", rồi MỘT điểm tựa và MỘT điểm cần theo dõi; badge của
  dòng 1–3 ký tự (F, Z, M, 3N, 4Q, NỢ, ROE · CIR, DP, TD, NX, BP, NIM, CAR);
- giá trị nội tại: headline nói giá nằm trong/dưới/trên vùng tổng hợp và khoảng cách % tới điểm giữa — không in một mức giá hợp lý.
Panel `lines` của reel này (trục 'year'/'quarter') lấy khung ảnh 1000×752, chữ cỡ điện thoại, vạch trục tròn (1,5 / 2 / 2,5),
nhãn mức ở đầu phải tránh đường dữ liệu, chip giá trị cuối chỉ hiện khi đường đã vẽ xong; đường độ rộng của bản tuần ('day')
giữ nguyên như người dùng đã duyệt.

Panel `scorecard` và `lines` (với `refs`, `band`, `unit: 'ratio'`, `xAxis: 'year'|'quarter'`) là panel VẼ — người dùng bỏ các
panel vẽ ngày 6/10 vì "đã có ảnh FireAnt"; chu kỳ Wyckoff tổng quát, cầu nối thu nhập/dòng tiền, bảng sức khỏe và football field
không có trang FireAnt nào (panel `wyckoff`, `waterfall`, `scorecard`, `football`), nên chúng
được vẽ từ số của VNDirect (như đường độ rộng của bản tuần). Trang duyệt nói rõ scene nào vẽ.

## 5. MỘT người viết

Một agent duy nhất viết lời cho cả reel theo [writer.md](writer.md) (giọng và luật cứng của market-review/writer.md, cộng
luật riêng: Wyckoff nói nghĩa, mẫu hình không mục tiêu, sức khỏe tài chính nói bằng lời đời thường, giá trị nội tại là mô tả, kịch bản có "nếu", hai vai đúng chữ). Nó ghi
`.stock-cache/writer/<mã>-<ngày>/narration.json`, rồi:

```bash
node scripts/stock/merge-narration.mjs <MÃ>       # lời + atSentence vào content/stock-video.json; scene đổi lời mất audio cũ
```

Đạo diễn đọc to cả reel, soát bằng `/humanizer` (giữ số, thuật ngữ, câu của người dùng), sửa thẳng trong file JSON của
người viết rồi merge lại.

## 6. Chấm điểm

```bash
npx tsc --noEmit
node scripts/verify.mjs StockVideo          # 0 FAIL mới đi tiếp; WARN thì đọc từng dòng
node scripts/frame-audit.mjs StockVideo --check
```

## 7. Trang duyệt → artifact

```bash
npm run review-page -- StockVideo --out=out/stocks/<MÃ>/review-<ngày> --attach=out/stocks/<MÃ>/<MÃ>-FA-<ngày>.pdf
```

Ghi chú của đạo diễn (`_summary`, `_conclusion`) vào `out/stocks/<MÃ>/review-<ngày>/notes.json` trước khi chạy lệnh trên (định
dạng ở đầu `scripts/review-page.mjs`). `--attach` chép PDF vào `files/` của trang, liệt kê trong `files.json` và đặt link
"Tệp kèm" ở đầu trang (≤ 15 MB một tệp). Đăng `out/stocks/<MÃ>/review-<ngày>/index.html` bằng tool Artifact (cùng cách
market-review: `root` + `files` từ `files.json`); mỗi mã mỗi phiên MỘT artifact, ghi link bằng `setVideo(mã, ngày, {artifact})`
của `scripts/stock/lib/store.mjs` (khoá `video.<ngày>` trong `content/stocks/<MÃ>/latest.json`) — vòng duyệt sau của cùng bản
đăng lại link đó. Dừng cho người dùng duyệt — trừ khi họ đã nói "render" / "làm video".

`content/stock-video.json` giữ MỘT bản (mã + phiên) mỗi lúc. Làm mã thứ hai khi bản trước chưa xong: `scaffold.mjs <MÃ>
--out=content/stocks/<MÃ>/<ngày>/stock-video.json` (verify nhận đường dẫn đó), rồi chép vào `content/stock-video.json` khi tới
lượt giọng và render. Trước khi đè, chép bản cũ sang `content/stocks/<MÃ cũ>/<ngày>/stock-video.json` để dựng lại được.

## 8. Lồng tiếng, nghe, render

```bash
npm run approve -- StockVideo
G="python3 $HOME/Documents/vox-video-economics/core/qa/gpulock.py run --who remotion-market-stock-video --"
$G node scripts/voiceover.mjs --content=content/stock-video.json --retime
$G ../video-factory/.venv/bin/python scripts/tts_takes.py --content=content/stock-video.json --rebuild   # NGHE từng câu
node scripts/render.mjs --id=StockVideo           # -> out/stocks/<MÃ>/<mã>-<ngày>.mp4 (scripts/lib/outputs.mjs)
npm run review-page -- StockVideo --no-stills --video=out/stocks/<MÃ>/<mã>-<ngày>.mp4 --out=out/stocks/<MÃ>/review-<ngày> --attach=out/stocks/<MÃ>/<MÃ>-FA-<ngày>.pdf
```

GPU dùng chung với các phiên vox: mọi bước giọng đi qua `gpulock.py run` (nó tự chờ người đang giữ, xếp hàng). Render chạy
ngoài khoá.
Hàng chờ có thể DÀI (1/12 07:41: chín việc vox xếp trước, có việc chờ từ 06:34): xem `gpulock.py status`, cứ để việc của mình
xếp hàng — không chen lên khi người dùng chưa bảo (chen là LANE.lock + `GPULOCK_NO_LANE=1` + hỏi người đang giữ dừng ở điểm lưu).
Đừng chạy `scaffold.mjs`/`merge-narration.mjs` trong lúc giọng ĐANG chạy: voiceover ghi lại `content/stock-video.json` khi xong
và đè lên thay đổi của bạn (lúc việc còn đang xếp hàng thì được). `merge-narration` luôn hạ status về `enriched` → `npm run
approve -- StockVideo` lại trước khi render.

**Duyệt lại sau render** (người dùng 30/11: "Re-eval it … ensure everything working correctly"): một agent đạo diễn (PDF trước,
rồi video — số, mạch, mốc, mark) và một agent "người xem lần đầu" (chỉ khung hình + lời, không đọc ta/fa), chỉ đọc, có hạn
giờ; MỘT vòng sửa: scaffold/FA cho lỗi của bộ sinh, lời cho lỗi của bản này, rồi giọng (chỉ câu đổi chữ), nghe, render, đăng
lại cùng link.

Cửa nghe như market-review §8: không render khi còn câu chưa nghe đủ chữ; câu `UNRESOLVED` sau 18 lượt thì tách câu rồi
`voiceover.mjs --reassemble --only=<id> --retime`. Không `--unheard` cho bản sẽ đăng. Thuật ngữ mới của reel này (P/B, P/E,
ROE, Wyckoff, FCFE, FCFF, WACC, Piotroski, Altman, Beneish, CIR, CAR) nằm trong `voice.lexicon` của rules.json — đọc lệch thì sửa cách đọc ở đó, không sửa lời.
Rồi đăng lại CÙNG artifact. Đưa lên Facebook là skill `publish-video` (`/publish-video StockVideo`).

## Trang tổng quan bộ skill

Người dùng 1/12: "all the change and the skill be update to its artifact to review: flow, result of it". Quy trình, ba skill,
kết quả, vòng duyệt lại và mọi file đổi nằm ở MỘT artifact: https://claude.ai/artifact/Ugiw2xZmneboAgTfrDXV8Z (bản nguồn ở
`out/stocks/pipeline-review/index.html` + `img/`). Đổi skill, script hay luật của bộ này thì sửa trang đó và đăng lại CÙNG link
(từ phiên khác: Artifact `read` link đó trước, rồi `publish` với `url`). Trang duyệt của từng mã trỏ về nó bằng
`npm run review-page -- … "--link=Toàn bộ quy trình, kết quả và mọi thay đổi của bộ skill ↗|<link>"`.

## Dữ liệu cho agent khác

Mọi phân tích nằm ở `content/stocks/<MÃ>/latest.json` (đường dẫn tới `ta.json`/`fa.json` mới nhất + tóm tắt một dòng) và
`content/stocks/index.json` (mọi mã đã phân tích). Schema `stock-ta/2` và `stock-fa/2` (từ 2026-12-02; bản /1 của 30/11 có CANSLIM) ở reference.md của hai skill kia.
Đọc bằng `scripts/stock/lib/store.mjs` (`readOutput(mã, 'ta'|'fa', ngày?)`).
