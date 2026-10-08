title: Hệ thống Minervini · Mở đầu · Vì sao cần một hệ thống giao dịch
name: intro
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Chuỗi "Hệ thống Minervini", PHẦN MỞ ĐẦU (người dùng 2026-10-08: "the Minervini system not has the start … have the video
# of the start talk about the importance of the trading system first and append it with Minervini system to easy
# attractive and more meaningful"). Đứng trước phần 1. Nửa đầu: vì sao trader cần một hệ thống. Nửa sau: hệ thống của
# Minervini (SEPA) và tám phần của chuỗi, xếp theo bốn câu hỏi mà mọi hệ thống phải trả lời.
# Không ảnh mới, không số mới: bốn ảnh FireAnt của các phần (cùng phiên 7/10/2026) và số do measure.mjs gom từ chính
# content/<phần>.system.json → facts `system.*` (content/intro.system.json). Số nào phần sau in thì phần mở đầu in y vậy.
#
# Arc: pas (vấn đề → khoét sâu → lời giải). Vấn đề: lỗ lớn cần lãi lớn hơn nhiều mới về bờ (SHB). Khoét sâu: không có quy
# tắc bán, khoản lỗ cứ lớn dần. Lời giải: hệ thống = quy tắc viết sẵn cho bốn câu hỏi; Minervini trả lời bằng SEPA; tám
# phần của chuỗi là tám câu trả lời. Màu nền đi đúng mạch: xanh (vấn đề) → nâu đỏ (sai lầm) → hổ phách (lời giải) → navy.
# Bốn câu hỏi (series.json `questions`): Mua mã nào? (phần 1, 2, 3) · Mua lúc nào? (4, 5) · Bán khi nào? (6, 7) · Khi nào
# đứng ngoài? (8). Câu hỏi hiện ở scene 3 trên chart MSB; câu trả lời quay lại ĐÚNG chart đó ở scene 5–6, rồi VN-Index ở
# scene 7 — người xem nhận ra cùng một chỗ trên chart.
# Giọng: một trader nói với một người đang tự giao dịch không có quy tắc. Không dạy đời, không hứa lợi nhuận: Minervini
# được giới thiệu bằng danh hiệu (hai lần vô địch giải đầu tư Mỹ, 1997 và 2021), KHÔNG bằng phần trăm lợi nhuận — pack cố
# tình không có con số đó. VHM là hình mẫu SEPA tìm, không phải lời hứa; phần sáu sẽ nói về lúc điểm mua đúng sách vẫn sai.
# Thuật ngữ giữ như trader nói: MA200, RS, pivot, VCP, FTD, Trend Template, SEPA (đọc "xê pa", lexicon). Đây là bài học,
# không phải khuyến nghị SHB, VHM, MSB.
# Ngân sách: hook 26 · warning 40 · concept 38 · concept 46 · action 36 · action 46 · action 42 · outro 28 → ~85 giây.

## hook · image
src: public/shots/system/intro/shb-daily.png
source: fireant.vn
caption: SHB · NẾN NGÀY 10/2024 → 10/2026 · MA50 (XANH) · MA200 (CAM)
Phép tính của thua lỗ, trên một mã thật: SHB từ đỉnh 19,17 (18/8/2025) xuống đáy 10,65 (6/10/2026) là −44,44%; muốn về
lại đỉnh, giá phải tăng 80% (system.cost.gainBackPercent). Lời hứa ngay câu đầu (≤ 10 chữ): lỗ bao nhiêu thì cần lãi bao
nhiêu — và đó là lý do trader cần một hệ thống; chuỗi này học hệ thống của Minervini. Beat 0: wide hai năm, mũi tên đỏ
đỉnh → đáy "−44,44%". Beat 1: mũi tên xanh từ đáy ngược lên mức đỉnh "+80%". Eyebrow "Minervini · Mở đầu".

## warning · image
src: public/shots/system/intro/shb-daily.png
source: fireant.vn
Sai lầm hay gặp nhất khi không có hệ thống: không có quy tắc bán, nên mỗi nhịp hồi lại thành lý do để chờ. Lối ra muộn nhất
theo hệ thống là ngày SHB đóng cửa dưới MA200 — 25/3/2026, giá 14,78 (giai đoạn 4 bắt đầu, phần 1). Ai chờ tiếp thì mất
thêm 27,94% tới đáy 10,65. Nói rõ đó mới là lối ra MUỘN NHẤT; hệ thống thật cắt lỗ sớm hơn nhiều (phần 6). Beat 0: vòng
tròn ở nến 25/3/2026 "Đóng cửa dưới MA200". Beat 1: mũi tên đỏ 14,78 → 10,65 "−27,94%".

## concept · image
act: amber
src: public/shots/system/intro/msb-daily.png
source: fireant.vn
caption: MSB · NẾN NGÀY 52 TUẦN · MA50 (XANH) · MA200 (CAM)
Hệ thống giao dịch là gì: bộ quy tắc viết sẵn TRƯỚC khi đặt lệnh, trả lời bốn câu hỏi — mua mã nào, mua lúc nào, bán khi
nào, khi nào đứng ngoài. Thị trường chạy hay sập, mình chỉ làm đúng việc đã viết; cảm xúc không còn ra quyết định. Bốn câu
hỏi là bốn nhãn gắn vào bốn chỗ trên chart MSB 52 tuần. Beat 0: "Mua mã nào?" trên xu hướng tăng, "Mua lúc nào?" ở nến
phá vỡ 23/9/2026. Beat 1: "Bán khi nào?" ở nến cuối, "Khi nào đứng ngoài?" ở đáy 9,00 tháng 3 dưới MA200. Không đọc số.

## concept · image
act: amber
src: public/shots/system/intro/vhm-daily.png
source: fireant.vn
caption: VHM · NẾN NGÀY · NỀN GIÁ THÁNG 2–3/2026 · MA50 (XANH) · MA200 (CAM)
Hệ thống mà chuỗi này học: SEPA của Mark Minervini, trader hai lần vô địch giải đầu tư Mỹ (1997, 2021). SEPA chỉ mua cổ
phiếu đang trong xu hướng tăng, đúng lúc giá vượt khỏi một nền giá co hẹp, và cắt lỗ nhỏ khi sai. Hình mẫu: nền giá của VHM
co 22,94% → 11,85% → 3,92%, vượt pivot 50,22 đầu tháng 4/2026, rồi lên 83,44 sau 25 phiên (+66,15%). Beat 0: wide, câu
giới thiệu Minervini. Beat 1: hộp nền giá + ba nhãn độ co + đường pivot. Beat 2: mũi tên pivot → đỉnh "+66,15% · 25 phiên".
Không nói lợi nhuận của Minervini.

## action · image
src: public/shots/system/intro/msb-daily.png
source: fireant.vn
Câu trả lời cho "Mua mã nào?" — phần 1, 2, 3 — quay lại đúng chart MSB của scene 3: mã ở giai đoạn 2 (phần 1), qua đủ tám
điều kiện của Trend Template (phần 2: MSB 8/8, chỉ 14 trên 126 mã thanh khoản trên 10 tỷ một phiên qua đủ), RS mạnh (phần
3: RS 52W 91). Beat 0: nhãn "Phần 1 · Giai đoạn 2" trên xu hướng tăng. Beat 1: cận nến cuối, nhãn "Phần 2 · 8/8 điều
kiện" và "Phần 3 · RS 91".

## action · image
src: public/shots/system/intro/msb-daily.png
source: fireant.vn
"Mua lúc nào?" (phần 4, 5) và "Bán khi nào?" (phần 6, 7), cùng chart MSB: nền giá 5/8 → 22/9/2026 (12,12–13,58), pivot
13,58, phá vỡ 23/9/2026 với khối lượng gấp 4,81 lần trung bình 50 phiên; cắt lỗ nếu thủng đáy co cuối 12,65 (phần 6), và
bán khi mạnh hay khi yếu (phần 7). Beat 0: hộp nền giá, đường pivot, vòng tròn nến phá vỡ. Beat 1: đường cắt lỗ 12,65 +
nhãn phần 7 ở nến cuối. Đây là quy tắc của phần sau, kể trên ảnh — không phải lệnh cho MSB hôm nay.

## action · image
src: public/shots/system/intro/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
"Khi nào đứng ngoài?" — phần 8, thị trường chung: sáu phiên phân phối quanh đỉnh 1933,11 (29/4 → 2/6/2026), hệ thống báo
điều chỉnh từ 2/6/2026; VN-Index xuống đáy 1651,2 (28/7); FTD ngày 3/8/2026 mới mở lại cửa mua. Một câu: bản tổng kết
phiên của kênh đếm đúng những phiên này mỗi ngày. Beat 0: sáu vòng tròn phiên phân phối + mốc dọc 2/6 "Điều chỉnh". Beat 1:
vòng tròn đáy 28/7 + mốc dọc FTD 3/8. Không nói trạng thái hôm nay.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt, lý do theo dõi: xem trọn tám phần của chuỗi hệ thống Minervini (khuôn ở
mục "Outro" của prompts/scene-writer.md). Headline dòng 2 mời sang phần 1. Không số, không thuật ngữ.
