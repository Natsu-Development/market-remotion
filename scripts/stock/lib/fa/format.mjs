/**
 * The fundamental-analysis skill's rules, Vietnamese number formatting and the lint every emitted string passes.
 *
 * Numbers: decimal comma, thousands dot ("49,70", "484.629"), percent sign glued ("17,6%"), signed changes with a
 * real minus ("−37,9%"), the way the repo writes numbers on screen. The lint is the channel's: no call words
 * (FORBIDDEN of the symbol reviewer), no targets or certainty (ROLE_FORBIDDEN), minus the fundamentals vocabulary
 * listed in rules.text.allow ("cho vay khách hàng" is a bank KPI, not a call).
 */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ROOT} from '../store.mjs';
import {FORBIDDEN, ROLE_FORBIDDEN} from '../../../review/lib/symbol-review.mjs';

export const RULES_PATH = '.claude/skills/fundamental-analysis/rules.json';
let RULES = null;
export const rules = () => (RULES ??= JSON.parse(readFileSync(resolve(ROOT, RULES_PATH), 'utf8')));

export const MINUS = '−';
export const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
export const round = (x, dp = 2) => (isNum(x) ? Math.round(x * 10 ** dp) / 10 ** dp : null);

/** 49.7 -> "49,70" (dp 2); 484629 -> "484.629" (dp 0); null -> "—". */
export const vn = (x, dp = 2) => {
  if (!isNum(x)) return '—';
  const neg = x < 0;
  const [int, frac] = Math.abs(x).toFixed(dp).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? MINUS : ''}${grouped}${frac ? `,${frac}` : ''}`;
};
/** 17.61 -> "17,6%". */
export const pct = (x, dp = 1) => (isNum(x) ? `${vn(x, dp)}%` : '—');
/** 0.14 -> "+0,1%", -37.88 -> "−37,9%". */
export const spct = (x, dp = 1) => (isNum(x) ? `${x > 0 ? '+' : ''}${vn(x, dp)}%` : '—');
/** 1.637 -> "1,64 lần". */
export const times = (x, dp = 2) => (isNum(x) ? `${vn(x, dp)} lần` : '—');
/** Money already in billion VND: 41694.9 -> "41.695 tỷ". */
export const bn = (x, dp = 0) => (isNum(x) ? `${vn(x, dp)} tỷ` : '—');
/** "2026-11-30" -> "30/11/2026". */
export const dmy = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? ''));
  return m ? `${Number(m[3])}/${Number(m[2])}/${m[1]}` : String(d ?? '');
};
/** ISO instant -> "30/11/2026 23:47 giờ VN" (UTC+7), the way every reader-facing time is written. */
export const vnTime = (iso) => {
  const t = new Date(String(iso ?? ''));
  if (Number.isNaN(t.getTime())) return String(iso ?? '');
  const v = new Date(t.getTime() + 7 * 3600e3).toISOString();
  return `${dmy(v.slice(0, 10))} ${v.slice(11, 16)} giờ VN`;
};
/** "2026-Q3" -> "quý 3/2026". */
export const quarterVi = (p) => {
  const m = /^(\d{4})-Q([1-4])$/.exec(String(p ?? ''));
  return m ? `quý ${m[2]}/${m[1]}` : String(p ?? '');
};

const norm = (s) => String(s ?? '').normalize('NFC').toLowerCase();

/** The words no FA string may hold: call words + targets/certainty, minus the fundamentals vocabulary. */
export const lintWords = () => {
  const allow = new Set((rules().text?.allow ?? []).map(norm));
  const words = [...FORBIDDEN, ...ROLE_FORBIDDEN, ...(rules().text?.extraForbidden ?? [])].map(norm);
  return [...new Set(words)].filter((w) => !allow.has(w));
};

/**
 * Every string inside `obj` (deep) checked against lintWords(), whole-word for single words.
 * Returns [{path, word, text}] — empty when clean. Keys starting with "_" and source URLs are skipped.
 */
export const lint = (obj, words = lintWords()) => {
  const hits = [];
  const res = words.map((w) => ({w, re: new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u')}));
  const walk = (v, path) => {
    if (typeof v === 'string') {
      const t = norm(v);
      for (const {w, re} of res) if (re.test(t)) hits.push({path, word: w, text: v.slice(0, 160)});
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k.startsWith('_') || k === 'url' || k === 'sources') continue;
        walk(x, path ? `${path}.${k}` : k);
      }
    }
  };
  walk(obj, '');
  return hits;
};
