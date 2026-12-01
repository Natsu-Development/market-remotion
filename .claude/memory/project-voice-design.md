---
name: project-voice-design
description: "24/10 narrator-voice design: OmniVoice voice-design mode (instruct tags) → 8 MALE candidates (user: male only) cloned on 3 real sentences, scored by tts_takes; page MCLnoCW7wyTjGVbPUKSiof with a pick button (db choice/current); intro voiced by D11 (giọng trầm, faster paceByRef) + C11 (giọng vừa) copy; other reels ThanhBinh"
metadata:
  type: project
---

On 2026-10-24 the user asked "Design for me a voice suitable for the trading domain in this repo" (list skills first, also
search the web), then "Just the voice from the male, not need fe-male".

**Why:** the repo has ONE voice — OmniVoice (k2-fsa/OmniVoice 0.2.1, local, MPS fp32) cloning
assets/voices/ref_ThanhBinh_khac_24k.wav. OmniVoice also has voice design (`instruct`: gender, age, pitch, whisper;
English accents / Chinese dialects only) and auto mode; a design gives a different speaker per seed, so a chosen design
must be frozen as a reference clip and cloned. No skill (local or web: OmniVoice skills by aradotso/broomva are API docs)
does voice design/evaluation better than the repo's own tts_takes listening check.

**How to apply:**
- scripts/voice-checks/design.py (DESIGNS A–D: male middle-aged low/moderate, young-adult moderate/low; seeds 11, 22;
  ANCHOR sentence about tea on a balcony = the would-be reference clip + its ref_text; clones 3 sentences at speed 0.92)
  → out/voice-design/<id>/; .tts-cache/manifests/voice-design.json → `tts_takes.py --content=voice-design --listen-only
  --report=out/voice-design/heard.json`; scripts/voice-checks/design_page.py → out/voice-design/page (mp3 — .m4a is not
  served by artifacts).
- Results: 7/8 clear on all 3 sentences (D22 drops "mươi" twice); f0 143–182 Hz vs ThanhBinh 163; pitch spread ~8 st
  single takes vs ThanhBinh 14.4 (best-of-N picked); designed voices ~17% slower at the same speed. Page suggestion: D11
  (young adult low, liveliest) and A11 (middle-aged low).
- Page https://claude.ai/artifact/MCLnoCW7wyTjGVbPUKSiof (triettm account): read the pick with ArtifactData get
  choice/current {pick, note, updatedAt}. After a pick: copy out/voice-design/<id>/anchor.wav to
  assets/voices/ref_<name>_24k.wav + the ANCHOR text as .txt, then every reel re-voiced with --ref/--ref-text (cache keys
  change → all sentences re-synthesized and listened to); retune voice.pace speed (slower voice) and check the lexicon.
- Peer remotion-market-7e was reworking intro + part 1 content at the same time (told it a voice switch would re-voice).
- 24/10 ~19:00 PICKED for the INTRO ONLY (user: "Just revoice the intro with: Nam trẻ, giọng trầm · giọng 1 voice"):
  D11's anchor → ../remotion-market-vox/assets/voices/ref_NamTreTram_24k.wav + ref_NamTreTram.txt (the ANCHOR sentence);
  voice the intro with `--ref=/Users/zion/Documents/remotion-market-vox/assets/voices/ref_NamTreTram_24k.wav` (absolute
  path is in every cache key). Part 1 and every other reel stay ThanhBinh. The new voice is slower: the intro went
  99,9 → 124 s; scene 02 sat at 3,47 syl/s (verify FAIL < 3,5) → a shorter, clear take of its last sentence (judged by
  tts_takes --listen-only) fixed it — after swapping a take by hand, delete <hash>.trim.wav or voiceover reuses the old trim.
- 24/10 night (user: "make it faster and more attractive" for giọng trầm; "also gen … Nam trẻ, giọng vừa — trader gần
  gũi · giọng 1 with the intro"): pace is now PER REFERENCE VOICE — content-rules voice.paceByRef keyed by the ref file's
  basename (ref_NamTreTram_24k.wav: speed default/hook 1.12, key 1.04; pauses 0.22/0.3/0.45/0.35), merged over voice.pace
  in voiceover.mjs (rules.mjs ENGINE_VOICE_KEYS += paceByRef). Measured D11 (scripts/voice-checks/pace_test.py): plain
  1.0→4.26, 1.1→4.82, 1.2→5.21 syl/s — designed voices DO speed up, unlike ThanhBinh. Intro giọng trầm 124 → 111,3 s.
  Second intro V0IntroC11 (content/wb-intro-c11.json, ids suffixed -c11, ref ref_NamTreVua_24k.wav = C11's anchor) at the
  base pace: 123 s. Both 31/31 heard.
- 25/10 (user: "also modify the giong vua, make it faster"): ref_NamTreVua_24k.wav got the SAME paceByRef as giọng trầm
  → V0IntroC11 108,6 s, 31/31 heard; its scene 04 header «2 · Kỷ luật…» moved to the end of beat 1 (beat 0 overran 0,08 s).
- 31/10: PART 1 (V1Timing) now reads in giọng vừa too (ref_NamTreVua_24k.wav, same paceByRef) — 145,4 s, 38/38 heard;
  this voice is slower than ThanhBinh at the same settings, so part 1 got 4 s longer despite shorter scene joins.
Related: [[feedback-tts-pronunciation-takes]], [[feedback-voice-pace-brand-style]], [[project-vox-edition]].
