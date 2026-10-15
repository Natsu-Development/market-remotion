#!/usr/bin/env node
/**
 * A paper (whiteboard) edition of a trading-system part, from the dark reel's content.
 *
 *   node scripts/wb/scaffold.mjs timing                      content/timing.json → content/wb-timing.json
 *   node scripts/wb/scaffold.mjs timing --boards=timing-hook  these scenes become boards too (comma-separated old ids)
 *   node scripts/wb/scaffold.mjs timing --images=timing-concept  these stay photos
 *   node scripts/wb/scaffold.mjs intro --all-boards          every photo scene becomes a board (the opener)
 *
 * What carries over unchanged: title, ticker, logo, facts, disclaimer, every scene's role, eyebrow, act, narration,
 * beats (their `at` from the dark reel's measured voice, so the board schedule is right before the new voice exists),
 * holdTail, headline, per-scene ticker; the series map, outro and the photo scenes (ImagePanel draws them on a pinned
 * card under the paper style). What changes: ids get a `wb-` prefix (their own voice stems), `style: "paper"`,
 * `rules: content/whiteboard/rules.json`, no audio fields (voiceover.mjs builds new tracks from the cached sentences),
 * and the scenes chosen for the board become `whiteboard` placeholders — one heading, marked `_design: "placeholder"`
 * so verify refuses the reel until someone designs them — with `_was` noting what the dark scene showed.
 *
 * Which scenes become boards by default: concept, mechanism, principle, counterpoint, warning, section, action; a
 * FilterBoard table. Hooks, evidence and levels keep their FireAnt photo (real numbers belong on the chart).
 */
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
const name = argv.find((a) => !a.startsWith('--'));
const opt = (n) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const flag = (n) => argv.includes(`--${n}`);
if (!name || !existsSync(resolve(ROOT, `content/${name}.json`))) {
  console.error('Usage: node scripts/wb/scaffold.mjs <name> [--boards=a,b] [--images=c] [--all-boards]');
  process.exit(2);
}
const BOARD_ROLES = new Set(['concept', 'mechanism', 'principle', 'counterpoint', 'warning', 'section', 'action']);
const boards = new Set((opt('boards') ?? '').split(',').filter(Boolean));
const images = new Set((opt('images') ?? '').split(',').filter(Boolean));
const src = JSON.parse(readFileSync(resolve(ROOT, `content/${name}.json`), 'utf8'));

const isBoard = (s) => {
  if (images.has(s.id)) return false;
  if (boards.has(s.id)) return true;
  if (s.visual?.type === 'board') return true;
  if (s.visual?.type !== 'image') return false;
  return flag('all-boards') || BOARD_ROLES.has(s.role);
};

let nBoards = 0;
const scenes = src.scenes.map((s) => {
  const {audio, sentenceStarts, _brief, _words, _camera, ...rest} = s;
  const out = {...rest, id: `wb-${s.id}`};
  if (isBoard(s)) {
    nBoards++;
    const v = s.visual;
    out.visual = {
      type: 'whiteboard',
      _design: 'placeholder',
      _was: {
        type: v.type,
        ...(v.src ? {src: v.src} : {}),
        ...(v.caption ? {caption: v.caption} : {}),
        ...(v.annotations?.length ? {marks: v.annotations.map((a) => `${a.kind}${a.label || a.text ? ` «${a.label ?? a.text}»` : ''} b${(a.beat ?? 0) + 1}`)} : {}),
        ...(v.rows?.length ? {rows: v.rows.map((r) => r.symbol ?? r.name)} : {}),
      },
      elements: [{kind: 'heading', text: s.eyebrow || s.beats[0]?.line1 || s.id}],
    };
  }
  return out;
});

const out = {
  ...src,
  title: src.title,
  style: 'paper',
  rules: 'content/whiteboard/rules.json',
  status: 'enriched',
  scenes,
};
delete out.unsupported;
const dest = resolve(ROOT, `content/wb-${name}.json`);
if (existsSync(dest) && !flag('force')) {
  console.error(`${dest.replace(ROOT + '/', '')} exists — --force to overwrite it`);
  process.exit(1);
}
writeFileSync(dest, JSON.stringify(out, null, 2) + '\n');
console.log(`content/wb-${name}.json: ${scenes.length} scenes, ${nBoards} board placeholder(s) — ${scenes.filter((s) => s.visual.type === 'whiteboard').map((s) => s.id).join(', ')}`);
