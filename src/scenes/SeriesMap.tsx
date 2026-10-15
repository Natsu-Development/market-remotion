import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {Panel} from '../layout/Panel';
import {FONTS} from '../fonts';
import {COLORS, LAYOUT} from '../theme';
import {HAND_FONT, PAPER, usePaper} from '../paper';
import {enter, ramp} from '../lib/anim';
import {DRIFT} from '../lib/photoLayout';
import type {Visual} from '../types';

type Props = Extract<Visual, {type: 'series'}> & {beatIndex: number; beatFrame: number; beatStarts: number[]};

/** The map takes the photo panel's box, so the intro and the chart of the hook after it share one frame. */
const BOX = LAYOUT.imagePanel;
const W = BOX.width;
const H = BOX.height;
const PAD_X = 44;
/** The header line (what the series is · part n/total), then the rows. */
const HEAD = 86;
const FOOT = 26;
const BADGE = 20;
const SPINE_X = PAD_X + BADGE;
const TEXT_X = SPINE_X + BADGE + 26;
/** The example stock of each part, right-aligned; on beat 1 "Phần trước" / "Tiếp theo" take its place. */
const SYM_W = 170;

/** The map's colours in the dark look and on paper (src/paper.ts): the gold of the dark reels is the red marker on paper. */
const tokens = (paper: boolean) => (paper
  ? {
      header: PAPER.blue, spine: PAPER.hairline, lit: PAPER.red, litRgb: '215, 55, 47', band: 'rgba(255, 216, 74, 0.38)', badgeInk: PAPER.card,
      ink: PAPER.ink, inkSecondary: PAPER.ink, inkMuted: PAPER.grey, faint: PAPER.faint, badgePast: PAPER.card, badgeFuture: PAPER.card,
      tagBg: PAPER.card, tagInk: PAPER.ink, tagBorder: PAPER.ink, fontText: HAND_FONT, fontMono: HAND_FONT, titleCur: 42, titleFirst: 38, title: 33, tagSize: 22, numSize: 24, symSize: 24,
      doneInk: (lit: number) => `rgba(43, 43, 43, ${0.45 + 0.55 * lit})`, nextInk: (t: number) => `rgba(43, 43, 43, ${0.6 + 0.4 * t})`,
    }
  : {
      header: COLORS.muted, spine: COLORS.hairline, lit: COLORS.gold, litRgb: '243, 192, 25', band: 'rgba(243, 192, 25, 0.10)', badgeInk: '#0B1220',
      ink: COLORS.white, inkSecondary: COLORS.inkSecondary, inkMuted: COLORS.inkMuted, faint: COLORS.faint, badgePast: 'rgba(255, 255, 255, 0.10)', badgeFuture: '#0A1220',
      tagBg: 'rgba(255, 255, 255, 0.06)', tagInk: COLORS.inkSecondary, tagBorder: COLORS.inkMuted, fontText: FONTS.text, fontMono: FONTS.mono, titleCur: 38, titleFirst: 35, title: 31, tagSize: 18, numSize: 22, symSize: 21,
      doneInk: (lit: number) => `rgba(255, 255, 255, ${0.55 + 0.4 * lit})`, nextInk: (t: number) => `rgba(255, 255, 255, ${0.5 + 0.35 * t})`,
    });

/**
 * The opening map of a series reel (the trading-system series, user 2026-10-08: "Each part need the introduce of its
 * content … each video not have linked together about the trading-system topic"). Every part is a row on one spine;
 * the parts already told are joined in gold up to the current one, which is lit. On beat 1 the row before carries
 * "Phần trước", the row after "Tiếp theo" with its badge ringed in gold (each in place of that row's stock), and a dashed
 * link runs on to it — the reel says where it sits in the chain while the narration says how it follows the part before.
 * The part number stays in the eyebrow above the panel, so the header only says what the series is. A row with `n: 0` is
 * the series' opener: it heads the spine with a dot for a badge, since it is not a numbered part.
 *
 * `done` draws the finished chain (part 8's recap, round 1 V8): every row lights in turn down the spine, no part is
 * "current", and the row `first` (the market) gets the band and a "Trước hết" tag — the order the chain is used in.
 * The whole map pushes in slowly about the lit row, over the same DRIFT a photo shot drifts for (or the whole scene, when
 * it is longer), so the frame never holds
 * still for the length of the intro (vox-director: a new frame every 3–5 s; the static map held 5–6,5 s, 9/10).
 */
export const SeriesMap: React.FC<Props> = ({title, current, parts, beatStarts, done, first}) => {
  const frame = useCurrentFrame();
  const T = tokens(usePaper());
  const n = parts.length;
  const rowH = (H - HEAD - FOOT) / n;
  const cy = (i: number) => HEAD + rowH * i + rowH / 2;
  const ci = Math.max(0, parts.findIndex((p) => p.n === current));
  const fi = done && first != null ? parts.findIndex((p) => p.n === first) : -1;
  const firstLight = fi >= 0 ? ramp(frame, 20 + n * 3, 36 + n * 3) : 0;
  const b1 = beatStarts.length > 1 ? beatStarts[1] : null;
  const tags = b1 == null ? 0 : ramp(frame, b1 + 2, b1 + 16);
  const link = b1 == null ? 0 : ramp(frame, b1 + 6, b1 + 26);
  const progress = ramp(frame, 10, 34);
  const light = ramp(frame, 16, 32);
  const spineGold = cy(0) + (cy(done ? n - 1 : ci) - cy(0)) * progress;
  const hasNext = !done && ci < n - 1;
  const bandRow = done ? fi : ci;
  const bandLight = done ? firstLight : light;
  // over the whole scene when it outlasts DRIFT: the intros grew to ~15 s with the reorder (11/10) and a push that ended
  // at 10 s left the map still for 4,9 s (ffmpeg freezedetect on p1-timing); inside the scene's Sequence,
  // useVideoConfig().durationInFrames is the scene's length
  const {durationInFrames} = useVideoConfig();
  const push = 1 + 0.035 * Math.min(1, frame / Math.max(DRIFT, durationInFrames));

  return (
    <Panel box={BOX}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: `${W / 2}px ${cy(bandRow >= 0 ? bandRow : ci)}px`}}>
      {/* header: what the series is (the eyebrow right above carries "Phần n/total") */}
      <div
        style={{
          position: 'absolute',
          left: PAD_X,
          right: PAD_X,
          top: 30,
          fontFamily: T.fontMono,
          fontSize: 22,
          letterSpacing: 4,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          color: T.header,
          ...enter(frame, {delay: 2, duration: 16, rise: 8}),
        }}
      >
        {title ?? 'Chuỗi'}
      </div>

      <svg width={W} height={H} style={{position: 'absolute', left: 0, top: 0}}>
        {/* the spine: every part on one line; gold up to the current part */}
        <line x1={SPINE_X} x2={SPINE_X} y1={cy(0)} y2={cy(n - 1)} stroke={T.spine} strokeWidth={3} />
        <line x1={SPINE_X} x2={SPINE_X} y1={cy(0)} y2={spineGold} stroke={T.lit} strokeWidth={4} strokeLinecap="round" />
        {/* beat 1: the link on to the next part */}
        {hasNext && link > 0 ? (
          <line
            x1={SPINE_X}
            x2={SPINE_X}
            y1={cy(ci) + BADGE + 3}
            y2={cy(ci) + BADGE + 3 + (rowH - BADGE * 2 - 6) * link}
            stroke={T.lit}
            strokeWidth={4}
            strokeDasharray="5 6"
          />
        ) : null}
      </svg>

      {/* the current part's band (done: the row that comes first) */}
      {bandRow >= 0 ? (
        <div
          style={{
            position: 'absolute',
            left: PAD_X - 16,
            top: cy(bandRow) - rowH / 2 + 5,
            height: rowH - 10,
            width: (W - 2 * PAD_X + 32) * bandLight,
            borderRadius: 14,
            backgroundColor: T.band,
            border: `1.5px solid rgba(${T.litRgb}, ${0.6 * bandLight})`,
            boxShadow: `0 0 32px rgba(${T.litRgb}, ${0.14 * bandLight})`,
          }}
        />
      ) : null}

      {parts.map((p, i) => {
        const lit = done ? ramp(frame, 10 + i * 3, 22 + i * 3) : 0;
        const past = !done && i < ci;
        const isCur = !done && i === ci;
        const isNext = !done && i === ci + 1;
        const isFirst = i === fi;
        const tag = done ? (isFirst ? 'Trước hết' : null) : i === ci - 1 ? 'Phần trước' : isNext ? 'Tiếp theo' : null;
        const tagOn = done ? firstLight : tags;
        const goldTag = tag === 'Tiếp theo' || tag === 'Trước hết';
        const ring = isNext ? tags : 0;
        const ink = done
          ? T.doneInk(lit)
          : isCur ? T.ink : past ? T.inkSecondary : T.inkMuted;
        return (
          <div
            key={p.n}
            style={{
              position: 'absolute',
              left: 0,
              top: cy(i) - rowH / 2,
              width: W,
              height: rowH,
              ...enter(frame, {delay: 4 + i * 3, duration: 16, rise: 10}),
            }}
          >
            {/* the number, on the spine */}
            <div
              style={{
                position: 'absolute',
                left: SPINE_X - BADGE,
                top: rowH / 2 - BADGE,
                width: BADGE * 2,
                height: BADGE * 2,
                borderRadius: '50%',
                boxSizing: 'border-box',
                backgroundColor: done ? `rgba(${T.litRgb}, ${lit})` : isCur ? T.lit : past ? T.badgePast : T.badgeFuture,
                border: `2.5px solid ${done || isCur || ring > 0.5 ? T.lit : past ? T.inkMuted : T.faint}`,
                boxShadow: isCur || isFirst
                  ? `0 0 20px rgba(${T.litRgb}, ${0.5 * (isFirst ? firstLight : light)})`
                  : ring > 0
                    ? `0 0 16px rgba(${T.litRgb}, ${0.35 * ring})`
                    : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: T.fontMono,
                fontWeight: 700,
                fontSize: T.numSize,
                color: done ? (lit > 0.5 ? T.badgeInk : T.faint) : isCur ? T.badgeInk : past ? T.inkSecondary : ring > 0.5 ? T.lit : T.faint,
              }}
            >
              {p.n === 0 ? (
                <div style={{width: 10, height: 10, borderRadius: '50%', backgroundColor: done ? (lit > 0.5 ? T.badgeInk : T.faint) : past ? T.inkSecondary : T.faint}} />
              ) : (
                p.n
              )}
            </div>
            <div
              style={{
                position: 'absolute',
                left: TEXT_X,
                right: PAD_X + SYM_W + 16,
                top: 0,
                height: rowH,
                display: 'flex',
                alignItems: 'center',
                fontFamily: T.fontText,
                fontWeight: isCur || isFirst ? 800 : past || done ? 600 : 500,
                fontSize: isCur ? T.titleCur : isFirst ? T.titleFirst : T.title,
                color: isNext && tags > 0 ? T.nextInk(tags) : ink,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {p.title}
            </div>
            {/* beat 1: what this row is to the current part */}
            {tag && tagOn > 0 ? (
              <div
                style={{
                  position: 'absolute',
                  right: PAD_X,
                  width: SYM_W,
                  top: rowH / 2 - 18,
                  height: 36,
                  boxSizing: 'border-box',
                  borderRadius: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: T.fontMono,
                  fontWeight: 700,
                  fontSize: T.tagSize,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  whiteSpace: 'nowrap',
                  color: goldTag ? T.badgeInk : T.tagInk,
                  border: `1.5px solid ${goldTag ? T.lit : T.tagBorder}`,
                  backgroundColor: goldTag ? T.lit : T.tagBg,
                  opacity: tagOn,
                  transform: `translateX(${(1 - tagOn) * 14}px)`,
                }}
              >
                {tag}
              </div>
            ) : null}
            {p.symbol ? (
              <div
                style={{
                  position: 'absolute',
                  right: PAD_X,
                  top: 0,
                  height: rowH,
                  width: SYM_W,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  fontFamily: T.fontMono,
                  fontSize: T.symSize,
                  letterSpacing: 2,
                  whiteSpace: 'nowrap',
                  fontWeight: isCur ? 700 : 400,
                  color: isCur ? T.lit : past ? T.inkMuted : T.faint,
                  opacity: tag ? 1 - tagOn : 1,
                }}
              >
                {p.symbol}
              </div>
            ) : null}
          </div>
        );
      })}
      </div>
    </Panel>
  );
};
