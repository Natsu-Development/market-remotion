---
name: feedback-indicator-names
description: "Narration keeps the trader's names for indicators and pattern verbs (MA200, EMA50, RS, FTD); never paraphrase them into plain Vietnamese (\"đường trung bình hai trăm phiên\")"
metadata:
  node_type: memory
  type: feedback
  originSessionId: cf6e8921-911b-4fb3-b4da-78402f6b2d2c
  modified: 2026-10-01T10:19:01.896Z
---

On 2026-10-01 (evening) the user wrote, about the daily review: "Not change the verb or the indicator
of trading pattern, hai trăm phiên => MA200 for me with daily review market." The 1/10 edition's
breadth scene said "đường trung bình hai trăm phiên", the leader scenes "đường trung bình", the RS
scene "sức mạnh giá" — all paraphrases the old writer.md asked for.

**Why:** The viewer is a trader; the indicator's name IS the term. Translating it sounds like a
textbook, and the on-screen labels (SMA200, EMA50, RS 1M) already use the names.

**How to apply:** Write `MA200`, `EMA50`, `RS` ("bộ lọc RS mạnh"), `FTD` in the narration exactly as
on screen; keep the pattern verbs (trên/dưới/cắt lên/phá vỡ/kiểm định/thủng). `voice.lexicon` in
`.claude/skills/market-review/rules.json` reads them ("em ây hai trăm", "e em ây năm mươi", "rờ ét" — A as "ây" like the Channel's MACD —
unmeasured, run scripts/tts_takes.py after voicing). verify's digit rule now judges the spoken form,
so MA200 in narration passes. Rule lives in writer.md (hard rules + checklist) and CLAUDE.md.
Related: [[feedback-tickers-not-company-names]], [[feedback-tts-pronunciation-takes]], [[project-market-review]].

Update 2026-10-01 evening (user: "keep the RS strong verb not change it since it's trading verb"): filter names stay as on the terminal too — "bộ lọc RS Strong", "bộ lọc Uptrend", never "RS mạnh" / "bộ lọc xu hướng tăng". Lexicon readings Strong "xờ trong", Uptrend "áp tren" are unmeasured.
