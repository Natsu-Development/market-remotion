# SSI · 2026-11-05 — kiểm định MA50 (ma50-test)

SSI đứng giá 20,40 ở phiên thứ hai của xu hướng tăng xác nhận. Phiên 5/11 vượt đỉnh 22/10 20,60 lên 21,00 nhưng bị bán từ trendline giảm từ đỉnh 19/5, về sát MA50 20,20 của FireAnt. Giá giữ được MA50 (+0,99%) với khối lượng +64% so TB20, nhưng còn dưới MA200 21,69, MA50 nằm dưới MA200, đỉnh và đáy dao động vẫn thấp dần, cách đỉnh 52 tuần 27,98 là −27,1%. RS 1M 82 nhưng RS 52W chỉ 42.

**Bối cảnh:** VN-Index 1740,73, +0,44%, phiên thứ hai của Xu hướng tăng xác nhận (FTD 4/11), 0/25 phiên phân phối. Chỉ số vẫn dưới MA50 1770,38 / MA200 1791,77 của FireAnt. SSI là mã người dùng chọn (`screener.requested[2]`, chat 16:10), sàn HOSE, bước giá 0,05; chiếu sau VPI, BAF, TCH, CTS.

**Price action:**
- **Cấu trúc:** xu hướng giảm theo đỉnh/đáy dao động (measure): đỉnh 22/10 20,60 thấp hơn đỉnh 18/9 21,65, đáy 2/11 18,50 thấp hơn đáy 9/10 18,65 (cách 0,8%, ngoài dải "ngang nhau" 0,5%). Trên ảnh: giá đi ngang-giảm dưới trendline từ đỉnh 19/5 suốt từ tháng 5; MA50 đi ngang quanh 20,20 từ tháng 8, MA200 dốc xuống phía trên.
- **Kháng cự:**
  - Gần nhất 20,60: đỉnh 22/10 (cụm với đỉnh 13/8), cũng là đỉnh 20 phiên (pivot).
  - Trên đó 21,00: cụm đáy tháng 5–7 thành kháng cự (measure đo 21,02, 37 phiên chạm), trùng giá cao nhất phiên 5/11; rồi đỉnh 18/9 21,65 sát MA200 21,69.
- **Hỗ trợ:** gần nhất 19,70 (đáy 14/9, 38 phiên chạm), rồi 19,20 (đáy 19/8), rồi 18,50 (đáy 9/10 và 2/11).
- **Trendline:**
  - Kháng cự 19/5 (22,98) → 18/9 (21,65), 21,12 ở nến cuối, 5 lần chạm (19/5, 8/7, 27/8, 17/9, 5/11), dốc −0,07%/phiên, không đỉnh nào xuyên. Phiên 5/11 lên 21,00, trong 1% của đường, rồi bị bán. Vẽ.
  - Hỗ trợ 28/7 (đáy 52 tuần 17,34) → 2/11 (18,50), 18,55 ở nến cuối, 2 lần chạm, thấp hơn giá đóng cửa 9,96%. Không vẽ (rơi khỏi cận cảnh).
  - Hỗ trợ 28/7 → 9/10, 19,15 ở nến cuối: bị thủng 2/11, phiên 4/11 đóng cửa lại trên nó. Không vẽ.
- **Ba nến cuối:**
  - 3/11: 19,05 → 19,15, thấp 18,75, nến rút chân, inside.
  - 4/11: 19,25 → 20,40, biên rộng 19,20–20,45 (2,78 lần TB20), đóng cửa sát đỉnh phiên, KL +172% so TB20 (measure, priceAction.candles) — lên lại trên MA50.
  - **5/11:** mở 20,70 (+1,47%), cao 21,00, thấp 20,25, đóng 20,40 (0,00%). Đóng cửa ở 20% biên độ, râu trên 40%, thân đỏ 40%, biên 1,51 lần TB20, KL +64% so TB20. Read đã đo: râu trên dài, bị bán từ 21,00; biên rộng.
- **Ảnh FireAnt:** sau cú giảm tháng 7 về đáy 52 tuần, giá hồi và đi ngang quanh MA50 từ tháng 8, các đỉnh 27/8, 18/9, 22/10 thấp dần dưới trendline giảm. Hai nến cuối: thân xanh dài 4/11 trên cột khối lượng cao nhất vùng, rồi nến đỏ râu trên 5/11 dừng ở vùng MA200/trendline.

| Ô | Kết quả | Số |
|---|---|---|
| Giá trên MA50 | ✓ | 20,40 so với 20,20 (+0,99%) |
| Giá trên MA200 | ✗ | 20,40 so với 21,69 (−5,95%) |
| MA50 trên MA200 | ✗ | 20,20 so với 21,69 |
| Trong vòng 25% dưới đỉnh 52 tuần | ✗ | −27,1% (đỉnh 27,98 ngày 5/3) |
| Trên đáy 52 tuần ít nhất 30% | ✗ | +17,65% (đáy 17,34 ngày 28/7) |
| RS 1M và RS 52W từ 70 | ✗ | 82 / 42 |
| Không kéo xa MA50 quá 25% | ✓ | +0,99% |
| Phiên tăng có KL từ +40% TB20 | — (n/a) | 0,00%, KL +64% |
| Phiên giảm không kèm KL từ +40% TB20 | — (n/a) | đứng giá |
| Đóng cửa trên đỉnh 20 phiên trước | ✗ | 20,40 so với 20,60 (−0,97%) |
| Giữ giá khi chỉ số giảm | — (n/a) | chỉ số +0,44% |
| Đỉnh sau cao hơn, đáy sau cao hơn | ✗ | đỉnh 20,60 < 21,65 · đáy 18,50 < 18,65 |
| Đóng cửa trên trendline hỗ trợ | ✓ | 20,40 so với 18,55 (+9,96%) |
| Đóng cửa ở nửa trên biên độ | ✗ | 20% |

**Chi tiết của scene:** Kiểm định MA50: phiên 5/11 bị bán từ 21,00 về thấp nhất 20,25, chỉ trên MA50 20,20 của FireAnt, rồi đóng cửa 20,40, cách MA50 0,99%.

**Mark:**
- **Beat 1 (toàn cảnh, 5 mark):**
  - MA50 · 20,20 (xanh lá; đường của người đang giữ), MA200 · 21,69 (vàng; đường của người chưa có hàng).
  - Trendline kháng cự · 21,12 (19/5 → 18/9, vàng).
  - Kháng cự · đỉnh 22/10 20,60 (vàng), Hỗ trợ · đáy 14/9 19,70 (xanh lá).
- **Beat 2 (cận nến cuối, zoom 1,8, 1 mark):** nến 5/11, read upper-wick, "Râu trên · bị bán từ 21,00" (đỏ).
- **Beat 3 (Hành động, từ `roles`):** plate đỏ "Đang giữ: dưới 20,20 thoát hết" dưới MA50; plate trắng "Chưa mua: dưới 21,69 đứng ngoài" ở MA200.
- Chạy thử bố cục (fireantLeaderVisual, không ghi file): đủ nhãn ở cả ba beat, không cảnh báo.

**Nếu … thì:**
- Nếu đóng cửa vượt 20,60 thì giá lấy lại đỉnh 22/10 mà phiên 5/11 vượt nhưng không giữ được; bên trên còn trendline giảm từ đỉnh 19/5 (21,12 ở nến cuối) và MA200 21,69.
- Nếu giữ được trên MA50 20,20 thì nhịp kiểm định MA50 còn hiệu lực: phiên 5/11 bị bán từ 21,00 nhưng vẫn đóng cửa trên MA50.
- Nếu đóng cửa dưới MA50 20,20 thì giá trở lại dưới cả MA50 và MA200, phiên tăng 4/11 bị xoá; hỗ trợ kế là đáy 14/9 19,70.

**Đang giữ:** below-ma200. Giữ khi còn trên MA50 20,20 · thoát hết khi đóng cửa dưới MA50 20,20 (mã dưới MA200, nên không có bậc hạ một nửa).

"Đang giữ, thủng MA50 ở 20,20 thì thoát hết."

**Chưa có hàng:** below-ma. Khi giá còn dưới MA200 ở 21,69 thì đứng ngoài.
- Bậc kế: đóng cửa lại trên MA200 21,69, qua luôn trendline giảm 21,12, thì bảng §6c mới xét tới chờ vượt hay chờ kiểm định.

"Chưa có hàng thì đứng ngoài, giá dưới MA200."

**Chưa có / không dùng:**
- MA của FireAnt lấy từ legend (20,20 / 21,69); thẻ MA200 trên trục khớp 21,69. EMA50 19,97 / SMA200 21,69 của terminal chỉ là ngữ cảnh.
- **Báo đạo diễn, thế giá:** measure liệt kê breakout-rejected đầu tiên; TCH (RS 1M 94) giữ thế đó, CTS giữ breakout-failed, nên SSI là ma50-test. Lượt validator đầu (TCH.json chưa có) đòi breakout-rejected; khi TCH.json có, SSI hợp lệ. Nếu TCH đổi thế, soát lại SSI.
- Về price action, phiên 5/11 là một lần vượt đỉnh bị bán từ đỉnh (giá cao 21,00 trên 20,60, đóng cửa lại dưới): verdict và read nói rõ, không gọi là vượt đỉnh.
- Hai vai hợp với chart: mã chưa ở giai đoạn 2 (MA50 dưới MA200, đỉnh đáy thấp dần) và vừa bị bán từ trendline giảm. Trendline giảm chưa bị phá (chỉ chạm), nên không phải downtrend-break. Không đổi chữ của `roles`.
- Không vẽ: kháng cự 21,00 (mark nến mang giá đó), đỉnh 18/9 21,65 (sát MA200), hỗ trợ 19,20 và 18,50, hai trendline hỗ trợ (18,55 và 19,15, kể ở trên), đỉnh 52 tuần 27,98 (5/3, ngoài khung ảnh từ 16/4), hộp khối lượng.
- Tín hiệu và trendline của terminal không lên màn hình. Bộ lọc của mã không nói trong lời.
