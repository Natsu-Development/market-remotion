#!/usr/bin/env node
/**
 * Stills of a reel's scenes at the moments a board author needs to see: the end of every beat (everything of that
 * beat drawn, the headline settled) and, with --mid, the middle of each beat's drawing (the hand at work). ONE bundle
 * and ONE browser for every still (~0.3 s a frame), unlike `npx remotion still`, which bundles each time.
 *
 *   node scripts/wb/preview.mjs W1Timing                        every scene → out/wb-preview/wb-timing/<scene>-b<k>.jpg
 *   node scripts/wb/preview.mjs W1Timing --scenes=wb-timing-concept,wb-timing-states
 *   node scripts/wb/preview.mjs W1Timing --mid                  also <scene>-b<k>-mid.jpg
 *   node scripts/wb/preview.mjs W1Timing --props=<reel.json>    a draft that is not registered under that id
 *   node scripts/wb/preview.mjs W1Timing --scale=0.5 --out=<dir>
 *   node scripts/wb/preview.mjs W1Timing --review        the review page's stills, named as scripts/review-page.mjs expects them
 *                                                       (<scene>-b<k>.jpg for the earlier beats, <scene>.jpg for the last), into
 *                                                       out/review/<name>/stills — then `review-page.mjs <Id> --no-stills` (one bundle
 *                                                       instead of one `npx remotion still` per frame)
 *
 * Stills are 540 × 960 (scale 0.5) JPEGs: open them (Read) and look at the board, the headline and the hand together.
 */
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {basename, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {reels} from '../lib/reels.mjs';
import {boardLib} from './checks.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const opt = (n, d) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const flag = (n) => argv.includes(`--${n}`);
const id = argv.find((a) => !a.startsWith('--'));
const REG = reels(ROOT);
if (!id || !REG.has(id)) {
  console.error(`Usage: node scripts/wb/preview.mjs <${[...REG.keys()].join(' | ')}> [--scenes=a,b] [--mid] [--props=reel.json] [--scale=0.5] [--out=<dir>]`);
  process.exit(2);
}
const contentPath = REG.get(id);
const props = opt('props');
const reel = JSON.parse(readFileSync(resolve(ROOT, props ?? contentPath), 'utf8'));
const content = reel.reel ?? reel;
const name = basename(contentPath, '.json');
const REVIEW = flag('review');
const OUT = resolve(ROOT, opt('out', REVIEW ? `out/review/${name}/stills` : `out/wb-preview/${name}`));
const SCALE = Number(opt('scale', '0.5'));
const only = opt('scenes') ? new Set(opt('scenes').split(',')) : null;
const FPS = 30;
const B = await boardLib(ROOT);

let cursor = 0;
const jobs = [];
for (const s of content.scenes) {
  const from = cursor;
  const n = Math.round((s.duration ?? 4) * FPS);
  cursor += n;
  if (only && !only.has(s.id)) continue;
  const beatsAt = s.beats.map((b) => b.at ?? 0);
  const wb = s.visual?.type === 'whiteboard' ? B.schedule(s.visual.elements ?? [], beatsAt, s.duration ?? 4) : null;
  const stills = [];
  s.beats.forEach((b, k) => {
    const next = k + 1 < s.beats.length ? Math.round(s.beats[k + 1].at * FPS) - 3 : null;
    const w = wb?.windows[k];
    const endAt = next ?? Math.min(n - 12, Math.round(((w ? Math.max(w.drawEnd, b.at + 1.2) : b.at + 1.5) + 0.4) * FPS));
    const last = k === s.beats.length - 1;
    stills.push({file: REVIEW ? (last ? `${s.id}.jpg` : `${s.id}-b${k + 1}.jpg`) : `${s.id}-b${k + 1}.jpg`, frame: from + Math.max(0, endAt), label: `beat ${k + 1} end`});
    if (!REVIEW && flag('mid') && w && w.count) {
      const mid = Math.round(((w.start + w.drawEnd) / 2) * FPS);
      stills.push({file: `${s.id}-b${k + 1}-mid.jpg`, frame: from + mid, label: `beat ${k + 1} mid-draw`});
    }
  });
  jobs.push({scene: s, from, stills});
}
if (!jobs.length) {
  console.error(`no scene matches --scenes=${opt('scenes')}`);
  process.exit(2);
}

const {bundle} = await import('@remotion/bundler');
const {openBrowser, renderStill, selectComposition} = await import('@remotion/renderer');
const t0 = Date.now();
process.stdout.write('bundling … ');
const serveUrl = await bundle({entryPoint: resolve(ROOT, 'src/index.ts'), publicDir: resolve(ROOT, 'public')});
const browser = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}});
const inputProps = props ? {reel: content} : {};
const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance: browser});
console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
mkdirSync(OUT, {recursive: true});
const manifest = [];
for (const {scene, stills} of jobs) {
  for (const st of stills) {
    const file = resolve(OUT, st.file);
    rmSync(file, {force: true});
    await renderStill({composition, serveUrl, output: file, frame: st.frame, imageFormat: 'jpeg', jpegQuality: 84, scale: SCALE, inputProps, puppeteerInstance: browser, overwrite: true});
    manifest.push({id: scene.id, ...st, file: file.replace(ROOT + '/', '')});
    console.log(`  ${st.file.padEnd(40)} frame ${String(st.frame).padStart(5)}  ${st.label}`);
  }
}
await browser.close({silent: true});
writeFileSync(resolve(OUT, 'manifest.json'), JSON.stringify({id, scale: SCALE, fps: FPS, stills: manifest}, null, 1));
console.log(`${manifest.length} stills in ${OUT.replace(ROOT + '/', '')} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
