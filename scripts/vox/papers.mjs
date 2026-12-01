#!/usr/bin/env node
/**
 * The two-paper page (user 2026-10-23: "Render the intro with dot-grid journal and cream paper for me to view and
 * consider"): the same vox reel rendered on two backgrounds — two players that start, pause and seek together, the two
 * papers with every ink's contrast and the encoded size, the two-character boards before and after they were mirrored,
 * and the same moments of every scene from both. Writes <out>/index.html + files.json (publish with root = <out>).
 *
 *   node scripts/vox/papers.mjs --a=out/vox/p0-vox-intro-dots.mp4 --b=out/vox/p0-vox-intro-cream.mp4 \
 *     --a-theme=dots --b-theme=cream --before=out/vox-preview/bg-eval/dots --after=out/vox-preview/balance/dots
 */
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const opt = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const T = await import(pathToFileURL(resolve(ROOT, 'src/vox/theme.ts')).href);
const P = await import(pathToFileURL(resolve(ROOT, 'src/vox/plan.ts')).href);
const SIDES = [
  {key: 'a', src: resolve(ROOT, opt('a', 'out/vox/p0-vox-intro-dots.mp4')), th: T.THEMES[opt('a-theme', 'dots')]},
  {key: 'b', src: resolve(ROOT, opt('b', 'out/vox/p0-vox-intro-cream.mp4')), th: T.THEMES[opt('b-theme', 'cream')]},
];
const BEFORE = opt('before') && resolve(ROOT, opt('before'));
const AFTER = opt('after') && resolve(ROOT, opt('after'));
const OUT = resolve(ROOT, opt('out', 'out/vox/papers'));
const reel = JSON.parse(readFileSync(resolve(ROOT, opt('content', 'content/wb-intro.json')), 'utf8'));
rmSync(OUT, {recursive: true, force: true});
for (const d of ['video', 'stills', 'paper', 'balance']) mkdirSync(resolve(OUT, d), {recursive: true});
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const ff = (args) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---- contrast of every ink on each paper (WCAG 2.x), as scripts/vox/bg-eval.mjs measures it
const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const INK_NAMES = {ink: 'Ink', red: 'Red', green: 'Green', blue: 'Blue', grey: 'Grey'};

const duration = reel.scenes.reduce((s, x) => s + x.duration, 0);
for (const side of SIDES) {
  if (!existsSync(side.src)) throw new Error(`missing ${side.src}`);
  // previews at 540 × 960, small enough for the page
  ff(['-i', side.src, '-vf', 'scale=540:960', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', resolve(OUT, 'video', `${side.key}.mp4`)]);
  // a patch of bare paper at full size (bottom right of the opening view: nothing is drawn there)
  ff(['-ss', '3', '-i', side.src, '-frames:v', '1', '-vf', 'crop=480:300:560:1580', '-q:v', '3', resolve(OUT, 'paper', `${side.key}.jpg`)]);
  const bytes = statSync(side.src).size;
  side.mb = bytes / 1e6;
  side.kbps = Math.round((bytes * 8) / 1000 / duration);
  const bg = hex(side.th.bg);
  side.inks = Object.keys(INK_NAMES).map((k) => {
    const c = T.mapInk(side.th, P.INKS[k]);
    return {k, c, ratio: contrast(hex(c), bg)};
  });
  side.weakest = side.inks.reduce((m, x) => (x.ratio < m.ratio ? x : m));
}

// ---- the same two moments of every scene from both videos: mid-scene and just before the cut
let t = 0;
const rows = [];
reel.scenes.forEach((s, i) => {
  const moments = [t + s.duration * 0.55, t + s.duration - 0.85];
  const files = moments.map((m, k) => ({
    at: m,
    pair: SIDES.map((side) => {
      const f = `stills/${String(i + 1).padStart(2, '0')}-${k}-${side.key}.jpg`;
      ff(['-ss', m.toFixed(2), '-i', side.src, '-frames:v', '1', '-vf', 'scale=540:-1', '-q:v', '4', resolve(OUT, f)]);
      return f;
    }),
  }));
  const heading = (s.visual.elements ?? []).find((e) => e.kind === 'heading')?.text ?? (s.visual.type === 'outro' ? 'Thả tim · Chia sẻ · Theo dõi' : s.eyebrow);
  rows.push({i, id: s.id, heading, narration: s.narration, files, start: t});
  t += s.duration;
});

// ---- the two-character boards, before and after the mirror (same paper on both sides of the comparison)
const BOARDS = [
  {id: 'wb-intro-counterpoint', file: 'wb-intro-counterpoint-b3.jpg', n: 5, title: 'Cùng một thị trường', changes: [
    'The right trader moved to the mirror of the left one: both 220 tall, on the same line, the same distance from the divider, facing each other.',
    'Each trader speaks in a bubble of the same size in front of him: “Lãi: mình giỏi / Lỗ: tại lái” on the left, “Chốt lãi / đúng kế hoạch” on the right (it replaces the notes icon and its two lines).',
    'Both column titles are centred on their column, both stamps sit centred under their trader with mirrored tilts, both “lần sau …” rows are centred on their column.',
    'Both sides now draw in the order of the narration: title, trader, bubble, row, stamp.',
  ]},
  {id: 'wb-intro-warning', file: 'wb-intro-warning-b2.jpg', n: 7, title: 'Hai cách phản ứng', changes: [
    'The two people are the same size (190) on the same line, mirrored about the divider; the trader was smaller, lower and closer to the middle.',
    '“bán tháo” with VÒNG LẶP and “đứng ngoài” with LỖ NHỎ are centred between each person and the divider, on the same rows.',
    'The two charts stay side by side, since time runs left to right on both; their labels now share rows (“mua đuổi” with “thoát khi điều chỉnh”, “gồng lỗ” with “mua lại”).',
    'The left labels are drawn in the order they are said: mua đuổi, gồng lỗ, bán tháo.',
  ]},
];
const balance = [];
if (BEFORE && AFTER) {
  for (const b of BOARDS) {
    const pair = [];
    for (const [dir, tag] of [[BEFORE, 'before'], [AFTER, 'after']]) {
      const src = resolve(dir, b.file);
      if (!existsSync(src)) throw new Error(`missing ${src}`);
      const f = `balance/${b.n}-${tag}.jpg`;
      copyFileSync(src, resolve(OUT, f));
      pair.push(f);
    }
    balance.push({...b, pair});
  }
}

const [A, B] = SIDES;
const sideLab = (side) => `<span class="lab l${side.key}">${esc(side.th.title)}</span>`;
const paperCard = (side) => `<article class="paper p${side.key}" aria-labelledby="ph-${side.key}">
      <img src="paper/${side.key}.jpg" alt="${esc(side.th.title)} at full size, a patch of bare paper from the video" width="480" height="300" loading="lazy">
      <div class="paper-body">
        <h3 id="ph-${side.key}">${esc(side.th.title)} <code>${esc(side.th.bg)}</code></h3>
        <p>${esc(side.th.note)}.</p>
        <table class="inks">
          <caption>Contrast on the paper (4.5:1 passes for small text)</caption>
          <tbody>${side.inks.map((x) => `<tr><th scope="row"><i class="chip" style="background:${x.c}"></i>${INK_NAMES[x.k]}</th><td class="mono">${esc(x.c)}</td><td class="num${x.ratio < 4.5 ? ' low' : ''}">${x.ratio.toFixed(2)}:1</td></tr>`).join('')}</tbody>
        </table>
        <p class="meta">Weakest ink: ${INK_NAMES[side.weakest.k].toLowerCase()}, ${side.weakest.ratio.toFixed(2)}:1 · rendered file ${side.mb.toFixed(1)} MB, ${side.kbps} kbps</p>
      </div>
    </article>`;

const html = `<title>Dot Grid or Cream</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Patrick+Hand&display=swap">
<style>
  /* Layout: one column; the two papers always sit side by side in the same order (dot grid left, cream right), from
     the players down to every still pair, so the eye compares across and never has to find which is which. */
  :root { --bg:#F2F3F1; --surface:#FFFFFF; --fg:#1D1F1E; --muted:#5B615E; --rule:#D9DDD9; --a:#3F5E8C; --b:#9A5A1C; --mark:#FFD84A; --low:#B3261E;
    --display:"Patrick Hand","Comic Sans MS",cursive; --body:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif; --mono:"IBM Plex Mono",ui-monospace,Menlo,monospace; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#131514; --surface:#1B1E1C; --fg:#E8EAE8; --muted:#A3AAA6; --rule:#2C312E; --a:#8EADE0; --b:#E0A468; --mark:#E2BF45; --low:#FF8A80; color-scheme:dark; } }
  :root[data-theme="dark"] { --bg:#131514; --surface:#1B1E1C; --fg:#E8EAE8; --muted:#A3AAA6; --rule:#2C312E; --a:#8EADE0; --b:#E0A468; --mark:#E2BF45; --low:#FF8A80; color-scheme:dark; }
  * { box-sizing:border-box; }
  body { background:var(--bg); color:var(--fg); font:16px/1.6 var(--body); }
  .wrap { max-width:960px; margin:0 auto; padding-block:36px 72px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:44px; }
  header { display:grid; gap:12px; }
  .eyebrow { font:500 12px/1.4 var(--mono); letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
  h1, h2 { font-family:var(--display); font-weight:400; line-height:1.1; margin:0; text-wrap:balance; }
  h1 { font-size:clamp(40px, 7vw, 58px); } h2 { font-size:clamp(28px, 5vw, 36px); }
  h3 { margin:0; font:600 17px/1.35 var(--body); text-wrap:balance; }
  p { margin:0; max-width:68ch; }
  code, .mono { font:500 13px/1.3 var(--mono); }
  section { display:grid; gap:16px; }
  .two { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:12px; }
  .lab { font:500 12px/1.3 var(--mono); letter-spacing:.06em; text-transform:uppercase; display:flex; align-items:center; gap:8px; }
  .lab::before { content:""; width:18px; height:4px; border-radius:2px; background:currentColor; flex:none; }
  .la { color:var(--a); } .lb { color:var(--b); }
  video, .two img { width:100%; max-width:100%; aspect-ratio:9/16; display:block; border-radius:10px; border:1px solid var(--rule); background:#000; object-fit:cover; }
  .controls { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
  button { font:600 15px/1 var(--body); padding:11px 16px; border-radius:999px; border:1px solid var(--rule); background:var(--surface); color:var(--fg); cursor:pointer; }
  button[aria-pressed="true"] { background:var(--fg); color:var(--bg); border-color:var(--fg); }
  button:focus-visible, .jump:focus-visible { outline:3px solid var(--a); outline-offset:2px; }
  .sound { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
  .sound span { font:500 12px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  .sound button { padding:8px 12px; font-size:14px; }
  input[type=range] { flex:1; min-width:160px; accent-color:var(--a); }
  .time { font:500 14px var(--mono); color:var(--muted); font-variant-numeric:tabular-nums; }
  .note { color:var(--muted); font-size:14px; }
  .papers { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:16px; }
  .paper { background:var(--surface); border:1px solid var(--rule); border-radius:12px; overflow:hidden; display:grid; align-content:start; min-width:0; }
  .paper > img { width:100%; height:auto; display:block; border-bottom:1px solid var(--rule); }
  .paper-body { padding:14px 16px 16px; display:grid; gap:10px; min-width:0; }
  .pa h3 { color:var(--a); } .pb h3 { color:var(--b); }
  .paper h3 code { color:var(--muted); margin-left:6px; }
  .inks { border-collapse:collapse; width:100%; font-size:14px; }
  .inks caption { text-align:left; color:var(--muted); font-size:13px; padding-bottom:4px; }
  .inks th, .inks td { padding:5px 0; border-bottom:1px solid var(--rule); text-align:left; font-weight:400; }
  .inks tr:last-child th, .inks tr:last-child td { border-bottom:0; }
  .inks td.num { text-align:right; font:500 14px var(--mono); font-variant-numeric:tabular-nums; }
  .inks td.low { color:var(--low); }
  .chip { display:inline-block; width:14px; height:14px; border-radius:4px; margin-right:8px; vertical-align:-2px; border:1px solid var(--rule); }
  .meta { color:var(--muted); font-size:14px; }
  .board { display:grid; gap:12px; padding-top:10px; border-top:1px solid var(--rule); }
  .board ul { margin:0; padding-left:20px; display:grid; gap:6px; max-width:72ch; }
  .tag { font:500 12px/1.3 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
  .scene { display:grid; gap:10px; padding-top:10px; border-top:1px solid var(--rule); }
  .scene h3 { display:flex; gap:10px; align-items:baseline; flex-wrap:wrap; }
  .scene h3 .n { font:500 13px var(--mono); color:var(--muted); }
  .scene p { color:var(--muted); font-size:15px; }
  .jump { font:500 13px var(--mono); color:var(--a); background:none; border:0; padding:0; cursor:pointer; text-decoration:underline; border-radius:4px; }
  @media (max-width:640px) { .papers { grid-template-columns:minmax(0, 1fr); } }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior:auto; } }
</style>
<div class="wrap">
  <header>
    <div class="eyebrow">Chứng Vịt · Vox edition · Opener (V0Intro)</div>
    <h1>Dot grid or cream</h1>
    <p>The same opener rendered on two papers. Narration, voice, timing, drawing and layout are identical; only the paper and its inks differ. Both versions also carry the new two-character layout in scenes 5 and 7, where the two people and their words now mirror each other across the divider.</p>
  </header>

  <section aria-labelledby="watch">
    <h2 id="watch">Watch both</h2>
    <div class="two">
      ${sideLab(A)}${sideLab(B)}
      <video id="va" src="video/a.mp4" playsinline preload="metadata"></video>
      <video id="vb" src="video/b.mp4" playsinline preload="metadata" muted></video>
    </div>
    <div class="controls">
      <button id="play" type="button">Play both</button>
      <input id="seek" type="range" min="0" max="${duration.toFixed(2)}" step="0.05" value="0" aria-label="Position in both videos">
      <span class="time" id="time">0:00 / ${fmt(duration)}</span>
    </div>
    <div class="sound" role="group" aria-label="Which video plays the sound">
      <span>Sound from</span>
      <button type="button" data-sound="a" aria-pressed="true">${esc(A.th.title)}</button>
      <button type="button" data-sound="b" aria-pressed="false">${esc(B.th.title)}</button>
    </div>
    <p class="note">Both videos have the same voice track; one plays it so the two do not echo. Tap a scene's time further down to jump both.</p>
  </section>

  <section aria-labelledby="paperH">
    <h2 id="paperH">The two papers</h2>
    <p>Each patch below is a crop of the video at full size, so the dots and the fibres show as they will on a phone held close. The inks are the vox edition's, deepened on both papers so 32 px labels clear 4.5:1; on the whiteboard chain the cream's grey, green and red read at only 3.09, 3.50 and 3.96.</p>
    <div class="papers">
      ${paperCard(A)}
      ${paperCard(B)}
    </div>
  </section>

  ${balance.length ? `<section aria-labelledby="balH">
    <h2 id="balH">Two characters, balanced</h2>
    <p>When a board has two characters, they now stand at the same size on the same line, mirrored about the divider, and the words that belong to each side sit on the same rows. The same rule is now checked before every render (scripts/vox/lint.mjs). Before and after, on the dot grid:</p>
    ${balance.map((b) => `<div class="board">
      <h3><span class="tag">Scene ${b.n}</span> ${esc(b.title)}</h3>
      <div class="two"><span class="lab">Before</span><span class="lab">After</span>
        <img src="${b.pair[0]}" alt="Scene ${b.n} before: the two characters at different sizes and distances from the divider" loading="lazy">
        <img src="${b.pair[1]}" alt="Scene ${b.n} after: the two characters mirrored across the divider, their words on matching rows" loading="lazy">
      </div>
      <ul>${b.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
    </div>`).join('')}
  </section>` : ''}

  <section aria-labelledby="scenes">
    <h2 id="scenes">Scene by scene</h2>
    <p>The same two moments of every scene from both videos: halfway through, and just before the cut.</p>
    ${rows.map((r) => `<div class="scene">
      <h3><span class="n">${String(r.i + 1).padStart(2, '0')}</span>${esc(r.heading)} <button class="jump" type="button" data-t="${r.start.toFixed(2)}">${fmt(r.start)}</button></h3>
      <p>${esc(r.narration)}</p>
      ${r.files.map((f) => `<div class="two">${f.pair.map((src, k) => `<img src="${esc(src)}" alt="${esc(SIDES[k].th.title)}, ${esc(r.heading)} at ${fmt(f.at)}" loading="lazy">`).join('')}</div>`).join('')}
    </div>`).join('')}
  </section>
</div>
<script>
  const va = document.getElementById('va'), vb = document.getElementById('vb'), btn = document.getElementById('play'), seek = document.getElementById('seek'), time = document.getElementById('time');
  const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const total = ${duration.toFixed(2)};
  // the sounding video leads; the other follows it
  let lead = va, follow = vb;
  const sync = () => { if (Math.abs(follow.currentTime - lead.currentTime) > 0.12) follow.currentTime = lead.currentTime; };
  const onTime = (e) => { if (e.target !== lead) return; seek.value = lead.currentTime; time.textContent = fmt(lead.currentTime) + ' / ' + fmt(total); sync(); };
  va.addEventListener('timeupdate', onTime);
  vb.addEventListener('timeupdate', onTime);
  const onEnd = (e) => { if (e.target !== lead) return; follow.pause(); btn.textContent = 'Play both'; };
  va.addEventListener('ended', onEnd);
  vb.addEventListener('ended', onEnd);
  btn.addEventListener('click', () => {
    if (lead.paused) { follow.currentTime = lead.currentTime; Promise.all([va.play(), vb.play()]).catch(() => {}); btn.textContent = 'Pause both'; }
    else { va.pause(); vb.pause(); btn.textContent = 'Play both'; }
  });
  document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', () => {
    const toA = b.dataset.sound === 'a';
    lead = toA ? va : vb; follow = toA ? vb : va;
    va.muted = !toA; vb.muted = toA;
    document.querySelectorAll('[data-sound]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  const jump = (s) => { va.currentTime = s; vb.currentTime = s; };
  seek.addEventListener('input', () => jump(parseFloat(seek.value)));
  document.querySelectorAll('.jump').forEach((b) => b.addEventListener('click', () => { jump(parseFloat(b.dataset.t) + 0.05); document.getElementById('watch').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); }));
</script>
`;
writeFileSync(resolve(OUT, 'index.html'), html);
const files = {};
for (const d of ['video', 'stills', 'paper', 'balance']) for (const f of readdirSync(resolve(OUT, d))) files[`${d}/${f}`] = `${d}/${f}`;
writeFileSync(resolve(OUT, 'files.json'), JSON.stringify(files, null, 1));
for (const s of SIDES) console.log(`${s.th.title.padEnd(18)} ${s.th.bg}  weakest ${s.weakest.k} ${s.weakest.ratio.toFixed(2)}:1  ${s.mb.toFixed(1)} MB  ${s.kbps} kbps`);
console.log(`wrote ${OUT.replace(ROOT + '/', '')}/index.html · ${Object.keys(files).length} files · ${fmt(duration)}`);
