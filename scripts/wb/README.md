# Bảng trắng (whiteboard) — cách thiết kế một scene

Bản giấy của chuỗi Hệ thống Minervini (người dùng 2026-10-15: "a chain of video of trading-system with white-board
style and image of trading and market if needed"), theo phim whiteboard của `../vox-video-economics/whiteboard-intro`:
giấy kem, nét mực, một bàn tay vẽ dần đúng lúc lời đọc nhắc tới, ảnh FireAnt dán lên bảng khi cần số thật.

Mỗi reel là `content/wb-<tên>.json` (scaffold từ `content/<tên>.json` của bản tối, `scripts/wb/scaffold.mjs`), mang
`style: "paper"` và `rules: content/whiteboard/rules.json`. Scene `whiteboard` là bảng vẽ tay; scene `image` giữ ảnh
FireAnt với mark và máy quay cũ, chỉ đổi khung thành tấm ảnh dán trên giấy; `series` (bản đồ chuỗi) và `outro` tự
đổi sang giấy. **Lời đọc, `atSentence` của beat, `id`, `role`, `act`, `duration` không đổi** — chúng là của người
dùng và của giọng đã thu.

## Khung hình

- Bảng = `BOARD` 1000 × 790 px, góc trên trái là (0, 0), nằm ở (40, 470) của khung 1080 × 1920. Mọi toạ độ của phần tử
  là px trên bảng. Phía trên bảng là ticker + eyebrow, phía dưới là headline hai dòng (y ≈ 1350–1560 của khung) —
  bảng không được tràn ra ngoài 0..1000 × 0..790 (lint FAIL).
- Màu (`color`): `ink` (mặc định, mực xám đen) · `red` (giảm, cảnh báo, con dấu) · `blue` (nhãn, chú thích) ·
  `green` (tăng, mua, xác nhận) · `grey` (phụ) · `yellow` (chỉ dùng cho `mark: highlight`).
- Chữ là Patrick Hand (chữ viết tay, có dấu tiếng Việt). Cỡ: heading 84, text 46 (28–60 cho chú thích, 60–84 cho
  con số lớn), bubble 42, stamp 56. Một dòng text không quá ~44 ký tự ở cỡ 46; xuống dòng bằng `\n`.

## Từ vựng phần tử (`visual.elements[]`, vẽ theo thứ tự mảng)

Trường chung: `at` (beat, mặc định 0) · `until` (beat cuối còn hiện; sau đó mờ đi — dọn chỗ cho beat sau) ·
`start` (giây sau khi beat bắt đầu, thay cho lượt tuần tự) · `dur` (giây vẽ, thay cho mặc định) · `color` · `id`.

| kind | trường | tay vẽ | dùng cho |
|---|---|---|---|
| `heading` | `text`, `y` (60), `size` (84), `underline` (true: gạch đỏ) | viết + gạch | tiêu đề bảng, 1 cái/scene, ≤ 940 px rộng (≈ 22 ký tự ở 84) |
| `text` | `x`, `y`, `text`, `size`, `align` (left/center/right), `mark` (highlight/ring/strike/box), `markColor` | viết, rồi đánh dấu | mọi chữ; `highlight` = bút dạ vàng dưới chữ, `ring` = khoanh tròn đỏ, `strike` = gạch bỏ, `box` = đóng khung |
| `icon` | `name` (Tabler outline), `x`, `y`, `size`, `stroke` (1.8) | tô nét | khái niệm: trending-up, scissors, shield, filter, target, alert-triangle… `node scripts/wb/icons.mjs list` / `add <tên>` |
| `char` | `who` (`duck`/`shark`/`sheep`/`herd`), `emo` (cảm xúc), `cx` (tâm), `y` (đỉnh khung), `h` (cao), `face` (left/right, mặc định quay vào giữa bảng) | vẽ nét → tô màu → ký hiệu | nhân vật: xem mục **Dàn nhân vật** dưới |
| `stamp` | `x`, `y`, `text`, `size` (56), `rot` (−5) | đóng dấu (không tay) | phán quyết: MUA, BÁN, CẮT LỖ, ĐỨNG NGOÀI, NGUY HIỂM |
| `box` | `x`, `y`, `w`, `h`, `r`, `dashed`, `fill`, `width` | kẻ khung | vùng, nhóm, "nền giá", cột so sánh |
| `arrow` | `from`, `to`, `bend`, `head`, `dashed`, `width` | kéo mũi tên | quan hệ, chiều giá, "từ đây tới đây" |
| `path` | `points` [[x,y]…], `smooth`, `width`, `dashed`, `fill`, `close` | vẽ đường | đường giá sơ đồ, MA, trendline, phễu — KHÔNG phải chart dữ liệu (chart thật là `photo`/scene `image`) |
| `bubble` | `x`, `y`, `w`, `h`, `text`, `tail` (left/right/bottom/top), `size` | khung + viết | lời của nhân vật |
| `photo` | `src`, `x`, `y`, `w`, `h`, `crop` {x,y,w,h} (phần trăm ảnh), `masks`, `rot`, `caption`, `annotations` | thả xuống (không tay), mark tự vẽ | ảnh FireAnt dán nhỏ trên bảng (≤ 3 mark; nhiều mark hơn thì để scene là `image`) |

Màu của mark trên `photo`: accent của mark như ImagePanel (`gold` vàng, `red`, `green`, `up`/`down`).

## Dàn nhân vật — "Thế giới Chứng Vịt" (`src/vox/rig/`, từ 2026-11-17)

Người dùng 2026-11-16/17: thiết kế nhân vật mới theo first principles, nhiều cảm xúc hơn, bỏ dàn nhân vật cũ (Open Peeps,
Draw Things) cùng code của nó. Mỗi nhân vật là một **rig vector** — một bản vẽ, mỗi cảm xúc là một bộ tham số (lông mày,
mắt, miệng/mỏ, tay và tư thế, ký hiệu quanh đầu, màu mặt) — nên không bao giờ lệch giữa các cảm xúc, và đổi cảm xúc chỉ
xoá và vẽ lại đúng những phần khác nhau. Xem cả bộ: `node scripts/vox/cast-check.mjs` (soát từng cảm xúc: tay gắn tay,
đạo cụ nằm trong tay, mắt không bị che, ký hiệu không đè mặt, thời gian vẽ).

| `who` | là ai | `emo` có |
|---|---|---|
| `duck` | Vịt — nhà giao dịch, linh vật của kênh (vịt trắng, mũ lưỡi trai đội ngược, hoodie xanh không tay, cánh trắng mềm thay tay — cánh mọc ra từ nách áo ở hai bên sườn, đầu cánh là ba chóp lông nhọn, không có bàn tay người; cốc nến; kính đen chỉ khi "làm chủ") | chu kỳ cảm xúc thị trường: hopeful · happy · greedy · euphoric · anxious · denial · fear · panic · despair · sad · tired · relief; trạng thái của hệ thống: calm · explain · patient · think · aha · awe · confident · determined · shock · regret · angry · confused |
| `shark` | Cá mập — dòng tiền lớn (gi-lê sẫm, cà vạt đỏ, nụ cười răng cá mập; hai vây ngực chìa ra từ hai bên sườn như vây cá — không có bàn tay người) | calm (vây chìa ra, chúc xuống) · sly (vây phủ lên chồng xu) · happy (túi tiền trên vây) · point (chìa vây về đám đông, nháy mắt) · shock (hất vây lên) · angry (hai vây chìa thẳng, cứng) |
| `sheep` | Cừu — đám đông, tâm lý bầy đàn (chân trước màu tối, thuôn dần, có đầu gối, móng chẻ đôi gần đen; chân chui ra từ dưới mép lông hai bên sườn — không có bàn tay người) | calm · awe · greedy · happy · fear · panic · sad |
| `herd` | Bầy cừu — ba con, con trước mang cả cảm xúc | như `sheep` |

Cảm xúc theo chuyện: thua lỗ leo thang `anxious` → `fear` → `panic` → `despair`; khoản lỗ đầu `sad`; gồng nhiều vòng
`tired`; chối bỏ "chỉ là điều chỉnh" `denial`; cắt lỗ kịp `relief`; FOMO `greedy` (vịt hoặc bầy cừu); đỉnh chu kỳ
`euphoric`; đứng ngoài chờ FTD `patient` (kính đen + cốc); FTD xác nhận `confident`; kỷ luật cắt lỗ `determined`; trình
bày `explain`; số liệu bất ngờ `awe`; cá mập phân phối cho đám đông `shark·happy` + `herd·awe`, gom hàng `shark·sly`.
Cảm xúc là gương mặt + tay + ký hiệu, không viết "buồn"/"vui" lên bảng.

**Cỡ** (đọc được trên điện thoại): đầu nhân vật ≥ 180 px — `duck` h ≥ 303, `shark` h ≥ 299, `sheep`/`herd` h ≥ 307. Nhân
vật đứng trên **dải sân khấu** dưới bảng: khung được xuống tới y 930 (bảng chữ vẫn tới 790; phụ đề ở y 950), thường
`y` ≈ 600–620 cho h ≈ 310. Hai nhân vật một bảng: cùng `h`, cùng `y`, đối xứng qua x 500 (`cx` cộng lại = 1000).
`node scripts/vox/lint.mjs` báo CAST khi sai tên, sai cảm xúc, đầu nhỏ hơn 180 px hay ra ngoài sân khấu.

## Nhịp (`src/lib/boardSchedule.ts`)

- Beat k vẽ từ `at_k + 0,2 s` (beat đầu: + 0,7 s, chờ giấy hiện) tới `at_{k+1} − 0,35 s` (beat cuối: hết scene − 0,7 s).
  Các phần tử của beat vẽ **nối tiếp nhau**, một bàn tay; thời gian mặc định theo cỡ (chữ ~0,026 s/ký tự, icon 0,45,
  nhân vật 1,2, mũi tên theo chiều dài…). Không đủ thời gian thì mọi thứ co lại (tối thiểu 45 %); vẫn không đủ → lint
  FAIL "over by". Thường một beat 3–4 s chứa 2–4 phần tử; một câu đọc = một ý vẽ.
- Beat nào không vẽ gì → WARN "nothing new": cho người xem thấy cái đang nghe (vox-director: khung hình đổi mỗi 3–5 s).
- `start`/`dur` chỉ khi cần đồng bộ chính xác với một chữ trong câu; mặc định là đủ.

- **Bàn tay** (đạo diễn 16/10): hết mỗi beat tay RỜI khung sang phải (0,22 s) và quay lại cho beat sau, nên lúc headline
  mới hiện thì bảng sạch tay; trong một beat tay lướt từ nét này sang nét kia, chỉ rời khung khi nghỉ quá 0,8 s.
- **Đổi cảm xúc**: thêm CÙNG nhân vật ở CÙNG `cx`/`y`/`h` với `emo` khác (cùng beat hay beat sau) — tay tẩy đúng
  những phần khác nhau (mắt, mày, mỏ, tay, ký hiệu…) rồi vẽ lại chúng; phần giống nhau giữ nguyên. Không cần `until`,
  lint không tính là chồng.

## Thiết kế cho đúng kiểu RDPD whiteboard

1. **Một bảng = một ý.** Heading ở trên (đúng chữ của eyebrow hoặc ý chính), rồi tối đa ~8 phần tử. Trống là tốt.
2. **Trái/phải để so sánh** (có hệ thống / không; cá mập / đám đông; bán khi mạnh / bán khi yếu): hai cột, mỗi cột
   một nhân vật hoặc icon, nhãn xanh dương dưới, phán quyết bằng stamp đỏ/xanh lá.
3. **Sơ đồ giá vẽ tay** (`path` smooth, mực; MA50 `green`, MA200 `red`? KHÔNG — giữ quy ước FireAnt của kênh:
   MA50 màu xanh lá, MA200 màu cam → trên giấy dùng `green` cho MA50 và `red` cho MA200, ghi nhãn rõ) cho bốn giai
   đoạn, VCP, Wyckoff, nền giá/pivot, dừng lỗ. Vẽ hình dáng, không vẽ số liệu.
4. **Số chỉ khi có trong fact pack** (`content/<tên>.facts.json` — verify `facts` soi mọi `text`/`caption`/mark):
   mốc luật (−0,5 %, 25 phiên, 3/4/5/6 phiên, 30 %, 25 %, RS ≥ 70, 5 %, −7 %, −10 %, lỗ 50 % → +100 %) và số đã
   đo của phần đó. Không bịa số; cần số mà không có → ghi chữ.
5. **Nhân vật**: luôn là dàn nhân vật (`who` + `emo`) — xem mục **Dàn nhân vật**. Tối đa 2 nhân vật một bảng; đầu
   ≥ 180 px (h ≈ 305–330), đứng trên dải sân khấu ở mép bảng, tự quay vào giữa bảng (hai nhân vật thì quay vào nhau).
6. **Icon** vẽ nét, cỡ 90–160 px, màu mực; đặt nhãn dưới icon bằng `text` 32–36 màu `blue`.
7. **Stamp** cho kết luận của hệ thống (hành động), nghiêng −5…+6 độ, đặt chỗ trống, không đè chữ.
8. **Ảnh dán** (`photo`) khi lời nhắc tới một chi tiết thật trên chart: crop vào đúng vùng, 1–3 mark. Rộng 420–600 px.
9. Dọn bảng bằng `until` khi beat sau cần chỗ; đừng xếp 12 thứ lên một bảng.

## Vòng làm việc

```
node scripts/wb/lint.mjs content/wb-<tên>.json [--scene=<id>]   # 1 giây: khung, chồng, nhịp
node scripts/wb/preview.mjs W<n>… --scenes=<id>[,…] [--mid]      # ~20 s: khung hình cuối mỗi beat (+ giữa lúc vẽ)
#   → out/wb-preview/wb-<tên>/<scene>-b<k>.jpg (540 × 960): mở ra NHÌN
node scripts/verify.mjs W<n>…                                    # cửa chặn thật (facts, whiteboard, schema …)
```

Sửa JSON → lint → preview → nhìn → sửa, tới khi lint PASS và khung hình đẹp: chữ không đè nhau, không đè bàn tay
vào headline lúc dừng (tay đậu ngoài khung khi nghỉ), ảnh dán đọc được, headline dưới bảng không bị bảng che.
Giữ `_was` trong visual để người duyệt biết scene tối từng chiếu gì; xoá `_design: "placeholder"` khi đã thiết kế.
