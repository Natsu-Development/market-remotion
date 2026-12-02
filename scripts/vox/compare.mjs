#!/usr/bin/env node
/**
 * The two-version page (user 2026-10-22: "compare 2 versions on the artifact"): the current whiteboard opener and the
 * vox edition side by side — two players that start, pause and seek together, the same moment of every scene from
 * both, and what changed. Writes out/vox/compare/index.html + files.json (publish with root = that folder).
 *
 *   node scripts/vox/compare.mjs --a=out/whiteboard/p0-wb-intro.mp4 --b=out/vox/p0-vox-intro.mp4 [--cast=<dir of cast images>]
 */
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {basename, dirname, resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const A = resolve(ROOT, opt('a', 'out/whiteboard/p0-wb-intro.mp4'));
const B = resolve(ROOT, opt('b', 'out/vox/p0-vox-intro.mp4'));
const CAST_DIR = opt('cast');
const OUT = resolve(ROOT, opt('out', 'out/vox/compare'));
const reel = JSON.parse(readFileSync(resolve(ROOT, opt('content', 'content/wb-intro.json')), 'utf8'));
for (const d of ['video', 'stills', 'cast', 'papers']) mkdirSync(resolve(OUT, d), {recursive: true});
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const ff = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);

// previews: 540 × 960, small enough for the page
for (const [src, name] of [[A, 'current'], [B, 'new']]) {
  if (!existsSync(src)) throw new Error(`missing ${src}`);
  ff(['-i', src, '-vf', 'scale=540:960', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', resolve(OUT, 'video', `${name}.mp4`)]);
}
// the same two moments of every scene from both videos: mid-scene and just before the cut
let t = 0;
const rows = [];
reel.scenes.forEach((s, i) => {
  const moments = [t + s.duration * 0.55, t + s.duration - 0.85];
  const files = moments.map((m, k) => {
    const pair = [];
    for (const [src, tag] of [[A, 'a'], [B, 'b']]) {
      const f = `stills/${String(i + 1).padStart(2, '0')}-${k}-${tag}.jpg`;
      ff(['-ss', m.toFixed(2), '-i', src, '-frames:v', '1', '-vf', 'scale=540:-1', '-q:v', '4', resolve(OUT, f)]);
      pair.push(f);
    }
    return {at: m, pair};
  });
  const heading = (s.visual.elements ?? []).find((e) => e.kind === 'heading')?.text ?? (s.visual.type === 'outro' ? 'Thả tim · Chia sẻ · Theo dõi' : s.eyebrow);
  rows.push({i, id: s.id, heading, narration: s.narration, files, start: t});
  t += s.duration;
});
// cast images from the cast build, when given
const castImgs = [];
if (CAST_DIR && existsSync(CAST_DIR)) {
  for (const f of readdirSync(CAST_DIR).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort()) {
    copyFileSync(resolve(CAST_DIR, f), resolve(OUT, 'cast', f));
    castImgs.push(`cast/${f}`);
  }
}
// the background evaluation (scripts/vox/bg-eval.mjs): scores per theme and one sheet of the same scenes on each
const EVAL = resolve(ROOT, 'out/vox-preview/bg-eval');
const evalRows = existsSync(resolve(EVAL, 'report.json')) ? JSON.parse(readFileSync(resolve(EVAL, 'report.json'), 'utf8')) : [];
const CHOSEN = opt('theme', 'chart');
if (existsSync(resolve(EVAL, 'sheet.png'))) ff(['-i', resolve(EVAL, 'sheet.png'), '-q:v', '4', resolve(OUT, 'papers', 'eval-sheet.jpg')]);
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const changes = [
  ['Background', 'Cream paper with fibres', 'Chart paper: warm graph paper with a faint blue grid, like a hand-kept price chart; red and green inks deepened so small labels stay readable (chosen by the evaluation below)'],
  ['Template', 'Eyebrow on top, two-line headline under the board, footer badge', 'Series label and a handwritten title with a yellow marker on top; captions of the narration with the spoken word marked; the channel badge underneath'],
  ['Layout', 'One board per scene, faded in and out', 'One long wall: the camera glides from scene to scene, everything drawn stays on the wall'],
  ['Drawing', 'Words uncovered by a sliding mask; the hand zig-zags over icons and characters', 'Every letter written stroke by stroke, every line ruled, the pen tip on the ink; the hand slows on curves and lifts between strokes'],
  ['Characters', 'Open Peeps busts wiped in from the top', opt('cast-row', 'The same characters traced into pen lines and drawn line by line, hair coloured in last; a change of mood rubs out and redraws only the face. The Draw Things cast replaces them once its API server is on')],
  ['Ending', 'Logo card with the call to action', 'The like / share card drawn on the wall: logo pinned, the channel written, heart, share and bell drawn with their words. No zoom-out over the wall'],
];
const html = `<title>Opener Two Versions</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Patrick+Hand&display=swap">
<style>
  /* Layout: a single column; the two players and every still pair sit side by side (current left, new right). */
  :root { --bg:#F3F5F7; --surface:#FFFFFF; --fg:#1C1E22; --muted:#5A6170; --rule:#DCE1E8; --a:#B4532A; --b:#2F5BD3; --mark:#FFD84A;
    --display:"Patrick Hand","Comic Sans MS",cursive; --body:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif; --mono:"IBM Plex Mono",ui-monospace,Menlo,monospace; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#121418; --surface:#1A1D23; --fg:#E7E9ED; --muted:#A2A9B5; --rule:#2B3039; --a:#E9875A; --b:#86A6FF; --mark:#E2BF45; color-scheme:dark; } }
  :root[data-theme="dark"] { --bg:#121418; --surface:#1A1D23; --fg:#E7E9ED; --muted:#A2A9B5; --rule:#2B3039; --a:#E9875A; --b:#86A6FF; --mark:#E2BF45; color-scheme:dark; }
  body { background:var(--bg); color:var(--fg); font:16px/1.6 var(--body); }
  .wrap { max-width:940px; margin:0 auto; padding-block:36px 72px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:44px; }
  header { display:grid; gap:12px; }
  .eyebrow { font:500 12px/1.4 var(--mono); letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
  h1, h2 { font-family:var(--display); font-weight:400; line-height:1.1; margin:0; text-wrap:balance; }
  h1 { font-size:clamp(38px, 7vw, 56px); } h2 { font-size:clamp(28px, 5vw, 36px); }
  p { margin:0; max-width:68ch; }
  section { display:grid; gap:16px; }
  .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .lab { font:500 12px/1.3 var(--mono); letter-spacing:.06em; text-transform:uppercase; display:flex; align-items:center; gap:8px; }
  .lab::before { content:""; width:18px; height:4px; border-radius:2px; background:currentColor; }
  .la { color:var(--a); } .lb { color:var(--b); }
  video, .two img { width:100%; max-width:100%; aspect-ratio:9/16; display:block; border-radius:10px; border:1px solid var(--rule); background:#000; object-fit:cover; }
  .controls { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
  button { font:600 15px/1 var(--body); padding:11px 16px; border-radius:999px; border:1px solid var(--rule); background:var(--surface); color:var(--fg); cursor:pointer; }
  button:focus-visible { outline:3px solid var(--b); outline-offset:2px; }
  input[type=range] { flex:1; min-width:160px; accent-color:var(--b); }
  .time { font:500 14px var(--mono); color:var(--muted); font-variant-numeric:tabular-nums; }
  .table-wrap { overflow-x:auto; border:1px solid var(--rule); border-radius:10px; background:var(--surface); }
  table { border-collapse:collapse; width:100%; min-width:600px; font-size:15px; }
  th, td { text-align:left; vertical-align:top; padding:11px 14px; border-bottom:1px solid var(--rule); }
  tr:last-child td { border-bottom:0; }
  th { font:500 12px/1.3 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  td:first-child { font-weight:600; white-space:nowrap; }
  td.a { color:var(--muted); }
  .scene { display:grid; gap:10px; padding-top:8px; border-top:1px solid var(--rule); }
  .scene h3 { font:600 17px/1.35 var(--body); margin:0; display:flex; gap:10px; align-items:baseline; flex-wrap:wrap; }
  .scene h3 .n { font:500 13px var(--mono); color:var(--muted); }
  .scene p { color:var(--muted); font-size:15px; }
  .jump { font:500 13px var(--mono); color:var(--b); background:none; border:0; padding:0; cursor:pointer; text-decoration:underline; }
  .cast { display:grid; gap:12px; }
  .papers { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12px; }
  .papers figure { margin:0; display:grid; gap:6px; }
  .papers img { width:100%; height:auto; border-radius:10px; border:1px solid var(--rule); }
  .papers figcaption { font-size:14px; color:var(--muted); }
  .papers figcaption b { color:var(--fg); }
  .cast img { width:100%; height:auto; border-radius:10px; border:1px solid var(--rule); background:#fff; }
</style>
<div class="wrap">
  <header>
    <div class="eyebrow">Whiteboard chain · Opener · Two versions</div>
    <h1>The opener, before and after</h1>
    <p>Left is the opener as it is now. Right is the new version: a new template, background and layout on one long wall, and the reference repo's way of drawing, where every letter and line is drawn by the pen. The narration, the voice and the timing are the same, so both play in sync. The last screen stays the like and share card.</p>
  </header>
  <section aria-labelledby="watch">
    <h2 id="watch">Watch both</h2>
    <div class="two">
      <div class="lab la">Current</div><div class="lab lb">New</div>
      <video id="va" src="video/current.mp4" playsinline preload="metadata" muted></video>
      <video id="vb" src="video/new.mp4" playsinline preload="metadata"></video>
    </div>
    <div class="controls">
      <button id="play" type="button">Play both</button>
      <input id="seek" type="range" min="0" max="${t.toFixed(2)}" step="0.05" value="0" aria-label="Position in both videos">
      <span class="time" id="time">0:00 / ${fmt(t)}</span>
    </div>
    <p class="note" style="color:var(--muted);font-size:14px">Sound comes from the new version; the current one plays muted. Tap a scene's time below to jump both.</p>
  </section>
  <section aria-labelledby="what">
    <h2 id="what">What changed</h2>
    <div class="table-wrap"><table>
      <thead><tr><th></th><th>Current</th><th>New</th></tr></thead>
      <tbody>${changes.map(([k, a, b]) => `<tr><td>${esc(k)}</td><td class="a">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody>
    </table></div>
    <p>The same in both: narration and voice, beats and timing, each board's content and positions, the stamps' words.</p>
  </section>
  ${evalRows.length ? `<section aria-labelledby="paperH"><h2 id="paperH">Background, evaluated before the render</h2>
    <p>Four papers were drawn with the same scenes and measured: how strongly every ink stands out (WCAG contrast; 4.5:1 is the bar for small text), how well the caption reads on its highlight, how busy an empty patch is behind small text, and how many bits the same four seconds with a camera glide cost to encode (Facebook re-encodes at a lower rate, so lighter is safer).</p>
    <div class="table-wrap"><table><thead><tr><th>Background</th><th>Weakest ink</th><th>Caption</th><th>Noise σ</th><th>kbps</th><th>Verdict</th></tr></thead><tbody>
    ${evalRows.map((r) => `<tr><td>${esc(r.title)}${r.name === CHOSEN ? ' ✓' : ''}<br><span style="font-weight:400;color:var(--muted);font-size:13px">${esc(r.note)}</span></td><td>${r.minInk.toFixed(2)}:1</td><td>${r.caption.toFixed(2)}:1</td><td>${r.noise}</td><td>${r.kbps}</td><td>${esc(({chart: 'Chosen: reads as a price chart, every ink clears 4.5:1, a grid the hand draws on naturally', paper: 'Readable but plain; nothing says trading', ledger: 'Green paper muddies the green ink', slate: 'Strongest terminal feel, but the caption highlight fails and the chalk palette whitens the characters\' hair'})[r.name] ?? '')}</td></tr>`).join('')}
    </tbody></table></div>
    ${existsSync(resolve(OUT, 'papers', 'eval-sheet.jpg')) ? '<img src="papers/eval-sheet.jpg" alt="The same three scenes on each background" loading="lazy" style="width:100%;height:auto;border-radius:10px;border:1px solid var(--rule)">' : ''}
  </section>` : ''}
  ${castImgs.length ? `<section aria-labelledby="castH"><h2 id="castH">${esc(opt('cast-title', 'The cast as pen lines'))}</h2><p>${esc(opt('cast-text', "Today's trader and crowd member, traced into pen strokes once: the lines that never change in one layer, one face per mood in another, so a change of mood redraws only the face. These stand in until Draw Things' API server is switched on; the Draw Things cast then replaces them with no other change."))}</p><div class="cast">${castImgs.map((f) => `<img src="${esc(f)}" alt="Cast sheet ${esc(basename(f))}" loading="lazy">`).join('')}</div></section>` : ''}
  <section aria-labelledby="scenes">
    <h2 id="scenes">Scene by scene</h2>
    ${rows.map((r) => `<div class="scene">
      <h3><span class="n">${String(r.i + 1).padStart(2, '0')}</span>${esc(r.heading)} <button class="jump" type="button" data-t="${r.start.toFixed(2)}">${fmt(r.start)}</button></h3>
      <p>${esc(r.narration)}</p>
      ${r.files.map((f) => `<div class="two"><img src="${esc(f.pair[0])}" alt="Current, ${esc(r.heading)} at ${fmt(f.at)}" loading="lazy"><img src="${esc(f.pair[1])}" alt="New, ${esc(r.heading)} at ${fmt(f.at)}" loading="lazy"></div>`).join('')}
    </div>`).join('')}
  </section>
</div>
<script>
  const va = document.getElementById('va'), vb = document.getElementById('vb'), btn = document.getElementById('play'), seek = document.getElementById('seek'), time = document.getElementById('time');
  const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const total = ${t.toFixed(2)};
  const sync = () => { if (Math.abs(va.currentTime - vb.currentTime) > 0.12) va.currentTime = vb.currentTime; };
  btn.addEventListener('click', () => {
    if (vb.paused) { va.currentTime = vb.currentTime; Promise.all([va.play(), vb.play()]).catch(() => {}); btn.textContent = 'Pause both'; }
    else { va.pause(); vb.pause(); btn.textContent = 'Play both'; }
  });
  vb.addEventListener('timeupdate', () => { seek.value = vb.currentTime; time.textContent = fmt(vb.currentTime) + ' / ' + fmt(total); sync(); });
  vb.addEventListener('ended', () => { va.pause(); btn.textContent = 'Play both'; });
  const jump = (s) => { va.currentTime = s; vb.currentTime = s; };
  seek.addEventListener('input', () => jump(parseFloat(seek.value)));
  document.querySelectorAll('.jump').forEach((b) => b.addEventListener('click', () => { jump(parseFloat(b.dataset.t) + 0.05); document.getElementById('watch').scrollIntoView({behavior: 'smooth'}); }));
</script>
`;
writeFileSync(resolve(OUT, 'index.html'), html);
const files = {};
for (const d of ['video', 'stills', 'cast', 'papers']) for (const f of readdirSync(resolve(OUT, d))) files[`${d}/${f}`] = `${d}/${f}`;
writeFileSync(resolve(OUT, 'files.json'), JSON.stringify(files, null, 1));
console.log(`wrote ${OUT.replace(ROOT + '/', '')}/index.html · ${Object.keys(files).length} files · ${fmt(t)}`);
