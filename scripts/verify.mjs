#!/usr/bin/env node
/**
 * Grades content/<reel>.json before it costs anything to be wrong.
 *
 *   npm run verify                every registered reel
 *   npm run verify -- Channel     one reel
 *   npm run verify -- --strict    warnings and skips become errors (CI gate)
 *   npm run verify -- --json      machine-readable, for an orchestrator
 *
 * Exit codes are the contract:
 *   0  clean (warnings allowed)   -> go on to voiceover / render
 *   1  content errors             -> edit content/<reel>.json
 *   2  verify itself broke        -> STOP editing content; fix the environment
 *
 * Most checks need no audio, which is the point: the authoring loop is
 * draft -> verify -> revise, and it runs in about a second. Checks that need a
 * wav report SKIP until one exists rather than FAIL, so you pay the
 * model-loading cost once, after the words are already right.
 *
 * Every budget lives in src/shared/content-rules.json, which this file and
 * .claude/skills/market-video/SKILL.md both read. Nothing restates a constant.
 */
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {reels} from './lib/reels.mjs';
import {roleNames, roleOf, roleSpec} from './lib/roles.mjs';
import {heardCheck} from './lib/heard.mjs';
import {lexiconOf, loadRules, spellerOf} from './lib/rules.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/**
 * The rules grading the reel being checked. market-video's reels use content-rules.json; a reel
 * with its own `rules` field (market-review's) is graded by that file, engine constants inherited
 * (scripts/lib/rules.mjs). Set per reel in the run loop; the repo-wide checks use BASE.
 */
const BASE = loadRules(ROOT);
let R = BASE;
/** The Tabler icons a whiteboard may draw (scripts/wb/icons.mjs). */
const ICONS = (() => { try { return JSON.parse(readFileSync(resolve(ROOT, 'src/shared/tabler-icons.json'), 'utf8')); } catch { return {}; } })();
/** The cast (2026-11-17): the duck, the shark, the sheep — vector rigs with their emotions (src/vox/rig). */
const CAST = (await import(pathToFileURL(resolve(ROOT, 'src/vox/rig/index.ts')).href).catch(() => null))?.CAST ?? null;

const SEV = {pass: 'PASS', warn: 'WARN', fail: 'FAIL', skip: 'SKIP'};

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith('--')));
const selectors = argv.filter((a) => !a.startsWith('--'));
const STRICT = flags.has('--strict');
const JSON_OUT = flags.has('--json');

const die = (msg) => {
  console.error(`verify: ${msg}`);
  process.exit(2);
};

// ---------------------------------------------------------------- inputs

let ROOT_REG;
try {
  ROOT_REG = reels(ROOT);
} catch (e) {
  die(`cannot read the reel registry — ${e.message}`);
}
if (!ROOT_REG.size) die('no reels found in src/Root.tsx (REELS)');

const allIds = [...ROOT_REG.keys()].sort();
const DRAFTS = new Map();
for (const s of selectors) {
  // A path to a content file checks a DRAFT without registering it (a writer's merged copy),
  // so parallel drafts never have to touch content/<name>.json or src/Root.tsx.
  if (s.endsWith('.json')) {
    if (!existsSync(resolve(ROOT, s))) die(`no content file at ${s}`);
    DRAFTS.set(s, s);
    continue;
  }
  if (!allIds.includes(s)) die(`no reel "${s}". Available: ${allIds.join(', ')}`);
}
const ids = selectors.length ? selectors : allIds;

let SERIES = null;
try {
  SERIES = JSON.parse(readFileSync(resolve(ROOT, R.series.path), 'utf8'));
} catch {
  /* checkSeries reports it */
}

// ---------------------------------------------------------------- helpers

const monthIndex = (t) => {
  const [y, m] = String(t).split('-').map(Number);
  return y * 12 + (m - 1);
};

/** Ported verbatim from scripts/voiceover.mjs — atSentence indexes THIS list. */
const sentences = (text) => {
  const parts = String(text).replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim()).filter(Boolean);
  const merged = [];
  for (const p of parts) {
    if (merged.length && p.split(' ').length < 3) merged[merged.length - 1] += ' ' + p;
    else merged.push(p);
  }
  return merged;
};

const words = (s) => String(s).trim().split(/\s+/).filter(Boolean);

const ffprobe = (file) => {
  try {
    return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', file], {encoding: 'utf8'}).trim());
  } catch {
    return null;
  }
};

class Report {
  constructor() { this.reels = []; this.repoChecks = []; }
  reel(name) { const r = {reel: name, checks: []}; this.reels.push(r); return r; }
  static add(bucket, id, severity, message, fix) {
    bucket.push({id, severity, message, ...(fix ? {fix} : {})});
  }
}
const add = Report.add;

/** The level content-rules `arc.severity` gives one story rule; unlisted rules warn. */
const sevOf = (rule) => SEV[R.arc.severity?.[rule]] ?? SEV.warn;

/**
 * One check whose notes carry their own level (see sevOf): the worst decides the check,
 * and each note is tagged with its level when the check mixes them.
 */
const addGraded = (bucket, id, notes, passMessage) => {
  if (!notes.length) { add(bucket, id, SEV.pass, passMessage); return; }
  const worst = notes.some((n) => n.sev === SEV.fail) ? SEV.fail : SEV.warn;
  const mixed = new Set(notes.map((n) => n.sev)).size > 1;
  add(bucket, id, worst, `${notes.length} ${id} ${worst === SEV.fail ? 'problem' : 'note'}(s)`,
    notes.map((n) => (mixed ? `${n.sev}: ${n.text}` : n.text)).join('; '));
};

// ---------------------------------------------------------------- checks

const VISUAL_REQUIRED = {
  image: ['src'],
  lines: ['top', 'bottom'],
  movers: ['left'],
  board: ['columns', 'rows'],
  // stock-video's CANSLIM checklist (src/scenes/Scorecard.tsx, 2026-11-30): rows of {key, label, value, verdict}.
  scorecard: ['rows'],
  // stock-video's drawn panels (2026-12-02): the Wyckoff cycle overview (src/scenes/WyckoffCycle.tsx), the valuation
  // football field (FootballField.tsx) and the income/cash bridge (Waterfall.tsx) — every figure they print is a display string.
  wyckoff: ['now'],
  football: ['unit', 'min', 'max', 'price', 'rows'],
  waterfall: ['unit', 'steps'],
  outro: ['brand', 'kicker', 'pill', 'line'],
  series: ['current', 'parts'],
  whiteboard: ['elements'],
};
/** The whiteboard panel's element kinds and marker colours (src/lib/boardSchedule.ts, src/paper.ts). */
const WB_KINDS = new Set(['heading', 'text', 'icon', 'char', 'stamp', 'box', 'arrow', 'path', 'bubble', 'photo']);
const WB_COLORS = new Set(['ink', 'red', 'blue', 'green', 'grey', 'yellow']);
/** Drawn panels removed 2026-10-06 (user: "remove the drawn scene since already have the picture and indicator of fireant"). */
const REMOVED_VISUALS = new Set(['candles', 'macd', 'rsi', 'pictogram', 'bars', 'list', 'cards', 'zigzag', 'riskReward']);
const ACCENTS = new Set(['gold', 'red', 'green', 'white']);
/** Image marks may also take the direction pair (src/theme.ts COLORS.up/down) — never text. */
const MARK_ACCENTS = new Set([...ACCENTS, 'up', 'down']);
/** The TTS pronunciation map (voice.lexicon) and ticker speller (voice.letters) as scripts/voiceover.mjs applies them. */
let LEXICON = lexiconOf(R);
let SPELL = spellerOf(R);
const respell = (text) => LEXICON.reduce(
  (t, [word, say]) => t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), say),
  String(text ?? ''),
);
const sayAs = (text) => (SPELL ? SPELL(respell(text)) : respell(text));
/** Camera drift while an image shot holds (src/types.ts ImageShot). */
const SHOT_MOVES = new Set(['push_in', 'pull_out', 'pan', 'tilt', 'static']);

/** Schema is a gate, not a peer: one clear FAIL beats twenty confusing ones. */
function checkSchema(t, reel) {
  const errs = [];
  if (!Array.isArray(reel.scenes) || !reel.scenes.length) errs.push('scenes[] is missing or empty');
  for (const [i, s] of (reel.scenes ?? []).entries()) {
    const at = `scene ${i + 1} (${s.id ?? '?'})`;
    for (const k of ['id', 'act', 'duration', 'beats', 'visual']) {
      if (s[k] === undefined) errs.push(`${at}: missing ${k}`);
    }
    if (s.eyebrow === undefined) errs.push(`${at}: missing eyebrow (use "" for none)`);
    if (s.act && R.arc && !R.arc.acts.includes(s.act)) errs.push(`${at}: act "${s.act}" not in ${R.arc.acts.join('|')}`);
    if (s.role !== undefined && !roleSpec(R, s.role)) errs.push(`${at}: role "${s.role}" not in ${roleNames(R).join('|')}`);
    if (s.id && R.arc?.sceneIdPattern && !new RegExp(R.arc.sceneIdPattern).test(s.id)) errs.push(`${at}: id "${s.id}" does not match ${R.arc.sceneIdPattern}`);
    const v = s.visual ?? {};
    if (REMOVED_VISUALS.has(v.type)) {
      errs.push(`${at}: visual.type "${v.type}" was removed 2026-10-06 — charts and indicators are FireAnt/terminal photos: use an image panel (scripts/shoot.mjs)`);
    } else if (!VISUAL_REQUIRED[v.type]) {
      errs.push(`${at}: visual.type "${v.type}" is not one of ${Object.keys(VISUAL_REQUIRED).join('|')}`);
    } else {
      for (const k of VISUAL_REQUIRED[v.type]) {
        if (v[k] === undefined) errs.push(`${at}: ${v.type} needs ${k}`);
      }
      if (v.accent && !ACCENTS.has(v.accent)) errs.push(`${at}: accent "${v.accent}" invalid`);
      if (v.type === 'image' && v.annotations !== undefined) {
        if (!Array.isArray(v.annotations)) errs.push(`${at}: annotations must be an array`);
        for (const [j, a] of (Array.isArray(v.annotations) ? v.annotations : []).entries()) {
          const where = `${at} annotation ${j}`;
          const frac = (n) => typeof n === 'number' && n >= 0 && n <= 1;
          const need = {box: ['x', 'y', 'w', 'h'], circle: ['x', 'y', 'r'], label: ['x', 'y'], arrow: [], line: [], hline: ['y'], vline: ['x']}[a.kind];
          if (!need) { errs.push(`${where}: kind "${a.kind}" not in box|circle|arrow|line|label|hline|vline`); continue; }
          for (const k of need) if (!frac(a[k])) errs.push(`${where}: ${k} must be a fraction 0..1`);
          if ((a.kind === 'arrow' || a.kind === 'line') && !(Array.isArray(a.from) && Array.isArray(a.to) && [...a.from, ...a.to].every(frac))) {
            errs.push(`${where}: ${a.kind} needs from/to as [x, y] fractions 0..1`);
          }
          if (a.kind === 'label' && !a.text) errs.push(`${where}: label needs text`);
          if (a.kind === 'label' && a.anchor !== undefined && !['start', 'middle', 'end'].includes(a.anchor)) errs.push(`${where}: anchor "${a.anchor}" not in start|middle|end`);
          if (a.accent && !MARK_ACCENTS.has(a.accent)) errs.push(`${where}: accent "${a.accent}" invalid`);
          if (a.until !== undefined && !(Number.isInteger(a.until) && a.until >= (a.beat ?? 0))) {
            errs.push(`${where}: until ${a.until} must be an integer beat at or after its beat (${a.beat ?? 0})`);
          }
        }
      }
      if (v.type === 'image') {
        const frac = (n) => typeof n === 'number' && n >= 0 && n <= 1;
        const rectOk = (r) => r && frac(r.x) && frac(r.y) && typeof r.w === 'number' && typeof r.h === 'number'
          && r.w > 0 && r.h > 0 && r.x + r.w <= 1.0001 && r.y + r.h <= 1.0001;
        if (v.crop !== undefined && !rectOk(v.crop)) errs.push(`${at}: crop must be {x,y,w,h} fractions of the photo, inside it`);
        for (const [j, m] of (Array.isArray(v.masks) ? v.masks : v.masks === undefined ? [] : [null]).entries()) {
          if (!rectOk(m)) errs.push(`${at} mask ${j}: must be {x,y,w,h} fractions of the photo`);
        }
      }
      if (v.type === 'movers') {
        // `right` may be left out when the list is five names or fewer (a board of one column).
        for (const side of ['left', 'right']) {
          const col = v[side];
          if (side === 'right' && col === undefined) continue;
          if (!col?.title) errs.push(`${at}: movers.${side} needs a title`);
          if (!Array.isArray(col?.rows) || !col.rows.length) errs.push(`${at}: movers.${side}.rows needs at least one row`);
          else if (col.rows.length > 10) errs.push(`${at}: movers.${side} has ${col.rows.length} rows; the panel fits ten (one-line rows past five)`);
          else if (!col.rows.every((r) => typeof r.symbol === 'string' && Number.isFinite(r.changePercent))) errs.push(`${at}: movers.${side}.rows need symbol and changePercent`);
          else if (col.metric === 'rs' && !col.rows.every((r) => Number.isFinite(r.rs1m))) errs.push(`${at}: movers.${side} shows RS 1M but a row has no rs1m`);
          else if (!col.rows.every((r) => r.volumeVsSma20Percent == null || Number.isFinite(r.volumeVsSma20Percent))) errs.push(`${at}: movers.${side} has a row whose volumeVsSma20Percent is not a number`);
          if (col?.metric !== undefined && !['change', 'rs'].includes(col.metric)) errs.push(`${at}: movers.${side} metric "${col.metric}" is not change|rs`);
          if (col?.accent && !ACCENTS.has(col.accent)) errs.push(`${at}: movers.${side} accent "${col.accent}" invalid`);
        }
        // The Volume spike board lights the names reviewed next on a later beat, like the filter boards (user 2026-10-06).
        for (const e of v.emphasis ?? []) {
          if (!Number.isInteger(e.beat) || e.beat < 1) errs.push(`${at}: movers emphasis beat ${e.beat} — emphasis plays on beat 2 or later (index ≥ 1)`);
          if (e.set !== 'focus') errs.push(`${at}: movers emphasis set "${e.set}" is not focus`);
          else if (![...(v.left?.rows ?? []), ...(v.right?.rows ?? [])].some((r) => r?.focus)) errs.push(`${at}: movers emphasis lights the focus rows but no row has focus: true`);
        }
      }
      if (v.type === 'board' && v.mode === 'sector') {
        // The weekly's ICB industry ranking (market-review rules.sectors, scripts/review/lib/sectors.mjs; user
        // 2026-10-06: "Also include major ranking"): one row per group — its short name in place of a ticker, its number
        // of liquid stocks, its median RS 1M with the bar, and optionally its median % of the week and its share above
        // SMA200. No price and no day's change; a missing optional figure prints "—".
        // `topSymbols` (2026-10-09, user: "With the scene 05 also listing 2-3 stock with this major ranking?"): the group's
        // strongest tickers by RS 1M, ≤ 3, strongest first — review-sectors compares them with the pack.
        const SCOLS = {members: 'members', rs1m: 'rs1m', weekChange: 'weekChangePercent', aboveSma200Share: 'aboveSma200Share', topSymbols: 'topSymbols'};
        const cols = Array.isArray(v.columns) ? v.columns : [];
        const unknown = cols.filter((c) => !(c in SCOLS));
        if (unknown.length) errs.push(`${at}: sector board columns ${unknown.join(', ')} are not ${Object.keys(SCOLS).join('|')}`);
        if (!cols.includes('rs1m')) errs.push(`${at}: a sector board ranks by RS 1M and shows it`);
        if (!Array.isArray(v.rows) || !v.rows.length) errs.push(`${at}: board.rows needs at least one row`);
        else if (v.rows.length > 10) errs.push(`${at}: board has ${v.rows.length} rows; it fits ten`);
        else {
          for (const r of v.rows) {
            if (typeof r.name !== 'string' || !r.name.trim() || !Number.isFinite(r.rs1m)) { errs.push(`${at}: sector board rows need name and rs1m`); break; }
            if (r.name.length > 22) { errs.push(`${at}: sector name "${r.name}" is longer than 22 characters (rules.sectors.short)`); break; }
            if (cols.includes('members') && !Number.isInteger(r.members)) { errs.push(`${at}: sector row ${r.name} has no members count`); break; }
            if (r.topSymbols != null && (!Array.isArray(r.topSymbols) || r.topSymbols.length > 3 || r.topSymbols.some((x) => typeof x !== 'string' || !/^[A-Z0-9]{3,4}$/.test(x)))) { errs.push(`${at}: sector row ${r.name} topSymbols must be ≤ 3 tickers (3–4 capitals)`); break; }
          }
        }
        for (const e of v.emphasis ?? []) {
          if (!Number.isInteger(e.beat) || e.beat < 1) errs.push(`${at}: board emphasis beat ${e.beat} — emphasis plays on beat 2 or later (index ≥ 1)`);
          if (e.set !== 'focus') errs.push(`${at}: board emphasis set "${e.set}" is not focus`);
          else if (!(v.rows ?? []).some((r) => r?.focus)) errs.push(`${at}: board emphasis lights the focus rows but no row has focus: true`);
        }
      } else if (v.type === 'board') {
        // A screener filter drawn as a table (market-review rs/uptrend, src/scenes/FilterBoard.tsx). RS 1M and the
        // day's change are the columns the user asked for by name (2026-10-01 evening); every printed column needs
        // its figure on every row (a row without one prints "—", which is only right for a missing average).
        // The weekly's Momentum boards (2026-10-06) print the WEEK's change in the change slot (`weekChange`, the board
        // has no day column then), the terminal's trendline signal as a pill (`signal`, coloured by `signalKind`) and RS 3M.
        // The weekly's watchlist (2026-10-18) adds `filters`: one chip per saved filter that found the name — a list of the
        // terminal's filter names, at least one.
        const COLS = {price: 'price', change: 'changePercent', rs1m: 'rs1m', rs52w: 'rs52w', volume: 'volumeVsSma20Percent', aboveEma50: 'aboveEma50Percent', aboveSma200: 'aboveSma200Percent', weekChange: 'weekChangePercent', rs3m: 'rs3m', signal: 'signal', filters: 'filters', watchUp: 'watchUp', watchDown: 'watchDown', status: 'status'};
        // The daily's weekly list (2026-11-22): a status chip per row (THEO DÕI · MẠNH LÊN · LOẠI HÔM NAY · ĐÃ LOẠI <dd/mm>).
        const STATUS = new Set(['in', 'above', 'low', 'out', 'outBefore']);
        const cols = Array.isArray(v.columns) ? v.columns : [];
        const unknown = cols.filter((c) => !(c in COLS));
        if (unknown.length) errs.push(`${at}: board columns ${unknown.join(', ')} are not ${Object.keys(COLS).join('|')}`);
        // The weekly's picks list (2026-10-18, user: "have scene for all my picked stock and its filter, also include the price
        // must be monitor and notice") is not a screener table: price, the filter chips and the two prices to watch, exactly.
        const watchBoard = cols.includes('watchUp') || cols.includes('watchDown');
        if (watchBoard) {
          // The daily's weekly list (role weeklist, 2026-11-22) shows today's status in place of the filter chips.
          const want = s.role === 'weeklist' ? 'price,status,watchUp,watchDown' : 'price,filters,watchUp,watchDown';
          if (cols.join() !== want) errs.push(`${at}: a ${s.role === 'weeklist' ? 'weekly-list' : 'picks-list'} board shows exactly ${want.split(',').join(', ')} (it has ${cols.join(', ')})`);
        } else {
          const changeSlot = cols.includes('change') ? 'change' : cols.includes('weekChange') ? 'weekChange' : null;
          if (!changeSlot) errs.push(`${at}: a board shows change (user 2026-10-01: "must have the RS1M column, price change"; a weekly board may show the week's, weekChange)`);
          if (!cols.includes('rs1m')) errs.push(`${at}: a board shows rs1m (user 2026-10-01: "must have the RS1M column, price change")`);
          const extra = cols.filter((c) => !['price', changeSlot, 'rs1m'].includes(c));
          if (extra.length > 2) errs.push(`${at}: board has ${extra.length} extra columns (${extra.join(', ')}); the table fits two`);
        }
        if (cols.includes('signal') && !['breakout', 'breakdown'].includes(v.signalKind)) errs.push(`${at}: a board with a signal column needs signalKind breakout|breakdown (it colours the pill)`);
        if (!Array.isArray(v.rows) || !v.rows.length) errs.push(`${at}: board.rows needs at least one row`);
        // A page-per-filter board's rows are every name its pages show (all of the base filter's, 2026-10-25 evening); the
        // picks list holds up to twelve picks on one page (the user's eleven, 2026-10-25).
        else if (v.rows.length > (Array.isArray(v.groups) && v.groups.length ? 120 : Array.isArray(v.scroll) && v.scroll.length ? 40 : s.role === 'picklist' ? 12 : 10)) errs.push(`${at}: board has ${v.rows.length} rows; it fits ${Array.isArray(v.scroll) && v.scroll.length ? 'forty, a page of ten at a time' : s.role === 'picklist' ? 'twelve' : 'ten'}`);
        else {
          // One page per filter (the weekly's watchlist, 2026-10-25 — user: "each image with its filter to easy see"): pages on
          // beats 0, 1, 2 … in order, each a filter's label, its whole count and one to ten of the board's rows.
          if (v.groups !== undefined) {
            const G = Array.isArray(v.groups) ? v.groups : [];
            const known = new Set(v.rows.map((r) => r.symbol));
            if (!G.length) errs.push(`${at}: board groups is empty — leave it out, or one page per filter`);
            for (const [k, g] of G.entries()) {
              if (g?.beat !== k) { errs.push(`${at}: board page ${k + 1} is on beat ${g?.beat} — page k plays on beat k`); break; }
              if (g.beat >= (s.beats?.length ?? 0)) { errs.push(`${at}: board page ${k + 1} (${g.label}) waits for beat ${g.beat}, the scene has ${s.beats?.length ?? 0} — it never shows`); break; }
              if (typeof g.label !== 'string' || !g.label.trim() || typeof g.filter !== 'string') { errs.push(`${at}: board page ${k + 1} needs a filter and a label`); break; }
              if (!Array.isArray(g.rows) || !g.rows.length || g.rows.length > 20) { errs.push(`${at}: board page ${g.label} shows ${g.rows?.length ?? 0} rows — one to twenty (two columns of ten)`); break; }
              if (!Number.isInteger(g.count) || g.count < g.rows.length) { errs.push(`${at}: board page ${g.label} counts ${g.count} names but shows ${g.rows.length}`); break; }
              const stray = g.rows.filter((r) => !known.has(r?.symbol)).map((r) => r?.symbol);
              if (stray.length) { errs.push(`${at}: board page ${g.label} shows ${stray.join(', ')}, not among the board's rows`); break; }
            }
          }
          // A scrolling board (the weekly's watchlist, 2026-10-18): each step names a beat ≥ 1 and the first row it shows.
          for (const sc of Array.isArray(v.scroll) ? v.scroll : []) {
            if (!Number.isInteger(sc?.beat) || sc.beat < 1 || !Number.isInteger(sc?.offset) || sc.offset < 0 || sc.offset >= v.rows.length) { errs.push(`${at}: board scroll step ${JSON.stringify(sc)} needs a beat ≥ 1 and a row offset inside the rows`); break; }
          }
          for (const r of v.rows) {
            if (typeof r.symbol !== 'string' || !Number.isFinite(r.changePercent) || !Number.isFinite(r.rs1m)) { errs.push(`${at}: board rows need symbol, changePercent and rs1m`); break; }
            // A pick no filter found (the picks list, 2026-10-25 — GEX, PVD, STB among the user's eleven) has an empty chip list,
            // and so has a name the user appended to a board (`added`, requests `show` — STB on 26/10): it wears the THÊM chip.
            // A weekly-list row prints "—" for a VƯỢT / THỦNG its weekly list did not have (facts.mjs warns: it can never drop).
            const missing = cols.filter((c) => !['aboveEma50', 'aboveSma200'].includes(c) && !(s.role === 'weeklist' && ['watchUp', 'watchDown'].includes(c) && r[c] == null) && (c === 'signal' ? !['confirmed', 'potential'].includes(r.signal) : c === 'status' ? !(STATUS.has(r.status?.kind) && typeof r.status?.label === 'string' && r.status.label.trim()) : c === 'filters' ? !(Array.isArray(r.filters) && (r.filters.length || s.role === 'picklist' || r.added === true) && r.filters.every((n) => typeof n === 'string' && n.trim())) : !Number.isFinite(r[COLS[c]])));
            if (missing.length) { errs.push(`${at}: board row ${r.symbol} has no ${missing.map((c) => COLS[c]).join(', ')}`); break; }
          }
        }
        // The board lights the names the reel reviews next (`focus`, user 2026-10-05: "decoration and animation with
        // the symbol need focused") and never says which other filter a name is in ("Not need mentioned the stock on
        // specific filter existed on other filter"): the both/all3/picks highlight of 2026-10-01 is refused.
        const legacy = (Array.isArray(v.rows) ? v.rows : []).filter((r) => r && (r.both || r.all3 || r.pick)).map((r) => r.symbol);
        if (legacy.length || v.legend) errs.push(`${at}: board ${legacy.length ? `rows ${legacy.join(', ')} carry both/all3/pick` : ''}${legacy.length && v.legend ? ' and ' : ''}${v.legend ? 'a legend' : ''} — the overlap highlight the user dropped 2026-10-05; re-run node scripts/review/scaffold.mjs (rows carry focus)`);
        for (const e of v.emphasis ?? []) {
          if (!Number.isInteger(e.beat) || e.beat < 1) errs.push(`${at}: board emphasis beat ${e.beat} — emphasis plays on beat 2 or later (index ≥ 1)`);
          // A spotlight (2026-10-21, the user's sentence on VPB and HDB): the rows marked `spot`, lit until its `until` beat.
          if (e.set === 'spot') {
            if (!(v.rows ?? []).some((r) => r?.spot)) errs.push(`${at}: board spotlight lights the spot rows but no row has spot: true`);
            if (e.until !== undefined && (!Number.isInteger(e.until) || e.until <= e.beat)) errs.push(`${at}: board spotlight until ${e.until} — must be a beat after its own (${e.beat})`);
            if (e.collapse !== undefined) errs.push(`${at}: a board spotlight does not collapse the table`);
            continue;
          }
          if (e.set !== 'focus') errs.push(`${at}: board emphasis set "${e.set}" is not focus${['both', 'all3', 'picks', 'only'].includes(e.set) ? ' — the overlap/picks sets of 2026-10-01 are gone; re-run node scripts/review/scaffold.mjs' : ''}`);
          else if (!(v.rows ?? []).some((r) => r?.focus)) errs.push(`${at}: board emphasis lights the focus rows but no row has focus: true`);
          // `collapse` (a scrolling board's focus beat, 2026-10-18): the focus rows, each once — the table clears to them —
          // plus the rows marked `keep` (requests `show`, 2026-10-23: names the user asked the last beat to print, unlit).
          if (e.collapse !== undefined) {
            const lit = (v.rows ?? []).filter((r) => r?.focus).map((r) => r.symbol);
            const keep = (v.rows ?? []).filter((r) => r?.keep && !r?.focus).map((r) => r.symbol);
            const c = Array.isArray(e.collapse) ? e.collapse : [];
            if (!c.length || new Set(c).size !== c.length || lit.some((x) => !c.includes(x)) || c.some((x) => !lit.includes(x) && !keep.includes(x)) || keep.some((x) => !c.includes(x))) errs.push(`${at}: board emphasis collapse [${c.join(', ')}] must list each focus row once (${lit.join(', ') || 'none'})${keep.length ? ` and each keep row (${keep.join(', ')})` : ''}`);
          }
        }
        for (const r of v.rows ?? []) if (r?.added !== undefined && r.added !== true) { errs.push(`${at}: board row ${r.symbol}: added is true or absent`); break; }
        for (const r of v.rows ?? []) if (r?.keep !== undefined && (r.keep !== true || r.focus)) { errs.push(`${at}: board row ${r.symbol}: keep is true or absent, never on a focus row`); break; }
      }
      if (v.type === 'lines') {
        for (const side of ['top', 'bottom']) {
          const pane = v[side];
          const pts = pane?.points;
          if (!pane?.label) errs.push(`${at}: lines.${side} needs a label`);
          if (!Array.isArray(pts) || pts.length < 2) errs.push(`${at}: lines.${side}.points needs at least two [date, value] points`);
          else if (!pts.every((p) => Array.isArray(p) && /^\d{4}-\d{2}-\d{2}$/.test(p[0]) && Number.isFinite(p[1]))) errs.push(`${at}: lines.${side}.points must be [YYYY-MM-DD, number] pairs`);
          if (pane?.accent && !ACCENTS.has(pane.accent)) errs.push(`${at}: lines.${side} accent "${pane.accent}" invalid`);
        }
        for (const [j, e] of (v.events ?? []).entries()) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(e?.t ?? '')) errs.push(`${at} event ${j}: t must be YYYY-MM-DD`);
        }
      }
      // stock-video's drawn panels (2026-12-02): the shapes the panels draw from; a figure is always the scaffold's string.
      if (v.type === 'wyckoff') {
        const SCHEMATICS = ['accumulation', 'distribution', 're-accumulation', 'redistribution', 'markup', 'markdown', 'none'];
        const PARTS = ['accumulation', 'markup', 'distribution', 'markdown'];
        if (!Array.isArray(v.now) || !v.now.length) errs.push(`${at}: wyckoff.now needs at least one timeframe`);
        for (const [j, n] of (Array.isArray(v.now) ? v.now : []).entries()) {
          const where = `${at} wyckoff.now ${j}`;
          if (!['M', 'W', 'D'].includes(n?.tf)) errs.push(`${where}: tf "${n?.tf}" is not M|W|D`);
          if (!SCHEMATICS.includes(n?.schematic)) errs.push(`${where}: schematic "${n?.schematic}" is not ${SCHEMATICS.join('|')}`);
          if (!(n?.phase === null || ['A', 'B', 'C', 'D', 'E'].includes(n?.phase))) errs.push(`${where}: phase must be A–E or null`);
          if (typeof n?.label !== 'string' || !n.label.trim() || typeof n?.tfLabel !== 'string' || !n.tfLabel.trim()) errs.push(`${where}: needs label and tfLabel`);
          if (!Number.isInteger(n?.beat) || n.beat < 0) errs.push(`${where}: beat must be an integer ≥ 0`);
        }
        for (const [j, e] of (Array.isArray(v.emphasis) ? v.emphasis : []).entries()) {
          if (!PARTS.includes(e?.part)) errs.push(`${at} wyckoff.emphasis ${j}: part "${e?.part}" is not ${PARTS.join('|')}`);
          if (!Number.isInteger(e?.beat) || e.beat < 0 || (e.until !== undefined && !(Number.isInteger(e.until) && e.until >= e.beat))) errs.push(`${at} wyckoff.emphasis ${j}: beat must be an integer ≥ 0, until at or after it`);
        }
      }
      if (v.type === 'football') {
        const fin = (x) => typeof x === 'number' && Number.isFinite(x);
        const str = (x) => typeof x === 'string' && x.trim() !== '';
        const axis = fin(v.min) && fin(v.max) && v.max > v.min;
        if (!axis) errs.push(`${at}: football needs min < max`);
        if (!fin(v.price?.value) || !str(v.price?.text) || !str(v.price?.label)) errs.push(`${at}: football.price needs value, text and label`);
        else if (axis && (v.price.value < v.min || v.price.value > v.max)) errs.push(`${at}: football price ${v.price.value} sits outside the axis ${v.min}–${v.max}`);
        if (!Array.isArray(v.rows) || !v.rows.length) errs.push(`${at}: football.rows needs at least one row`);
        else if (v.rows.length > 7) errs.push(`${at}: football has ${v.rows.length} rows; the panel fits seven`);
        for (const [j, r] of (Array.isArray(v.rows) ? v.rows : []).entries()) {
          const where = `${at} football row ${r?.key ?? j}`;
          if (!str(r?.key) || !str(r?.label)) errs.push(`${where}: needs key and label`);
          if (!['model', 'peer', 'history'].includes(r?.kind)) errs.push(`${where}: kind "${r?.kind}" is not model|peer|history`);
          if (!fin(r?.lo) || !fin(r?.hi) || r.lo > r.hi) errs.push(`${where}: needs lo ≤ hi`);
          else if (axis && (r.lo < v.min || r.hi > v.max)) errs.push(`${where}: ${r.lo}–${r.hi} runs past the axis ${v.min}–${v.max}`);
          if (!str(r?.loText) || !str(r?.hiText)) errs.push(`${where}: needs loText and hiText`);
          if (r?.base !== undefined && (!fin(r.base) || r.base < r.lo || r.base > r.hi || !str(r.baseText))) errs.push(`${where}: base must sit inside lo..hi and carry baseText`);
          if (!Number.isInteger(r?.beat) || r.beat < 0) errs.push(`${where}: beat must be an integer ≥ 0`);
        }
        for (const t of Array.isArray(v.ticks) ? v.ticks : []) if (!fin(t?.value) || !str(t?.text)) { errs.push(`${at}: football ticks need value and text`); break; }
        if (v.blend !== undefined) {
          const b = v.blend;
          if (!fin(b?.lo) || !fin(b?.hi) || b.lo > b.hi || !str(b?.loText) || !str(b?.hiText) || !str(b?.label) || !Number.isInteger(b?.beat) || b.beat < 0) errs.push(`${at}: football.blend needs lo ≤ hi, loText, hiText, label and a beat`);
        }
      }
      if (v.type === 'waterfall') {
        if (!Array.isArray(v.steps) || v.steps.length < 2) errs.push(`${at}: waterfall.steps needs at least two steps`);
        else if (v.steps.length > 8) errs.push(`${at}: waterfall has ${v.steps.length} steps; the panel fits eight`);
        for (const [j, st] of (Array.isArray(v.steps) ? v.steps : []).entries()) {
          const where = `${at} waterfall step ${st?.key ?? j}`;
          if (typeof st?.key !== 'string' || typeof st?.label !== 'string' || !st.label.trim() || typeof st?.text !== 'string' || !st.text.trim()) errs.push(`${where}: needs key, label and text`);
          if (!Number.isFinite(st?.value)) errs.push(`${where}: value must be a number`);
          if (!['total', 'add', 'sub'].includes(st?.kind)) errs.push(`${where}: kind "${st?.kind}" is not total|add|sub`);
          if (!Number.isInteger(st?.beat) || st.beat < 0) errs.push(`${where}: beat must be an integer ≥ 0`);
        }
      }
      if (v.type === 'image' && v.shots !== undefined) {
        if (!Array.isArray(v.shots) || !v.shots.length) errs.push(`${at}: shots must be a non-empty array`);
        let prevBeat = -1;
        for (const [j, sh] of (Array.isArray(v.shots) ? v.shots : []).entries()) {
          const where = `${at} shot ${j}`;
          const frac = (n) => typeof n === 'number' && n >= 0 && n <= 1;
          if (!frac(sh.x) || !frac(sh.y)) errs.push(`${where}: x and y must be fractions 0..1 of the photo`);
          if (typeof sh.zoom !== 'number' || sh.zoom < 1 || sh.zoom > 4) errs.push(`${where}: zoom must be 1..4 (1 = the whole photo)`);
          if (sh.move !== undefined && !SHOT_MOVES.has(sh.move)) errs.push(`${where}: move "${sh.move}" not in ${[...SHOT_MOVES].join('|')}`);
          const b = sh.beat ?? 0;
          if (!Number.isInteger(b) || b <= prevBeat) errs.push(`${where}: beat ${b} must be an integer after the previous shot's (${prevBeat})`);
          if (j === 0 && b !== 0) errs.push(`${where}: the first shot must start at beat 0, or the scene opens unframed`);
          prevBeat = b;
        }
      }
    }
      if (v.type === 'whiteboard') {
        // geometry, overlap and the hand's schedule are graded by scripts/wb/checks.mjs (rules.extraChecks); here only the shape
        if (!Array.isArray(v.elements) || !v.elements.length) errs.push(`${at}: whiteboard.elements needs at least one element`);
        for (const [j, e] of (Array.isArray(v.elements) ? v.elements : []).entries()) {
          const where = `${at} element ${j}`;
          if (e?.kind === 'peep') { errs.push(`${where}: {kind: 'peep'} (the Open Peeps / Draw Things cast) was retired 2026-11-17 — {kind: 'char', who, emo, cx, y, h}`); continue; }
          if (!e || !WB_KINDS.has(e.kind)) { errs.push(`${where}: kind "${e?.kind}" not in ${[...WB_KINDS].join('|')}`); continue; }
          if (e.at !== undefined && !(Number.isInteger(e.at) && e.at >= 0)) errs.push(`${where}: at must be a beat index`);
          if (e.until !== undefined && !(Number.isInteger(e.until) && e.until >= (e.at ?? 0))) errs.push(`${where}: until must be a beat index at or after its beat (${e.at ?? 0})`);
          if (e.color !== undefined && !WB_COLORS.has(e.color)) errs.push(`${where}: color "${e.color}" not in ${[...WB_COLORS].join('|')}`);
          if (e.kind === 'char') {
            // a character of the cast with one of its emotions, placed by its centre (cx), top (y) and height (h)
            const ch = CAST?.[e.who];
            if (!ch) errs.push(`${where}: who "${e.who}" is not in the cast (${Object.keys(CAST ?? {}).join('|')})`);
            else if (!ch.emotions[e.emo ?? 'calm']) errs.push(`${where}: ${e.who} has no emotion "${e.emo}" (${ch.order.join('|')})`);
            for (const k of ['cx', 'y', 'h']) if (typeof e[k] !== 'number') errs.push(`${where}: ${k} must be a number`);
            if (e.face !== undefined && e.face !== 'left' && e.face !== 'right') errs.push(`${where}: face must be left or right`);
          }
        }
      }
    for (const [k, b] of (s.beats ?? []).entries()) {
      if (typeof b.at !== 'number') errs.push(`${at} beat ${k}: at must be a number`);
      if (!b.line1) errs.push(`${at} beat ${k}: line1 is required`);
      if (b.accent && !ACCENTS.has(b.accent)) errs.push(`${at} beat ${k}: accent "${b.accent}" invalid`);
    }
    if (!(s.beats ?? []).length) errs.push(`${at}: needs at least one beat`);
  }
  if (errs.length) add(t, 'schema', SEV.fail, `${errs.length} schema error(s)`, errs.join('; '));
  else add(t, 'schema', SEV.pass, `${reel.scenes.length} scenes, shapes valid`);
  return errs;
}

/** The repo's #1 broken video, catchable with zero audio. */
function checkSentenceSync(t, reel) {
  const bad = [];
  for (const s of reel.scenes) {
    if (!s.narration) continue;
    const n = sentences(s.narration).length;
    if (s.sentenceStarts && s.sentenceStarts.length !== n) {
      bad.push(`${s.id}: ${n} sentences but ${s.sentenceStarts.length} sentenceStarts — narration was edited without --force`);
    }
    for (const [k, b] of s.beats.entries()) {
      if (b.atSentence == null) continue;
      if (b.atSentence < 0 || b.atSentence >= n) {
        bad.push(`${s.id} beat ${k}: atSentence ${b.atSentence} out of range (${n} sentences) — silently clamped to the last`);
      } else if (s.sentenceStarts && s.sentenceStarts[b.atSentence] !== undefined
                 && Math.abs(b.at - s.sentenceStarts[b.atSentence]) > 0.005) {
        bad.push(`${s.id} beat ${k}: at=${b.at} but sentence ${b.atSentence} starts at ${s.sentenceStarts[b.atSentence]}`);
      }
    }
  }
  if (bad.length) add(t, 'sentence-sync', SEV.fail, `${bad.length} beat/narration mismatch(es)`,
    bad.join('; ') + '; fix: node scripts/voiceover.mjs --content=<file> --force --retime');
  else add(t, 'sentence-sync', SEV.pass, 'beats agree with the narration they are pinned to');
}

function checkBeats(t, reel) {
  const bad = [];
  for (const s of reel.scenes) {
    let prev = -Infinity;
    for (const [k, b] of s.beats.entries()) {
      if (b.at <= prev) bad.push(`${s.id} beat ${k}: at=${b.at} not after the previous beat (${prev})`);
      prev = b.at;
      if (b.at > s.duration - 0.5) {
        bad.push(`${s.id} beat ${k}: at=${b.at} leaves under 0.5s before the scene ends (${s.duration}s)`);
      }
    }
    const v = s.visual ?? {};
    for (const [j, a] of (v.type === 'image' ? v.annotations ?? [] : []).entries()) {
      if ((a.beat ?? 0) >= s.beats.length) {
        bad.push(`${s.id}: annotation ${j} waits for beat ${a.beat} but the scene has ${s.beats.length} beat(s) — it never shows`);
      }
    }
    for (const [j, sh] of (v.type === 'image' && Array.isArray(v.shots) ? v.shots : []).entries()) {
      if ((sh.beat ?? 0) >= s.beats.length) {
        bad.push(`${s.id}: shot ${j} waits for beat ${sh.beat} but the scene has ${s.beats.length} beat(s) — the camera never gets there`);
      }
    }
    // stock-video's drawn panels (2026-12-02): a row, step, marker or emphasis waiting for a beat the scene lacks never shows.
    const waits = v.type === 'football' ? [...(v.rows ?? []).map((r) => [`row ${r.key}`, r.beat]), ...(v.blend ? [['blend', v.blend.beat]] : [])]
      : v.type === 'waterfall' ? (v.steps ?? []).map((st) => [`step ${st.key}`, st.beat])
      : v.type === 'wyckoff' ? [...(v.now ?? []).map((n) => [`marker ${n.tf}`, n.beat]), ...(v.emphasis ?? []).map((e) => [`emphasis ${e.part}`, e.beat])]
      : [];
    for (const [what, b] of waits) {
      if ((b ?? 0) >= s.beats.length) bad.push(`${s.id}: ${what} waits for beat ${b} but the scene has ${s.beats.length} beat(s) — it never shows`);
    }
    for (const [j, e] of (v.type === 'whiteboard' ? v.elements ?? [] : []).entries()) {
      if ((e.at ?? 0) >= s.beats.length) {
        bad.push(`${s.id}: element ${j} (${e.kind}) waits for beat ${e.at} but the scene has ${s.beats.length} beat(s) — it never draws`);
      }
    }
  }
  if (bad.length) add(t, 'beats', SEV.fail, `${bad.length} beat problem(s)`, bad.join('; '));
  else add(t, 'beats', SEV.pass, 'beats ordered, in scene, and matched to their panel');
}

/** A Vietnamese number word, as the narration spells figures. */
const NUMBER_WORD = /^(không|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín|mười|mươi|trăm|nghìn|ngàn|linh|lẻ)$/iu;

function checkNarration(t, reel) {
  const bad = [], warn = [];
  const N = R.narration;
  if (!N) { add(t, 'narration', SEV.skip, 'no narration block in this reel\'s rules'); return; }
  for (const s of reel.scenes) {
    if (!s.narration) continue;
    // Judged on what the voice SAYS: an indicator written as the trader says it (MA200, EMA50) is read by
    // voice.lexicon as letters and number words (user 2026-10-01), so only a digit the lexicon leaves fails.
    const said = respell(s.narration);
    if (/\d/.test(said)) {
      bad.push(`${s.id}: narration contains digits — spell them, or give the term a voice.lexicon reading (${said.match(/\S*\d\S*/g).join(', ')})`);
    }
    // An indicator whose spoken name ends in a number, straight before a spoken figure, is heard as ONE number: 6/10
    // "vượt MA50 một nghìn bảy trăm bảy mươi sáu" came back "MA năm mươi mốt ngàn …" (scripts/tts_takes.py). A comma
    // adds no pause (measured 2026-10-01), a word does: "vượt MA50 ở một nghìn …".
    for (const [term, spoken] of LEXICON) {
      // indicator names written with their number (MA50, EMA50, MA200) — not the number respellings (nghìn → ngàn)
      if (!/^[A-Z]+\d+$/.test(term) || !NUMBER_WORD.test(spoken.trim().split(/\s+/).pop())) continue;
      const re = new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s,;:]+(\\p{L}+)`, 'gu');
      for (const m of s.narration.matchAll(re)) {
        if (NUMBER_WORD.test(m[1])) {
          bad.push(`${s.id}: "${term} ${m[1]} …" — the voice runs ${term}'s number into the figure (heard as one number); put a word between them ("${term} ở ${m[1]} …")`);
        }
      }
    }
    // A format's own budget for a role (rules.formats.<format>.<role> — the weekly's market scene opens on the daily frame
    // since 2026-10-09 and carries two scenes' words): its maxWords / warnWords / maxSentences replace the reel-wide ones.
    const own = R.formats?.[reel.format]?.[roleOf(R, s)] ?? {};
    const maxW = own.maxWords ?? N.maxWordsPerScene;
    const warnW = own.warnWords ?? N.warnWordsPerScene;
    const maxS = own.maxSentences ?? N.maxSentencesPerScene;
    const w = words(s.narration).length;
    if (w < N.minWordsPerScene || w > maxW) {
      bad.push(`${s.id}: ${w} words, outside ${N.minWordsPerScene}-${maxW}`);
    } else if (w < warnW[0] || w > warnW[1]) {
      warn.push(`${s.id}: ${w} words`);
    }
    const n = sentences(s.narration).length;
    if (n < N.minSentencesPerScene || n > maxS) {
      warn.push(`${s.id}: ${n} sentences, outside ${N.minSentencesPerScene}-${maxS}`);
    }
  }
  if (bad.length) add(t, 'narration', SEV.fail, `${bad.length} narration problem(s)`, bad.join('; '));
  else if (warn.length) add(t, 'narration', SEV.warn, `${warn.length} near a budget edge`, warn.join('; '));
  else add(t, 'narration', SEV.pass, 'word counts and digit rule clean');
}

/**
 * Does it sound like a person? Heuristics only, so WARN only; thresholds in content-rules.style.
 * They catch the machine signature measured on reel channel 2026-09-23: every scene on the same
 * word budget edge, a spoken number in every sentence, report vocabulary, headlines that are
 * two rows of digits. verify cannot hear tone; the reviewer reads the script aloud for that.
 * Added 2026-09-23 (later), same day the user asked for trader vocabulary and pace: a positive
 * vocabulary check (style.tradeWords), sentence-length contrast inside a scene, and role pace
 * (short roles at or below the reel's median words, long roles at or above — arc.roles.*.pace).
 */
function checkStyle(t, reel) {
  const S = R.style;
  if (!S) { add(t, 'style', SEV.skip, 'no style block in content-rules.json'); return; }
  const warn = [];
  const STRONG = new Set(S.spokenNumberWords.filter((w) => !w.includes(' ')));
  // 'tư' is four after mươi (ba mươi tư): without it one figure counted as two (2026-10-07)
  const BASIC = new Set(['một', 'hai', 'ba', 'bốn', 'tư', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười']);
  // A spoken number is a RUN of number words that either holds a strong word (nghìn, mươi, phẩy,
  // phần trăm…) or is two or more digit words long. A lone "năm" is a year, a lone "một" an
  // article, "hai năm" two years — people say those; they are not figures being read out.
  const spokenNumbers = (text) => {
    const toks = String(text).toLowerCase().replace(/[.,!?;:…()]/g, ' ').split(/\s+/).filter(Boolean);
    // 'không' is part of the number in 'một nghìn không trăm chín mươi chín' (1099) and 'hai nghìn không trăm
    // hai mươi hai', and on either side of 'phẩy' ('không phẩy không bảy phần trăm' is ONE number — 8/10 weekly);
    // elsewhere (hai không mười tám, không phải) it is not a figure.
    const isTok = (i) => BASIC.has(toks[i]) || STRONG.has(toks[i]) || (toks[i] === 'phần' && toks[i + 1] === 'trăm')
      || (toks[i] === 'không' && (toks[i + 1] === 'trăm' || toks[i - 1] === 'nghìn' || toks[i + 1] === 'phẩy' || toks[i - 1] === 'phẩy'));
    let runs = 0;
    for (let i = 0; i < toks.length;) {
      if (!isTok(i)) { i++; continue; }
      let j = i, strong = false;
      while (j < toks.length && isTok(j)) { if (STRONG.has(toks[j]) || toks[j] === 'phần') strong = true; j++; }
      if (strong || j - i >= 2) runs++;
      i = j;
    }
    return runs;
  };
  const counts = [];
  const perRole = [];
  let tradeScenes = 0;
  for (const sc of reel.scenes) {
    if (!sc.narration) continue;
    const n = sc.narration;
    counts.push(words(n).length);
    perRole.push({id: sc.id, role: roleOf(R, sc), w: words(n).length});
    if ((S.tradeWords ?? []).some((w) => n.toLowerCase().includes(w))) tradeScenes++;
    const sents = sentences(n);
    const perSentence = sents.map(spokenNumbers);
    if (S.sentenceContrastWords && sents.length >= 3) {
      const lens = sents.map((x) => words(x).length);
      const lo = Math.min(...lens), hi = Math.max(...lens);
      if (hi - lo < S.sentenceContrastWords) warn.push(`${sc.id}: every sentence is ${lo}–${hi} words — follow a long sentence with a short one`);
    }
    const total = perSentence.reduce((a, b) => a + b, 0);
    // The format's own cap for the role (rules.formats.<format>.<role>.maxSpokenNumbers — the weekly's merged market scene).
    const ownStyle = R.formats?.[reel.format]?.[roleOf(R, sc)] ?? {};
    const maxNums = ownStyle.maxSpokenNumbers ?? S.maxSpokenNumbersPerScene;
    if (total > maxNums) warn.push(`${sc.id}: ${total} spoken numbers in one scene (max ${maxNums}) — let the headline carry the digits`);
    else if (perSentence.some((c) => c > (ownStyle.maxSpokenNumbersPerSentence ?? S.maxSpokenNumbersPerSentence))) warn.push(`${sc.id}: a sentence speaks ${Math.max(...perSentence)} numbers — one per sentence`);
    if (S.openingNumberWarn && !ownStyle.numberFirst && sents[0]) {
      const first = sents[0].toLowerCase();
      const opener = first.split(/\s+/).slice(0, 6).join(' ');
      if (spokenNumbers(opener) > 0) warn.push(`${sc.id}: opens with a number ("${sents[0].slice(0, 40)}…") — open with what you see or a question`);
    }
    for (const [w, max] of Object.entries(S.reportWords)) {
      const c = (n.toLowerCase().match(new RegExp(w, 'g')) ?? []).length;
      if (c > max) warn.push(`${sc.id}: "${w}" ×${c} (max ${max})`);
    }
    const addr = S.addressWords.reduce((a, w) => a + (n.toLowerCase().match(new RegExp(`\\b${w}\\b`, 'g')) ?? []).length, 0);
    if (addr > S.maxAddressPerScene) warn.push(`${sc.id}: "bạn/mình" ×${addr} — one or two per scene`);
    // A comma right before "phẩy" makes the voice pause there and drop the decimal word: "bốn mươi ba, phẩy
    // mười ba" came out as "bốn mươi ba, mười ba" in 4 of 4 takes (Channel, 2026-09-30).
    if (/,\s*phẩy\b/i.test(n)) warn.push(`${sc.id}: comma right before "phẩy" — the voice pauses and swallows the decimal; write "ba phẩy mười ba"`);
    if (S.headlineBothLinesNumeric === 'warn') {
      for (const [k, b] of sc.beats.entries()) {
        if (/\d/.test(b.line1 ?? '') && /\d/.test(b.line2 ?? '')) warn.push(`${sc.id} beat ${k}: both headline lines are numbers — line 2 should say what it means`);
      }
    }
  }
  if (counts.length >= 4) {
    const spread = Math.max(...counts) - Math.min(...counts);
    if (spread < S.minSceneWordSpread) warn.push(`every scene is ${Math.min(...counts)}–${Math.max(...counts)} words — same budget edge everywhere; let hook and outro breathe`);
  }
  if (counts.length >= 4) {
    // Role pace lives with the role (arc.roles.<role>.pace), the same field enrich aims _words at.
    const sorted = [...counts].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    for (const p of perRole) {
      const pace = roleSpec(R, p.role)?.pace;
      if (pace === 'short' && p.w > median) warn.push(`${p.id}: ${p.role} is ${p.w} words, above the reel's median ${median} — hook and outro breathe`);
      if (pace === 'long' && p.w < median) warn.push(`${p.id}: ${p.role} is ${p.w} words, below the reel's median ${median} — the evidence carries the detail`);
    }
  }
  if (S.tradeWords?.length && counts.length >= 4) {
    const pct = Math.round((tradeScenes / counts.length) * 100);
    if (pct < S.minTradeWordScenesPercent) warn.push(`only ${tradeScenes}/${counts.length} scenes use a trading term (${pct}%, min ${S.minTradeWordScenesPercent}%) — kháng cự, hỗ trợ, tích luỹ, phá vỡ, thanh khoản…`);
  }
  if (warn.length) add(t, 'style', SEV.warn, `${warn.length} voice note(s) — reads like a report`, warn.join('; '));
  else add(t, 'style', SEV.pass, 'sounds like a person: varied lengths, trading vocabulary, few spoken numbers, headlines carry meaning');
}

/** Where this reel sits in scaffold -> enrich -> review -> fan out. */
function checkStatus(t, reel) {
  const STAGES = ['scaffolded', 'enriched', 'reviewed'];
  const st = reel.status;
  if (!st) { add(t, 'status', SEV.pass, 'no status field — hand-authored reel'); return; }
  if (!STAGES.includes(st)) {
    add(t, 'status', SEV.fail, `status "${st}" is not one of ${STAGES.join(' -> ')}`);
    return;
  }
  const todos = [];
  for (const sc of reel.scenes) {
    const blob = JSON.stringify(sc);
    if (blob.includes('TODO')) todos.push(sc.id);
  }
  if (todos.length) {
    add(t, 'status', st === 'scaffolded' ? SEV.warn : SEV.fail,
      `${todos.length} scene(s) still hold TODO placeholders`,
      todos.join('; ') + (st === 'scaffolded' ? '; run the enrich worker' : '; the worker left them unfilled'));
    return;
  }
  if (st === 'reviewed') add(t, 'status', SEV.pass, 'reviewed — voiceover and render are unblocked');
  else add(t, 'status', SEV.warn, `"${st}" — a person still has to read it (npm run approve)`);
}

function checkArc(t, reel) {
  if (!R.arc) { add(t, 'arc', SEV.skip, 'no arc block in this reel\'s rules'); return; }
  const n = reel.scenes.length;
  const notes = [];
  const note = (rule, text) => notes.push({sev: sevOf(rule), text});
  if (n < R.arc.minScenes || n > R.arc.maxScenes) {
    note('sceneCount', `${n} scenes, outside ${R.arc.minScenes}-${R.arc.maxScenes}`);
  }
  const last = reel.scenes[n - 1];
  if (last.visual?.type !== 'outro') note('outroPanel', `last scene is ${last.visual?.type}, expected outro`);
  const order = R.arc.acts;
  let seen = 0;
  for (const s of reel.scenes) {
    const at = order.indexOf(s.act);
    if (at < seen) { note('actOrder', `${s.id}: act "${s.act}" goes backwards`); break; }
    seen = at;
  }
  const secs = Math.round(reel.scenes.reduce((a, s) => a + (s.duration ?? 0), 0) * 10) / 10;
  // A format's own length (rules.formats.<format>.totalSeconds — the weekly's [80, 180] since its six picks, 2026-10-18)
  // replaces the channel's.
  const [lo, hi] = R.formats?.[reel.format]?.totalSeconds ?? R.arc.totalSecondsWarn ?? [0, Infinity];
  if (secs < lo || secs > hi) {
    note('totalSeconds', `${secs}s in all, outside ${lo}-${hi}s — ${secs > hi ? 'cut a scene or tighten the longest ones' : 'the reel ends before its argument lands'}`);
  }
  addGraded(t, 'arc', notes, `${n} scenes · ${secs}s, acts move forward, outro last`);
}

/**
 * The story the roles tell (content-rules arc.roles, user 2026-09-29): it opens on the hook and
 * closes on the outro, a role with `minRun` (the history chapters of a timeline) comes in
 * consecutive runs, and a role with `mustSay` (a scenario) says out loud what it is.
 */
function checkRoles(t, reel) {
  if (!R.arc?.roles) { add(t, 'roles', SEV.skip, 'no arc.roles in this reel\'s rules'); return; }
  const notes = [];
  const note = (rule, text) => notes.push({sev: sevOf(rule), text});
  const roles = reel.scenes.map((s) => roleOf(R, s));
  for (const [i, s] of reel.scenes.entries()) {
    if (!roles[i]) note('roleOrder', `${s.id}: no role — set "role" to one of ${roleNames(R).join('|')}`);
  }
  const first = roles[0], last = roles[roles.length - 1];
  // firstRole may list several roles that land the promise in the first seconds: the trading-system parts open on
  // their `intro` (part and topic in the first sentence), the series' opener M0Intro on its hook (content/system/rules.json).
  const firsts = [].concat(R.arc.firstRole);
  if (first && !firsts.includes(first)) note('roleOrder', `the reel opens on ${first}, not ${firsts.join(' or ')} — the promise has to land in the first seconds`);
  if (last && last !== R.arc.lastRole) note('roleOrder', `the reel ends on ${last}, not ${R.arc.lastRole}`);
  for (const role of roleNames(R)) {
    const need = roleSpec(R, role).minRun;
    if (!need) continue;
    for (let i = 0; i < roles.length;) {
      if (roles[i] !== role) { i++; continue; }
      let j = i;
      while (j < roles.length && roles[j] === role) j++;
      if (j - i < need) note('minRun', `${reel.scenes[i].id}: ${j - i} ${role} in a row, needs ${need} — add its sibling chapters, or relabel a lone one as evidence`);
      i = j;
    }
  }
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [i, s] of reel.scenes.entries()) {
    const must = roleSpec(R, roles[i])?.mustSay;
    if (!must?.length || !s.narration || s.narration.includes('TODO')) continue;
    const said = must.some((w) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, 'iu').test(s.narration));
    if (!said) note('mustSay', `${s.id}: a ${roles[i]} has to say it is one — the narration needs ${must.map((w) => `"${w}"`).join(' / ')}, told as an if-then branch, not a call`);
  }
  // hook → concept → chapter×3 → …: the arc in one line, repeats folded.
  const runs = [];
  for (const r of roles) {
    const top = runs[runs.length - 1];
    if (top && top.r === r) top.n++;
    else runs.push({r: r || '?', n: 1});
  }
  addGraded(t, 'roles', notes, runs.map((x) => (x.n > 1 ? `${x.r}×${x.n}` : x.r)).join(' → '));
}

/**
 * vox-director's camera rules as SKILL.md 1d states them: neighbouring framings never share a
 * move, and `static` is saved for a scene's payoff — its last shot. Framings are neighbours inside
 * a scene, and across a scene cut when the next scene stays on the same photo.
 */
function checkCamera(t, reel) {
  const notes = [];
  const note = (text) => notes.push({sev: sevOf('shots'), text});
  let prev = null;
  let count = 0;
  for (const s of reel.scenes) {
    const v = s.visual ?? {};
    const shots = v.type === 'image' && Array.isArray(v.shots) ? v.shots : [];
    if (!shots.length) { prev = null; continue; }
    for (const [j, sh] of shots.entries()) {
      const move = sh.move ?? 'push_in';
      count++;
      if (prev && prev.move === move && (j > 0 || prev.src === v.src)) {
        note(`${s.id} shot ${j}: ${move} again right after ${prev.id} shot ${prev.j} — change the move with the framing`);
      }
      if (move === 'static' && j < shots.length - 1) note(`${s.id} shot ${j}: static before the scene's last shot — hold still only for the payoff`);
      prev = {src: v.src, move, id: s.id, j};
    }
  }
  if (!count) { add(t, 'camera', SEV.pass, 'no image shots to check'); return; }
  addGraded(t, 'camera', notes, `${count} shots: no move repeats back to back, static only on a payoff`);
}

/** Panel is 880x560 with overflow:hidden; SVG text does not wrap. */
function checkGeometry(t, reel) {
  const bad = [], warn = [];
  const {panel, headlineMaxWidth, headlineWarnChars, monoAdvanceEm} = R.layout;
  const PAD = 22, PLOT = panel.w - PAD * 2;

  for (const s of reel.scenes) {
    const v = s.visual ?? {};
    if (v.caption) {
      // Panel captions are 17px JetBrains Mono with 1.6px tracking.
      const w = v.caption.length * (17 * monoAdvanceEm + 1.6);
      if (w > PLOT) bad.push(`${s.id}: caption is ${Math.round(w)}px wide, ${Math.round(PLOT)}px available`);
    }
    for (const b of s.beats) {
      for (const line of [b.line1, b.line2].filter(Boolean)) {
        if (line.length > headlineWarnChars) {
          warn.push(`${s.id}: "${line}" is ${line.length} chars — it shrinks below the ${R.layout.headlineMaxFontSize}px cap`);
        }
      }
    }
  }
  if (bad.length) add(t, 'geometry', SEV.fail, `${bad.length} element(s) overflow the panel`, bad.join('; '));
  else if (warn.length) add(t, 'geometry', SEV.warn, `${warn.length} headline(s) will auto-shrink`, warn.join('; '));
  else add(t, 'geometry', SEV.pass, 'panel contents and headlines fit');
}

/**
 * Every figure on screen must be traceable to the fact pack.
 *
 * This is the check the enrichment layer exists for: `enrich.mjs` derives the
 * numbers, the worker is told to cite nothing else, and here is where that is
 * actually enforced. Narration carries no digits by rule, so the surface is the
 * headline lines and the text fields of the panel.
 */
function checkFacts(t, reel) {
  if (!reel.facts) { add(t, 'facts', SEV.skip, 'no facts file — hand-authored reel'); return; }
  const fp = resolve(ROOT, reel.facts);
  if (!existsSync(fp)) {
    add(t, 'facts', SEV.fail, `${reel.facts} is referenced but missing`,
      'regenerate it: npm run enrich -- <brief>');
    return;
  }
  const facts = JSON.parse(readFileSync(fp, 'utf8'));

  // Every number anywhere in the pack, plus the years and the |value| of each
  // signed figure — a drawdown of -42.8 is legitimately spoken as "42,8".
  const allowed = new Set();
  const walk = (v) => {
    if (typeof v === 'number') { allowed.add(Math.abs(v)); return; }
    if (typeof v === 'string') {
      const m = v.match(/^(\d{4})-\d{2}$/);
      if (m) allowed.add(Number(m[1]));
      return;
    }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') { Object.values(v).forEach(walk); }
  };
  walk(facts);

  // Match at the precision the label actually shows, NOT within a percentage
  // band. Measured 2026-09-22: with 120 values in a pack and a flat 1%
  // tolerance, 27% of random one-decimal numbers found a "match" — the check
  // was theatre. Rounding the fact to the shown precision makes it mean
  // something: "1933" must round from a real figure, not merely be near one.
  const decimals = (s) => (s.includes('.') || s.includes(',') ? s.split(/[.,]/)[1].length : 0);
  const traced = (n, dp) =>
    [...allowed].some((a) => Number(a.toFixed(dp)) === Number(n.toFixed(dp)));

  // Digits carried by a decimal comma are Vietnamese decimals, not thousands.
  const numbersIn = (text) =>
    [...String(text).matchAll(/\d+(?:[.,]\d+)?/g)]
      .map((m) => ({value: Number(m[0].replace(',', '.')), dp: decimals(m[0])}))
      .filter((x) => Number.isFinite(x.value));

  // A number that is a calendar month or a count of what is drawn is not a
  // claim about the data. Patterns live in content-rules.json; adding one
  // widens the gate, which is the user's call.
  const exemptions = (R.claims?.factsExemptions ?? []).map((e) => new RegExp(e.pattern, 'giu'));
  const exemptNumbers = (text) => {
    const out = new Set();
    for (const re of exemptions) {
      for (const m of String(text).matchAll(re)) {
        for (const n of m[0].matchAll(/\d+(?:[.,]\d+)?/g)) out.add(Number(n[0].replace(',', '.')));
      }
    }
    return out;
  };

  const NOT_TEXT = new Set(['type', 'src', 'fit', 'focus', 'sourceCorner', 'maskColor', 'logo']);
  const bad = [];
  for (const sc of reel.scenes) {
    const surfaces = [
      ...sc.beats.flatMap((b) => [['beat', b.line1], ['beat', b.line2 ?? '']]),
      // String fields that are drawn as text; paths, colours and CSS values are not claims.
      ...Object.entries(sc.visual ?? {}).flatMap(([k, v]) =>
        typeof v === 'string' && !NOT_TEXT.has(k) ? [[`visual.${k}`, v]] : []),
      ...(sc.visual?.items ?? []).map((it) => ['visual.items', it.text]),
      ...(sc.visual?.cards ?? []).flatMap((c) => [['visual.cards', c.title], ['visual.cards', c.body]]),
      ...(sc.visual?.bars ?? []).map((b) => ['visual.bars', `${b.label} ${b.percent}`]),
      ...(sc.visual?.marks ?? []).map((m) => ['visual.marks', String(m.label)]),
      ...(sc.visual?.annotations ?? []).map((a) => ['visual.annotations', a.label ?? a.text ?? '']),
      // stock-video (2026-11-30): a scorecard prints each row's label and value; a lines pane prints its labelled levels
      // and its band's label (a multiple's mean, ±1 sd, the low-valuation band) beside the points' own end plates.
      ...(sc.visual?.type === 'scorecard' ? (sc.visual.rows ?? []).map((r) => ['visual.rows', `${r.label} ${r.value}`]) : []),
      ...(sc.visual?.type === 'lines' ? ['top', 'bottom'].flatMap((side) => [
        ...(sc.visual[side]?.refs ?? []).map((r) => [`visual.${side}.refs`, r.label ?? '']),
        [`visual.${side}.band`, sc.visual[side]?.band?.label ?? ''],
        [`visual.${side}.label`, sc.visual[side]?.label ?? ''],
      ]) : []),
      // stock-video's drawn panels (2026-12-02): every string they print — a football row's name, range ends, base case and
      // weight, the price and the blend; a waterfall step's name, figure and note; a Wyckoff marker's timeframe and phase.
      // Their figures are Vietnamese (1.234,5): the thousands dot is dropped before the trace, or 92.312 would read as 92,312.
      // The football's tick figures are axis furniture, like the lines' gridline labels, and are not read.
      ...(['football', 'waterfall', 'wyckoff'].includes(sc.visual?.type) ? [
        ...(sc.visual.type === 'football' ? [
          ...(sc.visual.rows ?? []).map((r) => ['visual.rows', [r.label, r.loText, r.hiText, r.baseText ?? '', r.weight ?? ''].join(' ')]),
          ['visual.price', `${sc.visual.price?.label ?? ''} ${sc.visual.price?.text ?? ''}`],
          ...(sc.visual.blend ? [['visual.blend', `${sc.visual.blend.label} ${sc.visual.blend.loText} ${sc.visual.blend.hiText}`]] : []),
        ] : []),
        ...(sc.visual.type === 'waterfall' ? (sc.visual.steps ?? []).map((st) => ['visual.steps', `${st.label} ${st.text} ${st.note ?? ''}`]) : []),
        ...(sc.visual.type === 'wyckoff' ? (sc.visual.now ?? []).map((n) => ['visual.now', `${n.tfLabel} ${n.label}`]) : []),
      ].map(([where, text]) => [where, String(text).replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')]) : []),
      // A whiteboard's words and the marks on its pinned photos are drawn text.
      ...(sc.visual?.type === 'whiteboard' ? (sc.visual.elements ?? []).flatMap((e) => [
        ['visual.elements', [e.text, e.caption].filter(Boolean).join(' ')],
        ...((e.annotations ?? []).map((a) => ['visual.elements.annotations', a.label ?? a.text ?? ''])),
      ]) : []),
      // A movers board prints each row's change, volume (% of its 20-session average when the row has
      // volumeVsSma20Percent, Movers.tsx — else the ratio) and RS 1M from its numbers.
      // A filter board prints each row at the precision FilterBoard.tsx shows: price and change 2dp, RS whole,
      // volume vs TB20 whole %, the distances above EMA50/SMA200 1dp; its legend and emphasis plates are text.
      // A sector board (mode 'sector', the weekly's ICB ranking) prints the group's name, its stock count and median
      // RS 1M whole, its median % of the week 2dp and its share above SMA200 whole %.
      ...(sc.visual?.type === 'board' && sc.visual.mode === 'sector' ? [
        ...(sc.visual.rows ?? []).map((r) => ['visual.rows', [
          r.name,
          ...(Array.isArray(r.topSymbols) ? r.topSymbols : []),
          r.members != null ? String(r.members) : '',
          String(r.rs1m),
          r.weekChangePercent != null ? Number(r.weekChangePercent).toFixed(2) : '',
          r.aboveSma200Share != null ? String(r.aboveSma200Share) : '',
        ].join(' ')]),
        ...(sc.visual.emphasis ?? []).map((e) => ['visual.emphasis', String(e.label ?? '')]),
      ] : []),
      ...(sc.visual?.type === 'board' && sc.visual.mode !== 'sector' ? [
        ...(sc.visual.rows ?? []).map((r) => ['visual.rows', [
          r.symbol,
          r.price != null ? Number(r.price).toFixed(2) : '',
          Number(r.changePercent).toFixed(2),
          String(r.rs1m),
          r.rs52w != null ? String(r.rs52w) : '',
          r.volumeVsSma20Percent != null ? String(Math.abs(Math.round(Number(r.volumeVsSma20Percent)))) : '',
          r.aboveEma50Percent != null ? Math.abs(Number(r.aboveEma50Percent)).toFixed(1) : '',
          r.aboveSma200Percent != null ? Math.abs(Number(r.aboveSma200Percent)).toFixed(1) : '',
          // The weekly's Momentum boards (2026-10-06): the week's change 2dp, RS 3M whole.
          r.weekChangePercent != null ? Number(r.weekChangePercent).toFixed(2) : '',
          r.rs3m != null ? String(r.rs3m) : '',
        ].join(' ')]),
        ...Object.values(sc.visual.legend ?? {}).map((t) => ['visual.legend', String(t)]),
        ...(sc.visual.emphasis ?? []).map((e) => ['visual.emphasis', String(e.label ?? '')]),
        // A page per filter (2026-10-25): its title prints the group's count and, for a longer group, how many it shows.
        ...(sc.visual.groups ?? []).map((g) => ['visual.groups', `${g.label} ${g.count}${g.count > (g.rows?.length ?? 0) ? ` ${g.rows.length}` : ''}`]),
      ] : []),
      ...['left', 'right'].flatMap((side) => (sc.visual?.type === 'movers' && sc.visual[side] ? [
        [`visual.${side}.title`, sc.visual[side].title ?? ''],
        ...(sc.visual[side].rows ?? []).map((r) => [`visual.${side}.rows`, `${r.symbol} ${Number(r.changePercent).toFixed(2)} ${r.volumeVsSma20Percent != null ? String(Math.round(Number(r.volumeVsSma20Percent))) : r.volumeRatio != null ? Number(r.volumeRatio).toFixed(2) : ''} ${r.rs1m != null ? String(r.rs1m) : ''}`]),
      ] : [])),
    ];
    for (const [where, text] of surfaces) {
      const exempt = exemptNumbers(text);
      for (const {value, dp} of numbersIn(text)) {
        if (exempt.has(value) || traced(value, dp)) continue;
        bad.push(`${sc.id} ${where}: "${text}" cites ${value}, which is not in ${reel.facts}`);
      }
    }
  }
  // An overridden ticker prints its own close and change on every scene (Ticker.tsx:
  // integer points — a session's close (asOf a day) at 2dp since 2026-11-03 —, change at 2dp). The series-derived default
  // needs no pack. A scene's own `ticker` (a reel telling several stocks) is held to the same pack.
  const tickers = [['reel', reel.ticker], ...reel.scenes.filter((s) => s.ticker).map((s) => [s.id, s.ticker])];
  for (const [owner, tk] of tickers) {
    if (!tk || typeof tk.last !== 'number') continue;
    // Ticker.tsx prints an index in whole points (a session's close at 2dp) and a stock's quote (thousands of VND) at two decimals.
    const index = /INDEX|^VN\d+$|^HNX/.test(String(tk.symbol ?? '').toUpperCase().replace(/-/g, ''));
    const shown = [['ticker.last', tk.last, !index || String(tk.asOf ?? '').split('-').length === 3 ? 2 : 0]];
    if (typeof tk.prev === 'number') shown.push(['ticker change', Math.abs(((tk.last - tk.prev) / tk.prev) * 100), 2]);
    for (const [where, n, dp] of shown) {
      if (!traced(Number(n.toFixed(dp)), dp)) bad.push(`${owner} ${where}: shows ${n.toFixed(dp)}, which is not in ${reel.facts}`);
    }
  }
  if (bad.length) add(t, 'facts', SEV.fail, `${bad.length} untraceable figure(s)`,
    bad.join('; ') + '; every number on screen must come from the fact pack');
  else add(t, 'facts', SEV.pass, `every figure traces to ${reel.facts}`);
}

/** Superlatives and "right now" claims the data does not support. */
function checkClaims(t, reel) {
  if (!R.claims) { add(t, 'claims', SEV.skip, 'no claims block in this reel\'s rules'); return; }
  if (!SERIES) { add(t, 'claims', SEV.skip, `${R.series.path} not readable`); return; }
  const lastMonth = SERIES[SERIES.length - 1].t;
  const warn = [];
  // The user's fixed sentences are not the writer's claims: the weekly sectors invitation (rules.formats.<format>.sectors
  // .invite, user 2026-10-11 — "… đang mạnh nhất thị trường nhé", the RS 1M leaders) is said word for word every week.
  const fixed = [R.formats?.[reel.format]?.sectors?.invite].filter(Boolean).map((x) => x.toLowerCase());
  for (const s of reel.scenes) {
    const text = fixed.reduce((acc, f) => acc.split(f).join(' '), [s.narration ?? '', ...s.beats.flatMap((b) => [b.line1, b.line2 ?? ''])].join(' ').toLowerCase());
    const v = s.visual ?? {};
    if (R.claims.recencyMarkers.some((m) => text.includes(m))) {
      const refs = [...(v.marks ?? []).map((m) => m.month), v.divergence?.to].filter(Boolean);
      if (refs.length && !refs.includes(lastMonth)) {
        warn.push(`${s.id}: says "right now" but points at ${refs.join(', ')} while the series ends ${lastMonth}`);
      }
    }
    for (const sup of R.claims.superlatives) {
      if (text.includes(sup)) { warn.push(`${s.id}: "${sup}" — confirm it against the whole series, not the window you looked at`); break; }
    }
  }
  if (warn.length) add(t, 'claims', SEV.warn, `${warn.length} claim(s) to re-check`, warn.join('; '));
  else add(t, 'claims', SEV.pass, 'no unverified superlative or recency claim');
}

function checkVoiceAssets(t, reel) {
  const bad = [];
  const ref = resolve(ROOT, R.voice.refAudio);
  const txt = ref.replace(/_24k\.wav$|\.wav$/, '.txt');
  if (!existsSync(ref)) bad.push(`missing ${R.voice.refAudio}`);
  if (!existsSync(txt)) bad.push(`missing ${txt.replace(ROOT + '/', '')} (the _24k suffix is stripped to find it)`);
  if (existsSync(txt)) {
    const head = words(readFileSync(txt, 'utf8').toLowerCase().replace(/[^\p{L}\s]/gu, ''))
      .slice(0, R.voice.refTextOverlapWords).join(' ');
    for (const s of reel.scenes) {
      for (const sent of sentences(s.narration ?? '')) {
        const h = words(sent.toLowerCase().replace(/[^\p{L}\s]/gu, ''))
          .slice(0, R.voice.refTextOverlapWords).join(' ');
        if (h && h === head) bad.push(`${s.id}: a sentence opens with the same words as the reference clip — the model will drop them`);
      }
    }
  }
  for (const s of reel.scenes) {
    const logo = s.visual?.logo;
    if (logo && !existsSync(resolve(ROOT, 'public', logo))) bad.push(`${s.id}: logo public/${logo} missing`);
    if (s.visual?.type === 'image') {
      const src = s.visual.src;
      if (!src || src === 'TODO') bad.push(`${s.id}: image has no src — shoot it: node scripts/shoot.mjs … --out=public/shots/<name>.png`);
      else if (!existsSync(resolve(ROOT, 'public', src))) bad.push(`${s.id}: image public/${src} missing`);
      else if (!existsSync(resolve(ROOT, 'public', src.replace(/\.png$/, '') + '.json'))) {
        bad.push(`${s.id}: public/${src} has no .json sidecar — it was not taken by scripts/shoot.mjs, so its source and time are unknown`);
      }
    }
  }
  for (const s of reel.scenes) {
    if (s.visual?.type !== 'whiteboard') continue;
    for (const [j, e] of (s.visual.elements ?? []).entries()) {
      if (e.kind === 'photo') {
        if (!e.src || !existsSync(resolve(ROOT, 'public', e.src))) bad.push(`${s.id} element ${j}: photo public/${e.src} missing`);
        else if (!existsSync(resolve(ROOT, 'public', String(e.src).replace(/\.png$/, '') + '.json'))) bad.push(`${s.id} element ${j}: public/${e.src} has no .json sidecar — it was not taken by scripts/shoot.mjs`);
      }
      if (e.kind === 'icon' && !ICONS[e.name]) bad.push(`${s.id} element ${j}: icon "${e.name}" is not in src/shared/tabler-icons.json — node scripts/wb/icons.mjs add ${e.name}`);
    }
  }
  if (reel.music && !existsSync(resolve(ROOT, 'public', reel.music))) bad.push(`music public/${reel.music} missing`);
  if (bad.length) add(t, 'assets', SEV.fail, `${bad.length} asset problem(s)`, bad.join('; '));
  else add(t, 'assets', SEV.pass, 'voice reference and static assets present');
}

/** SKIP until a wav exists — this is what keeps the authoring loop fast. */
function checkAudio(t, reel, id) {
  const missing = reel.scenes.filter((s) => s.narration && !s.audio).length;
  const present = reel.scenes.filter((s) => s.audio && existsSync(resolve(ROOT, 'public', s.audio)));
  if (!present.length) {
    add(t, 'audio', SEV.skip, 'no voice tracks yet — run npm run voiceover');
    return;
  }
  if (missing) add(t, 'audio', SEV.warn, `${missing} scene(s) have narration but no audio path`);
  const bad = [], warn = [];
  for (const s of reel.scenes) {
    if (!s.audio) continue;
    const f = resolve(ROOT, 'public', s.audio);
    if (!existsSync(f)) { bad.push(`${s.id}: ${s.audio} is referenced but missing`); continue; }
    const dur = ffprobe(f);
    if (dur == null) { bad.push(`${s.id}: ffprobe could not read ${s.audio}`); continue; }
    const frames = Math.round(s.duration * R.layout.fps) / R.layout.fps;
    if (dur > frames + 0.02) {
      bad.push(`${s.id}: ${dur.toFixed(2)}s of voice in a ${frames.toFixed(2)}s scene — the last word is cut off`);
    }
    // a held tail (voiceover.mjs `holdTail`, part 1's hook reveal) is picture, not speech; a reel's own `sceneJoin`
    // (voiceover.mjs) replaces the engine's lead-in and tail
    const join = {...R.audio, ...reel.sceneJoin};
    const speech = dur - join.leadIn - join.tail - (s.holdTail ?? 0);
    if (speech > 0 && s.narration) {
      // Count what the voice SAYS: a lexicon term like MACD is one token on paper, four syllables aloud.
      const rate = words(sayAs(s.narration)).length / speech;
      const [lo, hi] = R.narration.syllableRateWarn;
      const [flo, fhi] = R.narration.syllableRateFail;
      if (rate < flo || rate > fhi) bad.push(`${s.id}: ${rate.toFixed(2)} syllables/s, outside ${flo}-${fhi}`);
      else if (rate < lo || rate > hi) warn.push(`${s.id}: ${rate.toFixed(2)} syllables/s`);
    }
  }
  if (bad.length) add(t, 'audio', SEV.fail, `${bad.length} audio problem(s)`,
    bad.join('; ') + '; fix: node scripts/voiceover.mjs --content=<file> --retime');
  else if (warn.length) add(t, 'audio', SEV.warn, `${warn.length} scene(s) off the natural speaking rate`, warn.join('; '));
  else add(t, 'audio', SEV.pass, `${present.length} tracks fit their scenes`);
}

/**
 * Every sentence take the tracks are built from was listened to by scripts/tts_takes.py and heard whole — figures,
 * tickers, terms (scripts/lib/heard.mjs; user 2026-10-06: "The pronounce of the number on this video is not clear …
 * ensure it not happened again"). SKIP until a track exists; render.mjs refuses what this fails.
 */
function checkVoiceHeard(t, reel, rel) {
  const r = heardCheck(ROOT, reel, rel);
  add(t, 'voice-heard', SEV[r.level], r.message, r.problems.length ? [...r.problems, `fix: ${r.fix}`].join('; ') : undefined);
}

// ---------------------------------------------------------------- repo-wide

/** One registry now, so the check is that every declared reel resolves to a file. */
function checkRegistration(report) {
  const msgs = [];
  for (const [id, path] of ROOT_REG) {
    if (!path) msgs.push(`${id}: no content import found in src/Root.tsx`);
    else if (!existsSync(resolve(ROOT, path))) msgs.push(`${id}: ${path} does not exist`);
  }
  if (msgs.length) add(report.repoChecks, 'registration', SEV.fail, `${msgs.length} registry problem(s)`, msgs.join('; '));
  else add(report.repoChecks, 'registration', SEV.pass, `${ROOT_REG.size} reels declared in src/Root.tsx, all resolving`);
}

function checkVoiceStems(report, loaded) {
  const claim = new Map();
  const clash = [];
  for (const [id, reel] of loaded) {
    for (const [i, s] of reel.scenes.entries()) {
      const stem = `${String(i + 1).padStart(2, '0')}-${s.id}`;
      const prev = claim.get(stem);
      if (prev && prev.narration !== s.narration) {
        clash.push(`${stem}.wav is claimed by ${prev.id}:${prev.scene} and ${id}:${s.id} with different narration — the second reel inherits the first one's voice`);
      }
      if (!prev) claim.set(stem, {id, scene: s.id, narration: s.narration});
    }
  }
  if (clash.length) add(report.repoChecks, 'voice-stems', SEV.fail, `${clash.length} filename collision(s)`, clash.join('; '));
  else add(report.repoChecks, 'voice-stems', SEV.pass, `${claim.size} voice stems unique across every reel`);
}

function checkSeries(report) {
  if (!SERIES) {
    add(report.repoChecks, 'series', SEV.fail, `cannot read ${R.series.path}`,
      'run node scripts/make-series.mjs or node scripts/fetch-market.mjs');
    return;
  }
  const have = new Set(SERIES.map((c) => c.t));
  const msgs = [];
  for (const m of [...R.series.peakMonths, ...R.series.troughMonths]) {
    if (!have.has(m)) msgs.push(`${m} is named in src/lib/series.ts but absent — this throws at module scope and kills EVERY composition`);
  }
  let gaps = 0, ohlc = 0;
  for (let i = 0; i < SERIES.length; i++) {
    const c = SERIES[i];
    if (i && monthIndex(c.t) !== monthIndex(SERIES[i - 1].t) + 1) gaps++;
    if (c.h < Math.max(c.o, c.c) - 1e-6 || c.l > Math.min(c.o, c.c) + 1e-6) ohlc++;
  }
  if (gaps) msgs.push(`${gaps} month gap(s) — the x axis stretches across them silently`);
  if (ohlc) msgs.push(`${ohlc} bar(s) where high/low do not contain open/close`);
  if (msgs.length) add(report.repoChecks, 'series', SEV.fail, `${msgs.length} series problem(s)`, msgs.join('; '));
  else add(report.repoChecks, 'series', SEV.pass, `${SERIES.length} candles, ${SERIES[0].t}..${SERIES[SERIES.length - 1].t}, anchors present`);
}

// ---------------------------------------------------------------- run

const report = new Report();
const loaded = [];

for (const id of ids) {
  const rel = ROOT_REG.get(id) ?? DRAFTS.get(id);
  const t = report.reel(id);
  let reel;
  try {
    reel = JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8'));
  } catch (e) {
    die(`${rel} is not valid JSON — ${e.message}`);
  }
  // A draft is checked on its own: its stems are meant to replace the registered reel's, so it
  // stays out of the cross-reel collision check.
  if (!DRAFTS.has(id)) loaded.push([id, reel]);
  try {
    R = loadRules(ROOT, {reel});
  } catch (e) {
    die(`${rel}: its rules file ${reel.rules} cannot be read — ${e.message}`);
  }
  LEXICON = lexiconOf(R);
  SPELL = spellerOf(R);
  if (checkSchema(t.checks, reel).length) continue;   // gate, not a peer
  checkStatus(t.checks, reel);
  checkSentenceSync(t.checks, reel);
  checkBeats(t.checks, reel);
  checkNarration(t.checks, reel);
  checkStyle(t.checks, reel);
  checkArc(t.checks, reel);
  checkRoles(t.checks, reel);
  checkCamera(t.checks, reel);
  checkGeometry(t.checks, reel);
  checkFacts(t.checks, reel);
  checkClaims(t.checks, reel);
  checkVoiceAssets(t.checks, reel);
  checkAudio(t.checks, reel, id);
  checkVoiceHeard(t.checks, reel, rel);
  // A rules file may add its own checks (market-review: scripts/review/checks.mjs). Each module's
  // default export returns [{id, level: pass|warn|fail|skip, message, fix?}].
  for (const mod of R.extraChecks ?? []) {
    let out;
    try {
      out = await (await import(pathToFileURL(resolve(ROOT, mod)).href)).default(reel, {root: ROOT, rules: R, id});
    } catch (e) {
      die(`extra check ${mod} broke on ${id} — ${e.message}`);
    }
    for (const c of out ?? []) add(t.checks, c.id, SEV[c.level] ?? SEV.warn, c.message, c.fix);
  }
}
R = BASE;
LEXICON = lexiconOf(R);
SPELL = spellerOf(R);
checkRegistration(report);
checkVoiceStems(report, loaded);
checkSeries(report);

const all = [...report.reels.flatMap((r) => r.checks), ...report.repoChecks];
const errors = all.filter((c) => c.severity === SEV.fail).length;
const warnings = all.filter((c) => c.severity === SEV.warn).length;
const skips = all.filter((c) => c.severity === SEV.skip).length;
const effErrors = STRICT ? errors + warnings + skips : errors;

if (JSON_OUT) {
  console.log(JSON.stringify({errors, warnings, skips, reels: report.reels, repoChecks: report.repoChecks}, null, 2));
  process.exit(effErrors ? 1 : 0);
}

const wrapFix = (s, width = 74) => s.split('; ').flatMap((part) => {
  const out = [];
  let line = '';
  for (const w of part.split(' ')) {
    if ((line + ' ' + w).trim().length > width) { out.push(line.trim()); line = w; }
    else line += ' ' + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
});

console.log(`\nverify · ${ids.length} reel${ids.length === 1 ? '' : 's'} · ${SERIES ? SERIES.length + ' candles' : 'no series'}\n`);
for (const r of report.reels) {
  console.log(`── ${r.reel} ${'─'.repeat(Math.max(0, 68 - r.reel.length))}`);
  for (const c of r.checks) {
    console.log(`${c.severity} ${c.id.padEnd(15)} ${c.message}`);
    if (c.fix) for (const line of wrapFix(c.fix)) console.log(`                     → ${line}`);
  }
  console.log('');
}
if (report.repoChecks.length) {
  console.log(`── repo ${'─'.repeat(63)}`);
  for (const c of report.repoChecks) {
    console.log(`${c.severity} ${c.id.padEnd(15)} ${c.message}`);
    if (c.fix) for (const line of wrapFix(c.fix)) console.log(`                     → ${line}`);
  }
  console.log('');
}
console.log(`${ids.length} reels · ${errors} errors · ${warnings} warnings · ${skips} skips${STRICT ? '  [--strict: warnings and skips are errors]' : ''}`);
console.log(`exit ${effErrors ? 1 : 0}\n`);
process.exit(effErrors ? 1 : 0);
