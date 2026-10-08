title: Hệ thống Minervini · Mở đầu · Vì sao cần hệ thống giao dịch
name: intro
symbol: VNINDEX
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Phần MỞ ĐẦU, bản 2 (8/10, tối). Bản 1 (đã render, commit 1ff1250) mở bằng SHB và dẫn qua SEPA, tám phần trên MSB — người
# dùng bác: "Not need mention the technical concept of trading-system on the intro like: MA200 and not need get the example in
# the intro. Just have a hook attractive and introduce about the trading-system and its important", rồi qua phiên điều phối
# remotion-market-af: "the intro just introduce about the trading-system and the importance of it, not need the content of
# Minervini system. The intro scene follow the purpose, importance, diff from not have trading-system and have trading-system,
# how's it working overall with the market and behavior of trader who have trading-system and not."
#
# Luật cứng của bản này: KHÔNG thuật ngữ kỹ thuật (MA200, MA50, pivot, RS, VCP, FTD, phiên phân phối, Trend Template, SEPA),
# KHÔNG ví dụ cổ phiếu, KHÔNG mã nào. Hình là VN-Index (chỉ số, không phải cổ phiếu): ảnh FireAnt tháng 2016 → 2026 và tuần
# 2025 → 2026 làm cảnh nền không nhãn; ảnh ngày 3 → 10/2026 cho hai scene thị trường và hành vi, nhãn chỉ có chữ. Không chữ số
# trên màn hình trừ "Phần 1" ở outro. Minervini chỉ được NÊU TÊN một lần, ở câu cầu nối cuối scene 6 — không giải thích gì
# về hệ thống của ông.
#
# Arc: hook → mục đích → tầm quan trọng → không có và có hệ thống → hệ thống làm việc với thị trường ra sao → hành vi của
# trader không có và có hệ thống (+ câu cầu nối) → outro mời sang phần 1. Nền đi đúng mạch: xanh (hiểu) → nâu đỏ (thị trường
# và sai lầm) → navy.
# Giọng: một trader nói với một người đang tự giao dịch bằng cảm giác. Chữ của nghề nhưng phổ thông: quy tắc, điểm mua, điểm
# thoát, cắt lỗ, chốt lời, xu hướng tăng, điều chỉnh, đi ngang, mua đuổi, gồng lỗ, bình quân giá xuống, bán tháo, đứng ngoài,
# về bờ, kỷ luật. Không hứa lãi, không hype, không số liệu không có nguồn ("90% trader thua lỗ" là truyền miệng — cấm).
# Ngân sách: hook 22 · concept 36 · principle 38 · counterpoint 40 · mechanism 42 · warning 48 · outro 32 → ~70 giây.

## hook · image
src: public/shots/system/intro/vnindex-monthly.png
source: fireant.vn
caption: VN-INDEX · NẾN THÁNG · MƯỜI NĂM LÊN XUỐNG
Câu đầu ≤ 10 chữ phải giữ người xem lại ngay, không dựng bối cảnh: một sự thật ngược trực giác về thua lỗ (lỗ một nửa thì
phải lãi gấp đôi mới về bờ — system.lossMath, nói bằng chữ) hoặc một tương phản hành vi (cùng một thị trường, người có quy
tắc và người không có kết thúc rất khác). Câu kế hứa điều reel trả lời: thứ tách hai người đó là một hệ thống giao dịch.
Beat 0: wide mười năm VN-Index (lên, sập, lên). Beat 1: máy trôi vào một cú sập lớn của chỉ số. Eyebrow "Minervini · Mở đầu".

## concept · image
src: public/shots/system/intro/vnindex-weekly.png
source: fireant.vn
caption: VN-INDEX · NẾN TUẦN · MỘT NĂM BIẾN ĐỘNG
MỤC ĐÍCH. Hệ thống giao dịch là bộ quy tắc viết ra TRƯỚC khi đặt lệnh: mua gì, mua lúc nào, bán lúc nào (cắt lỗ, chốt lời),
và lúc nào đứng ngoài. Mỗi quyết định được nghĩ khi còn tỉnh táo, không phải lúc bảng điện nhảy. Beat 0: wide một năm.
Beat 1: cận một đoạn biến động mạnh. Không số.

## principle · image
src: public/shots/system/intro/vnindex-monthly.png
source: fireant.vn
caption: VN-INDEX · NẾN THÁNG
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
HỆ THỐNG LÀM VIỆC VỚI THỊ TRƯỜNG. Thị trường đi theo pha: tăng, điều chỉnh, đi ngang — năm nay đủ cả ba. Mỗi pha, hệ thống
bảo một việc: pha tăng thì mua và giữ, pha điều chỉnh thì cắt lỗ và đứng ngoài, pha đi ngang thì kiên nhẫn chờ. Người có hệ
thống không đoán đỉnh đáy, chỉ nhận ra pha và làm đúng việc của pha đó. Beat 0: hộp "Tăng" và "Điều chỉnh". Beat 1: hộp
"Đi ngang". Nhãn chỉ có chữ.

## warning · image
src: public/shots/system/intro/vnindex-daily.png
source: fireant.vn
HÀNH VI, trên chính các pha đó. Không có hệ thống: mua đuổi ở đỉnh, gồng lỗ rồi bình quân giá xuống, cuối cùng bán tháo ở
đáy. Có hệ thống: điểm mua và điểm thoát viết sẵn, thoát khi thị trường chuyển pha, đứng ngoài lúc điều chỉnh, quay lại khi xu
hướng trở lại. Beat 0: ba nhãn đỏ. Beat 1: ba nhãn xanh. Câu cuối là câu cầu nối DUY NHẤT của reel: chuỗi này đi theo một hệ
thống hoàn chỉnh, của Mark Minervini, bắt đầu từ phần một — chỉ nêu tên, không giải thích.

## outro · outro
Một câu: thả tim, chia sẻ, theo dõi Chứng Vịt để xem phần một: bốn giai đoạn của một cổ phiếu. Headline dòng 2 đúng chữ
"Phần 1 · Bốn giai đoạn". Không số trong lời, không thuật ngữ.
