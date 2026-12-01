/**
 * A reel's scenes as the vox plan draws them (shared by VoxReel.tsx and scripts/vox/lint.mjs, so the lint grades what
 * the renderer draws). User 2026-10-23: part 1 of the chain "with this style and structure" — so a part's opening
 * series map becomes a handwritten board on the wall, and every view gets a handwritten title: the board's heading, the
 * part's own name on the series map, the scene's eyebrow on a pinned FireAnt photo.
 */
import {type GlyphSet, type SceneIn} from './plan.ts';

type Part = {n: number; title: string; symbol?: string};
/**
 * `focus` (the words the ringed part gets) and `terms` (the twins on the two halves) are the part's own; when left out
 * they are part 1's (Ngài Thị Trường; DD and FTD), so V1Timing draws as before. `focus.at` / `termsAt` pick the beat
 * each comes in on (default 1 and 2) — part 2 (2026-11-08) names parts 1 and 2 as twins first, then its own focus.
 */
type SeriesVisual = {type: 'series'; title?: string; current: number; parts: Part[];
  focus?: {text: string; gloss?: string; at?: number};
  terms?: [string, string, string, string][]; termsAt?: number};
const PART1_FOCUS = {text: 'Ngài Thị Trường', gloss: 'ảnh hưởng lớn tới cổ phiếu', at: 1};
const PART1_TERMS: [string, string, string, string][] = [
  ['DD', 'Distribution Day', 'phiên phân phối', 'red'], ['FTD', 'Follow-Through Day', 'phiên bùng nổ theo đà', 'green']];
type BoardEl = Record<string, any> & {kind: string};

/** The handwritten series map (board px): a chain of stops across the board, then what the part is, then its terms. */
const MAP = {y: 300, x0: 80, step: 140, r: 28, nameY: 205, partY: 410, pairY: 580} as const;

/**
 * The series map, drawn (user 2026-10-23, part 1 "with this style and structure"): beat 1 writes the series' name and
 * draws its chain under it as stops on a line — the opener a dot, each part its number, the parts told so far in red
 * (the name above the chain, so the arrow of beat 2 runs down clear of it); beat 2 rings the current part and writes what the narration calls it; beat 3 writes the two terms the
 * part is about, as twins on the two halves. Every word is at least 32 px (the boards' floor) and centred on the board.
 */
export const seriesBoard = (v: SeriesVisual, _G: GlyphSet | null): BoardEl[] => {
  const els: BoardEl[] = [];
  const xOf = (i: number) => MAP.x0 + i * MAP.step;
  const n = v.parts.length;
  els.push({kind: 'text', x: 500, y: MAP.nameY, text: v.title?.startsWith('Sáu') ? 'Chuỗi hệ thống giao dịch Minervini' : v.title ?? '', size: 40, align: 'center'});
  // the line between the stops, one piece per gap so it never runs through a stop
  for (let i = 0; i + 1 < n; i++) {
    els.push({kind: 'path', points: [[xOf(i) + MAP.r + 4, MAP.y], [xOf(i + 1) - MAP.r - 4, MAP.y]], color: v.parts[i + 1].n <= v.current ? 'red' : 'grey', width: 3, dur: 0.12});
  }
  v.parts.forEach((p, i) => {
    const told = p.n <= v.current;
    const color = p.n === v.current ? 'red' : told ? 'ink' : 'grey';
    if (p.n === 0) {
      // the opener is not a numbered part: a dot heads the chain
      els.push({kind: 'box', x: xOf(i) - 11, y: MAP.y - 11, w: 22, h: 22, r: 11, width: 4, color, fill: true});
      return;
    }
    els.push({kind: 'box', x: xOf(i) - MAP.r, y: MAP.y - MAP.r, w: MAP.r * 2, h: MAP.r * 2, r: MAP.r, width: 3, color, fill: p.n === v.current});
    els.push({kind: 'text', x: xOf(i), y: MAP.y - 21, text: String(p.n), size: 34, color, align: 'center'});
  });
  const cur = v.parts.findIndex((p) => p.n === v.current);
  const focus = v.focus ?? PART1_FOCUS;
  const fAt = focus.at ?? 1;
  if (cur >= 0) {
    const cx = xOf(cur);
    els.push({kind: 'box', x: cx - 44, y: MAP.y - 44, w: 88, h: 88, r: 44, width: 4, color: 'red', at: fAt});
    els.push({kind: 'arrow', from: [cx + 30, MAP.y + 52], to: [330, MAP.partY + 24], bend: -18, width: 4, color: 'red', at: fAt});
    els.push({kind: 'text', x: 500, y: MAP.partY, text: focus.text, size: 52, color: 'red', align: 'center', at: fAt});
    if (focus.gloss) els.push({kind: 'text', x: 500, y: MAP.partY + 72, text: focus.gloss, size: 36, align: 'center', at: fAt});
  }
  // the two terms of the part, as twins: same rows, same sizes, centred on each half of the board
  const tAt = v.termsAt ?? 2;
  (v.terms ?? PART1_TERMS).slice(0, 2).forEach(([short, name, gloss, color], i) => {
    const x = i === 0 ? 250 : 750;
    els.push({kind: 'text', x, y: MAP.pairY, text: short, size: 64, color, align: 'center', at: tAt});
    els.push({kind: 'text', x, y: MAP.pairY + 82, text: name, size: 34, color: 'grey', align: 'center', at: tAt});
    els.push({kind: 'text', x, y: MAP.pairY + 130, text: gloss, size: 36, align: 'center', at: tAt});
  });
  return els;
};

/** The handwritten title of a scene's view, or none (the ending card). */
export const titleOf = (s: SceneIn & {eyebrow?: string}): string | undefined => {
  const heading = (s.visual.elements ?? []).find((e) => e.kind === 'heading') as {text?: string} | undefined;
  if (heading?.text) return heading.text;
  if (s.visual.type === 'series') {
    const v = s.visual as unknown as SeriesVisual;
    return v.parts.find((p) => p.n === v.current)?.title ?? s.eyebrow;
  }
  if (s.visual.type === 'image') return s.eyebrow;
  return undefined;
};

/** The scenes the plan draws: a series map becomes a whiteboard; photos and boards pass through as they are. */
export const voxScenes = (scenes: SceneIn[], G: GlyphSet | null): SceneIn[] =>
  scenes.map((s) => (s.visual.type === 'series'
    ? {...s, visual: {type: 'whiteboard', elements: seriesBoard(s.visual as unknown as SeriesVisual, G)}}
    : s));
