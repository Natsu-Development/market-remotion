/**
 * Full financial statements from VNDirect's public /v4/financial_statements (consolidated; checked 2026-12-01: FPT
 * Q3/2026 parent profit 2.723,1 tỷ on the statement = NET_PROFIT_QR of the ratio feed, to the đồng). Quarterly values
 * are per QUARTER (FPT 2025: the four quarters' CFO sum to the annual 10.136 tỷ), money in tỷ đồng here.
 *
 *   MODELS[template]   the statement model types: balance sheet, income statement, cash flow
 *   ITEMS[template]    item code → field name (only the lines the analysis reads)
 *   tableOf(rows)      rows → {fiscalDate → {itemCode → tỷ đồng}}
 *   periodsOf(...)     per-quarter or per-year records with the derived lines (EBIT, FCFE, …), newest first
 *   ttmOf(quarters)    the last four quarters summed (flows) + the latest balance sheet; `prev` = the four before
 *
 * Pure: the network calls live in fa.mjs through lib/vndirect.mjs statements().
 */
import {isNum} from './format.mjs';

export const MODELS = {
  corporate: {bs: 1, is: 2, cf: 3},
  bank: {bs: 101, is: 102, cf: 103},
  securities: {bs: 89, is: 90, cf: 91},
  insurance: {bs: 411, is: 412, cf: 413},
};
/** The company's own plan for the year (AGM): reportType ESTIMATION, model 33, fiscalDate = year end. */
export const PLAN = {model: 33, items: {revenue: 21001, pbt: 23800, np: 23000, dividendPlan: 400001}};

export const ITEMS = {
  corporate: {
    is: {revenue: 21001, cogs: 22100, grossProfit: 23100, finIncome: 21500, finExpense: 22500, interestExpense: 22510, associates: 23300,
      selling: 22110, admin: 22200, operatingProfit: 23110, otherProfit: 23900, pbt: 23800, tax: 22070, npat: 23003, minority: 23500, np: 23000},
    bs: {cash: 11100, stInvest: 11200, receivables: 11300, inventory: 11400, currentAssets: 11000, fixedAssets: 12200, cip: 12460,
      totalAssets: 12700, liabilities: 13000, currentLiabilities: 13100, stDebt: 13110, payables: 13120, ltDebt: 13340, equity: 14000,
      paidIn: 14110, retained: 14200, nci: 14240},
    cf: {da: 22230, cfo: 32000, capex: 32100, disposals: 32200, borrow: 33300, repay: 33400, leaseRepay: 33500, dividendsPaid: 33600,
      shareIssue: 33100, buyback: 33200, interestPaid: 31170, taxPaid: 31180, dReceivables: 31130, dInventory: 31140, dPayables: 31150,
      dPrepaid: 31160, cfi: 33000, cff: 34000},
  },
  bank: {
    is: {interestIncome: 421100, interestExpense: 422100, nii: 421900, feeIncome: 421200, feeExpense: 422200, netFee: 423200, fx: 423300,
      tradingSecurities: 423400, otherNet: 421600, equityIncome: 421700, toi: 421701, opex: 22200, ppop: 88888, provisions: 422900,
      pbt: 23800, tax: 22070, npat: 23003, minority: 23500, np: 23000},
    bs: {cashGold: 411100, sbv: 411200, interbank: 411400, tradingSec: 411500, loans: 412000, loanProvision: 412200, investSec: 412300,
      totalAssets: 12700, govBorrow: 413100, interbankLiab: 413200, deposits: 413300, papers: 413600, liabilities: 13000, equity: 14000,
      retained: 14200, nci: 14240},
    cf: {cfo: 32000},
  },
  securities: {
    is: {brokerage: 621110, advisory: 621150, lendingIncome: 700044, fvtplGain: 700039, fvtplLoss: 700046, brokerageCost: 700056,
      pbt: 23800, npat: 23003, np: 23000},
    bs: {marginLoans: 700001, afs: 700002, totalAssets: 12700, equity: 14000, nci: 14240},
    cf: {cfo: 32000},
  },
  insurance: {
    is: {premium: 21400, netPremium: 21440, finIncome: 21500, claims: 22195, pbt: 23800, npat: 23003, np: 23000},
    bs: {stInvest: 11200, ltInvest: 12500, totalAssets: 12700, equity: 14000, nci: 14240},
    cf: {cfo: 32000},
  },
};

/** VNDirect rows → {fiscalDate → {itemCode → value in tỷ đồng}} (đồng / 1e9). */
export const tableOf = (rows) => {
  const out = {};
  for (const r of rows ?? []) {
    if (!r?.fiscalDate || !isNum(r.numericValue)) continue;
    (out[r.fiscalDate] ??= {})[r.itemCode] = r.numericValue / 1e9;
  }
  return out;
};

const pick = (row, map) => Object.fromEntries(Object.entries(map).map(([k, code]) => [k, isNum(row?.[code]) ? row[code] : null]));
const n0 = (x) => (isNum(x) ? x : 0);
export const periodOf = (date) => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(date ?? '');
  return m ? `${m[1]}-Q${Math.ceil(Number(m[2]) / 3)}` : null;
};

/**
 * The derived lines of one period (corporate fields; other templates keep what applies):
 *   ebit = pbt + interest expense (incl. financial income) · ebitCore = gross profit − selling − admin (operations only)
 *   ebitda = ebit + D&A · taxRate = tax / pbt, kept within 0–35% (20% when the pbt is not positive)
 *   netCapex = capex paid − disposals received (positive = spent) · netBorrow = borrowed − repaid − lease repaid
 *   dWC = cash put into receivables, inventory, payables and prepaid (positive = invested), from the cash flow statement
 *   reinvestment = netCapex − D&A + dWC · fcfe = CFO − netCapex + netBorrow (reported) · fcfeNormalized = NP − reinvestment
 *   fcff = CFO + interest expense × (1 − t) − netCapex · fcffNormalized = ebitCore × (1 − t) − reinvestment
 *   netDebt = short + long debt − cash − short-term investments (negative = net cash)
 */
export const derive = (p, template) => {
  const out = {...p};
  if (template === 'corporate') {
    const t = isNum(p.pbt) && p.pbt > 0 && isNum(p.tax) ? Math.min(Math.max(p.tax / p.pbt, 0), 0.35) : 0.2;
    out.taxRate = t;
    out.ebit = isNum(p.pbt) ? p.pbt + n0(p.interestExpense) : null;
    out.ebitCore = isNum(p.grossProfit) ? p.grossProfit - n0(p.selling) - n0(p.admin) : null;
    out.ebitda = isNum(out.ebit) ? out.ebit + n0(p.da) : null;
    if (isNum(p.cfo)) {
      out.netCapex = -(n0(p.capex) + n0(p.disposals));
      out.netBorrow = n0(p.borrow) + n0(p.repay) + n0(p.leaseRepay);
      out.dWC = -(n0(p.dReceivables) + n0(p.dInventory) + n0(p.dPayables) + n0(p.dPrepaid));
      out.reinvestment = out.netCapex - n0(p.da) + out.dWC;
      out.fcfe = p.cfo - out.netCapex + out.netBorrow;
      out.fcff = p.cfo + n0(p.interestExpense) * (1 - t) - out.netCapex;
      out.fcfeNormalized = isNum(p.np) ? p.np - out.reinvestment : null;
      out.fcffNormalized = isNum(out.ebitCore) ? out.ebitCore * (1 - t) - out.reinvestment : null;
    }
    if (isNum(p.totalAssets)) {
      out.debt = n0(p.stDebt) + n0(p.ltDebt);
      out.netDebt = out.debt - n0(p.cash) - n0(p.stInvest);
      out.equityParent = isNum(p.equity) ? p.equity - n0(p.nci) : null;
    }
  } else if (isNum(p.equity)) {
    out.equityParent = p.equity - n0(p.nci);
  }
  return out;
};

/**
 * Records per fiscal date (quarters or years), newest first: the picked lines of the three statements + derive().
 * `tables` = {is, bs, cf} from tableOf; `asOf` drops periods that end after it; `limit` keeps the newest N.
 */
export const periodsOf = (tables, template, {asOf = '9999-12-31', limit = 40, annual = false} = {}) => {
  const M = ITEMS[template] ?? ITEMS.corporate;
  const dates = [...new Set([...Object.keys(tables.is ?? {}), ...Object.keys(tables.bs ?? {})])].filter((d) => d <= asOf).sort().reverse().slice(0, limit);
  return dates.map((d) => derive({
    fiscalDate: d, period: annual ? d.slice(0, 4) : periodOf(d), year: Number(d.slice(0, 4)),
    ...pick(tables.is?.[d], M.is), ...pick(tables.bs?.[d], M.bs), ...pick(tables.cf?.[d], M.cf),
  }, template));
};

/** Flow lines (summed over four quarters); everything else is a balance (taken from the latest quarter). */
const FLOWS = new Set([
  ...Object.values(ITEMS).flatMap((t) => [...Object.keys(t.is), ...Object.keys(t.cf)]),
]);

/** The last four quarters as one period: flows summed, balances of the latest; `null` with fewer than four. */
export const ttmOf = (quarters, template, from = 0) => {
  const win = (quarters ?? []).slice(from, from + 4);
  if (win.length < 4) return null;
  const head = win[0];
  const out = {fiscalDate: head.fiscalDate, period: `TTM ${head.period}`, quarters: win.map((q) => q.period)};
  for (const k of Object.keys(head)) {
    if (['fiscalDate', 'period', 'year'].includes(k)) continue;
    if (FLOWS.has(k)) out[k] = win.every((q) => !isNum(q[k])) ? null : win.reduce((s, q) => s + n0(q[k]), 0);
    else if (!['taxRate', 'ebit', 'ebitCore', 'ebitda', 'netCapex', 'netBorrow', 'dWC', 'reinvestment', 'fcfe', 'fcff', 'fcfeNormalized', 'fcffNormalized'].includes(k)) out[k] = head[k];
  }
  return derive(out, template);
};

/** Average of a balance line between the latest quarter and the same quarter a year earlier (or the one available). */
export const avgBalance = (quarters, key) => {
  const a = quarters?.[0]?.[key], b = quarters?.[4]?.[key];
  return isNum(a) && isNum(b) ? (a + b) / 2 : isNum(a) ? a : null;
};

/** The AGM plan of `year` from model-33 rows ({fiscalDate → {itemCode → tỷ}}), or null. */
export const planOf = (table, year) => {
  const row = table?.[`${year}-12-31`];
  if (!row) return null;
  const p = pick(row, PLAN.items);
  return Object.values(p).some(isNum) ? {year, ...p} : null;
};
