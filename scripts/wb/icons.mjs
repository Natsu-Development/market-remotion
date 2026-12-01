#!/usr/bin/env node
/**
 * The Tabler outline icons the whiteboard panel can draw, as path data in src/shared/tabler-icons.json.
 *
 *   node scripts/wb/icons.mjs                      rebuild the set from ICONS below + every name already in the file
 *   node scripts/wb/icons.mjs add trending-up fish  add icons by name (a board agent that needs one)
 *   node scripts/wb/icons.mjs list                 the names available
 *
 * Source: the tabler package the Introduction film downloaded (../vox-video-economics/book-style-test/_downloads/tabler,
 * MIT) — override with TABLER_DIR. Only the path `d` strings are kept (viewBox 0 0 24 24, stroke 2, round caps), the
 * renderer draws them stroke by stroke under the hand. Icons are MIT: https://github.com/tabler/tabler-icons.
 */
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'src/shared/tabler-icons.json');
const DIR = process.env.TABLER_DIR ?? resolve(ROOT, '../vox-video-economics/book-style-test/_downloads/tabler/package/icons/outline');

/** The starting set: what a trading explainer reaches for. */
const ICONS = `trending-up trending-down trending-up-2 trending-down-2 trending-up-3 trending-down-3 chart-line chart-candle chart-bar chart-area
chart-arrows chart-dots chart-histogram chart-pie coin coins cash wallet pig-money moneybag credit-card receipt report-money building-bank building
calendar clock hourglass stopwatch alert-triangle alert-circle shield shield-check scissors target flag filter list-check checks checkbox
eye eye-off hand-stop door-exit arrow-back-up scale brain heart heart-broken mood-sad mood-happy mood-crazy-happy mood-neutral mood-angry mood-smile
bell x check lock key road map-pin anchor umbrella ladder fish user users user-check skull bomb flame rocket activity
arrow-up-right arrow-down-right arrow-right arrow-down arrow-up arrows-up-down arrows-left-right arrow-narrow-right corner-right-down corner-right-up
refresh repeat rotate-clockwise circle-check circle-x circle-dot square-check square-x clipboard-check clipboard-list notes notebook book pencil
bulb question-mark zoom-in search binoculars telescope compass crosshair focus stairs stairs-up stairs-down mountain wave-sine
percentage number math-symbols ruler ruler-measure layers-intersect strikethrough ban phone device-mobile speakerphone news volume volume-off
medal trophy award crown thumb-up thumb-down hand-click hand-finger hand-grab plant tree leaf sun moon cloud-rain bolt droplet snowflake
temperature parachute lifebuoy wall home school message message-circle quote bookmark pin tag tags star sparkles
fence gauge dashboard timeline route route-2 git-branch arrow-wave-right-up arrow-wave-right-down arrows-exchange arrow-loop-right`.split(/\s+/).filter(Boolean);

const extract = (name) => {
  const file = resolve(DIR, `${name}.svg`);
  if (!existsSync(file)) return null;
  const svg = readFileSync(file, 'utf8');
  const paths = [...svg.matchAll(/<path\s+([^>]*?)\/>/g)]
    .map((m) => m[1])
    .filter((attrs) => !/stroke="none"/.test(attrs))
    .map((attrs) => attrs.match(/d="([^"]+)"/)?.[1])
    .filter(Boolean);
  return paths.length ? paths : null;
};

const have = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const argv = process.argv.slice(2);
if (argv[0] === 'list') {
  console.log(Object.keys(have).sort().join(' '));
  process.exit(0);
}
if (!existsSync(DIR)) {
  console.error(`no tabler icons at ${DIR} (set TABLER_DIR)`);
  process.exit(2);
}
const names = new Set([...ICONS, ...Object.keys(have).filter((k) => !k.startsWith('_')), ...(argv[0] === 'add' ? argv.slice(1) : [])]);
const out = {_comment: 'Tabler outline icons (MIT, https://github.com/tabler/tabler-icons): path data on a 24 × 24 box, stroke 2, round caps; built by scripts/wb/icons.mjs for the whiteboard panel.'};
const missing = [];
for (const n of [...names].sort()) {
  const paths = extract(n);
  if (!paths) { missing.push(n); continue; }
  out[n] = paths;
}
writeFileSync(OUT, JSON.stringify(out) + '\n');
console.log(`${Object.keys(out).length - 1} icons → ${OUT.replace(ROOT + '/', '')}${missing.length ? `\nnot in tabler: ${missing.join(', ')}` : ''}`);
if (argv[0] === 'add' && argv.slice(1).some((n) => missing.includes(n))) process.exit(1);
