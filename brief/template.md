title: Hệ thống Minervini · Phần 2 · Trend Template — tám điều kiện
name: template
symbol: MSB
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini", phần 2/8 (xem đầu brief/stages.md). Trend Template trong "Trade Like a Stock Market
# Wizard" — tám điều kiện nhận ra một mã ở giai đoạn 2. Số: content/template.system.json (SSI 7/10/2026; RS = RS 52W
# của terminal). Ảnh: MSB 52 tuần (FireAnt, zoom 4 nấc: 18/11/2025 → 7/10/2026) và FPT 7 tháng.
# Arc: hook_payoff + myth_buster nhẹ (mã lớn quen tên chưa chắc qua bộ lọc). Hook: con số 14/126.
# Tám điều kiện gom thành ba nhóm theo khung máy (không đọc tám dòng như danh sách): nhóm đường MA (1, 2, 4, 5), nhóm
# MA200 đi lên (3), nhóm đỉnh/đáy 52 tuần và RS (6, 7, 8). MA150 không có trên chart FireAnt: nhắc bằng nhãn số tại nến
# cuối, nói rõ trong lời là Minervini dùng thêm MA150. Không khuyến nghị MSB hay FPT.
# Ngân sách: hook 24 · concept 38 · evidence 44 · evidence 40 · counterpoint 38 · principle 32 · outro 26 → ~85 giây.

## hook · image
src: public/shots/system/template/msb-daily.png
source: fireant.vn
caption: MSB · NẾN NGÀY 52 TUẦN · MA50 (XANH) · MA200 (CAM)
126 mã thanh khoản trên 10 tỷ một phiên, chỉ 14 mã qua đủ tám điều kiện (11,11%). MSB là một trong số đó, đóng cửa
14,65 hôm nay, sát đỉnh 52 tuần 14,75. Beat 0: wide 52 tuần. Beat 1: cận nến cuối sát đỉnh. Eyebrow "Minervini · Phần 2".

## concept · image
src: public/shots/system/template/msb-daily.png
source: fireant.vn
Nhóm đường MA (điều kiện 1, 2, 4, 5): giá 14,65 trên MA50 13,41, MA50 trên MA150 12,10, MA150 trên MA200 11,65 (giá
trị FireAnt). Thứ tự xếp tầng giá > MA50 > MA150 > MA200 chính là hình dạng của giai đoạn 2 (nối phần 1). Beat 0:
nhãn MA50, MA200 trên đường của FireAnt, nhãn MA150 tại nến cuối. Beat 1: cận nến cuối, ba nhãn xếp tầng.

## evidence · image
src: public/shots/system/template/msb-daily.png
source: fireant.vn
Điều kiện 3: MA200 phải đi lên ít nhất một tháng (tốt nhất 4–5 tháng) — MA200 của MSB 11,30 một tháng trước, 11,64 nay,
đi lên liên tục từ 15/5/2025. Beat 0: mũi tên dọc theo MA200 cam. Beat 1: cận MA200 đoạn cuối.

## evidence · image
src: public/shots/system/template/msb-daily.png
source: fireant.vn
Điều kiện 6, 7, 8: cách đáy 52 tuần 9,00 (9/3/2026) +62,78% (tối thiểu 30%), dưới đỉnh 52 tuần 14,75 chỉ 0,68% (tối đa
25%), RS 52W của terminal 91 (tối thiểu 70). Beat 0: đường ngang đáy 9,00 và đỉnh 14,75 + mũi tên +62,78%. Beat 1: cận
đỉnh, nhãn RS 52W 91.

## counterpoint · image
src: public/shots/system/template/fpt-daily.png
source: fireant.vn
caption: FPT · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
Phản biện cho niềm tin "mã lớn thì an toàn": FPT qua 0/8 — giá 59,70 dưới MA50 64,03 và MA200 71,12, MA200 đi xuống
(73,62 một tháng trước), dưới đỉnh 52 tuần 97,48 tới 38,76%, chỉ trên đáy 6,78%, RS 52W 33. Beat 0: wide, MA50/MA200
nằm trên giá. Beat 1: cận nến cuối dưới hai đường.

## principle · image
src: public/shots/system/template/msb-daily.png
source: fireant.vn
Nguyên tắc: Trend Template là cái lọc, chưa phải điểm mua — nó chỉ ra mã đang ở giai đoạn 2; điểm mua đến từ nền giá
và pivot (phần 4, phần 5). Beat 0: wide MSB, nhãn "8/8". Beat 1: đứng yên trên vùng giá gần đây — payoff.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để xem phần tiếp theo của chuỗi hệ thống Minervini. Không số.
