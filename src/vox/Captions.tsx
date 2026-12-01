import React from 'react';
import {HAND_FONT} from '../paper';
import type {Scene} from '../types';
import {INKS} from './plan';

/** Word timings per scene, seconds from the scene's start (scripts/vox/words.py: Whisper word stamps aligned to the narration). */
export type WordTimes = Record<string, {w: string; t0: number; t1: number}[]>;

export const CAPTION = {y: 1262, size: 60, width: 960, maxWords: 6} as const;

/** Narration words with times: measured when scripts/vox/words.py has run, else spread over each sentence by length. */
export const wordsOf = (scene: Scene, measured?: {w: string; t0: number; t1: number}[]): {w: string; t0: number; t1: number}[] => {
  if (measured?.length) return measured;
  const sentences = String(scene.narration ?? '').split(/(?<=[.!?…])\s+/).filter(Boolean);
  const starts = scene.sentenceStarts ?? [];
  const out: {w: string; t0: number; t1: number}[] = [];
  sentences.forEach((s, i) => {
    const a = starts[i] ?? (i ? out[out.length - 1]?.t1 ?? 0 : 0.25);
    const b = (starts[i + 1] ?? scene.duration - 0.4) - (i + 1 < sentences.length ? 0.35 : 0);
    const words = s.split(/\s+/).filter(Boolean);
    const total = words.reduce((n, w) => n + w.length + 1, 0);
    let t = a;
    for (const w of words) {
      const d = ((b - a) * (w.length + 1)) / total;
      out.push({w, t0: t, t1: t + d});
      t += d;
    }
  });
  return out;
};

/** Phrases of at most CAPTION.maxWords words, broken after punctuation. */
const phrases = (words: {w: string; t0: number; t1: number}[]) => {
  const out: {words: typeof words; t0: number; t1: number}[] = [];
  let cur: typeof words = [];
  const flush = () => { if (cur.length) out.push({words: cur, t0: cur[0].t0, t1: cur[cur.length - 1].t1}); cur = []; };
  for (const w of words) {
    cur.push(w);
    if (/[,.;:!?…]$/.test(w.w) || cur.length >= CAPTION.maxWords) flush();
  }
  flush();
  return out;
};

/**
 * Captions in the vox films' manner: the phrase being spoken, handwriting-sized, with the spoken word on a yellow marker.
 * Fixed to the glass (they do not move with the wall).
 */
export const Captions: React.FC<{words: WordTimes; t: number; scenes: Scene[]; sceneStart: number[]; ink?: string; mark?: string; markInk?: string}> = ({words, t, scenes, sceneStart, ink = INKS.ink, mark = 'rgba(255, 216, 74, 0.9)', markInk}) => {
  let i = 0;
  while (i + 1 < sceneStart.length && sceneStart[i + 1] <= t) i++;
  const scene = scenes[i];
  if (!scene) return null;
  const local = t - sceneStart[i];
  const ws = wordsOf(scene, words[scene.id]);
  const ps = phrases(ws);
  let p = ps.findIndex((ph, k) => local >= ph.t0 - 0.08 && local < (ps[k + 1]?.t0 ?? ph.t1 + 0.6) - 0.08);
  if (p < 0) return null;
  const ph = ps[p];
  const fadeIn = Math.min(1, (local - (ph.t0 - 0.08)) / 0.12);
  return (
    <div style={{position: 'absolute', left: (1080 - CAPTION.width) / 2, top: CAPTION.y, width: CAPTION.width, textAlign: 'center', fontFamily: HAND_FONT, fontSize: CAPTION.size, lineHeight: 1.32, color: ink, opacity: fadeIn}}>
      {ph.words.map((w, k) => {
        // one word at a time: each holds the marker until the next one starts
        const on = local >= (k === 0 ? -Infinity : w.t0 - 0.04) && local < (ph.words[k + 1] ? ph.words[k + 1].t0 - 0.04 : Infinity);
        return (
          <React.Fragment key={k}>
            <span style={{padding: '0 8px', borderRadius: 8, backgroundColor: on ? mark : 'transparent', color: on && markInk ? markInk : undefined, boxDecorationBreak: 'clone'}}>{w.w}</span>
            {k < ph.words.length - 1 ? ' ' : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};
