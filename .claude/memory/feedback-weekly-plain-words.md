---
name: feedback-weekly-plain-words
description: "Weekly reel wording the user set 2026-10-25: hook question 'Sức khỏe của thị trường đang như thế nào?', market bridge 'Bao nhiêu cổ phiếu đang khỏe?', no 'trung vị' in sectors, no filter names / jargon (RS Strong, bộ lọc, chip, trendline, FOMO) in the watchlist scene"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 40e05d9b-986c-4518-834e-c0ffd9b9d91e
  modified: 2026-10-25T07:10:41.732Z
---

On the 19/10 → 23/10 weekly page (round 2, after a content pass) the user asked, word for word:
"Change the sentence: Thị trường khỏe lại chưa? => Sức khỏe của thị trường đang như thế nào?" · "Change the sentence: Nhìn
rộng ra thì sao? => Another sentence better." · "Optimize for me the sentence on the scene 05: remove 'trung vi' word" ·
"Also remove the word: 'RS Strong' on scene 06 and 'mã có thêm bộ lọc khác xếp trước.' Optimize this sentence of this scene,
make it easy to understand by remove some technical term."

Applied as rules, not edition-only: `formats.weekly.hook.question` = the user's question (one question for every state; headline
line 1 `hook.questionHeadline` "Sức khỏe thị trường?" because the question is 41 chars), `formats.weekly.market.bridge` "Bao nhiêu
cổ phiếu đang khỏe?" (breadth answers with the count above MA200), sectors s0 "Nhóm ngành mạnh nhất có RS một tháng là bảy mươi
tám." ("là" keeps "tháng" off the number — the ear hears "tháng bảy"), watchlist in plain words ("mạnh hơn thị trường", "nhãn
đỏ", "xu hướng tăng", "mua đuổi"), caption "{n} MÃ MẠNH HƠN THỊ TRƯỜNG". Scaffold briefs + writer.md carry it.

**Why:** the viewers are not all traders; the user wants the weekly to read in everyday words while keeping trader names for
indicators (MA50/MA200/RS/FTD stay, see [[feedback-indicator-names]]).

**How to apply:** weekly only (the daily's shortlist keeps "RS Strong"/"Uptrend" in speech). Row chips on the watchlist board
still print RS STRONG/UPTREND/BREAKOUT/BREAKDOWN — offered to drop the redundant RS STRONG chip, not decided. The sector
board's own caption and column still say "TRUNG VỊ" (labels, not speech) — offered, not decided. Related:
[[feedback-weekly-watchlist-table]], [[project-weekly-flow-2026-10-09]].

Same afternoon: "Remove for me the word: Nhiều mã quá thì nên ưu tiên xem phần đầu bảng trước. And optimize for me the sentence on
scene 06." — no sentence tells viewers where to look on the board; the two middle pages carry the week instead (pack `weekUp`):
"Hầu hết đã tăng trong tuần, vài mã còn chạy rất mạnh." → "Giá chạy xa rồi, rất dễ khiến mình muốn mua đuổi." → the rule's
"Cứ theo dõi, chưa phải lúc hành động." (scaffold weekSay; a down week gets one line on that instead).

Same evening: "Change the scene 06 image for me, each image with its filter to easy see, also change the sentence of this scene to
make-sense with this change" — asked which list, the user picked "Within the 59": scene 06 is now ONE PAGE PER FILTER inside RS
Strong's names (UPTREND → BREAKOUT → BREAKDOWN → CHỈ RS STRONG), chip title + count, top ten by RS 1M, no row chips
(rules watchlist.board.groups; FilterBoard GroupedBoard). Narration one plain sentence per page (groups.lead/say), no filter names.

Later the same evening (round 6): the user wrote scene 06's sentences themselves — "Mã vừa phá vỡ trendline giảm để quan sát và
hành động khi giá pullback.", "Mã đang gãy hoặc sắp gãy xu hướng tăng thì canh thoát hàng hoặc hạ tỷ trọng.", "Các mã mạnh hơn thị
trường thì quan sát và hành động khi thị trường chính thức xác nhận.", and "Cứ theo dõi, chưa phải lúc hành động" → "Có thể giải ngân
dần với tỷ trọng nhỏ ở các cổ phiếu nằm trong danh sách và khỏe hơn thị trường chung." (rules groups.say/close; close only in a rally
attempt/uptrend). So their own words may carry trader terms (trendline, pullback) — keep them verbatim. Filter pages show ALL names,
20 a page (picked "Yes, 20 per page"). The picks scene is renamed "Danh sách các mã cần quan tâm trong tuần tới" (picked "My picks
from the page"); picks 11 (DGW, ANV, GMD, ORS, VPB, TCB, PVD, VOS, GEX, HDB, STB), list only, no chart scenes, no reviews first.
