/**
 * Indicators on any bar array ({t, o, h, l, c, v}, oldest first) — pure, no I/O. Every series comes back ALIGNED with
 * its input: index i is the value at bar i, null before the indicator has enough bars.
 *
 *   sma(values, n)            simple average of the last n values
 *   ema(values, n)            exponential average, seeded with the SMA of the first n values (the TradingView/FireAnt form)
 *   rsi(closes, n = 14)       Wilder's RSI (smoothing 1/n), first value at index n
 *   macd(closes, 12, 26, 9)   {line, signal, hist}; the signal is an EMA of the line from its first value
 *   atr(bars, n = 14)         Wilder's average true range, first value at index n
 *   volumeSma(bars, n = 20)   SMA of volume
 *   pctChange(series, i, k)   % change of series[i] over k bars (null when either end is missing)
 */

export const closes = (bars) => bars.map((b) => b.c);

export const sma = (values, n) => {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    sum += v ?? 0;
    count += v == null ? 0 : 1;
    if (i >= n) {
      const old = values[i - n];
      sum -= old ?? 0;
      count -= old == null ? 0 : 1;
    }
    if (i >= n - 1 && count === n) out[i] = sum / n;
  }
  return out;
};

export const ema = (values, n) => {
  const out = new Array(values.length).fill(null);
  const k = 2 / (n + 1);
  // Seed on the first n consecutive non-null values.
  let start = values.findIndex((v) => v != null);
  if (start < 0) return out;
  if (start + n > values.length) return out;
  let seed = 0;
  for (let i = start; i < start + n; i++) {
    if (values[i] == null) return out;
    seed += values[i];
  }
  let prev = seed / n;
  out[start + n - 1] = prev;
  for (let i = start + n; i < values.length; i++) {
    if (values[i] == null) { out[i] = prev; continue; }
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
};

export const rsi = (values, n = 14) => {
  const out = new Array(values.length).fill(null);
  if (values.length <= n) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  let avgG = gain / n;
  let avgL = loss / n;
  const val = () => (avgL === 0 ? (avgG === 0 ? 50 : 100) : 100 - 100 / (1 + avgG / avgL));
  out[n] = val();
  for (let i = n + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    avgG = (avgG * (n - 1) + Math.max(d, 0)) / n;
    avgL = (avgL * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = val();
  }
  return out;
};

export const macd = (values, fast = 12, slow = 26, signalN = 9) => {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line = values.map((_, i) => (f[i] == null || s[i] == null ? null : f[i] - s[i]));
  const signal = ema(line, signalN);
  const hist = line.map((v, i) => (v == null || signal[i] == null ? null : v - signal[i]));
  return {line, signal, hist};
};

export const trueRange = (bars) => bars.map((b, i) => {
  if (i === 0) return b.h - b.l;
  const pc = bars[i - 1].c;
  return Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc));
});

export const atr = (bars, n = 14) => {
  const tr = trueRange(bars);
  const out = new Array(bars.length).fill(null);
  if (bars.length <= n) return out;
  // First ATR: mean of TR[1..n] (TR[0] has no previous close).
  let a = 0;
  for (let i = 1; i <= n; i++) a += tr[i];
  a /= n;
  out[n] = a;
  for (let i = n + 1; i < bars.length; i++) {
    a = (a * (n - 1) + tr[i]) / n;
    out[i] = a;
  }
  return out;
};

export const volumeSma = (bars, n = 20) => sma(bars.map((b) => b.v ?? 0), n);

/** Mean volume of the n bars BEFORE bar i (bar i excluded): the yardstick a climax is measured against. */
export const priorVolumeMean = (bars, i, n = 20) => {
  const from = Math.max(0, i - n);
  const xs = bars.slice(from, i).map((b) => b.v ?? 0);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
};

export const pctChange = (series, i, k) => {
  const a = series[i - k];
  const b = series[i];
  return a == null || b == null || i - k < 0 || a === 0 ? null : (b / a - 1) * 100;
};

export const lastValue = (series) => {
  for (let i = series.length - 1; i >= 0; i--) if (series[i] != null) return series[i];
  return null;
};

export const round = (n, dp = 2) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** dp) / 10 ** dp);

// ------------------------------------------------------------------ stock-ta/2 additions

/** Population standard deviation of the last n values (aligned, null before n). */
export const stdev = (values, n) => {
  const m = sma(values, n);
  return values.map((_, i) => {
    if (m[i] == null) return null;
    let s = 0;
    for (let k = i - n + 1; k <= i; k++) s += (values[k] - m[i]) ** 2;
    return Math.sqrt(s / n);
  });
};

/**
 * Wilder's ADX / +DI / −DI (14). ADX's first value is the mean of the first n DX values, then Wilder smoothing — the
 * StockCharts / TradingView form. Aligned series.
 */
export const adx = (bars, n = 14) => {
  const N = bars.length;
  const tr = trueRange(bars);
  const pDM = new Array(N).fill(0);
  const mDM = new Array(N).fill(0);
  for (let i = 1; i < N; i++) {
    const up = bars[i].h - bars[i - 1].h;
    const dn = bars[i - 1].l - bars[i].l;
    pDM[i] = up > dn && up > 0 ? up : 0;
    mDM[i] = dn > up && dn > 0 ? dn : 0;
  }
  const plusDi = new Array(N).fill(null);
  const minusDi = new Array(N).fill(null);
  const dx = new Array(N).fill(null);
  const out = new Array(N).fill(null);
  if (N <= 2 * n) return {adx: out, plusDi, minusDi};
  let sTR = 0, sP = 0, sM = 0;
  for (let i = 1; i <= n; i++) { sTR += tr[i]; sP += pDM[i]; sM += mDM[i]; }
  for (let i = n; i < N; i++) {
    if (i > n) { sTR = sTR - sTR / n + tr[i]; sP = sP - sP / n + pDM[i]; sM = sM - sM / n + mDM[i]; }
    plusDi[i] = sTR ? (100 * sP) / sTR : 0;
    minusDi[i] = sTR ? (100 * sM) / sTR : 0;
    const s = plusDi[i] + minusDi[i];
    dx[i] = s ? (100 * Math.abs(plusDi[i] - minusDi[i])) / s : 0;
  }
  let a = 0;
  for (let i = n; i < 2 * n; i++) a += dx[i];
  a /= n;
  out[2 * n - 1] = a;
  for (let i = 2 * n; i < N; i++) { a = (a * (n - 1) + dx[i]) / n; out[i] = a; }
  return {adx: out, plusDi, minusDi};
};

/** On-balance volume (Granville): cumulative volume signed by the close-to-close change. */
export const obv = (bars) => {
  const out = [0];
  for (let i = 1; i < bars.length; i++) out.push(out[i - 1] + Math.sign(bars[i].c - bars[i - 1].c) * (bars[i].v ?? 0));
  return out;
};

/** Close location value × volume per bar (Chaikin's money flow volume). */
export const moneyFlowVolume = (bars) => bars.map((b) => (b.h === b.l ? 0 : (((b.c - b.l) - (b.h - b.c)) / (b.h - b.l)) * (b.v ?? 0)));

/** Chaikin's accumulation/distribution line. */
export const adLine = (bars) => {
  const mfv = moneyFlowVolume(bars);
  const out = [];
  for (let i = 0; i < bars.length; i++) out.push((out[i - 1] ?? 0) + mfv[i]);
  return out;
};

/** Chaikin Money Flow over n bars, at bar i (default the last). */
export const cmf = (bars, n = 20, i = bars.length - 1) => {
  if (i - n + 1 < 0) return null;
  const mfv = moneyFlowVolume(bars.slice(i - n + 1, i + 1));
  const vol = bars.slice(i - n + 1, i + 1).reduce((s, b) => s + (b.v ?? 0), 0);
  return vol ? mfv.reduce((s, x) => s + x, 0) / vol : null;
};

/** Percentile rank (0..100) of x among the non-null values of xs (share at or below x). */
export const pctRank = (xs, x) => {
  const v = xs.filter((y) => y != null && Number.isFinite(y));
  if (!v.length || x == null) return null;
  return (v.filter((y) => y <= x).length / v.length) * 100;
};

export const median = (xs) => {
  const v = xs.filter((y) => y != null && Number.isFinite(y)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
