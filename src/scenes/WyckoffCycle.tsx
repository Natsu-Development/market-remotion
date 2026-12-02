import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {easeOut, pop, ramp} from '../lib/anim';
import {sansWidth} from '../lib/textWidth';
import type {Visual, WyckoffNow, WyckoffPart} from '../types';

/**
 * The whole Wyckoff cycle as one schematic price path (stock-video TA, 2026-12-02 — user: "the chart must have overview
 * about the wickoff all phase, in-present it on what phase"): Tích lũy (accumulation, phases A–E: PS SC AR ST Spring Test
 * SOS LPS BU) → Tăng giá (markup, with a re-accumulation step) → Phân phối (distribution, A–E: PSY BC AR ST UT UTAD SOW
 * LPSY) → Giảm giá (markdown, with a redistribution step). Creek and ice are the dashed range lines. Beat 0 draws the path
 * and every event pops in as the line reaches it; each `now` entry lights a pulsing marker on its beat where that
 * timeframe sits, with its plate (tfLabel over label) in free space and a thin leader. No prices: a schematic, the same
 * for every stock. Every word is ≥ 26 px — it has to read on a phone.
 */

const BOX = LAYOUT.imagePanel;
const W = BOX.width;
const H = BOX.height;
const TYPE = 26;
const TITLE_Y = 42;
const PART_Y = 88;
const RULE_Y = 98;
const COL_TOP = 106;
const COL_BOTTOM = 704;
const LETTER_Y = 692;
const CAPTION_Y = 740;
const HALO = 'rgba(4, 6, 10, 0.92)';
const DIMMED = 0.24;

type Phase = 'A' | 'B' | 'C' | 'D' | 'E';
type PartSpec = {part: WyckoffPart; name: string; x0: number; x1: number; hue: string; line: string; phases?: {p: Phase; x0: number; x1: number}[]};

const PARTS: PartSpec[] = [
  {
    part: 'accumulation', name: 'TÍCH LŨY', x0: 24, x1: 420, hue: COLORS.up, line: 'rgba(255,255,255,0.88)',
    phases: [{p: 'A', x0: 24, x1: 176}, {p: 'B', x0: 176, x1: 220}, {p: 'C', x0: 220, x1: 290}, {p: 'D', x0: 290, x1: 350}, {p: 'E', x0: 350, x1: 420}],
  },
  {part: 'markup', name: 'TĂNG GIÁ', x0: 420, x1: 540, hue: COLORS.up, line: COLORS.up},
  {
    part: 'distribution', name: 'PHÂN PHỐI', x0: 540, x1: 872, hue: COLORS.down, line: 'rgba(255,255,255,0.88)',
    phases: [{p: 'A', x0: 540, x1: 670}, {p: 'B', x0: 670, x1: 734}, {p: 'C', x0: 734, x1: 776}, {p: 'D', x0: 776, x1: 838}, {p: 'E', x0: 838, x1: 872}],
  },
  {part: 'markdown', name: 'GIẢM GIÁ', x0: 872, x1: 976, hue: COLORS.down, line: COLORS.down},
];

/** One vertex of the schematic; `ev` names an event, `lab` = [x, baseline, anchor] of its word. */
type V = {x: number; y: number; ev?: string; lab?: [number, number, 'start' | 'middle' | 'end']};

/** x only ever grows along the path, so y(x) is a function — markers find their height on it. */
const PATH: V[] = [
  // the tail of the previous markdown
  {x: 24, y: 372},
  // accumulation · A
  {x: 52, y: 540, ev: 'PS', lab: [52, 580, 'middle']},
  {x: 68, y: 506},
  {x: 94, y: 596, ev: 'SC', lab: [94, 636, 'middle']},
  {x: 128, y: 470, ev: 'AR', lab: [128, 450, 'middle']},
  {x: 160, y: 582, ev: 'ST', lab: [160, 622, 'middle']},
  // B
  {x: 188, y: 488},
  {x: 212, y: 570},
  // C
  {x: 228, y: 524},
  {x: 244, y: 616, ev: 'Spring', lab: [244, 658, 'middle']},
  {x: 258, y: 546},
  {x: 272, y: 590, ev: 'Test', lab: [284, 600, 'start']},
  // D
  {x: 306, y: 462, ev: 'SOS', lab: [306, 442, 'middle']},
  {x: 334, y: 522, ev: 'LPS', lab: [334, 562, 'middle']},
  // E: the jump across the creek, the back-up to it
  {x: 360, y: 438},
  {x: 382, y: 476, ev: 'BU', lab: [382, 518, 'middle']},
  {x: 420, y: 418},
  // markup, with a re-accumulation step
  {x: 452, y: 350},
  {x: 464, y: 372},
  {x: 476, y: 348},
  {x: 488, y: 370},
  {x: 540, y: 254},
  // distribution · A
  {x: 550, y: 236, ev: 'PSY', lab: [548, 216, 'middle']},
  {x: 564, y: 266},
  {x: 592, y: 172, ev: 'BC', lab: [592, 152, 'middle']},
  {x: 624, y: 290, ev: 'AR', lab: [624, 330, 'middle']},
  {x: 656, y: 188, ev: 'ST', lab: [656, 168, 'middle']},
  // B
  {x: 682, y: 282},
  {x: 706, y: 164, ev: 'UT', lab: [706, 144, 'middle']},
  {x: 728, y: 272},
  // C
  {x: 756, y: 150, ev: 'UTAD', lab: [766, 130, 'middle']},
  // D
  {x: 792, y: 322, ev: 'SOW', lab: [780, 342, 'end']},
  {x: 824, y: 240, ev: 'LPSY', lab: [826, 220, 'middle']},
  // E: the break under the ice
  {x: 852, y: 338},
  {x: 872, y: 372},
  // markdown, with a redistribution step
  {x: 900, y: 444},
  {x: 910, y: 428},
  {x: 920, y: 452},
  {x: 930, y: 434},
  {x: 940, y: 458},
  {x: 976, y: 596},
];

/** The range lines: [x0, x1, y]. Creek = the accumulation's resistance (AR high), ice = the distribution's support (AR low). */
const LINES = {
  support: [94, 350, 596],
  creek: [128, 360, 470],
  resistance: [592, 776, 172],
  ice: [624, 852, 290],
} as const;
const LINE_WORDS: {text: string; x: number; y: number; part: WyckoffPart}[] = [
  {text: 'Creek', x: 232, y: 460, part: 'accumulation'},
  {text: 'Ice', x: 680, y: 318, part: 'distribution'},
];

const yAt = (x: number) => {
  for (let k = 1; k < PATH.length; k++) {
    const a = PATH[k - 1], b = PATH[k];
    if (x <= b.x) return a.y + ((x - a.x) / Math.max(1e-6, b.x - a.x)) * (b.y - a.y);
  }
  return PATH[PATH.length - 1].y;
};
const ev = (name: string, after = 0) => {
  const v = PATH.find((p) => p.ev === name && p.x >= after);
  return v ? {x: v.x, y: v.y} : {x: after, y: yAt(after)};
};

/** Where a timeframe's marker sits on the schematic. */
const anchorOf = (n: WyckoffNow): {x: number; y: number} | null => {
  const at = (x: number) => ({x, y: yAt(x)});
  switch (n.schematic) {
    case 'accumulation':
      return n.phase === 'A' ? ev('SC') : n.phase === 'C' ? ev('Spring') : n.phase === 'D' ? ev('LPS') : n.phase === 'E' ? ev('BU') : at(200);
    case 're-accumulation':
      return at(470);
    case 'markup':
      return at(514);
    case 'distribution':
      return n.phase === 'A' ? ev('BC') : n.phase === 'C' ? ev('UTAD') : n.phase === 'D' ? ev('LPSY') : n.phase === 'E' ? {x: 852, y: 338} : ev('UT');
    case 'redistribution':
      return at(920);
    case 'markdown':
      return at(958);
    default:
      return null;
  }
};
/** Free space for a marker's plate: above the accumulation (upper left) or under the distribution (lower right). */
const zoneOf = (n: WyckoffNow): 'ul' | 'lr' =>
  n.schematic === 'distribution' || n.schematic === 'redistribution' || n.schematic === 'markdown' ? 'lr' : 'ul';
const ZONES = {ul: {x: 62, y: 140}, lr: {x: 548, y: 386}} as const;
const PLATE_PAD = 14;
const PLATE_LINE = 32;
const PLATE_H = PLATE_PAD * 2 + PLATE_LINE * 2 - 6;
const PLATE_GAP = 10;

type Props = Extract<Visual, {type: 'wyckoff'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

export const WyckoffCycle: React.FC<Props> = ({caption, title, now, emphasis = [], beatIndex, beatFrame, beatStarts}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Beat 0 draws the path: done before beat 1 starts (its still is taken 8 frames before), ~3 s on a long beat.
  const drawFrom = 6;
  // A one-beat scene has its still 1.5 s in (review-page): the path is drawn by then.
  const drawTo = beatStarts.length > 1 ? Math.max(drawFrom + 36, Math.min(drawFrom + 100, beatStarts[1] - 14)) : drawFrom + 34;
  const cum: number[] = [0];
  for (let k = 1; k < PATH.length; k++) cum.push(cum[k - 1] + Math.hypot(PATH[k].x - PATH[k - 1].x, PATH[k].y - PATH[k - 1].y));
  const total = cum[cum.length - 1];
  const shown = total * ramp(frame, drawFrom, drawTo, (t) => t);
  const lenAtX = (x: number) => {
    const k = PATH.findIndex((p) => p.x >= x);
    return k <= 0 ? 0 : cum[k - 1] + (cum[k] - cum[k - 1]) * ((x - PATH[k - 1].x) / Math.max(1e-6, PATH[k].x - PATH[k - 1].x));
  };
  const reached = (len: number, over = 40) => Math.max(0, Math.min(1, (shown - len) / over + (shown >= total - 0.5 ? 1 : 0)));
  const tipX = (() => {
    const k = cum.findIndex((c) => c >= shown);
    if (k <= 0) return k === 0 ? PATH[0].x : PATH[PATH.length - 1].x;
    return PATH[k - 1].x + ((shown - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1])) * (PATH[k].x - PATH[k - 1].x);
  })();

  // Emphasis: the part lit on this beat; the others dim.
  const lit = [...emphasis].filter((e) => e.beat <= beatIndex && (e.until == null || beatIndex <= e.until)).pop() ?? null;
  const litIn = lit ? (lit.beat === beatIndex ? ramp(beatFrame, 0, 14, easeOut) : 1) : 0;
  const partAlpha = (p: WyckoffPart) => (lit && lit.part !== p ? 1 - (1 - DIMMED) * litIn : 1);
  const partOfX = (x: number) => PARTS.find((p) => x >= p.x0 && x <= p.x1)?.part ?? 'markdown';

  // Markers: one per entry — two timeframes in the same phase share the spot, and both plates lead to it. Plates stack per
  // zone, top-down by marker height.
  const placed = now.map((n, i) => ({n, i, a: anchorOf(n)}));
  const plateW = (n: WyckoffNow) => Math.ceil(Math.max(sansWidth(n.tfLabel, TYPE, 700), sansWidth(n.label, TYPE, 700))) + PLATE_PAD * 2;
  const plates = new Map<number, {x: number; y: number; w: number; h: number}>();
  for (const zone of ['ul', 'lr'] as const) {
    const inZone = placed.filter((m) => zoneOf(m.n) === zone).sort((p, q) => (p.a?.y ?? 0) - (q.a?.y ?? 0) || p.i - q.i);
    // One width per zone: the right edges line up, so a leader from a lower plate clears the plate above it.
    const w = Math.max(0, ...inZone.map((m) => plateW(m.n)));
    inZone.forEach((m, k) => {
      const x = Math.min(ZONES[zone].x, W - 16 - w);
      plates.set(m.i, {x, y: ZONES[zone].y + k * (PLATE_H + PLATE_GAP), w, h: PLATE_H});
    });
  }
  const appear = (beat: number) => {
    if (beatIndex < beat) return -1;
    const since = beat === 0 ? frame - drawTo - 6 : beatIndex === beat ? beatFrame : 999;
    return since;
  };

  const halo = {stroke: HALO, strokeWidth: 7, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const};

  return (
    <Panel tint="rgba(2, 4, 8, 0.55)" box={BOX}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {title ? (
          <text x={26} y={TITLE_Y} fontFamily={FONTS.mono} fontSize={22} fill="rgba(255,255,255,0.6)" letterSpacing={1.4}>
            {title}
          </text>
        ) : null}

        {/* Parts: phase columns, the part's name and its colour rule, phase letters at the foot. */}
        {PARTS.map((p) => {
          const inAt = reached(lenAtX(p.x0), 70);
          const a = partAlpha(p.part) * inAt;
          const nameX = p.part === 'accumulation' ? p.x0 + 4 : p.part === 'markdown' ? p.x1 : (p.x0 + p.x1) / 2;
          const anchor = p.part === 'accumulation' ? 'start' : p.part === 'markdown' ? 'end' : 'middle';
          return (
            <g key={p.part} opacity={a}>
              {(p.phases ?? [{p: null, x0: p.x0, x1: p.x1}]).map((c, k) => (
                <rect key={k} x={c.x0} y={COL_TOP} width={c.x1 - c.x0} height={COL_BOTTOM - COL_TOP} fill={p.hue} fillOpacity={p.phases ? (k % 2 ? 0.075 : 0.035) : 0.02} opacity={reached(lenAtX(c.x0), 40)} />
              ))}
              {(p.phases ?? []).map((c) => (
                <text key={c.p} x={(c.x0 + c.x1) / 2} y={LETTER_Y} textAnchor="middle" fontFamily={FONTS.text} fontWeight={800} fontSize={TYPE} fill="rgba(255,255,255,0.62)" opacity={reached(lenAtX(c.x0), 40)}>
                  {c.p}
                </text>
              ))}
              <rect x={p.x0 + 4} y={RULE_Y} width={p.x1 - p.x0 - 8} height={4} rx={2} fill={p.hue} opacity={0.9} />
              <text x={nameX} y={PART_Y} textAnchor={anchor} fontFamily={FONTS.text} fontWeight={800} fontSize={TYPE} letterSpacing={1.2} fill={COLORS.white}>
                {p.name}
              </text>
            </g>
          );
        })}

        {/* Range lines: support/resistance faint, creek/ice brighter and named. */}
        {(Object.entries(LINES) as [keyof typeof LINES, readonly [number, number, number]][]).map(([k, [x0, x1, y]]) => {
          const main = k === 'creek' || k === 'ice';
          const x2 = Math.min(x1, tipX);
          return (
            <line key={k} x1={x0} x2={Math.max(x0, x2)} y1={y} y2={y} opacity={partAlpha(partOfX(x0)) * (x2 > x0 ? 1 : 0)}
              stroke={main ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.26)'} strokeWidth={main ? 2.2 : 1.6} strokeDasharray={main ? '9 7' : '5 7'} />
          );
        })}

        {/* The path, one stroke per part so a part can dim; drawn as the reveal reaches it. */}
        {PARTS.map((p) => {
          const idx = PATH.map((v, k) => k).filter((k) => PATH[k].x >= p.x0 && PATH[k].x <= p.x1);
          if (idx.length < 2) return null;
          const k0 = idx[0], k1 = idx[idx.length - 1];
          const len = cum[k1] - cum[k0];
          const vis = Math.max(0, Math.min(len, shown - cum[k0]));
          const d = idx.map((k, j) => `${j === 0 ? 'M' : 'L'}${PATH[k].x},${PATH[k].y}`).join(' ');
          return (
            <path key={p.part} d={d} fill="none" stroke={p.line} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round"
              strokeDasharray={`${len} ${len + 2}`} strokeDashoffset={len - vis} opacity={partAlpha(p.part) * (vis > 0 ? 1 : 0)} />
          );
        })}
        {LINE_WORDS.map((w) => {
          const a = reached(lenAtX(w.x), 40) * partAlpha(w.part);
          return (
            <text key={w.text} x={w.x} y={w.y} textAnchor="middle" fontFamily={FONTS.text} fontWeight={600} fontStyle="italic" fontSize={TYPE} fill="rgba(255,255,255,0.66)" opacity={a} {...halo}>
              {w.text}
            </text>
          );
        })}

        {/* Leaders under the words; the words wear a halo, so a leader passing behind one stays readable. */}
        {placed.map((m) => {
          const pl = plates.get(m.i);
          const since = appear(m.n.beat);
          if (!m.a || !pl || since < 0) return null;
          // From the side that faces the marker, never a corner: a marker to the right leaves from the right edge.
          const side = m.a.x > pl.x + pl.w - 24 ? 'right' : m.a.x < pl.x + 24 ? 'left' : m.a.y < pl.y ? 'top' : 'bottom';
          const px = side === 'right' ? pl.x + pl.w : side === 'left' ? pl.x : Math.max(pl.x + 16, Math.min(pl.x + pl.w - 16, m.a.x));
          const py = side === 'top' ? pl.y : side === 'bottom' ? pl.y + pl.h : Math.max(pl.y + 14, Math.min(pl.y + pl.h - 14, m.a.y));
          const len = Math.hypot(m.a.x - px, m.a.y - py);
          const ux = (px - m.a.x) / Math.max(1, len), uy = (py - m.a.y) / Math.max(1, len);
          const ex = m.a.x + ux * 15, ey = m.a.y + uy * 15;
          // The plate lands first (0–14 frames), then its leader runs from it to the marker.
          const draw = ramp(since, 6, 20, easeOut);
          return (
            <line key={`lead-${m.i}`} x1={px} y1={py} x2={px + (ex - px) * draw} y2={py + (ey - py) * draw} stroke={COLORS.gold} strokeWidth={2} strokeOpacity={0.85} strokeLinecap="round" />
          );
        })}

        {/* Events: a dot on the path and its abbreviation, popping in as the line reaches them. */}
        {PATH.map((v, k) => {
          if (!v.ev || !v.lab) return null;
          const s = reached(cum[k], 36);
          if (s <= 0) return null;
          const part = partOfX(v.x);
          const hue = PARTS.find((p) => p.part === part)!.hue;
          const a = partAlpha(part);
          const sc = 0.6 + 0.4 * s;
          return (
            <g key={`ev-${k}`} opacity={a * Math.min(1, s * 1.4)}>
              <circle cx={v.x} cy={v.y} r={6.5 * sc} fill={hue} stroke={COLORS.plot} strokeWidth={2} />
              <text x={v.lab[0]} y={v.lab[1]} textAnchor={v.lab[2]} fontFamily={FONTS.text} fontWeight={700} fontSize={TYPE} fill={COLORS.white} {...halo}>
                {v.ev}
              </text>
            </g>
          );
        })}

        {/* The stock: a pulsing gold marker per timeframe and its plate. */}
        {placed.map((m) => {
          const since = appear(m.n.beat);
          if (since < 0) return null;
          const pl = plates.get(m.i);
          const s = pop(since, fps, 0);
          const plateIn = ramp(since, 0, 14, easeOut);
          const cycle = ((Math.max(0, since) % 42) / 42);
          return (
            <g key={`now-${m.i}`}>
              {m.a ? (
                <g>
                  <circle cx={m.a.x} cy={m.a.y} r={13 + 20 * cycle} fill="none" stroke={COLORS.gold} strokeWidth={2.5} opacity={(1 - cycle) * 0.75 * Math.min(1, s)} />
                  <circle cx={m.a.x} cy={m.a.y} r={15 * s} fill="rgba(243, 192, 25, 0.18)" stroke={COLORS.gold} strokeWidth={3} />
                  <circle cx={m.a.x} cy={m.a.y} r={7 * s} fill={COLORS.gold} />
                </g>
              ) : null}
              {pl ? (
                <g opacity={plateIn} transform={`translate(0 ${(1 - plateIn) * 10})`}>
                  <rect x={pl.x} y={pl.y} width={pl.w} height={pl.h} rx={10} fill={COLORS.plot} fillOpacity={0.92} stroke={COLORS.gold} strokeOpacity={0.7} strokeWidth={1.6} />
                  <text x={pl.x + PLATE_PAD} y={pl.y + PLATE_PAD + 22} fontFamily={FONTS.text} fontWeight={700} fontSize={TYPE} fill={COLORS.gold}>
                    {m.n.tfLabel}
                  </text>
                  <text x={pl.x + PLATE_PAD} y={pl.y + PLATE_PAD + 22 + PLATE_LINE} fontFamily={FONTS.text} fontWeight={700} fontSize={TYPE} fill={COLORS.white}>
                    {m.n.label}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}

        {caption ? (
          <text x={W / 2} y={CAPTION_Y} textAnchor="middle" fontFamily={FONTS.mono} fontSize={18} fill={COLORS.inkMuted} letterSpacing={1.2}>
            {caption}
          </text>
        ) : null}
      </svg>
    </Panel>
  );
};
