/**
 * The daily's "Danh sách các mã cần quan tâm trong tuần" (role weeklist — user 2026-11-22: "add another scene about the stock
 * must be consider on the weekly review and be have any stock be excluded by the end of the session today on the scene before
 * the scene 04. If the stock be excluded on the consider listing also have the review with this stock for me. Follow the
 * listing weekly review already do in end of each week to fill this scene."; then picked "Close under THỦNG" and "Right after
 * the list"; later the same day: "never exclude the co phieu co ban since its price already low", "sort it with the stock not be
 * excluded (piority the stock not be excluded order first)").
 *
 * The list is the LATEST weekly edition's picks list (its fact pack's screener.picklist: the names, their type, the VƯỢT and
 * THỦNG prices from their symbol reviews) — the weekly built after the last Friday, strictly before the daily's session (the
 * Friday daily still tracks the week that is ending). Every session since that weekly, a name whose close is UNDER its THỦNG
 * price is dropped, and it stays dropped until the next weekly list — except a name of a type in `neverDrop` (the basic
 * stocks: their price is already low), which is marked `low` instead. A name dropped on the daily's own session gets a chart
 * review right after the board; a close above VƯỢT is marked "mạnh lên" (no review).
 *
 * Pure apart from the readers passed in, so the rule is tested without the repo's data (weeklist.test.mjs).
 */

/** dd/mm of an ISO date. */
const dmOf = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/**
 * The weekly packs a daily of `date` can track, newest first: [{week, pack, path}] with week < date. `packs` = every
 * candidate ({path, pack}) — the archived ones (content/review/archive/<date>-weekly.facts.json, written when the next
 * weekly replaced them) and the live content/review-weekly.facts.json. The live pack wins over an archive of the same week.
 */
export const weeklyCandidates = (date, packs) => {
  const byWeek = new Map();
  for (const {path, pack, live} of packs) {
    const week = pack?.format === 'weekly' ? pack.asOf : null;
    if (!week || !(week < date)) continue;
    if (!byWeek.has(week) || live) byWeek.set(week, {week, pack, path});
  }
  return [...byWeek.values()].sort((a, b) => b.week.localeCompare(a.week));
};

/**
 * Each listed name's state on `date`. `rows` = the weekly's picks list rows ({symbol, group, watchUp, watchDown, price}),
 * `sessions` = the session dates after the weekly up to and including `date`, `closeOn(sym, session)` = that session's close
 * (null when unknown), `neverDrop` = the types never dropped. A name is out from the first session that closes under its THỦNG
 * (`watchDown`); a name without a THỦNG price is never dropped (`noDown`); a never-dropped type under its THỦNG today is `low`.
 * Returns rows with {status: in|above|low|out|outBefore, outOn, close, unknown}.
 */
export const weeklistStatus = ({rows, sessions, closeOn, date, neverDrop = []}) => rows.map((r) => {
  const keep = neverDrop.includes(r.group);
  const unknown = [];
  let outOn = null;
  let outClose = null;
  for (const s of sessions) {
    const c = closeOn(r.symbol, s);
    if (!(c > 0)) { unknown.push(s); continue; }
    if (!keep && outOn == null && r.watchDown != null && c < r.watchDown) { outOn = s; outClose = c; }
  }
  const close = closeOn(r.symbol, date);
  const status = outOn === date ? 'out'
    : outOn != null ? 'outBefore'
    : r.watchUp != null && close > r.watchUp ? 'above'
    : keep && r.watchDown != null && close > 0 && close < r.watchDown ? 'low'
    : 'in';
  return {...r, status, outOn, outClose, close: close > 0 ? close : null, unknown, noDown: r.watchDown == null};
});

/** Dropped names last (user 2026-11-22: "piority the stock not be excluded order first"): the names still on the list, then
 *  the ones dropped today, then the earlier drops — each block in the weekly's own order (a stable sort). */
const ORDER = {in: 0, above: 0, low: 0, out: 1, outBefore: 2};
export const weeklistOrder = (rows) => rows.map((r, i) => ({r, i})).sort((a, b) => (ORDER[a.r.status] ?? 0) - (ORDER[b.r.status] ?? 0) || a.i - b.i).map((x) => x.r);

/** The chip a row wears on the board (FilterBoard status column): the rule's words, the drop date for an earlier drop. */
export const statusLabel = (row, words = {}) => {
  const W = {in: 'THEO DÕI', above: 'MẠNH LÊN', low: 'VÙNG GIÁ THẤP', out: 'LOẠI HÔM NAY', outBefore: 'ĐÃ LOẠI {dm}', ...words};
  return String(W[row.status] ?? W.in).replace('{dm}', row.outOn ? dmOf(row.outOn) : '');
};

export {dmOf};
