/**
 * Where scripts/render.mjs writes a reel.
 *
 * A dated edition of a market-review reel (`edition` + `format` in its content, e.g. DailyReview of 2026-10-06) goes to
 * out/review/<format>-<edition>.mp4: one file per edition, which the next edition never overwrites (user 2026-10-06:
 * "With each review daily, create another daily file .mp4 and its artifact respective for me"). Before that the default
 * was out/<id>.mp4 for every reel, and only the --out the skill typed kept the editions apart. Any other reel (Channel)
 * keeps out/<id>.mp4.
 *
 * A part of the trading-system series (its composition id is in content/system/series.json `parts`) goes to
 * out/minervini/p<n>-<name>.mp4 with `n` read from series.json at render time — the chain was reordered on 2026-10-11
 * (the market part, M8Timing, became part 1), and the composition ids kept their old numbers, so the file name follows
 * series.json, never the id.
 *
 * An explicit --out that names ANOTHER dated edition (out/review/daily-2026-10-05.mp4 while rendering 6/10, or the
 * weekly's file) is refused: it would replace that edition's video. So is a p<k>-<name>.mp4 whose number or name is not
 * this part's in series.json (out/minervini/p8-timing.mp4 for M8Timing, part 1 since 11/10). A --frames slice without
 * --out goes to its own file, never over the edition's full render.
 */
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const DATED = /(daily|weekly)-(\d{4}-\d{2}-\d{2})/;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SERIES = 'content/system/series.json';
/** Every series a composition may belong to, with where its videos go: the dark chain and its paper (whiteboard) edition. */
const SERIES_FILES = [{path: SERIES, dir: 'out/minervini'}, {path: 'content/whiteboard/series.json', dir: 'out/whiteboard'}];
const PART_FILE = /(?:^|\/)p(\d+)-([a-z][a-z-]*?)(?:-frames-[0-9-]+)?\.mp4$/i;

/** The trading-system part rendered by this composition id ({n, name, …} from series.json), or null. */
export const seriesPart = (id) => {
  for (const {path, dir} of SERIES_FILES) {
    const p = resolve(ROOT, path);
    if (!existsSync(p)) continue;
    const part = JSON.parse(readFileSync(p, 'utf8')).parts?.find((x) => x.id === id);
    if (part) return {...part, _dir: dir, _series: path};
  }
  return null;
};

/** out/minervini/p<n>-<name>.mp4 (the paper edition: out/whiteboard/…) — the part's number as its series file has it now. */
export const seriesVideo = (part) => `${part._dir ?? 'out/minervini'}/p${part.n}-${part.name}.mp4`;

const slice = (frames) => `-frames-${String(frames).replace(/[^0-9-]/g, '')}`;

/** {out, error}: the output path, and why it is refused (null when it is fine). */
export const videoOut = ({id, reel, out, frames} = {}) => {
  const dated = reel && /^\d{4}-\d{2}-\d{2}$/.test(reel.edition ?? '') && /^[a-z]+$/.test(reel.format ?? '');
  const part = dated ? null : seriesPart(id);
  if (!out) {
    if (part) return {out: frames ? seriesVideo(part).replace(/\.mp4$/, `${slice(frames)}.mp4`) : seriesVideo(part), error: null};
    if (!dated) return {out: `out/${String(id).toLowerCase()}.mp4`, error: null};
    // A stock-video reel (format 'stock', 2026-11-30) is one stock on one session: out/stocks/<SYM>/<sym>-<edition>.mp4,
    // so two stocks of the same day never share a file.
    if (reel.format === 'stock' && /^[A-Z0-9]{3,10}$/.test(reel.symbol ?? '')) {
      const base = `out/stocks/${reel.symbol}/${reel.symbol.toLowerCase()}-${reel.edition}`;
      return {out: frames ? `${base}-frames-${String(frames).replace(/[^0-9-]/g, '')}.mp4` : `${base}.mp4`, error: null};
    }
    const base = `out/review/${reel.format}-${reel.edition}`;
    return {out: frames ? `${base}${slice(frames)}.mp4` : `${base}.mp4`, error: null};
  }
  const p = part ? String(out).match(PART_FILE) : null;
  if (p && (Number(p[1]) !== part.n || p[2].toLowerCase() !== part.name)) {
    return {
      out,
      error: `--out=${out} names part ${p[1]} (${p[2]}), but ${id} is part ${part.n} (${part.name}) in ${SERIES} — ` +
        `a file under another part's number would mix two numberings. Leave --out off (→ ${seriesVideo(part)}) or name this part.`,
    };
  }
  const m = dated ? String(out).match(DATED) : null;
  if (m && (m[1] !== reel.format || m[2] !== reel.edition)) {
    return {
      out,
      error: `--out=${out} names the ${m[1]} edition of ${m[2]}, but ${id} holds the ${reel.format} edition of ${reel.edition} — ` +
        `that would overwrite another edition's video. Leave --out off (→ out/review/${reel.format}-${reel.edition}.mp4) or name this edition.`,
    };
  }
  return {out, error: null};
};
