#!/usr/bin/env node
/**
 * Stills of a vox reel for its review page, from ONE bundle and one browser: the end of every beat but the last
 * (<scene>-b<k>.jpg, three frames before the next beat) and the scene's own end, before the camera glides on
 * (<scene>.jpg) — the names scripts/review-page.mjs --no-stills and scripts/vox/review.mjs read. Half scale (540 × 960).
 *
 *   node scripts/vox/stills.mjs V1Timing content/wb-timing.json out/review/vox-timing/stills [scene,scene]
 */
import {mkdirSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [id, contentPath, outDir, only] = process.argv.slice(2);
if (!id || !contentPath || !outDir) {
  console.error('Usage: node scripts/vox/stills.mjs <Id> <content.json> <outDir> [scene,scene]');
  process.exit(2);
}
const reel = JSON.parse(readFileSync(resolve(ROOT, contentPath), 'utf8'));
const FPS = 30;
const jobs = [];
let cur = 0;
for (const s of reel.scenes) {
  const n = Math.round(s.duration * FPS);
  if (!only || only.split(',').includes(s.id)) {
    s.beats.forEach((b, k) => {
      if (k + 1 < s.beats.length) jobs.push({file: `${s.id}-b${k + 1}.jpg`, frame: cur + Math.round(s.beats[k + 1].at * FPS) - 3});
    });
    // the glide to the next view starts 0.45 s before the cut: 16 frames before it the view is still whole
    jobs.push({file: `${s.id}.jpg`, frame: cur + n - 16});
  }
  cur += n;
}
const {bundle} = await import('@remotion/bundler');
const {openBrowser, renderStill, selectComposition} = await import('@remotion/renderer');
const serveUrl = await bundle({entryPoint: resolve(ROOT, 'src/index.ts'), publicDir: resolve(ROOT, 'public')});
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}});
const composition = await selectComposition({serveUrl, id, inputProps: {}, puppeteerInstance: browser});
mkdirSync(resolve(ROOT, outDir), {recursive: true});
for (const j of jobs) {
  await renderStill({composition, serveUrl, output: resolve(ROOT, outDir, j.file), frame: j.frame, imageFormat: 'jpeg', jpegQuality: 84, scale: 0.5, inputProps: {}, puppeteerInstance: browser, overwrite: true});
}
await browser.close({silent: true});
console.log(`${jobs.length} stills → ${outDir}`);
