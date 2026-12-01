---
name: feedback-basic-group-roles
description: "Weekly «Cổ phiếu cơ bản» picks end on valuation roles (holder: canh nhịp hồi để cơ cấu / gom thêm dưới vùng định giá; not-holder: gom dần từng phần ở vùng định giá thấp), not the price-action rolesOf lines (user 22/11)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2119db5c-6cf7-482f-b16a-5eee3a01dba9
  modified: 2026-11-22T05:32:26.000Z
---

User 2026-11-22, weekly 20/11 round 3: "With the section of cac co phieu co ban, note co the gom dan khi gia da o vung dinh gia thap va khi co bien dong manh(enrich this sentence for me) with role chua co hang, with role co hang: canh nhip hoi de co cau hoac gom them khi gia duoi vung dinh gia cua co phieu".

The two lines now spoken by every pick the user puts in the basic type:
- Holder: "Đang giữ thì canh nhịp hồi để cơ cấu, hoặc gom thêm khi giá dưới vùng định giá của cổ phiếu." This is the user's own sentence.
- Not holder: "Chưa có hàng thì có thể gom dần từng phần khi giá đã về vùng định giá thấp, nhất là những phiên thị trường biến động mạnh." This is the director's enrichment, which the user asked for.

Plates and headlines are "Đang giữ: hồi thì cơ cấu" and "Chưa mua: gom dần khi rẻ". They carry no price, so the plates stand beside the last candle.

**Why:** the basic group is a valuation play. The method's price-action roles ("cắt lỗ", "đứng ngoài dưới MA50") contradict how the user trades those names.

**How to apply:**
- The lines live in rules.json `formats.weekly.picklist.groups.types[basic].roles`.
- symbol-review.mjs measure() applies them as case 'user' only when the requests `groups` puts the name in basic. facts.mjs's provisional split does not count.
- A per-name note in the requests still wins for its role.
- Re-run measure for those names, copy its roles into the review, then run facts → scaffold → writer.
- Leader picks keep rolesOf.
- If the user wanted this for the 20/11 edition only, delete the `roles` key.

Related: [[feedback-holder-roles]], [[feedback-weekly-picklist-types]], [[project-weekly-flow-2026-10-09]].
