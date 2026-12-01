#!/usr/bin/env node
/**
 * Opens every part of the trading-system series on where it sits in the chain (user 2026-10-08: "Each part need the
 * introduce of its content about this part since the chain videos of trading-system doesn't have it and each video
 * not have linked together about the trading-system topic").
 *
 *   node scripts/system/intro.mjs                 every part
 *   node scripts/system/intro.mjs --only=vcp      one part
 *
 * From content/system/series.json, per part, into content/<name>.json:
 *   - scene 1 `<name>-intro` (role `intro`, content/system/rules.json): the series map (panel `series`, every part a row,
 *     this one lit), the sentences of `intro` — which part, and how it follows the one before — and `introBeats`;
 *   - the hook's eyebrow says what the hook shows (it carried "Minervini · Phần N", now the intro's);
 *   - the outro names the next part: in words (`next`), on its second headline line (the very line the next part opens
 *     on), on its card ("Phần tiếp theo: <short>") and its eyebrow ("Phần tiếp theo"); the last part closes the chain
 *     (`closing`, `outroBeats`, `outroCard`, `outroEyebrow`) before the channel's own call;
 *   - the last part gets `recap` before its outro: the whole map lit, the chain in the order it is used (round 1, V8).
 * The first sentence of every intro is "Hệ thống Minervini, phần N: <topic>." — the viewer hears which part and what it
 * is about inside three seconds (orchestrator's brief, 2026-10-08 23:37). Every part has ONE title, its `short`: the map
 * row, "Phần N · <short>" on the intro's first headline and on the previous outro, and the previous outro's card (round
 * 1, D5; part 1's headline keeps "Phần 1 · Bốn giai đoạn", agreed with the opener). The opener (`opener`, M0Intro, built
 * in another session) is the map's first row under its own title, never counted; part 0, once it is in `parts`, gets no
 * scene from here.
 * Idempotent: a reel that already opens on its intro gets it rewritten, not a second one, and a scene whose words did
 * not change keeps what voiceover.mjs measured; every scene whose words changed since its voice was built drops it
 * (scripts/system/lib/unvoice.mjs). The reel goes back to `enriched` for the review page.
 */
import {cli, die, readJson, writeJson} from '../review/lib/common.mjs';
import {estimator, unvoiceReel} from './lib/unvoice.mjs';

const {opt} = cli();
const S = readJson('content/system/series.json');
const R = readJson('src/shared/content-rules.json');
const ONLY = opt('only') ? new Set(opt('only').split(',')) : null;
const OUTRO_HEAD = 'Thấy hữu ích thì thả tim, chia sẻ cho bạn bè và theo dõi Chứng Vịt';
const OUTRO_LAST = 'để cập nhật sớm nhất những biến động của thị trường nhé.';
const {estimate, starts} = estimator(R);
const words = (t) => t.trim().split(/\s+/).length;
const beatsOf = (rows, text) => rows.map(([line1, line2, accent], k) => ({atSentence: k, at: starts(text)[k] ?? R.audio.leadIn, line1, line2, accent}));

/** The parts that count ("Phần N/<count>"); part 0 is the opener, which has its own design. */
const PARTS = S.parts.filter((p) => p.n >= 1);
/**
 * The map's header: the chain's shape, in words — the eyebrow and the first headline already name the system. It said
 * "… mỗi phần một khái niệm" until part 2 came to hold three (user 2026-10-14: parts 2–4 merged into "Bộ lọc cổ phiếu");
 * now it says the order the chain is told in, the order it is used (reordered 2026-10-11, market first).
 */
const SERIES_LINE = `${['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười'][PARTS.length]} phần · từ thị trường tới lúc bán`;
const map = [
  ...(S.opener ? [{n: 0, title: S.opener.title, symbol: 'MỞ ĐẦU'}] : []),
  ...PARTS.map((p) => ({n: p.n, title: p.short, symbol: p.mapSymbol})),
];

/**
 * A generated scene replaces its old self; same words keep the measured voice (unvoiceReel drops a stale one).
 * Returns true when the words are new — the reel then needs reading again.
 */
const place = (reel, scene, at) => {
  const i = reel.scenes.findIndex((s) => s.id === scene.id);
  const old = i >= 0 ? reel.scenes[i] : null;
  if (old?.audio && old.narration === scene.narration && old.sentenceStarts) {
    Object.assign(scene, {duration: old.duration, sentenceStarts: old.sentenceStarts, audio: old.audio});
    for (const b of scene.beats) b.at = old.sentenceStarts[b.atSentence] ?? b.at;
  }
  if (i >= 0) reel.scenes[i] = scene;
  else reel.scenes.splice(at(reel), 0, scene);
  return old?.narration !== scene.narration;
};

for (const [i, part] of PARTS.entries()) {
  if (ONLY && !ONLY.has(part.name)) continue;
  if (!part.intro || !part.introBeats) die(`${part.name}: series.json has no intro / introBeats`);
  const nextPart = PARTS[i + 1];
  if (nextPart && !part.next) die(`${part.name}: series.json has no \`next\` for the outro`);
  const path = `content/${part.name}.json`;
  const reel = readJson(path);

  let reworded = place(reel, {
    id: `${part.name}-intro`,
    role: 'intro',
    eyebrow: `${S.series} · Phần ${part.n}/${PARTS.length}`,
    act: 'blue',
    duration: estimate(part.intro),
    narration: part.intro,
    beats: beatsOf(part.introBeats, part.intro),
    visual: {type: 'series', title: SERIES_LINE, current: part.n, parts: map},
  }, () => 0);

  const hook = reel.scenes.find((s) => s.role === 'hook');
  if (hook && part.hookEyebrow) hook.eyebrow = part.hookEyebrow;

  if (part.recap) {
    reworded = place(reel, {
      id: `${part.name}-recap`,
      role: 'recap',
      eyebrow: part.recap.eyebrow,
      act: part.recap.act ?? 'amber',
      duration: estimate(part.recap.narration),
      narration: part.recap.narration,
      beats: beatsOf(part.recap.beats, part.recap.narration),
      visual: {type: 'series', title: SERIES_LINE, current: part.n, parts: map, done: true, first: part.recap.first},
    }, (r) => r.scenes.length - 1) || reworded;
  }

  const outro = reel.scenes.at(-1);
  if (outro?.visual?.type !== 'outro') die(`${path}: the last scene is not the outro`);
  outro.visual.drift = true; // the card pushes in slowly: no still frame past ~5 s (vox-director; polish 9/10)
  const outroWords = outro.narration;
  if (nextPart) {
    outro.narration = `${OUTRO_HEAD} ${part.next}`;
    outro.beats[0].line2 = nextPart.introBeats[0][1];
    outro.eyebrow = 'Phần tiếp theo';
    outro.visual.line = `Phần tiếp theo: ${nextPart.short}`;
    // a part whose outro does not name the next one keeps its own headline rows, card and eyebrow (part 1, user
    // 2026-10-12: "Remove the: Phần 2 · Bốn giai đoạn … phần tiếp theo & cùng mình xây dựng hệ thống giao dịch của chính bạn nhé")
    if (part.outroBeats) outro.beats = beatsOf(part.outroBeats, outro.narration);
    if (part.outroCard) outro.visual.line = part.outroCard;
    if (part.outroEyebrow) outro.eyebrow = part.outroEyebrow;
  } else if (part.closing) {
    outro.narration = `${part.closing} ${OUTRO_HEAD} ${OUTRO_LAST}`;
    if (part.outroBeats) {
      outro.beats = beatsOf(part.outroBeats, outro.narration);
      // a voiced outro keeps its measured sentence starts (voiceover.mjs --retime wrote them)
      if (outro.sentenceStarts && outro.narration === outroWords) for (const b of outro.beats) b.at = outro.sentenceStarts[b.atSentence] ?? b.at;
    }
    if (part.outroEyebrow) outro.eyebrow = part.outroEyebrow;
    if (part.outroCard) outro.visual.line = part.outroCard;
  }
  reworded ||= outro.narration !== outroWords;

  const dropped = unvoiceReel(reel, path, R);
  // new words go back to `enriched` for a person to read; a layout-only run keeps an approved reel approved
  if (reworded || dropped.length) reel.status = 'enriched';
  writeJson(path, reel);
  console.log(`${path}: intro ${words(part.intro)} words ~${estimate(part.intro)}s · outro card "${outro.visual.line}"${part.recap ? ' · recap before the outro' : ''}${dropped.length ? ` · voice dropped: ${dropped.join(', ')}` : ''}`);
}
