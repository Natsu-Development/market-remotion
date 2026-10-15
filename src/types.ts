import type {AccentName, ActName} from './theme';
import type {WbElement} from './lib/boardSchedule';

/**
 * A beat is one headline state inside a scene. A scene usually holds two or
 * three: the panel stays put while the claim underneath it escalates.
 * `at` is seconds from the start of the scene.
 */
export type Beat = {
  at: number;
  line1: string;
  line2?: string;
  accent?: AccentName;
  /**
   * Index of the narration sentence this headline belongs to. When set,
   * scripts/voiceover.mjs overwrites `at` with that sentence's measured start,
   * so the headline turns exactly as the voice reaches it.
   */
  atSentence?: number;
};

/** Monthly OHLC bar. */
export type Candle = {t: string; o: number; h: number; l: number; c: number; v: number};

/**
 * `beat` is the first beat a mark shows on; `until` (optional) the last — after it the mark
 * fades out, so a later beat can reuse the space (vox-director: one idea per framing).
 */
export type ImageAnnotation =
  | {kind: 'box'; x: number; y: number; w: number; h: number; label?: string; accent?: AccentName; beat?: number; until?: number; /** Outline thickness, × the 2 px default. */ weight?: number}
  | {kind: 'circle'; x: number; y: number; r: number; label?: string; accent?: AccentName; beat?: number; until?: number}
  | {kind: 'arrow'; from: [number, number]; to: [number, number]; label?: string; accent?: AccentName; beat?: number; until?: number; weight?: number; style?: 'line' | 'block'}
  /** Straight segment between two photo points — a trendline or channel boundary. Extends nothing:
   *  give it the endpoints you want drawn. `dashed` for a projection; label sits at the `to` end. */
  | {kind: 'line'; from: [number, number]; to: [number, number]; label?: string; labelAt?: 'from' | 'to'; dashed?: boolean; accent?: AccentName; beat?: number; until?: number;
      /** Stroke × the 2 px default; `halo` a dark rim under it (a pattern's geometry over candles, opt-in). */ weight?: number; halo?: boolean}
  /** Free text at a photo point; `anchor: 'end'` right-aligns it there so a label near the right
   *  edge grows leftwards instead of running off the photo. */
  | {kind: 'label'; x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end'; accent?: AccentName; beat?: number; until?: number; /** Scales the plate's type (1 = the 20 px label): a ticker standing in for a table's own column reads at the table's size. */ size?: number}
  /** Horizontal level (support / resistance) across the photo at fraction y; label at the right end. */
  | {kind: 'hline'; y: number; label?: string; labelSide?: 'left' | 'right'; accent?: AccentName; beat?: number; until?: number}
  /** Vertical marker (a date) across the photo at fraction x; label at the top. */
  | {kind: 'vline'; x: number; label?: string; accent?: AccentName; beat?: number; until?: number};

/**
 * One framing of a photo — vox-director's "shot". A scene cuts from a wide shot that orients to
 * a close cut-in on the detail the narration names, so a 10s photo never holds still.
 * `x`/`y` is the centre of the framing in fractions of the PHOTO (like annotations), `zoom` the
 * magnification over the fitted photo (1 = the whole photo). `move` is the drift while the shot
 * holds: `pan` runs left → right (forward in time), `tilt` top → bottom (price pane down to the
 * indicator pane), `static` for the payoff. The camera eases from the previous framing unless `cut`.
 */
export type ImageShot = {
  beat?: number;
  x: number;
  y: number;
  zoom: number;
  move?: 'push_in' | 'pull_out' | 'pan' | 'tilt' | 'static';
  cut?: boolean;
};

/** One series of a `lines` panel: dated points, drawn on its own pane. */
export type LinePane = {
  label: string;
  points: [string, number][];
  accent?: AccentName;
  /** 'count' = a whole number of stocks (the weekly's "số mã trên SMA200"), printed like 'points'. */
  unit?: 'points' | 'percent' | 'count';
  /** A dashed reference level, drawn when inside the fitted range. */
  ref?: number;
  /** false: no value plate at the line's end — the weekly count line, whose on-screen figure is the terminal's count in
   * the caption, not the recomputed line's last point (2026-10-06). */
  tag?: boolean;
  min?: number;
  max?: number;
};

/**
 * One ranked column of a `movers` panel: up to ten names. `metric` picks the big figure of each row —
 * the day's change (default; the volume under it: `volumeVsSma20Percent` as "KL +92%" when present, the
 * Volume spike board since 2026-10-01 evening, else `volumeRatio` as "KL ×1,92") or the RS 1M rating
 * (the change under it).
 * Five rows or fewer get the two-line row; six to ten the one-line row (user 2026-10-01).
 */
export type MoverColumn = {
  title: string;
  accent?: AccentName;
  metric?: 'change' | 'rs';
  /** Rank printed on the first row (default 1): a right column that continues a ranking starts at 6. */
  startRank?: number;
  /** `focus`: a name the reel reviews next — it gets a gold mark when it lands and lights up on the panel's emphasis beat. */
  rows: {symbol: string; name?: string; changePercent: number; volumeRatio?: number; volumeVsSma20Percent?: number; price?: number; rs1m?: number; focus?: boolean}[];
};

/**
 * The figures a filter `board` may print besides rank and ticker, always laid out in this order: price, the
 * day's change, RS 1M (figure + bar), then up to two of the rest. RS Strong shows RS 52W and volume vs its
 * 20-session average; Uptrend shows how far price sits above EMA50 and SMA200 — what that filter tests.
 */
export type BoardColumn =
  | 'price' | 'change' | 'rs1m' | 'rs52w' | 'volume' | 'aboveEma50' | 'aboveSma200'
  /**
   * The weekly boards (2026-10-06): `weekChange` = the week's % change (a pill in the slot of `change` when the
   * board has no day column, else a plain figure), `signal` = the filter's breakout/breakdown flag as a pill
   * (XÁC NHẬN / TIỀM NĂNG, coloured by the board's `signalKind`), `rs3m` = RS 3M. Sector boards: `members` = how many
   * stocks the group counts, `aboveSma200Share` = the share of them closing above SMA200, whole %.
   */
  | 'weekChange' | 'signal' | 'rs3m' | 'members' | 'aboveSma200Share';

/**
 * One row of a filter board: the terminal's own figures, from the fact pack. `focus` = a name the reel reviews
 * next (a leader scene or a name the user asked for on the review page): marked once the rows have landed and lit
 * on the focus beat, the same way on every board (user 2026-10-05: "decoration and animation with the symbol need
 * focused"). A board never says which other filter a name is in ("Not need mentioned the stock on specific filter
 * existed on other filter") — the `both`/`all3` highlight of 2026-10-01 is gone.
 */
export type BoardRow = {
  symbol: string;
  /** Thousand đồng, as the terminal quotes it. */
  price?: number;
  changePercent: number;
  rs1m: number;
  rs52w?: number;
  /** (volume − SMA20) / SMA20 × 100, whole percent — "+92%". */
  volumeVsSma20Percent?: number;
  aboveEma50Percent?: number;
  aboveSma200Percent?: number;
  /** The edition week's % change (close vs the last close before its Monday). */
  weekChangePercent?: number;
  rs3m?: number;
  /** The filter's signal: the terminal's has_<signalKind>_confirmed (confirmed) or _potential (potential). */
  signal?: 'confirmed' | 'potential';
  focus?: boolean;
};

/**
 * One row of a sector board (`mode: 'sector'` — the weekly's ICB industry groups ranked by RS, 2026-10-06): the
 * group's short Vietnamese name instead of a ticker, how many stocks it counts, its median RS 1M (the same 0–99 bar),
 * the week's median % change and the share of its stocks above SMA200.
 */
export type SectorRow = {
  name: string;
  members?: number;
  rs1m: number;
  weekChangePercent?: number;
  aboveSma200Share?: number;
  focus?: boolean;
};

/** What every board shares; a sector board (`mode: 'sector'`) carries SectorRow rows. */
type BoardBase = {type: 'board'; caption?: string; columns: BoardColumn[]; startRank?: number; emphasis?: BoardEmphasis[]};

/**
 * What a later beat brings forward: `set: 'focus'` lights the rows marked `focus`, `dim` fades the rest, `label` is
 * the plate that says it ("Xem kỹ: MSR · DGW").
 */
export type BoardEmphasis = {beat: number; set: 'focus'; dim?: boolean; label?: string};

export type Visual =
  /**
   * Drawn panels of the early reels (candles, macd, rsi, pictogram, bars, list, cards, zigzag, riskReward) were removed
   * 2026-10-06 (user: "remove the drawn scene since already have the picture and indicator of fireant"): charts and
   * indicators are FireAnt/terminal photos (`image`). `lines` stays — the weekly breadth line has no FireAnt page.
   */
  | {type: 'lines'; caption?: string; top: LinePane; bottom: LinePane; events?: {t: string; label?: string; accent?: AccentName}[]}
  /**
   * Two ranked columns (market-review's Volume spike board). `emphasis` (user 2026-10-06: "With the volumn spike also have
   * the animation with this scene for me highlight the symbol must noted") lights the `focus` rows on its beat, as the
   * filter boards do.
   */
  | {type: 'movers'; caption?: string; left: MoverColumn; right: MoverColumn; emphasis?: BoardEmphasis[]}
  /**
   * One saved screener filter as a ranked table (market-review rs/uptrend, user 2026-10-01 evening: "must have
   * the RS1M column, price change & more info"): up to ten rows in the chart panel's box. Beat 1 the rows come in
   * and the focus rows get their mark; the `emphasis` lights the focus rows on its beat.
   */
  | (BoardBase & {mode?: 'ticker'; rows: BoardRow[]; signalKind?: 'breakout' | 'breakdown'})
  | (BoardBase & {mode: 'sector'; rows: SectorRow[]})
  /**
   * A photograph of a live page (scripts/shoot.mjs), path under public/.
   * `source` is shown as a chip so the viewer knows the picture is quoted.
   */
  | {
      type: 'image';
      src: string;
      caption?: string;
      source?: string;
      fit?: 'cover' | 'contain';
      /** CSS object-position, e.g. "center", "top", "60% 40%". */
      focus?: string;
      /** Slow push-in over the scene; off by default when annotations are set, so marks stay put. */
      zoom?: boolean;
      /** Corner for the source chip. Default: top-right, or bottom-right when annotations are set. */
      sourceCorner?: 'top-right' | 'bottom-right' | 'top-left' | 'bottom-left';
      /**
       * Marks drawn over the photo by Remotion, in FRACTIONS (0..1) of the image area.
       * `beat` is the first beat index on which a mark shows (default 0); it animates in as
       * that beat starts. This is how a photographed chart gets "drawn on" reproducibly.
       */
      annotations?: ImageAnnotation[];
      /**
       * Per-beat camera over the photo, one entry per framing, `beat` ascending. When set it
       * replaces the scene-long push-in and `focus` only positions the fitted photo.
       */
      shots?: ImageShot[];
      /**
       * The part of the photo the panel shows, in fractions of the whole photo — cuts the source
       * page's own toolbars away. Marks and shots keep whole-photo coordinates, so a crop never
       * means re-measuring them. Match the panel's 1.42 ratio (LAYOUT.imagePanel) to avoid bars.
       */
      crop?: {x: number; y: number; w: number; h: number};
      /**
       * Rects (whole-photo fractions) painted over the source page's own text — a legend or price
       * header sitting on the candles — in `color` (default: the page's background, maskColor).
       */
      masks?: {x: number; y: number; w: number; h: number; color?: string}[];
      maskColor?: string;
    }
  /** Sign-off card: avatar, pill, one line of copy. */
  | {type: 'outro'; logo?: string; brand: string; kicker: string; pill: string; line: string; drift?: boolean}
  /**
   * A whiteboard: handwritten elements drawn one after another by a hand on the beats the narration reaches
   * (src/scenes/Whiteboard.tsx, geometry and timing in src/lib/boardSchedule.ts) — the paper edition of the
   * trading-system chain (user 2026-10-15: "white-board style"). Elements are in board-local pixels (1000 × 820).
   */
  | {type: 'whiteboard'; elements: WbElement[]; title?: string}
  /**
   * The map of a series of reels (the trading-system series, user 2026-10-08: "Each part need the introduce of its content
   * … each video not have linked together"): every part as a row, the current one lit, the parts before it joined by a
   * gold spine. Beat 0 lays the map out and lights the current part; beat 1 tags the part before it ("Phần trước") and
   * the part after it ("Tiếp theo"), so each reel opens on where it sits in the chain.
   */
  | {type: 'series'; title?: string; current: number; parts: SeriesPart[]; done?: boolean; first?: number};

/** One row of a series map: the part's number, its short title, the stock it is told on. */
/** One row of a series map. `n: 0` is the series' opener: drawn first, without a number, never counted. */
export type SeriesPart = {n: number; title: string; symbol?: string};

export type Scene = {
  id: string;
  /**
   * The scene's job in the story — a key of `arc.roles` in src/shared/content-rules.json
   * (hook, chapter, scenario…). enrich writes it, verify and the review page read it; the
   * renderer ignores it. Relabel a voiced scene here, never in `id`: the id names its audio file.
   */
  role?: string;
  /** Uppercase label above the panel. */
  eyebrow: string;
  /** Mood of the background for this scene. */
  act: ActName;
  /** Seconds. Overwritten by scripts/voiceover.mjs when narration audio exists. */
  duration: number;
  /**
   * Seconds of held picture after the last word (0–3, optional): scripts/voiceover.mjs appends that much silence to
   * the track's usual tail, so the scene's last beat holds fully drawn before the cut (part 1's hook reveal, 12/10).
   */
  holdTail?: number;
  /**
   * This scene's market strip, in place of the reel's `ticker` (same shape; `false` hides it). A reel that tells several
   * stocks shows each one's quote over its own scenes — the trading-system series' part 2, three parts merged into "Bộ lọc
   * cổ phiếu" (user 2026-10-14): SHB, then MSB, then PET.
   */
  ticker?: Reel['ticker'];
  beats: Beat[];
  visual: Visual;
  /**
   * Per-scene headline geometry. The outro carries a disclaimer under it, so
   * its headline sits higher and smaller than the rest of the reel.
   */
  headline?: {
    line1Baseline?: number;
    line2Baseline?: number;
    maxFontSize?: number;
    footnoteY?: number;
    /** `center`: the headline on the card's axis (part 1's outro, user 2026-10-12: "Justify its content of scene 10"). */
    align?: 'left' | 'center';
  };
  /** Spoken line. Drives TTS and, through it, `duration`. */
  narration?: string;
  /** Path under public/, e.g. "voiceover/01-channel.wav". */
  audio?: string;
  /** Measured start of each narration sentence inside `audio`. Written by the voiceover script. */
  sentenceStarts?: number[];
};

export type Reel = {
  title: string;
  /**
   * The look: `paper` renders the whole frame as the whiteboard Introduction of ../vox-video-economics does — cream
   * paper, ink handwriting, red/blue/green markers (src/paper.ts); every piece of the shell reads it. Absent = the dark
   * terminal look every reel had before 2026-10-15.
   */
  style?: 'dark' | 'paper';
  /** Small print under the final headline. */
  disclaimer?: string;
  /**
   * Market-context strip above the eyebrow (symbol · timeframe · last close ·
   * change · as-of). Derived from the price series unless overridden here;
   * `false` hides it. `last`/`prev` replace the series' closes — the monthly
   * series is a reconstruction, so a reel about the current market sets them
   * from facts.daily (`ticker: daily` in the brief). `asOf` may be a day.
   */
  ticker?: false | {symbol?: string; timeframe?: string; asOf?: string; last?: number; prev?: number};
  /**
   * Source / disclaimer line under the headline block. Defaults to the
   * series' as-of month plus "not investment advice"; `false` hides it. Name
   * the source here only when the series really came from it.
   */
  footer?: false | string;
  /**
   * Channel mark printed beside the footer name on every scene, path under public/ (the outro
   * ring shows the same file). Without it the footer carries a small gold dot instead.
   */
  logo?: string;
  /** Optional bed music under the whole reel, path under public/. */
  music?: string;
  musicVolume?: number;
  scenes: Scene[];
};

export type {WbElement};
