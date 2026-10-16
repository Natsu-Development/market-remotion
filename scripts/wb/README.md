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
| `peep` | `who` (vai trong dàn nhân vật), `mood` (cảm xúc), `pose`, `x`, `y`, `h`, `flip`, `dim` — hoặc `name` (`peep-2`…, bust lẻ cho vai quần chúng) | quét từ trên xuống | người: xem mục **Dàn nhân vật** dưới |
| `stamp` | `x`, `y`, `text`, `size` (56), `rot` (−5) | đóng dấu (không tay) | phán quyết: MUA, BÁN, CẮT LỖ, ĐỨNG NGOÀI, NGUY HIỂM |
| `box` | `x`, `y`, `w`, `h`, `r`, `dashed`, `fill`, `width` | kẻ khung | vùng, nhóm, "nền giá", cột so sánh |
| `arrow` | `from`, `to`, `bend`, `head`, `dashed`, `width` | kéo mũi tên | quan hệ, chiều giá, "từ đây tới đây" |
| `path` | `points` [[x,y]…], `smooth`, `width`, `dashed`, `fill`, `close` | vẽ đường | đường giá sơ đồ, MA, trendline, phễu — KHÔNG phải chart dữ liệu (chart thật là `photo`/scene `image`) |
| `bubble` | `x`, `y`, `w`, `h`, `text`, `tail` (left/right/bottom/top), `size` | khung + viết | lời của nhân vật |
| `photo` | `src`, `x`, `y`, `w`, `h`, `crop` {x,y,w,h} (phần trăm ảnh), `masks`, `rot`, `caption`, `annotations` | thả xuống (không tay), mark tự vẽ | ảnh FireAnt dán nhỏ trên bảng (≤ 3 mark; nhiều mark hơn thì để scene là `image`) |

Màu của mark trên `photo`: accent của mark như ImagePanel (`gold` vàng, `red`, `green`, `up`/`down`).

## Dàn nhân vật (`content/whiteboard/cast.json` → `public/whiteboard/cast/`, `node scripts/wb/cast.mjs sheet` để nhìn)

Người dùng 2026-10-16: "the character must be consistent for each role … must have its emotion … with loss and win".
Mỗi vai là MỘT người cố định — cùng đầu tóc, da, màu áo — trên mọi bảng của mọi phần; chỉ gương mặt (`mood`) và
tư thế (`pose`) đổi theo chuyện xảy ra với họ. `{"kind": "peep", "who": "trader", "mood": "sad", "x": …, "y": …, "h": 240}`.

| `who` | là ai | `mood` có | `pose` có |
|---|---|---|---|
| `trader` | nhà đầu tư cá nhân — người xem, nhân vật chính của cả chuỗi (áo xanh dương) | calm · happy · joy · sad · fear · tired · angry · think · awe · explain | stand · coffee (đứng ngoài, chờ) · computer (nhìn bảng điện) |
| `shark` | cá mập — dòng tiền lớn (tóc bạc, kính đen, áo vest đen) | calm · sly · happy · joy · think | stand |
| `crowd-a`, `crowd-b` | đám đông — mua theo tin, hoảng loạn khi giá đạp (áo xám) | calm · fear · awe · joy · sad · tired · angry | stand |

Cảm xúc theo chuyện — đặt từ bảng ĐẦU của chuỗi (mở đầu) và giữ nguyên nghĩa suốt sáu phần:
- **Thua lỗ** (giá rơi, chạm cắt lỗ, gồng lỗ, bình quân giá, −50 %): `trader` `sad`; hoảng loạn/bán tháo: `fear`; gồng lâu: `tired`;
  đổ lỗi ("tại lái"): `angry`.
- **Thắng** (phá vỡ thành công, bán khi mạnh, lãi): `trader` `happy`; lãi lớn/cao trào: `joy`.
- **Đứng ngoài, tuân thủ, chờ FTD, ghi lý do trước lệnh**: `trader` `calm` (pose `coffee` khi "đứng ngoài"); cân nhắc theo luật: `think`.
- **FOMO, mua đuổi**: `trader` hoặc `crowd` `awe`/`joy`; đám đông bán tháo: `crowd` `fear`.
- **Cá mập**: gom hàng khi đám đông bán: `sly`; kéo giá, phân phối trên đỉnh: `happy`/`joy`; chờ: `calm`.
Nhân vật nói bằng `bubble` (đuôi hướng về miệng); cảm xúc là gương mặt, không viết "buồn"/"vui" lên bảng.

## Nhịp (`src/lib/boardSchedule.ts`)

- Beat k vẽ từ `at_k + 0,2 s` (beat đầu: + 0,7 s, chờ giấy hiện) tới `at_{k+1} − 0,35 s` (beat cuối: hết scene − 0,7 s).
  Các phần tử của beat vẽ **nối tiếp nhau**, một bàn tay; thời gian mặc định theo cỡ (chữ ~0,026 s/ký tự, icon 0,45,
  peep 0,7, mũi tên theo chiều dài…). Không đủ thời gian thì mọi thứ co lại (tối thiểu 45 %); vẫn không đủ → lint
  FAIL "over by". Thường một beat 3–4 s chứa 2–4 phần tử; một câu đọc = một ý vẽ.
- Beat nào không vẽ gì → WARN "nothing new": cho người xem thấy cái đang nghe (vox-director: khung hình đổi mỗi 3–5 s).
- `start`/`dur` chỉ khi cần đồng bộ chính xác với một chữ trong câu; mặc định là đủ.

- **Bàn tay** (đạo diễn 16/10): hết mỗi beat tay RỜI khung sang phải (0,22 s) và quay lại cho beat sau, nên lúc headline
  mới hiện thì bảng sạch tay; trong một beat tay lướt từ nét này sang nét kia, chỉ rời khung khi nghỉ quá 0,8 s.
- **Đổi nét mặt**: vẽ lại CÙNG nhân vật ở CÙNG `x`/`y`/`h` với `mood` khác (cùng beat hay beat sau) — mặt mới quét đè
  lên, mặt cũ biến mất khi mặt mới vẽ xong; không cần `until`, lint không tính là chồng.

## Thiết kế cho đúng kiểu RDPD whiteboard

1. **Một bảng = một ý.** Heading ở trên (đúng chữ của eyebrow hoặc ý chính), rồi tối đa ~8 phần tử. Trống là tốt.
2. **Trái/phải để so sánh** (có hệ thống / không; cá mập / đám đông; bán khi mạnh / bán khi yếu): hai cột, mỗi cột
   một peep hoặc icon, nhãn xanh dương dưới, phán quyết bằng stamp đỏ/xanh lá.
3. **Sơ đồ giá vẽ tay** (`path` smooth, mực; MA50 `green`, MA200 `red`? KHÔNG — giữ quy ước FireAnt của kênh:
   MA50 màu xanh lá, MA200 màu cam → trên giấy dùng `green` cho MA50 và `red` cho MA200, ghi nhãn rõ) cho bốn giai
   đoạn, VCP, Wyckoff, nền giá/pivot, dừng lỗ. Vẽ hình dáng, không vẽ số liệu.
4. **Số chỉ khi có trong fact pack** (`content/<tên>.facts.json` — verify `facts` soi mọi `text`/`caption`/mark):
   mốc luật (−0,5 %, 25 phiên, 3/4/5/6 phiên, 30 %, 25 %, RS ≥ 70, 5 %, −7 %, −10 %, lỗ 50 % → +100 %) và số đã
   đo của phần đó. Không bịa số; cần số mà không có → ghi chữ.
5. **Nhân vật**: luôn là dàn nhân vật (`who` + `mood`), KHÔNG chọn bust lẻ cho một vai đã có người — xem mục
   **Dàn nhân vật**. Tối đa 2 nhân vật một bảng; nhân vật cao 170–300 px, đặt ở mép bảng, mặt quay vào ý chính (`flip`).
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
