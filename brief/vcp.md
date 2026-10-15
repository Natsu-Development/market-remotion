title: Hệ thống Minervini · Phần 3 · Các mẫu hình giá — VCP và tích luỹ Wyckoff
name: vcp
symbol: VHM
ticker: daily
rules: content/system/rules.json
logo: logo/chung-vit.png

# Chuỗi "Hệ thống Minervini", phần 3/6 "Các mẫu hình giá" (14/10: "The part 5 will be: 'Các mẫu hình ...' It includes other pattern
# of the stock like: VCP, Wick-off accumulate. 2 pattern first."). LÀM LẠI 15/10, người dùng: "Revamp this part, let's get a image
# about this pattern, what's this pattern, using for what? What behaviour create this pattern of shark, after this explain each phase,
# its functional phase. After all all of its get a symbol and draw exactly the pattern geometry on its price and its each phase
# correspond." → MỖI mẫu hình đi đúng năm bước, theo thứ tự của người dùng:
#   1 · hình của mẫu hình (sơ đồ minh hoạ, scripts/system/schematic.py — không số, không chữ vẽ sẵn; mọi tên là mark)
#       + mẫu hình là gì, dùng để làm gì
#   2 · hành vi của "cá mập" (dòng tiền lớn) tạo ra hình đó
#   3 · từng pha / từng phần của mẫu hình và chức năng của nó
#   4 · một mã thật, vẽ ĐÚNG hình học của mẫu hình lên giá của nó (đường nối đúng các đỉnh/đáy đo được), từng pha khớp với sơ đồ
# VCP trên VHM (nền 26/2 → 30/3/2026, ba lần co 22,94 → 11,85 → 3,92 %, pivot 50,22, phá vỡ 1–2/4, +66,15 %), tích luỹ Wyckoff trên
# LPB (12/2025 → 6/2026: PS 9/12, SC 23/12, AR 24/12, ST 5/1, UA 21/1, ST 6/2, Spring 9/3, Test 23/3, SOS 6/4, LPS 28/4, đỉnh 58,50
# 25/6 — content/vcp.system.json `wyckoff.events`, `wyckoff.phases`). Hook và scene đóng vẫn là cặp VHM/LPB trên một trục thời gian.
# Từ của trader giữ nguyên trong lời: VCP, pivot, Wyckoff, Spring, SOS, LPS, MA50, MA200 (lexicon đọc). PS/SC/AR/ST/UA chỉ in trên
# màn (nhãn kèm tên Việt), lời gọi tên Việt: hỗ trợ sơ bộ, bán tháo cao trào, nhịp hồi tự động, kiểm tra lại. Pha gọi "pha A" … "pha E".
# "Cá mập" = dòng tiền lớn (quỹ, tay to) — là CÁCH ĐỌC của Minervini/Wyckoff về ai đứng sau mẫu hình, không phải số đo: nói rõ là cách
# đọc ("theo Wyckoff", "Minervini giải thích"), không gán hành vi cho người cụ thể trên VHM/LPB.
# Không khuyến nghị VHM hay LPB hôm nay; không nhắc số phần khác trong lời.
# Ngân sách ~170 s (người dùng muốn đủ năm bước cho mỗi mẫu hình; phần 2 cũng dài ~3:40): mỗi scene ≤ 55 chữ.

## hook · image
src: public/shots/system/vcp/pair-hook.png
source: fireant.vn
caption: VHM · LPB · NẾN NGÀY 2/2026 → 6/2026
Hai mã, hai nền giá trông khác hẳn nhau, cùng bứt phá tuần đầu tháng 4/2026: VHM từ pivot 50,22 lên 83,44 (+66,15%), LPB từ đỉnh
vùng tích luỹ 42,52 lên 58,50 (+37,58%). Mở vòng: cả hai là dấu vết của dòng tiền lớn gom hàng, mỗi nền một kiểu — reel giải thích
từng kiểu, scene đóng trả lời điểm chung. Beat 0: hai hộp nền. Beat 1: hai mũi tên kết quả. Câu đầu ≤ 10 chữ.

## concept · image
src: public/shots/system/vcp/schematic-vcp.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · MẪU HÌNH VCP
Eyebrow "Mẫu hình 1 · VCP". Bước 1 của VCP: hình và công dụng. VCP (volatility contraction pattern — mẫu hình co hẹp biên độ) của
Mark Minervini: một nền giá trong xu hướng tăng, mỗi lần điều chỉnh nông hơn lần trước — đỉnh thấp dần, đáy cao dần, biên độ bị nén
lại tới khi giá đứng chặt ngay dưới đỉnh của lần co cuối (pivot). Dùng để làm gì: chọn thời điểm mua — mua khi giá vượt pivot với
khối lượng lớn, và dừng lỗ ngay dưới đáy lần co cuối nên rủi ro nhỏ. Beat 0: đường giá của cả mẫu hình sáng lên. Beat 1: hai cạnh
hội tụ (đỉnh thấp dần đỏ, đáy cao dần xanh). Beat 2: đường pivot + nhịp phá vỡ và cột khối lượng tăng vọt. Không số trên sơ đồ.

## mechanism · image
act: blue
src: public/shots/system/vcp/schematic-vcp.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · VCP · HÀNH VI DÒNG TIỀN LỚN
Eyebrow "VCP · Cá mập làm gì". Bước 2: hành vi tạo ra hình. Quỹ lớn không mua đủ hàng trong một phiên mà không đẩy giá lên, nên gom
dần, mua vào mỗi nhịp điều chỉnh; người yếu tay bán ra, cá mập hấp thụ. Lượng hàng trôi nổi vơi dần nên nhịp điều chỉnh sau nông hơn
nhịp trước và khối lượng cạn dần. Tới lúc gần như không còn ai muốn bán, chỉ cần một lực mua là giá bứt qua pivot — khối lượng tăng vọt
là dấu chân cá mập mua mạnh. Đây là cách Minervini giải thích (cung – cầu), nói như cách đọc. Beat 0: vòng tròn ở ba đáy + nhãn gom
hàng. Beat 1: hộp khối lượng lần co đầu (lớn) và vùng pivot (cạn). Beat 2: nhịp phá vỡ + hộp cột khối lượng phá vỡ.

## concept · image
src: public/shots/system/vcp/schematic-vcp.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · VCP · BỐN PHẦN
Eyebrow "VCP · Từng phần". Bước 3: bốn phần của VCP và chức năng của mỗi phần, mỗi phần một beat, vạch dọc chia phần:
(1) Xu hướng tăng — điều kiện: chỉ cổ phiếu đang mạnh, MA50 trên MA200, mới có VCP đáng tin; (2) Các lần co — rũ người yếu tay, hấp
thụ nguồn cung, mỗi lần nông hơn; (3) Pivot — đỉnh lần co cuối, giá đi chặt và khối lượng cạn: nguồn cung đã hết, điểm mua rủi ro
thấp; (4) Phá vỡ — giá vượt pivot với khối lượng lớn: cầu áp đảo, xác nhận. Một câu cho mỗi phần, câu ngắn.

## evidence · image
src: public/shots/system/vcp/vhm-daily.png
source: fireant.vn
Eyebrow "VCP trên VHM". Bước 4 (nửa đầu): đúng hình học VCP vẽ lên giá VHM, khớp từng phần với sơ đồ. Xu hướng tăng: lúc vào nền,
MA50 nằm trên MA200 (lúc vượt pivot 1/4: 50,29 > 48,67). Ba lần co nối đúng đỉnh/đáy: 54,36 (26/2) → 41,89 (4/3), 50,80 (18/3) →
44,78 (23/3), 50,22 (26/3) → 48,25 (30/3): −22,94% → −11,85% → −3,92%, mỗi lần co chừng một nửa lần trước; đáy nâng dần. Beat 0:
nhãn MA50/MA200 + nhịp tăng vào nền. Beat 1: đường zigzag ba lần co + ba nhãn % + vạch phần "Các lần co". Tối đa hai số đọc ra.

## evidence · image
src: public/shots/system/vcp/vhm-daily.png
source: fireant.vn
Eyebrow "VCP trên VHM · Pivot và phá vỡ". Bước 4 (nửa sau): khối lượng mỗi lần co 8,42 → 5,46 → 2,62 triệu cổ/phiên (lần cuối ít hơn
lần đầu 68,88%); pivot 50,22 = đỉnh lần co cuối (26/3). 1/4 trần cả phiên, khối lượng thấp; 2/4 trần tiếp, khối lượng gấp 2,37 lần
bình quân 50 phiên — phiên xác nhận. 25 phiên sau lên 83,44 (+66,15% từ pivot), không phiên nào về lại pivot. Beat 0: ba hộp khối
lượng. Beat 1: đường pivot + vạch phần "Pivot". Beat 2: hộp khối lượng 2/4 + mũi tên pivot → 83,44 + vạch "Phá vỡ". Không gọi mua VHM.

## concept · image
src: public/shots/system/vcp/schematic-wyckoff.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · TÍCH LUỸ WYCKOFF
Vai `section` của rules chuỗi (enrich chỉ biết vai của content-rules, nên brief ghi concept; sau enrich đổi thành id `vcp-section`,
role `section`). Eyebrow "Mẫu hình 2 · Tích luỹ Wyckoff". Bước 1: câu đầu nối từ VCP — VCP là quãng nghỉ giữa xu hướng tăng, còn tích
luỹ Wyckoff đến sau một nhịp giảm dài. Richard Wyckoff: vùng đi ngang ở đáy, nơi dòng tiền lớn gom hàng trước khi kéo giá; giá đi qua
năm pha rồi rời vùng. Dùng để làm gì: nhận ra đáy đang hình thành và biết chờ tín hiệu nào (giá vượt biên trên với khối lượng lớn)
thay vì bắt đáy giữa nhịp giảm. Beat 0: nhịp giảm (đỏ). Beat 1: hộp vùng tích luỹ. Beat 2: nhịp tăng rời vùng (xanh). Không số.

## mechanism · image
act: blue
src: public/shots/system/vcp/schematic-wyckoff.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · WYCKOFF · HÀNH VI DÒNG TIỀN LỚN
Eyebrow "Wyckoff · Cá mập làm gì". Bước 2, theo cách đọc của Wyckoff ("Composite Man" — một tay to tưởng tượng đại diện dòng tiền
lớn; lời chỉ cần "cá mập" / "dòng tiền lớn", nói là cách đọc của Wyckoff): cuối nhịp giảm đám đông hoảng loạn bán tháo, cá mập đỡ
giá và gom; trong vùng họ mua ở biên dưới, bán bớt ở biên trên để giữ giá đi ngang mà không lộ; trước khi kéo, họ đạp giá thủng đáy
vùng để quét lệnh cắt lỗ, gom nốt hàng rẻ và thử xem còn ai bán; khi hàng trôi nổi đã cạn, họ kéo giá vượt vùng. Beat 0: bán tháo cao
trào + cột khối lượng lớn nhất. Beat 1: hai biên, nhãn "mua biên dưới / bán biên trên". Beat 2: Spring. Beat 3: kéo giá.

## concept · image
src: public/shots/system/vcp/schematic-wyckoff.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · WYCKOFF · PHA A VÀ B
Eyebrow "Wyckoff · Pha A và B". Bước 3 (nửa đầu), mỗi pha một beat, nhãn sự kiện kèm tên Việt trên màn:
Pha A — dừng xu hướng giảm: hỗ trợ sơ bộ (PS), bán tháo cao trào (SC, khối lượng lớn nhất), nhịp hồi tự động (AR), kiểm tra lại (ST);
đáy SC và đỉnh AR vẽ ra hai biên của vùng. Pha B — xây nền: giá chạy qua lại giữa hai biên nhiều tuần, khối lượng giảm dần; có lúc
vượt nhẹ biên trên (UA) hay về thử biên dưới (ST) — đó là lúc cá mập gom phần lớn hàng. Câu đầu mở bằng "pha A".

## concept · image
src: public/shots/system/vcp/schematic-wyckoff.png
source: Chứng Vịt
caption: SƠ ĐỒ MINH HOẠ · WYCKOFF · PHA C, D, E
Eyebrow "Wyckoff · Pha C, D, E". Bước 3 (nửa sau), mỗi pha một beat: Pha C — phép thử: Spring thủng đáy vùng rồi đóng cửa lại trong
vùng; phiên kiểm tra sau đó đáy cao hơn, khối lượng rất thấp = nguồn cung đã cạn. Pha D — cầu áp đảo: SOS (dấu hiệu sức mạnh) vượt biên
trên với khối lượng lớn, rồi lùi về kiểm tra (LPS, điểm hỗ trợ cuối) mà giữ trên kháng cự cũ — chỗ mua rủi ro thấp của Wyckoff. Pha E —
tăng giá: rời vùng, đỉnh và đáy cao dần.

## evidence · image
src: public/shots/system/vcp/lpb-daily.png
source: fireant.vn
Eyebrow "Wyckoff trên LPB · Pha A và B". Bước 4 (nửa đầu): hình học Wyckoff vẽ đúng lên giá LPB, từng pha khớp sơ đồ. Giảm 26,65% từ
51,41 (29/10/2025) về 37,71 (5/1/2026). Pha A (9/12 → 5/1): PS 9/12 (−4,96%, KL gấp 1,91 lần), SC 23/12 (KL gấp 6,03 lần), AR 24/12,
ST 5/1 thấp hơn SC 3,26% (Wyckoff: ST thủng đáy SC thì vùng đi ngang kéo dài) với khối lượng chỉ bằng một phần ba phiên SC. Pha B
(6/1 → 6/3): UA 21/1 = 42,52 (biên trên), ST 6/2; hai biên 37,71 – 42,52, khối lượng sau nhịp hồi giảm 44,13%. Beat 0: rộng, nhịp
giảm. Beat 1: pha A. Beat 2: pha B + hai biên. Tối đa hai số đọc ra.

## evidence · image
src: public/shots/system/vcp/lpb-daily.png
source: fireant.vn
Eyebrow "Wyckoff trên LPB · Pha C, D, E". Bước 4 (nửa sau): Pha C — Spring 9/3 thủng 37,71 xuống 37,33 rồi đóng cửa 38,13 trong
vùng; Test 23/3 đáy 38,70 (cao hơn đáy Spring), khối lượng 0,39 lần bình quân. Pha D — SOS 6/4 tăng 6,95%, đóng cửa 43,56 trên 42,52,
khối lượng gấp 2,43 lần; LPS 28/4 về 42,67, ngay trên kháng cự cũ, khối lượng 0,56 lần. Pha E — lên 58,50 ngày 25/6 (+37,58% từ
42,52); trên đường đó không phiên nào đóng cửa dưới 42,52. Beat 0: pha C. Beat 1: pha D. Beat 2: pha E. Không gọi mua LPB.

## principle · image
src: public/shots/system/vcp/pair-compare.png
source: fireant.vn
caption: VHM · LPB · NẾN NGÀY 2/2026 → 6/2026
Đóng vòng của hook — điểm chung: cả hai là dấu vết dòng tiền lớn gom hàng: khối lượng cạn trong nền, rồi tăng vọt khi giá vượt đỉnh
nền (VHM 2,37 lần, LPB 2,43 lần) — điểm mua của cả hai; giá rơi lại vào trong nền là mẫu hình hỏng. Chỗ khác: VCP nằm giữa xu hướng tăng
— lúc VHM vượt pivot, MA50 50,29 đã trên MA200 48,67; tích luỹ Wyckoff là chỗ xu hướng mới bắt đầu — lúc LPB vượt vùng, MA50 39,87 còn
dưới MA200 40,60, tới 8/5 mới cắt lên. Beat 0: hai phiên vượt. Beat 1: đỉnh nền. Beat 2: nhãn MA mỗi mã.

## outro · outro
Như phần 1 (series.json: thả tim · chia sẻ · theo dõi Chứng Vịt để đón chờ phần tiếp theo trong chuỗi), không số, không tên phần sau.
