title: Mở đầu · Vì sao cần hệ thống giao dịch
name: intro
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Bản vox (V0Intro, content/wb-intro.json, 24/10), người dùng: "Also have the scene to define: Các thành phần của một hệ thống
# giao dịch, combine the scene 04 and 05 to a scene." — scene 04 mới `wb-intro-parts` (concept, ngay sau concept): năm thành phần
# theo thứ tự dùng — thị trường chung · chọn cổ phiếu · điểm mua (mẫu hình giá) · cắt lỗ · điểm bán — mỗi dòng một icon, tên và
# câu hỏi nó trả lời; không nhắc phần nào của chuỗi (sửa 7 vẫn giữ). Principle + counterpoint gộp thành MỘT scene (id
# `wb-intro-principle`, eyebrow "Có và không có hệ thống"): phép tính lỗ nguyên văn, rồi không có / có hệ thống trên hai nửa
# đối xứng (GỒNG LỖ / CHỐT LÃI). Số scene giữ 8. Bản tối (content/intro.json, M0Intro) không đổi; các mục dưới là của bản tối.

# Vòng soát 3 (9/10 ~12:00; đạo diễn + một trader từng thua lỗ, phiên điều phối gộp thành fixes-82.md): hộp hook "Mua đúng lúc
# nguy hiểm"; nỗi đau thêm giấu cả nhà, bình quân giá để gỡ, bán đúng đáy rồi lần sau vẫn mua đuổi; concept: "tuân thủ" cụ thể (chạm
# điểm cắt lỗ là bán, kể cả lúc đang tiếc), bốn câu hỏi mua gì · mua lúc nào · bán khi nào · khi nào đứng ngoài; principle tách câu 1;
# counterpoint viết lại ("lãi tưởng mình giỏi, lỗ thì đổ tại lái"); mechanism "đừng bắt đáy"; warning bám các pha, "có hệ thống vẫn
# có lỗ, nhưng lỗ nhỏ", câu cầu nối có beat vàng và khung kéo ra cả năm (về sau bỏ ở sửa 7); outro bỏ "trong tám
# phần". Đếm chữ theo verify (khoảng trắng): bỏ 'xuống', 'dần', 'lại' (nỗi đau) và 'rồi', 'lệnh' (warning) để không vượt 58.
#
# Bản 4 (9/10, sáng), người dùng qua phiên điều phối: "In the intro, say more about the pain of loss and lost of control when
# trading. Using humannize skill to verify all of the text of this intro video after change." — thêm scene nỗi đau ngay sau hook
# (id intro-pain trong content/intro.json), toàn bộ chữ của reel qua /humanizer ở phiên điều phối.
#
# Phần MỞ ĐẦU, bản 2 (8/10, tối). Bản 1 (đã render, commit 1ff1250) mở bằng SHB và dẫn qua SEPA, tám phần trên MSB — người
# dùng bác: "Not need mention the technical concept of trading-system on the intro like: MA200 and not need get the example in
# the intro. Just have a hook attractive and introduce about the trading-system and its important", rồi qua phiên điều phối
# remotion-market-af: "the intro just introduce about the trading-system and the importance of it, not need the content of
# Minervini system. The intro scene follow the purpose, importance, diff from not have trading-system and have trading-system,
# how's it working overall with the market and behavior of trader who have trading-system and not."
#
# Luật cứng của bản này: KHÔNG thuật ngữ kỹ thuật (MA200, MA50, pivot, RS, VCP, FTD, phiên phân phối, Trend Template, SEPA),
# KHÔNG ví dụ cổ phiếu, KHÔNG mã nào. Hình là VN-Index (chỉ số, không phải cổ phiếu): ảnh FireAnt tháng 2016 → 2026 và tuần
# 2025 → 2026 làm cảnh nền không nhãn; ảnh ngày 3 → 10/2026 cho hai scene thị trường và hành vi, nhãn chỉ có chữ. Chữ số trên
# màn hình chỉ ở phép tính lỗ của scene 04 (headline và chart, sửa 6 của người dùng). Mở đầu KHÔNG nêu tên tác giả hệ thống nào
# và không nhắc phần nào của chuỗi (sửa 7 của người dùng: "not need mention any part of this chain of video on the intro").
#
# Arc: hook → nỗi đau thua lỗ và mất kiểm soát (bản 4) → mục đích → tầm quan trọng → không có và có hệ thống → hệ thống làm việc với thị trường ra sao → hành vi của
# trader không có và có hệ thống → outro: cùng xây hệ thống giao dịch của chính bạn. Nền đi đúng mạch: xanh (hiểu) → nâu đỏ (thị trường
# và sai lầm) → navy.
# Giọng: một trader nói với một người đang tự giao dịch bằng cảm giác. Chữ của nghề nhưng phổ thông: quy tắc, điểm mua, điểm
# thoát, cắt lỗ, chốt lời, xu hướng tăng, điều chỉnh, đi ngang, mua đuổi, gồng lỗ, bình quân giá xuống, bán tháo, đứng ngoài,
# về bờ, kỷ luật. Không hứa lãi, không hype, không số liệu không có nguồn ("90% trader thua lỗ" là truyền miệng — cấm).
# Ngân sách: hook 22 · concept 36 · principle 38 · counterpoint 40 · mechanism 42 · warning 48 · outro 32 → ~70 giây.

## hook · image
src: public/shots/system/intro/vnindex-monthly.png
source: fireant.vn
caption: VN-INDEX · NẾN THÁNG · MƯỜI NĂM LÊN XUỐNG
Bản 3 (9/10, người dùng: "the scene 1 of the intro not introduce about the trading-system, just some word like: Tại sao bạn
luôn thua lỗ trên thị trường chứng khoán, luôn giao dịch trong khi không biết mình đang làm gì, không biết lúc nào là thị trường
nguy hiểm, video này sẽ giúp bạn nhìn lại & hướng dẫn bạn thoát khỏi vòng lặp trên … enrich it and connect with other scene").
Bản 4, người dùng sửa trước khi duyệt: "Edit the Mua theo phím to Mua theo dam dong, mua theo tin tuc, mua khi fomo" — câu 2 là
"Mua theo đám đông, mua theo tin tức, mua khi FOMO, bán theo cảm xúc, không biết mình đang làm gì.", headline beat 0 "Đám đông,
tin tức, FOMO", nhãn counterpoint "Theo đám đông: gồng lỗ"; FOMO đọc "phô mô" (voice.lexicon của content/system/rules.json).
Sửa 2 của người dùng ("This text on scene 01 seem not relate to the scene 02 … the word say help and find the road must be the
end of all scene talk about the painful"): lời hứa rời hook, thành câu cuối của scene nỗi đau; hook kết bằng "…, và cứ thế lặp lại."
Hook KHÔNG nhắc "hệ thống": nêu ba nỗi đau — (a) cứ thua lỗ, (b) giao dịch mà không biết mình đang làm gì, (c) không biết lúc
nào thị trường nguy hiểm — và cái vòng cứ thế lặp lại. Scene nỗi đau ngay sau (bản 4) kể cảm giác thua lỗ và mất kiểm soát; ba scene sau trả lời: concept (b, hệ thống là thứ
đang thiếu — lần ĐẦU gọi tên), principle (a), mechanism (c); warning gọi lại "vòng lặp". Câu đầu ≤ 10 chữ. Beat 0: cận cú sập 2022,
hộp đỏ "Nguy hiểm mà không biết" (nỗi đau c). Beat 1: kéo ra mười năm, "Rồi cứ thế lặp lại". Eyebrow "Mở đầu · Xây hệ thống giao dịch" (sửa 7: không còn nhãn chuỗi).

## warning · image
act: blue
src: public/shots/system/intro/vnindex-monthly.png
source: fireant.vn
caption: VN-INDEX · NẾN THÁNG · TỪ ĐỈNH XUỐNG ĐÁY
NỖI ĐAU THUA LỖ VÀ MẤT KIỂM SOÁT (bản 4; id intro-pain trong content/intro.json — enrich sẽ đặt tên khác vì reel có hai
warning, đừng chạy enrich đè lên reel đã gộp). Kết bằng lời hứa dời từ hook (sửa 2 của người dùng): "Video này giúp bạn nhìn lại và tìm đường thoát khỏi vòng lặp
đó." — concept ngay sau mở bằng "Thứ bạn đang thiếu là một hệ thống giao dịch…". Cảm giác thua lỗ kể bằng giọng người trong cuộc, không số, không mã: mua xong là
giảm, tài khoản đỏ dần; cắt thì tiếc, gồng thì sợ; giấu cả nhà; bình quân giá để gỡ; mất kiểm soát — bảng nhảy
đâu, bấm theo đó; hoảng loạn bán sạch đúng đáy, giá tăng, lần sau vẫn mua đuổi (vòng soát 3). Không liệt kê hành vi (đó là việc của warning cuối reel); concept
ngay sau gọi tên thứ đang thiếu ("Thứ bạn đang thiếu là một hệ thống giao dịch") và "trước khi bảng điện bắt đầu nhảy" là câu trả lời. Hình: chính cú sập 2022 mà hook đóng hộp —
cảm xúc dọc cú sập: "Hưng phấn" ở đỉnh 1/2022 (beat 0), "Hy vọng" ở nhịp hồi 8/2022 và "Lo sợ" ở cú rơi 9–10/2022 (beat 1),
cận cú rơi lúc mất kiểm soát (beat 2), lia tới đáy 11/2022 với "Hoảng loạn" (beat 3), rồi kéo ra cả cú sập ở lời hứa
"nhìn lại" — bốn cảm xúc cùng hiện (beat 4). Nền xanh (act blue) để nền không đi lùi trước concept.

## concept · image
src: public/shots/system/intro/vnindex-weekly.png
source: fireant.vn
caption: VN-INDEX · NẾN TUẦN · MỘT NĂM BIẾN ĐỘNG
MỤC ĐÍCH — THỨ ĐANG THIẾU (trả lời nỗi đau b; lần đầu gọi tên hệ thống, câu 1 "Thứ bạn đang thiếu là một hệ thống giao dịch: …";
sửa 3 của người dùng: "not need the word 'Loi thoat' but still the word direction the trader to the trading-system"; eyebrow
"Hệ thống giao dịch"; sửa 4 trên khung beat 0: "It must be he thong & tuan thu he thong giao dich do" — headline "Có hệ thống và
tuân thủ nó", câu 2 "Bạn trả lời hết lúc còn tỉnh táo, rồi tuân thủ nó khi bảng điện bắt đầu nhảy.", beat 1 "Tuân thủ khi bảng nhảy"). Hệ thống giao dịch là bộ quy tắc viết ra TRƯỚC khi đặt lệnh: mua gì, mua lúc nào, bán lúc nào (cắt lỗ, chốt lời),
và lúc nào đứng ngoài. Mỗi quyết định được nghĩ khi còn tỉnh táo, không phải lúc bảng điện nhảy. Beat 0: wide một năm.
Beat 1: cận một đoạn biến động mạnh. Không số.

## principle · image
src: public/shots/system/intro/vnindex-monthly.png
source: fireant.vn
caption: VN-INDEX · NẾN THÁNG
Sửa 5 của người dùng (9/10): "Make it more clearly and the emphasize the important of the trading-system with lost control and the
ability to get the money loss" — bốn câu, một câu một beat: phép tính lỗ (hai số, cụm khoá nguyên văn) → lỗ càng sâu càng khó gỡ →
không có hệ thống thì mất kiểm soát, cảm xúc quyết định lỗ sâu tới đâu → có hệ thống thì cắt lỗ viết sẵn, lỗ dừng khi còn gỡ
được. Hình: mũi tên đỏ cả cú giảm 2018 → 2020; beat 3 đoạn xanh "Cắt lỗ viết sẵn" ngay dưới đỉnh 2018 (không số).
Sửa 6 của người dùng: "also include the percent of the loss on the image to easy visual" — trên chart: hai mức dưới đỉnh 4/2018
(1211,34) "−20% → +25%" và "−50% → +100%" (system.lossMath; không in giá của mức), từ beat 0, ở hai khoảng trống sát
mức; cú giảm thật "2018 → 2020: −46,4%" (system.fall2018, SSI tháng 1211,34 → 649,1, measure.mjs) bên phải đáy 3/2020, beat 1–2.
TẦM QUAN TRỌNG. Hai lý do: lỗ thì cộng dồn — lỗ hai mươi phần trăm cần lãi hai mươi lăm, lỗ một nửa cần lãi gấp đôi mới về
bờ (system.lossMath, đọc tối đa hai số) — nên giữ lỗ nhỏ quan trọng hơn tìm mã tăng mạnh; và không có quy tắc thì cảm xúc ra
quyết định — sợ lỡ khi giá chạy, hy vọng khi giá giảm. Beat 0: máy đi xuống theo cú giảm. Beat 1: kéo ra thấy cả chu kỳ.

## counterpoint · image
src: public/shots/system/intro/vnindex-weekly.png
source: fireant.vn
KHÔNG CÓ và CÓ hệ thống, cùng một thị trường. Không có: mỗi lệnh là một lần đoán, lý do mua là tin đồn hay cảm giác, thắng
thua không biết vì đâu nên không sửa được. Có: mỗi lệnh có lý do viết sẵn, lỗ có giới hạn từ trước, lệnh nào sai thì biết sai
ở quy tắc nào. Phản biện niềm tin thật của người xem: "kinh nghiệm và cảm giác là đủ". Beat 0: nửa không có. Beat 1: nửa có.

## mechanism · image
src: public/shots/system/intro/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY 3/2026 → 10/2026
HỆ THỐNG LÀM VIỆC VỚI THỊ TRƯỜNG (trả lời nỗi đau c: câu cuối "Nhận ra pha là biết lúc nào thị trường nguy hiểm, khỏi phải đoán đỉnh đáy."; beat 3 kéo ra thấy cả ba pha). Thị trường đi theo pha: tăng, điều chỉnh, đi ngang — năm nay đủ cả ba. Mỗi pha, hệ thống
bảo một việc: pha tăng thì mua và giữ, pha điều chỉnh thì cắt lỗ và đứng ngoài, pha đi ngang thì kiên nhẫn chờ. Người có hệ
thống không đoán đỉnh đáy, chỉ nhận ra pha và làm đúng việc của pha đó. Beat 0: hộp "Tăng" và "Điều chỉnh". Beat 1: hộp
"Đi ngang". Nhãn chỉ có chữ.

## warning · image
src: public/shots/system/intro/vnindex-daily.png
source: fireant.vn
HÀNH VI, trên chính các pha đó (câu 1 gọi lại "vòng lặp" của hook). Không có hệ thống: mua đuổi ở đỉnh, gồng lỗ rồi bình quân giá xuống, cuối cùng bán tháo ở
đáy. Có hệ thống: điểm mua và điểm thoát viết sẵn, thoát khi thị trường chuyển pha, đứng ngoài lúc điều chỉnh, quay lại khi xu
hướng trở lại. Beat 0: ba nhãn đỏ. Beat 1: ba nhãn xanh. Không có câu cầu nối sang chuỗi (sửa 7 của người dùng bỏ câu đó và beat của nó).

## outro · outro
Một câu (sửa 7 của người dùng: "cung minh build trading system cua chinh ban nhe … I want the people identify this channel have
the chain of video to build own trading-system"): thả tim, chia sẻ, theo dõi Chứng Vịt, cùng mình xây dựng hệ thống giao dịch của
chính bạn. Headline "Thả tim, chia sẻ, theo dõi" / "Xây hệ thống của chính bạn"; thẻ "Cùng xây hệ thống giao dịch của chính bạn";
eyebrow "Hệ thống của chính bạn"; drift giữ. Không số, không thuật ngữ, không nhắc phần nào của chuỗi.
