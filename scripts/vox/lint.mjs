#!/usr/bin/env node
/**
 * The vox edition's pace report: for every beat, how long the natural drawing of its elements takes against the room
 * the narration gives it, how much the pen is sped up (capped at VPACE.maxSpeedUp) and whether the drawing overflows
 * into the next beat. Same plan the renderer draws (src/vox/plan.ts + views.ts), read straight from TypeScript.
 *
 *   node scripts/vox/lint.mjs content/wb-intro.json [--all]
 */
import {readFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const file = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'content/wb-intro.json';
const all = process.argv.includes('--all');
const reel = JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const load = (p) => { try { return JSON.parse(readFileSync(resolve(ROOT, p), 'utf8')); } catch { return {}; } };
const P = await import(pathToFileURL(resolve(ROOT, 'src/vox/plan.ts')).href);
const V = await import(pathToFileURL(resolve(ROOT, 'src/vox/views.ts')).href);
const S = await import(pathToFileURL(resolve(ROOT, 'src/vox/scenes.ts')).href);
const R = await import(pathToFileURL(resolve(ROOT, 'src/vox/rig/index.ts')).href);
const glyphs = load('src/vox/glyphs.json');
const icons = load('src/shared/tabler-icons.json');
const G = glyphs.glyphs ? glyphs : null;
const parts = reel.scenes.filter((s) => s.visual.type !== 'outro').length;
let n = 0;
const extras = V.viewExtras(icons);
// the same scenes and titles the renderer draws (src/vox/scenes.ts: a series map becomes a board, photos get a title)
const titles = reel.scenes.map(S.titleOf);
const scenes = S.voxScenes(reel.scenes, G);
const plan = P.buildPlan(scenes, {G, icons}, (i, scene, origin, g) => {
  if (scene.visual.type !== 'outro') n++;
  return extras(i, scene, origin, g, {label: `${reel.voxLabel ?? 'MỞ ĐẦU'} · ${n}/${parts}`, heading: titles[i], disclaimer: reel.disclaimer, brand: 'Chứng Vịt', outroLine: scene.visual.line});
});
console.log(`glyphs: ${G ? Object.keys(G.glyphs).length : 'none (sweep fallback)'} · cast: ${Object.keys(R.CAST).join(', ')}`);
let worst = 0;
for (const r of plan.report) {
  worst = Math.max(worst, r.speedUp);
  const flag = r.overflow > 0.05 ? 'OVER' : r.speedUp >= 3 ? 'FAST' : r.speedUp >= 2 ? 'brisk' : 'ok';
  if (all || flag !== 'ok') console.log(`${flag.padEnd(5)} ${r.scene.padEnd(24)} beat ${r.beat}  room ${String(r.window).padStart(5)} s  natural ${String(r.natural).padStart(5)} s  ×${r.speedUp}${r.overflow > 0.05 ? `  over by ${r.overflow} s` : ''}`);
}
const over = plan.report.filter((r) => r.overflow > 0.05);
console.log(`${plan.report.length} beats · ${over.length} overflow · fastest ×${worst} · ${plan.drawables.reduce((s, d) => s + d.strokes.length, 0)} strokes`);

// The cast (2026-11-17): every character is a rig of src/vox/rig with one of its emotions, drawn big enough to read on
// a phone — its head at least HEAD_MIN px wide on the 1080 frame (the old cast's faces were 44–69 px) — and inside its
// board. The old {kind: 'peep'} element is gone.
const HEAD_MIN = 180;
let castBad = 0;
for (const s of scenes) {
  for (const [j, e] of (s.visual?.elements ?? []).entries()) {
    const where = `${s.id} element ${j}`;
    if (e.kind === 'peep') { castBad++; console.log(`CAST  ${where}: {kind: 'peep'} is retired — use {kind: 'char', who: ${Object.keys(R.CAST).join('|')}, emo, cx, y, h}`); continue; }
    if (e.kind !== 'char') continue;
    const ch = R.CAST[e.who];
    if (!ch) { castBad++; console.log(`CAST  ${where}: who "${e.who}" is not in the cast (${Object.keys(R.CAST).join('|')})`); continue; }
    if (!ch.emotions[e.emo ?? 'calm']) { castBad++; console.log(`CAST  ${where}: ${e.who} has no emotion "${e.emo}" (${ch.order.join('|')})`); }
    const b = P.charBox(e);
    if (b.head < HEAD_MIN - 0.5) { castBad++; console.log(`CAST  ${where}: ${e.who}·${e.emo}'s head is ${b.head.toFixed(0)} px wide — at least ${HEAD_MIN} (h ≥ ${Math.ceil(HEAD_MIN * ch.box.h / ch.headW)})`); }
    // the band under the board, above the captions, is the cast's stage (src/lib/boardSchedule.ts STAGE_BOTTOM = 930)
    if (b.x < -4 || b.y < -4 || b.x + b.w > 1004 || b.y + b.h > 934) { castBad++; console.log(`CAST  ${where}: ${e.who} runs off its stage (x ${b.x.toFixed(0)}–${(b.x + b.w).toFixed(0)}, y ${b.y.toFixed(0)}–${(b.y + b.h).toFixed(0)}; 0–1000 × 0–930)`); }
  }
}
console.log(castBad ? `${castBad} cast problem(s)` : 'cast: every character is a rig emotion, heads ≥ 180 px, on the board');
if (castBad) process.exitCode = 1;

// Two characters on one board (user 2026-10-23: "if have 2 characters the character must be position align with another
// character to balanced and the text also have the same"): the same size on the same line, mirrored about the board's
// middle (x 500, where the divider runs), and every text, stamp, bubble or icon on one side has a twin on the other
// side on the same row at the same size. A character is centred on its cx.
const MID = 500;
const centreOf = (e) => e.cx;
const sizeOf = (e) => (e.kind === 'icon' ? e.size : e.kind === 'bubble' ? `${e.w}×${e.h}·${e.size ?? 42}` : e.size ?? (e.kind === 'stamp' ? 56 : 46));
const boxX = (e) => {
  if (e.kind === 'icon') return [e.x, e.x + e.size];
  if (e.kind === 'bubble') return [e.x, e.x + e.w];
  const w = Math.max(...String(e.text).split('\n').map((l) => P.measureText(G, l, sizeOf(e)))) + (e.kind === 'stamp' ? 40 : 0);
  const x0 = e.align === 'center' ? e.x - w / 2 : e.align === 'right' ? e.x - w : e.x;
  return [x0, x0 + w];
};
let unbalanced = 0;
for (const s of scenes) {
  const els = s.visual?.elements ?? [];
  const spots = [...new Map(els.filter((e) => e.kind === 'char' && e.who).map((e) => [`${e.cx}|${e.y}|${e.h}`, e])).values()];
  if (spots.length !== 2) continue;
  const [a, b] = [...spots].sort((p, q) => centreOf(p) - centreOf(q));
  const problems = [];
  if (Math.abs(a.h - b.h) > 0.5) problems.push(`sizes differ (h ${a.h} vs ${b.h})`);
  if (Math.abs(a.y - b.y) > 0.5) problems.push(`not on one line (y ${a.y} vs ${b.y})`);
  // two people on the two halves (a comparison) mirror about the board's middle; a pair standing together on one half
  // (part 1: the shark selling to the crowd) mirrors about its own middle, and only the words centred under it count
  const split = centreOf(a) < MID && centreOf(b) > MID;
  const axis = split ? MID : (centreOf(a) + centreOf(b)) / 2;
  const off = centreOf(a) + centreOf(b) - 2 * MID;
  if (split && Math.abs(off) > 1) problems.push(`not mirrored about x ${MID}: centres ${centreOf(a).toFixed(1)} and ${centreOf(b).toFixed(1)} (move the right one by ${(-off).toFixed(1)})`);
  const words = els.filter((e) => ['text', 'stamp', 'bubble', 'icon'].includes(e.kind)).map((e) => ({e, x: boxX(e)}));
  if (!split) {
    // a caption shared by the pair sits centred on it
    const reach = Math.max(P.charBox(a)?.w ?? 0, P.charBox(b)?.w ?? 0) / 2;
    for (const {e, x} of words) {
      // the line right under the two figures (their feet at y + h), across their span
      const under = x[0] < centreOf(b) + reach && x[1] > centreOf(a) - reach && e.y >= a.y + a.h - 12 && e.y <= a.y + a.h + 40;
      if (under && Math.abs((x[0] + x[1]) / 2 - axis) > 2) problems.push(`${e.kind} «${String(e.text ?? e.name).replace(/\n/g, ' / ')}» under the pair is centred on ${((x[0] + x[1]) / 2).toFixed(1)}, the pair on ${axis.toFixed(1)}`);
    }
  }
  // the words around a split pair: each side's rows against the other side's
  const L = split ? words.filter(({x}) => x[1] <= MID) : [], R = split ? words.filter(({x}) => x[0] >= MID) : [];
  const twin = (p, side) => side.find(({e}) => e.kind === p.e.kind && Math.abs(e.y - p.e.y) <= 2 && String(sizeOf(e)) === String(sizeOf(p.e)));
  for (const [from, to, where] of [[L, R, 'right'], [R, L, 'left']]) {
    for (const p of from) if (!twin(p, to)) problems.push(`${p.e.kind} «${String(p.e.text ?? p.e.name).replace(/\n/g, ' / ')}» (y ${p.e.y}, size ${sizeOf(p.e)}) has no twin on the ${where} at that row and size`);
  }
  if (problems.length) unbalanced++;
  console.log(`${problems.length ? 'UNBAL' : 'bal  '} ${s.id.padEnd(24)} ${a.who}·${a.emo ?? 'calm'} + ${b.who}·${b.emo ?? 'calm'}${problems.length ? '\n      ' + problems.join('\n      ') : `  centres ${centreOf(a).toFixed(1)} | ${centreOf(b).toFixed(1)}, h ${a.h}, y ${a.y}, ${split ? `${L.length} rows each side` : `a pair on one half, axis ${axis.toFixed(1)}`}`}`);
}
if (unbalanced) process.exitCode = 1;
