#!/usr/bin/env node
/**
 * The whiteboard author's inner loop: grade every board of a content file in a second, without rendering.
 *
 *   node scripts/wb/lint.mjs content/wb-timing.json               every whiteboard scene
 *   node scripts/wb/lint.mjs content/wb-timing.json --scene=wb-timing-concept
 *   node scripts/wb/lint.mjs content/wb-timing.json --quiet        problems only, no schedule table
 *
 * Prints, per scene, the hand's schedule (beat windows, when each element draws) and the problems
 * scripts/wb/checks.mjs finds (off the board, overlapping, over the beat, placeholder) plus the shape checks verify
 * would raise (unknown kind, colour, icon, peep, photo). Exit 1 on a FAIL, 0 otherwise. verify runs the same grading.
 */
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {boardLib, gradeScene} from './checks.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
/** The chain's cast (content/whiteboard/cast.json): the roles a peep's `who` may name, with their moods and poses. */
const CAST = (() => { try { return JSON.parse(readFileSync(resolve(ROOT, 'content/whiteboard/cast.json'), 'utf8')); } catch { return null; } })();
const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--'));
const opt = (n) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const QUIET = argv.includes('--quiet');
if (!file || !existsSync(resolve(ROOT, file))) {
  console.error('Usage: node scripts/wb/lint.mjs content/wb-<name>.json [--scene=<id>] [--quiet]');
  process.exit(2);
}
const reel = JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const only = opt('scene');
const B = await boardLib(ROOT);
const ICONS = JSON.parse(readFileSync(resolve(ROOT, 'src/shared/tabler-icons.json'), 'utf8'));
const KINDS = new Set(B.KINDS);
const COLORS = new Set(B.COLORS_WB);
const r2 = (n) => n.toFixed(2);
let fails = 0, warns = 0;

for (const s of reel.scenes) {
  if (s.visual?.type !== 'whiteboard' || (only && s.id !== only)) continue;
  const els = s.visual.elements ?? [];
  const shape = [];
  els.forEach((e, j) => {
    if (!KINDS.has(e?.kind)) shape.push(`element ${j}: kind "${e?.kind}" not in ${[...KINDS].join('|')}`);
    if (e?.color !== undefined && !COLORS.has(e.color)) shape.push(`element ${j}: color "${e.color}" not in ${[...COLORS].join('|')}`);
    if (e?.at !== undefined && (!Number.isInteger(e.at) || e.at < 0 || e.at >= (s.beats ?? []).length)) shape.push(`element ${j}: at ${e.at} is not a beat of this scene (${(s.beats ?? []).length} beats)`);
    if (e?.kind === 'icon' && !ICONS[e.name]) shape.push(`element ${j}: icon "${e.name}" unknown — node scripts/wb/icons.mjs add ${e.name}`);
    if (e?.kind === 'peep') {
      // a cast member (who + mood [+ pose], content/whiteboard/cast.json) or a loose bust by name
      const role = e.who ? CAST?.roles?.[e.who] : null;
      const file = e.who ? `whiteboard/cast/${e.who}-${e.mood ?? 'calm'}${e.pose && e.pose !== 'stand' ? `-${e.pose}` : ''}.svg` : `whiteboard/peeps/${e.name}.svg`;
      if (e.who && !role) shape.push(`element ${j}: who "${e.who}" is not a cast role (${Object.keys(CAST?.roles ?? {}).join('|')})`);
      else if (role && !role.moods.includes(e.mood ?? 'calm')) shape.push(`element ${j}: ${e.who} has no mood "${e.mood}" (${role.moods.join('|')})`);
      else if (role && e.pose && !(role.poses ?? ['stand']).includes(e.pose)) shape.push(`element ${j}: ${e.who} has no pose "${e.pose}" (${(role.poses ?? ['stand']).join('|')})`);
      else if (!e.who && !e.name) shape.push(`element ${j}: a peep needs who (a cast role) or name (a bust)`);
      else if (!existsSync(resolve(ROOT, 'public', file))) shape.push(`element ${j}: peep public/${file} missing${e.who ? ' — node scripts/wb/cast.mjs build' : ' — ls public/whiteboard/peeps'}`);
    }
    if (e?.kind === 'photo' && (!e.src || !existsSync(resolve(ROOT, 'public', e.src)))) shape.push(`element ${j}: photo public/${e.src} missing`);
  });
  const g = shape.length ? {fail: shape, warn: [], schedule: null} : gradeScene(B, s);
  fails += g.fail.length;
  warns += g.warn.length;
  const state = g.fail.length ? 'FAIL' : g.warn.length ? 'WARN' : 'PASS';
  console.log(`── ${s.id} [${s.role ?? '?'}] ${state} · ${els.length} elements · ${(s.beats ?? []).length} beats · ${r2(s.duration ?? 0)} s`);
  if (!QUIET && g.schedule) {
    for (const w of g.schedule.windows) {
      const b = s.beats[w.beat];
      console.log(`   beat ${w.beat + 1} at ${r2(b?.at ?? 0)} s · window ${r2(w.start)}–${r2(w.end)} · ${w.count} element(s) · drawn by ${r2(w.drawEnd)}${w.overflow > 0.05 ? ` · OVER by ${r2(w.overflow)} s` : ''}   «${b?.line1 ?? ''}${b?.line2 ? ' / ' + b.line2 : ''}»`);
      for (const it of g.schedule.items.filter((x) => x.beat === w.beat)) {
        const e = els[it.i];
        console.log(`      ${String(it.i).padStart(2)} ${r2(it.t0)}–${r2(it.t1)} ${e.kind.padEnd(8)} ${e.text ? `«${String(e.text).replace(/\n/g, ' / ')}»` : e.name ?? (e.src ? String(e.src).split('/').pop() : '')}${it.hand ? '' : '  (no hand)'}`);
      }
    }
  }
  for (const m of g.fail) console.log(`   FAIL ${m}`);
  for (const m of g.warn) console.log(`   WARN ${m}`);
}
console.log(`\n${file}: ${fails} fail · ${warns} warn`);
process.exit(fails ? 1 : 0);
