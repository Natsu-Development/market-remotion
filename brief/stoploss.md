title: Hệ thống Minervini · Phần 7 · Cắt lỗ — khi điểm mua đúng sách vẫn thất bại
name: stoploss
symbol: PVT
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini", phần 7/8 (xem đầu brief/stages.md). Quản trị rủi ro: Minervini cắt lỗ sớm, không bao giờ để
# một khoản lỗ vượt 10%. Ví dụ: điểm mua VCP đúng sách của PVT ngày 23/4/2026 thất bại sau hai phiên. Số:
# content/stoploss.system.json (dừng lỗ 7% dưới giá mua 21,64 = 20,13; toán học của khoản lỗ: lỗ x% cần lãi 1/(1−x)−1).
# Ảnh: PVT ngày FireAnt 13/3 → 7/10/2026 (ảnh của bản tổng kết phiên 7/10).
# Arc: myth_buster ("điểm mua đẹp thì không cần cắt lỗ") rồi principle. Phản biện thật lòng: sau khi chạm điểm dừng, PVT
# còn hồi lên 23,27 rồi mới sập — dừng lỗ không hứa giá tốt nhất, nó chặn khoản lỗ xấu nhất; và hôm nay PVT lại là mã dẫn
# dắt: cắt lỗ xong vẫn mua lại được ở điểm mua mới. Không khuyến nghị PVT.
# Ngân sách: hook 26 · concept 32 · evidence 40 · evidence 34 · principle 40 · counterpoint 40 · outro 26 → ~85 giây.

## hook · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
caption: PVT · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Một điểm mua đúng sách vẫn có thể thất bại. PVT co ba nhịp 28,06% → 12,04% → 8,46%, vượt pivot 20,91 ngày 23/4/2026 bằng
một phiên tăng trần, khối lượng gấp 1,81 lần. Beat 0: wide. Beat 1: cận nến 23/4. Eyebrow "Minervini · Phần 7".

## concept · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
Quy tắc: đặt điểm dừng lỗ ngay khi mua; Minervini không để khoản lỗ nào vượt 10%. Ví dụ ở đây dùng 7% dưới giá mua 21,64:
điểm dừng 20,13. Beat 0: đường ngang giá mua 21,64. Beat 1: tilt xuống đường dừng lỗ 20,13.

## evidence · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
Hai phiên sau, 28/4: giá đóng 19,59 — dưới lại pivot 20,91 và dưới MA50 20,96. Điểm dừng 20,13 bị chạm: khoản lỗ dừng ở
7%. Beat 0: vòng tròn nến 28/4. Beat 1: cận đường 20,13.

## evidence · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
Nếu giữ: PVT về 16,05 (28/7/2026), lỗ 25,83% từ giá mua. Beat 0: mũi tên 21,64 → 16,05. Beat 1: cận đáy 28/7.

## principle · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
Toán học của khoản lỗ: lỗ 7% cần lãi 7,53% để hoà; lỗ 25,83% cần 34,83%; lỗ 50% cần 100%. Hai mũi tên trên chart (−7%
và −25,83%), nhãn số cần để hoà vốn. Beat 0: hai mũi tên. Beat 1: đứng yên — payoff.

## counterpoint · image
src: public/shots/system/stoploss/pvt-daily.png
source: fireant.vn
Phản biện thật lòng: sau phiên dừng lỗ, PVT có hồi lên 23,27 (18/5) rồi mới sập — dừng lỗ không hứa bán đúng đáy hay
đỉnh, nó chặn khoản lỗ lớn. Và hôm nay PVT đóng 24,85, cao hơn đáy 54,83%: cắt lỗ xong, mã tốt vẫn cho điểm mua mới.
Beat 0: vòng tròn 18/5. Beat 1: cận nến cuối.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để xem phần tiếp theo của chuỗi hệ thống Minervini. Không số.
