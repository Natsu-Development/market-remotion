# CTS · 2026-11-18 — kiểm định trendline (trendline-test)

CTS tăng 1,52% lên 23,35 trong phiên VN-Index giảm 1,37% về 1703,01 (phiên phân phối). Giá thấp nhất 22,60 về chạm trendline hỗ trợ đi lên từ đáy 2/11 (22,65) rồi đóng cửa sát đỉnh phiên 23,45, trên hỗ trợ 23,00. Đỉnh sau cao hơn đỉnh trước, đáy sau cao hơn đáy trước từ đáy 52 tuần 18,80. Nhưng giá còn dưới đỉnh 13/11 23,80 1,89%, khối lượng chỉ cao hơn TB20 23%, MA50 21,46 còn dưới MA200 22,50 và RS 52W 49 dù RS 1M 85: nhịp tăng từ đáy chưa thành xu hướng tăng giai đoạn 2. Thị trường Xu hướng tăng xác nhận đã có 3 phiên phân phối, còn 2 phiên nữa tới mức nguy hiểm.

**Bối cảnh (bản phiên 18/11):** VN-Index 1703,01, −1,37% (mở cửa ở đỉnh phiên 1723,04, thấp 1701,04, đóng cửa sát đáy), khối lượng 1,21 lần phiên trước — phiên phân phối thứ ba (6/11, 17/11, 18/11) của Xu hướng tăng xác nhận từ FTD 4/11; đáy nhịp hồi 1677,19. Ô `day` ✓: chỉ số giảm 1,37%, CTS tăng 1,52%. Mã người dùng chọn (screener.requested[0]); theo RS 1M, TCH (90) giữ breakout-failed — không có trong classes của CTS, nên CTS giữ thế đầu tiên của measure.

**Dữ liệu:** feed /analyze 18/11 của terminal thiếu nến 17/11; đạo diễn đã chèn lại (mở 22,50, cao 23,05, thấp 22,45, đóng 23,00 — feed 17/11 của terminal = VNDirect), ảnh FireAnt có đúng cây nến đó. Cấu trúc "up" (đỉnh 13/11 xác nhận đủ ba phiên sau) và điểm neo 17/11 của trendline đứng trên nến chèn — đừng kéo lại /analyze.

**Price action:**
- **Cấu trúc:** xu hướng tăng (HH/HL): đỉnh 13/11 (23,80) cao hơn đỉnh 27/10 (22,70); đáy 2/11 (20,20) cao hơn đáy 14/10 (18,80, đáy 52 tuần). Nến cuối chưa vượt đỉnh 23,80, chưa thủng đáy 20,20.
- **Kháng cự:** gần nhất 23,80 (đỉnh 13/11, cùng cụm với đỉnh 11/8, 24/8, 28/8 24,00; 16 phiên chạm) — đã chặn các lần lên 5/11, 10/11, 13/11. Xa hơn: 24,65, 27,20.
- **Hỗ trợ:** gần nhất 23,00 (đỉnh 5/8, 29 phiên chạm — các giá đóng cửa của hai tuần qua dồn ở 23,00–23,10), rồi 22,70 (38 phiên chạm), MA200 22,50, 21,65 (62 phiên chạm), MA50 21,46.
- **Trendline hỗ trợ:** 2/11 (20,20) → 17/11 (22,45), 22,65 ở nến cuối, 2 lần chạm, dốc 1,01%/phiên; giá thấp nhất 18/11 xuyên đường 0,24% (trong dung sai), đóng cửa trên đường 3,07%.
- **Trendline kháng cự (measure đo, không vẽ):** 8/7 (29,40, đỉnh 52 tuần) → 13/11 (23,80), 23,61 ở nến cuối, 4 lần chạm, dốc −0,21%/phiên — đường hai điểm, ở nến cuối chỉ cách 23,80 có 0,19.
- **Ba nến cuối:** 16/11 đóng cửa đúng đáy 22,50 · 17/11 mở 22,50, đóng 23,00 sát đỉnh 23,05 (KL −23% TB20) · **18/11** mở 22,85 (gap −0,65%), cao 23,45, thấp 22,60, đóng 23,35: thân 58,82%, râu dưới 29,41%, râu trên 11,76%, đóng cửa ở 88,24% biên độ, biên 1,03 lần TB20, KL +23%. Read đã đo: đóng cửa sát đỉnh phiên 23,45.

| Ô | Kết quả | Số |
|---|---|---|
| Giá trên MA50 | ✓ | 23,35 so với 21,46 (+8,81%) |
| Giá trên MA200 | ✓ | 23,35 so với 22,50 (+3,78%) |
| MA50 trên MA200 | ✗ | 21,46 so với 22,50 |
| Trong vòng 25% dưới đỉnh 52 tuần | ✓ | −20,6% (đỉnh 29,40 ngày 8/7) |
| Trên đáy 52 tuần ít nhất 30% | ✗ | +24,2% (đáy 18,80 ngày 14/10) |
| RS 1M và RS 52W từ 70 | ✗ | 85 / 49 |
| Không kéo xa MA50 quá 25% | ✓ | +8,81% |
| Phiên tăng có KL từ +40% TB20 | ✗ | +1,52%, KL +23% |
| Phiên giảm không kèm KL từ +40% TB20 | — (n/a) | phiên tăng |
| Đóng cửa trên đỉnh 20 phiên trước | ✗ | 23,35 so với 23,80 (−1,89%) |
| Giữ giá khi chỉ số giảm | ✓ | CTS +1,52%, chỉ số −1,37% |
| Đỉnh sau cao hơn, đáy sau cao hơn | ✓ | 22,70 → 23,80 · 18,80 → 20,20 |
| Đóng cửa trên trendline hỗ trợ | ✓ | 23,35 so với 22,65 (+3,07%) |
| Đóng cửa ở nửa trên biên độ | ✓ | 88,24% |

**Chi tiết của scene:** Giá thấp nhất phiên 18/11 22,60 về chạm trendline hỗ trợ nối đáy 2/11 (20,20) và đáy 17/11 (22,45), ở 22,65 phiên này, rồi đóng cửa 23,35 — trên đường 3,07%, ở 88% biên độ phiên.

**Mark:**
- **Beat 1 (toàn cảnh, 5 mark):** MA50 · 21,46 (xanh lá) · MA200 · 22,50 (vàng) · Trendline hỗ trợ · 22,65 (xanh lá, 2/11 → 17/11) · Kháng cự · đỉnh 13/11 23,80 (vàng) · Hỗ trợ · 23,00 (29 lần chạm) (xanh lá).
- **Beat 2 (cận nến cuối, 1 mark, zoom 1,8):** nến 18/11, read close-near-high, "Đóng cửa 23,35 sát đỉnh phiên" (xanh lá); nhãn trendline 22,65 nằm ngay ở râu dưới của chính cây nến này.
- **Beat 3 (Hành động, từ `roles`):** plate đỏ "Đang giữ: dưới 23,00 hạ 1/2" dưới đường 23,00; plate trắng "Chưa mua: chờ vượt 23,80" trên đường 23,80.
- Cận cảnh dày đường: 23,80 / 23,35 / 23,00 / 22,65 / MA200 22,50 trong 1,30 — soát chỗ đặt nhãn từng beat.

**Nếu … thì:**
- Nếu đóng cửa vượt 23,80 thì giá vượt đỉnh 13/11, mức đã chặn các lần lên ở 5/11, 10/11 và 13/11, và ra khỏi nền hai tuần nằm trên MA200; cụm đỉnh tháng 8 ở cùng vùng giá.
- Nếu đóng cửa lại dưới 23,00 thì giá mất lại hỗ trợ như phiên 16/11; ngay dưới là trendline hỗ trợ 22,65 và MA200 22,50.
- Nếu đóng cửa dưới 22,65 thì trendline từ đáy 2/11 bị thủng, phiên kiểm định 18/11 thất bại; ngay dưới là MA200 22,50, rồi MA50 21,46.

**Đang giữ:** warning — giữ khi còn trên 23,00 (P1) · hạ tỷ trọng một nửa khi đóng cửa lại dưới 23,00 · thoát hết dưới trendline 22,65 (P2), ngay trên MA200 22,50.

"Đang giữ, thủng 23,00 thì hạ một nửa."

**Chưa có hàng:** wait-breakout — nếu đóng cửa vượt 23,80 với khối lượng lớn thì mới mua, chưa vượt thì chờ · bậc kế: đỉnh 28/8 24,00 cùng cụm ngay trên (+0,84%); phiên 18/11 KL +23% TB20, chưa tới +40%.

"Chưa có hàng, chờ vượt 23,80."

**Chưa có / không dùng:**
- **Báo đạo diễn — đường của người đang giữ:** 23,00 đã bị đóng cửa xuyên hai lần trong hai tuần — 5/11 (22,80) và 16/11 (22,50), lần nào cũng lấy lại ngay phiên sau; người giữ hạ một nửa ở 23,00 đã bị rung ra hôm 16/11. Đường cấu trúc là trendline 22,65 / MA200 22,50 ngay dưới (P2 chỉ thấp hơn P1 1,52%). Chép nguyên `roles` của measure, không đổi chữ.
- **Báo đạo diễn — trendline của thế giá:** đường hai điểm chạm, dốc 1,01%/phiên, điểm neo thứ hai là đáy hôm qua; "kiểm định" là lực mua đỡ nhịp giảm trong phiên, chưa phải một đường đã giữ nhiều lần. Với độ dốc đó đường chạm 23,80 sau khoảng 6 phiên (~26/11): biên 22,45–23,80 hẹp lại thành mũi nhọn (suy luận, không lên màn hình).
- aboveMa200Percent +3,78% là số đúng (23,35 / 22,50); trùng với % sai của terminal (23,35 / đóng cửa 16/11 22,50) chỉ vì MA200 cũng là 22,50.
- MA của FireAnt từ `cts-fireant.ma.json`: legend "MA Cross 50 200 21.46 22.50"; OCR đọc thẻ cam thành 27,5 nhưng ảnh in 22,50 và đường MA200 nằm đúng 22,50 trên trục — legend đúng. EMA50 22,03 / SMA200 22,50 của terminal chỉ là ngữ cảnh. Thẻ xanh dương trên trục giá không dùng.
- Trendline kháng cự 8/7 → 13/11 (23,61) không vẽ: đường hai điểm, đoạn giữa không chạm gì, ở nến cuối cách 23,80 có 0,19. Muốn thêm: trendline role resistance neo 2026-07-08 29.4 → 2026-11-13 23.8, price 23.61, "Trendline giảm · 23,61", beat 2.
- Không vẽ: kháng cự 24,65 và 27,20; hỗ trợ 22,70 (giữa 22,65 và 23,00), 21,65, đáy 2/11 20,20; đỉnh 52 tuần 29,40 (8/7). Tín hiệu breakout_confirmed 4/11 (23,05) và trendline của terminal không lên màn hình. Bộ lọc của mã (Volume spike, RS Strong) không nói trong lời.
