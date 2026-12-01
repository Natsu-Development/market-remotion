---
description: Làm reel TỔNG KẾT PHIÊN (hằng ngày) cho VNINDEX (DailyReview) — trạng thái thị trường theo quy tắc phiên phân phối và FTD (O'Neil, dùng trong hệ thống Minervini) cộng ba bộ lọc đã lưu trên terminal zionle.io.vn, mỗi bộ lọc một scene (Volume spike; RS Strong; Uptrend), biến động thị trường của phiên trên ảnh FireAnt "Thống kê sàn" (số mã tăng/giảm/đứng giá và phân bổ dòng tiền), rồi GỢI Ý tối đa bốn mã có mặt ở CẢ BA bộ lọc (theo RS 1M) trên trang duyệt — từ 9/11 bản phiên KHÔNG tự soi mã nào: chỉ soi mã người dùng chọn (bấm «Chọn» trên trang hoặc nhắn trong chat) — kéo số, chụp ảnh, dựng khung, một người viết lời, chấm điểm, đăng TRANG DUYỆT (artifact) với mã gợi ý, người dùng chọn mã, soi mã đã chọn, đăng lại, rồi mới lồng tiếng và render. Dùng khi người dùng muốn bản tổng kết phiên hôm nay, review phiên, review thị trường hôm nay, trạng thái thị trường, phiên phân phối, FTD hay cổ phiếu dẫn dắt từ bộ lọc. KHÔNG dùng cho tổng kết TUẦN (đó là weekly-review — cùng luật và script, scene độ rộng % mã trên SMA200 chỉ có ở đó) hay reel theo một chủ đề, một mã, một chỉ báo (đó là market-video).
argument-hint: "[--date=YYYY-MM-DD]"
allowed-tools: Read, Write, Edit, Artifact, Agent, Bash(node *), Bash(npm run *), Bash(npx remotion *), Bash(npx tsc *), Bash(../video-factory/.venv/bin/python *), Bash(ffmpeg *), Bash(ffprobe *), Bash(ps *), Bash(ls *), Bash(cat *), Bash(open *)
---

Làm bản tổng kết PHIÊN (`--format=daily`) cho phiên đã đóng gần nhất.

Bản TUẦN là skill riêng, [`weekly-review`](../weekly-review/SKILL.md) (người dùng tách 2026-10-05: "init this weekly
skill … after remove it entirely from the daily market"). Nó dùng chung rules.json, writer.md, reference.md và
`scripts/review/` của skill này với `--format=weekly`, và chỉ nó có scene độ rộng cũ (đường % mã trên SMA200,
`breadth.mjs`); ảnh FireAnt "Biến động thị trường" (`flow`) là của bản phiên, scene 02 ngay sau hook (người dùng 2026-10-05: 'Daily; old
chart → weekly', rồi 'move it into the scene 02'). Người dùng gọi `/market-review weekly` hay hỏi tổng kết tuần thì chuyển sang skill đó.

Skill này TÁCH khỏi market-video (người dùng chốt 2026-09-29): luật riêng ở
[rules.json](rules.json), prompt người viết riêng ở [writer.md](writer.md), script riêng ở
`scripts/review/`. Nó KHÔNG đọc `src/shared/content-rules.json` hay `prompts/scene-writer.md`; chỉ dùng
chung phần máy (TTS, render, trang duyệt, chụp ảnh) qua `scripts/lib/rules.mjs` — reel của skill này mang
trường `rules` trỏ về `rules.json`, và chỉ thừa hưởng hằng số của máy (khung hình, audio, chuỗi tháng,
clip giọng). Đổi một con số trong `rules.json` là quyết định của người dùng.

Đường đi, chạy liền một mạch tới TRANG DUYỆT: **kéo số → trạng thái + fact pack → chụp ảnh (chỉ VN-Index) →
khung scene → MỘT người viết → chấm điểm → TRANG DUYỆT (artifact, kèm MÃ GỢI Ý) → người dùng CHỌN mã → soi mã đã chọn →
đăng lại cùng link → người dùng duyệt → lồng tiếng, render**. Từ 2026-11-09 bản phiên KHÔNG tự soi mã nào (người dùng: "Not
review any symbol, just suggest the symbol as the flow before and i will pick it to review, also modify the skill flow for this
step for me") — §3 "Mã gợi ý → người dùng chọn → soi". Không hỏi giữa đường (người dùng không viết brief, không duyệt brief —
cùng lựa chọn như market-video); chọn mã là việc của người dùng trên trang duyệt, không hỏi lại trong chat.

Tra cứu (file, API, công thức ảnh, đặc tả DD/FTD): [reference.md](reference.md).

## 0. Trước khi chạy

1. **Giờ.** Phiên chỉ xong sau 15:00 ICT; terminal làm mới bộ lọc sau đóng cửa (15:04 ngày 29/9/2026, lượt
   12:00 là giữa phiên). Chạy sớm hơn thì `pull.mjs` dừng ở cửa chặn độ tươi — đúng ý, đừng lách.
2. `ps -Ao command | grep "[r]emotion render"` — có render đang chạy thì đợi.
3. **Chrome.** Ảnh FireAnt chụp bằng Chrome THẬT của người dùng (như market-video): nói với họ đừng đụng
   chuột ~25 giây. Màn hình ngủ (CGSSessionScreenIsLocked = true, System Events thấy 0 cửa sổ, screencapture
   chỉ ra hình nền) thì `shots.mjs` tự đánh thức bằng phím Space như video-factory — máy không đặt mật khẩu
   (`sysadminctl -screenLock status`: off). Space rồi vẫn khoá thì là khoá thật: dừng, không gõ mật khẩu hộ ai.
   Không chụp được thì reel dùng chart VNINDEX của terminal (headless) và trang duyệt nói rõ.

## 1. Kéo số — GET, cộng ĐÚNG MỘT POST được phép

```bash
node scripts/review/pull.mjs            # phiên đã đóng gần nhất
```

- Nến ngày VNINDEX từ SSI iBoard từ 2013 (khối lượng khớp lệnh) → `content/review/vnindex.daily.json`.
  Nến hôm nay lấy trước 15:00 bị bỏ.
- **Cửa chặn độ tươi:** `GET /api/stocks/cache-info` phải sau 15:00 của phiên và trước phiên sau mở cửa;
  sai thì exit 2 kèm giờ của cache. Skill KHÔNG BAO GIỜ gọi `/stocks/recompute`.
- **Terminal không trả lời** (đo 2026-10-09: API trả 502 từ 15:03 tới 20:56, trang tĩnh vẫn mở): đừng chờ suông. `pull.mjs
  --no-screener` lấy nến SSI, `facts.mjs --format=daily --no-screener="<lý do>"` dựng pack từ chỉ số, FireAnt và máy trạng
  thái (`screener.unavailable`), `scaffold.mjs` bỏ ba bảng bộ lọc và scene soi mã (market trao lời thẳng cho kịch bản), verify báo
  WARN `review-screener`, trang duyệt nói lý do — đăng bản đó làm vòng 1. Terminal trả lời thì kéo số thật, `facts.mjs` (không cờ),
  chụp chart từng mã, soi mã, `scaffold.mjs --force`, gọi lại CÙNG người viết cho các scene mới, đăng lại cùng link.
- `GET /api/config/{id}` → CHỈ lấy `metrics_filter` (bộ lọc đã lưu). Object đó còn chứa bot token Telegram
  của người dùng: không log, không ghi.
- `POST /api/stocks/filter` — ngoại lệ duy nhất của luật "không POST" (người dùng cho phép 2026-09-29, là
  truy vấn chỉ đọc mà Screener của họ tự gửi): một lần cho toàn bộ mã, một lần cho mỗi bộ lọc đã lưu. Kết
  quả của server là chuẩn; đánh giá lại tại chỗ chỉ để đối chiếu (và đo ra `volume_vs_sma` tính theo %).
- `GET /api/analyze/<mã>` cho các mã luật chọn (từ 9/11 là mã GỢI Ý — kéo sẵn để người dùng chọn là soi được ngay).
- Ghi snapshot của phiên: `content/review/snapshots/<ngày>.json` — bản tuần so các snapshot trong tuần.

## 2. Trạng thái và fact pack

```bash
node scripts/review/facts.mjs --format=daily --print     # -> content/review-daily.facts.json
node scripts/review/backtest.mjs                         # FTD theo ngưỡng, 13 năm
node --test scripts/review/lib/market-state.test.mjs     # luật + trạng thái 29/9 đã chốt
```

Máy trạng thái ở `scripts/review/lib/market-state.mjs` (thuần, không mạng): phiên phân phối = giảm từ
`distribution.maxChangePercent` với khối lượng cao hơn phiên trước, còn hiệu lực 25 phiên hoặc tới khi giá
cao nhất vượt 5% trên đóng cửa của nó; 4 phiên = chịu áp lực, 6 = điều chỉnh; 5 = MỨC NGUY HIỂM của hệ thống người dùng (`distribution.dangerAt`, 2026-10-01 — không
phải trạng thái: reel cảnh báo, rà lại từng mã và rủi ro; check `review-state` FAIL khi market thiếu chữ "nguy hiểm"; ở mức đó
market nói câu người dùng chốt 2026-10-05, `distribution.danger.say`: "Xác suất có biến động hoặc điều chỉnh lớn, thị trường không
còn khỏe nữa." — thay câu đếm tới điều chỉnh, WARN nếu thiếu); FTD = từ ngày 4 của nỗ lực
hồi phục, tăng từ `followThrough.minChangePercent` với khối lượng cao hơn. Fact pack cố ý GỌN — chỉ số được
lên màn hình, làm tròn như khi hiện — vì check `facts` của verify chấp nhận một số khi BẤT KỲ số nào
trong pack làm tròn ra nó.

**Đọc fact pack trước khi nghĩ lời**: trạng thái đổi hôm nay chưa (`state.since`), hôm nay có phải phiên
phân phối/FTD (`session.isDistribution`/`isFtd`), `watch` (điều gì sẽ đổi trạng thái). Kịch bản mọc từ số.

## 3. Ảnh

```bash
node scripts/review/shots.mjs --format=daily        # FireAnt VNINDEX + chart FireAnt từng mã dẫn dắt + terminal VNINDEX + ảnh flow (headless) (ba scene bộ lọc là bảng vẽ, không chụp) — từ 9/11 không có mã dẫn dắt theo luật (chỉ gợi ý), nên lượt đầu chỉ chụp VN-Index; chart của mã người dùng chọn là --only=requested
node scripts/review/shots.mjs --format=daily --only=flow                  # chỉ ảnh "Biến động thị trường" của FireAnt (headless, không đụng Chrome)
node scripts/review/shots.mjs --format=daily --only=screener,leaders      # một phần
node scripts/review/shots.mjs --format=daily --only=leaders --calib-only  # chỉ hiệu chỉnh lại và đọc lại MA trên ảnh
node scripts/review/shots.mjs --format=daily --only=leaders-terminal      # chart terminal của mã — dự phòng khi Chrome bận
node scripts/review/facts.mjs --format=daily        # CHẠY LẠI sau ảnh: pack mang MA50/MA200 FireAnt đọc trên ảnh (leaders.top[i].fireant)
```

**Từ 2026-11-13 ảnh `flow` là trang "Thị trường" của FireAnt (<https://fireant.vn/thi-truong>)** — FireAnt gỡ "Thống kê sàn"
khoảng 2/11 (URL cũ mở /thi-truong), scene 02 bị bỏ từ đó tới khi người dùng hỏi 13/11 ("Why not have the scene for fireant page:
bien dong thi truong and dong tien?" → "add it to today's video for me"). `js/fireant-market.js` (headless, dark, không đụng
Chrome) đọc chữ của chính các thẻ — "Độ rộng" (HOSE/HNX/UPCOM tăng · đứng giá · giảm), "Thanh khoản" (tỷ, % so TB20), "Khối
ngoại" (mua/bán ròng), "Tác động lên VN-Index" (bốn mã mỗi phía), ô VN-Index và dấu ngày "Thứ Sáu, 13/11/2026 · cập nhật 17:11"
— rồi xếp bản sao các thẻ thành HAI THẺ chồng nhau như cũ, mỗi thẻ 1,33 (khung ảnh 1000×752 không caption): trên = Độ rộng |
Thanh khoản, Khối ngoại cả hàng dưới; dưới = Tác động lên VN-Index (`rules.shots.fireantFlow._v2`). Ảnh được nhận khi ngày trên
trang là ngày của bản và ô VN-Index bằng giá đóng cửa. Không còn biểu đồ phân bổ dòng tiền (tiền vào mã tăng/giảm) — lời không
nói tiền vào phía nào; số mã của FireAnt khác số của terminal, scene 02 chỉ dùng số trên ảnh (`flow.*`), hook bỏ nhãn số mã.
Chỉ số gần như đứng yên (|Δ| < 1 điểm) thì `flow.impact.leadShare` null — không có chuyện "một mã gánh chỉ số".
Đoạn dưới là phiên bản 1 (trang cũ, giữ để đọc lịch sử):

**Biến động thị trường (`flow`) là ảnh HEADLESS trang công khai FireAnt "Thống kê sàn"**
(<https://fireant.vn/thi-truong/thong-ke-san>, mục "Biến động theo sàn", tab HSX — không đăng nhập, không bao giờ dùng
Chrome của người dùng; người dùng 2026-10-05: 'Daily; old chart → weekly'): bánh số mã tăng/giảm/đứng giá và cột phân bổ
dòng tiền (tỷ đồng), số đọc từ chính option ECharts của hai chart (`js/fireant-flow.js`, công thức `rules.shots.fireantFlow`)
vào khối `flow` của pack. Từ 2026-10-05 tối (người dùng: "add the image of 'Tác động đến Index' on scene 02 - on beat 2")
ảnh là HAI THẺ chồng nhau, mỗi thẻ đúng 1,42 (`fireant-flow.png` 1664×2344): thẻ dòng tiền ở trên, thẻ "Top cổ phiếu tác
động" ở dưới (mã kéo / đẩy VN-Index bao nhiêu điểm, năm mã mỗi phía — đọc từ state React của component vẽ chart, nguồn
betarest `/symbols/contribute-to-index`; sidecar `js.impact`, pack `flow.impact`). FireAnt chỉ hiện phiên MỚI NHẤT (trong giờ giao dịch là số tạm): ảnh được nhận khi chỉ số ở ô Sàn
HSX bằng giá đóng cửa của phiên (±0,02) và giờ chụp nằm giữa lúc đóng cửa và phiên sau mở — lệch thì `flow.ok: false`,
scaffold bỏ scene và in `flow: dropped — <lý do>`, `review-fresh` FAIL nếu ảnh lệch phiên vẫn ở trong reel.

**Chart từng mã dẫn dắt là ảnh FireAnt nến ngày** (người dùng 2026-10-01: chart terminal có trendline phá vỡ "so
confused and annoy"), chụp trên tab VNINDEX (1D) của người dùng — `rules.shots.fireantStock.tab`, tab họ gắn MA 50
và MA 200 (một chỉ báo "MA Cross 50 200", người dùng 3/10: "open with same VNINDEX symbol to have MA50/MA200 configed
indicator"): mã được dán vào tab đó, chụp, rồi dán lại VNINDEX (`shoot.mjs --tab=VNINDEX --restore-symbol=VNINDEX`, mỗi
bước đọc lại ô mã bằng OCR; dán lại không ăn thì thử lại một lần với chờ lâu hơn — Return trước khi danh sách kết quả
tải xong là giữ mã cũ). Tab này có cả MACD: crop như ảnh VNINDEX, pane giá tới y 0,659 (khối lượng ở đáy pane). MA50/MA200 trên chart là CỦA FireAnt (người dùng:
"refer it not need self-calculation"): `fireant_ma.py` đọc giá trị trên legend và thẻ giá, đối chiếu với pixel của
đường qua hiệu chỉnh; không đọc được thì null — không bao giờ tự tính, không thay bằng EMA50 của terminal. FireAnt luôn
vẽ tới phiên MỚI NHẤT: chụp sau ngày của bản (bản 1/10 chụp ngày 3/10 có nến 2/10) thì hiệu chỉnh trên nến /analyze cộng
nến SSI các phiên sau, legend được đọc khi con trỏ đặt trên nến của bản (`--hover-back`; giá đóng cửa đọc ở đó phải bằng
của bản), và scene che các phiên sau, thẻ giá cuối và đường giá cuối chấm chấm (`maskAfterEdition`). Hiệu chỉnh che các
dòng legend nằm trong pane (chúng in số cùng màu nến) thay vì cắt pane — cắt là mất đỉnh của các nến mới nhất.

Mọi ảnh vào `public/shots/review/<ngày>/` (không bao giờ đè ảnh của Channel). Screener chụp headless sau
**cửa chặn request** của `shoot.mjs`: mọi non-GET tới zionle bị chặn trong trình duyệt, trừ
`--allow-post=/api/stocks/filter`; ảnh nào mà trang cố gọi API khác thì bị bỏ. `js/screener.js` bấm bộ lọc
đã lưu theo tên, sắp xếp giảm dần (VOL/SMA hoặc RS 1M), ẩn cột không nói tới, phóng chữ, và ghi toạ độ
từng dòng/ô vào sidecar. Chart có hiệu chỉnh (`calib_auto.py` → `calib_chart.py`) để mark rơi đúng nến —
số dư lớn là do mũi tên/trendline của terminal cùng màu nến; soát bằng khung hình, không bằng con số.

### Mã gợi ý → người dùng chọn → soi (từ 2026-11-09)

Người dùng 2026-11-09: "Not review any symbol, just suggest the symbol as the flow before and i will pick it to review, also
modify the skill flow for this step for me." Từ bản đó bản phiên KHÔNG tự soi mã nào (`rules.formats.daily.leaders.suggestOnly`,
có `since` — bản cũ dựng lại vẫn giữ mã đã soi; xoá khối đó là quay về soi theo luật):

1. Luật cũ vẫn xếp hạng — mã có mặt ở CẢ BA bộ lọc, theo RS 1M, tối đa `rules.screener.leaders.top` (4) — nhưng `facts.mjs` đưa
   chúng vào `screener.leaders.suggested[]` và để `screener.leaders.top` RỖNG (`byRule: false`): lượt đầu KHÔNG có scene leader,
   KHÔNG chụp chart từng mã, KHÔNG gọi agent `symbol-reviewer`. `facts.mjs` in `suggested, NOT reviewed …: <MÃ, …>`.
2. Lượt đầu đi thẳng tới trang duyệt: bảng «Mã cần chú ý trong các phiên tới» kết bằng câu dẫn sang kịch bản VN-Index (không
   mời "xem kỹ" mã nào — đúng nhánh "không có mã soi" của `countdownBrief`). Trang mở bằng hộp "Mã cần cân nhắc · Soi thêm mã"
   (ngay dưới dải chỉ số, như bản tuần): mã gợi ý ở đầu bảng với thẻ «gợi ý», rồi mọi mã của danh sách theo dõi; mỗi dòng một nút
   «Chọn» (lưu vào doc `requests/<ngày>` của artifact), gõ được cả mã ngoài danh sách; "Bước kế" là "Chọn mã để soi".
   Trả lời người dùng: các mã gợi ý (kèm RS 1M, % phiên) và nhắc chọn trên trang hoặc nhắn tên mã.
3. Người dùng chọn (trên trang rồi nói "tiếp", hoặc gõ tên mã trong chat — mã trong chat ghi thẳng vào file requests) → làm
   đúng mục "Soi thêm mã người dùng chọn" bên dưới: mỗi mã chọn là một scene `pick` NGAY SAU bảng shortlist, bảng đó sáng các mã
   chọn ở beat cuối và mời "Cùng mình xem kỹ …" (tối đa ba mã trong lời mời — nhiều hơn thì "Cùng mình xem kỹ từng mã ngay sau
   đây.", sáu mã đã làm TTS hỏng 6/11). Mã chọn đầu tiên mở bằng "Mã đầu tiên là …"; chỉ một mã thì "Mã đáng chú ý hôm nay là …".
4. Đăng lại CÙNG link của bản → người dùng duyệt → §8. Người dùng nói "render" mà chưa chọn mã nào = reel không có scene soi.

Bản trước 9/11 (tới 6/11) tự soi các mã ở cả ba bộ lọc theo mục dưới — phương pháp soi không đổi, giờ chỉ áp cho mã người dùng chọn.

### Danh sách tuần → mã bị loại hôm nay → soi ngay (từ 2026-11-22)

Người dùng 2026-11-22: "add another scene about the stock must be consider on the weekly review and be have any stock be excluded
by the end of the session today on the scene before the scene 04. If the stock be excluded on the consider listing also have the
review with this stock for me. Follow the listing weekly review already do in end of each week to fill this scene." — rồi chọn
"Close under THỦNG" và "Right after the list"; scene 5 (shortlist) giữ nguyên. Sau bản xem thử cùng ngày: "Move 2 new scene after
the scene soi ma, before the kich ban VN-Index", "never exclude the co phieu co ban since its price already low", "make it the
color to easy identify be excluded and sort it with the stock not be excluded (piority the stock not be excluded order first)",
"The scene soi ma become: soi ma bien dong manh trong phien hom nay". Thứ tự bản phiên: hook → flow → market → spike → shortlist
→ các mã người dùng chọn ("Soi mã biến động mạnh · <MÃ>", `formats.daily.pick`) → `weeklist` → mã bị loại hôm nay ("Soi mã bị
loại · <MÃ>") → watch → outro (`rules.formats.daily.weeklist`, `lib/weeklist.mjs`):

1. `facts.mjs` lấy danh sách "Danh sách các mã cần quan tâm trong tuần tới" của bản TUẦN gần nhất TRƯỚC phiên (pack của bản tuần:
   `content/review/archive/<tuần>-weekly.facts.json`, hoặc pack tuần đang sống — thứ Sáu vẫn theo dõi danh sách của tuần đang
   kết thúc): cùng mã, cùng nhóm, cùng giá VƯỢT / THỦNG. Mỗi phiên kể từ bản tuần đó (giá đóng cửa: dòng của phiên, cache
   universe từng phiên, rồi nến /analyze), mã đóng cửa DƯỚI THỦNG bị loại ở phiên đầu tiên đó và nằm ngoài danh sách tới bản tuần
   sau; đóng cửa trên VƯỢT là "mạnh lên". Nhóm trong `neverDrop` (Cổ phiếu cơ bản) KHÔNG BAO GIỜ bị loại: dưới THỦNG là `low`
   (chip vàng "VÙNG GIÁ THẤP"). Dòng xếp: còn trong danh sách → loại hôm nay → loại ở phiên trước (dòng bị loại tô đỏ). Pack:
   `screener.weeklist` (rows có `status` in / above / low / out / outBefore, `groups`, `reviews` = mã bị loại HÔM NAY). `facts.mjs`
   in dòng `weeklist …` (còn bao nhiêu, loại hôm nay, đã loại, mạnh lên, vùng giá thấp).
2. Mã bị loại HÔM NAY được soi như mã chọn, NGAY trong lượt đầu (không chờ người dùng): `pull.mjs --symbols=<MÃ,…> --analyze-only`
   → `facts.mjs` → `shots.mjs --only=requested` (Chrome thật — `REQUESTED` có các mã này trước) → mỗi mã một agent
   `symbol-reviewer` (song song với mã người dùng chọn nếu có; `othersAbove` xếp chúng trước mã chọn) → `facts.mjs` →
   `scaffold.mjs --force`. Scene `pick` của chúng đứng ngay sau bảng (`buildDropped`), mở bằng "Mã bị loại hôm nay là …" (trước
   kịch bản VN-Index không câu dẫn; bảng không có mã bị loại thì kết bằng "Còn VN-Index thì sao?"). Mã đó KHÔNG còn trong `screener.requested` (người dùng có chọn nó cũng chỉ soi
   một lần, ở chỗ này), nên lời mời của shortlist và thứ tự "Mã đầu tiên là …" của mã chọn không tính nó.
3. Không có bản tuần trước phiên, hay bản tuần không có danh sách: không có scene (scaffold in lý do); verify `review-weeklist`
   SKIP. Bảng lệch pack hay mã bị loại không đứng ngay sau bảng: FAIL; mã bị loại chưa có ảnh: WARN.

### Soi từng mã — agent `symbol-reviewer`

Sau ảnh (và sau khi MA50/MA200 FireAnt đã đọc được), trước scaffold — người dùng 2026-10-01: "create and design an
agent to define the method to review each symbols". Phương pháp nằm ở
[`.claude/agents/symbol-reviewer.md`](../../agents/symbol-reviewer.md): bảng kiểm O'Neil/Minervini (giá so với
MA50/MA200 **của FireAnt** — không bao giờ tự tính MA —, đỉnh/đáy 52 tuần, RS, khối lượng so TB20, đỉnh 20 phiên),
và từ `symbol-reviewer/2` (người dùng 2026-10-03: "include the price action … trendline & resistance and each price must
be noted") PRICE ACTION đọc trước khi chọn thế giá: cấu trúc đỉnh/đáy dao động, kháng cự và hỗ trợ gần nhất, trendline đang
hiệu lực, cây nến cuối (`measure` → `priceAction`); GIÁ in theo bước giá (chỉ báo MA50/MA200 và trendline in đúng số đo), mỗi giá một nhánh nhắc tới là một đường ngang trên chart (người dùng 2026-10-06, `lib/tick.mjs`, agent mục 2a); MỘT thế giá → MỘT chi tiết, mark theo giá/ngày (2 beat, tối đa 5 mark
một beat: beat 1 cấu trúc — MA50/MA200, trendline, kháng cự, hỗ trợ; beat 2 read của nến cuối), MỌI nhãn mang giá của
nó, nhánh nếu … thì không gọi giá. Từ `symbol-reviewer/3` (người dùng 2026-10-07: "add the role of holder and not holder with
action and behavior like 'Không mua đuổi' with not holder when it exhausted run, and … with holder: 'nếu dưới giá …' thì hạ tỷ
trọng & chốt lời một nửa"; hai agent thiết kế hai bảng, agent mục 6b/6c) bản soi KẾT bằng HAI VAI: người đang giữ (hạ tỷ trọng /
chốt lời một nửa / thoát hết / dời điểm cắt lỗ dưới một đường đang vẽ) và người chưa có hàng (không mua đuổi khi đã chạy cạn
sức, chờ vượt, chờ về, giải ngân nhỏ, đứng ngoài) — `measure` tính `roles` (`rolesOf`, tất định, siết lại ở mức nguy hiểm), agent
chép nguyên, validator đòi khớp; scene soi mã thêm BEAT 3 "Hành động" (plate của hai vai trên đúng đường giá) và hai câu cuối;
verify `review-roles` FAIL khi scene thiếu một trong hai câu. Đây là chỗ DUY NHẤT reel nói hành động; verdict, nhánh, nhãn vẫn mô tả.

```bash
node scripts/review/lib/symbol-review.mjs measure <ngày> <MÃ>     # số + bảng kiểm + thế giá khớp của một mã
node scripts/review/lib/symbol-review.mjs <ngày>                  # soát mọi bản soi của ngày (0 lỗi)
node scripts/review/facts.mjs --format=<format>                   # CHẠY LẠI: pack mang leaders.top[i].review
```

1. Đạo diễn chạy `measure` cho từng mã trong `screener.leaders.top` (bản phiên: 0–4 mã ở cả ba bộ lọc tới 6/11; từ 9/11 luôn
   rỗng — mã soi là `screener.requested[]`, mục dưới; rỗng thì bỏ qua bước này, `facts.mjs` in "no name in … — no leader scene"). Các mã có cùng thế giá đầu tiên (`classes[0]`):
   mã RS 1M cao hơn (gần `top[0]` hơn) giữ nó, mã sau được dặn tránh thế đó — không hai scene nào cùng một chi tiết (tới bốn mã từ 6/10).
2. MỖI mã một agent, chạy SONG SONG trong một lượt: Agent tool, `subagent_type: "symbol-reviewer"`. Prompt: ngày, mã,
   format, thế giá phải tránh nếu có. Agent ghi `content/review/symbols/<ngày>/<MÃ>.json` + `.md` và tự soát tới 0 lỗi.
3. `facts.mjs` lần nữa: pack mang `screener.leaders.top[i].review` (thế giá, chi tiết, và ĐÚNG những số bản soi trích)
   để check `facts` của verify soi được nhãn. Bản soi lỗi thì bị bỏ (facts.mjs nói ra), scaffold dùng mark mặc định;
   scaffold cũng chỉ dùng mark của bản soi khi pack mang nó. Verify `review-symbols` (WARN) nhắc mã thiếu bản soi
   hoặc còn ô chờ.

Ô MA của bảng kiểm là "pending" khi `<mã>-fireant.ma.json` chưa có hay FireAnt không hiện MA trên tab của mã —
bản soi vẫn xong, không có mark MA, và `unsupported` nói lý do.

### Soi thêm mã người dùng chọn

Từ 2026-11-09 đây là đường DUY NHẤT một mã có scene soi trong bản phiên (mục "Mã gợi ý → người dùng chọn → soi" ở trên).
Người dùng 2026-10-05: "With this skill, edit for me i can choosen and fill the symbol on the artifact to review beside existed
symbol on 3 filter". Trang duyệt có ô "Soi thêm mã": mã người dùng gõ được lưu trong db của artifact, doc `requests/<ngày>`
(`{edition, symbols, updatedAt}`). Mỗi lượt chạy (và khi người dùng nói "tiếp" sau khi thêm mã trên trang):

1. Đọc doc đó bằng ArtifactData (`get`, url của artifact CỦA CHÍNH BẢN ĐÓ — `node scripts/review/artifacts.mjs get daily <ngày>`, mỗi bản phiên một artifact từ 6/10 —, path `requests/<ngày>`; bản tuần dùng khoá riêng `<ngày>-weekly` — doc `requests/<ngày>-weekly`,
   file `content/review/requests/<ngày>-weekly.json`, `requestKey` ở `scripts/review/lib/requested.mjs` — để hai reel cùng ngày không đọc
   mã của nhau) và ghi
   `content/review/requests/<ngày>.json` = `{edition, symbols, source: "artifact db requests/<ngày>", readAt}`. Không có doc
   thì không có mã thêm. Tối đa `rules.formats.daily.screener.requested.max` (7 từ 6/11; dùng chung `rules.screener.requested.max` khi format
   không khai); mã đã là leader bị bỏ qua (đã có scene — từ 9/11 không còn leader), mã không có trong universe của phiên bị báo và bỏ.
   Mã người dùng gõ trong chat ("soi VND, CTS") ghi thẳng vào file đó, `source` = câu chat.
2. `node scripts/review/pull.mjs --symbols=<MÃ,…> --analyze-only` — chỉ GET `/api/analyze` cho các mã đó, cùng cửa chặn độ tươi.
3. `node scripts/review/facts.mjs --format=daily` → `screener.requested[]` (dòng universe, bộ lọc nó có, MA FireAnt, bản soi).
4. `node scripts/review/shots.mjs --format=daily --only=requested` — chart FireAnt từng mã như leader (Chrome thật, dặn người
   dùng đừng đụng chuột ~40 giây mỗi mã); Chrome bận thì `--only=requested-terminal` (headless).
5. Mỗi mã một agent `symbol-reviewer` (như leader, chạy song song), rồi `facts.mjs` lần nữa. Mã chọn xếp hạng SAU các leader, trong nhóm
   thì RS 1M cao trước: thế giá trùng thì mã xếp trên giữ, mã sau tránh (`othersAbove` ở `lib/symbol-review.mjs`, 2026-10-06: VCI RS 22 giữ
   far-from-high, CII RS 16 sang trend) — dặn điều đó trong prompt của agent.
6. `scaffold.mjs --format=daily --force` — scene `pick` (id `rd-<ngày>-pick-<n>`) sau scene leader cuối; mã thiếu ảnh bị bỏ và
   in lý do. `--force` dựng lại MỌI scene: gộp lại thư mục người viết (`merge.mjs --from=…`) sau đó, và người viết viết thêm
   scene pick (writer.md, mục pick).
   Mã kéo chỉ số nhiều nhất hôm nay (`flow.impact.lead`, ≥ `screener.impact.minShare` %) mà reel đang soi: KHÔNG thêm scene
   (người dùng 2026-10-05: "combine into the VIC symbol review scene … warning the trader monitor the behavior of VIC, not compare
   it with the market VNIndex") — brief của chính scene soi mã đó đòi một câu cảnh báo cuối và số điểm ở headline beat 1.
7. `npm run verify -- DailyReview` (review-picks và review-symbols soi cả pick) → trang duyệt.
8. Đăng lại trang duyệt (link của bản đó trong `content/review/artifacts.json`, giữ `capabilities: {db: {}, user: {}}` — bỏ trống trường đó khi đăng lại là giữ nguyên), rồi ghi
   `done: [<MÃ đã có scene>]` vào doc `requests/<ngày>` (ArtifactData `update`, pin `if_version` của lần `get`): ô của mã trên trang
   chuyển từ "chờ soi" sang "đã có scene". Ô "Soi thêm mã" chỉ có trên reel của market-review (`scripts/review-page.mjs`).

## 4. Khung scene và khung hình nháp

```bash
node scripts/review/scaffold.mjs --format=daily      # -> content/review-daily.json + brief/review-daily.md
npm run review-page -- DailyReview --out=out/review/draft-daily
node scripts/frame-audit.mjs DailyReview --check   # mọi khung hình: nhãn bị cắt/chồng, mark ra khỏi khung, máy giật — phải 'no defects'
```

**Câu ngưỡng phân phối** ("Chỉ cần thêm N phiên phân phối nữa là xu hướng bắt đầu chịu áp lực.", beat 3 của market — plate
bậc thang, máy đẩy vào, câu — và dòng "Thêm N phiên phân phối → …" của watch): trong xu hướng tăng xác nhận CHỈ có từ
`rules.distribution.ladderFrom` (2) phiên phân phối. Người dùng 5/11 bỏ nó khi chưa có phiên nào, rồi 9/11 (1/25): "Remove for me
the sentence: Chỉ cần thêm ba phiên phân phối nữa là xu hướng bắt đầu chịu áp lực on scene 02, just update the skill and its workflow
until the market have 2 DD, the sentence appear." Dưới ngưỡng đó market chỉ đếm và gọi tên trạng thái (2 beat), watch kết ở nhánh
tiêu cực và `review-payoff` đòi mức làm hỏng xu hướng (đáy nhịp hồi → FTD thất bại) thay cho ngưỡng phân phối (`scaffold.mjs noDd`) Bản tuần theo cùng luật từ 2026-11-15 (scene market của nó không còn beat 4 ngưỡng, kế hoạch nói đáy nhịp hồi — weekly-review §5).

Scene theo `rules.formats.daily.roles` (người dùng yêu cầu tối ưu giữ người xem 2026-09-29, theo arc
hook_payoff + đếm ngược của vox-director): hook (ngày, điểm số, lời mời — KHÔNG câu hỏi "Tiền chảy vào đâu?", người dùng 2026-10-19: "Remove: Tiền đang chảy vào đâu from the intro"; KHÔNG đọc số mã
tăng/giảm khi scene 02 là ảnh FireAnt, người dùng 2026-10-05; phiên mà FTD bị mất thì hook MỞ bằng "Thị trường đã mất phiên FTD …
và đang trong trạng thái nguy hiểm." trên nến FTD rồi mới tới phần cũ, và market nhấn FTD thất bại, thị trường rất nguy hiểm, tìm phiên
FTD mới — người dùng 2026-10-08, `rules.followThrough.lost`; ở trạng thái điều chỉnh market không đọc luật FTD mà nói
`rules.status.CORRECTION.say`, "Nguy cơ thủng đáy phiên nỗ lực phục hồi đầu tiên rất cao."; ở trạng thái NỖ LỰC PHỤC HỒI — lần đầu 2026-10-09 — market nói hôm nay là ngày mấy của nỗ lực, câu đó có đáy của nỗ lực trên chart, không đồng hồ, không đếm ngưỡng, watch "Thủng <đáy> → nỗ lực thất bại", hai vai của scene soi mã siết lại tới khi có FTD) → flow (SCENE 02, ngay sau hook — người dùng 2026-10-05: 'Daily;
old chart → weekly', rồi 'move it into the scene 02': ảnh FireAnt "Biến động thị trường" của phiên trả lời câu hỏi của hook,
beat 1 thẻ dòng tiền — biểu đồ tròn số mã tăng/giảm/đứng giá (đọc số mã thành chữ) và cột phân bổ dòng tiền cùng lúc —,
beat 2 máy lia xuống thẻ "Top cổ phiếu tác động" — mã kéo / đẩy chỉ số bao nhiêu điểm, khoanh mã dẫn đầu —, kết bằng câu dẫn sang
market; ảnh lệch phiên thì scene bị bỏ và hook đọc lại số mã) → market (bối cảnh, đồng hồ, trao lời cho các bộ lọc — câu
"Bộ lọc hôm nay bắt được gì?" mở spike khi market chạm trần chữ) → spike (bảng `movers` CẢ bộ lọc: cột tăng và cột giảm, mỗi cột tối đa 10 mã theo % thay đổi — tăng mạnh nhất / giảm sâu nhất trên đầu, khối lượng in là % so với SMA20 "KL +92%" (người dùng tối 2026-10-01), chỉ kể bảng của nó; mã sẽ soi ngay sau mà bảng có được tô và tạo hiệu ứng ở beat 3 như bảng rs/uptrend — người dùng 2026-10-06: "With the volumn spike also have the animation with this scene for me highlight the symbol must noted" —, `review-picks` soát từ `screener.scenes.spike.movers.focusSince`) → shortlist (TỪ 2026-10-19 THAY hai scene rs và uptrend dưới đây — người dùng: "combine it to one scene piority the RS strong 1M sort DESC and both existed on 2 filter. And naming this screen like Ma can chu y trong các phien toi", rồi "Remove 2 old screen about the RS strong and Uptrend": MỘT bảng "Mã cần chú ý trong các phiên tới" gồm MỌI mã RS Strong hoặc Uptrend tìm ra, mã cả hai cùng tìm ra xếp trước, mỗi nhóm theo RS 1M giảm dần, chip theo bộ lọc, mười dòng một trang, mỗi beat một trang, beat cuối sáng các mã soi ngay sau và kết bằng lời mời — `rules.formats.daily.screener.scenes.shortlist`, `scaffold.mjs buildShortlist`; rs và uptrend vẫn được xếp hạng vì tầng chọn mã soi đọc chúng) — bản tới 16/10: rs (bảng vẽ RS Strong: tối đa 10 mã
theo RS 1M giảm dần, MỘT cột, MỘT MÌNH; beat 2 tô và tạo hiệu ứng cho mã sẽ soi ngay sau — `focus`) → uptrend (bảng vẽ Uptrend
y như rs, kết bằng lời mời gọi tên mã sẽ soi — không có mã nào để soi thì câu cuối dẫn sang kịch bản VN-Index) →
leader … → #1 (TỐI ĐA BỐN mã — người dùng 2026-10-06: "I want change and allow for the at most 2 with review stock, the number i want is 4"; trước là hai. Bản phiên từ 2026-10-06 CHỈ soi mã có mặt ở CẢ BA bộ lọc, theo RS 1M — người dùng: "remove the
stock not in all 3 filter, only keep the stock on all 3 filters", chọn "All 3 filters only"; `rules.formats.daily.leaders`, có
`since` nên bản trước ngày đó giữ luật cũ: không còn tầng RS Strong ∩ Uptrend dự phòng, mã soi hôm trước được soi lại khi còn ở
cả ba, ngày không có mã nào thì không có scene leader — mã gõ ở "Soi thêm mã" vẫn có scene pick, mã chọn đầu tiên mở bằng
"Mã đầu tiên là …"; reel chỉ có MỘT scene soi mã (một leader không pick, hay một pick không leader) thì câu đầu là "Mã đáng chú
ý hôm nay là …", vì "Mã đầu tiên" hứa một mã thứ hai không tới. Luật chung `rules.screener.leaders.from` là danh sách tầng, người dùng chốt 2026-10-01: mã có mặt ở cả ba
bộ lọc trước, không đủ thì mã ở cả RS Strong lẫn Uptrend, trong một tầng xếp theo RS 1M; **#1 là RS 1M cao nhất và
chiếu sau cùng** (sửa 2026-09-30; bản 29/9 đánh số ngược, không lộ vì ba mã cùng 94), mỗi mã một chi tiết riêng) → watch ("Kịch bản VN-Index", payoff — người dùng 2026-10-05: beat 1 kịch bản tích cực, beat 2 kịch bản tiêu cực, mốc từ price action của chính chỉ số và MA50/MA200 FireAnt — `scenario` của fact pack — cộng các mốc luật; máy đứng yên ở beat 2) → outro — 10 scene, ~80 giây. Đường độ rộng cũ (% mã trên SMA200)
chỉ còn ở bản tuần, skill [`weekly-review`](../weekly-review/SKILL.md), cùng với scene `week` sau hook. Người dùng tách RS Strong và
Uptrend thành hai scene 2026-09-30 ("not union it first"): mỗi scene bảng là MỘT bộ lọc đã lưu (`rules.screener.scenes`),
giao của hai bộ lọc chỉ còn là nguồn của đếm ngược, không phải một scene — và không lên lời: không scene nào nói mã của
bộ lọc này có ở bộ lọc khác (người dùng 2026-10-05: "Not need mentioned the stock on specific filter existed on other
filter"; verify `review-overlap` FAIL).
Id mang ngày (`rd-260929-hook`) để file giọng mỗi bản tách nhau. Bản trước được chép vào
`content/review/archive/` trước khi bị thay. Mark đặt từ số: vline trên từng phiên phân phối, vòng trên nến
FTD, hline ở đáy nhịp hồi, hộp trên ba dòng được chọn và trên ô VOL/SMA / RS 1M, hline EMA50 và mũi tên ở
nến cuối của từng mã. **Nhìn khung hình từng beat** rồi mới cho người viết: nhãn chồng nhau hay rơi khỏi
khung thì sửa ở `scaffold.mjs` (không sửa JSON tay — bản sau sẽ đè).

`DailyReview` đã đăng ký trong `src/Root.tsx`. `WeeklyReview` được đăng ký ở lần scaffold đầu tiên của bản tuần
(skill weekly-review §5) — file phải có trước khi đăng ký, thiếu file là verify của MỌI reel báo `registration` FAIL.

## 5. Một người viết cho cả reel

Một agent, prompt = [writer.md](writer.md) + tên reel + thư mục ghi (`.review-cache/writer/<ngày>-<format>/`)
+ **ghi chú giọng của đạo diễn** (kết luận của phiên, số nào là nhân vật chính, scene nào dài). Agent ghi
`<id>.json` từng scene + `_script.md`. Đọc `_script.md` thành tiếng trước khi merge; nghe như bản tin thì
trả lại kèm ghi chú. Rồi soi `_script.md` bằng `/humanizer` (`.claude/skills/humanizer/SKILL.md`, 26 mẫu dấu
vết AI — dùng các mẫu không phụ thuộc ngôn ngữ; số liệu và câu người dùng đã chốt giữ nguyên) trước khi merge.

```bash
node scripts/merge.mjs content/review-daily.json --from=.review-cache/writer/<ngày>-daily
```

## 6. Chấm điểm

```bash
npm run verify -- DailyReview
```

Verify dùng luật của reel (`rules.json`) và cộng các check của skill (`scripts/review/checks.mjs`):
`review-fresh` (cache và mọi ảnh thuộc phiên, sau 15:00), `review-state` (trạng thái, FTD, số phiên phân
phối trên màn hình khớp máy trạng thái), `review-picks` (mã trên màn hình là mã được chọn, ảnh đúng mã; bảng rs/uptrend
tô đúng mã sẽ soi), `review-overlap` (không câu nào nói mã có ở bộ lọc khác, người dùng 2026-10-05), `review-outro`, `review-index` (cảnh báo khi chart chỉ số là của terminal chứ không phải FireAnt). `roles`
FAIL khi scene `market` thiếu "nếu". Tối đa 4 vòng sửa; còn FAIL thì hỏi người dùng.

## 7. Trang duyệt — điểm dừng duy nhất

Viết `out/review/daily-<ngày>/notes.json` (kết luận: trạng thái, tiền đề nào số đỡ, verify còn gì), rồi:

```bash
npm run review-page -- DailyReview                       # -> out/review/daily-<ngày>/ (mỗi bản phiên một thư mục)
node scripts/review/artifacts.mjs get daily <ngày>       # link của bản này, nếu đã đăng; exit 1 = chưa có
```

Đăng bằng tool Artifact (`file_path=out/review/daily-<ngày>/index.html`, `root`, `files` từ `files.json`,
icon `chart`). **Mỗi bản phiên MỘT artifact riêng** (người dùng 2026-10-06: "With each review daily, create another daily
file .mp4 and its artifact respective for me" — tới 5/10 mọi bản đăng đè lên một link nên trang của phiên trước mất): lần
đăng ĐẦU của một bản là artifact MỚI — không kèm `url`, không bao giờ đăng lên link của bản trước — rồi ghi link ngay
(link chỉ hiện trong kết quả của tool Artifact): `node scripts/review/artifacts.mjs set daily <ngày> --url=<link>`
(sổ `content/review/artifacts.json`; `set` từ chối link đã thuộc bản khác). Các vòng duyệt lại của CÙNG bản đăng lại link
đó (cuộc hội thoại mới thì `read` link trước rồi đăng kèm `url`); dòng `publish:` của review-page in sẵn lệnh nào đúng. Đầu
trang có link "Bản trước" về artifact của bản phiên trước. Bản tuần vẫn một link riêng (skill weekly-review). Trả lời ngắn: trạng
thái theo quy tắc, verify còn WARN gì, `unsupported`, ảnh chỉ số là FireAnt hay terminal, và lựa chọn duyệt ·
sửa · bỏ. Không lồng tiếng khi chưa có câu trả lời.

## 8. Sau khi duyệt

```bash
npm run approve -- DailyReview
node scripts/voiceover.mjs --content=content/review-daily.json --retime
../video-factory/.venv/bin/python scripts/tts_takes.py --content=content/review-daily.json --rebuild   # NGHE từng câu, giữ lượt rõ
npx tsc --noEmit && node scripts/render.mjs --id=DailyReview     # -> out/review/daily-<ngày>.mp4 (mặc định theo edition)
npm run review-page -- DailyReview --no-stills --video=out/review/daily-<ngày>.mp4   # bản xem 540×960 -> out/review/daily-<ngày>/video/
```

Mỗi bản phiên một file mp4 riêng, `out/review/daily-<ngày>.mp4` (người dùng 2026-10-06): `render.mjs` tự đặt tên theo
`edition` của reel và từ chối `--out` mang ngày của bản khác (`scripts/lib/outputs.mjs`); render lại CÙNG bản thì ghi đè
file của bản đó; lát `--frames` không kèm `--out` ra file riêng. Rồi đăng lại artifact của CHÍNH bản đó (`url` = `node
scripts/review/artifacts.mjs get daily <ngày>`) để trang mang video của bản — không bao giờ đăng trang này lên link của bản
trước.

**Cửa nghe** (người dùng 2026-10-06: "The pronounce of the number on this video is not clear … ensure it not happened
again" — bản 6/10 ra video với 1759 đọc "bảy trăm năm chín" và 0,58 của FPT bị nuốt): `tts_takes.py` nghe MỌI câu với token
chữ số bị chặn, giữ lượt mà mọi số, mã, thuật ngữ đều nghe đủ chữ, thu thêm tới 18 lượt cho câu chưa rõ, rồi dựng lại track
(`--rebuild`); `render.mjs` tự chạy bước này và TỪ CHỐI render khi `voice-heard` của verify FAIL. Câu `✗ … UNRESOLVED`
(exit 3) là giọng không đọc nổi câu đó: tách câu (tối đa hai số mỗi câu, mỗi mã đứng cạnh số của nó), `voiceover.mjs
--reassemble --only=<id> --retime` (chỉ thu câu đổi chữ), rồi chạy lại. Đừng dùng `--unheard` cho bản sẽ đăng. Báo cho
người dùng dòng `N/N sentence(s) clear` cùng trang duyệt.

Id có ngày nên không cần `--force` cho bản mới; sửa lời một scene thì `--force --only=<id>` như market-video.
Soát sau render như market-video §5 (Whisper cho FTD và các MÃ đánh vần qua `voice.letters` + `voice.letterJoin` — người dùng 2026-10-01: lời gọi mã, không tên công ty, đọc liền một cụm, không rời từng chữ; `tts_takes.py` đã chọn lượt đủ chữ, không ngắt giữa mã — và cửa nghe ở trên đã chặn lượt thiếu chữ; nghe lệch thì đổi cách đọc trong `rules.json`,
khoảng lặng, khung hai bên mốc beat). Không lồng tiếng hai reel cùng lúc (chung `.tts-cache`).

## 9. Những điều đã đo — đừng đo lại

- Cache Screener 29/9/2026: 12:00 (giữa phiên) rồi 15:04 (sau đóng cửa), 1466 mã.
- `volume_vs_sma` tính theo % (VOL/SMA hiện `+144.1%`): bộ lọc "Volume spike" (`> 1.2`) bắt cả mã chỉ trên
  trung bình 20 phiên hơn 1,2% — ba mã chọn lên reel là ba mã mạnh nhất. Giao diện ghi "Vol x SMA > 1.2"
  như bội số; đó là cấu hình của người dùng, skill không sửa.
- Trang /analyze và /screener tự `POST /api/stocks/filter` khi mở; /analyze vẫn vẽ chart đủ khi bị chặn, và
  trang nào cũng gửi beacon `POST /cdn-cgi/rum` (chặn, vô hại).
- `/analyze` với `1W`/`1M`/`4H` trả 500 — nến tuần gộp từ SSI.
- Ba mã hoà RS 1M 94 (BSR, MSR, PVT ngày 29/9): thứ tự trong ảnh có thể khác, và khi hoà điểm vắt qua hàng 3 (RS Strong
  29/9: AAS 95, PVP 95, rồi BSR/MSR/PVT cùng 94) một mã được chọn có thể nằm ở hàng 4–5 — `lib/screener-rows.mjs`
  (shots.mjs và check `review-picks`) chấp nhận miễn không có dòng LẠ điểm cao hơn đứng trên mã được chọn.
- Từ 2026-09-30: `rules.screener.scenes` có `rs` và `uptrend` (mỗi scene MỘT bộ lọc), `rules.screener.leaders.from`
  = `["rs","uptrend"]` là nguồn đếm ngược. Đổi luật xếp hạng cho phiên đã qua: `node scripts/review/pull.mjs --rebuild`
  (không mạng, xếp lại từ universe đã cache) rồi `facts.mjs`; terminal không có lịch sử nên ảnh bảng của phiên cũ không
  chụp lại được.
- Chart terminal: pane giá là y 0–0,54, trục giá từ x 0,956 (thẻ giá trendline cùng màu nến) — crop bỏ trục.
- FireAnt 29/9: "no new Chrome app window … appeared" = màn hình NGỦ, không phải Chrome hỏng (người dùng nhìn
  thấy màn hình sáng — đó là màn khoá/hình nền). Space đánh thức, chụp ngay được.
- Nút khung thời gian của FireAnt tự chọn cỡ nến và bấm interval sau đó GIỮ SỐ NẾN: `3p` rồi `D` ra 15 tháng nến
  ngày, `6p` một mình ra nến 2 giờ (và để lại tab của người dùng ở 2h — lượt sau bấm D trả về 1D). Công thức
  đúng: `--interval=D --reset-view` → ~6,5 tháng nến ngày, nến cuối sát mép phải; hiệu chỉnh 142 nến, trung vị 0,54 px.
- Scene 1 (hook) là ảnh FireAnt có GHIM (người dùng yêu cầu 29/9): beat 1 vòng quanh nến FTD, beat 2 vline
  các phiên phân phối + vòng vàng nến hôm nay; câu ghim beat 2 nói "… có ba phiên phân phối".
- **Khối lượng SSI của PHIÊN HÔM NAY là số tạm** (đo 2026-10-01): nến 30/9 kéo lúc 15:20 ngày 30/9 ghi 358,8M, hôm sau
  thành 504,6M (×1,16 so với 29/9) — phiên 30/9 từ "không phải phân phối" thành phiên phân phối thứ tư, trạng thái đổi
  sang chịu áp lực; nến 1/10 lúc 15:47 vẫn 260,3M trong khi thẻ khối lượng của FireAnt ghi 449,376M và Entrade (tổng,
  gồm thoả thuận) 629,6M. Nến cùng ngày của terminal (`/api/analyze/VNINDEX`) là bar LIVE kiểu Entrade (open/low trùng
  Entrade, 590,1M) nên không so được với lịch sử khớp lệnh của chính nó; nến ngày cũ của terminal thì trùng SSI chốt.
  Vì vậy: kết luận phân phối của phiên hôm nay phải đối chiếu cùng-cơ-sở (FireAnt khớp lệnh hôm nay vs SSI chốt hôm qua,
  hoặc Entrade tổng vs Entrade tổng), `session.volumeRatio` của pack KHÔNG lên màn hình, lời chỉ nói "khối lượng thấp/cao
  hơn phiên trước" khi hai cơ sở cùng nói vậy, và trước `approve` chạy lại `pull.mjs` + `facts.mjs` để lấy số chốt.
- **ĐÁY SSI của phiên hôm nay cũng là số tạm** (đo 2026-10-15): nến 15/10 kéo lúc 20:36 ghi đáy 1690,56, trong khi FireAnt
  (legend L) và Entrade cùng ghi 1694,77; trước đó đáy tạm 8/10 là 1726,00 (chốt 1737,95), 14/10 là 1699,23 (chốt 1700,74).
  Đáy quyết định đáy điều chỉnh / đáy nỗ lực và mốc của `watch`, nên đối chiếu đáy hôm nay với FireAnt và Entrade
  (`services.entrade.com.vn/chart-api/v2/ohlcs/index`); lệch thì đặt đáy hai nguồn kia vào nến hôm nay của
  `content/review/vnindex.daily.json`, ghi nguồn ở `sameDayLow` của file meta, rồi `facts.mjs`. `pull.mjs` lúc kéo lại trước
  `approve` ghi đè nến đó: đặt lại nếu SSI vẫn tạm.
