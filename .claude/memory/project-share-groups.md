---
name: project-share-groups
description: "share-groups skill (split from publish-video §9 on 2026-10-12): re-post a PUBLISHED Chứng Vịt reel into every group the Page joined via the Business Suite composer, ≤3 groups a post, each once, no wait between posts, the user's own text (ask if missing); 12/10 daily reel at 9/10 groups, CHỨNG KHOÁN VIỆT NAM pending"
metadata:
  type: project
---

Skill `.claude/skills/share-groups/` (`/share-groups`), config `share.json` there; the Page identity stays in
`publish-video/page.json`; code shared in `scripts/publish/` (`share.mjs fanout`, `fb.py bsgroups|bspost`, `ax.py`).
Worktree squirrelfish, branch Natsu-Development/weekly-video-flow, uncommitted. Flow page (artifact):
https://claude.ai/artifact/9Giah7RawysCftrLr3e4Vq.

**Why:** the user's words, 2026-10-12, in order: "i give it a text for re-post the newest content on all group" → "i see another
page better: <Business Suite composer, ref=fb_composer_share_to_groups> using it to repost to another group" → "Please ask when
not provide and when the people confirm publish it to all page when the original video already published, choose 3 group each
once and re-post it" → "share per group not skip any group, scroll on the business suite … 3 groups as a one time share, until
all the group be posted" → "Not need for waiting, after press the button Đăng continue to another page group … since the post is
waiting for approving" (spacingSeconds 0) → "split this action sharing separate from the publish skill for me" → the 2-openings cap.

**How to apply:**
- Text is the user's: ask when missing, never write one or substitute the caption. Original reel must be live (`--original`).
  Giving the text for a reel = confirmation for that reel only. (13/10: the published check is gone — see below.)
- Target = every joined group, from the stored groups.json (read once 13/10 from groups/joins as the Page; no refresh step). Each post =
  one `fb.py bspost` given what is missing; it chooses ≤3 in the BS dialog AS SHOWN NOW (the dialog shows ≤7 groups and rotates,
  even between two openings without a post; just-posted groups move up and can push unposted ones out). A run opens the
  dialog at most TWICE (share.json maxPerRun 2 → ≤ 6 groups a run; user 12/10: "I see the limit Facebook just display 7 groups,
  so maximum update to 6 group with 2 times open the dialog for the group not post"); an opening with no missing group counts;
  the next run goes on from log.json.
- A group = exact name + member count (rows have no link; two "CHỨNG KHOÁN VIỆT": 512083 / 128365; counts drift ±few).
- BS can't attach the published post ("Thêm video" = upload only) → the mp4 is uploaded per post, posted "dưới dạng thước phim".
- Verify via /groups/<id>/my_posted_content | my_pending_content | my_removed_content as the Page; content_calendar redirect is
  only the click signal.
- Chrome fixes made for it: AXManualAccessibility refused (-25205) → AXEnhancedUserInterface; first hit test returns an
  unlabelled overlay → system-wide hit test ×3; "Leave app?" is an unnamed dialog WINDOW; Stage Manager strip over the left edge
  (owner_at check); green-button popover blocks AppleEvents (Esc). A peer session (remotion-market-4f) driving the same profile
  closes our windows — coordinate via SendMessage; it waited for "Chrome is free" on 12/10.

**12/10 daily reel** (post 122110451361490763), text "VN-Index thủng đáy thứ Sáu tuần trước, cùng mình review thị trường ngày hôm
nay nhé" / "#vnindex #tongketphien #reviewthitruong": 18:43–18:58 three posts → 7 groups (live: VN&QT chotot1, chính thức
1184799605560744, CHỨNG KHOÁN VIỆT 128364 muanhahanoigiare; pending admin: Chứng Khoán Việt 23776 291751926269930, Lướt Sóng
Thần 300343 chungkhoanluot, VIỆT NAM ✅ 536499490820250, CHỨNG KHOÁN VIỆT 512084 chungkhoans); 22:06 Lướt Sóng Thần 173894
(1631619793637879) + Góc Nhìn Nhà Đầu Tư 1053679 (32425972740383256). Left: CHỨNG KHOÁN VIỆT NAM 119532 (chungkhoanxyz) — not
in the BS dialog in 3 reads after 22:04; run paused 22:18 at the user's "show me the flow first", awaiting go-ahead.
muanhahanoigiare had removed the Page's 3 earlier manual shares.

**13/10 rules (the user, in order):** "Not need to check the video already existed or not since when user using this skill,
they ensure the video already published" → the skill never checks the original post (`--original` optional, log only) and
never verifies groups afterwards; "Just store the info of all group join as once and remove the step listing all group" →
`.claude/skills/share-groups/groups.json` (10 groups, read 13/10 10:45), kept as it is (13/10: the refresh step removed too); "Just open the business twice for 6 groups and not need loop it … after this action don't open browser
any-time" → one use = Business Suite opened exactly twice (≤ 6 groups), then done: no second run, no browser afterwards.
Part 1 (Mr. Market, out/minervini/p1-timing.mp4, published 12/10 22:42, post 122110560663490763), text "Cùng mình xây dựng hệ
thống giao dịch của chính bạn nhé" / "#hethonggiaodich #vnindex": 13/10 10:45–10:53 (two runs, before the "twice" rule) →
7/10 groups; left: Chứng Khoán Lướt Sóng Thần 300K, CHỨNG KHOÁN VIỆT NAM, Chứng Khoán Việt 24K — not to be chased.
Measured 13/10: a post 2:07–2:11, an empty opening 0:45; one use ≈ 4 min 20 s.

Related: [[project-publish-video]], [[feedback-plan-as-artifact]].
**17/10 run (10:21–10:27, 16/10 daily reel, user's text "VN-Index lấy lại mốc 1700, cùng mình review thị trường hôm nay ngày: 16/10/2026 nhé" / "#vnindex #tongketphien #reviewthitruong"):** two openings as designed. Post 1 FAILED before «Đăng» (nothing posted): the read-back of the «Đăng lên» picker hit Chrome's AX overlay text "To get missing image descriptions, open the context menu." instead of the picker label. Post 2 POSTED to Chứng Khoán Lướt Sóng Thần · 173887, 🟩CHỨNG KHOÁN VN&QT · 72449, CHỨNG KHOÁN VIỆT · 128414 (content_calendar redirect). 3/10 groups; log out/publish/share-daily-2026-10-16/log.json. A weekly-review peer (remotion-market-95) held its real-Chrome steps on request and was told when Chrome was free.
