import React, {useContext, useMemo} from 'react';
import {AbsoluteFill, Audio, Freeze, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {HAND_FONT, PinnedContext, StyleContext} from '../paper';
import {FONTS} from '../fonts';
import iconSet from '../shared/tabler-icons.json';
import type {Reel as ReelContent, Scene, Visual} from '../types';
import {sceneFrames} from '../Reel';
import {LAYOUT} from '../theme';
import {ImagePanel} from '../scenes/ImagePanel';
import {activeBeatIndex} from '../layout/SceneShell';
import {
  FRAME, INKS, WALL, buildPlan, cameraAt, drawnLength, handAt, viewOrigin,
  type Drawable, type GlyphSet, type Plan, type SceneIn, type Stroke,
} from './plan';
import {viewExtras} from './views';
import {titleOf, voxScenes} from './scenes';
import {mapInk, themeOf, THEMES, type VoxTheme} from './theme';
import {Captions, type WordTimes} from './Captions';
import glyphData from './glyphs.json';
import wordData from './words.json';

/** The vox edition's look (user 2026-10-22: a new template, format and background colour). */
export const VOX = {
  /**
   * The wall is the reference films' recycled sketch paper (measured on natural-test cast_demo: #E4E3D1, a soft mottle
   * and a fine tooth), a seamless tile from scripts/vox/paper.py. User 2026-10-22: the white board "is not suitable".
   */
  bg: '#E4E3D1',
  paper: 'vox/paper-reference.png',
  hand: {src: 'whiteboard/hand.png', nat: [1069, 1472] as const, tip: [106, 60] as const, height: 430},
  brand: {x: 64, y: 1508},
} as const;

const ICONS = iconSet as unknown as Record<string, string[]>;
const G = (glyphData as unknown as {glyphs?: object}).glyphs ? (glyphData as unknown as GlyphSet) : null;
const WORDS = wordData as unknown as WordTimes;

const ThemeCtx = React.createContext<VoxTheme>(THEMES.paper);

const svgPath = (pts: [number, number][]): string => (pts.length ? `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}` : '');
const polyD = (pts: [number, number][], holes?: [number, number][][]): string =>
  [pts, ...(holes ?? [])].map((ring) => `${svgPath(ring)}Z`).join(' ');

/** A stroke drawn up to time t: dash offset = what is still to come. */
const InkStroke: React.FC<{st: Stroke; t: number; color?: string; width?: number; opacity?: number}> = ({st, t, color, width, opacity}) => {
  const th = useContext(ThemeCtx);
  const drawn = drawnLength(st, t);
  if (drawn <= 0) return null;
  const done = drawn >= st.L - 0.01;
  return (
    <path
      d={svgPath(st.pts)}
      fill="none"
      stroke={color ?? mapInk(th, st.color)}
      strokeWidth={width ?? st.w}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity ?? (st.kind === 'marker' ? st.opacity * (th.markerOpacity / 0.9) : st.opacity)}
      {...(done ? {} : {strokeDasharray: `${st.L} ${st.L + 10}`, strokeDashoffset: st.L - drawn})}
    />
  );
};

/** One drawable at time t: tints, marker swipes, lines, filled areas and handwriting, each revealed by its own strokes. */
const DrawableView: React.FC<{d: Drawable; t: number; fadeAt: number | null; idx: number}> = ({d, t, fadeAt, idx}) => {
  const th = useContext(ThemeCtx);
  let opacity = 1;
  if (fadeAt != null && t > fadeAt) opacity = Math.max(0, 1 - (t - fadeAt) / 0.33);
  if (opacity <= 0) return null;
  const started = d.strokes.length ? t >= d.strokes[0].t0 : t >= d.t0;
  if (!started && !d.staticText && !d.image) return null;
  // a character's parts that a later emotion rubbed out are gone from the end of that rub-out on
  const gone = (part?: string) => !!part && !!d.eraseParts?.some((e) => t >= e.at && e.parts.includes(part));
  const visibleStroke = (i: number) => !gone(d.strokes[i].part);
  const visibleFill = (i: number) => !gone(d.fills[i].part);

  const reveals = new Map<string, Stroke[]>();
  d.strokes.forEach((st, i) => {
    if (st.kind !== 'reveal' || !st.target || !visibleStroke(i)) return;
    const k = st.target.glyph != null ? `g${st.target.glyph}` : `f${st.target.fill}`;
    if (!reveals.has(k)) reveals.set(k, []);
    reveals.get(k)!.push(st);
  });
  const maskOf = (k: string): {id: string | null; any: boolean; all: boolean} => {
    const list = reveals.get(k) ?? [];
    if (!list.length) return {id: null, any: false, all: false};
    const any = t >= list[0].t0;
    const all = t >= list[list.length - 1].t1;
    return {id: all ? null : `m${idx}-${k}`, any, all};
  };

  const defs = (
    <defs>
      {[...reveals.entries()].map(([k, list]) => {
        const m = maskOf(k);
        if (!m.id || !m.any) return null;
        return (
          <mask key={k} id={m.id} maskUnits="userSpaceOnUse" x={-10000} y={-10000} width={40000} height={40000}>
            {list.map((st, j) => <InkStroke key={j} st={st} t={t} color="#FFFFFF" opacity={1} />)}
          </mask>
        );
      })}
    </defs>
  );
  const written = d.glyphs.map((g, i) => {
    if (gone(g.part)) return null;
    const m = maskOf(`g${i}`);
    if (!m.any) return null;
    return (
      <text
        key={`g${i}`}
        x={g.x}
        y={g.y}
        fontFamily={HAND_FONT}
        fontSize={g.size}
        fill={mapInk(th, g.color)}
        mask={m.id ? `url(#${m.id})` : undefined}
        transform={g.rot ? `rotate(${((g.rot.a * 180) / Math.PI).toFixed(2)} ${g.rot.cx.toFixed(1)} ${g.rot.cy.toFixed(1)})` : undefined}
        style={{whiteSpace: 'pre'}}
      >
        {g.ch}
      </text>
    );
  });

  if (d.kind === 'char') {
    // a character is painted part by part in its rig's order: each part's colour, then its line, so a sleeve's colour
    // covers the body's line under it and the face sits on the head
    const items: {z: number; o: number; el: React.ReactNode}[] = [];
    d.fills.forEach((f, i) => {
      if (!visibleFill(i)) return;
      const m = maskOf(`f${i}`);
      if (!m.any) return;
      items.push({z: f.z ?? 0, o: 0, el: <path key={`c${i}`} d={polyD(f.pts, f.holes)} fill={f.color} fillOpacity={f.opacity} fillRule="evenodd" stroke="none" mask={m.id ? `url(#${m.id})` : undefined} />});
    });
    d.strokes.forEach((st, i) => {
      if (st.kind !== 'ink' || !visibleStroke(i)) return;
      items.push({z: st.z ?? 0, o: 1, el: <InkStroke key={`s${i}`} st={st} t={t} />});
    });
    items.sort((a, b) => a.z - b.z || a.o - b.o);
    return (
      <g opacity={opacity}>
        {defs}
        {items.map((x) => x.el)}
        {written}
      </g>
    );
  }

  return (
    <g opacity={opacity}>
      {defs}
      {/* tints fade in after the strokes */}
      {d.fills.map((f, i) => (f.tint && t >= d.fillAt ? (
        <path key={`t${i}`} d={polyD(f.pts, f.holes)} fill={mapInk(th, f.color)} fillOpacity={f.opacity * Math.min(1, (t - d.fillAt) / 0.22)} stroke="none" />
      ) : null))}
      {/* marker swipes under everything else */}
      {d.strokes.map((st, i) => (st.kind === 'marker' && visibleStroke(i) ? <InkStroke key={`mk${i}`} st={st} t={t} /> : null))}
      {d.strokes.map((st, i) => (st.kind === 'ink' && visibleStroke(i) ? <InkStroke key={`s${i}`} st={st} t={t} /> : null))}
      {/* areas coloured in by their scribble */}
      {d.fills.map((f, i) => {
        if (f.tint || !visibleFill(i)) return null;
        const m = maskOf(`f${i}`);
        if (!m.any) return null;
        return <path key={`f${i}`} d={polyD(f.pts, f.holes)} fill={mapInk(th, f.color)} fillOpacity={f.opacity} fillRule="evenodd" stroke="none" mask={m.id ? `url(#${m.id})` : undefined} />;
      })}
      {/* handwriting: the real letters, uncovered along their strokes */}
      {written}
    </g>
  );
};

/** Chart-paper grid over the wall (a heavier line every `major` cells), drawn once as an SVG pattern. */
const GridLayer: React.FC<{w: number; h: number; grid: NonNullable<VoxTheme['grid']>}> = ({w, h, grid}) => {
  const M = grid.cell * grid.major;
  return (
    <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0}}>
      <defs>
        <pattern id="vox-grid-minor" width={grid.cell} height={grid.cell} patternUnits="userSpaceOnUse">
          {grid.dots
            ? <circle cx={0.5} cy={0.5} r={grid.width / 2} fill={grid.minor} />
            : <path d={`M ${grid.cell} 0 L 0 0 0 ${grid.cell}`} fill="none" stroke={grid.minor} strokeWidth={grid.width} />}
        </pattern>
        <pattern id="vox-grid" width={M} height={M} patternUnits="userSpaceOnUse">
          <rect width={M} height={M} fill="url(#vox-grid-minor)" />
          {grid.dots
            ? <circle cx={0.5} cy={0.5} r={grid.majorWidth / 2} fill={grid.majorColor} />
            : <path d={`M ${M} 0 L 0 0 0 ${M}`} fill="none" stroke={grid.majorColor} strokeWidth={grid.majorWidth} />}
        </pattern>
      </defs>
      <rect width={w} height={h} fill="url(#vox-grid)" />
    </svg>
  );
};

/** A faint candlestick chart printed across the paper: seeded random walks, one band per view row. */
const CandleWatermark: React.FC<{w: number; h: number; wm: NonNullable<VoxTheme['watermark']>}> = ({w, h, wm}) => {
  const candles = useMemo(() => {
    const out: {x: number; o: number; c: number; hi: number; lo: number}[] = [];
    let seed = 11;
    const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let band = 0; band * 700 < h; band++) {
      let p = band * 700 + 350;
      for (let x = 20; x < w; x += 34) {
        const o = p, c = p + (r() - 0.5) * 70;
        out.push({x, o, c, hi: Math.min(o, c) - r() * 30, lo: Math.max(o, c) + r() * 30});
        p = c + (band * 700 + 350 - c) * 0.04;
      }
    }
    return out;
  }, [w, h]);
  return (
    <svg width={w} height={h} style={{position: 'absolute', left: 0, top: 0}} opacity={wm.opacity}>
      {candles.map((k, i) => {
        const col = k.c < k.o ? wm.up : wm.down;
        return (
          <g key={i}>
            <line x1={k.x + 9} y1={k.hi} x2={k.x + 9} y2={k.lo} stroke={col} strokeWidth={3} />
            <rect x={k.x} y={Math.min(k.o, k.c)} width={18} height={Math.max(3, Math.abs(k.c - k.o))} fill={col} />
          </g>
        );
      })}
    </svg>
  );
};

/** The paper of the wall: one seamless tile repeated, so it moves with the wall as the camera glides. */
const PaperWall: React.FC<{w: number; h: number; color: string; tile: string; size?: number}> = ({w, h, color, tile, size = 512}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, backgroundColor: color, backgroundImage: `url(${staticFile(tile)})`, backgroundRepeat: 'repeat', backgroundSize: `${size}px ${size}px`}} />
);

const LogoCard: React.FC<{im: NonNullable<Drawable['image']>; t: number; t0: number}> = ({im, t, t0}) => {
  const th = useContext(ThemeCtx);
  const u = Math.max(0, Math.min(1, (t - t0) / 0.35));
  if (u <= 0) return null;
  const e = 1 - Math.pow(1 - u, 3);
  return (
    <div style={{position: 'absolute', left: im.x, top: im.y, width: im.w, height: im.h, opacity: e, transform: `translateY(${(1 - e) * 28}px) rotate(${im.rot}deg)`}}>
      <div style={{position: 'absolute', inset: -14, background: th.card, border: `2px solid ${th.cardInk}`, borderRadius: 18, boxShadow: '7px 9px 0 rgba(28,28,30,0.12)'}} />
      <Img src={staticFile(im.src)} style={{position: 'absolute', inset: 0, width: im.w, height: im.h, borderRadius: '50%', objectFit: 'cover'}} />
      <div style={{position: 'absolute', left: im.w / 2 - 70, top: -30, width: 140, height: 30, background: 'rgba(255, 216, 74, 0.75)', transform: 'rotate(-4deg)'}} />
    </div>
  );
};

const StaticText: React.FC<{st: NonNullable<Drawable['staticText']>; opacity: number}> = ({st, opacity}) => {
  const th = useContext(ThemeCtx);
  return (
  <div
    style={{
      position: 'absolute',
      left: st.align === 'center' ? st.x - (st.maxWidth ?? 900) / 2 : st.x,
      top: st.y,
      width: st.align === 'center' ? st.maxWidth ?? 900 : undefined,
      textAlign: st.align ?? 'left',
      fontFamily: st.font === 'mono' ? FONTS.mono : HAND_FONT,
      fontSize: st.size,
      letterSpacing: st.font === 'mono' ? '0.08em' : undefined,
      color: mapInk(th, st.color),
      opacity,
      whiteSpace: 'nowrap',
    }}
  >
    {st.text}
  </div>
  );
};

const Hand: React.FC<{x: number; y: number; lift: number}> = ({x, y, lift}) => {
  const th = useContext(ThemeCtx);
  const k = VOX.hand.height / VOX.hand.nat[1];
  return (
    <Img
      src={staticFile(VOX.hand.src)}
      style={{
        position: 'absolute',
        left: x - VOX.hand.tip[0] * k,
        top: y - VOX.hand.tip[1] * k,
        width: VOX.hand.nat[0] * k,
        height: VOX.hand.height,
        transformOrigin: `${VOX.hand.tip[0] * k}px ${VOX.hand.tip[1] * k}px`,
        transform: `translateY(${(-13 * lift).toFixed(2)}px) scale(${(1 + 0.025 * lift).toFixed(4)}) rotate(${(lift * -1.5).toFixed(2)}deg)`,
        filter: `drop-shadow(6px 10px 8px ${th.handShadow})`,
        zIndex: 60,
      }}
    />
  );
};

const Brand: React.FC<{logo?: string; name: string}> = ({logo, name}) => {
  const th = useContext(ThemeCtx);
  return (
    <div style={{position: 'absolute', left: VOX.brand.x, top: VOX.brand.y, display: 'flex', alignItems: 'center', gap: 14}}>
      <Img src={staticFile(logo ?? 'logo/chung-vit.png')} style={{width: 52, height: 52, borderRadius: '50%', border: `2px solid ${mapInk(th, INKS.ink)}`}} />
      <span style={{fontFamily: HAND_FONT, fontSize: 36, color: mapInk(th, INKS.ink)}}>{name}</span>
    </div>
  );
};

/** Where a pinned photo's card sits in its view: its top under the handwritten title (the card is LAYOUT.imagePanel). */
const PHOTO_TOP = 420;

/**
 * A FireAnt photo with its marks and its camera (ImagePanel, the dark reels' photo panel, on paper: a sheet with tape),
 * pinned on the wall in its scene's view (part 1, user 2026-10-23: the chart scenes keep the real photos the numbers come
 * from). It runs inside its scene's Sequence, so its beats count from the scene's start as in every other reel.
 */
const PinnedPhoto: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const beatStarts = scene.beats.map((b) => Math.round(b.at * fps));
  const beatIndex = activeBeatIndex(scene.beats, frame, fps);
  return <ImagePanel {...(scene.visual as Extract<Visual, {type: 'image'}>)} beatIndex={beatIndex} beatFrame={frame - beatStarts[beatIndex]} beatStarts={beatStarts} />;
};

export const planFor = (reel: ReelContent): Plan => {
  const scenes = reel.scenes as unknown as SceneIn[];
  const titles = scenes.map(titleOf);
  const parts = scenes.filter((s) => s.visual.type !== 'outro').length;
  const series = (reel as unknown as {voxLabel?: string}).voxLabel ?? 'MỞ ĐẦU';
  const extras = viewExtras(ICONS);
  let n = 0;
  return buildPlan(voxScenes(scenes, G), {G, icons: ICONS}, (i, scene, origin, g) => {
    if (scene.visual.type !== 'outro') n++;
    const outro = scene.visual as unknown as {brand?: string; line?: string; logo?: string};
    return extras(i, scene, origin, g, {
      label: `${series} · ${n}/${parts}`,
      heading: titles[i],
      disclaimer: reel.disclaimer ?? 'Mọi thông tin chỉ là thông tin tham khảo, không phải khuyến nghị đầu tư.',
      brand: outro.brand ?? (typeof reel.footer === 'string' ? reel.footer : 'Chứng Vịt'),
      logo: outro.logo ?? (reel as unknown as {logo?: string}).logo,
      outroLine: outro.line,
    });
  });
};

/**
 * The vox edition of a whiteboard reel (V0Intro …): the same narration, voice and beats, drawn on ONE wall the camera
 * glides across, every element written or drawn stroke by stroke by a hand that follows the ink, captions with the
 * spoken word marked, and the like / share card at the end.
 */
export const VoxReel: React.FC<{reel: ReelContent}> = ({reel}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const plan = useMemo(() => planFor(reel), [reel]);
  // the background theme (src/vox/theme.ts; scripts/vox/bg-eval.mjs scores them); a reel or a preview may pick another
  const th = themeOf((reel as unknown as {voxTheme?: string}).voxTheme);
  const scenes = reel.scenes as Scene[];
  // whole pixels: a fine grid moved by fractions of a pixel would shimmer as it is resampled
  const camF = cameraAt(plan.sceneStart, plan.duration, t);
  const cam: [number, number] = [Math.round(camF[0]), Math.round(camF[1])];
  const hand = handAt(plan, t);
  let cur = 0;
  while (cur + 1 < plan.sceneStart.length && plan.sceneStart[cur + 1] <= t) cur++;
  const near = new Set([cur - 1, cur, cur + 1]);
  const rows = Math.ceil(scenes.length / 2);
  const wallW = 2 * FRAME.w + WALL.gap;
  const wallH = rows * (FRAME.h + WALL.gap);
  // the beat after `until` ends an element (it fades), in reel seconds
  const fadeAtOf = (d: Drawable): number | null => {
    if (d.until == null) return null;
    const sc = scenes[d.scene];
    const b = sc?.beats[d.until + 1];
    return b ? plan.sceneStart[d.scene] + b.at : null;
  };
  let offset = 0;
  const frames = scenes.map((s) => {
    const from = offset;
    const n = sceneFrames(s, fps);
    offset += n;
    return {from, n};
  });
  const audio = scenes.map((s, i) => (s.audio ? <Sequence key={s.id} from={frames[i].from} durationInFrames={frames[i].n}><Audio src={staticFile(s.audio)} /></Sequence> : null));
  // a photo holds its last frame while the camera glides on to the next view, and shows its first one while the camera
  // glides onto it: it is pinned on the wall before anyone looks (src/paper.ts PinnedContext)
  const hold = Math.ceil((WALL.glide / 2) * fps) + 3;

  return (
    <ThemeCtx.Provider value={th}>
    <AbsoluteFill style={{backgroundColor: th.bg, overflow: 'hidden'}}>
      {audio}
      <div style={{position: 'absolute', left: -cam[0], top: -cam[1], width: wallW, height: wallH}}>
        <PaperWall w={wallW} h={wallH} color={th.bg} tile={th.tile} size={th.tileSize} />
        {th.watermark ? <CandleWatermark w={wallW} h={wallH} wm={th.watermark} /> : null}
        {th.grid ? <GridLayer w={wallW} h={wallH} grid={th.grid} /> : null}
        {plan.drawables.map((d, i) => {
          if (!near.has(d.scene)) return null;
          if (d.image) return <LogoCard key={d.key} im={d.image} t={t} t0={d.t0} />;
          if (d.staticText) {
            // a view's series label is on the wall as the camera starts gliding to it
            const from = d.key.endsWith('#label') ? plan.sceneStart[d.scene] - (d.scene > 0 ? WALL.glide / 2 : 0) : d.t0;
            const op = Math.max(0, Math.min(1, (t - from) / 0.35));
            return op > 0 ? <StaticText key={d.key} st={d.staticText} opacity={op} /> : null;
          }
          return null;
        })}
        {scenes.map((s, i) => {
          if (s.visual.type !== 'image' || !near.has(i)) return null;
          const [vx, vy] = viewOrigin(i);
          const {from, n} = frames[i];
          return (
            <div key={`photo-${s.id}`} style={{position: 'absolute', left: vx, top: vy + PHOTO_TOP - LAYOUT.imagePanel.y, width: FRAME.w, height: FRAME.h}}>
              <StyleContext.Provider value="paper">
                <PinnedContext.Provider value>
                  {i > 0 ? <Sequence from={from - hold} durationInFrames={hold} layout="none"><Freeze frame={0}><PinnedPhoto scene={s} /></Freeze></Sequence> : null}
                  <Sequence from={from} durationInFrames={n} layout="none"><PinnedPhoto scene={s} /></Sequence>
                  <Sequence from={from + n} durationInFrames={hold} layout="none"><Freeze frame={n - 1}><PinnedPhoto scene={s} /></Freeze></Sequence>
                </PinnedContext.Provider>
              </StyleContext.Provider>
            </div>
          );
        })}
        <svg width={wallW} height={wallH} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
          {plan.drawables.map((d, i) => (near.has(d.scene) && d.strokes.length ? <DrawableView key={d.key} d={d} t={t} fadeAt={fadeAtOf(d)} idx={i} /> : null))}
        </svg>
      </div>
      {/* a soft vignette on the glass, not on the wall */}
      <AbsoluteFill style={{background: `radial-gradient(120% 80% at 50% 42%, transparent 60%, ${th.vignette} 100%)`, pointerEvents: 'none'}} />
      <Captions words={WORDS} t={t} scenes={scenes} sceneStart={plan.sceneStart} ink={th.captionInk} mark={th.captionMark} markInk={th.captionMarkInk} />
      {/* the badge steps aside on the ending card, which carries the logo itself */}
      {scenes[cur]?.visual.type === 'outro' ? null : <Brand logo={(reel as unknown as {logo?: string}).logo} name={typeof reel.footer === 'string' ? reel.footer : 'Chứng Vịt'} />}
      {hand ? <Hand x={hand.x - cam[0]} y={hand.y - cam[1]} lift={hand.lift} /> : null}
    </AbsoluteFill>
    </ThemeCtx.Provider>
  );
};

export {viewOrigin};
