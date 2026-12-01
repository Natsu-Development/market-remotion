/**
 * Backgrounds of the vox edition (user 2026-10-22: "Find for me a background suitable for trading, chart but still
 * suitable for the hand-draw, eval this background before render"). Each theme is a paper (a seamless tile from
 * scripts/vox/paper.py), an optional grid like chart paper, and the colours every ink maps to on it. The plan draws in
 * the light palette (src/vox/plan.ts INKS); a theme maps those colours at render time, so one plan serves every theme.
 * scripts/vox/bg-eval.mjs scores them (contrast of every ink, texture behind small text, encoding cost, a glide).
 */
import {INKS} from './plan.ts';

export type VoxTheme = {
  name: string;
  title: string;
  note: string;
  bg: string;
  tile: string;
  /** Size the tile is laid at (px); 512 unless the tile was made larger so its marks repeat less often. */
  tileSize?: number;
  /** Chart-paper grid: cell size (px), a heavier line every `major` cells; `dots` = a dot at each crossing instead. */
  grid?: {cell: number; major: number; minor: string; majorColor: string; width: number; majorWidth: number; dots?: boolean};
  /** A faint candlestick chart printed across the paper. */
  watermark?: {up: string; down: string; opacity: number};
  /** The spoken word's colour on its highlight (dark papers need dark text on the amber marker). */
  captionMarkInk?: string;
  /** light-palette colour → this theme's colour */
  map: Record<string, string>;
  /** How strong the marker swipes and the caption highlight are on this paper. */
  markerOpacity: number;
  captionInk: string;
  captionMark: string;
  card: string;
  cardInk: string;
  bubble: string;
  vignette: string;
  handShadow: string;
};

const LIGHT_MAP: Record<string, string> = {};

export const THEMES: Record<string, VoxTheme> = {
  paper: {
    name: 'paper', title: 'Sketch paper', note: 'The vox films\' recycled paper, no grid',
    bg: '#E4E3D1', tile: 'vox/paper-reference.png', map: LIGHT_MAP, markerOpacity: 0.9,
    captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.9)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
    vignette: 'rgba(70, 60, 30, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
  },
  chart: {
    name: 'chart', title: 'Chart paper', note: 'Warm graph paper with a faint blue grid, like a hand-kept price chart',
    bg: '#ECE8DC', tile: 'vox/paper-chart.png',
    grid: {cell: 36, major: 5, minor: 'rgba(64, 104, 148, 0.10)', majorColor: 'rgba(64, 104, 148, 0.20)', width: 1.4, majorWidth: 2},
    // red, green and grey deepened just enough that 32 px labels clear 4.5:1 on this paper (bg-eval, 22/10)
    map: {[INKS.red]: '#BF312A', [INKS.green]: '#277549', [INKS.grey]: '#64666D'}, markerOpacity: 0.9,
    captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
    vignette: 'rgba(60, 60, 40, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
  },
  ledger: {
    name: 'ledger', title: 'Ledger pad', note: 'A pale green columnar pad, the paper of trading journals',
    bg: '#E3EDDF', tile: 'vox/paper-ledger.png',
    grid: {cell: 36, major: 5, minor: 'rgba(46, 120, 80, 0.12)', majorColor: 'rgba(46, 120, 80, 0.22)', width: 1.4, majorWidth: 2},
    map: LIGHT_MAP, markerOpacity: 0.9,
    captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
    vignette: 'rgba(30, 60, 40, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
  },
  slate: {
    name: 'slate', title: 'Slate board', note: 'A dark board the colour of a trading terminal, drawn in chalk colours',
    bg: '#1F2A30', tile: 'vox/paper-slate.png',
    grid: {cell: 36, major: 5, minor: 'rgba(255, 255, 255, 0.035)', majorColor: 'rgba(255, 255, 255, 0.07)', width: 1.4, majorWidth: 2},
    map: {
      [INKS.ink]: '#F1EFE6',
      [INKS.red]: '#FF8D7E',
      [INKS.green]: '#7FE0A6',
      [INKS.blue]: '#8FB9FF',
      [INKS.grey]: '#AEB6BE',
      [INKS.yellow]: '#E7BE3F',
      '#FFFFFF': '#283740',
    },
    markerOpacity: 0.45, captionMarkInk: '#1F2A30',
    captionInk: '#F1EFE6', captionMark: 'rgba(231, 190, 63, 0.95)', card: '#F1EFE6', cardInk: '#F1EFE6', bubble: '#283740',
    vignette: 'rgba(0, 0, 0, 0.28)', handShadow: 'rgba(0, 0, 0, 0.45)',
  },
};

THEMES.white = {
  name: 'white', title: 'White board', note: 'The first round: a clean white board (the user found it not suitable)',
  bg: '#F6F7F5', tile: 'vox/paper-white.png', map: LIGHT_MAP, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.9)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
  vignette: 'rgba(40, 46, 56, 0.07)', handShadow: 'rgba(28, 28, 30, 0.20)',
};
THEMES.kraft = {
  name: 'kraft', title: 'Kraft paper', note: 'Warm brown wrapping paper',
  bg: '#DDCDAF', tile: 'vox/paper-kraft.png',
  map: {[INKS.red]: '#A82821', [INKS.green]: '#1F6A40', [INKS.grey]: '#55524C', [INKS.blue]: '#2650B8'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.95)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#F6EEDD',
  vignette: 'rgba(70, 50, 20, 0.12)', handShadow: 'rgba(28, 28, 30, 0.22)',
};
THEMES.sage = {
  name: 'sage', title: 'Sage paper', note: 'Pale green paper, calm',
  bg: '#DCE4D6', tile: 'vox/paper-sage.png',
  map: {[INKS.red]: '#B42F28', [INKS.green]: '#1F6A40', [INKS.grey]: '#5A5F5A'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
  vignette: 'rgba(30, 50, 30, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
};
THEMES.dots = {
  name: 'dots', title: 'Dot-grid journal', note: 'Warm journal paper with a dot grid, the page of a trading journal',
  bg: '#EFEBE1', tile: 'vox/paper-dots.png',
  grid: {cell: 36, major: 5, minor: 'rgba(60, 60, 70, 0.30)', majorColor: 'rgba(60, 60, 70, 0.42)', width: 2.6, majorWidth: 3.4, dots: true},
  map: {[INKS.red]: '#BF312A', [INKS.green]: '#277549', [INKS.grey]: '#64666D'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
  vignette: 'rgba(60, 50, 30, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
};
THEMES.navy = {
  name: 'navy', title: 'Navy terminal', note: 'Deep navy with a faint cyan chart grid, a trading screen at night',
  bg: '#14233A', tile: 'vox/paper-navy.png',
  grid: {cell: 36, major: 5, minor: 'rgba(120, 190, 255, 0.05)', majorColor: 'rgba(120, 190, 255, 0.10)', width: 1.4, majorWidth: 2},
  map: {
    [INKS.ink]: '#EEF3FA', [INKS.red]: '#FF8A80', [INKS.green]: '#6EE7A8', [INKS.blue]: '#8EC5FF', [INKS.grey]: '#A9B6C8',
    [INKS.yellow]: '#FFC94A', '#FFFFFF': '#1D3150',
  },
  markerOpacity: 0.5, captionMarkInk: '#14233A',
  captionInk: '#EEF3FA', captionMark: 'rgba(255, 201, 74, 0.95)', card: '#EEF3FA', cardInk: '#EEF3FA', bubble: '#1D3150',
  vignette: 'rgba(0, 0, 0, 0.30)', handShadow: 'rgba(0, 0, 0, 0.45)',
};
THEMES.candle = {
  name: 'candle', title: 'Candle paper', note: 'Light paper with a faint candlestick chart printed across it',
  bg: '#EDE9DE', tile: 'vox/paper-candle.png',
  watermark: {up: '#2E8B57', down: '#D7372F', opacity: 0.13},
  map: {[INKS.red]: '#BF312A', [INKS.green]: '#277549', [INKS.grey]: '#64666D'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFFFF', cardInk: INKS.ink, bubble: '#FFFFFF',
  vignette: 'rgba(60, 50, 30, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
};

/**
 * The whiteboard chain's paper (src/paper.ts PAPER.bg, src/layout/Paper.tsx), ported to the wall (user 2026-10-23:
 * "Render the intro with dot-grid journal and cream paper"): flat cream with faint ink fibres and the chain's warm
 * vignette. Its red, green and grey sat under 4.5:1 there (3.97, 3.51, 3.09); the chart paper's deepened inks clear it.
 */
THEMES.cream = {
  name: 'cream', title: 'Cream paper', note: 'The whiteboard chain\'s cream with ink fibres and a warm vignette',
  bg: '#F5EBD7', tile: 'vox/paper-cream.png', tileSize: 1024,
  map: {[INKS.red]: '#BF312A', [INKS.green]: '#277549', [INKS.grey]: '#64666D', '#FFFFFF': '#FFFCF4'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFCF4', cardInk: INKS.ink, bubble: '#FFFCF4',
  vignette: 'rgba(120, 90, 40, 0.10)', handShadow: 'rgba(28, 28, 30, 0.20)',
};

/**
 * The cream the user picked for the opener (2026-10-23: "i choose the cream, smooth", out of ten creams on the background
 * page): the chain's flat paper with its faint fibres (the same tile as `cream`), the chain's warmer edge, and red, green
 * and grey darkened along their own hue just until they clear 4.6:1 on #F5EBD7.
 */
THEMES['cream-smooth'] = {
  name: 'cream-smooth', title: 'Cream, smooth', note: 'The chain\'s cream with its fibres, a warmer edge and inks deepened for it',
  bg: '#F5EBD7', tile: 'vox/paper-cream.png', tileSize: 1024,
  map: {[INKS.red]: '#CA2823', [INKS.green]: '#157947', [INKS.grey]: '#666970'}, markerOpacity: 0.9,
  captionInk: INKS.ink, captionMark: 'rgba(255, 216, 74, 0.92)', card: '#FFFCF4', cardInk: INKS.ink, bubble: '#FFFCF4',
  vignette: 'rgba(120, 90, 40, 0.18)', handShadow: 'rgba(28, 28, 30, 0.20)',
};

/** The theme the edition uses: the user's pick of 2026-10-23 (chart paper before, chosen by scripts/vox/bg-eval.mjs). */
export const DEFAULT_THEME = 'cream-smooth';

export const themeOf = (name?: string): VoxTheme => THEMES[name ?? DEFAULT_THEME] ?? THEMES[DEFAULT_THEME];
export const mapInk = (th: VoxTheme, c: string): string => th.map[c] ?? c;
