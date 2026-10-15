title: Hệ thống Minervini · Phần 2 · Bộ lọc cổ phiếu
name: filter
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini" (nhánh trading-system), phần 2/6. Làm lại toàn bộ 2026-10-15, người dùng: "Revamp all the
# scene of part 2, don't follow 3 parts and just combine all of it into 1 video, make it focus to the rule of filter the
# power stock and with a hook attractive, get 2 example on the end of the video (not the start)". Bản 14/10 ghép ba phần
# cũ thành ba "Bước" (SHB, MSB, PET rải từ đầu tới cuối); bản này là MỘT mạch: hook → các quy tắc lọc → kết quả → hai ví
# dụ ở cuối.
# Arc `hook_payoff`: hook (thị trường giảm mà vẫn có mã tăng: lời hứa) → bốn scene quy tắc, mỗi scene một nhóm điều
# kiện và số mã còn lại sau nó trong 126 mã thanh khoản trên 10 tỷ một phiên (`funnel`: 126 → 19 → 15 → 15) → bảng kết
# quả (5 mã qua đủ 7/7 VÀ tăng giá suốt nhịp điều chỉnh 19/5 → 28/7, `power`) → ví dụ 1 PET (mã dẫn dắt) → ví dụ 2 MSB
# (đi lần lượt bảy điều kiện) → nguyên tắc (lọc xong mới là danh sách theo dõi; điểm mua ở phần 3, phần 4) → outro.
# Chart dạy quy tắc là SHB hai năm (đủ bốn giai đoạn, hôm nay trượt cả bảy điều kiện: `shb.pass` 0): nó là hình minh
# hoạ của quy tắc, không phải ví dụ — lời gọi tên SHB ở scene giai đoạn, sau đó nói "chart này"; không kể chuyện SHB
# (không +135,5%, không đỉnh 19,17). Hai ví dụ chỉ xuất hiện ở cuối. Không khuyến nghị mã nào: PET và MSB "vào danh sách
# theo dõi", không "nên mua".
# Số: content/filter.system.json — `funnel`, `power`, `pet`, `shb`, `stages`, `template.msb`, `template.rules`,
# `leaders.vnindex`, `leaders.pet`, `tickers`. Ảnh: public/shots/system/filter/ (SHB, VN-Index, PET, MSB; FPT không dùng nữa).
# Ghi chú giọng cho người viết: 13 scene, thân bài ~110 giây; hook câu đầu ≤ 10 chữ; scene quy tắc nói quy tắc trước rồi
# mới chỉ vào chart; mỗi scene tối đa hai con số đọc ra lời — ngưỡng của quy tắc (30%, 25%, 70) được đọc vì chúng LÀ quy
# tắc, số đếm còn lại để nhãn gánh; chữ của nghề (giai đoạn 2, xu hướng tăng, tích luỹ, đỉnh/đáy 52 tuần, dẫn dắt, điều
# chỉnh, nền giá, pivot); không khuôn "X, còn Y" ở câu mở; câu outro là của phần 1, giữ nguyên.

## hook · image
src: public/shots/system/filter/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Lời hứa trong ba giây: thị trường giảm mà vẫn có mã tăng. VN-Index từ đỉnh 1933,11 (19/5/2026) về đáy 1651,2 (28/7): −14,58%
(`leaders.vnindex.highToLowPercent`); cùng quãng đó 20 trên 126 mã thanh khoản cao vẫn tăng giá (`power.risers`,
`funnel.stocks`). Câu cuối hứa: phần này là các điều kiện lọc ra những mã như vậy. Beat 0: mũi tên đỏ đỉnh → đáy, máy đẩy
vào (không cảnh toàn đầu). Beat 1: hộp quãng điều chỉnh, nhãn "20/126 mã vẫn tăng giá". Beat 2: máy lùi ra cả chart.
Headline beat 0 đã mang nghịch lý. Eyebrow do series.json đặt ("Tăng ngược thị trường").

## concept · image
src: public/shots/system/filter/shb-daily.png
source: fireant.vn
caption: SHB · NẾN NGÀY 10/2024 → 10/2026 · MA50 (XANH) · MA200 (CAM)
Quy tắc nền: cổ phiếu nào cũng đi qua bốn giai đoạn — tích luỹ, xu hướng tăng, tạo đỉnh, xu hướng giảm — chart hai năm
của SHB có đủ cả bốn. Minervini chỉ mua ở giai đoạn 2; bảy điều kiện Trend Template là cách nhận ra nó bằng số. Beat 0:
bốn hộp giai đoạn trên cảnh toàn. Beat 1: đẩy vào hộp giai đoạn 2, nhãn "Chỉ mua ở giai đoạn 2". Không đọc số của SHB.

## concept · image
src: public/shots/system/filter/shb-daily.png
source: fireant.vn
Nhóm 1 · xu hướng (điều kiện 1–4): giá trên MA200, MA200 đi lên ít nhất một tháng (tốt nhất 4–5 tháng,
`template.rules`), MA50 trên MA200, giá trên MA50. Trên chart: đoạn giai đoạn 2 đúng hình đó, đoạn giai đoạn 4 ngược lại.
Chạy trên 126 mã: riêng điều kiện 1 đã loại 81 (`funnel.cutByFirst`, còn 45), qua đủ bốn còn 19 (`funnel.trendLeft`).
Beat 0: nhãn MA50/MA200 trên hai đường. Beat 1: "Giá > MA50 > MA200" ở giai đoạn 2, "Giá < MA50 < MA200" ở giai đoạn 4, độ
dốc MA200. Beat 2: nhãn "126 mã → 19 mã".

## concept · image
src: public/shots/system/filter/shb-daily.png
source: fireant.vn
Nhóm 2 · vị trí giá trong 52 tuần (điều kiện 5–6): cao hơn đáy 52 tuần ít nhất 30%, cách đỉnh 52 tuần không quá 25%
(`template.rules`) — mã mạnh đi sát đỉnh. Chart này hôm nay trượt cả hai: cách đỉnh 18,18 (9/10/2025) 40,59%, chỉ trên
đáy 10,65 (6/10/2026) 1,41% (`shb`). Còn 15 mã (`funnel.rangeLeft`). Beat 0: hai đường đỉnh và đáy 52 tuần. Beat 1: mũi tên
từ đỉnh xuống giá hiện tại, nhãn hai khoảng cách kèm ngưỡng. Beat 2: nhãn "19 mã → 15 mã".

## concept · image
src: public/shots/system/filter/shb-daily.png
source: fireant.vn
Nhóm 3 · sức mạnh (điều kiện 7): RS — sức mạnh giá tương đối, điểm xếp hạng mức tăng giá một năm so với mọi mã khác (thang
tới 99). Minervini đòi từ 70, mã dẫn dắt thường 80–90 trở lên (`template.rules.rsMin`, `rsLeaders`). SHB hôm nay RS 52W 25
(`shb.rs52w`). Mười lăm mã còn lại đều từ 88 tới 99 (`funnel.passersRsMin`, `passersRsMax`), nên RS không loại thêm mã
nào. Beat 0: vòng tròn nến cuối, nhãn "RS 52W 25 · cần ≥ 70". Beat 1: nhãn ngưỡng. Beat 2: nhãn "15 mã còn lại · RS 88–99".

## evidence · image
source: zionle.io.vn
caption: QUA ĐỦ 7/7 · VẪN TĂNG GIÁ 19/5 → 28/7 KHI VN-INDEX −14,58%
Panel là bảng `board` (src/scenes/FilterBoard.tsx, bảng bộ lọc của market-review): enrich chỉ nhận image|outro nên dòng
H2 ghi image; content/filter.json dựng bảng từ `power.rows`. Kết quả: bảy điều kiện để lại 15/126 mã (`funnel.rsLeft`); phép thử cuối là nhịp điều chỉnh của hook — trong 15 mã đó,
5 mã vẫn tăng giá từ phiên đỉnh 19/5 tới phiên đáy 28/7 của VN-Index (`power`): PET, HHP, ABB, DHC, MSB (bảng theo RS 52W).
Hai ví dụ: PET và MSB. Beat 0: các dòng vào bảng. Beat 1: PET và MSB sáng lên, các dòng khác mờ, nhãn "Xem kỹ: PET · MSB".

## evidence · image
src: public/shots/system/filter/pet-daily.png
source: fireant.vn
caption: PET · NẾN NGÀY 3/2026 → 10/2026 · MA50 (XANH) · MA200 (CAM)
Ví dụ 1 · PET, mã dẫn dắt: qua đủ 7/7, RS 52W 99 — mức tối đa (`pet`); giá 50,80 trên MA50 41,20 trên MA200 32,86 (giá trị
FireAnt), cách đỉnh 52 tuần 11,5%. Trong đúng quãng VN-Index mất 14,58%, PET đóng cửa 32,07 → 35,50 (+10,7%,
`leaders.pet`), nhịp giảm sâu nhất chỉ −5,58%. Beat 0: nhãn "7/7 · RS 52W 99". Beat 1: hộp xanh 19/5 → 28/7, mũi tên
+10,7%. Beat 2: vòng tròn đáy nông nhất −5,58%.

## evidence · image
src: public/shots/system/filter/pet-daily.png
source: fireant.vn
Mã dẫn dắt lập đỉnh mới trước thị trường: năm phiên sau đáy 28/7 của VN-Index, PET lập đỉnh 52 tuần mới (4/8, đỉnh phiên
40,65); rồi lên 57,40 (1/10); từ phiên đỉnh của chỉ số tới nay +58,4% (`leaders.pet.sinceIndexAthPercent`), trong khi
VN-Index ngày 7/10 vẫn dưới đỉnh 9,3% (`leaders.vnindex.nowVsAthPercent`). Beat 0: vạch đáy VN-Index 28/7 và vòng tròn đỉnh
mới 4/8. Beat 1: đường 57,40 và nhãn +58,4%.

## evidence · image
src: public/shots/system/filter/msb-daily.png
source: fireant.vn
caption: MSB · NẾN NGÀY 52 TUẦN · MA50 (XANH) · MA200 (CAM)
Ví dụ 2 · MSB, đi lần lượt bảy điều kiện. Bốn điều kiện xu hướng: giá 14,65 trên MA50 13,41, MA50 trên MA200 11,65 (giá trị
FireAnt), MA200 đi lên liên tục từ 15/5/2025 — hơn một năm, trong khi quy tắc chỉ đòi một tháng (`template.msb`). Beat 0:
nhãn giá, MA50, MA200 ở nến cuối. Beat 1: mũi tên dọc MA200, nhãn "MA200 đi lên từ 15/5/2025".

## evidence · image
src: public/shots/system/filter/msb-daily.png
source: fireant.vn
Ba điều kiện còn lại của MSB: trên đáy 52 tuần 9,00 (9/3) +62,78% (cần ≥ 30%), cách đỉnh 52 tuần 14,75 (7/10) 0,68% (cần
≤ 25%), RS 52W 91 (cần ≥ 70): đủ 7/7. Beat 0: hai đường đỉnh và đáy 52 tuần. Beat 1: mũi tên +62,78% và nhãn cách đỉnh.
Beat 2: nhãn RS 91 · 7/7.

## principle · image
src: public/shots/system/filter/msb-daily.png
source: fireant.vn
Nguyên tắc đọng lại: qua bộ lọc mới là vào danh sách theo dõi, chưa phải điểm mua. Điểm mua đến từ nền giá và pivot — phần
3 (các mẫu hình giá) và phần 4 (pivot). Với MSB, nền giá gần nhất là vùng tháng 8 – tháng 9/2026. Beat 0: nhãn "7/7 · danh
sách theo dõi". Beat 1: đứng yên trên hộp nền giá "Nền giá · điểm mua ở phần sau" — payoff. Màn hình không ghi số phần.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để đón chờ phần tiếp theo, như outro của phần 1 (series.json `next`,
`outroBeats`, `outroCard`; eyebrow "Hết phần 2"). Không số, không thuật ngữ.
