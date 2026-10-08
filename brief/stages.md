title: Hệ thống Minervini · Phần 1 · Bốn giai đoạn của cổ phiếu
name: stages
symbol: SHB
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini" (nhánh trading-system, người dùng 2026-10-07: "a chain of the video relate to the trading
# system of Minervini. Each part is the one concept and individual video"). Phần 1/8. Mỗi phần một khái niệm của SEPA,
# kể trên MỘT mã Việt Nam thật, ảnh FireAnt của người dùng (tab VNINDEX có MA50/MA200), số đo bằng
# scripts/system/measure.mjs → facts `system.*` (content/stages.system.json).
#
# Arc: hook_payoff, thân là `timeline` — bốn giai đoạn kể như bốn chương liền nhau trên CÙNG một ảnh SHB 24 tháng
# (10/2024 → 10/2026, FireAnt ngày, zoom ra 12 nấc). Khuôn câu lặp có chủ ý cho bốn chương: giá ở đâu so với MA200 →
# MA200 đi thế nào → giá làm gì. Payoff: chỉ giai đoạn 2 là chỗ Minervini mua.
# Giọng: trader kể cho bạn nghe một vòng đời cổ phiếu; thuật ngữ giữ nguyên MA200, MA50 (người dùng 2026-10-01).
# Số đọc ra lời tối đa hai mỗi scene. Đây là bài học, không phải khuyến nghị SHB — không nói mua/bán SHB hôm nay.
# Ngân sách: hook 24 · concept 34 · bốn chương ~32 · action 36 · outro 26 → ~75 giây.

## hook · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
caption: SHB · NẾN NGÀY 10/2024 → 10/2026 · MA50 (XANH) · MA200 (CAM)
Mở bằng cả vòng đời trên một chart: SHB từ vùng 8 nghìn lên đỉnh 19,17 (18/8/2025, +135,5% từ 8,14) rồi về 10,80
hôm nay (−43,66% từ đỉnh). Beat 0: wide toàn ảnh, mũi tên lên và mũi tên xuống. Beat 1: cận đỉnh 19,17. Câu đầu ≤ 10
chữ, lời hứa: cùng một mã, bốn giai đoạn — chỉ một giai đoạn đáng mua. Eyebrow nêu chuỗi: "Minervini · Phần 1".

## concept · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Khung phân tích: Minervini chia đời một cổ phiếu thành bốn giai đoạn, nhìn bằng MA200 (đường cam) và vị trí giá.
Beat 0: máy đi dọc MA200 cả hai năm (nhãn "MA200" nơi nó đi ngang, đi lên, quay xuống). Beat 1: cận đoạn MA200 đổi
hướng (đỉnh MA200 15,99 ngày 19/5/2026, quay xuống từ 2/6/2026). Không đọc quá hai số.

## chapter · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Giai đoạn 1 — tích luỹ (10/2024 → 12/2/2025): giá đi ngang 7,61–8,56 (biên 12,48%), MA200 gần như phẳng 8,30 → 8,10.
Không ai để ý — đó là lúc dòng tiền lớn gom. Beat 0: hộp quanh vùng tích luỹ. Beat 1: cận, nhãn biên trên/dưới.

## chapter · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Giai đoạn 2 — xu hướng tăng (13/2/2025 → 18/8/2025): giá đóng trên MA200 đang đi lên, MA50 trên MA200; từ 8,14 lên
đỉnh 19,17 (+135,5%) trong 128 phiên. Cùng khuôn câu với chương trước. Beat 0: hộp xanh giai đoạn 2 + mũi tên lên.
Beat 1: cận đoạn MA50 nằm trên MA200 cùng dốc lên.

## chapter · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Giai đoạn 3 — tạo đỉnh, phân phối (18/8/2025 → 24/3/2026): giá dao động rộng 19,17 → 13,95 (27,23%), MA50 đạt đỉnh
17,42 (21/10/2025) rồi đi xuống, MA200 vẫn lên nhưng chậm lại. Beat 0: hộp vàng giai đoạn 3. Beat 1: cận MA50 quay đầu.

## chapter · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Giai đoạn 4 — xu hướng giảm (25/3/2026 → nay): giá đóng dưới MA200, MA50 cắt xuống dưới MA200, MA200 quay đầu đi
xuống từ 2/6/2026; đáy 10,65 (6/10/2026) = −44,44% từ đỉnh; hôm nay 10,80, dưới MA200 13,91 tới 22,37%. Chương cuối là
chỗ vần lặp gãy: không còn hỗ trợ nào phía dưới. Beat 0: hộp đỏ giai đoạn 4 + mũi tên xuống. Beat 1: cận hiện tại.

## action · image
src: public/shots/system/stages/shb-daily.png
source: fireant.vn
Việc của trader theo hệ thống, mỗi việc là một nhãn gắn đúng vùng trên chart (không danh sách): giai đoạn 1 theo dõi,
giai đoạn 2 mua, giai đoạn 3 chốt dần và không mua mới, giai đoạn 4 đứng ngoài. Beat 0: bốn nhãn vùng hiện dần. Beat 1:
wide đứng yên — payoff: Minervini chỉ mua ở giai đoạn 2; phần sau là tám điều kiện để nhận ra nó (Trend Template).
Lời không nói "khuyến nghị", không gọi mua/bán SHB.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt, lý do theo dõi: xem phần tiếp theo của chuỗi hệ thống Minervini
(khuôn ở mục "Outro" của prompts/scene-writer.md). Không số, không thuật ngữ.
