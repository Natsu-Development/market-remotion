/**
 * What can go wrong on a whiteboard that the renderer would draw anyway: an element off the board, two solid things
 * on top of each other, a heading wider than the paper, a beat whose drawing cannot finish before the next beat, a
 * board nobody designed. Graded with the same arithmetic the panel draws with (src/lib/boardSchedule.ts).
 *
 * Used two ways: scripts/verify.mjs runs `default` through rules.extraChecks (content/whiteboard/rules.json) as the
 * check `whiteboard`; scripts/wb/lint.mjs calls `gradeScene` per scene for the authoring loop.
 */
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

let mod = null;
/** src/lib/boardSchedule.ts, loaded once (Node strips the types). */
export const boardLib = async (root) => (mod ??= await import(pathToFileURL(resolve(root, 'src/lib/boardSchedule.ts')).href));

const TEXTY = new Set(['heading', 'text', 'bubble', 'stamp']);
const short = (e) => `${e.kind}${e.text ? ` «${String(e.text).replace(/\n/g, ' / ').slice(0, 32)}»` : e.who ? ` ${e.who}·${e.emo ?? 'calm'}` : e.name ? ` ${e.name}` : e.src ? ` ${String(e.src).split('/').pop()}` : ''}`;
const hit = (a, b, tol = 6) => a.x + tol < b.x + b.w && b.x + tol < a.x + a.w && a.y + tol < b.y + b.h && b.y + tol < a.y + a.h;
const r1 = (n) => Math.round(n * 10) / 10;

/** {fail: string[], warn: string[], schedule} for one whiteboard scene. */
export const gradeScene = (B, s) => {
  const fail = [], warn = [];
  const v = s.visual ?? {};
  const els = Array.isArray(v.elements) ? v.elements : [];
  const tag = (j, e) => `${s.id} element ${j} (${short(e)})`;
  if (v._design === 'placeholder') fail.push(`${s.id}: the board is still the scaffold's placeholder — design its elements`);
  const boxes = els.map((e) => { try { return B.boxOf(e); } catch { return null; } });
  els.forEach((e, j) => {
    const r = boxes[j];
    if (!r || !Number.isFinite(r.x + r.y + r.w + r.h)) { fail.push(`${tag(j, e)}: cannot measure it (missing coordinates?)`); return; }
    const bottom = e.kind === 'char' ? B.STAGE_BOTTOM : B.BOARD.h;
    if (r.x < -4 || r.y < -4 || r.x + r.w > B.BOARD.w + 4 || r.y + r.h > bottom + 4) {
      fail.push(`${tag(j, e)}: runs outside the board (x ${r1(r.x)}–${r1(r.x + r.w)}, y ${r1(r.y)}–${r1(r.y + r.h)} of ${B.BOARD.w}×${bottom})`);
    }
    if (e.kind === 'heading' && r.w > 940) fail.push(`${tag(j, e)}: heading is ~${Math.round(r.w)} px wide, the paper fits 940 — shorter words or size ≤ ${Math.floor((e.size ?? B.SIZE.heading) * 940 / r.w)}`);
    if ((e.kind === 'text' || e.kind === 'bubble') && e.size != null && (e.size < 24 || e.size > 120)) warn.push(`${tag(j, e)}: size ${e.size} — handwriting reads at 28–84 on a phone`);
    if (e.kind === 'text' && e.text && String(e.text).split('\n').some((l) => l.length > 44)) warn.push(`${tag(j, e)}: a line over 44 characters — break it with \\n`);
    if (e.kind === 'path' && (!Array.isArray(e.points) || e.points.length < 2)) fail.push(`${tag(j, e)}: a path needs two points or more`);
  });
  // overlap: solid things that share the board on the same beat
  const nb = Math.max(1, (s.beats ?? []).length);
  const seen = new Set();
  for (let k = 0; k < nb; k++) {
    const vis = els.map((e, j) => [e, j]).filter(([e]) => (e.at ?? 0) <= k && (e.until == null || e.until >= k) && B.isSolid(e) && boxes[e && els.indexOf(e)]);
    for (let a = 0; a < vis.length; a++) {
      for (let b = a + 1; b < vis.length; b++) {
        const [ea, ja] = vis[a], [eb, jb] = vis[b];
        const key = `${ja}-${jb}`;
        if (seen.has(key) || !hit(boxes[ja], boxes[jb])) continue;
        // the same character redrawn on the same spot is a change of emotion, not two things on top of each other
        if (B.isEmotionChange(ea, eb)) continue;
        seen.add(key);
        const texty = TEXTY.has(ea.kind) || TEXTY.has(eb.kind);
        (texty ? fail : warn).push(`${s.id}: ${short(ea)} (element ${ja}) overlaps ${short(eb)} (element ${jb}) on beat ${k + 1}`);
      }
    }
  }
  // the hand's schedule
  const beatsAt = (s.beats ?? []).map((b) => b.at ?? 0);
  const sched = B.schedule(els, beatsAt, s.duration ?? 4);
  for (const w of sched.windows) {
    if (w.overflow > 0.05) fail.push(`${s.id} beat ${w.beat + 1}: the hand needs ${r1(w.drawEnd - w.start)} s but the beat gives it ${r1(w.end - w.start)} s (over by ${r1(w.overflow)} s) — fewer or shorter elements, or move some to the next beat`);
    else if (w.count && w.beat > 0 === false && false) { /* placeholder */ }
    if (!w.count && w.beat > 0) warn.push(`${s.id} beat ${w.beat + 1}: nothing new is drawn on this beat — give the viewer something to look at while the headline turns`);
  }
  // the hand must be off the board before the next headline comes in: it leaves (PACE.leaveAtBeat) after the beat's
  // last stroke and the beat's still is 0.1 s before the next beat. A low last stroke (the hand hangs ~380 px below
  // its pen tip) that cannot clear in time leaves the wrist over the headline as it turns.
  for (const w of sched.windows) {
    const mine = sched.items.filter((it) => it.beat === w.beat && it.hand);
    if (!mine.length || w.beat + 1 >= beatsAt.length) continue;
    const last = mine[mine.length - 1];
    const r = boxes[last.i];
    if (r && r.y + r.h >= 500 && last.t1 + B.PACE.leaveAtBeat > beatsAt[w.beat + 1] - 0.1) warn.push(`${s.id} beat ${w.beat + 1}: the hand is still over the board when the next headline comes in (${short(els[last.i])}, y to ${Math.round(r.y + r.h)}) — draw less in this beat or end it on something higher`);
  }
  // squeezed beats: the default pace cut below 65 %
  for (const w of sched.windows) {
    const mine = els.filter((e) => (e.at ?? 0) === w.beat);
    if (!mine.length) continue;
    const wanted = mine.reduce((t, e) => t + (e.dur ?? B.defaultDur(e)), 0);
    const got = sched.items.filter((it) => it.beat === w.beat).reduce((t, it) => t + (it.t1 - it.t0), 0);
    if (wanted > 0 && got / wanted < 0.65) warn.push(`${s.id} beat ${w.beat + 1}: the hand is hurried to ${Math.round((100 * got) / wanted)} % of its pace (${mine.length} elements in ${r1(w.end - w.start)} s)`);
  }
  const drawing = sched.items.reduce((t, it) => t + (it.t1 - it.t0), 0);
  if ((s.duration ?? 0) > 6 && drawing / (s.duration ?? 1) < 0.2) warn.push(`${s.id}: the hand draws for ${Math.round((100 * drawing) / s.duration)} % of the scene — the board holds still too long; add what the narration names`);
  return {fail, warn, schedule: sched};
};

/** verify's extra check: one `whiteboard` line per reel that has a board. */
export default async function (reel, {root}) {
  if (!(reel.scenes ?? []).some((s) => s.visual?.type === 'whiteboard')) return [];
  const B = await boardLib(root);
  const fail = [], warn = [];
  for (const s of reel.scenes) {
    if (s.visual?.type !== 'whiteboard') continue;
    const g = gradeScene(B, s);
    fail.push(...g.fail);
    warn.push(...g.warn);
  }
  const n = reel.scenes.filter((s) => s.visual?.type === 'whiteboard').length;
  if (fail.length) return [{id: 'whiteboard', level: 'fail', message: `${fail.length} board problem(s) on ${n} whiteboard scene(s)`, fix: [...fail, ...warn].join('; ') + '; node scripts/wb/lint.mjs <content> shows the schedule'}];
  if (warn.length) return [{id: 'whiteboard', level: 'warn', message: `${warn.length} board note(s) on ${n} whiteboard scene(s)`, fix: warn.join('; ')}];
  return [{id: 'whiteboard', level: 'pass', message: `${n} whiteboard scene(s): on the board, nothing overlapping, the hand keeps up with the beats`}];
}
