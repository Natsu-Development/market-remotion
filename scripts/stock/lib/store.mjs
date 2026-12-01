/**
 * Where the stock skills keep what they produce: technical-analysis (TA), fundamental-analysis (FA) and stock-video,
 * which combines them. Any agent can find the latest analysis of a symbol here without knowing who ran it
 * (user 2026-11-30: "make the data access for the agent reading and working").
 *
 *   content/stocks/<SYM>/<DATE>/ta.json + ta.md   technical analysis, schema "stock-ta/1"
 *   content/stocks/<SYM>/<DATE>/fa.json + fa.md   fundamental analysis, schema "stock-fa/1"
 *   content/stocks/<SYM>/latest.json              {symbol, ta: {date, json, md, generatedAt, summary}, fa: {…}}
 *   content/stocks/index.json                     {updatedAt, symbols: {<SYM>: {ta: <date>, fa: <date>}}}
 *   .stock-cache/<source>/<SYM>/…                 raw responses (gitignored, never committed)
 *   out/stocks/<SYM>/                             PDFs and renders
 *
 * <DATE> is the market SESSION the analysis is as of (YYYY-MM-DD), the last finished session by default, so a TA and
 * an FA of the same day sit side by side. Each json carries its own finer as-of fields (latest quarter, valuation
 * date) inside.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const STOCKS_DIR = 'content/stocks';
export const CACHE_DIR = '.stock-cache';
export const OUT_DIR = 'out/stocks';
export const KINDS = ['ta', 'fa'];
export const SCHEMAS = {ta: 'stock-ta/1', fa: 'stock-fa/1'};

export const abs = (rel) => resolve(ROOT, rel);
const readJson = (rel) => JSON.parse(readFileSync(abs(rel), 'utf8'));
const tryJson = (rel) => {
  try { return readJson(rel); } catch { return null; }
};
const writeText = (rel, text) => {
  mkdirSync(dirname(abs(rel)), {recursive: true});
  writeFileSync(abs(rel), text);
};
const writeJson = (rel, obj) => writeText(rel, JSON.stringify(obj, null, 2) + '\n');

export const symbolOf = (s) => {
  const sym = String(s ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{3,10}$/.test(sym)) throw new Error(`not a symbol: "${s}"`);
  return sym;
};
export const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? ''));

/** content/stocks/<SYM>/<DATE> */
export const stockDir = (sym, date) => `${STOCKS_DIR}/${symbolOf(sym)}/${date}`;
/** content/stocks/<SYM>/<DATE>/<kind>.<ext> */
export const outputPath = (sym, date, kind, ext = 'json') => `${stockDir(sym, date)}/${kind}.${ext}`;
/** .stock-cache/<source>/<SYM>/<name> */
export const cachePath = (source, sym, name) => `${CACHE_DIR}/${source}/${symbolOf(sym)}/${name}`;
/** out/stocks/<SYM> */
export const outDir = (sym) => `${OUT_DIR}/${symbolOf(sym)}`;

/**
 * Write one analysis (json + optional markdown) and point latest.json / index.json at it.
 * `summary` is the short Vietnamese line an agent reads first (the json's own `summary.text`).
 */
export const writeOutput = (sym, date, kind, json, md = null) => {
  if (!KINDS.includes(kind)) throw new Error(`kind must be one of ${KINDS.join('/')}`);
  if (!isDate(date)) throw new Error(`date must be YYYY-MM-DD, got "${date}"`);
  const S = symbolOf(sym);
  const jsonRel = outputPath(S, date, kind, 'json');
  writeJson(jsonRel, json);
  let mdRel = null;
  if (md) {
    mdRel = outputPath(S, date, kind, 'md');
    writeText(mdRel, md.endsWith('\n') ? md : md + '\n');
  }
  const latestRel = `${STOCKS_DIR}/${S}/latest.json`;
  const latest = tryJson(latestRel) ?? {symbol: S};
  const prev = latest[kind];
  // A re-run for an OLDER session never moves "latest" back.
  if (!prev || prev.date <= date) {
    latest[kind] = {
      date,
      json: jsonRel,
      md: mdRel,
      schema: json?.schema ?? SCHEMAS[kind],
      generatedAt: json?.generatedAt ?? new Date().toISOString(),
      summary: json?.summary?.text ?? null,
    };
    writeJson(latestRel, latest);
  }
  const indexRel = `${STOCKS_DIR}/index.json`;
  const index = tryJson(indexRel) ?? {symbols: {}};
  const row = index.symbols[S] ?? {};
  if (!row[kind] || row[kind] <= date) row[kind] = date;
  index.symbols[S] = row;
  index.updatedAt = new Date().toISOString();
  writeJson(indexRel, index);
  return {json: jsonRel, md: mdRel, latest: latestRel};
};

/** The latest analysis of `kind` for `sym` (the parsed json), or null. `date` picks an exact session instead. */
export const readOutput = (sym, kind, date = null) => {
  const S = symbolOf(sym);
  if (date) return tryJson(outputPath(S, date, kind, 'json'));
  const latest = tryJson(`${STOCKS_DIR}/${S}/latest.json`);
  return latest?.[kind]?.json ? tryJson(latest[kind].json) : null;
};

/** content/stocks/<SYM>/latest.json, or null. */
export const readLatest = (sym) => tryJson(`${STOCKS_DIR}/${symbolOf(sym)}/latest.json`);

/**
 * The review page (artifact) and outputs of one stock-video edition, kept in latest.json under `video`, keyed by session:
 * {"video": {"2026-11-30": {artifact, mp4, pdf, updatedAt}}}. A re-review of the same edition republishes that link;
 * a new session of the same stock gets a new artifact (the daily editions' rule, user 2026-10-06).
 */
export const setVideo = (sym, date, fields) => {
  if (!isDate(date)) throw new Error(`date must be YYYY-MM-DD, got "${date}"`);
  const S = symbolOf(sym);
  const rel = `${STOCKS_DIR}/${S}/latest.json`;
  const latest = tryJson(rel) ?? {symbol: S};
  latest.video = latest.video ?? {};
  latest.video[date] = {...(latest.video[date] ?? {}), ...fields, updatedAt: new Date().toISOString()};
  writeJson(rel, latest);
  return latest.video[date];
};
export const getVideo = (sym, date) => readLatest(sym)?.video?.[date] ?? null;

/** Cached raw response: the parsed file at .stock-cache/<source>/<SYM>/<name>, or null. */
export const readCache = (source, sym, name) => tryJson(cachePath(source, sym, name));
export const writeCache = (source, sym, name, obj) => writeJson(cachePath(source, sym, name), obj);
export const hasCache = (source, sym, name) => existsSync(abs(cachePath(source, sym, name)));
