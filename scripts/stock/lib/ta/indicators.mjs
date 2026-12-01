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
