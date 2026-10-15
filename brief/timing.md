title: Hệ thống Minervini · Phần 1 · Thị trường chung — phiên phân phối và FTD
name: timing
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Chuỗi "Hệ thống Minervini", phần 1/8 — phần đầu (từ 11/10: thị trường kéo phần lớn cổ phiếu theo nên đọc nó trước; nối từ phần mở đầu) (xem đầu brief/stages.md). Thời điểm thị trường theo quy tắc của
# O'Neil mà Minervini dùng, với ngưỡng của chính hệ thống kênh (market-review rules.json): phiên phân phối = đóng cửa
# giảm từ 0,5% trên khối lượng cao hơn phiên trước, tính trong 25 phiên; nấc của kênh (người dùng 11/10, không gán cho
# Minervini): 3 phiên = cảnh báo; 4 = nguy hiểm; 5 = rất nguy hiểm, chuẩn bị cho một nhịp giảm mạnh; 6 = điều chỉnh (máy
# trạng thái giữ nguyên); FTD = từ ngày 4 của nỗ lực hồi phục, tăng từ 1,25% trên khối lượng cao hơn. Phiên phân phối và
# FTD vẽ bằng mũi tên khối như bản tổng kết phiên (đỏ chỉ xuống đỉnh nến, xanh chỉ lên đáy nến) kèm nhãn thứ tự; mọi
# đường đi xuống mang số của nó (người dùng 11/10).
# Số: content/timing.system.json (market-state.mjs trên VN-Index SSI). Ảnh: VN-Index ngày FireAnt 5/3 → 8/10/2026 (chụp 12/10, chú giải gập; 9/10 và 12/10 che).
# Ở năm phiên reel nói nấc của kênh: "rất nguy hiểm, chuẩn bị cho một nhịp giảm mạnh" (người dùng 11/10). Nối tới các phần sau: PET lập đỉnh mới một phiên sau FTD (phần 4 sẽ nói).
# Arc: timeline — lên đỉnh trong phân phối → điều chỉnh → nỗ lực hồi phục thất bại → FTD → hôm nay.
# Ngân sách: hook 26 · concept 38 · evidence 40 · evidence 44 · evidence 32 · levels 42 · outro 26 → ~85 giây.

## hook · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Đỉnh 1933,11 của VN-Index (19/5/2026) rơi đúng vào một phiên phân phối: đóng cửa −0,78% trên khối lượng gấp 1,17 lần
phiên trước. Beat 0: wide. Beat 1: cận nến 19/5. Câu đầu ≤ 10 chữ. Eyebrow "Minervini · Phần 1".

## concept · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Quy tắc (O'Neil, Minervini dùng; ngưỡng của hệ thống kênh): phiên phân phối là phiên đóng cửa giảm từ 0,5% trên khối
lượng cao hơn phiên trước, tính trong 25 phiên. Ba phiên là cảnh báo, bốn là nguy hiểm, năm là rất nguy hiểm (chuẩn bị
cho một nhịp giảm mạnh), sáu là điều chỉnh. Beat 0: mũi tên mẫu ở 19/5. Beat 1–3: ba nấc, máy quay theo bốn beat.

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Sáu phiên phân phối từ 29/4 tới 2/6/2026 (29/4, 11/5, 19/5, 22/5, 27/5, 2/6): cảnh báo từ 19/5 (phiên thứ ba, đúng ngày
đỉnh), nguy hiểm từ 22/5, rất nguy hiểm từ 27/5, điều chỉnh từ 2/6 (1826,47). Beat 0: sáu mũi tên trên sáu nến. Beat 1–3:
nhãn DD theo từng nấc.

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Đáy 1651,2 (28/7, −14,58% từ đỉnh). Trước đó sáu nỗ lực hồi phục bị thủng đáy. FTD ngày 3/8/2026: ngày thứ 5 của nỗ lực,
+1,56% trên khối lượng gấp 1,07 lần phiên trước — xu hướng tăng được xác nhận. Beat 0: vòng tròn đáy 28/7. Beat 1: cận
nến FTD 3/8, nhãn "FTD".

## evidence · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Mã dẫn dắt đi ngay sau FTD: PET lập đỉnh 52 tuần một phiên sau đó (4/8, phần 4 sẽ nói), MSB vượt pivot ngày 23/9 (phần 6 sẽ nói).
Thị trường xác nhận, mã dẫn dắt bứt lên — đó là lúc hệ thống mua. Beat 0: hai mốc dọc 4/8 và 23/9 trên chart chỉ số.
Beat 1: cận đoạn tháng 8.

## levels · image
src: public/shots/system/timing/vnindex-daily.png
source: fireant.vn
Tới 7/10: năm phiên phân phối còn hiệu lực (11/9, 23/9, 24/9, 30/9, 2/10) — rất nguy hiểm, chuẩn bị cho một nhịp giảm
mạnh (cảnh báo từ 24/9, nguy hiểm từ 30/9); VN-Index đóng 1753,39. Phiên 8/10 là phiên thứ sáu (−0,82%, đóng 1738,97):
điều chỉnh. Beat 0: năm mũi tên khối, nhãn DD theo cụm. Beat 1: mũi tên của 8/10 cạnh nến cuối, nhãn kèm số.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để xem tiếp phần 2, bốn giai đoạn của cổ phiếu (từ 11/10 phần này là phần 1;
khuôn ở mục "Outro" của prompts/scene-writer.md). Không số.
