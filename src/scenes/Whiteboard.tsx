import React, {useMemo} from 'react';
import {Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {measureText} from '@remotion/layout-utils';
import {HAND_FONT, PAPER, paperColor, type PaperColor} from '../paper';
import {FONTS} from '../fonts';
import iconSet from '../shared/tabler-icons.json';
import {
  BOARD, HAND, LINE_HEIGHT, PHOTO_CAPTION, SIZE, arrowControl, boxOf, charWidth, handAt, handDraws, isEmotionChange, lineWidth, markShare, penPath, polyPath,
  progressOf, schedule, smoothPath, textLines, type Item, type Pt, type WbElement,
} from '../lib/boardSchedule';
import type {ImageAnnotation, Visual} from '../types';
import {CAST} from '../vox/rig/index';
import {mirror, toSvg} from '../vox/rig/kit';

type Props = Extract<Visual, {type: 'whiteboard'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

const ICONS = iconSet as unknown as Record<string, string[]>;
const K = HAND.height / HAND.nat[1];
const HAND_W = HAND.nat[0] * K;
const TIP_X = HAND.tip[0] * K;
const TIP_Y = HAND.tip[1] * K;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** Progress inside a sub-range of the element's drawing. */
const part = (p: number, a: number, b: number) => clamp01((p - a) / Math.max(1e-6, b - a));
const easeOut = (u: number) => 1 - Math.pow(1 - clamp01(u), 3);

/** Measured width of one handwritten line, falling back to the estimate before the font is ready. */
const measureLine = (line: string, size: number): number => {
  try {
    return measureText({text: line, fontFamily: HAND_FONT, fontSize: size, fontWeight: '400'}).width;
  } catch {
    return lineWidth(line, size);
  }
};

/** A stroke that draws itself: `pathLength` 1 and the dash offset as the remaining fraction. */
const drawn = (p: number) => ({pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - clamp01(p)} as const);

/** Handwritten lines revealed left to right under the pen, one after another by their share of the words. */
const Lines: React.FC<{lines: string[]; widths: number[]; size: number; color: string; p: number; x: (w: number) => number; y: number; shares: number[]}> = ({lines, widths, size, color, p, x, y, shares}) => (
  <>
    {lines.map((line, i) => {
      const a = shares[i], b = shares[i + 1];
      const pl = part(p, a, b);
      if (pl <= 0) return null;
      return (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: x(widths[i]),
            top: y + i * size * LINE_HEIGHT,
            fontFamily: HAND_FONT,
            fontSize: size,
            lineHeight: LINE_HEIGHT,
            color,
            whiteSpace: 'nowrap',
            clipPath: `inset(-0.2em ${(1 - pl) * 100}% -0.2em -0.1em)`,
          }}
        >
          {line}
        </div>
      );
    })}
  </>
);

/** Cumulative shares of the words' time per line, by character count: [0, …, 1]. */
const lineShares = (lines: string[]): number[] => {
  const total = Math.max(1, lines.reduce((s, l) => s + Math.max(1, l.length), 0));
  const out = [0];
  for (const l of lines) out.push(out[out.length - 1] + Math.max(1, l.length) / total);
  out[out.length - 1] = 1;
  return out;
};

const Heading: React.FC<{e: Extract<WbElement, {kind: 'heading'}>; p: number; color: string; widths: number[]}> = ({e, p, color, widths}) => {
  const size = e.size ?? SIZE.heading;
  const y = e.y ?? 60;
  const lines = textLines(e.text);
  const under = e.underline !== false;
  const words = under ? 0.78 : 1;
  const w = widths[0];
  const uy = y + lines.length * size * LINE_HEIGHT + 10;
  return (
    <>
      <Lines lines={lines} widths={widths} size={size} color={color} p={Math.min(1, p / words)} x={(lw) => BOARD.w / 2 - lw / 2} y={y} shares={lineShares(lines)} />
      {under && p > words ? (
        <svg style={{position: 'absolute', left: BOARD.w / 2 - w * 0.5, top: uy, overflow: 'visible'}} width={w} height={24} viewBox={`0 0 ${w} 24`}>
          <path d={`M${w * 0.04} 16 Q${w * 0.28} 4 ${w * 0.5} 12 T${w * 0.96} 8`} fill="none" stroke={PAPER.red} strokeWidth={7} strokeLinecap="round" {...drawn(part(p, words, 1))} />
        </svg>
      ) : null}
    </>
  );
};

const Text: React.FC<{e: Extract<WbElement, {kind: 'text'}>; p: number; color: string; widths: number[]}> = ({e, p, color, widths}) => {
  const size = e.size ?? SIZE.text;
  const lines = textLines(e.text);
  const share = markShare(e);
  const x = (lw: number) => (e.align === 'center' ? e.x - lw / 2 : e.align === 'right' ? e.x - lw : e.x);
  const wmax = Math.max(...widths);
  const bx = x(wmax), by = e.y, bh = lines.length * size * LINE_HEIGHT;
  const mp = part(p, share, 1);
  const mc = paperColor(e.markColor ?? (e.mark === 'highlight' ? 'yellow' : 'red'));
  return (
    <>
      {e.mark === 'highlight' && mp > 0 ? (
        <div style={{position: 'absolute', left: bx - 6, top: by + size * 0.18, width: (wmax + 12) * mp, height: size * 0.78, backgroundColor: mc, opacity: 0.85, borderRadius: 3}} />
      ) : null}
      <Lines lines={lines} widths={widths} size={size} color={color} p={Math.min(1, p / share)} x={x} y={e.y} shares={lineShares(lines)} />
      {e.mark === 'ring' && mp > 0 ? (
        <svg style={{position: 'absolute', left: bx - 24, top: by - 16, overflow: 'visible'}} width={wmax + 48} height={bh + 32}>
          <ellipse cx={(wmax + 48) / 2} cy={(bh + 32) / 2} rx={(wmax + 44) / 2} ry={(bh + 10) / 2} fill="none" stroke={mc} strokeWidth={5} strokeLinecap="round" {...drawn(mp)} />
        </svg>
      ) : null}
      {e.mark === 'strike' && mp > 0 ? (
        <svg style={{position: 'absolute', left: bx - 8, top: by, overflow: 'visible'}} width={wmax + 16} height={bh}>
          <path d={`M0 ${bh * 0.55} Q${(wmax + 16) * 0.5} ${bh * 0.5} ${wmax + 16} ${bh * 0.58}`} fill="none" stroke={mc} strokeWidth={5} strokeLinecap="round" {...drawn(mp)} />
        </svg>
      ) : null}
      {e.mark === 'box' && mp > 0 ? (
        <svg style={{position: 'absolute', left: bx - 14, top: by - 10, overflow: 'visible'}} width={wmax + 28} height={bh + 20}>
          <rect x={2} y={2} width={wmax + 24} height={bh + 16} rx={10} fill="none" stroke={mc} strokeWidth={4} {...drawn(mp)} />
        </svg>
      ) : null}
    </>
  );
};

const Icon: React.FC<{e: Extract<WbElement, {kind: 'icon'}>; p: number; color: string}> = ({e, p, color}) => {
  const paths = ICONS[e.name] ?? [];
  const n = Math.max(1, paths.length);
  return (
    <svg style={{position: 'absolute', left: e.x, top: e.y, overflow: 'visible'}} width={e.size} height={e.size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={e.stroke ?? 1.8} strokeLinecap="round" strokeLinejoin="round">
      {paths.length ? paths.map((d, k) => <path key={k} d={d} {...drawn(part(p, k / n, (k + 1) / n))} />) : <text x={2} y={16} fontSize={8} fill={PAPER.red} stroke="none">?{e.name}</text>}
    </svg>
  );
};

/** A character of the cast (src/vox/rig), wiped in top to bottom; it faces the board's middle. */
const Char: React.FC<{e: Extract<WbElement, {kind: 'char'}>; p: number}> = ({e, p}) => {
  const ch = CAST[e.who];
  if (!ch) return null;
  const parts = ch.draw(e.emo ?? 'calm');
  const left = (e.face ?? (e.cx < BOARD.w / 2 ? 'right' : 'left')) === 'left';
  const w = charWidth(e);
  return (
    <svg
      viewBox={`0 0 ${ch.box.w} ${ch.box.h}`}
      width={w}
      height={e.h}
      style={{position: 'absolute', left: e.cx - w / 2, top: e.y, overflow: 'visible', clipPath: `inset(0 0 ${(1 - clamp01(p)) * 100}% 0)`}}
      dangerouslySetInnerHTML={{__html: toSvg(left ? mirror(parts, ch.box.w) : parts)}}
    />
  );
};

const Stamp: React.FC<{e: Extract<WbElement, {kind: 'stamp'}>; p: number; color: string}> = ({e, p, color}) => {
  const size = e.size ?? SIZE.stamp;
  const u = easeOut(part(p, 0, 0.6));
  if (u <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        left: e.x,
        top: e.y,
        fontFamily: HAND_FONT,
        fontSize: size,
        lineHeight: 1.25,
        color,
        border: `${Math.max(3, size / 11)}px solid ${color}`,
        borderRadius: 12,
        padding: '0 18px',
        letterSpacing: '0.06em',
        whiteSpace: 'nowrap',
        opacity: u,
        transform: `rotate(${e.rot ?? -5}deg) scale(${1.6 - 0.6 * u})`,
        transformOrigin: 'center',
      }}
    >
      {e.text}
    </div>
  );
};

const Box: React.FC<{e: Extract<WbElement, {kind: 'box'}>; p: number; color: string}> = ({e, p, color}) => {
  const w = e.width ?? 4;
  const stroke = e.dashed ? {strokeDasharray: '14 10', opacity: clamp01(p * 1.4)} : drawn(p);
  return (
    <svg style={{position: 'absolute', left: e.x - w, top: e.y - w, overflow: 'visible'}} width={e.w + 2 * w} height={e.h + 2 * w}>
      {e.fill ? <rect x={w} y={w} width={e.w} height={e.h} rx={e.r ?? 16} fill={color} fillOpacity={0.13 * part(p, 0.85, 1)} stroke="none" /> : null}
      <rect x={w} y={w} width={e.w} height={e.h} rx={e.r ?? 16} fill="none" stroke={color} strokeWidth={w} strokeLinejoin="round" {...stroke} />
    </svg>
  );
};

const Arrow: React.FC<{e: Extract<WbElement, {kind: 'arrow'}>; p: number; color: string}> = ({e, p, color}) => {
  const c = arrowControl(e.from, e.to, e.bend ?? 0);
  const w = e.width ?? 5;
  const head = e.head !== false;
  const shaftEnd = head ? 0.86 : 1;
  const [hx, hy] = e.to;
  const ang = Math.atan2(hy - c[1], hx - c[0]);
  const L = 10 + w * 3;
  const hp = part(p, shaftEnd, 1);
  const headD = `M${hx - L * Math.cos(ang - 0.5)},${hy - L * Math.sin(ang - 0.5)} L${hx},${hy} L${hx - L * Math.cos(ang + 0.5)},${hy - L * Math.sin(ang + 0.5)}`;
  const shaft = e.dashed ? {strokeDasharray: '14 11', opacity: clamp01(p * 1.3)} : drawn(p / shaftEnd);
  return (
    <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={BOARD.w} height={BOARD.h}>
      <path d={`M${e.from[0]},${e.from[1]} Q${c[0]},${c[1]} ${hx},${hy}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" {...shaft} />
      {head && hp > 0 ? <path d={headD} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...drawn(hp)} /> : null}
    </svg>
  );
};

const Path: React.FC<{e: Extract<WbElement, {kind: 'path'}>; p: number; color: string}> = ({e, p, color}) => {
  const d = e.smooth ? smoothPath(e.points, e.close) : polyPath(e.points, e.close);
  const w = e.width ?? 5;
  const stroke = e.dashed ? {strokeDasharray: '14 11', opacity: clamp01(p * 1.3)} : drawn(p);
  return (
    <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={BOARD.w} height={BOARD.h}>
      {e.fill ? <path d={d} fill={color} fillOpacity={0.12 * part(p, 0.9, 1)} stroke="none" /> : null}
      <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...stroke} />
    </svg>
  );
};

const Bubble: React.FC<{e: Extract<WbElement, {kind: 'bubble'}>; p: number; color: string; widths: number[]}> = ({e, p, color, widths}) => {
  const size = e.size ?? SIZE.bubble;
  const lines = textLines(e.text);
  const th = lines.length * size * LINE_HEIGHT;
  const y0 = e.y + (e.h - th) / 2;
  const tail = e.tail ?? 'left';
  const tx = tail === 'left' ? e.x : tail === 'right' ? e.x + e.w : e.x + e.w * 0.3;
  const ty = tail === 'bottom' ? e.y + e.h : tail === 'top' ? e.y : e.y + e.h * 0.55;
  const tailD = tail === 'left' ? `M${tx},${ty - 16} L${tx - 30},${ty + 8} L${tx},${ty + 18}`
    : tail === 'right' ? `M${tx},${ty - 16} L${tx + 30},${ty + 8} L${tx},${ty + 18}`
    : tail === 'bottom' ? `M${tx - 16},${ty} L${tx - 6},${ty + 28} L${tx + 18},${ty}`
    : `M${tx - 16},${ty} L${tx - 6},${ty - 28} L${tx + 18},${ty}`;
  return (
    <>
      <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={BOARD.w} height={BOARD.h}>
        <rect x={e.x} y={e.y} width={e.w} height={e.h} rx={24} fill={PAPER.card} fillOpacity={clamp01(p * 3)} stroke={color} strokeWidth={4} {...drawn(part(p, 0, 0.38))} />
        {p > 0.38 ? <path d={tailD} fill={PAPER.card} stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" {...drawn(part(p, 0.38, 0.48))} /> : null}
      </svg>
      <Lines lines={lines} widths={widths} size={size} color={color} p={part(p, 0.48, 1)} x={(lw) => e.x + e.w / 2 - lw / 2} y={y0} shares={lineShares(lines)} />
    </>
  );
};

/** A mark's colour on a dark chart card: the dark reels' gold stays gold on the chart; the markers map to themselves. */
const markColor = (a?: string): string => (a === 'red' || a === 'down' ? PAPER.red : a === 'green' || a === 'up' ? PAPER.green : a === 'white' ? '#FFFFFF' : '#F3C019');

const PhotoMark: React.FC<{a: ImageAnnotation; w: number; h: number; p: number}> = ({a, w, h, p}) => {
  const c = markColor(a.accent);
  const X = (f: number) => f * w, Y = (f: number) => f * h;
  const plate = (x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'start') => {
    const tw = text.length * 18 * 0.6 + 14;
    const px = anchor === 'end' ? x - tw : anchor === 'middle' ? x - tw / 2 : x;
    return (
      <g opacity={part(p, 0.6, 1)}>
        <rect x={px} y={y - 23} width={tw} height={28} rx={5} fill="#04060A" fillOpacity={0.84} stroke={c} strokeOpacity={0.5} strokeWidth={1.2} />
        <text x={px + 7} y={y - 3} fontFamily={FONTS.mono} fontWeight={700} fontSize={18} fill={c}>{text}</text>
      </g>
    );
  };
  switch (a.kind) {
    case 'hline': return <g><line x1={0} y1={Y(a.y)} x2={w} y2={Y(a.y)} stroke={c} strokeWidth={2.2} {...drawn(p)} />{a.label ? plate(a.labelSide === 'left' ? 8 : w - 8, Y(a.y) - 6, a.label, a.labelSide === 'left' ? 'start' : 'end') : null}</g>;
    case 'vline': return <g><line x1={X(a.x)} y1={0} x2={X(a.x)} y2={h} stroke={c} strokeWidth={2} strokeDasharray="6 5" opacity={p} />{a.label ? plate(X(a.x) + 6, 26, a.label) : null}</g>;
    case 'circle': { const r = a.r * Math.min(w, h); return <g><circle cx={X(a.x)} cy={Y(a.y)} r={r} fill="none" stroke={c} strokeWidth={2.6} transform={`rotate(-90 ${X(a.x)} ${Y(a.y)})`} {...drawn(p)} />{a.label ? plate(X(a.x) + r + 6, Y(a.y) + 6, a.label) : null}</g>; }
    case 'box': return <g><rect x={X(a.x)} y={Y(a.y)} width={a.w * w} height={a.h * h} rx={6} fill={c} fillOpacity={0.08 * p} stroke={c} strokeWidth={2.2} {...drawn(p)} />{a.label ? plate(X(a.x), Y(a.y) - 6, a.label) : null}</g>;
    case 'arrow': case 'line': {
      const [x1, y1] = [X(a.from[0]), Y(a.from[1])], [x2, y2] = [X(a.to[0]), Y(a.to[1])];
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const ex = x1 + (x2 - x1) * p, ey = y1 + (y2 - y1) * p;
      return <g><line x1={x1} y1={y1} x2={ex} y2={ey} stroke={c} strokeWidth={a.kind === 'arrow' ? 3 : 2.2} strokeLinecap="round" strokeDasharray={a.kind === 'line' && a.dashed ? '8 6' : undefined} />{a.kind === 'arrow' ? <path d={`M${ex},${ey} L${ex - 13 * Math.cos(ang - 0.45)},${ey - 13 * Math.sin(ang - 0.45)} L${ex - 13 * Math.cos(ang + 0.45)},${ey - 13 * Math.sin(ang + 0.45)} Z`} fill={c} opacity={p} /> : null}{a.label ? plate(x2 + 6, y2 - 6, a.label) : null}</g>;
    }
    case 'label': return plate(X(a.x), Y(a.y), a.text, a.anchor ?? 'start');
    default: return null;
  }
};

const Photo: React.FC<{e: Extract<WbElement, {kind: 'photo'}>; p: number}> = ({e, p}) => {
  const u = easeOut(part(p, 0, 0.45));
  if (u <= 0) return null;
  const crop = e.crop ?? {x: 0, y: 0, w: 1, h: 1};
  const fw = e.w / crop.w, fh = e.h / crop.h;
  const marks = (e.annotations ?? []) as ImageAnnotation[];
  const n = Math.max(1, marks.length);
  // the paper card grows under the photo to hold its handwritten caption, polaroid style (src/lib/boardSchedule.ts boxOf)
  const capH = e.caption ? Math.round(PHOTO_CAPTION * 1.15) + 2 : 0;
  return (
    <div style={{position: 'absolute', left: e.x - 12, top: e.y - 12, width: e.w + 24, height: e.h + 24 + capH, opacity: u, transform: `translateY(${(1 - u) * 24}px) rotate(${e.rot ?? -1}deg)`}}>
      <div style={{position: 'absolute', inset: 0, backgroundColor: PAPER.card, border: `2px solid ${PAPER.ink}`, borderRadius: 6, boxShadow: `6px 8px 0 ${PAPER.shadow}`}} />
      <div style={{position: 'absolute', left: 12, top: 12, width: e.w, height: e.h, overflow: 'hidden', backgroundColor: '#131722'}}>
        <Img src={staticFile(e.src)} style={{position: 'absolute', left: -crop.x * fw, top: -crop.y * fh, width: fw, height: fh, maxWidth: 'none'}} />
        {(e.masks ?? []).map((m, k) => (
          <div key={k} style={{position: 'absolute', left: (m.x - crop.x) * fw, top: (m.y - crop.y) * fh, width: m.w * fw, height: m.h * fh, backgroundColor: '#131722'}} />
        ))}
        {marks.length ? (
          <svg width={e.w} height={e.h} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
            {marks.map((a, k) => <PhotoMark key={k} a={a} w={e.w} h={e.h} p={part(p, 0.5 + (0.5 * k) / n, 0.5 + (0.5 * (k + 1)) / n)} />)}
          </svg>
        ) : null}
      </div>
      {e.caption ? (
        <div style={{position: 'absolute', left: 12, top: e.h + 16, width: e.w, fontFamily: HAND_FONT, fontSize: PHOTO_CAPTION, lineHeight: 1.15, color: PAPER.grey, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{e.caption}</div>
      ) : null}
      <div style={{position: 'absolute', left: (e.w + 24) / 2 - 60, top: -12, width: 120, height: 26, backgroundColor: 'rgba(255, 226, 140, 0.8)', transform: 'rotate(-3deg)', boxShadow: '0 1px 2px rgba(0,0,0,0.12)'}} />
    </div>
  );
};

/**
 * The whiteboard panel of the trading-system chain's paper edition (user 2026-10-15: "white-board style"): a board of
 * handwritten elements — headings, words, Tabler icons, Open Peeps characters, stamps, frames, arrows, free price paths,
 * speech bubbles and pinned FireAnt photos — drawn one after another by one hand on the beats the narration reaches, the
 * way the whiteboard Introduction of ../vox-video-economics draws its boards (srt-whiteboard-animation's hand over
 * build_boards.py's boards; hand mechanics after hybrid-intro/build_hybrid.py). Timing and geometry are
 * src/lib/boardSchedule.ts, which the lint and the review page share. The whole board pushes in slowly so no frame holds
 * still once the hand rests (vox-director's 3–5 s rule).
 */
export const Whiteboard: React.FC<Props> = ({elements, beatIndex, beatStarts}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = frame / fps;
  const beatsKey = beatStarts.join(',');
  const beatsAt = useMemo(() => beatStarts.map((f) => f / fps), [beatsKey, fps]);
  const duration = durationInFrames / fps;
  const sched = useMemo(() => schedule(elements, beatsAt, duration), [elements, beatsAt, duration]);
  const widths = useMemo(
    () => elements.map((e) => (e.kind === 'heading' || e.kind === 'text' || e.kind === 'bubble'
      ? textLines(e.text).map((l) => measureLine(l, e.size ?? (e.kind === 'heading' ? SIZE.heading : e.kind === 'text' ? SIZE.text : SIZE.bubble)))
      : [])),
    [elements],
  );
  const paths = useMemo(() => elements.map((e, i) => (handDraws(e) ? penPath(e, {widths: widths[i]}) : null)), [elements, widths]);
  const byIndex = new Map<number, Item>(sched.items.map((it) => [it.i, it]));
  // a character redrawn on the same spot (a change of emotion): the old drawing goes once the new one is fully drawn
  const swapOf = useMemo(() => elements.map((e, i) => elements.findIndex((f, j) => j > i && isEmotionChange(e, f))), [elements]);
  const hand = handAt(sched.items, t, paths);
  const push = 1 + 0.025 * Math.min(1, frame / Math.max(1, durationInFrames - 1));
  // the board scales about (50 %, 45 %) as it pushes in; the pen tip follows the same map so it stays on the ink
  const ox = BOARD.x + BOARD.w * 0.5, oy = BOARD.y + BOARD.h * 0.45;
  const tip = hand ? {x: ox + (hand.x - ox) * push, y: oy + (hand.y - oy) * push} : null;

  return (
    <>
      <div style={{position: 'absolute', left: BOARD.x, top: BOARD.y, width: BOARD.w, height: BOARD.h, transform: `scale(${push})`, transformOrigin: '50% 45%'}}>
        {elements.map((e, i) => {
          const at = e.at ?? 0;
          if (at > beatIndex) return null;
          const it = byIndex.get(i);
          const p = it ? progressOf(it, t) : 1;
          if (p <= 0) return null;
          const j = swapOf[i];
          if (j >= 0 && (elements[j].at ?? 0) <= beatIndex) {
            const later = byIndex.get(j);
            if (!later || progressOf(later, t) >= 1) return null;
          }
          let opacity = 1;
          if (e.until != null && beatIndex > e.until) {
            const since = frame - (beatStarts[e.until + 1] ?? frame);
            opacity = Math.max(0, 1 - since / 10);
            if (opacity <= 0) return null;
          }
          const color = paperColor(e.color as PaperColor | undefined);
          let node: React.ReactNode = null;
          switch (e.kind) {
            case 'heading': node = <Heading e={e} p={p} color={color} widths={widths[i]} />; break;
            case 'text': node = <Text e={e} p={p} color={color} widths={widths[i]} />; break;
            case 'icon': node = <Icon e={e} p={p} color={color} />; break;
            case 'char': node = <Char e={e} p={p} />; break;
            case 'stamp': node = <Stamp e={e} p={p} color={paperColor((e.color as PaperColor | undefined) ?? 'red')} />; break;
            case 'box': node = <Box e={e} p={p} color={color} />; break;
            case 'arrow': node = <Arrow e={e} p={p} color={color} />; break;
            case 'path': node = <Path e={e} p={p} color={color} />; break;
            case 'bubble': node = <Bubble e={e} p={p} color={color} widths={widths[i]} />; break;
            case 'photo': node = <Photo e={e} p={p} />; break;
          }
          return <div key={e.id ?? i} style={{position: 'absolute', left: 0, top: 0, opacity}}>{node}</div>;
        })}
      </div>
      {hand && tip ? (
        <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, pointerEvents: 'none', zIndex: 60, overflow: 'hidden'}}>
          <Img
            src={staticFile(HAND.src)}
            style={{
              position: 'absolute',
              left: tip.x - TIP_X,
              top: tip.y - TIP_Y,
              width: HAND_W,
              height: HAND.height,
              filter: 'drop-shadow(5px 9px 7px rgba(28, 28, 30, 0.22))',
              transform: hand.drawing ? undefined : 'translateY(6px)',
            }}
          />
        </div>
      ) : null}
    </>
  );
};
