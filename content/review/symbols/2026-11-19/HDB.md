# HDB · 2026-11-19 — chỉnh về hỗ trợ (pullback-to-support)

HDB giảm 0,45% trong phiên VN-Index giảm 0,79% về 1689,62, tức là giảm quá một nửa mức giảm của chỉ số, nhưng khối lượng thấp hơn TB20 36%. Đây là phiên thứ ba liên tiếp giá rút chân: đáy 21,85 sát hỗ trợ 21,75 và trendline hỗ trợ 21,74, đóng cửa 22,15 trên MA50 21,96 của FireAnt. Giá trên MA50 và MA200 20,72, MA50 trên MA200, cách đỉnh 52 tuần 23,45 là 5,5%, RS 52W 93 còn RS 1M 61. Giá vẫn đi ngang trong nền 20 phiên 21,40–22,90 dưới kháng cự 22,70, và vẫn dưới trendline ngắn từ đáy 3/11 đã thủng phiên 16/11 (23,10 hôm nay). Thị trường ở xu hướng tăng xác nhận (FTD 4/11); 19/11 là phiên giảm thứ ba liên tiếp của chỉ số nhưng không phải phiên phân phối: 3 phiên phân phối, còn 2 phiên nữa tới mức nguy hiểm.

**Price action:**
- **Cấu trúc:** đi ngang (measure: range — hai đỉnh ngang nhau, đáy sau thấp hơn đáy trước). Đỉnh 6/11 22,60 → 16/11 22,70; đáy 27/10 21,75 → 3/11 21,40. Từ đỉnh 28/10 giá nằm trong nền 20 phiên 21,40–22,90, trên MA50 dốc lên. Nến cuối không vượt đỉnh 16/11, không đóng cửa thủng đáy 3/11.
- **Kháng cự:** 22,70 (cụm đỉnh 28/10 · 6/11 · 16/11, 21 phiên chạm), trần của nền từ sau đỉnh 28/10. Trên nữa: 22,90 (đỉnh 28/10, pivot 20 phiên), rồi 23,45 (đỉnh 52 tuần 14/10, 3 phiên chạm).
- **Hỗ trợ:** 21,75 (cụm 23/9 · 2/10 · 27/10, 32 phiên chạm), ngay dưới MA50 21,96. Kế đó 21,40 (đáy 3/11, 49 phiên chạm), mép dưới nền.
- **Trendline hỗ trợ đang hiệu lực (measure):** 14/9 (20,38) → 3/11 (21,40), 21,74 ở nến cuối, 5 lần chạm (14/9, 29/9, 6/10, 3/11, 17/11), không đáy nào xuyên, giá đóng cửa trên đường 1,89%. Trùng gần như đúng hỗ trợ 21,75.
- **Trendline dài từ đáy 28/7 — VẪN CÒN GIỮ, và hôm nay giá chạm đúng nó:** 28/7 (18,81) → 3/11 (21,40), 21,86 ở nến cuối, dốc 0,21%/phiên, 3 lần chạm (28/7, 3/11, 17/11). Đáy phiên 19/11 21,85 nằm dưới đường 0,06% (trong ngưỡng xuyên 0,5% của method), giá đóng cửa trên đường 1,31%; không giá đóng cửa nào dưới đường. Số tính trên nến /analyze bằng chính `trendlinesOf` của method (`support.all`), không đọc pixel. Không có trong `numbers[]` (measure chọn đường 14/9 vì 5 lần chạm) nên không vẽ, không lên lời.
- **Trendline vừa thủng (tin của phiên 16/11):** 3/11 (21,40) → 11/11 (22,25), 23,10 ở nến cuối, 3 lần chạm, dốc 0,66%/phiên. Đường NGẮN của nhịp hồi từ đáy 3/11; hôm nay nó đã trên kháng cự 22,70 và đỉnh 20 phiên 22,90, cách giá đóng cửa 4,11%.
- **Trendline giảm 14/10 → 16/11:** 22,60 ở nến cuối, 4 lần chạm (14/10, 28/10, 12/11, 17/11). Giá nén giữa đường này và trendline hỗ trợ 21,74. Không vẽ (xem dưới).
- **Ba nến cuối:**
  - 17/11 (22,20 / 22,45 / 21,90 / 22,40): rút chân, lực mua đỡ từ 21,90; đóng cửa sát đỉnh phiên. KL −25% so TB20.
  - 18/11 (22,20 / 22,40 / 21,95 / 22,25): nến inside, rút chân từ 21,95. KL −32%.
  - 19/11 (22,10 / 22,35 / 21,85 / 22,15): mở cửa thấp hơn giá đóng cửa hôm trước 0,67% (trong biên phiên trước, không phải khoảng trống), râu dưới 50%, râu trên 40%, thân 10%, đóng cửa ở 60% biên độ; biên bằng 0,97 lần TB20, KL −36% so TB20. Read: nến rút chân, lực mua đỡ từ 21,85.
- **Ảnh FireAnt:** đi ngang từ tháng 5 tới đầu tháng 10, MA50 (xanh) cắt lên MA200 (cam) giữa tháng 8 (dấu + xanh dương của MA Cross, thẻ 20,16). Phiên 9/10 vượt vùng đi ngang với khối lượng lớn, lên 23,45 ngày 14/10, rồi chỉnh với đỉnh thấp dần. Ba nến cuối có râu dưới xuyên qua đường MA50 rồi đóng cửa trên nó; cột khối lượng thấp dần (nhịp chỉnh từ pivot có KL thấp hơn phiên tạo đỉnh 28/10 42,73%).

| Ô | Kết quả | Số |
|---|---|---|
| Giá trên MA50 | ✓ | 22,15 so với 21,96 (+0,87%) |
| Giá trên MA200 | ✓ | 22,15 so với 20,72 (+6,9%) |
| MA50 trên MA200 | ✓ | 21,96 so với 20,72 |
| Trong 25% dưới đỉnh 52 tuần | ✓ | −5,5% (đỉnh 23,45 ngày 14/10) |
| Trên đáy 52 tuần ít nhất 30% | ✗ | +25,14% (đáy 17,70 ngày 16/12/2025) |
| RS 1M và RS 52W từ 70 | ✗ | 61 / 93 |
| Không kéo xa MA50 quá 25% | ✓ | +0,87% |
| Phiên tăng có KL từ +40% TB20 | — (n/a) | phiên giảm |
| Phiên giảm không kèm KL lớn | ✓ | −0,45%, KL −36% so TB20 |
| Đóng cửa trên đỉnh 20 phiên trước | ✗ | 22,15 so với 22,90 (−3,28%) |
| Giữ giá khi chỉ số giảm | ✗ | chỉ số −0,79%, HDB −0,45%: giảm quá một nửa chỉ số |
| Đỉnh sau cao hơn, đáy sau cao hơn | ✗ | đỉnh 22,60 → 22,70 (ngang nhau) · đáy 21,75 → 21,40 |
| Đóng cửa trên trendline hỗ trợ | ✓ | 22,15 so với 21,74 (+1,89%, đường 14/9 → 3/11); đường 3/11 → 11/11 (23,10) đã thủng 16/11 |
| Đóng cửa ở nửa trên biên độ | ✓ | 60% |

**Chi tiết của scene:** Chỉnh về hỗ trợ: đóng cửa 22,15, dưới đỉnh 28/10 22,90 là 3,28%, sát hỗ trợ 21,75 (32 lần chạm), nơi trendline hỗ trợ từ đáy 14/9 đi qua ở 21,74; đáy phiên 21,85 chưa thủng mức đó, và giá vẫn đóng cửa trên MA50 21,96.

**Mark:**
- **Beat 1 (toàn cảnh, 5 mark):** MA50 · 21,96; MA200 · 20,72; Trendline hỗ trợ · 21,74 (14/9 → 3/11); Kháng cự · đỉnh 16/11 22,70; Hỗ trợ 21,75 · 32 lần chạm.
- **Beat 2 (cận nến cuối, zoom 1,8, 4 mark):** Rút chân · đỡ từ 21,85 (xanh, ở đáy phiên); Trendline vừa thủng · 23,10 (đỏ, 3/11 → 11/11, đường của hai vai); Kháng cự · đỉnh 28/10 22,90; Mép dưới nền · đáy 21,40 (đỏ).
- **Beat 3 (Hành động, scaffold dựng từ `roles`):** cả hai plate trên đường 23,10: đỏ "Đang giữ: dưới 23,10 hạ 1/2" dưới đường, trắng "Chưa mua: dưới 23,10 đứng ngoài" trên đường.

**Nếu … thì:**
- Nếu đóng cửa vượt 22,90, đỉnh 28/10, thì giá ra khỏi nền 20 phiên 21,40–22,90 qua mép trên, vượt luôn kháng cự 22,70; chuỗi đỉnh thấp dần từ đỉnh 14/10 bị phá.
- Nếu đóng cửa dưới 21,75 thì giá thủng hỗ trợ 32 lần chạm cùng trendline hỗ trợ 21,74 từ đáy 14/9, và đã mất MA50 21,96: ba phiên rút chân hết tác dụng, giá về đáy 3/11 21,40.
- Nếu đóng cửa dưới 21,40, đáy 3/11, thì đáy sau thấp hơn thêm một lần, nền 20 phiên vỡ qua mép dưới; MA200 20,72 là đường kế bên dưới.

**Đang giữ:** trendline-broken (bảng thường, `tight` = false). Đã thủng trendline ở 23,10 → hạ tỷ trọng một nửa. Nửa còn lại: giữ khi trên P1 = MA50 21,96; ngay dưới là trendline dài 21,86 (từ 28/7), hỗ trợ 21,75 và trendline 21,74 (từ 14/9), đều cách MA50 chưa tới 1,5% nên không thành bậc riêng; thoát hết dưới P2 = 21,40 (đáy 3/11, mép dưới nền). Lời: "Đang giữ, trendline đã gãy, hạ một nửa."

**Chưa có hàng:** trend-broken. Khi giá còn dưới trendline vừa thủng, ở 23,10 → đứng ngoài. Bậc kế phía trên: kháng cự 22,70, trendline giảm 22,60, đỉnh 28/10 22,90 (mép trên nền 20 phiên), trendline vừa thủng 23,10 (lên thêm khoảng 0,14 mỗi phiên), rồi đỉnh 52 tuần 23,45. Lời: "Chưa có hàng thì đứng ngoài, trendline đã thủng."

**Cho đạo diễn:**
- Thế giá: measure liệt kê trendline-break → trendline-test → pullback-to-support → ma50-test → pullback → base → trend. Các mã xếp trên theo RS 1M giữ breakout-failed (TCH 90), trendline-break (STB 87), pullback (KDH 85), trendline-test (CTS 85); HDB (61) lấy pullback-to-support. Validator: 0 lỗi với `--taken=breakout-failed,trendline-break,pullback,trendline-test`. Chạy không cờ lúc này còn 1 lỗi (đòi trendline-test) vì trên đĩa mới có STB.json; hết khi CTS.json (trendline-test) được ghi.
- Hai vai chép nguyên, không đổi chữ, và hôm nay VẪN như 16/11–18/11: cả hai đứng trên trendline NGẮN 3/11 → 11/11 đã thủng, 23,10 hôm nay, nằm trên kháng cự 22,70, trên đỉnh 20 phiên 22,90 và cách giá đóng cửa 4,11%. Người đang giữ được bảo hạ một nửa ở một đường mà giá phải vượt đỉnh nền mới lấy lại. Trong khi đó trendline dài từ đáy 28/7 (21,86) và đường 14/9 → 3/11 (21,74) đều còn giữ, ba phiên rút chân liền nhau giữ MA50, và đáy 21,85 hôm nay chạm đúng trendline dài. Người dùng đã bác kiểu đường ngắn này cho HDB (requests 2026-10-23-weekly: "Using long trendline before, in-present the price not violated this trendline").
- Đã đo, không đoán: hôm nay là phiên CUỐI đường 3/11 → 11/11 còn trong `broken` của method (nó chỉ khớp khi fit tới 12/11, đúng 5 phiên trước). Chạy `trendlinesOf` với bất kỳ nến phiên kế tiếp nào thì không còn đường thủng nào, nên class trendline-break mất từ phiên 20/11. Khi đó, nếu các số khác như hôm nay, `rolesOf` (chạy với cùng số đo, bỏ class trendline-break) cho người đang giữ `warning`: "Nếu đóng cửa lại dưới MA50 ở 21,96" → hạ tỷ trọng một nửa, plate "Đang giữ: dưới 21,96 hạ 1/2"; người chưa có hàng `wait-breakout`: "Nếu đóng cửa vượt 22,70 với khối lượng lớn" → mới mua, chưa vượt thì chờ, plate "Chưa mua: chờ vượt 22,70". Đường 28/7 (21,86) không có trong `numbers[]` nên không mang plate được nếu không đổi method. Đổi hôm nay là quyết định của người dùng hoặc đạo diễn (note trong requests).
- Bố cục: ở toàn cảnh, hỗ trợ 21,75 và trendline 21,74 gần như trùng nhau ở nến cuối, MA50 21,96 ngay trên; ở cận cảnh 22,70 (từ beat 1) / 22,90 / 23,10 cách nhau 0,20. Soát khung beat 1–3 trên review-page (plate-room).
- Case downtrend-break không áp dụng: HDB trong xu hướng tăng (trên MA200, MA50 trên MA200).

**Chưa có / không dùng:**
- EMA50 21,98 và SMA200 20,72 của terminal chỉ là ngữ cảnh. Trendline và tín hiệu của terminal (breakout_confirmed 10/11 ở 22,50) không dùng.
- KL 9.038M trên legend là số đọc từ ảnh, không dùng. MACD (đường MACD dưới đường tín hiệu, histogram −0,05) chỉ là ngữ cảnh.
- Thẻ 20,16 xanh dương và dấu + là MA Cross của FireAnt; vòng F/S là sự kiện.
- Trendline giảm 22,60 không vẽ (cận cảnh đã có 22,90 và 23,10, toàn cảnh có 22,70). Mức 21,23, run15 3,5%, low2Sessions 21,85 (case 6′ không áp dụng: P1 cách giá chưa tới 8%).
- Không ô nào pending.
