/**
 * Names the user asks the reel to review on top of the filters' leaders (user 2026-10-05: "With this skill, edit for me
 * i can choosen and fill the symbol on the artifact to review beside existed symbol on 3 filter"). The review page saves
 * them in its artifact's db (doc `requests/<edition>`); the director reads that doc (ArtifactData get) and writes
 * content/review/requests/<date>.json — the only thing the scripts read:
 *
 *   {edition: "<date>", symbols: ["FPT", …], source: "artifact db requests/<date>", readAt: "<iso>"}
 *
 * Each name becomes a `pick` scene after the leader scenes (scaffold.mjs), photographed and reviewed like a leader.
 */
import {round, tryJson} from './common.mjs';

export const requestsPath = (date) => `content/review/requests/${date}.json`;

/**
 * The key of an edition's requests — the artifact db doc `requests/<key>` and content/review/requests/<key>.json: the
 * session date for the daily, `<date>-<format>` for any other format. A weekly edition can close on a daily's session
 * (6/10: both), and the two reels must never read each other's names (weekly session 6e, 2026-10-06). Use it as
 * readRequests(date, R, requestsPath(requestKey(format, date))).
 */
export const requestKey = (format, date) => (!format || format === 'daily' ? date : `${date}-${format}`);

/**
 * What the review page's "Soi thêm mã" box lists (user 2026-10-05: "Option 2, listing it existed on what filter for me"):
 * every stock in at least `min` of the reel's saved-filter scenes, each with the filters it is in, most filters first, then
 * RS 1M. The scenes are the format's own when it has them (rules.formats.<format>.screener.scenes — the weekly's Momentum
 * breakout/breakdown, min = its screener.requested.listMinFilters, else 1) or the shared rules.screener.scenes (the daily's
 * three, min = rules.screener.requested.listMinFilters, else 2). `members` = the session snapshot's members (the pack keeps
 * only top rows), `rows` = symbol → universe row, `taken` = the names the reel reviews itself (tagged).
 */
export const requestPool = ({R, format, members = {}, picks = {}, filters = {}, rows = new Map(), taken = []}) => {
  const own = R.formats?.[format]?.screener?.scenes ? R.formats[format].screener : null;
  const specs = own ? own.scenes : R.screener?.scenes ?? {};
  // A union scene the format shows (the weekly's watchlist, user 2026-10-18: "The table be using for select the stock to
  // review"): the box lists ITS rows — the table's top N, in its order — each tagged with every saved filter that found the
  // name (the server's own lists, as the table's chips are).
  const unionKey = Object.keys(specs).find((k) => ['any', 'base'].includes(specs[k].match) && (R.formats?.[format]?.roles ?? []).includes(k) && Array.isArray(members[k]));
  if (unionKey) {
    const spec = specs[unionKey];
    const top = Array.isArray(picks[unionKey]) ? picks[unionKey] : members[unionKey].slice(0, spec.top ?? 10);
    // (a base scene — RS Strong since 2026-10-18 evening — lists every name of its base filter, in the table's order)
    const scenes = spec.filters.map((n) => ({key: n, label: n}));
    const pool = top.map((sym) => {
      const u = rows.get(sym) ?? {};
      return {sym, filters: spec.filters.filter((n) => (filters[n]?.symbols ?? []).includes(sym)), rs1m: u.rs_1m ?? null, change: u.price_change_pct ?? null, reviewed: taken.includes(sym)};
    });
    return {own: true, scenes, min: 1, pool, union: unionKey};
  }
  const scenes = Object.keys(specs).filter((k) => Array.isArray(members[k])).map((k) => ({key: k, label: specs[k].photo ?? k}));
  const min = own ? own.requested?.listMinFilters ?? 1 : R.screener?.requested?.listMinFilters ?? 2;
  const pool = [...new Set(scenes.flatMap((s) => members[s.key]))]
    .map((sym) => {
      const u = rows.get(sym) ?? {};
      const filters = scenes.filter((s) => members[s.key].includes(sym)).map((s) => s.label);
      return {sym, filters, rs1m: u.rs_1m ?? null, change: u.price_change_pct ?? null, reviewed: taken.includes(sym)};
    })
    .filter((r) => r.filters.length >= min)
    .sort((a, b) => b.filters.length - a.filters.length || (b.rs1m ?? -1) - (a.rs1m ?? -1) || a.sym.localeCompare(b.sym));
  return {own: !!own, scenes, min, pool};
};

/**
 * How many names a reel's "Soi thêm mã" box takes and its requests file keeps: the format's own
 * rules.formats.<format>.screener.requested.max (the weekly reviews only the names the user picks — user 2026-10-09:
 * "i will select the symbol to review with weekly not follow by the filter value and rule"), else the shared
 * rules.screener.requested.max, else 3.
 */
export const requestMax = (R, format) => R.formats?.[format]?.screener?.requested?.max ?? R.screener?.requested?.max ?? 3;

/**
 * The edition's requested names: uppercase three-character tickers, de-duplicated, at most requestMax(R, format) (the
 * rest come back in `dropped`). `format` defaults to the one the file's key names (`<date>-weekly.json` → weekly; the
 * daily's bare `<date>.json` → none), so facts.mjs's readRequests(date, R, requestsPath(requestKey(FORMAT, date)))
 * caps the weekly at its own max. null when the edition has no requests file.
 */
export const readRequests = (date, R, path = requestsPath(date), format = /-([a-z]+)\.json$/.exec(path)?.[1]) => {
  const j = tryJson(path);
  if (!j) return null;
  const max = requestMax(R, format);
  const seen = new Set();
  const symbols = [];
  const invalid = [];
  for (const s of [].concat(j.symbols ?? [])) {
    const t = String(s ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{3}$/.test(t)) { if (t) invalid.push(t); continue; }
    if (seen.has(t)) continue;
    seen.add(t);
    symbols.push(t);
  }
  // `review` (user 2026-10-18: "just review the HDB, VPB, GMD and DCL not need review all my picked stock"): the names, in
  // order, that get a chart scene; the rest of `symbols` are listed only (the weekly's "Mã đáng chú ý tuần sau" board).
  // Absent = every name is reviewed, as before. `symbols` here is the reviewed list (every reader before 18/10 meant that);
  // `listed` is every pick.
  const listed = symbols.slice(0, max);
  const review = Array.isArray(j.review)
    ? [...new Set(j.review.map((x) => String(x ?? '').trim().toUpperCase()))].filter((t) => listed.includes(t))
    : null;
  // `skip` (user 2026-10-20: "Remove the ORS review, also review for me the VPB and DGW"): names the rule picked as leaders
  // that this edition does NOT review — one edition's choice, the rule (rules.formats.daily.leaders) unchanged.
  const skip = [...new Set([].concat(j.skip ?? []).map((x) => String(x ?? '').trim().toUpperCase()))].filter((t) => /^[A-Z0-9]{3}$/.test(t));
  // `say` (user 2026-10-21: "Also include the sentence and enrich its meaning on this video: …"): the user's own sentence
  // for this edition and the scene that speaks it ({scene: "flow", text}) — scaffold gives it a beat of its own and the
  // writer keeps the words. `spotlight` ({scene: "shortlist", symbols}): the names that sentence calls, lit on a board.
  // `beat` (market only, 2026-10-29: the user's gap sentence right after the count): the beat the sentence takes, 1 or 2
  // (default 2, before the rule's last beat).
  const say = [].concat(j.say ?? []).filter((x) => typeof x?.text === 'string' && x.text.trim() && x.scene).map((x) => ({
    scene: String(x.scene), text: x.text.trim(), ...([1, 2].includes(x.beat) ? {beat: x.beat} : {}),
  }));
  const spotlight = [].concat(j.spotlight ?? []).filter((x) => x?.scene && Array.isArray(x.symbols)).map((x) => ({
    scene: String(x.scene),
    symbols: [...new Set(x.symbols.map((t) => String(t ?? '').trim().toUpperCase()))].filter((t) => /^[A-Z0-9]{3}$/.test(t)),
  })).filter((x) => x.symbols.length);
  // `show` (user 2026-10-23: "Print: HDB, VPB, STB, ACB, ORS, DGW - print 6 symbols with the screen- beat 6 of scene 05"):
  // the names a board's last beat keeps on screen, in that order ({scene: "shortlist", symbols}) — the names reviewed next
  // light up as before, the others stand unlit beside them; a name the board does not list is appended to it (facts.mjs).
  const show = [].concat(j.show ?? []).filter((x) => x?.scene && Array.isArray(x.symbols)).map((x) => ({
    scene: String(x.scene),
    symbols: [...new Set(x.symbols.map((t) => String(t ?? '').trim().toUpperCase()))].filter((t) => /^[A-Z0-9]{3}$/.test(t)),
  })).filter((x) => x.symbols.length);
  // `notes` (user 2026-10-23: "Just review for me 4 stocks with its note … ORS: có thể thăm dò & mua khi giá pullback 15 …;
  // STB: price note - 64.6 (giá không được thủng giá này nếu không sẽ là nhịp bull trap)"): the user's note on one name for
  // this edition, written as the role it speaks to ({symbol, role: "holder" | "notHolder", price, if, then, plate, headline,
  // say, text}) — symbol-review.mjs measure() puts it in place of that role, so the review, its plate and its line carry it.
  // `priceKey` in place of `price` (2026-10-25, HDB's long trendline, DGW's descending one) names a measured line instead.
  const notes = notesIn(j);
  // `levels` (user 2026-10-25: "Review for me the symbol: ANV(giá vượt 19.4, giá thủng 17.5), DGW(giá vượt 48, giá thủng 44),
  // VOS(giá vượt 12.4), HDB(giá vượt 22.85)"): the user's prices to watch on a name, above (`up`) and below (`down`) — the
  // review draws and branches on them, the picks list prints them as VƯỢT / THỦNG.
  const levels = levelsIn(j);
  // `pace` (user 2026-10-28: "speed up the voice of the scene 01, 02, 03 for me"): a faster (or slower) voice for one
  // scene of this edition — {scene: <role or scene id>, speed, pause}. `speed` multiplies OmniVoice's per-sentence speed
  // (voice.pace still sets key / hook / default under it), `pause` the silence after each sentence. scaffold copies it
  // onto the scene as `voicePace`; voiceover.mjs applies it. Clamped so a typo cannot make the voice unintelligible.
  const pace = [].concat(j.pace ?? []).filter((x) => x?.scene && (Number.isFinite(Number(x.speed)) || Number.isFinite(Number(x.pause)))).map((x) => ({
    scene: String(x.scene),
    ...(Number.isFinite(Number(x.speed)) ? {speed: Math.min(1.3, Math.max(0.8, Number(x.speed)))} : {}),
    ...(Number.isFinite(Number(x.pause)) ? {pause: Math.min(1.5, Math.max(0.5, Number(x.pause)))} : {}),
    // `slow` (2026-11-01/02): 0-based sentence indexes the multiplier must not hurry (a long figure). scaffold copies it
    // into voicePace.slow; until 2026-11-03 this reader dropped it, so the 2/11 and 3/11 hook price lines ran at ×1,15.
    ...(Array.isArray(x.slow) ? {slow: x.slow.map(Number).filter((n) => Number.isInteger(n) && n >= 0)} : {}),
  }));
  // `groups` (user 2026-11-15: "With the bang danh sach ma, i want separate it like the scene 06 with 2 type: Cổ phiếu cơ bản,
  // Cổ phiếu có sức mạnh giá tốt … i will design what symbol on its type later"): the user's type for each pick — {<type key>:
  // [names]} (rules.formats.<format>.picklist.groups.types), the review page's type button writes it; facts.mjs puts a name it
  // does not cover in the type the rule's `default` gives. null = no assignment yet.
  const groups = groupsIn(j, listed);
  return {edition: j.edition ?? date, symbols: review ?? listed, listed, reviewOnly: !!review, dropped: symbols.slice(max), invalid, skip, say, spotlight, show, notes, levels, pace, groups, source: j.source ?? null, readAt: j.readAt ?? null, path};
};

/** The `groups` of a requests file (see readRequests): {<type key>: [names]} — an object, or [{key, symbols}] — kept to `listed`, a name in one type only. */
const groupsIn = (j, listed) => {
  const raw = j?.groups;
  if (!raw || typeof raw !== 'object') return null;
  const pairs = Array.isArray(raw) ? raw.map((g) => [g?.key, g?.symbols]) : Object.entries(raw);
  const seen = new Set();
  const out = {};
  for (const [key, syms] of pairs) {
    if (typeof key !== 'string' || !key.trim() || !Array.isArray(syms)) continue;
    const kept = syms.map((t) => String(t ?? '').trim().toUpperCase()).filter((t) => listed.includes(t) && !seen.has(t));
    kept.forEach((t) => seen.add(t));
    out[key.trim()] = kept;
  }
  return Object.keys(out).length ? out : null;
};

/** The `notes` of a requests file (see readRequests): one per name, the role it speaks to, its words. */
const notesIn = (j) => [].concat(j?.notes ?? [])
  .filter((x) => /^[A-Z0-9]{3}$/.test(String(x?.symbol ?? '').trim().toUpperCase()) && ['holder', 'notHolder'].includes(x?.role) && typeof x?.then === 'string' && typeof x?.plate === 'string')
  .map((x) => ({...x, symbol: String(x.symbol).trim().toUpperCase(), price: x.price != null && Number.isFinite(Number(x.price)) ? Number(x.price) : null}));

/** The `levels` of a requests file (see readRequests): one per name, the prices above and below it the user watches. */
const levelsIn = (j) => [].concat(j?.levels ?? [])
  .filter((x) => /^[A-Z0-9]{3}$/.test(String(x?.symbol ?? '').trim().toUpperCase()))
  .map((x) => ({symbol: String(x.symbol).trim().toUpperCase(), up: Number.isFinite(Number(x.up)) && x.up != null ? Number(x.up) : null, down: Number.isFinite(Number(x.down)) && x.down != null ? Number(x.down) : null}))
  .filter((x) => x.up != null || x.down != null);

/** The user's levels of one edition (requests `levels`, 2026-10-25) — what symbol-review.mjs measure() reads. */
export const levelsOf = (date, format = 'daily') => {
  const path = requestsPath(requestKey(format, date));
  return {levels: levelsIn(tryJson(path)), path};
};

/**
 * The user's notes of one edition (requests `notes`, 2026-10-23) — what symbol-review.mjs measure() reads, without the rules
 * readRequests needs. {notes: [], path} when the edition has no requests file.
 */
export const notesOf = (date, format = 'daily') => {
  const path = requestsPath(requestKey(format, date));
  return {notes: notesIn(tryJson(path)), path};
};

/**
 * The user's own types of one edition's picks (requests `groups`, 2026-11-15) — what symbol-review.mjs measure() reads for a
 * type's roles (2026-11-22). null when the user has not assigned them: facts.mjs's provisional split is not theirs.
 */
export const groupsOf = (date, format = 'daily') => {
  const path = requestsPath(requestKey(format, date));
  const j = tryJson(path);
  const listed = [].concat(j?.symbols ?? []).map((t) => String(t ?? '').trim().toUpperCase());
  return {groups: groupsIn(j, listed), path};
};

const volumeRatio = (s) => (s.volume_sma20 > 0 ? s.current_volume / s.volume_sma20 : null);

/** A universe row (the terminal's /stocks/filter fields) in the snapshot's compact shape — pull.mjs writes rows this way. */
export const compactRow = (s) => ({
  name: s.name ?? null, exchange: s.exchange ?? null,
  price: s.current_price, changePercent: s.price_change_pct,
  volume: s.current_volume, volumeSma20: s.volume_sma20, volumeRatio: volumeRatio(s) == null ? null : round(volumeRatio(s), 4),
  rs_1m: s.rs_1m, rs_3m: s.rs_3m, rs_6m: s.rs_6m, rs_9m: s.rs_9m, rs_52w: s.rs_52w,
  ema_9: s.ema_9, ema_21: s.ema_21, ema_50: s.ema_50, sma_200: s.sma_200,
  signals: Object.fromEntries(Object.entries(s).filter(([k, v]) => k.startsWith('has_') && v)),
});
