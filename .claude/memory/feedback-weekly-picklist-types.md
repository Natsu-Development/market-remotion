---
name: feedback-weekly-picklist-types
description: Weekly 'Danh sách các mã cần quan tâm trong tuần tới' is split like scene 06 into two types — Cổ phiếu cơ bản / Cổ phiếu dẫn dắt (director's name for "có sức mạnh giá tốt"); the user assigns names later, until then RS Strong decides (user 2026-11-15)
metadata:
  type: feedback
---

User 2026-11-15 (week of 9/11, round 2, after picking 14 names in chat): "With the bang danh sach ma, i want separate it like the
scene 06 with 2 type: Cổ phiếu cơ bản, Cổ phiếu có sức mạnh giá tốt(find another word to replace this word for suitable for me), i
will design what symbol on its type later".

Built the same day: rules `formats.weekly.picklist.groups` (types basic "Cổ phiếu cơ bản" white / leader "Cổ phiếu dẫn dắt" signal,
`default` RS Strong found it → leader else basic, perPage 10); requests `groups` {basic: [...], leader: [...]} (lib/requested.mjs
groupsIn); facts.mjs tags picklist rows with `group`, sorts rows AND screener.requested type by type (the pick scenes follow the
pages), `picklist.groups`, `groupsBy` user|default|mixed; scaffold buildPicklist grouped path (visual.groups, a beat a page, flat
rows kept for review-picklist); FilterBoard GroupedBoard gained a watch variant (GIÁ · BỘ LỌC chips · VƯỢT · THỦNG, X_WATCH layout)
+ `color` on BoardGroup; review page: a type button on each chosen name writes `groups` to doc requests/<date>-weekly (only once
touched — the provisional split is never saved as the user's).

**Why:** the user wants the list read in two families (fundamental names vs price leaders) and will decide membership themselves.

**How to apply:** never narrate why a name is in a type or describe a whole type while the split is provisional; offer the other
names for type 2 ("Cổ phiếu khỏe hơn thị trường", "Cổ phiếu động lượng") if the user dislikes "dẫn dắt" — one line in rules.
Related: [[feedback-weekly-watchlist-table]], [[project-weekly-flow-2026-10-09]].
