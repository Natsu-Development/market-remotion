#!/usr/bin/env node
/**
 * Packs the cast library (public/vox/cast/<id>/lib.json and the stroke files it names, the reference repo's format,
 * built by scripts/vox/natural/) into src/vox/cast.json, the one file the renderer imports:
 *   {who: {height, base: {w, h, stable, faces: {neutral | <emotion>: strokes}, zone, shifts}, poses: {<pose>: strokes}}}
 * Face files are used as they are: the build already fitted each one over the master's stable lines.
 *
 *   node scripts/vox/bundle-cast.mjs [ids...] [--dir=public/vox/cast-peeps]
 * --dir= reads another library in the same format (default public/vox/cast; public/vox/cast-peeps is the Open Peeps
 * fallback, scripts/vox/natural/peeps.mjs + engine/peeps_build.py).
 */
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CAST = resolve(ROOT, process.argv.find((a) => a.startsWith('--dir='))?.slice(6) || 'public/vox/cast');
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const round = (f) => ({
  w: f.w, h: f.h, pen: f.pen,
  strokes: f.strokes.map((s) => ({w: +s.w.toFixed(2), pts: s.pts.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)])})),
  fills: (f.fills ?? []).map((fl) => ({...(fl.color ? {color: fl.color} : {}), pts: fl.pts.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]), ...(fl.holes ? {holes: fl.holes.map((h) => h.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]))} : {})})),
});
const shift = (f, [dx, dy] = [0, 0]) => (dx || dy ? {...f, strokes: f.strokes.map((s) => ({...s, pts: s.pts.map(([x, y]) => [x + dx, y + dy])})), fills: f.fills.map((fl) => ({...fl, pts: fl.pts.map(([x, y]) => [x + dx, y + dy]), ...(fl.holes ? {holes: fl.holes.map((h) => h.map(([x, y]) => [x + dx, y + dy]))} : {})}))} : f);

const out = {};
for (const id of ids.length ? ids : readdirSync(CAST).filter((f) => !f.startsWith('.'))) {
  const dir = resolve(CAST, id);
  const libPath = resolve(dir, 'lib.json');
  if (!existsSync(libPath)) { console.warn(`${id}: no lib.json — skipped`); continue; }
  const lib = read(libPath);
  const base = lib.poses?.base;
  if (!base) { console.warn(`${id}: lib.json has no base pose — skipped`); continue; }
  const stable = round(read(resolve(dir, base.stable)));
  const faces = {};
  for (const [emo, file] of Object.entries(base.faces ?? {})) {
    // face files are already fitted over the stable lines (lib.json `shifts` only record how each edit was aligned
    // before its face was cut, in source px and (dy, dx) order) — the reference renderer never moves them, nor does this
    faces[emo] = round(read(resolve(dir, file)));
  }
  const poses = {};
  for (const [name, p] of Object.entries(lib.poses)) {
    if (name === 'base' || !p.file) continue;
    poses[name] = round(read(resolve(dir, p.file)));
    // the flat colours under a pose's lines (scripts/vox/natural: a Draw Things colour edit sampled per closed region)
    if (p.color && existsSync(resolve(dir, p.color))) poses[name].color = round(read(resolve(dir, p.color)));
  }
  const color = base.color && existsSync(resolve(dir, base.color)) ? round(read(resolve(dir, base.color))) : undefined;
  out[id] = {height: lib.height, base: {w: stable.w, h: stable.h, stable, faces, zone: base.zone, shifts: base.shifts ?? {}, ...(color ? {color} : {})}, poses};
  const n = (f) => f.strokes.length;
  const nc = (f) => (f?.fills?.length ?? 0);
  console.log(`${id}: colour regions base ${nc(color)}${Object.entries(poses).map(([k, f]) => ` ${k} ${nc(f.color)}`).join('')}`);
  console.log(`${id}: stable ${n(stable)} strokes · faces ${Object.entries(faces).map(([k, f]) => `${k} ${n(f)}+${f.fills.length}`).join(', ')} · poses ${Object.entries(poses).map(([k, f]) => `${k} ${n(f)}`).join(', ') || 'none'}`);
}
writeFileSync(resolve(ROOT, 'src/vox/cast.json'), JSON.stringify(out));
console.log(`→ src/vox/cast.json (${(JSON.stringify(out).length / 1024).toFixed(0)} KB)`);
