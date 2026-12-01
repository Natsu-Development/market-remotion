import React from 'react';
import {loadFont as loadHand} from '@remotion/google-fonts/PatrickHand';

/**
 * The whiteboard look of the trading-system chain (user 2026-10-15: "a chain of video of trading-system with white-board
 * style", after the whiteboard Introduction film of ../vox-video-economics/whiteboard-intro). The palette is that film's:
 * warm paper, one dark ink, red and blue as the only accents of its source (build_boards.py), a yellow marker for
 * emphasis — plus a green marker, because this channel reads the Vietnamese board (green up, red down) and the FTD / buy
 * marks of the dark reels are green. A reel opts in with `style: "paper"`; every other reel renders exactly as before.
 */
export const PAPER = {
  bg: '#F5EBD7',
  /** A whiter sheet for cards, bubbles and the paper frame a photo is pinned in. */
  card: '#FFFCF4',
  ink: '#2B2B2B',
  red: '#D7372F',
  blue: '#2F5BD3',
  green: '#1E8E5A',
  yellow: '#FFD84A',
  grey: '#8A8580',
  /** Faint ink for rules, spines and the paper's own lines. */
  faint: 'rgba(43, 43, 43, 0.22)',
  hairline: 'rgba(43, 43, 43, 0.12)',
  shadow: 'rgba(43, 43, 43, 0.18)',
} as const;

export type PaperColor = 'ink' | 'red' | 'blue' | 'green' | 'grey' | 'yellow';

export const paperColor = (c?: PaperColor): string => (c ? PAPER[c] : PAPER.ink);

/**
 * The headline accents of the dark reels, on paper: `gold` is the yellow marker swept under ink text (not yellow text —
 * unreadable on cream), `red`/`green` are the red and green markers, `white` is ink; the mark pair `up`/`down` maps to
 * green/red.
 */
export const accentOnPaper = (a?: string): {color: string; highlight: boolean} => {
  switch (a) {
    case 'red':
    case 'down':
      return {color: PAPER.red, highlight: false};
    case 'green':
    case 'up':
      return {color: PAPER.green, highlight: false};
    case 'white':
      return {color: PAPER.ink, highlight: false};
    default:
      return {color: PAPER.ink, highlight: true};
  }
};

// Patrick Hand ships a Vietnamese subset (checked on Google Fonts 2026-10-15), so the stacked tone marks stay on the line.
const hand = loadHand('normal', {weights: ['400'], subsets: ['latin', 'latin-ext', 'vietnamese']});

/** The handwriting face of every word on paper: headings, board text, headline, eyebrow, footer. */
export const HAND_FONT = hand.fontFamily;

export type ReelStyle = 'dark' | 'paper';

/** Which look the reel renders in; every layout piece reads it, so one `style: "paper"` field restyles the whole frame. */
export const StyleContext = React.createContext<ReelStyle>('dark');
export const useStyle = (): ReelStyle => React.useContext(StyleContext);
export const usePaper = (): boolean => React.useContext(StyleContext) === 'paper';

/**
 * A photo pinned on the vox wall (src/vox/VoxReel.tsx) is already there when the camera glides onto its view: no rise,
 * no left-to-right reveal, its caption printed from the first frame (user 2026-10-31: the dark card sweeping in after
 * every switch read as a gap). Every other reel keeps the photo panel's entrance.
 */
export const PinnedContext = React.createContext(false);
export const usePinned = (): boolean => React.useContext(PinnedContext);
