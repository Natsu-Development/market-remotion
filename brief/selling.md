title: Hệ thống Minervini · Phần 8 · Bán khi mạnh, bán khi yếu
name: selling
symbol: MSR
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini", phần 8/8 — phần cuối (xem đầu brief/stages.md). Hai cách bán của Minervini: bán vào sức mạnh (giá chạy
# quá xa quá nhanh, phiên tăng mạnh nhất, đảo chiều trên khối lượng lớn) và bán vào sự yếu (đóng cửa dưới MA50 / mức hỗ
# trợ). Ví dụ: MSR tháng 3/2026 rồi tháng 4–7/2026. Số: content/selling.system.json. Ảnh: MSR ngày FireAnt zoom 2 nấc
# (20/1 → 7/10/2026). Hôm nay MSR lại cách MA50 +41,86%: nói theo quy tắc, dạng "nếu … thì", không gọi mua bán MSR.
# Arc: hook_payoff + timeline (đỉnh tháng 3 → gãy MA50 tháng 4 → đáy tháng 7 → hôm nay).
# Ngân sách: hook 26 · concept 34 · evidence 42 · evidence 34 · evidence 30 · levels 40 · outro 26 → ~85 giây.

## hook · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
caption: MSR · NẾN NGÀY 1/2026 → 10/2026 · MA50 (XANH) · MA200 (CAM)
Tháng 3/2026, MSR từng cách MA50 tới 64,71%. Bốn tháng sau, giá thấp hơn đỉnh 44,2%. Beat 0: wide. Beat 1: cận đỉnh
55,81 (13/3). Câu đầu ≤ 10 chữ. Eyebrow "Minervini · Phần 8".

## concept · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
Hai cách bán: bán khi mạnh — lúc giá chạy quá xa MA50 và xuất hiện phiên cao trào; bán khi yếu — lúc giá đóng cửa dưới
MA50. Beat 0: nhãn "bán khi mạnh" ở vùng đỉnh tháng 3. Beat 1: nhãn "bán khi yếu" ở chỗ cắt MA50 tháng 4.

## evidence · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
Dấu hiệu cao trào: 10/3 tăng 16,92% (phiên tăng mạnh nhất của cả sóng); 13/3 vọt lên 55,81 rồi đóng 49,94 (−7,43%),
khối lượng gấp 2,24 lần, đóng thấp hơn đỉnh phiên 10,52% — đảo chiều trên khối lượng lớn. Beat 0: vòng tròn 10/3 và 13/3.
Beat 1: cận nến 13/3.

## evidence · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
Bán khi yếu: 21/4/2026 MSR đóng 43,57, dưới MA50 44,18 — đã thấp hơn đỉnh 21,93%. Beat 0: vòng tròn nến 21/4 trên đường
MA50. Beat 1: cận.

## evidence · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
Người không bán: giá về 31,14 (23/7/2026), thấp hơn đỉnh 44,2%. Beat 0: mũi tên 55,81 → 31,14. Beat 1: cận đáy.

## levels · image
src: public/shots/system/selling/msr-daily.png
source: fireant.vn
Hôm nay MSR đóng 65,00, cách MA50 45,82 tới +41,86% và cách MA200 +63,84% — lại ở vùng chạy xa. Theo quy tắc, dạng có
điều kiện: người đang giữ bán bớt vào sức mạnh khi xuất hiện phiên cao trào; nếu giá đóng dưới MA50 45,82 thì bán phần
còn lại; người chưa có hàng không mua đuổi. Hai mức trên chart: nến cuối và MA50. Beat 0: nhãn +41,86% trên MA50. Beat 1:
tilt xuống MA50.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt khép chuỗi: "Vậy là mình đã đi hết chuỗi hệ thống Minervini." rồi để cập nhật sớm nhất những biến động của thị trường (phần cuối, từ 11/10; recap ghép cả chuỗi đứng trước outro). Không số.
