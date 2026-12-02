#!/usr/bin/env node
/**
 * Builds the review page a person reads before a reel is approved: one card per
 * scene with a rendered still, the headlines, the narration, the panel text and
 * on-image marks, the brief's intent, the writer's `unsupported` note and the
 * verify result — as a folder the agent publishes as an Artifact.
 *
 *   npm run review-page -- Channel                         → out/review/channel/index.html + stills/*.jpg
 *   npm run review-page -- Channel --before=<content.json> before/after narration columns
 *   npm run review-page -- Channel --notes=<file.json>     director verdicts (default: <out>/notes.json)
 *   npm run review-page -- StockVideo --link="Label|https://…"   a link line at the top (several: comma-separated)
 *   npm run review-page -- StockVideo --attach=out/stocks/VCB/VCB-FA-2026-11-30.pdf   files published beside the page and
 *                                                          linked at its top (stock-video's fundamental PDF, 2026-11-30)
 *   npm run review-page -- Channel --no-stills             reuse the stills already in the folder
 *   npm run review-page -- Channel --out=<dir>
 *   npm run review-page -- Channel --video=video/x.mp4 [--video-note="…"]   embed a rendered preview (a file under <out>)
 *   npm run review-page -- DailyReview --video=out/review/daily-<edition>.mp4   the full render: a 540×960 preview is made
 *                                                       at <out>/video/<name>.mp4 (ffmpeg, ≤ 15 MB — the artifact file limit)
 *
 * A DAILY market-review edition (reel.rules + format "daily" + edition) has its own folder, out/review/daily-<edition>/,
 * and its own artifact (user 2026-10-06: "With each review daily, create another daily file .mp4 and its artifact
 * respective for me"): the first publish of an edition is a NEW artifact, recorded in content/review/artifacts.json
 * (scripts/review/artifacts.mjs set); re-review rounds republish that link; the page links the previous edition's.
 *
 * Stills come from `npx remotion still <Id>` for every beat — the last one 1.5s in (later when its marks
 * need longer to finish drawing) as
 * <scene>.jpg, earlier ones just before the next beat as <scene>-b<N>.jpg — marks drawn,
 * the camera settled on that beat's shot — at 50% scale. About ten seconds per still; `--no-stills` when
 * only the words changed.
 *
 * Notes file, all optional:
 *   {"_summary": "one paragraph for the top of the page",
 *    "_conclusion": [{"tag": "Năm", "level": "pass|warn|fail", "text": "…"}],
 *    "<sceneId>": {"level": "pass|warn|fail", "title": "…", "notes": ["…"]}}
 *
 * The page grades nothing itself — verify does that (`--json`). It lays the
 * reel out so the reviewer never opens the JSON, and it says out loud what the
 * fact pack could not support.
 */
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {basename, dirname, relative, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {reels} from './lib/reels.mjs';
import {roleOf as roleIn, roleSpec} from './lib/roles.mjs';
import {seriesPart} from './lib/outputs.mjs';
import {loadRules} from './lib/rules.mjs';
import {artifactOf, dmOf, pageOf, previousArtifact} from './review/lib/artifacts.mjs';
import {requestKey, requestMax, requestPool} from './review/lib/requested.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`));
  return hit ? hit.slice(n.length + 3) : undefined;
};
const arg = argv.find((a) => !a.startsWith('--'));
const REG = reels(ROOT);
if (!arg) {
  console.error(`Usage: npm run review-page -- <Id | content/<name>.json> [--before=content.json] [--notes=file.json] [--out=dir] [--no-stills]   (${[...REG.keys()].join(' | ')})`);
  process.exit(2);
}
const path = arg.endsWith('.json') ? arg : REG.get(arg);
if (!path) {
  console.error(`No reel "${arg}". Registered: ${[...REG.keys()].join(', ')}`);
  process.exit(2);
}
const id = arg.endsWith('.json') ? [...REG].find(([, p]) => p === arg)?.[0] : arg;
if (!id) {
  console.error(`${arg} is not registered in src/Root.tsx — stills need a composition id (add it to REELS first)`);
  process.exit(2);
}
const name = basename(path, '.json');
const reel = JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
/** The rules grading this reel: its own `rules` file, or content-rules.json (scripts/lib/rules.mjs). */
const R = loadRules(ROOT, {reel});
// A daily market-review edition: its own folder and artifact (scripts/review/lib/artifacts.mjs). The weekly and
// Channel keep out/review/<name>.
const EDITION = reel.rules && reel.format === 'daily' && /^\d{4}-\d{2}-\d{2}$/.test(reel.edition ?? '') ? reel.edition : null;
const OUT = resolve(ROOT, opt('out') ?? (EDITION ? pageOf('daily', EDITION) : `out/review/${name}`));
const STILLS = resolve(OUT, 'stills');
mkdirSync(STILLS, {recursive: true});

const readJson = (p) => { try { return JSON.parse(readFileSync(resolve(ROOT, p), 'utf8')); } catch { return null; } };
const readText = (p) => { try { return readFileSync(resolve(ROOT, p), 'utf8'); } catch { return null; } };
const facts = readJson(`content/${name}.facts.json`);
const brief = readText(`brief/${name}.md`);
const seriesMeta = readJson(R.series.path.replace(/\.json$/, '.meta.json'));
const notesPath = opt('notes') ?? resolve(OUT, 'notes.json');
const notes = readJson(notesPath) ?? {};
const before = opt('before') ? readJson(opt('before')) : null;
// Row-by-row narration only reads right when the scenes line up; a restructured reel gets a
// side-by-side of the two scene lists instead.
const sameScenes = !!before && before.scenes.length === reel.scenes.length && reel.scenes.every((sc, i) => before.scenes[i]?.id === sc.id);

// ------------------------------------------------------------------ verify

const v = spawnSync('node', [resolve(ROOT, 'scripts/verify.mjs'), id, '--json'], {cwd: ROOT, encoding: 'utf8'});
let verify = null;
try { verify = JSON.parse(v.stdout); } catch { console.error(`verify did not return JSON (exit ${v.status}):\n${v.stderr || v.stdout}`); }
const checks = verify ? [...(verify.reels.find((r) => r.reel === id)?.checks ?? []), ...(verify.repoChecks ?? [])] : [];
const sev = (c) => String(c?.severity ?? '').toLowerCase();
const check = (cid) => checks.find((c) => c.id === cid);
const nFail = checks.filter((c) => sev(c) === 'fail').length;
const nWarn = checks.filter((c) => sev(c) === 'warn').length;

// ------------------------------------------------------------------ stills

const fps = R.layout.fps;
// a whiteboard scene's last still waits for the hand to finish its last beat (src/lib/boardSchedule.ts, the renderer's arithmetic)
const wbLib = reel.scenes.some((s) => s.visual?.type === 'whiteboard') ? await import(pathToFileURL(resolve(ROOT, 'src/lib/boardSchedule.ts')).href) : null;
const frames = [];
let cursor = 0;
for (const s of reel.scenes) {
  const n = Math.round((s.duration ?? 4) * fps);
  const lastAt = Math.max(0, ...s.beats.map((b) => b.at ?? 0));
  // The last beat's still waits for its marks: ImagePanel draws a later beat's marks 4 frames in and 5 frames
  // apart, each settling in ~15 frames, so nine marks take about two seconds — at +1.5s the last one was
  // still half drawn (scene 10's 1586 circle, 2026-09-29).
  const lastBeat = s.beats.length - 1;
  const marks = s.visual?.type === 'image' ? (s.visual.annotations ?? []).filter((a) => (a.beat ?? 0) === lastBeat).length : 0;
  const wb = wbLib && s.visual?.type === 'whiteboard' ? wbLib.schedule(s.visual.elements ?? [], s.beats.map((b) => b.at ?? 0), s.duration ?? 4) : null;
  const settle = wb ? Math.max(0, (wb.windows[wb.windows.length - 1]?.drawEnd ?? lastAt) - lastAt) + 0.4 : lastBeat > 0 && marks ? (4 + (marks - 1) * 5 + 15) / fps : 0;
  // A board's last beat that collapses to the kept names (FilterBoard `collapse`): the rows fade out over 10 frames, then the
  // kept ones land 4 frames apart in 14 each — at +1.5s the 26/10 still showed nine of its twelve (requests `show`).
  const collapse = s.visual?.type === 'board' ? (s.visual.emphasis ?? []).find((e) => e.beat === lastBeat && e.collapse?.length)?.collapse : null;
  const landing = collapse ? (10 + 4 * (collapse.length - 1) + 14 + 6) / fps : 0;
  const inScene = Math.max(0, Math.min(n - 15, Math.round((lastAt + Math.max(1.5, settle, landing)) * fps)));
  // One still per beat: a photo scene with a shot list reframes on every beat, and the last
  // frame alone hides the wide that opened it. Earlier beats: just before the next beat, when
  // that beat's marks have all drawn and its shot has settled.
  const beatStills = s.beats.slice(0, -1).map((b, k) => {
    const next = Math.round((s.beats[k + 1].at ?? 0) * fps) - (wb ? 3 : 8);
    const at = Math.max(0, Math.min(next, n - 15));
    return {file: `${s.id}-b${k + 1}.jpg`, frame: cursor + at, beat: k};
  });
  const last = {file: `${s.id}.jpg`, frame: cursor + inScene, beat: s.beats.length - 1};
  frames.push({id: s.id, frame: cursor + inScene, start: cursor, n, stills: [...beatStills, last]});
  cursor += n;
}
if (!flag('no-stills')) {
  for (const f of frames.flatMap((x) => x.stills.map((st) => ({...st, id: x.id})))) {
    const file = resolve(STILLS, f.file);
    process.stdout.write(`still ${f.file.padEnd(30)} frame ${String(f.frame).padStart(5)} … `);
    const r = spawnSync('npx', ['remotion', 'still', id, file, `--frame=${f.frame}`, '--scale=0.5', '--image-format=jpeg', '--jpeg-quality=82', '--log=error'], {cwd: ROOT, encoding: 'utf8'});
    if (r.status !== 0) {
      console.log('FAIL');
      console.error(r.stderr || r.stdout);
      process.exit(1);
    }
    console.log('ok');
  }
}
const missingStills = frames.filter((f) => !existsSync(resolve(STILLS, `${f.id}.jpg`))).map((f) => f.id);
if (missingStills.length) console.warn(`no still for: ${missingStills.join(', ')} (run without --no-stills)`);

// ------------------------------------------------------------------ helpers

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const words = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length;
const num = (n) => (typeof n === 'number' ? String(Math.round(n * 100) / 100).replace('.', ',') : esc(n));
const mmss = (fr) => { const s = Math.round(fr / fps); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const roleOf = (scene) => roleIn(R, scene);
const headline = (b) => [b.line1, b.line2].filter(Boolean).join(' / ');
/** vox-director shot sizes, from how far the camera has zoomed into the photo. */
const shotSize = (z) => (z < 1.15 ? 'EST_WIDE' : z < 1.6 ? 'WIDE' : z < 2.2 ? 'MEDIUM' : z < 3 ? 'CLOSE' : 'DETAIL');
const ACCENT = {gold: 'var(--gold)', red: 'var(--fail)', green: 'var(--pass)', white: 'var(--ink)'};
const LEVEL = {pass: ['Đạt', 'pass'], warn: ['Cần sửa', 'warn'], fail: ['Hỏng', 'fail']};
const sevClass = (c) => ({fail: 'fail', warn: 'warn', pass: 'pass', skip: 'warn'}[sev(c)] ?? 'warn');
const sevText = (c) => ({fail: 'FAIL', warn: 'WARN', pass: 'PASS', skip: 'SKIP'}[sev(c)] ?? '?');

/**
 * Director intent per scene, in brief order (H2 sections, minus the visual key lines). The
 * section runs to the next H2 or the end of the file — `(?![\s\S])`, because under the `m` flag
 * a bare `$` ends it at the first line break and kept only a section's first line.
 */
const intents = brief
  ? [...brief.matchAll(/^## ([^\n]+)\n([\s\S]*?)(?=\n## |\s*(?![\s\S]))/gm)].map((m) => ({
      head: m[1].trim(),
      lines: m[2].split('\n').map((l) => l.trim()).filter((l) => l && !/^(src|source|fit|focus|caption|zoom|sourceCorner|act):/.test(l)),
    }))
  : [];

const panelText = (vis) => {
  const p = [];
  if (vis.caption) p.push(`Caption: ${esc(vis.caption)}`);
  switch (vis.type) {
    case 'image':
      p.push(`Ảnh: <code>${esc(vis.src)}</code> · nguồn ${esc(vis.source ?? '—')} · fit ${esc(vis.fit ?? 'cover')}${vis.zoom ? ` · zoom ${num(vis.zoom)}` : ''}`);
      break;
    case 'whiteboard': {
      // the hand's board: every element in drawing order, with the beat it lands on (src/scenes/Whiteboard.tsx)
      const els = vis.elements ?? [];
      p.push(`Bảng vẽ tay · ${els.length} phần tử: ${els.map((e) => `${esc(e.kind)}${(e.at ?? 0) ? ` b${e.at + 1}` : ''}${e.text ? ` «${esc(String(e.text).replace(/\n/g, ' / '))}»` : e.who ? ` ${esc(e.who)}·${esc(e.mood ?? 'calm')}${e.pose && e.pose !== 'stand' ? `·${esc(e.pose)}` : ''}` : e.name ? ` ${esc(e.name)}` : e.src ? ` ${esc(String(e.src).split('/').pop())}` : ''}`).join(' · ')}`);
      if (vis._design === 'placeholder') p.push('CHƯA THIẾT KẾ — bảng còn là khung trống của scaffold');
      break;
    }
    case 'outro': p.push(`${esc(vis.brand)} · ${esc(vis.pill)} · ${esc(vis.line)}`); break;
    case 'movers': {
      for (const side of ['left', 'right']) {
        const col = vis[side];
        if (col) p.push(`${esc(col.title)}: ${(col.rows ?? []).map((r) => `${r.focus ? '◎' : ''}${esc(r.symbol)}${r.rs1m != null ? ` RS1M ${num(r.rs1m)}` : ''} ${r.changePercent >= 0 ? '+' : ''}${num(r.changePercent)}%${r.volumeVsSma20Percent != null ? ` (KL ${r.volumeVsSma20Percent >= 0 ? '+' : ''}${num(r.volumeVsSma20Percent)}% so SMA20)` : r.volumeRatio != null ? ` (KL ×${num(r.volumeRatio)})` : ''}`).join(' · ')}`);
      }
      // The Volume spike board lights the names reviewed next on its emphasis beat (◎ above; user 2026-10-06).
      for (const e of vis.emphasis ?? []) p.push(`beat ${e.beat + 1}: ${esc(e.set)}${e.dim ? ' (dòng khác mờ)' : ''}${e.label ? ` — «${esc(e.label)}»` : ''}`);
      break;
    }
    case 'board': {
      // market-review's filter table (FilterBoard.tsx): ◎ = a name the reel reviews next (focus, lit on its beat).
      p.push(`Cột: ${(vis.columns ?? []).map(esc).join(' · ')}`);
      // One page per filter (the weekly's watchlist, 2026-10-25): a line per page, the beat it turns on.
      if (vis.groups?.length) {
        for (const g of vis.groups) p.push(`beat ${g.beat + 1} · ${esc(g.label)} · ${num(g.count)} mã${g.count > g.rows.length ? ` (in ${g.rows.length} mã RS 1M cao nhất)` : ''}: ${g.rows.map((r) => `${esc(r.symbol)} ${num(r.rs1m)}${r.weekChangePercent != null ? ` ${r.weekChangePercent >= 0 ? '+' : ''}${num(r.weekChangePercent)}%` : ''}`).join(' · ')}`);
        break;
      }
      // A row is a ticker (rs, uptrend, the weekly's Momentum boards — % of the day or of the week) or, on the weekly's
      // sector board (mode 'sector'), an ICB group with a name and no ticker.
      p.push((vis.rows ?? []).map((r) => {
        const ch = r.changePercent ?? r.weekChangePercent;
        return `${r.focus ? '◎' : ''}${esc(r.name ?? r.symbol)}${r.rs1m != null ? ` RS1M ${num(r.rs1m)}` : ''}${ch != null ? ` ${ch >= 0 ? '+' : ''}${num(ch)}%${r.changePercent == null ? ' tuần' : ''}` : ''}`;
      }).join(' · '));
      for (const e of vis.emphasis ?? []) p.push(`beat ${e.beat + 1}: ${esc(e.set)}${e.dim ? ' (dòng khác mờ)' : ''}${e.label ? ` — «${esc(e.label)}»` : ''}`);
      break;
    }
    case 'lines': {
      const last = (pane) => pane?.points?.[pane.points.length - 1];
      const first = (pane) => pane?.points?.[0];
      for (const pane of [vis.top, vis.bottom]) {
        if (!pane) continue;
        p.push(`${esc(pane.label)}: ${pane.points.length} phiên, ${esc(first(pane)?.[0])} ${num(first(pane)?.[1])} → ${esc(last(pane)?.[0])} ${num(last(pane)?.[1])}${pane.unit === 'percent' ? '%' : ''}`);
      }
      for (const e of vis.events ?? []) p.push(`mốc ${esc(e.t)}: ${esc(e.label ?? '')}`);
      break;
    }
    // stock-video's drawn panels (2026-12-02): what each beat lights, every printed string as the panel prints it.
    case 'wyckoff':
      for (const m of vis.now ?? []) p.push(`beat ${m.beat + 1} · ${esc(m.tfLabel)}: ${esc(m.label)}`);
      for (const e of vis.emphasis ?? []) p.push(`beat ${e.beat + 1}: sáng ${esc(e.part)}${e.until != null ? ` tới beat ${e.until + 1}` : ''}`);
      break;
    case 'football':
      p.push(`${esc(vis.price?.label)} · ${esc(vis.price?.text)} · ${esc(vis.unit)}`);
      for (const r of vis.rows ?? []) p.push(`beat ${r.beat + 1} · ${esc(r.label)}${r.weight ? ` (${esc(r.weight)})` : ''}: ${r.loText === r.hiText ? esc(r.loText) : `${esc(r.loText)}–${esc(r.hiText)}`}${r.baseText ? ` · cơ sở ${esc(r.baseText)}` : ''}`);
      if (vis.blend) p.push(`beat ${vis.blend.beat + 1} · ${esc(vis.blend.label)}: ${esc(vis.blend.loText)}–${esc(vis.blend.hiText)}`);
      break;
    case 'waterfall':
      p.push(`${(vis.steps ?? []).map((st) => `${esc(st.label)} ${esc(st.text)}${st.note ? ` (${esc(st.note)})` : ''}`).join(' → ')} · ${esc(vis.unit)}`);
      break;
    default: break;
  }
  return p;
};

// ------------------------------------------------------------------ scenes

// A trading-system part opens on `<name>-intro` (the last part adds `-recap`): scripts/system/intro.mjs writes them from
// series.json, so they have no brief section, and counting them put every intent one scene late (14/10).
const fromSeries = new Set(['intro', 'recap']);
const briefAt = [];
for (let k = 0, i = 0; i < reel.scenes.length; i++) briefAt.push(fromSeries.has(reel.scenes[i].role) ? -1 : k++);

const sceneHtml = reel.scenes.map((s, i) => {
  const vis = s.visual ?? {};
  const note = notes[s.id];
  const [lvlText, lvlClass] = LEVEL[note?.level] ?? [null, null];
  const intent = briefAt[i] >= 0 ? intents[briefAt[i]]?.lines ?? [] : [];
  const panel = panelText(vis);
  const ann = (vis.annotations ?? []).map((a) => `${esc(a.kind)} · beat ${(a.beat ?? 0) + 1}${a.label || a.text ? ` · ${esc(a.label ?? a.text)}` : ''}`);
  const unsup = (reel.unsupported ?? []).find((u) => u.id === s.id);
  const f = frames[i];
  const shown = f.stills.filter((st) => existsSync(resolve(STILLS, st.file)));
  const cam = (vis.type === 'image' && Array.isArray(vis.shots) ? vis.shots : []).map((sh) => `beat ${(sh.beat ?? 0) + 1} · ${shotSize(sh.zoom)} ×${num(sh.zoom)} quanh (${num(sh.x)}; ${num(sh.y)}) · ${esc(sh.move ?? 'push_in')}${sh.cut ? ' · cắt thẳng' : ''}`);
  return `
<article class="scene" id="${esc(s.id)}">
  <figure class="still">${shown.length
    ? shown.map((st) => `<div class="shot">${shown.length > 1 ? `<span class="shot-k">beat ${st.beat + 1}</span>` : ''}<img src="stills/${esc(st.file)}" alt="Khung hình scene ${i + 1}, beat ${st.beat + 1}: ${esc(s.eyebrow)}" width="540" height="960" loading="lazy"></div>`).join('')
    : `<div class="nostill">chưa có khung hình</div>`}</figure>
  <div class="body">
    <header class="scene-head">
      <span class="idx">${String(i + 1).padStart(2, '0')}</span>
      <h2>${esc(s.eyebrow || s.id)}</h2>
      ${lvlText ? `<span class="verdict ${lvlClass}">${lvlText}</span>` : ''}
    </header>
    <p class="meta"><code>${esc(s.id)}</code> · ${esc(roleOf(s))} · panel <b>${esc(vis.type)}</b> · act ${esc(s.act)} · từ ${mmss(f.start)} · ~${num(s.duration)}s · ${words(s.narration)} từ${s.audio ? '' : ' · <b>chưa có giọng</b>'}</p>
    <div class="beats">
      ${s.beats.map((b, k) => `<div class="beat"><span class="beat-k">beat ${k + 1}${b.atSentence != null ? ` · câu ${b.atSentence + 1}` : ''}</span><div class="l1">${esc(b.line1)}</div>${b.line2 ? `<div class="l2" style="color:${ACCENT[b.accent ?? 'gold'] ?? ACCENT.gold}">${esc(b.line2)}</div>` : ''}</div>`).join('')}
    </div>
    <blockquote class="narration">${esc(s.narration)}</blockquote>
    ${roleSpec(R, roleOf(s)) ? `<div class="kv"><span class="k">Vai · ${esc(roleOf(s))}</span><p class="intent">${esc(roleSpec(R, roleOf(s)).job)}</p></div>` : ''}
    ${panel.length ? `<div class="kv"><span class="k">Panel</span><ul>${panel.map((p) => `<li>${p}</li>`).join('')}</ul></div>` : ''}
    ${cam.length ? `<div class="kv"><span class="k">Máy quay (shot)</span><ul>${cam.map((p) => `<li>${p}</li>`).join('')}</ul></div>` : ''}
    ${ann.length ? `<div class="kv"><span class="k">Mark trên ảnh</span><ul>${ann.map((p) => `<li>${p}</li>`).join('')}</ul></div>` : ''}
    ${intent.length ? `<div class="kv"><span class="k">Ý đồ trong brief</span><p class="intent">${esc(intent.join(' '))}</p></div>` : ''}
    ${unsup ? `<div class="note warn"><span class="k">Người viết báo: fact pack không đỡ được</span><p>${esc(unsup.why)}</p></div>` : ''}
    ${note ? `<div class="review ${lvlClass ?? 'pass'}"><p class="review-title">${esc(note.title ?? '')}</p><ul>${(note.notes ?? []).map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
  </div>
</article>`;
}).join('\n');

// ------------------------------------------------------------------ data anchors

const anchors = [];
if (facts) {
  const d = facts.daily;
  if (d?.latest) anchors.push(['Phiên cuối trong feed ngày', `${esc(d.latest.date)} · ${num(d.latest.closeExact ?? d.latest.close)} (${d.latest.changePercent >= 0 ? '+' : ''}${num(d.latest.changePercent)}%)`, `daily.latest${d.droppedIntraday ? ' · phiên đang chạy bị loại' : ''}`]);
  if (d?.ytd) anchors.push([`Biên ${d.ytd.year}`, `${num(d.ytd.low?.value)} (${esc(d.ytd.low?.date)}) – ${num(d.ytd.high?.value)} (${esc(d.ytd.high?.date)}) · rộng ${num(d.ytd.widthPercent)}% · vị trí ${num(d.ytd.positionPercent)}%`, 'daily.ytd']);
  for (const [i, p] of (facts.peaks ?? []).entries()) {
    const hl = p.drawdown?.highToLow;
    anchors.push([`Đỉnh tháng ${esc(p.month)}`, `cao ${num(hl?.highExact ?? p.high)} · đóng cửa tháng ${num(p.close)}${hl ? ` · rơi về ${num(hl.lowExact ?? hl.low)} (${esc(hl.lowMonth)}, ${num(hl.percentExact ?? hl.percent)}%)` : ''}`, `peaks[${i}]`]);
  }
  for (const [i, t] of (facts.troughs ?? []).entries()) anchors.push([`Đáy tháng ${esc(t.month)}`, `thấp ${num(t.low)} · đóng cửa tháng ${num(t.close)}`, `troughs[${i}]`]);
  const yrs = Array.isArray(facts.years) ? facts.years.slice(-4) : [];
  if (yrs.length) anchors.push([yrs.map((y) => esc(y.year)).join(' · '), `cao ${yrs.map((y) => num(y.high)).join(' · ')}`, 'years[]']);
  const vol = d?.volume;
  if (vol?.maxMonth) anchors.push(['Khối lượng tháng (tr cp/phiên)', `${esc(vol.maxMonth.month)} ${num(vol.maxMonth.avgM)} · ${esc(vol.minMonth?.month)} ${num(vol.minMonth?.avgM)} · ${esc(vol.latestMonth?.month)} ${num(vol.latestMonth?.avgM)}${vol.latestMonth?.sessions ? ` (${vol.latestMonth.sessions} phiên)` : ''}`, 'daily.volume']);
  // A fact pack may carry its own rows for this table (market-review's does): [{label, value, path}].
  for (const a of Array.isArray(facts.anchors) ? facts.anchors : []) anchors.push([esc(a.label), esc(a.value), esc(a.path)]);
  const sig = facts.terminal?.signals?.latest;
  if (sig && typeof sig === 'object') anchors.push(['Tín hiệu terminal mới nhất', Object.entries(sig).filter(([, x]) => ['string', 'number', 'boolean'].includes(typeof x)).map(([k, x]) => `${esc(k)} ${num(x)}`).join(' · '), 'terminal.signals.latest']);
}

// ------------------------------------------------------------------ page

const total = reel.scenes.reduce((a, s) => a + (s.duration ?? 0), 0);
const totalWords = reel.scenes.reduce((a, s) => a + words(s.narration), 0);
const imgSources = [...new Set(reel.scenes.filter((s) => s.visual?.type === 'image').map((s) => s.visual.source ?? '?'))];
const srcLabel = facts?.source?.label ?? seriesMeta?.source ?? (seriesMeta?.reconstructed ? 'chuỗi DỰNG LẠI' : '—');
const reconstructed = facts?.source?.reconstructed ?? seriesMeta?.reconstructed ?? false;
const voiced = reel.scenes.filter((s) => s.audio).length;
// Framing cadence (vox-director: change the picture every 3–5s): a photo counts its camera shots
// (one scene-long push-in without them); any other panel counts its beats, which rebuild it.
const framings = reel.scenes.reduce((a, s) => a + (s.visual?.type === 'image'
  ? (Array.isArray(s.visual.shots) && s.visual.shots.length ? s.visual.shots.length : 1)
  : s.beats.length), 0);
const cadence = framings ? total / framings : 0;
const verifyTile = !verify ? ['fail', 'không chạy được'] : nFail ? ['fail', `${nFail} lỗi · ${nWarn} cảnh báo`] : nWarn ? ['warn', `0 lỗi · ${nWarn} cảnh báo`] : ['pass', '0 lỗi · 0 cảnh báo'];
const factsC = check('facts'), styleC = check('style');
const nextStep = nFail ? 'Sửa lỗi verify trước — chưa duyệt được' : reel.status === 'reviewed' ? 'Đã duyệt: lồng tiếng và render' : voiced === reel.scenes.length ? 'Duyệt → npm run approve → render' : voiced ? `Duyệt → thu ${reel.scenes.length - voiced} scene chưa có giọng (--force --only) → render` : 'Duyệt → npm run approve → lồng tiếng → render';
// The director's conclusions: {tag, level, text} rows, or plain strings (the weekly's notes.json, 2026-10-06, rendered ten
// empty bullets) — a string is its text, level pass, no tag.
const conclusion = (Array.isArray(notes._conclusion) ? notes._conclusion : [])
  .map((c) => (typeof c === 'string' ? {text: c, level: 'pass'} : c))
  .filter((c) => c && typeof c === 'object');
const summary = notes._summary
  ?? 'Đây là điểm dừng duy nhất trước khi lồng tiếng và render. Đọc lời từng scene thành tiếng như người xem sẽ nghe, nhìn khung hình, đọc phần "fact pack không đỡ được", rồi trả lời: duyệt · sửa scene nào, đổi gì · bỏ.';
const now = new Date();
// A rendered preview to watch on the page, published beside the stills. A file under the out folder is embedded as it
// is; the full render (anywhere in the repo, e.g. out/review/daily-<edition>.mp4 — 40 MB at 1080×1920) or any file
// above the artifact's 15 MB per-file limit becomes a 540×960 preview at <out>/video/<name>.mp4 first. An up-to-date
// preview is reused, so republishing does not re-encode.
// Link lines at the top of the page (--link="Label|https://…", several comma-separated; a label may hold commas): a stock edition's page points at the
// pipeline review (user 2026-12-01: "all the change and the skill be update to its artifact to review"). https only.
const LINKS = [...String(opt('link') ?? '').matchAll(/\s*,?\s*([^|]+?)\s*\|\s*(https:\/\/[^\s,"'<>]+)/g)].map((m) => ({label: m[1].trim(), url: m[2]}));
if (opt('link') && !LINKS.length) console.warn(`--link=${opt('link')}: expected "Label|https://…" — no link added`);
const VIDEO_MAX = 15e6;
const relOut = (p) => relative(OUT, p).split('\\').join('/');
const preview = (src) => {
  let dst = resolve(OUT, 'video', basename(src));
  if (dst === src) dst = resolve(OUT, 'video', basename(src).replace(/\.mp4$/i, '') + '-preview.mp4');
  if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs && statSync(dst).size <= VIDEO_MAX) return relOut(dst);
  mkdirSync(dirname(dst), {recursive: true});
  for (const crf of [28, 31, 34, 37]) {
    process.stdout.write(`video ${relative(ROOT, src)} → ${relative(ROOT, dst)} (540×960, crf ${crf}) … `);
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-vf', 'scale=540:-2', '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', dst], {encoding: 'utf8'});
    if (r.status !== 0) {
      console.log('FAIL');
      console.warn(`ffmpeg: ${r.error?.message ?? (r.stderr || r.stdout).trim()} — page built without the video`);
      return null;
    }
    const mb = statSync(dst).size / 1e6;
    console.log(`${mb.toFixed(1)} MB`);
    if (statSync(dst).size <= VIDEO_MAX) return relOut(dst);
  }
  console.warn(`${relative(ROOT, dst)} is still above 15 MB at crf 37 — page built without the video`);
  return null;
};
// Files published beside the page and linked at its top (--attach=a.pdf,b.pdf — stock-video's fundamental PDF): copied
// into <out>/files/ so the artifact carries them; one above the artifact's 15 MB per-file limit is left out with a warning.
const ATTACH = String(opt('attach') ?? '').split(',').map((x) => x.trim()).filter(Boolean).flatMap((a) => {
  const src = resolve(ROOT, a);
  if (!existsSync(src) || !statSync(src).isFile()) { console.warn(`--attach=${a}: no such file — skipped`); return []; }
  if (statSync(src).size > VIDEO_MAX) { console.warn(`--attach=${a}: ${(statSync(src).size / 1e6).toFixed(1)} MB is above the 15 MB per-file limit — skipped`); return []; }
  const dst = resolve(OUT, 'files', basename(src));
  mkdirSync(dirname(dst), {recursive: true});
  writeFileSync(dst, readFileSync(src));
  return [{rel: relOut(dst), name: basename(src), mb: statSync(src).size / 1e6}];
});
const VIDEO = (() => {
  const v = opt('video');
  if (!v) return null;
  const src = [resolve(OUT, v), resolve(ROOT, v)].find((p) => existsSync(p) && statSync(p).isFile());
  if (!src) { console.warn(`--video=${v}: no such file under ${relative(ROOT, OUT)} or the repo — page built without it`); return null; }
  if (!src.startsWith(ROOT + '/')) { console.warn(`--video=${v}: outside the repo — page built without it`); return null; }
  return src.startsWith(OUT + '/') && statSync(src).size <= VIDEO_MAX ? relOut(src) : preview(src);
})();
// The previous daily edition's own artifact (content/review/artifacts.json), linked from the top of the page.
const PREV = EDITION ? previousArtifact('daily', EDITION) : null;
const editionDmy = EDITION ? `${dmOf(EDITION)}/${EDITION.slice(0, 4)}` : null;
// A part of the trading-system series (its composition id in content/system/series.json `parts`) is titled by its place
// in the chain, on the tab and in the claude.ai gallery, which lists an artifact by its page's <title> (user 2026-10-12:
// "also update the title part of each artifact to easy visual"): "Minervini · Phần <n> · <short>", and the opener, part 0,
// named, not numbered: "Minervini · Mở đầu · <concept>". "Duyệt reel M8Timing" named neither the series nor the part (the
// ids kept their old numbers when the chain was reordered on 11/10). The h1 reads the same. Every other reel keeps its title.
const PART = EDITION ? null : seriesPart(id);
// the paper (whiteboard) edition's pages carry their own prefix in the gallery, so the two chains never read as one page
const partTitle = PART ? `${String(PART._series ?? '').includes('whiteboard') ? 'Bảng trắng' : 'Minervini'} · ${PART.n === 0 ? `Mở đầu · ${PART.concept}` : `Phần ${PART.n} · ${PART.short ?? PART.concept}`}` : null;

// "Soi thêm mã" (user 2026-10-05: "edit for me i can choose and fill the symbol on the artifact to review beside existed
// symbol on 3 filter"): on a market-review reel the page lets its owner type extra tickers. They are saved in the
// artifact's own db (doc requests/<edition>: {edition, symbols, done, updatedAt}) — the page is published with
// capabilities {db: {}, user: {}} — and the director reads them back with ArtifactData on the next run, writes
// content/review/requests/<edition>.json, and the reel gets one `pick` scene per ticker after the filter leaders.
// Since 2026-10-10 the input works without the db too (outside claude.ai, a slow or null runtime, a read-only viewer):
// the names stay in the browser's localStorage and the box shows the line to send Claude (picksScript below).
const picksEdition = reel.rules && facts?.screener?.leaders ? (facts.session?.date ?? reel.edition ?? null) : null;
// The names the reel reviews itself: the pack's leaders, when the reel has `leader` scenes (the weekly has none since
// 2026-10-09 — it reviews only the names typed here, while a 6/10 pack still lists MSB and DGW).
const picksLeaders = reel.scenes.some((s) => roleOf(s) === 'leader');
const picksTaken = picksEdition && picksLeaders ? (facts.screener.leaders.top ?? []).map((x) => x.symbol) : [];
// No screener in this edition (facts.mjs --no-screener: the terminal did not answer, 2026-10-09): the box still takes
// tickers — they are reviewed once the terminal answers — but it lists no filter and claims no review.
const picksDown = picksEdition ? facts.screener.unavailable ?? null : null;
const picksMax = requestMax(R, reel.format);
const picksUni = picksEdition ? (readJson(`.review-cache/${picksEdition}-universe.json`)?.stocks ?? []) : [];
const picksValid = picksUni.map((x) => x.symbol).filter((sym) => /^[A-Z0-9]{3}$/.test(sym)).sort();
// Every stock in at least rules.screener.requested.listMinFilters of the three saved filters (user 2026-10-05: "If have
// better 2 symbols, display all of it so can i select it to review by inputing the text", then "Option 2, listing it existed
// on what filter for me"), each row naming its filters; the full members come from the session's snapshot (the pack keeps
// only the top rows). Most filters first, then RS 1M; the reel's own reviews are tagged.
// A format with its own saved-filter scenes (the weekly's Momentum breakout/breakdown, 2026-10-06) lists THOSE, every
// name in at least one; its requests live under their own key, `<date>-weekly` (lib/requested.mjs requestKey, requestPool).
const picksRow = new Map(picksUni.map((x) => [x.symbol, x]));
const picksSnap = picksEdition ? readJson(`content/review/snapshots/${picksEdition}.json`) ?? {} : {};
const picksMembers = picksSnap.members ?? {};
const picksKey = picksEdition ? requestKey(reel.format, picksEdition) : null;
const {own: picksOwn, scenes: picksScenes, min: picksMin, pool: picksPool} = requestPool({R, format: reel.format, members: picksMembers, picks: picksSnap.picks ?? {}, filters: picksSnap.filters ?? {}, rows: picksRow, taken: picksTaken});
const picksAllTag = picksScenes.length === 3 ? 'cả ba' : picksScenes.length === 2 ? 'cả hai' : null;
const picksIntro = picksOwn
  ? `Các mã có mặt ở ${picksMin <= 1 ? `bộ lọc ${picksScenes.map((s) => esc(s.label)).join(' hoặc ')}` : `từ ${picksMin} trong ${picksScenes.length} bộ lọc ${picksScenes.map((s) => esc(s.label)).join(', ')}`} của phiên`
  : `Các mã có mặt ở từ ${picksMin} trong ${picksScenes.length || 3} bộ lọc của phiên`;
// The daily reviews on its own only the names in all three filters from rules.formats.daily.leaders.since on (user
// 2026-10-06: "All 3 filters only"); a name in two filters gets a scene only when it is typed here.
const picksRule = R.formats?.[reel.format]?.leaders;
const picksAllThree = !!(picksEdition && picksRule?.from && !(picksRule.since && picksEdition < picksRule.since));
/** A Vietnamese list: "A và B", "A, B, C và D" (the daily reviews up to four names since 2026-10-06). */
const viList = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} và ${xs[xs.length - 1]}`);
const picksAuto = picksAllThree
  ? (picksTaken.length ? `reel tự soi các mã có mặt ở cả ba bộ lọc: ${esc(viList(picksTaken))}; mã ở hai bộ lọc chỉ có scene khi được gõ vào đây` : 'hôm nay không mã nào có mặt ở cả ba bộ lọc nên reel không tự soi mã nào; mã ở hai bộ lọc chỉ có scene khi được gõ vào đây')
  : `reel đã soi ${picksTaken.length ? esc(viList(picksTaken)) : 'các mã đầu bảng'}`;
// The daily SUGGESTS and reviews nothing by rule from rules.formats.daily.leaders.suggestOnly.since on (user 2026-11-09:
// "Not review any symbol, just suggest the symbol as the flow before and i will pick it to review"): facts.mjs carries the
// rule's names as screener.leaders.suggested[] with an empty top[] (byRule false). The box then opens the page (like the
// weekly's), lists the suggestions first with a «gợi ý» tag, and only the names picked here — or in chat — are reviewed.
const picksSuggested = picksEdition && reel.format !== 'weekly' && facts.screener.leaders.byRule === false && Array.isArray(facts.screener.leaders.suggested)
  ? facts.screener.leaders.suggested.map((x) => x.symbol)
  : null;
const fmtSigned = (n) => (n == null ? '—' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2).replace('.', ',')}%`);
// The weekly's box also lists each ranked ICB group's strongest stocks (pack sectors.groups[].top, the three the board
// prints on the group's row since 2026-10-09 — user: "With the scene 05 also listing 2-3 stock with this major
// ranking?"; before, `strongest` alone — director and trader-viewer review 2026-10-09: the box is the owner's main input
// there), tagged «top 3 · <group>» and listed after the Momentum names in the groups' rank order, strongest first, each
// name once; a name on a Momentum board keeps its filter tags and gains the group's. Only a pack with `sectors.ok` (the
// weekly) has them; elsewhere every row is the pool's own and the page is unchanged.
const picksStrong = picksEdition && facts?.sectors?.ok && Array.isArray(facts.sectors.groups)
  ? facts.sectors.groups
    .map((g) => ({g, top: (Array.isArray(g?.top) && g.top.length ? g.top : g?.strongest ? [g.strongest] : []).filter((t) => /^[A-Z0-9]{3}$/.test(t?.symbol ?? ''))}))
    .filter((x) => x.top.length)
  : [];
const picksTopOf = new Map(picksStrong.flatMap(({top}) => top.map((t) => [t.symbol, t])).reverse());
const picksGroupsOf = new Map();
for (const {g, top} of picksStrong) for (const t of top) picksGroupsOf.set(t.symbol, [...(picksGroupsOf.get(t.symbol) ?? []), g.short ?? g.name ?? g.code ?? '—']);
const picksTopN = facts?.sectors?.topPerGroup ?? 3;
const picksRows = [
  // Suggested names first, in the rule's order (the pool already leads with the names in all three filters by RS 1M; a
  // tie may order them differently) — then the rest of the pool as it was.
  ...(picksSuggested ?? []).map((sym) => picksPool.find((r) => r.sym === sym) ?? (({rs_1m: rs1m = null, price_change_pct: change = null} = picksRow.get(sym) ?? {}) => ({sym, filters: [], rs1m, change, reviewed: picksTaken.includes(sym)}))()).map((r) => ({...r, groups: picksGroupsOf.get(r.sym) ?? []})),
  ...picksPool.filter((r) => !(picksSuggested ?? []).includes(r.sym)).map((r) => ({...r, groups: picksGroupsOf.get(r.sym) ?? []})),
  ...[...picksGroupsOf].filter(([sym]) => !picksPool.some((r) => r.sym === sym)).map(([sym, groups]) => {
    const u = picksRow.get(sym) ?? {};
    const t = picksTopOf.get(sym) ?? {};
    return {sym, filters: [], groups, rs1m: u.rs_1m ?? t.rs1m ?? null, change: u.price_change_pct ?? t.changePercent ?? null, reviewed: picksTaken.includes(sym)};
  }),
];
// The pool's caption on a format whose box is the only way a name gets reviewed (the weekly): which names the table
// suggests. Its own line under the box (the box opens on the input, 2026-10-10), not in the instruction above it.
/** The table the pool's first rows come from, when it is one board of the reel (the weekly's watchlist since 2026-10-18). */
const picksOnBoardName = (() => {
  const spec = Object.values(R.formats?.[reel.format]?.screener?.scenes ?? {}).find((x) => x?.match === 'base' || x?.match === 'any');
  return spec ? esc(spec.board?.list ?? spec.photo ?? 'bảng') : null;
})();
const picksStrongCopy = picksStrong.length
  ? (picksPool.length
    ? ` Sau các mã của ${picksOnBoardName ?? 'các bảng bộ lọc'} là ${picksTopN} mã mạnh nhất (RS 1M) của từng nhóm ngành ICB đã xếp hạng — đúng các mã in trên bảng xếp hạng ngành, thẻ «top ${picksTopN} · ngành»; mã vừa ở bảng vừa trong top ngành mang cả hai thẻ.`
    : ` ${picksTopN} mã mạnh nhất (RS 1M) của từng nhóm ngành ICB đã xếp hạng — đúng các mã in trên bảng xếp hạng ngành, thẻ «top ${picksTopN} · ngành»${picksScenes.length ? `; tuần này ${picksScenes.map((s) => esc(s.label)).join(' và ')} không có mã nào` : ''}.`)
  : '';
// The weekly picks no name by filter value or rule (user 2026-10-09: "Remove the soi ma first, i will select the symbol to
// review with weekly not follow by the filter value and rule"): a reel of a format with its own filter scenes and no
// `leader` scene reviews only the names typed here, and the box says so. Every other reel keeps the copy below it.
const picksChosen = picksOwn && !picksLeaders;
// Where the typed names play (scaffold.mjs picksAfter): at the slot of the format's LAST saved-filter board, which is there
// even when this edition prints no board (9/10: neither Momentum filter had a name) — so right after the last board the
// reel shows, else after the sector ranking, else just before the VN-Index scenario.
const picksSpecs = R.formats?.[reel.format]?.screener?.scenes ?? {};
const picksBoardAt = [...reel.scenes].reverse().find((s) => picksSpecs[roleOf(s)]);
const picksListAt = reel.scenes.find((s) => roleOf(s) === 'picklist');
const picksAfter = picksListAt ? 'bảng «Mã đáng chú ý tuần sau»' : picksBoardAt ? `bảng ${esc(picksSpecs[roleOf(picksBoardAt)].photo ?? roleOf(picksBoardAt))}`
  : reel.scenes.some((s) => roleOf(s) === 'sectors' || s.visual?.mode === 'sector') ? 'bảng xếp hạng ngành'
    : 'các bảng, ngay trước kịch bản VN-Index';
// A board that takes the picks onto itself (`board.addRequested`, the weekly's watchlist — user 2026-10-18: "allow me to
// select the stock on this artifact to add directly to this table scene"): the copy says a pick lights up on it, and one
// it does not list is added to it.
const picksOnBoard = picksBoardAt && picksSpecs[roleOf(picksBoardAt)]?.board?.addRequested ? esc(picksSpecs[roleOf(picksBoardAt)].board.list ?? picksSpecs[roleOf(picksBoardAt)].photo ?? 'bảng') : null;
const picksCopy = picksSuggested
  ? `Bản phiên không tự soi mã nào nữa (người dùng 9/11): chỉ mã bạn chọn ở đây mới có scene «Soi mã». ${picksSuggested.length ? `Gợi ý: ${esc(viList(picksSuggested))} — các mã có mặt ở cả ba bộ lọc, theo RS 1M (đúng các mã luật cũ sẽ soi), thẻ «gợi ý» ở đầu bảng dưới.` : 'Hôm nay không mã nào có mặt ở cả ba bộ lọc nên không có gợi ý theo luật; bảng dưới là các mã ở hai bộ lọc.'} Bấm «Chọn» ở dòng mã (hoặc gõ mã rồi bấm Thêm — cả mã ngoài danh sách), tối đa ${picksMax} mã; mỗi mã một scene «Soi mã» ngay sau ${picksAfter}, bảng đó sáng các mã chọn và kết bằng lời mời. Chọn xong, nhắn Claude "tiếp".`
  : picksChosen
  ? (R.formats?.[reel.format]?.roles ?? []).includes('picklist')
    ? `Bấm «Chọn» ở dòng mã bên dưới (hoặc gõ mã rồi bấm Thêm) — tối đa ${picksMax} mã. Mỗi mã chọn là một dòng của bảng «Mã đáng chú ý tuần sau» (chip bộ lọc, giá theo dõi VƯỢT và giá lưu ý THỦNG)${picksOnBoard ? `; mã chưa có trên ${picksOnBoard} được THÊM vào cuối bảng đó (thẻ THÊM)` : ''}. Nút «Soi chart» ở mỗi mã đã chọn: bật = mã có scene soi chart riêng ngay sau ${picksAfter}, tắt = chỉ nằm trong bảng. Bản tuần chỉ soi những mã bạn chọn ở đây.`
    : `Bấm «Chọn» ở dòng mã bên dưới (hoặc gõ mã rồi bấm Thêm) — tối đa ${picksMax} mã, mỗi mã một scene «Soi mã» ngay sau ${picksAfter}.${picksOnBoard ? ` Mã chọn sáng lên trên ${picksOnBoard}; mã chưa có trên bảng được THÊM vào cuối bảng (thẻ THÊM).` : ''} Bản tuần chỉ soi những mã bạn chọn ở đây.`
  : `${picksIntro} (cột Bộ lọc ghi mã ở bộ lọc nào) — ${picksAuto}. Gõ mã muốn soi thêm (trong danh sách hoặc mã khác, tối đa ${picksMax} mã); mỗi mã thành một scene soi mã riêng, dựng như các scene soi mã đang có, đặt sau ${picksTaken.length ? esc(viList(picksTaken)) : picksAllThree ? 'các bảng bộ lọc' : 'các mã dẫn dắt'}. Gõ xong, nhắn Claude "soi thêm mã" (hoặc "tiếp").`;
const picksNote = picksSuggested && picksRows.length
  ? `<p class="meta pick-note">Bảng: ${picksSuggested.length ? `${picksSuggested.length} mã gợi ý ở đầu (thẻ «gợi ý»), rồi ` : ''}${picksOnBoardName ? `các mã của ${picksOnBoardName}, đúng thứ tự trên bảng` : 'các mã của các bộ lọc'} (cột Bộ lọc ghi mã ở bộ lọc nào). Gõ được cả mã ngoài danh sách.</p>`
  : picksChosen && picksRows.length
  ? `<p class="meta pick-note">Gợi ý:${picksPool.length ? (picksOnBoardName ? ` các mã của ${picksOnBoardName}, đúng thứ tự trên bảng (cột Bộ lọc ghi mã ở bộ lọc nào).` : ` các mã ở ${picksScenes.map((s) => esc(s.label)).join(' / ')} (cột Bộ lọc ghi mã ở bộ lọc nào).`) : ''}${picksStrongCopy} Gõ được cả mã ngoài danh sách.</p>`
  : '';
// "Mã cần cân nhắc · Soi thêm mã" (user 2026-10-10: "also include the section the stock must be consider provide for me a
// input to input the stock on the artifact"): the input first, visible from the first paint in every view — before 10/10 it
// stayed `hidden` until the page's db answered, so outside claude.ai (or with a slow or null runtime) there was no input.
// Then the names typed, the line to send Claude when the page cannot save them, and the pool.
const picksListed = (R.formats?.[reel.format]?.roles ?? []).includes('picklist');
// The picks list by type (user 2026-11-15: "With the bang danh sach ma, i want separate it like the scene 06 with 2 type: Cổ phiếu
// cơ bản, Cổ phiếu có sức mạnh giá tốt … i will design what symbol on its type later"): each chosen name wears a type button —
// a click moves it to the next type and the page saves `groups` ({<type key>: [names]}) in the doc; the buttons open on the
// pack's split (the user's, else the rule's provisional one: facts picklist.rows[].group).
const picksTypes = picksListed ? (R.formats?.[reel.format]?.picklist?.groups?.types ?? []) : [];
const picksGroupOf = Object.fromEntries((facts?.screener?.picklist?.rows ?? []).filter((r) => r.group).map((r) => [r.symbol, r.group]));
const picksTypeCopy = picksTypes.length > 1 ? ` Nút nhóm ở mỗi mã đã chọn (${picksTypes.map((t) => `«${esc(t.name)}»`).join(' / ')}): bấm để chuyển mã sang nhóm kia — bảng «${esc(R.formats?.[reel.format]?.picklist?.title ?? 'Mã đáng chú ý tuần sau')}» chia một trang cho mỗi nhóm, các scene soi chart đi theo thứ tự đó.${facts?.screener?.picklist?.groupsBy && facts.screener.picklist.groupsBy !== 'user' ? ` Chưa bấm thì nhóm đang TẠM xếp: mã bộ lọc ${esc(R.formats?.[reel.format]?.picklist?.groups?.default?.filter ?? '')} tìm ra ở «${esc(picksTypes.find((t) => t.key === R.formats?.[reel.format]?.picklist?.groups?.default?.in)?.name ?? '')}», còn lại ở «${esc(picksTypes.find((t) => t.key === R.formats?.[reel.format]?.picklist?.groups?.default?.out)?.name ?? '')}».` : ''}` : '';
const picksBlock = picksEdition ? `<section class="card picks" id="picks" data-edition="${esc(picksKey)}" data-session="${esc(picksEdition)}" data-max="${picksMax}" data-taken="${esc(picksTaken.join(','))}"${picksListed ? ' data-listed="1"' : ''}${picksTypes.length > 1 ? ` data-types="${esc(JSON.stringify(picksTypes.map((t) => ({key: t.key, label: t.name}))))}" data-groupof="${esc(JSON.stringify(picksGroupOf))}"` : ''}>
    <h3>Mã cần cân nhắc · Soi thêm mã</h3>
    <p class="sub">${picksDown ? `Terminal chưa trả lời (${esc(picksDown)}), nên bản này chưa có danh sách mã của các bộ lọc và reel chưa soi mã nào. Vẫn gõ được mã muốn soi (tối đa ${picksMax} mã): khi terminal trả lời, mỗi mã thành một scene soi mã riêng, đặt sau ${picksChosen ? picksAfter : 'các mã của ba bộ lọc'}. Gõ xong, nhắn Claude "soi thêm mã" (hoặc "tiếp").` : `${picksCopy}${picksTypeCopy}${picksChosen ? '' : picksStrongCopy}`}</p>
    <form id="pick-form" class="pick-form" autocomplete="off">
      <input id="pick-input" maxlength="3" placeholder="VD: PVT" aria-label="Mã cổ phiếu muốn soi thêm" spellcheck="false" autocapitalize="characters">
      <button type="submit">Thêm</button>
    </form>
    <ul id="pick-list" class="pick-list"></ul>
    <p id="pick-status" class="meta" aria-live="polite">Chưa có mã nào.</p>
    <p id="pick-ask" class="pick-ask" hidden><span>Nhắn Claude:</span> <code id="pick-ask-text"></code> <button type="button" id="pick-copy">Sao chép</button></p>
    ${picksNote}${picksRows.length ? `<table class="pick-pool">
      <thead><tr><th>Mã</th><th>${picksStrong.length ? 'Bộ lọc · ngành' : 'Bộ lọc'}</th><th class="num">RS 1M</th><th class="num">% phiên</th><th>Chọn</th></tr></thead>
      <tbody>${picksRows.map((r) => `<tr data-sym="${esc(r.sym)}"${r.reviewed ? ' class="reviewed"' : ''}><td class="sym">${esc(r.sym)}</td><td class="pick-filters">${picksSuggested?.includes(r.sym) ? '<span class="pick-suggest">gợi ý</span>' : ''}${r.filters.map((f) => `<span class="pick-filter">${esc(f)}</span>`).join('')}${picksAllTag && r.filters.length === picksScenes.length ? `<span class="pick-all">${picksAllTag}</span>` : ''}${r.groups.map((n) => `<span class="pick-filter">top ${picksTopN} · ${esc(n)}</span>`).join('')}</td><td class="num">${r.rs1m ?? '—'}</td><td class="num ${r.change >= 0 ? 'up' : 'down'}">${esc(fmtSigned(r.change))}</td><td>${r.reviewed ? '<span class="pick-tag">đã soi</span>' : `<button type="button" class="pick-toggle" data-sym="${esc(r.sym)}" aria-pressed="false" aria-label="Chọn ${esc(r.sym)} để soi">Chọn</button>`}</td></tr>`).join('')}</tbody>
    </table>` : ''}
    <script type="application/json" id="pick-valid">${JSON.stringify(picksValid)}</script>
  </section>` : '';
// The box works in every view. A name is on screen the moment it is typed; then, when the page's db answered AND the
// viewer may write (user.can('data.write') not false, no refused write), it goes to the doc requests/<edition> exactly as
// before ({edition, symbols, done, updatedAt} — the director reads it with ArtifactData). Otherwise — no runtime (outside
// claude.ai, a preview), a null or slow db, a read-only viewer, a refused or failed write — the list stays in this
// browser's localStorage (key per edition) and the box shows the line to send Claude, with a copy button. Names typed
// before the db answered join the doc once its first snapshot arrives (union, at most data-max) and leave localStorage;
// that is the only write the page makes without a click, and only when the doc lacks one of them.
const picksScript = picksEdition ? `<script>
(async function () {
  var box = document.getElementById('picks');
  if (!box) return;
  var edition = box.dataset.edition, max = Number(box.dataset.max) || 3;
  var taken = box.dataset.taken ? box.dataset.taken.split(',') : [];
  var valid = new Set(JSON.parse((document.getElementById('pick-valid') || {}).textContent || '[]'));
  var form = document.getElementById('pick-form'), input = document.getElementById('pick-input'), add = form.querySelector('button');
  var list = document.getElementById('pick-list'), status = document.getElementById('pick-status');
  var ask = document.getElementById('pick-ask'), askText = document.getElementById('pick-ask-text'), copy = document.getElementById('pick-copy');
  // The pool's «Chọn» buttons (2026-10-18): a click picks or drops that row's name, the same path as typing it.
  var toggles = Array.prototype.slice.call(box.querySelectorAll('.pick-toggle'));
  var KEY = 'chungvit.picks.' + edition;
  // symbols: the names on screen. canWrite: they mirror the doc. Else: the doc's names (read-only view) + mine (this browser).
  var symbols = [], done = [], docSyms = [], mine = [], canWrite = false, busy = false, want = null, ref = null;
  // The picks list (2026-10-18): \`review\` = the names with a chart scene of their own; null = all of them.
  var listed = box.dataset.listed === '1', review = null;
  // The picks list by type (2026-11-15): the types and each name's type; a click on a name's type button moves it on.
  var types = [], groupOf = {}, docGroups = false, groupsTouched = false;
  try { types = JSON.parse(box.dataset.types || '[]'); groupOf = JSON.parse(box.dataset.groupof || '{}'); } catch (e) { types = []; groupOf = {}; }
  function typeOf(sym) { var k = groupOf[sym]; return types.some(function (t) { return t.key === k; }) ? k : (types[0] && types[0].key); }
  function charted(sym) { return !review || review.indexOf(sym) >= 0; }
  function isTicker(t) { return typeof t === 'string' && /^[A-Z0-9]{3}$/.test(t); }
  function union(a, b) { var out = []; a.concat(b).forEach(function (t) { if (isTicker(t) && out.indexOf(t) < 0) out.push(t); }); return out.slice(0, max); }
  function loadMine() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? union(v, []) : []; } catch (e) { return []; } }
  function keepMine() { try { if (mine.length) localStorage.setItem(KEY, JSON.stringify(mine)); else localStorage.removeItem(KEY); } catch (e) {} }
  function say(t) { status.textContent = t; }
  function idle() {
    if (!symbols.length) return 'Chưa có mã nào.';
    if (canWrite) return 'Đã lưu trên trang. Nhắn Claude "soi thêm mã" (hoặc "tiếp") để thêm scene.';
    return mine.length ? 'Đã giữ trên máy này — nhắn Claude dòng dưới để thêm scene.' : 'Danh sách mã soi thêm.';
  }
  function render() {
    if (!canWrite) symbols = union(docSyms, mine);
    list.replaceChildren.apply(list, symbols.map(function (sym) {
      var li = document.createElement('li');
      li.className = 'pick-chip' + (done.indexOf(sym) >= 0 ? ' done' : '');
      var b = document.createElement('b'); b.textContent = sym; li.appendChild(b);
      var st = document.createElement('span'); st.textContent = done.indexOf(sym) >= 0 ? 'đã có scene' : 'chờ soi'; li.appendChild(st);
      if (listed) {
        var on = charted(sym), c = document.createElement('button');
        c.type = 'button'; c.className = 'pick-soi'; c.textContent = on ? 'Soi chart' : 'Chỉ trong bảng';
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
        c.setAttribute('aria-label', (on ? 'Bỏ scene soi chart của ' : 'Thêm scene soi chart cho ') + sym);
        c.disabled = !canWrite;
        c.addEventListener('click', function () { flip(sym); });
        li.appendChild(c);
      }
      if (types.length > 1) {
        var tk = typeOf(sym), tt = types.filter(function (x) { return x.key === tk; })[0] || types[0], g = document.createElement('button');
        g.type = 'button'; g.className = 'pick-type'; g.textContent = tt.label;
        g.setAttribute('aria-label', 'Nhóm của ' + sym + ': ' + tt.label + ' — bấm để chuyển sang nhóm kia');
        g.disabled = !canWrite;
        g.addEventListener('click', function () { cycle(sym); });
        li.appendChild(g);
      }
      if (canWrite || mine.indexOf(sym) >= 0) {
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Bỏ ' + sym);
        x.addEventListener('click', function () { drop(sym); });
        li.appendChild(x);
      }
      return li;
    }));
    input.disabled = add.disabled = symbols.length >= max;
    toggles.forEach(function (t) {
      var sym = t.dataset.sym, on = symbols.indexOf(sym) >= 0, row = t.closest('tr');
      t.textContent = on ? '✓ Đã chọn' : 'Chọn';
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
      t.setAttribute('aria-label', (on ? 'Bỏ chọn ' : 'Chọn ') + sym);
      t.disabled = on ? !canWrite && mine.indexOf(sym) < 0 : symbols.length >= max;
      if (row) row.classList.toggle('picked', on);
    });
    askText.textContent = 'soi thêm mã ' + symbols.join(', ');
    ask.hidden = canWrite || !symbols.length;
  }
  // The local fallback for the rest of the visit: every name on screen stays in this browser, the line to Claude shows.
  function local(why) {
    mine = union(mine, symbols); canWrite = false; keepMine(); render();
    say(why + ' — danh sách giữ trên máy này; nhắn Claude dòng dưới.');
  }
  async function put(next) {
    var body = {edition: edition, symbols: next, done: done.filter(function (t) { return next.indexOf(t) >= 0; }), updatedAt: new Date().toISOString()};
    if (review) body.review = review.filter(function (t) { return next.indexOf(t) >= 0; });
    if (types.length > 1 && (groupsTouched || docGroups)) {
      var gs = {};
      types.forEach(function (t) { gs[t.key] = []; });
      next.forEach(function (t) { var k = typeOf(t); (gs[k] = gs[k] || []).push(t); });
      body.groups = gs;
    }
    try { await ref.set(body); }
    catch (e) {
      if (!e || e.code !== 'unavailable') throw e;
      await new Promise(function (r) { setTimeout(r, 400 + Math.random() * 800); });
      await ref.set(body);
    }
  }
  async function save(next) {
    want = next.slice();
    if (busy || !ref) return;
    busy = true; say('Đang lưu…');
    try {
      while (want) { var w = want; want = null; await put(w); }
      busy = false;
      if (mine.length) { mine = []; keepMine(); }
      say(idle());
    } catch (e) {
      busy = false; want = null;
      if (e && (e.code === 'invalid_argument' || e.code === 'transform_error')) local('Trang này chỉ xem');
      else local('Chưa lưu được lên trang (' + ((e && e.code) || 'lỗi') + ')');
    }
  }
  function cycle(sym) {
    if (!canWrite || types.length < 2) return;
    var i = 0;
    types.forEach(function (t, k) { if (t.key === typeOf(sym)) i = k; });
    groupOf[sym] = types[(i + 1) % types.length].key; groupsTouched = true;
    render(); save(symbols);
  }
  function flip(sym) {
    if (!canWrite) return;
    var cur = review ? review.slice() : symbols.slice();
    review = cur.indexOf(sym) >= 0 ? cur.filter(function (t) { return t !== sym; }) : cur.concat([sym]);
    render(); save(symbols);
  }
  function drop(sym) {
    if (review) review = review.filter(function (t) { return t !== sym; });
    if (canWrite) { symbols = symbols.filter(function (t) { return t !== sym; }); render(); save(symbols); return; }
    mine = mine.filter(function (t) { return t !== sym; }); keepMine(); render(); say(idle());
  }
  function addSym(sym, typed) {
    if (!/^[A-Z0-9]{3}$/.test(sym)) return say('Mã gồm 3 ký tự, ví dụ FPT.');
    if (valid.size && !valid.has(sym)) return say(sym + ' không có trong danh sách mã của phiên ' + (box.dataset.session || edition) + '.');
    if (taken.indexOf(sym) >= 0) return say(sym + ' ${picksOwn ? 'đã có scene soi mã.' : 'đã có scene soi mã từ ba bộ lọc.'}');
    if (symbols.indexOf(sym) >= 0) return say(sym + ' đã có trong danh sách.');
    if (symbols.length >= max) return say('Tối đa ' + max + ' mã.');
    if (typed) input.value = '';
    if (review) review = review.concat([sym]);
    if (canWrite) { symbols = symbols.concat([sym]); render(); save(symbols); return; }
    mine = union(mine, [sym]); keepMine(); render(); say(idle());
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    addSym(input.value.trim().toUpperCase(), true);
  });
  toggles.forEach(function (t) {
    t.addEventListener('click', function () {
      var sym = t.dataset.sym;
      if (symbols.indexOf(sym) >= 0) drop(sym); else addSym(sym, false);
    });
  });
  copy.addEventListener('click', function () {
    var text = askText.textContent;
    function pick() {
      var ok = false;
      try { var r = document.createRange(); r.selectNodeContents(askText); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); } catch (e) {}
      say(ok ? 'Đã sao chép — dán vào khung chat với Claude.' : 'Đã chọn dòng — nhấn ⌘C hoặc Ctrl+C để sao chép.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say('Đã sao chép — dán vào khung chat với Claude.'); }, pick);
    else pick();
  });
  mine = loadMine();
  render(); say(idle());
  var api = window.claude && typeof window.claude.use === 'function' ? window.claude : null;
  var db = null;
  try { db = api ? await api.use('db') : null; } catch (e) { db = null; }
  if (!db) return;
  var user = null, can = null;
  try { user = await api.use('user'); can = user ? await user.can('data.write') : null; } catch (e) { can = null; }
  var writer = can !== false, first = true;
  ref = db.doc('requests/' + edition);
  ref.onSnapshot(function (snap) {
    var d = snap.exists ? snap.data() : {};
    docSyms = Array.isArray(d.symbols) ? d.symbols.filter(isTicker) : [];
    done = Array.isArray(d.done) ? d.done.slice() : [];
    if (!busy && !want) review = Array.isArray(d.review) ? d.review.filter(isTicker) : null;
    if (!busy && !want && d.groups && typeof d.groups === 'object') {
      docGroups = true;
      Object.keys(d.groups).forEach(function (k) { (Array.isArray(d.groups[k]) ? d.groups[k] : []).forEach(function (t) { if (isTicker(t)) groupOf[t] = k; }); });
    }
    if (first) {
      first = false;
      if (writer) {
        // Names typed here before the db answered (or on a visit without it) join the doc: union, at most max.
        var merged = union(docSyms, mine), left = mine.filter(function (t) { return merged.indexOf(t) < 0; });
        canWrite = true;
        if (merged.length > docSyms.length) { symbols = merged; render(); save(merged).then(function () { if (left.length && canWrite) say('Đã lưu trên trang (đủ ' + max + ' mã) — chưa thêm ' + left.join(', ') + '.'); }); return; }
        if (mine.length) { mine = []; keepMine(); }
        symbols = docSyms.slice(); render();
        return say(left.length ? 'Trang đã đủ ' + max + ' mã — chưa thêm ' + left.join(', ') + '.' : idle());
      }
    }
    if (canWrite && !busy && !want) symbols = docSyms.slice();
    render();
    if (!busy) say(idle());
  }, function (e) { ref = null; local('Không đọc được danh sách trên trang (' + ((e && e.code) || 'lỗi') + ')'); });
})();
</script>` : '';

// ------------------------------------------------------------------ industry ranking (weekly)

// "Xếp hạng ngành" (user 2026-10-09: "I don't see the major table ranking in this artifact review? Also add it to the
// artifact of weekly for me" — 'major' = ngành): the pack's whole ICB level-2 ranking (lib/sectors.mjs sectorFacts) as a
// table, the rows the reel's sector board draws tagged, then the groups too small to rank. Only a pack with `sectors.ok`
// (the weekly); without it every string below is empty and the page is byte-identical (the daily).
const SEC = facts?.sectors?.ok && Array.isArray(facts.sectors.groups) && facts.sectors.groups.length ? facts.sectors : null;
const secAt = SEC ? reel.scenes.findIndex((s) => roleOf(s) === 'sectors' || s.visual?.mode === 'sector') : -1;
const secScene = secAt >= 0 ? reel.scenes[secAt] : null;
const secBoard = secScene?.visual?.rows ?? [];
const secOn = new Set(secBoard.map((r) => r.name));
const secLit = new Set(secBoard.filter((r) => r.focus).map((r) => r.name));
const secLitBeat = (secScene?.visual?.emphasis ?? []).find((e) => e.set === 'focus')?.beat;
const secStray = SEC ? [...secOn].filter((n) => !SEC.groups.some((g) => g.short === n)) : [];
const secLastOn = SEC ? SEC.groups.reduce((k, g, i) => (secOn.has(g.short) ? i : k), -1) : -1;
const secPrev = !!SEC?.comparedWith;
const secCols = 8 + (secPrev ? 1 : 0);
const secPct = (n) => (n == null ? '—' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2).replace('.', ',')}%`);
const secDir = (n) => (n > 0 ? ' up' : n < 0 ? ' down' : '');
const secVol = SEC ? `${(SEC.minVolumeSma20 / 1000).toLocaleString('vi-VN')} nghìn cp` : '';
const secWhen = (iso) => { const d = new Date(iso ?? ''); return Number.isNaN(d.getTime()) ? esc(iso ?? '—') : esc(d.toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric', year: 'numeric'})); };
// The board prints the short label (rules.sectors.short); name it under the full one on the rows the board draws.
const secName = (g) => `${esc(g.name)}${g.short && g.short !== g.name && secOn.has(g.short) ? `<span class="sec-short">bảng in: ${esc(g.short)}</span>` : ''}`;
const secBlock = SEC ? `

  <section class="card" id="sectors">
    <h3>Xếp hạng ngành · ICB cấp 2</h3>
    <p class="sub">${SEC.groups.length} nhóm xếp hạng theo RS 1M trung vị${SEC.unranked?.length ? `, ${SEC.unranked.length} nhóm không xếp (cuối bảng)` : ''}. ${secScene ? `Dòng gắn «trên bảng» là ${secOn.size} dòng bảng của scene ${String(secAt + 1).padStart(2, '0')} «${esc(secScene.eyebrow)}» vẽ${secLit.size ? `; «tô sáng» là ${secLit.size} nhóm sáng lên ở beat ${(secLitBeat ?? 0) + 1}` : ''}.` : 'Reel không có scene xếp hạng ngành.'}${secStray.length ? ` <b>Bảng có dòng không khớp pack: ${secStray.map(esc).join(', ')}.</b>` : ''}</p>
    <div class="tbl"><table class="sector-rank">
      <thead><tr><th class="num">#</th><th>Nhóm ngành</th><th class="num">Số mã</th><th class="num">RS 1M trung vị</th><th class="num">% tuần</th><th class="num">% mã trên SMA200</th><th>Mạnh nhất · RS 1M (trên bảng)</th>${secPrev ? `<th class="num">Hạng bản ${esc(dmOf(SEC.comparedWith))}</th>` : ''}<th></th></tr></thead>
      <tbody>${SEC.groups.map((g, i) => `<tr${i === secLastOn && i < SEC.groups.length - 1 ? ' class="board-end"' : ''}><td class="num rank">${esc(g.rank)}</td><td>${secName(g)}</td><td class="num">${g.members ?? '—'}</td><td class="num">${g.rs1m ?? '—'}</td><td class="num${secDir(g.weekChangePercent)}">${secPct(g.weekChangePercent)}</td><td class="num">${g.aboveSma200Share == null ? '—' : `${g.aboveSma200Share}%`}</td><td class="sym">${Array.isArray(g.top) && g.top.length ? g.top.map((t) => `${esc(t.symbol)} ${t.rs1m ?? '—'}`).join(' · ') : g.strongest ? `${esc(g.strongest.symbol)} · ${g.strongest.rs1m ?? '—'}` : '—'}</td>${secPrev ? `<td class="num">${g.prevRank ?? '—'}</td>` : ''}<td><span class="tags">${secOn.has(g.short) ? '<span class="pick-tag">trên bảng</span>' : ''}${secLit.has(g.short) ? '<span class="pick-all">tô sáng</span>' : ''}</span></td></tr>`).join('')}</tbody>
      ${SEC.unranked?.length ? `<tbody class="unranked"><tr class="sub-head"><td colspan="${secCols}">Không xếp hạng — dưới ${esc(SEC.minMembers)} mã có KL TB20 ≥ ${secVol}</td></tr>${SEC.unranked.map((g) => `<tr><td class="num">—</td><td>${secName(g)}</td><td class="num">${g.members ?? '—'}</td><td colspan="${secCols - 3}">${g.members ?? 0}/${esc(SEC.minMembers)} mã đủ thanh khoản — quá ít để lấy trung vị</td></tr>`).join('')}</tbody>` : ''}
    </table></div>
    <p class="meta" style="margin:12px 0 0">Nguồn ngành: ${esc(SEC.source)}, bản đồ tải ${secWhen(SEC.mapFetchedAt)} (terminal không có trường ngành) · thước đo: RS 1M trung vị${facts.session?.date ? ` phiên ${esc(dmOf(facts.session.date))}` : ''} của các mã trong nhóm có KL TB20 ≥ ${secVol}; % tuần và % mã trên SMA200 tính trên cùng các mã · so với: ${secPrev ? `bản tuần ${esc(dmOf(SEC.comparedWith))}` : 'chưa có bản tuần trước để so hạng'}.</p>
  </section>` : '';
const secCss = SEC ? `
.sector-rank th.num,.sector-rank td.num{text-align:right;font-variant-numeric:tabular-nums}
.sector-rank td.up{color:var(--pass)} .sector-rank td.down{color:var(--fail)}
.sector-rank td.rank{color:var(--gold);font-weight:700}
.sector-rank td.sym{font-family:"JetBrains Mono",monospace;white-space:nowrap}
.sector-rank .sec-short{display:block;color:var(--ink-3);font-size:12px}
.sector-rank .tags{display:flex;gap:6px;flex-wrap:wrap}
.sector-rank tr.board-end td{border-bottom:2px solid var(--gold)}
.sector-rank tr.sub-head td{background:var(--chip);color:var(--ink-3);font-size:12px;letter-spacing:.06em;text-transform:uppercase;font-weight:600}
.sector-rank tbody.unranked td{color:var(--ink-2)}` : '';

// ------------------------------------------------------------------ weekly top (2026-10-09)

// The weekly's page opens on what the owner approves (director and trader-viewer review 2026-10-09): "Tuần này nói gì",
// six plain lines from the pack and the content, right under the status strip; then the "Soi thêm mã" box (the weekly
// reviews only the names typed there) and the ICB ranking; the director's conclusion folds to its first line. A strip
// tile says how many names still fit the format's length. Weekly only — every string below is empty for any other reel,
// and the daily page is byte-identical. A missing pack field prints "—".
const WEEKLY = !!reel.rules && reel.format === 'weekly';
const DASH = '—';
/** Decimal points of the pack's own strings ("thủng đáy nhịp hồi 1651.2") written the page's way (1651,2). */
const viNums = (t) => esc(String(t ?? '').replace(/(\d)\.(\d)/g, '$1,$2'));
/** voiceover.mjs's sentence split: at [.!?…] + space, a straggler under three words folded into the sentence before. */
const sentencesOf = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean)
  .reduce((acc, p) => { if (acc.length && p.split(' ').length < 3) acc[acc.length - 1] += ` ${p}`; else acc.push(p); return acc; }, []);
const written = (s) => !!s && typeof s.narration === 'string' && s.narration.trim() !== '' && !/^\s*TODO\b/.test(s.narration);
/** The ticker a review scene (leader, pick) is about: its eyebrow "Soi mã · MSB", else its photo's file name. */
const tickerOf = (s) => /·\s*([A-Z0-9]{3})\b/.exec(s.eyebrow ?? '')?.[1] ?? /(?:^|\/)([A-Z0-9]{3})(?=[-_.][^/]*$)/.exec(s.visual?.src ?? '')?.[1] ?? null;
const reviewScenes = reel.scenes.filter((s) => ['leader', 'pick'].includes(roleOf(s)));
const reviewNames = [...new Set(reviewScenes.map(tickerOf).filter(Boolean))];
const weekRows = [];
if (WEEKLY) {
  const W = facts?.weekly ?? null, ST = facts?.state ?? null, DD = facts?.distribution ?? null, SC = facts?.scenario ?? null;
  const pct = (n) => (typeof n === 'number' ? fmtSigned(n) : DASH);
  const dmAt = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? dmOf(d) : null);
  // (a) the state from last Friday (the last snapshot before the week, weekly.comparedWith) to the edition's close, the
  // distribution-day count and the week's change.
  const trs = Array.isArray(W?.transitions) ? W.transitions : [];
  const fromDm = dmAt(W?.comparedWith) ?? 'tuần trước', toDm = dmAt(W?.to) ?? facts?.session?.dm ?? 'nay';
  const path = !ST?.label ? DASH
    : trs.length ? `«${esc(trs[0].from ?? DASH)}» → ${trs.map((x) => `«${esc(x.to ?? DASH)}» (${esc(x.dm ?? DASH)})`).join(' → ')}`
      : `giữ nguyên «${esc(ST.label)}»${ST.sinceDm ? ` (từ ${esc(ST.sinceDm)})` : ''}`;
  const weekDd = Array.isArray(W?.distributionDays) ? W.distributionDays : null;
  const ddText = typeof DD?.count === 'number'
    ? `${DD.count}${DD.window ? `/${DD.window}` : ''} phiên phân phối${weekDd ? (weekDd.length ? `, tuần này thêm ${weekDd.length} (${weekDd.map((d) => esc(d.dm)).join(', ')})` : ', tuần này không thêm phiên nào') : ''}${DD.danger ? ' · đang ở mức nguy hiểm' : ''}`
    : `${DASH} phiên phân phối`;
  const weekText = W ? `VN-Index tuần ${esc(W.fromDm ?? DASH)} → ${esc(toDm)}: ${pct(W.changePercent)}${typeof W.prevClose === 'number' && typeof W.close === 'number' ? ` (${num(W.prevClose)} → ${num(W.close)})` : ''}` : `VN-Index tuần: ${DASH}`;
  weekRows.push(['Trạng thái', `${esc(fromDm)} → ${esc(toDm)}: ${path} · ${ddText} · ${weekText}`]);
  // (b) the plan's two levels: the first zone overhead and underneath (pack scenario), each with the next one as its "thì".
  const zone = (z) => {
    if (!z) return DASH;
    const at = z.low != null && z.high != null && z.low !== z.high ? `${num(z.low)}–${num(z.high)}` : num(z.at ?? z.low ?? z.high ?? DASH);
    const who = (z.members ?? []).map((m) => `${esc(m.name ?? DASH)}${m.dm ? ` ${esc(m.dm)}` : ''}`).join(' · ');
    return `${at}${who ? ` (${who})` : ''}`;
  };
  const leg = (zs, verb) => (Array.isArray(zs) && zs.length ? `${verb} ${zone(zs[0])}${zs[1] ? ` → ${zone(zs[1])}` : ''}` : DASH);
  weekRows.push(['Kịch bản', SC ? `tích cực: ${leg(SC.up, 'vượt')} · tiêu cực: ${leg(SC.down, 'thủng')}` : DASH]);
  // (c) what changes the state next (pack watch[]); in a correction the next state needs a new FTD (the rule's day and %).
  const ftdNeed = ST?.status === 'CORRECTION'
    ? `cần một phiên FTD mới${facts?.rules?.ftdMinDay != null && facts?.rules?.ftdMinChangePercent != null ? ` (từ ngày ${esc(facts.rules.ftdMinDay)} của nỗ lực hồi phục, tăng từ ${num(facts.rules.ftdMinChangePercent)}% với khối lượng cao hơn)` : ''}`
    : null;
  const watchText = (Array.isArray(facts?.watch) ? facts.watch : []).map((x) => `${viNums(x.if ?? DASH)} → ${viNums(x.then ?? DASH)}`);
  weekRows.push(['Đổi trạng thái khi', [ftdNeed, ...watchText].filter(Boolean).join(' · ') || DASH]);
  // (d) the plan's action lines: the last two sentences of the watch scene ("Kịch bản VN-Index"), as the writer wrote them.
  const watchScene = reel.scenes.find((s) => roleOf(s) === 'watch');
  weekRows.push(['Hành động', !watchScene ? DASH : written(watchScene) ? `«${esc(sentencesOf(watchScene.narration).slice(-2).join(' '))}»` : 'chưa viết']);
  // (e) the names on both Momentum boards and the names the reel reviews.
  const board = (b, fallback) => (!b ? null : `${esc(b.filter ?? fallback)}${typeof b.count === 'number' ? ` (${b.count})` : ''}: ${Array.isArray(b.top) && b.top.length ? b.top.map((x) => esc(x.symbol)).join(', ') : 'không mã nào'}${typeof b.count === 'number' && Array.isArray(b.top) && b.count > b.top.length ? ` +${b.count - b.top.length}` : ''}`);
  weekRows.push(['Momentum', [board(facts?.screener?.breakout, 'Momentum breakout'), board(facts?.screener?.breakdown, 'Momentum breakdown')].filter(Boolean).join(' · ') || DASH]);
  weekRows.push(['Soi mã', reviewNames.length ? esc(reviewNames.join(', ')) : 'chưa có mã soi — chọn ở hộp dưới']);
}
const weekBlock = weekRows.length ? `<section class="card" id="week-summary">
    <h3>Tuần này nói gì</h3>
    <dl class="wsum">${weekRows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>
  </section>` : '';
// "Chỗ cho mã soi": the content's seconds (scene durations: estimated at scaffold, measured once voiced) against the top of
// the format's band, ~14 s a review scene, capped by the names the box still takes.
const PICK_SECONDS = 14;
const band = R.formats?.[reel.format]?.totalSeconds;
const bandTop = WEEKLY && Array.isArray(band) && typeof band[1] === 'number' ? band[1] : null;
const pickScenes = reel.scenes.filter((s) => roleOf(s) === 'pick').length;
const roomN = bandTop == null ? null : Math.max(0, Math.min(Math.floor((bandTop - total) / PICK_SECONDS), picksMax - pickScenes));
const roomTile = roomN == null ? '' : `
    <div class="tile ${roomN > 0 ? 'pass' : 'warn'}"><span class="k">Chỗ cho mã soi</span><span class="v small">còn chỗ cho ${roomN} mã</span><span class="tile-sub">~${Math.round(total)}s / trần ${num(bandTop)}s · ~${PICK_SECONDS}s mỗi mã${reviewScenes.length ? ` · đang soi ${reviewScenes.length} mã` : ''}</span></div>`;
// The director's conclusion, folded to its first line on the weekly (the page opens on "Tuần này nói gì").
const conclusionItem = (c) => (c.tag ? `<li><span class="sev ${LEVEL[c.level]?.[1] ?? 'pass'}">${esc(c.tag)}</span><span>${esc(c.text ?? '')}</span></li>` : `<li style="grid-template-columns:1fr"><span>${esc(c.text ?? '')}</span></li>`);
const conclusionFold = WEEKLY && conclusion.length ? `<section class="card">
    <h3>Kết luận của đạo diễn</h3>
    <details class="concl"><summary>${conclusion[0].tag ? `<span class="sev ${LEVEL[conclusion[0].level]?.[1] ?? 'pass'}">${esc(conclusion[0].tag)}</span> ` : ''}${esc(conclusion[0].text ?? '')}</summary>${conclusion.length > 1 ? `<ul class="fixes">${conclusion.slice(1).map(conclusionItem).join('')}</ul>` : ''}</details>
  </section>` : '';
const weekCss = WEEKLY ? `
.wsum{display:grid;grid-template-columns:minmax(120px,max-content) 1fr;gap:10px 18px;margin:0}
.wsum dt{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);padding-top:2px}
.wsum dd{margin:0;max-width:80ch}
.tile-sub{display:block;margin-top:6px;font-size:12px;color:var(--ink-3)}
.concl summary{font-weight:500;color:var(--ink);line-height:1.5}
.concl[open] summary{margin-bottom:12px}
@media (max-width:720px){.wsum{grid-template-columns:1fr;gap:2px}.wsum dd{margin-bottom:8px}}` : '';

const html = `<title>${EDITION ? `Tổng kết phiên ${esc(editionDmy)}` : partTitle ? esc(partTitle) : reel.rules && reel.format === 'weekly' ? 'Tổng kết tuần' : `Duyệt reel ${esc(id)}`}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;800&family=JetBrains+Mono:wght@400;700&display=swap">
<style>
:root{
  --paper:#F2F4F7; --surface:#FFFFFF; --ink:#101A2B; --ink-2:#4B5868; --ink-3:#7A8797; --rule:#D8DEE7;
  --gold:#A8780A; --gold-soft:#F6EBC6; --pass:#177A47; --pass-soft:#DDF3E6; --warn:#A35F00; --warn-soft:#FBEACB; --fail:#B4312B; --fail-soft:#F9DEDB;
  --chip:#E9EDF3; --shadow:0 1px 2px rgba(16,26,43,.06),0 8px 24px rgba(16,26,43,.06);
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --paper:#0B1220; --surface:#121B2C; --ink:#EAF0F7; --ink-2:#A6B2C2; --ink-3:#7F8B9B; --rule:#243049;
    --gold:#F3C019; --gold-soft:#3A3010; --pass:#3BD37E; --pass-soft:#123322; --warn:#F0B429; --warn-soft:#3A2B0C; --fail:#F0655C; --fail-soft:#3D1715;
    --chip:#1B2638; --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.35);
  }
}
:root[data-theme="dark"]{
  --paper:#0B1220; --surface:#121B2C; --ink:#EAF0F7; --ink-2:#A6B2C2; --ink-3:#7F8B9B; --rule:#243049;
  --gold:#F3C019; --gold-soft:#3A3010; --pass:#3BD37E; --pass-soft:#123322; --warn:#F0B429; --warn-soft:#3A2B0C; --fail:#F0655C; --fail-soft:#3D1715;
  --chip:#1B2638; --shadow:0 1px 2px rgba(0,0,0,.4),0 8px 24px rgba(0,0,0,.35);
}
*{box-sizing:border-box}
body{background:var(--paper);color:var(--ink);font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;line-height:1.55;margin:0}
.wrap{max-width:1080px;margin:0 auto;padding-inline:20px;padding-block:32px 64px}
code,.mono{font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.92em}
h1{font-size:clamp(28px,4vw,40px);font-weight:800;letter-spacing:-.01em;line-height:1.1;margin:0 0 6px;text-wrap:balance}
h2{font-size:20px;font-weight:600;margin:0;text-wrap:balance}
h3{font-size:14px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin:0 0 12px}
.sub{color:var(--ink-2);margin:0 0 20px;max-width:65ch}
.rule{width:54px;height:4px;background:var(--gold);margin:0 0 18px}
.strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 28px}
.tile{background:var(--surface);border:1px solid var(--rule);border-radius:10px;padding:14px 16px}
.tile .k{display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin-bottom:6px}
.tile .v{font-size:22px;font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums}
.tile .v.small{font-size:15px;font-weight:600;line-height:1.35}
.tile.fail .v{color:var(--fail)} .tile.warn .v{color:var(--warn)} .tile.pass .v{color:var(--pass)}
section{margin:0 0 36px}
.card{background:var(--surface);border:1px solid var(--rule);border-radius:12px;padding:20px 22px}
.fixes{margin:0;padding-left:0;list-style:none;display:grid;gap:10px}
.fixes li{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start}
.sev{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:3px 8px;border-radius:999px;white-space:nowrap;margin-top:3px}
.sev.fail{background:var(--fail-soft);color:var(--fail)} .sev.warn{background:var(--warn-soft);color:var(--warn)} .sev.pass{background:var(--pass-soft);color:var(--pass)}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--rule);vertical-align:top}
th{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);font-weight:600}
td.num{font-family:"JetBrains Mono",monospace;white-space:nowrap}
td.fix{color:var(--ink-2);font-size:13px}
.tbl{overflow-x:auto}
.scene{display:grid;grid-template-columns:200px 1fr;gap:24px;background:var(--surface);border:1px solid var(--rule);border-radius:12px;padding:20px;margin:0 0 18px;box-shadow:var(--shadow)}
.still{margin:0}
.still img{display:block;width:100%;height:auto;max-width:100%;border-radius:8px;border:1px solid var(--rule);background:#000}
.shot{position:relative}.shot+.shot{margin-top:10px}
.shot-k{position:absolute;top:6px;left:6px;font-family:"JetBrains Mono",monospace;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:rgba(0,0,0,.6);padding:2px 6px;border-radius:4px}
.nostill{aspect-ratio:9/16;max-width:100%;border-radius:8px;border:1px dashed var(--rule);display:grid;place-items:center;color:var(--ink-3);font-size:13px;text-align:center;padding:12px}
.scene-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px}
.idx{font-family:"JetBrains Mono",monospace;font-size:13px;color:var(--gold);font-weight:700}
.verdict{margin-left:auto;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 10px;border-radius:999px}
.verdict.pass{background:var(--pass-soft);color:var(--pass)} .verdict.warn{background:var(--warn-soft);color:var(--warn)} .verdict.fail{background:var(--fail-soft);color:var(--fail)}
.meta{color:var(--ink-3);font-size:13px;margin:0 0 14px}
.beats{display:flex;gap:16px;flex-wrap:wrap;margin:0 0 14px}
.beat{flex:1 1 200px;border-left:3px solid var(--rule);padding-left:12px}
.beat-k{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin-bottom:4px}
.l1,.l2{font-weight:800;text-transform:uppercase;font-size:17px;line-height:1.2;letter-spacing:-.01em}
.l2{margin-top:2px}
.narration{margin:0 0 14px;padding:12px 16px;border-left:3px solid var(--gold);background:var(--gold-soft);border-radius:0 8px 8px 0;font-size:15px;max-width:70ch}
.kv{margin:0 0 12px}
.kv .k,.note .k{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin-bottom:4px}
.kv ul{margin:0;padding-left:18px;color:var(--ink-2)}
.kv .intent{margin:0;color:var(--ink-2);font-size:14px;max-width:72ch}
.note{border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:14px}
.note p{margin:0}
.note.warn{background:var(--warn-soft);color:var(--ink)}
.review{border-radius:8px;padding:12px 16px;font-size:14px}
.review.pass{background:var(--pass-soft)} .review.warn{background:var(--warn-soft)} .review.fail{background:var(--fail-soft)}
.review-title{margin:0 0 6px;font-weight:600}
.review ul{margin:0;padding-left:18px}
.review li+li{margin-top:4px}
.unsup{margin:0;padding-left:0;list-style:none;display:grid;gap:10px}
.unsup li{padding:10px 14px;border-radius:8px;background:var(--warn-soft)}
.unsup code{display:block;margin-bottom:4px;color:var(--ink-2)}
.foot{color:var(--ink-3);font-size:13px;border-top:1px solid var(--rule);padding-top:16px}
.cmp-head{display:grid;grid-template-columns:1fr 1fr;gap:0;background:var(--chip);font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);font-weight:600}
.cmp-head span{padding:10px 16px}
.cmp-row{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--rule)}
.cmp-cell{padding:14px 16px;font-size:14px;color:var(--ink-2)}
.cmp-cell.after{color:var(--ink);background:var(--gold-soft)}
.cmp-cell p{margin:6px 0 0;max-width:60ch}
.cmp-k{font-family:"JetBrains Mono",monospace;font-size:12px;color:var(--ink-3)}
.cmp-hl{font-weight:700;text-transform:uppercase;font-size:12px;letter-spacing:.02em;color:var(--ink-3)}
.cmp-cell.after .cmp-hl{color:var(--ink)}
details summary{cursor:pointer;font-size:14px;font-weight:600;color:var(--ink-2)}
@media (max-width:720px){.scene{grid-template-columns:1fr}.still{max-width:260px}.verdict{margin-left:0}.cmp-row,.cmp-head{grid-template-columns:1fr}}
a:focus-visible,summary:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.picks{margin:0 0 28px}
.pick-form{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}
.pick-form input{font:600 16px "JetBrains Mono",monospace;text-transform:uppercase;letter-spacing:.06em;width:12ch;padding:8px 10px;border-radius:8px;border:1px solid var(--rule);background:var(--paper);color:var(--ink)}
.pick-form button{font:600 14px "Be Vietnam Pro",system-ui,sans-serif;padding:8px 16px;border-radius:8px;border:0;background:var(--gold);color:var(--surface);cursor:pointer}
.pick-form input:focus-visible,.pick-form button:focus-visible,.pick-chip button:focus-visible,.pick-ask button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.pick-list{list-style:none;margin:0 0 8px;padding:0;display:flex;gap:8px;flex-wrap:wrap}
.pick-chip{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;background:var(--chip);font-size:13px;color:var(--ink-2)}
.pick-chip b{font-family:"JetBrains Mono",monospace;color:var(--ink);letter-spacing:.04em}
.pick-chip.done{background:var(--pass-soft)}
.pick-chip button{border:0;background:transparent;color:var(--ink-3);font-size:16px;line-height:1;cursor:pointer;padding:0 2px}
.pick-form input:disabled,.pick-form button:disabled{opacity:.55;cursor:not-allowed}
.pick-ask{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 14px;padding:10px 12px;border-radius:8px;background:var(--gold-soft);color:var(--ink);font-size:14px}
.pick-ask[hidden]{display:none}
.pick-ask code{font-weight:700;user-select:all}
.pick-ask button{font:600 13px "Be Vietnam Pro",system-ui,sans-serif;padding:5px 12px;border-radius:8px;border:1px solid var(--gold);background:transparent;color:var(--gold);cursor:pointer}
.pick-note{max-width:72ch;margin:0 0 10px}
.pick-pool{margin:0 0 16px;max-width:640px}
.pick-filters{display:flex;gap:6px;flex-wrap:wrap}
.pick-filter{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--chip);color:var(--ink-2);white-space:nowrap}
.pick-all{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:var(--gold-soft);color:var(--gold)}
.pick-suggest{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:var(--pass-soft);color:var(--pass);border:1px solid var(--pass)}
.pick-pool td.sym{font-family:"JetBrains Mono",monospace;font-weight:700;letter-spacing:.04em}
.pick-pool td.up{color:var(--pass)} .pick-pool td.down{color:var(--fail)}
.pick-pool tr.reviewed td{color:var(--ink-3)}
.pick-pool tr.picked td{background:var(--gold-soft)}
.pick-toggle{font:600 13px "Be Vietnam Pro",system-ui,sans-serif;padding:5px 12px;border-radius:999px;border:1px solid var(--gold);background:transparent;color:var(--gold);cursor:pointer;white-space:nowrap}
.pick-toggle[aria-pressed="true"]{background:var(--gold);color:var(--surface)}
.pick-toggle:disabled{opacity:.45;cursor:not-allowed}
.pick-toggle:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.pick-soi{font:600 12px "Be Vietnam Pro",system-ui,sans-serif;padding:2px 8px;border-radius:999px;border:1px solid var(--rule);background:transparent;color:var(--ink-2);cursor:pointer;white-space:nowrap}
.pick-soi[aria-pressed="true"]{border-color:var(--pass);background:var(--pass-soft);color:var(--pass)}
.pick-soi:disabled{opacity:.6;cursor:default}
.pick-soi:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.pick-type{font:600 12px "Be Vietnam Pro",system-ui,sans-serif;padding:2px 8px;border-radius:999px;border:1px solid var(--gold);background:transparent;color:var(--ink-2);cursor:pointer;white-space:nowrap}
.pick-type:disabled{opacity:.6;cursor:default}
.pick-type:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.pick-tag{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:2px 8px;border-radius:999px;background:var(--pass-soft);color:var(--pass)}
.prev-edition a{color:var(--gold);font-weight:600}${secCss}${weekCss}
</style>
<div class="wrap">
  <div class="rule"></div>
  <h1>${partTitle ? esc(partTitle) : `Duyệt reel ${esc(id)}${EDITION ? ` · phiên ${esc(editionDmy)}` : ''}`}</h1>
  ${PREV ? `<p class="meta prev-edition">Bản trước: <a href="${esc(PREV.url)}" target="_blank" rel="noopener">phiên ${esc(dmOf(PREV.edition))}</a> — mỗi bản phiên một artifact riêng.</p>` : ''}
  ${ATTACH.length ? `<p class="meta prev-edition">Tệp kèm: ${ATTACH.map((f) => `<a href="${esc(f.rel)}" target="_blank" rel="noopener">${esc(f.name)}</a> (${num(Math.round(f.mb * 10) / 10)} MB)`).join(' · ')}</p>` : ''}
  ${LINKS.length ? `<p class="meta prev-edition">${LINKS.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>` : ''}
  <p class="sub">${esc(reel.title)}. Bản <b>${esc(reel.status ?? 'hand-authored')}</b> · ${reel.scenes.length} scene · ~${Math.round(total)}s · ${totalWords} chữ đọc${voiced ? ` · ${voiced}/${reel.scenes.length} scene đã có giọng` : ' · chưa có giọng'}. ${esc(summary)}</p>

  <div class="strip">
    <div class="tile ${verifyTile[0]}"><span class="k">npm run verify</span><span class="v">${esc(verifyTile[1])}</span></div>
    <div class="tile ${factsC ? sevClass(factsC) : 'warn'}"><span class="k">Số truy về pack</span><span class="v">${factsC ? (sev(factsC) === 'pass' ? '100%' : sevText(factsC)) : '—'}</span></div>
    <div class="tile ${styleC ? sevClass(styleC) : 'warn'}"><span class="k">Giọng người (style)</span><span class="v">${styleC ? sevText(styleC) : '—'}</span></div>
    <div class="tile ${cadence && cadence <= 5 ? 'pass' : 'warn'}"><span class="k">Nhịp đổi khung</span><span class="v">~${num(Math.round(cadence * 10) / 10)}s</span></div>
    <div class="tile"><span class="k">Chữ đọc</span><span class="v">${totalWords}${before ? ` <span style="font-size:14px;color:var(--ink-3);font-weight:500">(trước ${before.scenes.reduce((a, x) => a + words(x.narration), 0)})</span>` : ''}</span></div>
    <div class="tile ${nFail ? 'fail' : 'warn'}"><span class="k">Bước kế</span><span class="v small">${esc(picksSuggested && !nFail && !reel.scenes.some((s) => roleOf(s) === 'pick') ? 'Chọn mã để soi (hộp đầu trang) → nhắn "tiếp" → duyệt → render' : nextStep)}</span></div>
    <div class="tile"><span class="k">Nguồn</span><span class="v small">Số: ${esc(srcLabel)}${reconstructed ? ' · <b>CHUỖI DỰNG LẠI</b>' : ''}${facts?.daily ? ' · zionle.io.vn (ngày)' : ''}${imgSources.length ? ` · ảnh: ${imgSources.map(esc).join(', ')}` : ''}</span></div>${roomTile}
  </div>${WEEKLY ? `

  ${weekBlock}

  ${picksBlock}${secBlock}` : picksSuggested ? `

  ${picksBlock}${secBlock}` : ''}

  ${VIDEO ? `<section class="card" style="margin:0 0 28px">
    <h3>Video — xem như trên điện thoại</h3>
    <video controls playsinline preload="metadata" src="${esc(VIDEO)}" style="display:block;width:100%;max-width:360px;aspect-ratio:9/16;border-radius:10px;background:#000"></video>
    ${opt('video-note') ? `<p class="meta" style="margin:10px 0 0">${esc(opt('video-note'))}</p>` : ''}
  </section>` : ''}

  ${WEEKLY ? conclusionFold : conclusion.length ? `<section class="card">
    <h3>Kết luận của đạo diễn</h3>
    <ul class="fixes">${conclusion.map((c) => (c.tag ? `<li><span class="sev ${LEVEL[c.level]?.[1] ?? 'pass'}">${esc(c.tag)}</span><span>${esc(c.text ?? '')}</span></li>` : `<li style="grid-template-columns:1fr"><span>${esc(c.text ?? '')}</span></li>`)).join('')}</ul>
  </section>` : ''}

  ${WEEKLY || picksSuggested ? '' : `${picksBlock}${secBlock}`}

  ${reel.unsupported?.length ? `<section>
    <h3>Ý đồ mà fact pack không đỡ được — đọc trước khi duyệt</h3>
    <ul class="unsup">${reel.unsupported.map((u) => `<li><code>${esc(u.id)}</code>${esc(u.why)}</li>`).join('')}</ul>
  </section>` : ''}

  ${before && !sameScenes ? `<section>
    <h3>Cấu trúc: trước → sau</h3>
    <div class="card" style="padding:0;overflow:hidden">
      <div class="cmp-head"><span>Trước · ${before.scenes.length} scene · ~${Math.round(before.scenes.reduce((a, x) => a + (x.duration ?? 0), 0))}s · ${before.scenes.reduce((a, x) => a + words(x.narration), 0)} chữ</span><span>Sau · ${reel.scenes.length} scene · ~${Math.round(total)}s · ${totalWords} chữ</span></div>
      <div class="cmp-row">
        <div class="cmp-cell">${before.scenes.map((x, k) => `<p><span class="cmp-k">${String(k + 1).padStart(2, '0')} · ${esc(roleOf(x))} · ${esc(x.visual?.type)} · ${num(x.duration)}s</span><br>${esc(x.eyebrow)}<br><span class="cmp-hl">${(x.beats ?? []).map((b) => esc(headline(b))).join(' → ')}</span></p>`).join('')}</div>
        <div class="cmp-cell after">${reel.scenes.map((x, k) => `<p><span class="cmp-k">${String(k + 1).padStart(2, '0')} · ${esc(roleOf(x))} · ${esc(x.visual?.type)}${Array.isArray(x.visual?.shots) ? ` · ${x.visual.shots.length} shot` : ''} · ${num(x.duration)}s</span><br>${esc(x.eyebrow)}<br><span class="cmp-hl">${x.beats.map((b) => esc(headline(b))).join(' → ')}</span></p>`).join('')}</div>
      </div>
    </div>
    <details style="margin-top:12px"><summary>Lời đọc bản trước (${before.scenes.length} scene)</summary><div class="card" style="margin-top:10px">${before.scenes.map((x, k) => `<p><span class="cmp-k">${String(k + 1).padStart(2, '0')} · ${esc(x.id)}</span><br>${esc(x.narration)}</p>`).join('')}</div></details>
  </section>` : ''}

  ${before && sameScenes ? `<section>
    <h3>Lời đọc: trước → sau</h3>
    <div class="card" style="padding:0;overflow:hidden">
      <div class="cmp-head"><span>Trước · ${before.scenes.reduce((a, x) => a + words(x.narration), 0)} chữ</span><span>Sau · ${totalWords} chữ</span></div>
      ${reel.scenes.map((sc, i) => { const b = before.scenes.find((x) => x.id === sc.id) ?? before.scenes[i]; return `
      <div class="cmp-row">
        <div class="cmp-cell"><span class="cmp-k">${String(i + 1).padStart(2, '0')} · ${words(b?.narration)} chữ</span><p>${esc(b?.narration)}</p><p class="cmp-hl">${(b?.beats ?? []).map((x) => esc(headline(x))).join(' → ')}</p></div>
        <div class="cmp-cell after"><span class="cmp-k">${String(i + 1).padStart(2, '0')} · ${words(sc.narration)} chữ</span><p>${esc(sc.narration)}</p><p class="cmp-hl">${sc.beats.map((x) => esc(headline(x))).join(' → ')}</p></div>
      </div>`; }).join('')}
    </div>
  </section>` : ''}

  <section>
    <h3>Từng scene</h3>
    ${sceneHtml}
  </section>

  ${checks.length ? `<section>
    <h3>Kết quả verify</h3>
    <div class="card tbl"><table>
      <thead><tr><th></th><th>Check</th><th>Kết quả</th><th>Sửa</th></tr></thead>
      <tbody>${checks.map((c) => `<tr><td><span class="sev ${sevClass(c)}">${sevText(c)}</span></td><td class="num">${esc(c.id)}</td><td>${esc(c.message)}</td><td class="fix">${esc(c.fix ?? '')}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>` : ''}

  ${anchors.length ? `<section>
    <h3>Mốc dữ liệu trong fact pack</h3>
    <div class="card tbl"><table>
      <thead><tr><th>Mốc</th><th>Giá trị</th><th>Đường dẫn trong pack</th></tr></thead>
      <tbody>${anchors.map(([a, b, c]) => `<tr><td>${a}</td><td class="num">${b}</td><td class="fix">${c}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>` : ''}

  <p class="foot">Sinh ${esc(now.toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'}))} từ <code>${esc(path)}</code>${facts ? `, <code>content/${esc(name)}.facts.json</code> (${esc(srcLabel)}${facts.source?.fetchedAt ? `, tải ${esc(facts.source.fetchedAt.slice(0, 16).replace('T', ' '))} UTC` : ''})` : ''}${brief ? ` và <code>brief/${esc(name)}.md</code>` : ''}. Khung hình: <code>npx remotion still ${esc(id)}</code> cuối mỗi beat (beat cuối: +1,5s, hoặc tới khi mark cuối vẽ xong), thu nhỏ 50%. Không phải khuyến nghị đầu tư.</p>
</div>
${picksScript}
`;

writeFileSync(resolve(OUT, 'index.html'), html);
const files = Object.fromEntries(frames.flatMap((f) => f.stills).filter((st) => existsSync(resolve(STILLS, st.file))).map((st) => [`stills/${st.file}`, `stills/${st.file}`]));
if (VIDEO) files[VIDEO] = VIDEO;
for (const f of ATTACH) files[f.rel] = f.rel;
writeFileSync(resolve(OUT, 'files.json'), JSON.stringify(files, null, 1));
console.log(`wrote ${resolve(OUT, 'index.html').replace(ROOT + '/', '')} (${html.length} chars) · ${Object.keys(files).length - (VIDEO ? 1 : 0)} still(s)${VIDEO ? ` + ${VIDEO}` : ''}`);
const pub = `Artifact file_path=${OUT.replace(ROOT + '/', '')}/index.html root=${OUT.replace(ROOT + '/', '')} files=<files.json>`;
const mine = EDITION ? artifactOf('daily', EDITION) : null;
if (!EDITION) console.log(`publish: ${pub}`);
else if (mine) console.log(`publish: ${pub} url=${mine.url}   — the ${EDITION} edition's own artifact (a new conversation reads it first)`);
else console.log(`publish: FIRST publish of the ${EDITION} edition → a NEW artifact: ${pub} icon=chart, NO url${PREV ? ` (never ${PREV.url}, the ${PREV.edition} page)` : ''}; then record it at once:\n         node scripts/review/artifacts.mjs set daily ${EDITION} --url=<the link the Artifact tool returned>`);
if (verify) console.log(`verify: ${nFail} error(s) · ${nWarn} warning(s)${nFail ? ' — the page shows them; do not present as reviewable' : ''}`);
