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
  /** Chart-paper grid: cell size (px), a heavier line every `major` cells. */
  grid?: {cell: number; major: number; minor: string; majorColor: string; width: number; majorWidth: number};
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
    markerOpacity: 0.45,
    captionInk: '#F1EFE6', captionMark: 'rgba(231, 190, 63, 0.55)', card: '#F1EFE6', cardInk: '#F1EFE6', bubble: '#283740',
    vignette: 'rgba(0, 0, 0, 0.28)', handShadow: 'rgba(0, 0, 0, 0.45)',
  },
};

/** The theme the edition uses (set after scripts/vox/bg-eval.mjs). */
export const DEFAULT_THEME = 'chart';

export const themeOf = (name?: string): VoxTheme => THEMES[name ?? DEFAULT_THEME] ?? THEMES[DEFAULT_THEME];
export const mapInk = (th: VoxTheme, c: string): string => th.map[c] ?? c;
