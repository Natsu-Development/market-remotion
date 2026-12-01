# CTS · 2026-11-19 — kiểm định trendline (trendline-test)

CTS giảm 1,71% về 22,95 trong phiên VN-Index giảm 0,79% về 1689,62, giảm hơn gấp đôi chỉ số. Giá lên 23,65, vượt đỉnh phiên trước 23,45 nhưng còn dưới kháng cự 23,80 của đỉnh 13/11, rồi bị bán xuống đóng cửa sát đáy phiên 22,90 và lại dưới 23,00: vượt đỉnh thất bại. Giá thấp nhất vẫn dừng trên trendline hỗ trợ 22,80 từ đáy 2/11, đỉnh sau cao hơn đỉnh trước và đáy sau cao hơn đáy trước còn nguyên. Nhưng MA50 21,47 còn dưới MA200 22,50, RS 52W 46 dù RS 1M 85: nhịp tăng từ đáy 52 tuần 18,80 chưa thành xu hướng tăng giai đoạn 2. Thị trường Xu hướng tăng xác nhận đã có 3 phiên phân phối, còn 2 phiên nữa tới mức nguy hiểm.

**Bối cảnh (bản phiên 19/11):** VN-Index 1689,62, −0,79%, phiên giảm thứ ba liên tiếp (cao 1702,16, thấp 1683,43, khối lượng 0,84 lần phiên trước). Đây không phải phiên phân phối. Chỉ số đóng cửa dưới 1692,36 (đáy phiên FTD 4/11), cách đáy nhịp hồi 1677,19 0,7%. Vẫn 3/25 phiên phân phối (6/11, 17/11, 18/11). Theo đạo diễn: một mình VIC ghì chỉ số 8,05 điểm, HOSE 107 tăng / 207 giảm, khối ngoại bán ròng 994,5 tỷ. Ô `day` ✗: chỉ số −0,79%, CTS −1,71%. Mã người dùng chọn (screener.requested[4]). TCH giữ breakout-failed, STB trendline-break, KDH (85, gõ trước CTS) pullback, nên CTS lấy trendline-test.

**Price action:**
- **Cấu trúc:** xu hướng tăng (HH/HL). Đỉnh 13/11 (23,80) cao hơn đỉnh 27/10 (22,70), đáy 2/11 (20,20) cao hơn đáy 14/10 (18,80, đáy 52 tuần). Nến cuối chưa vượt đỉnh 23,80, chưa thủng đáy 20,20.
- **Kháng cự:** gần nhất là 23,80 (đỉnh 13/11, cùng cụm với các đỉnh tháng 8, đỉnh 28/8 24,00; 17 phiên chạm). Mức này chặn các lần lên 5/11, 10/11, 13/11 và phiên này (23,65). Xa hơn: 24,65 và 27,20.
- **Mức giá đóng cửa đang nằm:** 23,00 (đỉnh 5/8). Phiên 18/11 đóng cửa trên nó (23,35), phiên 19/11 đóng cửa lại dưới (22,95), nên measure ghi `failedBreakoutLevel`. Giá đóng cửa nằm trong vùng chết 0,5% của mức nên `levels` không xếp 23,00 là kháng cự hay hỗ trợ.
- **Hỗ trợ:** trendline 22,80, rồi 22,70 (support1, 39 phiên chạm, cụm đỉnh 19/5, 27/5, 17/9, 27/10), MA200 22,50, 21,65 (support2, 62 phiên chạm, đáy 7/8 và 19/8), MA50 21,47.
- **Trendline hỗ trợ:** 2/11 (20,20) → 18/11 (22,60), 22,80 ở nến cuối, 2 lần chạm (2/11, 17/11), dốc 0,99%/phiên, không đáy nào xuyên. Đóng cửa trên đường 0,66%.
- **Trendline kháng cự (measure đo, không vẽ):** 28/8 (24,00) → 13/11 (23,80), 23,78 ở nến cuối, 5 lần chạm, gần như nằm ngang, trùng kháng cự 23,80.
- **Ba nến cuối:**
  - 17/11 mở 22,50, đóng 23,00 sát đỉnh 23,05 (KL −23% TB20).
  - 18/11 mở 22,85, thấp 22,60, đóng 23,35 sát đỉnh 23,45 (KL +23%).
  - **19/11** mở 23,35, cao 23,65 (vượt đỉnh 18/11), thấp 22,90, đóng 22,95. Thân 53,33%, râu trên 40%, râu dưới 6,67%, đóng cửa ở 6,67% biên độ, biên 0,89 lần TB20, KL −1% TB20, không gap. Read đã đo: đóng cửa sát đáy phiên 22,90. Đây là nến đảo chiều giảm (key reversal, ở `reversalLow`).

| Ô | Kết quả | Số |
|---|---|---|
| Giá trên MA50 | ✓ | 22,95 so với 21,47 (+6,89%) |
| Giá trên MA200 | ✓ | 22,95 so với 22,50 (+2%) |
| MA50 trên MA200 | ✗ | 21,47 so với 22,50 |
| Trong vòng 25% dưới đỉnh 52 tuần | ✓ | −21,9% (đỉnh 29,40 ngày 8/7) |
| Trên đáy 52 tuần ít nhất 30% | ✗ | +22,07% (đáy 18,80 ngày 14/10) |
| RS 1M và RS 52W từ 70 | ✗ | 85 / 46 |
| Không kéo xa MA50 quá 25% | ✓ | +6,89% |
| Phiên tăng có KL từ +40% TB20 | — (n/a) | phiên giảm |
| Phiên giảm không kèm KL từ +40% TB20 | ✓ | −1,71%, KL −1% |
| Đóng cửa trên đỉnh 20 phiên trước | ✗ | 22,95 so với 23,80 (−3,57%) |
| Giữ giá khi chỉ số giảm | ✗ | CTS −1,71%, chỉ số −0,79% |
| Đỉnh sau cao hơn, đáy sau cao hơn | ✓ | 22,70 → 23,80 · 18,80 → 20,20 |
| Đóng cửa trên trendline hỗ trợ | ✓ | 22,95 so với 22,80 (+0,66%) |
| Đóng cửa ở nửa trên biên độ | ✗ | 6,67% |

**Chi tiết của scene:** Giá thấp nhất phiên 19/11 22,90 về sát trendline hỗ trợ nối đáy 2/11 (20,20) và đáy 18/11 (22,60), ở 22,80 phiên này. Giá đóng cửa 22,95, vẫn trên đường 0,66% nhưng sát đáy phiên, ở 6,67% biên độ.

**Mark:**
- **Beat 1 (toàn cảnh, 4 mark):**
  - MA50 · 21,47 (xanh lá)
  - MA200 · 22,50 (vàng)
  - Trendline hỗ trợ · 22,80 (xanh lá, 2/11 → 18/11)
  - Kháng cự · đỉnh 13/11 23,80 (vàng)
- **Beat 2 (cận nến cuối, 2 mark, zoom 1,8):**
  - nến 19/11, read close-near-low, "Đóng cửa 22,95 sát đáy phiên" (đỏ)
  - đường "Vượt đỉnh thất bại · 23,00" (đỏ, role resistance)
- **Beat 3 (Hành động, từ `roles`):**
  - plate đỏ "Đang giữ: dưới 22,80 hạ 1/2" dưới trendline 22,80
  - plate trắng "Chưa mua: dưới 23,00 đứng ngoài" trên đường 23,00 (hai đường chỉ cách nhau 0,20)
- Cận cảnh dày đường: 23,80 / đỉnh phiên 23,65 / 23,00 / 22,95 / 22,80 / MA200 22,50 nằm trong 1,30. Cần soát chỗ đặt nhãn từng beat.

**Nếu … thì:**
- Nếu đóng cửa lại trên 23,00 thì phiên vượt đỉnh thất bại 19/11 được lấy lại, giá trở về vùng đóng cửa của hai tuần qua, dưới kháng cự 23,80.
- Nếu đóng cửa vượt 23,80 thì giá vượt đỉnh 13/11 (mức đã chặn các lần lên 5/11, 10/11, 13/11 và 19/11) và ra khỏi nền hai tuần nằm trên MA200. Cụm đỉnh tháng 8 ở cùng vùng giá.
- Nếu đóng cửa dưới 22,80 thì trendline từ đáy 2/11 bị thủng và phiên kiểm định 19/11 thất bại. Ngay dưới là MA200 22,50, rồi MA50 21,47.

**Đang giữ:** failed-breakout. Giữ khi còn trên trendline 22,80 (P1). Hạ tỷ trọng một nửa khi đóng cửa dưới 22,80. Thoát hết dưới 21,65 (P2, hỗ trợ đáy tháng 8), ngay trên MA50 21,47. Giữa hai bậc còn 22,70 và MA200 22,50.

"Đang giữ, thủng trendline ở 22,80 thì hạ một nửa."

**Chưa có hàng:** failed-breakout. Khi giá còn dưới 23,00 thì đứng ngoài, vượt đỉnh đã thất bại. Bậc kế: đóng cửa lại trên 23,00 thì theo bảng §6c sẽ thành chờ vượt kháng cự 23,80 với khối lượng lớn (suy từ bảng, measure chưa đo). Phiên 19/11 KL −1% TB20.

"Chưa có hàng thì đứng ngoài, vượt đỉnh đã thất bại."

**Chưa có / không dùng:**
- **Đáng ngờ trong số đo: read upper-wick bị trượt vì sai số làm tròn.** Râu trên 19/11 = 0,30 / 0,75 = đúng 40% trên bước giá. Nhưng `candleOf` tính ra 39,9999999999996, dưới ngưỡng ≥ 40, nên `candleReads` không ghi "râu trên dài — bị bán từ 23,65" dù đóng cửa ở 6,67% biên độ. Bản soi dùng read đã đo close-near-low và chỉ nói râu trên 40% bằng chữ. Không sửa code.
- **Đáng ngờ: 23,00 "vượt đỉnh thất bại" là mức giữa nền 22,45–23,80, không phải đỉnh của nền.** Giá đóng cửa xuyên qua nó nhiều lần trong hai tuần: 4/11 23,05, 5/11 22,80, 16/11 22,50, 17/11 23,00, 18/11 23,35, 19/11 22,95. Phiên này bị chặn thật ở lần lên 23,65, ngay dưới 23,80. Cả hai vai đi theo case failed-breakout từ mức này; tôi chép nguyên, không đổi chữ.
- **Báo đạo diễn: đường của người đang giữ đổi giữa hai bản.** Bản 18/11 ghi "Đang giữ: dưới 23,00 hạ 1/2". Phiên 19/11 đóng cửa 22,95, dưới 23,00 đúng một bước giá, nên ai làm theo bản 18/11 đã hạ một nửa ở giá đóng cửa hôm nay. Bản 19/11 đặt đường hạ một nửa ở trendline 22,80. Lời đọc không nên nói như thể 23,00 chưa thủng.
- **Trendline của thế giá:** đây là đường hai điểm, dốc 0,99%/phiên, điểm neo B là đáy hôm qua. Giá thấp nhất 22,90 cách đường 0,10 (0,44%), tức là về sát chứ chưa chạm. Khác phiên 18/11 (rút chân từ 22,60, đóng cửa sát đỉnh), phiên này đóng sát đáy với râu dưới 6,67%, chưa thấy lực mua đỡ ở đường.
- MA lấy của FireAnt (`cts-fireant.ma.json`: "MA Cross 50 200 21.47 22.50"). Thẻ xanh dương 23,68 trên trục là điểm giao cắt của MA Cross, không phải MA. EMA50 22,07 / SMA200 22,50 của terminal chỉ là ngữ cảnh.
- **Không vẽ:**
  - hỗ trợ 22,70: chỉ 0,10 dưới trendline ở nến cuối (~3 px trên ảnh); trendline đã giữ vai hỗ trợ ở beat 1
  - hỗ trợ 21,65 và 20,80
  - kháng cự 24,65 và 27,20
  - đỉnh 52 tuần 29,40
  - trendline kháng cự 23,78 (trùng 23,80)
  - tín hiệu breakdown_potential 19/11 và trendline của terminal
  - bộ lọc của mã (RS Strong) không nói trong lời
