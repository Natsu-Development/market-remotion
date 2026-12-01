# CTS · 2026-11-23 — vượt đỉnh có khối lượng (breakout)

CTS tăng 3,21% lên 24,15 với khối lượng hơn TB20 50% trong phiên VN-Index tăng 0,49% lên 1697,14, ngày đầu của nỗ lực phục hồi mới sau khi phiên FTD 4/11 thất bại: giá đóng cửa vượt đỉnh 13/11 23,80 và phá trendline giảm nối các đỉnh từ cuối tháng 8 (23,78), đỉnh sau cao hơn đỉnh trước và đáy sau cao hơn đáy trước; nhưng MA50 21,56 còn dưới MA200 22,49, RS 52W 53 và giá mới trên đáy 52 tuần 18,80 là 28,46% — nhịp tăng từ đáy chưa thành xu hướng tăng giai đoạn 2, và đỉnh phiên 24,40 dừng ngay dưới kháng cự 24,65.

**Bối cảnh (bản phiên 23/11):** VN-Index 1697,14, +0,49%. Đáy phiên 1671,72 vẫn trên đáy 1666,41 của 20/11, nên đây là ngày 1 của nỗ lực phục hồi mới (FTD 4/11 thất bại hôm 20/11). Khối lượng bằng 0,8 lần phiên trước. Chưa có FTD nên `market.tight` = true và hai vai đã siết. Đang có 3/25 phiên phân phối, còn 2 phiên nữa là chạm mức nguy hiểm. Theo đạo diễn: HOSE 164 tăng / 136 giảm, khối ngoại bán ròng 407,1 tỷ, VIC kéo +6,06 điểm. Ô `day` là n/a vì chỉ số tăng. CTS là mã người dùng chọn (screener.requested[0]). Các mã soi trước giữ breakout-failed (TCH), pullback-to-support (SSI), trendline-break (STB) và trendline-test (HDG), nên CTS lấy breakout, cũng là thế đầu tiên measure liệt kê. CTS có trong danh sách tuần 20/11 (giá VƯỢT 23,80, chip MẠNH LÊN) và hôm nay đóng cửa trên mức đó.

**Price action:**
- **Cấu trúc:** xu hướng tăng (HH/HL). Đỉnh 13/11 23,80 cao hơn đỉnh 27/10 22,70; đáy 17/11 22,45 cao hơn đáy 2/11 20,20. Nến cuối vượt và đóng cửa trên đỉnh dao động gần nhất 23,80. Giá đóng cửa 24,15 là cao nhất từ 20/7.
- **Kháng cự:** 24,65 (đáy 26/6 của vùng giá tháng 6, 8 phiên chạm tính cả 23/11). Đỉnh phiên 24,40 dừng dưới nó. Xa hơn có 27,20 (đỉnh 23/6), 27,95 (đỉnh 17/7) và đỉnh 52 tuần 29,40 (8/7).
- **Hỗ trợ:** 23,80 (đỉnh 13/11, cùng cụm với các đỉnh 11/8, 24/8, 28/8; 17 phiên chạm). Trần cũ giờ thành hỗ trợ. Dưới nữa là 23,00 (31 phiên chạm, giữa vùng nền), rồi 22,45 (đáy 17/11) sát MA200 22,49.
- **Trendline giảm bị phá:** 28/8 (24,00) → 13/11 (23,80), 23,78 ở nến cuối, 5 lần chạm (28/8, 5/11, 10/11, 13/11, 19/11). Đường chỉ dốc −0,016%/phiên, thực chất là trần ngang. Phiên 23/11 là lần đầu giá đóng cửa trên nó (+1,57%).
- **Trendline hỗ trợ:** 2/11 (20,20) → 20/11 (22,65), 22,83 ở nến cuối, 2 lần chạm, dốc 0,87%/phiên, không đáy nào xuyên. Giá đóng cửa cao hơn đường 5,81%; giá thấp nhất phiên 23,05 chỉ cách đường 0,96%.
- **Ba nến cuối:**
  - 19/11: lên 23,65 rồi đóng 22,95 sát đáy phiên (râu trên 40%).
  - 20/11: nến bao trùm tăng 22,75 → 23,40, đóng ở đỉnh phiên, KL −15% TB20.
  - **23/11:** mở 23,45 (+0,21%, không phải khoảng trống giá), xuống 23,05, lên 24,40, đóng 24,15 ở 81,48% biên độ. Thân 51,85%, râu trên 18,52%, râu dưới 29,63%. Biên rộng gấp 1,58 lần TB20 (read đã đo: nến biên rộng 23,05–24,40), KL +50% TB20.

| Ô | Kết quả | Số |
|---|---|---|
| Giá trên MA50 | ✓ | 24,15 so với 21,56 (+12,01%) |
| Giá trên MA200 | ✓ | 24,15 so với 22,49 (+7,38%) |
| MA50 trên MA200 | ✗ | 21,56 so với 22,49 |
| Trong vòng 25% dưới đỉnh 52 tuần | ✓ | −17,9% (đỉnh 29,40 ngày 8/7) |
| Trên đáy 52 tuần ít nhất 30% | ✗ | +28,46% (đáy 18,80 ngày 14/10) |
| RS 1M và RS 52W từ 70 | ✗ | 88 / 53 |
| Không kéo xa MA50 quá 25% | ✓ | +12,01% |
| Phiên tăng có KL từ +40% TB20 | ✓ | +3,21%, KL +50% |
| Phiên giảm không kèm KL từ +40% TB20 | — (n/a) | phiên tăng |
| Đóng cửa trên đỉnh 20 phiên trước | ✓ | 24,15 so với 23,80 (+1,47%) |
| Giữ giá khi chỉ số giảm | — (n/a) | chỉ số +0,49% |
| Đỉnh sau cao hơn, đáy sau cao hơn | ✓ | 22,70 → 23,80 · 20,20 → 22,45 |
| Đóng cửa trên trendline hỗ trợ | ✓ | 24,15 so với 22,83 (+5,81%) |
| Đóng cửa ở nửa trên biên độ | ✓ | 81,48% |

**Chi tiết của scene:** Phiên 23/11 đóng cửa 24,15, vượt đỉnh 13/11 23,80 với khối lượng hơn TB20 50%. Đó cũng là giá đóng cửa đầu tiên trên trendline giảm nối đỉnh 28/8 với đỉnh 13/11 (23,78 ở nến cuối), đường đã chặn các đỉnh từ cuối tháng 8.

**Mark:**
- **Beat 1 (toàn cảnh, 5 mark):**
  - MA50 · 21,56 (xanh lá)
  - MA200 · 22,49 (vàng)
  - Trendline giảm bị phá · 23,78 (xanh lá, 28/8 → 13/11)
  - Kháng cự · đáy 26/6 24,65 (vàng)
  - Trendline hỗ trợ · 22,83 (xanh lá, 2/11 → 20/11)
- **Beat 2 (cận nến cuối, 3 mark, zoom 1,8):**
  - nến 23/11, read wide-range, "Nến biên rộng · 23,05–24,40" (trắng)
  - "KL +50%" trên cột khối lượng
  - đường "Hỗ trợ · đỉnh 13/11 23,80" (đỏ, role support): đường của người đang giữ và của nhánh dưới
- **Beat 3 (Hành động, từ `roles`):**
  - plate đỏ "Đang giữ: dưới 23,80 thoát hết" dưới đường 23,80
  - plate trắng "Chưa mua: đợi tạo nền" cạnh nến cuối
- **Chạy thử `fireantLeaderVisual` (đọc, không ghi file):** mọi plate đều có chỗ. Toàn cảnh rút nhãn trendline hỗ trợ thành "Trendline · 22,83". Cận cảnh lùi về zoom 1,2. Trendline 23,78 và đường 23,80 cách nhau 0,02, trùng nhau trên ảnh, nên cận cảnh có hai plate cho cùng một đường ("Trendline giảm bị phá · 23,78" và "Hỗ trợ · đỉnh 13/11 23,80"). Cần soát beat 2.

**Nếu … thì:**
- Nếu đóng cửa vượt 24,65 (đáy 26/6) thì giá vượt kháng cự gần nhất, mức mà đỉnh phiên 23/11 (24,40) vừa dừng ngay dưới, và trở lại vùng giá trước cú giảm cuối tháng 7.
- Nếu đóng cửa lại dưới 23,80 (đỉnh 13/11) thì vượt đỉnh thất bại: giá về lại dưới trần của các đỉnh từ tháng 8, cú phá trendline giảm 23,78 mất hiệu lực.
- Nếu đóng cửa dưới trendline hỗ trợ 22,83 thì nhịp tăng với đáy sau cao hơn đáy trước từ đáy 2/11 gãy; ngay dưới là MA200 22,49.

**Đang giữ:** warning (bảng siết: nỗ lực phục hồi chưa có FTD). Giữ khi còn trên 23,80 (P1, đỉnh 13/11 vừa vượt) · thoát hết khi đóng cửa lại dưới 23,80. Bản thường của case này là hạ tỷ trọng một nửa dưới 23,80 rồi thoát hết dưới P2 23,00.

"Đang giữ, thủng 23,80 thì thoát hết."

**Chưa có hàng:** downtrend-break — chưa mua vội, theo dõi và đợi cổ phiếu tạo nền ở nhịp hai (plate cạnh nến cuối, không có giá). Bậc kế: một nền mới giữ được trên 23,80, rồi đóng cửa vượt kháng cự 24,65 với khối lượng lớn. Trước hết thị trường cần một phiên FTD.

"Chưa có hàng thì chưa mua vội, theo dõi và đợi cổ phiếu tạo nền ở nhịp hai."

**Chưa có / không dùng:**
- **Đáng ngờ: "trendline giảm" gần như nằm ngang.** Đường 28/8 → 13/11 chỉ dốc −0,016%/phiên. Trên ảnh nó là trần ngang 23,80–24,00 của các đỉnh 11/8, 24/8, 28/8, 3/9, 13/11. Vì MA50 còn dưới MA200, measure đưa người chưa có hàng vào case downtrend-break ("đợi tạo nền ở nhịp hai"). Nhưng CTS đã đi ngang 12 phiên trong vùng 22,15–23,80 dưới trần đó (5/11–20/11), các đáy nâng dần (20,20 → 22,15 → 22,45 → 22,65). Phiên 23/11 là phiên vượt khỏi nền ấy, không phải nhịp 1 của một cú đảo chiều. "Chưa mua" vẫn hợp luật thị trường (nỗ lực phục hồi ngày 1, chưa có FTD), nhưng lý do "đợi tạo nền ở nhịp hai" đọc lệch chart. Tôi chép nguyên measure, không đổi chữ.
- **Đáng ngờ: case người đang giữ.** "warning" đến từ thế trendline-test: giá thấp nhất 23,05 cách trendline hỗ trợ 22,83 0,96%, vừa lọt ngưỡng 1%. Đó là nhịp rũ đầu phiên của một nến vượt đỉnh, không phải phiên kiểm định trendline; đường này cũng chỉ có 2 lần chạm. Không có thế đó thì case là trend-intact, và bản siết là "hạ tỷ trọng một nửa" dưới 23,80 thay vì "thoát hết". Đường vẫn là 23,80, chỉ khác mức hành động. Tôi chép nguyên.
- Khối lượng phiên vượt đỉnh đạt +50% TB20 (ngưỡng +40%) nhưng không lớn nhất tháng: 4/11 (4,24 triệu) và 6/11 (4,06 triệu) cao hơn 23/11 (3,40 triệu).
- Không có dấu hiệu chạy cạn sức: run15 13,38%, trên MA50 12,01%, cách điểm phá vỡ 23,80 1,47% (còn trong vùng 5%).
- MA lấy của FireAnt (`cts-fireant.ma.json`: "MA Cross 50 200 21.56 22.49"; đường xanh lá là MA50, đường cam là MA200). Thẻ xanh dương 23,68 trên trục giá là điểm giao cắt của MA Cross, không phải giá. EMA50 22,20 / SMA200 22,49 của terminal chỉ là ngữ cảnh. Khối lượng 3.404M trên legend là số đọc từ ảnh, không dùng.
- **Không vẽ:**
  - kháng cự 27,20, 27,95 và đỉnh 52 tuần 29,40
  - hỗ trợ 23,00 (giá đóng cửa xuyên qua nhiều lần)
  - đáy 17/11 22,45 (sát MA200 22,49) và đáy 6/11 22,15
  - khoảng trống giá phiên 20/7 phía trên 24,65 (giá cao nhất 20/7 25,10, giá thấp nhất 17/7 26,10)
  - tín hiệu breakout_confirmed 20,45 ngày 15/10 và trendline của terminal
  - bộ lọc của mã (Volume spike, RS Strong): không nói trong lời
