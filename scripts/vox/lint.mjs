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
const glyphs = load('src/vox/glyphs.json');
const cast = load('src/vox/cast.json');
const icons = load('src/shared/tabler-icons.json');
const G = glyphs.glyphs ? glyphs : null;
const C = Object.keys(cast).length ? cast : null;
const parts = reel.scenes.filter((s) => s.visual.type !== 'outro').length;
let n = 0;
const extras = V.viewExtras(icons);
const plan = P.buildPlan(reel.scenes, {G, cast: C, icons}, (i, scene, origin, g) => {
  if (scene.visual.type !== 'outro') n++;
  const heading = (scene.visual.elements ?? []).find((e) => e.kind === 'heading');
  return extras(i, scene, origin, g, {label: `MỞ ĐẦU · ${n}/${parts}`, heading: heading?.text, disclaimer: reel.disclaimer, brand: 'Chứng Vịt', outroLine: scene.visual.line});
});
console.log(`glyphs: ${G ? Object.keys(G.glyphs).length : 'none (sweep fallback)'} · cast: ${C ? Object.keys(C).join(', ') : 'none (characters skipped)'}`);
let worst = 0;
for (const r of plan.report) {
  worst = Math.max(worst, r.speedUp);
  const flag = r.overflow > 0.05 ? 'OVER' : r.speedUp >= 3 ? 'FAST' : r.speedUp >= 2 ? 'brisk' : 'ok';
  if (all || flag !== 'ok') console.log(`${flag.padEnd(5)} ${r.scene.padEnd(24)} beat ${r.beat}  room ${String(r.window).padStart(5)} s  natural ${String(r.natural).padStart(5)} s  ×${r.speedUp}${r.overflow > 0.05 ? `  over by ${r.overflow} s` : ''}`);
}
const over = plan.report.filter((r) => r.overflow > 0.05);
console.log(`${plan.report.length} beats · ${over.length} overflow · fastest ×${worst} · ${plan.drawables.reduce((s, d) => s + d.strokes.length, 0)} strokes`);
