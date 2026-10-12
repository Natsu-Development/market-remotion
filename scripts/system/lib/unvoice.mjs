/**
 * Scenes whose words changed after their voice was built lose what voiceover.mjs measured (audio, sentenceStarts, the
 * measured duration and beat times): they read as unvoiced — verify says "no audio path" — instead of failing
 * sentence-sync / voice-heard against a track of other words. The manifest voiceover.mjs keeps per reel
 * (.tts-cache/manifests/<name>.json) says which words a track was built from. voiceover.mjs puts it all back.
 */
import {existsSync, readFileSync} from 'node:fs';
import {ROOT} from '../../review/lib/common.mjs';
import {manifestPath} from '../../lib/heard.mjs';

export const words = (t) => t.trim().split(/\s+/).length;
const round = (x) => Math.round(x * 100) / 100;
export const sentencesOf = (t) => t.split(/(?<=[.!?…])\s+/);

/** Before the voice exists: an estimated length and sentence starts, from the rules' speaking rate. */
export const estimator = (R) => {
  const estimate = (t) => round(words(t) / R.narration.wordsPerSecond + R.audio.leadIn + R.audio.tail);
  const starts = (t) => {
    const out = [R.audio.leadIn];
    for (const s of sentencesOf(t).slice(0, -1)) out.push(round(out.at(-1) + words(s) / R.narration.wordsPerSecond + R.audio.pause));
    return out;
  };
  return {estimate, starts};
};

export const manifestOf = (contentRel) => {
  const mp = manifestPath(ROOT, contentRel);
  return existsSync(mp) ? JSON.parse(readFileSync(mp, 'utf8')) : null;
};

/** Strip one scene's stale voice fields; true when it had any. */
export const unvoiceScene = (scene, man, R) => {
  const m = man?.scenes?.find((x) => x.id === scene.id);
  if (!scene.audio || (m && m.narration === scene.narration)) return false;
  const {estimate, starts} = estimator(R);
  delete scene.audio;
  delete scene.sentenceStarts;
  // a held tail (voiceover.mjs `holdTail`) is silence after the last word: part of the scene's length
  scene.duration = Math.round((estimate(scene.narration) + (scene.holdTail ?? 0)) * 100) / 100;
  const st = starts(scene.narration);
  for (const b of scene.beats ?? []) b.at = st[b.atSentence] ?? b.at;
  return true;
};

/** Every stale scene of a reel; returns their ids. */
export const unvoiceReel = (reel, contentRel, R) => {
  const man = manifestOf(contentRel);
  return reel.scenes.filter((s) => s.narration && unvoiceScene(s, man, R)).map((s) => s.id);
};
