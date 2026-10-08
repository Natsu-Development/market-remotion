title: Hệ thống Minervini · Phần 3 · RS — mã dẫn dắt lộ diện khi thị trường điều chỉnh
name: leaders
symbol: PET
ticker: daily
rules: content/system/rules.json

# Chuỗi "Hệ thống Minervini", phần 3/8 (xem đầu brief/stages.md). Sức mạnh giá tương đối (RS): Minervini tìm mã
# giữ giá khi thị trường điều chỉnh và lập đỉnh mới trước thị trường. Số: content/leaders.system.json (VN-Index SSI,
# PET SSI, RS của terminal). Ảnh: VN-Index ngày (16/3 → 7/10/2026) và PET ngày (11/3 → 7/10/2026), FireAnt, cùng cửa sổ.
# Arc: hook_payoff, đối chiếu hai ảnh cùng cửa sổ thời gian: chỉ số rơi — PET đi lên. Payoff: PET lập đỉnh 52 tuần
# năm phiên sau đáy của chỉ số, khi VN-Index vẫn dưới đỉnh. Không khuyến nghị PET.
# Ngân sách: hook 26 · concept 34 · evidence 42 · evidence 40 · principle 34 · outro 26 → ~75 giây.

## hook · image
src: public/shots/system/leaders/vnindex-daily.png
source: fireant.vn
caption: VN-INDEX · NẾN NGÀY · MA50 (XANH) · MA200 (CAM)
VN-Index từ đỉnh 1933,11 (19/5/2026) về 1651,2 (28/7/2026): −14,58%. Cùng 50 phiên đó, PET tăng 10,7%. Beat 0:
wide, mũi tên đỏ đỉnh → đáy. Beat 1: cận đáy 28/7. Câu đầu ≤ 10 chữ. Eyebrow "Minervini · Phần 3".

## concept · image
src: public/shots/system/leaders/pet-daily.png
source: fireant.vn
caption: PET · NẾN NGÀY · CÙNG CỬA SỔ 3/2026 → 10/2026
RS là sức mạnh giá của một mã so với cả thị trường; Trend Template đòi RS từ 70, mã dẫn dắt thường 80–90 trở lên. RS
52W của PET trên terminal là 99, RS 1M 96. Beat 0: wide PET, nhãn RS. Beat 1: cận vùng giá gần đây.

## evidence · image
src: public/shots/system/leaders/pet-daily.png
source: fireant.vn
Trong đúng cửa sổ chỉ số rơi (19/5 → 28/7/2026): PET đóng cửa 32,07 → 35,50 (+10,7%), nhịp giảm sâu nhất chỉ −5,58%,
giá giữ trên MA50. Beat 0: hộp xanh cùng hai mốc ngày với hộp đỏ của chỉ số. Beat 1: cận đáy nông nhất của PET.

## evidence · image
src: public/shots/system/leaders/pet-daily.png
source: fireant.vn
Đỉnh 52 tuần mới ngày 4/8/2026 (đỉnh phiên 40,65) — chỉ năm phiên sau đáy của VN-Index. Từ đó PET lên đỉnh 57,40 (1/10),
hôm nay 50,80, tức +58,4% so với ngày chỉ số lập đỉnh; còn VN-Index hôm nay vẫn dưới đỉnh 9,3%. Beat 0: vòng tròn ngày
4/8. Beat 1: cận đỉnh 57,40 và nến cuối.

## principle · image
src: public/shots/system/leaders/vnindex-daily.png
source: fireant.vn
Nguyên tắc: danh sách theo dõi đến từ những mã đi ngược chỉ số trong nhịp điều chỉnh — trong 126 mã thanh khoản trên 10
tỷ một phiên, chỉ 20 mã tăng giá trong nhịp này. Khi chỉ số tạo đáy, những mã đó thường bứt lên đầu tiên. Beat 0: hộp
vùng điều chỉnh, nhãn "20/126 mã tăng". Beat 1: đứng yên vùng đáy — payoff.

## outro · outro
Một câu thả tim · chia sẻ · theo dõi Chứng Vịt để xem phần tiếp theo của chuỗi hệ thống Minervini. Không số.
