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
 *     this one lit), two sentences — which part, and how it follows the one before — and two headlines;
 *   - the hook's eyebrow says what the hook shows (it carried "Minervini · Phần N", now the intro's);
 *   - the outro names the next part, in words (`next`) and on its second headline line — the very line the next part
 *     opens on; the last part closes the chain (`closing`, `outroBeats`) before the channel's own call.
 * The first sentence of every intro is "Hệ thống Minervini, phần N: <topic>." — the viewer hears which part and what it
 * is about inside three seconds (orchestrator's brief, 2026-10-08 23:37). The opener (`opener`, M0Intro, built in another
 * session) is the map's first row, never counted; part 0, once it is in `parts`, gets no intro scene from here.
 * Idempotent: a reel that already opens on its intro gets it rewritten, not a second one, and an intro whose words did
 * not change keeps what voiceover.mjs measured. Every scene but the intro and the outro keeps its narration, so
 * voiceover.mjs (`--reassemble --retime`) records only those two; the reel goes back to `enriched` for the review page.
 */
import {existsSync, readFileSync} from 'node:fs';
import {ROOT, cli, die, readJson, writeJson} from '../review/lib/common.mjs';
import {manifestPath} from '../lib/heard.mjs';

const {opt} = cli();
const S = readJson('content/system/series.json');
const R = readJson('src/shared/content-rules.json');
const ONLY = opt('only') ? new Set(opt('only').split(',')) : null;
const OUTRO_HEAD = 'Thấy hữu ích thì thả tim, chia sẻ cho bạn bè và theo dõi Chứng Vịt';
const OUTRO_LAST = 'để cập nhật sớm nhất những biến động của thị trường nhé.';
const words = (t) => t.trim().split(/\s+/).length;
const round = (x) => Math.round(x * 100) / 100;
const estimate = (t) => round(words(t) / R.narration.wordsPerSecond + R.audio.leadIn + R.audio.tail);
const sentencesOf = (t) => t.split(/(?<=[.!?…])\s+/);
/** Where each sentence would start before the voice exists; voiceover.mjs replaces these with what it measures. */
const starts = (t) => {
  const out = [R.audio.leadIn];
  for (const s of sentencesOf(t).slice(0, -1)) out.push(round(out.at(-1) + words(s) / R.narration.wordsPerSecond + R.audio.pause));
  return out;
};
const beatsOf = (rows, text) => rows.map(([line1, line2, accent], k) => ({atSentence: k, at: starts(text)[k] ?? R.audio.leadIn, line1, line2, accent}));
/**
 * A scene whose voice was built from other words (the manifest voiceover.mjs keeps per reel says which) loses what
 * voiceover.mjs measured — it reads as unvoiced (verify: no audio path) instead of out of sync with its own track.
 */
const unvoiceStale = (scene, man) => {
  const m = man?.scenes?.find((x) => x.id === scene.id);
  if (!scene.audio || (m && m.narration === scene.narration)) return false;
  delete scene.audio;
  delete scene.sentenceStarts;
  scene.duration = estimate(scene.narration);
  const st = starts(scene.narration);
  for (const b of scene.beats ?? []) b.at = st[b.atSentence] ?? b.at;
  return true;
};

/** The map's header: the chain's shape, in words — the eyebrow and the first headline already name the system. */
const SERIES_LINE = `${['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười'][S.parts.filter((p) => p.n >= 1).length]} phần · mỗi phần một khái niệm`;
/** The parts that count ("Phần N/8"); part 0 is the opener, which has its own design. */
const PARTS = S.parts.filter((p) => p.n >= 1);
const map = [
  ...(S.opener ? [{n: 0, title: S.opener.title}] : []),
  ...PARTS.map((p) => ({n: p.n, title: p.short, symbol: p.mapSymbol})),
];

for (const [i, part] of PARTS.entries()) {
  if (ONLY && !ONLY.has(part.name)) continue;
  if (!part.intro || !part.introBeats) die(`${part.name}: series.json has no intro / introBeats`);
  const nextPart = PARTS[i + 1];
  if (nextPart && !part.next) die(`${part.name}: series.json has no \`next\` for the outro`);
  const path = `content/${part.name}.json`;
  const reel = readJson(path);
  const id = `${part.name}-intro`;
  const mp = manifestPath(ROOT, path);
  const man = existsSync(mp) ? JSON.parse(readFileSync(mp, 'utf8')) : null;
  const intro = {
    id,
    role: 'intro',
    eyebrow: `${S.series} · Phần ${part.n}/${PARTS.length}`,
    act: 'blue',
    duration: estimate(part.intro),
    narration: part.intro,
    beats: beatsOf(part.introBeats, part.intro),
    visual: {type: 'series', title: SERIES_LINE, current: part.n, parts: map},
  };
  const at = reel.scenes.findIndex((s) => s.id === id);
  const old = at >= 0 ? reel.scenes[at] : null;
  if (old?.audio && old.narration === intro.narration && old.sentenceStarts) {
    Object.assign(intro, {duration: old.duration, sentenceStarts: old.sentenceStarts, audio: old.audio});
    for (const b of intro.beats) b.at = old.sentenceStarts[b.atSentence] ?? b.at;
    unvoiceStale(intro, man);
  }
  if (at >= 0) reel.scenes[at] = intro;
  else reel.scenes.unshift(intro);

  const hook = reel.scenes.find((s) => s.role === 'hook');
  if (hook && part.hookEyebrow) hook.eyebrow = part.hookEyebrow;

  const outro = reel.scenes.at(-1);
  if (outro?.visual?.type !== 'outro') die(`${path}: the last scene is not the outro`);
  if (nextPart) {
    outro.narration = `${OUTRO_HEAD} ${part.next}`;
    outro.beats[0].line2 = nextPart.introBeats[0][1];
  } else if (part.closing) {
    outro.narration = `${part.closing} ${OUTRO_HEAD} ${OUTRO_LAST}`;
    if (part.outroBeats) outro.beats = beatsOf(part.outroBeats, outro.narration);
  }
  const stale = unvoiceStale(outro, man);

  reel.status = 'enriched';
  writeJson(path, reel);
  console.log(`${path}: intro ${words(part.intro)} words ~${intro.duration}s · hook "${hook?.eyebrow}" · outro → ${nextPart ? `"${outro.beats[0].line2}"` : `closes the chain: "${outro.beats[0].line1}"`}${stale ? ' (old outro voice dropped)' : ''}`);
}
