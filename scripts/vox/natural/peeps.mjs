#!/usr/bin/env node
/**
 * FALLBACK cast (until Draw Things' real cast exists): the whiteboard chain's Open Peeps busts drawn black on white,
 * rasterised in layers for tracing, the way the reference traced its Open Peeps busts into pen lines.
 *
 *   node scripts/vox/natural/peeps.mjs [ids...]      -> assets/vox/cast-peeps/<id>/*.svg + *.png
 *   then: <ML venv python> scripts/vox/natural/engine/peeps_build.py [ids...]   (trace -> public/vox/cast-peeps/<id>/)
 *
 * Per character, one bust (content/whiteboard/cast.json role: head + body) composed with scripts/wb/cast.mjs compose():
 *   base.png          the whole bust with the calm face
 *   base.S.png        the bust WITHOUT the face part: the stable layer, the same for every mood
 *   base__<mood>.F.png  the face part ALONE (every other group hidden), same viewBox, so it sits exactly on the bust
 *   <pose>.png        a whole drawing with another body (Computer, Coffee) and its face, traced as one file
 * Skin, top and cup are white (outline only); hair stays the outline colour so it traces as a solid fill.
 */
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = resolve(ROOT, 'assets/vox/cast-peeps');
const CHROME = resolve(ROOT, 'node_modules/.remotion/chrome-headless-shell/mac-arm64/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const H = 1800;                                     // raster height (2x the 900-px trace frame, for clean anti-aliasing)

// scripts/wb/cast.mjs runs its CLI when imported; 'list' is its read-only command (prints the roles, writes nothing)
const args = process.argv.slice(2);
process.argv = [process.argv[0], process.argv[1], 'list'];
const log = console.log;
console.log = () => {};
const {compose, VIEWBOX, loadCast} = await import(pathToFileURL(resolve(ROOT, 'scripts/wb/cast.mjs')).href);
console.log = log;

const cast = loadCast();
const W = Math.round(H * VIEWBOX[2] / VIEWBOX[3]);
const COLORS = {outline: '#000000', skin: '#FFFFFF', top: '#FFFFFF'};
const PLAN = {
  trader: {moods: ['calm', 'sad', 'tired', 'fear', 'awe', 'think', 'angry', 'happy'],
    poses: {computer_fear: ['computer', 'fear'], computer_calm: ['computer', 'calm'], coffee_calm: ['coffee', 'calm']}},
  'crowd-a': {moods: ['calm', 'fear'], poses: {}},
};
const LAYERS = {full: '', stable: '#Face{display:none}', face: '#Body,#Hair,#Beard,#Accessories{display:none}'};

const TMP = mkdtempSync(resolve(tmpdir(), 'vox-peeps-'));      // the layer pages and the headless profile
process.on('exit', () => rmSync(TMP, {recursive: true, force: true}));
const shoot = (svg, layer, png) => {
  const sized = svg.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, `<svg$1 width="${W}" height="${H}"`);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff;overflow:hidden}svg{display:block}${LAYERS[layer]}</style></head><body>${sized}</body></html>`;
  const page = resolve(TMP, basename(png).replace(/\.png$/, `.${layer}.html`));
  writeFileSync(page, html);
  execFileSync(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${resolve(TMP, 'chrome')}`,
    `--window-size=${W},${H}`, `--screenshot=${png}`, pathToFileURL(page).href], {stdio: 'ignore'});
  if (!existsSync(png)) throw new Error(`no screenshot for ${png}`);
};

for (const [id, plan] of Object.entries(PLAN)) {
  if (args.length && !args.includes(id)) continue;
  const role = cast.roles[id];
  const d = resolve(OUT, id);
  mkdirSync(d, {recursive: true});
  const bust = async (mood, pose) => {
    const body = pose ? cast.poses[pose] : role.body;
    const face = cast.moods[mood];
    if (!face || !body) throw new Error(`${id}: no face for ${mood} or body for ${pose}`);
    return {svg: await compose({head: role.head, body, face, beard: role.beard, accessory: role.accessory, colors: {...COLORS, hair: undefined}}), body, face};
  };
  const made = [];
  const calm = await bust('calm');
  writeFileSync(resolve(d, 'base.svg'), calm.svg);
  shoot(calm.svg, 'full', resolve(d, 'base.png'));
  shoot(calm.svg, 'stable', resolve(d, 'base.S.png'));
  made.push(`base (${role.head} + ${calm.body} + ${calm.face})`, 'base.S');
  for (const mood of plan.moods) {
    const b = await bust(mood);
    writeFileSync(resolve(d, `base__${mood}.svg`), b.svg);
    shoot(b.svg, 'face', resolve(d, `base__${mood}.F.png`));
    made.push(`${mood}=${b.face}`);
  }
  for (const [name, [pose, mood]] of Object.entries(plan.poses)) {
    const b = await bust(mood, pose);
    writeFileSync(resolve(d, `${name}.svg`), b.svg);
    shoot(b.svg, 'full', resolve(d, `${name}.png`));
    made.push(`${name} (${b.body} + ${b.face})`);
  }
  writeFileSync(resolve(d, 'parts.json'), JSON.stringify({id, head: role.head, body: role.body, moods: Object.fromEntries(plan.moods.map((m) => [m, cast.moods[m]])),
    poses: Object.fromEntries(Object.entries(plan.poses).map(([n, [p, m]]) => [n, {body: cast.poses[p], face: cast.moods[m]}])), raster: [W, H], colors: COLORS}, null, 1));
  console.log(`${id}: ${made.join(', ')} -> assets/vox/cast-peeps/${id}/ (${W}x${H})`);
}
