#!/usr/bin/env node
/**
 * The series page of the trading-system series: one card per part (content/system/series.json) with its hook still,
 * its video preview, the figure it is built on, its length and verify state, and the link to that part's own review
 * artifact (content/system/artifacts.json, written as each part is published). Published as its own artifact.
 *
 *   node scripts/system/hub.mjs        → out/minervini/hub/index.html + files.json (stills/, video/ copied beside it;
 *                                        publish with root=out/minervini/hub and files = files.json)
 *   node scripts/system/hub.mjs --out=<dir> → the same into <dir>, e.g. out/minervini/hub-20261009 (the folder the live hub
 *                                        artifact was published from)
 *
 * Everything on the page is read from the repo: titles and scenes from content/<name>.json, the key figures from
 * content/<name>.system.json, the stills and previews from each part's review page (out/review/<name>/).
 */
import {copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {abs, readJson, tryJson, vi} from '../review/lib/common.mjs';

// --series=<file> / --links=<file>: the paper (whiteboard) edition of the chain keeps its own series and artifact files
// (content/whiteboard/, 2026-10-15); a part's `from` names the dark part whose measured figures it tells
const argOf = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const S = readJson(argOf('series', 'content/system/series.json'));
const links = tryJson(argOf('links', 'content/system/artifacts.json')) ?? {};
const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length) ?? 'out/minervini/hub';
mkdirSync(abs(`${OUT}/stills`), {recursive: true});
mkdirSync(abs(`${OUT}/video`), {recursive: true});
const files = {};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const pct = (n, dp = 2) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${vi(Math.abs(n), dp)}%`;
const dmy = (t) => `${Number(t.slice(8, 10))}/${Number(t.slice(5, 7))}/${t.slice(0, 4)}`;

/** The one line of figures each part is built on — from its measured facts, never typed. */
const FIGURE = {
  intro: (f) => `Không cổ phiếu, không chỉ báo · VN-Index 2026: ${pct(f.market.uptrend.gainPercent)} → ${pct(f.market.correction.fromAthPercent)} → đi ngang · lỗ 50% cần ${pct(f.lossMath.find((x) => x.lossPercent === 50).gainNeededPercent, 0)}`,
  stages: (f) => `SHB ${vi(f.stage2.startClose)} → ${vi(f.stage2.peakHigh)} (${pct(f.stage2.gainPercent, 1)}) → ${vi(f.now.close)} (${pct(f.stage4.peakToNowPercent)})`,
  // the user's seven conditions (2026-10-11): the count of conditions is read from the pack, never typed
  template: (f) => `${f.universe.pass7}/${f.universe.stocks} mã thanh khoản qua đủ ${f.rules.conditions} điều kiện · MSB ${f.msb.pass}/${f.rules.conditions} · FPT ${f.fpt.pass}/${f.rules.conditions}`,
  leaders: (f) => `VN-Index ${pct(f.vnindex.highToLowPercent)} · PET ${pct(f.pet.changePercent, 1)} cùng cửa sổ · đỉnh mới ${dmy(f.pet.firstNewHigh.date)}`,
  // part 2 since 2026-10-14 (user: "combine the part 2-3-4 to one part like: 'Bộ lọc cổ phiếu'"), one arc since 2026-10-15
  // ("make it focus to the rule of filter the power stock … get 2 example on the end"): what the rules leave of the liquid
  // stocks, the ones that also rose in the correction, then the two examples
  filter: (f) => `${f.funnel.stocks} mã thanh khoản → ${f.funnel.trendLeft} qua xu hướng → ${f.funnel.rsLeft} qua đủ ${f.template.rules.conditions} điều kiện → ${f.power.count} vẫn tăng khi VN-Index ${pct(f.leaders.vnindex.highToLowPercent)} · ví dụ PET (RS ${f.pet.rs52w}) và MSB (${f.template.msb.pass}/${f.template.rules.conditions})`,
  // part 3 since 2026-10-14 ("Các mẫu hình giá"): VHM's VCP at the top level, LPB's Wyckoff accumulation under `wyckoff`
  vcp: (f) => `VHM co ${f.contractions.map((t) => `${vi(t.depthPercent)}%`).join(' → ')} · pivot ${vi(f.pivot.value)} · ${pct(f.after60.gainFromPivotPercent)}${f.wyckoff
    ? ` · LPB Spring ${dmy(f.wyckoff.spring.date).replace(/\/\d{4}$/, '')} → SOS ${dmy(f.wyckoff.sos.date).replace(/\/\d{4}$/, '')} · ${pct(f.wyckoff.markup.gainFromCeilingPercent)}` : ''}`,
  pivot: (f) => `MSB pivot ${vi(f.pivot.value)} · KL ×${vi(f.breakout.volumeRatio)} ngày ${dmy(f.breakout.date)} · vùng mua tới ${vi(f.buyZone.to)}`,
  stoploss: (f) => `PVT mua ${vi(f.entry)} · dừng lỗ 7% ở ${vi(f.stop.price)} · nếu giữ ${pct(f.low.fromEntryPercent)}`,
  selling: (f) => `MSR ${pct(f.climax.maxExtension.aboveMa50Percent)} trên MA50 → ${pct(f.low.fromTopPercent, 1)} từ đỉnh · nay ${pct(f.now.aboveMa50Percent)}`,
  // the market part (part 8 until 11/10, part 1 since) ends on the 8/10 session (timing.system.json `after`): the sixth
  // distribution day, a correction
  timing: (f) => `${f.intoTheTop.count} phiên phân phối vào đỉnh · FTD ${dmy(f.ftd.date)} · ${f.after?.isDistributionDay
    ? `${dmy(f.after.date).replace(/\/\d{4}$/, '')}: phiên thứ ${f.after.activeDistributionDays} → điều chỉnh`
    : `nay ${f.now.activeDistributionDays} phiên — rất nguy hiểm`}`,
};

/**
 * Optional `<out>/notes.json`, like a review page's: {"_summary": "a paragraph after the lede", "<name>": {"level": "ok|warn|bad",
 * "text": "…"}} — where a part stands while the chain is rebuilt (2026-10-14: parts 2–4 merged, the later parts renumbered),
 * shown as a chip under its card.
 */
const notes = tryJson(`${OUT}/notes.json`) ?? {};
const cards = [];
let total = 0;
for (const p of S.parts) {
  const reel = tryJson(`content/${p.name}.json`);
  const f = tryJson(`content/${p.from ?? p.name}.system.json`);
  if (!reel || !f) continue;
  const secs = reel.scenes.reduce((s, sc) => s + (sc.duration ?? 0), 0);
  total += secs;
  const hook = reel.scenes[0];
  const still = [`out/review/${p.name}/stills/${hook.id}.jpg`, `out/review/${p.name}/stills/${hook.id}-b0.jpg`].find((x) => existsSync(abs(x)));
  if (still) { copyFileSync(abs(still), abs(`${OUT}/stills/${p.name}.jpg`)); files[`stills/${p.name}.jpg`] = `stills/${p.name}.jpg`; }
  const vdir = abs(`out/review/${p.name}/video`);
  // the preview of this part under its number in series.json (p<n>-<name>.mp4); a preview carrying another number is
  // left out, so the page never shows two numberings of the chain (reordered 2026-10-11: the market part became part 1)
  const mp4s = existsSync(vdir) ? readdirSync(vdir).filter((x) => x.endsWith('.mp4')) : [];
  const prev = mp4s.find((x) => x === `p${p.n}-${p.name}.mp4`) ?? mp4s.find((x) => !/^p\d+-/.test(x)) ?? null;
  if (prev) { copyFileSync(`${vdir}/${prev}`, abs(`${OUT}/video/${p.name}.mp4`)); files[`video/${p.name}.mp4`] = `video/${p.name}.mp4`; }
  const verify = spawnSync('node', ['scripts/verify.mjs', p.id, '--json'], {cwd: abs('.'), encoding: 'utf8'});
  let state = 'chưa chấm';
  try {
    const j = JSON.parse(verify.stdout);
    const checks = (j.reels?.[0]?.checks ?? j.checks ?? []);
    const fails = checks.filter((c) => c.severity === 'FAIL').length;
    const warns = checks.filter((c) => c.severity === 'WARN').length;
    state = fails ? `${fails} lỗi` : warns ? `sạch · ${warns} cảnh báo` : 'sạch';
  } catch { /* verify output unreadable: leave "chưa chấm" */ }
  cards.push({p, reel, f, secs, still: still ? `stills/${p.name}.jpg` : null, video: prev ? `video/${p.name}.mp4` : null, state,
    headline: hook.beats?.[0] ? `${hook.beats[0].line1} — ${hook.beats[0].line2 ?? ''}` : '', link: links[p.name] ?? null});
}

/** The opener is part 0: it is named, not numbered. */
const partName = (n) => (n === 0 ? 'Mở đầu' : `Phần ${n}`);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
// The gallery lists an artifact by its <title> (user 2026-10-12: "also update the title part of each artifact to easy
// visual"): the series name and how many videos it holds, counted from series.json (the opener + the parts).
const html = `<title>${esc(S.series)} · ${S.parts.length} video</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;800&family=JetBrains+Mono:wght@400;600&display=swap&subset=vietnamese">
<style>
/* Layout: one column of the parts in order — the video (9:16) beside what the part teaches, stacked on a phone. */
:root {
  --bg: #F4F6F9; --surface: #FFFFFF; --ink: #0E1726; --muted: #5B6778; --line: #DCE2EA;
  --gold: #9A7300; --up: #127A58; --down: #C2410C; --chip: #EEF2F7;
  --display: "Be Vietnam Pro", system-ui, sans-serif; --body: "Be Vietnam Pro", system-ui, sans-serif; --mono: "JetBrains Mono", ui-monospace, monospace;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #0A111D; --surface: #111A2B; --ink: #E7ECF4; --muted: #93A1AF; --line: #22304A; --gold: #F3C019; --up: #1FA377; --down: #EC5F38; --chip: #18233A; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #0A111D; --surface: #111A2B; --ink: #E7ECF4; --muted: #93A1AF; --line: #22304A; --gold: #F3C019; --up: #1FA377; --down: #EC5F38; --chip: #18233A; color-scheme: dark }
body { background: var(--bg); color: var(--ink); font: 15px/1.6 var(--body); }
.wrap { max-width: 980px; margin: 0 auto; padding-inline: 20px; padding-block: 36px 56px; display: grid; gap: 28px; }
header { display: grid; gap: 10px; }
.eyebrow { font: 600 12px/1 var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--gold); }
h1 { font: 800 clamp(30px, 6vw, 46px)/1.08 var(--display); margin: 0; text-wrap: balance; }
.lede { max-width: 64ch; color: var(--muted); margin: 0; }
.meta { display: flex; flex-wrap: wrap; gap: 8px 18px; font: 400 13px/1.4 var(--mono); color: var(--muted); }
.meta b { color: var(--ink); font-weight: 600; }
ol.parts { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
.part { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 20px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 16px; }
.media { width: 180px; aspect-ratio: 9 / 16; border-radius: 10px; overflow: hidden; background: #000; }
.media video, .media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.body { min-width: 0; display: grid; gap: 8px; align-content: start; }
.num { font: 600 12px/1 var(--mono); letter-spacing: .1em; color: var(--muted); text-transform: uppercase; }
h2 { font: 800 21px/1.25 var(--display); margin: 0; text-wrap: balance; }
.figure { font: 600 13.5px/1.5 var(--mono); color: var(--ink); background: var(--chip); border-radius: 8px; padding: 8px 10px; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.hook { margin: 0; color: var(--muted); }
.hook b { color: var(--ink); font-weight: 600; }
.row { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; font: 400 13px/1.4 var(--mono); color: var(--muted); }
.chip { font: 600 12px/1 var(--mono); padding: 5px 8px; border-radius: 999px; border: 1px solid var(--line); color: var(--ink); }
.ok { color: var(--up); border-color: color-mix(in srgb, var(--up) 45%, transparent); }
.bad { color: var(--down); border-color: color-mix(in srgb, var(--down) 45%, transparent); }
.warn { color: var(--gold); border-color: color-mix(in srgb, var(--gold) 45%, transparent); }
a.open { justify-self: start; font: 600 14px/1 var(--body); color: var(--gold); text-decoration: none; border-bottom: 1px solid currentColor; padding-bottom: 2px; }
a.open:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }
footer { color: var(--muted); font-size: 13px; max-width: 70ch; }
@media (max-width: 560px) { .part { grid-template-columns: minmax(0, 1fr); } .media { width: min(220px, 100%); } }
</style>
<div class="wrap">
<header>
  <span class="eyebrow">${esc(S.eyebrow ?? `Chứng Vịt · mở đầu + ${S.parts.filter((p) => p.n > 0).length} phần · nhánh trading-system`)}</span>
  <h1>${esc(S.series)}</h1>
  <p class="lede">${S.lede ? esc(S.lede) : `Phần mở đầu nói vì sao trader cần một hệ thống giao dịch; rồi ${S.parts.filter((p) => p.n > 0).length} phần của hệ thống SEPA của Mark Minervini theo thứ tự dùng, mỗi phần một reel dọc riêng (phần ${S.parts.find((p) => p.name === 'filter')?.n} là bộ lọc cổ phiếu: bảy điều kiện Trend Template gồm cả RS, rồi hai ví dụ ở cuối), kể trên mã Việt Nam thật: ảnh FireAnt của bạn (tab có MA50/MA200), số đo từ dữ liệu ngày SSI, RS từ terminal. Mỗi phần mở bằng bản đồ chuỗi (phần mấy, nối từ phần nào) và kết bằng lời hẹn phần sau; phần ${S.parts.find((p) => p.name === 'timing')?.n} thêm phiên 8/10 (phân phối thứ sáu), phần ${Math.max(...S.parts.map((p) => p.n))} ghép cả chuỗi. Mỗi phần có trang duyệt riêng với khung hình từng beat và lời đọc.`}</p>
  <div class="meta"><span>Số liệu tới phiên <b>${esc(dmy(S.asOf))}</b></span><span>Tổng <b>${mmss(total)}</b></span><span><b>${cards.filter((c) => c.video).length}/${cards.length}</b> video · 1080×1920</span></div>
  ${notes._summary ? `<p class="lede">${esc(notes._summary)}</p>` : ''}
</header>
<ol class="parts">
${cards.map((c) => `<li class="part" id="p${c.p.n}">
  <div class="media">${c.video ? `<video controls playsinline preload="metadata" ${c.still ? `poster="${c.still}"` : ''} src="${c.video}"></video>` : c.still ? `<img src="${c.still}" alt="Khung hình mở đầu · ${partName(c.p.n)}">` : ''}</div>
  <div class="body">
    <span class="num">${partName(c.p.n)} · ${esc(c.p.symbol)}</span>
    <h2>${esc(c.p.concept)}</h2>
    <div class="figure">${esc(FIGURE[c.p.from ?? c.p.name]?.(c.f) ?? '')}</div>
    <p class="hook">Mở bằng: <b>${esc(c.headline)}</b></p>
    <div class="row"><span>${c.reel.scenes.length} scene · ${mmss(c.secs)}</span><span class="chip ${/lỗi/.test(c.state) ? 'bad' : 'ok'}">verify ${esc(c.state)}</span>${c.reel.status === 'reviewed' ? '<span class="chip ok">đã duyệt</span>' : ''}${notes[c.p.name]?.text ? `<span class="chip ${esc(notes[c.p.name].level ?? 'warn')}">${esc(notes[c.p.name].text)}</span>` : ''}</div>
    ${c.link ? `<a class="open" href="${esc(c.link)}">Mở trang duyệt · ${partName(c.p.n).toLowerCase()}</a>` : ''}
  </div>
</li>`).join('\n')}
</ol>
<footer>Mọi thông tin chỉ là thông tin tham khảo, không phải khuyến nghị đầu tư. Giá cổ phiếu là giá điều chỉnh như trên chart FireAnt; ngưỡng phiên phân phối và FTD là quy tắc của chính hệ thống kênh.</footer>
</div>`;
writeFileSync(abs(`${OUT}/index.html`), html);
writeFileSync(abs(`${OUT}/files.json`), JSON.stringify(files, null, 2));
console.log(`${OUT}/index.html · ${cards.length} parts · ${Object.keys(files).length} files · ${mmss(total)}`);
