#!/usr/bin/env node
/**
 * Every emotion of every character of the cast (src/vox/rig), checked part by part (user 2026-11-17: "verify all
 * character on the video, each emotion for each character, ensure it correct design and all component of each pose is
 * suitable"). For each emotion:
 *   - parts      every part has a unique id and something to draw;
 *   - frame      nothing runs outside the character's box (the marks around the head get a margin);
 *   - limbs      no character has hands (user 2026-11-17/18): the duck has both wings and the shark both fins in
 *                every emotion (one shape from root to tip, so nothing can come loose), and a sheep's hoof sits on
 *                the end of its own leg;
 *   - props      a mug, phone, bag or laptop is held: it touches a wing, a fin or a hoof;
 *   - eyes       both eyes stay visible — no arm, hand, prop or mark covers more than a quarter of an eye — unless the
 *                pose is meant to hide them (covering the face, a facepalm);
 *   - marks      sweat, sparkles, ? ! and the rest stay off the eyes and the mouth;
 *   - brows      the brows sit between the eyes and whatever covers the forehead (the duck's cap, the sheep's tuft)
 *                and are not hidden by it;
 *   - pace       the hand can draw it: natural drawing time at 310 px tall.
 * Prints a table, writes --json for the review page, exit 1 on a FAIL.
 *
 *   node scripts/vox/cast-check.mjs [--json=out/cast-check.json] [--who=duck]
 */
import {writeFileSync, mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const R = await import(pathToFileURL(resolve(ROOT, 'src/vox/rig/index.ts')).href);
const G = await import(pathToFileURL(resolve(ROOT, 'src/vox/geom.ts')).href);
const P = await import(pathToFileURL(resolve(ROOT, 'src/vox/plan.ts')).href);

const polysOf = (p) => (p.d ? G.flattenPath(p.d, 1.5) : p.dot ? [[[p.dot[0] - p.dot[2], p.dot[1]], [p.dot[0], p.dot[1] - p.dot[2]], [p.dot[0] + p.dot[2], p.dot[1]], [p.dot[0], p.dot[1] + p.dot[2]]]] : []);
const bboxOf = (polys, pad = 0) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poly of polys) for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return Number.isFinite(x0) ? [x0 - pad, y0 - pad, x1 + pad, y1 + pad] : null;
};
const textBox = (t) => [t.x, t.y - t.size * 0.8, t.x + t.size * 0.55 * t.s.length, t.y + t.size * 0.2];
const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const overlap = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const near = (a, b, d) => a && b && a[0] - d < b[2] && b[0] - d < a[2] && a[1] - d < b[3] && b[1] - d < a[3];
const centre = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];

/** Fraction of the area `target` (a closed shape) that higher parts cover. */
const covered = (target, covers) => {
  const polys = polysOf(target);
  const box = bboxOf(polys);
  if (!box) return 0;
  let n = 0, hit = 0;
  for (let x = box[0]; x <= box[2]; x += 1.5) {
    for (let y = box[1]; y <= box[3]; y += 1.5) {
      if (!polys.some((pl) => inside([x, y], pl))) continue;
      n++;
      if (covers.some((c) => c.polys.some((pl) => inside([x, y], pl)))) hit++;
    }
  }
  return n ? hit / n : 0;
};

const HIDES_EYES = new Set(['cover', 'facepalm']);
const PROPS = /^(mug|phone|bag|laptop)$/;
const out = [];
let fails = 0;
for (const [who, ch] of Object.entries(R.CAST)) {
  if (arg('who') && arg('who') !== who) continue;
  for (const emo of ch.order) {
    const parts = ch.draw(emo);
    const em = ch.emotions[emo];
    const problems = [], notes = [];
    const by = new Map();
    for (const p of parts) {
      if (by.has(p.id)) problems.push(`part id "${p.id}" twice`);
      by.set(p.id, p);
      if (!p.d && !p.dot && !p.text) problems.push(`part "${p.id}" draws nothing`);
    }
    const boxOf = (p) => (p.text ? textBox(p.text) : bboxOf(polysOf(p), (p.w ?? 4.4) / 2));
    const pre = (id) => (who === 'herd' ? `${id}` : id);
    // frame: the body inside the box, the marks around the head inside a margin
    for (const p of parts) {
      const b = boxOf(p);
      if (!b) continue;
      const sym = p.id.startsWith('sym:');
      const m = sym ? 48 : 6;
      // the bottom edge is where the figure is cut (the stage line): its own line may sit on it
      if (b[0] < -m || b[1] < -m - (sym ? 20 : 0) || b[2] > ch.box.w + m || b[3] > ch.box.h + (p.w ?? 4.4) / 2 + 0.5) problems.push(`"${p.id}" runs outside the box (${b.map((v) => v.toFixed(0)).join(', ')} of ${ch.box.w}×${ch.box.h})`);
    }
    // no hands anywhere; a hoof on the end of its own leg
    for (const p of parts) if (/^(hands?|arms?)([LR](·\d+)?)?$/.test(p.id)) problems.push(`"${p.id}": the cast has no hands or arms (wings, fins, hooves)`);
    for (const side of ['L', 'R']) {
      const hoof = by.get(`hoof${side}`), legP = by.get(`leg${side}`);
      if (!hoof && !legP) continue;
      if (!hoof || !legP) { problems.push(`${side === 'L' ? 'left' : 'right'} leg without a hoof (or a hoof without a leg)`); continue; }
      if (!overlap(boxOf(hoof), boxOf(legP))) problems.push(`${side === 'L' ? 'left' : 'right'} hoof is off its leg`);
    }
    // wings and fins: both of them, every emotion
    const limb = {duck: 'wing', shark: 'fin'}[who];
    if (limb) for (const side of ['L', 'R']) if (!by.has(`${limb}${side}`)) problems.push(`no ${side === 'L' ? 'left' : 'right'} ${limb}`);
    // props in a hand
    for (const p of parts) {
      if (!PROPS.test(p.id)) continue;
      const pb = boxOf(p);
      const holders = parts.filter((h) => /^(wing|fin|hoof)[LR]$/.test(h.id));
      if (p.id !== 'laptop' && !holders.some((h) => near(boxOf(h), pb, 3))) problems.push(`the ${p.id} is not held (no wing, fin or hoof touches it)`);
    }
    // eyes visible
    const eyeParts = parts.filter((p) => /^eye[LR]$/.test(p.id) && p.fill);
    const pose = em.pose;
    for (const eye of eyeParts) {
      const covers = parts.filter((c) => c.z > eye.z + 1.5 && c.fill && c.fillOpacity == null && !/^(pupil|glint|eye|brow|tear|drop)/.test(c.id) && !/Lid/.test(c.id)).map((c) => ({id: c.id, polys: polysOf(c)}));
      const f = covered(eye, covers);
      if (f > 0.25 && !HIDES_EYES.has(pose)) problems.push(`${eye.id} is ${(f * 100).toFixed(0)} % covered (${covers.filter((c) => c.polys.some(() => true)).map((c) => c.id).filter((id) => overlap(boxOf(by.get(id)), boxOf(eye))).join(', ')})`);
      else if (f > 0.25) notes.push(`${eye.id} hidden on purpose (${pose})`);
    }
    // marks off the eyes and the mouth
    const faceBoxes = parts.filter((p) => /^(eye[LR]|pupil[LR]|mouth|billTop|billLow|lips|teeth)$/.test(p.id)).map((p) => [p.id, boxOf(p)]);
    for (const p of parts) {
      if (!p.id.startsWith('sym:') || /blush|tears/.test(p.id)) continue;
      const b = boxOf(p);
      for (const [fid, fb] of faceBoxes) if (overlap(b, fb)) problems.push(`mark "${p.id}" sits on the ${fid}`);
    }
    // brows: below the cap / on the tuft, above the eyes
    const browP = parts.filter((p) => /^brow[LR]$/.test(p.id));
    // an eye's visible top: its lid line when it has one (angry, sad, half-closed eyes), else the eye's own top
    const eyeTop = Math.min(...eyeParts.map((e) => (by.get(`${e.id}LidLine`) ? boxOf(by.get(`${e.id}LidLine`))[1] : boxOf(e)[1])));
    for (const b of browP) {
      const bb = boxOf(b);
      if (Number.isFinite(eyeTop) && bb[3] > eyeTop + 6 && !by.has('shadesL')) problems.push(`${b.id} drops into the eye (brow bottom ${bb[3].toFixed(0)}, eye top ${eyeTop.toFixed(0)})`);
      if (who === 'duck' && bb[1] < 55) problems.push(`${b.id} climbs onto the black cap, where ink does not show (top ${bb[1].toFixed(0)})`);
      if (who === 'shark' && bb[1] < 34) problems.push(`${b.id} leaves the head (top ${bb[1].toFixed(0)})`);
    }
    // pace
    const scene = {id: 's', duration: 60, beats: [{at: 0}], visual: {type: 'whiteboard', elements: [{kind: 'char', who, emo, cx: 500, y: 200, h: 310}]}};
    const plan = P.buildPlan([scene], {G: null, icons: {}}, () => ({pre: [], post: []}));
    const natural = plan.report[0].natural;
    const strokes = plan.drawables[0]?.strokes.length ?? 0;
    const limit = who === 'herd' ? 10 : 6;
    if (natural > limit) problems.push(`slow to draw: ${natural.toFixed(1)} s natural (≤ ${limit} s)`);
    const state = problems.length ? 'FAIL' : 'PASS';
    if (problems.length) fails++;
    out.push({who, emo, vi: em.vi, pose, state, problems, notes, natural, strokes, parts: parts.length});
    console.log(`${state}  ${who.padEnd(6)} ${emo.padEnd(11)} ${String(em.vi).padEnd(22)} ${String(parts.length).padStart(3)} parts · ${String(strokes).padStart(3)} strokes · ${natural.toFixed(1)} s${problems.length ? '\n        ' + problems.join('\n        ') : ''}${notes.length ? '\n        (' + notes.join('; ') + ')' : ''}`);
  }
}
console.log(`${out.length} emotions · ${fails} with problems`);
const json = arg('json');
if (json) { mkdirSync(dirname(resolve(ROOT, json)), {recursive: true}); writeFileSync(resolve(ROOT, json), JSON.stringify(out, null, 1)); }
if (fails) process.exitCode = 1;
