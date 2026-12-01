# Content pass của bản tuần — bốn skill marketing

Người dùng 2026-10-25: "for weekly reels, use marketing-psychology, content-research-writer, copy-editing,
content-creator to optimize all the content of the video." Chỉ áp cho bản TUẦN (bản phiên không đổi).

Bốn skill nằm ở `.claude/skills/`: `content-research-writer`, `marketing-psychology`, `copy-editing` (chép nguyên từ
davila7/claude-code-templates 9416faa, MIT, cài 2026-10-25) và `content-creator` (af0b992, cài 2026-10-24). Chúng viết cho
blog và landing page tiếng Anh. File này ghi phần nào áp được cho reel tiếng Việt của repo, phần nào không. Luật của
writer.md và rules.json luôn thắng skill.

## Thứ tự trong §6 của SKILL.md

1. **Góc của tuần** — đạo diễn làm TRƯỚC người viết, ghi `.review-cache/writer/<ngày>-weekly/_angle.md`:
   - `content-research-writer`: luận điểm của tuần trong một câu; outline mỗi scene = điều thấy → đường dẫn trong fact pack
     → nghĩa là gì → câu nối. "Research" là fact pack, KHÔNG tra web: số trên màn hình phải truy về pack (verify `facts`),
     số trong lời cũng vậy (writer.md). Số hay chi tiết pack chưa có thì ghi **Research To-Do** (đề xuất thêm vào
     `facts.mjs`), không dùng trong lời. Ba phương án hook TRONG khuôn đã khoá — câu số và lời mời là chữ người dùng,
     chỉ câu hỏi và headline beat 2 đổi được — chọn một, ghi lý do. Có vòng trước thì nhận xét từng scene của nó (§5
     của skill: điều tốt, rõ ràng, mạch, bằng chứng, câu sửa). Bỏ bước "Ask clarifying questions" của skill: đề tài,
     người xem và độ dài đã có trong rules, và người dùng không muốn bị hỏi giữa đường.
   - `marketing-psychology`: hai tới bốn mô hình hợp với số CỦA TUẦN, mỗi mô hình gắn vào một scene và một câu. Dùng để
     gọi tên điều người xem đang cảm thấy rồi để câu của hệ thống trả lời, không để thúc mua. Được dùng: Zeigarnik /
     khoảng tò mò (hook mở câu hỏi, market trả lời bằng lời VÀ headline, cho người xem tắt tiếng), bandwagon / FOMO và
     regret / loss aversion (gọi tên cám dỗ mua đuổi hay nỗi đau cắt lỗ, rồi câu "không mua đuổi", "cắt lỗ" của người
     dùng), peak-end (kết bằng kế hoạch rõ), Hick's law (bảng dài: nói người xem nhìn chỗ nào trước), curse of knowledge
     (thuật ngữ đã có nhãn trả nợ trên chart). Cấm: khan hiếm / khẩn cấp, "cơ hội", đám đông để thúc, neo giá mục tiêu,
     reciprocity, foot-in-the-door, mọi mô hình định giá. Gọi skill KHÔNG kèm args: trình nạp skill thay `$0`, `$1`…
     trong text bằng các chữ của args, nên các ví dụ giá đô của skill bị nát (đo 2026-10-25).
   - `content-creator`: soát khung Educational Video Script của `references/content_frameworks.md` — hook 0–5 s (số hiện
     từ 0,25 s), "điều bạn sẽ có" (lời mời của hook), thân mỗi phần một kết luận, recap, CTA (outro của người dùng);
     Facebook Reels xem TẮT TIẾNG: mỗi headline tự kể được chuyện, dòng 1 là điều thấy, dòng 2 là NGHĨA, không lặp dòng 1.
     Giọng kênh là writer.md "Giọng người, chữ của nghề". Hai script Python của skill (`brand_voice_analyzer.py`,
     `seo_optimizer.py`) chấm tiếng Anh — regex `[a-z]+` bỏ chữ có dấu, Flesch là công thức tiếng Anh — không chạy trên lời
     Việt. Caption Facebook vẫn là việc của publish-video.
2. **Một người viết** — như cũ (writer.md), prompt kèm `_angle.md` làm "ghi chú giọng của đạo diễn".
3. **`copy-editing`** — MỘT agent khác người viết, KHÔNG đọc `_angle.md` (đọc không bị neo vào lý lẽ của người viết), time
   box 15 phút: Seven Sweeps trên `_script.md` và các scene JSON, ghi `_copyedit.md` (gốc → đề xuất → sweep → lý do → Δ chữ
   → đường dẫn pack), không sửa JSON. Sweep 1–5 chạy đủ (Prove It: mỗi câu một đường dẫn pack; Specificity: KHÔNG làm tròn
   số có trong pack, không thêm số ngoài ngân sách). Sweep 6 chỉ nơi gọi tên một cảm giác thật (câu hỏi hook, cám dỗ mua
   đuổi), không hype. Sweep 7 (Zero Risk) không áp — CTA là outro của người dùng — nên thay bằng soát tuân thủ: không câu
   nào nghe như lệnh mua / bán, giá mục tiêu hay "cơ hội" ngoài hai câu vai. Danh sách từ cắt của skill là tiếng Anh — bỏ.
4. **Đạo diễn gộp** `_copyedit.md` (một giọng: lấy đề xuất nào, bỏ đề xuất nào, vì sao), rồi `/humanizer`, rồi `merge.mjs`,
   như cũ. Mỗi lần sửa phải còn qua verify.
5. **Trang duyệt**: `notes.json` của từng scene ghi câu nào đổi so với vòng trước (trước → sau) và skill nào đề xuất;
   `_conclusion` ghi các đề xuất cần người dùng quyết (đổi luật, thêm số vào pack).

## Không skill nào được đổi

- Câu của người dùng và câu nối cố định: câu số của hook (điểm đóng đủ hai số lẻ, "so với tuần trước"), `hook.invite`,
  `week.bridge`, `market.bridge`, `status.<trạng thái>.say`, `distribution.danger.say`, `screener.scenes.watchlist.bridge`,
  `watchlist.invite`, `sectors.invite`, `watch.bridge`, hai câu vai của watch, cả outro.
- Luật cứng của writer.md: không chữ số trong lời, tối đa hai số mỗi câu, tên chỉ báo và động từ mẫu hình giữ như trader
  gọi, mã ba chữ cái và hai mã tách bằng chữ, không nói mã có ở bộ lọc khác, không giảng điều kiện của bộ lọc, không làm
  tròn số đã có trong pack, từ vựng trader thay ví von đời thường, "nỗ lực phục hồi" (không "hồi phục").
- Ngân sách chữ, câu và số của `formats.weekly.<vai>`; số câu của scene và `atSentence` của beat (đổi thì sửa beat theo).
- Headline tối đa ~26 ký tự mỗi dòng; mọi chữ số trên màn hình có trong pack ở đúng độ chính xác.

## Đã đo ở lượt đầu (tuần 19/10 → 23/10, 2026-10-25)

- Câu hỏi hook "Thị trường còn khỏe không?" (`formats.weekly.hook.question`) hỏi sai trạng thái khi thị trường đang
  điều chỉnh hay nỗ lực phục hồi — lượt đầu dùng "Thị trường khỏe lại chưa?" và market trả lời "chưa khỏe lại". Người
  dùng chốt cùng ngày một câu cho mọi trạng thái: "Sức khỏe của thị trường đang như thế nào?" (`hook.question`, headline
  `hook.questionHeadline` "Sức khỏe thị trường?"); cùng lượt đó: `market.bridge` "Bao nhiêu cổ phiếu đang khỏe?", bỏ "trung vị"
  ở sectors, bỏ tên bộ lọc và thuật ngữ ("RS Strong", "bộ lọc", "chip", "trendline") ở bảng theo dõi — xem writer.md.
- Research To-Do lượt đầu: tuần +4,00% là tuần tăng mạnh thứ hai của 2026 (sau tuần 5/1, +4,67%, nến SSI) — chưa có
  trong pack nên chưa nói.
