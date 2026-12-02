/**
 * VNDirect finfo — the fundamental-analysis skill's only data source (public, GET, no auth; probed 2026-11-30).
 *
 *   https://api-finfo.vndirect.com.vn/v4/stocks?q=code:VCB                         name, floor, index, listed date
 *   https://api-finfo.vndirect.com.vn/v4/ratios?q=code:VCB~ratioCode:A,B&size=…     ratio history, newest first
 *   https://api-finfo.vndirect.com.vn/v4/ratios?q=code:VCB~reportDate:<d>&size=500  every ratio on one date
 *   https://api-finfo.vndirect.com.vn/v4/ratios?q=code:A,B,C~reportDate:<d>~itemCode:51006,51012   several symbols at once
 *
 * A ratio row is {code, reportDate, itemCode?, ratioCode, itemName, value}. Quarter-end rows (reportDate = 03-31,
 * 06-30, 09-30, 12-31) carry the statement ratios (…_AQ = at quarter end, …_QR = the quarter, …_TR = trailing four
 * quarters, …_YD = year to date); price ratios (PRICE_TO_EARNINGS, PRICE_TO_BOOK, MARKETCAP…) are daily from
 * 2017-12. Money is in VND, ratios as fractions (0.176 = 17,6 %), per-share values in VND.
 *
 * Every response is cached as {url, fetchedAt, data} under .stock-cache/vndirect/<SYM>/<name>.json (store.cachePath),
 * so a re-run of the same day never goes to the network unless --refresh. Calls are sequential with a short pause
 * and three retries: the API is a courtesy, not ours.
 */
import {readCache, writeCache} from './store.mjs';

export const BASE = 'https://api-finfo.vndirect.com.vn/v4';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PAUSE_MS = 250;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let last = 0;
/** One GET against finfo, JSON back. Throws after three failed tries. */
export const vndGet = async (path) => {
  const url = `${BASE}${path}`;
  let err = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const wait = last + PAUSE_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 45_000);
      const res = await fetch(url, {headers: {'User-Agent': UA, Accept: 'application/json'}, signal: ctl.signal});
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      if (!body || !Array.isArray(body.data)) throw new Error(`unexpected body: ${JSON.stringify(body).slice(0, 160)}`);
      return {url, body};
    } catch (e) {
      err = e;
      await sleep(800 * attempt);
    }
  }
  throw new Error(`VNDirect ${url} failed: ${err?.message ?? err}`);
};

/**
 * A cached call: the file .stock-cache/vndirect/<SYM>/<name>.json when present (and `refresh` is false), else the
 * network, written to the cache. Returns {url, fetchedAt, data, cached}.
 */
export const cached = async (sym, name, path, {refresh = false} = {}) => {
  const file = `${name}.json`;
  const hit = refresh ? null : readCache('vndirect', sym, file);
  if (hit?.data) return {...hit, cached: true};
  const {url, body} = await vndGet(path);
  const rec = {url, fetchedAt: new Date().toISOString(), data: body.data, totalElements: body.totalElements ?? body.data.length};
  writeCache('vndirect', sym, file, rec);
  return {...rec, cached: false};
};

const list = (xs) => xs.map(encodeURIComponent).join(',');

/** Company row: {code, floor, indexCode, companyName, shortName, listedDate, …} or null. */
export const stockInfo = async (sym, opt) => {
  const r = await cached(sym, 'stock', `/stocks?q=code:${encodeURIComponent(sym)}`, opt);
  return {...r, row: r.data[0] ?? null};
};

/** History of the named ratio codes (newest first). `size` caps the rows (all codes together). */
export const ratioHistory = (sym, name, ratioCodes, {size = 2000, ...opt} = {}) =>
  cached(sym, name, `/ratios?q=code:${encodeURIComponent(sym)}~ratioCode:${list(ratioCodes)}&size=${size}&sort=reportDate:desc`, opt);

/** Every ratio of `sym` dated `date` (a quarter end holds ~180–240 rows). */
export const ratiosOn = (sym, date, opt) =>
  cached(sym, `ratios-${date}`, `/ratios?q=code:${encodeURIComponent(sym)}~reportDate:${date}&size=600`, opt);

/** Several symbols' ratios of the listed item codes on one date, cached under the asking symbol. */
export const peersOn = (sym, name, symbols, date, itemCodes, opt) =>
  cached(sym, name, `/ratios?q=code:${list(symbols)}~reportDate:${date}~itemCode:${list(itemCodes)}&size=${symbols.length * itemCodes.length + 20}`, opt);

/** Same, by ratio code (for ratios without an item code). */
export const peersOnByRatio = (sym, name, symbols, date, ratioCodes, opt) =>
  cached(sym, name, `/ratios?q=code:${list(symbols)}~reportDate:${date}~ratioCode:${list(ratioCodes)}&size=${symbols.length * ratioCodes.length + 20}`, opt);

/**
 * Financial statements of one model type and report type (QUARTER | ANNUAL | ESTIMATION = the AGM plan), fiscal dates
 * from `since` on, newest first: rows {code, itemCode, reportType, modelType, numericValue (đồng), fiscalDate}. Model
 * types per template: scripts/stock/lib/fa/statements.mjs MODELS. `name` keys the cache (include the session date).
 */
export const statements = (sym, name, modelType, reportType, {since = null, ...opt} = {}) =>
  cached(sym, name, `/financial_statements?q=code:${encodeURIComponent(sym)}~reportType:${reportType}~modelType:${modelType}${since ? `~fiscalDate:gte:${since}` : ''}&sort=fiscalDate:desc&size=9000`, opt);

/** Rows → {reportDate → {ratioCode → value}}. */
export const byDate = (rows) => {
  const out = {};
  for (const r of rows ?? []) {
    if (r?.reportDate == null || r.ratioCode == null) continue;
    (out[r.reportDate] ??= {})[r.ratioCode] = r.value;
  }
  return out;
};

/** Rows of one ratio code → [[date, value], …] oldest first. */
export const seriesOf = (rows, ratioCode) => (rows ?? [])
  .filter((r) => r.ratioCode === ratioCode && Number.isFinite(r.value))
  .map((r) => [r.reportDate, r.value])
  .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

export const isQuarterEnd = (d) => /-(03-31|06-30|09-30|12-31)$/.test(String(d ?? ''));

/**
 * Daily foreign trading of `sym` (technical-analysis, stock-ta/2): rows {code, type, tradingDate, floor, buyVal, sellVal,
 * netVal (đồng), buyVol, sellVol, netVol (shares), totalRoom, currentRoom (shares)} from `from` to `to`, newest first.
 * Public GET `/v4/foreigns` (probed 2026-12-01: VCB holds ~2060 sessions). Cached per session date `to`.
 */
export const foreignsOf = (sym, from, to, opt) =>
  cached(sym, `foreigns-${to}`, `/foreigns?q=code:${encodeURIComponent(sym)}~tradingDate:gte:${from}~tradingDate:lte:${to}&sort=tradingDate:desc&size=400`, opt);
