#!/usr/bin/env node
/**
 * The chain's cast: one fixed Open Peeps character per role (content/whiteboard/cast.json), a face per mood and a body
 * per pose, composed from the part library in scripts/wb/open-peeps (MIT) into public/whiteboard/cast/
 * <role>-<mood>[-<pose>].svg — the files a board's {kind: 'peep', who, mood, pose} element draws. The composition copies
 * the package's Effigy: the same group transforms and the per-part offsets, read from its Effigy.js.
 *
 *   node scripts/wb/cast.mjs build                 every role × mood × pose (skips files that are up to date; --force)
 *   node scripts/wb/cast.mjs sheet                 build + out/wb-preview/cast-sheet.png (Chrome headless) to LOOK at
 *   node scripts/wb/cast.mjs try <head> <body> [face] [--top=#hex --accessory=X --beard=Y]   one draft into out/wb-preview/cast-try/
 *   node scripts/wb/cast.mjs list                  roles, moods, poses and the files
 */
import {existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LIB = resolve(ROOT, 'scripts/wb/open-peeps');
const OUT = resolve(ROOT, 'public/whiteboard/cast');
const CAST_FILE = resolve(ROOT, 'content/whiteboard/cast.json');
const argv = process.argv.slice(2);
const cmd = argv.find((a) => !a.startsWith('--')) ?? 'build';
const opt = (n, d) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const flag = (n) => argv.includes(`--${n}`);

/** Effigy's bust: the viewBox it draws into, and the part groups' transforms. */
export const VIEWBOX = [184.21621621621625, 210.7874999999999, 940.2702702702704, 1130.5875];
export const RATIO = VIEWBOX[2] / VIEWBOX[3];
const GROUPS = {body: 'translate(147, 639)', hair: 'translate(342, 190)', face: 'translate(531, 366)', beard: 'translate(495, 518)', accessory: 'translate(419, 421)'};

/** The per-type nudges of Effigy.js (`if (head.type === "Bun") return <g transform="translate(-20 -30)">…`). */
const offsets = (() => {
  const src = readFileSync(resolve(LIB, 'Effigy.js'), 'utf8');
  const out = {head: {}, beard: {}, accessory: {}, body: {}};
  for (const m of src.matchAll(/if \((head|beard|accessory|body)\.type === "(\w+)"\) \{\s*return React\.createElement\("g", \{ transform: '([^']+)' \}/g)) out[m[1]][m[2]] = m[3];
  return out;
})();

const cache = new Map();
const part = async (dir, type) => {
  const key = `${dir}/${type}`;
  if (!cache.has(key)) {
    const file = resolve(LIB, dir, `${type}.js`);
    if (!existsSync(file)) throw new Error(`no ${dir} part "${type}" (ls ${LIB}/${dir})`);
    cache.set(key, (await import(pathToFileURL(file).href)).default);
  }
  return cache.get(key);
};

const g = (props, ...children) => React.createElement('g', props, ...children);
const wrap = (t, node) => (t ? g({transform: t}, node) : node);

/** One bust as an SVG string. */
export const compose = async ({head, body, face, beard, accessory, colors}) => {
  const {outline, skin, top, hair} = colors;
  const Body = await part('body/effigy', body);
  const Head = await part('head', head);
  const Face = await part('face', face);
  const Beard = beard ? await part('beard', beard) : null;
  const Acc = accessory ? await part('accessory', accessory) : null;
  const bodyOpts = {skinColor: skin, outlineColor: outline, topColor: top, blazerColor: top, jacketColor: top, paperColor: '#FFFFFF', cupColor: top, computerColor: '#3A3A3A'};
  const svg = React.createElement('svg', {xmlns: 'http://www.w3.org/2000/svg', viewBox: VIEWBOX.join(' '), width: Math.round(VIEWBOX[2]), height: Math.round(VIEWBOX[3])},
    g({id: 'Bust'},
      g({id: 'Body', transform: GROUPS.body}, React.createElement(Body, bodyOpts)),
      wrap(offsets.body[body], g({id: 'Head'},
        g({id: 'Hair', transform: GROUPS.hair}, wrap(offsets.head[head], React.createElement(Head, {outlineColor: outline, skinColor: skin, hairColor: hair ?? outline}))),
        g({id: 'Face', transform: GROUPS.face}, React.createElement(Face, {outlineColor: outline})),
        Beard ? g({id: 'Beard', transform: GROUPS.beard}, wrap(offsets.beard[beard], React.createElement(Beard, {outlineColor: outline}))) : null,
        Acc ? g({id: 'Accessories', transform: GROUPS.accessory}, wrap(offsets.accessory[accessory], React.createElement(Acc, {outlineColor: outline}))) : null,
      )),
    ));
  return renderToStaticMarkup(svg);
};

export const loadCast = () => JSON.parse(readFileSync(CAST_FILE, 'utf8'));
export const fileOf = (who, mood, pose) => `${who}-${mood}${pose && pose !== 'stand' ? `-${pose}` : ''}.svg`;

/** Every (role, mood, pose) the cast file allows. */
export const combos = (cast) => {
  const out = [];
  for (const [who, r] of Object.entries(cast.roles)) {
    for (const mood of r.moods) for (const pose of r.poses?.length ? r.poses : ['stand']) out.push({who, mood, pose, file: fileOf(who, mood, pose)});
  }
  return out;
};

const build = async (cast, force) => {
  mkdirSync(OUT, {recursive: true});
  const stamp = Math.max(statSync(CAST_FILE).mtimeMs, statSync(fileURLToPath(import.meta.url)).mtimeMs);
  let made = 0;
  for (const c of combos(cast)) {
    const r = cast.roles[c.who];
    const file = resolve(OUT, c.file);
    if (!force && existsSync(file) && statSync(file).mtimeMs > stamp) continue;
    const face = cast.moods[c.mood];
    if (!face) throw new Error(`role ${c.who}: mood "${c.mood}" is not in cast.moods`);
    const body = (cast.poses[c.pose] === undefined ? (() => { throw new Error(`role ${c.who}: pose "${c.pose}" is not in cast.poses`); })() : cast.poses[c.pose]) ?? r.body;
    const svg = await compose({head: r.head, body, face, beard: r.beard, accessory: r.accessory, colors: {...cast.colors, top: r.top, hair: r.hair}});
    writeFileSync(file, svg);
    made++;
  }
  return made;
};

const sheet = async (cast) => {
  const dir = resolve(ROOT, 'out/wb-preview');
  mkdirSync(dir, {recursive: true});
  const cells = [];
  for (const [who, r] of Object.entries(cast.roles)) {
    cells.push(`<h2>${who} — ${r.label} <small>(${r.head} + ${r.body}${r.beard ? ' + ' + r.beard : ''}${r.accessory ? ' + ' + r.accessory : ''})</small></h2><div class="row">`);
    for (const c of combos(cast).filter((c) => c.who === who)) cells.push(`<figure><img src="${pathToFileURL(resolve(OUT, c.file)).href}"><figcaption>${c.mood}${c.pose !== 'stand' ? ' · ' + c.pose : ''}</figcaption></figure>`);
    cells.push('</div>');
  }
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:24px;background:#F5EBD7;font:16px Helvetica,Arial;color:#2B2B2B;width:1552px}h2{font-size:22px;margin:18px 0 6px}small{font-weight:normal;color:#6B6B6B}.row{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:150px;text-align:center}img{width:150px;height:180px;object-fit:contain;background:#FFFCF4;border:1px solid #d9cfbb;border-radius:6px}figcaption{font-size:14px;margin-top:2px}</style>${cells.join('')}`;
  const page = resolve(dir, 'cast-sheet.html');
  writeFileSync(page, html);
  const png = resolve(dir, 'cast-sheet.png');
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const rows = Object.values(cast.roles).reduce((n, r) => n + Math.ceil((r.moods.length * (r.poses?.length || 1)) / 10), 0);
  execFileSync(chrome, [`--headless=new`, `--user-data-dir=${resolve(dir, '.chrome')}`, `--no-first-run`, `--hide-scrollbars`, `--window-size=1600,${Math.min(6000, 120 + rows * 215 + Object.keys(cast.roles).length * 60)}`, `--screenshot=${png}`, pathToFileURL(page).href], {stdio: 'ignore'});
  return png;
};

const cast = loadCast();
if (cmd === 'list') {
  console.log('moods:', Object.keys(cast.moods).join(' '));
  console.log('poses:', Object.keys(cast.poses).join(' '));
  for (const [who, r] of Object.entries(cast.roles)) console.log(`${who.padEnd(8)} ${r.label}\n         moods ${r.moods.join(' ')}\n         poses ${(r.poses ?? ['stand']).join(' ')}`);
  console.log(`${existsSync(OUT) ? readdirSync(OUT).filter((f) => f.endsWith('.svg')).length : 0} files in public/whiteboard/cast`);
} else if (cmd === 'build' || cmd === 'sheet') {
  const made = await build(cast, flag('force'));
  console.log(`${made} file(s) composed → public/whiteboard/cast (${combos(cast).length} in the cast)`);
  if (cmd === 'sheet') console.log(`sheet → ${(await sheet(cast)).replace(ROOT + '/', '')}`);
} else if (cmd === 'try') {
  const [, head, body, face = 'Calm'] = argv.filter((a) => !a.startsWith('--'));
  const dir = resolve(ROOT, 'out/wb-preview/cast-try');
  mkdirSync(dir, {recursive: true});
  const svg = await compose({head, body, face, beard: opt('beard'), accessory: opt('accessory'), colors: {...cast.colors, top: opt('top', '#2F5BD3'), hair: opt('hair')}});
  const file = resolve(dir, `${head}-${body}-${face}.svg`);
  writeFileSync(file, svg);
  console.log(file.replace(ROOT + '/', ''));
} else {
  console.error('usage: cast.mjs build | sheet | try <head> <body> [face] | list');
  process.exit(2);
}
