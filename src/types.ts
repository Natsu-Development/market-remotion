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

/** One row of a `scorecard` panel: a criterion (CANSLIM letter), what it measures, the formatted value, the verdict. */
export type ScoreRow = {key: string; label: string; value: string; verdict: 'pass' | 'warn' | 'fail' | 'na'};

/**
 * stock-video TA (2026-12-02): where the stock sits on the Wyckoff cycle on one timeframe — a `wyckoff` panel lights one
 * marker per entry on its beat. `label` / `tfLabel` are display strings from the scaffold ("Phân phối · pha E").
 */
export type WyckoffSchematic = 'accumulation' | 'distribution' | 're-accumulation' | 'redistribution' | 'markup' | 'markdown' | 'none';
export type WyckoffPart = 'accumulation' | 'markup' | 'distribution' | 'markdown';
export type WyckoffNow = {tf: 'M' | 'W' | 'D'; tfLabel: string; schematic: WyckoffSchematic; phase: 'A' | 'B' | 'C' | 'D' | 'E' | null; label: string; beat: number};

/** One valuation method on a `football` panel (stock-video FA, 2026-12-02). Numbers place the bar; the texts are printed. */
export type FootballRow = {
  key: string; label: string; kind: 'model' | 'peer' | 'history'; lo: number; hi: number; base?: number;
  loText: string; hiText: string; baseText?: string; weight?: string; beat: number;
};

/** One step of a `waterfall` panel: a total is a bar from zero, an add rises from the running total, a sub falls from it. */
export type WaterfallStep = {key: string; label: string; value: number; text: string; kind: 'total' | 'add' | 'sub'; beat: number; note?: string};

/** One series of a `lines` panel: dated points, drawn on its own pane. */
export type LinePane = {
  label: string;
  points: [string, number][];
  accent?: AccentName;
  /** 'count' = a whole number of stocks (the weekly's "số mã trên SMA200"), printed like 'points'. 'ratio' = a valuation
   * multiple with two decimals ("1,64" — stock-video's P/B and P/E panes, 2026-11-30). */
  unit?: 'points' | 'percent' | 'count' | 'ratio';
  /** A dashed reference level, drawn when inside the fitted range. */
  ref?: number;
  /** Labelled dashed levels (stock-video: the 5-year mean and ±1 sd of a multiple), each drawn when inside the range. */
  refs?: {value: number; label?: string; accent?: AccentName}[];
  /** A shaded value band with its label (stock-video: the "vùng định giá thấp" of a multiple), clamped to the pane. */
  band?: {from: number; to: number; label?: string; accent?: AccentName};
  /** false: no value plate at the line's end — the weekly count line, whose on-screen figure is the terminal's count in
   * the caption, not the recomputed line's last point (2026-10-06). */
  tag?: boolean;
  /** false: no value labels on the pane's gridlines — the weekly count line (2026-10-09): its SSI-recomputed scale printed
   * 288/255/221 beside the caption's terminal count 244/898, two numbers for one fact. The gridlines stay. */
  axis?: boolean;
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
   * stocks the group counts, `aboveSma200Share` = the share of them closing above SMA200, whole %, `topSymbols` = the
   * group's strongest tickers by RS 1M (2026-10-09, user: "With the scene 05 also listing 2-3 stock with this major
   * ranking?") — with it the count moves, small and grey, under the group's name.
   */
  | 'weekChange' | 'signal' | 'rs3m' | 'members' | 'aboveSma200Share' | 'topSymbols'
  /**
   * The weekly's watchlist board (2026-10-18, user: "combine it with the momentum breakout/breakdown, Uptrend filter … If
   * the symbol have many filter listing it on the table"): every saved filter that found the name, one chip each.
   */
  | 'filters'
  /**
   * The weekly's "Mã đáng chú ý tuần sau" board (2026-10-18, user: "have scene for all my picked stock and its filter, also
   * include the price must be monitor and notice"): the price to watch above (`watchUp`, a close above it) and below
   * (`watchDown`, a close under it), from the name's symbol review. A board with them draws no RS 1M.
   */
  | 'watchUp' | 'watchDown'
  /**
   * The daily's weekly list (2026-11-22, user: "add another scene about the stock must be consider on the weekly review and be
   * have any stock be excluded by the end of the session today"): in place of the filter chips, the day's change and a status
   * chip — THEO DÕI, MẠNH LÊN (a close above VƯỢT), LOẠI HÔM NAY (a close under THỦNG today), ĐÃ LOẠI <dd/mm> (dimmed row).
   */
  | 'status';

/** A weekly-list row's state on the session (lib/weeklist.mjs) and the chip's words. */
export type BoardStatus = {kind: 'in' | 'above' | 'low' | 'out' | 'outBefore'; label: string};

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
  /** The saved filters that found the name (the watchlist board's `filters` column), as the terminal names them. */
  filters?: string[];
  focus?: boolean;
  /**
   * A name a sentence of the scene calls (user 2026-10-21: "… các cổ phiếu mạnh đầu ngành đã phân tích (VPB, HDB) vẫn đang
   * đứng im"): lit by a `set: 'spot'` emphasis on that sentence's beat only — no mark on beat 1, not a name reviewed next.
   */
  spot?: boolean;
  /** A name the user picked that the board's own filter did not list (the weekly's watchlist, 2026-10-18) — chip THÊM. */
  added?: boolean;
  /**
   * A name the user asked the board's last beat to keep on screen without being reviewed (requests `show`, user 2026-10-23:
   * "print 6 symbols with the screen- beat 6 of scene 05"): it lands in the collapse beside the focus rows, unlit, undimmed.
   */
  keep?: boolean;
  /** The prices to watch (columns watchUp / watchDown). */
  watchUp?: number;
  watchDown?: number;
  /** The daily's weekly list (column status, 2026-11-22). */
  status?: BoardStatus;
};

/**
 * One row of a sector board (`mode: 'sector'` — the weekly's ICB industry groups ranked by RS, 2026-10-06): the
 * group's short Vietnamese name instead of a ticker, how many stocks it counts, its median RS 1M (the same 0–99 bar),
 * the week's median % change and the share of its stocks above SMA200.
 */
export type SectorRow = {
  name: string;
  /** The group's strongest liquid stocks by RS 1M, strongest first (pack sectors.groups[].top, ≤ 3). */
  topSymbols?: string[];
  members?: number;
  rs1m: number;
  weekChangePercent?: number;
  aboveSma200Share?: number;
  focus?: boolean;
};

/** What every board shares; a sector board (`mode: 'sector'`) carries SectorRow rows. */
type BoardBase = {type: 'board'; caption?: string; columns: BoardColumn[]; startRank?: number; emphasis?: BoardEmphasis[]};

/**
 * The weekly's Momentum boards (2026-10-09, director + trader-viewer review): the rows anchor at the top and the space
 * under them carries the market state and the list's nature (`state`: "Thị trường: điều chỉnh · danh sách theo dõi" —
 * a short breakout list with no review "reads as a tip list") and, while the rows leave room (≤ 6), the saved filter's
 * definition (`definition`, built from content/review/filters.json). `beat` = when they appear: 0 = once the rows have
 * landed, 1 = on beat 2 (a board with no focus row: the plates are its second beat).
 */
export type BoardNotes = {
  state?: {label: string; value: string; list: string; accent?: AccentName};
  definition?: {title: string; items: string[]};
  beat?: number;
};

/**
 * A board longer than ten rows (the weekly's watchlist, 2026-10-18 — user: "Not limit to 10 symbol on the stock list to
 * monitor"): ten rows show at a time and on `beat` the list scrolls so row `offset` (0-based) is the first one shown.
 */
export type BoardScroll = {beat: number; offset: number};

/**
 * One page per filter (the weekly's watchlist, 2026-10-25 — user: "Change the scene 06 image for me, each image with its filter
 * to easy see"): from `beat` the board shows this group — the filter's chip as its title, `count` names in all, its `rows`
 * (the strongest ten by RS 1M at most). `only`: the names the base filter alone found.
 */
/** `color` (the weekly's picks list by type, 2026-11-15): the page chip's colour when the group is not a saved filter (TAGS). */
export type BoardGroup = {beat: number; filter: string; label: string; count: number; only?: boolean; rows: BoardRow[]; page?: number; pages?: number; start?: number; color?: 'white' | 'signal' | 'up' | 'down' | 'gold'};

/**
 * What a later beat brings forward: `set: 'focus'` lights the rows marked `focus`, `dim` fades the rest, `label` is
 * the plate that says it ("Xem kỹ: MSR · DGW").
 */
/**
 * `collapse` (a scrolling board, 2026-10-18): on this beat the table clears and only these rows come back, top-down in this
 * order — the picks of a long watchlist lie pages apart.
 */
/**
 * `set: 'spot'` (2026-10-21) lights the rows marked `spot` instead of the focus rows, and `until` is the beat it ends on:
 * from there it fades out and the board reads as before (the focus emphasis of a later beat is untouched).
 */
export type BoardEmphasis = {beat: number; set: 'focus' | 'spot'; until?: number; dim?: boolean; label?: string; collapse?: string[]};

export type Visual =
  /**
   * Drawn panels of the early reels (candles, macd, rsi, pictogram, bars, list, cards, zigzag, riskReward) were removed
   * 2026-10-06 (user: "remove the drawn scene since already have the picture and indicator of fireant"): charts and
   * indicators are FireAnt/terminal photos (`image`). `lines` stays — the weekly breadth line has no FireAnt page.
   */
  | {
      type: 'lines'; caption?: string; top: LinePane; bottom: LinePane; events?: {t: string; label?: string; accent?: AccentName}[];
      /** Date labels under the panes: 'day' = "3/8" at month starts (default, the weekly breadth line), 'year' = "2024" at
       * year starts (multi-year series), 'quarter' = "Q3/26" per fiscal quarter (stock-video's earnings panes). */
      xAxis?: 'day' | 'year' | 'quarter';
      /** The beat at which the bottom pane draws (default 1 when the scene has two beats); 0 = right after the top one. */
      bottomAt?: number;
    }
  /**
   * A checklist read off a fact pack (stock-video's CANSLIM scene, 2026-11-30): one row per criterion with its measured
   * value and a verdict chip. `emphasis` lights its `keys` on its beat (the filter boards' focus language).
   */
  | {type: 'scorecard'; caption?: string; title?: string; total?: string; rows: ScoreRow[]; emphasis?: {beat: number; keys: string[]; until?: number}[]}
  /**
   * stock-video's Wyckoff cycle overview (src/scenes/WyckoffCycle.tsx, 2026-12-02): the whole cycle drawn — accumulation
   * A–E, markup, distribution A–E, markdown — every phase and event named; beat 0 draws it, `now` lights the stock's
   * position per timeframe on its beat, `emphasis` dims the other parts. No prices.
   */
  | {type: 'wyckoff'; caption?: string; title?: string; now: WyckoffNow[]; emphasis?: {beat: number; part: WyckoffPart; until?: number}[]}
  /** Valuation by method on one axis (src/scenes/FootballField.tsx, 2026-12-02): every printed figure is a display string. */
  | {
      type: 'football'; caption?: string; title?: string; unit: string; min: number; max: number; ticks?: {value: number; text: string}[];
      price: {value: number; text: string; label: string}; rows: FootballRow[];
      blend?: {lo: number; hi: number; loText: string; hiText: string; label: string; beat: number};
    }
  /** A bank's income bridge or a company's cash bridge (src/scenes/Waterfall.tsx, 2026-12-02). */
  | {type: 'waterfall'; caption?: string; title?: string; unit: string; steps: WaterfallStep[]}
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
  | (BoardBase & {mode?: 'ticker'; rows: BoardRow[]; signalKind?: 'breakout' | 'breakdown'; notes?: BoardNotes; scroll?: BoardScroll[]; groups?: BoardGroup[]})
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
  /**
   * This scene's own voice pace, on top of `voice.pace`: `speed` multiplies OmniVoice's per-sentence speed, `pause`
   * the silence after each sentence (market-review requests `pace`, 2026-10-28). Read by scripts/voiceover.mjs only.
   */
  voicePace?: {speed?: number; pause?: number};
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
