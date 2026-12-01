import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {PAPER, usePaper} from '../paper';
import {enter} from '../lib/anim';

export type Market = {
  symbol: string;
  timeframe: string;
  /** Latest close and the close before it: index points, or a stock's quote in thousands of VND. */
  last: number;
  prev: number;
  /** "2026-09" -> "T9/2026"; a session "2026-09-22" -> "22/9/2026". */
  asOf: string;
};

/** 1878 -> "1.878", 2.85 -> "2,85": Vietnamese digit grouping. */
export const fmtInt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const fmtPct = (n: number) => `${Math.abs(n).toFixed(2).replace('.', ',')}%`;
/**
 * 1699.62 -> "1.699,62". A SESSION's close is printed exact, like the hook says it (user 2026-10-22: "get exactly
 * the point of the vnindex"): rounded, the 3/11/2026 close read "1.700" on the day the index lost 1700.
 */
export const fmtClose = (n: number) => {
  const [i, d] = n.toFixed(2).split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`;
};
/**
 * An index (VN-INDEX, VN30, HNX-INDEX…) prints whole points; a stock prints its quote in thousands of VND with two
 * decimals, as FireAnt does (the trading-system series, 2026-10-07: MSB's 14,65 printed as "15").
 */
export const isIndex = (symbol: string) => /INDEX|^VN\d+$|^HNX/.test(symbol.toUpperCase().replace(/-/g, ''));
export const fmtQuote = (symbol: string, n: number) => (isIndex(symbol) ? fmtInt(n) : n.toFixed(2).replace('.', ','));
export const fmtMonth = (t: string) => {
  const [y, m] = t.split('-');
  return `T${Number(m)}/${y}`;
};
const fmtAsOf = (t: string) => {
  const [y, m, d] = t.split('-');
  return d ? `${Number(d)}/${Number(m)}/${y}` : fmtMonth(t);
};

/** Direction glyph drawn, not typed: ▲/▼ are absent from some subsets and fall back. */
const Arrow: React.FC<{up: boolean; color: string; size: number}> = ({up, color, size}) => (
  <svg width={size} height={size} viewBox="0 0 10 10" style={{display: 'block'}}>
    <path d={up ? 'M5 1.5 9 8.5H1z' : 'M5 8.5 1 1.5h8z'} fill={color} />
  </svg>
);

/**
 * The market-context strip above the eyebrow: what is being charted, where it
 * closed, how the last bar moved, and how fresh the data is. It is the same row
 * on every scene, which is what makes the reel read as a finance channel
 * rather than a slideshow — the viewer never loses the instrument.
 * On paper it is the same mono row in ink and grey, the arrow in the green/red markers.
 */
export const Ticker: React.FC<{market: Market}> = ({market}) => {
  const frame = useCurrentFrame();
  const paper = usePaper();
  const change = ((market.last - market.prev) / market.prev) * 100;
  const up = change >= 0;
  const dir = paper ? (up ? PAPER.green : PAPER.red) : up ? COLORS.up : COLORS.down;
  const strong = paper ? PAPER.ink : COLORS.white;
  const H = LAYOUT.header;

  return (
    <div
      style={{
        position: 'absolute',
        left: H.x,
        top: H.baseline - H.fontSize,
        width: LAYOUT.headline.maxWidth,
        height: H.fontSize * 1.3,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontFamily: FONTS.mono,
        fontSize: H.fontSize,
        letterSpacing: H.letterSpacing,
        color: paper ? PAPER.grey : COLORS.muted,
        whiteSpace: 'nowrap',
        ...enter(frame, {delay: 2, duration: 18, rise: 10}),
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
        <span style={{color: strong, fontWeight: 700}}>{market.symbol}</span>
        <span>{market.timeframe}</span>
        <span style={{color: strong, fontWeight: 700, letterSpacing: 0.5}}>
          {isIndex(market.symbol) ? (market.asOf.split('-').length === 3 ? fmtClose(market.last) : fmtInt(market.last)) : fmtQuote(market.symbol, market.last)}
        </span>
        <span style={{display: 'flex', alignItems: 'center', gap: 8, color: dir, fontWeight: 700, letterSpacing: 0.5}}>
          <Arrow up={up} color={dir} size={H.fontSize * 0.6} />
          {fmtPct(change)}
        </span>
      </div>
      <span>{fmtAsOf(market.asOf)}</span>
    </div>
  );
};
