#!/usr/bin/env node
/**
 * Scores the vox edition's backgrounds (src/vox/theme.ts) before a render (user 2026-10-22: "Find for me a background
 * suitable for trading, chart but still suitable for the hand-draw, eval this background before render the video"):
 *   contrast  — WCAG contrast of every ink (as the theme maps it) and of the caption on its highlight, on the paper
 *   noise     — luminance spread of an empty patch of a real frame (what sits behind small text)
 *   encoding  — size of the same 4-second slice (with a camera glide) encoded the same way: busy paper costs bitrate,
 *               and Facebook re-encodes at a lower rate
 *   look      — stills of the same three scenes on every theme, for the eye
 * Writes out/vox-preview/bg-eval/{report.json, sheet.png} and prints the table.
 *
 *   node scripts/vox/bg-eval.mjs [--themes=paper,chart,ledger,slate]
 */
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const T = await import(pathToFileURL(resolve(ROOT, 'src/vox/theme.ts')).href);
const P = await import(pathToFileURL(resolve(ROOT, 'src/vox/plan.ts')).href);
const names = opt('themes', Object.keys(T.THEMES).join(',')).split(',');
const OUT = resolve(ROOT, 'out/vox-preview/bg-eval');
mkdirSync(OUT, {recursive: true});
const PY = '/Users/zion/Documents/video-factory/.venv/bin/python';

// ---- contrast (WCAG 2.x)
const hex = (h) => { const m = h.match(/^#?([0-9a-f]{6})$/i); const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbaOver = (rgba, bg) => {
  const m = rgba.match(/rgba?\(([^)]+)\)/); if (!m) return hex(rgba);
  const [r, g, b, a = 1] = m[1].split(',').map(Number);
  return [r, g, b].map((c, i) => Math.round(c * a + bg[i] * (1 - a)));
};
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const content = JSON.parse(readFileSync(resolve(ROOT, 'content/wb-intro.json'), 'utf8'));
const report = [];
for (const name of names) {
  const th = T.THEMES[name];
  const bg = hex(th.bg);
  const inks = {};
  for (const k of ['ink', 'red', 'green', 'blue', 'grey']) inks[k] = +contrast(hex(T.mapInk(th, P.INKS[k])), bg).toFixed(2);
  const capBg = rgbaOver(th.captionMark, bg);
  const caption = +contrast(hex(th.captionMarkInk ?? th.captionInk), capBg).toFixed(2);
  // a reel file with this theme, for stills and the slice
  const props = resolve(ROOT, `.review-cache/staging/vox-theme-${name}.json`);
  writeFileSync(props, JSON.stringify({...content, voxTheme: name}));
  const sdir = `out/vox-preview/bg-eval/${name}`;
  execFileSync('node', ['scripts/wb/preview.mjs', 'V0Intro', `--props=${props}`, '--scenes=wb-intro-counterpoint,wb-intro-principle,wb-intro-warning', `--out=${sdir}`], {cwd: ROOT, stdio: 'ignore', env: {...process.env, NODE_NO_WARNINGS: '1'}});
  // 4 s slice across the glide into scene 5 (53.25 s), same encoder settings for every theme
  const slice = resolve(OUT, `${name}.mp4`);
  // the CLI merges --props into the composition's props, so the reel goes under `reel` (preview.mjs wraps it itself)
  const cliProps = resolve(ROOT, `.review-cache/staging/vox-theme-${name}.props.json`);
  writeFileSync(cliProps, JSON.stringify({reel: {...content, voxTheme: name}}));
  execFileSync('npx', ['remotion', 'render', 'V0Intro', slice, `--props=${cliProps}`, '--frames=1530-1650', '--crf=23', '--log=error'], {cwd: ROOT, stdio: 'ignore'});
  const kbps = Math.round((statSync(slice).size * 8) / 1000 / 4);
  // noise: luminance spread of an empty patch of the principle scene's last still (below the board, left of the badge)
  const noise = +execFileSync(PY, ['-c', `
from PIL import Image; import numpy as np
im = Image.open('${resolve(ROOT, sdir)}/wb-intro-principle-b4.jpg').convert('L')
a = np.asarray(im).astype(float)
h, w = a.shape
p = a[int(h*0.80):int(h*0.95), int(w*0.40):int(w*0.95)]
print(round(float(p.std()), 2))`]).toString().trim();
  const minInk = Math.min(...Object.values(inks));
  report.push({name, title: th.title, note: th.note, bg: th.bg, inks, minInk: +minInk.toFixed(2), caption, noise, kbps});
  console.log(`${name.padEnd(7)} ink ${inks.ink} red ${inks.red} green ${inks.green} blue ${inks.blue} grey ${inks.grey} · caption ${caption} · noise σ ${noise} · ${kbps} kbps`);
}
// contact sheet: theme rows × three scenes
const rows = report.map((r) => `out/vox-preview/bg-eval/${r.name}`);
execFileSync(PY, ['-c', `
from PIL import Image, ImageDraw, ImageFont
rows = ${JSON.stringify(rows)}
names = ${JSON.stringify(report.map((r) => r.title))}
files = ['wb-intro-counterpoint-b3.jpg', 'wb-intro-principle-b4.jpg', 'wb-intro-warning-b2.jpg']
W, H = 360, 640
sheet = Image.new('RGB', (W * 3 + 180, H * len(rows)), (255, 255, 255))
try:
    f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 26)
except Exception:
    f = ImageFont.load_default()
d = ImageDraw.Draw(sheet)
for i, (row, nm) in enumerate(zip(rows, names)):
    d.text((14, i * H + H // 2 - 14), nm, fill=(20, 20, 20), font=f)
    for j, fn in enumerate(files):
        im = Image.open('${ROOT}/' + row + '/' + fn).convert('RGB').resize((W, H))
        sheet.paste(im, (180 + j * W, i * H))
sheet.save('${OUT}/sheet.png')
`]);
// re-scoring some themes keeps the others' rows (the gallery shows every theme ever tried)
let merged = report;
try {
  const old = JSON.parse(readFileSync(resolve(OUT, 'report.json'), 'utf8'));
  const order = Object.keys(T.THEMES);
  const byName = new Map(old.map((r) => [r.name, r]));
  for (const r of report) byName.set(r.name, r);
  merged = [...byName.values()].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
} catch {}
writeFileSync(resolve(OUT, 'report.json'), JSON.stringify(merged, null, 1));
console.log('→ out/vox-preview/bg-eval/report.json, sheet.png');
