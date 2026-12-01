---
name: feedback-tts-pronunciation-takes
description: "User checks numbers, decimals and tickers by ear; OmniVoice drops/glues them per take and plain Whisper cannot tell — since 6/10 tts_takes.py listens to EVERY sentence and render.mjs refuses a reel whose voice-heard check fails"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 1b50c7ed-e234-484d-9af1-7d4e3d6d9e0e
  modified: 2026-09-30T12:09:00.282Z
---

On 2026-09-30 evening the user listened to channel.mp4 and reported "43,13%" spoken without its
decimal comma and MACD not clear. Measured: OmniVoice drops "phẩy" in 3 of 4 takes of
"bốn mươi ba phẩy mười ba" and 8 of 12 takes of "chín phẩy bảy"; it squeezes "em mờ a xê đê"
into 0.6–0.7 s with the "a" at 0.06–0.10 s. Whisper large-v3 still wrote "43,13%" and "MACD"
for those takes — it infers them from context.

**Why:** the user judges the voice by ear, and numbers/indicator names are the content of the
reel; a decimal read as "bốn mươi ba mười ba" sounds like a different figure.

**How to apply:** after any re-voicing of a sentence with "phẩy" or a lexicon term, run
`scripts/tts_takes.py` (records N takes, listens with digit and "MAC…" tokens suppressed so the
decimal must come back as words and the acronym as letters with durations, copies the clearest
take into `.tts-cache`), then `node scripts/voiceover.mjs --reassemble --only=<ids> --retime`.
Never put a comma right before "phẩy" in narration (verify warns). MACD spoken form is the
user's own `em ây xê đê` (letters set 2026-09-30 evening; commas dropped 2026-10-01 for pace, and
the same evening the user had market-review's rules.json follow the Channel lexicon — MACD identical,
FTD `ép tê đi`; ticker spelling via voice.letters is space-joined too since the evening of 1/10, `voice.letterJoin`). See [[feedback-human-voice]], [[feedback-voice-pace-brand-style]].

Update 2026-10-01: measured again on "bốn mươi ba phẩy mười ba phần trăm" — "phẩy" survived 1 of 16
fresh takes and 0 of 24 across four rewordings, while "bốn mươi ba chấm mười ba" was heard 6 of 6.
Both lexicons now read the written "phẩy" as "chấm" (TTS only; text keeps the comma). Long prices
("một nghìn bảy trăm bảy mươi bảy") are slurred the same way at every speed; the picker requires
the whole figure to be heard and prefers such takes, but cannot always find one.

Update 2026-10-03 (1/10 DailyReview final): plain Whisper hears every spelled R ("rờ", said the northern way, /zờ/) as G — MSR → "MSG", BSR → "BSG", RS → "giờ S" — in all 7 takes, while the strict pass heard the three letters of MSR one by one. Not a voice fault. The strict pass also marks sentences "unresolved" when it suppresses spoken digits or ticker letters ("một phiên", "Số một là MSR"); confirm a flagged sentence with a plain transcription (word timings) before re-taking it.

Update 2026-10-04 (2/10 edition, measured): long VN-Index prices are slurred ("1651" in 0,74 s, "1738" in 0,42 s);
market-review `voice.lexicon` now reads "một nghìn" as "một nghìn," (TTS only) — watch's 1651 then heard whole in 9/11
takes, the hook's 1738 improved but still quick. "soi kỹ" is heard as "xoay kỹ" in 7/7 takes → the closer is "xem kỹ".
DRI is unsayable ("đê rờ i" → "DG10") → keep it off the narration. tts_takes re-ranks EVERY key sentence of a scene and
overwrites hand picks; it also copies its pick over the base file (the original base take is then gone) — re-apply
hand picks after each run and confirm with a plain Whisper listen (the staging listen.py was wiped 2026-10-06; scripts/voice-checks/ has the measurement scripts). Plain Whisper
hearing "rờ" as G (MSR→MSG, RS→"giờ S") and FTD as "FT đi" is not a voice fault.

Update 2026-10-05 night (user: "Some voice relate to the number and symbol not correctly"): two root causes, MEASURED
(scripts in scripts/voice-checks/): (1) the reference voice ThanhBinh is SOUTHERN — northern number words slur:
"năm nghìn tám trăm linh hai tỷ" → "năm tám không hai" (nghìn lost 3/3), "một nghìn, bảy trăm năm mươi ba" → "bảy năm ba";
"ngàn"/"lẻ" gave 5.802/3.982 whole 3/3 → market-review voice.lexicon: "một nghìn" → "một ngàn," (first), "nghìn" → "ngàn",
"trăm linh" → "trăm lẻ" (TTS only). (2) a bare letter "i" in a ticker is heard as "1" (VIC → V1C/VMC, DRI → DZ1) → voice.letters.I
= "y" (VIC heard whole 3/3; DRI → DZI, the R being the southern "rờ"). A Whisper strict pass (digits suppressed) often blanks a
number it would write as digits ("đóng cửa , tăng .") — read the plain transcript next to it before calling a take bad. When
humanizing, check verify's style note: merging two short sentences can leave a scene with no rhythm (market 13–15 words each).

Update 2026-10-06 (user on the 6/10 daily: "The pronounce of the number on this video is not clear … ensure it not
happened again"): the video's takes said 1759 as "bảy trăm năm chín", dropped FPT's 0,58 ("không chấm bốn phẩy tám"),
1776 as "bảy bảy sáu", 97 as "chín bảy"; MSB's 13,7 sentence was voiced at 18:00 after the takes pass and never heard.
Root causes in the OLD tts_takes.py: digit suppression over range(n_vocab) also killed the 1501 timestamp tokens
('<|0.00|>' has digits) → decoder emits token 0 "!" → "!!!!" junk on most sentences → fell back to plain transcripts that
count digits as heard; its strict pass also suppressed pieces of the expected figures; prompt held the reel's figures;
unresolved sentences only printed. NOW: tts_takes.py v4 (LISTEN_VERSION 4, keep equal in scripts/lib/heard.mjs) listens to
every sentence with text-only digit/CJK/English-number suppression and a neutral primer (numbers + a date in words, swapped
when the sentence says one of them), southern letter matching (rờ = giờ = dờ, xờ = sờ), verdicts in .tts-cache/_heard.json
by audio hash, per-reel manifest .tts-cache/manifests/<reel>.json (voiceover.mjs). verify `voice-heard` + render.mjs gate
(render runs `tts_takes.py --content=<reel> --rebuild` itself; `--unheard` only for throwaways). verify narration FAILs
"MA50 một nghìn …" (heard as "năm mươi mốt ngàn"); writer: ≤ 2 figures per sentence. Exit 3 = unresolved → split the
sentence, `voiceover.mjs --reassemble --only=<id> --retime` (re-voices only changed sentences), rerun.
**How to apply now:** never hand a video over without `N/N sentence(s) clear` from tts_takes on that reel.

VOICE LANE (2026-10-12): every session takes `.tts-cache/LANE.lock` (mkdir + owner file) BEFORE voiceover.mjs / tts_takes.py and removes it after the gate + rebuild; if it exists, write `LANE.wait-<session>` and wait. The trading-system worktree's `.tts-cache` is a symlink to this repo's, and tts_takes loads `_heard.json` once and overwrites it whole (shared `_heard.part`, shared `_takes_items.json`), so two runs race. 12/10: my daily run started without the lock, the M8Timing peer locked 1 min later and both recorded at once; both stopped, peer yielded; recorded takes survive a kill (rerun records only missing ones). Related: [[feedback-orchestrator-role]].

"TRĂM MƯỜI" (13/10): ledger 3/38 for "một ngàn bảy trăm mười …" in long sentences (1717 0/19 "một ngàn, bảy mươi bảy"), but a SHORT hook sentence "VN-Index đóng cửa một ngàn(,) bảy trăm mười chín điểm." was 18/18 clear (the "nghìn" form 1/3 — keep the lexicon's "ngàn"). Measure such a number in its own sentence before writing it into a longer one; otherwise say "đáy hôm nay / hôm qua" and leave the digits to the headline. scripts/voice-checks/num_test.py still has the OLD suppression bug ("!!!!" output) — copy tts_takes.py's text-token DIGITS list when reusing it.

2026-10-23 (English trader words in the user's notes — "pullback", "fomo", "bull trap"): a must-hear word passed only as
`tts_takes.py --terms=` is UNDONE by render.mjs's own listening pass (it runs without --terms and re-picks the widest-pitch
clear take — here the takes Whisper heard "boot trap"); the first 23/10 render shipped them and had to be redone. Make such a
word required for every run by giving it a `voice.lexicon` entry spelled as written ("bull trap": "bull trap" — nothing is
respelled, the cache key is unchanged, but tts_takes.py now requires it). Also fixed: tts_takes.py reused a cached verdict
even when the must-hear list changed (now it re-judges from the stored transcript).

28/10: with the hook at requests `pace` ×1,15, 'một ngàn, bảy trăm sáu mươi sáu chấm sáu mươi lăm' failed 18/18 takes ('bảy sáu sáu …': 'trăm' and 'mươi' swallowed) → lexicon 'bảy trăm sáu mươi' → 'bảy trăm, sáu mươi' (TTS breath, like 22/10's 'bảy trăm bảy mươi'); after a lexicon change run `voiceover.mjs --reassemble --only=<id> --retime` FIRST (the manifest holds the spoken form), then tts_takes — take 6 clear. A faster scene makes long index closes harder; expect the breath trick for any 'X trăm Y mươi'.

**2/11/2026 — the user rejected a take the gate passed:** "The pronouce of the number 1710.72 is wrong, fix it for me, must be:
1 ngan 7 tram 10 cham 72 diem". The video's take (TTS "một ngàn, bảy trăm mười chấm bảy mươi hai" — the lexicon's "một nghìn" →
"một ngàn," comma) was CLEAR to tts_takes and plain Whisper wrote 1.710.72 for it, yet "trăm" was held 0,08 s after a 0,42 s
"bảy" (the comma pause): by ear "một ngàn, bảy… mười". At ×1,15, 16/19 takes said "một ngàn bảy mươi"; at 0,92 some takes said
"bảy trăm mươi" (wrong tone). Fix that shipped: narration writes "một ngàn" for that sentence (no lexicon comma; global lexicon
untouched — offered to drop the comma everywhere), voicePace.slow for the sentence, 13 takes judged one by one through the base
slot (`--listen-only` with each take copied in), kept the take with the longest figure span and no syllable under ~0,08 s
(take 9: trăm 0,12, mười 0,18, span 1,42), then PINNED it by copying it into the base AND take2–7 slots — with the slots empty
tts_takes records fresh takes and picks by pitch, which silently replaced the hand pick once. **Why:** the user hears what
Whisper infers. **How to apply:** for a hook/closing figure, check per-word `held` in .tts-cache/_heard.json (clips[...].found),
not just CLEAR; "trăm" before "mười"/"mốt" and a final "hai" before "điểm" are the weak syllables.

3/11/2026: requests `pace[].slow` NEVER reached the voice before today — scripts/review/lib/requested.mjs dropped the field (fixed 3/11). Check the manifest (`.tts-cache/manifests/<reel>.json` scenes[].sentences[].speed: 0,92 = slow key line, 1,06 = ×1,15 key line) before trusting a slow line. The picker stops at the FIRST clear take in pitch order, so lower-pitch takes are never judged: to compare held values across takes, copy each take into the base slot and run `tts_takes.py --content=<reel> --listen-only --match=<regex>` (back up the base first, restore it after). The 3/11 hook close (1699,62) at ×1,15: 2/15 takes clear (most lost "mươi" → "chín chín" or "trăm"); at 0,92: 6/13.
