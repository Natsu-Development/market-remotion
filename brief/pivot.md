title: Hệ thống Minervini · Phần 6 · Điểm pivot, khối lượng và vùng mua 5%
name: pivot
symbol: MSB
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini", phần 6/8 (xem đầu brief/stages.md). Điểm mua: pivot là đỉnh của nền giá; mua khi giá vượt
# pivot với khối lượng xác nhận; vùng mua tối đa 5% trên pivot (quy tắc của kênh, symbol-reviewer); trên đó là mua đuổi.
# Số: content/pivot.system.json. Ảnh: MSB ngày FireAnt 13/3 → 7/10/2026 (ảnh của bản tổng kết phiên 7/10).
# Arc: hook_payoff + pas (vấn đề: mua sớm hay mua đuổi; giải pháp: pivot + khối lượng + vùng 5%). Không khuyến nghị
# MSB — hôm nay giá đã ra ngoài vùng mua, nói đúng điều đó.
# Ngân sách: hook 24 · concept 38 · evidence 40 · levels 42 · action 34 · outro 26 → ~70 giây.

## hook · image
src: public/shots/system/pivot/msb-daily.png
source: fireant.vn
caption: MSB · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Ngày 23/9/2026, khối lượng MSB gấp 4,81 lần bình quân 50 phiên. Đó là chữ ký của một điểm pivot. Beat 0: wide. Beat 1:
cận nến 23/9 và cột khối lượng. Câu đầu ≤ 10 chữ. Eyebrow "Minervini · Phần 6".

## concept · image
src: public/shots/system/pivot/msb-daily.png
source: fireant.vn
Pivot là đỉnh của nền giá — với MSB là 13,58 (5/8/2026). Nền kéo dài 32 phiên, sâu 10,75% (đáy 12,12 ngày 26/8).
Minervini mua khi giá vượt pivot, không mua trong nền và không đoán trước. Beat 0: hộp nền giá + đường ngang 13,58.
Beat 1: cận phần phải của nền.

## evidence · image
src: public/shots/system/pivot/msb-daily.png
source: fireant.vn
Khối lượng xác nhận: 23/9 đóng cửa 14,15 (+4,2% trên pivot), khối lượng 29 triệu cổ, gấp 4,81 lần bình quân 50 phiên
(6,03 triệu). Vượt pivot mà khối lượng không tăng là tín hiệu yếu. Beat 0: vòng tròn nến 23/9. Beat 1: cận cột khối
lượng.

## levels · image
src: public/shots/system/pivot/msb-daily.png
source: fireant.vn
Hai mức của người mua: vùng mua từ pivot 13,58 tới 14,26 (+5%); điểm dừng lỗ tham chiếu dưới đáy lần co cuối 12,65
(15/9), cách pivot 6,85%. Gọi tên từng mức theo thứ tự máy đi (trên → dưới), mỗi mức một phản ứng. Beat 0: hai đường
ngang vùng mua. Beat 1: tilt xuống đường 12,65.

## action · image
src: public/shots/system/pivot/msb-daily.png
source: fireant.vn
Hôm nay MSB đóng 14,65, cao hơn pivot 7,88% — đã ra ngoài vùng mua 5%. Theo quy tắc: người chưa có hàng không mua đuổi,
chờ một nền và pivot mới. Nhãn gắn vào đúng mức 14,26 trên chart. Beat 0: cận nến cuối trên đường 14,26. Beat 1: đứng
yên — payoff.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để xem phần tiếp theo của chuỗi hệ thống Minervini. Không số.
