title: Hệ thống Minervini · Phần 8 · Thị trường chung — phiên phân phối và FTD
name: timing
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Chuỗi "Hệ thống Minervini", phần 8/8 — phần cuối (xem đầu brief/stages.md). Thời điểm thị trường theo quy tắc của
# O'Neil mà Minervini dùng, với ngưỡng của chính hệ thống kênh (market-review rules.json): phiên phân phối = đóng cửa
# giảm từ 0,5% trên khối lượng cao hơn phiên trước, tính trong 25 phiên; 4 phiên = chịu áp lực; 5 = mức nguy hiểm (hệ
# thống của kênh); 6 = điều chỉnh; FTD = từ ngày 4 của nỗ lực hồi phục, tăng từ 1,25% trên khối lượng cao hơn.
# Số: content/timing.system.json (market-state.mjs trên VN-Index SSI). Ảnh: VN-Index ngày FireAnt 16/3 → 7/10/2026.
# Câu của người dùng ở mức nguy hiểm giữ nguyên ý (rules.json distribution.danger.say): "Xác suất có biến động hoặc điều
# chỉnh lớn, thị trường không còn khỏe nữa." Nối các phần trước: PET lập đỉnh mới một phiên sau FTD (phần 3).
# Arc: timeline — lên đỉnh trong phân phối → điều chỉnh → nỗ lực hồi phục thất bại → FTD → hôm nay.
# Ngân sách: hook 26 · concept 38 · evidence 40 · evidence 44 · evidence 32 · levels 42 · outro 26 → ~85 giây.

## hook · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Đỉnh 1933,11 của VN-Index (19/5/2026) rơi đúng vào một phiên phân phối: đóng cửa −0,78% trên khối lượng gấp 1,17 lần
phiên trước. Beat 0: wide. Beat 1: cận nến 19/5. Câu đầu ≤ 10 chữ. Eyebrow "Minervini · Phần 8".

## concept · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Quy tắc (O'Neil, Minervini dùng; ngưỡng của hệ thống kênh): phiên phân phối là phiên đóng cửa giảm từ 0,5% trên khối
lượng cao hơn phiên trước, tính trong 25 phiên. Bốn phiên là chịu áp lực, năm là mức nguy hiểm, sáu là điều chỉnh.
Beat 0: wide, một vòng tròn mẫu ở 19/5. Beat 1: cận nhóm phiên phân phối quanh đỉnh.

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Sáu phiên phân phối từ 29/4 tới 2/6/2026 (29/4, 11/5, 19/5, 22/5, 27/5, 2/6): chịu áp lực từ 22/5, điều chỉnh từ 2/6
(1826,47). Beat 0: sáu vòng tròn nhỏ trên sáu nến. Beat 1: cận phiên 2/6.

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Đáy 1651,2 (28/7, −14,58% từ đỉnh). Trước đó sáu nỗ lực hồi phục bị thủng đáy. FTD ngày 3/8/2026: ngày thứ 5 của nỗ lực,
+1,56% trên khối lượng gấp 1,07 lần phiên trước — xu hướng tăng được xác nhận. Beat 0: vòng tròn đáy 28/7. Beat 1: cận
nến FTD 3/8, nhãn "FTD".

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Mã dẫn dắt đi ngay sau FTD: PET lập đỉnh 52 tuần một phiên sau đó (4/8, xem phần 3), MSB vượt pivot ngày 23/9 (phần 5).
Thị trường xác nhận, mã dẫn dắt bứt lên — đó là lúc hệ thống mua. Beat 0: hai mốc dọc 4/8 và 23/9 trên chart chỉ số.
Beat 1: cận đoạn tháng 8.

## levels · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Hôm nay: năm phiên phân phối còn hiệu lực (11/9, 23/9, 24/9, 30/9, 2/10) — mức nguy hiểm của hệ thống; trạng thái chịu
áp lực từ 30/9; VN-Index đóng 1753,39. Nói câu của người dùng ở mức nguy hiểm (giữ ý). Thêm một phiên phân phối nữa là
điều chỉnh theo quy tắc — nói dạng "nếu … thì" (không đếm ngược). Beat 0: năm vòng tròn. Beat 1: cận nến cuối.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để cập nhật sớm nhất những biến động của thị trường (phần cuối của chuỗi;
khuôn ở mục "Outro" của prompts/scene-writer.md). Không số.
