#!/usr/bin/env node
/**
 * Puts the ONE writer's narration into the stock-video reel (stock-video skill, step 5).
 *
 *   node scripts/stock/merge-narration.mjs <SYM> [--date=YYYY-MM-DD] [--from=<narration.json>] [--content=<reel.json>]
 *
 * Reads .stock-cache/writer/<sym>-<date>/narration.json — {"<sceneId>": {"narration": "...", "atSentence": [0, 2, …]}} —
 * and writes each scene's `narration` and its beats' `atSentence` into content/stock-video.json. The visual, the beats'
 * headlines and every id stay the scaffold's. A scene whose narration CHANGED loses its old voice fields (audio,
 * sentenceStarts) so the next voiceover takes it again — the repo's commonest broken video is a headline anchored to words
 * no longer said (CLAUDE.md, "Sửa narration thì PHẢI --force"). Exit 2 = missing input, 1 = a scene id or beat count that
 * does not match.
 */
import {cli, die, readJson, tryJson, writeJson} from '../review/lib/common.mjs';
import {symbolOf} from './lib/store.mjs';
import {loadRules} from '../lib/rules.mjs';
import {ROOT} from '../review/lib/common.mjs';

const {opt, positional} = cli();
const SYM = symbolOf(positional[0] ?? die('usage: node scripts/stock/merge-narration.mjs <SYM> [--date=YYYY-MM-DD] [--from=<file>]'));
// --content=<reel.json>: merge into a reel scaffolded with --out (a second stock waiting for the registered StockVideo).
const CONTENT = opt('content') ?? 'content/stock-video.json';
const reel = readJson(CONTENT);
if (reel.symbol !== SYM) die(`${CONTENT} holds ${reel.symbol} (${reel.edition}), not ${SYM} — run node scripts/stock/scaffold.mjs ${SYM} first`);
const DATE = opt('date') ?? reel.edition;
if (DATE !== reel.edition) die(`${CONTENT} is the ${reel.edition} edition, not ${DATE}`);
const from = opt('from') ?? `.stock-cache/writer/${SYM.toLowerCase()}-${DATE}/narration.json`;
const written = tryJson(from) ?? die(`no writer output at ${from}`);
const R = loadRules(ROOT, {path: reel.rules});
const WPS = R.narration?.wordsPerSecond ?? 4.81;
const PAUSE = 0.35;

/** Ported verbatim from scripts/voiceover.mjs (as verify.mjs does) — atSentence indexes THIS list. */
const sentencesOf = (text) => {
  const parts = String(text).replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim()).filter(Boolean);
  const merged = [];
  for (const p of parts) {
    if (merged.length && p.split(' ').length < 3) merged[merged.length - 1] += ' ' + p;
    else merged.push(p);
  }
  return merged;
};

let changed = 0;
const problems = [];
for (const s of reel.scenes) {
  const w = written[s.id];
  if (!w) { problems.push(`${s.id}: no narration in ${from}`); continue; }
  const n = sentencesOf(w.narration).length;
  const at = Array.isArray(w.atSentence) ? w.atSentence : s.beats.map((b) => b.atSentence);
  if (at.length !== s.beats.length) problems.push(`${s.id}: ${at.length} atSentence for ${s.beats.length} beats`);
  for (const [k, a] of at.entries()) if (!(Number.isInteger(a) && a >= 0 && a < n)) problems.push(`${s.id}: beat ${k + 1} atSentence ${a} outside 0..${n - 1}`);
  if (at.some((a, k) => k && a <= at[k - 1])) problems.push(`${s.id}: atSentence must rise beat by beat (${at.join(', ')})`);
  if (s.narration !== w.narration) {
    s.narration = w.narration;
    for (const f of ['audio', 'sentenceStarts']) delete s[f];
    changed++;
  }
  s.beats.forEach((b, k) => { if (at[k] != null) b.atSentence = at[k]; });
  // Until voiceover.mjs measures the track: each sentence starts after the words before it at the voice's measured rate
  // plus the pause after a sentence (rules narration.wordsPerSecond, voice.pace), the scene ends 0.8 s after its words.
  if (!s.audio) {
    const sents = sentencesOf(s.narration);
    const starts = [];
    let t = 0.25;
    for (const x of sents) { starts.push(Math.round(t * 100) / 100); t += x.split(' ').length / WPS + PAUSE; }
    s.beats.forEach((b) => { b.at = starts[b.atSentence] ?? b.at; });
    s.duration = Math.round((t + 0.8) * 10) / 10;
  }
}
for (const id of Object.keys(written)) if (!reel.scenes.some((s) => s.id === id)) problems.push(`${id}: not a scene of ${CONTENT}`);
if (problems.length) {
  console.error(problems.map((p) => `  ✗ ${p}`).join('\n'));
  process.exit(1);
}
reel.status = 'enriched';
writeJson(CONTENT, reel);
console.log(`${SYM} ${DATE}: narration of ${reel.scenes.length} scene(s) merged (${changed} changed — their voice fields cleared), status enriched`);
