---
name: feedback-tickers-not-company-names
description: "User (2026-10-01): market-review filter scenes and the countdown say the TICKER, not the company name — narration, headline and the movers board; the voice spells it via voice.letters; separate two tickers with words"
metadata:
  type: feedback
---

On 2026-10-01 the user asked for every scene of the DailyReview to go through the humanizer and for
"each scene of each filter" to list the symbol, not the company name. Applied to the 30/9 edition
(spike, rs, uptrend and the three leader scenes: "GEE và POW", "AAS và HID, rồi tới DRI", "Số ba là BSR")
and written into writer.md, scaffold.mjs (movers rows carry no `name`), rules.json (`voice.letters`) and CLAUDE.md.

**Why:** the user reads tickers the way traders do; company names were long, truncated on the movers
board ("Tổng công ty Điện lực Dầu…") and carried unmeasured English words (SmartInvest, Halcom, High-Tech).

**How to apply:** write the ticker in capitals exactly as on screen. `spellerOf` in scripts/lib/rules.mjs
spells any three-capital token AFTER the lexicon, only for rules files that have `voice.letters` (Channel is
unaffected; FTD keeps its lexicon reading). Since the evening of 2026-10-01 the letters are joined with SPACES (`voice.letterJoin: " "`, user: "solid and clearly
not separate" — MSR "em ét rờ"), so two tickers in a row would merge into one run of letters: they must be
separated by words, and a count must not touch the ticker ("Số ba là BSR", not "Số ba, BSR"). The letter
readings are unmeasured: after voicing run scripts/tts_takes.py, which now requires every spelled ticker heard
whole and rejects takes with a ≥ 0.15 s gap inside one; D is "đê" in the table while the
user's MACD/FTD entries say "đi" — let them settle it. PVT and PVP differ by one letter aloud.
Letter G = "gờ" since 2026-10-14 (user: "Re-pronounce the word g on HSG or NKG to \"gờ\" not \"gê\""): NKG "en ca gờ", HSG "hát ét gờ"; the alphabet name "giê" came out "gê". I stays "y" (2026-10-05). Change a letter only in rules.json voice.letters (+ a dated note in `_letters`); tts_takes.py LETTER_KEY must stay collision-free.
See [[feedback-tts-pronunciation-takes]], [[project-market-review]], [[reference-humanizer]].
