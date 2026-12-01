---
name: project-cast-redesign
description: "16–18/11 the trading-system (vox) cast was redesigned (no animal has human hands; 18/11 pm limbs made natural: duck feather-tipped wings from side armholes, shark fins behind his sides, sheep legs from under the wool) — user picked B \"Thế giới Chứng Vịt\" (duck trader, shark, sheep herd); vector rigs in src/vox/rig, {kind:'char'} element, old cast + code moved to the Trash, W0–W6 unregistered; review page (stills + script, no render) is the next stop"
metadata:
  node_type: memory
  type: project
  originSessionId: 73945cbc-1f64-4f39-81eb-8b73d49cb400
  modified: 2026-11-18T07:04:20.779Z
---

16/11 the user asked: "design beautiful character and more emotion with this character, remove the old character
source and code of it, make new character for this video follow first principle thinking and design" (the vox edition:
V0Intro, V0IntroC11, V1Timing, V2Filter in ../remotion-market-vox, branch whiteboard-vox). Plan page (catl)
2MYYHM7QviHcu2NEpAofHT. 17/11 the user picked **B · Thế giới Chứng Vịt**; D2 (unregister W0–W6) and D3 (redo intro both
voices + part 1 + part 2 draft) went with my recommendations (not answered explicitly). Mid-build the user added: "verify
all character on the video, each emotion for each character … all component of each pose is suitable" and "show me the
artifact page … not render, just each scene and its text, i want to see the script first".

**Why:** the old cast (Draw Things traced / Open Peeps) had 44–69 px faces, face-only moods, drift between AI edits.

**How to apply / where things are (COMMITTED 1/12 by peer session remotion-market-11 at the user's request: whiteboard-vox 0437106 "cast redesign (pending approval)", pushed; main cdbace6 via PR #6 contains it — the user still has NOT approved the design/script):**
- Rigs: src/vox/rig/{kit,face,duck,shark,sheep,index}.ts — parts {id, z, d|line|dot|text, fill, ink, w}; duck 24 emotions
  (12 market-cycle + 12 system states incl. explain, awe), shark 6, sheep/herd 7. Duck = white duck, black snapback
  backwards (cap edge raised so brows show), orange bill whose mouth line carries the expression, sky-blue hoodie,
  candlestick mug; sunglasses only for patient/confident. Sheep brows are drawn in ink on the wool tuft; herd back
  sheep skip ears/brows (draw-time budget).
- Element: `{kind:'char', who: duck|shark|sheep|herd, emo, cx, y, h, face?}` (cx = centre). Same who+spot again = an
  emotion change: plan.ts rubs out and redraws only the parts whose signature changed (eraseParts/takes); VoxReel paints
  a char by z (fill then line per part). SPEED.figure 3000, hopFigure 0.32, VPACE.maxSpeedUp 3.8 (was 3.75; part 1's
  "Phiên phân phối" draws the shark + the three-sheep herd in one 7 s beat: the tightest board, lint it first).
- Stage band: characters may stand down to board y 930 (STAGE_BOTTOM in boardSchedule.ts; captions at 950); head ≥ 180 px
  rule (duck h ≥ 303, shark ≥ 299, sheep/herd ≥ 307) in scripts/vox/lint.mjs.
- Checks: `node scripts/vox/cast-check.mjs` (44/44 PASS 17/11: hands on arms, props in hands, eyes not covered, marks off
  the face, brows visible, draw time); vox lint 0 overflow on all four reels; verify 0 errors; tsc clean.
- Removed to the Trash 17/11 (macOS /usr/bin/trash, needs sandbox off): assets/vox/cast, assets/vox/cast-peeps,
  public/vox/cast, public/vox/cast-peeps, src/vox/cast.json, scripts/vox/natural, scripts/vox/bundle-cast.mjs,
  scripts/wb/open-peeps, scripts/wb/cast.mjs, content/whiteboard/cast.json, public/whiteboard/{cast,peeps} (585 tracked
  files show as deleted). W0–W6 unregistered in src/Root.tsx; wb-vcp/pivot/stoploss/selling.json kept (drafts of parts
  3–6, still hold retired `peep` elements — verify explains the swap if they are registered again).
- Review page (catl) **X5VQRnmbvak7SKZmrPgjjM** v6 (18/11 ~11:40: shark fins + waistcoat, sheep hooves; v5 17/11 duck wings): tabs Mở đầu / Phần 1 / Phần 2, per-scene script +
  "Nhân vật:" line + real stills, cast sheets on top; published from the scratchpad copy (the vox worktree is outside the
  publish root) — rebuild = review.mjs into out/review/vox-cast/page, sed the <title> to "Vox · Nhân vật mới", copy
  cast/*.jpg in, add them to files.json, copy to scratchpad, publish the same path (or pass the url). Part 2 still has 10
  unvoiced scenes from the 10/11 draft (needs the voice chain through gpulock before its render).
- Review page build: stills via scripts/vox/stills.mjs into out/review/vox-cast/src/{intro,timing,filter}; page built by
  scripts/vox/review.mjs (`-` video = draft; now prints a per-scene "Nhân vật:" line and says "giọng đã thu" when voiced)
  with --notes=out/review/vox-cast/notes.html (cast sheets in out/review/vox-cast/cast/*.jpg, copied in after the build)
  and --marks=out/review/vox-cast/marks.json. Narration unchanged this round → intro and part 1 need no TTS (part 2's
  10 draft scenes do); render only after the user approves the script.
- Independent review (17/11, a fresh agent on the expression sheets) caught what my checks missed: a thumbs-up and an
  index point drawn as ONE upright finger centred on a fist read as the middle finger (it was in the video twice).
  Rule now in src/vox/rig/hands.ts: thumb rises from the EDGE of a sideways fist with knuckle lines; index at the side
  with the thumb folded over. Arms: `limb()` in kit.ts = shoulder → elbow → wrist, round join outside, crease inside
  (offset-curve tubes knotted at sharp bends). Also: marks must clear the duck's cap brim (left anchor (30,24)); herd
  marks inside its box, no sweat/shake on the herd; sheep hooves at the chest come out of wool cuffs.
- 17/11 evening the user: "Fix for me the hand and the clother of the duck character, since the hand not make-sense
  with this character". Rebuilt: the duck has WINGS (src/vox/rig/wings.ts), no arms or hands (hands.ts is now the
  shark's only), and a SLEEVELESS zip hoodie with a white V at the neck (sleeves made him a person in a duck suit; an
  open front made white wings vanish on the white chest). Lessons from two independent reviews: a wing END shaped per
  gesture (spread/closed/curled) reads as fingers/thumb/fist → ONE wing shape in every pose (a tapering flipper, rounded
  point, three feather notches on the back edge, no inner lines); gestures = where the wing goes (spine angles a0→a1,
  fixed length per pose, `curl` to wrap a mug/phone like the logo); every wing comes out of the same armhole (root
  [162,206], seam just past the armhole or a hairline shows in a bend's crease) — a resting wing is tucked under the hoodie (`tuck`), others go in front with an armhole patch clipped to
  the hoodie, the wing's outer part drawn above the patch (a wing looping back to the chin passes in front of it);
  a U-turn must be wide (soft ≥ 0.3) or the wing folds over itself; one pose per emotion (sad wipes a tear, tired
  droops, anxious wrings low, fear = 😱 cheeks, despair cries into both wings, awe spreads both low "whoa", confused
  shrugs, denial raises one wing "nope", determined flexes, confident crosses; `clasp`/`scratch` exist but are unused). The tint wash is inset (it greyed the head outline). cast-check knows wings.
  Page republished as v5 of the same link. Still open: wings-low poses (awe whoa, confused shrug, angry hips) share a
  silhouette (faces differ); reaching the face makes the wing long (regret, despair).
- 18/11 the user: "also modify the hand and each pose of the shark and the sheep character". Shark: two pectoral FINS
  (wings.ts `FIN` blade, same spine machine, `bare` root), a WAISTCOAT with deep armholes showing his blue body (a
  `torso` body under a `vest`, V-neck, two buttons, no lapels), fins rooted at his SIDES. Lessons from two independent
  reviews: a stiff fin swung across the chest (crossed, rubbing, hugging a bag, hands on hips) reads as forearms /
  folded arms / mittens / an elbow + thumb hook, and a U-turn balls it into a mitten → fins only change ANGLE at his
  sides; a closed armhole or lapels read as a suit on a man. Poses: calm hang · sly rakes a coin stack · happy bag ON
  his left fin (away from the crowd) · point level fin + wink · shock flared up + tall O · angry fins out stiff.
  Sheep: thin dark legs from the chest fleece (a wool `puff` whose edge is drawn only across the leg), CLOVEN hoof as
  wide as the leg with a flat sole and a deep split (a round knob read as a mitten); legs can't reach above its head in
  the bust; ears droop (`ears`) for fear/panic/sad. Poses: calm none · awe hoof up at a rising arrow (`sym up`, SymGeo
  `up` anchor) · FOMO phone on the hoof AWAY from the cheek (at the cheek = a phone call) · happy V · fear cowers (no
  legs, ears flat) · panic flails · sad hoof on the cheek, leg bent. Herd: back sheep −32/176 and 10 higher (hooves were
  in their mouths), the front sheep's small ears lose their pink (read as extra noses). plan.ts `KEEPS_DIRECTION`:
  sym:up / sym:crash move but never flip on a mirrored figure (a mirrored rising arrow read as a fall). hands.ts → Trash,
  the arm helpers (limb, taper, tube…) removed from kit.ts. cast-check: no hand/arm parts, both wings/fins (sly shark
  exempt only if a pose hides them), hooves on legs, props held by wing/fin/hoof. 44/44 PASS, lint 0 overflow (V1Timing
  ×3.79 of 3.8), verify 0 errors. Page X5VQRnmbvak7SKZmrPgjjM v6 (stills re-shot: intro warning, timing concept).
- 18/11 afternoon the user: "Re-build the hand of the shark character for me", then "Make the hand of all character
  more natural for me". DONE, page X5VQRnmbvak7SKZmrPgjjM v7 (committed 1/12 in 0437106; v6 rig backups in the session scratchpad
  natural/bak). Lessons (two fresh reviews): wings.ts `profile()` = monotone cubic (per-span smoothstep made every limb
  edge lumpy); `edges()` closes a round `cap`. DUCK: a round wing end = mitten/glove, a lobe crease near it = thumb, a
  narrow round tip = finger, notches all along = torn paper → the wing ends in THREE FEATHER POINTS (tip + 2 behind it);
  root [180,206] at his SIDE under a FIXED curved armhole (`hole`/`hem`/`side` on WingRig: the hem from the hood notch
  curving in and out to the side; the root is under it, the rest drawn from where the whole width AND the spine are out)
  — a hem drawn across each wing's root read as a pocket; poses reach straight from the side (no down-then-up J = arm +
  mitten); cover/facepalm drop the covered eyes; fear = wings up beside the head (≠ despair), shrug low ≠ shock. SHARK:
  full-dome waistcoat (blue strips beside it read as arms), fins `tuck`ed behind his sides, broad round-tipped FIN; sly
  rests the fin on a 5-coin stack tucked behind the vest edge. SHEEP: legs root [178,214] UNDER the wool (legRoot z 0.5),
  tapered with a knee, hoof ≤1.15× the shank with two pointed toes and an OPEN V (a dark blob read as a fist), a paper
  rim (#F5EBD7, `legRim`/`hoofRim`) so legs show over dark faces; herd back sheep k 0.74 at −24/168, y −86. 44/44, lint
  0 overflow (fastest ×3.71), verify 0 errors, tsc clean; 41 stills re-shot (every char scene).
- Gotcha: never `ls ~/Library/Containers/com.liuliu.draw-things/…` (hangs on a macOS prompt).
Related: [[project-vox-edition]], [[feedback-two-character-balance]], [[feedback-plan-as-artifact]], [[feedback-review-artifact]].
- 28/11 Claude Code was switched to another claude.ai account (phatnt): the review page and plan page read "not found" from it — they live on catl, not deleted (see [[reference-artifact-accounts]]). Re-login to catl before updating them.
