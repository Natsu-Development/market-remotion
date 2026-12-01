#!/usr/bin/env node
/**
 * One review page for several vox reels (user 2026-10-24: "Update the introduce part and part 1 to the artifact to easy
 * review"): a tab per reel, each with its video beside the list of its scenes — the scene's handwritten title, a button
 * that jumps the video there, the narration, and a still at the end of every beat — plus the checks the reel passed.
 * Stills come from scripts/vox/stills.mjs (<scene>-b<k>.jpg, <scene>.jpg); videos are the full renders, shrunk to
 * 540 × 960 for the page. Writes <out>/index.html + files.json (publish with root = <out>).
 *
 *   node scripts/vox/review.mjs --out=out/review/vox-series \
 *     --reel=V0Intro:out/vox/p0-vox-intro.mp4:out/review/vox-intro/stills \
 *     --reel=V1Timing:out/vox/p1-vox-timing.mp4:out/review/vox-timing/stills
 *   --title=<page heading> (default: the tabs' names joined). A fourth field names the tab (two versions of one reel, e.g. two narrators): --reel=V0IntroC11:<mp4>:<stills>:Mở đầu · giọng vừa
 *
 * A DRAFT round (user 2026-11-10, part 2: "Just update the artifact and its screen not need render, i will re-check and
 * approve before rendering"): `-` for the video — no player, the times are the content's own (estimated until the voice
 * is recorded) and the scene list says so. `--notes=<file.html>` puts a round's notes under the header (the block the
 * 24/10 and 8/11 pages had pasted in by hand); `--marks=<file.json>` = {sceneId: "mới" | "sửa"} chips on the scene cards.
 */
import {copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {reels} from '../lib/reels.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const opt = (n, d) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = resolve(ROOT, opt('out', 'out/review/vox-series'));
const REG = reels(ROOT);
const S = await import(pathToFileURL(resolve(ROOT, 'src/vox/scenes.ts')).href);
const P = await import(pathToFileURL(resolve(ROOT, 'src/vox/plan.ts')).href);
const V = await import(pathToFileURL(resolve(ROOT, 'src/vox/views.ts')).href);
const load = (p) => JSON.parse(readFileSync(resolve(ROOT, p), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const G = load('src/vox/glyphs.json');
const ICONS = load('src/shared/tabler-icons.json');
const RIG = await import(pathToFileURL(resolve(ROOT, 'src/vox/rig/index.ts')).href);
/** A scene's characters and their emotions beat by beat ("Vịt · Lo lắng (nhịp 2) → Sợ hãi (nhịp 3)"), for the script check. */
const castLine = (s) => {
  const by = new Map();
  for (const e of s.visual?.elements ?? []) {
    if (e.kind !== 'char' || !RIG.CAST[e.who]) continue;
    const key = `${e.who}|${e.cx}|${e.y}|${e.h}`;
    if (!by.has(key)) by.set(key, {name: RIG.CAST[e.who].name, steps: []});
    by.get(key).steps.push(`${RIG.CAST[e.who].emotions[e.emo ?? 'calm']?.vi ?? e.emo} (nhịp ${(e.at ?? 0) + 1})`);
  }
  return [...by.values()].map((c) => `${c.name} · ${c.steps.join(' → ')}`).join('  ·  ');
};

const specs = argv.filter((a) => a.startsWith('--reel=')).map((a) => {
  const [id, video, stills, tab] = a.slice(7).split(':');
  if (!REG.has(id)) throw new Error(`unknown reel ${id}`);
  return {id, video: video === '-' ? null : resolve(ROOT, video), stills: resolve(ROOT, stills), contentPath: REG.get(id), tab};
});
const NOTES = opt('notes') ? readFileSync(resolve(ROOT, opt('notes')), 'utf8') : '';
const MARKS = opt('marks') ? load(opt('marks')) : {};
if (!specs.length) {
  console.error('Usage: node scripts/vox/review.mjs --out=<dir> --reel=<Id>:<video.mp4>:<stills dir> [--reel=…]');
  process.exit(2);
}
rmSync(OUT, {recursive: true, force: true});
mkdirSync(resolve(OUT, 'video'), {recursive: true});

const parts = specs.map((sp, ri) => {
  const reel = load(sp.contentPath);
  const key = `r${ri}`;
  mkdirSync(resolve(OUT, 'stills', key), {recursive: true});
  // the page's video: 540 × 960, light enough for the artifact's 15 MB file limit; a draft has none, its length is the content's
  const video = sp.video ? `video/${key}.mp4` : null;
  if (sp.video) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', sp.video, '-vf', 'scale=540:960', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', resolve(OUT, video)]);
  const duration = sp.video ? Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', sp.video]).toString().trim())
    : reel.scenes.reduce((s, x) => s + x.duration, 0);
  // the checks: verify (the repo's gate) and the vox lint (pace per beat, two-character balance)
  const v = JSON.parse(spawnSync('node', ['scripts/verify.mjs', sp.id, '--json'], {cwd: ROOT, encoding: 'utf8'}).stdout || '{}');
  const checks = v.reels?.[0]?.checks ?? [];
  const heard = checks.find((c) => c.id === 'voice-heard');
  const titles = reel.scenes.map(S.titleOf);
  const plan = P.buildPlan(S.voxScenes(reel.scenes, G), {G, icons: ICONS}, (i, sc, o, g) => V.viewExtras(ICONS)(i, sc, o, g, {label: '', heading: titles[i]}));
  const late = plan.report.filter((r) => r.overflow > 0.05);
  let t = 0;
  const scenes = reel.scenes.map((s, i) => {
    const files = [];
    s.beats.forEach((b, k) => {
      const name = k + 1 < s.beats.length ? `${s.id}-b${k + 1}.jpg` : `${s.id}.jpg`;
      if (!existsSync(resolve(sp.stills, name))) return;
      copyFileSync(resolve(sp.stills, name), resolve(OUT, 'stills', key, name));
      files.push({src: `stills/${key}/${name}`, beat: k + 1});
    });
    const row = {n: i + 1, id: s.id, start: t, title: titles[i] ?? (s.visual.type === 'outro' ? 'Thả tim · Chia sẻ · Theo dõi' : s.eyebrow), narration: s.narration, kind: s.visual.type, files, cast: castLine(s),
      mark: MARKS[s.id] ?? null, voiced: Boolean(s.audio),
      late: late.filter((r) => r.scene === s.id).map((r) => `beat ${r.beat} +${r.overflow.toFixed(2)} s`)};
    t += s.duration;
    return row;
  });
  return {key, id: sp.id, tab: sp.tab, label: reel.voxLabel ?? 'Mở đầu', title: reel.title, video, duration, mb: sp.video ? statSync(sp.video).size / 1e6 : null, errors: v.errors ?? null, warnings: v.warnings ?? null, heard: heard?.message,
    unvoiced: reel.scenes.filter((s) => s.narration && !s.audio).length, late, scenes};
});

const KIND = {whiteboard: 'Bảng vẽ tay', image: 'Ảnh FireAnt', series: 'Bản đồ chuỗi', outro: 'Kết'};
/** The header of a round without videos: which parts keep their recorded voice (real times) and which still need one. */
const draftNote = (ps) => {
  const voiced = ps.filter((p) => !p.unvoiced), not = ps.filter((p) => p.unvoiced);
  const what = 'Mỗi cảnh có tiêu đề viết tay, lời đọc, nhân vật và cảm xúc theo nhịp, và ảnh cuối mỗi nhịp. Bấm vào ảnh để phóng to.';
  if (!voiced.length) return `Bản nháp chờ duyệt: chưa thu giọng, chưa render; thời điểm là ước tính tới khi thu giọng. ${what}`;
  if (!not.length) return `Bản chờ duyệt, chưa render: giọng đã thu (lời không đổi), nên thời điểm là thật. ${what}`;
  return `Bản chờ duyệt, chưa render. ${voiced.map(tabName).join(', ')}: giọng đã thu, thời điểm là thật. ${not.map((p) => `${tabName(p)}: ${p.unvoiced} cảnh đổi lời chưa thu giọng, thời điểm là ước tính`).join('; ')}. ${what}`;
};
const tabName = (p) => p.tab ?? (p.label === 'Mở đầu' ? 'Mở đầu' : p.label.charAt(0) + p.label.slice(1).toLowerCase());

const heading = opt('title', parts.map(tabName).join(' và '));
const html = `<title>Vox · ${esc(heading)}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Patrick+Hand&display=swap">
<style>
  /* Layout: a tab per part; inside, the video stays beside the scene list on wide screens (sticky), so a tap on a
     scene's time jumps the video without scrolling away. On a phone the video sits on top and the list follows. */
  :root { --bg:#F4F0E6; --surface:#FFFDF8; --fg:#1F1D1A; --muted:#625C52; --rule:#DED6C6; --accent:#B4442C; --ok:#1F7A45; --warn:#8A5A00; --mark:#FFD84A;
    --display:"Patrick Hand","Comic Sans MS",cursive; --body:"IBM Plex Sans","Helvetica Neue",Arial,sans-serif; --mono:"IBM Plex Mono",ui-monospace,Menlo,monospace; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#161513; --surface:#1F1D1A; --fg:#EEE9DF; --muted:#ABA393; --rule:#353129; --accent:#F08A6E; --ok:#6ED39A; --warn:#F2B95A; --mark:#E2BF45; color-scheme:dark; } }
  :root[data-theme="dark"] { --bg:#161513; --surface:#1F1D1A; --fg:#EEE9DF; --muted:#ABA393; --rule:#353129; --accent:#F08A6E; --ok:#6ED39A; --warn:#F2B95A; --mark:#E2BF45; color-scheme:dark; }
  * { box-sizing:border-box; }
  body { background:var(--bg); color:var(--fg); font:16px/1.6 var(--body); }
  .wrap { max-width:1180px; margin:0 auto; padding-block:32px 72px; padding-left:max(16px, env(safe-area-inset-left, 0px)); padding-right:max(16px, env(safe-area-inset-right, 0px)); display:grid; gap:28px; }
  header { display:grid; gap:10px; }
  .eyebrow { font:500 12px/1.4 var(--mono); letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
  h1, h2 { font-family:var(--display); font-weight:400; line-height:1.1; margin:0; text-wrap:balance; }
  h1 { font-size:clamp(40px, 7vw, 58px); } h2 { font-size:clamp(28px, 4.5vw, 36px); }
  h3 { margin:0; font:600 17px/1.35 var(--body); text-wrap:balance; }
  p { margin:0; max-width:70ch; }
  .tabs { display:flex; flex-wrap:wrap; gap:8px; border-bottom:1px solid var(--rule); padding-bottom:12px; }
  .tabs button { font:600 16px/1 var(--body); padding:11px 18px; border-radius:999px; border:1px solid var(--rule); background:var(--surface); color:var(--fg); cursor:pointer; display:flex; gap:8px; align-items:baseline; }
  .tabs button span { font:500 12px/1 var(--mono); color:var(--muted); }
  .tabs button[aria-selected="true"] { background:var(--fg); color:var(--bg); border-color:var(--fg); }
  .tabs button[aria-selected="true"] span { color:var(--bg); opacity:.75; }
  button:focus-visible { outline:3px solid var(--accent); outline-offset:2px; }
  .part { display:grid; grid-template-columns:minmax(0, 360px) minmax(0, 1fr); gap:28px; align-items:start; }
  .player { position:sticky; top:calc(env(safe-area-inset-top, 0px) + 16px); display:grid; gap:12px; }
  video { width:100%; max-width:100%; aspect-ratio:9/16; display:block; border-radius:12px; border:1px solid var(--rule); background:#000; }
  .facts { display:grid; gap:6px; font-size:14px; color:var(--muted); }
  .facts b { color:var(--fg); font-weight:600; }
  .chk { display:flex; gap:8px; align-items:baseline; }
  .dot { width:9px; height:9px; border-radius:50%; flex:none; transform:translateY(-1px); }
  .dot.ok { background:var(--ok); } .dot.warn { background:var(--warn); }
  .scenes { display:grid; gap:18px; min-width:0; }
  .scene { background:var(--surface); border:1px solid var(--rule); border-radius:14px; padding:16px 18px; display:grid; gap:10px; min-width:0; }
  .scene-head { display:flex; flex-wrap:wrap; gap:6px 12px; align-items:baseline; }
  .n { font:500 13px var(--mono); color:var(--muted); }
  .scene h3 { font-family:var(--display); font-weight:400; font-size:26px; line-height:1.1; }
  .kind { font:500 11px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; color:var(--muted); border:1px solid var(--rule); border-radius:999px; padding:5px 8px; }
  .late { font:500 11px/1 var(--mono); color:var(--warn); border:1px solid currentColor; border-radius:999px; padding:5px 8px; }
  .jump { margin-left:auto; font:600 13px/1 var(--mono); color:var(--accent); background:none; border:1px solid var(--rule); border-radius:999px; padding:7px 10px; cursor:pointer; }
  .narr { color:var(--fg); font-size:15px; }
  .cast { font-size:14px; color:var(--muted); } .cast b { color:var(--fg); font-weight:600; }
  .beats { display:grid; grid-template-columns:repeat(auto-fill, minmax(118px, 1fr)); gap:8px; }
  .beats figure { margin:0; display:grid; gap:4px; }
  .beats img { width:100%; height:auto; aspect-ratio:9/16; display:block; border-radius:8px; border:1px solid var(--rule); cursor:zoom-in; background:var(--bg); }
  .beats figcaption { font:500 11px var(--mono); color:var(--muted); }
  .zoomed { position:fixed; inset:0; z-index:40; background:rgba(12, 11, 10, 0.88); display:grid; place-items:center;
    padding:calc(env(safe-area-inset-top, 0px) + 16px) max(16px, env(safe-area-inset-right, 0px)) calc(env(safe-area-inset-bottom, 0px) + 16px) max(16px, env(safe-area-inset-left, 0px)); cursor:zoom-out; }
  .zoomed img { max-height:100%; max-width:100%; border-radius:10px; }
  .draft { aspect-ratio:9/16; border-radius:12px; border:1px dashed var(--rule); background:var(--surface); display:grid; align-content:center; gap:10px; padding:24px; text-align:center; }
  .draft b { font-family:var(--display); font-weight:400; font-size:30px; line-height:1.1; }
  .draft span { font-size:14px; color:var(--muted); }
  .mark { font:600 11px/1 var(--mono); letter-spacing:.06em; text-transform:uppercase; border-radius:999px; padding:5px 8px; background:var(--mark); color:#1F1D1A; }
  .t { margin-left:auto; font:500 13px/1 var(--mono); color:var(--muted); }
  @media (max-width:820px) { .part { grid-template-columns:minmax(0, 1fr); } .player { position:static; max-width:360px; } .draft { aspect-ratio:auto; } }
</style>
<div class="wrap">
  <header>
    <div class="eyebrow">Chứng Vịt · Hệ thống giao dịch · bản vox (giấy kem, vẽ tay)</div>
    <h1>${esc(heading)}</h1>
    <p>${parts.some((p) => !p.video) ? draftNote(parts) : 'Mỗi phần có video bên cạnh danh sách cảnh: tiêu đề viết tay của cảnh, nút nhảy video tới cảnh đó, lời đọc, và ảnh cuối mỗi nhịp. Bấm vào ảnh để phóng to.'}</p>
  </header>
  ${NOTES}
  <div class="tabs" role="tablist" aria-label="Các phần">
    ${parts.map((p, i) => `<button type="button" role="tab" id="tab-${p.key}" aria-controls="${p.key}" aria-selected="${i === 0}">${esc(tabName(p))}<span>${fmt(p.duration)}</span></button>`).join('')}
  </div>
  ${parts.map((p, i) => `<section class="part" id="${p.key}" role="tabpanel" aria-labelledby="tab-${p.key}"${i ? ' hidden' : ''}>
    <div class="player">
      ${p.video ? `<video id="v-${p.key}" src="${p.video}" controls playsinline preload="metadata"></video>`
        : `<div class="draft" id="v-${p.key}"><b>Chưa render</b><span>${p.unvoiced ? 'Bản nháp để duyệt lời và khung hình. Duyệt xong mới thu giọng và render.' : 'Để duyệt lời và khung hình. Duyệt xong mới render.'}</span></div>`}
      <div class="facts">
        <div><b>${esc(p.title)}</b></div>
        <div>${p.video ? `${fmt(p.duration)} · ${p.scenes.length} cảnh · bản đầy đủ ${p.mb.toFixed(1)} MB` : p.unvoiced ? `khoảng ${fmt(p.duration)} (ước tính) · ${p.scenes.length} cảnh` : `${fmt(p.duration)} · ${p.scenes.length} cảnh`}</div>
        <div class="chk"><i class="dot ${p.errors === 0 ? 'ok' : 'warn'}"></i><span>verify: ${p.errors ?? '?'} lỗi · ${p.warnings ?? '?'} cảnh báo</span></div>
        ${p.unvoiced ? `<div class="chk"><i class="dot warn"></i><span>giọng: ${p.unvoiced} cảnh đổi lời chưa thu (thu và nghe từng câu khi render)</span></div>`
          : p.heard ? `<div class="chk"><i class="dot ok"></i><span>giọng: ${esc(p.heard)}</span></div>` : ''}
        <div class="chk"><i class="dot ${p.late.length ? 'warn' : 'ok'}"></i><span>${p.late.length ? `${p.late.length} nhịp vẽ xong trễ (tối đa ${Math.max(...p.late.map((r) => r.overflow)).toFixed(2)} s)` : 'mọi nhịp vẽ xong đúng lúc'}</span></div>
      </div>
    </div>
    <div class="scenes">
      ${p.scenes.map((s) => `<article class="scene">
        <div class="scene-head"><span class="n">${String(s.n).padStart(2, '0')}</span><h3>${esc(s.title)}</h3><span class="kind">${esc(KIND[s.kind] ?? s.kind)}</span>${s.mark ? `<span class="mark">${esc(s.mark)}</span>` : ''}${s.late.map((l) => `<span class="late">${esc(l)}</span>`).join('')}${p.video ? `<button class="jump" type="button" data-v="v-${p.key}" data-t="${s.start.toFixed(2)}">▶ ${fmt(s.start)}</button>` : `<span class="t">~${fmt(s.start)}</span>`}</div>
        <p class="narr">${esc(s.narration)}</p>
        ${s.cast ? `<p class="cast"><b>Nhân vật:</b> ${esc(s.cast)}</p>` : ''}
        <div class="beats">${s.files.map((f) => `<figure><img src="${f.src}" alt="${esc(s.title)}, cuối nhịp ${f.beat}" loading="lazy" width="540" height="960"><figcaption>nhịp ${f.beat}</figcaption></figure>`).join('')}</div>
      </article>`).join('')}
    </div>
  </section>`).join('')}
</div>
<script>
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const show = (id) => {
    tabs.forEach((t) => {
      const on = t.getAttribute('aria-controls') === id;
      t.setAttribute('aria-selected', String(on));
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      if (!on) document.getElementById('v-' + t.getAttribute('aria-controls')).pause?.();
    });
  };
  tabs.forEach((t) => t.addEventListener('click', () => show(t.getAttribute('aria-controls'))));
  if (location.hash && document.getElementById(location.hash.slice(1))) show(location.hash.slice(1));
  document.querySelectorAll('.jump').forEach((b) => b.addEventListener('click', () => {
    const v = document.getElementById(b.dataset.v);
    v.currentTime = parseFloat(b.dataset.t) + 0.05;
    v.play().catch(() => {});
    if (matchMedia('(max-width: 820px)').matches) v.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
  }));
  document.querySelectorAll('.beats img').forEach((img) => img.addEventListener('click', () => {
    const z = document.createElement('div');
    z.className = 'zoomed';
    z.innerHTML = '<img alt="">';
    z.firstChild.src = img.src;
    z.firstChild.alt = img.alt;
    z.addEventListener('click', () => z.remove());
    document.body.appendChild(z);
  }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.zoomed')?.remove(); });
</script>
`;
writeFileSync(resolve(OUT, 'index.html'), html);
const files = {};
const walk = (d, rel = '') => { for (const f of readdirSync(resolve(OUT, d))) { const p = `${d}/${f}`; if (statSync(resolve(OUT, p)).isDirectory()) walk(p); else files[p] = p; } };
if (parts.some((p) => p.video)) walk('video');
walk('stills');
writeFileSync(resolve(OUT, 'files.json'), JSON.stringify(files, null, 1));
for (const p of parts) console.log(`${p.id.padEnd(9)} ${fmt(p.duration)} · ${p.scenes.length} scenes · verify ${p.errors} errors · ${p.late.length} late beats · ${p.scenes.reduce((s, x) => s + x.files.length, 0)} stills`);
console.log(`wrote ${OUT.replace(ROOT + '/', '')}/index.html · ${Object.keys(files).length} files`);
