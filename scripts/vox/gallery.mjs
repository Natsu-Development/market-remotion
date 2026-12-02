#!/usr/bin/env node
/**
 * Every background the vox edition has tried, on one page to pick from (user 2026-10-23: "give me all background you
 * already designed and render it as an artifact to easy see and consider"): the same three scenes on each, its scores
 * from scripts/vox/bg-eval.mjs and a line on what it is. Writes out/vox/backgrounds/index.html + files.json.
 *
 *   node scripts/vox/bg-eval.mjs && node scripts/vox/gallery.mjs [--current=chart]
 */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const EVAL = resolve(ROOT, 'out/vox-preview/bg-eval');
const OUT = resolve(ROOT, 'out/vox/backgrounds');
mkdirSync(resolve(OUT, 'img'), {recursive: true});
const report = JSON.parse(readFileSync(resolve(EVAL, 'report.json'), 'utf8'));
const CURRENT = opt('current', 'chart');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const SCENES = [['wb-intro-counterpoint-b3.jpg', 'Scene 5 · two characters face to face'], ['wb-intro-principle-b4.jpg', 'Scene 4 · figures and small labels'], ['wb-intro-warning-b2.jpg', 'Scene 7 · charts drawn by hand']];
const files = {};
for (const r of report) {
  SCENES.forEach(([f], k) => {
    const src = resolve(EVAL, r.name, f);
    if (!existsSync(src)) return;
    const dst = `img/${r.name}-${k}.jpg`;
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-vf', 'crop=540:640:0:70', '-q:v', '4', resolve(OUT, dst)]);
    files[dst] = dst;
  });
}
const pass = (v) => (v >= 4.5 ? 'ok' : 'low');
const verdict = {
  white: 'The first round. Clean, but you found it not suitable.',
  paper: 'The vox films\' own paper. Readable, quiet, says nothing about trading.',
  kraft: 'Warm and crafted; the darker paper lowers the yellow marker\'s punch.',
  sage: 'Calm and fresh; green paper sits close to the green ink.',
  chart: 'Graph paper: reads as a hand-kept price chart, every ink clears 4.5:1.',
  ledger: 'Columnar pad; green paper muddies the green ink.',
  slate: 'Dark board like a terminal; chalk colours, dark text on the caption highlight.',
  dots: 'Trading-journal page; quieter than a grid, still structured.',
  navy: 'A trading screen at night; strongest "market" feel, colour pops on it.',
  candle: 'A faint candlestick chart behind everything: the most literal trading cue.',
};
const card = (r) => `<article class="card${r.name === CURRENT ? ' current' : ''}" id="${esc(r.name)}">
  <header><h2>${esc(r.title)}</h2>${r.name === CURRENT ? '<span class="tag">in the last render</span>' : ''}<code>${esc(r.name)}</code></header>
  <p class="note">${esc(r.note)}</p>
  <div class="shots">${SCENES.map(([, cap], k) => files[`img/${r.name}-${k}.jpg`] ? `<figure><img src="img/${esc(r.name)}-${k}.jpg" alt="${esc(r.title)}: ${esc(cap)}" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>` : '').join('')}</div>
  <dl class="scores">
    <div><dt>Weakest ink</dt><dd class="${pass(r.minInk)}">${r.minInk.toFixed(2)}:1</dd></div>
    <div><dt>Caption</dt><dd class="${pass(r.caption)}">${r.caption.toFixed(2)}:1</dd></div>
    <div><dt>Noise σ</dt><dd>${r.noise}</dd></div>
    <div><dt>Bitrate</dt><dd>${r.kbps} kbps</dd></div>
  </dl>
  <p class="verdict">${esc(verdict[r.name] ?? '')}</p>
</article>`;
const html = `<title>Background Options</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Patrick+Hand&display=swap">
<style>
  /* Layout: one card per background, stacked; inside, the same three scenes in a row and the scores under them. */
  :root { --bg:#F3F4F6; --surface:#FFFFFF; --fg:#1C1E22; --muted:#5A6170; --rule:#DCE1E8; --accent:#2F5BD3; --ok:#1F7A45; --low:#B3261E;
    --display:"Patrick Hand","Comic Sans MS",cursive; --body:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif; --mono:"IBM Plex Mono",ui-monospace,Menlo,monospace; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#121418; --surface:#1A1D23; --fg:#E7E9ED; --muted:#A2A9B5; --rule:#2B3039; --accent:#86A6FF; --ok:#6ED39A; --low:#FF8A80; color-scheme:dark; } }
  :root[data-theme="dark"] { --bg:#121418; --surface:#1A1D23; --fg:#E7E9ED; --muted:#A2A9B5; --rule:#2B3039; --accent:#86A6FF; --ok:#6ED39A; --low:#FF8A80; color-scheme:dark; }
  body { background:var(--bg); color:var(--fg); font:16px/1.55 var(--body); }
  .wrap { max-width:980px; margin:0 auto; padding-block:36px 72px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:28px; }
  h1, h2 { font-family:var(--display); font-weight:400; margin:0; line-height:1.1; }
  h1 { font-size:clamp(36px, 6vw, 52px); } h2 { font-size:30px; }
  .eyebrow { font:500 12px/1.4 var(--mono); letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
  p { margin:0; max-width:70ch; }
  .card { background:var(--surface); border:1px solid var(--rule); border-radius:14px; padding:18px; display:grid; gap:12px; }
  .card.current { border-color:var(--accent); }
  .card header { display:flex; flex-wrap:wrap; align-items:baseline; gap:10px; }
  .card header code { font:500 13px var(--mono); color:var(--muted); margin-left:auto; }
  .tag { font:500 12px/1 var(--mono); padding:4px 8px; border-radius:999px; background:var(--accent); color:#fff; }
  .note { color:var(--muted); }
  .shots { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; }
  figure { margin:0; display:grid; gap:4px; }
  figure img { width:100%; height:auto; display:block; border-radius:8px; border:1px solid var(--rule); }
  figcaption { font-size:12px; color:var(--muted); }
  .scores { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8px; margin:0; }
  .scores div { border:1px solid var(--rule); border-radius:8px; padding:8px 10px; }
  dt { font:500 11px/1.3 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  dd { margin:2px 0 0; font:600 16px var(--body); font-variant-numeric:tabular-nums; }
  dd.ok { color:var(--ok); } dd.low { color:var(--low); }
  .verdict { font-weight:500; }
  @media (max-width:560px) { .scores { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
</style>
<div class="wrap">
  <header style="display:grid;gap:10px">
    <div class="eyebrow">Opener · vox edition · backgrounds</div>
    <h1>Pick a background</h1>
    <p>Every background tried so far, each with the same three moments of the opener: two characters facing each other, the scene with figures and small labels, and the hand-drawn charts. Under each: the weakest ink's contrast and the caption's (small text wants 4.5:1 or more), how busy the paper is behind small text, and how many bits four seconds with a camera glide cost to encode. Reply with the name, for example <b>navy</b> or <b>dots</b>, and the opener is rendered on it.</p>
    ${opt('status') ? `<p style="border-left:4px solid var(--accent);padding:4px 0 4px 12px;color:var(--muted)">${esc(opt('status'))}</p>` : ''}
  </header>
  ${report.map(card).join('\n')}
</div>
`;
writeFileSync(resolve(OUT, 'index.html'), html);
writeFileSync(resolve(OUT, 'files.json'), JSON.stringify(files, null, 1));
console.log(`wrote out/vox/backgrounds/index.html · ${report.length} backgrounds · ${Object.keys(files).length} images`);
